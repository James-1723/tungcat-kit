# T07 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/safety.rs` — 建立安全規則模組，包含 `lock_reason`、`merge_lock`、`current_uid` 純函式與 15 個測試
- `src-tauri/src/lib.rs` — 加一行 `pub mod safety;`
## 驗收指令輸出
```
Finished `test` profile [unoptimized + debuginfo] target(s) in 2.04s
     Running unittests src/lib.rs (src-tauri/target/debug/build/tungcat/5b261f7af57d7e6a/out/tungcat_lib-5b261f7af57d7e6a)

running 15 tests
test safety::tests::test_merge_lock_none_none ... ok
test safety::tests::test_merge_lock_none_rootowned ... ok
test safety::tests::test_merge_lock_rootowned_systemprocess ... ok
test safety::tests::test_merge_lock_selfapp_systemprocess ... ok
test safety::tests::test_case_sensitive ... ok
test safety::tests::test_root_owned_uid_zero ... ok
test safety::tests::test_system_path_prefix_system_library ... ok
test safety::tests::test_root_owned_uid_none ... ok
test safety::tests::test_blocked_names ... ok
test safety::tests::test_self_app ... ok
test safety::tests::test_root_owned_uid_other_user ... ok
test safety::tests::test_system_path_prefix_usr_libexec ... ok
test safety::tests::test_system_process_pid0 ... ok
test safety::tests::test_system_process_pid1 ... ok
test safety::tests::test_unlocked ... ok

test result: ok. 15 passed; 0 failed; 0 ignored; 0 measured; 4 filtered out; finished in 0.00s

     Running unittests src/main.rs (src-tauri/target/debug/build/tungcat/73a5a54d7e6a/out/tungcat-73a5a54d7e6a)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```
## 阻礙／疑問
無
