# T24 — 命中判定 `lib/hitTest.ts`

- 里程碑：M3
- 相依：無
- 預估規模：極小（實作約 35 行 + 測試約 30 行）
- 可與 T26、T28、T32 平行。

## 目標
兩個純函式：點是否在矩形內；以及「貓身在視窗中的矩形」（拖放判定用）。

## 檔案
- 建立：`src/lib/hitTest.ts`
- 建立：`src/lib/hitTest.test.ts`
- 不可修改：其他所有檔案

## 規格（`src/lib/hitTest.ts`，照抄）
```ts
/** 視窗座標（CSS 像素，同 PointerEvent.clientX/Y）的矩形。 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** (px, py) 是否在 r 裡。左、上邊界算在內；右、下邊界不算（x + w、y + h 不算）。 */
export function pointInRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}

/** 貓的可見範圍（sprite 格子座標）：欄 6–27、列 3–18。 */
export const CAT_BODY = { col: 6, row: 3, cols: 22, rows: 16 } as const;

/**
 * 貓身在視窗座標中的矩形（拖放判定用）。
 * canvasLeft / canvasTop = canvas.getBoundingClientRect() 的 left / top；
 * x、y、scale 來自 catLayout()（canvas 內的 CSS 像素座標）。
 */
export function catHitRect(
  canvasLeft: number,
  canvasTop: number,
  layout: { x: number; y: number; scale: number },
): Rect {
  const { x, y, scale } = layout;
  return {
    x: canvasLeft + x + CAT_BODY.col * scale,
    y: canvasTop + y + CAT_BODY.row * scale,
    w: CAT_BODY.cols * scale,
    h: CAT_BODY.rows * scale,
  };
}
```

背景（不用實作）：貓的 sprite 是 28×20 格，可見像素在欄 6–27、列 3–18；`catLayout()` 給的 `x`、`y` 是 sprite 左上角在 canvas 裡的 CSS 像素，`scale` 是每格幾像素。

## 測試（`src/lib/hitTest.test.ts`，照抄）
```ts
import { describe, it, expect } from 'vitest';
import { pointInRect, catHitRect } from './hitTest';

describe('pointInRect', () => {
  const r = { x: 10, y: 20, w: 100, h: 50 };
  it('內部與左上邊界算在內', () => {
    expect(pointInRect(50, 40, r)).toBe(true);
    expect(pointInRect(10, 20, r)).toBe(true);
    expect(pointInRect(109, 69, r)).toBe(true);
  });
  it('右下邊界與外部不算', () => {
    expect(pointInRect(110, 40, r)).toBe(false);
    expect(pointInRect(50, 70, r)).toBe(false);
    expect(pointInRect(9, 40, r)).toBe(false);
    expect(pointInRect(50, 19, r)).toBe(false);
  });
});

describe('catHitRect', () => {
  it('加上 canvas 位移與可見範圍', () => {
    expect(catHitRect(320, 64, { x: 272, y: 331, scale: 12 })).toEqual({
      x: 320 + 272 + 6 * 12,
      y: 64 + 331 + 3 * 12,
      w: 22 * 12,
      h: 16 * 12,
    });
  });
});
```

## 不要做
- 不要 import React、不要碰 DOM（`getBoundingClientRect` 由呼叫端做）。
- 不要 import `catA.ts` 或 `layout.ts`。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/lib/hitTest.test.ts
```

## 完成後
寫 `tasks/T24-hit-test.report.md`，**貼上真實的指令輸出**。
