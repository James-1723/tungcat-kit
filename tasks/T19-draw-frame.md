# T19 — 像素繪製 `cat/drawFrame.ts`

- 里程碑：M2
- 相依：P07 ✅（`src/sprites/catA.ts` 已由 Planner 放好）
- 預估規模：小（實作約 30 行 + 測試約 40 行）
- 可與 T20、T22 平行。

## 目標
寫一個純函式，把 Cat A 的一格（字串陣列）畫到 canvas context 上。

## 檔案
- 建立：`src/cat/drawFrame.ts`
- 建立：`src/cat/drawFrame.test.ts`
- 不可修改：其他所有檔案（**尤其 `src/sprites/catA.ts`，一個字元都不能動**）

## 規格
```ts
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
): void;
```

演算法（照這個寫）：
```ts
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
```
（`?? '.'` / `?? ''` 只是防禦性寫法，照抄保留。）

### 測試 `src/cat/drawFrame.test.ts`
假 ctx（記錄每次 fillRect 當下的 fillStyle）：
```ts
function fakeCtx() {
  const calls: Array<[string, number, number, number, number]> = [];
  const ctx = {
    fillStyle: '' as PixelContext['fillStyle'],
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push([String(this.fillStyle), x, y, w, h]);
    },
  };
  return { ctx, calls };
}
```
案例：
1. `drawFrame(ctx, ['.KK.', 'W..W'], { K: '#111', W: '#fff' }, 10, 20, 3)` 的 calls **完全等於**
   `[['#111', 13, 20, 6, 3], ['#fff', 10, 23, 3, 3], ['#fff', 19, 23, 3, 3]]`
2. 不認得的字元：`drawFrame(ctx, ['Z'], {}, 0, 0, 1)` → calls 是空陣列。
3. 真資料：對 `CAT_A_ANIMATIONS.idle.frames[0]`、`CAT_A_PALETTE`、px = 1 畫一次：
   - 所有 call 的 `w × h` 加總 = 該格非 `.` 字元總數（`frame.join('').replace(/\./g, '').length`）
   - call 次數 < 非 `.` 字元總數（證明有合併）
   - 取 frame 時用 `CAT_A_ANIMATIONS.idle.frames[0]!`

## 不要做
- 不要改 `src/sprites/catA.ts`、不要複製它的內容到別的檔案。
- 不要在這裡呼叫 `getContext`、不要碰 DOM。
- 不要設定 `imageSmoothingEnabled`（那是 T23 的事）。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/cat/drawFrame.test.ts
```

## 完成後
寫 `tasks/T19-draw-frame.report.md`，**貼上真實的指令輸出**。
