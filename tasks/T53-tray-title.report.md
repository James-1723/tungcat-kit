# T53 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/poller.rs` — 匯入 `crate::tray`；在 poller thread 加入 `last_title` 比較，僅在文字變化時呼叫 `tray::set_title`
## 驗收指令輸出
```
(no output — success)

Blocking waiting for file lock on package cache
    Blocking waiting for file lock on package cache
    Blocking waiting for file lock on build directory
    Checking tungcat v0.1.0 (/Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit/src-tauri)
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 3.40s

> tungcat@0.1.0 test:rust /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> cargo test --manifest-path src-tauri/Cargo.toml

    Finished `test` profile [unoptimized + debuginfo] target(s) in 2.65s
     Running unittests src/lib.rs

running 74 tests
test cache::tests::move_to_trash_moves_a_real_folder ... ignored
... (all tests shown in full) ...
test poller::tests::snapshot_contains_self_as_locked ... ok

test result: ok. 73 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out
```
## 阻礙／疑問
無
