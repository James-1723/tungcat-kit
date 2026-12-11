# T36 — CatStage（二）：吃、吐快取方塊、困惑問號

- 里程碑：M3（最後一個 Pi 任務）
- 相依：T22、T31、T35（T35 之後才能手動測整個流程）
- 預估規模：中小（feedFx 約 40 行 + 測試 20 行 + 元件改動約 45 行）

## 目標
讓貓對餵食流程有反應：
| catCue | 貓的動作 |
|---|---|
| `eat` | `eat` 動畫**循環**播放（後端最多等 3 秒） |
| `vomit` | 播一次 `vomit`；在 **index 5**（吐出瞬間）從嘴巴噴出快取方塊；播完回 `idle` |
| `confused` | 回 `idle`，頭上顯示像素問號 1.8 秒 |

方塊數量 ∝ 回收的 MB：每 16 MB 一顆，夾在 4–80 顆。

## 檔案
- 建立：`src/cat/feedFx.ts`
- 建立：`src/cat/feedFx.test.ts`
- 修改：`src/components/CatStage.tsx`（**整個檔案換成下面的內容**）
- 不可修改：其他所有檔案（**`ParticleSystem.ts`、`catA.ts` 不要動**）

## 規格

### `src/cat/feedFx.ts`（照抄）
```ts
import type { Frame } from '../sprites/catA';

const MB = 1024 * 1024;

/** 每多少 MB 噴一顆方塊。 */
export const BYTES_PER_PARTICLE = 16 * MB;
export const MIN_PARTICLES = 4;
export const MAX_SPAWN = 80;

/** 回收 bytes → 方塊數：round(bytes / 16MB)，夾在 4–80。 */
export function particleCount(freedBytes: number): number {
  const n = Math.round(freedBytes / BYTES_PER_PARTICLE);
  return Math.min(MAX_SPAWN, Math.max(MIN_PARTICLES, n));
}

/** vomit 第 5 格的嘴（sprite 格子座標）：方塊從這裡噴出。 */
export const CAT_MOUTH = { col: 6, row: 11 } as const;

/** 困惑時頭上的像素問號（5×7，用 drawFrame 畫，K = 黑）。 */
export const QUESTION_GLYPH: Frame = [
  '.KKK.',
  'K...K',
  '....K',
  '...K.',
  '..K..',
  '.....',
  '..K..',
];

/** 問號左上角（sprite 格子座標，可以是負的 = 在 sprite 框上方）。 */
export const QUESTION_AT = { col: 10, row: -6 } as const;

/** 問號顯示多久（毫秒）。 */
export const CONFUSED_MS = 1800;
```

### `src/cat/feedFx.test.ts`（照抄）
```ts
import { describe, it, expect } from 'vitest';
import { particleCount, QUESTION_GLYPH } from './feedFx';

const MB = 1024 * 1024;

describe('particleCount', () => {
  it('依 16MB 一顆，夾在 4–80', () => {
    expect(particleCount(0)).toBe(4);
    expect(particleCount(300 * MB)).toBe(19);
    expect(particleCount(800 * MB)).toBe(50);
    expect(particleCount(4096 * MB)).toBe(80);
  });
});

describe('QUESTION_GLYPH', () => {
  it('7 列、每列 5 字元、只有 . 與 K', () => {
    expect(QUESTION_GLYPH).toHaveLength(7);
    for (const row of QUESTION_GLYPH) expect(row).toMatch(/^[.K]{5}$/);
  });
});
```

### `src/components/CatStage.tsx`（照抄）
和 T31 版本的差別：
- 建一個 `ParticleSystem`（顏色從 `CAT_A_PALETTE.C` / `.c` 取），`resize` 時 `setGround(地面線上緣, scale)`；地面線上緣 = `y + 19 × scale`（見 `docs/SPRITES.md` §4）。
- `applyCue` 多處理 `eat`、`vomit`、`confused`。
- 每幀 `particles.update(dt)`；畫面上有粒子或問號時**每幀重畫**，都沒有時回到「只在換格時重畫」（省 CPU）。`fxActive` 讓最後一顆粒子消失後再多畫一次，把殘影清掉。

```tsx
import type React from 'react';
import { useEffect, useRef } from 'react';
import { CAT_A_PALETTE } from '../sprites/catA';
import { CatAnimator } from '../cat/CatAnimator';
import { createIdleScheduler } from '../cat/idleScheduler';
import { drawFrame } from '../cat/drawFrame';
import { catLayout } from '../cat/layout';
import { ParticleSystem } from '../cat/ParticleSystem';
import { CAT_MOUTH, CONFUSED_MS, QUESTION_AT, QUESTION_GLYPH, particleCount } from '../cat/feedFx';
import { catHitRect } from '../lib/hitTest';
import { useAppStore, type CatCue } from '../state/store';

/** 具名匯出。回傳一個鋪滿父層的 canvas（父層 <section> 已是 relative）。 */
export function CatStage(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overCat = useAppStore((s) => s.drag?.overCat ?? false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animator = new CatAnimator();
    const scheduler = createIdleScheduler();
    const particles = new ParticleSystem({
      size: 6,
      groundY: 0,
      colors: [CAT_A_PALETTE.C ?? '#000', CAT_A_PALETTE.c ?? '#000'],
    });
    const playIdle = () => animator.play('idle', { loop: true });
    playIdle();

    let cssW = 0;
    let cssH = 0;
    let dirty = true;
    let lastKey = '';
    let raf = 0;
    let last = 0;
    let confusedUntil = 0;
    let fxActive = false;

    // resize
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const layout = catLayout(cssW, cssH);
      particles.setGround(layout.y + 19 * layout.scale, layout.scale);
      useAppStore.getState().setCatRect(catHitRect(rect.left, rect.top, layout));
      dirty = true;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    // store → 貓的動作
    const applyCue = (cue: CatCue) => {
      switch (cue.kind) {
        case 'hover':
          animator.hold('eat', 1);
          break;
        case 'idle':
          playIdle();
          scheduler.reset();
          break;
        case 'eat':
          animator.play('eat', { loop: true });
          break;
        case 'vomit':
          animator.play('vomit', {
            onFrame: (i) => {
              if (i !== 5) return;
              const { x, y, scale } = catLayout(cssW, cssH);
              particles.spawn(
                particleCount(cue.freedBytes),
                x + CAT_MOUTH.col * scale,
                y + CAT_MOUTH.row * scale,
              );
            },
            onEnd: playIdle,
          });
          break;
        case 'confused':
          playIdle();
          scheduler.reset();
          confusedUntil = performance.now() + CONFUSED_MS;
          break;
      }
    };
    let lastSeq = useAppStore.getState().catCue.seq;
    const unsubscribe = useAppStore.subscribe((s) => {
      if (s.catCue.seq === lastSeq) return;
      lastSeq = s.catCue.seq;
      applyCue(s.catCue);
    });

    // tick
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      animator.update(dt);
      particles.update(dt);

      if (animator.action === 'idle') {
        const extra = scheduler.update(dt);
        if (extra) animator.play(extra, { onEnd: playIdle });
      }

      // 有粒子或問號時每幀都畫；最後一幀畫完再停（把殘影清掉）
      const confused = now < confusedUntil;
      const fx = particles.count > 0 || confused;
      const key = `${animator.action}:${animator.frameIndex}`;
      if (dirty || key !== lastKey || fx || fxActive) {
        ctx.clearRect(0, 0, cssW, cssH);
        const { scale, x, y } = catLayout(cssW, cssH);
        drawFrame(ctx, animator.currentFrame(), CAT_A_PALETTE, x, y, scale);
        particles.draw(ctx);
        if (confused) {
          drawFrame(ctx, QUESTION_GLYPH, CAT_A_PALETTE, x + QUESTION_AT.col * scale, y + QUESTION_AT.row * scale, scale);
        }
        lastKey = key;
        dirty = false;
      }
      fxActive = fx;

      raf = requestAnimationFrame(tick);
    };

    // visibility
    const start = () => {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    start();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      unsubscribe();
      useAppStore.getState().setCatRect(null);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 size-full pixelated" aria-label="Cat A" />
      {overCat && <div className="absolute inset-0 pointer-events-none brut-target" />}
    </>
  );
}
```

## 不要做
- 不要改 `ParticleSystem.ts`、`CatAnimator.ts`、`drawFrame.ts`、`layout.ts`、`catA.ts`。
- 不要另寫色碼；方塊顏色只用 `CAT_A_PALETTE.C` / `CAT_A_PALETTE.c`。
- 不要用 `setTimeout` 控制動畫時間；一律用 rAF 的時間（`now`）。
- 不要把問號做成 DOM 元素（畫在 canvas 上，與貓同樣是像素風）。

## 驗收
自動：
```bash
pnpm typecheck
pnpm vitest run src/cat/feedFx.test.ts
pnpm test
pnpm build
```
手動（`pnpm dev`，瀏覽器假資料，視窗約 1200×780）：
- [ ] 拖 Notion 吃掉：對話框消失後貓開始嚼（eat 循環），約 1 秒後吐出：藍色方塊從嘴巴往左上噴、落地彈跳、在地面線上堆起來，約 2 秒後淡出消失；貓回到待機。
- [ ] 拖 node 吃掉：貓頭上出現像素問號，約 2 秒後消失。
- [ ] 方塊全部消失後，畫面不再每幀重畫（可用 DevTools Performance 確認，或略過此項由 Planner 檢查）。
- [ ] Console 沒有錯誤。

## 完成後
寫 `tasks/T36-cat-stage-feed.report.md`，**貼上真實的指令輸出**與手動勾選結果。
