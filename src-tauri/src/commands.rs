//! Tauri commands（前端可呼叫的函式）。

use std::path::PathBuf;
use std::time::Duration;

use tauri::State;

use crate::cache;
use crate::error::AppError;
use crate::icon;
use crate::ipc::{
    CacheInfo, CacheTrashResult, KillSignal, MemorySnapshot, Session, TerminateRequest,
    TerminateResult, TERM_GRACE_MS,
};
use crate::killer;
use crate::state::AppState;

/// 回傳最新一份；還沒有（理論上不會發生）回傳 AppError::Os("snapshot not ready")。
#[tauri::command]
pub fn get_snapshot(state: State<'_, AppState>) -> Result<MemorySnapshot, String> {
    state
        .latest_snapshot()
        .ok_or_else(|| AppError::Os("snapshot not ready".to_string()).into())
}

/// 前端呼叫：`invoke('set_poll_interval', { intervalMs: 3000 })`
/// 參數名必須是 interval_ms（Tauri 自動對應 camelCase 的 intervalMs）。
#[tauri::command]
pub fn set_poll_interval(state: State<'_, AppState>, interval_ms: u32) -> Result<u32, String> {
    Ok(state.set_interval_ms(interval_ms))
}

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
