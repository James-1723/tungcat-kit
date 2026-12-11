# T34 — 結束行程（三）：`terminate_session` / `force_kill_session` commands

- 里程碑：M3
- 相依：T33
- 預估規模：小（約 60 行，照抄）
- ⚠️ Planner 會審查。

## 目標
把 `killer::execute` 包成兩個 **async** Tauri command 並註冊，讓前端可以 `invoke('terminate_session', { req })`。等待 3 秒的工作放在 blocking thread（`spawn_blocking`），不要卡住 Tauri 的 async runtime。

## 檔案
- 修改：`src-tauri/src/commands.rs`
- 修改：`src-tauri/src/lib.rs`（只改 `generate_handler!` 的清單）
- 不可修改：其他所有檔案

## 規格

### 1. `commands.rs` 開頭的 import 換成
```rust
use std::time::Duration;

use tauri::State;

use crate::error::AppError;
use crate::ipc::{KillSignal, MemorySnapshot, TerminateRequest, TerminateResult, TERM_GRACE_MS};
use crate::killer;
use crate::state::AppState;
```

### 2. 在檔案最後加上（照抄；原本的 `get_snapshot`、`set_poll_interval` 不要動）
```rust
/// SIGKILL 後最多等多久確認結束。
const KILL_WAIT_MS: u64 = 1_000;

/// 前端呼叫：`invoke('terminate_session', { req: { sessionId, expectedPids } })`
/// SIGTERM，最多等 TERM_GRACE_MS（3 秒），回報 survivors。
#[tauri::command]
pub async fn terminate_session(
    state: State<'_, AppState>,
    req: TerminateRequest,
) -> Result<TerminateResult, String> {
    run_kill(&state, req, KillSignal::Term, TERM_GRACE_MS).await
}

/// 只在使用者二次確認後由前端呼叫。SIGKILL，最多等 KILL_WAIT_MS。
#[tauri::command]
pub async fn force_kill_session(
    state: State<'_, AppState>,
    req: TerminateRequest,
) -> Result<TerminateResult, String> {
    run_kill(&state, req, KillSignal::Kill, KILL_WAIT_MS).await
}

/// 從 state 取出需要的資料（全部 clone 成 owned），在 blocking thread 跑 killer::execute。
async fn run_kill(
    state: &AppState,
    req: TerminateRequest,
    signal: KillSignal,
    wait_ms: u64,
) -> Result<TerminateResult, String> {
    let session = state
        .latest_snapshot()
        .and_then(|snap| snap.sessions.into_iter().find(|s| s.id == req.session_id));
    let self_pid = state.self_pid;
    let uid = state.current_uid;
    let joined = tauri::async_runtime::spawn_blocking(move || {
        killer::execute(
            &req,
            session.as_ref(),
            self_pid,
            uid,
            signal,
            Duration::from_millis(wait_ms),
        )
    })
    .await;
    match joined {
        Ok(result) => result.map_err(String::from),
        Err(e) => Err(AppError::Os(e.to_string()).into()),
    }
}
```

說明：
- 參數名必須叫 `req`：前端傳 `{ req: { sessionId, expectedPids } }`，`TerminateRequest` 已有 `#[serde(rename_all = "camelCase")]`。
- async command 有借用參數（`State<'_, _>`）時，回傳型別**必須**是 `Result`，這裡已經是。
- `session` 從後端自己最新的 snapshot 找，**不信任前端**傳來的 session 內容；前端只給 id 與 pid。

### 3. `lib.rs` 的 `generate_handler!` 改成
```rust
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval,
            commands::terminate_session,
            commands::force_kill_session
        ])
```

## 不要做
- 不要改 `ipc.rs`、`killer.rs`、`tauri.conf.json`、`capabilities/`。
- 不要在 command 裡直接呼叫 `libc`；全部經過 `killer::execute`。
- 不要用 `std::thread::sleep` 在 async fn 裡等（要用 `spawn_blocking`，已經寫好了）。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm test:rust
pnpm typecheck
```
手動（Planner 在 P08 做實機測試，你不用做）：`pnpm tauri dev` 能啟動、沒有 panic。

## 完成後
寫 `tasks/T34-kill-commands.report.md`，**貼上真實的指令輸出**。
