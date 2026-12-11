# T40 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/icon.rs` — 建立：讀 `.app` 的 `.icns` 轉 PNG data URL（含 6 個測試）
- `src-tauri/Cargo.toml` — `[dependencies]` 新增 `icns = "=0.5.0"` 和 `base64 = "=0.23.1"`
- `src-tauri/src/lib.rs` — 新增 `pub mod icon;`
## 驗收指令輸出
```
$ cargo fmt --manifest-path src-tauri/Cargo.toml --check
(no output — 格式正確)

$ cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
Updating crates.io index
Locking 1 package to highest compatible version
      Adding icns v0.5.0
   Compiling tungcat v0.1.0
   Finished `dev` profile [unoptimized + debuginfo] target(s) in 4.92s
(no warnings)

$ cargo test --manifest-path src-tauri/Cargo.toml icon
running 6 tests
test icon::tests::picks_smallest_at_least_target ... ok
test icon::tests::falls_back_to_largest_when_all_small ... ok
test icon::tests::data_url_prefix ... ok
test icon::tests::missing_bundle_is_none ... ok
test icon::tests::rejects_icon_name_with_slash ... ok
test icon::tests::reads_a_real_system_icon ... ok
test result: ok. 6 passed; 0 failed; 0 ignored; 0 measured; 56 filtered out

$ pnpm test:rust
running 62 tests
test result: ok. 62 passed; 0 failed; 0 ignored; 0 measured
```
## 阻礙／疑問
無
