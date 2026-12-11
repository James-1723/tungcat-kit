# T29 — 卡片拖曳 `usePointerDrag` + 跟著游標的分身 `DragGhost`

- 里程碑：M3
- 相依：T25
- 預估規模：小（hook 約 70 行 + 元件約 30 行）

## 目標
用 **pointer events** 自己做拖曳（**不要**用 HTML5 drag and drop：Tauri webview 裡不可靠，而且 `tauri.conf.json` 已設 `dragDropEnabled: false`）。
- 按下後移動超過 4px 才開始拖（點一下不算）。
- 拖曳中：`pointermove` → `store.moveDrag`；`pointerup` → `store.endDrag`；`pointercancel` / Esc / 視窗失焦 → `store.cancelDrag`。
- 拖曳中有一張反轉色、微傾斜的卡片分身跟著游標。

## 檔案
- 建立：`src/hooks/usePointerDrag.ts`
- 建立：`src/components/DragGhost.tsx`
- 不可修改：其他所有檔案（接到卡片與 App 是 T30 的事）

## 規格

### `src/hooks/usePointerDrag.ts`（照抄）
```ts
import type React from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type { Session } from '../types/ipc';
import { useAppStore } from '../state/store';

/** 按下後移動超過這個距離（CSS 像素）才算開始拖曳，避免點一下就拖。 */
export const DRAG_THRESHOLD_PX = 4;

/**
 * 卡片拖曳（pointer events，不用 HTML5 drag and drop）。
 * 回傳給 `<li onPointerDown>` 用的 handler。鎖住的 session 什麼都不做。
 * 拖曳中：pointermove → moveDrag；pointerup → endDrag；pointercancel / Esc / 視窗失焦 → cancelDrag。
 */
export function usePointerDrag(session: Session): (e: React.PointerEvent) => void {
  /** 目前這次按下的「取消」函式；元件卸載時呼叫，避免 store 卡在拖曳中。 */
  const abortRef = useRef<(() => void) | null>(null);

  useEffect(() => () => abortRef.current?.(), []);

  return useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 || session.lock !== null) return;
      e.preventDefault(); // 不要選取文字
      abortRef.current?.();

      const st = useAppStore.getState;
      const startX = e.clientX;
      const startY = e.clientY;
      let started = false;

      const onMove = (ev: PointerEvent) => {
        if (!started) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) return;
          started = true;
          st().startDrag(session, ev.clientX, ev.clientY);
        }
        st().moveDrag(ev.clientX, ev.clientY);
      };
      const onUp = () => {
        detach();
        if (started) st().endDrag();
      };
      const onCancel = () => {
        detach();
        if (started) st().cancelDrag();
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') onCancel();
      };
      const detach = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('blur', onCancel);
        abortRef.current = null;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      window.addEventListener('blur', onCancel);
      abortRef.current = onCancel;
    },
    [session],
  );
}
```

重點：
- listener 掛在 `window` 上（游標離開卡片後仍收得到事件）。
- `abortRef`：卡片在拖曳中被卸載（例如搜尋字改變、清單刷新）時，會呼叫 `cancelDrag`，store 不會卡在「拖曳中」。
- `e.preventDefault()` 防止拖曳時選到文字。

### `src/components/DragGhost.tsx`（照抄）
設計 token：拖曳分身是 `brut-card brut-card-inverted -rotate-2`（墨黑底、紙白字、傾斜 2°），沒有陰影、沒有透明度。
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { formatBytes } from '../lib/format';

/** 游標在分身左上角往內 (GRAB_OFFSET, GRAB_OFFSET) 的位置（大約在首字母方塊中間）。 */
const GRAB_OFFSET = 28;

/** 具名匯出。拖曳中跟著游標的卡片分身（反轉色、微傾斜）；不拖曳時回傳 null。 */
export function DragGhost(): React.JSX.Element | null {
  const drag = useAppStore((s) => s.drag);
  if (drag === null) return null;
  const { session, x, y } = drag;

  return (
    <div
      className="brut-card brut-card-inverted -rotate-2 fixed z-50 w-60 pointer-events-none grid grid-cols-[40px_1fr_auto] gap-3 items-center"
      style={{ left: x - GRAB_OFFSET, top: y - GRAB_OFFSET }}
      aria-hidden="true"
    >
      <div className="size-10 border-2 border-paper bg-ground text-ink grid place-items-center font-display text-title">
        {session.name.charAt(0).toUpperCase()}
      </div>
      <div className="font-sans text-body font-bold truncate">{session.name}</div>
      <div className="font-mono text-data tabular-nums">{formatBytes(session.memoryBytes)}</div>
    </div>
  );
}
```

## 不要做
- 不要用 `draggable`、`onDragStart`、`dataTransfer`。
- 不要用 `setPointerCapture`。
- 不要加 `transition` / 動畫 / 陰影 / 半透明。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm build
```

## 完成後
寫 `tasks/T29-pointer-drag.report.md`，**貼上真實的指令輸出**。
