# T52 — 選單列（tray）圖示：`tray.rs` + 關視窗改成藏起來

- 里程碑：M5
- 相依：T48（`lib.rs` 的 `generate_handler!` 已經改好；這個任務接著改同一個檔案）、P12a（`src-tauri/icons/tray.png`，Planner 已放好）
- 預估規模：小（tray.rs 約 85 行照抄 + lib.rs 約 20 行）

## 目標
- macOS 選單列出現 TungCat 的貓圖示（template 圖：系統會依淺色／深色模式自動上色），旁邊寫已用記憶體，例如 `14.3G`（T53 才會每次輪詢更新；這個任務先建好 API）。
- 點圖示 → 選單：「顯示 TungCat」「（分隔線）」「結束 TungCat」。
- 按視窗左上角紅色關閉鈕 → **視窗藏起來，App 繼續執行**（留在選單列）。要結束用選單列的「結束 TungCat」或 ⌘Q。
- 點 Dock 圖示 → 把藏起來的視窗叫回來。

## 檔案
- 建立：`src-tauri/src/tray.rs`
- 修改：`src-tauri/Cargo.toml`（tauri 的 features）
- 修改：`src-tauri/src/lib.rs`
- 不可修改：其他所有檔案（`tauri.conf.json`、capabilities 不用改）

## 規格

### `src-tauri/Cargo.toml`
把
```toml
tauri = { version = "2", features = [] }
```
改成
```toml
tauri = { version = "2", features = ["tray-icon", "image-png"] }
```
（`tray-icon` = 選單列圖示；`image-png` = 讓 `Image::from_bytes` 能讀 PNG。不要加其他 feature。）

### `src-tauri/src/tray.rs`（整個檔案照抄）
```rust
//! 選單列（tray）圖示：顯示已用記憶體，選單有「顯示 TungCat」「結束 TungCat」。

use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, Runtime};

use crate::ipc::MemoryStats;

pub const TRAY_ID: &str = "tungcat-tray";
const MENU_SHOW: &str = "show";
const MENU_QUIT: &str = "quit";
const GIB: f64 = 1024.0 * 1024.0 * 1024.0;

/// 選單列上的文字：已用記憶體，GB 取一位小數，例如 `11.6G`。
pub fn tray_title(stats: &MemoryStats) -> String {
    format!("{:.1}G", stats.used_bytes as f64 / GIB)
}

/// 建立 tray 圖示（在 `setup` 裡呼叫一次）。
pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, MENU_SHOW, "顯示 TungCat", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "結束 TungCat", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&show, &sep, &quit])?;
    TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(Image::from_bytes(include_bytes!("../icons/tray.png"))?)
        .tooltip("TungCat")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match event.id().as_ref() {
            MENU_SHOW => show_main(app),
            MENU_QUIT => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

/// 把主視窗叫出來（隱藏或縮到 Dock 都可以）。
pub fn show_main<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// 更新選單列文字；找不到 tray 就略過。
pub fn set_title<R: Runtime>(app: &AppHandle<R>, title: &str) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_title(Some(title));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::MemoryPressure;

    fn stats(used: u64) -> MemoryStats {
        MemoryStats {
            total_bytes: 16 << 30,
            used_bytes: used,
            app_bytes: 0,
            wired_bytes: 0,
            compressed_bytes: 0,
            swap_used_bytes: 0,
            pressure: MemoryPressure::Normal,
        }
    }

    #[test]
    fn tray_title_is_used_gigabytes_with_one_decimal() {
        assert_eq!(tray_title(&stats(0)), "0.0G");
        assert_eq!(tray_title(&stats(12_455_000_000)), "11.6G");
        assert_eq!(tray_title(&stats(16 << 30)), "16.0G");
    }

    #[test]
    fn tray_icon_png_decodes() {
        let img = Image::from_bytes(include_bytes!("../icons/tray.png")).unwrap();
        assert_eq!((img.width(), img.height()), (56, 32));
    }
}
```
注意：tauri 2.13 的 `icon_as_template(true)` 已經 deprecated（clippy `-D warnings` 會失敗），所以用 `icon_templated(...)`。

### `src-tauri/src/lib.rs`
改完後**整個檔案**應該長這樣（照抄）：
```rust
pub mod cache;
pub mod commands;
pub mod error;
pub mod icon;
pub mod ipc;
pub mod killer;
pub mod memory;
pub mod poller;
pub mod process;
pub mod safety;
pub mod state;
pub mod tray;

use tauri::{Manager, RunEvent, WindowEvent};

/// 啟動 Tauri App。
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let self_pid = std::process::id();
            let uid = safety::current_uid();
            app.manage(state::AppState::new(self_pid, uid));
            // 先同步收集一次，確保前端第一次 get_snapshot 一定有資料
            let mut collector = poller::Collector::new(self_pid, uid)?;
            app.state::<state::AppState>()
                .store_snapshot(collector.snapshot());
            poller::spawn(app.handle().clone(), collector);
            tray::create(app.handle())?;
            Ok(())
        })
        // 關閉視窗 = 藏起來（App 繼續在選單列）；要結束用選單列的「結束 TungCat」或 ⌘Q。
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval,
            commands::terminate_session,
            commands::force_kill_session,
            commands::get_session_icon,
            commands::get_cache_info,
            commands::trash_cache
        ])
        .build(tauri::generate_context!())
        .expect("error while building TungCat")
        .run(|app, event| {
            // 點 Dock 圖示 → 把藏起來的視窗叫回來
            if let RunEvent::Reopen { .. } = event {
                tray::show_main(app);
            }
        });
}
```
和原本比，改了四個地方：
1. `pub mod state;` 下面加 `pub mod tray;`
2. `use tauri::Manager;` → `use tauri::{Manager, RunEvent, WindowEvent};`
3. `setup` 裡 `poller::spawn(...)` 後面加 `tray::create(app.handle())?;`，`setup(...)` 後面加 `.on_window_event(...)`
4. 最後的 `.run(tauri::generate_context!()).expect(...)` 換成 `.build(...).expect(...).run(|app, event| ...)`（處理 Dock 點擊 `RunEvent::Reopen`）

## 不要做
- 不要改 `poller.rs`（T53 才改）。
- 不要改 `tauri.conf.json`、capabilities、`ipc.rs`。
- 不要自己產生或修改 `icons/tray.png`。
- 不要加 `macos-private-api` 或其他 feature。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm test:rust
```
預期：clippy 沒有警告；`cargo test` 是 **73 passed、1 ignored**（多了 tray 的 2 個測試）。

實機（Planner 在 P12 做；你可以跑 `pnpm tauri dev` 看看，但不用勾）：
- [ ] 選單列出現貓的輪廓圖示
- [ ] 按紅色關閉鈕 → 視窗消失、行程還在；點選單列圖示 → 顯示 TungCat → 視窗回來
- [ ] 選單列「結束 TungCat」→ App 結束

## 完成後
寫 `tasks/T52-tray.report.md`，貼真實輸出。
