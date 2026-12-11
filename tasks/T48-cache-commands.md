# T48 — `get_cache_info` / `trash_cache` commands

- 里程碑：M5
- 相依：T44（`cache.rs`）
- 預估規模：小（約 45 行，照抄）
- **安全關鍵**：Planner 會逐行比對。

## 目標
前端可以呼叫：
- `invoke('get_cache_info', { sessionId })` → `CacheInfo | null`
- `invoke('trash_cache', { sessionId })` → `CacheTrashResult`

**安全設計**：前端只傳 session id，**不能**傳路徑。後端從自己最新的快照找 session，再交給 `cache.rs`（它會檢查鎖、bundle id、symlink）。檔案系統的工作放在 `spawn_blocking`（大快取可能要掃很多檔案）。

錯誤（字串開頭）：找不到 session → `session-not-found`；鎖住 → `session-locked`；`trash_cache` 時沒有快取 → `no-cache`；其他 → `os-error`。
`get_cache_info` 沒有快取時回傳 `Ok(None)`，不是錯誤。

IPC 契約已經有了，不用改：`ipc::cmd::GET_CACHE_INFO`、`ipc::cmd::TRASH_CACHE`；`src/types/ipc.ts` 的 `get_cache_info`、`trash_cache`。

## 檔案
- 修改：`src-tauri/src/commands.rs`
- 修改：`src-tauri/src/lib.rs`（`generate_handler!` 清單）
- 不可修改：其他所有檔案

## 規格

### `src-tauri/src/commands.rs`
1. `use crate::error::AppError;` **上面**加一行：
```rust
use crate::cache;
```
2. 把這一行：
```rust
use crate::ipc::{KillSignal, MemorySnapshot, TerminateRequest, TerminateResult, TERM_GRACE_MS};
```
換成：
```rust
use crate::ipc::{
    CacheInfo, CacheTrashResult, KillSignal, MemorySnapshot, Session, TerminateRequest,
    TerminateResult, TERM_GRACE_MS,
};
```
3. 檔尾追加（照抄）：
```rust
/// 從後端最新快照找 session；找不到 → `SessionNotFound`。
fn find_session(state: &AppState, session_id: &str) -> Result<Session, AppError> {
    state
        .latest_snapshot()
        .and_then(|snap| snap.sessions.into_iter().find(|s| s.id == session_id))
        .ok_or_else(|| AppError::SessionNotFound(session_id.to_string()))
}

/// 前端呼叫：`invoke('get_cache_info', { sessionId })`。
/// 找不到 session → `session-not-found`；鎖住 → `session-locked`；
/// 沒有 bundle id／沒有快取資料夾／資料夾是空的 → `Ok(None)`。
#[tauri::command]
pub async fn get_cache_info(
    state: State<'_, AppState>,
    session_id: String,
) -> Result<Option<CacheInfo>, String> {
    let session = find_session(&state, &session_id)?;
    let home = cache::home_dir().ok_or_else(|| AppError::Os("HOME not set".to_string()))?;
    tauri::async_runtime::spawn_blocking(move || cache::cache_info(&home, &session))
        .await
        .map_err(|e| AppError::Os(e.to_string()))?
        .map_err(String::from)
}

/// 前端呼叫：`invoke('trash_cache', { sessionId })`，只在使用者按下確認後呼叫。
/// 路徑一律由後端重新決定（前端不能指定），並且只移到垃圾桶。
#[tauri::command]
pub async fn trash_cache(
    state: State<'_, AppState>,
    session_id: String,
) -> Result<CacheTrashResult, String> {
    let session = find_session(&state, &session_id)?;
    let home = cache::home_dir().ok_or_else(|| AppError::Os("HOME not set".to_string()))?;
    tauri::async_runtime::spawn_blocking(move || {
        cache::trash_cache(&home, &session, cache::move_to_trash)
    })
    .await
    .map_err(|e| AppError::Os(e.to_string()))?
    .map_err(String::from)
}
```

### `src-tauri/src/lib.rs`
`generate_handler!` 清單改成（最後兩行是新的）：
```rust
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval,
            commands::terminate_session,
            commands::force_kill_session,
            commands::get_session_icon,
            commands::get_cache_info,
            commands::trash_cache
        ])
```

## 不要做
- 不要讓任何 command 接受路徑參數。
- 不要在 `commands.rs` 裡自己組路徑或呼叫 `trash`，一律經過 `cache::`。
- 不要改 `cache.rs`、`ipc.rs`、`killer.rs`、`tauri.conf.json`、capabilities。
- 不要新增依賴。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm test:rust
pnpm typecheck
```
預期：clippy 沒有警告；`cargo test` 仍是 71 passed、1 ignored。實機測試由 Planner 在 P12 做。

## 完成後
寫 `tasks/T48-cache-commands.report.md`，貼真實輸出。
