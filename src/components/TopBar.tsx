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
