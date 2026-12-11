# T24 報告
## 狀態
完成
## 改動檔案
- `src/lib/hitTest.ts` — 新增 `Rect` 介面、`pointInRect` 函式、`CAT_BODY` 常數、`catHitRect` 函式（共 38 行）
- `src/lib/hitTest.test.ts` — 新增 `pointInRect` 與 `catHitRect` 的單元測試（共 32 行）
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  18:24:18
   Duration  89ms (transform 13ms, setup 0ms, import 19ms, tests 2ms, environment 0ms)
```
## 阻礙／疑問
無
