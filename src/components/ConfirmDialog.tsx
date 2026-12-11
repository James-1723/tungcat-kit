import type React from 'react';
import { useEffect, useRef } from 'react';

export interface ConfirmDialogProps {
  title: string;
  /** 主句（font-sans text-body） */
  message: string;
  /** 細節（font-mono text-meta uppercase） */
  detail: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 具名匯出。開啟時 focus 在取消鈕；Esc = 取消；Enter 不會自動確認（只會按下目前 focus 的鈕）。 */
export function ConfirmDialog(props: ConfirmDialogProps): React.JSX.Element {
  const { title, message, detail, confirmLabel, cancelLabel, onConfirm, onCancel } = props;
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-40 bg-ink/70 grid place-items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="brut-dialog w-[440px]"
      >
        <h2 id="confirm-title" className="bg-ink text-paper h-12 px-4 flex items-center font-display text-title uppercase">
          {title}
        </h2>
        <div className="p-4 flex flex-col gap-2">
          <p id="confirm-message" className="font-sans text-body">{message}</p>
          <p className="font-mono text-meta uppercase">{detail}</p>
        </div>
        <div className="p-4 pt-0 flex justify-end gap-3">
          <button ref={cancelRef} type="button" className="brut-btn brut-btn-paper" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="brut-btn brut-btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
