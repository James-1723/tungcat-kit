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
