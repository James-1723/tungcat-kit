# TungCat — Design Tokens：Tangerine Brutalist

> Executor 唯一需要的視覺規格。所有值都已寫進 `src/styles/theme.css`（Tailwind v4 `@theme` + `@utility`）。
> **寫元件時只用這裡列出的 class。** 不要寫死色碼、不要用 `rounded-*`、不要用任何 `shadow-*`、不要加 `transition`。
>
> 來源：Tasteboard「Tangerine Brutalist」v3（https://artifact.cafe/a/tangerine-brutalist-tasteboard-h0nyci）。
> Board 明確給的：四個色與佔比、四級字、四個標記（Paper Grain 14% multiply、Hard Inversion 0ms、Vermilion Stamp、Strict 90° Corner r=0）、2px 黑線。
> 標 *〔推導〕* 的是 Planner 依 board 截圖延伸到 TungCat 的規則。

## Feels
曬過的橘色唱片封套：大片 tangerine 紙面、黑色 2px 印刷線、米白紙卡，直角、零陰影，滑過就**瞬間黑白反轉**（0ms），只有一點朱紅印章標出「正在發生」的東西。

## Rules
1. **色量**：tangerine `#F58B57` 約 66%（視窗底、舞台）、墨黑 `#0C0B0A` 約 22%（線、反轉區塊、頂欄）、紙白 `#F5F2EB` 約 10%（卡片、對話框）、朱紅 `#D9381E` ≤ 2%（印章：live 標籤、危險、目前位置）。
2. **線**：所有框與分隔線都是 `2px solid #0C0B0A`。圓角 `0`。**沒有陰影**（不論模糊或位移）。
3. **互動 = 反轉，0ms**：hover / 拖曳中 / 選取 都是底色與字色互換，`transition: none`。不位移、不縮放、不淡入。
4. **字**：大標 Archivo Black 52/46、`-0.04em`、全大寫；副標 Space Grotesk 700 24/28、`-0.02em`；內文 Space Grotesk 500 15/22；meta IBM Plex Mono 500 11/16、`+0.08em`、全大寫。
5. **紙紋**：tangerine 大面積上疊 14% 的雜訊紋理，multiply 混合（`grain` utility）。紙卡與 canvas 不加。
6. **間距**：4px 格線；面板內距 16、卡片內距 12、元件間距 12、meta 列與內容間 8。

## Font Swaps
全部 OFL，透過 `@fontsource/*` 打包（離線可用），**不要用 Google Fonts `<link>`**。

| 角色 | 字體 | 套件（版本） | 字重 |
|---|---|---|---|
| display | Archivo Black | `@fontsource/archivo-black@5.3.1` | 400 |
| sans（UI / 內文） | Space Grotesk | `@fontsource/space-grotesk@5.3.1` | 500, 700 |
| mono（meta / 數字） | IBM Plex Mono | `@fontsource/ibm-plex-mono@5.3.2` | 500 |

## Avoid
- 圓角、任何陰影、漸層 UI、毛玻璃、半透明卡片。
- 動畫式 hover（ease、淡入、位移）。互動只有 0ms 反轉。
- 朱紅大面積使用，或把朱紅當成第二個主色。一個畫面最多兩處朱紅。
- 1px 灰色細線。分隔一律 2px 墨黑。

---

## 1. 色票

| Token | class 範例 | Hex | 用途 |
|---|---|---|---|
| `--color-ground` | `bg-ground` `text-ground` | `#F58B57` | Tangerine 場：視窗底、左欄、舞台 |
| `--color-ink` | `bg-ink` `text-ink` `border-ink` | `#0C0B0A` | 所有線、文字、反轉底、頂欄 |
| `--color-paper` | `bg-paper` `text-paper` | `#F5F2EB` | 卡片、對話框本體、底欄 |
| `--color-stamp` | `bg-stamp` | `#D9381E` | 朱紅印章：LIVE 標籤、壓力 critical、危險按鈕的方塊記號 |
| `--color-ink-soft` *〔推導〕* | `text-ink-soft` | `#3A3632` | 次要文字（ground 上 4.9:1、paper 上 10.7:1） |
| `--color-mute` *〔推導〕* | `bg-mute` | `#BDB6AA` | 非文字的「未啟用」色塊（如磁帶 scrub 的未播放段、壓力條空段） |
| `--color-cache` | `bg-cache` | `#5C8EB3` | 快取方塊（= 貓調色盤 `C`，canvas 專用） |
| `--color-cache-light` | `bg-cache-light` | `#9CC7E4` | 快取方塊亮面（= 貓調色盤 `c`，canvas 專用） |

對比（WCAG）：ink on ground 8.1:1、ink on paper 17:1、ground on ink 8.1:1、paper on ink 17:1 → 都可放任何大小的字。
**朱紅上的字**只有 ~4.1:1：只放 **meta 等級以上、粗體、且旁邊有其他資訊重複表達** 的短標籤（如 `LIVE`），不要放句子。

Canvas（貓、粒子）用色一律從 `src/sprites/catA.ts` 的 `CAT_A_PALETTE` 取。

## 2. 字級

| 角色 | class 組合 | 規格 |
|---|---|---|
| display | `font-display text-display uppercase` | Archivo Black 52/46，`-0.04em`（已含在 token） |
| title *〔推導〕* | `font-display text-title uppercase` | Archivo Black 22/24，`-0.02em`：頂欄 logo、對話框標題、卡片首字母 |
| figure *〔推導〕* | `font-display text-figure whitespace-nowrap` | Archivo Black 28/28，`-0.02em`：底欄「已回收 XX MB」等大數字 |
| subhead | `font-sans text-subhead font-bold` | Space Grotesk 700 24/28，`-0.02em` |
| body | `font-sans text-body font-medium` | Space Grotesk 500 15/22 |
| body-strong | `font-sans text-body font-bold` | 卡片名稱、按鈕字 |
| meta | `font-mono text-meta uppercase` | IBM Plex Mono 500 11/16，`+0.08em`：標籤、欄位名、行程數、時間 |
| data *〔推導〕* | `font-mono text-data tabular-nums` | IBM Plex Mono 500 13/18：卡片右側 MB、頂欄已用/總量 |

## 3. 線、角、陰影

| 項目 | 值 | class |
|---|---|---|
| 框 | 2px solid ink | `border-2 border-ink` |
| 分隔線 | 2px solid ink | `border-b-2` / `border-r-2` / `border-t-2` + `border-ink` |
| 圓角 | 0 | 不寫 `rounded-*`（theme 已清空 radius 刻度） |
| 陰影 | 無 | 不寫 `shadow-*`（theme 已清空 shadow 刻度） |
| 紙紋 | 14% 雜訊，multiply | `grain`（加在 `bg-ground` 的大區塊上） |

## 4. 間距與版面

| 用途 | 值 | class |
|---|---|---|
| 面板內距 / 版面 gutter | 16px | `p-4` `gap-4` |
| 卡片內距 / 卡片間距 | 12px | `p-3` `gap-3` |
| 小間距 | 8px | `gap-2` |
| 頂欄 | 64px，**墨黑反轉** | `h-16 bg-ink text-paper` |
| 左欄 | 320px，tangerine + 紙紋 | `w-80 bg-ground grain` |
| 底欄 | 56px，紙白 | `h-14 bg-paper` |
| 視窗最小 | 960 × 640 | `tauri.conf.json` |

```
grid  rows: 64px | 1fr | 56px    cols: 320px | 1fr
┌ TopBar（bg-ink, col-span-2）─────────────────────┐
│ SessionList（bg-ground grain, border-r-2）│ CatStage（bg-ground grain）│
└ BottomBar（bg-paper, border-t-2, col-span-2）────┘
```

## 5. 動態
- UI：**全部 0ms**。theme 已把 `brut-*` utility 的 transition 設為 `none`；不要另外加 `transition-*`、`duration-*`、`animate-*`。
- 對話框開關：直接出現/消失。
- 唯一會動的是 canvas：貓照 `CAT_A_ANIMATIONS.durations`，快取方塊有物理彈跳。

## 6. 元件規則（直接用 `theme.css` 的 utility）

### 按鈕（`brut-btn` + 一個變體）
高度 36（`h-9`）、左右內距 14、字 `Space Grotesk 700 13px uppercase tracking +0.04em`（已含在 utility）。

| 變體 | class | 平常 | hover（0ms 反轉） |
|---|---|---|---|
| 主要 | `brut-btn brut-btn-ink` | 墨黑底、tangerine 字 | tangerine 底、墨黑字 |
| 外框 | `brut-btn brut-btn-outline` | 透明（露出 tangerine）、墨黑字 | 墨黑底、tangerine 字 |
| 紙 | `brut-btn brut-btn-paper` | 紙白底、墨黑字 | 墨黑底、紙白字 |
| 危險 | `brut-btn brut-btn-danger` | 墨黑底、紙白字、字前 8px 朱紅方塊 | 朱紅底、墨黑字 |

- 一個畫面最多一個 `brut-btn-ink`。對話框的確認（「吃掉」「強制結束」）用 `brut-btn-danger`，取消用 `brut-btn-paper`。
- focus：`outline: 2px solid ink; outline-offset: 2px`（已含）。
- disabled：只要加 `disabled` 屬性，theme 會自動變成紙白底、`text-ink-soft`、虛線框、無 hover 反轉。

### Session 卡片
- `brut-card`：紙白底、2px 墨框、`p-3`；hover 或拖曳來源時整張反轉（墨黑底、紙白字）。
- 結構：`grid grid-cols-[40px_1fr_auto] gap-3 items-center`
  - 圖示：`size-10 border-2 border-ink`；沒有圖示時首字母方塊 `bg-ground text-ink font-display text-title`（反轉時框仍是 2px，顏色跟著變）。
  - 中：名稱 `font-sans text-body font-bold truncate`；下方 meta `font-mono text-meta uppercase`：`14 PROC`。
  - 右：`font-mono text-data tabular-nums`：`1.8 GB`。
- 拖曳中：原位卡片加 `brut-card-placeholder`（虛線框、內容隱藏）；跟游標的分身是 `brut-card brut-card-inverted -rotate-2`。
- **鎖住**：`brut-card brut-card-locked` → 底色透明（露出 tangerine）、虛線墨框、無 hover 反轉、`cursor-not-allowed`；meta 改成 `LOCKED · SYSTEM`。

### 面板標題列 *〔推導〕*
`h-10 px-4 flex items-center justify-between border-b-2 border-ink font-mono text-meta uppercase`，左邊 `01 · SESSIONS`、右邊計數。（board 的 `01 · PAPER GRAIN` 編號樣式）

### 對話框
- 遮罩：`fixed inset-0 bg-ink/70 grid place-items-center`，不 blur。
- 本體：`brut-dialog w-[440px]`（紙白、2px 墨框）。
- 標題列：`bg-ink text-paper h-12 px-4 flex items-center font-display text-title uppercase`。
- 內文：`p-4 flex flex-col gap-2`；主句 `font-sans text-body`；細節 meta：`4 PROC · 1.8 GB`。
- 底部：`p-4 pt-0 flex justify-end gap-3`：左 `brut-btn brut-btn-paper` 取消、右 `brut-btn brut-btn-danger` 確認。
- 開啟時 focus 在「取消」；`Esc` = 取消；`Enter` 不自動確認。

### 搜尋框
`brut-input`：紙白底、2px 墨框、`h-9 px-3`、Space Grotesk 500 15px；focus 時 2px 墨色 outline、offset 2px。

### 記憶體壓力條（磁帶 scrub 樣式）*〔推導自 board 的 tape scrub〕*
- 容器：`h-6 flex items-end gap-[2px]`，20 根直條，第 i 根高度固定為一組鋸齒高度（任務中給定）。
- 已用比例內的條：normal `bg-paper`（頂欄是墨黑底，所以用紙白）、超出比例的條 `bg-mute`。
- warning：最後一根「已用」條改 `bg-stamp`（印章 = 目前位置）。
- critical：所有已用條 `bg-stamp`。
- 右邊 `font-mono text-data tabular-nums text-paper`：`12.4 / 16.0 GB`；壓力狀態 meta 標籤 `NORMAL` / `WARNING` / `CRITICAL`。

### 標籤（chip）
- 一般：`border-2 border-ink px-2 h-6 inline-flex items-center font-mono text-meta uppercase`。
- LIVE / 正在吃：`bg-stamp text-paper px-2 h-6 inline-flex items-center font-mono text-meta uppercase font-bold`（board 的 `LIVE DROP`）。

### 貓咪舞台
- 容器：`relative overflow-hidden bg-ground grain`；canvas 加 `pixelated`。
- 地面線：距底 15% 的 **2px** 墨線（canvas 內畫，色用 `CAT_A_PALETTE.K`）。
- 左上角 meta：`FIG. 01 · CAT A`（`font-mono text-meta uppercase`）。
- 卡片拖到貓上：舞台加 `brut-target`（四角 2px 墨色直角標記，board 的 Strict 90° Corner）。
