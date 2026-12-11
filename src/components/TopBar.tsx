import type React from 'react';
import { useAppStore } from '../state/store';
import { formatUsedTotal } from '../lib/format';

/** 具名匯出。回傳頂欄 <header>。 */
export function TopBar(): React.JSX.Element {
  const stats = useAppStore((s) => s.snapshot?.stats ?? null);

  return (
    <header className="col-span-2 flex items-center gap-4 px-4 bg-ink text-paper">
      <h1 className="font-display text-title uppercase">TungCat</h1>
      <div className="flex-1 h-6 border-2 border-paper border-dashed" aria-label="memory pressure" />
      <span className="font-mono text-meta uppercase">{stats ? `Pressure · ${stats.pressure}` : 'Pressure · --'}</span>
      <span className="font-mono text-data tabular-nums">
        {stats ? formatUsedTotal(stats.usedBytes, stats.totalBytes) : '-- / -- GB'}
      </span>
    </header>
  );
}
