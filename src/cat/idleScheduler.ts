import type { ActionId } from '../sprites/catA';

export interface IdleSchedulerOptions {
  random?: () => number;
  minMs?: number;
  maxMs?: number;
}

export interface IdleScheduler {
  update(dtMs: number): ActionId | null;
  reset(): void;
  readonly remainingMs: number;
}

export function createIdleScheduler(opts?: IdleSchedulerOptions): IdleScheduler {
  const rand = opts?.random ?? Math.random;
  const minMs = opts?.minMs ?? 6000;
  const maxMs = opts?.maxMs ?? 15000;

  let remaining: number = minMs + rand() * (maxMs - minMs);

  return {
    update(dtMs: number): ActionId | null {
      if (dtMs <= 0) return null;
      remaining -= dtMs;
      if (remaining > 0) return null;
      const action: ActionId = rand() < 0.5 ? 'lick' : 'stretch';
      remaining = minMs + rand() * (maxMs - minMs);
      return action;
    },
    reset(): void {
      remaining = minMs + rand() * (maxMs - minMs);
    },
    get remainingMs(): number {
      return remaining;
    },
  };
}
