import { describe, it, expect } from 'vitest';
import { particleCount, QUESTION_GLYPH } from './feedFx';

const MB = 1024 * 1024;

describe('particleCount', () => {
  it('依 16MB 一顆，夾在 4–80', () => {
    expect(particleCount(0)).toBe(4);
    expect(particleCount(300 * MB)).toBe(19);
    expect(particleCount(800 * MB)).toBe(50);
    expect(particleCount(4096 * MB)).toBe(80);
  });
});

describe('QUESTION_GLYPH', () => {
  it('7 列、每列 5 字元、只有 . 與 K', () => {
    expect(QUESTION_GLYPH).toHaveLength(7);
    for (const row of QUESTION_GLYPH) expect(row).toMatch(/^[.K]{5}$/);
  });
});
