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
      // Pulled in close to the rail, a touch below the hands, so the small
      // (~0.21m) GLB hands read large in profile instead of as distant specks.
      // The hands hang at world y ~= RAIL_HEIGHT (2.6) + handGroup (-0.9) ~= 1.7;
      // sitting at z=3.6 gives a ~2.5m tall frame that centres the lit row and
      // keeps the side-on-at-hook-height intent (design.md "Rail rendering").
      position={[0, 1.5, 3.6]}
      // Aim at the hands' vertical centre (~1.7) rather than above them, so the
      // row is centred in frame on the first paint after Enter.
      onUpdate={(cam) => cam.lookAt(0, 1.7, 0)}
    />
  );
}
