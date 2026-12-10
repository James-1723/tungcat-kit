# T03 — Rust / Tauri 骨架

- 里程碑：M0
- 相依：無（Planner 已完成 `src-tauri/tauri.conf.json`、`capabilities/default.json`、`icons/`、`src/ipc.rs`）
- 預估規模：小（約 40 行）
- 可與 T01、T02 平行進行

## 目標
建立最小可編譯的 Tauri v2 Rust 專案，把 Planner 寫好的 `ipc.rs` 掛進 crate，讓 `cargo check` 與 `cargo test`（跑 ipc 的 3 個契約測試）通過。

## 檔案
- 建立：`src-tauri/Cargo.toml`
- 建立：`src-tauri/build.rs`
- 建立：`src-tauri/src/main.rs`
- 建立：`src-tauri/src/lib.rs`
- 不可修改：`src-tauri/tauri.conf.json`、`src-tauri/capabilities/*`、`src-tauri/icons/*`、`src-tauri/src/ipc.rs`，以及 `src-tauri/` 以外的所有檔案

## 規格

### `src-tauri/Cargo.toml`
```toml
[package]
name = "tungcat"
version = "0.1.0"
description = "TungCat — feed memory hogs to a pixel cat"
edition = "2021"
rust-version = "1.80"

[lib]
name = "tungcat_lib"
crate-type = ["rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"

[profile.release]
codegen-units = 1
lto = true
opt-level = "s"
panic = "abort"
strip = true
```
版本只寫 `"2"` / `"1"`，讓 cargo 解析到最新的 2.x（**不要**寫 `3.0.0-alpha`）。不要加其他依賴（`sysinfo` 等是 M1 的事）。

### `src-tauri/build.rs`
```rust
fn main() {
    tauri_build::build()
}
```

### `src-tauri/src/main.rs`
```rust
// 只負責呼叫 lib；所有邏輯放在 lib.rs 以便測試。
fn main() {
    tungcat_lib::run()
}
```

### `src-tauri/src/lib.rs`
```rust
pub mod ipc;

/// 啟動 Tauri App。M1 起會在這裡加 `.manage(...)`、`.setup(...)`、`.invoke_handler(...)`。
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running TungCat");
}
```
注意：`ipc` 要是 `pub mod`（之後的模組與測試會用到）。不要在 `lib.rs` 加任何 command。

## 已知坑
- `tauri::generate_context!()` 會讀 `tauri.conf.json` 與 `icons/`，這些 Planner 已放好；若編譯錯誤提到它們，**不要改那些檔案**，把錯誤貼到報告的「阻礙」。
- 第一次 `cargo check` 會下載並編譯很多 crate，可能要幾分鐘，正常。
- `tauri-build` 會在 `src-tauri/gen/schemas/` 產生檔案，保留即可，不要刪。

## 不要做
- 只用 `pnpm`；不要執行 `npm` / `npx`，不要產生 `package-lock.json`，不要改 `packageManager` 欄位。
- 不要新增依賴、不要加 features。
- 不要執行 `pnpm tauri init`（會覆蓋 Planner 的設定檔）。
- 不要修改 `ipc.rs`；若它編譯失敗，寫在報告。

## 驗收
自動（在專案根目錄）：
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
```
預期：
- fmt 無輸出。若有差異：先跑 `cargo fmt --manifest-path src-tauri/Cargo.toml`，再跑一次 `--check`。（`ipc.rs` 已由 Planner 格式化過，正常不會被改；若 `git diff src-tauri/src/ipc.rs` 有變動，在報告註明。）
- `cargo check` 成功（warning 可接受，貼出來）。
- `cargo test` 顯示 `ipc::tests` 3 個測試 passed。

手動：無（`pnpm tauri dev` 在 P05 由 Planner 整合驗收）。

## 完成後
寫 `tasks/T03-rust-skeleton.report.md`（格式見 AGENTS.md）。
