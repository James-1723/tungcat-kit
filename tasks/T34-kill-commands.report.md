# T34 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/commands.rs` — 新增 terminate_session / force_kill_session async commands + run_kill helper
- `src-tauri/src/lib.rs` — generate_handler! 加入兩個新 command
## 驗收指令輸出
```
> tungcat@0.1.0 test:rust /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> cargo test --manifest-path src-tauri/Cargo.toml

   Compiling tungcat v0.1.0 (/Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit/src-tauri)
    Finished `test` profile [unoptimized + debuginfo] target(s) in 4.99s
     Running unittests src/lib.rs (src-tauri/target/debug/build/tungcat/5b261f7af57d7e6a/out/tungcat_lib-5b261f7af57d7e6a)

running 56 tests
test ipc::tests::enums_serialize_as_camel_case_strings ... ok
test error::tests::session_not_found_string ... ok
test error::tests::no_cache_string ... ok
test killer::tests::all_ok ... ok
test ipc::tests::session_serializes_camel_case ... ok
test ipc::tests::terminate_request_deserializes_from_camel_case ... ok
test killer::tests::belongs_to_rules ... ok
test error::tests::no_matching_pids_string ... ok
test error::tests::session_locked_string ... ok
test killer::tests::locked_session ... ok
test error::tests::os_string ... ok
test killer::tests::missing_session ... ok
test killer::tests::nothing_left ... ok
test killer::tests::pid_one_and_zero_never_targeted ... ok
test killer::tests::refuses_dangerous_pids ... ok
test killer::tests::skips_foreign_gone_and_unsafe ... ok
test memory::tests::test_pressure_from_level ... ok
test memory::tests::reads_real_memory ... ok
test process::bundle::tests::test_app_bundle_root_simple ... ok
test process::bundle::tests::test_app_bundle_root_application_not_app ... ok
test process::bundle::tests::test_app_bundle_root_nested_helper ... ok
test killer::tests::never_kills_self ... ok
test process::bundle::tests::test_app_bundle_root_no_app ... ok
test process::group::tests::test_lock_infection ... ok
test process::group::tests::test_chrome_merge ... ok
test process::bundle::tests::test_read_bundle_info_nonexistent ... ok
test process::group::tests::test_no_exe ... ok
test process::group::tests::test_non_app_binary ... ok
test process::group::tests::test_no_plist ... ok
test process::group::tests::test_self_app_lock ... ok
test process::group::tests::test_sorting ... ok
test safety::tests::test_merge_lock_none_none ... ok
test safety::tests::test_blocked_names ... ok
test safety::tests::test_case_sensitive ... ok
test safety::tests::test_merge_lock_none_rootowned ... ok
test safety::tests::test_merge_lock_rootowned_systemprocess ... ok
test safety::tests::test_merge_lock_selfapp_systemprocess ... ok
test process::bundle::tests::test_read_bundle_info_calculator ... ok
test safety::tests::test_root_owned_uid_zero ... ok
test safety::tests::test_root_owned_uid_none ... ok
test safety::tests::test_root_owned_uid_other_user ... ok
test process::bundle::tests::test_bundle_cache ... ok
test safety::tests::test_self_app ... ok
test safety::tests::test_system_path_prefix_system_library ... ok
test safety::tests::test_system_path_prefix_usr_libexec ... ok
test safety::tests::test_unlocked ... ok
test state::tests::set_interval_ms_clamps ... ok
test state::tests::store_and_get_snapshot ... ok
test safety::tests::test_system_process_pid0 ... ok
test safety::tests::test_system_process_pid1 ... ok
test state::tests::new_defaults ... ok
test process::tests::collects_current_process ... ok
test killer::tests::terminates_real_child ... ok
test killer::tests::force_kill_real_child ... ok
test poller::tests::snapshot_contains_self_as_locked ... ok
test killer::tests::reports_survivor_when_term_ignored ... ok

test result: ok. 56 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.88s

     Running unittests src/main.rs (src-tauri/target/debug/build/tungcat/73a5a547d57733e6/out/tungcat-73a5a547d57733e6)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

   Doc-tests tungcat_lib

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit
```
## 阻礙／疑問
無
