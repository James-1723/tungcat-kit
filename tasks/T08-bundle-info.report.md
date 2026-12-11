# T08 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/process/bundle.rs` — 建立 bundle 解析模組，包含 `app_bundle_root`、`read_bundle_info`、`BundleCache` 與 7 個測試
- `src-tauri/src/process/mod.rs` — 加一行 `pub mod bundle;`
## 驗收指令輸出
```
Finished `test` profile [unoptimized + debuginfo] target(s) in 1.88s
     Running unittests src/lib.rs (src-tauri/target/debug/build/tungcat/5b261f7af57d7e6a/out/tungcat_lib-5b261f7af57d7e6a)

running 7 tests
test process::bundle::tests::test_app_bundle_root_nested_helper ... ok
test process::bundle::tests::test_app_bundle_root_no_app ... ok
test process::bundle::tests::test_app_bundle_root_simple ... ok
test process::bundle::tests::test_app_bundle_root_application_not_app ... ok
test process::bundle::tests::test_read_bundle_info_nonexistent ... ok
test process::bundle::tests::test_read_bundle_info_calculator ... ok
test process::bundle::tests::test_bundle_cache ... ok

test result: ok. 7 passed; 0 failed; 0 ignored; 0 measured; 19 filtered out; finished in 0.00s

     Running unittests src/main.rs (src-tauri/target/debug/build/tungcat/73a5a54d7e6a/out/tungcat-73a5a54d7e6a)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```
## 阻礙／疑問
無
