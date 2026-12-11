# TungCat — Sprites（Cat A）

> Planner 維護。Executor 做貓咪相關任務時讀這份即可，不需要讀 PRD。
> TungCat 只有一隻貓 **Cat A**，沒有切換貓的 UI。

## 1. 資料來源
- `src/sprites/catA.ts` 是 `reference/catA.ts` 的**逐位元組複本**（P07，SHA-256 `f3f47f72…de7239`）。
- `src/sprites/catA.test.ts` 會比對兩份檔案的內容；**任何人都不能修改 `catA.ts`**（包括格式化、加分號、改引號）。Prettier / ESLint 若要處理它，必須設定成忽略。
- 匯出：
```ts
export type Frame = readonly string[];                       // 20 列，每列 28 個字元
export type ActionId = 'idle' | 'lick' | 'stretch' | 'eat' | 'vomit';
export interface Animation { frames: readonly Frame[]; durations: readonly number[] } // 毫秒，一一對應
export const CAT_A_SIZE = { w: 28, h: 20 } as const;
export const CAT_A_PALETTE: Readonly<Record<string, string>>;
export const CAT_A_ANIMATIONS: Readonly<Record<ActionId, Animation>>;
```

## 2. 調色盤
| 字元 | 色碼 | 用途 |
|---|---|---|
| `.` | 透明 | — |
| `K` | `#111111` | 黑框 |
| `W` | `#FFFFFF` | 白毛 |
| `O` | `#F6C58E` | 橘斑 |
| `P` | `#F49AC1` | 粉舌 |
| `C` | `#5C8EB3` | **快取方塊（深）**——貓身沒用 |
| `c` | `#9CC7E4` | **快取方塊（淺）**——貓身沒用 |
| `B` / `b` | `#8C5327` / `#5C3A21` | 保留給道具，目前沒用 |

快取方塊粒子顏色一律從 `CAT_A_PALETTE.C` / `CAT_A_PALETTE.c` 取，不要另寫色碼（與 DESIGN_TOKENS 的 `cache` / `cache-light` 同值）。

## 3. 動畫
| 動作 | 格數 | durations（ms） | 總長 | 用途 |
|---|---|---|---|---|
| `idle` | 6 | 650, 480, 480, 170, 520, 480 | 2780 | 待機循環（呼吸、眨眼、尾巴） |
| `lick` | 8 | 300, 260, 240, 240, 240, 240, 260, 300 | 2080 | 待機插播：舔毛 |
| `stretch` | 7 | 420, 460, 260, 460, 320, 380, 320 | 2620 | 待機插播：伸懶腰 |
| `eat` | 6 | 260, 220, 260, 220, 520, 460 | 1940 | 吃掉 session；**index 1 = 低頭張嘴** |
| `vomit` | 9 | 230, 210, 230, 210, 220, 460, 750, 220, 750 | 3280 | 吐出快取；**index 5 = 吐出瞬間** |

實測外框（列 y、欄 x，0 起算）：所有格子最低的非透明列都是 **y = 18**，第 19 列全透明；可見像素在 x = 6–27。

## 4. 擺放規則（`src/cat/layout.ts`）
- **整數倍放大**：`scale = clamp(floor(min(舞台寬 × 0.5 / 28, 舞台高 × 0.5 / 20)), 6, 12)`。
  - 1200×780 視窗 → 舞台 880×660 → ×12；960×640 視窗 → 舞台 640×520 → ×11。
- **腳底貼地**：地面線是舞台底部往上 15% 的 2px 墨線（DOM，在 `App.tsx`）。地面線上緣 `groundTop = round(H − H × 0.15) − 2`，貓的 `y = groundTop − 19 × scale`（第 19 列＝透明的最後一列，其上緣剛好落在地面線上緣，所以腳底 y=18 的下緣貼齊地面線）。
- **水平置中**：讓 28 格寬的**整個 sprite 框**置中（`x = round((W − 28 × scale) / 2)`），不是可見像素置中。這樣切換動畫時貓不會左右跳。視覺上貓會略偏右（左邊 6 格是空白），這是預期的。
- 座標一律是 CSS 像素整數；canvas 的實際像素 = CSS 尺寸 × `devicePixelRatio`，用 `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` 處理。
- `ctx.imageSmoothingEnabled = false`，canvas 加 `pixelated` class。

## 5. App 事件 → 動畫
| App 狀態 / 事件 | 貓的動畫 | 里程碑 |
|---|---|---|
| 待機 | `idle` 循環；每 **6–15 秒**（均勻隨機）插播一次 `lick` 或 `stretch`（各 50%），播完回到 `idle` | M2 |
| 拖曳的卡片 hover 到貓身上 | `hold('eat', 1)`：停在低頭張嘴那一格 | M3 |
| 拖離貓 / 取消確認 | 回到 `idle` | M3 |
| 確認餵食（後端等待中，最多 3 秒） | `eat` **循環** | M3 |
| 行程結束成功 | 播 `vomit`，在 **index 5** 呼叫 `particles.spawn(n, …)` 噴出快取方塊；播完回 `idle` | M3 |
| 行程結束失敗／回收 0 | 回 `idle`，貓頭上顯示像素問號 1.8 秒（canvas 內用 `drawFrame` 畫 `QUESTION_GLYPH`，左上角在 sprite 格 (10, −6)） | M3 |

插播計時只在 `idle` 播放時累加；插播中、hover 中都不計時。

## 6. 快取方塊粒子（`src/cat/ParticleSystem.ts`）
- 一顆方塊 = 一個 `size × size` 的正方形（`size` = 貓的 `scale`，即一個貓像素大小）。
- 從貓嘴附近噴出，往左上飛，受重力落下，落地反彈數次後靜止，**同一欄會往上疊**；靜止 1.5 秒後 0.8 秒內淡出並移除。
- 數量 ∝ 回收的 MB：`clamp(round(bytes / 16 MB), 4, 80)`（`cat/feedFx.ts` 的 `particleCount`）；系統總上限 120 顆。
- 噴出點 = vomit 第 5 格的嘴：sprite 格 (6, 11)（`CAT_MOUTH`），即 `x + 6 × scale, y + 11 × scale`。
- 地面 = `y + 19 × scale`（與貓腳底同一條線），resize 時 `setGround`。
- 顏色 `C` / `c` 交替。
