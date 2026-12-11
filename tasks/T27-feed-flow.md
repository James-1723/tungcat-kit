# T27 — 餵食流程 `state/feed.ts`

- 里程碑：M3
- 相依：T25、T26
- 預估規模：中小（實作約 110 行 + 測試約 150 行）

## 目標
把「確認 → SIGTERM → （有倖存者就問）→ SIGKILL → 收尾」的流程寫成幾個函式，直接讀寫 store。元件（T35 的 `FeedFlow.tsx`）只負責顯示對話框並呼叫這些函式。後端呼叫可注入，方便測試。

流程：
```
feed = confirm ──取消──► cancelFeed()：feed = null、cueCat('idle')
   │
   └─吃掉─► confirmFeed()：feed = terminating、cueCat('eat')、await api.terminate(session)
              ├ survivorPids 空 ─► finish(freedBytes)
              ├ survivorPids 有 ─► feed = askForceKill
              │     ├─強制結束─► confirmForceKill()：await api.forceKill(session, survivorPids) ─► finish(合計)
              │     └─保留────► declineForceKill() ─► finish(已回收的)
              └ 丟錯誤 ─► fail()：pushLog(error)、cueCat('confused')、feed = null

finish(bytes)：bytes > 0 → addReclaimed、pushLog(ok)、cueCat('vomit', bytes)
               bytes = 0 → pushLog(info)、cueCat('confused')
               最後一定 feed = null
```

## 檔案
- 建立：`src/state/feed.ts`
- 建立：`src/state/feed.test.ts`
- 不可修改：其他所有檔案

## 規格（`src/state/feed.ts`，照抄）
```ts
import type { Session, TerminateResult } from '../types/ipc';
import { IPC_ERRORS } from '../types/ipc';
import { forceKillSession, terminateSession } from '../lib/api';
import { formatBytes } from '../lib/format';
import { useAppStore } from './store';

/** 可替換的後端呼叫（測試時傳假的）。 */
export interface FeedApi {
  terminate: (session: Session) => Promise<TerminateResult>;
  forceKill: (session: Session, pids: number[]) => Promise<TerminateResult>;
}

export const defaultFeedApi: FeedApi = {
  terminate: terminateSession,
  forceKill: forceKillSession,
};

const st = () => useAppStore.getState();

/** 把後端錯誤字串轉成給人看的句子。 */
export function feedErrorText(name: string, err: unknown): string {
  const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  if (msg.startsWith(IPC_ERRORS.sessionLocked)) return `${name} 受到保護，貓不吃`;
  if (msg.startsWith(IPC_ERRORS.sessionNotFound) || msg.startsWith(IPC_ERRORS.noMatchingPids)) {
    return `${name} 已經不在了`;
  }
  return `吃 ${name} 失敗：${msg}`;
}

/** 收尾：有回收就吐方塊，沒有就困惑。一定會把 feed 設回 null。 */
function finish(session: Session, freedBytes: number): void {
  const s = st();
  if (freedBytes > 0) {
    s.addReclaimed(freedBytes);
    s.pushLog(`吃掉 ${session.name}，回收 ${formatBytes(freedBytes)}`, 'ok');
    s.cueCat('vomit', freedBytes);
  } else {
    s.pushLog(`${session.name} 沒有被吃掉`, 'info');
    s.cueCat('confused');
  }
  s.setFeed(null);
}

function fail(session: Session, err: unknown): void {
  const s = st();
  s.pushLog(feedErrorText(session.name, err), 'error');
  s.cueCat('confused');
  s.setFeed(null);
}

/** 確認框按「取消」。 */
export function cancelFeed(): void {
  if (st().feed?.phase !== 'confirm') return;
  st().setFeed(null);
  st().cueCat('idle');
}

/** 確認框按「吃掉」：SIGTERM → 全部結束就收尾，有倖存者就問要不要強制。 */
export async function confirmFeed(api: FeedApi = defaultFeedApi): Promise<void> {
  const feed = st().feed;
  if (feed?.phase !== 'confirm') return;
  const { session } = feed;
  st().setFeed({ phase: 'terminating', session });
  st().cueCat('eat');
  try {
    const r = await api.terminate(session);
    if (r.survivorPids.length > 0) {
      st().setFeed({
        phase: 'askForceKill',
        session,
        survivorPids: r.survivorPids,
        freedSoFar: r.freedBytes,
      });
      return;
    }
    finish(session, r.freedBytes);
  } catch (err) {
    fail(session, err);
  }
}

/** 強制結束框按「強制結束」：SIGKILL 倖存者，然後收尾。 */
export async function confirmForceKill(api: FeedApi = defaultFeedApi): Promise<void> {
  const feed = st().feed;
  if (feed?.phase !== 'askForceKill') return;
  const { session, survivorPids, freedSoFar } = feed;
  st().setFeed({ phase: 'terminating', session });
  try {
    const r = await api.forceKill(session, survivorPids);
    if (r.survivorPids.length > 0) {
      st().pushLog(`${session.name} 還有 ${r.survivorPids.length} 個行程沒結束`, 'error');
    }
    finish(session, freedSoFar + r.freedBytes);
  } catch (err) {
    fail(session, err);
  }
}

/** 強制結束框按「保留」：不強制，以目前已回收的量收尾。 */
export function declineForceKill(): void {
  const feed = st().feed;
  if (feed?.phase !== 'askForceKill') return;
  st().pushLog(`保留 ${feed.session.name} 的 ${feed.survivorPids.length} 個行程`, 'info');
  finish(feed.session, feed.freedSoFar);
}
```

## 測試（`src/state/feed.test.ts`，照抄）
```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Session, TerminateResult } from '../types/ipc';
import { useAppStore } from './store';
import {
  cancelFeed,
  confirmFeed,
  confirmForceKill,
  declineForceKill,
  feedErrorText,
  type FeedApi,
} from './feed';

const MB = 1024 * 1024;
const session: Session = {
  id: 'com.foo',
  name: 'Foo',
  bundleId: 'com.foo',
  bundlePath: '/Applications/Foo.app',
  memoryBytes: 300 * MB,
  processCount: 3,
  pids: [10, 11, 12],
  lock: null,
};
const st = () => useAppStore.getState();

function result(exited: number[], survivors: number[], freed: number): TerminateResult {
  return {
    sessionId: 'com.foo',
    signal: 'term',
    exitedPids: exited,
    survivorPids: survivors,
    skippedPids: [],
    freedBytes: freed,
  };
}

function api(term: () => Promise<TerminateResult>, kill?: () => Promise<TerminateResult>): FeedApi {
  return {
    terminate: vi.fn(term),
    forceKill: vi.fn(kill ?? (() => Promise.reject('should not be called'))),
  };
}

beforeEach(() =>
  useAppStore.setState({
    drag: null,
    feed: { phase: 'confirm', session },
    catCue: { kind: 'hover', seq: 0, freedBytes: 0 },
    reclaimedBytes: 0,
    log: [],
  }),
);

describe('feed flow', () => {
  it('cancelFeed：feed 清空、貓回 idle', () => {
    cancelFeed();
    expect(st().feed).toBeNull();
    expect(st().catCue.kind).toBe('idle');
  });

  it('全部結束：vomit、累計回收、寫 ok log', async () => {
    const a = api(() => Promise.resolve(result([10, 11, 12], [], 300 * MB)));
    const p = confirmFeed(a);
    expect(st().feed?.phase).toBe('terminating');
    expect(st().catCue.kind).toBe('eat');
    await p;
    expect(a.terminate).toHaveBeenCalledWith(session);
    expect(st().feed).toBeNull();
    expect(st().catCue).toMatchObject({ kind: 'vomit', freedBytes: 300 * MB });
    expect(st().reclaimedBytes).toBe(300 * MB);
    expect(st().log[0]).toMatchObject({ kind: 'ok', text: '吃掉 Foo，回收 300.0 MB' });
  });

  it('有倖存者 → askForceKill；確認後 SIGKILL 倖存者並合計回收量', async () => {
    const a = api(
      () => Promise.resolve(result([10, 11], [12], 200 * MB)),
      () => Promise.resolve(result([12], [], 100 * MB)),
    );
    await confirmFeed(a);
    expect(st().feed).toEqual({ phase: 'askForceKill', session, survivorPids: [12], freedSoFar: 200 * MB });
    await confirmForceKill(a);
    expect(a.forceKill).toHaveBeenCalledWith(session, [12]);
    expect(st().feed).toBeNull();
    expect(st().reclaimedBytes).toBe(300 * MB);
    expect(st().catCue.kind).toBe('vomit');
  });

  it('有倖存者 → 選「保留」：只算已回收的', async () => {
    const a = api(() => Promise.resolve(result([10, 11], [12], 200 * MB)));
    await confirmFeed(a);
    declineForceKill();
    expect(a.forceKill).not.toHaveBeenCalled();
    expect(st().feed).toBeNull();
    expect(st().reclaimedBytes).toBe(200 * MB);
    expect(st().catCue).toMatchObject({ kind: 'vomit', freedBytes: 200 * MB });
  });

  it('全部倖存又選保留：回收 0 → confused', async () => {
    const a = api(() => Promise.resolve(result([], [10, 11, 12], 0)));
    await confirmFeed(a);
    declineForceKill();
    expect(st().reclaimedBytes).toBe(0);
    expect(st().catCue.kind).toBe('confused');
  });

  it('後端錯誤 → confused、寫 error log、feed 清空', async () => {
    const a = api(() => Promise.reject('session-locked: Foo'));
    await confirmFeed(a);
    expect(st().feed).toBeNull();
    expect(st().catCue.kind).toBe('confused');
    expect(st().log[0]).toMatchObject({ kind: 'error', text: 'Foo 受到保護，貓不吃' });
  });

  it('不在對應 phase 時呼叫不做事', async () => {
    useAppStore.setState({ feed: null });
    const a = api(() => Promise.resolve(result([], [], 0)));
    await confirmFeed(a);
    await confirmForceKill(a);
    declineForceKill();
    cancelFeed();
    expect(a.terminate).not.toHaveBeenCalled();
    expect(st().catCue.kind).toBe('hover');
  });
});

describe('feedErrorText', () => {
  it('依錯誤代碼轉成句子', () => {
    expect(feedErrorText('Foo', 'session-not-found: x')).toBe('Foo 已經不在了');
    expect(feedErrorText('Foo', 'no-matching-pids: x')).toBe('Foo 已經不在了');
    expect(feedErrorText('Foo', 'os-error: boom')).toBe('吃 Foo 失敗：os-error: boom');
    expect(feedErrorText('Foo', new Error('x'))).toBe('吃 Foo 失敗：x');
  });
});
```

## 不要做
- 不要 import React。
- 不要改 store 的形狀（`store.ts`）或 `api.ts`。
- 不要用 `setTimeout` 等待；全部 `await` api。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/state/feed.test.ts
pnpm test
```

## 完成後
寫 `tasks/T27-feed-flow.report.md`，**貼上真實的指令輸出**。
