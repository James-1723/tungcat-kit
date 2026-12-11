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
