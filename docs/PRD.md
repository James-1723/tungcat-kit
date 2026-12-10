# TungCat — 產品需求（PRD）

> 這份是給 **Planner（Claude Code）** 讀的完整需求。Executor（Pi Agent）不需要讀整份，它只會拿到 Planner 切好的單一任務。

## 1. 一句話
TungCat 是一款 macOS 記憶體監測與「餵貓」式清理的桌面 App：畫面中央有像素貓，使用者把佔記憶體的 App／行程拖給貓吃，貓把它「吃掉」（結束行程），再吐出一堆像素「快取方塊」，視覺化回收了多少記憶體。

## 2. 平台與技術棧（固定，不可更換）
- **只支援 macOS**，Apple Silicon 優先（target：`aarch64-apple-darwin`），最低 macOS 13。
- **Tauri v2**（Rust 後端）+ **React 18 + TypeScript（strict）+ Vite** + **Tailwind CSS v4**（`@tailwindcss/vite`）。
- 套件管理：`pnpm`。
- Rust 端建議 crate：`sysinfo`（行程與記憶體）、`serde`、`thiserror`、`trash`（移到垃圾桶而非直接刪除）。需要時可用 `libc`／`mach2` 讀 `host_statistics64` 取得 wired / compressed / app memory。
- 動畫：`<canvas>` + `image-rendering: pixelated`，自寫 sprite sheet 播放器（不要引入遊戲引擎）。

## 3. 視覺風格
- 使用 **Tasteboard skill 中的「Tangerine Brutalist」風格**。
- Planner 必須先讀 skill，把色票、字體、邊框、陰影、間距、元件規則整理成 `docs/DESIGN_TOKENS.md` 並寫進 Tailwind theme（`src/styles/theme.css`）。Executor 只看 DESIGN_TOKENS，不直接讀 skill。
- 像素貓與 Brutalist UI 的結合：粗黑框、硬陰影、無圓角（或依 skill 規定），貓所在的「舞台」是畫面視覺中心。

## 4. 版面
```
┌───────────────────────────────────────────────┐
│ 頂欄：TungCat logo｜記憶體壓力條｜已用/總量 │
├──────────────┬────────────────────────────────┤
│ Session 清單 │          貓咪舞台（中央）       │
│（可拖曳卡片）│   像素貓 + 吐出的快取方塊       │
│              │                                │
├──────────────┴────────────────────────────────┤
│ 底欄：本次已回收 XX MB｜事件紀錄              │
└───────────────────────────────────────────────┘
```

## 5. 像素貓（只有一隻：Cat A）
**像素資料已經完成**：`reference/catA.ts`（可直接使用的 TS 模組，已驗證與原始匯出逐格相同）。只移植，不要重畫，也不要修改矩陣。

- 尺寸 **28×20**，調色盤：K 黑框、W 白毛、O 橘斑、P 粉舌；C c B b 目前沒用到，保留給道具與快取方塊。
- 動畫（`CAT_A_ANIMATIONS`）：

| 動作 | 格數 | 用途 |
|---|---|---|
| `idle` | 6 | 待機（呼吸、眨眼、尾巴擺動） |
| `lick` | 8 | 舔毛 |
| `stretch` | 7 | 舒展身體 |
| `eat` | 6 | 吃掉 session |
| `vomit` | 9 | 吐出快取（第 6 格 index 5 為吐出瞬間） |

- 格式：每格是字串陣列，`.` = 透明。每段動畫 = `frames[]` + `durations[]`（毫秒，一一對應）。
- 顯示：腳底貼齊地面線、水平置中，整數倍放大（依舞台大小取 ×6～×12），`imageSmoothingEnabled = false`。
- 待機時每 6–15 秒隨機插入 `lick` 或 `stretch`。
- TungCat 的「吐」不是毛球，而是**快取方塊**粒子（見 §7），在 `vomit` 的 index 5 噴出。
- 沒有第二隻貓，所以不需要切換貓的 UI。
- ⚠️ 這隻貓原本以 PIXTA 圖庫圖片為參考。若 App 要對外發佈，先確認授權，或把外型修改到不再是原圖的複製。

## 6. 記憶體監測
- 每 2 秒更新一次（可調）。
- 顯示：總記憶體、已用、App memory、wired、compressed、記憶體壓力（normal / warning / critical）。
- **Session** = 以 App 為單位分組的行程（同一 `.app` bundle 底下的 helper／renderer 合併成一張卡），顯示圖示（拿不到就用首字母方塊）、名稱、記憶體用量、行程數。依記憶體由大到小排序，可搜尋。

## 7. 餵貓互動（核心）
1. 使用者把 Session 卡片拖到貓身上 → 貓張嘴（hover 時就開始張嘴）。
2. 放開 → **確認對話框**：「讓貓吃掉『Chrome』（4 個行程，1.8 GB）？未儲存的資料可能遺失。」
3. 確認後：Rust 對該組行程送 `SIGTERM`，3 秒後仍存活才詢問是否 `SIGKILL`。
4. 貓播放咀嚼 → 吐出動畫，噴出 N 個像素「快取方塊」（數量與回收 MB 成正比，有物理彈跳、最後堆在地上並淡出）。
5. 底欄累計「已回收 XX MB」，事件紀錄寫一行。
6. 進階（Phase 2）：卡片右鍵「只吃快取」→ 計算 `~/Library/Caches/<bundle-id>` 大小，確認後**移到垃圾桶**（不直接刪除）。

### 安全規則（硬性）
- 不可結束：`kernel_task`、`launchd`、`WindowServer`、`loginwindow`、`Finder`、`Dock`、`SystemUIServer`、root 擁有的行程、TungCat 自己。這些卡片顯示鎖頭且無法拖曳。
- 不使用 `sudo`、不呼叫 `purge`、不碰 `/System` 與 `/Library`。
- 所有破壞性動作都要確認對話框。

## 8. 非功能需求
- 閒置 CPU < 2%，App 本身記憶體 < 150 MB。
- 輪詢放在 Rust 背景 thread，用 Tauri event 推給前端，不要讓前端狂呼叫 command。
- 前後端型別一致：Rust struct 用 `#[serde(rename_all = "camelCase")]`，前端在 `src/types/ipc.ts` 對應。

## 9. 已知坑（Planner 寫任務時要提醒 Executor）
- Tauri v2 視窗預設 `dragDropEnabled: true` 會攔截拖放，HTML5 drag-and-drop 在 webview 內會失效 → 在 `tauri.conf.json` 視窗設定改成 `false`，或用 pointer events 自己實作拖曳。
- `sysinfo` 回傳的記憶體單位是 bytes（新版），注意不要當成 KB。
- canvas 放大要關掉 smoothing：`ctx.imageSmoothingEnabled = false`。

## 10. 里程碑
- **M0** 專案骨架、設計 tokens、CI 指令（`pnpm tauri dev` 可跑）
- **M1** Rust 記憶體/行程讀取 + 前端 Session 清單（無貓）
- **M2** 移植 `reference/catA.ts` + 播放器，Cat A 的 idle / 舔毛 / 伸懶腰
- **M3** 拖曳餵貓 + 確認 + 結束行程 + 吐快取動畫
- **M4** 打磨：記憶體壓力條、事件紀錄、打包 `.dmg`
- **M5（選做）** 只吃快取、選單列圖示
