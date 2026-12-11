import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  COMMANDS,
  EVENTS,
  POLL_INTERVAL_DEFAULT_MS,
  type CommandArgs,
  type CommandResults,
  type MemorySnapshot,
} from '../types/ipc';
import { mockSnapshot } from './mockSnapshot';

/** 是否跑在 Tauri webview 裡（false = 一般瀏覽器，用假資料）。 */
export function inTauri(): boolean {
  return isTauri();
}

/** 型別安全的 invoke：參數與回傳型別由 CommandArgs / CommandResults 決定。 */
export function call<K extends keyof CommandArgs>(
  cmd: K,
  args: CommandArgs[K],
): Promise<CommandResults[K]> {
  return invoke<CommandResults[K]>(cmd, args);
}

export function getSnapshot(): Promise<MemorySnapshot> {
  if (!inTauri()) return Promise.resolve(mockSnapshot(Date.now()));
  return call(COMMANDS.getSnapshot, {});
}

export function setPollInterval(intervalMs: number): Promise<number> {
  if (!inTauri()) return Promise.resolve(intervalMs);
  return call(COMMANDS.setPollInterval, { intervalMs });
}

/** 訂閱後端每次輪詢的 snapshot。回傳取消訂閱的函式（Promise）。 */
export function onSnapshot(handler: (snapshot: MemorySnapshot) => void): Promise<UnlistenFn> {
  if (!inTauri()) {
    const id = window.setInterval(() => handler(mockSnapshot(Date.now())), POLL_INTERVAL_DEFAULT_MS);
    return Promise.resolve(() => window.clearInterval(id));
  }
  return listen<MemorySnapshot>(EVENTS.snapshot, (event) => handler(event.payload));
}
