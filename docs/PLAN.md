# TungCat — PLAN

> Planner 維護。每個任務完成並審查通過後在這裡標 ✅。
> 狀態：⬜ 待辦　🟡 進行中（已交給 Pi）　🔍 待審　🔧 修正中（有 fix 任務）　✅ 完成
> 負責：**Pi** = Executor（照 `tasks/Txx-*.md` 做）；**Planner** = Claude Code 自己做（任務編號 `Pxx`，不寫任務檔）。
> 任務檔只寫到目前里程碑；下一個里程碑的任務檔在前一個里程碑審完後才寫。

## 前置（Cam 手動，一次性）
- [x] pnpm：corepack shim（`/usr/local/bin/pnpm`），版本由 `package.json` 的 `packageManager: pnpm@10.34.9` 固定。
- [x] Rust 1.100 + `aarch64-apple-darwin`、Xcode 已安裝（2026-12-11 確認）。

---

## M0 — 專案骨架、設計 tokens、CI 指令（`pnpm tauri dev` 可跑）✅

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| P01 | Tangerine Brutalist → `DESIGN_TOKENS.md`、`theme.css`、`index.css` | — | Planner | ✅ | 依 Tasteboard board v3 重寫（2026-12-11）；Tailwind CLI 編譯 + 瀏覽器預覽確認 |
| P02 | IPC 契約 `ipc.rs` / `ipc.ts` | — | Planner | ✅ | Rust 序列化測試 3/3、TS strict 通過 |
| P03 | `tauri.conf.json`、`capabilities/default.json`、`icons/`、`.gitignore` | — | Planner | ✅ | `dragDropEnabled:false`；CSP 先 `null`，M4 收緊（P11） |
| P04 | `ARCHITECTURE.md`、`PLAN.md` | — | Planner | ✅ | |
| T01 | 前端設定檔：`package.json`、`tsconfig.json`、`vite.config.ts` | — | Pi | ✅ | Planner 小修：改用 pnpm 重裝、`packageManager` 改 pnpm@10.34.9 |
| T02 | 前端入口：`index.html`、`main.tsx`、`App.tsx`（hello） | T01 | Pi | ✅ | |
| T03 | Rust 骨架：`Cargo.toml`、`build.rs`、`main.rs`、`lib.rs` | P02, P03 | Pi | ✅ | tauri 解析到 2.13.0 |
| T04 | `src/lib/format.ts` + 測試 | T01 | Pi | ✅ | Planner 小修：四捨五入跨單位 |
| T05 | App 外框版面（TopBar / 左欄 / 舞台 / 底欄 placeholder） | T02 | Pi | ✅ | |
| P05 | M0 整合驗收：`pnpm install`、`pnpm check`、`pnpm tauri dev` 開出視窗 | T01–T05 | Planner | ✅ | **M0 完成** |

## M1 — Rust 記憶體/行程讀取 + 前端 Session 清單（無貓）✅

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作並通過編譯與測試（Rust 8 項、前端 tsc + vitest + 瀏覽器），規格中的簽章與片段皆已驗證。
> **執行順序**：Rust 鏈 T06→T07→T08→T09→T10→T11→T12 **必須依序**（都會改 `lib.rs` 或 `process/mod.rs`）；前端鏈 T13→T14→T15、T16→T17→T18 可與 Rust 鏈平行。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T06 | 加 `sysinfo`/`libc`/`plist` 依賴；`process/mod.rs`：`ProcInfo` + `refresh_and_collect` | T03 | Pi | ✅ | sysinfo 0.40：建構子回傳 Result、記憶體是 bytes |
| T07 | `safety.rs`：`lock_reason()` 純函式 + 測試 | T06 | Pi | ✅ | Planner 審查（安全） |
| T08 | `process/bundle.rs`：`app_bundle_root()` + `read_bundle_info()` + 測試 | T06 | Pi | ✅ | |
| T09 | `process/group.rs`：`group_sessions()` 純函式 + 測試 | T07, T08 | Pi | ✅ | |
| T10 | `memory.rs`：`host_statistics64` + 壓力 sysctl → `MemoryStats` | T09 | Pi | ✅ | 用 `libc`（mach2 0.4 沒有此 API） |
| T11 | `state.rs` + `error.rs` | T10 | Pi | ✅ | |
| T12 | `poller.rs` + `commands.rs`（get_snapshot / set_poll_interval）+ `lib.rs` 接線 | T09, T10, T11 | Pi | ✅ | |
| T13 | `src/lib/api.ts` + `mockSnapshot.ts`（瀏覽器假資料） | T01 | Pi | ✅ | 可與 Rust 鏈平行 |
| T14 | `src/state/store.ts`（snapshot、search、`filterSessions`）+ 測試；加 `zustand@5.1.0` | T13 | Pi | ✅ | |
| T15 | `hooks/useSnapshotListener.ts` | T13, T14 | Pi | ✅ | |
| T16 | `SessionCard.tsx`（含鎖住樣式、首字母圖示） | T04, T05 | Pi | ✅ | |
| T17 | `SessionList.tsx`（搜尋、排序、空狀態） | T14, T16 | Pi | ✅ | |
| T18 | `TopBar.tsx`（已用/總量文字）+ `App.tsx` 接上清單與 listener | T15, T17（實機驗收需 T12） | Pi | ✅ | |
| P06 | M1 整合驗收：與「活動監視器」比對數字誤差、閒置 CPU | T06–T18 | Planner | ✅ | Cam 實機目視確認數字正確 |

## M2 — Cat A 移植 + 播放器（idle / 舔毛 / 伸懶腰） ✅

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作：tsc 通過、測試 24 個全過，瀏覽器實測腳底與地面線同在 559 px、無半透明像素。
> **執行順序**：T19、T20、T22 可平行 → T21（要 T20）→ T23（要 T19–T21）。T22 在 M3 的 T32 才接上畫面。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| P07 | 複製 `reference/catA.ts` → `src/sprites/catA.ts`、`catA.test.ts`、`SPRITES.md` | T01 | Planner | ✅ | SHA-256 相同；測試以 `?raw` 比對原檔 |
| T19 | `cat/drawFrame.ts` 純函式 + 測試（mock ctx） | P07 | Pi | ✅ | 可與 T20、T22 平行 |
| T20 | `cat/CatAnimator.ts`（play / update / currentFrame）+ 測試 | P07 | Pi | ✅ | 不碰 DOM |
| T21 | `cat/idleScheduler.ts`（6–15 秒隨機插 lick/stretch）+ 測試 | T20 | Pi | ✅ | 注入 random 以便測試 |
| T22 | `cat/ParticleSystem.ts`（cacheBlock：重力、彈跳、堆疊、淡出）+ 測試 | P07 | Pi | ✅ | 顏色用調色盤 C / c |
| T23 | `cat/layout.ts` + `CatStage.tsx`：canvas、resize、DPR、貼地、整數倍放大、idle 循環；接進 `App.tsx` | T19–T21 | Pi | ✅ | 視窗隱藏時停 rAF；只在換格時重畫 |

## M3 — 拖曳餵貓 + 確認 + 結束行程 + 吐快取動畫

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作：Rust 56 個測試全過、clippy 無警告（含真的開 `sleep` 子行程測 SIGTERM / 倖存者 / SIGKILL / 拒絕自己與 pid ≤ 1），並把 T32 → T33 的任務程式碼逐段貼回驗證 fmt/clippy/test；前端 tsc 通過、測試 82 個全過，瀏覽器實測拖曳、hover 張嘴、確認框（focus 在取消、Esc／Enter 都是取消）、吃掉後吐方塊堆疊、Spotify 強制結束、node 失敗問號。
> 原規劃的 T24–T32 拆細成 T24–T36（每個任務 1–3 個檔案），M4／M5 編號順延 4。
> **執行順序**（同一波可平行）：
> ① T24、T26、T28、T32 → ② T25（要 T24）、T33（要 T32）→ ③ T27（要 T25、T26）、T29（要 T25）、T34（要 T33）→ ④ T30（要 T29）→ ⑤ T31（要 T25，T30 之後才好手測）、T35（要 T27、T28、T30）→ ⑥ T36（要 T31、T35）
> 會改到同一個檔案的任務已排成先後：`App.tsx` T30 → T35；`CatStage.tsx` T31 → T36；`killer.rs` T32 → T33。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T24 | `lib/hitTest.ts`：`pointInRect`、`catHitRect` + 測試 | — | Pi | ⬜ | |
| T25 | store 擴充：drag / catRect / feed / catCue / reclaimed / log + 測試 | T24 | Pi | ⬜ | 拖曳判定在 store 裡 |
| T26 | `api.ts`：`terminateSession` / `forceKillSession` + 瀏覽器假資料 | — | Pi | ⬜ | 假資料：Spotify 有倖存者、node 失敗 |
| T27 | `state/feed.ts` 餵食流程（確認 → TERM → 問強制 → 收尾）+ 測試 | T25, T26 | Pi | ⬜ | api 可注入 |
| T28 | `ConfirmDialog.tsx`（focus 在取消、Esc 取消、Enter 不確認） | — | Pi | ⬜ | |
| T29 | `hooks/usePointerDrag.ts` + `DragGhost.tsx` | T25 | Pi | ⬜ | 不用 HTML5 DnD |
| T30 | `SessionCard` 接拖曳；`App` 掛 `DragGhost` | T29 | Pi | ⬜ | |
| T31 | `CatStage`（一）：回報 catRect、hover → eat 第 1 格、`brut-target` | T24, T25 | Pi | ⬜ | |
| T32 | `killer.rs`（一）：`belongs_to` / `plan_kill` 純函式 + `process::read_procs` | — | Pi | ⬜ | **Planner 安全審查必做** |
| T33 | `killer.rs`（二）：`send_signal`（擋 pid ≤ 1）/ `wait_for_exit` / `execute` + 真子行程測試 | T32 | Pi | ⬜ | **Planner 安全審查必做** |
| T34 | `commands.rs`：async `terminate_session` / `force_kill_session` + 註冊 | T33 | Pi | ⬜ | **Planner 安全審查必做** |
| T35 | `FeedFlow.tsx` + 底欄顯示回收量／最新紀錄 | T27, T28, T30 | Pi | ⬜ | |
| T36 | `cat/feedFx.ts` + `CatStage`（二）：eat 循環、vomit index 5 噴方塊（16 MB 一顆，4–80）、confused 問號 | T22, T31, T35 | Pi | ⬜ | |
| P08 | M3 安全審查（PRD §7 全條）+ 實機餵食測試（用 `sleep` 假 App） | T32–T36 | Planner | ⬜ | |

## M4 — 打磨：壓力條、事件紀錄、打包 `.dmg`

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T37 | `PressureBar.tsx`（normal/warning/critical 配色）接進 TopBar | T18 | Pi | ⬜ | |
| T38 | `EventLog.tsx` + `BottomBar.tsx`（已回收 XX MB）；取代 T35 暫放在 `App.tsx` 底欄的寫法 | T25, T35 | Pi | ⬜ | |
| T39 | `icon.rs`：`.icns` → PNG data URL + `get_session_icon` | T12 | Pi | ⬜ | 依賴版本由 Planner 指定 |
| T40 | `SessionCard` 取圖示並快取（失敗用首字母） | T39, T16 | Pi | ⬜ | |
| P09 | 效能檢查：閒置 CPU < 2%、App 記憶體 < 150 MB；必要時開 fix 任務 | T37–T40 | Planner | ⬜ | |
| P10 | 收緊 CSP（`tauri.conf.json`） | T40 | Planner | ⬜ | |
| P11 | `pnpm tauri build` 產出 `.dmg`；提醒 Cat A 外型授權（PIXTA 參考）確認 | P09, P10 | Planner | ⬜ | |

## M5 — 選做：只吃快取、選單列圖示

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T41 | `cache.rs`：`get_cache_info` / `trash_cache`（`trash` crate，只移到垃圾桶） | T12 | Pi | ⬜ | Planner 安全審查 |
| T42 | 卡片右鍵選單「只吃快取」+ 確認流程 | T41, T35 | Pi | ⬜ | |
| P12 | 選單列（tray）圖示：`tauri.conf.json` / capabilities | M4 | Planner | ⬜ | |

---

## 審查紀錄
（格式：`日期｜任務｜結果｜備註｜建議 commit 訊息`）
2026-12-11｜T01｜✅ 通過（含 Planner 小修）｜Pi 用 `npm install` 產生 `package-lock.json`，且 `package.json` 多出 `packageManager: pnpm@12.28.0`（corepack 自動寫入，該版本在本機下載不完整，`pnpm` 無法執行）。Planner 刪除 `package-lock.json`、`packageManager` 改為 `pnpm@10.34.9`、以 pnpm 重裝產生 `pnpm-lock.yaml`。三個設定檔內容與規格一致。`pnpm typecheck` / `pnpm test` 通過，esbuild、tauri-cli 2.13.0 可執行。｜`chore(M0): scaffold Planner docs, design tokens, IPC contract and frontend config (T01)`
2026-12-11｜T02｜✅ 通過｜三個檔案與規格逐字一致，無範圍外改動（`App.tsx` 用了任務允許的 `React.JSX.Element` 寫法）。`pnpm typecheck`、`pnpm build` 通過。瀏覽器實測：底色 `#F58B57` + 紙紋 multiply、面板 2px 墨框無陰影無圓角、四個字體皆載入、按鈕 hover 0ms 反轉（Cancel→墨黑、Feed→朱紅）。Planner 另新增 `.claude/launch.json`（`pnpm dev` 預覽設定）。｜`feat(M0): add frontend entry with Tangerine Brutalist hello panel (T02)`
2026-12-11｜T03｜✅ 通過｜四個檔案與規格一致，`ipc.rs` 未被改動。`cargo fmt --check`、`cargo check` 通過；`cargo test` ipc 契約 3/3。Cargo.lock 解析到 tauri 2.13.0。報告的「驗收指令輸出」是空的（下次要求貼真實輸出）。｜`feat(M0): add Tauri v2 Rust skeleton wired to IPC contract (T03)`
2026-12-11｜T04｜✅ 通過（含 Planner 小修）｜三個函式與規格一致，原測試 18/18。Planner 補測邊界值發現 `formatBytes(1024² − 1)` 顯示 `1024.0 KB`（規格沒寫四捨五入跨單位，屬 Planner 規格漏洞）；已在 `format.ts` 加 6 行進位處理、`format.test.ts` 加 1 個測試，現 19/19。報告驗收輸出同樣是空的。｜`feat(M0): add byte/percent formatting utils with tests (T04)`
2026-12-11｜T05｜✅ 通過｜`App.tsx` 與規格一致，只改這一個檔案。`pnpm typecheck`、`pnpm build` 通過。瀏覽器 1200×780 實測：頂欄 64 / 底欄 56 / 左欄 320，地面線距底 15.3%，卡片 hover 0ms 反轉、鎖住卡片透明虛線框且 hover 不變、`cursor: not-allowed`；960×640 無整頁捲軸。｜`feat(M0): add four-region app shell layout with placeholder sessions (T05)`
2026-12-11｜P05｜✅ M0 完成｜`pnpm check` 全綠（vitest 19/19、cargo test 3/3）。`pnpm tauri dev`：Vite 1420 啟動、Rust 編譯完成、`target/debug/tungcat` 執行並建立一般視窗，log 無 panic / error。（視窗截圖因 Claude App 中途結束未取得；畫面內容已在瀏覽器驗證。）｜（併入上面三個 commit，或合成一個：`feat(M0): complete project skeleton (T03–T05)`）
2026-12-11｜T06–T18｜✅ 通過（M1 全部 13 個任務）｜改動都在任務範圍內；`ipc.rs`、`ipc.ts`、`tauri.conf.json`、capabilities 沒被動過，沒有 `package-lock.json`。**安全規則（T07）逐行審過**：判斷順序、名稱大小寫敏感、讀不到 uid 也鎖，都與規格一致。`cargo fmt --check`、`cargo clippy --all-targets` 都沒有警告；`cargo test` 44/44（第二次收集 9.3 ms；記憶體實測：總量 24 GB、已用 16.3 GB、壓力 Normal）。前端 `pnpm typecheck`、`pnpm build` 通過，vitest 29/29。瀏覽器假資料實測：清單 8 筆，隱藏 mDNSResponder 和 TungCat；頂欄數字每 2 秒變動；搜 `mdns` 剩 1 筆且顯示 `LOCKED · OTHER USER`；搜 `zzz` 顯示 NO MATCH。`pnpm tauri dev` 連續跑 3 分鐘以上沒有 panic，RSS 140 MB、CPU 3.6%（debug build）。小瑕疵：`SessionCard` 用了 `as LockReason` 型別斷言，不影響行為，不另開修正任務。Pi 這次都有貼驗收輸出，但 T12 的 Console 結果和 T18 的實機勾選項目沒做。｜`feat(M1): read memory stats and process sessions in Rust, render live session list (T06–T18)`
2026-12-11｜P07｜✅ 完成（Planner）｜`reference/catA.ts` → `src/sprites/catA.ts` 逐位元組複製（SHA-256 `f3f47f72…de7239`）。`catA.test.ts` 18 項：用 Vite `?raw` 匯入比對兩份原始檔（不需要 `@types/node`；已確認改一個字元就會失敗）、28×20、調色盤字元、frames/durations 等長、五個動作與 PRD 格數。另寫 `docs/SPRITES.md`。｜（`src/sprites/` 已隨 M1 commit 一起提交；`SPRITES.md` 與 M2 任務檔併入下一個 commit：`docs(M2): add SPRITES.md and M2 task files (P07, T19–T23)`）
2026-12-11｜P06｜✅ M1 完成｜Cam 以 `pnpm tauri dev` 實機確認：左欄為本機真實 App、依記憶體排序，頂欄已用／總量與「活動監視器」一致。閒置 CPU 的正式量測併入 M4 的 P09（release build）。｜（併入下一個 docs commit）
2026-12-11｜T19–T23｜✅ 通過（M2 完成，含 Planner 小修）｜改動都在任務範圍內：只新增 `src/cat/*` 和 `CatStage.tsx`，`App.tsx` 只改了規定的 2 行；`catA.ts` 與 `reference/catA.ts` 用 `cmp` 比對完全相同。`pnpm typecheck`、`pnpm test`（8 個檔案、77 項）、`pnpm build` 都通過。**Planner 小修 2 處**：① T22 `spawn` 原本只抽一次亂數 `r`，vx、vy 共用，結果所有粒子都落在同一條拋物線族上；改回規格的兩次 `random()`（2 行，測試用的是固定亂數，所以抓不到這個問題）。② T19 測試案例 1 用了 `CAT_A_PALETTE`，沒照規格用 `{ K:'#111', W:'#fff' }`，讓測試綁死調色盤；已改回規格。**手動驗收（Pi 沒做，Planner 在瀏覽器實測）**：1200×780 時舞台 880×660、scale 12、DPR 2、`imageSmoothingEnabled=false`，貓腳最底列 = 地面線上緣 559 px；20 秒取樣看到 idle 約每 2.8 秒循環一次，插播在 3.1 s 和 16.9 s（間隔 13.8 s，在 6–15 s 內），播完回到 idle；960×640 時 scale 11，腳底 = 地面線 440 px，有截到伸懶腰畫面；Console 沒有錯誤或 fast refresh 警告。另外確認：Browser pane 在背景時 rAF 只有 2 fps，加上 dt 夾 100 ms，動畫會變慢，這是預期行為。｜`feat(M2): animate Cat A on a pixel-perfect canvas stage with idle interludes (T19–T23)`
