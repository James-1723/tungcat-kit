# T43 — 卡片與拖曳分身顯示 App 圖示

- 里程碑：M4
- 相依：T42（`useSessionIcon` / `peekIcon`）；實機要 T41
- 預估規模：小（兩個檔案各改約 15 行，下面給整檔）

## 目標
- `SessionCard`：有圖示 → 2px 墨框紙白方塊裡放 32px 圖示；沒有（還沒拿到／拿不到／不是 App bundle）→ 維持原本的首字母方塊。
- `DragGhost`：用 `peekIcon`（同步讀快取，不是 hook）顯示同一個圖示；沒有就首字母。

## 檔案
- 修改：`src/components/SessionCard.tsx`（**整個檔案換成下面的內容**）
- 修改：`src/components/DragGhost.tsx`（**整個檔案換成下面的內容**）
- 不可修改：其他所有檔案

## 規格

### `src/components/SessionCard.tsx`（照抄）
```tsx
import type React from 'react';
import type { LockReason, Session } from '../types/ipc';
import { formatBytes } from '../lib/format';
import { useAppStore } from '../state/store';
import { usePointerDrag } from '../hooks/usePointerDrag';
import { useSessionIcon } from '../state/icons';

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
  const icon = useSessionIcon(session);

  const stateClass = locked ? 'brut-card-locked' : dragging ? 'brut-card-placeholder' : 'cursor-grab';

  return (
    <li
      className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center select-none touch-none ${stateClass}`}
      title={session.bundlePath ?? session.id}
      aria-disabled={locked}
      onPointerDown={locked ? undefined : onPointerDown}
    >
      {icon ? (
        <div className="size-10 border-2 border-ink bg-paper grid place-items-center">
          <img src={icon} alt="" draggable={false} className="size-8 object-contain" />
        </div>
      ) : (
        <div className="size-10 border-2 border-ink bg-ground text-ink grid place-items-center font-display text-title">
          {session.name.charAt(0).toUpperCase()}
        </div>
      )}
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

### `src/components/DragGhost.tsx`（照抄）
`peekIcon` 不是 hook，所以放在 `if (drag === null) return null;` 後面是可以的。
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { formatBytes } from '../lib/format';
import { peekIcon } from '../state/icons';

/** 游標在分身左上角往內 (GRAB_OFFSET, GRAB_OFFSET) 的位置（大約在首字母方塊中間）。 */
const GRAB_OFFSET = 28;

/** 具名匯出。拖曳中跟著游標的卡片分身（反轉色、微傾斜）；不拖曳時回傳 null。 */
export function DragGhost(): React.JSX.Element | null {
  const drag = useAppStore((s) => s.drag);
  if (drag === null) return null;
  const { session, x, y } = drag;
  const icon = peekIcon(session.id) ?? null;

  return (
    <div
      className="brut-card brut-card-inverted -rotate-2 fixed z-50 w-60 pointer-events-none grid grid-cols-[40px_1fr_auto] gap-3 items-center"
      style={{ left: x - GRAB_OFFSET, top: y - GRAB_OFFSET }}
      aria-hidden="true"
    >
      {icon ? (
        <div className="size-10 border-2 border-paper bg-paper grid place-items-center">
          <img src={icon} alt="" draggable={false} className="size-8 object-contain" />
        </div>
      ) : (
        <div className="size-10 border-2 border-paper bg-ground text-ink grid place-items-center font-display text-title">
          {session.name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="font-sans text-body font-bold truncate">{session.name}</div>
      <div className="font-mono text-data tabular-nums">{formatBytes(session.memoryBytes)}</div>
    </div>
  );
}
```

## 不要做
- `<img>` 一定要 `draggable={false}`（不然 webview 會開始原生拖曳圖片，搶走我們的 pointer 拖曳）。
- 不要加 `rounded-*`、`shadow-*`、`transition-*`。
- 不要改 `usePointerDrag.ts`、`icons.ts`、`api.ts`。
- 不要新增依賴。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev`，瀏覽器假資料）：
- [ ] Chrome、Slack、VS Code、Spotify 卡片左邊是紙白方塊裡的藍色圓角圖示（假圖示）；Notion、node、WindowServer 還是首字母方塊。
- [ ] 拖 Chrome：跟著游標的分身也有同一個圖示；拖 Notion：分身是首字母。
- [ ] 搜尋框打 `sl` 再清掉：卡片重新出現時圖示馬上就在（沒有先閃首字母）。
- [ ] Console 沒有錯誤。

## 完成後
寫 `tasks/T43-card-icons.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
