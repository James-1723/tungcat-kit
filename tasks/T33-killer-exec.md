# T33 — 結束行程（二）：送 signal、等待、`execute`

- 里程碑：M3
- 相依：T32
- 預估規模：中（實作約 85 行 + 測試約 140 行，**全部照抄**）
- ⚠️ **安全關鍵**：這裡真的會送 `SIGTERM` / `SIGKILL`。Planner 會逐行審查。**照抄，不要自己改邏輯**。

## 目標
在 `killer.rs` 加上系統呼叫層：`send_signal`（拒絕危險 pid）、`is_alive`、`wait_for_exit`，以及把全部串起來的 `execute`。測試會**真的開 `/bin/sleep` 子行程**來結束它。

## 檔案
- 修改：`src-tauri/src/killer.rs`
- 不可修改：其他所有檔案

## 規格

### 1. 改 `killer.rs` 開頭的 import（把原本 `use std::path::Path;` 到 `use crate::safety::lock_reason;` 那幾行整段換成下面這段）
```rust
use std::path::Path;
use std::time::{Duration, Instant};

use crate::error::AppError;
use crate::ipc::{KillSignal, Session, TerminateRequest, TerminateResult};
use crate::process::{read_procs, ProcInfo};
use crate::safety::lock_reason;
```
（`libc` 已是依賴，直接用 `libc::kill`、`libc::SIGTERM`，不用 `use`。）

### 2. 在 `plan_kill` 之後、`#[cfg(test)]` 之前加上（照抄）
```rust
// ───────────────────────── 系統呼叫（T33） ─────────────────────────

/// 送 signal 給單一 pid。
/// - pid <= 1 或 pid > i32::MAX：一律回傳 Err(InvalidInput)，**絕不呼叫 kill**
///   （kill(0, …) 會打到整個行程群組、kill(-1, …) 會打到所有行程）。
/// - 回傳 `Err(e)` 時 `e.raw_os_error()` 可能是 `Some(libc::ESRCH)`（已不存在）或 `Some(libc::EPERM)`。
pub fn send_signal(pid: u32, signal: KillSignal) -> std::io::Result<()> {
    if pid <= 1 || pid > i32::MAX as u32 {
        return Err(std::io::Error::from(std::io::ErrorKind::InvalidInput));
    }
    let sig = match signal {
        KillSignal::Term => libc::SIGTERM,
        KillSignal::Kill => libc::SIGKILL,
    };
    // SAFETY: pid 已確認 > 1 且在 i32 範圍內。
    let rc = unsafe { libc::kill(pid as i32, sig) };
    if rc == 0 {
        Ok(())
    } else {
        Err(std::io::Error::last_os_error())
    }
}

/// 行程是否還在：`kill(pid, 0)` 成功，或失敗但 errno 是 EPERM（存在但沒權限）。
pub fn is_alive(pid: u32) -> bool {
    if pid == 0 || pid > i32::MAX as u32 {
        return false;
    }
    // SAFETY: signal 0 不會送出任何 signal，只檢查存在。
    let rc = unsafe { libc::kill(pid as i32, 0) };
    rc == 0 || std::io::Error::last_os_error().raw_os_error() == Some(libc::EPERM)
}

/// 每 100ms 檢查一次，直到全部結束或超過 timeout。回傳仍存活的 pid（順序同輸入）。
pub fn wait_for_exit(pids: &[u32], timeout: Duration) -> Vec<u32> {
    let start = Instant::now();
    loop {
        let alive: Vec<u32> = pids.iter().copied().filter(|&p| is_alive(p)).collect();
        if alive.is_empty() || start.elapsed() >= timeout {
            return alive;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}

/// 完整流程：重讀行程 → plan_kill → 送 signal → 等待 → 結果。
pub fn execute(
    req: &TerminateRequest,
    session: Option<&Session>,
    self_pid: u32,
    current_uid: u32,
    signal: KillSignal,
    timeout: Duration,
) -> Result<TerminateResult, AppError> {
    let fresh = read_procs(&req.expected_pids);
    let plan = plan_kill(req, session, &fresh, self_pid, current_uid)?;
    let mut skipped = plan.skipped;
    let mut sent: Vec<(u32, u64)> = Vec::new();
    let mut gone: Vec<(u32, u64)> = Vec::new();
    let mut last_err: Option<std::io::Error> = None;
    for &(pid, mem) in &plan.targets {
        match send_signal(pid, signal) {
            Ok(()) => sent.push((pid, mem)),
            Err(e) if e.raw_os_error() == Some(libc::ESRCH) => gone.push((pid, mem)),
            Err(e) => {
                skipped.push(pid);
                last_err = Some(e);
            }
        }
    }
    if sent.is_empty() && gone.is_empty() {
        let detail = last_err.map_or_else(|| "no signal sent".to_string(), |e| e.to_string());
        return Err(AppError::Os(detail));
    }
    let sent_pids: Vec<u32> = sent.iter().map(|t| t.0).collect();
    let survivor_pids = wait_for_exit(&sent_pids, timeout);
    let mut exited_pids = Vec::new();
    let mut freed_bytes = 0u64;
    for (pid, mem) in sent.into_iter().chain(gone) {
        if !survivor_pids.contains(&pid) {
            exited_pids.push(pid);
            freed_bytes += mem;
        }
    }
    Ok(TerminateResult {
        session_id: req.session_id.clone(),
        signal,
        exited_pids,
        survivor_pids,
        skipped_pids: skipped,
        freed_bytes,
    })
}
```

重點（為什麼這樣寫）：
- `kill(0, sig)` 會打到**整個行程群組**、`kill(-1, sig)` 會打到**使用者所有行程**。`u32` 轉 `i32` 若超過 `i32::MAX` 會變負數。所以 `send_signal` 先擋掉 `pid <= 1` 與 `pid > i32::MAX`。
- `ESRCH`（行程已不存在）算「已結束」，不算錯誤。
- `freed_bytes` 只算**真的結束**的 pid，用送 signal **之前**量到的記憶體。

### 3. 在 `mod tests` 的最後（最後一個 `}` 之前）加上這些測試（照抄）
```rust
    // ── T33：真的開子行程來測 ──

    /// 開子行程，另開 thread 等它（結束後立刻被回收，不會變殭屍；殭屍的 kill(pid, 0) 仍會成功）。
    fn spawn_reaped(program: &str, args: &[&str]) -> u32 {
        let mut child = std::process::Command::new(program)
            .args(args)
            .spawn()
            .unwrap();
        let pid = child.id();
        std::thread::spawn(move || {
            let _ = child.wait();
        });
        pid
    }

    fn spawn_sleep() -> u32 {
        spawn_reaped("/bin/sleep", &["30"])
    }

    fn sleep_session(pids: Vec<u32>) -> Session {
        Session {
            id: "exe:/bin/sleep".into(),
            name: "sleep".into(),
            bundle_id: None,
            bundle_path: None,
            memory_bytes: 0,
            process_count: pids.len() as u32,
            pids,
            lock: None,
        }
    }

    #[test]
    fn refuses_dangerous_pids() {
        for pid in [0u32, 1, u32::MAX, i32::MAX as u32 + 1] {
            let e = send_signal(pid, KillSignal::Term).unwrap_err();
            assert_eq!(e.kind(), std::io::ErrorKind::InvalidInput);
        }
    }

    #[test]
    fn terminates_real_child() {
        let me = std::process::id();
        let uid = crate::safety::current_uid();
        let pid = spawn_sleep();
        assert!(is_alive(pid));
        let s = sleep_session(vec![pid]);
        let r = TerminateRequest {
            session_id: s.id.clone(),
            expected_pids: vec![pid],
        };
        let res = execute(
            &r,
            Some(&s),
            me,
            uid,
            KillSignal::Term,
            Duration::from_millis(3000),
        )
        .unwrap();
        assert_eq!(res.exited_pids, vec![pid]);
        assert!(res.survivor_pids.is_empty());
        assert!(res.freed_bytes > 0);
        assert!(!is_alive(pid));
    }

    #[test]
    fn force_kill_real_child() {
        let me = std::process::id();
        let uid = crate::safety::current_uid();
        let pid = spawn_sleep();
        let s = sleep_session(vec![pid]);
        let r = TerminateRequest {
            session_id: s.id.clone(),
            expected_pids: vec![pid],
        };
        let res = execute(
            &r,
            Some(&s),
            me,
            uid,
            KillSignal::Kill,
            Duration::from_millis(1000),
        )
        .unwrap();
        assert_eq!(res.signal, KillSignal::Kill);
        assert_eq!(res.exited_pids, vec![pid]);
    }

    #[test]
    fn never_kills_self() {
        let me = std::process::id();
        let uid = crate::safety::current_uid();
        let s = sleep_session(vec![me]);
        let r = TerminateRequest {
            session_id: s.id.clone(),
            expected_pids: vec![me],
        };
        assert!(execute(
            &r,
            Some(&s),
            me,
            uid,
            KillSignal::Kill,
            Duration::from_millis(100)
        )
        .is_err());
        assert!(is_alive(me));
    }

    #[test]
    fn reports_survivor_when_term_ignored() {
        let me = std::process::id();
        let uid = crate::safety::current_uid();
        // 忽略 SIGTERM 的 signal disposition 會跨 exec 保留 → 這個 sleep 不理 SIGTERM
        let pid = spawn_reaped("/bin/sh", &["-c", "trap '' TERM; exec /bin/sleep 30"]);
        std::thread::sleep(Duration::from_millis(200)); // 等 exec 完成
        let s = sleep_session(vec![pid]);
        let r = TerminateRequest {
            session_id: s.id.clone(),
            expected_pids: vec![pid],
        };
        let res = execute(
            &r,
            Some(&s),
            me,
            uid,
            KillSignal::Term,
            Duration::from_millis(500),
        )
        .unwrap();
        assert_eq!(res.survivor_pids, vec![pid]);
        assert!(res.exited_pids.is_empty());
        assert_eq!(res.freed_bytes, 0);
        let res = execute(
            &r,
            Some(&s),
            me,
            uid,
            KillSignal::Kill,
            Duration::from_millis(1000),
        )
        .unwrap();
        assert_eq!(res.exited_pids, vec![pid]);
    }
```

為什麼要 `spawn_reaped`：子行程被結束後若沒人 `wait()`，會變成殭屍，`kill(pid, 0)` 仍然成功，`is_alive` 會誤判為還活著。另開 thread `wait()` 就會立刻回收。

## 不要做
- 不要用 `std::process::Command` 去執行 `kill`、`pkill`、`killall` 或任何外部指令（測試開 `sleep` / `sh` 子行程除外）。
- 不要對 `pid <= 1` 呼叫 `libc::kill`。不要用負的 pid。
- 不要用 `sudo`、不要改 `plan_kill` / `belongs_to`。
- 不要新增依賴。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml killer
pnpm test:rust
```
`killer` 要 **12 個測試**全過（T32 的 7 個 + 這裡 5 個），整體大約 1 秒。**連跑 3 次**都要過（貼 3 次的 `test result` 行）。
跑完後確認沒有殘留的 sleep：
```bash
pgrep -lf "sleep 30" || echo "no leftover sleep"
```

## 完成後
寫 `tasks/T33-killer-exec.report.md`，**貼上真實的指令輸出**。
