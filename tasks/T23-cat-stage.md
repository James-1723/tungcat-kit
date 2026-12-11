# T23 — 貓咪舞台 `CatStage.tsx` + 擺放計算 `cat/layout.ts`

- 里程碑：M2
- 相依：T19、T20、T21
- 預估規模：中小（layout 約 25 行 + 測試約 15 行 + 元件約 75 行 + App 2 行）

## 目標
舞台中央顯示會動的 Cat A：整數倍放大、腳底貼齊地面線、待機循環並隨機插播舔毛／伸懶腰。M2 到這裡完成。

## 檔案
- 建立：`src/cat/layout.ts`、`src/cat/layout.test.ts`
- 建立：`src/components/CatStage.tsx`
- 修改：`src/App.tsx`（只改 2 行，見下）
- 不可修改：其他所有檔案

> 為什麼 layout 要獨立成檔：元件檔若同時匯出非元件函式，Vite 的 React fast refresh 會警告並整頁重載。

## 規格

### `src/cat/layout.ts`（照抄）
```ts
import { CAT_A_SIZE } from '../sprites/catA';

export const GROUND_RATIO = 0.15;  // 地面線在舞台底部往上 15%（與 App.tsx 的 bottom-[15%] 一致）
export const GROUND_LINE_PX = 2;   // 地面線粗細
export const MIN_SCALE = 6;
export const MAX_SCALE = 12;

/** 整數倍放大倍率：貓佔舞台寬或高的一半以內，夾在 6–12。 */
export function catScale(cssW: number, cssH: number): number {
  const fit = Math.floor(Math.min((cssW * 0.5) / CAT_A_SIZE.w, (cssH * 0.5) / CAT_A_SIZE.h));
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, fit));
}

export interface CatLayout { scale: number; x: number; y: number }

/** 貓 sprite 左上角位置（CSS 像素整數）。28 格寬的整個框水平置中；第 19 列上緣貼齊地面線上緣。 */
export function catLayout(cssW: number, cssH: number): CatLayout {
  const scale = catScale(cssW, cssH);
  const groundTop = Math.round(cssH - cssH * GROUND_RATIO) - GROUND_LINE_PX;
  return {
    scale,
    x: Math.round((cssW - CAT_A_SIZE.w * scale) / 2),
    y: groundTop - (CAT_A_SIZE.h - 1) * scale,
  };
}
```

### `src/cat/layout.test.ts`
- `catScale(880, 660) === 12`、`catScale(640, 520) === 11`、`catScale(100, 100) === 6`、`catScale(5000, 5000) === 12`
- `const l = catLayout(880, 660)`：`l.y + 19 * l.scale === Math.round(660 * 0.85) - 2`；`l.x === Math.round((880 - 28 * 12) / 2)`

### `src/components/CatStage.tsx`
```tsx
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
  useEffect(() => { /* 見下 */ }, []);
  return <canvas ref={canvasRef} className="absolute inset-0 size-full pixelated" aria-label="Cat A" />;
}
```
`useEffect` 內容（依序）：
1. 取 `canvas` 與 `ctx = canvas.getContext('2d')`；任一為 null 就 `return`。
2. `const animator = new CatAnimator(); const scheduler = createIdleScheduler();`
   `const playIdle = () => animator.play('idle', { loop: true }); playIdle();`
3. **resize**（存 `cssW`、`cssH`，設 `dirty = true`）：
```ts
const rect = canvas.getBoundingClientRect();
const dpr = window.devicePixelRatio || 1;
cssW = rect.width; cssH = rect.height;
canvas.width = Math.round(cssW * dpr);
canvas.height = Math.round(cssH * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // 之後都用 CSS 像素座標
ctx.imageSmoothingEnabled = false;         // 改 canvas 尺寸會重設 ctx 狀態，所以每次都要設
dirty = true;
```
   用 `new ResizeObserver(resize)` 觀察 canvas，並先手動呼叫一次 `resize()`。
4. **tick(now)**（requestAnimationFrame 迴圈）：
   - `const dt = Math.min(now - last, 100); last = now;`（夾住：分頁切回來時不會一次跳很多格）
   - `animator.update(dt)`
   - 若 `animator.action === 'idle'`：`const extra = scheduler.update(dt); if (extra) animator.play(extra, { onEnd: playIdle });`
   - **只在有變化時重畫**（省 CPU）：`const key = \`${animator.action}:${animator.frameIndex}\``；若 `dirty || key !== lastKey`：
     `ctx.clearRect(0, 0, cssW, cssH)` → `const { scale, x, y } = catLayout(cssW, cssH)` → `drawFrame(ctx, animator.currentFrame(), CAT_A_PALETTE, x, y, scale)`，然後更新 `lastKey`、`dirty = false`。
   - `raf = requestAnimationFrame(tick)`
5. **視窗隱藏時停止**：`start = () => { last = performance.now(); raf = requestAnimationFrame(tick); }`；
   監聽 `document` 的 `visibilitychange`：先 `cancelAnimationFrame(raf)`，若 `!document.hidden` 再 `start()`。最後呼叫 `start()`。
6. **cleanup**：`cancelAnimationFrame(raf)`、`observer.disconnect()`、移除 `visibilitychange` 監聽。

### `src/App.tsx`（只改兩處）
1. import 區加：`import { CatStage } from './components/CatStage';`
2. 舞台裡這一行：
```tsx
        <p className="font-display text-display uppercase">Cat stage</p>
```
   換成：
```tsx
        <CatStage />
```
`FIG. 01 · Cat A` 標籤與地面線 `<div>` **不要動**。

## 不要做
- 不要畫地面線（DOM 已經有）；不要改 `section` 的 class。
- 不要接粒子系統（M3 的 T32 才接）；不要做拖曳、hover。
- 不要用 `setInterval`；不要每幀都重畫（只在 frame 變化或 resize 時畫）。
- 不要改 `catA.ts`、`drawFrame.ts`、`CatAnimator.ts`、`idleScheduler.ts`。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev` 開 http://localhost:1420，視窗約 1200×780）：
- [ ] 舞台中央有 Cat A，邊緣銳利不模糊，腳底剛好踩在地面線上。
- [ ] 貓在動（眨眼／尾巴）；等 15 秒內會看到一次舔毛或伸懶腰，播完回到待機。
- [ ] 拉小視窗到 960×640：貓變小一點但仍貼地、仍銳利。
- [ ] DevTools Console 沒有錯誤或 fast refresh 警告。

## 完成後
寫 `tasks/T23-cat-stage.report.md`，**貼上真實的指令輸出**與手動驗收勾選結果。
