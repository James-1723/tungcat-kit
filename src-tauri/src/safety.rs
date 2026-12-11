//! 安全規則（硬性）。純函式，不做任何系統呼叫（current_uid 除外）。

use crate::ipc::LockReason;
use crate::process::ProcInfo;

/// 名稱完全相等（大小寫敏感）就鎖住。
pub const BLOCKED_NAMES: [&str; 7] = [
    "kernel_task",
    "launchd",
    "WindowServer",
    "loginwindow",
    "Finder",
    "Dock",
    "SystemUIServer",
];

/// 執行檔路徑以這些開頭 → 系統行程，鎖住。
pub const SYSTEM_PATH_PREFIXES: [&str; 4] =
    ["/System/Library/", "/usr/libexec/", "/usr/sbin/", "/sbin/"];

/// 目前使用者的 uid：`unsafe { libc::getuid() }`
pub fn current_uid() -> u32 {
    unsafe { libc::getuid() }
}

/// 依序檢查，第一個符合的規則決定結果：
/// 1. p.pid == self_pid                         → Some(SelfApp)
/// 2. p.pid <= 1                                → Some(SystemProcess)
/// 3. p.name 在 BLOCKED_NAMES                    → Some(SystemProcess)
/// 4. p.exe 是 Some 且路徑字串以任一 SYSTEM_PATH_PREFIXES 開頭 → Some(SystemProcess)
/// 5. p.uid != Some(current_uid)（含 root=0、別的使用者、讀不到 uid=None） → Some(RootOwned)
/// 6. 其他                                       → None（可以吃）
pub fn lock_reason(p: &ProcInfo, self_pid: u32, current_uid: u32) -> Option<LockReason> {
    // 1. 自己
    if p.pid == self_pid {
        return Some(LockReason::SelfApp);
    }
    // 2. pid <= 1
    if p.pid <= 1 {
        return Some(LockReason::SystemProcess);
    }
    // 3. 黑名單名稱
    if BLOCKED_NAMES.contains(&p.name.as_str()) {
        return Some(LockReason::SystemProcess);
    }
    // 4. 系統路徑
    if let Some(ref exe) = p.exe {
        let exe_str = exe.to_string_lossy();
        for prefix in SYSTEM_PATH_PREFIXES {
            if exe_str.starts_with(prefix) {
                return Some(LockReason::SystemProcess);
            }
        }
    }
    // 5. uid 不同（含 None）
    if p.uid != Some(current_uid) {
        return Some(LockReason::RootOwned);
    }
    // 6. 可以吃
    None
}

/// 合併兩個鎖定原因，取比較嚴重的那個。
/// 嚴重度：None < RootOwned < SystemProcess < SelfApp
pub fn merge_lock(a: Option<LockReason>, b: Option<LockReason>) -> Option<LockReason> {
    match (a, b) {
        (None, y) => y,
        (x, None) => x,
        (Some(x), Some(y)) => {
            let severity_x = match x {
                LockReason::RootOwned => 1,
                LockReason::SystemProcess => 2,
                LockReason::SelfApp => 3,
            };
            let severity_y = match y {
                LockReason::RootOwned => 1,
                LockReason::SystemProcess => 2,
                LockReason::SelfApp => 3,
            };
            if severity_x >= severity_y {
                Some(x)
            } else {
                Some(y)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::LockReason;
    use crate::process::ProcInfo;

    fn proc(pid: u32, name: &str, exe: Option<&str>, uid: Option<u32>) -> ProcInfo {
        ProcInfo {
            pid,
            name: name.into(),
            exe: exe.map(std::path::PathBuf::from),
            uid,
            memory_bytes: 0,
        }
    }

    const ME: u32 = 501; // 假的 current_uid
    const SELF: u32 = 4242; // 假的 self_pid

    #[test]
    fn test_self_app() {
        let p = proc(SELF, "tungcat", Some("/x/tungcat"), Some(ME));
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::SelfApp));
    }

    #[test]
    fn test_system_process_pid1() {
        let p = proc(1, "launchd", None, Some(0));
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::SystemProcess));
    }

    #[test]
    fn test_system_process_pid0() {
        let p = proc(0, "kernel_task", None, Some(0));
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::SystemProcess));
    }

    #[test]
    fn test_blocked_names() {
        let exe_base = "/Applications/X.app/Contents/MacOS/X";
        for name in &BLOCKED_NAMES {
            let p = proc(100, name, Some(exe_base), Some(ME));
            assert_eq!(
                lock_reason(&p, SELF, ME),
                Some(LockReason::SystemProcess),
                "blocked name '{}' should be locked",
                name
            );
        }
    }

    #[test]
    fn test_system_path_prefix_system_library() {
        let p = proc(
            900,
            "ControlCenter",
            Some("/System/Library/CoreServices/ControlCenter.app/Contents/MacOS/ControlCenter"),
            Some(ME),
        );
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::SystemProcess));
    }

    #[test]
    fn test_system_path_prefix_usr_libexec() {
        let p = proc(901, "trustd", Some("/usr/libexec/trustd"), Some(ME));
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::SystemProcess));
    }

    #[test]
    fn test_root_owned_uid_zero() {
        let p = proc(
            902,
            "Chrome",
            Some("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            Some(0),
        );
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::RootOwned));
    }

    #[test]
    fn test_root_owned_uid_none() {
        let p = proc(
            902,
            "Chrome",
            Some("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            None,
        );
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::RootOwned));
    }

    #[test]
    fn test_root_owned_uid_other_user() {
        let p = proc(
            902,
            "Chrome",
            Some("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            Some(502),
        );
        assert_eq!(lock_reason(&p, SELF, ME), Some(LockReason::RootOwned));
    }

    #[test]
    fn test_unlocked() {
        let p = proc(
            902,
            "Chrome",
            Some("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            Some(ME),
        );
        assert_eq!(lock_reason(&p, SELF, ME), None);
    }

    #[test]
    fn test_case_sensitive() {
        let p = proc(
            903,
            "finder",
            Some("/Applications/finder.app/Contents/MacOS/finder"),
            Some(ME),
        );
        assert_eq!(lock_reason(&p, SELF, ME), None);
    }

    #[test]
    fn test_merge_lock_none_rootowned() {
        assert_eq!(
            merge_lock(None, Some(LockReason::RootOwned)),
            Some(LockReason::RootOwned)
        );
    }

    #[test]
    fn test_merge_lock_selfapp_systemprocess() {
        assert_eq!(
            merge_lock(Some(LockReason::SelfApp), Some(LockReason::SystemProcess)),
            Some(LockReason::SelfApp)
        );
    }

    #[test]
    fn test_merge_lock_rootowned_systemprocess() {
        assert_eq!(
            merge_lock(Some(LockReason::RootOwned), Some(LockReason::SystemProcess)),
            Some(LockReason::SystemProcess)
        );
    }

    #[test]
    fn test_merge_lock_none_none() {
        assert_eq!(merge_lock(None, None), None);
    }
}
