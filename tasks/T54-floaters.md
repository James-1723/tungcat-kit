# T54 — `floaters.ts`：愛心與冷汗的小飄浮物

- 里程碑：M6
- 相依：無（M5 已完成）
- 預估規模：小（約 120 行程式 + 75 行測試）

## 目標
新增一個很小的粒子系統，畫兩種東西：
- **愛心**：戳貓時在點擊位置冒 3 顆，往上飄，最後 40% 壽命淡出。
- **冷汗**：貓吐之前醞釀時，頭旁邊冒一滴藍色水滴，先往上彈一下再被重力拉下來。

這個任務只建模組和測試，**不接到畫面上**（T55 才接）。

## 檔案
- 建立：`src/cat/floaters.ts`
- 建立：`src/cat/floaters.test.ts`
- 不可修改：其他所有檔案（特別是 `ParticleSystem.ts`、`drawFrame.ts`、`catA.ts`）

## 規格
用到的既有東西（不用改）：
```ts
// src/sprites/catA.ts
export type Frame = readonly string[];
// src/cat/drawFrame.ts
export function drawFrame(ctx, frame: Frame, palette: Readonly<Record<string, string>>, x: number, y: number, px: number): void;
// '.' 透明；不在 palette 裡的字元略過；(x, y) 是左上角，px 是每格邊長
```

`src/cat/floaters.ts` 完整內容（**逐字照抄**）：
```ts
import type { Frame } from '../sprites/catA';
import { drawFrame } from './drawFrame';

/** 戳貓時冒出的愛心（7×6，K 黑框、Q 紅心）。 */
export const HEART_GLYPH: Frame = [
  '.KK.KK.',
  'KQQKQQK',
  'KQQQQQK',
  '.KQQQK.',
  '..KQK..',
  '...K...',
];

/** 吐之前冒的冷汗（1×2）。 */
export const SWEAT_GLYPH: Frame = ['S', 'S'];

/** 愛心與冷汗的顏色（沿用參考動畫工作室的 props 調色盤）。 */
export const FLOATER_PALETTE: Readonly<Record<string, string>> = {
  K: '#111111',
  Q: '#F43F5E',
  S: '#38BDF8',
};

export type FloaterKind = 'heart' | 'sweat';

export interface Floater {
  kind: FloaterKind;
  x: number;
  y: number;
  /** 速度（CSS 像素／秒） */
  vx: number;
  vy: number;
  /** 重力（CSS 像素／秒²），愛心是 0 */
  gravity: number;
  /** 剩餘壽命（毫秒） */
  life: number;
  maxLife: number;
}

export const HEART_LIFE_MS = 860;
export const SWEAT_LIFE_MS = 540;
/** 每戳一下冒幾顆愛心。 */
export const HEARTS_PER_POKE = 3;
/** 愛心在點擊位置左右隨機散開的範圍（± CSS 像素）。 */
export const HEART_SPREAD_PX = 14;
const SWEAT_GRAVITY = 300;

/** 壽命剩最後 40% 時開始淡出：alpha = life / (maxLife × 0.4)，夾在 0–1。 */
export function floaterAlpha(f: Pick<Floater, 'life' | 'maxLife'>): number {
  return Math.max(0, Math.min(1, f.life / (f.maxLife * 0.4)));
}

export type FloaterContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'globalAlpha'>;

/** 愛心（往上飄、慢慢淡出）與冷汗（往上一點再掉下來）。座標都是 canvas 內的 CSS 像素。 */
export class FloaterSystem {
  private items: Floater[] = [];
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get count(): number {
    return this.items.length;
  }

  get all(): readonly Floater[] {
    return this.items;
  }

  /** 在 (x, y) 附近冒 HEARTS_PER_POKE 顆愛心。 */
  spawnHearts(x: number, y: number): void {
    for (let i = 0; i < HEARTS_PER_POKE; i++) {
      this.items.push({
        kind: 'heart',
        x: x + (this.random() * 2 - 1) * HEART_SPREAD_PX,
        y: y - 10,
        vx: (this.random() - 0.5) * 18,
        vy: -(70 + this.random() * 30),
        gravity: 0,
        life: HEART_LIFE_MS,
        maxLife: HEART_LIFE_MS,
      });
    }
  }

  /** 在 (x, y) 冒一滴冷汗。 */
  spawnSweat(x: number, y: number): void {
    this.items.push({
      kind: 'sweat',
      x,
      y,
      vx: (this.random() - 0.5) * 18,
      vy: -(20 + this.random() * 10),
      gravity: SWEAT_GRAVITY,
      life: SWEAT_LIFE_MS,
      maxLife: SWEAT_LIFE_MS,
    });
  }

  update(dtMs: number): void {
    const dt = Math.min(dtMs, 50) / 1000;
    for (const f of this.items) {
      f.life -= dtMs;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.gravity * dt;
    }
    this.items = this.items.filter((f) => f.life > 0);
  }

  /** px = 每個像素的邊長（貓的 scale 的一半，至少 2）。 */
  draw(ctx: FloaterContext, px: number): void {
    for (const f of this.items) {
      const glyph = f.kind === 'heart' ? HEART_GLYPH : SWEAT_GLYPH;
      const w = (glyph[0]?.length ?? 0) * px;
      ctx.globalAlpha = floaterAlpha(f);
      drawFrame(ctx, glyph, FLOATER_PALETTE, Math.round(f.x - w / 2), Math.round(f.y), px);
    }
    ctx.globalAlpha = 1;
  }
}
```

`src/cat/floaters.test.ts` 完整內容（**逐字照抄**）：
```ts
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
```

## 不要做
- 不要新增依賴
- 不要改 `ParticleSystem.ts`（那是吐出來的快取方塊，有地面堆疊，跟這個無關）
- 不要在 `update` 裡用 `splice` 邊走邊刪（用 `filter`，照抄即可）
- 不要改任何元件；接線是 T55

## 驗收
自動：
```bash
pnpm typecheck
pnpm vitest run src/cat/floaters.test.ts
pnpm test
```
- `floaters.test.ts` 6 項全過；`pnpm test` 全部通過（16 個檔案）

## 完成後
寫 `tasks/T54-floaters.report.md`（格式見 AGENTS.md），**貼上驗收指令的真實輸出**。
