# T39 報告
## 狀態
完成
## 改動檔案
- `src/components/BottomBar.tsx` — 新增，底欄組件含 EventLog
- `src/components/TopBar.tsx` — 修改，壓力條佔位換成 `<PressureBar />`
- `src/App.tsx` — 修改，底欄 `<footer>` 換成 `<BottomBar />`，移除 `useAppStore` / `formatBytes` 直接引用
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

> tungcat@0.1.0 test /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> vitest run --passWithNoTests

 RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit

 Test Files  14 passed (14)
      Tests  110 passed (110)
   Duration  249ms (transform 528ms, setup 0ms, import 701ms, tests 76ms, environment 1ms)

> tungcat@0.1.0 build /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit && vite build

vite v7.3.8 building client environment for production...
transforming...
✓ 60 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                                     0.39 kB │ gzip:  0.27 kB
dist/assets/index-DVjc2L2t.css                                     22.57 kB │ gzip:  5.44 kB
dist/assets/index-BdKcvSPX.js                                     189.96 kB │ gzip: 56.43 kB
✓ built in 286ms
```
## 阻礙／疑問
無
