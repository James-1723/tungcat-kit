import type React from 'react';
import { useEffect, useRef } from 'react';
import { CAT_A_PALETTE } from '../sprites/catA';
import { CatAnimator } from '../cat/CatAnimator';
import { createIdleScheduler } from '../cat/idleScheduler';
import { drawFrame } from '../cat/drawFrame';
import { catLayout } from '../cat/layout';

/** 具名匯出。回傳一個鋪滿父層的 canvas（父層 <section> 已是 relative）。 */
export function CatStage(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animator = new CatAnimator();
    const scheduler = createIdleScheduler();
    const playIdle = () => animator.play('idle', { loop: true });
    playIdle();

    let cssW = 0;
    let cssH = 0;
    let dirty = true;
    let lastKey = '';
    let raf = 0;
    let last = 0;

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
      dirty = true;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    // tick
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      animator.update(dt);

      if (animator.action === 'idle') {
        const extra = scheduler.update(dt);
        if (extra) animator.play(extra, { onEnd: playIdle });
      }

      const key = `${animator.action}:${animator.frameIndex}`;
      if (dirty || key !== lastKey) {
        ctx.clearRect(0, 0, cssW, cssH);
        const { scale, x, y } = catLayout(cssW, cssH);
        drawFrame(ctx, animator.currentFrame(), CAT_A_PALETTE, x, y, scale);
        lastKey = key;
        dirty = false;
      }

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
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);
  return <canvas ref={canvasRef} className="absolute inset-0 size-full pixelated" aria-label="Cat A" />;
}
