import { create } from 'zustand';
import type { MemorySnapshot, Session } from '../types/ipc';

/** 鎖住且小於這個大小的 session，在沒有搜尋時不顯示（避免清單出現幾百個系統小行程）。 */
export const LOCKED_MIN_BYTES = 100 * 1024 * 1024;

export interface AppStore {
  snapshot: MemorySnapshot | null;
  search: string;
  setSnapshot: (snapshot: MemorySnapshot) => void;
  setSearch: (search: string) => void;
}

// zustand 5 的 TS 寫法：create<T>()(...)（注意有兩組括號）
export const useAppStore = create<AppStore>()((set) => ({
  snapshot: null,
  search: '',
  setSnapshot: (snapshot) => set({ snapshot }),
  setSearch: (search) => set({ search }),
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
