import type React from 'react';
import { useMemo } from 'react';
import { filterSessions, useAppStore } from '../state/store';
import { SessionCard } from './SessionCard';

/** 具名匯出。回傳整個左欄 <aside>（取代 T05 App.tsx 裡的 <aside>）。 */
export function SessionList(): React.JSX.Element {
  const snapshot = useAppStore((s) => s.snapshot);
  const search = useAppStore((s) => s.search);
  const setSearch = useAppStore((s) => s.setSearch);

  const visible = useMemo(
    () => (snapshot ? filterSessions(snapshot.sessions, search) : []),
    [snapshot, search],
  );

  return (
    <aside className="flex flex-col min-h-0 bg-ground grain border-r-2 border-ink">
      <div className="px-4 h-10 flex items-center justify-between border-b-2 border-ink font-mono text-meta uppercase">
        <span>01 · Sessions</span>
        <span>{visible.length}</span>
      </div>
      <div className="p-4">
        <input
          className="brut-input w-full"
          placeholder="搜尋 App…"
          spellCheck={false}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ul className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 flex flex-col gap-3">
        {snapshot === null ? (
          <li className="font-mono text-meta uppercase">Loading…</li>
        ) : visible.length === 0 ? (
          <li className="font-mono text-meta uppercase">No match</li>
        ) : (
          visible.map((s) => <SessionCard key={s.id} session={s} />)
        )}
      </ul>
    </aside>
  );
}
