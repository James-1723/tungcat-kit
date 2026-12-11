# T38 — 事件紀錄（EventLog）+ `formatClock`

- 里程碑：M4
- 相依：T25（store 的 `log`）
- 預估規模：小（format 10 行 + 測試 8 行 + 元件 85 行）

## 目標
底欄右半部的事件紀錄元件：平常顯示**最新一筆**（時間、類型方塊、文字），右邊一顆「LOG · N」按鈕，按下往上展開最近 50 筆的面板。這個任務**只建立元件**，接進底欄是 T39。

類型方塊（8px 正方形）：`ok` = `bg-ink`、`info` = `bg-mute`、`error` = `bg-stamp`。

## 檔案
- 修改：`src/lib/format.ts`（檔尾**追加** `formatClock`，其他函式不要動）
- 修改：`src/lib/format.test.ts`（改 import 那一行 + 檔尾追加一個 `describe`）
- 建立：`src/components/EventLog.tsx`
- 不可修改：其他所有檔案（**`App.tsx` 不要動**，T39 才接）

## 規格

### `src/lib/format.ts`：檔尾追加（照抄）
```ts
/**
 * 事件紀錄的時間：本地時間 `HH:MM:SS`（24 小時制，補零）。
 * 例：formatClock(new Date(2026, 0, 2, 3, 4, 5).getTime()) → "03:04:05"
 */
export function formatClock(atMs: number): string {
  const d = new Date(atMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
```

### `src/lib/format.test.ts`
第 2 行 import 改成：
```ts
import { formatBytes, formatClock, formatPercent, formatUsedTotal } from './format';
```
檔尾追加（照抄）：
```ts
describe('formatClock', () => {
  it('本地時間 HH:MM:SS，補零、24 小時制', () => {
    expect(formatClock(new Date(2026, 0, 2, 3, 4, 5).getTime())).toBe('03:04:05');
    expect(formatClock(new Date(2026, 11, 31, 23, 59, 9).getTime())).toBe('23:59:09');
  });
});
```

### `src/components/EventLog.tsx`（照抄）
- store 已經有 `log: LogEntry[]`（新的在前，最多 50 筆）和 `LogKind = 'info' | 'ok' | 'error'`，直接用。
- 面板用 `brut-dialog`（紙白、2px 墨框），絕對定位在按鈕上方 10px（`bottom-[calc(100%+10px)]`），`z-30`（比確認對話框的 `z-40` 低）。
- `Esc` 關閉面板；沒有紀錄時按鈕 `disabled`（theme 會自動變虛線樣式）。

```tsx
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
```

## 不要做
- 不要改 `store.ts`、`App.tsx`、`theme.css`。
- 不要改 `format.ts` 既有的函式。
- 不要用 `toLocaleTimeString`（不同語系輸出不一樣）；照抄 `formatClock`。
- 不要加 `transition-*` / `animate-*`；不要新增依賴。

## 驗收
自動：
```bash
pnpm typecheck
pnpm vitest run src/lib/format.test.ts
pnpm test
pnpm build
```
手動：這個任務畫面上看不到變化（T39 才接上），不用手動測。

## 完成後
寫 `tasks/T38-event-log.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
