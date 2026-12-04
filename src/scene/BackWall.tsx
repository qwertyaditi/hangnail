import { useMemo } from 'react';
import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from 'three';

/**
 * Builds a small tiling "cold tiled wall" texture entirely in code (no external
 * asset): dark teal tiles with slightly lighter grout lines. Returns null in
 * non-DOM environments (tests) so the component degrades to a flat material.
 */
function makeTileTexture(): Texture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Tile body.
  ctx.fillStyle = '#141a1e';
  ctx.fillRect(0, 0, size, size);
  // Grout lines along two edges so the texture tiles into a grid.
  ctx.fillStyle = '#1d2529';
  const grout = 6;
  ctx.fillRect(0, 0, size, grout);
  ctx.fillRect(0, 0, grout, size);
  // Faint top-left highlight on each tile for a little depth.
  ctx.fillStyle = 'rgba(120, 140, 150, 0.05)';
  ctx.fillRect(grout, grout, size - grout, grout);

  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(12, 8);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A large plane far behind the rail, barely visible through the fog, carrying a
 * subtle procedural tile pattern. Low-cost: one plane, one small cached texture.
 */
export default function BackWall(): JSX.Element {
  const texture = useMemo(() => makeTileTexture(), []);

  return (
    <mesh position={[0, 2, -9]} receiveShadow>
      <planeGeometry args={[30, 16]} />
      <meshStandardMaterial
        color="#1b2327"
        map={texture ?? undefined}
        roughness={0.95}
        metalness={0}
      />
    </mesh>
  );
}
