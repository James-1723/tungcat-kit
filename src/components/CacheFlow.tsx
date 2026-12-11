import type React from 'react';
import { cancelCacheFlow, confirmCacheFlow, tildePath, useCacheStore } from '../state/cacheFlow';
import { formatBytes } from '../lib/format';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * 具名匯出。依 cache store 的 flow 顯示：
 * - measuring：半透明遮罩 + 「量快取中」小框（擋住其他操作）
 * - confirm：確認框
 * - trashing：透明遮罩（擋住拖曳，讓使用者看貓吃）
 */
export function CacheFlow(): React.JSX.Element | null {
  const flow = useCacheStore((s) => s.flow);
  if (flow === null) return null;

  if (flow.phase === 'measuring') {
    return (
      <div className="fixed inset-0 z-40 bg-ink/70 grid place-items-center cursor-wait">
        <div role="status" className="brut-dialog h-12 px-4 flex items-center font-mono text-meta uppercase">
          Measuring · {flow.session.name}
        </div>
      </div>
    );
  }

  if (flow.phase === 'confirm') {
    const { session, info } = flow;
    return (
      <ConfirmDialog
        title="只吃快取"
        message={`讓貓吃掉「${session.name}」的快取（${formatBytes(info.bytes)}）？`}
        detail={`${tildePath(info.path)} 會移到垃圾桶，可以救回`}
        confirmLabel="吃快取"
        cancelLabel="取消"
        onConfirm={() => void confirmCacheFlow()}
        onCancel={cancelCacheFlow}
      />
    );
  }

  return <div className="fixed inset-0 z-40 cursor-wait" aria-busy="true" />;
}
