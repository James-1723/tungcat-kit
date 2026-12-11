# T53 — 輪詢時更新選單列的記憶體文字

- 里程碑：M5
- 相依：T52（`tray::tray_title`、`tray::set_title`）
- 預估規模：很小（約 10 行）

## 目標
背景輪詢每次拿到新快照後，把選單列文字設成 `tray::tray_title(&snap.stats)`（例如 `14.3G`）。**文字跟上次一樣就不要再設**（省 CPU，閒置 CPU 必須 < 2%）。

## 檔案
- 修改：`src-tauri/src/poller.rs`
- 不可修改：其他所有檔案

## 規格
1. `use crate::state::AppState;` **下面**加一行：
```rust
use crate::tray;
```
2. `spawn` 裡的 thread 改成這樣（新的是 `last_title` 那幾行）：
```rust
/// 開一個名為 "tungcat-poller" 的 thread，無限迴圈。
pub fn spawn(app: AppHandle, collector: Collector) {
    thread::Builder::new()
        .name("tungcat-poller".to_string())
        .spawn(move || {
            let mut collector = collector;
            // 上次寫到選單列的文字；一樣就不重設（省 CPU）。
            let mut last_title = String::new();
            loop {
                let state = app.state::<AppState>();
                let interval = state.interval_ms();
                thread::sleep(Duration::from_millis(interval as u64));
                let snap = collector.snapshot();
                state.store_snapshot(snap.clone());
                let _ = app.emit(EVENT_SNAPSHOT, &snap);
                let title = tray::tray_title(&snap.stats);
                if title != last_title {
                    tray::set_title(&app, &title);
                    last_title = title;
                }
            }
        })
        .expect("failed to spawn poller thread");
}
```

## 不要做
- 不要改 `Collector`、輪詢間隔、`emit`。
- 不要每次都呼叫 `set_title`。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm test:rust
```
預期：clippy 沒有警告；73 passed、1 ignored。

## 完成後
寫 `tasks/T53-tray-title.report.md`，貼真實輸出。
