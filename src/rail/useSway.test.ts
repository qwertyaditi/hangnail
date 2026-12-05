import { describe, expect, it } from 'vitest';
import { createSwayState, stepPendulum } from './useSway';
import { hookPositions, isFarHook } from './layout';

describe('stepPendulum', () => {
  it('decays toward rest with no impulse (damping removes energy)', () => {
    const state = createSwayState(0.25, 0); // starts displaced
    const startEnergy = Math.abs(state.theta) + Math.abs(state.omega);
    for (let i = 0; i < 600; i++) stepPendulum(state, 1 / 60, 0);
    const endEnergy = Math.abs(state.theta) + Math.abs(state.omega);
    expect(endEnergy).toBeLessThan(startEnergy);
    expect(Math.abs(state.theta)).toBeLessThan(0.01);
  });

  it('an impulse injects angular velocity', () => {
    const state = createSwayState(0, 0); // theta=0, omega=0 at phase 0
    stepPendulum(state, 1 / 60, 0.5);
    expect(state.omega).toBeGreaterThan(0);
  });

  it('stays finite across a huge delta (clamped sub-stepping)', () => {
    const state = createSwayState(0.5, 0.1);
    stepPendulum(state, 5, 2);
    expect(Number.isFinite(state.theta)).toBe(true);
    expect(Number.isFinite(state.omega)).toBe(true);
  });

  it('seeds different hands out of unison', () => {
    const a = createSwayState(0.1, 0);
    const b = createSwayState(0.7, 0);
    expect(a.theta).not.toBeCloseTo(b.theta, 5);
  });
});

describe('hookPositions', () => {
  it('returns an empty array for no hooks', () => {
    expect(hookPositions(0)).toEqual([]);
  });

  it('centres a single hook at the origin', () => {
    expect(hookPositions(1)).toEqual([0]);
  });

  it('spaces hooks evenly and centres them', () => {
    const xs = hookPositions(4, 1);
    expect(xs).toHaveLength(4);
    // Symmetric about 0.
    expect(xs[0]).toBeCloseTo(-xs[3], 6);
    expect(xs[1] - xs[0]).toBeCloseTo(1, 6);
  });
});

describe('isFarHook', () => {
  it('flags hooks beyond the far distance from the camera', () => {
    expect(isFarHook(0, 0, 4)).toBe(false);
    expect(isFarHook(5, 0, 4)).toBe(true);
    expect(isFarHook(-5, 0, 4)).toBe(true);
  });
});
