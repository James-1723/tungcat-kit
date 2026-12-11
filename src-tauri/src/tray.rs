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
