import type { Session, TerminateResult } from '../types/ipc';
import { IPC_ERRORS } from '../types/ipc';
import { forceKillSession, terminateSession } from '../lib/api';
import { formatBytes } from '../lib/format';
import { useAppStore } from './store';

/** 可替換的後端呼叫（測試時傳假的）。 */
export interface FeedApi {
  terminate: (session: Session) => Promise<TerminateResult>;
  forceKill: (session: Session, pids: number[]) => Promise<TerminateResult>;
}

export const defaultFeedApi: FeedApi = {
  terminate: terminateSession,
  forceKill: forceKillSession,
};

const st = () => useAppStore.getState();

/** 把後端錯誤字串轉成給人看的句子。 */
export function feedErrorText(name: string, err: unknown): string {
  const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  if (msg.startsWith(IPC_ERRORS.sessionLocked)) return `${name} 受到保護，貓不吃`;
  if (msg.startsWith(IPC_ERRORS.sessionNotFound) || msg.startsWith(IPC_ERRORS.noMatchingPids)) {
    return `${name} 已經不在了`;
  }
  return `吃 ${name} 失敗：${msg}`;
}

/** 收尾：有回收就吐方塊，沒有就困惑。一定會把 feed 設回 null。 */
function finish(session: Session, freedBytes: number): void {
  const s = st();
  if (freedBytes > 0) {
    s.addReclaimed(freedBytes);
    s.pushLog(`吃掉 ${session.name}，回收 ${formatBytes(freedBytes)}`, 'ok');
    s.cueCat('vomit', freedBytes);
  } else {
    s.pushLog(`${session.name} 沒有被吃掉`, 'info');
    s.cueCat('confused');
  }
  s.setFeed(null);
}

function fail(session: Session, err: unknown): void {
  const s = st();
  s.pushLog(feedErrorText(session.name, err), 'error');
  s.cueCat('confused');
  s.setFeed(null);
}

/** 確認框按「取消」。 */
export function cancelFeed(): void {
  if (st().feed?.phase !== 'confirm') return;
  st().setFeed(null);
  st().cueCat('idle');
}

/** 確認框按「吃掉」：SIGTERM → 全部結束就收尾，有倖存者就問要不要強制。 */
export async function confirmFeed(api: FeedApi = defaultFeedApi): Promise<void> {
  const feed = st().feed;
  if (feed?.phase !== 'confirm') return;
  const { session } = feed;
  st().setFeed({ phase: 'terminating', session });
  st().cueCat('eat');
  try {
    const r = await api.terminate(session);
    if (r.survivorPids.length > 0) {
      st().setFeed({
        phase: 'askForceKill',
        session,
        survivorPids: r.survivorPids,
        freedSoFar: r.freedBytes,
      });
      return;
    }
    finish(session, r.freedBytes);
  } catch (err) {
    fail(session, err);
  }
}

/** 強制結束框按「強制結束」：SIGKILL 倖存者，然後收尾。 */
export async function confirmForceKill(api: FeedApi = defaultFeedApi): Promise<void> {
  const feed = st().feed;
  if (feed?.phase !== 'askForceKill') return;
  const { session, survivorPids, freedSoFar } = feed;
  st().setFeed({ phase: 'terminating', session });
  try {
    const r = await api.forceKill(session, survivorPids);
    if (r.survivorPids.length > 0) {
      st().pushLog(`${session.name} 還有 ${r.survivorPids.length} 個行程沒結束`, 'error');
    }
    finish(session, freedSoFar + r.freedBytes);
  } catch (err) {
    fail(session, err);
  }
}

/** 強制結束框按「保留」：不強制，以目前已回收的量收尾。 */
export function declineForceKill(): void {
  const feed = st().feed;
  if (feed?.phase !== 'askForceKill') return;
  st().pushLog(`保留 ${feed.session.name} 的 ${feed.survivorPids.length} 個行程`, 'info');
  finish(feed.session, feed.freedSoFar);
}
