/**
 * Empty-filter state (task 5.6): when no product matches the filters, the rail
 * shows a single lonely hook swinging on its own, the line "Nothing hangs
 * here… yet", and a clear-filters button that resets the filter axes.
 *
 * The hook swings with the same damped-pendulum integrator the hands use, so it
 * reads as part of the rail rather than a static error panel.
 */

import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Group } from 'three';
import { useStore } from '../store/store';
import { createSwayState, stepPendulum } from '../rail/useSway';

const STEEL = '#8a9096';
const ACCENT = '#9be36d';
const PAPER = '#c9a87c';

export interface EmptyHookProps {
  onClear: () => void;
}

export default function EmptyHook({ onClear }: EmptyHookProps): JSX.Element {
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const pivot = useRef<Group>(null);
  const sway = useRef(createSwayState(0.3, 0.05));

  useFrame((_, delta) => {
    if (!pivot.current) return;
    // A tiny recurring nudge keeps the lonely hook gently swinging.
    const nudge = reduceMotion ? 0 : Math.sin(performance.now() / 900) * 0.015 * delta;
    stepPendulum(sway.current, delta, nudge);
    pivot.current.rotation.z = sway.current.theta;
  });

  return (
    <group>
      <group ref={pivot}>
        <mesh castShadow>
          <torusGeometry args={[0.06, 0.014, 6, 16]} />
          <meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.14, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.22, 6]} />
          <meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.5} />
        </mesh>
      </group>

      <Html center distanceFactor={7} position={[0, -0.7, 0.1]} style={{ pointerEvents: 'auto' }}>
        <div
          style={{
            width: 200,
            textAlign: 'center',
            color: '#e7e9ec',
            font: "13px/1.5 'Courier New', monospace",
          }}
        >
          <p style={{ color: PAPER, margin: '0 0 8px' }}>Nothing hangs here… yet</p>
          <button
            type="button"
            onClick={onClear}
            style={{
              cursor: 'pointer',
              padding: '5px 12px',
              borderRadius: 4,
              border: `1px solid ${ACCENT}`,
              background: 'transparent',
              color: ACCENT,
              font: 'inherit',
            }}
          >
            Clear filters
          </button>
        </div>
      </Html>
    </group>
  );
}
