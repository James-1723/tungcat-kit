# TungCat — Architecture

> Executor 可讀。Planner 維護。這份描述「東西放哪裡、誰呼叫誰」；細節規格在各任務檔裡。
> 型別契約的唯一來源：`src-tauri/src/ipc.rs` ↔ `src/types/ipc.ts`（Planner 維護，Executor 不改）。

## 0. 技術棧與版本（固定）

| 層 | 套件 | 版本 |
|---|---|---|
| 桌面殼 | Tauri | `tauri = "2"`（目前 2.13）、`tauri-build = "2"`、`@tauri-apps/cli@2.13.0`、`@tauri-apps/api@2.13.0` |
| 前端 | React 18 | `react@18.3.1`、`react-dom@18.3.1`、`@types/react@18.3.32`、`@types/react-dom@18.3.7` |
| 建置 | Vite 7 | `vite@7.3.8`、`@vitejs/plugin-react@5.2.0` |
| 型別 | TypeScript 5（strict） | `typescript@5.9.3` |
| 樣式 | Tailwind v4 | `tailwindcss@4.3.5`、`@tailwindcss/vite@4.3.5` |
| 字體 | Fontsource | `@fontsource/archivo-black@5.3.1`、`@fontsource/space-grotesk@5.3.1`、`@fontsource/ibm-plex-mono@5.3.2` |
| 狀態 | Zustand | `zustand@5.1.0`（M1 才加入） |
| 測試 | Vitest | `vitest@4.1.12` |
| Rust | — | `serde = { version = "1", features = ["derive"] }`、`serde_json = "1"`、`thiserror = "2"`；M1 起加 `sysinfo`、`libc`、`plist`（版本由任務指定） |

Target：`aarch64-apple-darwin`，macOS ≥ 13。套件管理：`pnpm`。

## 1. 資料夾結構

```
tungcat-kit/
├── index.html                      # Vite 入口（#root）
├── package.json                    # scripts 見 §6
├── tsconfig.json
├── vite.config.ts                  # port 1420、react()、tailwindcss()
├── docs/                           # PRD（Executor 不讀）、PLAN、ARCHITECTURE、DESIGN_TOKENS、SPRITES
├── tasks/                          # Txx-*.md 任務檔與 .report.md
├── reference/catA.ts               # 原始像素資料（只讀）
├── src/
│   ├── main.tsx                    # createRoot + import './styles/index.css'
│   ├── App.tsx                     # AppShell：grid 版面，組合下方元件
│   ├── styles/
│   │   ├── index.css               # 字體 + tailwind + theme（Planner）
│   │   └── theme.css               # @theme tokens + brut-* utility（Planner）
│   ├── types/ipc.ts                # IPC 契約（Planner）
│   ├── lib/
│   │   ├── format.ts               # formatBytes / formatPercent / formatClock 等純函式
│   │   ├── pressureBars.ts         # 壓力條 20 根直條的高度與顏色（純函式）
│   │   ├── api.ts                  # 型別化的 invoke / listen 包裝（瀏覽器中改用假資料）
│   │   ├── mockSnapshot.ts         # 瀏覽器開發用的假 MemorySnapshot
│   │   └── hitTest.ts              # pointInRect、catHitRect（貓身在視窗中的矩形）
│   ├── state/
│   │   ├── store.ts                # Zustand store（§4）
│   │   ├── feed.ts                 # 餵食流程（確認 → TERM → 問強制 → 收尾），api 可注入
│   │   ├── icons.ts                # App 圖示快取（模組層級 Map，不進 store）+ useSessionIcon
│   │   └── cacheFlow.ts            # (M5) 自己的小 store useCacheStore：右鍵選單 + 只吃快取流程（measuring → confirm → trashing）
│   ├── hooks/
│   │   ├── useSnapshotListener.ts  # 啟動時 get_snapshot + listen(EVENTS.snapshot)
│   │   └── usePointerDrag.ts       # 卡片拖曳（pointer events）
│   ├── sprites/
│   │   ├── catA.ts                 # 從 reference/catA.ts 原樣複製（Planner）
│   │   └── catA.test.ts
│   ├── cat/                        # 不碰 React、可單元測試
│   │   ├── drawFrame.ts            # 純函式：把一格畫到 ctx
│   │   ├── CatAnimator.ts          # 動畫狀態機（play/update/currentFrame）
│   │   ├── idleScheduler.ts        # 6–15 秒隨機插入 lick / stretch
│   │   ├── ParticleSystem.ts       # 快取方塊粒子（重力、彈跳、堆疊、淡出）
│   │   ├── floaters.ts             # 戳貓的愛心、吐前的冷汗（M6）
│   │   ├── layout.ts               # 整數倍放大、貼地、置中（純函式）
│   │   └── feedFx.ts               # 方塊數量公式、嘴巴位置、問號像素字、冷汗位置、可戳的動作
│   └── components/
│       ├── TopBar.tsx              # logo + PressureBar + 已用/總量
│       ├── PressureBar.tsx         # 20 根磁帶直條 + 壓力標籤
│       ├── SessionList.tsx         # 搜尋框 + 卡片清單
│       ├── SessionCard.tsx
│       ├── CatStage.tsx            # canvas、resize、DPR、地面線、接收 catCue
│       ├── DragGhost.tsx           # 跟著游標的卡片分身
│       ├── ConfirmDialog.tsx       # 通用確認對話框
│       ├── FeedFlow.tsx            # 餵食流程控制（確認 → terminate → 是否強制）
│       ├── CardMenu.tsx            # (M5) 卡片右鍵選單（只吃快取）
│       ├── CacheFlow.tsx           # (M5) 量快取遮罩 / 確認框 / 吃快取時的透明遮罩
│       ├── BottomBar.tsx           # 已回收 XX MB + EventLog
│       └── EventLog.tsx            # 最新一筆 + LOG · N 按鈕 → 往上展開的紀錄面板
└── src-tauri/
    ├── Cargo.toml
    ├── build.rs                    # tauri_build::build()
    ├── tauri.conf.json             # Planner
    ├── capabilities/default.json   # Planner
    ├── icons/                      # Planner（由 Cat A 產生）
    └── src/
        ├── main.rs                 # 只呼叫 tungcat_lib::run()
        ├── lib.rs                  # run()：Builder、manage(AppState)、setup 啟動 poller、註冊 commands
        ├── ipc.rs                  # IPC 契約（Planner）
        ├── error.rs                # AppError（thiserror）→ 轉成 ipc::err 代碼字串
        ├── state.rs                # AppState
        ├── commands.rs             # #[tauri::command] 薄包裝，邏輯在下面的模組
        ├── poller.rs               # Collector（持有 System + ProcTracker + BundleCache）+ 背景 thread：收集 → 存 state → emit
        ├── memory.rs               # MemoryStats（sysinfo + host_statistics64 + 壓力 sysctl）
        ├── process/
        │   ├── mod.rs              # ProcInfo + ProcTracker（增量：只把新的／pid 重用／exec 過的交給 sysinfo，其他用 proc_pidinfo 讀記憶體；exe 一律用 sysinfo 的）+ read_procs（killer 用，每次重讀）
        │   ├── bundle.rs           # 找最外層 .app、讀 Info.plist
        │   └── group.rs            # 純函式：Vec<ProcInfo> → Vec<Session>
        ├── safety.rs               # 純函式：lock_reason(&ProcInfo, self_pid)
        ├── killer.rs               # SIGTERM / SIGKILL + 等待
        ├── icon.rs                 # (M4) Info.plist CFBundleIconFile → .icns → 挑 ≥64px → PNG data URL（只讀檔）
        ├── cache.rs                # (M5) ~/Library/Caches/<bundle-id> 大小 + 移到垃圾桶（trash crate，NsFileManager）
        └── tray.rs                 # (M5) 選單列圖示（icons/tray.png，template）+ 記憶體文字；關視窗 = 藏起來
```

## 2. Rust 模組劃分

| 模組 | 職責 | 純函式？ | 測試 |
|---|---|---|---|
| `ipc` | 跨 IPC 的型別、事件/command 名稱、錯誤代碼 | ✅ | 序列化測試（已有） |
| `error` | `AppError` enum，`impl From<AppError> for String`（輸出 `ipc::err::*` 代碼） | ✅ | — |
| `state` | `AppState { latest: Mutex<Option<MemorySnapshot>>, interval_ms: AtomicU32, self_pid: u32, current_uid: u32 }` | — | 單元測試 |
| `memory` | 讀整機記憶體 → `ipc::MemoryStats` | ❌（系統呼叫） | smoke test：total > 0 |
| `process::mod` | `ProcInfo` 與 `collect_processes` | ❌ | smoke test |
| `process::bundle` | `app_bundle_root(exe: &Path) -> Option<PathBuf>`（純）、`read_bundle_info(root) -> Option<BundleInfo>` | 部分 | 路徑解析測試 |
| `process::group` | `group_sessions(procs, self_pid, bundle_lookup) -> Vec<Session>` | ✅ | 分組、排序、鎖定傳染 |
| `safety` | 黑名單、root、自己 → `Option<LockReason>` | ✅ | 每條規則一個測試 |
| `killer` | `plan_kill`（純：session 未鎖、pid ∈ session、重讀後 `lock_reason` 為 None、`belongs_to` 防 pid 重用）→ `send_signal`（pid ≤ 1 或 > i32::MAX 一律拒絕）→ `wait_for_exit`（每 100ms）→ `TerminateResult` | 部分 | 純函式測試 + 以子行程 `sleep 30` 實測 |
| `poller` | thread loop，間隔讀 `AppState.interval_ms` | ❌ | 手動 |
| `commands` | 解析參數、呼叫上面模組、錯誤轉字串 | ❌ | `cargo check` |

內部（非 IPC）型別，由 Planner 在 M1 任務中給定：

```rust
// src-tauri/src/process/mod.rs
pub struct ProcInfo {
    pub pid: u32,
    pub name: String,              // 行程名（sysinfo name）
    pub exe: Option<PathBuf>,      // 執行檔絕對路徑
    pub uid: Option<u32>,
    pub memory_bytes: u64,         // sysinfo 0.3x+ 回傳 bytes，不要再 ×1024
}
```

**分組規則**：exe 路徑中**第一個**以 `.app` 結尾的路徑元件 = bundle root（所以 Chrome 的 `…/Google Chrome.app/Contents/Frameworks/…/Google Chrome Helper.app/…` 會歸到 `Google Chrome.app`）。Session id 優先序：`CFBundleIdentifier` → `exe:<bundle root 或 exe 路徑>` → `pid:<pid>`。組內任一行程被鎖 → 整組鎖；多個理由時優先序 `selfApp > systemProcess > rootOwned`。

**安全規則（PRD §7，硬性；實作在 `safety.rs`）**，依序判斷，第一個符合者決定：
1. pid == 自己 → `selfApp`
2. `pid <= 1`，或名稱完全等於 `kernel_task`、`launchd`、`WindowServer`、`loginwindow`、`Finder`、`Dock`、`SystemUIServer` → `systemProcess`
3. 執行檔路徑以 `/System/Library/`、`/usr/libexec/`、`/usr/sbin/`、`/sbin/` 開頭 → `systemProcess`
4. uid ≠ 目前使用者（含 root、其他使用者、**讀不到 uid**）→ `rootOwned`
- 不用 `sudo`、不呼叫 `purge`、不執行外部指令、不碰 `/System`、`/Library`。
- `killer` 送 signal 前對每個 pid **重新** 取一次 `ProcInfo` 並跑 `safety`，不信任前端。

**清單顯示規則（前端 `filterSessions`）**：沒有搜尋時隱藏「鎖住且 < 100 MB」的 session（實測 553 個 session 中 491 個是鎖住的系統小行程）；有搜尋時全部可搜到。

## 3. Tauri commands 與 events

所有名稱常數在 `ipc::cmd` / `ipc::EVENT_*`（TS：`COMMANDS` / `EVENTS`）。參數 key 在前端用 camelCase。

| Command | 參數（TS） | 回傳 | 里程碑 | 說明 |
|---|---|---|---|---|
| `get_snapshot` | — | `MemorySnapshot` | M1 | 回傳 state 中最新一份；還沒有就當場收集一次 |
| `set_poll_interval` | `{ intervalMs }` | `number` | M1 | clamp 到 1000–10000，回傳實際值 |
| `terminate_session` | `{ req: TerminateRequest }` | `TerminateResult` | M3 | async；SIGTERM，最多等 `TERM_GRACE_MS`，回報 survivors |
| `force_kill_session` | `{ req: TerminateRequest }` | `TerminateResult` | M3 | async；只在使用者二次確認後呼叫；SIGKILL |
| `get_session_icon` | `{ sessionId }` | `string \| null` | M4 | PNG data URL，前端快取 |
| `get_cache_info` | `{ sessionId }` | `CacheInfo \| null` | M5 | async；路徑由後端快照的 bundle id 決定；鎖住 → `session-locked`；沒有快取 → `null` |
| `trash_cache` | `{ sessionId }` | `CacheTrashResult` | M5 | async；重新量一次，用 `trash` crate（NsFileManager）移到垃圾桶，不刪；沒有快取 → `no-cache` |

| Event | Payload | 頻率 |
|---|---|---|
| `tungcat:snapshot` | `MemorySnapshot` | 每 `interval_ms`（預設 2000ms）一次，由 `poller` emit |

錯誤：command 回傳 `Err(String)`，字串以 `ipc::err::*` 代碼開頭（例：`"session-locked: WindowServer"`）。前端用 `msg.startsWith(IPC_ERRORS.sessionLocked)` 判斷。

## 4. 前端元件樹與狀態

```
<App>                                   grid: rows 64px|1fr|56px, cols 320px|1fr
 ├─ useSnapshotListener()               啟動：get_snapshot → store；listen(tungcat:snapshot) → store
 ├─ <TopBar>            ← stats
 │   └─ <PressureBar>   ← stats.pressure, usedBytes/totalBytes
 ├─ <SessionList>       ← sessions（filter by search）, search
 │   └─ <SessionCard>×N ← session, locked；onPointerDown → usePointerDrag；useSessionIcon
 ├─ <CatStage>          ← catCue；回報 catRect 到 store；左鍵點貓 → 愛心（M6）
 │   ├─ CatAnimator + idleScheduler
 │   ├─ ParticleSystem
 │   └─ FloaterSystem
 ├─ <DragGhost>         ← drag
 ├─ <FeedFlow>          ← feed（確認 → terminate → 是否強制）
 │   └─ <ConfirmDialog>
 ├─ <CardMenu>          ← useCacheStore.menu（M5）
 ├─ <CacheFlow>         ← useCacheStore.flow（M5）
 │   └─ <ConfirmDialog>
 └─ <BottomBar>         ← reclaimedBytes, log
     └─ <EventLog>
```

**狀態管理：一個 Zustand store**（`src/state/store.ts`），沒有 Context、沒有 Redux。元件用 selector 只訂閱需要的欄位。

```ts
// 形狀（M1/M3 任務中逐步加入；這裡是最終樣貌）
interface AppStore {
  snapshot: MemorySnapshot | null;
  search: string;
  drag: { session: Session; x: number; y: number; overCat: boolean } | null; // x, y = clientX/Y
  catRect: { x: number; y: number; w: number; h: number } | null; // 貓在視窗座標的範圍
  feed:
    | { phase: 'confirm'; session: Session }
    | { phase: 'terminating'; session: Session }
    | { phase: 'askForceKill'; session: Session; survivorPids: number[]; freedSoFar: number }
    | null;
  catCue: { kind: 'idle' | 'hover' | 'eat' | 'vomit' | 'confused'; seq: number; freedBytes: number }; // seq 每次 +1
  reclaimedBytes: number;
  log: { atMs: number; text: string; kind: 'info' | 'ok' | 'error' }[]; // 新的在前，最多 50 筆
  // actions: setSnapshot, setSearch, startDrag, moveDrag, endDrag, cancelDrag, setCatRect,
  //          setFeed, cueCat, addReclaimed, pushLog
  // 餵食流程不在 store 裡：state/feed.ts 的 cancelFeed / confirmFeed / confirmForceKill / declineForceKill
}
```

**餵食流程（M3）**

```
pointerdown 卡片(未鎖) ─► drag 開始 ─► pointermove：hitTest(catRect) → overCat
                                         overCat 變 true → cueCat('hover')（貓停在 eat 第 1 格）
pointerup 且 overCat ─► feed = confirm ─► ConfirmDialog
   取消 ─► feed = null, cueCat('idle')
   確認 ─► feed = terminating, cueCat('eat')
          └► invoke terminate_session
              ├ survivorPids 空 ─► cueCat('vomit', freedBytes) ─► addReclaimed, pushLog ─► feed = null
              ├ survivorPids 有 ─► feed = askForceKill ─► 確認 ─► force_kill_session ─► 同上
              └ 錯誤 ─► cueCat('confused')（頭上問號）, pushLog(error), feed = null
   （askForceKill 選「保留」─► 以已回收的量收尾；回收量為 0 時 cueCat('confused')）
```

拖曳用 **pointer events 自己實作**（不用 HTML5 DnD）；`tauri.conf.json` 也已設 `dragDropEnabled: false`。

## 5. Canvas 與動畫

- `CatStage` 以 `requestAnimationFrame` 驅動；每次 tick 呼叫 `animator.update(dt)`、`particles.update(dt)`，畫面有變才 `drawFrame` 與畫粒子。
- 有特效（粒子、問號）時每幀 tick；沒有時 `setTimeout` 睡到下一次換格（`animator.msUntilNextFrame()`，閒置時也看下一次插播），新 cue 或 resize 會 `wake()`。`dt` 上限 1000 ms。
- canvas 實際像素 = CSS 尺寸 × `devicePixelRatio`；`ctx.imageSmoothingEnabled = false`；canvas 元素加 `pixelated` class。
- 放大倍率：整數 ×6～×12，依舞台大小取最大可容納值；腳底貼地面線（距底 15%），水平置中。
- 視窗隱藏時（`document.hidden`）停止 rAF，以符合閒置 CPU < 2%。
- 細節見 `docs/SPRITES.md`（M2 由 Planner 撰寫）。

## 6. 指令（package.json scripts）

| 指令 | 內容 | 用途 |
|---|---|---|
| `pnpm dev` | `vite` | 給 Tauri 的 devUrl（port 1420） |
| `pnpm build` | `tsc --noEmit && vite build` | 前端產出 `dist/` |
| `pnpm tauri <sub>` | `tauri` | `pnpm tauri dev`、`pnpm tauri build` |
| `pnpm typecheck` | `tsc --noEmit` | |
| `pnpm test` | `vitest run --passWithNoTests` | 前端單元測試 |
| `pnpm check:rust` | `cargo check --manifest-path src-tauri/Cargo.toml` | |
| `pnpm test:rust` | `cargo test --manifest-path src-tauri/Cargo.toml` | |
| `pnpm check` | `pnpm typecheck && pnpm test && pnpm test:rust` | 每個任務的總驗收 |

## 7. 慣例摘要

- **只用 `pnpm`**（`pnpm install`、`pnpm exec`、`pnpm <script>`）。不要用 `npm` / `npx` / `yarn`，不要產生 `package-lock.json`，不要改 `package.json` 的 `packageManager`。
- TS strict、不用 `any`；元件 `PascalCase.tsx`、工具 `camelCase.ts`；測試檔與被測檔同目錄 `*.test.ts`。
- 樣式只用 `theme.css` 的 token class 與 `brut-*` utility（見 `DESIGN_TOKENS.md`）。
- Rust：`cargo fmt`；錯誤用 `thiserror`；command 回傳 `Result<T, String>`；記憶體一律 bytes。
- 前端不輪詢後端：資料只從 `tungcat:snapshot` 事件來（啟動時呼叫一次 `get_snapshot`）。
