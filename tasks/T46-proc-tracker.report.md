# T46 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/process/mod.rs` — 新增 `list_all_pids`、`identity`、`resident_bytes` 函式與 `ProcTracker` 結構體，以及三個新測試
- `src-tauri/src/poller.rs` — 將 import 改為 `ProcTracker`，新增 `tracker` 欄位，`snapshot()` 改用 `self.tracker.collect`
## 驗收指令輸出
```
# cargo fmt --check
（無輸出，通過）

# cargo clippy --all-targets -- -D warnings
Compiling tungcat v0.1.0
Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.79s

# cargo test（第 1 次）
running 65 tests
test result: ok. 65 passed; 0 failed

# cargo test（第 2 次）
running 65 tests
test result: ok. 65 passed; 0 failed

# cargo test（第 3 次）
running 65 tests
test result: ok. 65 passed; 0 failed

# pgrep -x sleep
no leftover sleep
```
## 阻礙／疑問
無
