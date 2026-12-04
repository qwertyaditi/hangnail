import { PerspectiveCamera } from '@react-three/drei';

/**
 * Side-on camera at roughly hook height, slightly below, looking along the
 * rail (the X axis). See design.md "Rail rendering". Kept as a small typed
 * component so later tasks can drive it with GSAP camera moves.
 */
export default function CameraRig(): JSX.Element {
  return (
    <PerspectiveCamera
      makeDefault
      fov={38}
      near={0.1}
      far={100}
      // Slightly off to the +Z side, a touch below hook height, looking at the
      // centre of the room where hands will hang.
      position={[0, 1.1, 6.5]}
      // Look at a point a little below the camera so we read the rail from
      // just underneath hook height.
      onUpdate={(cam) => cam.lookAt(0, 1.4, 0)}
    />
  );
}
