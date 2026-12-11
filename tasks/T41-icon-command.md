# T41 — `get_session_icon` command

- 里程碑：M4
- 相依：T40（`icon::session_icon`）
- 預估規模：小（約 25 行）

## 目標
前端 `invoke('get_session_icon', { sessionId })` → 回傳 `string | null`（PNG data URL）。

**安全設計**：前端只傳 session id，**不能**傳路徑。後端從自己最新的快照找到這個 session 的 `bundle_path`，再去讀圖示。找不到 session、沒有 bundle、讀不到圖示 → 回傳 `Ok(None)`（不是錯誤）。讀檔放在 `spawn_blocking`，不卡住 async runtime。

IPC 契約已經有了，不用改：
- `src-tauri/src/ipc.rs`：`cmd::GET_SESSION_ICON = "get_session_icon"`
- `src/types/ipc.ts`：`get_session_icon: { sessionId: string }` → `string | null`

## 檔案
- 修改：`src-tauri/src/commands.rs`
- 修改：`src-tauri/src/lib.rs`（`generate_handler!` 清單）
- 不可修改：其他所有檔案

## 規格

### `src-tauri/src/commands.rs`
1. 檔案開頭的 `use std::time::Duration;` 上面加一行：
```rust
use std::path::PathBuf;
```
2. `use crate::error::AppError;` 下面加一行：
```rust
use crate::icon;
```
3. 檔尾追加（照抄）：
```rust
/// 前端呼叫：`invoke('get_session_icon', { sessionId })`。
/// 只用後端最新快照裡的 `bundle_path`（前端不能指定路徑）。
/// 找不到 session、沒有 bundle、讀不到圖示 → `Ok(None)`（前端改用首字母）。
#[tauri::command]
pub async fn get_session_icon(
    state: State<'_, AppState>,
    session_id: String,
) -> Result<Option<String>, String> {
    let bundle = state
        .latest_snapshot()
        .and_then(|snap| snap.sessions.into_iter().find(|s| s.id == session_id))
        .and_then(|s| s.bundle_path);
    let Some(bundle) = bundle else {
        return Ok(None);
    };
    tauri::async_runtime::spawn_blocking(move || icon::session_icon(&PathBuf::from(bundle)))
        .await
        .map_err(|e| AppError::Os(e.to_string()).into())
}
```

### `src-tauri/src/lib.rs`
`generate_handler!` 清單最後一項 `commands::force_kill_session` 後面加逗號，再加一行 `commands::get_session_icon`：
```rust
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval,
            commands::terminate_session,
            commands::force_kill_session,
            commands::get_session_icon
        ])
```

## 不要做
- 不要讓 command 接受路徑參數。
- 不要改 `ipc.rs`、`src/types/ipc.ts`、`icon.rs`、`killer.rs`。
- 不要新增依賴。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm test:rust
pnpm typecheck
```
預期：全部 62 個 Rust 測試通過、clippy 沒有警告。實機測試（`pnpm tauri dev` 看卡片圖示）等 T43 完成後由 Planner 做。

## 完成後
寫 `tasks/T41-icon-command.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
