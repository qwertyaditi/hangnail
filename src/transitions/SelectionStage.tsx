/**
 * SelectionStage runs inside the R3F <Canvas>. It renders the single hand the
 * ViewDirector is moving (unhooked off the rail) and plays the select -> reach
 * GSAP timeline against the real camera and the hand's procedural clips.
 *
 * It is deliberately the only place that touches the camera and the selected
 * HandHandle; the ViewDirector just hands it a request and collects the active
 * timeline so a pointer press can skip to the end.
 *
 * All durations come from timings.ts and route through motion(); reduced motion
 * replaces the timeline with a short opacity-free crossfade (position snap)
 * that still flips the view and emits the motion events.
 */

import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useMemo, useRef } from 'react';
import { Group, PerspectiveCamera } from 'three';
import { emit } from '../app/event-bus';
import { products as allProducts } from '../data/products';
import { Hand, type HandHandle } from '../hand/Hand';
import type { Customisation, Finger, Product } from '../data/types';
import { useStore } from '../store/store';
import { useViewDirector } from './ViewDirector';
import {
  EASE_CAMERA,
  EASE_REACH,
  RAIL_YAW_REST,
  RAIL_YAW_SELECT,
  REDUCED_CROSSFADE,
  UNHOOK_POP,
  motion,
  reachBeats,
} from './timings';

// --- Staging geometry (world units) -----------------------------------------
/**
 * Where the hand's wrist hangs before it unhooks. Matches the rail hang height
 * so the unhook starts exactly where the (enlarged) hand actually hangs:
 * RAIL_HEIGHT (2.6) + HangingHand handGroup offset (-0.25) = 2.35. (Was 1.7,
 * tuned for the old -0.9 hang of the native-scale hand.)
 */
const RAIL_POSE = { x: 0, y: 2.35, z: 0 };
/**
 * The point in front of the camera the hand reaches toward and rests on the
 * slab (palm-down). Exported so <SlabStage> can continue from this exact end
 * state when the select -> reach timeline finishes.
 */
export const SLAB_POSE = { x: 0, y: 1.4, z: 3.0 };
/**
 * Camera resting position; matches the rail CameraRig ([0,1.5,3.0]) so the
 * back-to-rail reverse timeline lands on the same framing as the first paint.
 * (Was {0,1.1,6.5}, which no longer matches the re-framed rail camera.)
 */
const CAMERA_REST = { x: 0, y: 1.5, z: 3.0 };
/**
 * Camera dolly-in target for the slab view (exported for <SlabStage> resets).
 * Pulled back to z=5.8: the palm-down enlarged hand points toward the camera
 * with fingertips reaching ~SLAB_POSE.z + 1.27 = 4.27, so the camera sits
 * ~1.5m beyond the fingertips and the whole hand stays in frame. (Was z=4.6,
 * which would have put the camera almost on the enlarged fingertips.)
 */
export const CAMERA_DOLLY = { x: 0, y: 1.25, z: 5.8 };
/** Small upward pop as the hand lifts off the hook. */
const POP_Y = 0.12;

/** Build the base (un-accented) customisation for a product. */
function baseCustomisation(product: Product): Customisation {
  return {
    skinTone: '#b9bcbf',
    shape: product.defaultShape,
    length: product.defaultLength,
    accents: {},
  };
}

function nailColours(product: Product): Record<Finger, string> {
  return {
    thumb: product.nails.thumb.colour,
    index: product.nails.index.colour,
    middle: product.nails.middle.colour,
    ring: product.nails.ring.colour,
    pinky: product.nails.pinky.colour,
  };
}

export default function SelectionStage(): JSX.Element | null {
  const { request, setActiveTimeline, completeTransition } = useViewDirector();
  const camera = useThree((s) => s.camera);

  const setView = useStore((s) => s.setView);
  const setTransitioning = useStore((s) => s.setTransitioning);
  const markSeenFirstReach = useStore((s) => s.markSeenFirstReach);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);

  const transform = useRef<Group>(null);
  const yawGroup = useRef<Group>(null);
  const hand = useRef<HandHandle>(null);

  const product = useMemo<Product | undefined>(
    () => (request ? allProducts.find((p) => p.id === request.productId) : undefined),
    [request],
  );
  const customisation = useMemo(
    () => (product ? baseCustomisation(product) : undefined),
    [product],
  );
  const colours = useMemo(() => (product ? nailColours(product) : undefined), [product]);

  useEffect(() => {
    if (!request || !product) return;
    const t = transform.current;
    const yaw = yawGroup.current;
    const perspective = camera instanceof PerspectiveCamera ? camera : null;
    if (!t || !yaw) return;

    // seenFirstReach decides first-time vs shortened-repeat budget. Read once
    // at the start of the run so markSeenFirstReach() mid-timeline is stable.
    const repeat = useStore.getState().seenFirstReach;
    const beats = reachBeats(repeat);
    const reduced = motion(beats.palmDown, { reduceMotion }) === REDUCED_CROSSFADE;

    const isSelect = request.mode === 'select';
    // Start / end poses swap for the reverse (back-to-rail) timeline.
    const from = isSelect ? RAIL_POSE : SLAB_POSE;
    const to = isSelect ? SLAB_POSE : RAIL_POSE;
    const fromYaw = isSelect ? RAIL_YAW_REST : RAIL_YAW_SELECT;
    const toYaw = isSelect ? RAIL_YAW_SELECT : RAIL_YAW_REST;
    const camTo = isSelect ? CAMERA_DOLLY : CAMERA_REST;

    // Seat the hand at its starting pose before anything runs.
    t.position.set(from.x, from.y, from.z);
    t.rotation.set(0, 0, 0);
    yaw.rotation.y = fromYaw;

    setTransitioning(true);
    emit({ type: 'motion:start', kind: 'reach' });

    const finish = (): void => {
      setTransitioning(false);
      if (isSelect) {
        setView('slab');
      } else {
        setView('rail');
      }
      if (!repeat && isSelect) markSeenFirstReach();
      emit({ type: 'motion:end', kind: 'reach' });
      setActiveTimeline(null);
      completeTransition();
    };

    // --- Reduced motion: a short crossfade, no dolly / overshoot ----------
    if (reduced) {
      const tl = gsap.timeline({ onComplete: finish });
      setActiveTimeline(tl);
      tl.to(t.position, { x: to.x, y: to.y, z: to.z, duration: REDUCED_CROSSFADE }, 0);
      tl.to(yaw.rotation, { y: toYaw, duration: REDUCED_CROSSFADE }, 0);
      tl.add(() => emit({ type: 'motion:reach', productId: product.id }), 0);
      return () => {
        tl.kill();
        setActiveTimeline(null);
      };
    }

    // --- Full select -> reach timeline (design.md timing table) -----------
    const tl = gsap.timeline({ onComplete: finish });
    setActiveTimeline(tl);

    // t0: turn from profile to face the camera (yaw spring -> 90deg). The rail
    // dim + DOF ramp are driven by setTransitioning(true) above (Effects reads
    // store.transitioning; the rail hands fade when transitioning).
    tl.to(yaw.rotation, { y: toYaw, duration: beats.reach, ease: EASE_CAMERA }, 0);

    if (isSelect) {
      // curl_anticipate as the fingers curl in before the reach.
      tl.add(() => hand.current?.play('curl_anticipate'), beats.curl);
      // Unhook: a small upward pop, then settle back as the reach carries it.
      tl.to(t.position, { y: from.y + POP_Y, duration: UNHOOK_POP, ease: 'power2.out' }, beats.lift);
      // Reach clip + tween toward the point in front of the camera.
      tl.add(() => hand.current?.play('reach'), beats.reach);
      tl.add(() => emit({ type: 'motion:reach', productId: product.id }), beats.reach);
      tl.to(
        t.position,
        { x: to.x, y: to.y, z: to.z, duration: beats.settle - beats.reach, ease: EASE_REACH },
        beats.reach,
      );
      // Camera dolly finishes at the settle beat (power3.inOut).
      if (perspective) {
        tl.to(
          perspective.position,
          {
            x: camTo.x,
            y: camTo.y,
            z: camTo.z,
            duration: beats.settle,
            ease: EASE_CAMERA,
            onUpdate: () => perspective.lookAt(to.x, to.y, to.z),
          },
          0,
        );
      }
      // Palm-down onto the slab (rotate flat) over the final beat.
      tl.to(
        t.rotation,
        { x: -Math.PI / 2, duration: beats.palmDown - beats.settle, ease: 'power2.inOut' },
        beats.settle,
      );
    } else {
      // Reverse: lift off the slab, reach back and rehang on the hook.
      tl.add(() => hand.current?.play('reach'), 0);
      tl.add(() => emit({ type: 'motion:reach', productId: product.id }), 0);
      tl.to(
        t.position,
        { x: to.x, y: to.y, z: to.z, duration: beats.settle, ease: EASE_REACH },
        0,
      );
      tl.add(() => hand.current?.play('idle_relaxed'), beats.settle);
      if (perspective) {
        tl.to(
          perspective.position,
          {
            x: camTo.x,
            y: camTo.y,
            z: camTo.z,
            duration: beats.settle,
            ease: EASE_CAMERA,
            // Land looking at the rail's framing height (matches CameraRig's
            // lookAt y=1.71) so returning to the rail matches the first paint.
            onUpdate: () => perspective.lookAt(0, 1.71, 0),
          },
          0,
        );
      }
    }

    return () => {
      tl.kill();
      setActiveTimeline(null);
    };
    // Re-run on each new request (nonce changes even for the same product).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  if (!request || !product || !customisation || !colours) return null;

  return (
    <group ref={transform}>
      {/* Yaw group so the hand can turn to face the camera independently of the
          palm-down rotation applied to the transform group. */}
      <group ref={yawGroup}>
        {/* Fingers-down orientation (wrist at the top), matching HangingHand. */}
        <group rotation={[0, 0, Math.PI]}>
          <Hand
            ref={hand}
            productId={product.id}
            customisation={customisation}
            finish={product.finish}
            nailColours={colours}
            reduceMotion={reduceMotion}
          />
        </group>
      </group>
    </group>
  );
}
