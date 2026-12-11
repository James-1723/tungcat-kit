# T21 — 待機插播排程 `cat/idleScheduler.ts`

- 里程碑：M2
- 相依：T20
- 預估規模：極小（實作約 25 行 + 測試約 30 行）

## 目標
待機時每 6–15 秒（均勻隨機）決定插播一次 `lick` 或 `stretch`。純邏輯，亂數可注入以便測試。

## 檔案
- 建立：`src/cat/idleScheduler.ts`
- 建立：`src/cat/idleScheduler.test.ts`
- 不可修改：其他所有檔案

## 規格
```ts
import type { ActionId } from '../sprites/catA';

export interface IdleSchedulerOptions {
  random?: () => number;  // 回傳 [0, 1)，預設 Math.random
  minMs?: number;         // 預設 6000
  maxMs?: number;         // 預設 15000
}

export interface IdleScheduler {
  /** 經過 dtMs。時間到時回傳要插播的動作並重新抽下一次間隔；否則回傳 null。dtMs <= 0 回傳 null。 */
  update(dtMs: number): ActionId | null;
  /** 重新抽一次間隔（從插播回到 idle 時不用呼叫；被 hover 打斷回 idle 時呼叫）。 */
  reset(): void;
  /** 距離下次插播還剩幾毫秒（給測試看）。 */
  readonly remainingMs: number;
}

export function createIdleScheduler(opts?: IdleSchedulerOptions): IdleScheduler;
```
規則：
- 間隔 = `minMs + random() * (maxMs - minMs)`；建立時就抽第一次。
- `update`：`remaining -= dtMs`；`remaining > 0` 回傳 `null`；否則先決定動作 `random() < 0.5 ? 'lick' : 'stretch'`，**再**重新抽間隔，回傳動作。
  （呼叫亂數的順序會影響測試，照這個順序。）
- 用 closure 實作，`remainingMs` 用 getter：`get remainingMs() { return remaining; }`。

### 測試
1. `random: () => 0`：`update(5999)` → `null`；`update(1)` → `'lick'`。
2. `random: () => 0.99`：`update(14000)` → `null`；`update(1000)` → `'stretch'`。
3. 預設參數下 `remainingMs` 介於 6000 與 15000（含）。
4. `reset`：`random: () => 0`，`update(5000)` 後 `reset()`，再 `update(5999)` → `null`。
5. `update(0)`、`update(-10)` → `null`，`remainingMs` 不變。

## 不要做
- 不要用計時器；不要直接操作 CatAnimator（接線是 T23 的事）。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/cat/idleScheduler.test.ts
```

## 完成後
寫 `tasks/T21-idle-scheduler.report.md`，**貼上真實的指令輸出**。
