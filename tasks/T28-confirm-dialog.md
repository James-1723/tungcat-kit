# T28 — 通用確認對話框 `ConfirmDialog.tsx`

- 里程碑：M3
- 相依：無
- 預估規模：小（約 65 行）
- 可與 T24、T26、T32 平行。

## 目標
Tangerine Brutalist 樣式的確認對話框：墨黑標題列、紙白本體、取消（紙）＋確認（危險）兩顆鈕。開啟時 focus 在「取消」，Esc = 取消，Enter **不會**自動確認。

## 檔案
- 建立：`src/components/ConfirmDialog.tsx`
- 不可修改：其他所有檔案

## 設計 token（摘自 `docs/DESIGN_TOKENS.md`）
- 遮罩：`fixed inset-0 bg-ink/70 grid place-items-center`，不 blur。
- 本體：`brut-dialog w-[440px]`（紙白、2px 墨框、無圓角、無陰影）。
- 標題列：`bg-ink text-paper h-12 px-4 flex items-center font-display text-title uppercase`。
- 內文：`p-4 flex flex-col gap-2`；主句 `font-sans text-body`；細節 `font-mono text-meta uppercase`。
- 底部：`p-4 pt-0 flex justify-end gap-3`：左 `brut-btn brut-btn-paper` 取消、右 `brut-btn brut-btn-danger` 確認。
- 開關沒有動畫，直接出現/消失。

## 規格（照抄）
```tsx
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
```

說明：
- 為什麼 Enter 不會確認：focus 在「取消」鈕上，Enter 只會按下取消。不要加任何「Enter = 確認」的處理。
- 用 `role="alertdialog"`，因為這是破壞性動作的確認。
- 具名匯出，不要 default export；這個檔案只匯出元件與 props 型別（Vite fast refresh 的規定）。

## 不要做
- 不要加 `rounded-*`、`shadow-*`、`transition-*`、`animate-*`。
- 不要用 `<dialog>` 元素或任何 UI 套件；不要新增依賴。
- 不要接到 App 裡（T35 才接）。

## 驗收
```bash
pnpm typecheck
pnpm build
```
（T35 接上後 Planner 會在瀏覽器檢查 focus、Esc、Enter。）

## 完成後
寫 `tasks/T28-confirm-dialog.report.md`，**貼上真實的指令輸出**。
