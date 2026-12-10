pub mod ipc;

/// 啟動 Tauri App。M1 起會在這裡加 `.manage(...)`、`.setup(...)`、`.invoke_handler(...)`。
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running TungCat");
}
