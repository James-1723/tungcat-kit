import { describe, it, expect } from 'vitest';
// Vite ?raw：以字串匯入原始檔，用來確認逐位元組相同（不需 node:fs）
import referenceSource from '../../reference/catA.ts?raw';
import copySource from './catA.ts?raw';
import { CAT_A_ANIMATIONS, CAT_A_PALETTE, CAT_A_SIZE, type ActionId } from './catA';

const ACTIONS: readonly ActionId[] = ['idle', 'lick', 'stretch', 'eat', 'vomit'];
const EXPECTED_FRAME_COUNTS: Record<ActionId, number> = { idle: 6, lick: 8, stretch: 7, eat: 6, vomit: 9 };

describe('Cat A sprite data', () => {
  it('is a byte-for-byte copy of reference/catA.ts', () => {
    expect(copySource.length).toBeGreaterThan(30000);
    expect(copySource).toBe(referenceSource);
  });

  it('declares 28×20', () => {
    expect(CAT_A_SIZE).toEqual({ w: 28, h: 20 });
  });

  it('has all five actions with the PRD frame counts', () => {
    expect(Object.keys(CAT_A_ANIMATIONS).sort()).toEqual([...ACTIONS].sort());
    for (const action of ACTIONS) {
      expect(CAT_A_ANIMATIONS[action].frames.length, action).toBe(EXPECTED_FRAME_COUNTS[action]);
    }
  });

  it.each(ACTIONS)('%s: frames.length === durations.length, durations positive', (action) => {
    const { frames, durations } = CAT_A_ANIMATIONS[action];
    expect(durations.length).toBe(frames.length);
    for (const d of durations) expect(d).toBeGreaterThan(0);
  });

  it.each(ACTIONS)('%s: every frame is 28×20', (action) => {
    CAT_A_ANIMATIONS[action].frames.forEach((frame, i) => {
      expect(frame.length, `${action}[${i}] rows`).toBe(CAT_A_SIZE.h);
      frame.forEach((row, y) => expect(row.length, `${action}[${i}] row ${y}`).toBe(CAT_A_SIZE.w));
    });
  });

  it.each(ACTIONS)('%s: every non-transparent char is in the palette', (action) => {
    CAT_A_ANIMATIONS[action].frames.forEach((frame, i) => {
      for (const row of frame) {
        for (const ch of row) {
          if (ch !== '.') expect(CAT_A_PALETTE[ch], `${action}[${i}] char "${ch}"`).toBeDefined();
        }
      }
    });
  });
});
