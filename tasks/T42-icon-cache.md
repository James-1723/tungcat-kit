# T42 — 前端圖示：`getSessionIcon` + 快取 hook

- 里程碑：M4
- 相依：T26（`api.ts` 的假資料結構）
- 預估規模：小（api 15 行 + icons.ts 70 行 + 測試 40 行）

## 目標
- `api.ts` 加 `getSessionIcon(sessionId)`：Tauri 裡呼叫後端；瀏覽器裡回傳假圖示（Notion 故意回傳 `null`，用來測首字母備援）。
- 新的 `state/icons.ts`：每個 session id **只呼叫後端一次**（包含失敗與 `null` 也快取，不重試），並提供卡片用的 hook `useSessionIcon(session)`。
- 這個任務**不改卡片**，T43 才接。

## 檔案
- 修改：`src/lib/api.ts`
- 建立：`src/state/icons.ts`
- 建立：`src/state/icons.test.ts`
- 不可修改：其他所有檔案

## 規格

### `src/lib/api.ts`
1. 在 `// ───── 以下只在瀏覽器（假資料）中使用 ─────` 這一行的**上面**加（照抄）：
```ts
/** App 圖示（`data:image/png;base64,...`）；拿不到回傳 null。只有 bundlePath 不是 null 的 session 才需要呼叫。 */
export function getSessionIcon(sessionId: string): Promise<string | null> {
  if (!inTauri()) return Promise.resolve(mockIcon(sessionId));
  return call(COMMANDS.getSessionIcon, { sessionId });
}
```

2. 檔尾追加（照抄）：
```ts
/** 假圖示：Notion 故意回傳 null（測首字母備援），其他回傳一個 SVG 色塊。 */
function mockIcon(sessionId: string): string | null {
  if (sessionId === 'notion.id') return null;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
    '<rect width="32" height="32" rx="7" fill="#5C8EB3"/><circle cx="16" cy="16" r="8" fill="#F5F2EB"/></svg>';
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
```

`COMMANDS.getSessionIcon` 已經在 `src/types/ipc.ts` 裡，不用改型別檔。假圖示的色碼只在假資料裡，元件不可以寫色碼。

### `src/state/icons.ts`（照抄）
```ts
import { useEffect, useState } from 'react';
import type { Session } from '../types/ipc';
import { getSessionIcon } from '../lib/api';

/** 依 session id 取圖示的函式（測試時可注入假的）。 */
export type IconFetcher = (sessionId: string) => Promise<string | null>;

/** 進行中或已完成的請求：同一個 id 只會呼叫後端一次。 */
const pending = new Map<string, Promise<string | null>>();
/** 已經拿到的結果（null = 拿不到，用首字母）。卡片重新掛載時可以同步取用，不會閃。 */
const resolved = new Map<string, string | null>();

/**
 * 取圖示（有快取）。fetcher 失敗（reject）當作 null，也會被快取，不會一直重試。
 */
export function loadIcon(sessionId: string, fetcher: IconFetcher = getSessionIcon): Promise<string | null> {
  const existing = pending.get(sessionId);
  if (existing) return existing;
  const p = fetcher(sessionId)
    .catch(() => null)
    .then((url) => {
      resolved.set(sessionId, url);
      return url;
    });
  pending.set(sessionId, p);
  return p;
}

/** 已經拿到的結果：undefined = 還沒拿到；null = 拿不到。 */
export function peekIcon(sessionId: string): string | null | undefined {
  return resolved.get(sessionId);
}

/** 只給測試用：清空快取。 */
export function clearIconCache(): void {
  pending.clear();
  resolved.clear();
}

/**
 * 卡片用的 hook：回傳圖示 data URL，或 null（還沒拿到／拿不到／不是 App bundle）。
 * bundlePath 是 null 的 session 不呼叫後端。
 */
export function useSessionIcon(session: Session): string | null {
  const id = session.id;
  const eligible = session.bundlePath !== null;
  const [url, setUrl] = useState<string | null>(() => peekIcon(id) ?? null);

  useEffect(() => {
    if (!eligible) return;
    let alive = true;
    setUrl(peekIcon(id) ?? null);
    void loadIcon(id).then((u) => {
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [id, eligible]);

  return eligible ? url : null;
}
```

### `src/state/icons.test.ts`（照抄）
```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { clearIconCache, loadIcon, peekIcon } from './icons';

beforeEach(() => clearIconCache());

describe('loadIcon', () => {
  it('同一個 id 只呼叫 fetcher 一次', async () => {
    const fetcher = vi.fn(async (id: string) => `data:${id}`);
    const [a, b] = await Promise.all([loadIcon('x', fetcher), loadIcon('x', fetcher)]);
    expect(a).toBe('data:x');
    expect(b).toBe('data:x');
    await loadIcon('x', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('拿到後 peekIcon 可同步取用；還沒拿到是 undefined', async () => {
    expect(peekIcon('y')).toBeUndefined();
    await loadIcon('y', async () => 'data:y');
    expect(peekIcon('y')).toBe('data:y');
  });

  it('null 和 reject 都快取成 null，不重試', async () => {
    const nullFetcher = vi.fn(async () => null);
    expect(await loadIcon('n', nullFetcher)).toBeNull();
    expect(peekIcon('n')).toBeNull();

    const failing = vi.fn(async () => {
      throw new Error('boom');
    });
    expect(await loadIcon('f', failing)).toBeNull();
    expect(await loadIcon('f', failing)).toBeNull();
    expect(failing).toHaveBeenCalledTimes(1);
    expect(peekIcon('f')).toBeNull();
  });
});
```

## 不要做
- 不要改 `src/types/ipc.ts`、`store.ts`、`SessionCard.tsx`。
- 不要把圖示放進 Zustand store（圖示快取是模組層級的 Map，刻意不觸發整個 store 重新渲染）。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm vitest run src/state/icons.test.ts
pnpm test
pnpm build
```
手動：這個任務畫面上看不到變化（T43 才接上），不用手動測。

## 完成後
寫 `tasks/T42-icon-cache.report.md`，**貼上真實的指令輸出**（不是摘要）和手動勾選結果。
