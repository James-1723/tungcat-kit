# T04 — 數字格式化工具 `src/lib/format.ts`

- 里程碑：M0
- 相依：T01（必須先完成）
- 預估規模：小（實作約 40 行 + 測試約 50 行）

## 目標
寫三個純函式，把 bytes 轉成畫面要顯示的字串，並用 vitest 測試。之後 Session 卡片、頂欄、底欄都會用它。

## 檔案
- 建立：`src/lib/format.ts`
- 建立：`src/lib/format.test.ts`
- 不可修改：其他所有檔案

## 規格

```ts
// src/lib/format.ts
// 一律以 1024 為進位。不 import 任何東西。

/**
 * bytes → 人類可讀字串。
 * - 非有限數字（NaN、Infinity）或 < 0 → "0 B"
 * - < 1024              → 整數 + " B"           例：512 → "512 B"
 * - < 1024²             → KB，固定 fractionDigits 位小數  例：1536 → "1.5 KB"
 * - < 1024³             → MB                        例：5 * 1024**2 → "5.0 MB"
 * - 其他                → GB                        例：1.8 * 1024**3 → "1.8 GB"
 * fractionDigits 預設 1，用 Number.prototype.toFixed。
 */
export function formatBytes(bytes: number, fractionDigits = 1): string;

/**
 * 百分比，四捨五入到整數，加 "%"。
 * - total <= 0、或任一參數非有限數字 → "0%"
 * - 結果夾在 0–100 之間
 * 例：formatPercent(1, 3) → "33%"；formatPercent(5, 4) → "100%"
 */
export function formatPercent(part: number, total: number): string;

/**
 * 頂欄的「已用 / 總量」，兩個數字都換成 GB、1 位小數，單位只在最後寫一次。
 * 例：formatUsedTotal(12.4 * 1024**3, 16 * 1024**3) → "12.4 / 16.0 GB"
 * 非有限數字或負數當作 0。
 */
export function formatUsedTotal(usedBytes: number, totalBytes: number): string;
```

### 測試（`src/lib/format.test.ts`）
用 `import { describe, it, expect } from 'vitest';`，至少涵蓋：
- `formatBytes`：`0`、`512`、`1023`、`1024`（→ `"1.0 KB"`）、`1536`、`5 * 1024 ** 2`、`1.8 * 1024 ** 3`、`-1`、`NaN`、`fractionDigits = 2` 的一個例子。
- `formatPercent`：`(1, 3)`、`(0, 10)`、`(5, 4)`、`(1, 0)`、`(NaN, 10)`。
- `formatUsedTotal`：上面範例、`(0, 8 * 1024 ** 3)` → `"0.0 / 8.0 GB"`、負數。

## 不要做
- 只用 `pnpm`；不要執行 `npm` / `npx`，不要產生 `package-lock.json`，不要改 `packageManager` 欄位。
- 不要新增依賴、不要用 `Intl.NumberFormat`（輸出會依語系變動）。
- 不要建立其他檔案、不要改 `vite.config.ts`。

## 驗收
自動：
```bash
pnpm typecheck
pnpm vitest run src/lib/format.test.ts
```
預期全部通過。

## 完成後
寫 `tasks/T04-format-utils.report.md`（格式見 AGENTS.md）。
