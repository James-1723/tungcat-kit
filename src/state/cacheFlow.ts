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
