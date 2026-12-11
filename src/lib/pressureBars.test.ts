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
