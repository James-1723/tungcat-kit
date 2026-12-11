import type React from 'react';
import { useEffect, useRef } from 'react';
import { canEatCache, closeCardMenu, startCacheFlow, useCacheStore } from '../state/cacheFlow';

/** 選單寬度（px），和 className 的 w-60 一致；用來避免選單超出視窗右緣。 */
const MENU_W = 240;
/** 選單大約高度（px），用來避免超出視窗下緣。 */
const MENU_H = 104;
/** 離視窗邊緣至少幾 px。 */
const EDGE = 8;

/**
 * 具名匯出。卡片右鍵選單（store 的 menu 是 null 就不畫）。
 * 點選單外面、按 Esc、視窗失焦或縮放都會關閉。開啟時 focus 在第一個項目。
 */
export function CardMenu(): React.JSX.Element | null {
  const menu = useCacheStore((s) => s.menu);
  const itemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (menu === null) return;
    itemRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCardMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', closeCardMenu);
    window.addEventListener('resize', closeCardMenu);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', closeCardMenu);
      window.removeEventListener('resize', closeCardMenu);
    };
  }, [menu]);

  if (menu === null) return null;
  const { session } = menu;
  const enabled = canEatCache(session);
  const left = Math.max(EDGE, Math.min(menu.x, window.innerWidth - MENU_W - EDGE));
  const top = Math.max(EDGE, Math.min(menu.y, window.innerHeight - MENU_H - EDGE));

  return (
    <div
      className="fixed inset-0 z-40"
      onPointerDown={closeCardMenu}
      onContextMenu={(e) => {
        e.preventDefault();
        closeCardMenu();
      }}
    >
      <div
        role="menu"
        aria-label={`${session.name} 選單`}
        className="brut-dialog absolute w-60"
        style={{ left, top }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="h-8 px-3 flex items-center bg-ink text-paper font-mono text-meta uppercase">
          <span className="truncate">{session.name}</span>
        </div>
        <button
          ref={itemRef}
          type="button"
          role="menuitem"
          disabled={!enabled}
          className="w-full px-3 py-2 flex flex-col items-start text-left outline-none hover:bg-ink hover:text-paper focus-visible:bg-ink focus-visible:text-paper disabled:text-mute disabled:hover:bg-transparent disabled:cursor-not-allowed"
          onClick={() => void startCacheFlow(session)}
        >
          <span className="font-sans text-body font-bold">只吃快取</span>
          <span className="font-mono text-meta uppercase">
            {session.lock !== null ? 'Locked' : session.bundleId === null ? 'No bundle id' : 'Caches → 垃圾桶'}
          </span>
        </button>
      </div>
    </div>
  );
}
