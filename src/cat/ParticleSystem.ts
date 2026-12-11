export interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  color: string;
  alpha: number;
  resting: boolean;
  restMs: number;
  column: number;
}

export interface ParticleOptions {
  size: number;
  groundY: number;
  colors: readonly string[];
  random?: () => number;
  maxParticles?: number;
}

export type ParticleContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'globalAlpha'>;

export const GRAVITY = 2400;
export const RESTITUTION = 0.45;
export const GROUND_FRICTION = 0.7;
export const REST_SPEED = 90;
export const FADE_DELAY_MS = 1500;
export const FADE_MS = 800;

export class ParticleSystem {
  private particles: Particle[];
  private heights: Map<number, number>;
  private opts: Required<ParticleOptions>;

  constructor(opts: ParticleOptions) {
    this.particles = [];
    this.heights = new Map();
    this.opts = { random: Math.random, maxParticles: 120, ...opts };
  }

  get count(): number {
    return this.particles.length;
  }

  get all(): readonly Particle[] {
    return this.particles;
  }

  setGround(groundY: number, size: number): void {
    this.opts.groundY = groundY;
    this.opts.size = size;
  }

  spawn(n: number, originX: number, originY: number): void {
    const { colors, random } = this.opts;
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.opts.maxParticles) return;
      // vx、vy 各抽一次亂數（共用同一個 r 會讓所有粒子落在同一條軌跡線上）
      const p: Particle = {
        x: originX,
        y: originY,
        vx: -(120 + random() * 380),
        vy: -(250 + random() * 450),
        color: colors[i % colors.length] ?? '#000',
        alpha: 1,
        resting: false,
        restMs: 0,
        column: 0,
      };
      this.particles.push(p);
    }
  }

  update(dtMs: number): void {
    const dt = Math.min(dtMs, 50) / 1000;
    const { size, groundY } = this.opts;
    const floorFor = (col: number) => groundY - (this.heights.get(col) ?? 0) * size - size;

    for (const p of this.particles) {
      if (p.resting) {
        p.restMs += dtMs;
        if (p.restMs > FADE_DELAY_MS) {
          p.alpha = Math.max(0, 1 - (p.restMs - FADE_DELAY_MS) / FADE_MS);
        }
        continue;
      }
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const column = Math.floor(p.x / size);
      const floor = floorFor(column);
      if (p.y >= floor && p.vy > 0) {
        p.y = floor;
        p.vy = -p.vy * RESTITUTION;
        p.vx *= GROUND_FRICTION;
        if (Math.abs(p.vy) < REST_SPEED) {
          p.resting = true;
          p.column = column;
          p.x = column * size;
          p.y = floor;
          this.heights.set(column, (this.heights.get(column) ?? 0) + 1);
        }
      }
    }

    // 由後往前移除 alpha <= 0 的
    for (let i = this.particles.length - 1; i >= 0; i--) {
      if (this.particles[i].alpha <= 0) {
        const col = this.particles[i].column;
        const h = this.heights.get(col) ?? 0;
        if (h > 0) this.heights.set(col, h - 1);
        this.particles.splice(i, 1);
      }
    }
  }

  draw(ctx: ParticleContext): void {
    const { size } = this.opts;
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    }
    ctx.globalAlpha = 1;
  }
}
