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
