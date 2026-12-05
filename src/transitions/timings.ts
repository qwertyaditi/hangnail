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

/**
 * Sub-durations the select/reach timeline layers over its beats. Kept here so
 * no component hardcodes a duration (contribution rule). The rail's other hands
 * dim and the depth-of-field ramps in over RAIL_DIM / DOF_RAMP at t0.
 */
export const RAIL_DIM = 0.4;
export const DOF_RAMP = 0.4;
/** Small upward pop when the hand unhooks, and the palm-down rotate at the end. */
export const UNHOOK_POP = 0.18;

/**
 * The ordered beat names of the select -> reach timeline, matching
 * REACH_KEYFRAMES and design.md's timing table.
 */
export type ReachBeat = 'curl' | 'lift' | 'reach' | 'settle' | 'palmDown';

/**
 * Compute the absolute beat times (seconds) of the select -> reach timeline,
 * scaled to the active budget. First-time runs use the full REACH_KEYFRAMES;
 * repeat runs (seenFirstReach) halve every time (design.md: "times x 0.5"),
 * landing within BIG_TRANSITION_REPEAT.
 *
 * Pure and side-effect free so it can be unit tested.
 */
export function reachBeats(repeat: boolean): Record<ReachBeat, number> {
  const scale = repeat ? BIG_TRANSITION_REPEAT / BIG_TRANSITION_FIRST : 1;
  return {
    curl: REACH_KEYFRAMES.curl * scale,
    lift: REACH_KEYFRAMES.lift * scale,
    reach: REACH_KEYFRAMES.reach * scale,
    settle: REACH_KEYFRAMES.settle * scale,
    palmDown: REACH_KEYFRAMES.palmDown * scale,
  };
}

/** Total duration of the select -> reach timeline for a given budget. */
export function reachDuration(repeat: boolean): number {
  return reachBeats(repeat).palmDown;
}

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

/** The ordered beat names of the swap -> finger-walk timeline (design.md). */
export type SwapBeat = 'lower' | 'retreat' | 'swap' | 'walk' | 'reach' | 'settle';

/**
 * Absolute beat times (seconds) of the swap -> finger-walk timeline, scaled to
 * the active budget. First-time runs use the full SWAP_KEYFRAMES; repeat runs
 * (seenFirstWalk) compress to land within SWAP_REPEAT (design.md: "skip the
 * walk-away, start from a short 2-step walk (~0.8s)"). Pure + side-effect free
 * so it can be unit tested.
 */
export function swapBeats(repeat: boolean): Record<SwapBeat, number> {
  const full = SWAP_KEYFRAMES.settle;
  const scale = repeat ? SWAP_REPEAT / full : 1;
  return {
    lower: SWAP_KEYFRAMES.lower * scale,
    retreat: SWAP_KEYFRAMES.retreat * scale,
    swap: SWAP_KEYFRAMES.swap * scale,
    walk: SWAP_KEYFRAMES.walk * scale,
    reach: SWAP_KEYFRAMES.reach * scale,
    settle: SWAP_KEYFRAMES.settle * scale,
  };
}

/** Total duration of the swap -> finger-walk timeline for a given budget. */
export function swapDuration(repeat: boolean): number {
  return swapBeats(repeat).settle;
}

// --- Gesture / micro timings -------------------------------------------------
export const THUMBS_UP = 0.4;
export const PAPER_WRAP = 0.5;
/** Twine tie beat right after the butcher-paper wrap reveal. */
export const TWINE_TIE = 0.25;
/** Morgue-drawer wishlist panel slide-out / slide-in. */
export const DRAWER_SLIDE = 0.45;
/** customisation skin flush wrist -> fingertips */
export const SKIN_FLUSH = 1.0;
/** linger on price before a point gesture */
export const PRICE_LINGER = 2.0;
/** idle before a nail_tap toward camera */
export const IDLE_TAP = 10.0;

// --- Slab inspect (src/slab) -------------------------------------------------
/**
 * Exponential damping rate (per second) for the drag-to-rotate inertia on the
 * slab. Higher = the hand coasts for less time after the pointer lifts. Used as
 * the k in an `omega *= exp(-k*dt)` decay, so it is a rate, not a duration.
 */
export const DRAG_INERTIA_DAMPING = 4.5;
/** Camera zoom-to-nail tween when a nail is clicked (and the reset back). */
export const NAIL_ZOOM = 0.6;
/** Per-finger forward wiggle when a nail is clicked. */
export const NAIL_WIGGLE = 0.45;
/** Double-click reset of the hand's rotation + camera to the default view. */
export const INSPECT_RESET = 0.5;
/**
 * Minimum gap (seconds) between length-change creak one-shots while the length
 * slider is dragged, so the event bus is not spammed every frame (task 8.3).
 */
export const LENGTH_CREAK_THROTTLE = 0.18;

// --- Hand procedural animation (src/hand) ------------------------------------
/**
 * Default crossfade when the animation controller blends from one procedural
 * clip to another. Short so gestures feel responsive, not mushy.
 */
export const HAND_CROSSFADE = 0.25;
/** Period of the idle_relaxed breathing curl loop. */
export const IDLE_BREATHE = 4.0;
/** curl_anticipate: fingers curl inward before a reach. */
export const CURL_ANTICIPATE = 0.3;
/** Peak curl amount (radians at the proximal joint) for curl_anticipate. */
export const CURL_AMOUNT = 0.9;
/** twitch: quick small finger jitter on hover. */
export const TWITCH = 0.18;
/** Peak twitch amount (radians). */
export const TWITCH_AMOUNT = 0.12;
/** reach: wrist/fingers extend toward the camera. */
export const REACH = 0.6;
/** One full finger_walk_cycle (plant + lift of all four fingers). */
export const FINGER_WALK_CYCLE = 1.2;
/**
 * Camera bob amplitude (world units) nudged on each walk:step fingertip
 * contact during the swap walk. Tiny. Routed through motion({kind:'shake'}) so
 * reduced motion disables it entirely (design.md: camera bob is disabled under
 * reduced motion).
 */
export const CAMERA_BOB = 0.012;
/** How quickly a camera-bob nudge decays back to rest (per second). */
export const CAMERA_BOB_RECOVER = 9.0;
/** point / beckon / crawl gesture settle. */
export const POINT = 0.4;
export const BECKON = 0.6;
export const CRAWL_CYCLE = 1.4;
/** nail_tap: fingers tap toward +Z. */
export const NAIL_TAP = 0.5;
/** Hover yaw spring: profile -> ~45deg toward camera. */
export const HOVER_YAW_TARGET = Math.PI / 4;
export const HOVER_YAW_STIFFNESS = 6.0;

// --- Rail sway + hover + conveyor (src/rail) ---------------------------------
/**
 * Damped-pendulum sway (design.md: theta'' = -k.theta - c.theta' + impulse).
 * SWAY_K is the restoring stiffness, SWAY_C the damping; per-hand a small
 * random variation is applied to K so hands never swing in unison.
 */
export const SWAY_K = 9.0;
export const SWAY_C = 1.1;
/** Per-hand stiffness is SWAY_K * (1 +/- this fraction). */
export const SWAY_K_VARIATION = 0.18;
/** Rest sway amplitude (radians) folded through motion({kind:'sway'}). */
export const SWAY_AMPLITUDE = 0.12;
/** Conveyor acceleration -> swing impulse (radians/s per unit accel). */
export const CONVEYOR_IMPULSE_SCALE = 0.6;
/** How quickly the conveyor's own velocity decays once input stops (per s). */
export const CONVEYOR_SETTLE = 4.0;
/** Resting yaw: profile + ~15deg toward the camera so nails stay readable. */
export const RAIL_YAW_REST = Math.PI / 12;
/** Select yaw target: hand faces the camera (~90deg). */
export const RAIL_YAW_SELECT = Math.PI / 2;
/** Tag flip (front -> back) duration on hover/focus. */
export const TAG_FLIP = 0.35;
/** Non-matching hands slide off their hooks over this long when filters change. */
export const FILTER_SLIDE_OFF = 0.45;
/** Matching hands slide together to close gaps over this long. */
export const FILTER_REFLOW = 0.4;

// --- Nail geometry tweens (src/hand/nailGeometry) ----------------------------
/** Shape swap crossfade when the nail shape changes. */
export const NAIL_SHAPE_TWEEN = 0.4;
/** Length slider tween when the nail length changes. */
export const NAIL_LENGTH_TWEEN = 0.35;

// --- Audio ramps (design.md audio design) ------------------------------------
/** view-change layer volume ramp */
export const AUDIO_VIEW_RAMP = 1.5;
/** motion filter / heartbeat recover after motion:end */
export const AUDIO_DUCK_RECOVER = 1.2;
/** music ducked under a scare stinger */
export const AUDIO_SCARE_DUCK_MS = 50;

// --- Ghost scares (src/scares, design.md "Variants") -------------------------
/** rush: ghost flies from the fog at the camera, "BOO!", total beat. */
export const SCARE_RUSH = 1.2;
/** rush: the 0.3s camera shake, routed through motion({kind:'shake'}). */
export const SCARE_SHAKE = 0.3;
/** peek: ghost half-out behind a rail hand; auto-vanishes after 4s. */
export const SCARE_PEEK = 4.0;
/** reflection: faint ghost in the slab reflection; <= 3s. */
export const SCARE_REFLECTION = 3.0;
/** bag: ghost pops out of the cart bag icon. */
export const SCARE_BAG = 1.0;
/** How long the chromatic-aberration / scareFx spike holds at peak before easing. */
export const SCARE_FX_PEAK = 0.9;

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
