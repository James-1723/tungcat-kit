# T26 — `api.ts`：結束行程的呼叫 + 瀏覽器假資料

- 里程碑：M3
- 相依：無（`src/types/ipc.ts` 已有 `TerminateResult`、`COMMANDS.terminateSession` 等）
- 預估規模：小（新增約 60 行）
- 可與 T24、T28、T32 平行。

## 目標
1. 前端呼叫後端的兩個函式：`terminateSession(session)`、`forceKillSession(session, pids)`。
2. 在瀏覽器（`pnpm dev`，沒有 Tauri）時用**假的**結果，好讓整個餵食流程能在瀏覽器裡測：
   - 吃掉的 session 之後不再出現在假 snapshot 裡；
   - Spotify 會有 1 個行程「吃不完」（測強制結束）；
   - node 會失敗（測錯誤路徑）。

## 檔案
- 修改：`src/lib/api.ts`
- 不可修改：其他所有檔案（`mockSnapshot.ts` 不要改）

## 規格

### 1. import 加兩個型別
```ts
import {
  COMMANDS,
  EVENTS,
  POLL_INTERVAL_DEFAULT_MS,
  type CommandArgs,
  type CommandResults,
  type MemorySnapshot,
  type Session,
  type TerminateResult,
} from '../types/ipc';
```

### 2. 假 snapshot 要濾掉被吃掉的（改兩處）
`getSnapshot` 裡：
```ts
  if (!inTauri()) return Promise.resolve(withoutEaten(mockSnapshot(Date.now())));
```
`onSnapshot` 裡的 `setInterval` 改成：
```ts
    const id = window.setInterval(
      () => handler(withoutEaten(mockSnapshot(Date.now()))),
      POLL_INTERVAL_DEFAULT_MS,
    );
```

### 3. 檔案最後加上（照抄）
```ts
/** SIGTERM 整個 session（後端最多等 3 秒）。expectedPids = session.pids。 */
export function terminateSession(session: Session): Promise<TerminateResult> {
  if (!inTauri()) return mockKill(session, session.pids, 'term');
  return call(COMMANDS.terminateSession, {
    req: { sessionId: session.id, expectedPids: session.pids },
  });
}

/** SIGKILL 指定的 pid（只傳上一步的 survivorPids）。只在使用者二次確認後呼叫。 */
export function forceKillSession(session: Session, pids: number[]): Promise<TerminateResult> {
  if (!inTauri()) return mockKill(session, pids, 'kill');
  return call(COMMANDS.forceKillSession, {
    req: { sessionId: session.id, expectedPids: pids },
  });
}

// ───── 以下只在瀏覽器（假資料）中使用 ─────

/** 瀏覽器模式下「被吃掉」的 session id；之後的假 snapshot 會把它們濾掉。 */
const mockEaten = new Set<string>();

function withoutEaten(s: MemorySnapshot): MemorySnapshot {
  return { ...s, sessions: s.sessions.filter((x) => !mockEaten.has(x.id)) };
}

/**
 * 假的結束行程（等 800ms 模擬 SIGTERM 等待）：
 * - id 含 "node"：reject `"session-not-found: <name>"`（測失敗路徑）
 * - id 含 "spotify" 且是 term：最後一個 pid 存活（測強制結束路徑）
 * - 其他：全部結束；freedBytes 依行程數平均分攤 session.memoryBytes
 */
function mockKill(session: Session, pids: number[], signal: 'term' | 'kill'): Promise<TerminateResult> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (session.id.includes('node')) {
        reject(`session-not-found: ${session.name}`);
        return;
      }
      const survivorPids = signal === 'term' && session.id.includes('spotify') ? pids.slice(-1) : [];
      const exitedPids = pids.filter((p) => !survivorPids.includes(p));
      if (survivorPids.length === 0) mockEaten.add(session.id);
      const perProc = session.memoryBytes / Math.max(1, session.pids.length);
      resolve({
        sessionId: session.id,
        signal,
        exitedPids,
        survivorPids,
        skippedPids: [],
        freedBytes: Math.round(perProc * exitedPids.length),
      });
    }, 800);
  });
}
```

## 不要做
- 不要改 `src/types/ipc.ts`、`mockSnapshot.ts`。
- 不要在 Tauri 模式下用假資料（`inTauri()` 為 true 時一定呼叫 `call(...)`）。
- 不要新增依賴。

## 驗收
```bash
pnpm typecheck
pnpm test
```
（這個檔案用到 `window`，不寫單元測試；T27 的測試會用假的 api，T35 完成後 Planner 會在瀏覽器實測整個流程。）

## 完成後
寫 `tasks/T26-api-kill.report.md`，**貼上真實的指令輸出**。
