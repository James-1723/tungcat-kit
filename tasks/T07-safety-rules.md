# T07 — 安全規則 `safety.rs`

- 里程碑：M1
- 相依：T06（必須先完成）
- 預估規模：小（實作約 45 行 + 測試約 60 行）
- ⚠️ 安全關鍵：Planner 會逐行審查。

## 目標
寫純函式判斷一個行程**能不能被結束**，不能的話回傳原因。之後 Session 分組（T09）與結束行程（M3）都靠它。

## 檔案
- 建立：`src-tauri/src/safety.rs`
- 修改：`src-tauri/src/lib.rs`（只加一行 `pub mod safety;`，按字母順序放在 `pub mod process;` 下面）
- 不可修改：其他所有檔案

## 規格

```rust
//! 安全規則（硬性）。純函式，不做任何系統呼叫（current_uid 除外）。
use crate::ipc::LockReason;
use crate::process::ProcInfo;

/// 名稱完全相等（大小寫敏感）就鎖住。
pub const BLOCKED_NAMES: [&str; 7] = [
    "kernel_task", "launchd", "WindowServer", "loginwindow", "Finder", "Dock", "SystemUIServer",
];

/// 執行檔路徑以這些開頭 → 系統行程，鎖住。
pub const SYSTEM_PATH_PREFIXES: [&str; 4] = ["/System/Library/", "/usr/libexec/", "/usr/sbin/", "/sbin/"];

/// 目前使用者的 uid：`unsafe { libc::getuid() }`
pub fn current_uid() -> u32;

/// 依序檢查，第一個符合的規則決定結果：
/// 1. p.pid == self_pid                         → Some(SelfApp)
/// 2. p.pid <= 1                                → Some(SystemProcess)
/// 3. p.name 在 BLOCKED_NAMES                    → Some(SystemProcess)
/// 4. p.exe 是 Some 且路徑字串以任一 SYSTEM_PATH_PREFIXES 開頭 → Some(SystemProcess)
/// 5. p.uid != Some(current_uid)（含 root=0、別的使用者、讀不到 uid=None） → Some(RootOwned)
/// 6. 其他                                       → None（可以吃）
pub fn lock_reason(p: &ProcInfo, self_pid: u32, current_uid: u32) -> Option<LockReason>;

/// 合併兩個鎖定原因，取比較嚴重的那個。
/// 嚴重度：None < RootOwned < SystemProcess < SelfApp
pub fn merge_lock(a: Option<LockReason>, b: Option<LockReason>) -> Option<LockReason>;
```

路徑比對用 `exe.to_string_lossy()` 再 `starts_with`。

> 為什麼 uid = None 也鎖：實測本機有 ~200 個行程讀不到 uid（屬於其他使用者或系統），這些我們本來也沒權限結束，一律當成不可吃最安全。

### 測試（同檔案底部 `#[cfg(test)] mod tests`）
寫一個 helper：
```rust
fn proc(pid: u32, name: &str, exe: Option<&str>, uid: Option<u32>) -> ProcInfo {
    ProcInfo { pid, name: name.into(), exe: exe.map(std::path::PathBuf::from), uid, memory_bytes: 0 }
}
const ME: u32 = 501;   // 假的 current_uid
const SELF: u32 = 4242; // 假的 self_pid
```
至少這些案例（每個一個 `#[test]`）：
| 輸入 | 預期 |
|---|---|
| `proc(SELF, "tungcat", Some("/x/tungcat"), Some(ME))` | `Some(SelfApp)` |
| `proc(1, "launchd", None, Some(0))` | `Some(SystemProcess)` |
| `proc(0, "kernel_task", None, Some(0))` | `Some(SystemProcess)` |
| 七個 BLOCKED_NAMES 各一（uid = ME, exe = `/Applications/X.app/...`） | 全部 `Some(SystemProcess)` |
| `proc(900, "ControlCenter", Some("/System/Library/CoreServices/ControlCenter.app/Contents/MacOS/ControlCenter"), Some(ME))` | `Some(SystemProcess)` |
| `proc(901, "trustd", Some("/usr/libexec/trustd"), Some(ME))` | `Some(SystemProcess)` |
| `proc(902, "Chrome", Some("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"), Some(0))` | `Some(RootOwned)` |
| 同上但 `uid = None` | `Some(RootOwned)` |
| 同上但 `uid = Some(502)` | `Some(RootOwned)` |
| 同上但 `uid = Some(ME)` | `None` |
| `proc(903, "finder", ...)`（小寫，uid ME, exe `/Applications/finder.app/...`） | `None`（名稱比對大小寫敏感） |
| `merge_lock`：`(None, Some(RootOwned))`→RootOwned；`(Some(SelfApp), Some(SystemProcess))`→SelfApp；`(Some(RootOwned), Some(SystemProcess))`→SystemProcess；`(None, None)`→None | |

## 不要做
- 不要加依賴、不要改 `ipc.rs`（`LockReason` 已存在）。
- 不要在這裡送任何 signal 或讀系統行程；這是純函式模組。
- 不要用 `to_lowercase()` 比對名稱。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml safety
```
預期 `safety::tests::*` 全部 ok。

## 完成後
寫 `tasks/T07-safety-rules.report.md`，**貼上真實的測試輸出**。
