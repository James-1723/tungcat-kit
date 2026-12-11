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
