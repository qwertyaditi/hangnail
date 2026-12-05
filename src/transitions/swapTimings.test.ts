import { describe, expect, it } from 'vitest';
import {
  SWAP_KEYFRAMES,
  SWAP_REPEAT,
  swapBeats,
  swapDuration,
} from './timings';

describe('swapBeats()', () => {
  it('returns the raw keyframes at first-time scale', () => {
    expect(swapBeats(false)).toEqual(SWAP_KEYFRAMES);
  });

  it('keeps beats in non-decreasing order', () => {
    const b = swapBeats(false);
    expect(b.lower).toBeLessThanOrEqual(b.retreat);
    expect(b.retreat).toBeLessThanOrEqual(b.swap);
    expect(b.swap).toBeLessThanOrEqual(b.walk);
    expect(b.walk).toBeLessThan(b.reach);
    expect(b.reach).toBeLessThan(b.settle);
  });

  it('compresses the repeat run to the shortened budget', () => {
    expect(swapDuration(false)).toBe(SWAP_KEYFRAMES.settle);
    expect(swapDuration(true)).toBeCloseTo(SWAP_REPEAT);
  });

  it('scales every repeat beat by the same factor', () => {
    const first = swapBeats(false);
    const repeat = swapBeats(true);
    const scale = SWAP_REPEAT / SWAP_KEYFRAMES.settle;
    (Object.keys(first) as (keyof typeof first)[]).forEach((k) => {
      expect(repeat[k]).toBeCloseTo(first[k] * scale);
    });
  });
});
