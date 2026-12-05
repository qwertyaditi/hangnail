import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BIG_TRANSITION_FIRST,
  BIG_TRANSITION_REPEAT,
  REACH_KEYFRAMES,
  REDUCED_CROSSFADE,
  REDUCED_SWAY_SCALE,
  motion,
  prefersReducedMotionOS,
  reachBeats,
  reachDuration,
} from './timings';

type MatchMediaFn = typeof window.matchMedia;

function mockMatchMedia(matches: boolean): void {
  const impl: MatchMediaFn = (query: string) =>
    ({
      matches,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
  vi.stubGlobal('matchMedia', impl);
  window.matchMedia = impl;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('motion()', () => {
  it('returns the full duration when reduced motion is off (toggle + OS)', () => {
    mockMatchMedia(false);
    expect(motion(BIG_TRANSITION_FIRST, { reduceMotion: false })).toBe(BIG_TRANSITION_FIRST);
  });

  it('collapses a transition to the crossfade when the in-app toggle is on', () => {
    mockMatchMedia(false);
    expect(motion(BIG_TRANSITION_FIRST, { reduceMotion: true })).toBe(REDUCED_CROSSFADE);
  });

  it('collapses a transition when the OS prefers-reduced-motion query matches', () => {
    mockMatchMedia(true);
    expect(prefersReducedMotionOS()).toBe(true);
    expect(motion(BIG_TRANSITION_FIRST, { reduceMotion: false })).toBe(REDUCED_CROSSFADE);
  });

  it('scales sway amplitude to 20% under reduced motion', () => {
    mockMatchMedia(false);
    expect(motion(1, { reduceMotion: true, kind: 'sway' })).toBeCloseTo(REDUCED_SWAY_SCALE);
  });

  it('disables shake under reduced motion', () => {
    mockMatchMedia(false);
    expect(motion(0.3, { reduceMotion: true, kind: 'shake' })).toBe(0);
  });

  it('treats matchMedia as absent without throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    window.matchMedia = undefined as unknown as MatchMediaFn;
    expect(prefersReducedMotionOS()).toBe(false);
  });
});

describe('reachBeats()', () => {
  it('returns the raw keyframes at first-time scale', () => {
    expect(reachBeats(false)).toEqual(REACH_KEYFRAMES);
  });

  it('keeps beats in ascending order', () => {
    const b = reachBeats(false);
    expect(b.curl).toBeLessThan(b.lift);
    expect(b.lift).toBeLessThan(b.reach);
    expect(b.reach).toBeLessThan(b.settle);
    expect(b.settle).toBeLessThan(b.palmDown);
  });

  it('halves every beat on the repeat budget (design.md "times x 0.5")', () => {
    const first = reachBeats(false);
    const repeat = reachBeats(true);
    (Object.keys(first) as (keyof typeof first)[]).forEach((k) => {
      expect(repeat[k]).toBeCloseTo(first[k] * 0.5);
    });
  });

  it('lands the first-time transition within the first-time budget', () => {
    expect(reachDuration(false)).toBeLessThanOrEqual(BIG_TRANSITION_FIRST + 1e-9);
    expect(reachDuration(false)).toBe(REACH_KEYFRAMES.palmDown);
  });

  it('lands the repeat transition within the repeat budget', () => {
    expect(reachDuration(true)).toBeLessThanOrEqual(BIG_TRANSITION_REPEAT + 1e-9);
  });
});
