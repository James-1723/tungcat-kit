import type { MemorySnapshot, Session } from '../types/ipc';

/**
 * 產生一份假的 MemorySnapshot。
 * - 記憶體數值乘上 wobble = 1 + 0.03 * Math.sin(nowMs / 4000)，讓畫面每 2 秒有些微變動。
 * - sessions 依 memoryBytes 由大到小排序。
 * - pids：每個 session 從自己的 pidStart 起連續 processCount 個。
 */
export function mockSnapshot(nowMs: number): MemorySnapshot {
  const MB = 1024 * 1024;
  const GB = 1024 * MB;

  const wobble = 1 + 0.03 * Math.sin(nowMs / 4000);

  const BASE: ReadonlyArray<Omit<Session, 'pids'> & { pidStart: number }> = [
    { id: 'com.google.Chrome', name: 'Google Chrome', bundleId: 'com.google.Chrome', bundlePath: '/Applications/Google Chrome.app', memoryBytes: 1.8 * GB, processCount: 14, lock: null, pidStart: 1000 },
    { id: 'com.tinyspeck.slackmacgap', name: 'Slack', bundleId: 'com.tinyspeck.slackmacgap', bundlePath: '/Applications/Slack.app', memoryBytes: 612 * MB, processCount: 5, lock: null, pidStart: 2000 },
    { id: 'com.apple.WindowServer', name: 'WindowServer', bundleId: null, bundlePath: null, memoryBytes: 402 * MB, processCount: 1, lock: 'systemProcess', pidStart: 300 },
    { id: 'notion.id', name: 'Notion', bundleId: 'notion.id', bundlePath: '/Applications/Notion.app', memoryBytes: 388 * MB, processCount: 6, lock: null, pidStart: 3000 },
    { id: 'com.microsoft.VSCode', name: 'Visual Studio Code', bundleId: 'com.microsoft.VSCode', bundlePath: '/Applications/Visual Studio Code.app', memoryBytes: 356 * MB, processCount: 9, lock: null, pidStart: 4000 },
    { id: 'com.spotify.client', name: 'Spotify', bundleId: 'com.spotify.client', bundlePath: '/Applications/Spotify.app', memoryBytes: 280 * MB, processCount: 4, lock: null, pidStart: 6000 },
    { id: 'exe:/usr/local/bin/node', name: 'node', bundleId: null, bundlePath: null, memoryBytes: 210 * MB, processCount: 3, lock: null, pidStart: 5000 },
    { id: 'com.apple.finder', name: 'Finder', bundleId: 'com.apple.finder', bundlePath: '/System/Library/CoreServices/Finder.app', memoryBytes: 140 * MB, processCount: 1, lock: 'systemProcess', pidStart: 600 },
    { id: 'app.tungcat.desktop', name: 'TungCat', bundleId: 'app.tungcat.desktop', bundlePath: null, memoryBytes: 96 * MB, processCount: 1, lock: 'selfApp', pidStart: 9000 },
    { id: 'exe:/usr/sbin/mDNSResponder', name: 'mDNSResponder', bundleId: null, bundlePath: null, memoryBytes: 12 * MB, processCount: 1, lock: 'rootOwned', pidStart: 700 },
  ];

  const sessions: Session[] = BASE.map(({ pidStart, ...s }) => ({
    ...s,
    memoryBytes: Math.round(s.memoryBytes * wobble),
    pids: Array.from({ length: s.processCount }, (_, i) => pidStart + i),
  }));

  // 依 memoryBytes 由大到小排序
  sessions.sort((a, b) => b.memoryBytes - a.memoryBytes);

  const totalBytes = 16 * GB;
  const wiredBytes = 3.1 * GB;
  const compressedBytes = 1.4 * GB;
  const swapUsedBytes = 0.5 * GB;
  const appBytes = Math.round(7.2 * GB * wobble);
  const usedBytes = appBytes + wiredBytes + compressedBytes;

  return {
    takenAtMs: nowMs,
    stats: {
      totalBytes,
      usedBytes,
      appBytes,
      wiredBytes,
      compressedBytes,
      swapUsedBytes,
      pressure: 'normal' as const,
    },
    sessions,
  };
}
