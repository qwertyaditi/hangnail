/**
 * Ghost (task 11.1): a simple stylised sheet-ghost billboard rendered INSIDE
 * the single Canvas (Scene.tsx). No official Kiro brand asset is bundled
 * (public/ghost holds only a .gitkeep), so this is a friendly placeholder: a
 * rounded sheet-ghost silhouette built procedurally in a shader, with a soft
 * glow and two dark eyes, that always faces the camera (billboard) and
 * appears/vanishes through a `uFade` dissolve uniform.
 *
 * To ship the real brand ghost, drop a sprite into public/ghost and swap the
 * shader material for a textured one (see CREDITS.md / README note).
 *
 * The component is purely declarative three.js (no DOM, no WebAudio), so it is
 * inert to import; it only does GPU work when actually mounted in the Canvas.
 */

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, type Mesh, Color, Vector3 } from 'three';

/** Kiro-friendly soft glow colour (cold accent, style.md palette). */
const GLOW = '#9be36d';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Builds a rounded sheet-ghost silhouette in UV space: a capsule body with a
 * wavy skirt along the bottom, two eyes, and a soft radial glow. `uFade` scales
 * the whole thing's opacity for the appear/vanish dissolve.
 */
const fragmentShader = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform float uFade;
  uniform float uTime;
  uniform vec3 uColor;

  // Signed-distance-ish body mask in centred UVs.
  float ghostMask(vec2 p) {
    // Rounded top (dome) + straight sides.
    float body = 1.0 - smoothstep(0.32, 0.40, length(vec2(p.x, max(p.y - 0.05, 0.0) * 0.9)));
    // Wavy skirt along the bottom so it reads as a floating sheet.
    float skirt = sin(p.x * 26.0 + uTime * 3.0) * 0.5 + 0.5;
    float bottom = smoothstep(-0.34 - skirt * 0.06, -0.30, p.y);
    float sides = 1.0 - smoothstep(0.26, 0.32, abs(p.x));
    float mask = min(body, 1.0) * sides * bottom;
    return clamp(mask, 0.0, 1.0);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float mask = ghostMask(p);

    // Two dark eyes.
    float eyeL = smoothstep(0.055, 0.03, length(p - vec2(-0.09, 0.08)));
    float eyeR = smoothstep(0.055, 0.03, length(p - vec2(0.09, 0.08)));
    float eyes = clamp(eyeL + eyeR, 0.0, 1.0);

    // Soft radial glow halo behind the body.
    float glow = exp(-length(p) * 4.5) * 0.5;

    vec3 col = uColor * (1.0 - eyes * 0.85);
    float alpha = max(mask, glow) * uFade;
    alpha *= (1.0 - eyes * 0.6);

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface GhostProps {
  /**
   * A live, mutable world position the parent updates each frame (per-frame
   * animation happens in the parent's useFrame, so this avoids re-rendering the
   * whole subtree 60x/second).
   */
  positionRef: Vector3;
  /** Billboard plane size (world units). */
  scale?: number;
  /** A getter for the live 0..1 dissolve amount (0 = invisible, 1 = present). */
  getFade: () => number;
}

/**
 * A camera-facing ghost billboard. The parent (a variant / ScareStage) mutates
 * `positionRef` and returns the live `fade` through `getFade`, both read here
 * every frame to drive the dissolve and the billboard look-at.
 */
export default function Ghost({ positionRef, scale = 1.2, getFade }: GhostProps): JSX.Element {
  const mesh = useRef<Mesh>(null);

  const uniforms = useMemo(
    () => ({
      uFade: { value: 0 },
      uTime: { value: 0 },
      uColor: { value: new Color(GLOW) },
    }),
    [],
  );

  // Reused scratch vector so the billboard look-at allocates nothing per frame.
  const camPos = useMemo(() => new Vector3(), []);

  useFrame((state, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFade.value = Math.max(0, Math.min(1, getFade()));
    if (mesh.current) {
      mesh.current.position.copy(positionRef);
      // Billboard: face the camera on the Y axis so the sheet never shows edge-on.
      state.camera.getWorldPosition(camPos);
      mesh.current.lookAt(camPos.x, mesh.current.position.y, camPos.z);
    }
  });

  return (
    <mesh ref={mesh} scale={scale}>
      <planeGeometry args={[1, 1.3]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  );
}
