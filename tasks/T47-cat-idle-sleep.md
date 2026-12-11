# T47 — 貓舞台閒置時不要每幀喚醒（P09 效能修正）

- 里程碑：M4
- 相依：T36（`CatStage.tsx` 目前版本）
- 預估規模：小（約 50 行改動）

## 目標
P09 量測：視窗可見、沒有操作時，WebContent 約 4.5%、主行程約 3–4% CPU。原因是 `CatStage` 一直用 `requestAnimationFrame` 每幀（60–120 Hz）喚醒，但閒置時畫面只有在換格時才變（每格 ≥ 170 ms）。

改法：沒有特效（粒子、問號）時，tick 結束後用 `setTimeout` **睡到下一次換格**（閒置時也考慮下一次插播），醒來再排一次 rAF。有新的 cue（拖曳 hover、吃、吐、困惑）或 resize 時立刻叫醒。有特效時照舊每幀畫。Planner 實測：WebContent 降到 1.6%、主行程 1.3%；換格間隔與 `durations` 誤差 < 10 ms；吐方塊時每幀重畫，方塊消失後回到只在換格時重畫。

因為閒置時兩次 tick 可能相隔一整格（最長 750 ms），`dt` 的上限要從 100 改成 1000，否則動畫會變慢。

## 檔案
- 修改：`src/cat/CatAnimator.ts`
- 修改：`src/cat/CatAnimator.test.ts`
- 修改：`src/components/CatStage.tsx`
- 不可修改：其他所有檔案

## 規格

### `src/cat/CatAnimator.ts`
在 `currentFrame(): Frame {` 這個方法的正上方加入新方法（照抄）：
```ts
  /** 距離下一次換格還有幾毫秒；held 或已播完 → Infinity（不會再自己換格）。 */
  msUntilNextFrame(): number {
    if (this.held || this.finished) return Infinity;
    const d = this.animations[this.current]?.durations[this.index] ?? Infinity;
    return Math.max(0, d - this.elapsed);
  }
```

### `src/cat/CatAnimator.test.ts`
在最後的 `});` 之前加一個空行，再貼上（照抄）：
```ts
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
```

### `src/components/CatStage.tsx`
改完後整個檔案應該**完全等於**下面這份（照抄整份覆蓋）：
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

/** 兩次 tick 間隔上限（閒置時會睡到下一次換格，最長一格 750 ms）。 */
const MAX_DT_MS = 1000;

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
    let timer = 0;
    let running = false;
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
      wake();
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
      wake();
    });

    // tick
    const tick = (now: number) => {
      const dt = Math.min(now - last, MAX_DT_MS);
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

      if (fx) {
        raf = requestAnimationFrame(tick);
      } else {
        // 沒有特效：睡到下一次換格（或下一次插播），不要每幀喚醒
        let wait = animator.msUntilNextFrame();
        if (animator.action === 'idle') wait = Math.min(wait, scheduler.remainingMs);
        if (Number.isFinite(wait)) {
          timer = window.setTimeout(() => {
            raf = requestAnimationFrame(tick);
          }, wait);
        }
      }
    };

    // 立刻排一次 tick（有新 cue、resize 時）
    function wake() {
      if (!running || document.hidden) return;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }

    // visibility
    const start = () => {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    start();

    return () => {
      window.clearTimeout(timer);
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

和原本的差別只有：`MAX_DT_MS` 常數、`timer`／`running` 變數、`resize` 和 store 訂閱最後呼叫 `wake()`、`dt` 上限改用 `MAX_DT_MS`、tick 結尾改成「有特效 → rAF；沒有 → setTimeout 睡到下一次換格」、新增 `wake()`（用 `function` 宣告，因為 `resize()` 在 `tick` 定義之前就會被呼叫，`running` 擋住啟動前的呼叫）、`start()` 設 `running = true`、visibility 與 cleanup 也清掉 `timer`。

## 不要做
- 不要改 `ParticleSystem.ts`、`feedFx.ts`、`idleScheduler.ts`、`catA.ts`
- 不要新增依賴

## 驗收
自動（貼真實輸出）：
```bash
pnpm typecheck
pnpm vitest run src/cat/CatAnimator.test.ts
pnpm test
pnpm build
```
手動（由 Planner 確認）：
- [ ] 瀏覽器：閒置 8 秒，canvas 重畫間隔等於 idle 的 durations（650/480/480/170/520/480 ms），rAF 呼叫次數 < 50
- [ ] 拖卡片到貓上 → 張嘴；吃掉後吐方塊、方塊落地堆疊、消失後停止每幀重畫
- [ ] release build 閒置 90 秒，WebContent < 2%

## 完成後
寫 `tasks/T47-cat-idle-sleep.report.md`（格式見 AGENTS.md）。
