import { describe, expect, test } from 'vitest';
import { createIdleScheduler } from './idleScheduler';

describe('createIdleScheduler', () => {
  test('random: () => 0 — first tick at 6000ms boundary', () => {
    const scheduler = createIdleScheduler({ random: () => 0 });
    expect(scheduler.update(5999)).toBeNull();
    expect(scheduler.update(1)).toBe('lick');
  });

  test('random: () => 0.99 — first tick at 15000ms boundary', () => {
    const scheduler = createIdleScheduler({ random: () => 0.99 });
    expect(scheduler.update(14000)).toBeNull();
    expect(scheduler.update(1000)).toBe('stretch');
  });

  test('default params — remainingMs between 6000 and 15000', () => {
    const scheduler = createIdleScheduler();
    expect(scheduler.remainingMs).toBeGreaterThanOrEqual(6000);
    expect(scheduler.remainingMs).toBeLessThanOrEqual(15000);
  });

  test('reset — redraws interval', () => {
    const scheduler = createIdleScheduler({ random: () => 0 });
    scheduler.update(5000);
    scheduler.reset();
    expect(scheduler.update(5999)).toBeNull();
  });

  test('update(0) and update(-10) return null, remainingMs unchanged', () => {
    const scheduler = createIdleScheduler({ random: () => 0 });
    const before = scheduler.remainingMs;
    expect(scheduler.update(0)).toBeNull();
    expect(scheduler.update(-10)).toBeNull();
    expect(scheduler.remainingMs).toBe(before);
  });
});
