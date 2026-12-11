# T31 — CatStage（一）：回報貓的位置、拖到貓身上時張嘴

- 里程碑：M3
- 相依：T24、T25（建議在 T30 之後做，才能手動測）
- 預估規模：小（在 T23 的元件上加約 35 行）

## 目標
1. CatStage 每次 resize 時把「貓身在視窗中的矩形」寫進 store（`setCatRect`），store 的 `moveDrag` 就能判斷游標是否在貓身上。
2. 訂閱 store 的 `catCue`：`hover` → 停在 eat 第 1 格（低頭張嘴）；`idle` → 回到待機循環。
3. 卡片拖到貓身上時，舞台四角出現直角標記（`brut-target`）。

## 檔案
- 修改：`src/components/CatStage.tsx`（**整個檔案換成下面的內容**）
- 不可修改：其他所有檔案

## 規格（照抄）
和 T23 版本的差別：
- 多 import `catHitRect`、`useAppStore`、`CatCue`。
- `resize()` 最後多一行 `setCatRect(...)`。
- 新的「store 的 catCue → 貓的動作」區塊（用 `useAppStore.subscribe`，**不會**讓元件重新 render）。
- cleanup 多 `unsubscribe()` 與 `setCatRect(null)`。
- 元件本身用 selector 讀 `overCat`，回傳 canvas + 條件顯示的 `brut-target` 覆蓋層。

```tsx
import type React from 'react';
import { useEffect, useRef } from 'react';
import { CAT_A_PALETTE } from '../sprites/catA';
import { CatAnimator } from '../cat/CatAnimator';
import { createIdleScheduler } from '../cat/idleScheduler';
import { drawFrame } from '../cat/drawFrame';
import { catLayout } from '../cat/layout';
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
      // 回報貓身在視窗中的位置（拖放判定用）
      useAppStore.getState().setCatRect(catHitRect(rect.left, rect.top, catLayout(cssW, cssH)));
      dirty = true;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    // store 的 catCue → 貓的動作（T36 會加上 eat / vomit / confused）
    const applyCue = (cue: CatCue) => {
      switch (cue.kind) {
        case 'hover':
          animator.hold('eat', 1); // 停在低頭張嘴那一格
          break;
        case 'idle':
          playIdle();
          scheduler.reset();
          break;
        default:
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

為什麼用 `seq`：連續兩次相同 kind（例如 hover → idle → hover）也要觸發；store 的 `cueCat` 每次都會把 `seq` +1。

## 不要做
- 不要處理 `eat` / `vomit` / `confused`、不要接粒子（T36 才做）。
- 不要改 `useEffect` 的依賴陣列（維持 `[]`）；不要把 `catCue` 放進 React state。
- 不要改 `App.tsx`、`store.ts`、`cat/` 底下的檔案。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev`，視窗約 1200×780）：
- [ ] 把 Chrome 卡片拖到貓身上：貓立刻低頭張嘴並停住；舞台四角出現 4 個墨色直角標記。
- [ ] 拖離貓身：貓回到待機（眨眼、尾巴），直角標記消失。
- [ ] 在貓身上放開：現在還沒有對話框（T35 才有），但貓會維持張嘴——這是預期的。重新整理頁面即可。
- [ ] DevTools Console 沒有錯誤。

## 完成後
寫 `tasks/T31-cat-stage-hover.report.md`，**貼上真實的指令輸出**與手動勾選結果。
