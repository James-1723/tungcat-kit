//! TungCat IPC 型別契約（Rust 端）。
//!
//! **Planner 維護，Executor 不要修改。** 需要改動請寫在任務報告的「阻礙／疑問」。
//! 前端對應檔：`src/types/ipc.ts`。兩邊欄位名稱、enum 字串必須逐字一致。
//!
//! 規則：
//! - 所有 struct / enum 都用 `#[serde(rename_all = "camelCase")]`。
//! - 所有記憶體數值單位都是 **bytes**（`u64`）。
//! - `Option<T>` 序列化成 JSON `null`（前端型別寫成 `T | null`）。
//! - Tauri command 一律回傳 `Result<T, String>`；錯誤字串使用下方 `err` 模組的常數。

#![allow(dead_code)]

use serde::{Deserialize, Serialize};

// ───────────────────────── 常數 ─────────────────────────

/// 後端背景 thread 每次輪詢後 emit 的事件。payload = [`MemorySnapshot`]。
pub const EVENT_SNAPSHOT: &str = "tungcat:snapshot";

pub const POLL_INTERVAL_DEFAULT_MS: u32 = 2_000;
pub const POLL_INTERVAL_MIN_MS: u32 = 1_000;
pub const POLL_INTERVAL_MAX_MS: u32 = 10_000;

/// SIGTERM 之後最多等多久再回報倖存者（PRD §7：3 秒）。
pub const TERM_GRACE_MS: u64 = 3_000;

/// Command 名稱（前端 `invoke()` 用的字串）。
pub mod cmd {
    pub const GET_SNAPSHOT: &str = "get_snapshot";
    pub const SET_POLL_INTERVAL: &str = "set_poll_interval";
    pub const TERMINATE_SESSION: &str = "terminate_session";
    pub const FORCE_KILL_SESSION: &str = "force_kill_session";
    pub const GET_SESSION_ICON: &str = "get_session_icon";
    pub const GET_CACHE_INFO: &str = "get_cache_info";
    pub const TRASH_CACHE: &str = "trash_cache";
}

/// Command 回傳 `Err(String)` 時使用的錯誤代碼（字串開頭即代碼，可接 `: 細節`）。
pub mod err {
    /// 找不到這個 session（可能已經結束或重新分組）。
    pub const SESSION_NOT_FOUND: &str = "session-not-found";
    /// session 被安全規則鎖住，不可結束。
    pub const SESSION_LOCKED: &str = "session-locked";
    /// 請求的 pid 與後端目前看到的 session 沒有交集。
    pub const NO_MATCHING_PIDS: &str = "no-matching-pids";
    /// 這個 session 沒有可清的快取資料夾。
    pub const NO_CACHE: &str = "no-cache";
    /// 送 signal 或系統呼叫失敗。
    pub const OS_ERROR: &str = "os-error";
}

// ───────────────────────── 記憶體 ─────────────────────────

/// 系統記憶體壓力（對應 `kern.memorystatus_vm_pressure_level`：1/2/4）。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MemoryPressure {
    Normal,
    Warning,
    Critical,
}

/// 整機記憶體統計，單位 bytes。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryStats {
    /// 實體記憶體總量。
    pub total_bytes: u64,
    /// 已使用 = app + wired + compressed（與「活動監視器」一致）。
    pub used_bytes: u64,
    /// App memory（internal − purgeable 頁）。
    pub app_bytes: u64,
    /// Wired memory。
    pub wired_bytes: u64,
    /// 被壓縮器佔用的記憶體。
    pub compressed_bytes: u64,
    /// 已使用的 swap。
    pub swap_used_bytes: u64,
    pub pressure: MemoryPressure,
}

// ───────────────────────── Session ─────────────────────────

/// 為什麼這個 session 不能被吃。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LockReason {
    /// 名稱在系統黑名單（kernel_task、launchd、WindowServer、loginwindow、Finder、Dock、SystemUIServer）。
    SystemProcess,
    /// 行程擁有者是 root（uid 0）。
    RootOwned,
    /// TungCat 自己。
    SelfApp,
}

/// 以 App 為單位分組的行程集合（一張卡片）。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    /// 穩定 id：有 bundle id 用 bundle id（如 `com.google.Chrome`），
    /// 否則 `exe:<執行檔絕對路徑>`，再不行 `pid:<pid>`。
    pub id: String,
    /// 顯示名稱（`CFBundleName` → `.app` 資料夾名 → 行程名）。
    pub name: String,
    pub bundle_id: Option<String>,
    /// 最外層 `.app` 的絕對路徑，例如 `/Applications/Google Chrome.app`。
    pub bundle_path: Option<String>,
    /// 所有行程的記憶體加總（bytes）。
    pub memory_bytes: u64,
    pub process_count: u32,
    /// 這組裡的所有 pid，由大到小依記憶體排序。
    pub pids: Vec<u32>,
    /// `Some` = 鎖住（不可拖曳、不可結束）。任一行程被鎖，整組就鎖。
    pub lock: Option<LockReason>,
}

/// `EVENT_SNAPSHOT` 的 payload，也是 `get_snapshot` 的回傳值。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemorySnapshot {
    /// Unix epoch 毫秒。
    pub taken_at_ms: u64,
    pub stats: MemoryStats,
    /// 依 `memory_bytes` 由大到小排序。
    pub sessions: Vec<Session>,
}

// ───────────────────────── 結束行程 ─────────────────────────

/// `terminate_session` / `force_kill_session` 的參數。
/// 後端只會對「`expected_pids` ∩ 後端當下該 session 的 pid」送 signal，
/// 並且每個 pid 送之前都會重新檢查安全規則。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminateRequest {
    pub session_id: String,
    pub expected_pids: Vec<u32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum KillSignal {
    /// SIGTERM（15）
    Term,
    /// SIGKILL（9）
    Kill,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminateResult {
    pub session_id: String,
    pub signal: KillSignal,
    /// 已確認結束的 pid。
    pub exited_pids: Vec<u32>,
    /// 等待期限後仍存活的 pid（前端據此詢問是否 SIGKILL）。
    pub survivor_pids: Vec<u32>,
    /// 沒有送 signal 的 pid（已不存在、不屬於該 session、或被安全規則擋下）。
    pub skipped_pids: Vec<u32>,
    /// `exited_pids` 在送 signal 前量到的記憶體加總（bytes）。
    pub freed_bytes: u64,
}

// ───────────────────────── 快取（M5，選做） ─────────────────────────

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheInfo {
    pub session_id: String,
    pub bundle_id: String,
    /// `~/Library/Caches/<bundle-id>` 的絕對路徑。
    pub path: String,
    pub bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheTrashResult {
    pub session_id: String,
    pub path: String,
    /// 移到垃圾桶的資料大小（bytes）。不是直接刪除。
    pub trashed_bytes: u64,
}

// ───────────────────────── 契約測試 ─────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn session_serializes_camel_case() {
        let s = Session {
            id: "com.example.App".into(),
            name: "App".into(),
            bundle_id: Some("com.example.App".into()),
            bundle_path: None,
            memory_bytes: 1024,
            process_count: 2,
            pids: vec![10, 11],
            lock: Some(LockReason::RootOwned),
        };
        let v = serde_json::to_value(&s).unwrap();
        assert_eq!(
            v,
            json!({
                "id": "com.example.App",
                "name": "App",
                "bundleId": "com.example.App",
                "bundlePath": null,
                "memoryBytes": 1024,
                "processCount": 2,
                "pids": [10, 11],
                "lock": "rootOwned"
            })
        );
    }

    #[test]
    fn enums_serialize_as_camel_case_strings() {
        assert_eq!(
            serde_json::to_value(MemoryPressure::Critical).unwrap(),
            json!("critical")
        );
        assert_eq!(
            serde_json::to_value(LockReason::SelfApp).unwrap(),
            json!("selfApp")
        );
        assert_eq!(
            serde_json::to_value(KillSignal::Term).unwrap(),
            json!("term")
        );
    }

    #[test]
    fn terminate_request_deserializes_from_camel_case() {
        let r: TerminateRequest =
            serde_json::from_value(json!({ "sessionId": "x", "expectedPids": [1, 2] })).unwrap();
        assert_eq!(r.session_id, "x");
        assert_eq!(r.expected_pids, vec![1, 2]);
    }
}
