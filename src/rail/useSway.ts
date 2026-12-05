/**
 * Damped-pendulum sway for a hanging hand (design.md):
 *   theta'' = -k*theta - c*theta' + impulse
 *
 * The integrator is a pure function so it can be unit-tested without a WebGL
 * context. `useSway` wraps it in a per-hand stateful object the Rail advances
 * each frame via useFrame.
 */

import { useMemo } from 'react';
import {
  SWAY_AMPLITUDE,
  SWAY_C,
  SWAY_K,
  SWAY_K_VARIATION,
  motion,
} from '../transitions/timings';

/** Mutable sway state for a single pendulum. */
export interface SwayState {
  /** Current angular offset (radians). */
  theta: number;
  /** Current angular velocity (radians/second). */
  omega: number;
  /** Per-hand stiffness (SWAY_K with a slight variation). */
  k: number;
  /** Damping coefficient. */
  c: number;
}

/** Deterministic-but-varied initial state seeded from a phase in [0, 1). */
export function createSwayState(phase: number, kVariation: number): SwayState {
  const k = SWAY_K * (1 + kVariation);
  // Seed theta/omega from the phase so no two hands start in unison.
  return {
    theta: Math.sin(phase * Math.PI * 2) * SWAY_AMPLITUDE,
    omega: Math.cos(phase * Math.PI * 2) * SWAY_AMPLITUDE,
    k,
    c: SWAY_C,
  };
}

/**
 * Advance one pendulum by `dt` seconds with an external angular `impulse`
 * (radians/second added to velocity this step). Mutates and returns `state`.
 * Large frames are sub-stepped so the explicit integrator stays stable.
 */
export function stepPendulum(state: SwayState, dt: number, impulse: number): SwayState {
  // Apply the impulse once up front (it is a velocity kick, not a sustained
  // force), then integrate the spring over capped sub-steps.
  state.omega += impulse;

  const MAX_STEP = 1 / 120;
  let remaining = Math.min(dt, 0.1); // clamp huge tab-switch deltas
  while (remaining > 0) {
    const h = Math.min(MAX_STEP, remaining);
    const accel = -state.k * state.theta - state.c * state.omega;
    state.omega += accel * h;
    state.theta += state.omega * h;
    remaining -= h;
  }
  return state;
}

/** Options controlling the amplitude clamp a hand's sway is allowed. */
export interface UseSwayOptions {
  /** 0..1 seed so each hand starts at a different point in its swing. */
  phase: number;
  /** -1..1 per-hand stiffness variation fraction. */
  kVariation: number;
  reduceMotion?: boolean;
}

/** A per-hand sway controller created once and advanced each frame. */
export interface SwayController {
  readonly state: SwayState;
  /** The amplitude ceiling after motion({kind:'sway'}) scaling. */
  readonly amplitude: number;
  /** Advance by dt with an external impulse; returns the clamped theta. */
  advance: (dt: number, impulse: number) => number;
}

/**
 * React hook: one stable sway controller per hand. Amplitude is routed through
 * motion({kind:'sway'}) so reduced motion drops it to 20%.
 */
export function useSway({ phase, kVariation, reduceMotion }: UseSwayOptions): SwayController {
  return useMemo(() => {
    const state = createSwayState(phase, kVariation * SWAY_K_VARIATION);
    const amplitude = motion(SWAY_AMPLITUDE, { kind: 'sway', reduceMotion });
    return {
      state,
      amplitude,
      advance(dt: number, impulse: number): number {
        stepPendulum(state, dt, impulse);
        // Soft clamp so an aggressive conveyor impulse cannot fling a hand.
        const max = amplitude * 3;
        if (state.theta > max) state.theta = max;
        else if (state.theta < -max) state.theta = -max;
        return state.theta;
      },
    };
    // Controller is stable for the hand's lifetime; phase/kVariation are seeds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
