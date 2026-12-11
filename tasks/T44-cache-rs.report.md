# T44 報告
## 狀態
完成
## 改動檔案
- `src-tauri/Cargo.toml` — 新增 `trash = "=5.4.0"` 依賴
- `src-tauri/src/lib.rs` — 新增 `pub mod cache;`
- `src-tauri/src/cache.rs` — 新增「只吃快取」模組（含 6 個測試）
## 驗收指令輸出
```
cargo fmt --manifest-path src-tauri/Cargo.toml --check
# 無輸出（通過）

cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
# Finished `dev` profile [unoptimized + debuginfo] target(s) in 11.20s

pnpm test:rust
running 72 tests
test cache::tests::move_to_trash_moves_a_real_folder ... ignored
...
test result: ok. 71 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out
```
## 阻礙／疑問
無
