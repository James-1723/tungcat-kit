# T20 報告
## 狀態
完成
## 改動檔案
- `src/cat/CatAnimator.ts` — CatAnimator 類別，不碰 DOM、不用計時器的動畫狀態機，支援 play/hold/update
- `src/cat/CatAnimator.test.ts` — 9 個測試案例：初始值、逐幀推進、跨多格、循環、非循環 onEnd、onFrame 順序、onEnd 內接播、hold、負/零 dt
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit


 Test Files  1 passed (1)
      Tests  9 passed (9)
   Start at  17:43:07
   Duration  92ms (transform 26ms, setup 0ms, import 32ms, tests 2ms, environment 0ms)
```
## 阻礙／疑問
無
