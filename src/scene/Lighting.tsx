import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, SpotLight, Vector3 } from 'three';
import { on } from '../app/event-bus';
import { useStore } from '../store/store';
import { REDUCED_SWAY_SCALE, prefersReducedMotionOS } from '../transitions/timings';

/** Warm sodium bulb — the only warm light in the room (style.md). */
const BULB_COLOUR = '#ffcf8a';
/** Cold fill / rim colours, kept desaturated and bluish. */
const COLD_SKY = '#6b7d8a';
const COLD_GROUND = '#10151a';
const RIM_COLOUR = '#8fa6b8';

/** World-space rest position of the bulb (top of the pendulum swing arc). */
const BULB_REST = new Vector3(0, 3.4, 0);
/** Base bulb intensity before flicker is applied. */
const BULB_BASE_INTENSITY = 18;

/**
 * Cheap deterministic value noise in [-1, 1]. Good enough to drive a flickering
 * filament without pulling in a noise dependency.
 */
function flickerNoise(t: number): number {
  const a = Math.sin(t * 11.3) * 0.5;
  const b = Math.sin(t * 27.7 + 1.3) * 0.3;
  const c = Math.sin(t * 53.1 + 2.7) * 0.2;
  return a + b + c;
}

/**
 * Scene lighting: very low ambient, a cold hemisphere fill, a cold rim light
 * from behind, and the warm bulb as a shadow-casting SpotLight hung from a
 * swinging pendulum pivot. The bulb flickers via noise, and the flicker
 * amplitude grows as the pointer approaches the bulb. Sway and flicker are
 * damped when reduced motion is requested (OS or in-app toggle).
 */
export default function Lighting(): JSX.Element {
  const pivot = useRef<Group>(null);
  const spot = useRef<SpotLight>(null);
  const { camera, pointer } = useThree();

  const reduceMotion = useStore((state) => state.settings.reduceMotion);

  // Scratch vectors reused each frame (no per-frame allocation).
  const scratch = useMemo(
    () => ({ bulbWorld: new Vector3(), bulbScreen: new Vector3() }),
    [],
  );

  // A `rush` scare triggers a brief bulb blackout flicker (design.md). This
  // holds the performance.now() of the last blackout; the flicker envelope in
  // useFrame drops the bulb to near-black then stutters back.
  const blackoutAt = useRef(-Infinity);

  useEffect(() => {
    return on('scare:fire', (e) => {
      if (e.variant === 'rush') blackoutAt.current = performance.now();
    });
  }, []);

  useFrame((_, delta) => {
    const reduced = reduceMotion || prefersReducedMotionOS();
    const swayScale = reduced ? REDUCED_SWAY_SCALE : 1;
    const flickerScale = reduced ? REDUCED_SWAY_SCALE : 1;
    const t = performance.now() / 1000;

    // --- Pendulum sway ------------------------------------------------------
    if (pivot.current) {
      // Two slightly detuned sines give a lazy, not-quite-periodic swing.
      const swing = (Math.sin(t * 0.8) * 0.06 + Math.sin(t * 0.37 + 1.1) * 0.03) * swayScale;
      pivot.current.rotation.z = swing;
      // Faint fore/aft drift so it doesn't read as a flat 2D swing.
      pivot.current.rotation.x = Math.sin(t * 0.52 + 0.4) * 0.02 * swayScale;
    }

    // --- Pointer proximity -> flicker gain ----------------------------------
    // Project the bulb to normalised device coords and compare with the
    // pointer position; closer pointer => stronger flicker.
    let proximity = 0;
    if (spot.current) {
      spot.current.getWorldPosition(scratch.bulbWorld);
      scratch.bulbScreen.copy(scratch.bulbWorld).project(camera);
      const dx = scratch.bulbScreen.x - pointer.x;
      const dy = scratch.bulbScreen.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      // dist 0 (on the bulb) -> 1; dist >= 1.2 -> 0.
      proximity = Math.max(0, 1 - dist / 1.2);
    }

    // --- Noise-driven intensity flicker -------------------------------------
    if (spot.current) {
      // Base jitter plus an extra term that scales with pointer proximity.
      const baseAmp = 0.08;
      const proximityAmp = 0.35 * proximity;
      const amp = (baseAmp + proximityAmp) * flickerScale;
      const n = flickerNoise(t);
      const factor = 1 + n * amp;
      let intensity = BULB_BASE_INTENSITY * Math.max(0.2, factor);

      // Rush blackout: for ~0.45s after a rush, the bulb gutters near-black and
      // stutters, then recovers. Not gated by reduced motion (an intensity cut,
      // not motion), matching the flicker it builds on.
      const since = (performance.now() - blackoutAt.current) / 1000;
      if (since >= 0 && since < 0.45) {
        const stutter = Math.sin(since * 60) > 0 ? 1 : 0;
        const recover = since / 0.45;
        intensity *= Math.min(1, 0.05 + stutter * recover);
      }
      spot.current.intensity = intensity;
    }
    // Keep delta referenced for frame-rate independent extensions later.
    void delta;
  });

  return (
    <>
      {/* Very low ambient so shadows stay deep. */}
      <ambientLight intensity={0.04} color={COLD_SKY} />

      {/* Cold hemisphere fill. */}
      <hemisphereLight args={[COLD_SKY, COLD_GROUND, 0.18]} />

      {/* Cold rim light from behind the subject for silhouette. */}
      <directionalLight color={RIM_COLOUR} intensity={0.6} position={[0, 2.5, -6]} />

      {/* Pendulum pivot at the ceiling; the bulb hangs below and swings. */}
      <group ref={pivot} position={[BULB_REST.x, BULB_REST.y + 1.2, BULB_REST.z]}>
        {/* A tiny warm emissive glass bulb so the source reads and blooms. */}
        <mesh position={[0, -1.2, 0]}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial
            color={BULB_COLOUR}
            emissive={BULB_COLOUR}
            emissiveIntensity={4}
            toneMapped={false}
          />
        </mesh>

        <spotLight
          ref={spot}
          position={[0, -1.2, 0]}
          color={BULB_COLOUR}
          intensity={BULB_BASE_INTENSITY}
          angle={0.7}
          penumbra={0.6}
          distance={16}
          decay={1.4}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0004}
          shadow-camera-near={0.5}
          shadow-camera-far={16}
          target-position={[0, 0, 0]}
        />
      </group>
    </>
  );
}
