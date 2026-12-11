import type { Frame } from '../sprites/catA';

const MB = 1024 * 1024;

/** 每多少 MB 噴一顆方塊。 */
export const BYTES_PER_PARTICLE = 16 * MB;
export const MIN_PARTICLES = 4;
export const MAX_SPAWN = 80;

/** 回收 bytes → 方塊數：round(bytes / 16MB)，夾在 4–80。 */
export function particleCount(freedBytes: number): number {
  const n = Math.round(freedBytes / BYTES_PER_PARTICLE);
  return Math.min(MAX_SPAWN, Math.max(MIN_PARTICLES, n));
}

/** vomit 第 5 格的嘴（sprite 格子座標）：方塊從這裡噴出。 */
export const CAT_MOUTH = { col: 6, row: 11 } as const;

/** 困惑時頭上的像素問號（5×7，用 drawFrame 畫，K = 黑）。 */
export const QUESTION_GLYPH: Frame = [
  '.KKK.',
  'K...K',
  '....K',
  '...K.',
  '..K..',
  '.....',
  '..K..',
];

/** 問號左上角（sprite 格子座標，可以是負的 = 在 sprite 框上方）。 */
export const QUESTION_AT = { col: 10, row: -6 } as const;

/** 問號顯示多久（毫秒）。 */
export const CONFUSED_MS = 1800;
