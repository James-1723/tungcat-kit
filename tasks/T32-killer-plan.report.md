# T32 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/killer.rs` — 新建，包含：
  - `KillPlan` struct（targets + skipped）
  - `belongs_to` 純函式（pid 重用防護）
  - `plan_kill` 純函式（決定哪些 pid 要送 signal）
  - 7 個單元測試
- `src-tauri/src/process/mod.rs` — 在 `refresh_and_collect` 之後新增 `read_procs` 函式（~20 行）
- `src-tauri/src/lib.rs` — 加一行 `pub mod killer;`（在 `pub mod ipc;` 下一行）
## 驗收指令輸出
```
$ cargo fmt --manifest-path src-tauri/Cargo.toml --check
（無輸出 = 通過）

$ cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.56s

$ cargo test --manifest-path src-tauri/Cargo.toml killer
running 7 tests
test killer::tests::all_ok ... ok
test killer::tests::belongs_to_rules ... ok
test killer::tests::locked_session ... ok
test killer::tests::missing_session ... ok
test killer::tests::nothing_left ... ok
test killer::tests::pid_one_and_zero_never_targeted ... ok
test killer::tests::skips_foreign_gone_and_unsafe ... ok
test result: ok. 7 passed; 0 failed; 0 ignored; 0 measured; 44 filtered out

$ pnpm test:rust
running 51 tests
test killer::tests::all_ok ... ok
test killer::tests::belongs_to_rules ... ok
test killer::tests::locked_session ... ok
test killer::tests::missing_session ... ok
test killer::tests::nothing_left ... ok
test killer::tests::pid_one_and_zero_never_targeted ... ok
test killer::tests::skips_foreign_gone_and_unsafe ... ok
test result: ok. 51 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
```
## 阻礙／疑問
無
