import type React from 'react';
import { useAppStore } from '../state/store';
import { formatPercent } from '../lib/format';
import { BAR_COUNT, BAR_HEIGHTS, barTones, type BarTone } from '../lib/pressureBars';

const TONE_CLASS: Record<BarTone, string> = {
  paper: 'bg-paper',
  mute: 'bg-mute',
  stamp: 'bg-stamp',
};

/** 具名匯出。頂欄中間的記憶體壓力條（20 根直條 + 壓力標籤）。放在墨黑頂欄裡。 */
export function PressureBar(): React.JSX.Element {
  const stats = useAppStore((s) => s.snapshot?.stats ?? null);
  const tones: BarTone[] = stats
    ? barTones(stats.usedBytes, stats.totalBytes, stats.pressure)
    : Array.from({ length: BAR_COUNT }, () => 'mute');
  const percent = stats ? formatPercent(stats.usedBytes, stats.totalBytes) : '0%';

  return (
    <div className="flex-1 min-w-0 flex items-center gap-3">
      <div
        className="flex-1 h-6 flex items-end gap-[2px]"
        role="meter"
        aria-label="memory used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Number.parseInt(percent, 10)}
        aria-valuetext={percent}
      >
        {tones.map((tone, i) => (
          <div key={i} className={`flex-1 ${TONE_CLASS[tone]}`} style={{ height: BAR_HEIGHTS[i] }} />
        ))}
      </div>
      <span className="font-mono text-meta uppercase whitespace-nowrap">
        {stats ? `Pressure · ${stats.pressure}` : 'Pressure · --'}
      </span>
    </div>
  );
}
