//! 結束行程。安全規則見 ARCHITECTURE §2：每個 pid 送 signal 前都重新讀 ProcInfo 並跑 safety。

use std::path::Path;
use std::time::{Duration, Instant};

use crate::error::AppError;
use crate::ipc::{KillSignal, Session, TerminateRequest, TerminateResult};
use crate::process::{read_procs, ProcInfo};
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
}
