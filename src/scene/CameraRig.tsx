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
      // Side-on at roughly hook height, a touch below. With HAND_SCALE ~6 the
      // hand is ~1.27m tall; at z=3.0 the vertical frame is
      // 2*3.0*tan(19deg) ~= 2.07m, so the hand fills ~1.27/2.07 ~= 61% of the
      // frame (target 55-70%) and the enlarged row reads large in profile
      // instead of as distant specks (design.md "Rail rendering").
      position={[0, 1.5, 3.0]}
      // Aim at the enlarged hand's vertical centre. The wrist hangs at
      // RAIL_HEIGHT (2.6) + handGroup (-0.25) = 2.35 and the hand drops ~1.27m,
      // so its centre is ~2.35 - 0.64 ~= 1.71; centring there frames the row.
      onUpdate={(cam) => cam.lookAt(0, 1.71, 0)}
    />
  );
}
