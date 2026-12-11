# T37 — 記憶體壓力條（PressureBar）

- 里程碑：M4
- 相依：T18（頂欄已顯示 snapshot）
- 預估規模：小（純函式約 40 行 + 測試 50 行 + 元件 40 行）

## 目標
把頂欄中間的虛線佔位換成「磁帶 scrub」樣式的壓力條：20 根高低不一的直條，已用比例內的直條亮起，顏色依記憶體壓力變化。這個任務**只建立元件**，接進頂欄是 T39。

| 壓力 | 已用直條 | 未用直條 |
|---|---|---|
| normal | 全部 `bg-paper` | `bg-mute` |
| warning | `bg-paper`，但**最後一根已用**是 `bg-stamp` | `bg-mute` |
| critical | 全部 `bg-stamp` | `bg-mute` |

已用直條數 = `round(used / total × 20)`，夾在 0–20；used > 0 時至少 1 根。

## 檔案
- 建立：`src/lib/pressureBars.ts`
- 建立：`src/lib/pressureBars.test.ts`
- 建立：`src/components/PressureBar.tsx`
- 不可修改：其他所有檔案（**`TopBar.tsx` 不要動**，T39 才接）

## 規格

### `src/lib/pressureBars.ts`（照抄）
```ts
import type { MemoryPressure } from '../types/ipc';

/** 壓力條的直條數。 */
export const BAR_COUNT = 20;

/** 每根直條的高度（px），像磁帶 scrub 的鋸齒。容器高 24px。 */
export const BAR_HEIGHTS: readonly number[] = [
  10, 14, 18, 22, 24, 12, 16, 20, 24, 14, 18, 22, 10, 16, 20, 24, 12, 18, 22, 16,
];

/** 一根直條的顏色：paper = 已用、mute = 未用、stamp = 朱紅印章。 */
export type BarTone = 'paper' | 'mute' | 'stamp';

/**
 * 已用的直條數 = round(used / total × 20)，夾在 0–20。
 * used > 0 時至少 1 根；total <= 0 或非有限數字 → 0。
 */
export function filledBars(usedBytes: number, totalBytes: number): number {
  if (!Number.isFinite(usedBytes) || !Number.isFinite(totalBytes) || totalBytes <= 0) return 0;
  if (usedBytes <= 0) return 0;
  const n = Math.round((usedBytes / totalBytes) * BAR_COUNT);
  return Math.min(BAR_COUNT, Math.max(1, n));
}

/**
 * 20 根直條各自的顏色。
 * - 第 i 根 i < filled → 已用；否則 mute。
 * - normal：已用全部 paper。
 * - warning：已用 paper，但最後一根已用的（i = filled − 1）是 stamp。
 * - critical：已用全部 stamp。
 */
export function barTones(usedBytes: number, totalBytes: number, pressure: MemoryPressure): BarTone[] {
  const filled = filledBars(usedBytes, totalBytes);
  return Array.from({ length: BAR_COUNT }, (_, i): BarTone => {
    if (i >= filled) return 'mute';
    if (pressure === 'critical') return 'stamp';
    if (pressure === 'warning' && i === filled - 1) return 'stamp';
    return 'paper';
  });
}
```

### `src/lib/pressureBars.test.ts`（照抄）
```ts
import { describe, it, expect } from 'vitest';
import { BAR_COUNT, BAR_HEIGHTS, barTones, filledBars } from './pressureBars';

const GB = 1024 ** 3;
const count = (tones: string[], tone: string) => tones.filter((t) => t === tone).length;

describe('filledBars', () => {
  it('依比例四捨五入，夾在 0–20', () => {
    expect(filledBars(8 * GB, 16 * GB)).toBe(10);
    expect(filledBars(12.4 * GB, 16 * GB)).toBe(16); // 15.5 → 16
    expect(filledBars(20 * GB, 16 * GB)).toBe(20);
  });
  it('used > 0 至少 1 根；used 0 或 total 無效 → 0', () => {
    expect(filledBars(1, 16 * GB)).toBe(1);
    expect(filledBars(0, 16 * GB)).toBe(0);
    expect(filledBars(8 * GB, 0)).toBe(0);
    expect(filledBars(Number.NaN, 16 * GB)).toBe(0);
  });
});

describe('barTones', () => {
  it('normal：已用 paper、其餘 mute', () => {
    const t = barTones(8 * GB, 16 * GB, 'normal');
    expect(t).toHaveLength(BAR_COUNT);
    expect(count(t, 'paper')).toBe(10);
    expect(count(t, 'mute')).toBe(10);
    expect(count(t, 'stamp')).toBe(0);
  });
  it('warning：只有最後一根已用是 stamp', () => {
    const t = barTones(8 * GB, 16 * GB, 'warning');
    expect(t[9]).toBe('stamp');
    expect(count(t, 'stamp')).toBe(1);
    expect(count(t, 'paper')).toBe(9);
  });
  it('critical：已用全部 stamp', () => {
    const t = barTones(8 * GB, 16 * GB, 'critical');
    expect(count(t, 'stamp')).toBe(10);
    expect(t[10]).toBe('mute');
  });
});

describe('BAR_HEIGHTS', () => {
  it('20 個、都在 8–24 之間', () => {
    expect(BAR_HEIGHTS).toHaveLength(BAR_COUNT);
    for (const h of BAR_HEIGHTS) {
      expect(h).toBeGreaterThanOrEqual(8);
      expect(h).toBeLessThanOrEqual(24);
    }
  });
});
```

### `src/components/PressureBar.tsx`（照抄）
- 放在墨黑頂欄裡，所以已用色是 `bg-paper`（紙白），不是墨黑。
- 直條高度用 inline `style={{ height }}`（數值來自 `BAR_HEIGHTS`），這是唯一允許的 inline style。
- `role="meter"` 讓輔助技術讀得到已用百分比。

```tsx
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
```

## 不要做
- 不要改 `TopBar.tsx`、`App.tsx`、`theme.css`、`src/types/ipc.ts`。
- 不要寫死色碼；顏色只用 `bg-paper` / `bg-mute` / `bg-stamp`。
- 不要加 `transition-*` / `animate-*`（Brutalist：0ms）。
- 不要新增依賴。

## 驗收
自動：
```bash
pnpm typecheck
pnpm vitest run src/lib/pressureBars.test.ts
pnpm test
pnpm build
```
手動：這個任務畫面上看不到變化（T39 才接上），不用手動測。

## 完成後
寫 `tasks/T37-pressure-bar.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
