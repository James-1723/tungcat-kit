//! 行程收集（sysinfo）。內部型別，不跨 IPC。

pub mod bundle;
pub mod group;

use std::path::PathBuf;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

/// 單一行程的快照。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProcInfo {
    pub pid: u32,
    pub name: String,         // p.name().to_string_lossy().into_owned()
    pub exe: Option<PathBuf>, // p.exe().map(|e| e.to_path_buf())
    pub uid: Option<u32>,     // p.user_id().map(|u| **u)   ← Uid 兩次 deref 得到 u32
    pub memory_bytes: u64,    // p.memory()  ← sysinfo 0.40 已經是 bytes，不要 ×1024
}

/// 每次輪詢只更新記憶體；exe 與 user 只在第一次讀（省 CPU）。
pub fn refresh_kind() -> ProcessRefreshKind {
    ProcessRefreshKind::nothing()
        .with_memory()
        .with_exe(UpdateKind::OnlyIfNotSet)
        .with_user(UpdateKind::OnlyIfNotSet)
}

/// 刷新所有行程（移除已結束的）並轉成 `Vec<ProcInfo>`，順序不保證。
pub fn refresh_and_collect(sys: &mut System) -> Vec<ProcInfo> {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind());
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collects_current_process() {
        // 注意：sysinfo 0.40 的建構子回傳 Result
        let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let procs = refresh_and_collect(&mut sys);
        let me = std::process::id();
        let p = procs
            .iter()
            .find(|p| p.pid == me)
            .expect("current pid present");
        assert!(
            p.memory_bytes > 1024 * 1024,
            "memory should be bytes, got {}",
            p.memory_bytes
        );
        assert!(p.exe.is_some());
        assert_eq!(p.uid, Some(unsafe { libc::getuid() }));
    }
}
