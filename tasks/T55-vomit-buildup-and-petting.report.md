# T55 報告
## 狀態
完成
## 改動檔案
- `src/cat/feedFx.ts` — 修改 import 加入 `ActionId`；新增 `SWEAT_FRAMES`、`SWEAT_AT`、`PET_BOUNCE_MS`、`PETTABLE_ACTIONS` 匯出
- `src/components/CatStage.tsx` — 9 處改動：(B1) 匯入 FloaterSystem / SWEAT_FRAMES / PETTABLE_ACTIONS / pointInRect；(B2) 建立 floaters 實例；(B3) 新增 petUntil 變數；(B4) vomit onFrame 冒冷汗；(B5) 新 cue 時重設 last 修正醞釀跳幀 bug；(B6) tick 更新 floaters；(B7) 貓被戳時往上跳 + 畫 floaters；(B8) 新增 pointerdown/pointermove 事件監聽；(B9) cleanup 移除事件監聽
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

> tungcat@0.1.0 test /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> vitest run --passWithNoTests

 RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit

 Test Files  16 passed (16)
      Tests  131 passed (131)
   Start at  22:19:09
   Duration  263ms (transform 606ms, setup 0ms, import 819ms, tests 96ms, environment 1ms)

> tungcat@0.1.0 build /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit && vite build

vite v7.3.8 building client environment for production...
transforming...
✓ 65 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                                     0.39 kB │ gzip:  0.27 kB
dist/assets/space-grotesk-vietnamese-700-normal-DMty7AZE.woff2      4.20 kB
dist/assets/space-grotesk-vietnamese-500-normal-BmEvtly_.woff2      4.32 kB
dist/assets/ibm-plex-mono-symbols2-500-normal-B2uDemCZ.woff         4.50 kB
dist/assets/ibm-plex-mono-symbols2-500-normal-CRFf0Fns.woff2        5.35 kB
dist/assets/space-grotesk-vietnamese-700-normal-Duxec5Rn.woff       5.59 kB
dist/assets/ibm-plex-mono-vietnamese-500-normal-Cg78iyWS.woff       5.59 kB
dist/assets/space-grotesk-vietnamese-500-normal-BTqKIpxg.woff       5.72 kB
dist/assets/ibm-plex-mono-cyrillic-ext-500-normal-BIfNGwUT.woff     5.77 kB
dist/assets/ibm-plex-mono-cyrillic-ext-500-normal-BqneJy0T.woff2    6.97 kB
dist/assets/ibm-plex-mono-cyrillic-500-normal-DIARdMoL.woff         7.20 kB
dist/assets/ibm-plex-mono-cyrillic-500-normal-meemRoWI.woff2        8.46 kB
dist/assets/archivo-black-latin-ext-400-normal--j5WRK12.woff        8.78 kB
dist/assets/ibm-plex-mono-latin-ext-500-normal-D1kGTuuX.woff       11.75 kB
dist/assets/space-grotesk-latin-ext-700-normal-BQnZhY3m.woff2      11.99 kB
dist/assets/space-grotesk-latin-ext-500-normal-DUe3BAxM.woff2      12.27 kB
dist/assets/space-grotesk-latin-700-normal-RjhwGPKo.woff2          12.84 kB
dist/assets/archivo-black-latin-400-normal-HW9MwEcM.woff           13.00 kB
dist/assets/ibm-plex-mono-latin-500-normal-DRBRHyJ.woff           13.13 kB
dist/assets/space-grotesk-latin-500-normal-lFtlQH6.woff2          13.31 kB
dist/assets/ibm-plex-mono-latin-ext-500-normal-DWtoVZb.woff2      14.90 kB
dist/assets/archivo-black-latin-ext-400-normal-DQAASfvW.woff2      14.33 kB
dist/assets/ibm-plex-mono-latin-500-normal-DCkSIos.woff2          14.90 kB
dist/assets/space-grotesk-latin-700-normal-Cws-cCU.woff           16.42 kB
dist/assets/space-grotesk-latin-ext-700-normal-HVC-SBdx.woff       16.46 kB
dist/assets/space-grotesk-latin-ext-500-normal-3dg-Tiw9.woff       16.79 kB
dist/assets/space-grotesk-latin-500-normal-CNSSEh.woff           16.99 kB
dist/assets/archivo-black-latin-400-normal-BTV-TQR.woff2          18.60 kB
dist/assets/index-CM75qvHc.css                                     23.46 kB │ gzip:  5.59 kB
dist/assets/index-C-wexukv.js                                     198.11 kB │ gzip: 59.41 kB
✓ built in 299ms
```
## 阻礙／疑問
無
