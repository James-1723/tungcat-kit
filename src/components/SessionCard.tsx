import type React from 'react';
import type { LockReason, Session } from '../types/ipc';
import { formatBytes } from '../lib/format';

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

  return (
    <li
      className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center ${locked ? 'brut-card-locked' : ''}`}
      title={session.bundlePath ?? session.id}
      aria-disabled={locked}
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
