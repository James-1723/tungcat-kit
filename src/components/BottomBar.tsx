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
