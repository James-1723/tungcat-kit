# T52 報告
## 狀態
完成
## 改動檔案
- `src-tauri/Cargo.toml` — 修改：tauri features 加入 `tray-icon`、`image-png`
- `src-tauri/src/tray.rs` — 新增：選單列圖示模組（含 `tray_title`、`create`、`show_main`、`set_title` 函式與 2 個測試）
- `src-tauri/src/lib.rs` — 修改：加入 `pub mod tray;`、`RunEvent/WindowEvent` import、`tray::create` 呼叫、`.on_window_event` 關閉藏起來邏輯、`.run` 處理 Dock 點擊
## 驗收指令輸出
```
$ cargo fmt --manifest-path src-tauri/Cargo.toml --check
(no output — formatting OK)

$ cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
Finished `dev` profile [unoptimized + debuginfo] target(s) in 5.16s
(no warnings)

$ pnpm test:rust
running 74 tests
test cache::tests::move_to_trash_moves_a_real_folder ... ignored
...
test tray::tests::tray_title_is_used_gigabytes_with_one_decimal ... ok
test tray::tests::tray_icon_png_decodes ... ok
...
test result: ok. 73 passed; 0 failed; 1 ignored
```
## 阻礙／疑問
無
