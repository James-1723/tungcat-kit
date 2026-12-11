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

use tauri::Manager;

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
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::set_poll_interval,
            commands::terminate_session,
            commands::force_kill_session,
            commands::get_session_icon
        ])
        .run(tauri::generate_context!())
        .expect("error while running TungCat");
}
