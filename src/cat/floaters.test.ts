import { describe, it, expect } from 'vitest';
import {
  FloaterSystem,
  HEART_GLYPH,
  HEART_LIFE_MS,
  HEARTS_PER_POKE,
  HEART_SPREAD_PX,
  SWEAT_LIFE_MS,
  floaterAlpha,
} from './floaters';

/** 固定回傳 0.5 的亂數：沒有左右偏移。 */
const half = () => 0.5;

describe('HEART_GLYPH', () => {
  it('6 列、每列 7 字元、只有 . K Q', () => {
    expect(HEART_GLYPH).toHaveLength(6);
    for (const row of HEART_GLYPH) expect(row).toMatch(/^[.KQ]{7}$/);
  });
});

describe('floaterAlpha', () => {
  it('前 60% 壽命全不透明，最後 40% 線性淡出到 0', () => {
    expect(floaterAlpha({ life: 1000, maxLife: 1000 })).toBe(1);
    expect(floaterAlpha({ life: 400, maxLife: 1000 })).toBe(1);
    expect(floaterAlpha({ life: 200, maxLife: 1000 })).toBeCloseTo(0.5);
    expect(floaterAlpha({ life: -5, maxLife: 1000 })).toBe(0);
  });
});

describe('FloaterSystem', () => {
  it('spawnHearts 冒 HEARTS_PER_POKE 顆，散在點擊位置 ±HEART_SPREAD_PX 內', () => {
    const f = new FloaterSystem(Math.random);
    f.spawnHearts(100, 200);
    expect(f.count).toBe(HEARTS_PER_POKE);
    for (const h of f.all) {
      expect(h.kind).toBe('heart');
      expect(Math.abs(h.x - 100)).toBeLessThanOrEqual(HEART_SPREAD_PX);
      expect(h.vy).toBeLessThan(0);
      expect(h.life).toBe(HEART_LIFE_MS);
    }
  });

  it('愛心往上飄，壽命到了就消失', () => {
    const f = new FloaterSystem(half);
    f.spawnHearts(100, 200);
    const y0 = f.all[0]!.y;
    f.update(16);
    expect(f.all[0]!.y).toBeLessThan(y0);
    for (let t = 0; t < HEART_LIFE_MS; t += 16) f.update(16);
    expect(f.count).toBe(0);
  });

  it('冷汗先往上，再被重力拉下來，SWEAT_LIFE_MS 後消失', () => {
    const f = new FloaterSystem(half);
    f.spawnSweat(50, 50);
    expect(f.count).toBe(1);
    expect(f.all[0]!.vy).toBeLessThan(0);
    for (let i = 0; i < 20; i++) f.update(16);
    expect(f.all[0]!.vy).toBeGreaterThan(0);
    for (let t = 0; t < SWEAT_LIFE_MS; t += 16) f.update(16);
    expect(f.count).toBe(0);
  });

  it('draw 畫完把 globalAlpha 還原成 1', () => {
    const f = new FloaterSystem(half);
    f.spawnHearts(100, 200);
    let rects = 0;
    const ctx = { fillStyle: '', globalAlpha: 1, fillRect: () => { rects++; } };
    f.draw(ctx, 4);
    expect(rects).toBeGreaterThan(0);
    expect(ctx.globalAlpha).toBe(1);
  });
});
