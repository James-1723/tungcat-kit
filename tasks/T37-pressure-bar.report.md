# T37 報告
## 狀態
完成
## 改動檔案
- `src/lib/pressureBars.ts` — 建立：壓力條邏輯函式（filledBars、barTones、BAR_HEIGHTS）
- `src/lib/pressureBars.test.ts` — 建立：6 個測試（filledBars、barTones、BAR_HEIGHTS）
- `src/components/PressureBar.tsx` — 建立：PressureBar 元件（20 根直條 + 壓力標籤）
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck
> tsc --noEmit
(no output)

RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  20:08:37
   Duration  90ms (transform 18ms, setup 0ms, import 23ms, tests 2ms, environment 0ms)

> tungcat@0.1.0 test
> vitest run --passWithNoTests

 Test Files  13 passed (13)
      Tests  106 passed (106)
   Start at  20:08:40
   Duration  235ms (transform 450ms, setup 0ms, import 624ms, tests 76ms, environment 1ms)

> tungcat@0.1.0 build
> tsc --noEmit && vite build
vite v7.3.8 building client environment for production...
✓ 56 modules transformed.
✓ built in 283ms
```
## 阻礙／疑問
無
