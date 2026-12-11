import type React from 'react';
import { useSnapshotListener } from './hooks/useSnapshotListener';
import { TopBar } from './components/TopBar';
import { SessionList } from './components/SessionList';

export default function App(): React.JSX.Element {
  useSnapshotListener();
  return (
    <div className="h-full grid grid-rows-[64px_1fr_56px] grid-cols-[320px_1fr]">
      <TopBar />
      <SessionList />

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
