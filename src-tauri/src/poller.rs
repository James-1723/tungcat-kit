//! 背景輪詢：收集記憶體 snapshot 並存入 AppState、emit 事件。

use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use sysinfo::{RefreshKind, System};
use tauri::{AppHandle, Emitter, Manager};

use crate::ipc::{MemorySnapshot, EVENT_SNAPSHOT};
use crate::memory::read_memory_stats;
use crate::process::bundle::BundleCache;
use crate::process::group::group_sessions;
use crate::process::ProcTracker;
use crate::state::AppState;
use crate::tray;

/// 持有 sysinfo::System 與 bundle 快取，跨輪詢重複使用（省 CPU）。
pub struct Collector {
    sys: System,
    tracker: ProcTracker,
    bundles: BundleCache,
    self_pid: u32,
    current_uid: u32,
}

impl Collector {
    /// `System::new_with_specifics(RefreshKind::nothing())`，錯誤轉成 "os-error: ..." 字串。
    pub fn new(self_pid: u32, current_uid: u32) -> Result<Self, String> {
        let sys = System::new_with_specifics(RefreshKind::nothing())
            .map_err(|e| format!("os-error: {}", e))?;
        Ok(Self {
            sys,
            tracker: ProcTracker::new(),
            bundles: BundleCache::new(),
            self_pid,
            current_uid,
        })
    }

    /// 1. stats = read_memory_stats(&mut self.sys)
    /// 2. procs = self.tracker.collect(&mut self.sys)（增量，見 `ProcTracker`）
    /// 3. sessions = group_sessions(&procs, self_pid, current_uid, |root| bundles.get(root))
    /// 4. taken_at_ms = 現在的 Unix 毫秒
    pub fn snapshot(&mut self) -> MemorySnapshot {
        let stats = read_memory_stats(&mut self.sys);
        let procs = self.tracker.collect(&mut self.sys);

        let bundles = &mut self.bundles;
        let sessions = group_sessions(&procs, self.self_pid, self.current_uid, |root| {
            bundles.get(root)
        });

        let taken_at_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        MemorySnapshot {
            taken_at_ms,
            stats,
            sessions,
        }
    }
}

/// 開一個名為 "tungcat-poller" 的 thread，無限迴圈。
pub fn spawn(app: AppHandle, collector: Collector) {
    thread::Builder::new()
        .name("tungcat-poller".to_string())
        .spawn(move || {
            let mut collector = collector;
            // 上次寫到選單列的文字；一樣就不重設（省 CPU）。
            let mut last_title = String::new();
            loop {
                let state = app.state::<AppState>();
                let interval = state.interval_ms();
                thread::sleep(Duration::from_millis(interval as u64));
                let snap = collector.snapshot();
                state.store_snapshot(snap.clone());
                let _ = app.emit(EVENT_SNAPSHOT, &snap);
                let title = tray::tray_title(&snap.stats);
                if title != last_title {
                    tray::set_title(&app, &title);
                    last_title = title;
                }
            }
        })
        .expect("failed to spawn poller thread");
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::LockReason;

    #[test]
    fn snapshot_contains_self_as_locked() {
        let me = std::process::id();
        let mut c = Collector::new(me, crate::safety::current_uid()).unwrap();
        let s = c.snapshot();
        assert!(s.stats.total_bytes > 0);
        assert!(!s.sessions.is_empty());
        let mine = s
            .sessions
            .iter()
            .find(|x| x.pids.contains(&me))
            .expect("self session");
        assert_eq!(mine.lock, Some(LockReason::SelfApp));
        // 已排序
        assert!(s
            .sessions
            .windows(2)
            .all(|w| w[0].memory_bytes >= w[1].memory_bytes));
        // 第二次收集要快（bundle 已快取）
        let t = std::time::Instant::now();
        let _ = c.snapshot();
        println!("2nd snapshot took {:?}", t.elapsed());
        assert!(t.elapsed().as_millis() < 500);
    }
}
