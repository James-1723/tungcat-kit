# T02 — 前端入口（index.html / main.tsx / App.tsx）

- 里程碑：M0
- 相依：T01（必須先完成）
- 預估規模：小（約 50 行）

## 目標
讓 `pnpm dev` 打開 http://localhost:1420 時看到一個 Tangerine Brutalist 風格的「Hello TungCat」畫面，證明字體與 Tailwind theme 都有載入。

## 檔案
- 建立：`index.html`（專案根目錄）
- 建立：`src/main.tsx`
- 建立：`src/App.tsx`
- 不可修改：其他所有檔案（`src/styles/index.css`、`src/styles/theme.css` 已由 Planner 寫好，只能 import，不能改）

## 規格

### `index.html`
- `<html lang="zh-Hant">`，`<meta charset="UTF-8" />`，`<meta name="viewport" content="width=device-width, initial-scale=1.0" />`。
- `<title>TungCat</title>`。
- `<body>` 內只有 `<div id="root"></div>` 和 `<script type="module" src="/src/main.tsx"></script>`。
- 不要加任何 `<link>` 到 Google Fonts 或 CDN（字體已由 `src/styles/index.css` 透過 `@fontsource` 載入）。

### `src/main.tsx`
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

// 取得 #root；找不到就 throw new Error('#root not found')（不要用 `!` 非空斷言）
// createRoot(root).render(<StrictMode><App /></StrictMode>)
```

### `src/App.tsx`
`export default function App(): JSX.Element`（React 18 的 `JSX.Element` 可直接用；若型別報錯改用 `React.JSX.Element` 並 `import type React from 'react'`）。

畫面結構（照抄 class，只能用這些 token class / utility，不要寫色碼、不要 `rounded-*`）：

```tsx
<main className="h-full grid place-items-center p-4 bg-ground grain">
  <section className="brut-panel w-[440px]">
    <header className="bg-ink text-paper px-4 h-12 flex items-center font-display text-title uppercase">
      TungCat
    </header>
    <div className="p-4 flex flex-col gap-3">
      <p className="font-mono text-meta uppercase">FIG. 01 · CAT A</p>
      <p className="font-sans text-body">餵貓，回收記憶體。</p>
      <p className="font-display text-figure">0.0 MB</p>
      <div className="flex justify-end gap-3">
        <button type="button" className="brut-btn brut-btn-paper">Cancel</button>
        <button type="button" className="brut-btn brut-btn-danger">Feed</button>
      </div>
    </div>
  </section>
</main>
```
按鈕不需要 onClick。

## 不要做
- 只用 `pnpm`；不要執行 `npm` / `npx`，不要產生 `package-lock.json`，不要改 `packageManager` 欄位。
- 不要新增依賴。
- 不要修改 `src/styles/*`、`src/types/ipc.ts`、`package.json`、`vite.config.ts`。
- 不要加 router、狀態管理、或其他元件檔。

## 驗收
自動：
```bash
pnpm typecheck
pnpm build
```
預期兩者皆成功，`dist/index.html` 產生。

手動（由 Cam 或 Planner 確認，`pnpm dev` 後開 http://localhost:1420）：
- [ ] 背景是 tangerine `#F58B57`，看得到很淡的紙紋顆粒；中間紙白 `#F5F2EB` 面板、2px 墨黑框、**沒有陰影**。
- [ ] 標題列墨黑底、紙白字，Archivo Black 全大寫 "TUNGCAT"。
- [ ] 「FIG. 01 · CAT A」是等寬字（IBM Plex Mono）、字距較寬；「0.0 MB」是 Archivo Black 大字。
- [ ] Feed 按鈕字前有一個朱紅小方塊；滑過 Cancel 會**瞬間**變墨黑底紙白字，滑過 Feed 會瞬間變朱紅底（沒有過場動畫）。
- [ ] 沒有任何圓角。

## 完成後
寫 `tasks/T02-frontend-entry.report.md`（格式見 AGENTS.md）。
