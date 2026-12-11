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
