# T47 報告
## 狀態
完成
## 改動檔案
- `src/cat/CatAnimator.ts` — 新增 `msUntilNextFrame()` 方法
- `src/cat/CatAnimator.test.ts` — 新增 `msUntilNextFrame` 測試（共 10 個測試）
- `src/components/CatStage.tsx` — 覆寫整份檔案：加入 `MAX_DT_MS`、`timer`／`running` 變數、`wake()`、閒置時 `setTimeout` 睡到下一次換格
## 驗收指令輸出
```
# pnpm typecheck
（無輸出，通過）

# pnpm vitest run src/cat/CatAnimator.test.ts
Test Files  1 passed (1)
Tests  10 passed (10)

# pnpm test
Test Files  14 passed (14)
Tests  111 passed (111)

# pnpm build
✓ 61 modules transformed
✓ built in 297ms
```
## 阻礙／疑問
無
