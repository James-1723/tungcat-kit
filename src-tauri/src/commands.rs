//! Tauri commands（前端可呼叫的函式）。

use tauri::State;

use crate::error::AppError;
use crate::ipc::MemorySnapshot;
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
