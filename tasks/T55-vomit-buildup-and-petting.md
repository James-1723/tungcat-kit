# T55 — 吐之前完整醞釀（修計時）+ 吐前冒冷汗 + 戳貓冒愛心

- 里程碑：M6
- 相依：T54（`src/cat/floaters.ts`）
- 預估規模：小（約 70 行改動）

## 目標
1. **修 bug**：吐（vomit）動畫的開頭醞釀被跳過了。原因：貓閒置時 `tick` 會睡到下一次換格（最長數百毫秒），新的 cue（eat → vomit）進來呼叫 `animator.play()` 後，下一次 `tick` 用的 `dt = now - last` 把睡掉的那段時間整個算給新動畫，於是 vomit 第 0 格（230 ms）幾乎沒播到，eat 第 0 格也一樣。修法：收到新 cue 時把 `last` 重設成現在。
2. vomit 醞釀的第 1、3 格（拱背）頭旁冒一滴冷汗。
3. 用滑鼠左鍵點貓（待機／舔毛／伸懶腰時）→ 點擊處冒 3 顆愛心，貓往上跳 1 個 sprite 像素 180 ms；游標移到貓身上變成手指。

## 檔案
- 修改：`src/cat/feedFx.ts`
- 修改：`src/components/CatStage.tsx`
- 不可修改：其他所有檔案（`floaters.ts`、`catA.ts`、`ParticleSystem.ts`、`CatAnimator.ts`、store 都不要動）

## 規格

### A. `src/cat/feedFx.ts`
1. 第一行改成：
```ts
import type { ActionId, Frame } from '../sprites/catA';
```
2. 檔案**最後面**加上：
```ts

/** vomit 醞釀時（這幾格）冒冷汗。 */
export const SWEAT_FRAMES: readonly number[] = [1, 3];

/** 冷汗冒出的位置（sprite 格子座標，頭的左上方）。 */
export const SWEAT_AT = { col: 8, row: 6 } as const;

/** 戳貓時，貓往上跳 1 個 sprite 像素，維持多久（毫秒）。 */
export const PET_BOUNCE_MS = 180;

/** 只有這些動作中可以戳貓（吃、吐、張嘴等餵食的時候不行）。 */
export const PETTABLE_ACTIONS: readonly ActionId[] = ['idle', 'lick', 'stretch'];
```

### B. `src/components/CatStage.tsx`（共 9 處，照順序改；每處「找到」的文字在檔案裡只出現一次）

**B1** 找到：
```ts
import { CAT_MOUTH, CONFUSED_MS, QUESTION_AT, QUESTION_GLYPH, particleCount } from '../cat/feedFx';
import { catHitRect } from '../lib/hitTest';
```
換成：
```ts
import {
  CAT_MOUTH,
  CONFUSED_MS,
  PET_BOUNCE_MS,
  PETTABLE_ACTIONS,
  QUESTION_AT,
  QUESTION_GLYPH,
  SWEAT_AT,
  SWEAT_FRAMES,
  particleCount,
} from '../cat/feedFx';
import { FloaterSystem } from '../cat/floaters';
import { catHitRect, pointInRect } from '../lib/hitTest';
```

**B2** 找到：
```ts
    const playIdle = () => animator.play('idle', { loop: true });
```
在它**上面**加一行：
```ts
    const floaters = new FloaterSystem();
```

**B3** 找到：
```ts
    let confusedUntil = 0;
```
在它**下面**加一行：
```ts
    let petUntil = 0;
```

**B4** vomit 的 `onFrame` 找到：
```ts
            onFrame: (i) => {
              if (i !== 5) return;
              const { x, y, scale } = catLayout(cssW, cssH);
```
換成：
```ts
            onFrame: (i) => {
              const { x, y, scale } = catLayout(cssW, cssH);
              if (SWEAT_FRAMES.includes(i)) {
                floaters.spawnSweat(x + SWEAT_AT.col * scale, y + SWEAT_AT.row * scale);
              }
              if (i !== 5) return;
```

**B5**（修 bug）找到：
```ts
      lastSeq = s.catCue.seq;
      applyCue(s.catCue);
      wake();
```
換成：
```ts
      lastSeq = s.catCue.seq;
      applyCue(s.catCue);
      // 新動畫從現在開始計時：閒置時 tick 可能已經睡了好幾百毫秒，
      // 不重設的話下一次 tick 會把這段時間一次算給剛 play 的新動畫，跳過開頭幾格（例如吐之前的醞釀）
      last = performance.now();
      wake();
```
> 注意：**只**在這裡重設 `last`，不要放進 `wake()`。`wake()` 也會被 resize 和戳貓呼叫，那時候動畫沒換，重設會讓目前這格拖長。

**B6** `tick` 裡找到：
```ts
      particles.update(dt);
```
在它**下面**加一行：
```ts
      floaters.update(dt);
```

**B7** 找到：
```ts
      const confused = now < confusedUntil;
      const fx = particles.count > 0 || confused;
```
換成：
```ts
      const confused = now < confusedUntil;
      const petting = now < petUntil;
      const fx = particles.count > 0 || floaters.count > 0 || confused || petting;
```
再找到：
```ts
        drawFrame(ctx, animator.currentFrame(), CAT_A_PALETTE, x, y, scale);
        particles.draw(ctx);
```
換成：
```ts
        // 被戳的時候往上跳 1 個 sprite 像素
        drawFrame(ctx, animator.currentFrame(), CAT_A_PALETTE, x, petting ? y - scale : y, scale);
        particles.draw(ctx);
        floaters.draw(ctx, Math.max(2, Math.round(scale / 2)));
```

**B8** `wake` 函式上面的註解改成 `// 立刻排一次 tick（有新 cue、resize、戳貓時）`，然後在 `wake` 函式結束的 `}` **後面**、`// visibility` **前面**加上：
```ts

    // 戳貓：游標在貓身上、沒有在拖曳或餵食、貓在待機／舔毛／伸懶腰 → 冒愛心、跳一下
    const canPet = (e: PointerEvent): boolean => {
      const s = useAppStore.getState();
      return (
        s.drag === null &&
        s.feed === null &&
        s.catRect !== null &&
        pointInRect(e.clientX, e.clientY, s.catRect) &&
        PETTABLE_ACTIONS.includes(animator.action) &&
        !animator.isHeld
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !canPet(e)) return;
      const rect = canvas.getBoundingClientRect();
      floaters.spawnHearts(e.clientX - rect.left, e.clientY - rect.top);
      petUntil = performance.now() + PET_BOUNCE_MS;
      wake();
    };
    const onPointerMove = (e: PointerEvent) => {
      canvas.style.cursor = canPet(e) ? 'pointer' : '';
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
```

**B9** cleanup（`return () => { ... }`）裡找到：
```ts
      unsubscribe();
```
在它**下面**加兩行：
```ts
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
```

## 不要做
- 不要新增依賴
- 不要改 `catA.ts` 的影格或 durations（醞釀的影格本來就在，只是被計時 bug 跳過）
- 不要把 `last = performance.now()` 放進 `wake()`（見 B5 注意）
- 不要用 `onClick`／React 事件；照規格在 effect 裡 `addEventListener`，並在 cleanup 移除
- 不要加 toast 文字（參考稿的「呼嚕呼嚕」不做）

## 驗收
自動：
```bash
pnpm typecheck
pnpm test
pnpm build
```
手動（由 Planner 在瀏覽器假資料確認，Pi 可略過）：
- [ ] 右鍵 Google Chrome → 吃快取 → 確認：貓先嚼，接著**低頭、拱背交替約 1.1 秒**（拱背時頭旁冒藍色水滴），然後才噴方塊
- [ ] 待機時點貓：點擊處冒 3 顆紅愛心往上飄、約 0.9 秒消失，貓跳一下
- [ ] 點舞台空白處：沒有愛心；游標只在貓身上變手指
- [ ] 吃／吐動畫中點貓：沒有愛心

## 完成後
寫 `tasks/T55-vomit-buildup-and-petting.report.md`，**貼上驗收指令的真實輸出**。
