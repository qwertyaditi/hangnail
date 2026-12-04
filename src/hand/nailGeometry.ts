/**
 * Procedural nail geometry (fallback for the missing GLB shape keys, tasks 3.1
 * + 8.2/8.3). The asset has no morph targets, so nail shape and length are
 * expressed as real geometry built in code: a flat nail plate curved across its
 * width that sits on a fingertip, with the free edge profiled per `NailShape`
 * and the whole plate scaled along its length axis by `length` (0..1).
 *
 * Shapes and length are tweened over time by `tweenNail`, honouring the
 * durations in timings.ts and the motion() reduced-motion helper (reduced
 * motion snaps instead of animating).
 */

import { BufferGeometry, Float32BufferAttribute } from 'three';
import gsap from 'gsap';
import type { NailShape } from '../data/types';
import { NAIL_LENGTH_TWEEN, NAIL_SHAPE_TWEEN, motion } from '../transitions/timings';

/** Base nail plate dimensions in metres (sized to the generic-hand fingertips). */
const NAIL_WIDTH = 0.009;
/** Length at length=1, before the per-call length scale. */
const NAIL_MAX_LENGTH = 0.016;
/** Minimum length so a length=0 nail is still a visible bitten stub. */
const NAIL_MIN_LENGTH = 0.004;
/** Across-width curvature depth (the nail wraps the fingertip). */
const NAIL_ARCH = 0.0016;

/** Tessellation. Low: these are tiny and there are five per hand. */
const SEG_LEN = 10;
const SEG_WIDTH = 6;

/**
 * Half-width of the nail as a function of the normalised position along its
 * length (0 at the cuticle, 1 at the free edge). Shape lives entirely in this
 * profile curve. Returns a factor 0..1 of NAIL_WIDTH/2.
 */
function widthProfile(shape: NailShape, t: number): number {
  switch (shape) {
    case 'square':
      // Straight sides, flat tip: full width the whole length.
      return 1;
    case 'round':
      // Full width then a smooth rounded-off tip.
      return t < 0.8 ? 1 : Math.cos(((t - 0.8) / 0.2) * (Math.PI / 2));
    case 'almond':
      // Gentle taper to a soft point.
      return Math.cos(t * (Math.PI / 2) * 0.75);
    case 'coffin':
      // Taper to a flat, narrow tip (ballerina).
      return t < 0.75 ? 1 - t * 0.5 : (1 - 0.75 * 0.5) * 0.6;
    case 'stiletto':
      // Sharp taper to a point.
      return Math.max(0, 1 - t * t);
    default: {
      const _exhaustive: never = shape;
      return _exhaustive;
    }
  }
}

/**
 * The tip's trailing-edge Z offset so square reads flat and almond/stiletto
 * read pointed (the free edge extends further in the centre).
 */
function tipExtension(shape: NailShape, across: number): number {
  const pointed = shape === 'almond' || shape === 'stiletto';
  if (!pointed) return 0;
  // `across` is -1..1; extend the centre, not the edges.
  return (1 - across * across) * (shape === 'stiletto' ? 0.004 : 0.002);
}

/**
 * Build a nail BufferGeometry for a shape and length. The nail lies in the
 * local XZ plane: +Z points away from the fingertip (the free-edge direction),
 * X is across the nail, a small +Y arch wraps the finger. Origin is at the
 * cuticle so it parents cleanly to a tip bone.
 */
export function buildNailGeometry(shape: NailShape, length: number): BufferGeometry {
  const clamped = Math.min(Math.max(length, 0), 1);
  const plateLength = NAIL_MIN_LENGTH + (NAIL_MAX_LENGTH - NAIL_MIN_LENGTH) * clamped;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= SEG_LEN; i += 1) {
    const t = i / SEG_LEN;
    const halfW = (widthProfile(shape, t) * NAIL_WIDTH) / 2;
    const z = t * plateLength + tipExtension(shape, 0) * t;
    for (let j = 0; j <= SEG_WIDTH; j += 1) {
      const across = (j / SEG_WIDTH) * 2 - 1; // -1..1
      const x = across * halfW;
      // Arch across width, tapering the arch toward the tip.
      const y = (1 - across * across) * NAIL_ARCH * (1 - t * 0.4);
      const zEdge = z + tipExtension(shape, across) * t;
      positions.push(x, y, zEdge);
      // Normal points mostly up with a slight outward lean from the arch.
      normals.push(across * 0.3, 1, 0);
      uvs.push((across + 1) / 2, t);
    }
  }

  const stride = SEG_WIDTH + 1;
  for (let i = 0; i < SEG_LEN; i += 1) {
    for (let j = 0; j < SEG_WIDTH; j += 1) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Live nail state a mesh can hold so tweens know where to start from. */
export interface NailState {
  shape: NailShape;
  length: number;
}

/**
 * Plate length (metres) a `length` 0..1 maps to. The geometry builds this into
 * its Z positions, and both the plate body and the pointed `tipExtension` term
 * are linear in Z, so a length-only change is exactly a uniform Z scale. This
 * lets a length tween scale one persistent geometry instead of rebuilding it
 * every frame (see `tweenNail`).
 */
export function plateLengthFor(length: number): number {
  const clamped = Math.min(Math.max(length, 0), 1);
  return NAIL_MIN_LENGTH + (NAIL_MAX_LENGTH - NAIL_MIN_LENGTH) * clamped;
}

export interface TweenNailOptions {
  reduceMotion?: boolean;
  /**
   * Called with a freshly built geometry whenever it should be swapped in.
   * Only fires on a shape change (the silhouette profile actually changes) or a
   * snap; a length-only tween uses `onScaleZ` to avoid rebuilding each frame.
   */
  onGeometry: (geometry: BufferGeometry) => void;
  /**
   * Called each frame of a length-only tween with the Z scale to apply to the
   * persistent nail geometry. Length is linear in the geometry's Z axis, so a
   * uniform Z scale is exact and avoids rebuilding a BufferGeometry per frame.
   * When omitted, length tweens fall back to rebuilding via `onGeometry`.
   */
  onScaleZ?: (scaleZ: number) => void;
  /** The mutable current state; updated in place as the tween progresses. */
  state: NailState;
}

/**
 * Tween a nail from its current shape/length to a target. A shape change
 * rebuilds the geometry (growing the new profile in via `onGeometry`). A
 * length-only change scales the existing geometry along Z through `onScaleZ`
 * (if provided) so no geometry is rebuilt per frame; without `onScaleZ` it
 * falls back to rebuilding. Under reduced motion both snap. Returns the GSAP
 * tween (or null when snapped) so callers can kill it on unmount.
 *
 * Callers own disposing the geometries handed to `onGeometry`.
 */
export function tweenNail(
  target: Partial<NailState>,
  options: TweenNailOptions,
): gsap.core.Tween | null {
  const { state, onGeometry, onScaleZ, reduceMotion } = options;
  const nextShape = target.shape ?? state.shape;
  const nextLength = target.length ?? state.length;
  const shapeChanged = nextShape !== state.shape;

  const dur = motion(shapeChanged ? NAIL_SHAPE_TWEEN : NAIL_LENGTH_TWEEN, {
    reduceMotion,
    kind: 'transition',
  });

  // Reduced motion (or a no-op duration): snap straight to the target.
  if (dur <= 0) {
    state.shape = nextShape;
    state.length = nextLength;
    onGeometry(buildNailGeometry(nextShape, nextLength));
    onScaleZ?.(1);
    return null;
  }

  // Length-only change: scale the persistent geometry along Z. The geometry is
  // built at the current length, so scaleZ is target/current plate length; we
  // normalise by rebuilding once at the target and driving scaleZ 1 at the end.
  if (!shapeChanged && onScaleZ) {
    const fromLength = state.length;
    const fromPlate = plateLengthFor(fromLength);
    const proxy = { l: fromLength };
    return gsap.to(proxy, {
      l: nextLength,
      duration: dur,
      ease: 'power2.out',
      onUpdate: () => {
        state.length = proxy.l;
        onScaleZ(plateLengthFor(proxy.l) / fromPlate);
      },
      onComplete: () => {
        state.length = nextLength;
        // Bake the final length into the geometry and reset the scale so the
        // next tween starts from a clean 1.0 baseline.
        onGeometry(buildNailGeometry(nextShape, nextLength));
        onScaleZ(1);
      },
    });
  }

  // A shape change swaps to the new shape immediately but animates length in,
  // so the silhouette reads as a smooth grow into the new profile. (Rebuilds
  // per frame; only the single customised slab hand ever runs this path.)
  const startLength = shapeChanged ? 0 : state.length;
  const proxy = { l: startLength };
  if (shapeChanged) state.shape = nextShape;

  return gsap.to(proxy, {
    l: nextLength,
    duration: dur,
    ease: 'power2.out',
    onUpdate: () => {
      state.length = proxy.l;
      onGeometry(buildNailGeometry(state.shape, proxy.l));
    },
    onComplete: () => {
      state.shape = nextShape;
      state.length = nextLength;
      onGeometry(buildNailGeometry(nextShape, nextLength));
      onScaleZ?.(1);
    },
  });
}
