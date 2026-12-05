/**
 * Ghost scare scheduler (task 11.2) - the PURE scheduling brain behind the
 * GhostDirector. No React, no three.js, no timers of its own: everything that
 * varies (the clock, the RNG, the ?demo=1 flag) is injected so the whole thing
 * is deterministic under Vitest fake timers.
 *
 * The GhostDirector owns the real setTimeout/interval loop and the store; this
 * module only answers two questions:
 *   1. canScare(state, now)        - is a scare allowed right now?
 *   2. nextAttemptDelayMs(...)     - how long until the next attempt?
 * plus the demo-mode overrides and the variant/discount decisions.
 */

import type { ScaresSetting, View } from '../data/types';

/** The slice of AppState canScare() reads (design.md "Scheduling"). */
export interface ScareGuardState {
  settings: { scares: ScaresSetting };
  view: View;
  transitioning: boolean;
  isDragging: boolean;
  lastInteractionAt: number;
  scaresThisSession: number;
}

/** The scare variants (design.md "Variants" table). */
export type ScareVariant = 'rush' | 'peek' | 'reflection' | 'bag';

// --- Tunables (design.md "Scheduling") --------------------------------------

/** First eligible attempt: 45 s after entering the shop. */
export const FIRST_ATTEMPT_MS = 45_000;
/** Normal next-attempt window: random(60, 150) s. */
export const MIN_GAP_MS = 60_000;
export const MAX_GAP_MS = 150_000;
/** When canScare() is false, retry this often until it passes. */
export const RETRY_MS = 3_000;
/** A scare is blocked until the user has been idle this long. */
export const IDLE_GUARD_MS = 10_000;
/** Hard cap on scares per session. */
export const MAX_SCARES_PER_SESSION = 5;
/** Normal chance a scare also drops a BOO10 discount tag (~30%). */
export const DISCOUNT_CHANCE = 0.3;

// --- Demo mode (?demo=1 user requirement) -----------------------------------

/** Demo: first scare 20 s after entering the shop. */
export const DEMO_FIRST_ATTEMPT_MS = 20_000;
/** Demo: then one every 40 s thereafter. */
export const DEMO_GAP_MS = 40_000;

/**
 * Read the ?demo=1 flag off the current URL. Parsed once by the GhostDirector
 * and threaded through as a plain boolean, so this is the only place that
 * touches window.location and tests never depend on the URL.
 */
export function readDemoFlag(search: string = typicalSearch()): boolean {
  return new URLSearchParams(search).get('demo') === '1';
}

function typicalSearch(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  return window.location.search;
}

/**
 * canScare - EXACTLY design.md's guard:
 *   scares !== 'off' && view not splash/checkout && !transitioning &&
 *   !isDragging && now - lastInteractionAt > 10_000 && scaresThisSession < 5.
 *
 * `now` and `lastInteractionAt` share a clock (ms since entering / epoch); the
 * caller passes whichever it uses consistently.
 */
export function canScare(state: ScareGuardState, now: number): boolean {
  return (
    state.settings.scares !== 'off' &&
    state.view !== 'splash' &&
    state.view !== 'checkout' &&
    !state.transitioning &&
    !state.isDragging &&
    now - state.lastInteractionAt > IDLE_GUARD_MS &&
    state.scaresThisSession < MAX_SCARES_PER_SESSION
  );
}

/**
 * In DEMO mode we relax exactly two guards so the fixed 20s/40s cadence can run
 * unattended for a long demo (documented deviation, user requirement):
 *   - the 60-150s randomness (replaced by the fixed cadence), and
 *   - the max-5/session cap (a demo can run past five scares).
 * Every other safety guard still applies (scares!=='off', not on
 * splash/checkout, not transitioning, not mid-drag, 10s idle). The discount
 * gate is handled separately in shouldDropDiscount().
 */
export function canScareDemo(state: ScareGuardState, now: number): boolean {
  return (
    state.settings.scares !== 'off' &&
    state.view !== 'splash' &&
    state.view !== 'checkout' &&
    !state.transitioning &&
    !state.isDragging &&
    now - state.lastInteractionAt > IDLE_GUARD_MS
    // NOTE: intentionally NO scaresThisSession < 5 cap in demo mode.
  );
}

/** The right guard for the current mode. */
export function guardFor(demo: boolean, state: ScareGuardState, now: number): boolean {
  return demo ? canScareDemo(state, now) : canScare(state, now);
}

/**
 * Milliseconds until the NEXT attempt, given how many scares have fired so far.
 * - demo: fixed cadence, FIRST at 20s, then every 40s.
 * - normal: FIRST at 45s, then random(60, 150)s.
 *
 * `rng` defaults to Math.random but is injectable for deterministic tests.
 */
export function nextAttemptDelayMs(
  firedCount: number,
  demo: boolean,
  rng: () => number = Math.random,
): number {
  if (demo) {
    return firedCount === 0 ? DEMO_FIRST_ATTEMPT_MS : DEMO_GAP_MS;
  }
  if (firedCount === 0) return FIRST_ATTEMPT_MS;
  return MIN_GAP_MS + rng() * (MAX_GAP_MS - MIN_GAP_MS);
}

/**
 * Whether this scare should also drop a BOO10 discount tag.
 * demo => ALWAYS (bypasses the ~30% gate, user requirement).
 * normal => ~30% chance.
 */
export function shouldDropDiscount(demo: boolean, rng: () => number = Math.random): boolean {
  if (demo) return true;
  return rng() < DISCOUNT_CHANCE;
}

/**
 * The variants allowed for a given view and scares setting.
 * - gentle => peek/reflection only (no rush, no bag), per design.md.
 * - rush: rail/slab. peek: rail. reflection: slab. bag: any view, but only
 *   gated on a non-empty cart (checked by the caller via `cartCount`).
 */
export function eligibleVariants(
  view: View,
  scares: ScaresSetting,
  cartCount: number,
): ScareVariant[] {
  const gentle = scares === 'gentle';
  const out: ScareVariant[] = [];

  if (view === 'rail') {
    if (!gentle) out.push('rush');
    out.push('peek');
  }
  if (view === 'slab') {
    if (!gentle) out.push('rush');
    out.push('reflection');
  }
  if (cartCount > 0) out.push('bag');

  return out;
}

/** Relative weights for the weighted random pick (design.md: rush is the headline). */
const VARIANT_WEIGHTS: Record<ScareVariant, number> = {
  rush: 3,
  peek: 2,
  reflection: 2,
  bag: 1,
};

/**
 * Weighted-random pick among the eligible variants for the current view +
 * setting. Returns null when nothing is eligible (e.g. a view with no variant),
 * so the GhostDirector can simply skip and reschedule. `rng` injectable.
 */
export function pickVariant(
  view: View,
  scares: ScaresSetting,
  cartCount: number,
  rng: () => number = Math.random,
): ScareVariant | null {
  const options = eligibleVariants(view, scares, cartCount);
  if (options.length === 0) return null;

  const total = options.reduce((sum, v) => sum + VARIANT_WEIGHTS[v], 0);
  let roll = rng() * total;
  for (const variant of options) {
    roll -= VARIANT_WEIGHTS[variant];
    if (roll < 0) return variant;
  }
  return options[options.length - 1];
}
