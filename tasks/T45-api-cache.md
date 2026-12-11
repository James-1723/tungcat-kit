# T45 — `api.ts`：`getCacheInfo` / `trashCache`

- 里程碑：M5
- 相依：T42（`api.ts` 現在的樣子）
- 預估規模：小（約 60 行，照抄）

## 目標
前端呼叫「只吃快取」的兩個後端 command。在一般瀏覽器（`pnpm dev`）裡用假資料：
- Slack → reject（測失敗路徑）
- Notion、沒有 `bundleId` 的、已經吃過的 → `null`（測「沒有快取」）
- 其他 → `memoryBytes × 0.4` 的假快取

## 檔案
- 修改：`src/lib/api.ts`
- 不可修改：其他所有檔案

## 規格

1. import 清單裡，`type CommandArgs,` **上面**加兩行：
```ts
  type CacheInfo,
  type CacheTrashResult,
```

2. 在 `// ───── 以下只在瀏覽器（假資料）中使用 ─────` 這一行的**上面**加（照抄）：
```ts
/** `~/Library/Caches/<bundleId>` 的大小；沒有快取（或資料夾是空的）回傳 null。 */
export function getCacheInfo(session: Session): Promise<CacheInfo | null> {
  if (!inTauri()) return mockCacheInfo(session);
  return call(COMMANDS.getCacheInfo, { sessionId: session.id });
}

/** 把快取資料夾移到垃圾桶（不是直接刪除）。只在使用者按下確認後呼叫。 */
export function trashCache(session: Session): Promise<CacheTrashResult> {
  if (!inTauri()) return mockTrashCache(session);
  return call(COMMANDS.trashCache, { sessionId: session.id });
}
```

3. 檔尾追加（照抄）：
```ts
/** 瀏覽器模式下「快取已被吃掉」的 session id；之後 mockCacheInfo 回傳 null。 */
const mockTrashed = new Set<string>();

/** 假的快取大小 = memoryBytes 的 40%（等 300ms）。Notion、已吃過的、沒有 bundleId 的回傳 null；Slack reject（測失敗路徑）。 */
function mockCacheInfo(session: Session): Promise<CacheInfo | null> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (session.id.includes('slack')) {
        reject(`os-error: mock failure for ${session.name}`);
        return;
      }
      if (session.bundleId === null || session.id === 'notion.id' || mockTrashed.has(session.id)) {
        resolve(null);
        return;
      }
      resolve({
        sessionId: session.id,
        bundleId: session.bundleId,
        path: `/Users/cam/Library/Caches/${session.bundleId}`,
        bytes: Math.round(session.memoryBytes * 0.4),
      });
    }, 300);
  });
}

/** 假的移到垃圾桶（等 600ms）。 */
function mockTrashCache(session: Session): Promise<CacheTrashResult> {
  return mockCacheInfo(session).then((info) => {
    if (info === null) throw `no-cache: ${session.name}`;
    return new Promise((resolve) => {
      window.setTimeout(() => {
        mockTrashed.add(session.id);
        resolve({ sessionId: session.id, path: info.path, trashedBytes: info.bytes });
      }, 600);
    });
  });
}
```

## 不要做
- 不要改 `src/types/ipc.ts`。
- 不要改其他函式。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm test
```
預期：typecheck 通過；測試數量不變（111 項）。

## 完成後
寫 `tasks/T45-api-cache.report.md`，貼真實輸出。
