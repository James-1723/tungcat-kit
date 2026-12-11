import { useEffect, useState } from 'react';
import type { Session } from '../types/ipc';
import { getSessionIcon } from '../lib/api';

/** 依 session id 取圖示的函式（測試時可注入假的）。 */
export type IconFetcher = (sessionId: string) => Promise<string | null>;

/** 進行中或已完成的請求：同一個 id 只會呼叫後端一次。 */
const pending = new Map<string, Promise<string | null>>();
/** 已經拿到的結果（null = 拿不到，用首字母）。卡片重新掛載時可以同步取用，不會閃。 */
const resolved = new Map<string, string | null>();

/**
 * 取圖示（有快取）。fetcher 失敗（reject）當作 null，也會被快取，不會一直重試。
 */
export function loadIcon(sessionId: string, fetcher: IconFetcher = getSessionIcon): Promise<string | null> {
  const existing = pending.get(sessionId);
  if (existing) return existing;
  const p = fetcher(sessionId)
    .catch(() => null)
    .then((url) => {
      resolved.set(sessionId, url);
      return url;
    });
  pending.set(sessionId, p);
  return p;
}

/** 已經拿到的結果：undefined = 還沒拿到；null = 拿不到。 */
export function peekIcon(sessionId: string): string | null | undefined {
  return resolved.get(sessionId);
}

/** 只給測試用：清空快取。 */
export function clearIconCache(): void {
  pending.clear();
  resolved.clear();
}

/**
 * 卡片用的 hook：回傳圖示 data URL，或 null（還沒拿到／拿不到／不是 App bundle）。
 * bundlePath 是 null 的 session 不呼叫後端。
 */
export function useSessionIcon(session: Session): string | null {
  const id = session.id;
  const eligible = session.bundlePath !== null;
  const [url, setUrl] = useState<string | null>(() => peekIcon(id) ?? null);

  useEffect(() => {
    if (!eligible) return;
    let alive = true;
    setUrl(peekIcon(id) ?? null);
    void loadIcon(id).then((u) => {
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [id, eligible]);

  return eligible ? url : null;
}
