# T18 — `components/TopBar.tsx` + 把元件接進 `App.tsx`

- 里程碑：M1
- 相依：T15、T17（以及 T12，Tauri 實機驗收時需要）
- 預估規模：小（約 50 行改動）

## 目標
頂欄顯示真實的已用／總量與壓力狀態；`App.tsx` 改用 `<TopBar />`、`<SessionList />` 並啟動 snapshot 訂閱。M1 到這裡完成。

## 檔案
- 建立：`src/components/TopBar.tsx`
- 修改：`src/App.tsx`
- 不可修改：其他所有檔案

## 規格

### `src/components/TopBar.tsx`
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { formatUsedTotal } from '../lib/format';

/** 具名匯出。回傳頂欄 <header>。 */
export function TopBar(): React.JSX.Element;
```
- `const stats = useAppStore((s) => s.snapshot?.stats ?? null);`
- 結構（壓力條本體是 M4 的 T33，這裡先保留虛線框）：
```tsx
<header className="col-span-2 flex items-center gap-4 px-4 bg-ink text-paper">
  <h1 className="font-display text-title uppercase">TungCat</h1>
  <div className="flex-1 h-6 border-2 border-paper border-dashed" aria-label="memory pressure" />
  <span className="font-mono text-meta uppercase">{stats ? `Pressure · ${stats.pressure}` : 'Pressure · --'}</span>
  <span className="font-mono text-data tabular-nums">
    {stats ? formatUsedTotal(stats.usedBytes, stats.totalBytes) : '-- / -- GB'}
  </span>
</header>
```

### `src/App.tsx`
1. 刪除 `PLACEHOLDER_SESSIONS` 常數。
2. import：
```tsx
import { useSnapshotListener } from './hooks/useSnapshotListener';
import { TopBar } from './components/TopBar';
import { SessionList } from './components/SessionList';
```
3. 在 `App()` 函式第一行呼叫 `useSnapshotListener();`
4. 把整段 `{/* 頂欄 */}<header>…</header>` 換成 `<TopBar />`；整段 `{/* 左欄 */}<aside>…</aside>` 換成 `<SessionList />`。
5. 舞台 `<section>` 與底欄 `<footer>` **不要動**。

## 不要做
- 不要改 `section`（舞台）、`footer`（底欄）的內容。
- 不要新增依賴、不要建其他元件。

## 驗收
自動：
```bash
pnpm typecheck
pnpm build
pnpm test
```
手動（由 Cam 或 Planner 確認）：
- [ ] **瀏覽器假資料**：`pnpm dev` 開 http://localhost:1420 → 左欄出現 Google Chrome、Slack、WindowServer（虛線框、`LOCKED · SYSTEM`）…，**沒有** mDNSResponder 與 TungCat；頂欄顯示 `PRESSURE · NORMAL` 與約 `11.x / 16.0 GB`，每 2 秒數字小幅變動。
- [ ] 搜尋框輸入 `mdns` → 只剩 mDNSResponder（`LOCKED · OTHER USER`）；輸入 `zzz` → 顯示 `NO MATCH`。
- [ ] **Tauri 實機**（T12 已完成時）：`pnpm tauri dev` → 左欄是本機真實 App，依記憶體排序；頂欄的已用／總量與「活動監視器」接近。

## 完成後
寫 `tasks/T18-topbar-wiring.report.md`，**貼上真實的指令輸出**。
