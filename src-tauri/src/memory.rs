//! 整機記憶體統計。

use crate::ipc::{MemoryPressure, MemoryStats};
use sysinfo::System;

/// sysctl 的壓力等級 → enum。1=Normal、2=Warning、4=Critical；其他值當 Normal。
pub fn pressure_from_level(level: i32) -> MemoryPressure {
    match level {
        2 => MemoryPressure::Warning,
        4 => MemoryPressure::Critical,
        _ => MemoryPressure::Normal,
    }
}

/// 讀 `kern.memorystatus_vm_pressure_level`；失敗回傳 1。（私有）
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
    if r == 0 {
        v
    } else {
        1
    }
}

/// Mach VM 統計（私有）。
struct Vm {
    app: u64,
    wired: u64,
    compressed: u64,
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
            app: (stats.internal_page_count as u64).saturating_sub(stats.purgeable_count as u64)
                * page,
            wired: stats.wire_count as u64 * page,
            compressed: stats.compressor_page_count as u64 * page,
        })
    }
}

/// 先 `sys.refresh_memory()`，再組 MemoryStats：
/// - total_bytes      = sys.total_memory()
/// - app/wired/compressed 來自 vm_stats()
/// - used_bytes       = (app + wired + compressed).min(total)
/// - vm_stats() 失敗時：app/wired/compressed = 0，used_bytes = sys.used_memory()
/// - swap_used_bytes  = sys.used_swap()
/// - pressure         = pressure_from_level(pressure_level())
pub fn read_memory_stats(sys: &mut System) -> MemoryStats {
    sys.refresh_memory();
    let total = sys.total_memory();

    if let Some(vm) = vm_stats() {
        let used = (vm.app + vm.wired + vm.compressed).min(total);
        MemoryStats {
            total_bytes: total,
            used_bytes: used,
            app_bytes: vm.app,
            wired_bytes: vm.wired,
            compressed_bytes: vm.compressed,
            swap_used_bytes: sys.used_swap(),
            pressure: pressure_from_level(pressure_level()),
        }
    } else {
        MemoryStats {
            total_bytes: total,
            used_bytes: sys.used_memory(),
            app_bytes: 0,
            wired_bytes: 0,
            compressed_bytes: 0,
            swap_used_bytes: sys.used_swap(),
            pressure: pressure_from_level(pressure_level()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pressure_from_level() {
        assert_eq!(pressure_from_level(1), MemoryPressure::Normal);
        assert_eq!(pressure_from_level(2), MemoryPressure::Warning);
        assert_eq!(pressure_from_level(4), MemoryPressure::Critical);
        assert_eq!(pressure_from_level(0), MemoryPressure::Normal);
        assert_eq!(pressure_from_level(99), MemoryPressure::Normal);
    }

    #[test]
    fn reads_real_memory() {
        let mut sys = System::new_with_specifics(sysinfo::RefreshKind::nothing()).unwrap();
        let m = read_memory_stats(&mut sys);
        println!("{m:?}");
        assert!(m.total_bytes > 1 << 30); // > 1 GB，確認單位是 bytes
        assert!(m.used_bytes <= m.total_bytes);
        assert!(m.app_bytes > 0 && m.wired_bytes > 0);
    }
}
