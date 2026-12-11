# T17 — `components/SessionList.tsx`

- 里程碑：M1
- 相依：T14、T16
- 預估規模：小（約 40 行）

## 目標
左欄元件：標題列（含數量）、可用的搜尋框、依 store 資料渲染 SessionCard 清單、載入中／無結果狀態。

## 檔案
- 建立：`src/components/SessionList.tsx`
- 不可修改：其他所有檔案

## 規格
```tsx
import type React from 'react';
import { useMemo } from 'react';
import { filterSessions, useAppStore } from '../state/store';
import { SessionCard } from './SessionCard';

/** 具名匯出。回傳整個左欄 <aside>（取代 T05 App.tsx 裡的 <aside>）。 */
export function SessionList(): React.JSX.Element;
```

行為：
- 從 store 各自用 selector 取：`snapshot`、`search`、`setSearch`（三個獨立的 `useAppStore((s) => s.x)`，不要一次取整個 store）。
- `visible = useMemo(() => (snapshot ? filterSessions(snapshot.sessions, search) : []), [snapshot, search])`
- 標題列右邊顯示 `visible.length`。
- 搜尋框：`value={search}`、`onChange={(e) => setSearch(e.target.value)}`、`spellCheck={false}`，**不再是 disabled**。
- `snapshot === null` → 清單裡只放一個 `<li className="font-mono text-meta uppercase">Loading…</li>`
- 有 snapshot 但 `visible.length === 0` → `<li className="font-mono text-meta uppercase">No match</li>`
- 否則 `visible.map((s) => <SessionCard key={s.id} session={s} />)`（key 用 `s.id`）

外層結構與 class 照 T05 的 `<aside>`：
```tsx
<aside className="flex flex-col min-h-0 bg-ground grain border-r-2 border-ink">
  <div className="px-4 h-10 flex items-center justify-between border-b-2 border-ink font-mono text-meta uppercase">
    <span>01 · Sessions</span>
    <span>{visible.length}</span>
  </div>
  <div className="p-4">
    <input className="brut-input w-full" placeholder="搜尋 App…" ... />
  </div>
  <ul className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 flex flex-col gap-3">
    ...
  </ul>
</aside>
```

## 不要做
- 不要自己寫過濾邏輯，一律用 `filterSessions`。
- 不要呼叫 `api.ts`。
- 不要 default export。

## 驗收
```bash
pnpm typecheck
```

## 完成後
寫 `tasks/T17-session-list.report.md`，**貼上真實的指令輸出**。
