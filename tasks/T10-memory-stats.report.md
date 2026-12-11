# T10 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/memory.rs` — 新增，實作 `pressure_from_level`、`pressure_level`、`vm_stats`、`read_memory_stats` 與 2 個測試
- `src-tauri/src/lib.rs` — 新增 `pub mod memory;`
## 驗收指令輸出
```bash
$ cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
(no output)

$ cargo test --manifest-path src-tauri/Cargo.toml memory -- --nocapture
running 2 tests
test memory::tests::test_pressure_from_level ... ok
MemoryStats { total_bytes: 25769803776, used_bytes: 17715724288, app_bytes: 11145412608, wired_bytes: 4315529216, compressed_bytes: 2254782464, swap_used_bytes: 1275330560, pressure: Normal }
test memory::tests::reads_real_memory ... ok

test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 33 filtered out
```
## 阻礙／疑問
無
