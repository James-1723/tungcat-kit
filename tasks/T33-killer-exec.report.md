# T33 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/killer.rs` — 新增 import（`Duration`, `Instant`, `KillSignal`, `TerminateResult`, `read_procs`）；新增 `send_signal`、`is_alive`、`wait_for_exit`、`execute` 四個系統呼叫函數；新增 5 筆真實子行程測試
## 驗收指令輸出
```
=== cargo fmt --check ===
（無輸出，通過）

=== cargo clippy ===
Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.59s

=== cargo test killer ===
running 12 tests
test killer::tests::refuses_dangerous_pids ... ok
test killer::tests::missing_session ... ok
test killer::tests::skips_foreign_gone_and_unsafe ... ok
test killer::tests::pid_one_and_zero_never_targeted ... ok
test killer::tests::all_ok ... ok
test killer::tests::belongs_to_rules ... ok
test killer::tests::locked_session ... ok
test killer::tests::nothing_left ... ok
test killer::tests::never_kills_self ... ok
test killer::tests::terminates_real_child ... ok
test killer::tests::force_kill_real_child ... ok
test killer::tests::reports_survivor_when_term_ignored ... ok

test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 44 filtered out; finished in 0.82s

=== 連跑 3 次 test result 行 ===
Run 1: test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 44 filtered out; finished in 0.83s
Run 2: test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 44 filtered out; finished in 0.82s
Run 3: test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 44 filtered out; finished in 0.82s

=== pnpm test:rust ===
test result: ok. 56 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.82s

=== pgrep ===
no leftover sleep
```
## 阻礙／疑問
無
