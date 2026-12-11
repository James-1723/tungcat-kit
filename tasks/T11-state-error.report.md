# T11 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/state.rs` — 建立，實作 `AppState`（共用狀態：latest snapshot、poll interval、pid/uid）+ 3 個測試
- `src-tauri/src/error.rs` — 建立，實作 `AppError` enum（5 個 variant）+ `From<AppError> for String` + 5 個測試
- `src-tauri/src/lib.rs` — 加入 `pub mod error;` 與 `pub mod state;`（字母順序）
## 驗收指令輸出
```
$ cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
(no output — pass)

$ cargo test --manifest-path src-tauri/Cargo.toml state::
running 3 tests
test state::tests::set_interval_ms_clamps ... ok
test state::tests::new_defaults ... ok
test state::tests::store_and_get_snapshot ... ok
test result: ok. 3 passed; 0 failed; 0 ignored; 0 measured; 40 filtered out

$ cargo test --manifest-path src-tauri/Cargo.toml error::
running 5 tests
test error::tests::no_matching_pids_string ... ok
test error::tests::no_cache_string ... ok
test error::tests::session_not_found_string ... ok
test error::tests::session_locked_string ... ok
test error::tests::os_string ... ok
test result: ok. 5 passed; 0 failed; 0 ignored; 0 measured; 38 filtered out
```
## 阻礙／疑問
無
