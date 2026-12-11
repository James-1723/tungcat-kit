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
