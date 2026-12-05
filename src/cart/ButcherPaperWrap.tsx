/**
 * ButcherPaperWrap (task 12.1): a shader-driven butcher-paper mesh that wraps
 * around the hand on the slab during add-to-cart. A single `uReveal` uniform
 * (0..1) sweeps the paper on along a wrap axis (local Y, wrist -> fingertips),
 * so the hand appears to be parcelled up. A twine band is drawn in the shader
 * near the top of the reveal so the "twine tie" reads without extra geometry.
 *
 * It is driven imperatively via a ref so the SlabStage timeline can tween the
 * reveal through GSAP (durations from timings.ts via motion()). When idle it
 * renders nothing.
 */

import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, ShaderMaterial, type Mesh } from 'three';

const PAPER = '#c9a87c';
const TWINE = '#8a6f4e';

export interface WrapHandle {
  /** Set the reveal amount (0 = unwrapped, 1 = fully wrapped). */
  setReveal: (amount: number) => void;
}

const VERTEX = /* glsl */ `
  varying vec2 vUvw;
  void main() {
    // Map local Y (roughly -0.5..0.5 for a unit-ish height) to 0..1 up the wrap.
    vUvw = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uReveal;
  uniform vec3 uPaper;
  uniform vec3 uTwine;
  varying vec2 vUvw;

  void main() {
    // Reveal sweeps bottom (v=0, wrist) to top (v=1, fingertips).
    if (vUvw.y > uReveal) discard;
    // A twine band just below the current reveal front once mostly wrapped.
    float band = smoothstep(0.02, 0.0, abs(vUvw.y - (uReveal - 0.08)));
    float twineOn = step(0.55, uReveal) * band;
    // Faint vertical paper grain.
    float grain = 0.92 + 0.08 * sin(vUvw.x * 60.0);
    vec3 colour = mix(uPaper * grain, uTwine, twineOn);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

export const ButcherPaperWrap = forwardRef<WrapHandle, { position?: [number, number, number] }>(
  function ButcherPaperWrap({ position = [0, 0, 0] }, ref): JSX.Element {
    const meshRef = useRef<Mesh>(null);
    const reveal = useRef(0);

    const material = useMemo(
      () =>
        new ShaderMaterial({
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          side: BackSide,
          transparent: false,
          uniforms: {
            uReveal: { value: 0 },
            uPaper: { value: new Color(PAPER) },
            uTwine: { value: new Color(TWINE) },
          },
        }),
      [],
    );

    useImperativeHandle(
      ref,
      (): WrapHandle => ({
        setReveal: (amount) => {
          reveal.current = Math.max(0, Math.min(1, amount));
        },
      }),
      [],
    );

    useFrame(() => {
      material.uniforms.uReveal.value = reveal.current;
      if (meshRef.current) meshRef.current.visible = reveal.current > 0.001;
    });

    return (
      <mesh ref={meshRef} position={position} visible={false}>
        {/* A tall-ish cylinder around the hand; open-ended so the reveal reads. */}
        <cylinderGeometry args={[0.42, 0.34, 1.3, 20, 1, true]} />
        <primitive object={material} attach="material" />
      </mesh>
    );
  },
);
