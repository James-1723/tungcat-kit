# T05 — App 外框版面（placeholder）

- 里程碑：M0
- 相依：T02（必須先完成）
- 預估規模：小（約 80 行）

## 目標
把 `src/App.tsx` 從 T02 的 hello 面板換成最終的四區塊版面（頂欄、左側 Session 清單、中央貓咪舞台、底欄），內容先放 placeholder，之後的任務會把真的元件塞進去。

## 檔案
- 修改：`src/App.tsx`（整個檔案重寫）
- 不可修改：其他所有檔案（不要建立 `src/components/`，那是 M1 的事）

## 規格

版面（CSS grid，填滿整個視窗）：
```
rows: 64px | 1fr | 56px      cols: 320px | 1fr
┌ header：TopBar（跨兩欄，border-b-3）──────────────┐
│ aside：Session 清單（border-r-3） │ section：舞台  │
└ footer：BottomBar（跨兩欄，border-t-3）───────────┘
```

照下面寫（class 照抄；只能用 token class 與 `brut-*` utility，不要寫色碼、不要 `rounded-*`）：

```tsx
export default function App(): JSX.Element {
  return (
    <div className="h-full grid grid-rows-[64px_1fr_56px] grid-cols-[320px_1fr]">
      {/* 頂欄 */}
      <header className="col-span-2 flex items-center gap-4 px-4 bg-ink text-paper">
        <h1 className="font-display text-title uppercase">TungCat</h1>
        {/* 壓力條 placeholder：flex-1 的空框 */}
        <div className="flex-1 h-6 border-2 border-paper border-dashed" aria-label="memory pressure" />
        <span className="font-mono text-data tabular-nums">-- / -- GB</span>
      </header>

      {/* 左欄 */}
      <aside className="flex flex-col min-h-0 bg-ground grain border-r-2 border-ink">
        <div className="px-4 h-10 flex items-center justify-between border-b-2 border-ink font-mono text-meta uppercase">
          <span>01 · Sessions</span>
          <span>{PLACEHOLDER_SESSIONS.length}</span>
        </div>
        <div className="p-4">
          <input className="brut-input w-full" placeholder="搜尋 App…" disabled />
        </div>
        <ul className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 flex flex-col gap-3">
          {/* 3 張示範卡片，見下方 PLACEHOLDER_SESSIONS */}
        </ul>
      </aside>

      {/* 舞台 */}
      <section className="relative bg-ground grain grid place-items-center">
        <p className="absolute left-4 top-4 font-mono text-meta uppercase">FIG. 01 · Cat A</p>
        <p className="font-display text-display uppercase">Cat stage</p>
        {/* 地面線：距底 15% 的 2px 墨線 */}
        <div className="absolute left-0 right-0 bottom-[15%] border-t-2 border-ink" />
      </section>

      {/* 底欄 */}
      <footer className="col-span-2 flex items-center gap-4 px-4 bg-paper border-t-2 border-ink">
        <span className="font-mono text-meta uppercase">Reclaimed</span>
        <span className="font-display text-figure whitespace-nowrap">0.0 MB</span>
        <span className="ml-auto font-mono text-meta uppercase text-ink-soft">Log · 事件紀錄會出現在這裡</span>
      </footer>
    </div>
  );
}
```

示範卡片：在檔案內宣告常數，並在 `<ul>` 裡 `map` 出 `<li>`：

```ts
const PLACEHOLDER_SESSIONS: ReadonlyArray<{ name: string; mb: string; procs: number; locked: boolean }> = [
  { name: 'Chrome', mb: '1.8 GB', procs: 14, locked: false },
  { name: 'Slack', mb: '612.0 MB', procs: 5, locked: false },
  { name: 'WindowServer', mb: '402.3 MB', procs: 1, locked: true },
];
```

每張卡片：
```tsx
<li
  key={s.name}
  className={`brut-card grid grid-cols-[40px_1fr_auto] gap-3 items-center ${s.locked ? 'brut-card-locked' : ''}`}
>
  <div className="size-10 border-2 border-ink bg-ground text-ink grid place-items-center font-display text-title">
    {s.name.charAt(0)}
  </div>
  <div className="min-w-0">
    <div className="font-sans text-body font-bold truncate">{s.name}</div>
    <div className="font-mono text-meta uppercase">{s.locked ? 'Locked · System' : `${s.procs} proc`}</div>
  </div>
  <div className="font-mono text-data tabular-nums">{s.mb}</div>
</li>
```

## 不要做
- 只用 `pnpm`；不要執行 `npm` / `npx`，不要產生 `package-lock.json`，不要改 `packageManager` 欄位。
- 不要新增依賴、不要建立新檔案。
- 不要加任何互動邏輯（state、事件處理）。
- 不要修改 `src/styles/*`。

## 驗收
自動：
```bash
pnpm typecheck
pnpm build
```

手動（由 Cam 或 Planner 確認，`pnpm dev` 後開 http://localhost:1420，視窗約 1200×780）：
- [ ] 四個區塊都在：頂欄墨黑底紙白字（64px）、左欄與舞台是 tangerine 帶紙紋、底欄紙白（56px）、左欄寬 320px；分隔線都是 2px 墨線。
- [ ] 舞台距底 15% 有一條 2px 墨色地面線，左上角有等寬字「FIG. 01 · CAT A」。
- [ ] Chrome / Slack 卡片是紙白底、2px 框，滑過時**瞬間**整張反轉成墨黑底紙白字；WindowServer 卡片是虛線框、透明底、滑過不變、游標是禁止符號。
- [ ] 全畫面沒有任何圓角或陰影。
- [ ] 視窗縮小到 960×640 時，左欄清單可以捲動，沒有整頁捲軸。

## 完成後
寫 `tasks/T05-app-shell-layout.report.md`（格式見 AGENTS.md）。
