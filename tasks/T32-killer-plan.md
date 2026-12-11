# T32 — 結束行程（一）：`killer.rs` 決策純函式 + `read_procs`

- 里程碑：M3
- 相依：無（M1 的 `safety.rs`、`process/mod.rs` 已完成）
- 預估規模：中（實作約 70 行 + 測試約 120 行，**全部照抄**）
- 可與 T24、T26、T28 平行。
- ⚠️ **安全關鍵**：這是決定「哪些 pid 會被結束」的地方。Planner 會逐行審查。**一個字都不要自己改**，照抄；有疑問寫在報告。

## 目標
1. 在 `process/mod.rs` 加一個 `read_procs(pids)`：只讀指定 pid，**每次都重新讀** exe 與 uid（不用快取）。
2. 新建 `killer.rs`，放兩個純函式：`belongs_to`（防 pid 被重複使用）與 `plan_kill`（決定要對哪些 pid 送 signal）。這個任務**不送任何 signal**（那是 T33）。

## 檔案
- 修改：`src-tauri/src/process/mod.rs`（只**新增**一個函式，放在 `refresh_and_collect` 之後、`#[cfg(test)]` 之前）
- 建立：`src-tauri/src/killer.rs`
- 修改：`src-tauri/src/lib.rs`（只加一行 `pub mod killer;`，放在 `pub mod ipc;` 下一行）
- 不可修改：其他所有檔案（**尤其 `ipc.rs`、`safety.rs`、`error.rs`**）

## 規格

### 1. `process/mod.rs` 新增（照抄，放在 `refresh_and_collect` 後面）
`System`、`ProcessRefreshKind`、`ProcessesToUpdate`、`UpdateKind` 已經在檔案開頭 import 了，不用再加 import。
```rust
/// 只讀指定的 pid，**每次都重新讀** exe 與 uid（給 killer 用，不信任快取）。
/// 已經不存在的 pid 不會出現在回傳裡。順序不保證。
pub fn read_procs(pids: &[u32]) -> Vec<ProcInfo> {
    let Ok(mut sys) = System::new_with_specifics(sysinfo::RefreshKind::nothing()) else {
        return Vec::new();
    };
    let wanted: Vec<sysinfo::Pid> = pids.iter().map(|&p| sysinfo::Pid::from_u32(p)).collect();
    let kind = ProcessRefreshKind::nothing()
        .with_memory()
        .with_exe(UpdateKind::Always)
        .with_user(UpdateKind::Always);
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&wanted), true, kind);
    sys.processes()
        .values()
        .map(|p| ProcInfo {
            pid: p.pid().as_u32(),
            name: p.name().to_string_lossy().into_owned(),
            exe: p.exe().map(|e| e.to_path_buf()),
            uid: p.user_id().map(|u| **u),
            memory_bytes: p.memory(),
        })
        .collect()
}
```

### 2. `killer.rs`（照抄整個檔案）
用到的既有型別（不要改它們）：
- `crate::ipc::{Session, TerminateRequest}`：`Session { id, name, bundle_id, bundle_path: Option<String>, memory_bytes, process_count, pids: Vec<u32>, lock: Option<LockReason> }`、`TerminateRequest { session_id: String, expected_pids: Vec<u32> }`
- `crate::error::AppError`：`SessionNotFound(String)` 顯示成 `"session-not-found: …"`、`SessionLocked`、`NoMatchingPids`
- `crate::safety::lock_reason(&ProcInfo, self_pid, current_uid) -> Option<LockReason>`

```rust
//! 結束行程。安全規則見 ARCHITECTURE §2：每個 pid 送 signal 前都重新讀 ProcInfo 並跑 safety。

use std::path::Path;

use crate::error::AppError;
use crate::ipc::{Session, TerminateRequest};
use crate::process::ProcInfo;
use crate::safety::lock_reason;

/// plan_kill 的結果。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KillPlan {
    /// 要送 signal 的 (pid, 送之前量到的 memory_bytes)，順序同 req.expected_pids。
    pub targets: Vec<(u32, u64)>,
    /// 不送的 pid（不屬於 session、已不存在、被安全規則擋下、或身分對不上）。
    pub skipped: Vec<u32>,
}

/// 這個剛讀到的行程，是否仍屬於這個 session（防 pid 被重複使用）。
/// - session.bundle_path 是 Some(bp)：exe 必須在 bp 底下（`exe.starts_with(bp)`，用 Path 比對）。
/// - 否則 session.id 以 "exe:" 開頭：exe 必須剛好等於 id 去掉 "exe:" 的路徑。
/// - 否則 session.id 是 "pid:<n>" 或 bundle id 但沒有 bundle_path：回傳 true（沒有更多資訊可比對）。
///
/// exe 讀不到（None）而需要比對時回傳 false。
pub fn belongs_to(session: &Session, p: &ProcInfo) -> bool {
    if let Some(bp) = &session.bundle_path {
        return p
            .exe
            .as_deref()
            .is_some_and(|e| e.starts_with(Path::new(bp)));
    }
    if let Some(path) = session.id.strip_prefix("exe:") {
        return p.exe.as_deref() == Some(Path::new(path));
    }
    true
}

/// 純函式：決定要對哪些 pid 送 signal。不做任何系統呼叫。
/// `fresh` = 剛剛用 `process::read_procs(&req.expected_pids)` 讀到的行程。
pub fn plan_kill(
    req: &TerminateRequest,
    session: Option<&Session>,
    fresh: &[ProcInfo],
    self_pid: u32,
    current_uid: u32,
) -> Result<KillPlan, AppError> {
    let session = session.ok_or_else(|| AppError::SessionNotFound(req.session_id.clone()))?;
    if session.lock.is_some() {
        return Err(AppError::SessionLocked(session.name.clone()));
    }
    let mut plan = KillPlan {
        targets: Vec::new(),
        skipped: Vec::new(),
    };
    for &pid in &req.expected_pids {
        if plan.targets.iter().any(|t| t.0 == pid) || plan.skipped.contains(&pid) {
            continue; // 重複的 pid 只處理一次
        }
        let ok = session.pids.contains(&pid)
            && fresh.iter().find(|p| p.pid == pid).is_some_and(|p| {
                lock_reason(p, self_pid, current_uid).is_none() && belongs_to(session, p)
            });
        if ok {
            let mem = fresh
                .iter()
                .find(|p| p.pid == pid)
                .map_or(0, |p| p.memory_bytes);
            plan.targets.push((pid, mem));
        } else {
            plan.skipped.push(pid);
        }
    }
    if plan.targets.is_empty() {
        return Err(AppError::NoMatchingPids(session.name.clone()));
    }
    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::LockReason;
    use std::path::PathBuf;

    const ME: u32 = 501;
    const SELF: u32 = 4242;
    const EXE: &str = "/Applications/Foo.app/Contents/MacOS/Foo";

    fn proc(pid: u32, exe: &str, uid: u32, mb: u64) -> ProcInfo {
        ProcInfo {
            pid,
            name: "Foo".into(),
            exe: Some(PathBuf::from(exe)),
            uid: Some(uid),
            memory_bytes: mb << 20,
        }
    }
    fn session(pids: Vec<u32>, lock: Option<LockReason>) -> Session {
        Session {
            id: "com.foo".into(),
            name: "Foo".into(),
            bundle_id: Some("com.foo".into()),
            bundle_path: Some("/Applications/Foo.app".into()),
            memory_bytes: 0,
            process_count: pids.len() as u32,
            pids,
            lock,
        }
    }
    fn req(pids: Vec<u32>) -> TerminateRequest {
        TerminateRequest {
            session_id: "com.foo".into(),
            expected_pids: pids,
        }
    }

    #[test]
    fn all_ok() {
        let s = session(vec![10, 11], None);
        let fresh = [proc(10, EXE, ME, 100), proc(11, EXE, ME, 50)];
        let plan = plan_kill(&req(vec![10, 11]), Some(&s), &fresh, SELF, ME).unwrap();
        assert_eq!(plan.targets, vec![(10, 100 << 20), (11, 50 << 20)]);
        assert!(plan.skipped.is_empty());
    }

    #[test]
    fn missing_session() {
        let e = plan_kill(&req(vec![10]), None, &[], SELF, ME).unwrap_err();
        assert_eq!(e.to_string(), "session-not-found: com.foo");
    }

    #[test]
    fn locked_session() {
        let s = session(vec![10], Some(LockReason::SystemProcess));
        let fresh = [proc(10, EXE, ME, 1)];
        let e = plan_kill(&req(vec![10]), Some(&s), &fresh, SELF, ME).unwrap_err();
        assert_eq!(e.to_string(), "session-locked: Foo");
    }

    #[test]
    fn skips_foreign_gone_and_unsafe() {
        let s = session(vec![10, 11, 12, 13, SELF], None);
        let fresh = [
            proc(10, EXE, ME, 1),                   // ok
            proc(12, EXE, 0, 1),                    // root → skip
            proc(13, "/usr/local/bin/evil", ME, 1), // 身分對不上（pid 重用）→ skip
            proc(SELF, EXE, ME, 1),                 // 自己 → skip
            proc(99, EXE, ME, 1),                   // 不在 session → skip
        ];
        // 11 不在 fresh（已結束）→ skip；10 重複 → 只算一次
        let plan = plan_kill(
            &req(vec![10, 11, 12, 13, SELF, 99, 10]),
            Some(&s),
            &fresh,
            SELF,
            ME,
        )
        .unwrap();
        assert_eq!(plan.targets, vec![(10, 1 << 20)]);
        assert_eq!(plan.skipped, vec![11, 12, 13, SELF, 99]);
    }

    #[test]
    fn nothing_left() {
        let s = session(vec![10], None);
        let e = plan_kill(&req(vec![10]), Some(&s), &[], SELF, ME).unwrap_err();
        assert_eq!(e.to_string(), "no-matching-pids: Foo");
    }

    #[test]
    fn pid_one_and_zero_never_targeted() {
        let mut s = session(vec![0, 1], None);
        s.bundle_path = None;
        s.id = "pid:1".into();
        let fresh = [proc(0, EXE, ME, 1), proc(1, EXE, ME, 1)];
        let r = TerminateRequest {
            session_id: "pid:1".into(),
            expected_pids: vec![0, 1],
        };
        assert!(plan_kill(&r, Some(&s), &fresh, SELF, ME).is_err());
    }

    #[test]
    fn belongs_to_rules() {
        let s = session(vec![], None);
        assert!(belongs_to(&s, &proc(1, EXE, ME, 1)));
        assert!(belongs_to(
            &s,
            &proc(
                1,
                "/Applications/Foo.app/Contents/Frameworks/H.app/Contents/MacOS/H",
                ME,
                1
            )
        ));
        assert!(!belongs_to(
            &s,
            &proc(1, "/Applications/Foo.application/x", ME, 1)
        ));
        let mut e = session(vec![], None);
        e.bundle_path = None;
        e.id = "exe:/usr/local/bin/node".into();
        assert!(belongs_to(&e, &proc(1, "/usr/local/bin/node", ME, 1)));
        assert!(!belongs_to(&e, &proc(1, "/usr/local/bin/nodex", ME, 1)));
        let mut n = proc(1, EXE, ME, 1);
        n.exe = None;
        assert!(!belongs_to(&s, &n));
    }
}
```

規則摘要（給你對照，不用另外實作）：
1. 後端找不到這個 session → `session-not-found`
2. session 本身被鎖 → `session-locked`
3. 每個 `expected_pids` 中的 pid（重複的只算一次）必須**同時**：在 `session.pids` 裡、在 `fresh` 裡（還活著）、`lock_reason` 是 `None`、`belongs_to` 為真 → 才放進 `targets`；否則放進 `skipped`
4. `targets` 是空的 → `no-matching-pids`

## 不要做
- 不要呼叫 `libc::kill` 或任何送 signal 的函式（T33 才做）。
- 不要新增依賴、不要改 `Cargo.toml`。
- 不要改 `ipc.rs`、`safety.rs`、`error.rs`；不要改 `refresh_and_collect`。
- 不要加 `#[allow(...)]`。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml killer
pnpm test:rust
```
`cargo test … killer` 要 **7 個測試**全過。`cargo fmt --check` 若失敗，執行 `cargo fmt --manifest-path src-tauri/Cargo.toml` 後再檢查一次。

## 完成後
寫 `tasks/T32-killer-plan.report.md`，**貼上真實的指令輸出**。
