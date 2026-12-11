import type React from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type { Session } from '../types/ipc';
import { useAppStore } from '../state/store';

/** 按下後移動超過這個距離（CSS 像素）才算開始拖曳，避免點一下就拖。 */
export const DRAG_THRESHOLD_PX = 4;

/**
 * 卡片拖曳（pointer events，不用 HTML5 drag and drop）。
 * 回傳給 `<li onPointerDown>` 用的 handler。鎖住的 session 什麼都不做。
 * 拖曳中：pointermove → moveDrag；pointerup → endDrag；pointercancel / Esc / 視窗失焦 → cancelDrag。
 */
export function usePointerDrag(session: Session): (e: React.PointerEvent) => void {
  /** 目前這次按下的「取消」函式；元件卸載時呼叫，避免 store 卡在拖曳中。 */
  const abortRef = useRef<(() => void) | null>(null);

  useEffect(() => () => abortRef.current?.(), []);

  return useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 || session.lock !== null) return;
      e.preventDefault(); // 不要選取文字
      abortRef.current?.();

      const st = useAppStore.getState;
      const startX = e.clientX;
      const startY = e.clientY;
      let started = false;

      const onMove = (ev: PointerEvent) => {
        if (!started) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) return;
          started = true;
          st().startDrag(session, ev.clientX, ev.clientY);
        }
        st().moveDrag(ev.clientX, ev.clientY);
      };
      const onUp = () => {
        detach();
        if (started) st().endDrag();
      };
      const onCancel = () => {
        detach();
        if (started) st().cancelDrag();
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') onCancel();
      };
      const detach = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('blur', onCancel);
        abortRef.current = null;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      window.addEventListener('blur', onCancel);
      abortRef.current = onCancel;
    },
    [session],
  );
}
