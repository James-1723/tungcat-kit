# T02 報告
## 狀態
完成
## 改動檔案
- index.html — 建立前端入口頁面
- src/main.tsx — 建立 React 入口點
- src/App.tsx — 建立主要內容元件
## 驗收指令輸出
```bash
pnpm typecheck
pnpm build
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

> tungcat@0.1.0 build /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit && vite build

vite v7.3.8 building client environment for production...
transforming...
✓ 27 modules transformed.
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
dist/assets/ibm-plex-mono-vietnamese-500-normal-Cz4OjMys.woff2      6.01 kB
dist/assets/ibm-plex-mono-cyrillic-ext-500-normal-BqneJy0T.woff2    6.97 kB
dist/assets/ibm-plex-mono-cyrillic-500-normal-DIARdMoL.woff         7.20 kB
dist/assets/ibm-plex-mono-cyrillic-500-normal-meemRoWI.woff2        8.46 kB
dist/assets/archivo-black-latin-ext-400-normal--j5WRK12.woff        8.78 kB
dist/assets/ibm-plex-mono-latin-ext-500-normal-D1kGTuuX.woff       11.75 kB
dist/assets/space-grotesk-latin-ext-700-normal-BQnZhY3m.woff2      11.99 kB
dist/assets/space-grotesk-latin-ext-500-normal-DUe3BAxM.woff2      12.27 kB
dist/assets/space-grotesk-latin-700-normal-RjhwGPKo.woff2          12.84 kB
dist/assets/archivo-black-latin-400-normal-HW9MwEcM.woff           13.00 kB
dist/assets/ibm-plex-mono-latin-500-normal-DRBRHyJt.woff           13.13 kB
dist/assets/space-grotesk-latin-500-normal-lFbtlQH6.woff2          13.31 kB
dist/assets/ibm-plex-mono-latin-ext-500-normal-DWtoqVZb.woff2      13.40 kB
dist/assets/archivo-black-latin-ext-400-normal-DQAASfvW.woff2      14.33 kB
dist/assets/ibm-plex-mono-latin-500-normal-DCk7SIos.woff2          14.90 kB
dist/assets/space-grotesk-latin-700-normal-CwsQ-cCU.woff           16.42 kB
dist/assets/space-grotesk-latin-ext-700-normal-HVCqSBdx.woff       16.46 kB
dist/assets/space-grotesk-latin-ext-500-normal-3dgZTiw9.woff       16.79 kB
dist/assets/space-grotesk-latin-500-normal-CNSSEhBt.woff           16.99 kB
dist/assets/archivo-black-latin-400-normal-BTVu2TQR.woff2          18.60 kB
dist/assets/index-Dl7OlAD0.css                                     20.32 kB │ gzip:  4.95 kB
dist/assets/index-DWx5vN1d.js                                     143.42 kB │ gzip:  46.30 kB
✓ built in 245ms
