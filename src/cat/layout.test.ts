import { describe, it, expect } from 'vitest';
import { catScale, catLayout } from './layout';

describe('catScale', () => {
  it('catScale(880, 660) === 12', () => {
    expect(catScale(880, 660)).toBe(12);
  });

  it('catScale(640, 520) === 11', () => {
    expect(catScale(640, 520)).toBe(11);
  });

  it('catScale(100, 100) === 6', () => {
    expect(catScale(100, 100)).toBe(6);
  });

  it('catScale(5000, 5000) === 12', () => {
    expect(catScale(5000, 5000)).toBe(12);
  });
});

describe('catLayout', () => {
  it('catLayout(880, 660) y 貼齊地面', () => {
    const l = catLayout(880, 660);
    const expected = Math.round(660 * 0.85) - 2;
    expect(l.y + 19 * l.scale).toBe(expected);
  });

  it('catLayout(880, 660) x 水平置中', () => {
    const l = catLayout(880, 660);
    const expected = Math.round((880 - 28 * 12) / 2);
    expect(l.x).toBe(expected);
  });
});
