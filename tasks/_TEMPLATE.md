# Txx — <任務標題>

- 里程碑：M?
- 相依：T?? （必須先完成）
- 預估規模：小（< 150 行）

## 目標
<一兩句話說明要達成什麼。>

## 檔案
- 建立：`path/to/new.ts`
- 修改：`path/to/existing.ts`
- 不可修改：其他所有檔案

## 規格
<函式簽章、型別、props、行為。直接貼出 Executor 需要的型別與 token 片段，不要叫它去讀 PRD。>

```ts
// 例：
export interface SessionCardProps {
  session: Session;          // 來自 src/types/ipc.ts
  locked: boolean;
  onDragStart: (id: string) => void;
}
```

## 不要做
- 不要新增依賴
- 不要改 `src/types/ipc.ts`

## 驗收
自動：
```bash
pnpm tsc --noEmit
pnpm vitest run <test file>
cargo check --manifest-path src-tauri/Cargo.toml
```
手動（由 Cam 或 Planner 確認）：
- [ ] <肉眼可見的行為>

## 完成後
寫 `tasks/Txx-<slug>.report.md`（格式見 AGENTS.md）。
