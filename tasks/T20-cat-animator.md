# T20 — 動畫狀態機 `cat/CatAnimator.ts`

- 里程碑：M2
- 相依：P07 ✅
- 預估規模：小（實作約 85 行 + 測試約 60 行）
- 可與 T19、T22 平行。

## 目標
一個不碰 DOM、不用計時器的動畫播放器：呼叫端每幀傳入經過的毫秒數，它決定現在該顯示哪一格。

## 檔案
- 建立：`src/cat/CatAnimator.ts`
- 建立：`src/cat/CatAnimator.test.ts`
- 不可修改：其他所有檔案

## 規格
```ts
import { CAT_A_ANIMATIONS, type ActionId, type Animation, type Frame } from '../sprites/catA';

export interface PlayOptions {
  loop?: boolean;                        // 預設 false
  onFrame?: (index: number) => void;     // 每次「換到新的一格」時呼叫（含 play 當下的 0）
  onEnd?: () => void;                    // 非循環動畫播完時呼叫一次
}

export class CatAnimator {
  constructor(animations?: Readonly<Record<ActionId, Animation>>); // 預設 CAT_A_ANIMATIONS
  get action(): ActionId;        // 初始 'idle'
  get frameIndex(): number;      // 初始 0
  get isHeld(): boolean;
  get isFinished(): boolean;

  /** 從第 0 格開始播放 action；會取消先前的 hold / 回呼。play 當下就呼叫 onFrame(0)。 */
  play(action: ActionId, opts?: PlayOptions): void;

  /** 停在某一格不動（拖曳 hover 時用 hold('eat', 1)）。index 夾在 [0, 最後一格]。清掉回呼。 */
  hold(action: ActionId, index: number): void;

  /** 前進 dtMs 毫秒。dtMs <= 0、hold 中、已結束時什麼都不做。 */
  update(dtMs: number): void;

  /** 目前這一格。 */
  currentFrame(): Frame;
}
```

私有欄位：`animations`、`current`、`index`、`elapsed`、`loop`、`held`、`finished`、`onFrame`、`onEnd`、`generation`（每次 play / hold 都 `+1`）。

`update` **照抄**這段（重點：一次 dt 可能跨好幾格；`onEnd` / `onFrame` 裡可能又呼叫 `play`，所以用 `generation` 偵測並立刻停止）：
```ts
update(dtMs: number): void {
  if (this.held || this.finished || dtMs <= 0) return;
  const gen = this.generation;
  const { durations } = this.animations[this.current];
  this.elapsed += dtMs;
  while (this.elapsed >= (durations[this.index] ?? Infinity)) {
    this.elapsed -= durations[this.index] ?? 0;
    if (this.index + 1 < durations.length) {
      this.index++;
    } else if (this.loop) {
      this.index = 0;
    } else {
      this.finished = true;   // 停在最後一格
      this.elapsed = 0;
      this.onEnd?.();
      return;
    }
    this.onFrame?.(this.index);
    if (gen !== this.generation) return;
  }
}
```
`currentFrame()`：取 `this.animations[this.current].frames[this.index]`；若是 `undefined` 就 `throw new Error(...)`（不會發生，但避免 `!`）。

### 測試 `src/cat/CatAnimator.test.ts`
`const idleD = CAT_A_ANIMATIONS.idle.durations;`（idle = 650, 480, 480, 170, 520, 480）
1. 新建後 `action === 'idle'`、`frameIndex === 0`、`currentFrame()` `toBe` `CAT_A_ANIMATIONS.idle.frames[0]`。
2. `play('idle', { loop: true })`；`update(idleD[0]! - 1)` → 還在 0；再 `update(1)` → 1。
3. 一次跨多格：`update(idleD[0]! + idleD[1]! + 5)` → 2。
4. 循環：`update(全部 durations 加總)` → 回到 0，`isFinished === false`。
5. 非循環：`play('eat', { onEnd })`（`onEnd = vi.fn()`），`update(100000)` → `onEnd` 被呼叫 **1 次**、`frameIndex === 5`、`isFinished === true`；再 `update(1000)` → 仍然只呼叫 1 次。
6. onFrame 順序：`play('vomit', { onFrame: i => seen.push(i) })`、`update(100000)` → `seen` 等於 `[0,1,2,3,4,5,6,7,8]`。
7. onEnd 裡接著播：`play('lick', { onEnd: () => a.play('idle', { loop: true }) })`、`update(100000)` → `action === 'idle'`、`frameIndex === 0`。
8. hold：`hold('eat', 1)` 後 `update(100000)` → 仍是 `eat` / 1、`isHeld === true`；`hold('eat', 99)` → `frameIndex === 5`。
9. `update(-50)`、`update(0)` 不前進。

## 不要做
- 不要用 `setTimeout` / `setInterval` / `requestAnimationFrame` / `Date.now()`。
- 不要 import React 或碰 DOM。
- 不要改 `catA.ts`。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/cat/CatAnimator.test.ts
```

## 完成後
寫 `tasks/T20-cat-animator.report.md`，**貼上真實的指令輸出**。
