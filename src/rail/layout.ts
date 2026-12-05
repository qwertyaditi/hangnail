// Pure rail layout maths: evenly spaced hook X positions along the rail.
// No React, no three.js — kept pure so it can be unit-tested in jsdom.

/**
 * Horizontal spacing (world units) between adjacent hooks. With the enlarged
 * hand (HAND_SCALE ~6 -> ~0.46m wide) a spacing of 0.65 leaves a ~0.19m gap, so
 * the 12 hands read as a packed, non-overlapping butcher's row instead of a
 * sparse "game level". 12 hands span (12-1)*0.65 = 7.15m; ~5-6 fit the rail
 * camera's ~3.7m-wide frame, so the row reads dense. (Was 1.4, which spanned
 * 15.4m and fit only ~2 hands in frame.)
 */
export const HOOK_SPACING = 0.65;

/** World-space Y of the rail bar and the hooks that hang from it. */
export const RAIL_HEIGHT = 2.6;

/** World-space Z of the rail (hands hang in front of the back wall). */
export const RAIL_Z = 0;

/**
 * Distance (along X from the camera) beyond which a hand uses the cheaper,
 * shadow-free LOD path. At HOOK_SPACING 0.65 the 12-hand row half-width is
 * (11*0.65)/2 ~= 3.58m, so this keeps the centre hands (|x| <= 2.6) on the full
 * physical skin + shadows while only the outer edge hands drop to the cheap
 * LOD. (Was 4.2, tuned for the old 1.4 spacing.)
 */
export const LOD_FAR_DISTANCE = 2.6;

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
