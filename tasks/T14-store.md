# T14 — Zustand store `state/store.ts`

- 里程碑：M1
- 相依：T13（測試會用到 `mockSnapshot`）
- 預估規模：小（實作約 30 行 + 測試約 50 行）

## 目標
建立全 App 唯一的狀態 store（目前只放 snapshot 與搜尋字串），以及清單用的過濾函式。

## 檔案
- 修改：`package.json`、`pnpm-lock.yaml`（**只能透過下面這個指令**，不要手改）
- 建立：`src/state/store.ts`
- 建立：`src/state/store.test.ts`
- 不可修改：其他所有檔案

## 規格

### 1. 加依賴（精確版本）
```bash
pnpm add zustand@5.1.0 --save-exact
```

### 2. `src/state/store.ts`
```ts
import { create } from 'zustand';
import type { MemorySnapshot, Session } from '../types/ipc';

/** 鎖住且小於這個大小的 session，在沒有搜尋時不顯示（避免清單出現幾百個系統小行程）。 */
export const LOCKED_MIN_BYTES = 100 * 1024 * 1024;

export interface AppStore {
  snapshot: MemorySnapshot | null;
  search: string;
  setSnapshot: (snapshot: MemorySnapshot) => void;
  setSearch: (search: string) => void;
}

// zustand 5 的 TS 寫法：create<T>()(...)（注意有兩組括號）
export const useAppStore = create<AppStore>()((set) => ({
  snapshot: null,
  search: '',
  setSnapshot: (snapshot) => set({ snapshot }),
  setSearch: (search) => set({ search }),
}));

/**
 * 清單要顯示的 sessions，保持輸入順序（已依記憶體排序）。
 * - query 先 trim、轉小寫。
 * - query 為空：保留 `lock === null` 的，以及 `memoryBytes >= LOCKED_MIN_BYTES` 的鎖住 session。
 * - query 不為空：name 或 bundleId（可能是 null）包含 query（不分大小寫）就保留，鎖住與否都顯示。
 * - 回傳新陣列，不改動輸入。
 */
export function filterSessions(sessions: readonly Session[], query: string): Session[];
```

> 為什麼要隱藏小的鎖住 session：實測本機有 553 個 session，其中 491 個是鎖住的系統小行程，全部列出會讓清單無法使用。

### 3. `src/state/store.test.ts`
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore, filterSessions, LOCKED_MIN_BYTES } from './store';
import { mockSnapshot } from '../lib/mockSnapshot';
```
每個測試前重設：`beforeEach(() => useAppStore.setState({ snapshot: null, search: '' }));`

至少這些案例：
- 初始 `snapshot === null`、`search === ''`。
- `getState().setSnapshot(s)` 後 `getState().snapshot` 就是 `s`（`toBe`）。
- `setSearch('abc')` 後 `search === 'abc'`。
- `filterSessions(mock, '')`：包含 `Google Chrome`、`WindowServer`（鎖住但 ≥ 100 MB）；**不**包含 `mDNSResponder`（鎖住且 12 MB）、**不**包含 `TungCat`（鎖住且 96 MB）。
- `filterSessions(mock, 'mdns')` 長度 1（搜尋時鎖住的小行程也會出現）。
- `filterSessions(mock, '  GOOGLE ')` 長度 1（trim + 不分大小寫）。
- `filterSessions(mock, 'tinyspeck')` 找到 Slack（比對 bundleId）。
- `filterSessions(mock, 'zzz')` 長度 0。
- 不改動輸入：呼叫前後 `mock.length` 相同。
- 用 `LOCKED_MIN_BYTES` 本身做一個邊界案例：一個 `lock: 'rootOwned'`、`memoryBytes: LOCKED_MIN_BYTES` 的 session 在空查詢時要被保留。

（`mock` = `mockSnapshot(0).sessions`）

## 不要做
- 不要用 `npm install`；不要加 `immer` 或其他 middleware。
- 不要在 store 裡呼叫 `api.ts`（資料由 T15 的 hook 寫入）。
- 不要用 React Context。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/state/store.test.ts
grep '"zustand": "5.1.0"' package.json
```

## 完成後
寫 `tasks/T14-store.report.md`，**貼上真實的指令輸出**。
