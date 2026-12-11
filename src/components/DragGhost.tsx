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
