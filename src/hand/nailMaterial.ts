/**
 * Nail material factory (task 3.5). Returns a `MeshPhysicalMaterial` tuned per
 * `Finish`, coloured by the per-nail colour. Materials are cached by the key
 * `${finish}:${colour}` so identical nails across the rail share one instance.
 *
 * The glitter finish fakes sparkle flecks with a procedural emissive canvas
 * texture (same code-texture approach as src/scene/BackWall.tsx) so bloom in
 * the postprocessing stack picks them up; no binary asset is fabricated.
 */

import {
  CanvasTexture,
  Color,
  MeshPhysicalMaterial,
  RepeatWrapping,
  type Texture,
} from 'three';
import type { Finish } from '../data/types';

/** Cache keyed by `${finish}:${colour}`. */
const cache: Map<string, MeshPhysicalMaterial> = new Map();

/** Lazily built, shared glitter fleck map (one for all glitter nails). */
let glitterMap: Texture | null | undefined;

function makeGlitterMap(): Texture | null {
  if (glitterMap !== undefined) return glitterMap;
  if (typeof document === 'undefined') {
    glitterMap = null;
    return glitterMap;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    glitterMap = null;
    return glitterMap;
  }
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  // Scatter bright flecks. Deterministic enough; look is what matters.
  for (let i = 0; i < 220; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.6 + 0.4;
    const v = Math.floor(Math.random() * 80) + 175;
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 3);
  glitterMap = texture;
  return glitterMap;
}

function buildMaterial(finish: Finish, colour: string): MeshPhysicalMaterial {
  const base = new Color(colour);
  switch (finish) {
    case 'gloss':
      return new MeshPhysicalMaterial({
        color: base,
        roughness: 0.15,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      });
    case 'matte':
      return new MeshPhysicalMaterial({
        color: base,
        roughness: 0.8,
        metalness: 0,
        clearcoat: 0,
      });
    case 'chrome':
      return new MeshPhysicalMaterial({
        color: base,
        roughness: 0.05,
        metalness: 1,
        envMapIntensity: 2.5,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      });
    case 'iridescent':
      return new MeshPhysicalMaterial({
        color: base,
        roughness: 0.2,
        metalness: 0.2,
        iridescence: 1,
        iridescenceIOR: 1.3,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      });
    case 'glitter': {
      const sparkle = makeGlitterMap();
      return new MeshPhysicalMaterial({
        color: base,
        roughness: 0.35,
        metalness: 0.4,
        clearcoat: 1,
        clearcoatRoughness: 0.2,
        emissive: base.clone().multiplyScalar(0.6),
        emissiveMap: sparkle ?? undefined,
        emissiveIntensity: sparkle ? 1.4 : 0.2,
      });
    }
    default: {
      // Exhaustiveness guard: `finish` is `never` here if all cases handled.
      const _exhaustive: never = finish;
      return _exhaustive;
    }
  }
}

/**
 * Return a nail material for the given finish + colour, cached by key so
 * identical nails reuse one material instance.
 */
export function getNailMaterial(finish: Finish, colour: string): MeshPhysicalMaterial {
  const key = `${finish}:${colour}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const material = buildMaterial(finish, colour);
  cache.set(key, material);
  return material;
}

/** The cache key for a finish/colour pair (exported for tests and reuse). */
export function nailMaterialKey(finish: Finish, colour: string): string {
  return `${finish}:${colour}`;
}

/** Clear the cache. Primarily for tests. */
export function clearNailMaterialCache(): void {
  cache.clear();
}
