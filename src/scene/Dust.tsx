import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferAttribute, Points } from 'three';
import { useStore } from '../store/store';
import { REDUCED_SWAY_SCALE, prefersReducedMotionOS } from '../transitions/timings';

const COUNT = 220;
/** Vertical extent of the dust column, centred roughly on the bulb cone. */
const COLUMN_HEIGHT = 4;
const COLUMN_RADIUS = 1.6;

/**
 * Faint drifting dust inside the bulb's light cone, rendered as a cheap
 * THREE.Points cloud. Motes rise slowly and wrap around, picking up the warm
 * bulb light subtly via additive-ish low opacity. Drift is damped under
 * reduced motion.
 */
export default function Dust(): JSX.Element {
  const points = useRef<Points>(null);
  const reduceMotion = useStore((state) => state.settings.reduceMotion);

  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const spd = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i += 1) {
      // Scatter within a loose cylinder under the bulb.
      const r = Math.sqrt(Math.random()) * COLUMN_RADIUS;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3 + 0] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * COLUMN_HEIGHT + 1.6;
      pos[i * 3 + 2] = Math.sin(a) * r;
      spd[i] = 0.02 + Math.random() * 0.05;
    }
    return { positions: pos, speeds: spd };
  }, []);

  useFrame((_, delta) => {
    const geometry = points.current?.geometry;
    if (!geometry) return;
    const reduced = reduceMotion || prefersReducedMotionOS();
    const drift = (reduced ? REDUCED_SWAY_SCALE : 1) * delta;
    const attr = geometry.getAttribute('position') as BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = performance.now() / 1000;
    for (let i = 0; i < COUNT; i += 1) {
      const yi = i * 3 + 1;
      const xi = i * 3;
      const zi = i * 3 + 2;
      arr[yi] += speeds[i] * drift;
      // Gentle lateral sway so motes don't rise in straight lines.
      arr[xi] += Math.sin(t * 0.5 + i) * 0.0006 * drift * 60;
      arr[zi] += Math.cos(t * 0.4 + i) * 0.0006 * drift * 60;
      // Wrap back to the bottom of the column.
      if (arr[yi] > 1.6 + COLUMN_HEIGHT / 2) {
        arr[yi] = 1.6 - COLUMN_HEIGHT / 2;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffcf8a"
        size={0.02}
        sizeAttenuation
        transparent
        opacity={0.35}
        depthWrite={false}
      />
    </points>
  );
}
