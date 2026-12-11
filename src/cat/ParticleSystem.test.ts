import { describe, it, expect } from 'vitest';
import { ParticleSystem } from './ParticleSystem';

function createP() {
  return new ParticleSystem({
    size: 8,
    groundY: 400,
    colors: ['#5C8EB3', '#9CC7E4'],
    random: () => 0.5,
  });
}

function run(p: ParticleSystem, ms: number): void {
  while (ms > 0) {
    const step = Math.min(16, ms);
    p.update(step);
    ms -= step;
  }
}

describe('ParticleSystem', () => {
  it('上限 maxParticles', () => {
    const p = new ParticleSystem({ size: 8, groundY: 400, colors: ['#5C8EB3', '#9CC7E4'], random: () => 0.5, maxParticles: 5 });
    p.spawn(10, 100, 100);
    expect(p.count).toBe(5);
    expect(p.all[0].color).toBe('#5C8EB3');
    expect(p.all[1].color).toBe('#9CC7E4');
  });

  it('方向：往左上噴', () => {
    const p = createP();
    p.spawn(1, 300, 300);
    p.update(16);
    const [first] = p.all;
    expect(first.y).toBeLessThan(300);
    expect(first.x).toBeLessThan(300);
  });

  it('落地靜止', () => {
    const p = createP();
    p.spawn(1, 300, 300);
    run(p, 1400);
    const [first] = p.all;
    expect(first.resting).toBe(true);
    expect(first.y).toBe(392);
  });

  it('不穿地', () => {
    const p = createP();
    p.spawn(20, 300, 300);
    for (let i = 0; i < 1500 / 16; i++) {
      p.update(16);
      for (const part of p.all) {
        expect(part.y).toBeLessThanOrEqual(392);
      }
    }
  });

  it('堆疊', () => {
    const p = createP();
    p.spawn(3, 300, 300);
    run(p, 1400);
    const ys = p.all.map((p) => p.y).sort((a, b) => a - b);
    expect(ys).toEqual([376, 384, 392]);
  });

  it('淡出後 count === 0', () => {
    const p = createP();
    p.spawn(3, 300, 300);
    run(p, 5000);
    expect(p.count).toBe(0);
  });

  it('draw：fillRect 呼叫次數 = 粒子數，畫完 globalAlpha === 1', () => {
    const p = createP();
    p.spawn(2, 300, 300);
    const calls: number[] = [];
    const ctx = {
      fillStyle: '' as string | CanvasGradient | CanvasPattern,
      globalAlpha: 1,
      fillRect() {
        calls.push(this.globalAlpha);
      },
    };
    p.draw(ctx);
    expect(calls.length).toBe(2);
    expect(ctx.globalAlpha).toBe(1);
  });
});
