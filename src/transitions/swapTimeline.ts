/**
 * The swap-set -> finger-walk timeline (task 9, design.md "Swap set -> finger
 * walk timeline"). Pure builder: hand it the objects to drive (a transform
 * group, a yaw group, the hand's imperative handle, the camera) plus the target
 * product's per-finger colours, and it returns a configured GSAP timeline.
 *
 * Beats (first time, SWAP_KEYFRAMES):
 *   0.00 lower onto fingertips at the back of the slab
 *   0.20 retreat into the fog
 *   0.45 dim/out of focus -> swap nail materials while hidden (recolour here)
 *   0.50 finger_walk_cycle toward the camera; each fingertip contact emits
 *        walk:step with a tiny camera bob
 *   1.15 reach toward the camera
 *   1.50 settle palm-down, reveal the new tag
 *
 * The caller preloads the target materials BEFORE building the timeline (task
 * 9.3) so the recolour at 0.45 never stalls. Repeat runs (seenFirstWalk)
 * compress to ~0.8s; reduced motion is handled by the caller via a crossfade.
 */

import gsap from 'gsap';
import type { PerspectiveCamera } from 'three';
import type { Group } from 'three';
import type { Finger } from '../data/types';
import type { HandHandle } from '../hand/Hand';
import {
  CAMERA_BOB,
  CAMERA_BOB_RECOVER,
  EASE_CAMERA,
  EASE_REACH,
  motion,
  swapBeats,
} from './timings';

/** Back-of-slab staging depth (world Z) the hand retreats to before walking. */
const BACK_Z = 0.4;
/** Front resting Z the hand walks forward to (matches the slab rest pose). */
const FRONT_Z = 2.4;
/** How far into the fog (-Y dim via fog depth is handled by Z) the hand sinks. */
const RETREAT_Z = -1.2;
/**
 * Wrist Y the hand stands at while it is tipped UPRIGHT for the walk (between
 * the `lower` and `reach` beats). The upright hand is HAND_SCALE-tall (~1.27m
 * at scale 6), wrist at the top and fingers pointing DOWN, so with the wrist
 * pinned at the slab rest y=1.4 the enlarged fingertips would plunge to
 * y ~= 1.4 - 1.27 = 0.13 — through the slab top (SLAB_Y=0.9) and below the
 * swap camera's frame (at FRONT_Z=2.4 the frame is ~2.34m tall centred on
 * lookAt y=1.4, i.e. y in [0.23, 2.57]). Lifting the wrist to 2.17 stands the
 * fingertips on the slab (2.17 - 1.27 = 0.9) and keeps the whole upright hand
 * inside the frame (span y in [0.90, 2.17]). The final reach beat already
 * tweens position.y back to restPosition.y, so this only stages the walk. Tuned
 * for the enlarged hand; the native-scale hand (~0.21m) needed no Y lift.
 */
const WALK_Y = 2.17;
export interface SwapTimelineConfig {
  /** The hand's transform (position + palm-down rotation) group. */
  transform: Group;
  /** The yaw group so the hand can keep facing the camera. */
  yaw: Group;
  /** The hand's imperative handle for clips + recolour. */
  hand: HandHandle;
  /** The live camera for the bob (optional; no bob if absent). */
  camera: PerspectiveCamera | null;
  /** Target product's per-finger nail colours applied at the swap beat. */
  targetColours: Record<Finger, string>;
  /** Shortened-repeat budget once seenFirstWalk. */
  repeat: boolean;
  /** Resting world position the hand settles back to (palm-down centre). */
  restPosition: { x: number; y: number; z: number };
  /** In-app reduce-motion toggle; disables the camera bob when set. */
  reduceMotion?: boolean;
  /** Called once the timeline fully completes. */
  onComplete: () => void;
  /** Fired at the settle beat, after the hand has walked back into view. */
  onRevealTag?: () => void;
  /**
   * Filled by the builder with a function the caller invokes on each
   * `walk:step` fingertip contact to nudge the camera bob. Lets the bob be
   * driven by the real step events (design.md) rather than a continuous sine.
   * A no-op when there is no camera or reduced motion is on.
   */
  bobRef?: { current: () => void };
}

/**
 * Build (but do not auto-play beyond gsap's default) the swap timeline. gsap
 * timelines play on creation; the caller holds the returned handle so a pointer
 * press can skip it via `timeline.progress(1)`.
 */
export function buildSwapTimeline(config: SwapTimelineConfig): gsap.core.Timeline {
  const {
    transform,
    yaw,
    hand,
    camera,
    targetColours,
    repeat,
    restPosition,
    reduceMotion,
    onComplete,
    onRevealTag,
    bobRef,
  } = config;
  const beats = swapBeats(repeat);

  const tl = gsap.timeline({ onComplete });

  // 0.00 lower onto fingertips at the back of the slab (tip the hand upright).
  // Lift the wrist to WALK_Y so the enlarged upright hand stands ON the slab
  // (fingertips clear the surface) and stays inside the swap camera's frame,
  // instead of hanging from the slab rest y and clipping through it.
  tl.set(transform.position, { z: BACK_Z, y: WALK_Y }, beats.lower);
  tl.to(transform.rotation, { x: 0, duration: beats.retreat - beats.lower, ease: EASE_CAMERA }, beats.lower);
  tl.add(() => hand.play('curl_anticipate'), beats.lower);

  // 0.20 retreat into the fog (tween away along -Z so the exp fog dims it).
  tl.to(
    transform.position,
    { z: RETREAT_Z, duration: beats.swap - beats.retreat, ease: EASE_CAMERA },
    beats.retreat,
  );

  // 0.45 dim/out of focus -> swap nail materials while hidden. The new tag is
  // NOT revealed here: at this beat the hand is dim in the fog, so popping the
  // tag in now would show it before the hand walks back. design.md reveals the
  // new tag at settle (1.50), after the hand is in view again.
  tl.add(() => {
    for (const finger of FINGERS_ALL) {
      hand.setAccent(finger, targetColours[finger]);
    }
  }, beats.swap);

  // 0.50 finger_walk_cycle toward the camera. Each fingertip contact emits a
  // walk:step (wired by the stage via the hand's onStep -> event bus); the same
  // contact nudges the tiny camera bob through bobRef (see below).
  tl.add(() => hand.play('finger_walk_cycle'), beats.walk);
  tl.fromTo(
    transform.position,
    { z: RETREAT_Z },
    {
      z: FRONT_Z,
      duration: beats.reach - beats.walk,
      ease: 'none',
    },
    beats.walk,
  );

  // Step-synced camera bob: each walk:step fingertip contact nudges the camera
  // down by CAMERA_BOB; the nudge decays back to baseY over the following
  // frames (design.md ties the bob to the fingertip contacts, not a continuous
  // sine). Reduced motion disables it via motion({kind:'shake'}) -> 0.
  const bobAmplitude = motion(CAMERA_BOB, { reduceMotion, kind: 'shake' });
  if (camera && bobAmplitude > 0) {
    const baseY = camera.position.y;
    let offset = 0;
    if (bobRef) {
      bobRef.current = () => {
        offset = -bobAmplitude;
      };
    }
    // A zero-length offset tween we drive by hand each frame of the walk span.
    tl.to(
      {},
      {
        duration: beats.reach - beats.walk,
        ease: 'none',
        onUpdate: () => {
          const dt = Math.max(gsap.ticker.deltaRatio() / 60, 1e-3);
          offset += (0 - offset) * Math.min(CAMERA_BOB_RECOVER * dt, 1);
          camera.position.y = baseY + offset;
        },
        onComplete: () => {
          camera.position.y = baseY;
          if (bobRef) bobRef.current = () => {};
        },
      },
      beats.walk,
    );
  } else if (bobRef) {
    bobRef.current = () => {};
  }

  // 1.15 reach toward the camera.
  tl.add(() => hand.play('reach'), beats.reach);
  tl.to(
    transform.position,
    {
      x: restPosition.x,
      y: restPosition.y,
      z: restPosition.z,
      duration: beats.settle - beats.reach,
      ease: EASE_REACH,
    },
    beats.reach,
  );

  // 1.50 settle palm-down.
  tl.to(
    transform.rotation,
    { x: -Math.PI / 2, duration: beats.settle - beats.reach, ease: 'power2.inOut' },
    beats.reach,
  );
  tl.add(() => hand.play('idle_relaxed'), beats.settle);
  tl.add(() => {
    yaw.rotation.y = 0;
    // 1.50 reveal the new tag now the hand has walked back into view.
    onRevealTag?.();
  }, beats.settle);

  return tl;
}

/** All five fingers in canonical order (recolour touches every nail). */
const FINGERS_ALL: readonly Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
