import type React from 'react';
import { useSnapshotListener } from './hooks/useSnapshotListener';
import { TopBar } from './components/TopBar';
import { SessionList } from './components/SessionList';
import { CatStage } from './components/CatStage';
import { BottomBar } from './components/BottomBar';
import { DragGhost } from './components/DragGhost';
import { FeedFlow } from './components/FeedFlow';
import { CardMenu } from './components/CardMenu';
import { CacheFlow } from './components/CacheFlow';

export default function App(): React.JSX.Element {
  useSnapshotListener();
  return (
    <div className="h-full grid grid-rows-[64px_1fr_56px] grid-cols-[320px_1fr]">
      <TopBar />
      <SessionList />

      {/* 舞台 */}
      <section className="relative bg-ground grain grid place-items-center">
        <p className="absolute left-4 top-4 font-mono text-meta uppercase">FIG. 01 · Cat A</p>
        <CatStage />
        {/* 地面線：距底 15% 的 2px 墨線 */}
        <div className="absolute left-0 right-0 bottom-[15%] border-t-2 border-ink" />
      </section>

      <BottomBar />

      <DragGhost />
      <FeedFlow />
      <CardMenu />
      <CacheFlow />
    </div>
  );
}
