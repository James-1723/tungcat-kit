# T35 — 餵食對話框 `FeedFlow.tsx` + 底欄顯示回收量

- 里程碑：M3
- 相依：T27、T28、T30（T30 也改 `App.tsx`，要在它之後做）
- 預估規模：小（元件約 50 行 + App 約 10 行）

## 目標
依 `store.feed` 顯示對話框：
- `confirm`：「讓貓吃掉『Chrome』（14 個行程，1.8 GB）？未儲存的資料可能遺失」→ 取消 / 吃掉
- `askForceKill`：「『Spotify』有 1 個行程在 3 秒後仍未結束。要強制結束嗎？」→ 保留 / 強制結束
- `terminating`：不顯示對話框（貓在吃）

並在底欄顯示「本次已回收」的量與最新一筆事件紀錄（M4 的 T38 會換成完整的 BottomBar / EventLog）。

## 檔案
- 建立：`src/components/FeedFlow.tsx`
- 修改：`src/App.tsx`
- 不可修改：其他所有檔案

## 規格

### `src/components/FeedFlow.tsx`（照抄）
```tsx
import type React from 'react';
import { useAppStore } from '../state/store';
import { cancelFeed, confirmFeed, confirmForceKill, declineForceKill } from '../state/feed';
import { formatBytes } from '../lib/format';
import { TERM_GRACE_MS } from '../types/ipc';
import { ConfirmDialog } from './ConfirmDialog';

/** 具名匯出。依 store.feed 顯示確認框；其他階段回傳 null。 */
export function FeedFlow(): React.JSX.Element | null {
  const feed = useAppStore((s) => s.feed);
  if (feed === null) return null;
  const { session } = feed;

  if (feed.phase === 'confirm') {
    return (
      <ConfirmDialog
        title="餵貓"
        message={`讓貓吃掉「${session.name}」（${session.processCount} 個行程，${formatBytes(session.memoryBytes)}）？`}
        detail="未儲存的資料可能遺失"
        confirmLabel="吃掉"
        cancelLabel="取消"
        onConfirm={() => void confirmFeed()}
        onCancel={cancelFeed}
      />
    );
  }

  if (feed.phase === 'askForceKill') {
    return (
      <ConfirmDialog
        title="還沒吃完"
        message={`「${session.name}」有 ${feed.survivorPids.length} 個行程在 ${TERM_GRACE_MS / 1000} 秒後仍未結束。要強制結束嗎？`}
        detail="強制結束不會讓 App 儲存資料"
        confirmLabel="強制結束"
        cancelLabel="保留"
        onConfirm={() => void confirmForceKill()}
        onCancel={declineForceKill}
      />
    );
  }

  return null;
}
```

### `src/App.tsx`
1. import 區加：
```tsx
import { FeedFlow } from './components/FeedFlow';
import { useAppStore } from './state/store';
import { formatBytes } from './lib/format';
```
2. `useSnapshotListener();` 的下一行加：
```tsx
  const reclaimedBytes = useAppStore((s) => s.reclaimedBytes);
  const lastLog = useAppStore((s) => s.log[0]);
```
3. 底欄的這兩行：
```tsx
        <span className="font-display text-figure whitespace-nowrap">0.0 MB</span>
        <span className="ml-auto font-mono text-meta uppercase text-ink-soft">Log · 事件紀錄會出現在這裡</span>
```
換成：
```tsx
        <span className="font-display text-figure whitespace-nowrap">
          {reclaimedBytes > 0 ? formatBytes(reclaimedBytes) : '0.0 MB'}
        </span>
        <span className="ml-auto font-mono text-meta uppercase text-ink-soft truncate">
          {lastLog ? lastLog.text : 'Log · 事件紀錄會出現在這裡'}
        </span>
```
4. 在 `<DragGhost />`（T30 加的）下一行加：
```tsx
      <FeedFlow />
```

## 不要做
- 不要在元件裡呼叫 `api.ts`；一律呼叫 `state/feed.ts` 的函式。
- 不要改 `ConfirmDialog.tsx`、`feed.ts`、`store.ts`。
- 不要做 BottomBar / EventLog 元件（M4）。

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev`，瀏覽器假資料，視窗約 1200×780）：
- [ ] 把 Notion 拖到貓身上放開 → 出現「餵貓」對話框，focus 在「取消」（有黑色外框）。
- [ ] 按 Esc → 對話框關閉，貓回到待機。再拖一次，按 Enter → 也是取消（不會吃掉）。
- [ ] 再拖一次，按「吃掉」→ 對話框消失；約 1 秒後 Notion 從清單消失，底欄顯示回收量與「吃掉 Notion，回收 …」。
- [ ] 拖 Spotify → 吃掉 → 出現「還沒吃完」對話框 → 強制結束 → Spotify 消失，回收量累加。
- [ ] 拖 node → 吃掉 → 底欄顯示「node 已經不在了」，node 仍在清單上。

（貓吃東西、吐方塊、問號的動畫是 T36 的事，這裡只看對話框與底欄。）

## 完成後
寫 `tasks/T35-feed-flow-ui.report.md`，**貼上真實的指令輸出**與手動勾選結果。
