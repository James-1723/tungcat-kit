# T46 — `ProcTracker`：增量收集行程（P09 效能修正）

- 里程碑：M4
- 相依：T12（`poller.rs`）、T32（`process::read_procs`，不能動）
- 預估規模：小（約 130 行，大部分照抄）

## 目標
P09 量測：poller 執行緒閒置時吃掉約 1.7% CPU。原因是 sysinfo 0.40 在 macOS 每刷新一個行程都會做兩次 `sysctl(KERN_PROCARGS2)`（`refresh_kind` 擋不掉），約 800 個行程 × 每 2 秒。

改法：新增 `ProcTracker`，每次輪詢先用 `proc_listallpids` + `proc_pidinfo` 讀每個 pid 的「身分」（啟動時間 + `pbi_comm`），只把**新出現、身分變了（pid 被重用或 exec）、已結束**的 pid 交給 sysinfo；其他行程的記憶體用 `proc_pidinfo(PROC_PIDTASKINFO)` 讀。Planner 實測：poller 從 1.7% 降到 0.26%，穩定狀態每輪只有個位數 pid 交給 sysinfo。

**安全相關（不要自己改）**：名稱／exe／uid 一律沿用 sysinfo 的值。**不要**改用 `proc_pidpath` 的路徑當 exe：它回傳的是解析後的實體路徑（例如 `/System/Volumes/Preboot/Cryptexes/OS/System/Library/...`），會讓 `safety.rs` 的 `/System/Library/` 前綴檢查失效。`read_procs`（killer 用）完全不動，送 signal 前仍然每次重讀。

## 檔案
- 修改：`src-tauri/src/process/mod.rs`
- 修改：`src-tauri/src/poller.rs`
- 不可修改：其他所有檔案（`Cargo.toml` 不用改，`libc` 已經有了）

## 規格

### `src-tauri/src/process/mod.rs`
1. 開頭的 `use` 改成這三行（加 `HashMap`、`Pid`）：
```rust
use std::collections::HashMap;
use std::path::PathBuf;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
```
2. 在 `refresh_and_collect` 函式結束的 `}` 之後、`/// 只讀指定的 pid，**每次都重新讀** exe 與 uid` 這行之前，插入下面整段（照抄，一個字都不要改）：
```rust
/// 目前所有 pid（`proc_listallpids`，包含其他使用者的行程）。失敗回傳空 Vec。
pub fn list_all_pids() -> Vec<u32> {
    // SAFETY: 第一次呼叫只問數量；第二次給一個多留 64 格的 buffer，
    // 回傳值是實際寫入的 pid 數（不是 bytes），不會超過 buffer。
    unsafe {
        let n = libc::proc_listallpids(std::ptr::null_mut(), 0);
        if n <= 0 {
            return Vec::new();
        }
        let mut buf: Vec<libc::pid_t> = vec![0; n as usize + 64];
        let bytes = (buf.len() * std::mem::size_of::<libc::pid_t>()) as libc::c_int;
        let got = libc::proc_listallpids(buf.as_mut_ptr().cast(), bytes);
        if got <= 0 {
            return Vec::new();
        }
        buf.truncate((got as usize).min(buf.len()));
        buf.into_iter()
            .filter(|&p| p >= 0)
            .map(|p| p as u32)
            .collect()
    }
}

/// 行程身分：啟動時間（`pbi_start_tvsec`，秒）+ 名稱前 16 bytes（`pbi_comm`）。
/// pid 被重用 → 啟動時間不同；exec 成別的程式 → comm 不同。行程已結束 → None。
/// 其他使用者（含 root）的行程也讀得到。
pub fn identity(pid: u32) -> Option<(u64, [u8; 16])> {
    // SAFETY: proc_bsdinfo 是純資料結構，全 0 合法；回傳寫入的 bytes 數，等於結構大小才算成功。
    unsafe {
        let mut info: libc::proc_bsdinfo = std::mem::zeroed();
        let size = std::mem::size_of::<libc::proc_bsdinfo>() as libc::c_int;
        let r = libc::proc_pidinfo(
            pid as libc::c_int,
            libc::PROC_PIDTBSDINFO,
            0,
            (&mut info as *mut libc::proc_bsdinfo).cast(),
            size,
        );
        if r != size {
            return None;
        }
        let mut comm = [0u8; 16];
        for (dst, src) in comm.iter_mut().zip(info.pbi_comm.iter()) {
            *dst = *src as u8;
        }
        Some((info.pbi_start_tvsec, comm))
    }
}

/// 常駐記憶體（bytes，`pti_resident_size`），和 sysinfo 的 `Process::memory()` 同一個值。
/// 其他使用者（含 root）的行程讀不到 → None。
pub fn resident_bytes(pid: u32) -> Option<u64> {
    // SAFETY: 同上，proc_taskinfo 是純資料結構。
    unsafe {
        let mut info: libc::proc_taskinfo = std::mem::zeroed();
        let size = std::mem::size_of::<libc::proc_taskinfo>() as libc::c_int;
        let r = libc::proc_pidinfo(
            pid as libc::c_int,
            libc::PROC_PIDTASKINFO,
            0,
            (&mut info as *mut libc::proc_taskinfo).cast(),
            size,
        );
        (r == size).then_some(info.pti_resident_size)
    }
}

/// 增量收集：取代每次都 `refresh_and_collect`。
///
/// sysinfo 0.40 在 macOS 每刷新一個行程都會做兩次 `sysctl(KERN_PROCARGS2)`（`refresh_kind`
/// 擋不掉），全量刷新約 20 ms／次。這裡只把「新出現、身分變了（pid 重用或 exec）、或已結束」
/// 的 pid 交給 sysinfo（已結束的由 `remove_dead_processes` 移除），其他行程的記憶體用
/// `proc_pidinfo` 讀。名稱／exe／uid 一律來自 sysinfo，和 `refresh_and_collect` 相同。
#[derive(Default)]
pub struct ProcTracker {
    /// 上一輪看到的每個 pid 的身分
    seen: HashMap<u32, (u64, [u8; 16])>,
    /// 上一次 `collect` 交給 sysinfo 的 pid 數（測試用）
    pub last_refreshed: usize,
}

impl ProcTracker {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn collect(&mut self, sys: &mut System) -> Vec<ProcInfo> {
        let mut now: HashMap<u32, (u64, [u8; 16])> = HashMap::new();
        let mut to_refresh: Vec<Pid> = Vec::new();
        for pid in list_all_pids() {
            let Some(id) = identity(pid) else { continue }; // 剛結束
            let known =
                self.seen.get(&pid) == Some(&id) && sys.process(Pid::from_u32(pid)).is_some();
            if !known {
                to_refresh.push(Pid::from_u32(pid));
            }
            now.insert(pid, id);
        }
        for pid in sys.processes().keys() {
            if !now.contains_key(&pid.as_u32()) {
                to_refresh.push(*pid); // 已結束 → 讓 sysinfo 移除
            }
        }
        self.last_refreshed = to_refresh.len();
        if !to_refresh.is_empty() {
            // 要刷新的都是新的或變過的行程，所以 exe 和 uid 一律重讀
            let kind = ProcessRefreshKind::nothing()
                .with_memory()
                .with_exe(UpdateKind::Always)
                .with_user(UpdateKind::Always);
            sys.refresh_processes_specifics(ProcessesToUpdate::Some(&to_refresh), true, kind);
        }
        self.seen = now;

        sys.processes()
            .values()
            .filter(|p| self.seen.contains_key(&p.pid().as_u32()))
            .map(|p| {
                let pid = p.pid().as_u32();
                ProcInfo {
                    pid,
                    name: p.name().to_string_lossy().into_owned(),
                    exe: p.exe().map(|e| e.to_path_buf()),
                    uid: p.user_id().map(|u| **u),
                    memory_bytes: resident_bytes(pid).unwrap_or_else(|| p.memory()),
                }
            })
            .collect()
    }
}
```
3. `mod tests` 裡，在現有的 `collects_current_process` 測試結束的 `}` 之後（`mod tests` 最後的 `}` 之前），加上一個空行，再貼上這三個測試（照抄）：
```rust
    #[test]
    fn libproc_helpers_read_self() {
        let me = std::process::id();
        assert!(list_all_pids().contains(&me));
        let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        refresh_and_collect(&mut sys);
        let start = sys.process(Pid::from_u32(me)).unwrap().start_time();
        assert_eq!(identity(me).map(|(t, _)| t), Some(start));
        assert!(resident_bytes(me).unwrap() > 1024 * 1024);
        assert_eq!(identity(999_999_999), None);
        assert_eq!(resident_bytes(999_999_999), None);
    }

    #[test]
    fn incremental_matches_full_refresh() {
        let t0 = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs();
        let mut full = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let mut inc = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let mut tracker = ProcTracker::new();
        tracker.collect(&mut inc); // 第一次：全部都是新的
        let b = tracker.collect(&mut inc); // 第二次：大多走快速路徑
        let a = refresh_and_collect(&mut full);
        let by_pid: std::collections::HashMap<u32, &ProcInfo> =
            a.iter().map(|p| (p.pid, p)).collect();
        let mut same = 0;
        for p in &b {
            // 其他測試同時在開子行程（fork 後才 exec），只比對測試開始前就存在的行程
            let older = identity(p.pid).is_some_and(|(t, _)| t + 5 < t0);
            if let (true, Some(q)) = (older, by_pid.get(&p.pid)) {
                assert_eq!(p.name, q.name, "pid {}", p.pid);
                assert_eq!(p.exe, q.exe, "pid {}", p.pid);
                assert_eq!(p.uid, q.uid, "pid {}", p.pid);
                same += 1;
            }
        }
        assert!(same > 100, "only {same} processes compared");
        tracker.collect(&mut inc);
        assert!(
            tracker.last_refreshed < 50,
            "steady state should refresh few pids, got {}",
            tracker.last_refreshed
        );
    }

    #[test]
    fn incremental_sees_new_and_dead_child() {
        let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let mut tracker = ProcTracker::new();
        tracker.collect(&mut sys);
        let mut child = std::process::Command::new("/bin/sleep")
            .arg("30")
            .spawn()
            .unwrap();
        let pid = child.id();
        let procs = tracker.collect(&mut sys);
        let c = procs.iter().find(|p| p.pid == pid).expect("child listed");
        assert_eq!(c.name, "sleep");
        child.kill().unwrap();
        child.wait().unwrap(); // 回收，否則殭屍還在 pid 清單裡
        let procs = tracker.collect(&mut sys);
        assert!(procs.iter().all(|p| p.pid != pid));
        assert!(sys.process(Pid::from_u32(pid)).is_none());
    }
```
`refresh_and_collect` 保留不要刪（測試會拿它來比對）。

### `src-tauri/src/poller.rs`
1. `use crate::process::refresh_and_collect;` 改成：
```rust
use crate::process::ProcTracker;
```
2. `struct Collector` 在 `sys: System,` 下面加一個欄位：
```rust
    tracker: ProcTracker,
```
3. `Collector::new` 的 `Ok(Self { ... })` 裡，`sys,` 下面加：
```rust
            tracker: ProcTracker::new(),
```
4. `snapshot()` 上方註解的第 2 點改成：
```rust
    /// 2. procs = self.tracker.collect(&mut self.sys)（增量，見 `ProcTracker`）
```
5. `snapshot()` 裡 `let procs = refresh_and_collect(&mut self.sys);` 改成：
```rust
        let procs = self.tracker.collect(&mut self.sys);
```

## 不要做
- 不要新增依賴、不要改 `Cargo.toml`
- 不要改 `read_procs`、`refresh_kind()`、`safety.rs`、`killer.rs`、`group.rs`
- 不要用 `proc_pidpath` 取代 sysinfo 的 exe（見上面「安全相關」）
- 不要用 `Option::is_none_or`（MSRV 是 1.80，clippy 會報錯）

## 驗收
自動（全部要過，貼真實輸出）：
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml   # 連跑 3 次，65 個都過
pgrep -x sleep || echo "no leftover sleep"
```
手動（由 Planner 確認）：
- [ ] release build 閒置 90 秒，poller 執行緒 < 0.5% CPU
- [ ] 清單內容和改之前一樣（鎖住的系統行程仍顯示 LOCKED）

## 完成後
寫 `tasks/T46-proc-tracker.report.md`（格式見 AGENTS.md）。
