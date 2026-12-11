//! 行程收集（sysinfo）。內部型別，不跨 IPC。

pub mod bundle;
pub mod group;

use std::collections::HashMap;
use std::path::PathBuf;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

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
}
