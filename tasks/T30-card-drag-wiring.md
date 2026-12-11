# T30 — 卡片接上拖曳，App 掛上 `DragGhost`

- 里程碑：M3
- 相依：T29
- 預估規模：極小（約 15 行改動）

## 目標
沒鎖住的 Session 卡片可以按住拖曳：游標變成抓手、拖曳中原位留下虛線空位，分身跟著游標。鎖住的卡片完全不能拖。

## 檔案
- 修改：`src/components/SessionCard.tsx`（**整個檔案換成下面的內容**）
- 修改：`src/App.tsx`（只加 2 行，見下）
- 不可修改：其他所有檔案（`SessionList.tsx` 不用改）

## 規格

### `src/components/SessionCard.tsx`（照抄）
```tsx
import type React from 'react';
import type { LockReason, Session } from '../types/ipc';
import { formatBytes } from '../lib/format';
import { useAppStore } from '../state/store';
import { usePointerDrag } from '../hooks/usePointerDrag';

/** 鎖住時 meta 行顯示的文字（CSS 會轉大寫）。 */
const LOCK_LABEL: Record<LockReason, string> = {
  systemProcess: 'Locked · System',
  rootOwned: 'Locked · Other user',
  selfApp: 'Locked · TungCat',
};

export interface SessionCardProps {
  session: Session;
}

/** 具名匯出（不要 default export）。回傳一個 <li>，由 SessionList 包在 <ul> 裡。 */
export function SessionCard({ session }: SessionCardProps): React.JSX.Element {
  const locked = session.lock !== null;
  const dragging = useAppStore((s) => s.drag?.session.id === session.id);
  const onPointerDown = usePointerDrag(session);

  const stateClass = locked ? 'brut-card-locked' : dragging ? 'brut-card-placeholder' : 'cursor-grab';

  return (
    <li
      className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center select-none touch-none ${stateClass}`}
      title={session.bundlePath ?? session.id}
      aria-disabled={locked}
      onPointerDown={locked ? undefined : onPointerDown}
    >
      <div className="size-10 border-2 border-ink bg-ground text-ink grid place-items-center font-display text-title">
        {session.name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <div className="font-sans text-body font-bold truncate">{session.name}</div>
        <div className="font-mono text-meta uppercase">
          {locked ? LOCK_LABEL[session.lock as LockReason] : `${session.processCount} proc`}
        </div>
      </div>
      <div className="font-mono text-data tabular-nums">{formatBytes(session.memoryBytes)}</div>
    </li>
  );
}
```

設計 token：
- 拖曳中留在原位的卡片：`brut-card-placeholder`（透明、虛線框、內容隱藏）。
- 鎖住：`brut-card-locked`（不變），而且**不掛** `onPointerDown`。
- `select-none touch-none`：拖曳時不選字、觸控板不捲動。

### `src/App.tsx`（只改兩處）
1. import 區加：
```tsx
import { DragGhost } from './components/DragGhost';
```
2. 在 `</footer>` 的**下一行**（最外層 `<div>` 的最後一個子元素）加：
```tsx
      <DragGhost />
```
其他（舞台、地面線、底欄文字）都不要動。

## 不要做
- 不要改 `SessionList.tsx`、`store.ts`、`usePointerDrag.ts`、`DragGhost.tsx`。
- 不要用 HTML5 drag and drop。
- 不要加 hover 動畫或陰影。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev` → http://localhost:1420，視窗約 1200×780）：
- [ ] 按住 Chrome 卡片往右拖：卡片原位變虛線空位，一張墨黑分身跟著游標。
- [ ] 放開（不在貓身上）：分身消失，卡片恢復。
- [ ] 拖曳中按 Esc：分身消失。
- [ ] 按住 WindowServer（鎖住）拖：什麼都不會發生。
- [ ] 只點一下卡片（不移動）：不會出現分身。

## 完成後
寫 `tasks/T30-card-drag-wiring.report.md`，**貼上真實的指令輸出**與手動勾選結果。
