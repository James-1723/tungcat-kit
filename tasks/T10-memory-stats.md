# T10 — 整機記憶體統計 `memory.rs`

- 里程碑：M1
- 相依：T09（Rust 任務依序做；邏輯上只需要 T06）
- 預估規模：小（約 60 行）

## 目標
讀出整機記憶體（總量、已用、App、Wired、壓縮、swap）與記憶體壓力，組成 `ipc::MemoryStats`，數字要跟「活動監視器」一致。

## 檔案
- 建立：`src-tauri/src/memory.rs`
- 修改：`src-tauri/src/lib.rs`（加一行 `pub mod memory;`，按字母順序放在 `pub mod ipc;` 下面）
- 不可修改：其他所有檔案

## 規格

```rust
use crate::ipc::{MemoryPressure, MemoryStats};
use sysinfo::System;

/// sysctl 的壓力等級 → enum。1=Normal、2=Warning、4=Critical；其他值當 Normal。
pub fn pressure_from_level(level: i32) -> MemoryPressure;

/// 讀 `kern.memorystatus_vm_pressure_level`；失敗回傳 1。（私有）
fn pressure_level() -> i32;

/// Mach VM 統計（私有）。
struct Vm { app: u64, wired: u64, compressed: u64 }
fn vm_stats() -> Option<Vm>;

/// 先 `sys.refresh_memory()`，再組 MemoryStats：
/// - total_bytes      = sys.total_memory()
/// - app/wired/compressed 來自 vm_stats()
/// - used_bytes       = (app + wired + compressed).min(total)
/// - vm_stats() 失敗時：app/wired/compressed = 0，used_bytes = sys.used_memory()
/// - swap_used_bytes  = sys.used_swap()
/// - pressure         = pressure_from_level(pressure_level())
pub fn read_memory_stats(sys: &mut System) -> MemoryStats;
```

兩個系統呼叫**照抄**以下寫法（已由 Planner 在本機驗證可編譯、數值正確；用 `libc`，**不要**加 `mach2` crate，它 0.4 版沒有這個函式）：

```rust
fn pressure_level() -> i32 {
    let mut v: libc::c_int = 0;
    let mut len = std::mem::size_of::<libc::c_int>();
    let r = unsafe {
        libc::sysctlbyname(
            c"kern.memorystatus_vm_pressure_level".as_ptr(),
            &mut v as *mut libc::c_int as *mut libc::c_void,
            &mut len,
            std::ptr::null_mut(),
            0,
        )
    };
    if r == 0 { v } else { 1 }
}

#[allow(deprecated)] // libc 把 mach_host_self 標成 deprecated，但仍可用
fn vm_stats() -> Option<Vm> {
    unsafe {
        let mut stats: libc::vm_statistics64 = std::mem::zeroed();
        let mut count = libc::HOST_VM_INFO64_COUNT;
        let kr = libc::host_statistics64(
            libc::mach_host_self(),
            libc::HOST_VM_INFO64,
            &mut stats as *mut libc::vm_statistics64 as libc::host_info64_t,
            &mut count,
        );
        if kr != libc::KERN_SUCCESS {
            return None;
        }
        let page = libc::vm_page_size as u64; // Apple Silicon = 16384
        Some(Vm {
            app: (stats.internal_page_count as u64).saturating_sub(stats.purgeable_count as u64) * page,
            wired: stats.wire_count as u64 * page,
            compressed: stats.compressor_page_count as u64 * page,
        })
    }
}
```

### 測試（同檔案底部）
- `pressure_from_level`：1→Normal、2→Warning、4→Critical、0→Normal、99→Normal。
- smoke test：
```rust
#[test]
fn reads_real_memory() {
    let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
    let m = read_memory_stats(&mut sys);
    println!("{m:?}");
    assert!(m.total_bytes > 1 << 30);          // > 1 GB，確認單位是 bytes
    assert!(m.used_bytes <= m.total_bytes);
    assert!(m.app_bytes > 0 && m.wired_bytes > 0);
}
```

## 不要做
- 不要呼叫 `purge`、不要用 `sudo`、不要執行任何外部指令（`vm_stat`、`memory_pressure` 都不要）。
- 不要加依賴。
- 不要把 `vm_stats` / `pressure_level` 設成 `pub`。

## 驗收
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml memory -- --nocapture
```
報告中附上 `reads_real_memory` 印出的 `MemoryStats`，並與「活動監視器 → 記憶體」底部的「已使用記憶體」比較（誤差 < 5% 即可）。

## 完成後
寫 `tasks/T10-memory-stats.report.md`，**貼上真實的測試輸出**。
