/**
 * WebGL capability detection (task 13.3). A tiny pure helper so the shell can
 * decide whether to mount the R3F <Canvas> or fall back to the 2D product grid.
 *
 * The detection itself only touches the DOM, so it is split into two layers:
 *  - `hasWebGLContext(factory)` is pure over an injected canvas factory, so it
 *    is unit-testable without a real WebGL implementation (jsdom has none).
 *  - `isWebGLAvailable()` is the thin DOM wrapper the app actually calls.
 */

/** The subset of a canvas element this helper relies on. */
export interface WebGLProbeCanvas {
  getContext(contextId: 'webgl2' | 'webgl' | 'experimental-webgl'): unknown;
}

/** Produces a throwaway canvas to probe for a WebGL context. */
export type CanvasFactory = () => WebGLProbeCanvas | null;

/**
 * True when a canvas produced by `factory` yields a WebGL(2) rendering context.
 * Any thrown error (some browsers throw when WebGL is blocked) counts as "no
 * WebGL" so the caller can fall back gracefully.
 */
export function hasWebGLContext(factory: CanvasFactory): boolean {
  try {
    const canvas = factory();
    if (!canvas) return false;
    const context =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return context != null;
  } catch {
    return false;
  }
}

/**
 * True when the current browser can create a WebGL context. Safe to call in
 * non-DOM / test environments: if `document` is unavailable it reports false,
 * and the caller renders the 2D fallback grid.
 */
export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  return hasWebGLContext(() => document.createElement('canvas'));
}
