import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  COMMANDS,
  EVENTS,
  POLL_INTERVAL_DEFAULT_MS,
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
