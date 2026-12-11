//! 後端共用狀態（最新 snapshot、輪詢間隔）。

use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

use crate::ipc::{
    MemorySnapshot, POLL_INTERVAL_DEFAULT_MS, POLL_INTERVAL_MAX_MS, POLL_INTERVAL_MIN_MS,
};

/// 由 Tauri `app.manage()` 管理，command 透過 `State<'_, AppState>` 取得。
pub struct AppState {
    latest: Mutex<Option<MemorySnapshot>>,
    interval_ms: AtomicU32,
    pub self_pid: u32,
    pub current_uid: u32,
}

impl AppState {
    pub fn new(self_pid: u32, current_uid: u32) -> Self {
        Self {
            latest: Mutex::new(None),
            interval_ms: AtomicU32::new(POLL_INTERVAL_DEFAULT_MS),
            self_pid,
            current_uid,
        }
    }

    pub fn interval_ms(&self) -> u32 {
        self.interval_ms.load(Ordering::Relaxed)
    }

    /// clamp 到 [POLL_INTERVAL_MIN_MS, POLL_INTERVAL_MAX_MS]，存起來並回傳實際值。
    pub fn set_interval_ms(&self, ms: u32) -> u32 {
        let clamped = ms.clamp(POLL_INTERVAL_MIN_MS, POLL_INTERVAL_MAX_MS);
        self.interval_ms.store(clamped, Ordering::Relaxed);
        clamped
    }

    pub fn store_snapshot(&self, s: MemorySnapshot) {
        let mut guard = self.latest.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(s);
    }

    pub fn latest_snapshot(&self) -> Option<MemorySnapshot> {
        let guard = self.latest.lock().unwrap_or_else(|e| e.into_inner());
        guard.clone()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::{MemoryPressure, MemoryStats};

    fn snap() -> MemorySnapshot {
        MemorySnapshot {
            taken_at_ms: 1,
            stats: MemoryStats {
                total_bytes: 8,
                used_bytes: 4,
                app_bytes: 2,
                wired_bytes: 1,
                compressed_bytes: 1,
                swap_used_bytes: 0,
                pressure: MemoryPressure::Normal,
            },
            sessions: vec![],
        }
    }

    #[test]
    fn new_defaults() {
        let app = AppState::new(100, 501);
        assert_eq!(app.interval_ms(), 2000);
        assert!(app.latest_snapshot().is_none());
    }

    #[test]
    fn set_interval_ms_clamps() {
        let app = AppState::new(100, 501);
        assert_eq!(app.set_interval_ms(50), 1000);
        assert_eq!(app.interval_ms(), 1000);
        assert_eq!(app.set_interval_ms(99_999), 10_000);
        assert_eq!(app.interval_ms(), 10_000);
        assert_eq!(app.set_interval_ms(3000), 3000);
        assert_eq!(app.interval_ms(), 3000);
    }

    #[test]
    fn store_and_get_snapshot() {
        let app = AppState::new(100, 501);
        let s = snap();
        app.store_snapshot(s.clone());
        assert_eq!(app.latest_snapshot(), Some(s));
    }
}
