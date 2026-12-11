//! 把行程依 App 分組成 Session。

use crate::ipc::Session;
use crate::process::bundle::{app_bundle_root, BundleInfo};
use crate::process::ProcInfo;
use crate::safety::{lock_reason, merge_lock};
use std::collections::HashMap;
use std::path::Path;

/// `lookup` 給 .app root 回傳 BundleInfo（正式環境傳 BundleCache::get，測試傳假的 closure）。
pub fn group_sessions(
    procs: &[ProcInfo],
    self_pid: u32,
    current_uid: u32,
    mut lookup: impl FnMut(&Path) -> BundleInfo,
) -> Vec<Session> {
    // HashMap<session_id, (Session, Vec<(memory, pid)>)>
    let mut map: HashMap<String, (Session, Vec<(u64, u32)>)> = HashMap::new();

    for p in procs {
        let root = p.exe.as_deref().and_then(app_bundle_root);
        let info = root.as_deref().map(&mut lookup).unwrap_or_default();

        // 決定 session id
        let id = info
            .id
            .as_ref()
            .cloned()
            .or_else(|| root.as_ref().map(|r| format!("exe:{}", r.display())))
            .or_else(|| p.exe.as_ref().map(|e| format!("exe:{}", e.display())))
            .unwrap_or_else(|| format!("pid:{}", p.pid));

        // 決定 name（以該組第一個遇到的行程為準）
        let name = if map.contains_key(&id) {
            // 已經存在，不覆蓋
            String::new()
        } else {
            info.name
                .as_ref()
                .cloned()
                .or_else(|| {
                    root.as_ref()
                        .and_then(|r| r.file_stem().map(|s| s.to_string_lossy().into_owned()))
                })
                .unwrap_or_else(|| p.name.clone())
        };

        let bundle_id = info.id;
        let bundle_path = root.map(|r| r.display().to_string());

        let session = Session {
            id: id.clone(),
            name: name.clone(),
            bundle_id: bundle_id.clone(),
            bundle_path: bundle_path.clone(),
            memory_bytes: 0,
            process_count: 0,
            pids: Vec::new(),
            lock: None,
        };

        let entry = map.entry(id).or_insert_with(|| (session, Vec::new()));
        let (sess, pids) = &mut *entry;

        if sess.name.is_empty() {
            sess.name = name;
        }
        if sess.bundle_id.is_none() {
            sess.bundle_id = bundle_id;
        }
        if sess.bundle_path.is_none() {
            sess.bundle_path = bundle_path;
        }

        sess.memory_bytes += p.memory_bytes;
        sess.process_count += 1;
        let reason = lock_reason(p, self_pid, current_uid);
        sess.lock = merge_lock(sess.lock, reason);
        pids.push((p.memory_bytes, p.pid));
    }

    // 排序 pids：依記憶體由大到小，同記憶體時 pid 小的在前
    let sessions: Vec<Session> = map
        .into_values()
        .map(|(mut sess, mut pids)| {
            pids.sort_by(|a, b| a.0.cmp(&b.0).reverse().then_with(|| a.1.cmp(&b.1)));
            sess.pids = pids.into_iter().map(|(_, pid)| pid).collect();
            sess
        })
        .collect();

    // 排序 sessions：依 memory_bytes 由大到小，相同時依 name 字母順序
    let mut sessions = sessions;
    sessions.sort_by(|a, b| {
        a.memory_bytes
            .cmp(&b.memory_bytes)
            .reverse()
            .then_with(|| a.name.cmp(&b.name))
    });

    sessions
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ipc::LockReason;

    fn p(pid: u32, name: &str, exe: &str, mem_mb: u64) -> ProcInfo {
        ProcInfo {
            pid,
            name: name.into(),
            exe: Some(exe.into()),
            uid: Some(501),
            memory_bytes: mem_mb << 20,
        }
    }

    fn fake_lookup(root: &Path) -> BundleInfo {
        match root.to_str().unwrap() {
            "/Applications/Google Chrome.app" => BundleInfo {
                id: Some("com.google.Chrome".into()),
                name: Some("Google Chrome".into()),
            },
            _ => BundleInfo::default(),
        }
    }

    #[test]
    fn test_chrome_merge() {
        let procs = vec![
            p(101, "Google Chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", 300),
            p(102, "Google Chrome Helper", "/Applications/Google Chrome.app/Contents/Frameworks/X.framework/Helpers/Google Chrome Helper.app/Contents/MacOS/h", 500),
            p(103, "Google Chrome Helper", "/Applications/Google Chrome.app/Contents/Frameworks/X.framework/Helpers/Google Chrome Helper.app/Contents/MacOS/h", 100),
        ];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions.len(), 1);
        let s = &sessions[0];
        assert_eq!(s.id, "com.google.Chrome");
        assert_eq!(s.name, "Google Chrome");
        assert_eq!(s.process_count, 3);
        assert_eq!(s.memory_bytes, 900 << 20);
        // pids 依 500/300/100 的順序
        assert_eq!(s.pids, vec![102, 101, 103]);
        assert_eq!(s.lock, None);
    }

    #[test]
    fn test_no_plist() {
        let procs = vec![p(10, "foo", "/Applications/Foo.app/Contents/MacOS/foo", 50)];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions.len(), 1);
        let s = &sessions[0];
        assert_eq!(s.id, "exe:/Applications/Foo.app");
        assert_eq!(s.name, "Foo");
        assert_eq!(s.bundle_id, None);
        assert_eq!(s.bundle_path, Some("/Applications/Foo.app".to_string()));
    }

    #[test]
    fn test_non_app_binary() {
        let procs = vec![
            p(10, "node", "/usr/local/bin/node", 100),
            p(11, "node", "/usr/local/bin/node", 200),
        ];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions.len(), 1);
        let s = &sessions[0];
        assert_eq!(s.id, "exe:/usr/local/bin/node");
        assert_eq!(s.name, "node");
        assert_eq!(s.bundle_path, None);
    }

    #[test]
    fn test_no_exe() {
        let procs = vec![ProcInfo {
            pid: 77,
            name: "unknown".into(),
            exe: None,
            uid: Some(501),
            memory_bytes: 10 << 20,
        }];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions.len(), 1);
        assert_eq!(sessions[0].id, "pid:77");
    }

    #[test]
    fn test_lock_infection() {
        let mut procs = vec![
            p(
                201,
                "Chrome",
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                300,
            ),
            p(
                202,
                "Helper",
                "/Applications/Google Chrome.app/Contents/Frameworks/X.framework/Helpers/h",
                50,
            ),
        ];
        // 把 pid 202 的 uid 改成 0
        procs[1].uid = Some(0);
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions[0].lock, Some(LockReason::RootOwned));
    }

    #[test]
    fn test_self_app_lock() {
        let procs = vec![p(
            4242,
            "tungcat",
            "/Applications/TungCat.app/Contents/MacOS/tungcat",
            50,
        )];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(sessions[0].lock, Some(LockReason::SelfApp));
    }

    #[test]
    fn test_sorting() {
        let procs = vec![
            p(1, "A", "/Applications/A.app/Contents/MacOS/A", 100),
            p(2, "B", "/Applications/B.app/Contents/MacOS/B", 300),
            p(3, "C", "/Applications/C.app/Contents/MacOS/C", 200),
        ];
        let sessions = group_sessions(&procs, 4242, 501, fake_lookup);
        assert_eq!(
            sessions.iter().map(|s| s.memory_bytes).collect::<Vec<_>>(),
            vec![300 << 20, 200 << 20, 100 << 20]
        );
    }
}
