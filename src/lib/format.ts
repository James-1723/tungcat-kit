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
export function formatBytes(bytes: number, fractionDigits = 1): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }

  if (bytes < 1024) {
    return `${Math.floor(bytes)} B`;
  }

  const units = ["B", "KB", "MB", "GB"];
  let unitIndex = 0;
  let value = bytes;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  // Planner fix：四捨五入後若進位到 1024（如 1024² − 1 → "1024.0 KB"），改用下一個單位。
  let text = value.toFixed(fractionDigits);
  if (Number(text) >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
    text = value.toFixed(fractionDigits);
  }

  return `${text} ${units[unitIndex]}`;
}

/**
 * 百分比，四捨五入到整數，加 "%"。
 * - total <= 0、或任一參數非有限數字 → "0%"
 * - 結果夾在 0–100 之間
 * 例：formatPercent(1, 3) → "33%"；formatPercent(5, 4) → "100%"
 */
export function formatPercent(part: number, total: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return "0%";
  }

  const percent = Math.round((part / total) * 100);
  const clamped = Math.min(100, Math.max(0, percent));
  return `${clamped}%`;
}

/**
 * 頂欄的「已用 / 總量」，兩個數字都換成 GB、1 位小數，單位只在最後寫一次。
 * 例：formatUsedTotal(12.4 * 1024**3, 16 * 1024**3) → "12.4 / 16.0 GB"
 * 非有限數字或負數當作 0。
 */
export function formatUsedTotal(usedBytes: number, totalBytes: number): string {
  const u = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes < 0) return 0;
    return bytes / (1024 ** 3);
  };

  const usedGB = u(usedBytes);
  const totalGB = u(totalBytes);

  return `${usedGB.toFixed(1)} / ${totalGB.toFixed(1)} GB`;
}

/**
 * 事件紀錄的時間：本地時間 `HH:MM:SS`（24 小時制，補零）。
 * 例：formatClock(new Date(2026, 0, 2, 3, 4, 5).getTime()) → "03:04:05"
 */
export function formatClock(atMs: number): string {
  const d = new Date(atMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
