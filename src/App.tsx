import type React from 'react';

export default function App(): React.JSX.Element {
  return (
    <main className="h-full grid place-items-center p-4 bg-ground grain">
      <section className="brut-panel w-[440px]">
        <header className="bg-ink text-paper px-4 h-12 flex items-center font-display text-title uppercase">
          TungCat
        </header>
        <div className="p-4 flex flex-col gap-3">
          <p className="font-mono text-meta uppercase">FIG. 01 · CAT A</p>
          <p className="font-sans text-body">餵貓，回收記憶體。</p>
          <p className="font-display text-figure">0.0 MB</p>
          <div className="flex justify-end gap-3">
            <button type="button" className="brut-btn brut-btn-paper">Cancel</button>
            <button type="button" className="brut-btn brut-btn-danger">Feed</button>
          </div>
        </div>
      </section>
    </main>
  );
}
