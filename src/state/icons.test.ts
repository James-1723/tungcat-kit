import { describe, it, expect, beforeEach, vi } from 'vitest';
import { clearIconCache, loadIcon, peekIcon } from './icons';

beforeEach(() => clearIconCache());

describe('loadIcon', () => {
  it('同一個 id 只呼叫 fetcher 一次', async () => {
    const fetcher = vi.fn(async (id: string) => `data:${id}`);
    const [a, b] = await Promise.all([loadIcon('x', fetcher), loadIcon('x', fetcher)]);
    expect(a).toBe('data:x');
    expect(b).toBe('data:x');
    await loadIcon('x', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('拿到後 peekIcon 可同步取用；還沒拿到是 undefined', async () => {
    expect(peekIcon('y')).toBeUndefined();
    await loadIcon('y', async () => 'data:y');
    expect(peekIcon('y')).toBe('data:y');
  });

  it('null 和 reject 都快取成 null，不重試', async () => {
    const nullFetcher = vi.fn(async () => null);
    expect(await loadIcon('n', nullFetcher)).toBeNull();
    expect(peekIcon('n')).toBeNull();

    const failing = vi.fn(async () => {
      throw new Error('boom');
    });
    expect(await loadIcon('f', failing)).toBeNull();
    expect(await loadIcon('f', failing)).toBeNull();
    expect(failing).toHaveBeenCalledTimes(1);
    expect(peekIcon('f')).toBeNull();
  });
});
