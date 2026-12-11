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

## M3 — 拖曳餵貓 + 確認 + 結束行程 + 吐快取動畫 ✅

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作：Rust 56 個測試全過、clippy 無警告（含真的開 `sleep` 子行程測 SIGTERM / 倖存者 / SIGKILL / 拒絕自己與 pid ≤ 1），並把 T32 → T33 的任務程式碼逐段貼回驗證 fmt/clippy/test；前端 tsc 通過、測試 82 個全過，瀏覽器實測拖曳、hover 張嘴、確認框（focus 在取消、Esc／Enter 都是取消）、吃掉後吐方塊堆疊、Spotify 強制結束、node 失敗問號。
> 原規劃的 T24–T32 拆細成 T24–T36（每個任務 1–3 個檔案），M4／M5 編號順延 4。
> **執行順序**（同一波可平行）：
> ① T24、T26、T28、T32 → ② T25（要 T24）、T33（要 T32）→ ③ T27（要 T25、T26）、T29（要 T25）、T34（要 T33）→ ④ T30（要 T29）→ ⑤ T31（要 T25，T30 之後才好手測）、T35（要 T27、T28、T30）→ ⑥ T36（要 T31、T35）
> 會改到同一個檔案的任務已排成先後：`App.tsx` T30 → T35；`CatStage.tsx` T31 → T36；`killer.rs` T32 → T33。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T24 | `lib/hitTest.ts`：`pointInRect`、`catHitRect` + 測試 | — | Pi | ✅ | |
| T25 | store 擴充：drag / catRect / feed / catCue / reclaimed / log + 測試 | T24 | Pi | ✅ | 拖曳判定在 store 裡 |
| T26 | `api.ts`：`terminateSession` / `forceKillSession` + 瀏覽器假資料 | — | Pi | ✅ | 假資料：Spotify 有倖存者、node 失敗 |
| T27 | `state/feed.ts` 餵食流程（確認 → TERM → 問強制 → 收尾）+ 測試 | T25, T26 | Pi | ✅ | api 可注入 |
| T28 | `ConfirmDialog.tsx`（focus 在取消、Esc 取消、Enter 不確認） | — | Pi | ✅ | |
| T29 | `hooks/usePointerDrag.ts` + `DragGhost.tsx` | T25 | Pi | ✅ | 不用 HTML5 DnD |
| T30 | `SessionCard` 接拖曳；`App` 掛 `DragGhost` | T29 | Pi | ✅ | |
| T31 | `CatStage`（一）：回報 catRect、hover → eat 第 1 格、`brut-target` | T24, T25 | Pi | ✅ | |
| T32 | `killer.rs`（一）：`belongs_to` / `plan_kill` 純函式 + `process::read_procs` | — | Pi | ✅ | **Planner 安全審查必做** |
| T33 | `killer.rs`（二）：`send_signal`（擋 pid ≤ 1）/ `wait_for_exit` / `execute` + 真子行程測試 | T32 | Pi | ✅ | **Planner 安全審查必做** |
| T34 | `commands.rs`：async `terminate_session` / `force_kill_session` + 註冊 | T33 | Pi | ✅ | **Planner 安全審查必做** |
| T35 | `FeedFlow.tsx` + 底欄顯示回收量／最新紀錄 | T27, T28, T30 | Pi | ✅ | |
| T36 | `cat/feedFx.ts` + `CatStage`（二）：eat 循環、vomit index 5 噴方塊（16 MB 一顆，4–80）、confused 問號 | T22, T31, T35 | Planner | ✅ | 使用者指示由 Planner 執行 |
| P08 | M3 安全審查（PRD §7 全條）+ 實機餵食測試（用 `sleep` 假 App） | T32–T36 | Planner | ✅ | |

## M4 — 打磨：壓力條、事件紀錄、App 圖示、打包 `.dmg` ✅

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作：Rust 62 個測試全過、clippy 無警告；`icon.rs` 在本機 121 個 App 實測 117 個拿得到圖示（平均 11 KB、約 2 ms／個；拿不到的是沒有 `CFBundleIconFile` 或 JPEG 2000 圖示，用首字母）。前端 tsc 通過、測試全過；瀏覽器 1200×780 與 960×640 實測壓力條三種壓力配色、事件紀錄面板開關（Esc 關閉）、卡片圖示與首字母備援、沒有橫向捲軸。
> 原規劃的 T37–T40 拆細成 T37–T43（每個任務 1–3 個檔案），M5 編號順延 3。
> **執行順序（同一波可平行）**：
> ① T37、T38、T40、T42 → ② T39（要 T37、T38）、T41（要 T40）、T43（要 T42）→ ③ P09、P10 → ④ T46、T47（P09 開的效能修正，可平行）→ ⑤ P11 最終打包
> 會改到同一個檔案的任務：`lib.rs` T40 → T41（已是相依關係）。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T37 | `lib/pressureBars.ts` + 測試 + `PressureBar.tsx`（normal/warning/critical 配色） | T18 | Pi | ✅ | 只建元件 |
| T38 | `formatClock` + 測試 + `EventLog.tsx`（最新一筆 + 展開面板） | T25 | Pi | ✅ | 只建元件 |
| T39 | `BottomBar.tsx`；`TopBar` 接 PressureBar；`App` 換成 BottomBar | T37, T38 | Pi | ✅ | 取代 T35 暫放的底欄 |
| T40 | `icon.rs`：`.icns` → PNG data URL + 6 個測試；加 `icns =0.5.0`、`base64 =0.23.1` | T12 | Pi | ✅ | **Planner 審查**（只讀檔、擋 `..`） |
| T41 | `get_session_icon` command（只收 session id，路徑由後端快照決定） | T40 | Pi | ✅ | **Planner 審查** |
| T42 | `api.getSessionIcon` + `state/icons.ts` 快取 hook + 測試 | T26 | Pi | ✅ | |
| T43 | `SessionCard`、`DragGhost` 顯示圖示（失敗用首字母） | T42（實機要 T41） | Pi | ✅ | |
| P09 | 效能檢查：閒置 CPU < 2%、App 記憶體 < 150 MB（release build）；必要時開 fix 任務 | T39, T43 | Planner | ✅ | 開 T46、T47 修正後通過 |
| P10 | 收緊 CSP（`tauri.conf.json`，`img-src` 要允許 `data:`）+ 實機看圖示 | T41, T43 | Planner | ✅ | |
| T46 | `ProcTracker`：只把新的／變過的 pid 交給 sysinfo，其他用 `proc_pidinfo` 讀記憶體 | P09 | Pi | ✅ | **Planner 審查**（exe 必須沿用 sysinfo） |
| T47 | `CatStage` 閒置時 `setTimeout` 睡到下一次換格；`CatAnimator.msUntilNextFrame()` | P09 | Pi | ✅ | 可與 T46 平行 |
| P11 | `pnpm tauri build` 產出 `.dmg`；提醒 Cat A 外型授權（PIXTA 參考）確認 | T46, T47, P10 | Planner | ✅ | **M4 完成**；ad-hoc 簽章；授權待 Cam 確認 |

## M5 — 選做：只吃快取、選單列圖示 ✅

> 任務檔已寫（2026-12-11）。Planner 先在 scratch 寫參考實作：Rust 73 個測試過（1 個會真的丟垃圾桶的測試標 `#[ignore]`，手動跑過）、clippy 無警告；前端 typecheck、125 項測試過。瀏覽器假資料實測右鍵選單、MEASURING、確認框、吃快取吐方塊、沒有快取時困惑、鎖住項目停用、Esc 關閉。debug `.app` 實測：假 App FakeCache（bundle id `app.tungcat.fakecache`，4 MB 測試快取）→ 右鍵 → 確認框顯示 3.8 MB → 吃掉後資料夾移走、事件紀錄一行、RECLAIMED 不變；關閉視窗 = 藏起來（行程還在），再開 App 視窗回來、狀態保留；⌘Q 正常結束。**還沒驗到**：選單列圖示本身（選單列被其他工具收起，看不到；請 Cam 實機確認）。
> 原規劃 T44、T45、P12 拆細成 T44、T45、T48–T53 + P12（T46、T47 已用在 M4）。
> **設計決定**：快取用 `trash` crate 的 `NsFileManager` 方法（不跑 osascript、不跳權限視窗）；路徑只由 `$HOME/Library/Caches/<快照裡的 bundle id>` 組成，bundle id 白名單字元、不可 `.` 開頭或含 `..`，資料夾是 symlink 當作沒有快取；鎖住的 session 拒絕。吃快取**不**計入「已回收記憶體」（那是硬碟不是 RAM），只寫紀錄 + 吐方塊。關閉視窗改成藏到選單列，⌘Q／選單列「結束 TungCat」才結束。
> **執行順序（同一波可平行）**：
> ① T44、T45 → ② T48（要 T44）、T49（要 T45）→ ③ T50（要 T49）、T52（要 T48）→ ④ T51（要 T50）、T53（要 T52）→ ⑤ P12
> 會改到同一個檔案的任務：`lib.rs` T44 → T48 → T52；`Cargo.toml` T44 → T52（都已是相依關係）。

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T44 | `cache.rs`：bundle id 檢查、`cache_dir`、`dir_size`、`cache_info`、`trash_cache`、`move_to_trash` + 7 個測試；加 `trash =5.4.0` | T12 | Pi | ✅ | **Planner 安全審查** |
| T45 | `api.ts`：`getCacheInfo` / `trashCache` + 瀏覽器假資料 | T42 | Pi | ✅ | |
| T48 | `get_cache_info` / `trash_cache` commands（只收 session id） | T44 | Pi | ✅ | **Planner 安全審查** |
| T49 | `state/cacheFlow.ts`（`useCacheStore`、右鍵選單、流程）+ 14 個測試 | T45 | Pi | ✅ | |
| T50 | `CardMenu.tsx`、`CacheFlow.tsx` | T49 | Pi | ✅ | 只建元件 |
| T51 | `SessionCard` 右鍵開選單；`App` 放入兩個元件 | T50 | Pi | ✅ | |
| T52 | `tray.rs` + tauri features `tray-icon`、`image-png`；關視窗改藏起來、Dock 點擊叫回 | T48, P12a | Pi | ✅ | |
| T53 | poller 更新選單列記憶體文字（一樣就不設） | T52 | Pi | ✅ | |
| P12a | 選單列圖示 `src-tauri/icons/tray.png`（Cat A idle 第 1 格：K 不透明、其他 31% 透明，56×32，template） | — | Planner | ✅ | |
| P12 | 安全審查 T44／T48；實機：吃假 App 快取、選單列圖示與文字、關視窗／叫回／結束；release 閒置 CPU 仍 < 2%；重打 `.dmg` | T51, T53 | Planner | ✅ | **M5 完成**；選單列圖示由 Cam 確認 |

## M6 — 打磨：吐之前的醞釀、戳貓冒愛心

> 任務檔已寫（2026-12-11）。Cam 回報吐的動畫「應該先醞釀才吐」，並要求加「滑鼠戳貓冒愛心」（參考 Cam 提供的 Pixel Cat Studio 範例）。
> **查到的原因**：`catA.ts` 的 vomit 影格和參考稿一樣（低頭／拱背交替 5 格 = 1.1 秒，第 5 格才吐），方塊也是第 5 格才噴。問題在 `CatStage` 的計時：閒置時 `tick` 會睡到下一次換格，新 cue 進來 `play()` 之後，下一次 `tick` 把睡掉的時間（數百毫秒）一次算給新動畫，開頭的格子被跳過。瀏覽器加記錄實測：修之前 `vomit:0` 只播了 33 ms、`eat:0` 整格沒出現；修之後 `vomit:0` 233 ms，第 0–4 格醞釀共約 1.1 秒。
> Planner 先在 scratch 寫參考實作：typecheck、vitest 16 個檔案 131 項過；瀏覽器 1200×780 假資料實測醞釀完整、拱背時冒冷汗（第 1、3 格各約 0.5 秒）、待機點貓冒 3 顆愛心約 0.7 秒淡出並跳一下、點空白處沒反應、游標只在貓身上變手指。T55 的逐步修改已在副本上套一次，結果與參考實作逐位元組相同。
> **設計決定**：只在待機／舔毛／伸懶腰時可以戳（吃、吐、拖曳、餵食流程中不行）；不做參考稿的「呼嚕呼嚕」toast 文字；愛心和冷汗用新的 `FloaterSystem`，不動 `ParticleSystem`（方塊有地面堆疊，用途不同）。
> **執行順序**：T54 → T55 → P13

| # | 標題 | 相依 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|---|
| T54 | `floaters.ts`（`FloaterSystem`：愛心、冷汗、淡出）+ 6 個測試 | — | Pi | ✅ | 只建模組 |
| T55 | 修 vomit 計時（新 cue 重設 `last`）；吐前冒冷汗；左鍵戳貓冒愛心、跳一下 | T54 | Pi | ✅ | `feedFx.ts`、`CatStage.tsx` |
| P13 | 瀏覽器假資料驗收 + release 實機看一次；閒置 CPU 不變 | T55 | Planner | 🟡 | 瀏覽器驗收 ✅；實機請 Cam 戳一下確認 |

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
2026-12-11｜T24–T35｜✅ 通過｜Pi 的 21 個檔案和 Planner 在 scratch 寫的參考實作逐檔 `diff`，**完全相同**（`App.tsx` 只多了 T35 規定的 `'0.0 MB'` 寫法和 1 個空行）。沒有範圍外改動，`ipc.rs`／`ipc.ts`／`tauri.conf.json`／capabilities／`catA.ts` 都沒被動過。**安全審查（T32–T34）**：`killer.rs`、`commands.rs`、`lib.rs`、`process/mod.rs` 與參考實作逐位元組相同。後端用自己的最新快照查 session，送 signal 前重讀 pid，重跑 `lock_reason` 和 `belongs_to`；`send_signal` 拒絕 pid ≤ 1 與 > i32::MAX；不可能殺到自己或 root 的行程。`cargo fmt --check` 和 `clippy -D warnings` 都沒有問題，`cargo test` 56/56 連跑 3 次，沒有殘留的 `sleep`。前端 `pnpm typecheck`、`pnpm test`（11 個檔案、98 項）、`pnpm build` 都通過。Pi 的報告都有貼真實輸出。｜`feat(M3): drag sessions onto the cat to terminate them, with confirm dialogs and a safe Rust killer (T24–T35)`
2026-12-11｜T36｜✅ 完成（Planner 執行）｜使用者指示由 Planner 直接執行。從任務檔取出 3 個程式碼區塊，確認和 scratch 參考實作相同後原樣寫入（`feedFx.ts`、`feedFx.test.ts`、`CatStage.tsx`）；`ParticleSystem.ts`、`catA.ts` 沒動。`pnpm typecheck`、`feedFx.test` 2/2、`pnpm test`（12 個檔案、100 項）、`pnpm build` 都通過。瀏覽器 1200×780 實測：拖 Notion → 確認 → 貓嚼約 1 秒後從嘴巴往左上噴藍色方塊；回收量顯示 385.1 MB，Notion 從清單消失；方塊消失後 2 秒內只重畫 5 次（只剩 idle 換格，沒有每幀重畫）；拖 node → 頭上出現像素問號，約 2 秒後消失；Console 沒有錯誤。｜`feat(M3): make the cat chew, spit cache blocks and look confused when fed (T36)`
2026-12-11｜P08｜✅ M3 完成（Planner）｜**PRD §7 逐條審查**：① 不可結束名單：`safety.rs` 的 `BLOCKED_NAMES` 七個名稱齊全（大小寫敏感），另外擋 pid ≤ 1、系統路徑（`/System/Library/`、`/usr/libexec/`、`/usr/sbin/`、`/sbin/`）、uid 不是自己的行程（含 root 和讀不到 uid）、TungCat 自己；`killer::plan_kill` 送 signal 前重讀行程、重跑 `lock_reason` 和 `belongs_to`，`send_signal` 拒絕 pid ≤ 1 和 > i32::MAX。② 全專案 grep：沒有 `sudo`、`purge`、`Command::new`（只在測試裡）、刪檔，也沒碰 `/Library`；capabilities 只有 `core:default`。③ 破壞性動作：`terminate` 要先在確認框按「吃掉」，`forceKill` 要在第二個確認框按「強制結束」；兩個對話框預設 focus 都在取消／保留。**實機測試**：用 `pnpm tauri build --debug --bundles app` 打包的 TungCat.app（`tauri dev` 的視窗沒有 bundle id，沒辦法用電腦操作工具控制）。假 App 用自己編的 C 程式包成 `.app`、ad-hoc 簽章：FakeHog（2 個行程，約 420 MB）、FakeStubborn（忽略 SIGTERM，約 200 MB）。直接複製 `/bin/sleep` 會被 macOS 用 SIGKILL 殺掉，所以沒用它。結果：拖 FakeHog 按取消 → 行程都還在；再拖按吃掉 → 2 個行程被 SIGTERM 結束，卡片消失，底欄 423.3 MB，有紀錄；拖 FakeStubborn → 3 秒後跳出「還沒吃完」，行程仍存活 → 按強制結束 → 行程消失，累計 624.9 MB；拖鎖住的 Finder、TungCat 自己 → 拖不動、沒有對話框，Finder 仍在執行。測試結束後假 App 和 debug App 都已關閉並刪除。**未涵蓋**：視窗在背景時截圖抓不到嚼／吐動畫（動畫已在 T36 用瀏覽器驗過）。｜（無程式改動，PLAN.md 併入 T36 commit）
2026-12-11｜T37–T43｜✅ 通過｜Pi 的 14 個前端檔案和 6 個 Rust 檔案（`icon.rs`、`commands.rs`、`lib.rs`、`Cargo.toml`，以及沒動到的 `killer.rs`、`process/mod.rs`）和 scratch 參考實作逐檔 `diff`，**完全相同**。沒有範圍外改動，`ipc.rs`／`ipc.ts`／`tauri.conf.json`／capabilities／`catA.ts` 都沒被動過。**T40／T41 安全審查**：`icon.rs` 只讀檔，不寫檔、不執行外部程式；`CFBundleIconFile` 空字串、含 `/` 或 `..` 一律拒絕；`.icns` 超過 8 MB 不讀；`get_session_icon` 只收 session id，路徑由後端最新快照的 `bundle_path` 決定，讀檔放在 `spawn_blocking`。`pnpm typecheck`、`pnpm test`（14 個檔案、110 項）、`pnpm build`、`cargo fmt --check`、`clippy -D warnings`、`cargo test` 62/62 都通過。實機（release build）：卡片顯示真的 App 圖示，沒有圖示的用首字母；壓力條、底欄、LOG 按鈕都正常。｜`feat(M4): add pressure bar, event log, bottom bar and real app icons on session cards (T37–T43)`
2026-12-11｜P10｜✅ 完成（Planner）｜`tauri.conf.json`：`csp` 改成 `default-src 'self'`、`script-src 'self'`、`style-src 'self'`、`img-src 'self' data:`、`font-src 'self'`、`connect-src ipc: http://ipc.localhost`，並禁止 `object-src`、`base-uri`、`form-action`、`frame-src`。另外設 `devCsp`（多允許 `'unsafe-inline'` 樣式和 `ws://localhost:1420`），因為 Tauri 2.13 在 dev 模式會沿用 `csp`，而 Vite dev 會插入 `<style>` 並使用 HMR websocket。程式碼裡沒有 `innerHTML`、`eval`、`cssText`；React 的 `style` 屬性走 CSSOM，不受 `style-src` 限制。release build 實測：App 圖示（data URL）、四個字體、紙紋（data: SVG）、壓力條、貓的 canvas 都正常顯示。｜`chore(M4): tighten CSP for the release build (P10)`
2026-12-11｜P09｜🔧 CPU 超標，開 T46、T47｜release build，量測 90 秒的 cputime 差值。**記憶體**：footprint 主行程 36–44 MB + WebContent 63–97 MB ≈ 100–136 MB（另有共用的 WebKit GPU 約 25 MB），< 150 MB，通過。**CPU**：視窗被遮住時主行程 2.4%；視窗可見時主行程 3.4–4.6%、WebContent 4.4–4.8%，超標。`sample` 找到兩個原因：① poller 執行緒約 1.7%：sysinfo 0.40 在 macOS 每刷新一個行程都會做兩次 `sysctl(KERN_PROCARGS2)`（`refresh_kind` 擋不掉；約 800 個行程，冷快取下約 20 ms／次）；② `CatStage` 一直用 rAF 每幀喚醒（60–120 Hz），但閒置時畫面每 170–750 ms 才換一格。scratch 參考實作（`ProcTracker` + 閒置 setTimeout）實測：poller 降到 0.26%，主行程 1.34%，WebContent 1.64%；瀏覽器實測換格間隔和 `durations` 誤差 < 10 ms，餵食、強制結束、吐方塊都正常，Console 沒有錯誤。**prototype 過程發現的陷阱**（已寫進 T46）：`proc_pidpath` 回傳解析後的實體路徑（`/System/Volumes/Preboot/Cryptexes/...`），和 sysinfo 的 exe 不同，不能拿來取代，否則 `safety.rs` 的 `/System/Library/` 檢查會失效；判斷行程有沒有 exec 改用 `pbi_comm`。｜（無程式改動；修正在 T46、T47）
2026-12-11｜P11｜🟡 打包流程已驗證｜`pnpm tauri build` 約 35 秒產出 `TungCat.app`（3.6 MB）和 `TungCat_0.1.0_aarch64.dmg`（1.9 MB）。`hdiutil verify` 通過；掛載後有 `TungCat.app` 和 `Applications` 捷徑，bundle id `app.tungcat.desktop`。簽章是 ad-hoc（沒有 Developer ID、沒有公證），所以別台 Mac 下載後 Gatekeeper 會擋，要右鍵 → 打開，或在「系統設定 → 隱私權與安全性」允許。**提醒**：Cat A 外型原本參考 PIXTA 圖庫圖片，對外發佈前要確認授權，或把外型改到不再是原圖的複製（PRD §5）。T46／T47 審完後重打最終版。｜—
2026-12-11｜T46、T47｜✅ 通過｜5 個檔案（`process/mod.rs`、`poller.rs`、`CatAnimator.ts`、`CatAnimator.test.ts`、`CatStage.tsx`）和 scratch 參考實作逐檔 `diff`，**完全相同**，沒有其他改動。**T46 安全審查**：名稱、exe、uid 一律沿用 sysinfo 的值，沒有用 `proc_pidpath`；`read_procs`、`safety.rs`、`killer.rs` 都沒動，killer 送 signal 前仍然每次重讀。`pnpm typecheck`、`pnpm test`（14 個檔案、111 項）、`cargo fmt --check`、`clippy -D warnings` 都通過；`cargo test` 65/65 連跑 3 次，沒有殘留的 `sleep`。**release 實測**（打包好的 TungCat.app，視窗可見，閒置 90 秒）：主行程 **0.79%**（原本 2.4–4.6%）、WebContent **0.94%**（原本 4.4–4.8%）；`sample` 10 秒，poller 執行緒忙碌 0.32%（原本 1.7%）。記憶體 footprint 主行程 39 MB + WebContent 87 MB = 127 MB。畫面：App 圖示、壓力條正常，鎖住的系統項目仍是虛線框，兩次截圖的貓是不同格（動畫有在跑）。T47 的瀏覽器驗證（換格間隔、餵食、吐方塊）在 P09 用同一份程式碼做過。｜`perf(M4): refresh only new or changed processes and let the cat stage sleep between frames (T46, T47)`
2026-12-11｜P09、P11｜✅ M4 完成（Planner）｜P09：閒置 CPU 和記憶體都達標（數字見上一筆）。P11：用 T46／T47 之後的程式碼重新打包，`TungCat_0.1.0_aarch64.dmg` 1.9 MB（SHA-256 `cacaec4b…7f6a0`），`hdiutil verify` 通過；掛載後有 `TungCat.app` 和 `Applications` 捷徑，裡面的執行檔和剛才實測的 App 逐位元組相同。簽章是 ad-hoc，沒有公證，別台 Mac 要右鍵 → 打開。**對外發佈前**：確認 Cat A 外型（PIXTA 參考圖）的授權，或修改外型（PRD §5）。｜（PLAN／ARCHITECTURE 併入上面的 commit）
2026-12-11｜M5 規劃｜📝 任務檔已寫（Planner）｜T44、T45、T48–T53 寫好；P12a 選單列圖示已放進 `src-tauri/icons/tray.png`。scratch 參考實作的測試與實機結果見 M5 段落說明。發現一個既有的小問題（不影響 M5）：行程用相對路徑啟動時（例如在終端機打 `./Foo.app/Contents/MacOS/Foo`），sysinfo 回報的 exe 也是相對路徑，分組找不到 bundle，`safety.rs` 的系統路徑前綴檢查也比不到；一般 App 由 launchd 用絕對路徑啟動，系統行程也另外被 uid／名稱規則擋住，所以先不開修正任務。｜`docs(M5): split M5 into T44–T53 task files and add the tray icon asset (P12a)`
2026-12-11｜T44–T53｜✅ 通過（含 Planner 小修）｜13 個檔案（`cache.rs`、`tray.rs`、`commands.rs`、`poller.rs`、`Cargo.toml`、`tray.png`、`api.ts`、`cacheFlow.ts`、`cacheFlow.test.ts`、`CardMenu.tsx`、`CacheFlow.tsx`、`SessionCard.tsx`、`App.tsx`）和 scratch 參考實作逐位元組相同。`lib.rs` 只少了 `on_window_event` 上面那行註解，Planner 補回（1 行）。`Cargo.lock` 只多了 `trash 5.4.0`（含 objc2）和 `image 0.25`（`image-png` feature 帶進來）。沒有範圍外改動，`ipc.rs`／`ipc.ts`／`tauri.conf.json`／capabilities 都沒動。`cargo fmt --check`、`clippy -D warnings` 通過；`cargo test` 73 passed、1 ignored，連跑 3 次，沒有殘留的 `sleep`。`pnpm typecheck`、`pnpm test`（15 個檔案、125 項）、`pnpm build` 通過。T44、T52、T53 的報告把 cargo test 輸出省略成 `...`，T50 報告的行數寫錯（實際約 80／45 行），不影響結果。T51 的手動項目 Pi 沒做，由 P12 涵蓋。｜`feat(M5): eat only an app's cache via a right-click menu, and add a menu-bar icon showing used memory (T44–T53)`
2026-12-11｜P12｜🟡 完成，待 Cam 確認選單列圖示（Planner）｜**安全審查（T44／T48）**：兩個新 command 只收 session id，session 從後端最新快照找；路徑只由 `$HOME/Library/Caches/<bundle id>` 組成；bundle id 白名單（英數 `.` `-` `_`，不可 `.` 開頭、不可含 `..`）；資料夾是 symlink 或不是資料夾 → 沒有快取；`dir_size` 不跟隨 symlink、最多 64 層；鎖住的 session 回 `session-locked`；`trash_cache` 移之前重新量一次，只用 `NsFileManager trashItemAtURL`。全專案 grep：`remove_dir_all`、`Command::new` 只出現在測試；沒有 `sudo`、`purge`、`osascript`；capabilities 仍只有 `core:default`。`--ignored move_to_trash` 實際跑過（垃圾桶多一個 `tungcat-test-trash`）。**release 實機**（`pnpm tauri build` 的 TungCat.app + 假 App FakeCache，4 MB 測試快取）：右鍵 → 確認框「3.8 MB」→ 按取消，資料夾還在（3912 KB）；再按吃快取 → 資料夾移走、貓吐方塊、紀錄一行、RECLAIMED 仍 0.0 MB；再吃一次 → 「FakeCache 沒有快取可以吃」；Finder（鎖住）的項目是灰色 LOCKED，點了沒反應；按紅色關閉鈕 → 視窗消失、行程還在；再開 App → 同一個行程、視窗和紀錄都在；選單 Quit → 結束。**效能**（視窗可見、閒置 90 秒）：主行程 1.29%、WebContent 0.43%；`sample` 10 秒：主執行緒忙碌約 0.6%（其中選單列圖示重畫約 0.2%）、poller 約 0.4%；footprint 52 + 88 = 140 MB，都 < 目標。**`.dmg`**：`TungCat_0.1.0_aarch64.dmg` 2,023,753 bytes（SHA-256 `8cc4ee6f…35482`），`hdiutil verify` 通過，ad-hoc 簽章。**未驗**：選單列圖示本身——這台 Mac 的選單列有工具把多的圖示收起來（`<<`），沒辦法用工具讀選單列項目。測試中途視窗被移到螢幕外，用 Window → Center 拉回。｜（併入上面的 commit）
2026-12-11｜P12｜✅ M5 完成｜Cam 實機確認選單列有出現貓圖示。所有里程碑（M0–M5）完成。對外發佈前仍要確認 Cat A 外型（PIXTA 參考圖）的授權（PRD §5）。｜（併入 M5 的 commit）
2026-12-11｜M6 規劃｜📝 任務檔已寫｜T54、T55。吐的醞釀被跳過是 `CatStage` 計時 bug（不是影格問題）；戳貓冒愛心依 Cam 的參考稿改寫成 `FloaterSystem`。參考實作在 scratch 驗過（見 M6 段落）。｜`docs(M6): plan vomit build-up fix and petting hearts (T54, T55)`
2026-12-11｜T54–T55｜✅ 通過｜4 個檔案（`floaters.ts`、`floaters.test.ts`、`feedFx.ts`、`CatStage.tsx`）與 scratch 參考實作逐位元組相同，沒有範圍外改動（`src-tauri`、`sprites`、`types` 未動）。`pnpm typecheck`、`pnpm test`（16 個檔案、131 項）、`pnpm build` 通過；Pi 報告有貼真實輸出。瀏覽器 1200×780 假資料（本 repo，port 1433；1420 被另一個專案 pi-desk 佔用）：吃 Chrome 快取 → 第一滴冷汗在按下確認後 1477 ms、方塊在 2347 ms，差 870 ms = vomit 第 1 格到第 5 格，醞釀完整；待機點貓冒愛心；點空白處沒有愛心；游標只在貓身上是 pointer；嚼和醞釀中點貓都沒有愛心；Console 沒有錯誤。P13 實機部分待 Cam。｜`feat(M6): play the full vomit build-up with sweat drops, and pop hearts when the cat is poked (T54, T55)`
