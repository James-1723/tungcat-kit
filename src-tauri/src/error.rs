//! 後端錯誤型別。

use thiserror::Error;

/// 每個 variant 的 Display 都以 ipc::err 的代碼開頭，格式 "<代碼>: <細節>"。
#[derive(Debug, Error)]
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
    fn from(e: AppError) -> Self {
        e.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::err;

    #[test]
    fn session_not_found_string() {
        let s: String = AppError::SessionNotFound("Finder".into()).into();
        assert!(s.starts_with(err::SESSION_NOT_FOUND));
        assert_eq!(s, "session-not-found: Finder");
    }

    #[test]
    fn session_locked_string() {
        let s: String = AppError::SessionLocked("Finder".into()).into();
        assert!(s.starts_with(err::SESSION_LOCKED));
        assert_eq!(s, "session-locked: Finder");
    }

    #[test]
    fn no_matching_pids_string() {
        let s: String = AppError::NoMatchingPids("no pid".into()).into();
        assert!(s.starts_with(err::NO_MATCHING_PIDS));
        assert_eq!(s, "no-matching-pids: no pid");
    }

    #[test]
    fn no_cache_string() {
        let s: String = AppError::NoCache("no cache".into()).into();
        assert!(s.starts_with(err::NO_CACHE));
        assert_eq!(s, "no-cache: no cache");
    }

    #[test]
    fn os_string() {
        let s: String = AppError::Os("syscall fail".into()).into();
        assert!(s.starts_with(err::OS_ERROR));
        assert_eq!(s, "os-error: syscall fail");
    }
}
