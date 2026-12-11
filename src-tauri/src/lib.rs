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
