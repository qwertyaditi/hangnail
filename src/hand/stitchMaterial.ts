/**
 * The wrist thread-ring material (task 3.4): a dark, rough material for the
 * stitched twine around the wrist. ONE shared instance like the skin material.
 *
 * The thread normal map is built procedurally in code (no binary asset) using
 * the same canvas-texture pattern as src/scene/BackWall.tsx; in non-DOM (test)
 * environments it is simply left undefined and the material stays flat.
 */

import {
  CanvasTexture,
  Color,
  MeshStandardMaterial,
  RepeatWrapping,
  type Texture,
} from 'three';

/** Dark waxed-thread brown (style.md stitches colour). */
export const STITCH_COLOUR = '#2b1f1a';

/**
 * Build a tiling normal map that reads as diagonal twisted thread. Returns null
 * in non-DOM environments so the material degrades gracefully in tests.
 */
function makeThreadNormalMap(): Texture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Flat normal (0.5, 0.5, 1.0) base.
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);

  // Diagonal thread ridges: alternate light/dark X component to fake twist.
  const step = 8;
  for (let i = -size; i < size * 2; i += step) {
    ctx.strokeStyle = 'rgba(160, 128, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(96, 96, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(i + step / 2, 0);
    ctx.lineTo(i + step / 2 + size, size);
    ctx.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(16, 2);
  return texture;
}

/**
 * Create the shared stitch material. Call once and reuse across hands.
 */
export function createStitchMaterial(): MeshStandardMaterial {
  const normalMap = makeThreadNormalMap();
  return new MeshStandardMaterial({
    color: new Color(STITCH_COLOUR),
    roughness: 0.9,
    metalness: 0,
    normalMap: normalMap ?? undefined,
  });
}
