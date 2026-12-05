/**
 * Slab (task 7.1): the cold glossy steel surface the selected hand rests on in
 * the slab view. A large horizontal plane with drei's MeshReflectorMaterial
 * gives a dim planar reflection of the hand and the room, reading as a chilled
 * mortuary slab. This component owns only the reflective surface; the hand and
 * inspect controls live in <SlabStage>, and the reflection *scare* is a later
 * task (out of scope here).
 *
 * Colours follow .kiro/steering/style.md: cold steel tinted toward the fog so
 * the reflection stays desaturated and the bulb's bloom carries the highlight.
 */

import { MeshReflectorMaterial } from '@react-three/drei';

/** World Y of the slab top surface (the hand settles just above it). */
export const SLAB_Y = 0.9;

/** Steel tint, pulled cold toward the fog colour. */
const STEEL_COLOUR = '#3a4248';

export interface SlabProps {
  /** Centre of the slab in world space (defaults under the resting hand). */
  position?: [number, number, number];
}

export default function Slab({ position = [0, SLAB_Y, 2.4] }: SlabProps): JSX.Element {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={[6, 4]} />
      <MeshReflectorMaterial
        color={STEEL_COLOUR}
        metalness={0.9}
        roughness={0.35}
        // A dim, slightly blurred reflection keeps the slab cold, not a mirror.
        resolution={512}
        mixBlur={0.9}
        mixStrength={1.4}
        mirror={0.55}
        blur={[256, 128]}
        depthScale={0.6}
        minDepthThreshold={0.2}
        maxDepthThreshold={1.2}
        reflectorOffset={0.01}
      />
    </mesh>
  );
}
