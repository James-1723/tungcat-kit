# T26 報告
## 狀態
完成
## 改動檔案
- `src/lib/api.ts` — 修改：
  1. import 加入 `Session`、`TerminateResult` 型別
  2. `getSnapshot` 瀏覽器模式改用 `withoutEaten(mockSnapshot(...))` 濾掉被吃掉的 session
  3. `onSnapshot` setInterval 同理改用 `withoutEaten`
  4. 新增 `terminateSession`、`forceKillSession` 兩個公開函式
  5. 新增 `mockEaten`、`withoutEaten`、`mockKill` 三個瀏覽器假資料輔助函式（共 ~60 行）
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

> tungcat@0.1.0 test /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> vitest run --passWithNoTests

 Test Files  9 passed (9)
      Tests  80 passed (80)
   Start at  18:24:42
   Duration  163ms (transform 302ms, setup 0ms, import 393ms, tests 54ms, environment 0ms)
```
## 阻礙／疑問
無
