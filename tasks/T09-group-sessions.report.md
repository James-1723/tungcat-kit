# T09 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/process/group.rs` — 新增，實作 `group_sessions` 函式與 7 個測試案例
- `src-tauri/src/process/mod.rs` — 新增 `pub mod group;`
## 驗收指令輸出
```bash
$ cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
(no output)

$ cargo test --manifest-path src-tauri/Cargo.toml group
running 7 tests
test process::group::tests::test_self_app_lock ... ok
test process::group::tests::test_no_plist ... ok
test process::group::tests::test_no_exe ... ok
test process::group::tests::test_chrome_merge ... ok
test process::group::tests::test_sorting ... ok
test process::group::tests::test_non_app_binary ... ok
test process::group::tests::test_lock_infection ... ok

test result: ok. 7 passed; 0 failed; 0 ignored; 0 measured; 26 filtered out
```
## 阻礙／疑問
無
