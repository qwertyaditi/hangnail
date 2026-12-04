/**
 * Centralised animation durations and easings for Hangnail.
 *
 * Grounded in .kiro/steering/style.md (timing budgets, easings) and
 * .kiro/specs/hangnail-shop/design.md (timeline keyframes). All durations are
 * in SECONDS unless the name ends in `_MS`.
 *
 * Every animation in the app derives its duration through `motion()` so the
 * reduced-motion behaviour lives in exactly one place.
 */

// --- Big-transition budgets (style.md) ---------------------------------------
/** First-time big transition budget: <= 1.6s. */
export const BIG_TRANSITION_FIRST = 1.6;
/** Repeat big transition budget: <= 0.8s. */
export const BIG_TRANSITION_REPEAT = 0.8;
/** Reduced-motion crossfade replaces every big timeline. 250ms. */
export const REDUCED_CROSSFADE_MS = 250;
export const REDUCED_CROSSFADE = REDUCED_CROSSFADE_MS / 1000;

// --- Select / reach timeline keyframes (design.md) ---------------------------
export const REACH_KEYFRAMES = {
  /** fingers curl (curl_anticipate) */
  curl: 0.3,
  /** hand lifts off the hook */
  lift: 0.5,
  /** reach clip + tween, ease back.out(1.4) */
  reach: 0.6,
  /** overshoot settle; camera dolly finishes */
  settle: 1.35,
  /** hand rotates palm-down onto the slab; UI fades in */
  palmDown: 1.6,
} as const;

// --- Swap / finger-walk timeline keyframes (design.md) -----------------------
export const SWAP_KEYFRAMES = {
  /** hand lowers to stand on fingertips */
  lower: 0.0,
  /** tween away into fog begins */
  retreat: 0.2,
  /** dim/out of focus -> swap nail materials here */
  swap: 0.45,
  /** finger_walk_cycle begins translating toward camera */
  walk: 0.5,
  /** reach toward the camera */
  reach: 1.15,
  /** settle palm-down, reveal new tag */
  settle: 1.5,
} as const;
/** Shortened repeat finger-walk (~0.8s) once seenFirstWalk is true. */
export const SWAP_REPEAT = 0.8;

// --- Gesture / micro timings -------------------------------------------------
export const THUMBS_UP = 0.4;
export const PAPER_WRAP = 0.5;
/** customisation skin flush wrist -> fingertips */
export const SKIN_FLUSH = 1.0;
/** linger on price before a point gesture */
export const PRICE_LINGER = 2.0;
/** idle before a nail_tap toward camera */
export const IDLE_TAP = 10.0;

// --- Audio ramps (design.md audio design) ------------------------------------
/** view-change layer volume ramp */
export const AUDIO_VIEW_RAMP = 1.5;
/** motion filter / heartbeat recover after motion:end */
export const AUDIO_DUCK_RECOVER = 1.2;
/** music ducked under a scare stinger */
export const AUDIO_SCARE_DUCK_MS = 50;

// --- Easings (GSAP names) ----------------------------------------------------
/** camera moves */
export const EASE_CAMERA = 'power3.inOut';
/** reaches / overshoot */
export const EASE_REACH = 'back.out(1.4)';

// --- Reduced-motion scalars (design.md) --------------------------------------
/** sway amplitude drops to 20% under reduced motion */
export const REDUCED_SWAY_SCALE = 0.2;

/** The kind of motion value being requested, so motion() can pick the right
 * reduced-motion fallback. */
export type MotionKind = 'transition' | 'sway' | 'shake';

export interface MotionOptions {
  /** The in-app "Reduce motion" toggle (settings.reduceMotion). */
  reduceMotion?: boolean;
  /** What the duration drives; defaults to a big 'transition'. */
  kind?: MotionKind;
}

/**
 * True when the OS requests reduced motion. Guarded so it is safe to call in
 * non-DOM / test environments where window or matchMedia is unavailable.
 */
export function prefersReducedMotionOS(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns the effective value for a requested duration (seconds) or amplitude.
 *
 * Reduced motion is active when EITHER the OS prefers-reduced-motion media
 * query matches OR the in-app toggle is on. When active:
 *  - 'transition' -> collapse to the 250ms crossfade
 *  - 'shake'      -> disabled (0)
 *  - 'sway'       -> scaled to 20%
 * Otherwise the requested value is returned unchanged.
 */
export function motion(requested: number, options: MotionOptions = {}): number {
  const { reduceMotion = false, kind = 'transition' } = options;
  const reduced = reduceMotion || prefersReducedMotionOS();
  if (!reduced) return requested;

  switch (kind) {
    case 'shake':
      return 0;
    case 'sway':
      return requested * REDUCED_SWAY_SCALE;
    case 'transition':
    default:
      return REDUCED_CROSSFADE;
  }
}
