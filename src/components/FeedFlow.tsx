import type React from 'react';
import { useAppStore } from '../state/store';
import { cancelFeed, confirmFeed, confirmForceKill, declineForceKill } from '../state/feed';
import { formatBytes } from '../lib/format';
import { TERM_GRACE_MS } from '../types/ipc';
import { ConfirmDialog } from './ConfirmDialog';

/** 具名匯出。依 store.feed 顯示確認框；其他階段回傳 null。 */
export function FeedFlow(): React.JSX.Element | null {
  const feed = useAppStore((s) => s.feed);
  if (feed === null) return null;
  const { session } = feed;

  if (feed.phase === 'confirm') {
    return (
      <ConfirmDialog
        title="餵貓"
        message={`讓貓吃掉「${session.name}」（${session.processCount} 個行程，${formatBytes(session.memoryBytes)}）？`}
        detail="未儲存的資料可能遺失"
        confirmLabel="吃掉"
        cancelLabel="取消"
        onConfirm={() => void confirmFeed()}
        onCancel={cancelFeed}
      />
    );
  }

  if (feed.phase === 'askForceKill') {
    return (
      <ConfirmDialog
        title="還沒吃完"
        message={`「${session.name}」有 ${feed.survivorPids.length} 個行程在 ${TERM_GRACE_MS / 1000} 秒後仍未結束。要強制結束嗎？`}
        detail="強制結束不會讓 App 儲存資料"
        confirmLabel="強制結束"
        cancelLabel="保留"
        onConfirm={() => void confirmForceKill()}
        onCancel={declineForceKill}
      />
    );
  }

  return null;
}
