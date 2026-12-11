# T22 — 快取方塊粒子 `cat/ParticleSystem.ts`

- 里程碑：M2（M3 的 T32 才會接到畫面上）
- 相依：P07 ✅
- 預估規模：中小（實作約 95 行 + 測試約 50 行）
- 可與 T19、T20 平行。

## 目標
貓「吐」出的快取方塊：往左上噴、受重力落下、落地彈跳、同一欄往上堆、靜止後淡出消失。純邏輯 + 一個 draw 方法。

## 檔案
- 建立：`src/cat/ParticleSystem.ts`
- 建立：`src/cat/ParticleSystem.test.ts`
- 不可修改：其他所有檔案

## 規格
```ts
export interface Particle {
  x: number; y: number;        // 左上角，CSS 像素
  vx: number; vy: number;      // 像素 / 秒；y 往下為正
  color: string;
  alpha: number;               // 1 → 0
  resting: boolean;
  restMs: number;              // 靜止多久了
  column: number;              // 靜止時所在的欄（Math.floor(x / size)）
}

export interface ParticleOptions {
  size: number;                // 方塊邊長 = 貓的 scale
  groundY: number;             // 地面線上緣（CSS 像素）
  colors: readonly string[];   // 傳 [CAT_A_PALETTE.C, CAT_A_PALETTE.c]
  random?: () => number;       // 預設 Math.random
  maxParticles?: number;       // 預設 120
}

export type ParticleContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'globalAlpha'>;

export const GRAVITY = 2400;        // px/s²
export const RESTITUTION = 0.45;    // 反彈保留的速度比例
export const GROUND_FRICTION = 0.7; // 每次落地 vx 乘上
export const REST_SPEED = 90;       // 反彈後 |vy| 小於此值就靜止
export const FADE_DELAY_MS = 1500;
export const FADE_MS = 800;

export class ParticleSystem {
  constructor(opts: ParticleOptions);
  get count(): number;
  get all(): readonly Particle[];
  /** 舞台 resize 時更新。 */
  setGround(groundY: number, size: number): void;
  /** 從 (originX, originY) 噴出 n 顆；總數不超過 maxParticles，多的忽略。 */
  spawn(n: number, originX: number, originY: number): void;
  update(dtMs: number): void;
  draw(ctx: ParticleContext): void;
}
```

私有狀態：`particles: Particle[]`、`heights: Map<number, number>`（每一欄已堆幾顆）、`opts: Required<ParticleOptions>`（建構時 `{ random: Math.random, maxParticles: 120, ...opts }`）。

### spawn
第 i 顆：`x = originX, y = originY`、`vx = -(120 + random() * 380)`、`vy = -(250 + random() * 450)`、`color = colors[i % colors.length] ?? '#000'`、`alpha 1`、`resting false`、`restMs 0`、`column 0`。

### update（照這個邏輯）
```ts
const dt = Math.min(dtMs, 50) / 1000;           // 秒；夾住避免穿地
// 這一欄的「地板」：地面上緣 − 已堆高度 − 一顆的高度
const floorFor = (col: number) => groundY - (heights.get(col) ?? 0) * size - size;

for (const p of particles) {
  if (p.resting) {
    p.restMs += dtMs;
    if (p.restMs > FADE_DELAY_MS) p.alpha = Math.max(0, 1 - (p.restMs - FADE_DELAY_MS) / FADE_MS);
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
      p.x = column * size;         // 對齊欄格，堆起來才整齊
      p.y = floor;
      heights.set(column, (heights.get(column) ?? 0) + 1);
    }
  }
}
// 由後往前移除 alpha <= 0 的，並把該欄高度 −1（最低 0）
```

### draw
每顆：`ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);`，全部畫完後 `ctx.globalAlpha = 1`。

### 測試
建構 helper：`new ParticleSystem({ size: 8, groundY: 400, colors: ['#5C8EB3', '#9CC7E4'], random: () => 0.5 })`；
`run(p, ms)` = 以 16 ms 為一步呼叫 `update(16)` 直到累積 ms。
1. 上限：`maxParticles: 5`，`spawn(10, 100, 100)` → `count === 5`；前兩顆顏色依序 `'#5C8EB3'`、`'#9CC7E4'`。
2. 方向：`spawn(1, 300, 300)`、`update(16)` → 那顆 `y < 300` 且 `x < 300`。
3. 落地靜止：接著 `run(p, 1400)` → `resting === true`、`y === 392`（= 400 − 8）。
4. 不穿地：`spawn(20, 300, 300)`，每一步 `update(16)` 後所有粒子 `y <= 392`，跑 1500 ms。
5. 堆疊：`random: () => 0.5` 時三顆軌跡相同、落在同一欄 → `spawn(3, 300, 300)`、`run(p, 1400)` → 三顆的 y 由小到大是 `[376, 384, 392]`。
6. 淡出：`spawn(3, 300, 300)`、`run(p, 5000)` → `count === 0`。
7. draw：兩顆粒子 → fillRect 被呼叫 2 次，畫完 `ctx.globalAlpha === 1`。假 ctx：
```ts
const calls: number[] = [];
const ctx = { fillStyle: '' as string | CanvasGradient | CanvasPattern, globalAlpha: 1,
  fillRect() { calls.push(this.globalAlpha); } };
```

## 不要做
- 不要 import `catA.ts`（顏色由呼叫端傳入）。
- 不要用計時器、不要碰 DOM。
- 不要寫色碼常數。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/cat/ParticleSystem.test.ts
```

## 完成後
寫 `tasks/T22-particle-system.report.md`，**貼上真實的指令輸出**。
