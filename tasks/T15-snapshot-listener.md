# T15 — 訂閱 hook `hooks/useSnapshotListener.ts`

- 里程碑：M1
- 相依：T13、T14
- 預估規模：極小（約 25 行）

## 目標
App 啟動時取一次 snapshot，之後每次後端 emit 都寫進 store。

## 檔案
- 建立：`src/hooks/useSnapshotListener.ts`
- 不可修改：其他所有檔案

## 規格
```ts
import { useEffect } from 'react';
import { getSnapshot, onSnapshot } from '../lib/api';
import { useAppStore } from '../state/store';

/** 在 <App> 最上層呼叫一次。沒有回傳值。 */
export function useSnapshotListener(): void {
  const setSnapshot = useAppStore((s) => s.setSnapshot);

  useEffect(() => {
    let cancelled = false;

    getSnapshot()
      .then((s) => {
        if (!cancelled) setSnapshot(s);
      })
      .catch((err: unknown) => console.error('get_snapshot failed', err));

    const unlistenPromise = onSnapshot((s) => {
      if (!cancelled) setSnapshot(s);
    });

    return () => {
      cancelled = true;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [setSnapshot]);
}
```

重點（不要改掉）：
- `cancelled` 旗標 + cleanup 取消訂閱：React 18 StrictMode 在開發模式會掛載兩次，沒有 cleanup 會訂閱兩份。
- `onSnapshot` 回傳的是 **Promise**，要 `.then(unlisten => unlisten())`。

## 不要做
- 不要用 `setInterval` 輪詢（`api.ts` 已處理瀏覽器假資料）。
- 不要直接 import `@tauri-apps/api`。

## 驗收
```bash
pnpm typecheck
```
（這個 hook 在 T18 接進 App 後才會有畫面可看。）

## 完成後
寫 `tasks/T15-snapshot-listener.report.md`，**貼上真實的指令輸出**。
