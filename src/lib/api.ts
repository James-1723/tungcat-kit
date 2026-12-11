import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  COMMANDS,
  EVENTS,
  POLL_INTERVAL_DEFAULT_MS,
  type CacheInfo,
  type CacheTrashResult,
  type CommandArgs,
  type CommandResults,
  type MemorySnapshot,
  type Session,
  type TerminateResult,
} from '../types/ipc';
import { mockSnapshot } from './mockSnapshot';

/** 是否跑在 Tauri webview 裡（false = 一般瀏覽器，用假資料）。 */
export function inTauri(): boolean {
  return isTauri();
}

/** 型別安全的 invoke：參數與回傳型別由 CommandArgs / CommandResults 決定。 */
export function call<K extends keyof CommandArgs>(
  cmd: K,
  args: CommandArgs[K],
): Promise<CommandResults[K]> {
  return invoke<CommandResults[K]>(cmd, args);
}

export function getSnapshot(): Promise<MemorySnapshot> {
  if (!inTauri()) return Promise.resolve(withoutEaten(mockSnapshot(Date.now())));
  return call(COMMANDS.getSnapshot, {});
}

export function setPollInterval(intervalMs: number): Promise<number> {
  if (!inTauri()) return Promise.resolve(intervalMs);
  return call(COMMANDS.setPollInterval, { intervalMs });
}

/** 訂閱後端每次輪詢的 snapshot。回傳取消訂閱的函式（Promise）。 */
export function onSnapshot(handler: (snapshot: MemorySnapshot) => void): Promise<UnlistenFn> {
  if (!inTauri()) {
    const id = window.setInterval(
      () => handler(withoutEaten(mockSnapshot(Date.now()))),
      POLL_INTERVAL_DEFAULT_MS,
    );
    return Promise.resolve(() => window.clearInterval(id));
  }
  return listen<MemorySnapshot>(EVENTS.snapshot, (event) => handler(event.payload));
}

/** SIGTERM 整個 session（後端最多等 3 秒）。expectedPids = session.pids。 */
export function terminateSession(session: Session): Promise<TerminateResult> {
  if (!inTauri()) return mockKill(session, session.pids, 'term');
  return call(COMMANDS.terminateSession, {
    req: { sessionId: session.id, expectedPids: session.pids },
  });
}

/** SIGKILL 指定的 pid（只傳上一步的 survivorPids）。只在使用者二次確認後呼叫。 */
export function forceKillSession(session: Session, pids: number[]): Promise<TerminateResult> {
  if (!inTauri()) return mockKill(session, pids, 'kill');
  return call(COMMANDS.forceKillSession, {
    req: { sessionId: session.id, expectedPids: pids },
  });
}

/** App 圖示（`data:image/png;base64,...`）；拿不到回傳 null。只有 bundlePath 不是 null 的 session 才需要呼叫。 */
export function getSessionIcon(sessionId: string): Promise<string | null> {
  if (!inTauri()) return Promise.resolve(mockIcon(sessionId));
  return call(COMMANDS.getSessionIcon, { sessionId });
}

/** `~/Library/Caches/<bundleId>` 的大小；沒有快取（或資料夾是空的）回傳 null。 */
export function getCacheInfo(session: Session): Promise<CacheInfo | null> {
  if (!inTauri()) return mockCacheInfo(session);
  return call(COMMANDS.getCacheInfo, { sessionId: session.id });
}

/** 把快取資料夾移到垃圾桶（不是直接刪除）。只在使用者按下確認後呼叫。 */
export function trashCache(session: Session): Promise<CacheTrashResult> {
  if (!inTauri()) return mockTrashCache(session);
  return call(COMMANDS.trashCache, { sessionId: session.id });
}

// ───── 以下只在瀏覽器（假資料）中使用 ─────

/** 瀏覽器模式下「被吃掉」的 session id；之後的假 snapshot 會把它們濾掉。 */
const mockEaten = new Set<string>();

function withoutEaten(s: MemorySnapshot): MemorySnapshot {
  return { ...s, sessions: s.sessions.filter((x) => !mockEaten.has(x.id)) };
}

/**
 * 假的結束行程（等 800ms 模擬 SIGTERM 等待）：
 * - id 含 "node"：reject `"session-not-found: <name>"`（測失敗路徑）
 * - id 含 "spotify" 且是 term：最後一個 pid 存活（測強制結束路徑）
 * - 其他：全部結束；freedBytes 依行程數平均分攤 session.memoryBytes
 */
function mockKill(session: Session, pids: number[], signal: 'term' | 'kill'): Promise<TerminateResult> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (session.id.includes('node')) {
        reject(`session-not-found: ${session.name}`);
        return;
      }
      const survivorPids = signal === 'term' && session.id.includes('spotify') ? pids.slice(-1) : [];
      const exitedPids = pids.filter((p) => !survivorPids.includes(p));
      if (survivorPids.length === 0) mockEaten.add(session.id);
      const perProc = session.memoryBytes / Math.max(1, session.pids.length);
      resolve({
        sessionId: session.id,
        signal,
        exitedPids,
        survivorPids,
        skippedPids: [],
        freedBytes: Math.round(perProc * exitedPids.length),
      });
    }, 800);
  });
}

/** 假圖示：Notion 故意回傳 null（測首字母備援），其他回傳一個 SVG 色塊。 */
function mockIcon(sessionId: string): string | null {
  if (sessionId === 'notion.id') return null;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
    '<rect width="32" height="32" rx="7" fill="#5C8EB3"/><circle cx="16" cy="16" r="8" fill="#F5F2EB"/></svg>';
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** 瀏覽器模式下「快取已被吃掉」的 session id；之後 mockCacheInfo 回傳 null。 */
const mockTrashed = new Set<string>();

/** 假的快取大小 = memoryBytes 的 40%（等 300ms）。Notion、已吃過的、沒有 bundleId 的回傳 null；Slack reject（測失敗路徑）。 */
function mockCacheInfo(session: Session): Promise<CacheInfo | null> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (session.id.includes('slack')) {
        reject(`os-error: mock failure for ${session.name}`);
        return;
      }
      if (session.bundleId === null || session.id === 'notion.id' || mockTrashed.has(session.id)) {
        resolve(null);
        return;
      }
      resolve({
        sessionId: session.id,
        bundleId: session.bundleId,
        path: `/Users/cam/Library/Caches/${session.bundleId}`,
        bytes: Math.round(session.memoryBytes * 0.4),
      });
    }, 300);
  });
}

/** 假的移到垃圾桶（等 600ms）。 */
function mockTrashCache(session: Session): Promise<CacheTrashResult> {
  return mockCacheInfo(session).then((info) => {
    if (info === null) throw `no-cache: ${session.name}`;
    return new Promise((resolve) => {
      window.setTimeout(() => {
        mockTrashed.add(session.id);
        resolve({ sessionId: session.id, path: info.path, trashedBytes: info.bytes });
      }, 600);
    });
  });
}
