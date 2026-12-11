# T19 報告
## 狀態
完成
## 改動檔案
- `src/cat/drawFrame.ts` — 純函式，把 Cat A 的一格字串陣列畫到 PixelContext，支援連續相同字元合併 fillRect
- `src/cat/drawFrame.test.ts` — 3 個測試案例：合併測試、未知字元略過、真資料面積/次數驗證
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit


 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  17:42:31
   Duration  106ms (transform 29ms, setup 0ms, import 36ms, tests 2ms, environment 0ms)
```
## 阻礙／疑問
無
