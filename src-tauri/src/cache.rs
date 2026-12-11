//! 「只吃快取」：量 `~/Library/Caches/<bundle-id>` 的大小，確認後移到垃圾桶（不直接刪除）。
//!
//! 安全規則：
//! - 路徑只由「家目錄 + Library/Caches + 後端快照裡的 bundle id」組成，前端不能指定路徑。
//! - bundle id 只允許英數字、`.`、`-`、`_`，不可以 `.` 開頭，不可以含 `..`。
//! - 快取資料夾本身是 symlink、或不是資料夾 → 當作沒有快取。
//! - 計算大小時不跟隨 symlink。
//! - 鎖住的 session 一律拒絕。
//! - 只移到垃圾桶（NSFileManager `trashItemAtURL`），不呼叫任何刪除 API。

use std::fs;
use std::path::{Path, PathBuf};

use trash::macos::{DeleteMethod, TrashContextExtMacos};

use crate::error::AppError;
use crate::ipc::{CacheInfo, CacheTrashResult, Session};

/// bundle id 最長幾個字元（macOS 檔名上限 255）。
pub const MAX_BUNDLE_ID_LEN: usize = 255;
/// 遞迴計算大小時最多往下幾層（防止異常深的資料夾）。
const MAX_DEPTH: usize = 64;

/// bundle id 能不能安全地當成 `Caches/` 底下的一個資料夾名稱。
pub fn valid_bundle_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= MAX_BUNDLE_ID_LEN
        && !id.starts_with('.')
        && !id.contains("..")
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

/// 目前使用者的家目錄（`$HOME`，必須是絕對路徑）。
pub fn home_dir() -> Option<PathBuf> {
    let home = PathBuf::from(std::env::var_os("HOME")?);
    if home.is_absolute() {
        Some(home)
    } else {
        None
    }
}

/// `<home>/Library/Caches/<bundle_id>`。bundle id 不合法、不存在、不是資料夾、是 symlink → `None`。
pub fn cache_dir(home: &Path, bundle_id: &str) -> Option<PathBuf> {
    if !valid_bundle_id(bundle_id) {
        return None;
    }
    let dir = home.join("Library").join("Caches").join(bundle_id);
    // symlink_metadata 不跟隨 symlink：symlink 的 is_dir() 是 false。
    let meta = fs::symlink_metadata(&dir).ok()?;
    if meta.is_dir() {
        Some(dir)
    } else {
        None
    }
}

/// 遞迴加總一般檔案的大小（bytes）。不跟隨 symlink；讀不到的項目略過。
pub fn dir_size(dir: &Path) -> u64 {
    walk(dir, 0)
}

fn walk(dir: &Path, depth: usize) -> u64 {
    if depth > MAX_DEPTH {
        return 0;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    let mut total = 0u64;
    for entry in entries.flatten() {
        // DirEntry::metadata 在 macOS 不跟隨 symlink。
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if meta.is_dir() {
            total = total.saturating_add(walk(&entry.path(), depth + 1));
        } else if meta.is_file() {
            total = total.saturating_add(meta.len());
        }
    }
    total
}

/// 鎖住 → `Err(SessionLocked)`；沒有 bundle id、沒有快取資料夾、資料夾是空的 → `Ok(None)`。
pub fn cache_info(home: &Path, session: &Session) -> Result<Option<CacheInfo>, AppError> {
    if session.lock.is_some() {
        return Err(AppError::SessionLocked(session.name.clone()));
    }
    let Some(bundle_id) = session.bundle_id.as_deref() else {
        return Ok(None);
    };
    let Some(dir) = cache_dir(home, bundle_id) else {
        return Ok(None);
    };
    let bytes = dir_size(&dir);
    if bytes == 0 {
        return Ok(None);
    }
    Ok(Some(CacheInfo {
        session_id: session.id.clone(),
        bundle_id: bundle_id.to_string(),
        path: dir.to_string_lossy().into_owned(),
        bytes,
    }))
}

/// 重新量一次大小，再用 `trash` 把整個快取資料夾移走。
/// `trash` 由呼叫端提供（正式用 [`move_to_trash`]，測試傳假的）。
/// 沒有快取 → `Err(NoCache)`，而且不會呼叫 `trash`。
pub fn trash_cache(
    home: &Path,
    session: &Session,
    trash: impl FnOnce(&Path) -> Result<(), String>,
) -> Result<CacheTrashResult, AppError> {
    let info = cache_info(home, session)?.ok_or_else(|| AppError::NoCache(session.name.clone()))?;
    trash(Path::new(&info.path)).map_err(AppError::Os)?;
    Ok(CacheTrashResult {
        session_id: info.session_id,
        path: info.path,
        trashed_bytes: info.bytes,
    })
}

/// 用 NSFileManager `trashItemAtURL` 移到垃圾桶（不跑 osascript、不需要額外權限）。
pub fn move_to_trash(path: &Path) -> Result<(), String> {
    let mut ctx = trash::TrashContext::default();
    ctx.set_delete_method(DeleteMethod::NsFileManager);
    ctx.delete(path).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::LockReason;
    use std::cell::Cell;
    use std::os::unix::fs::symlink;

    /// 每個測試一個獨立的假家目錄（測試結束時刪除）。
    struct FakeHome(PathBuf);

    impl FakeHome {
        fn new(tag: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("tungcat-cache-{}-{}", tag, std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(dir.join("Library/Caches")).unwrap();
            FakeHome(dir)
        }
        fn caches(&self) -> PathBuf {
            self.0.join("Library/Caches")
        }
    }

    impl Drop for FakeHome {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn write(path: &Path, len: usize) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, vec![b'x'; len]).unwrap();
    }

    fn session(bundle_id: Option<&str>, lock: Option<LockReason>) -> Session {
        Session {
            id: "com.foo".into(),
            name: "Foo".into(),
            bundle_id: bundle_id.map(String::from),
            bundle_path: Some("/Applications/Foo.app".into()),
            memory_bytes: 0,
            process_count: 1,
            pids: vec![10],
            lock,
        }
    }

    #[test]
    fn bundle_id_validation() {
        for ok in [
            "com.foo",
            "com.google.Chrome",
            "org.mozilla.firefox",
            "a-b_c.9",
        ] {
            assert!(valid_bundle_id(ok), "{ok}");
        }
        let long = "a".repeat(MAX_BUNDLE_ID_LEN + 1);
        for bad in [
            "",
            ".",
            "..",
            ".hidden",
            "a..b",
            "a/b",
            "../x",
            "a b",
            "中文",
            long.as_str(),
        ] {
            assert!(!valid_bundle_id(bad), "{bad}");
        }
    }

    #[test]
    fn cache_dir_only_accepts_real_directories() {
        let home = FakeHome::new("dir");
        assert_eq!(cache_dir(&home.0, "com.foo"), None); // 不存在
        write(&home.caches().join("com.file"), 1);
        assert_eq!(cache_dir(&home.0, "com.file"), None); // 是檔案
        fs::create_dir_all(home.0.join("elsewhere")).unwrap();
        symlink(home.0.join("elsewhere"), home.caches().join("com.link")).unwrap();
        assert_eq!(cache_dir(&home.0, "com.link"), None); // 是 symlink
        fs::create_dir_all(home.caches().join("com.foo")).unwrap();
        assert_eq!(
            cache_dir(&home.0, "com.foo"),
            Some(home.caches().join("com.foo"))
        );
        assert_eq!(cache_dir(&home.0, ".."), None); // 不合法的 id
    }

    #[test]
    fn dir_size_sums_nested_files_and_skips_symlinks() {
        let home = FakeHome::new("size");
        let dir = home.caches().join("com.foo");
        write(&dir.join("a.bin"), 100);
        write(&dir.join("sub/b.bin"), 20);
        write(&dir.join("sub/deeper/c.bin"), 3);
        write(&home.0.join("big.bin"), 5000);
        symlink(home.0.join("big.bin"), dir.join("link.bin")).unwrap();
        symlink(&home.0, dir.join("link-dir")).unwrap();
        assert_eq!(dir_size(&dir), 123);
        assert_eq!(dir_size(&home.0.join("missing")), 0);
    }

    #[test]
    fn cache_info_rules() {
        let home = FakeHome::new("info");
        let locked = session(Some("com.foo"), Some(LockReason::SystemProcess));
        assert!(cache_info(&home.0, &locked)
            .unwrap_err()
            .to_string()
            .starts_with("session-locked"));
        assert_eq!(cache_info(&home.0, &session(None, None)).unwrap(), None);
        assert_eq!(
            cache_info(&home.0, &session(Some("com.foo"), None)).unwrap(),
            None
        );
        fs::create_dir_all(home.caches().join("com.foo")).unwrap();
        assert_eq!(
            cache_info(&home.0, &session(Some("com.foo"), None)).unwrap(),
            None
        ); // 空的
        write(&home.caches().join("com.foo/x.bin"), 42);
        let info = cache_info(&home.0, &session(Some("com.foo"), None))
            .unwrap()
            .unwrap();
        assert_eq!(info.session_id, "com.foo");
        assert_eq!(info.bundle_id, "com.foo");
        assert_eq!(info.path, home.caches().join("com.foo").to_string_lossy());
        assert_eq!(info.bytes, 42);
    }

    #[test]
    fn trash_cache_calls_trash_with_the_cache_dir() {
        let home = FakeHome::new("trash");
        write(&home.caches().join("com.foo/x.bin"), 7);
        let called = Cell::new(false);
        let r = trash_cache(&home.0, &session(Some("com.foo"), None), |p| {
            assert_eq!(p, home.caches().join("com.foo"));
            called.set(true);
            Ok(())
        })
        .unwrap();
        assert!(called.get());
        assert_eq!(r.session_id, "com.foo");
        assert_eq!(r.trashed_bytes, 7);
        // 假的 trash 沒有真的移走，檔案應該還在
        assert!(home.caches().join("com.foo/x.bin").exists());
    }

    #[test]
    fn trash_cache_errors() {
        let home = FakeHome::new("trasherr");
        let never = |_: &Path| -> Result<(), String> { panic!("trash must not be called") };
        let e = trash_cache(&home.0, &session(Some("com.foo"), None), never).unwrap_err();
        assert!(e.to_string().starts_with("no-cache"));
        let locked = session(Some("com.foo"), Some(LockReason::SelfApp));
        let e = trash_cache(&home.0, &locked, never).unwrap_err();
        assert!(e.to_string().starts_with("session-locked"));
        write(&home.caches().join("com.foo/x.bin"), 1);
        let e = trash_cache(&home.0, &session(Some("com.foo"), None), |_| {
            Err("boom".into())
        })
        .unwrap_err();
        assert_eq!(e.to_string(), "os-error: boom");
    }

    /// 會在垃圾桶留下一個 `tungcat-test-trash` 資料夾，所以平常略過；
    /// 審查時用 `cargo test -- --ignored move_to_trash` 跑。
    #[test]
    #[ignore]
    fn move_to_trash_moves_a_real_folder() {
        // 真的移一個暫存資料夾到垃圾桶（名稱帶 pid，內容只有 1 byte）。
        let home = FakeHome::new("realtrash");
        let dir = home.0.join("tungcat-test-trash");
        write(&dir.join("x"), 1);
        move_to_trash(&dir).unwrap();
        assert!(!dir.exists());
    }
}
