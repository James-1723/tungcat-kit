請讀 `docs/PRD.md` 與 `.claude/CLAUDE.md`，接下來你是 TungCat 的 Planner。

這一輪請做：
1. 讀 Tasteboard skill，找出「Tangerine Brutalist」風格，產出 `docs/DESIGN_TOKENS.md`（色票、字體、邊框、硬陰影、間距、按鈕／卡片／對話框規則）與 `src/styles/theme.css`（Tailwind v4 `@theme`）。
2. 寫 `docs/ARCHITECTURE.md`：資料夾結構、Rust 模組劃分、Tauri commands 與 events 清單、前端元件樹、狀態管理方式。
3. 定義 IPC 型別契約：`src-tauri/src/ipc.rs` 與 `src/types/ipc.ts`（你自己寫，不交給 Executor）。
4. 寫 `docs/PLAN.md`：M0–M4 的完整任務清單（編號、標題、相依、狀態、交給誰：Pi／Planner 自做）。
5. 只把 **M0 的任務** 寫成 `tasks/T01-*.md`、`T02-*.md`…（格式照 `tasks/_TEMPLATE.md`）。

先不要寫功能程式碼。做完列出你產生的檔案，並告訴我第一個要交給 Pi 的任務是哪個。
