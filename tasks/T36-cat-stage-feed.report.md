# T36 報告（Planner 執行）
## 狀態
完成。使用者指示由 Planner 直接執行。任務檔的 3 個程式碼區塊原樣寫入，與 scratch 參考實作相同。
## 改動檔案
- `src/cat/feedFx.ts`（新建）
- `src/cat/feedFx.test.ts`（新建）
- `src/components/CatStage.tsx`（整檔替換）
## 驗收指令輸出
```
$ pnpm typecheck        → tsc --noEmit（無錯誤）
$ pnpm vitest run src/cat/feedFx.test.ts → Test Files 1 passed (1) / Tests 2 passed (2)
$ pnpm test             → Test Files 12 passed (12) / Tests 100 passed (100)
$ pnpm build            → ✓ built in 241ms
$ cmp src/sprites/catA.ts reference/catA.ts → 相同
```
## 手動驗收（瀏覽器 1200×780，假資料）
- [x] 拖 Notion 吃掉：貓嚼約 1 秒後從嘴巴往左上噴方塊，回收量 385.1 MB，Notion 從清單消失
- [x] 拖 node 吃掉：頭上出現像素問號，約 2 秒後消失
- [x] 方塊全部消失後，2 秒內 `clearRect` 只被呼叫 5 次（只剩 idle 換格）
- [x] Console 沒有錯誤
## 阻礙／疑問
無
