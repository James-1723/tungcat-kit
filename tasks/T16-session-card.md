# T16 — `components/SessionCard.tsx`

- 里程碑：M1
- 相依：T04 ✅、T05 ✅
- 預估規模：小（約 40 行）

## 目標
把 T05 寫死在 `App.tsx` 的示範卡片，改成吃真正 `Session` 資料的元件（外觀完全一樣）。

## 檔案
- 建立：`src/components/SessionCard.tsx`
- 不可修改：其他所有檔案（`App.tsx` 在 T18 才改）

## 規格
```tsx
import type React from 'react';
import type { LockReason, Session } from '../types/ipc';
import { formatBytes } from '../lib/format';

/** 鎖住時 meta 行顯示的文字（CSS 會轉大寫）。 */
const LOCK_LABEL: Record<LockReason, string> = {
  systemProcess: 'Locked · System',
  rootOwned: 'Locked · Other user',
  selfApp: 'Locked · TungCat',
};

export interface SessionCardProps {
  session: Session;
}

/** 具名匯出（不要 default export）。回傳一個 <li>，由 SessionList 包在 <ul> 裡。 */
export function SessionCard({ session }: SessionCardProps): React.JSX.Element;
```

結構與 class（與 T05 相同，只把資料換掉）：
```tsx
<li
  className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center ${locked ? 'brut-card-locked' : ''}`}
  title={session.bundlePath ?? session.id}
  aria-disabled={locked}
>
  <div className="size-10 border-2 border-ink bg-ground text-ink grid place-items-center font-display text-title">
    {首字母，轉大寫}
  </div>
  <div className="min-w-0">
    <div className="font-sans text-body font-bold truncate">{session.name}</div>
    <div className="font-mono text-meta uppercase">
      {鎖住 ? LOCK_LABEL[session.lock] : `${session.processCount} proc`}
    </div>
  </div>
  <div className="font-mono text-data tabular-nums">{formatBytes(session.memoryBytes)}</div>
</li>
```
- `locked = session.lock !== null`
- 首字母：`session.name.charAt(0).toUpperCase()`
- 樣式規則見 `docs/DESIGN_TOKENS.md` §6「Session 卡片」；只用 token class，不寫色碼。

## 不要做
- 不要加拖曳、onClick、state（M3 才做）。
- 不要加圖示載入（M4 才做）。
- 不要 default export。

## 驗收
```bash
pnpm typecheck
```

## 完成後
寫 `tasks/T16-session-card.report.md`，**貼上真實的指令輸出**。
