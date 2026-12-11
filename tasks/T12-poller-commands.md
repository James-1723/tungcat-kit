# T12 — 背景輪詢 `poller.rs` + commands + 接線

- 里程碑：M1
- 相依：T06–T11 全部完成
- 預估規模：中小（約 110 行）

## 目標
後端開始運作：啟動時收集一次，之後背景 thread 每 N 毫秒收集一次、存進 `AppState`、emit `tungcat:snapshot` 事件；前端可呼叫 `get_snapshot` 與 `set_poll_interval`。

## 檔案
- 建立：`src-tauri/src/poller.rs`
- 建立：`src-tauri/src/commands.rs`
- 修改：`src-tauri/src/lib.rs`（加兩行 mod、改寫 `run()`）
- 不可修改：其他所有檔案（`tauri.conf.json`、capabilities 不用動：App 自己的 command 預設允許）

## 規格

### `poller.rs`
```rust
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use sysinfo::{RefreshKind, System};
use tauri::{AppHandle, Emitter, Manager};   // Emitter 提供 app.emit；Manager 提供 app.state
use crate::ipc::{MemorySnapshot, EVENT_SNAPSHOT};
use crate::memory::read_memory_stats;
use crate::process::{bundle::BundleCache, group::group_sessions, refresh_and_collect};
use crate::state::AppState;

/// 持有 sysinfo::System 與 bundle 快取，跨輪詢重複使用（省 CPU）。
pub struct Collector {
    sys: System,
    bundles: BundleCache,
    self_pid: u32,
    current_uid: u32,
}

impl Collector {
    /// System::new_with_specifics(RefreshKind::nothing())，錯誤轉成 "os-error: ..." 字串。
    pub fn new(self_pid: u32, current_uid: u32) -> Result<Self, String>;

    /// 1. stats = read_memory_stats(&mut self.sys)
    /// 2. procs = refresh_and_collect(&mut self.sys)
    /// 3. sessions = group_sessions(&procs, self_pid, current_uid, |root| bundles.get(root))
    ///    （先 `let bundles = &mut self.bundles;` 再在 closure 用，避免同時借用 self）
    /// 4. taken_at_ms = 現在的 Unix 毫秒
    pub fn snapshot(&mut self) -> MemorySnapshot;
}

/// 開一個名為 "tungcat-poller" 的 thread（std::thread::Builder），無限迴圈：
///   let state = app.state::<AppState>();
///   sleep(state.interval_ms() 毫秒)
///   let snap = collector.snapshot();
///   state.store_snapshot(snap.clone());
///   let _ = app.emit(EVENT_SNAPSHOT, &snap);   // emit 失敗忽略
pub fn spawn(app: AppHandle, collector: Collector);
```

### `commands.rs`
```rust
use tauri::State;
use crate::error::AppError;
use crate::ipc::MemorySnapshot;
use crate::state::AppState;

/// 回傳最新一份；還沒有（理論上不會發生）回傳 AppError::Os("snapshot not ready")。
#[tauri::command]
pub fn get_snapshot(state: State<'_, AppState>) -> Result<MemorySnapshot, String>;

/// 前端呼叫：invoke('set_poll_interval', { intervalMs: 3000 })
/// 參數名必須是 interval_ms（Tauri 自動對應 camelCase 的 intervalMs）。
#[tauri::command]
pub fn set_poll_interval(state: State<'_, AppState>, interval_ms: u32) -> Result<u32, String>;
```

### `lib.rs`（完整內容，照抄）
```rust
pub mod commands;
pub mod error;
pub mod ipc;
pub mod memory;
pub mod poller;
pub mod process;
pub mod safety;
pub mod state;

use tauri::Manager;

/// 啟動 Tauri App。
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let self_pid = std::process::id();
            let uid = safety::current_uid();
            app.manage(state::AppState::new(self_pid, uid));
            // 先同步收集一次，確保前端第一次 get_snapshot 一定有資料
            let mut collector = poller::Collector::new(self_pid, uid)?;
            app.state::<state::AppState>().store_snapshot(collector.snapshot());
            poller::spawn(app.handle().clone(), collector);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval
        ])
        .run(tauri::generate_context!())
        .expect("error while running TungCat");
}
```

### 測試（`poller.rs` 底部）
```rust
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
        let mine = s.sessions.iter().find(|x| x.pids.contains(&me)).expect("self session");
        assert_eq!(mine.lock, Some(LockReason::SelfApp));
        // 已排序
        assert!(s.sessions.windows(2).all(|w| w[0].memory_bytes >= w[1].memory_bytes));
        // 第二次收集要快（bundle 已快取）
        let t = std::time::Instant::now();
        let _ = c.snapshot();
        println!("2nd snapshot took {:?}", t.elapsed());
        assert!(t.elapsed().as_millis() < 500);
    }
}
```

## 不要做
- 不要在前端或 command 裡輪詢；只有這個 thread 會定時收集。
- 不要加 async runtime、不要加依賴。
- 不要 emit 其他事件名稱；只用 `EVENT_SNAPSHOT`。
- 不要改 `tauri.conf.json` 或 capabilities。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture
pnpm tauri dev
```
- 全部 Rust 測試通過（ipc 3 + process 1 + safety + bundle + group + memory + state + error + poller）。
- `pnpm tauri dev` 開出視窗、終端無 panic。在視窗按右鍵 → 檢查元素 → Console 執行：
  `await window.__TAURI_INTERNALS__.invoke('get_snapshot')`
  應回傳一個有 `stats`、`sessions` 的物件。把 `stats` 與 `sessions.length` 貼到報告。

## 完成後
寫 `tasks/T12-poller-commands.report.md`，**貼上真實的測試輸出與 Console 結果**。
