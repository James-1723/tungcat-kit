import { describe, it, expect } from 'vitest';
import { formatBytes, formatClock, formatPercent, formatUsedTotal } from './format';

describe('formatBytes', () => {
  it('should handle 0', () => {
    expect(formatBytes(0)).toBe('0 B');
  });

  it('should handle 512', () => {
    expect(formatBytes(512)).toBe('512 B');
  });

  it('should handle 1023', () => {
    expect(formatBytes(1023)).toBe('1023 B');
  });

  it('should handle 1024', () => {
    expect(formatBytes(1024)).toBe('1.0 KB');
  });

  it('should handle 1536', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('should handle 5 * 1024**2', () => {
    expect(formatBytes(5 * 1024 ** 2)).toBe('5.0 MB');
  });

  it('should handle 1.8 * 1024**3', () => {
    expect(formatBytes(1.8 * 1024 ** 3)).toBe('1.8 GB');
  });

  it('should handle -1', () => {
    expect(formatBytes(-1)).toBe('0 B');
  });

  it('should handle NaN', () => {
    expect(formatBytes(NaN)).toBe('0 B');
  });

  it('should roll over to the next unit after rounding (Planner fix)', () => {
    expect(formatBytes(1024 ** 2 - 1)).toBe('1.0 MB');
    expect(formatBytes(1024 ** 3 - 1)).toBe('1.0 GB');
  });

  it('should handle fractionDigits = 2', () => {
    expect(formatBytes(1536, 2)).toBe('1.50 KB');
  });
});

describe('formatPercent', () => {
  it('should handle (1, 3)', () => {
    expect(formatPercent(1, 3)).toBe('33%');
  });

  it('should handle (0, 10)', () => {
    expect(formatPercent(0, 10)).toBe('0%');
  });

  it('should handle (5, 4)', () => {
    expect(formatPercent(5, 4)).toBe('100%');
  });

  it('should handle (1, 0)', () => {
    expect(formatPercent(1, 0)).toBe('0%');
  });

  it('should handle (NaN, 10)', () => {
    expect(formatPercent(NaN, 10)).toBe('0%');
  });
});

describe('formatUsedTotal', () => {
  it('should handle example used/total', () => {
    expect(formatUsedTotal(12.4 * 1024 ** 3, 16 * 1024 ** 3)).toBe('12.4 / 16.0 GB');
  });

  it('should handle (0, 8 * 1024 ** 3)', () => {
    expect(formatUsedTotal(0, 8 * 1024 ** 3)).toBe('0.0 / 8.0 GB');
  });

  it('should handle negative numbers', () => {
    expect(formatUsedTotal(-100, 1000)).toBe('0.0 / 0.0 GB');
  });
});

describe('formatClock', () => {
  it('本地時間 HH:MM:SS，補零、24 小時制', () => {
    expect(formatClock(new Date(2026, 0, 2, 3, 4, 5).getTime())).toBe('03:04:05');
    expect(formatClock(new Date(2026, 11, 31, 23, 59, 9).getTime())).toBe('23:59:09');
  });
});
