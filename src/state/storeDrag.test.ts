import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore, LOG_LIMIT } from './store';
import { mockSnapshot } from '../lib/mockSnapshot';

const sessions = mockSnapshot(0).sessions;
const chrome = sessions.find((s) => s.name === 'Google Chrome')!;
const finder = sessions.find((s) => s.name === 'Finder')!;
const CAT = { x: 100, y: 100, w: 50, h: 50 };
const st = () => useAppStore.getState();

beforeEach(() =>
  useAppStore.setState({
    drag: null,
    catRect: CAT,
    feed: null,
    catCue: { kind: 'idle', seq: 0, freedBytes: 0 },
    reclaimedBytes: 0,
    log: [],
  }),
);

describe('拖曳', () => {
  it('startDrag 設定 drag；鎖住的 session 不行', () => {
    st().startDrag(finder, 1, 2);
    expect(st().drag).toBeNull();
    st().startDrag(chrome, 1, 2);
    expect(st().drag).toEqual({ session: chrome, x: 1, y: 2, overCat: false });
  });

  it('feed 進行中不能開始拖曳', () => {
    useAppStore.setState({ feed: { phase: 'terminating', session: chrome } });
    st().startDrag(chrome, 1, 2);
    expect(st().drag).toBeNull();
  });

  it('moveDrag 進出貓身時各 cue 一次 hover / idle', () => {
    st().startDrag(chrome, 0, 0);
    st().moveDrag(120, 120);
    expect(st().drag?.overCat).toBe(true);
    expect(st().catCue).toMatchObject({ kind: 'hover', seq: 1 });
    st().moveDrag(130, 130); // 還在貓身上：不重複 cue
    expect(st().catCue.seq).toBe(1);
    st().moveDrag(0, 0);
    expect(st().drag?.overCat).toBe(false);
    expect(st().catCue).toMatchObject({ kind: 'idle', seq: 2 });
  });

  it('catRect 是 null 時永遠不在貓身上', () => {
    useAppStore.setState({ catRect: null });
    st().startDrag(chrome, 0, 0);
    st().moveDrag(120, 120);
    expect(st().drag?.overCat).toBe(false);
  });

  it('在貓身上放開 → feed confirm', () => {
    st().startDrag(chrome, 0, 0);
    st().moveDrag(120, 120);
    st().endDrag();
    expect(st().drag).toBeNull();
    expect(st().feed).toEqual({ phase: 'confirm', session: chrome });
  });

  it('不在貓身上放開 → 什麼都沒發生', () => {
    st().startDrag(chrome, 0, 0);
    st().moveDrag(10, 10);
    st().endDrag();
    expect(st().drag).toBeNull();
    expect(st().feed).toBeNull();
  });

  it('cancelDrag 在貓身上時 cue idle', () => {
    st().startDrag(chrome, 0, 0);
    st().moveDrag(120, 120);
    st().cancelDrag();
    expect(st().drag).toBeNull();
    expect(st().feed).toBeNull();
    expect(st().catCue.kind).toBe('idle');
  });
});

describe('其他 action', () => {
  it('cueCat 每次 seq +1，freedBytes 預設 0', () => {
    st().cueCat('vomit', 123);
    expect(st().catCue).toEqual({ kind: 'vomit', seq: 1, freedBytes: 123 });
    st().cueCat('vomit');
    expect(st().catCue).toEqual({ kind: 'vomit', seq: 2, freedBytes: 0 });
  });

  it('addReclaimed 累加', () => {
    st().addReclaimed(10);
    st().addReclaimed(5);
    expect(st().reclaimedBytes).toBe(15);
  });

  it('pushLog 新的在前、最多 LOG_LIMIT 筆', () => {
    for (let i = 0; i < LOG_LIMIT + 5; i++) st().pushLog(`#${i}`, 'info', i);
    expect(st().log).toHaveLength(LOG_LIMIT);
    expect(st().log[0]).toEqual({ atMs: LOG_LIMIT + 4, text: `#${LOG_LIMIT + 4}`, kind: 'info' });
  });
});
