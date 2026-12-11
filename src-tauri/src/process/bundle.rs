//! App bundle 解析：從執行檔路徑找出 `.app` 根目錄並讀取 Info.plist。

use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// 路徑中「第一個」以 `.app` 結尾的元件，連同前面的路徑一起回傳。
/// 找不到回傳 None。
pub fn app_bundle_root(exe: &Path) -> Option<PathBuf> {
    let mut root = PathBuf::new();
    for component in exe.components() {
        root.push(component.as_os_str());
        let name = component.as_os_str().to_string_lossy();
        if name.ends_with(".app") {
            return Some(root);
        }
    }
    None
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct BundleInfo {
    pub id: Option<String>,   // CFBundleIdentifier
    pub name: Option<String>, // CFBundleDisplayName，沒有就 CFBundleName
}

/// 讀 `<root>/Contents/Info.plist`。任何錯誤都回傳 BundleInfo::default()，不 panic。
pub fn read_bundle_info(root: &Path) -> BundleInfo {
    let plist_path = root.join("Contents/Info.plist");
    let Ok(value) = plist::Value::from_file(&plist_path) else {
        return BundleInfo::default();
    };
    let Some(dict) = value.as_dictionary() else {
        return BundleInfo::default();
    };
    let get = |k: &str| {
        dict.get(k)
            .and_then(|v| v.as_string())
            .map(str::to_owned)
            .filter(|s| !s.is_empty())
    };
    let id = get("CFBundleIdentifier");
    let name = get("CFBundleDisplayName").or_else(|| get("CFBundleName"));
    BundleInfo { id, name }
}

/// 以 root 路徑為 key 的快取，同一個 App 只讀一次 plist。
#[derive(Debug, Default)]
pub struct BundleCache {
    map: HashMap<PathBuf, BundleInfo>,
}

impl BundleCache {
    pub fn new() -> Self {
        BundleCache {
            map: HashMap::new(),
        }
    }

    /// 有就回傳 clone；沒有就 read_bundle_info 後存起來再回傳 clone。
    pub fn get(&mut self, root: &Path) -> BundleInfo {
        if let Some(info) = self.map.get(root) {
            return info.clone();
        }
        let info = read_bundle_info(root);
        self.map.insert(root.to_path_buf(), info.clone());
        info
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_app_bundle_root_nested_helper() {
        let exe = Path::new(
            "/Applications/Google Chrome.app/Contents/Frameworks/\
             Chrome Helper.app/Contents/MacOS/x",
        );
        assert_eq!(
            app_bundle_root(exe),
            Some(PathBuf::from("/Applications/Google Chrome.app"))
        );
    }

    #[test]
    fn test_app_bundle_root_simple() {
        let exe = Path::new("/Applications/Slack.app/Contents/MacOS/Slack");
        assert_eq!(
            app_bundle_root(exe),
            Some(PathBuf::from("/Applications/Slack.app"))
        );
    }

    #[test]
    fn test_app_bundle_root_no_app() {
        let exe = Path::new("/usr/local/bin/node");
        assert_eq!(app_bundle_root(exe), None);
    }

    #[test]
    fn test_app_bundle_root_application_not_app() {
        let exe = Path::new("/Users/x/app.application/bin/y");
        assert_eq!(app_bundle_root(exe), None);
    }

    #[test]
    fn test_read_bundle_info_calculator() {
        let root = Path::new("/System/Applications/Calculator.app");
        let info = read_bundle_info(root);
        assert_eq!(info.id, Some("com.apple.calculator".to_string()));
        assert!(info.name.is_some());
    }

    #[test]
    fn test_read_bundle_info_nonexistent() {
        let root = Path::new("/nonexistent/Nope.app");
        let info = read_bundle_info(root);
        assert_eq!(info, BundleInfo::default());
    }

    #[test]
    fn test_bundle_cache() {
        let mut cache = BundleCache::new();
        let root = Path::new("/System/Applications/Calculator.app");
        let info1 = cache.get(root);
        let info2 = cache.get(root);
        assert_eq!(info1, info2);
    }
}
