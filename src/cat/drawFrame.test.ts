import { describe, it, expect } from 'vitest';
import { drawFrame } from './drawFrame';
import { CAT_A_ANIMATIONS, CAT_A_PALETTE } from '../sprites/catA';
import type { PixelContext } from './drawFrame';

function fakeCtx() {
  const calls: Array<[string, number, number, number, number]> = [];
  const ctx = {
    fillStyle: '' as PixelContext['fillStyle'],
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push([String(this.fillStyle), x, y, w, h]);
    },
  };
  return { ctx, calls };
}

describe('drawFrame', () => {
  it('合併連續相同字元，透明略過', () => {
    const { ctx, calls } = fakeCtx();
    drawFrame(ctx, ['.KK.', 'W..W'], { K: '#111', W: '#fff' }, 10, 20, 3);
    expect(calls).toEqual([
      ['#111', 13, 20, 6, 3],
      ['#fff', 10, 23, 3, 3],
      ['#fff', 19, 23, 3, 3],
    ]);
  });

  it('不認得的字元略過', () => {
    const { ctx, calls } = fakeCtx();
    drawFrame(ctx, ['Z'], {}, 0, 0, 1);
    expect(calls).toEqual([]);
  });

  it('真資料：w×h 總和 = 非 . 字元數，call 次數 < 非 . 字元數', () => {
    const frame = CAT_A_ANIMATIONS.idle.frames[0]!;
    const nonDotCount = frame.join('').replace(/\./g, '').length;
    const { ctx, calls } = fakeCtx();
    drawFrame(ctx, frame, CAT_A_PALETTE, 0, 0, 1);
    const totalArea = calls.reduce((sum, [, , , w, h]) => sum + w * h, 0);
    expect(totalArea).toBe(nonDotCount);
    expect(calls.length).toBeLessThan(nonDotCount);
  });
});
