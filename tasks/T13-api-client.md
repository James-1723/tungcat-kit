# T13 — 前端 IPC 包裝 `lib/api.ts` + 瀏覽器用假資料 `lib/mockSnapshot.ts`

- 里程碑：M1
- 相依：T01 ✅（可與 Rust 任務 T06–T12 平行）
- 預估規模：小（約 100 行，一半是假資料）

## 目標
1. 提供型別安全的 `invoke` / `listen` 包裝，元件不直接碰 `@tauri-apps/api`。
2. 在一般瀏覽器（`pnpm dev` 開 http://localhost:1420，不在 Tauri 裡）時改用假資料，方便不跑 Rust 也能做 UI。

## 檔案
- 建立：`src/lib/api.ts`
- 建立：`src/lib/mockSnapshot.ts`
- 不可修改：其他所有檔案（尤其 `src/types/ipc.ts`）

## 規格

### `src/lib/api.ts`（照抄，Planner 已驗證可通過 tsc strict）
```ts
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  COMMANDS,
  EVENTS,
  POLL_INTERVAL_DEFAULT_MS,
  type CommandArgs,
  type CommandResults,
  type MemorySnapshot,
} from '../types/ipc';
import { mockSnapshot } from './mockSnapshot';

/** 是否跑在 Tauri webview 裡（false = 一般瀏覽器，用假資料）。 */
export function inTauri(): boolean {
  return isTauri();
}

/** 型別安全的 invoke：參數與回傳型別由 CommandArgs / CommandResults 決定。 */
export function call<K extends keyof CommandArgs>(
  cmd: K,
  args: CommandArgs[K],
): Promise<CommandResults[K]> {
  return invoke<CommandResults[K]>(cmd, args);
}

export function getSnapshot(): Promise<MemorySnapshot> {
  if (!inTauri()) return Promise.resolve(mockSnapshot(Date.now()));
  return call(COMMANDS.getSnapshot, {});
}

export function setPollInterval(intervalMs: number): Promise<number> {
  if (!inTauri()) return Promise.resolve(intervalMs);
  return call(COMMANDS.setPollInterval, { intervalMs });
}

/** 訂閱後端每次輪詢的 snapshot。回傳取消訂閱的函式（Promise）。 */
export function onSnapshot(handler: (snapshot: MemorySnapshot) => void): Promise<UnlistenFn> {
  if (!inTauri()) {
    const id = window.setInterval(() => handler(mockSnapshot(Date.now())), POLL_INTERVAL_DEFAULT_MS);
    return Promise.resolve(() => window.clearInterval(id));
  }
  return listen<MemorySnapshot>(EVENTS.snapshot, (event) => handler(event.payload));
}
```

### `src/lib/mockSnapshot.ts`
```ts
import type { MemorySnapshot, Session } from '../types/ipc';

/**
 * 產生一份假的 MemorySnapshot。
 * - 記憶體數值乘上 wobble = 1 + 0.03 * Math.sin(nowMs / 4000)，讓畫面每 2 秒有些微變動。
 * - sessions 依 memoryBytes 由大到小排序。
 * - pids：每個 session 從自己的 pidStart 起連續 processCount 個。
 */
export function mockSnapshot(nowMs: number): MemorySnapshot;
```
假資料內容（`MB = 1024 * 1024`、`GB = 1024 * MB`），用一個 `const BASE` 陣列宣告：

| id | name | bundleId | bundlePath | memory | procs | lock | pidStart |
|---|---|---|---|---|---|---|---|
| `com.google.Chrome` | Google Chrome | 同 id | `/Applications/Google Chrome.app` | 1.8 GB | 14 | null | 1000 |
| `com.tinyspeck.slackmacgap` | Slack | 同 id | `/Applications/Slack.app` | 612 MB | 5 | null | 2000 |
| `com.apple.WindowServer` | WindowServer | null | null | 402 MB | 1 | `'systemProcess'` | 300 |
| `notion.id` | Notion | 同 id | `/Applications/Notion.app` | 388 MB | 6 | null | 3000 |
| `com.microsoft.VSCode` | Visual Studio Code | 同 id | `/Applications/Visual Studio Code.app` | 356 MB | 9 | null | 4000 |
| `com.spotify.client` | Spotify | 同 id | `/Applications/Spotify.app` | 280 MB | 4 | null | 6000 |
| `exe:/usr/local/bin/node` | node | null | null | 210 MB | 3 | null | 5000 |
| `com.apple.finder` | Finder | 同 id | `/System/Library/CoreServices/Finder.app` | 140 MB | 1 | `'systemProcess'` | 600 |
| `app.tungcat.desktop` | TungCat | 同 id | null | 96 MB | 1 | `'selfApp'` | 9000 |
| `exe:/usr/sbin/mDNSResponder` | mDNSResponder | null | null | 12 MB | 1 | `'rootOwned'` | 700 |

stats：`totalBytes = 16 GB`、`appBytes = round(7.2 GB × wobble)`、`wiredBytes = 3.1 GB`、`compressedBytes = 1.4 GB`、`usedBytes = app + wired + compressed`、`swapUsedBytes = 0.5 GB`、`pressure = 'normal'`。`takenAtMs = nowMs`。

型別提示：BASE 的型別可寫 `ReadonlyArray<Omit<Session, 'pids'> & { pidStart: number }>`，map 時用 `({ pidStart, ...s }) => ({ ...s, ... })` 拿掉 pidStart。

## 不要做
- 只用 `pnpm`；不要執行 `npm` / `npx`。
- 不要新增依賴。
- 元件與 hook 之外的檔案不要 import `@tauri-apps/api`（只有 `api.ts` 可以）。
- 不要在 `api.ts` 加任何輪詢（`setInterval` 只用在瀏覽器假資料分支）。

## 驗收
```bash
pnpm typecheck
pnpm test
```

## 完成後
寫 `tasks/T13-api-client.report.md`，**貼上真實的指令輸出**。
