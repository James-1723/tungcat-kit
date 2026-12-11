# T09 — 行程分組成 Session `process/group.rs`

- 里程碑：M1
- 相依：T07、T08（必須先完成）
- 預估規模：中小（實作約 55 行 + 測試約 70 行）

## 目標
把一堆 `ProcInfo` 依 App 分組成 `ipc::Session`（一張卡片 = 一個 Session），算出記憶體加總、行程數、鎖定原因，並排序。

## 檔案
- 建立：`src-tauri/src/process/group.rs`
- 修改：`src-tauri/src/process/mod.rs`（在 `pub mod bundle;` 下面加一行 `pub mod group;`）
- 不可修改：其他所有檔案

## 規格

```rust
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use crate::ipc::Session;
use crate::process::bundle::{app_bundle_root, BundleInfo};
use crate::process::ProcInfo;
use crate::safety::{lock_reason, merge_lock};

/// `lookup` 給 .app root 回傳 BundleInfo（正式環境傳 BundleCache::get，測試傳假的 closure）。
pub fn group_sessions(
    procs: &[ProcInfo],
    self_pid: u32,
    current_uid: u32,
    mut lookup: impl FnMut(&Path) -> BundleInfo,
) -> Vec<Session>;
```

`ipc::Session` 欄位（已存在，不要改）：
```rust
pub struct Session {
    pub id: String, pub name: String,
    pub bundle_id: Option<String>, pub bundle_path: Option<String>,
    pub memory_bytes: u64, pub process_count: u32,
    pub pids: Vec<u32>, pub lock: Option<LockReason>,
}
```

每個行程 `p` 的處理：
1. `root = p.exe.as_deref().and_then(app_bundle_root)`
2. `info = root.as_deref().map(&mut lookup).unwrap_or_default()`
3. **Session id**（依序取第一個有的）：
   - `info.id`（bundle id）
   - `format!("exe:{}", root.display())`
   - `format!("exe:{}", exe.display())`
   - `format!("pid:{}", p.pid)`
4. **名稱**（建立 Session 時決定，以該組第一個遇到的行程為準）：`info.name` → root 的 `file_stem()`（`Slack.app` → `Slack`）→ `p.name`
5. `bundle_id = info.id`，`bundle_path = root` 轉成字串（`r.display().to_string()`）
6. 累加：`memory_bytes += p.memory_bytes`、`process_count += 1`、`lock = merge_lock(lock, lock_reason(p, self_pid, current_uid))`

全部處理完：
- 每個 Session 的 `pids`：依該 pid 的 memory **由大到小**排序，同記憶體時 pid 小的在前。
- Session 清單：依 `memory_bytes` **由大到小**；相同時依 `name` 字母順序。

實作提示：`HashMap<String, (Session, Vec<(u64, u32)>)>`，第二個欄位暫存 `(memory, pid)` 用來排序 pids。

### 測試（同檔案底部）
helper：
```rust
fn p(pid: u32, name: &str, exe: &str, mem_mb: u64) -> ProcInfo {
    ProcInfo { pid, name: name.into(), exe: Some(exe.into()), uid: Some(501), memory_bytes: mem_mb << 20 }
}
fn fake_lookup(root: &Path) -> BundleInfo {
    match root.to_str().unwrap() {
        "/Applications/Google Chrome.app" => BundleInfo { id: Some("com.google.Chrome".into()), name: Some("Google Chrome".into()) },
        _ => BundleInfo::default(),
    }
}
// 呼叫：group_sessions(&procs, 4242, 501, fake_lookup)
```
至少這些案例：
1. **Chrome 合併**：主程式 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`（300MB）+ 兩個 helper `/Applications/Google Chrome.app/Contents/Frameworks/X.framework/Helpers/Google Chrome Helper.app/Contents/MacOS/h`（500MB、100MB）→ 1 個 Session：`id == "com.google.Chrome"`、`name == "Google Chrome"`、`process_count == 3`、`memory_bytes == 900MB`、`pids` 依 500/300/100 的順序、`lock == None`。
2. **沒有 Info.plist 的 App**：`/Applications/Foo.app/Contents/MacOS/foo` → `id == "exe:/Applications/Foo.app"`、`name == "Foo"`、`bundle_id == None`、`bundle_path == Some("/Applications/Foo.app")`。
3. **非 App 執行檔**：兩個 `/usr/local/bin/node`（pid 10、11）→ 合成 1 個，`id == "exe:/usr/local/bin/node"`、`name == "node"`、`bundle_path == None`。
4. **沒有 exe**：`ProcInfo { exe: None, .. }` pid 77 → `id == "pid:77"`。
5. **鎖定傳染**：同一個 App 裡一個行程 `uid: Some(0)` → 整個 Session `lock == Some(RootOwned)`。
6. **自己**：pid 4242 → 該 Session `lock == Some(SelfApp)`。
7. **排序**：三個不同 App 記憶體 100/300/200MB → 輸出順序 300、200、100。

## 不要做
- 不要在這裡讀檔案或呼叫 sysinfo；bundle 資訊只能透過 `lookup` 取得。
- 不要過濾掉任何行程（小行程、鎖住的也要留著；過濾是前端的事）。
- 不要改 `ipc.rs`、`safety.rs`、`bundle.rs`。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml group
```

## 完成後
寫 `tasks/T09-group-sessions.report.md`，**貼上真實的測試輸出**。
