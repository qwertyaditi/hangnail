/**
 * Single source of truth for the hand rig's bone names and per-finger joint
 * chains. The GLB (public/models/hand.glb) uses the WebXR hand-tracking naming
 * convention; this module bridges the short `Finger` type used across the app
 * (thumb/index/middle/ring/pinky) to the long bone names in the asset
 * (index-finger-tip, etc.).
 *
 * The asset has ZERO animation clips, ZERO morph targets and ZERO nail
 * submeshes, so both the procedural animation controller and the code-attached
 * nails resolve bones through this map.
 */

import type { Finger } from '../data/types';

/** The wrist / root bone every finger chain descends from. */
export const WRIST_BONE = 'wrist' as const;

/** The GLB long-name prefix for each short `Finger`. */
const FINGER_PREFIX: Record<Finger, string> = {
  thumb: 'thumb',
  index: 'index-finger',
  middle: 'middle-finger',
  ring: 'ring-finger',
  pinky: 'pinky-finger',
};

/** Every finger in canonical order (thumb first). */
export const FINGERS: readonly Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;

/** The four long fingers walk; the thumb does not take part in finger_walk. */
export const WALK_FINGERS: readonly Finger[] = ['index', 'middle', 'ring', 'pinky'] as const;

/**
 * The ordered joint segment names (without the finger prefix). The thumb omits
 * `phalanx-intermediate`; callers must filter it out for the thumb.
 */
const JOINT_SEGMENTS = [
  'metacarpal',
  'phalanx-proximal',
  'phalanx-intermediate',
  'phalanx-distal',
  'tip',
] as const;

/** The tip bone name a nail mesh is parented to, per finger. */
export function tipBoneName(finger: Finger): string {
  return `${FINGER_PREFIX[finger]}-tip`;
}

/** Map of every finger to its tip bone name (nail attach points). */
export const TIP_BONES: Record<Finger, string> = {
  thumb: tipBoneName('thumb'),
  index: tipBoneName('index'),
  middle: tipBoneName('middle'),
  ring: tipBoneName('ring'),
  pinky: tipBoneName('pinky'),
};

/**
 * The ordered chain of bone names for a finger, root (metacarpal) to tip. The
 * thumb chain has no `phalanx-intermediate`.
 */
export function jointChain(finger: Finger): string[] {
  const prefix = FINGER_PREFIX[finger];
  const segments =
    finger === 'thumb'
      ? JOINT_SEGMENTS.filter((s) => s !== 'phalanx-intermediate')
      : JOINT_SEGMENTS;
  return segments.map((segment) => `${prefix}-${segment}`);
}

/** The curling joints of a finger (proximal, intermediate, distal) in order. */
export function curlJoints(finger: Finger): string[] {
  const prefix = FINGER_PREFIX[finger];
  const segments =
    finger === 'thumb'
      ? (['phalanx-proximal', 'phalanx-distal'] as const)
      : (['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'] as const);
  return segments.map((segment) => `${prefix}-${segment}`);
}

/** Pre-built Finger -> ordered chain map for callers that want a static table. */
export const JOINT_CHAINS: Record<Finger, string[]> = {
  thumb: jointChain('thumb'),
  index: jointChain('index'),
  middle: jointChain('middle'),
  ring: jointChain('ring'),
  pinky: jointChain('pinky'),
};
