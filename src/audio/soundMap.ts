/**
 * Pure audio configuration for the AudioDirector: the per-view music mix table
 * and the event -> one-shot sound map from .kiro/specs/hangnail-shop/design.md
 * ("Audio design").
 *
 * This module imports nothing from Tone.js and has no side effects, so it is
 * safe to load in jsdom/tests and import before any user gesture. The node
 * graph that consumes it lives in AudioDirector.ts.
 */

import type { AppEventType } from '../app/event-bus';

/** The four generated music-bed layers. */
export type MusicLayer = 'drone' | 'musicbox' | 'heartbeat' | 'whisper';

/** Views that have an audible music mix. 'splash' is silent until unlock. */
export type MixView = 'rail' | 'slab' | 'checkout';

/** Volume target in decibels for each layer; -Infinity is fully silent. */
export type LayerMix = Record<MusicLayer, number>;

/**
 * Per-view mix table (dB targets), transcribed exactly from design.md.
 *
 * | Layer     | Rail | Slab | Checkout |
 * | drone     |   0  |  -3  |   -6     |
 * | musicbox  |  -6  |   0  |   -4     |
 * | heartbeat | -inf | -12  |  -inf    |
 * | whisper   | -10  | -14  |  -inf    |
 */
export const MIX_TABLE: Record<MixView, LayerMix> = {
  rail: { drone: 0, musicbox: -6, heartbeat: -Infinity, whisper: -10 },
  slab: { drone: -3, musicbox: 0, heartbeat: -12, whisper: -14 },
  checkout: { drone: -6, musicbox: -4, heartbeat: -Infinity, whisper: -Infinity },
};

/** The silent mix used for the splash view (and before unlock). */
export const SILENT_MIX: LayerMix = {
  drone: -Infinity,
  musicbox: -Infinity,
  heartbeat: -Infinity,
  whisper: -Infinity,
};

/** Resolve a view name to its layer mix. Non-audible views fall back to silent. */
export function mixForView(view: string): LayerMix {
  if (view === 'rail' || view === 'slab' || view === 'checkout') {
    return MIX_TABLE[view];
  }
  return SILENT_MIX;
}

/** The synthesised one-shot patches. */
export type OneShotName =
  | 'creak'
  | 'chain'
  | 'knuckle_crackle_1'
  | 'knuckle_crackle_2'
  | 'knuckle_crackle_3'
  | 'whoosh'
  | 'nail_tap'
  | 'paper_rustle'
  | 'twine'
  | 'wax_stamp'
  | 'ghost_boo'
  | 'ghost_whisper';

/** The three deterministic knuckle-crackle variants, in order. */
export const KNUCKLE_CRACKLE_VARIANTS: readonly OneShotName[] = [
  'knuckle_crackle_1',
  'knuckle_crackle_2',
  'knuckle_crackle_3',
] as const;

/**
 * Event -> one-shot map (design.md soundMap). A value may be a single sound or
 * an ordered pair played together (cart:wrap = paper_rustle + twine).
 *
 * 'walk:step' is intentionally absent: its crackle variant is chosen per-step
 * from the event payload (see crackleVariantFor) rather than a fixed sound.
 */
export type SoundSpec = OneShotName | readonly OneShotName[];

export const SOUND_MAP: Partial<Record<AppEventType, SoundSpec>> = {
  'hand:hover': 'creak',
  'rail:filter': 'chain',
  'motion:reach': 'whoosh',
  'idle:tap': 'nail_tap',
  'cart:wrap': ['paper_rustle', 'twine'],
  'checkout:seal': 'wax_stamp',
  'scare:fire': 'ghost_boo',
  'scare:peek': 'ghost_whisper',
};

/** Finger order used to turn a walk:step payload into a crackle variant. */
const FINGER_ORDER = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;

/**
 * Pick one of the three knuckle_crackle variants deterministically for a walk
 * step. Combines the step index and the finger so consecutive steps and
 * different fingers vary, but the same (step, finger) always lands on the same
 * variant - so the crackle is reproducible and frame-synced to the contact.
 */
export function crackleVariantFor(step: number, finger: string): OneShotName {
  const fingerIndex = Math.max(0, FINGER_ORDER.indexOf(finger as (typeof FINGER_ORDER)[number]));
  const index = (((step + fingerIndex) % 3) + 3) % 3;
  return KNUCKLE_CRACKLE_VARIANTS[index];
}

/** Random pitch factor in [-5%, +5%] expressed as cents for Tone detune. */
export function randomDetuneCents(rng: () => number = Math.random): number {
  // +/-5% in frequency ~= +/-~84.8 cents (1200 * log2(1.05)).
  const maxCents = 1200 * Math.log2(1.05);
  return (rng() * 2 - 1) * maxCents;
}

/** Random gain trim in [-2 dB, +2 dB] applied per one-shot trigger. */
export function randomGainDb(rng: () => number = Math.random): number {
  return (rng() * 2 - 1) * 2;
}
