// TungCat IPC 型別契約（前端）。
//
// Planner 維護，Executor 不要修改。需要改動請寫在任務報告的「阻礙／疑問」。
// Rust 對應檔：src-tauri/src/ipc.rs。欄位名稱、enum 字串必須與 Rust 逐字一致。
//
// - 所有記憶體數值單位都是 bytes（number；u64 在 2^53 內安全）。
// - Rust 的 Option<T> 在這裡是 `T | null`。
// - Command 失敗時 invoke() 會 reject 一個 string，開頭是 IPC_ERRORS 的代碼。

// ───────────────────────── 常數 ─────────────────────────

export const EVENTS = {
  /** 後端每次輪詢後 emit，payload = MemorySnapshot */
  snapshot: 'tungcat:snapshot',
} as const;

export const COMMANDS = {
  getSnapshot: 'get_snapshot',
  setPollInterval: 'set_poll_interval',
  terminateSession: 'terminate_session',
  forceKillSession: 'force_kill_session',
  getSessionIcon: 'get_session_icon',
  getCacheInfo: 'get_cache_info',
  trashCache: 'trash_cache',
} as const;

export type CommandName = (typeof COMMANDS)[keyof typeof COMMANDS];

export const IPC_ERRORS = {
  sessionNotFound: 'session-not-found',
  sessionLocked: 'session-locked',
  noMatchingPids: 'no-matching-pids',
  noCache: 'no-cache',
  osError: 'os-error',
} as const;

export type IpcErrorCode = (typeof IPC_ERRORS)[keyof typeof IPC_ERRORS];

export const POLL_INTERVAL_DEFAULT_MS = 2000;
export const POLL_INTERVAL_MIN_MS = 1000;
export const POLL_INTERVAL_MAX_MS = 10000;
export const TERM_GRACE_MS = 3000;

// ───────────────────────── 記憶體 ─────────────────────────

export type MemoryPressure = 'normal' | 'warning' | 'critical';

export interface MemoryStats {
  totalBytes: number;
  /** app + wired + compressed */
  usedBytes: number;
  appBytes: number;
  wiredBytes: number;
  compressedBytes: number;
  swapUsedBytes: number;
  pressure: MemoryPressure;
}

// ───────────────────────── Session ─────────────────────────

export type LockReason = 'systemProcess' | 'rootOwned' | 'selfApp';

export interface Session {
  /** bundle id，或 `exe:<path>`，或 `pid:<pid>` */
  id: string;
  name: string;
  bundleId: string | null;
  bundlePath: string | null;
  memoryBytes: number;
  processCount: number;
  /** 依記憶體由大到小 */
  pids: number[];
  /** 非 null = 鎖住，不可拖曳、不可結束 */
  lock: LockReason | null;
}

export interface MemorySnapshot {
  /** Unix epoch 毫秒 */
  takenAtMs: number;
  stats: MemoryStats;
  /** 依 memoryBytes 由大到小 */
  sessions: Session[];
}

// ───────────────────────── 結束行程 ─────────────────────────

export interface TerminateRequest {
  sessionId: string;
  expectedPids: number[];
}

export type KillSignal = 'term' | 'kill';

export interface TerminateResult {
  sessionId: string;
  signal: KillSignal;
  exitedPids: number[];
  /** 等待期限後仍存活；非空時前端詢問是否強制結束 */
  survivorPids: number[];
  skippedPids: number[];
  freedBytes: number;
}

// ───────────────────────── 快取（M5，選做） ─────────────────────────

export interface CacheInfo {
  sessionId: string;
  bundleId: string;
  path: string;
  bytes: number;
}

export interface CacheTrashResult {
  sessionId: string;
  path: string;
  trashedBytes: number;
}

// ───────────────────────── Command 參數 / 回傳對照 ─────────────────────────
// invoke 的參數 key 是 camelCase（Tauri 會自動轉成 Rust 的 snake_case 參數名）。

export interface CommandArgs {
  get_snapshot: Record<string, never>;
  set_poll_interval: { intervalMs: number };
  terminate_session: { req: TerminateRequest };
  force_kill_session: { req: TerminateRequest };
  get_session_icon: { sessionId: string };
  get_cache_info: { sessionId: string };
  trash_cache: { sessionId: string };
}

export interface CommandResults {
  get_snapshot: MemorySnapshot;
  /** 回傳實際套用（clamp 後）的毫秒數 */
  set_poll_interval: number;
  terminate_session: TerminateResult;
  force_kill_session: TerminateResult;
  /** `data:image/png;base64,...`，拿不到為 null */
  get_session_icon: string | null;
  /** 沒有快取資料夾為 null */
  get_cache_info: CacheInfo | null;
  trash_cache: CacheTrashResult;
}
