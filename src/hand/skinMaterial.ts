/**
 * The shared skin material (task 3.3). ONE instance is reused across every rail
 * hand per tech.md; the customise skin-flush is driven through the `uFlush`
 * (0..1) and `uTone` (Color) uniforms injected via onBeforeCompile.
 *
 * The flush blends the base pale grey toward `uTone` along the mesh's local Y
 * axis (wrist low -> fingertips high), so colour rises up the hand as uFlush
 * goes 0 -> 1.
 */

import { Color, MeshPhysicalMaterial, MeshStandardMaterial, type IUniform } from 'three';

/** Base pale, waxy grey (style.md skin colour). */
export const SKIN_BASE_COLOUR = '#b9bcbf';

/** Local-Y range of the mesh in object space, used to normalise the gradient. */
interface YRange {
  min: number;
  max: number;
}

/**
 * A skin material plus typed handles to drive the flush. The uniforms are only
 * present after the material has compiled, so the setters are null-safe.
 */
export interface SkinMaterialHandle {
  material: MeshPhysicalMaterial;
  /** Set the flush amount 0..1 (wrist -> fingertip colour rise). */
  setFlush: (value: number) => void;
  /** Set the target skin tone the flush blends toward. */
  setTone: (colour: Color | string) => void;
}

/**
 * The generic-hand GLB spans roughly y in [-0.02, 0.19] in object space (wrist
 * near 0, fingertips highest). These defaults are overridden per instance once
 * the mesh geometry is known via `setGradientRange`.
 */
const DEFAULT_Y_RANGE: YRange = { min: -0.02, max: 0.19 };

/**
 * Create the shared skin material. Call once and reuse the returned material
 * across all hands; per-instance flush state is shared by design (the rail
 * hands flush together only when the customise panel drives them).
 */
export function createSkinMaterial(): SkinMaterialHandle {
  const material = new MeshPhysicalMaterial({
    color: new Color(SKIN_BASE_COLOUR),
    roughness: 0.65,
    metalness: 0,
    // Waxy sheen.
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new Color('#d8c9c2'),
    // Cheap fake subsurface scattering.
    transmission: 0.08,
    thickness: 0.4,
    clearcoat: 0.1,
    clearcoatRoughness: 0.6,
  });

  const uFlush: IUniform<number> = { value: 0 };
  const uTone: IUniform<Color> = { value: new Color('#c67b6b') };
  const uYMin: IUniform<number> = { value: DEFAULT_Y_RANGE.min };
  const uYMax: IUniform<number> = { value: DEFAULT_Y_RANGE.max };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlush = uFlush;
    shader.uniforms.uTone = uTone;
    shader.uniforms.uYMin = uYMin;
    shader.uniforms.uYMax = uYMax;

    // Pass the object-space Y up to the fragment stage.
    shader.vertexShader =
      'varying float vFlushY;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vFlushY = position.y;',
      );

    shader.fragmentShader =
      'uniform float uFlush;\nuniform vec3 uTone;\nuniform float uYMin;\nuniform float uYMax;\nvarying float vFlushY;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          'float flushGrad = clamp((vFlushY - uYMin) / max(uYMax - uYMin, 1e-4), 0.0, 1.0);',
          '// Flush rises from the wrist: more colour toward the fingertips.',
          'float flushAmount = clamp(uFlush, 0.0, 1.0) * flushGrad;',
          'diffuseColor.rgb = mix(diffuseColor.rgb, uTone, flushAmount);',
        ].join('\n  '),
      );
  };

  return {
    material,
    setFlush: (value: number) => {
      uFlush.value = value;
    },
    setTone: (colour: Color | string) => {
      uTone.value = typeof colour === 'string' ? new Color(colour) : colour.clone();
    },
  };
}

/**
 * The cheaper far-LOD skin material (design.md: "Hands further than N units
 * from the camera use a cheaper skin material and skip shadows"). A plain
 * `MeshStandardMaterial` with no transmission, sheen, clearcoat or flush
 * shader, so far rail hands cost far less to shade. It carries no uFlush/uTone
 * uniforms because far rail hands are never customised. Created once and
 * shared, like the near skin material.
 */
export function createCheapSkinMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: new Color(SKIN_BASE_COLOUR),
    roughness: 0.7,
    metalness: 0,
  });
}
