# T50 — `CardMenu.tsx` + `CacheFlow.tsx`

- 里程碑：M5
- 相依：T49（`useCacheStore` 和流程函式）、T28（`ConfirmDialog`）
- 預估規模：小（兩個元件共約 125 行，照抄）

## 目標
兩個新元件，這個任務**只建元件**，T51 才放進 `App.tsx`、接到卡片上。

- `CardMenu`：卡片右鍵選單。位置 = 游標；會夾在視窗內（離邊緣至少 8px）。標題列是 App 名稱（墨黑底），只有一個項目「只吃快取」：
  - 鎖住 → 項目停用，下面寫 `LOCKED`
  - 沒有 bundle id → 項目停用，寫 `NO BUNDLE ID`
  - 可以 → 寫 `CACHES → 垃圾桶`
  - 點選單外面、Esc、視窗失焦、視窗縮放 → 關閉。開啟時 focus 在項目上（所以按 Enter 就會選它）。
- `CacheFlow`：依 `flow.phase` 顯示
  - `measuring`：半透明遮罩 + 小框 `MEASURING · <App 名稱>`
  - `confirm`：`ConfirmDialog`（標題「只吃快取」、按鈕「取消」／「吃快取」）
  - `trashing`：透明遮罩（擋住拖曳，看貓吃）

設計 token：`brut-dialog`、`bg-ink`、`text-paper`、`text-mute`、`font-mono text-meta uppercase`、`font-sans text-body font-bold`（都在 `theme.css`，不要寫死色碼）。

## 檔案
- 建立：`src/components/CardMenu.tsx`
- 建立：`src/components/CacheFlow.tsx`
- 不可修改：其他所有檔案

## 規格

### `src/components/CardMenu.tsx`（整個檔案照抄）
```tsx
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
```

### `src/components/CacheFlow.tsx`（整個檔案照抄）
```tsx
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
```

## 不要做
- 不要 default export（Vite fast refresh 需要具名匯出的元件檔只匯出元件）。
- 不要改 `ConfirmDialog.tsx`、`App.tsx`、`SessionCard.tsx`。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm test
pnpm build
```
預期：全部通過，測試仍是 125 項。畫面在 T51 之後由 Planner 驗。

## 完成後
寫 `tasks/T50-card-menu-ui.report.md`，貼真實輸出。
