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
import { WALK_FINGERS } from '../hand/bones';
import { EASE_CAMERA, EASE_REACH, swapBeats } from './timings';

/** Back-of-slab staging depth (world Z) the hand retreats to before walking. */
const BACK_Z = 0.4;
/** Front resting Z the hand walks forward to (matches the slab rest pose). */
const FRONT_Z = 2.4;
/** How far into the fog (-Y dim via fog depth is handled by Z) the hand sinks. */
const RETREAT_Z = -1.2;
/** Camera bob amplitude per walk step (world units). Tiny. */
const CAMERA_BOB = 0.012;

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
  /** Called once the timeline fully completes. */
  onComplete: () => void;
  /** Fired at the swap beat, after materials are recoloured (reveal the tag). */
  onRevealTag?: () => void;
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
    onComplete,
    onRevealTag,
  } = config;
  const beats = swapBeats(repeat);

  const tl = gsap.timeline({ onComplete });

  // 0.00 lower onto fingertips at the back of the slab (tip the hand upright).
  tl.set(transform.position, { z: BACK_Z }, beats.lower);
  tl.to(transform.rotation, { x: 0, duration: beats.retreat - beats.lower, ease: EASE_CAMERA }, beats.lower);
  tl.add(() => hand.play('curl_anticipate'), beats.lower);

  // 0.20 retreat into the fog (tween away along -Z so the exp fog dims it).
  tl.to(
    transform.position,
    { z: RETREAT_Z, duration: beats.swap - beats.retreat, ease: EASE_CAMERA },
    beats.retreat,
  );

  // 0.45 dim/out of focus -> swap nail materials while hidden, reveal new tag.
  tl.add(() => {
    for (const finger of FINGERS_ALL) {
      hand.setAccent(finger, targetColours[finger]);
    }
    onRevealTag?.();
  }, beats.swap);

  // 0.50 finger_walk_cycle toward the camera. Each fingertip contact emits a
  // walk:step (wired by the stage via the hand's onStep -> event bus) with a
  // tiny camera bob layered here per the WALK_FINGERS plant schedule.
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
  if (camera) {
    const baseY = camera.position.y;
    const walkSpan = beats.reach - beats.walk;
    const bobs = WALK_FINGERS.length * 2;
    tl.to(
      camera.position,
      {
        y: baseY,
        duration: walkSpan,
        ease: 'none',
        onUpdate: () => {
          const p = (tl.time() - beats.walk) / walkSpan;
          camera.position.y = baseY + Math.sin(p * Math.PI * bobs) * CAMERA_BOB;
        },
        onComplete: () => {
          camera.position.y = baseY;
        },
      },
      beats.walk,
    );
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
  }, beats.settle);

  return tl;
}

/** All five fingers in canonical order (recolour touches every nail). */
const FINGERS_ALL: readonly Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
