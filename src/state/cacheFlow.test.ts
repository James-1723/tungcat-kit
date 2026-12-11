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
