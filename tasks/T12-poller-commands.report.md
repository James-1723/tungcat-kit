# T12 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/poller.rs` — 建立，實作 `Collector`（跨輪詢重用 sysinfo + bundle cache）+ `spawn`（背景 thread 無限輪詢）+ 1 個測試
- `src-tauri/src/commands.rs` — 建立，實作 `get_snapshot` 與 `set_poll_interval` 兩個 Tauri command
- `src-tauri/src/lib.rs` — 加入 `pub mod commands;` 與 `pub mod poller;`（字母順序），改寫 `run()` 加入 `.setup(...)` 與 `.invoke_handler(...)`
## 驗收指令輸出
```
$ cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
(no output — pass)

$ cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture
running 44 tests
test error::tests::no_matching_pids_string ... ok
test error::tests::no_cache_string ... ok
test error::tests::os_string ... ok
test error::tests::session_locked_string ... ok
test error::tests::session_not_found_string ... ok
test ipc::tests::enums_serialize_as_camel_case_strings ... ok
test process::bundle::tests::test_app_bundle_root_application_not_app ... ok
test process::bundle::tests::test_app_bundle_root_nested_helper ... ok
test process::bundle::tests::test_app_bundle_root_no_app ... ok
test process::bundle::tests::test_app_bundle_root_simple ... ok
test memory::tests::test_pressure_from_level ... ok
test ipc::tests::terminate_request_deserializes_from_camel_case ... ok
test process::group::tests::test_no_exe ... ok
test memory::tests::reads_real_memory ... ok
test ipc::tests::session_serializes_camel_case ... ok
test process::group::tests::test_non_app_binary ... ok
test process::group::tests::test_no_plist ... ok
test process::group::tests::test_self_app_lock ... ok
test process::group::tests::test_lock_infection ... ok
test process::group::tests::test_chrome_merge ... ok
test process::group::tests::test_sorting ... ok
test safety::tests::test_blocked_names ... ok
test safety::tests::test_case_sensitive ... ok
test safety::tests::test_merge_lock_none_none ... ok
test safety::tests::test_merge_lock_none_rootowned ... ok
test safety::tests::test_merge_lock_rootowned_systemprocess ... ok
test safety::tests::test_merge_lock_selfapp_systemprocess ... ok
test safety::tests::test_root_owned_uid_none ... ok
test safety::tests::test_root_owned_uid_other_user ... ok
test safety::tests::test_root_owned_uid_zero ... ok
test safety::tests::test_self_app ... ok
test safety::tests::test_system_path_prefix_system_library ... ok
test safety::tests::test_system_path_prefix_usr_libexec ... ok
test safety::tests::test_system_process_pid0 ... ok
test safety::tests::test_system_process_pid1 ... ok
test safety::tests::test_unlocked ... ok
test state::tests::new_defaults ... ok
test state::tests::set_interval_ms_clamps ... ok
test process::bundle::tests::test_bundle_cache ... ok
test state::tests::store_and_get_snapshot ... ok
test process::bundle::tests::test_read_bundle_info_calculator ... ok
test process::tests::collects_current_process ... ok
test poller::tests::snapshot_contains_self_as_locked ... ok

test result: ok. 44 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out

poller 測試輸出：2nd snapshot took 10.700125ms

$ pnpm tauri dev
     Running BeforeDevCommand (`pnpm dev`)
  ➜  Local:   http://localhost:1420/
     Running DevCommand (`cargo run --no-default-features --color always --`)
        Info Watching .../src-tauri for changes...
   Compiling tungcat v0.1.0
    Finished `dev` profile [unoptimized + debuginfo]
     Running `target/debug/tungcat`
（App 視窗正常開啟，終端無 panic）
```

## 阻礙／疑問
無
