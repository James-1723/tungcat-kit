# T39 — 頂欄接壓力條、底欄換成 BottomBar

- 里程碑：M4
- 相依：T37（`PressureBar`）、T38（`EventLog`）
- 預估規模：小（BottomBar 25 行；TopBar、App 整檔替換）

## 目標
- 頂欄：虛線佔位和 `Pressure · xxx` 文字換成 `<PressureBar />`（壓力標籤已經在 PressureBar 裡）。
- 底欄：T35 暫時寫在 `App.tsx` 的 `<footer>` 搬進新的 `BottomBar.tsx`，右半部換成 `<EventLog />`，中間加一條 2px 直分隔線。
- `App.tsx` 不再需要 `useAppStore`、`formatBytes`。

## 檔案
- 建立：`src/components/BottomBar.tsx`
- 修改：`src/components/TopBar.tsx`（**整個檔案換成下面的內容**）
- 修改：`src/App.tsx`（**整個檔案換成下面的內容**）
- 不可修改：其他所有檔案

## 規格

### `src/components/BottomBar.tsx`（照抄）
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { formatBytes } from '../lib/format';
import { EventLog } from './EventLog';

/** 具名匯出。底欄 <footer>：左邊本次已回收量，分隔線，右邊事件紀錄。 */
export function BottomBar(): React.JSX.Element {
  const reclaimedBytes = useAppStore((s) => s.reclaimedBytes);

  return (
    <footer className="col-span-2 flex items-center gap-4 px-4 bg-paper border-t-2 border-ink">
      <span className="font-mono text-meta uppercase">Reclaimed</span>
      <span className="font-display text-figure whitespace-nowrap">
        {reclaimedBytes > 0 ? formatBytes(reclaimedBytes) : '0.0 MB'}
      </span>
      <div className="self-stretch border-l-2 border-ink" />
      <EventLog />
    </footer>
  );
}
```

### `src/components/TopBar.tsx`（照抄）
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { formatUsedTotal } from '../lib/format';
import { PressureBar } from './PressureBar';

/** 具名匯出。回傳頂欄 <header>。 */
export function TopBar(): React.JSX.Element {
  const stats = useAppStore((s) => s.snapshot?.stats ?? null);

  return (
    <header className="col-span-2 flex items-center gap-4 px-4 bg-ink text-paper">
      <h1 className="font-display text-title uppercase">TungCat</h1>
      <PressureBar />
      <span className="font-mono text-data tabular-nums whitespace-nowrap">
        {stats ? formatUsedTotal(stats.usedBytes, stats.totalBytes) : '-- / -- GB'}
      </span>
    </header>
  );
}
```

### `src/App.tsx`（照抄）
```tsx
import type React from 'react';
import { useSnapshotListener } from './hooks/useSnapshotListener';
import { TopBar } from './components/TopBar';
import { SessionList } from './components/SessionList';
import { CatStage } from './components/CatStage';
import { BottomBar } from './components/BottomBar';
import { DragGhost } from './components/DragGhost';
import { FeedFlow } from './components/FeedFlow';

export default function App(): React.JSX.Element {
  useSnapshotListener();
  return (
    <div className="h-full grid grid-rows-[64px_1fr_56px] grid-cols-[320px_1fr]">
      <TopBar />
      <SessionList />

      {/* 舞台 */}
      <section className="relative bg-ground grain grid place-items-center">
        <p className="absolute left-4 top-4 font-mono text-meta uppercase">FIG. 01 · Cat A</p>
        <CatStage />
        {/* 地面線：距底 15% 的 2px 墨線 */}
        <div className="absolute left-0 right-0 bottom-[15%] border-t-2 border-ink" />
      </section>

      <BottomBar />

      <DragGhost />
      <FeedFlow />
    </div>
  );
}
```

## 不要做
- 不要改 `PressureBar.tsx`、`EventLog.tsx`、`CatStage.tsx`、`FeedFlow.tsx`。
- 不要改 grid 的列高／欄寬（`64px_1fr_56px` / `320px_1fr`）。
- 不要新增依賴。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev`，瀏覽器假資料，視窗約 1200×780）：
- [ ] 頂欄中間是 20 根高低不一的直條，約 7 成是紙白、其餘灰；右邊 `PRESSURE · NORMAL` 和 `11.x / 16.0 GB`。
- [ ] 底欄左邊 `RECLAIMED 0.0 MB`，一條直線，右邊 `LOG · 事件紀錄會出現在這裡` 和一顆虛線的 `LOG · 0` 按鈕（不能按）。
- [ ] 拖 Notion 給貓吃掉：底欄出現 `時:分:秒 ■ 吃掉 Notion，回收 …`，按鈕變 `LOG · 1`；按下去往上展開面板，按 `Esc` 關閉。
- [ ] 拖 node 吃掉：最新一筆前面的方塊是朱紅色。
- [ ] 視窗縮到 960×640：頂欄、底欄都沒有被擠出橫向捲軸。
- [ ] Console 沒有錯誤。

## 完成後
寫 `tasks/T39-bars-wiring.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
