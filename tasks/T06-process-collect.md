# T06 — 加 Rust 依賴 + 行程收集 `process/mod.rs`

- 里程碑：M1
- 相依：T03 ✅
- 預估規模：小（約 60 行）
- ⚠️ Rust 任務 T06→T12 都會改 `src-tauri/src/lib.rs`，**必須依序做**，不要平行。

## 目標
加入 `sysinfo`、`libc`、`plist` 三個依賴，並寫一個函式把系統上所有行程讀成 `ProcInfo` 清單。

## 檔案
- 修改：`src-tauri/Cargo.toml`（只在 `[dependencies]` 加三行）
- 建立：`src-tauri/src/process/mod.rs`
- 修改：`src-tauri/src/lib.rs`（只加一行 `pub mod process;`）
- 不可修改：其他所有檔案（尤其 `ipc.rs`、`tauri.conf.json`）

## 規格

### `Cargo.toml`：在 `thiserror = "2"` 下面加（版本照抄）
```toml
sysinfo = { version = "0.40", default-features = false, features = ["system", "user"] }
libc = "0.2"
plist = "1"
```

### `src/process/mod.rs`
```rust
//! 行程收集（sysinfo）。內部型別，不跨 IPC。

use std::path::PathBuf;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

/// 單一行程的快照。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProcInfo {
    pub pid: u32,
    pub name: String,            // p.name().to_string_lossy().into_owned()
    pub exe: Option<PathBuf>,    // p.exe().map(|e| e.to_path_buf())
    pub uid: Option<u32>,        // p.user_id().map(|u| **u)   ← Uid 兩次 deref 得到 u32
    pub memory_bytes: u64,       // p.memory()  ← sysinfo 0.40 已經是 bytes，不要 ×1024
}

/// 每次輪詢只更新記憶體；exe 與 user 只在第一次讀（省 CPU）。
pub fn refresh_kind() -> ProcessRefreshKind {
    ProcessRefreshKind::nothing()
        .with_memory()
        .with_exe(UpdateKind::OnlyIfNotSet)
        .with_user(UpdateKind::OnlyIfNotSet)
}

/// 刷新所有行程（移除已結束的）並轉成 `Vec<ProcInfo>`，順序不保證。
pub fn refresh_and_collect(sys: &mut System) -> Vec<ProcInfo> {
    // sys.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind());
    // 然後 sys.processes().values().map(...).collect()
    // pid 用 p.pid().as_u32()
}
```

### 測試（寫在同一檔案底部）
```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collects_current_process() {
        // 注意：sysinfo 0.40 的建構子回傳 Result
        let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let procs = refresh_and_collect(&mut sys);
        let me = std::process::id();
        let p = procs.iter().find(|p| p.pid == me).expect("current pid present");
        assert!(p.memory_bytes > 1024 * 1024, "memory should be bytes, got {}", p.memory_bytes);
        assert!(p.exe.is_some());
        assert_eq!(p.uid, Some(unsafe { libc::getuid() }));
    }
}
```

### `lib.rs`
在 `pub mod ipc;` 下面加 `pub mod process;`，其他不動。

## 已知坑
- `System::new()` / `new_with_specifics()` 在 0.40 回傳 `Result<System, Error>`，不是 `System`。
- `p.name()` 回傳 `&OsStr`，不是 `&str`。
- 不要開 sysinfo 的其他 features（disk、network、component）。

## 不要做
- 只用 `pnpm` / `cargo`；不要執行 `npm` / `npx`。
- 不要加其他依賴、不要改版本號。
- 不要在 `mod.rs` 寫 `pub mod bundle;` 或 `pub mod group;`（那是 T08、T09）。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
```
預期：`process::tests::collects_current_process ... ok`，加上 ipc 的 3 個測試，共 4 個通過。

## 完成後
寫 `tasks/T06-process-collect.report.md`。**「驗收指令輸出」必須貼上兩個指令的真實終端輸出**（至少包含 `test result:` 那幾行），空白視為未完成。
