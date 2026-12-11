# T11 — App 狀態 `state.rs` + 錯誤型別 `error.rs`

- 里程碑：M1
- 相依：T10（Rust 任務依序做）
- 預估規模：小（實作約 45 行 + 測試約 40 行）

## 目標
建立後端共用狀態（最新 snapshot、輪詢間隔）與錯誤型別，讓 T12 的 poller 和 commands 使用。

## 檔案
- 建立：`src-tauri/src/state.rs`
- 建立：`src-tauri/src/error.rs`
- 修改：`src-tauri/src/lib.rs`（加 `pub mod error;` 與 `pub mod state;`，維持字母順序）
- 不可修改：其他所有檔案

## 規格

### `state.rs`
```rust
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use crate::ipc::{MemorySnapshot, POLL_INTERVAL_DEFAULT_MS, POLL_INTERVAL_MAX_MS, POLL_INTERVAL_MIN_MS};

/// 由 Tauri `app.manage()` 管理，command 透過 `State<'_, AppState>` 取得。
pub struct AppState {
    latest: Mutex<Option<MemorySnapshot>>,   // 私有
    interval_ms: AtomicU32,                  // 私有，初始 POLL_INTERVAL_DEFAULT_MS
    pub self_pid: u32,
    pub current_uid: u32,
}

impl AppState {
    pub fn new(self_pid: u32, current_uid: u32) -> Self;
    pub fn interval_ms(&self) -> u32;                         // load(Ordering::Relaxed)
    /// clamp 到 [POLL_INTERVAL_MIN_MS, POLL_INTERVAL_MAX_MS]，存起來並回傳實際值。
    pub fn set_interval_ms(&self, ms: u32) -> u32;
    pub fn store_snapshot(&self, s: MemorySnapshot);
    pub fn latest_snapshot(&self) -> Option<MemorySnapshot>;  // clone
}
```
Mutex 被 poison 時不要 panic：用 `self.latest.lock().unwrap_or_else(|e| e.into_inner())`。

### `error.rs`
```rust
/// 每個 variant 的 Display 都以 ipc::err 的代碼開頭，格式 "<代碼>: <細節>"。
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("session-not-found: {0}")]
    SessionNotFound(String),
    #[error("session-locked: {0}")]
    SessionLocked(String),
    #[error("no-matching-pids: {0}")]
    NoMatchingPids(String),
    #[error("no-cache: {0}")]
    NoCache(String),
    #[error("os-error: {0}")]
    Os(String),
}

/// 讓 command 可以 `Err(AppError::X(..).into())` 回傳 String。
impl From<AppError> for String {
    fn from(e: AppError) -> Self { e.to_string() }
}
```

### 測試
`state.rs` 底部：
- `new` 之後 `interval_ms() == 2000`、`latest_snapshot().is_none()`。
- `set_interval_ms(50) == 1000`、`set_interval_ms(99_999) == 10000`、`set_interval_ms(3000) == 3000`，而且之後 `interval_ms()` 等於回傳值。
- 存一份 snapshot 後 `latest_snapshot()` 等於它。測試用的 snapshot：
```rust
use crate::ipc::{MemoryPressure, MemoryStats};
fn snap() -> MemorySnapshot {
    MemorySnapshot {
        taken_at_ms: 1,
        stats: MemoryStats { total_bytes: 8, used_bytes: 4, app_bytes: 2, wired_bytes: 1, compressed_bytes: 1, swap_used_bytes: 0, pressure: MemoryPressure::Normal },
        sessions: vec![],
    }
}
```

`error.rs` 底部：每個 variant 轉 String 後 `starts_with` 對應的 `crate::ipc::err::*` 常數，例：
```rust
let s: String = AppError::SessionLocked("Finder".into()).into();
assert!(s.starts_with(crate::ipc::err::SESSION_LOCKED));
assert_eq!(s, "session-locked: Finder");
```

## 不要做
- 不要加依賴（`thiserror` 已有）。
- 不要在 `AppState` 放 `sysinfo::System`（那是 T12 的 `Collector`）。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml state::
cargo test --manifest-path src-tauri/Cargo.toml error::
```

## 完成後
寫 `tasks/T11-state-error.report.md`，**貼上真實的測試輸出**。
