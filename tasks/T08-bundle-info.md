# T08 — App bundle 解析 `process/bundle.rs`

- 里程碑：M1
- 相依：T07（Rust 任務依序做）
- 預估規模：小（實作約 45 行 + 測試約 40 行）

## 目標
從執行檔路徑找出它屬於哪個 `.app`，並讀出該 App 的 bundle id 與顯示名稱（帶快取）。

## 檔案
- 建立：`src-tauri/src/process/bundle.rs`
- 修改：`src-tauri/src/process/mod.rs`（只在最上面 `//!` 註解下方加一行 `pub mod bundle;`）
- 不可修改：其他所有檔案

## 規格

```rust
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// 路徑中「第一個」以 `.app` 結尾的元件，連同前面的路徑一起回傳。
/// 找不到回傳 None。
/// 例：/Applications/Google Chrome.app/Contents/Frameworks/.../Google Chrome Helper.app/Contents/MacOS/x
///   → /Applications/Google Chrome.app
/// 做法：建一個空 PathBuf，逐個 `exe.components()` push，
///       push 完檢查 `c.as_os_str().to_string_lossy().ends_with(".app")`，是就 return。
pub fn app_bundle_root(exe: &Path) -> Option<PathBuf>;

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct BundleInfo {
    pub id: Option<String>,    // CFBundleIdentifier
    pub name: Option<String>,  // CFBundleDisplayName，沒有就 CFBundleName
}

/// 讀 `<root>/Contents/Info.plist`。任何錯誤（檔案不存在、格式錯）都回傳 BundleInfo::default()，不 panic。
/// 空字串當作 None。
pub fn read_bundle_info(root: &Path) -> BundleInfo;

/// 以 root 路徑為 key 的快取，同一個 App 只讀一次 plist。
#[derive(Debug, Default)]
pub struct BundleCache {
    map: HashMap<PathBuf, BundleInfo>,
}

impl BundleCache {
    pub fn new() -> Self;
    /// 有就回傳 clone；沒有就 read_bundle_info 後存起來再回傳 clone。
    pub fn get(&mut self, root: &Path) -> BundleInfo;
}
```

讀 plist 的寫法（plist 1.x）：
```rust
let Ok(value) = plist::Value::from_file(root.join("Contents/Info.plist")) else {
    return BundleInfo::default();
};
let Some(dict) = value.as_dictionary() else { return BundleInfo::default() };
let get = |k: &str| {
    dict.get(k).and_then(|v| v.as_string()).map(str::to_owned).filter(|s| !s.is_empty())
};
```

### 測試（同檔案底部）
- `app_bundle_root`：
  - Chrome 巢狀 helper 路徑（上面的例子）→ `/Applications/Google Chrome.app`
  - `/Applications/Slack.app/Contents/MacOS/Slack` → `/Applications/Slack.app`
  - `/usr/local/bin/node` → `None`
  - `/Users/x/app.application/bin/y` → `None`（`.application` 不是 `.app` 結尾）
- `read_bundle_info(Path::new("/System/Applications/Calculator.app"))`：`id == Some("com.apple.calculator")`，`name.is_some()`。
- `read_bundle_info(Path::new("/nonexistent/Nope.app"))` → `BundleInfo::default()`。
- `BundleCache`：對 Calculator 呼叫 `get` 兩次，結果相等。

## 不要做
- 不要加依賴（`plist` 已在 T06 加好）。
- 不要讀 `/System` 以外的系統設定檔；只讀傳進來的 root 底下的 `Info.plist`。
- 不要改 `mod.rs` 除了加那一行。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml bundle
```

## 完成後
寫 `tasks/T08-bundle-info.report.md`，**貼上真實的測試輸出**。
