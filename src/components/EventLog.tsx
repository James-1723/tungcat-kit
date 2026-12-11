import type React from 'react';
import { useEffect, useState } from 'react';
import { useAppStore, type LogKind } from '../state/store';
import { formatClock } from '../lib/format';

/** 每筆紀錄前的 8px 方塊：成功 = 墨黑、一般 = 灰、錯誤 = 朱紅。 */
const KIND_MARK: Record<LogKind, string> = {
  ok: 'bg-ink',
  info: 'bg-mute',
  error: 'bg-stamp',
};

/**
 * 具名匯出。底欄右半部：最新一筆紀錄 + 「LOG · N」按鈕。
 * 按鈕打開往上展開的紀錄面板（最多 50 筆，新的在上）；再按一次或 Esc 關閉。
 */
export function EventLog(): React.JSX.Element {
  const log = useAppStore((s) => s.log);
  const [open, setOpen] = useState(false);
  const latest = log[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relative flex-1 min-w-0 h-full flex items-center gap-3">
      {latest ? (
        <>
          <span className="font-mono text-meta tabular-nums shrink-0">{formatClock(latest.atMs)}</span>
          <span className={`size-2 shrink-0 ${KIND_MARK[latest.kind]}`} />
          <span className="font-sans text-body font-medium truncate">{latest.text}</span>
        </>
      ) : (
        <span className="font-mono text-meta uppercase text-ink-soft truncate">Log · 事件紀錄會出現在這裡</span>
      )}

      <button
        type="button"
        className="brut-btn brut-btn-paper ml-auto shrink-0"
        disabled={log.length === 0}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Log · {log.length}
      </button>

      {open && log.length > 0 && (
        <div
          role="dialog"
          aria-label="事件紀錄"
          className="brut-dialog absolute right-0 bottom-[calc(100%+10px)] z-30 w-[440px] max-h-72 flex flex-col"
        >
          <div className="h-10 px-4 shrink-0 flex items-center justify-between bg-ink text-paper font-mono text-meta uppercase">
            <span>02 · Log</span>
            <span>{log.length}</span>
          </div>
          <ul className="overflow-y-auto">
            {log.map((entry, i) => (
              <li
                key={`${entry.atMs}-${i}`}
                className="px-4 py-2 grid grid-cols-[64px_8px_1fr] gap-3 items-center border-b-2 border-ink last:border-b-0"
              >
                <span className="font-mono text-meta tabular-nums">{formatClock(entry.atMs)}</span>
                <span className={`size-2 ${KIND_MARK[entry.kind]}`} />
                <span className="font-sans text-body font-medium">{entry.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
