// Pure rail layout maths: evenly spaced hook X positions along the rail.
// No React, no three.js — kept pure so it can be unit-tested in jsdom.

/** Horizontal spacing (world units) between adjacent hooks. */
export const HOOK_SPACING = 1.4;

/** World-space Y of the rail bar and the hooks that hang from it. */
export const RAIL_HEIGHT = 2.6;

/** World-space Z of the rail (hands hang in front of the back wall). */
export const RAIL_Z = 0;

/** Distance from the camera beyond which a hand uses the cheaper LOD path. */
export const LOD_FAR_DISTANCE = 4.2;

/**
 * Evenly spaced, centre-aligned X positions for `count` hooks.
 * For count <= 0 returns an empty array; a single hook sits at x = 0.
 */
export function hookPositions(count: number, spacing: number = HOOK_SPACING): number[] {
  if (count <= 0) return [];
  const span = (count - 1) * spacing;
  const start = -span / 2;
  return Array.from({ length: count }, (_, i) => start + i * spacing);
}

/**
 * True when a hook at world X `hookX` is far enough from the camera's X to use
 * the cheaper, shadow-free LOD path. The side-on camera sits near x = 0, so
 * distance is measured along X from the camera.
 */
export function isFarHook(hookX: number, cameraX: number, far: number = LOD_FAR_DISTANCE): boolean {
  return Math.abs(hookX - cameraX) > far;
}
