import type { Frame } from '../sprites/catA';

/** drawFrame 只用到 ctx 的這兩個成員；測試時可以傳假物件。 */
export type PixelContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'>;

/**
 * 把一格像素畫到 ctx。(x, y) 是左上角（CSS 像素），px 是每個貓像素的邊長（整數）。
 * - '.' 是透明，略過。
 * - 不在 palette 裡的字元也略過（不要丟錯）。
 * - 同一列「連續相同字元」合併成一次 fillRect（寬度 = 連續個數 × px），減少呼叫次數。
 */
export function drawFrame(
  ctx: PixelContext,
  frame: Frame,
  palette: Readonly<Record<string, string>>,
  x: number,
  y: number,
  px: number,
): void {
  for (let row = 0; row < frame.length; row++) {
    const line = frame[row] ?? '';
    let col = 0;
    while (col < line.length) {
      const ch = line[col] ?? '.';
      let end = col + 1;
      while (end < line.length && line[end] === ch) end++;
      const color = ch === '.' ? undefined : palette[ch];
      if (color !== undefined) {
        ctx.fillStyle = color;
        ctx.fillRect(x + col * px, y + row * px, (end - col) * px, px);
      }
      col = end;
    }
  }
}
