# T25 — store 擴充：拖曳、貓的位置、餵食、貓的指令、回收量、事件紀錄

- 里程碑：M3
- 相依：T24
- 預估規模：中小（新增約 100 行 + 測試約 110 行）

## 目標
在 Zustand store 加上 M3 需要的狀態與 action。拖曳的判定（游標是否在貓身上）就在 store 裡做，元件只負責把座標丟進來。

## 檔案
- 修改：`src/state/store.ts`（**整個檔案換成下面的內容**；`filterSessions` 與 `LOCKED_MIN_BYTES` 原封不動保留在裡面）
- 建立：`src/state/storeDrag.test.ts`
- 不可修改：其他所有檔案（**`src/state/store.test.ts` 不要改**，它必須照樣通過）

## 規格（`src/state/store.ts`，照抄）
```ts
import { create } from 'zustand';
import type { MemorySnapshot, Session } from '../types/ipc';
import { pointInRect, type Rect } from '../lib/hitTest';

/** 鎖住且小於這個大小的 session，在沒有搜尋時不顯示（避免清單出現幾百個系統小行程）。 */
export const LOCKED_MIN_BYTES = 100 * 1024 * 1024;
/** 事件紀錄最多保留幾筆。 */
export const LOG_LIMIT = 50;

export interface DragState {
  session: Session;
  /** 游標的視窗座標（clientX / clientY） */
  x: number;
  y: number;
  overCat: boolean;
}

export type FeedState =
  | { phase: 'confirm'; session: Session }
  | { phase: 'terminating'; session: Session }
  | { phase: 'askForceKill'; session: Session; survivorPids: number[]; freedSoFar: number }
  | null;

export type CatCueKind = 'idle' | 'hover' | 'eat' | 'vomit' | 'confused';

export interface CatCue {
  kind: CatCueKind;
  /** 每次 cueCat 都 +1，CatStage 用它判斷「有新指令」（同一種 kind 連續兩次也要能觸發） */
  seq: number;
  /** 只有 vomit 用到：回收了多少 bytes（決定噴幾顆方塊） */
  freedBytes: number;
}

export type LogKind = 'info' | 'ok' | 'error';

export interface LogEntry {
  atMs: number;
  text: string;
  kind: LogKind;
}

export interface AppStore {
  snapshot: MemorySnapshot | null;
  search: string;
  drag: DragState | null;
  catRect: Rect | null;
  feed: FeedState;
  catCue: CatCue;
  reclaimedBytes: number;
  /** 新的在前，最多 LOG_LIMIT 筆 */
  log: LogEntry[];

  setSnapshot: (snapshot: MemorySnapshot) => void;
  setSearch: (search: string) => void;
  startDrag: (session: Session, x: number, y: number) => void;
  moveDrag: (x: number, y: number) => void;
  endDrag: () => void;
  cancelDrag: () => void;
  setCatRect: (rect: Rect | null) => void;
  setFeed: (feed: FeedState) => void;
  cueCat: (kind: CatCueKind, freedBytes?: number) => void;
  addReclaimed: (bytes: number) => void;
  pushLog: (text: string, kind: LogKind, atMs?: number) => void;
}

// zustand 5 的 TS 寫法：create<T>()(...)（注意有兩組括號）
export const useAppStore = create<AppStore>()((set, get) => ({
  snapshot: null,
  search: '',
  drag: null,
  catRect: null,
  feed: null,
  catCue: { kind: 'idle', seq: 0, freedBytes: 0 },
  reclaimedBytes: 0,
  log: [],

  setSnapshot: (snapshot) => set({ snapshot }),
  setSearch: (search) => set({ search }),

  startDrag: (session, x, y) => {
    const { feed, drag } = get();
    if (feed !== null || drag !== null || session.lock !== null) return;
    set({ drag: { session, x, y, overCat: false } });
  },

  moveDrag: (x, y) => {
    const { drag, catRect, cueCat } = get();
    if (drag === null) return;
    const overCat = catRect !== null && pointInRect(x, y, catRect);
    set({ drag: { ...drag, x, y, overCat } });
    if (overCat !== drag.overCat) cueCat(overCat ? 'hover' : 'idle');
  },

  endDrag: () => {
    const { drag } = get();
    if (drag === null) return;
    if (drag.overCat) {
      set({ drag: null, feed: { phase: 'confirm', session: drag.session } });
    } else {
      set({ drag: null });
    }
  },

  cancelDrag: () => {
    const { drag, cueCat } = get();
    if (drag === null) return;
    set({ drag: null });
    if (drag.overCat) cueCat('idle');
  },

  setCatRect: (catRect) => set({ catRect }),
  setFeed: (feed) => set({ feed }),

  cueCat: (kind, freedBytes = 0) =>
    set((s) => ({ catCue: { kind, seq: s.catCue.seq + 1, freedBytes } })),

  addReclaimed: (bytes) => set((s) => ({ reclaimedBytes: s.reclaimedBytes + bytes })),

  pushLog: (text, kind, atMs = Date.now()) =>
    set((s) => ({ log: [{ atMs, text, kind }, ...s.log].slice(0, LOG_LIMIT) })),
}));

/**
 * 清單要顯示的 sessions，保持輸入順序（已依記憶體排序）。
 * - query 先 trim、轉小寫。
 * - query 為空：保留 `lock === null` 的，以及 `memoryBytes >= LOCKED_MIN_BYTES` 的鎖住 session。
 * - query 不為空：name 或 bundleId（可能是 null）包含 query（不分大小寫）就保留，鎖住與否都顯示。
 * - 回傳新陣列，不改動輸入。
 */
export function filterSessions(sessions: readonly Session[], query: string): Session[] {
  const trimmed = query.trim().toLowerCase();

  if (!trimmed) {
    return sessions.filter(
      (s) => s.lock === null || s.memoryBytes >= LOCKED_MIN_BYTES,
    );
  }

  return sessions.filter((s) => {
    if (s.name.toLowerCase().includes(trimmed)) return true;
    if (s.bundleId !== null && s.bundleId.toLowerCase().includes(trimmed)) return true;
    return false;
  });
}
```

行為重點（對照用）：
- `startDrag`：`feed` 不是 null（正在餵）、已經在拖、或 session 被鎖 → 不做事。
- `moveDrag`：更新座標並用 `pointInRect` 算 `overCat`；**只有 overCat 改變時**才 `cueCat('hover')` 或 `cueCat('idle')`。
- `endDrag`：在貓身上放開 → `feed = { phase: 'confirm', session }`（貓維持張嘴）；不在貓身上 → 只清掉 `drag`。
- `cancelDrag`（Esc / 視窗失焦）：清掉 `drag`；如果原本在貓身上就 `cueCat('idle')`。
- `cueCat`：每次 `seq + 1`（CatStage 靠 seq 判斷有新指令）。
- `pushLog`：新的放最前面，最多 `LOG_LIMIT` 筆。

## 測試（`src/state/storeDrag.test.ts`，照抄）
```ts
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
```

## 不要做
- 不要改 `src/types/ipc.ts`、`src/lib/hitTest.ts`。
- 不要在 store 裡呼叫後端（`api.ts`）；餵食流程是 T27 的事。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/state
pnpm test
```
`src/state` 底下的 `store.test.ts`（舊的）與 `storeDrag.test.ts`（新的）都要過。

## 完成後
寫 `tasks/T25-store-feed.report.md`，**貼上真實的指令輸出**。
