import { CAT_A_SIZE } from '../sprites/catA';

export const GROUND_RATIO = 0.15;  // 地面線在舞台底部往上 15%（與 App.tsx 的 bottom-[15%] 一致）
export const GROUND_LINE_PX = 2;   // 地面線粗細
export const MIN_SCALE = 6;
export const MAX_SCALE = 12;

/** 整數倍放大倍率：貓佔舞台寬或高的一半以內，夾在 6–12。 */
export function catScale(cssW: number, cssH: number): number {
  const fit = Math.floor(Math.min((cssW * 0.5) / CAT_A_SIZE.w, (cssH * 0.5) / CAT_A_SIZE.h));
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, fit));
}

export interface CatLayout { scale: number; x: number; y: number }

/** 貓 sprite 左上角位置（CSS 像素整數）。28 格寬的整個框水平置中；第 19 列上緣貼齊地面線上緣。 */
export function catLayout(cssW: number, cssH: number): CatLayout {
  const scale = catScale(cssW, cssH);
  const groundTop = Math.round(cssH - cssH * GROUND_RATIO) - GROUND_LINE_PX;
  return {
    scale,
    x: Math.round((cssW - CAT_A_SIZE.w * scale) / 2),
    y: groundTop - (CAT_A_SIZE.h - 1) * scale,
  };
}
