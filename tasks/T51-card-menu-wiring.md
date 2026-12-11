# T51 — 卡片右鍵接上選單；`App` 放入 `CardMenu`、`CacheFlow`

- 里程碑：M5
- 相依：T50
- 預估規模：很小（約 10 行）

## 目標
- 在 Session 卡片上按右鍵（或 Control＋點）→ 不出現瀏覽器預設選單，改開 `CardMenu`。鎖住的卡片也會開（選單項目是停用的，讓使用者知道為什麼）。
- `App.tsx` 畫出 `<CardMenu />`、`<CacheFlow />`。

## 檔案
- 修改：`src/components/SessionCard.tsx`
- 修改：`src/App.tsx`
- 不可修改：其他所有檔案

## 規格

### `src/components/SessionCard.tsx`
1. `import { useSessionIcon } from '../state/icons';` **下面**加一行：
```ts
import { openCardMenu } from '../state/cacheFlow';
```
2. `<li>` 的 `onPointerDown={locked ? undefined : onPointerDown}` **下面**加：
```tsx
      onContextMenu={(e) => {
        e.preventDefault();
        openCardMenu(session, e.clientX, e.clientY);
      }}
```
（右鍵的 pointerdown 是 `button === 2`，`usePointerDrag` 已經會忽略，不會開始拖曳。）

### `src/App.tsx`
1. `import { FeedFlow } from './components/FeedFlow';` **下面**加兩行：
```ts
import { CardMenu } from './components/CardMenu';
import { CacheFlow } from './components/CacheFlow';
```
2. `<FeedFlow />` **下面**加兩行：
```tsx
      <CardMenu />
      <CacheFlow />
```

## 不要做
- 不要改 `usePointerDrag.ts`、`store.ts`。
- 不要在其他地方攔 `contextmenu`。

## 驗收
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（`pnpm dev`，一般瀏覽器假資料；Planner 也會驗）：
- [ ] Chrome 卡片按右鍵 → 選單出現在游標位置，寫 `CACHES → 垃圾桶`
- [ ] 按「只吃快取」→ 短暫 `MEASURING` → 確認框「讓貓吃掉「Google Chrome」的快取（…）？」
- [ ] 按「吃快取」→ 貓嚼、吐藍色方塊；底欄紀錄「吃掉 Google Chrome 的快取，… 移到垃圾桶」；`RECLAIMED` 數字不變
- [ ] 再對 Chrome 做一次 → 紀錄「Google Chrome 沒有快取可以吃」，貓頭上問號
- [ ] WindowServer（鎖住）按右鍵 → 項目灰色，寫 `LOCKED`
- [ ] Slack → 紀錄錯誤一行；Esc 或點外面可以關選單

## 完成後
寫 `tasks/T51-card-menu-wiring.report.md`，貼真實輸出；手動項目沒做就寫「沒做」。
