import { describe, it, expect } from 'vitest';
import { pointInRect, catHitRect } from './hitTest';

describe('pointInRect', () => {
  const r = { x: 10, y: 20, w: 100, h: 50 };
  it('內部與左上邊界算在內', () => {
    expect(pointInRect(50, 40, r)).toBe(true);
    expect(pointInRect(10, 20, r)).toBe(true);
    expect(pointInRect(109, 69, r)).toBe(true);
  });
  it('右下邊界與外部不算', () => {
    expect(pointInRect(110, 40, r)).toBe(false);
    expect(pointInRect(50, 70, r)).toBe(false);
    expect(pointInRect(9, 40, r)).toBe(false);
    expect(pointInRect(50, 19, r)).toBe(false);
  });
});

describe('catHitRect', () => {
  it('加上 canvas 位移與可見範圍', () => {
    expect(catHitRect(320, 64, { x: 272, y: 331, scale: 12 })).toEqual({
      x: 320 + 272 + 6 * 12,
      y: 64 + 331 + 3 * 12,
      w: 22 * 12,
      h: 16 * 12,
    });
  });
});
