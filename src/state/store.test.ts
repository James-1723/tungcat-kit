import { describe, it, expect, beforeEach } from 'vitest';
import type { Session } from '../types/ipc';
import { useAppStore, filterSessions, LOCKED_MIN_BYTES } from './store';
import { mockSnapshot } from '../lib/mockSnapshot';

beforeEach(() => useAppStore.setState({ snapshot: null, search: '' }));

describe('useAppStore', () => {
  it('初始 snapshot === null、search === ""', () => {
    expect(useAppStore.getState().snapshot).toBeNull();
    expect(useAppStore.getState().search).toBe('');
  });

  it('setSnapshot 後 snapshot 就是該值', () => {
    const s = mockSnapshot(0);
    useAppStore.getState().setSnapshot(s);
    expect(useAppStore.getState().snapshot).toBe(s);
  });

  it('setSearch 後 search === "abc"', () => {
    useAppStore.getState().setSearch('abc');
    expect(useAppStore.getState().search).toBe('abc');
  });
});

describe('filterSessions', () => {
  const mock = mockSnapshot(0).sessions;

  it("空查詢：包含 Google Chrome、WindowServer；不包含 mDNSResponder、TungCat", () => {
    const result = filterSessions(mock, '');
    const names = result.map((s) => s.name);
    expect(names).toContain('Google Chrome');
    expect(names).toContain('WindowServer');
    expect(names).not.toContain('mDNSResponder');
    expect(names).not.toContain('TungCat');
  });

  it("filterSessions(mock, 'mdns') 長度 1", () => {
    const result = filterSessions(mock, 'mdns');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('mDNSResponder');
  });

  it("filterSessions(mock, '  GOOGLE ') 長度 1（trim + 不分大小寫）", () => {
    const result = filterSessions(mock, '  GOOGLE ');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Google Chrome');
  });

  it("filterSessions(mock, 'tinyspeck') 找到 Slack（比對 bundleId）", () => {
    const result = filterSessions(mock, 'tinyspeck');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Slack');
  });

  it("filterSessions(mock, 'zzz') 長度 0", () => {
    const result = filterSessions(mock, 'zzz');
    expect(result.length).toBe(0);
  });

  it('不改動輸入：呼叫前後 mock.length 相同', () => {
    const lenBefore = mock.length;
    filterSessions(mock, '');
    filterSessions(mock, 'Chrome');
    expect(mock.length).toBe(lenBefore);
  });

  it('邊界案例：memoryBytes === LOCKED_MIN_BYTES 的鎖住 session 在空查詢時要被保留', () => {
    const boundarySession: Session = {
      id: 'test-boundary',
      name: 'BoundaryTest',
      bundleId: null,
      bundlePath: null,
      memoryBytes: LOCKED_MIN_BYTES,
      processCount: 1,
      pids: [9999],
      lock: 'rootOwned',
    };
    const extended = [...mock, boundarySession];
    const result = filterSessions(extended, '');
    const names = result.map((s) => s.name);
    expect(names).toContain('BoundaryTest');
  });
});
