import { describe, it, expect, vi } from 'vitest';
import { CatAnimator } from './CatAnimator';
import { CAT_A_ANIMATIONS } from '../sprites/catA';

describe('CatAnimator', () => {
  const idleD = CAT_A_ANIMATIONS.idle.durations;

  it('新建後初始值正確', () => {
    const a = new CatAnimator();
    expect(a.action).toBe('idle');
    expect(a.frameIndex).toBe(0);
    expect(a.currentFrame()).toBe(CAT_A_ANIMATIONS.idle.frames[0]);
  });

  it('play + update 逐幀推進', () => {
    const a = new CatAnimator();
    a.play('idle', { loop: true });
    a.update(idleD[0]! - 1);
    expect(a.frameIndex).toBe(0);
    a.update(1);
    expect(a.frameIndex).toBe(1);
  });

  it('一次跨多格', () => {
    const a = new CatAnimator();
    a.play('idle', { loop: true });
    a.update(idleD[0]! + idleD[1]! + 5);
    expect(a.frameIndex).toBe(2);
  });

  it('循環回到 0', () => {
    const a = new CatAnimator();
    const total = idleD.reduce((s, d) => s + d, 0);
    a.play('idle', { loop: true });
    a.update(total);
    expect(a.frameIndex).toBe(0);
    expect(a.isFinished).toBe(false);
  });

  it('非循環播完觸發 onEnd', () => {
    const a = new CatAnimator();
    const onEnd = vi.fn();
    a.play('eat', { onEnd });
    a.update(100000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(a.frameIndex).toBe(5);
    expect(a.isFinished).toBe(true);
    a.update(1000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('onFrame 順序', () => {
    const a = new CatAnimator();
    const seen: number[] = [];
    a.play('vomit', { onFrame: (i) => seen.push(i) });
    a.update(100000);
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('onEnd 裡接著播', () => {
    const a = new CatAnimator();
    a.play('lick', {
      onEnd: () => a.play('idle', { loop: true }),
    });
    a.update(100000);
    expect(a.action).toBe('idle');
    expect(a.frameIndex).toBe(0);
  });

  it('hold 停在指定幀', () => {
    const a = new CatAnimator();
    a.hold('eat', 1);
    a.update(100000);
    expect(a.action).toBe('eat');
    expect(a.frameIndex).toBe(1);
    expect(a.isHeld).toBe(true);
    a.hold('eat', 99);
    expect(a.frameIndex).toBe(5);
  });

  it('update(-50)、update(0) 不前進', () => {
    const a = new CatAnimator();
    a.play('idle', { loop: true });
    const idxBefore = a.frameIndex;
    a.update(-50);
    expect(a.frameIndex).toBe(idxBefore);
    a.update(0);
    expect(a.frameIndex).toBe(idxBefore);
  });

  it('msUntilNextFrame：剩餘時間、held 與播完是 Infinity', () => {
    const a = new CatAnimator();
    a.play('idle', { loop: true });
    expect(a.msUntilNextFrame()).toBe(idleD[0]);
    a.update(100);
    expect(a.msUntilNextFrame()).toBe(idleD[0]! - 100);
    a.hold('eat', 1);
    expect(a.msUntilNextFrame()).toBe(Infinity);
    const lickD = CAT_A_ANIMATIONS.lick.durations;
    a.play('lick');
    a.update(lickD.reduce((x, y) => x + y, 0));
    expect(a.isFinished).toBe(true);
    expect(a.msUntilNextFrame()).toBe(Infinity);
  });
});
