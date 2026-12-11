# T49 — `state/cacheFlow.ts`：右鍵選單與「只吃快取」流程

- 里程碑：M5
- 相依：T45（`getCacheInfo`、`trashCache`）、T25（`store.ts` 的 `pushLog`、`cueCat`）
- 預估規模：中（邏輯約 130 行 + 測試約 170 行，整段照抄）

## 目標
「只吃快取」的流程邏輯，不碰 React 元件：
1. 卡片按右鍵 → `openCardMenu(session, x, y)`（拖曳、餵食、快取流程進行中時不開）。
2. 選單按「只吃快取」→ `startCacheFlow(session)`：關選單 → `measuring` → 後端回傳大小
   - 有快取 → `confirm`（確認框）
   - 沒有快取 → 事件紀錄一行、貓困惑、結束
3. 確認框按「吃快取」→ `confirmCacheFlow()`：`trashing` → 貓 `eat` → 成功就貓 `vomit`（方塊數量依移走的 bytes）+ 事件紀錄。
4. **不**加到「已回收記憶體」（`reclaimedBytes`）—— 快取是硬碟空間，不是記憶體。

狀態放在**自己的小 zustand store** `useCacheStore`，不放進 `AppStore`（`store.ts` 不用改，也避免兩個檔案互相 import）。

## 檔案
- 建立：`src/state/cacheFlow.ts`
- 建立：`src/state/cacheFlow.test.ts`
- 不可修改：其他所有檔案

## 規格

### `src/state/cacheFlow.ts`（整個檔案照抄）
```ts
import { create } from 'zustand';
import type { CacheInfo, CacheTrashResult, Session } from '../types/ipc';
import { IPC_ERRORS } from '../types/ipc';
import { getCacheInfo, trashCache } from '../lib/api';
import { formatBytes } from '../lib/format';
import { useAppStore } from './store';

/** 卡片右鍵選單：開在游標的視窗座標。 */
export interface CardMenuState {
  session: Session;
  x: number;
  y: number;
}

export type CacheFlowState =
  | { phase: 'measuring'; session: Session }
  | { phase: 'confirm'; session: Session; info: CacheInfo }
  | { phase: 'trashing'; session: Session; info: CacheInfo }
  | null;

export interface CacheStore {
  menu: CardMenuState | null;
  flow: CacheFlowState;
}

/** 「只吃快取」自己的小 store（不放進 AppStore，避免 store.ts 和這個檔案互相 import）。 */
export const useCacheStore = create<CacheStore>()(() => ({ menu: null, flow: null }));

/** 可替換的後端呼叫（測試時傳假的）。 */
export interface CacheApi {
  getInfo: (session: Session) => Promise<CacheInfo | null>;
  trash: (session: Session) => Promise<CacheTrashResult>;
}

export const defaultCacheApi: CacheApi = {
  getInfo: getCacheInfo,
  trash: trashCache,
};

const app = () => useAppStore.getState();
const cache = () => useCacheStore.getState();

/** 拖曳、餵食或快取流程進行中。 */
function busy(): boolean {
  return app().drag !== null || app().feed !== null || cache().flow !== null;
}

/** 這個 session 能不能「只吃快取」：沒鎖、有 bundle id。 */
export function canEatCache(session: Session): boolean {
  return session.lock === null && session.bundleId !== null;
}

/** `/Users/<name>/...` → `~/...`；其他路徑原樣回傳。 */
export function tildePath(path: string): string {
  return path.replace(/^\/Users\/[^/]+(?=\/|$)/, '~');
}

/** 把後端錯誤字串轉成給人看的句子。 */
export function cacheErrorText(name: string, err: unknown): string {
  const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  if (msg.startsWith(IPC_ERRORS.sessionLocked)) return `${name} 受到保護，貓不吃`;
  if (msg.startsWith(IPC_ERRORS.sessionNotFound)) return `${name} 已經不在了`;
  if (msg.startsWith(IPC_ERRORS.noCache)) return `${name} 沒有快取可以吃`;
  return `吃 ${name} 的快取失敗：${msg}`;
}

/** 卡片按右鍵。忙碌中不開。 */
export function openCardMenu(session: Session, x: number, y: number): void {
  if (busy()) return;
  useCacheStore.setState({ menu: { session, x, y } });
}

export function closeCardMenu(): void {
  if (cache().menu !== null) useCacheStore.setState({ menu: null });
}

function fail(session: Session, err: unknown): void {
  app().pushLog(cacheErrorText(session.name, err), 'error');
  app().cueCat('confused');
  useCacheStore.setState({ flow: null });
}

/** 選單按「只吃快取」：關選單 → 量大小 → 有快取就進確認框，沒有就困惑。 */
export async function startCacheFlow(session: Session, api: CacheApi = defaultCacheApi): Promise<void> {
  closeCardMenu();
  if (busy() || !canEatCache(session)) return;
  useCacheStore.setState({ flow: { phase: 'measuring', session } });
  try {
    const info = await api.getInfo(session);
    if (info === null) {
      app().pushLog(`${session.name} 沒有快取可以吃`, 'info');
      app().cueCat('confused');
      useCacheStore.setState({ flow: null });
      return;
    }
    useCacheStore.setState({ flow: { phase: 'confirm', session, info } });
  } catch (err) {
    fail(session, err);
  }
}

/** 確認框按「取消」。 */
export function cancelCacheFlow(): void {
  if (cache().flow?.phase !== 'confirm') return;
  useCacheStore.setState({ flow: null });
}

/** 確認框按「吃快取」：移到垃圾桶 → 貓吃 → 吐方塊。不計入「已回收記憶體」。 */
export async function confirmCacheFlow(api: CacheApi = defaultCacheApi): Promise<void> {
  const flow = cache().flow;
  if (flow?.phase !== 'confirm') return;
  const { session, info } = flow;
  useCacheStore.setState({ flow: { phase: 'trashing', session, info } });
  app().cueCat('eat');
  try {
    const r = await api.trash(session);
    app().pushLog(`吃掉 ${session.name} 的快取，${formatBytes(r.trashedBytes)} 移到垃圾桶`, 'ok');
    app().cueCat('vomit', r.trashedBytes);
    useCacheStore.setState({ flow: null });
  } catch (err) {
    fail(session, err);
  }
}
```

### `src/state/cacheFlow.test.ts`（整個檔案照抄）
```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { CacheInfo, CacheTrashResult, Session } from '../types/ipc';
import { useAppStore } from './store';
import {
  cacheErrorText,
  canEatCache,
  cancelCacheFlow,
  closeCardMenu,
  confirmCacheFlow,
  openCardMenu,
  startCacheFlow,
  tildePath,
  useCacheStore,
  type CacheApi,
} from './cacheFlow';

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
const info: CacheInfo = {
  sessionId: 'com.foo',
  bundleId: 'com.foo',
  path: '/Users/cam/Library/Caches/com.foo',
  bytes: 50 * MB,
};
const trashed: CacheTrashResult = { sessionId: 'com.foo', path: info.path, trashedBytes: 48 * MB };

const app = () => useAppStore.getState();
const cache = () => useCacheStore.getState();

function api(getInfo: () => Promise<CacheInfo | null>, trash?: () => Promise<CacheTrashResult>): CacheApi {
  return {
    getInfo: vi.fn(getInfo),
    trash: vi.fn(trash ?? (() => Promise.reject('should not be called'))),
  };
}

beforeEach(() => {
  useAppStore.setState({
    drag: null,
    feed: null,
    catCue: { kind: 'idle', seq: 0, freedBytes: 0 },
    reclaimedBytes: 0,
    log: [],
  });
  useCacheStore.setState({ menu: null, flow: null });
});

describe('helpers', () => {
  it('canEatCache：鎖住或沒有 bundleId 都不行', () => {
    expect(canEatCache(session)).toBe(true);
    expect(canEatCache({ ...session, lock: 'systemProcess' })).toBe(false);
    expect(canEatCache({ ...session, bundleId: null })).toBe(false);
  });

  it('tildePath', () => {
    expect(tildePath('/Users/cam/Library/Caches/com.foo')).toBe('~/Library/Caches/com.foo');
    expect(tildePath('/Users/cam')).toBe('~');
    expect(tildePath('/tmp/x')).toBe('/tmp/x');
  });

  it('cacheErrorText 依代碼轉成句子', () => {
    expect(cacheErrorText('Foo', 'session-locked: Foo')).toBe('Foo 受到保護，貓不吃');
    expect(cacheErrorText('Foo', 'session-not-found: com.foo')).toBe('Foo 已經不在了');
    expect(cacheErrorText('Foo', 'no-cache: Foo')).toBe('Foo 沒有快取可以吃');
    expect(cacheErrorText('Foo', 'os-error: boom')).toBe('吃 Foo 的快取失敗：os-error: boom');
    expect(cacheErrorText('Foo', new Error('x'))).toBe('吃 Foo 的快取失敗：x');
  });
});

describe('card menu', () => {
  it('openCardMenu / closeCardMenu', () => {
    openCardMenu(session, 10, 20);
    expect(cache().menu).toEqual({ session, x: 10, y: 20 });
    closeCardMenu();
    expect(cache().menu).toBeNull();
  });

  it('餵食中不開選單', () => {
    useAppStore.setState({ feed: { phase: 'confirm', session } });
    openCardMenu(session, 10, 20);
    expect(cache().menu).toBeNull();
  });
});

describe('cache flow', () => {
  it('有快取 → 關選單、進確認框', async () => {
    openCardMenu(session, 10, 20);
    const a = api(async () => info);
    await startCacheFlow(session, a);
    expect(a.getInfo).toHaveBeenCalledWith(session);
    expect(cache().menu).toBeNull();
    expect(cache().flow).toEqual({ phase: 'confirm', session, info });
  });

  it('量的時候是 measuring', async () => {
    let resolve!: (v: CacheInfo | null) => void;
    const p = startCacheFlow(session, api(() => new Promise((r) => (resolve = r))));
    expect(cache().flow).toEqual({ phase: 'measuring', session });
    resolve(info);
    await p;
    expect(cache().flow?.phase).toBe('confirm');
  });

  it('沒有快取 → 紀錄一行、貓困惑、流程結束', async () => {
    await startCacheFlow(session, api(async () => null));
    expect(cache().flow).toBeNull();
    expect(app().log[0]).toMatchObject({ text: 'Foo 沒有快取可以吃', kind: 'info' });
    expect(app().catCue.kind).toBe('confused');
  });

  it('鎖住的 session 不呼叫後端', async () => {
    const a = api(async () => info);
    await startCacheFlow({ ...session, lock: 'selfApp' }, a);
    expect(a.getInfo).not.toHaveBeenCalled();
    expect(cache().flow).toBeNull();
  });

  it('量大小失敗 → 錯誤紀錄、貓困惑', async () => {
    await startCacheFlow(session, api(() => Promise.reject('session-not-found: com.foo')));
    expect(cache().flow).toBeNull();
    expect(app().log[0]).toMatchObject({ text: 'Foo 已經不在了', kind: 'error' });
    expect(app().catCue.kind).toBe('confused');
  });

  it('cancelCacheFlow：只在確認框時有效', () => {
    useCacheStore.setState({ flow: { phase: 'confirm', session, info } });
    cancelCacheFlow();
    expect(cache().flow).toBeNull();
    useCacheStore.setState({ flow: { phase: 'trashing', session, info } });
    cancelCacheFlow();
    expect(cache().flow?.phase).toBe('trashing');
  });

  it('confirmCacheFlow 成功 → 吐方塊、紀錄、不加到已回收記憶體', async () => {
    useCacheStore.setState({ flow: { phase: 'confirm', session, info } });
    const a = api(async () => info, async () => trashed);
    const p = confirmCacheFlow(a);
    expect(cache().flow?.phase).toBe('trashing');
    expect(app().catCue.kind).toBe('eat');
    await p;
    expect(a.trash).toHaveBeenCalledWith(session);
    expect(cache().flow).toBeNull();
    expect(app().catCue).toMatchObject({ kind: 'vomit', freedBytes: 48 * MB });
    expect(app().log[0]).toMatchObject({ text: '吃掉 Foo 的快取，48.0 MB 移到垃圾桶', kind: 'ok' });
    expect(app().reclaimedBytes).toBe(0);
  });

  it('confirmCacheFlow 失敗 → 錯誤紀錄、貓困惑', async () => {
    useCacheStore.setState({ flow: { phase: 'confirm', session, info } });
    await confirmCacheFlow(api(async () => info, () => Promise.reject('no-cache: Foo')));
    expect(cache().flow).toBeNull();
    expect(app().log[0]).toMatchObject({ text: 'Foo 沒有快取可以吃', kind: 'error' });
    expect(app().catCue.kind).toBe('confused');
  });

  it('不在確認框時 confirmCacheFlow 什麼都不做', async () => {
    const a = api(async () => info, async () => trashed);
    await confirmCacheFlow(a);
    expect(a.trash).not.toHaveBeenCalled();
  });
});
```

## 不要做
- 不要改 `store.ts`、`feed.ts`、`api.ts`。
- 不要呼叫 `addReclaimed`。
- 不要新增依賴（`zustand` 已經有了）。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/state/cacheFlow.test.ts
pnpm test
```
預期：`cacheFlow.test.ts` 14 項全過；全部測試 125 項（原本 111 + 14）。

## 完成後
寫 `tasks/T49-cache-flow.report.md`，貼真實輸出。
