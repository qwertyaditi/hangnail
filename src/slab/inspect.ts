/**
 * Pure maths for the slab inspect controls (task 7.2). Kept framework-free and
 * side-effect free so the clamping rules can be unit tested without a renderer.
 *
 * The hand sits palm-down on the slab facing the camera. Drag rotates it about
 * its yaw (left/right) and pitch (toward/away) axes; both are clamped so the
 * hand never spins past the point where it would clip through the camera or
 * sink edge-on into the slab. Scroll/pinch drives a zoom distance clamped to a
 * min/max. All of this is expressed as plain numbers here; the component maps
 * them onto Three.js objects.
 */

/** Hard yaw limit (radians) either side of facing the camera. ~100deg. */
export const YAW_LIMIT = (Math.PI * 100) / 180;
/**
 * Pitch limits (radians). Positive tips the fingertips up toward the camera;
 * negative tips them down toward the slab. Asymmetric so the hand can lift to
 * show the nails but never rotate flat enough to intersect the slab surface.
 */
export const PITCH_MIN = (-Math.PI * 25) / 180;
export const PITCH_MAX = (Math.PI * 70) / 180;

/** Zoom is a camera distance from the hand, in world units. */
export const ZOOM_MIN = 0.45;
export const ZOOM_MAX = 1.6;
/** The resting zoom distance the double-click reset returns to. */
export const ZOOM_DEFAULT = 1.0;

/** Radians of hand rotation per pixel of pointer drag. */
export const DRAG_YAW_PER_PX = 0.008;
export const DRAG_PITCH_PER_PX = 0.006;
/** Zoom distance change per unit of wheel / pinch delta. */
export const ZOOM_PER_WHEEL = 0.0012;

/** Clamp a value into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/** Clamp a yaw angle (radians) to +/- YAW_LIMIT. */
export function clampYaw(yaw: number): number {
  return clamp(yaw, -YAW_LIMIT, YAW_LIMIT);
}

/** Clamp a pitch angle (radians) to [PITCH_MIN, PITCH_MAX]. */
export function clampPitch(pitch: number): number {
  return clamp(pitch, PITCH_MIN, PITCH_MAX);
}

/** Clamp a zoom distance to [ZOOM_MIN, ZOOM_MAX]. */
export function clampZoom(distance: number): number {
  return clamp(distance, ZOOM_MIN, ZOOM_MAX);
}

/** A rotation pose for the inspected hand (radians). */
export interface InspectPose {
  yaw: number;
  pitch: number;
}

/** The neutral inspect pose: facing the camera, level. */
export const DEFAULT_POSE: InspectPose = { yaw: 0, pitch: 0 };

/**
 * Apply a pointer drag (pixel deltas) to a pose, returning the clamped result.
 * Dragging right rotates the palm toward its right; dragging up tips fingers up.
 */
export function applyDrag(pose: InspectPose, dxPx: number, dyPx: number): InspectPose {
  return {
    yaw: clampYaw(pose.yaw + dxPx * DRAG_YAW_PER_PX),
    pitch: clampPitch(pose.pitch - dyPx * DRAG_PITCH_PER_PX),
  };
}

/**
 * Apply a wheel / pinch delta to a zoom distance, returning the clamped result.
 * A positive wheel delta (scroll down) zooms out; negative zooms in.
 */
export function applyWheel(distance: number, wheelDelta: number): number {
  return clampZoom(distance + wheelDelta * ZOOM_PER_WHEEL);
}

/**
 * Advance a spinning pose by its angular velocity with exponential damping,
 * returning the next pose and velocity. `damping` is the per-second decay rate.
 * Clamping still applies so coasting never pushes the hand past a limit.
 */
export function stepInertia(
  pose: InspectPose,
  velocity: InspectPose,
  dt: number,
  damping: number,
): { pose: InspectPose; velocity: InspectPose } {
  const decay = Math.exp(-damping * dt);
  const nextVel: InspectPose = { yaw: velocity.yaw * decay, pitch: velocity.pitch * decay };
  const nextPose: InspectPose = {
    yaw: clampYaw(pose.yaw + nextVel.yaw * dt),
    pitch: clampPitch(pose.pitch + nextVel.pitch * dt),
  };
  // Kill velocity on an axis that has hit its clamp so it does not keep pushing.
  if (nextPose.yaw !== pose.yaw + nextVel.yaw * dt) nextVel.yaw = 0;
  if (nextPose.pitch !== pose.pitch + nextVel.pitch * dt) nextVel.pitch = 0;
  return { pose: nextPose, velocity: nextVel };
}
