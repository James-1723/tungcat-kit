這一輪你自己做（不交給 Pi）：把 Cat A 放進專案。TungCat 只有這一隻貓。

1. 把 `reference/catA.ts` **原封不動複製**成 `src/sprites/catA.ts`，不要重新排版，也不要改任何像素字元。
2. 寫 `src/sprites/catA.test.ts`（vitest），檢查以下幾點：
   - 每一格都是 28×20
   - 每個字元不是 `.` 就要在 `CAT_A_PALETTE` 裡
   - 每段動畫 `frames.length === durations.length`
   - 五個動作都存在：idle、lick、stretch、eat、vomit
3. 在 `docs/SPRITES.md` 寫下：尺寸、對齊規則（腳底貼地、水平置中、整數倍放大），以及動畫和 App 事件的對應：
   - 待機 → `idle` 循環，每 6–15 秒隨機插入一次 `lick` 或 `stretch`
   - 拖曳的卡片 hover 到貓身上 → 停在 `eat` 的 index 1（低頭張嘴那一格）
   - 確認餵食 → 播完整的 `eat`；行程結束成功後 → 播 `vomit`，在 index 5 噴出快取方塊
   - 行程結束失敗 → 回到 `idle`，貓頭上顯示問號
4. 規劃接下來給 Pi 的任務，並寫成任務檔（每個任務只碰 1–2 個檔案）：
   - `drawFrame(ctx, frame, palette, x, y, px)`：純函式
   - `CatAnimator` class：`play(action, { loop?, onFrame?, onEnd? })`、`update(dt)`、`currentFrame()`，不碰 DOM
   - `ParticleSystem`：`cacheBlock` 粒子，有重力、落地彈跳、堆疊、淡出；顏色用調色盤的 C／c
   - `<CatStage>` React 元件：canvas、resize、devicePixelRatio、地面線、接收「吃」「吐」事件

不需要切換貓的 UI。
