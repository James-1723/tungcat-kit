# T22 報告
## 狀態
完成
## 改動檔案
- `src/cat/ParticleSystem.ts` — ParticleSystem 類別，快取方塊粒子系統：重力、彈跳、堆疊、淡出；含 draw 方法
- `src/cat/ParticleSystem.test.ts` — 7 個測試案例：maxParticles 上限、噴射方向、落地靜止、不穿地、堆疊、淡出消失、draw fillRect 次數
## 驗收指令輸出
```
> tungcat@0.1.0 typecheck /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit
> tsc --noEmit

RUN  v4.1.12 /Users/alioth1225/Documents/College/Programming/Seld_Developed Programme/tungcat-kit


 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  17:44:12
   Duration  98ms (transform 18ms, setup 0ms, import 23ms, tests 10ms, environment 0ms)
```
## 阻礙／疑問
無
