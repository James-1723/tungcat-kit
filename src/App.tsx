import type React from 'react';

const PLACEHOLDER_SESSIONS: ReadonlyArray<{
  name: string;
  mb: string;
  procs: number;
  locked: boolean;
}> = [
  { name: 'Chrome', mb: '1.8 GB', procs: 14, locked: false },
  { name: 'Slack', mb: '612.0 MB', procs: 5, locked: false },
  { name: 'WindowServer', mb: '402.3 MB', procs: 1, locked: true },
];

export default function App(): React.JSX.Element {
  return (
    <div className="h-full grid grid-rows-[64px_1fr_56px] grid-cols-[320px_1fr]">
      {/* 頂欄 */}
      <header className="col-span-2 flex items-center gap-4 px-4 bg-ink text-paper">
        <h1 className="font-display text-title uppercase">TungCat</h1>
        {/* 壓力條 placeholder：flex-1 的空框 */}
        <div className="flex-1 h-6 border-2 border-paper border-dashed" aria-label="memory pressure" />
        <span className="font-mono text-data tabular-nums">-- / -- GB</span>
      </header>

      {/* 左欄 */}
      <aside className="flex flex-col min-h-0 bg-ground grain border-r-2 border-ink">
        <div className="px-4 h-10 flex items-center justify-between border-b-2 border-ink font-mono text-meta uppercase">
          <span>01 · Sessions</span>
          <span>{PLACEHOLDER_SESSIONS.length}</span>
        </div>
        <div className="p-4">
          <input className="brut-input w-full" placeholder="搜尋 App…" disabled />
        </div>
        <ul className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 flex flex-col gap-3">
          {PLACEHOLDER_SESSIONS.map((s) => (
            <li
              key={s.name}
              className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center ${
                s.locked ? 'brut-card-locked' : ''
              }`}
            >
              <div className="size-10 border-2 border-ink bg-ground text-ink grid place-items-center font-display text-title">
                {s.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <div className="font-sans text-body font-bold truncate">{s.name}</div>
                <div className="font-mono text-meta uppercase">
                  {s.locked ? 'Locked · System' : `${s.procs} proc`}
                </div>
              </div>
              <div className="font-mono text-data tabular-nums">{s.mb}</div>
            </li>
          ))}
        </ul>
      </aside>

      {/* 舞台 */}
      <section className="relative bg-ground grain grid place-items-center">
        <p className="absolute left-4 top-4 font-mono text-meta uppercase">FIG. 01 · Cat A</p>
        <p className="font-display text-display uppercase">Cat stage</p>
        {/* 地面線：距底 15% 的 2px 墨線 */}
        <div className="absolute left-0 right-0 bottom-[15%] border-t-2 border-ink" />
      </section>

      {/* 底欄 */}
      <footer className="col-span-2 flex items-center gap-4 px-4 bg-paper border-t-2 border-ink">
        <span className="font-mono text-meta uppercase">Reclaimed</span>
        <span className="font-display text-figure whitespace-nowrap">0.0 MB</span>
        <span className="ml-auto font-mono text-meta uppercase text-ink-soft">Log · 事件紀錄會出現在這裡</span>
      </footer>
    </div>
  );
}
