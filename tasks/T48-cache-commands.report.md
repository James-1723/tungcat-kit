# T48 報告
## 狀態
完成
## 改動檔案
- `src-tauri/src/commands.rs` — 新增 `use crate::cache;`、修改 imports 加入 `CacheInfo`/`CacheTrashResult`/`Session`、新增 `find_session` helper 與 `get_cache_info`/`trash_cache` 兩個 command
- `src-tauri/src/lib.rs` — `generate_handler!` 清單加入 `commands::get_cache_info` 與 `commands::trash_cache`
## 驗收指令輸出
```bash
$ cargo fmt --manifest-path src-tauri/Cargo.toml --check
（無輸出，通過）

$ cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.01s

$ pnpm test:rust
test result: ok. 71 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out

$ pnpm typecheck
（無輸出，通過）
```
## 阻礙／疑問
無
