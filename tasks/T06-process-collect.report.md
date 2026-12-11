# T06 報告
## 狀態
完成
## 改動檔案
- `src-tauri/Cargo.toml` — 新增 sysinfo、libc、plist 三個依賴
- `src-tauri/src/process/mod.rs` — 建立，實作 ProcInfo 結構與 refresh_and_collect 函式
- `src-tauri/src/lib.rs` — 新增 `pub mod process;`
## 驗收指令輸出
```
--- FMT OK ---

     Running unittests src/lib.rs (src-tauri/target/debug/build/tungcat/5b261f7af57d7e6a/out/tungcat_lib-5b261f7af57d7e6a)

running 4 tests
test ipc::tests::enums_serialize_as_camel_case_strings ... ok
test ipc::tests::session_serializes_camel_case ... ok
test ipc::tests::terminate_request_deserializes_from_camel_case ... ok
test process::tests::collects_current_process ... ok

test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.02s

     Running unittests src/main.rs (src-tauri/target/debug/build/tungcat/73a5a547d57733e6/out/tungcat-73a5a547d57733e6)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

   Doc-tests tungcat_lib

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```
## 阻礙／疑問
無
