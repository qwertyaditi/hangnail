/**
 * SlabStage (tasks 7 + 9, R3F): the persistent slab-view scene. It mounts the
 * cold steel <Slab>, the selected hand resting centred palm-down (continuing
 * from <SelectionStage>'s end state), and owns:
 *  - drag-to-rotate with damped inertia + clamped yaw/pitch (inspect.ts),
 *  - scroll/pinch zoom within limits, double-click smooth reset,
 *  - click-a-nail -> that finger wiggles forward + the camera zooms to it,
 *  - linger-on-price -> `point` gesture; idle 10s -> `nail_tap` + idle:tap,
 *  - the finger-walk swap-set timeline (swapTimeline.ts) with material preload.
 *
 * It lives inside the R3F <Canvas>. Commands from the HTML overlay (price
 * linger, swap set) arrive over the event bus, which crosses the Canvas
 * boundary (React context does not). Durations come from timings.ts and every
 * tween routes through motion().
 */

import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useMemo, useRef } from 'react';
import { Group, PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import { emit, on } from '../app/event-bus';
import { getProductById } from '../data/products';
import { Hand, type HandHandle } from '../hand/Hand';
import { getNailMaterial } from '../hand/nailMaterial';
import type { Finger, Product } from '../data/types';
import { useStore } from '../store/store';
import { CAMERA_DOLLY, SLAB_POSE } from '../transitions/SelectionStage';
import { buildSwapTimeline } from '../transitions/swapTimeline';
import {
  DRAG_INERTIA_DAMPING,
  IDLE_TAP,
  INSPECT_RESET,
  LENGTH_CREAK_THROTTLE,
  NAIL_WIGGLE,
  NAIL_ZOOM,
  PRICE_LINGER,
  REDUCED_CROSSFADE,
  SKIN_FLUSH,
  motion,
} from '../transitions/timings';
import Slab from './Slab';
import { ButcherPaperWrap, type WrapHandle } from '../cart/ButcherPaperWrap';
import { PAPER_WRAP, THUMBS_UP, TWINE_TIE } from '../transitions/timings';
import {
  DEFAULT_POSE,
  ZOOM_DEFAULT,
  applyDrag,
  applyWheel,
  clampZoom,
  stepInertia,
  type InspectPose,
} from './inspect';

const FINGERS_ALL: readonly Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

function nailColours(product: Product): Record<Finger, string> {
  return {
    thumb: product.nails.thumb.colour,
    index: product.nails.index.colour,
    middle: product.nails.middle.colour,
    ring: product.nails.ring.colour,
    pinky: product.nails.pinky.colour,
  };
}

/** Warm the nail-material cache for a product so the swap reveal never stalls. */
function preloadNailMaterials(product: Product): void {
  const colours = nailColours(product);
  for (const finger of FINGERS_ALL) {
    getNailMaterial(product.finish, colours[finger]);
  }
}

/** Map a clicked object's name (`nail-<finger>`) to a Finger, or null. */
function fingerFromObjectName(name: string): Finger | null {
  const match = /^nail-(thumb|index|middle|ring|pinky)$/.exec(name);
  return match ? (match[1] as Finger) : null;
}

/** Reused scratch vector for projecting the hand point to screen space. */
const projected = new Vector3();

export default function SlabStage(): JSX.Element | null {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const glRef = useRef<WebGLRenderer | null>(null);
  glRef.current = gl;

  const view = useStore((s) => s.view);
  const transitioning = useStore((s) => s.transitioning);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const customisation = useStore((s) => s.customisation);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const markInteraction = useStore((s) => s.markInteraction);
  const setDragging = useStore((s) => s.setDragging);
  const markSeenFirstWalk = useStore((s) => s.markSeenFirstWalk);

  const transform = useRef<Group>(null);
  const yawGroup = useRef<Group>(null);
  const hand = useRef<HandHandle>(null);
  const wrap = useRef<WrapHandle>(null);
  const wrapTl = useRef<gsap.core.Timeline | null>(null);

  // Inspect state kept in refs so the per-frame loop is allocation-free.
  const pose = useRef<InspectPose>({ ...DEFAULT_POSE });
  const velocity = useRef<InspectPose>({ yaw: 0, pitch: 0 });
  const zoom = useRef<number>(ZOOM_DEFAULT);
  const dragging = useRef(false);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const zoomedFinger = useRef<Finger | null>(null);
  const swapTl = useRef<gsap.core.Timeline | null>(null);
  const cameraTween = useRef<gsap.core.Tween | null>(null);
  /** Monotonic walk-step counter, incremented on each fingertip contact. */
  const walkStep = useRef(0);
  /** Filled by the swap timeline with a camera-bob nudge; called per step. */
  const bobRef = useRef<() => void>(() => {});
  const priceLingerStart = useRef<number | null>(null);
  const idleFired = useRef(false);
  const priceFired = useRef(false);

  const product = useMemo<Product | undefined>(
    () => (selectedProductId ? getProductById(selectedProductId) : undefined),
    [selectedProductId],
  );
  const colours = useMemo(() => (product ? nailColours(product) : undefined), [product]);

  // The stage is mounted for the whole slab view, including while the swap
  // timeline runs (which flips transitioning on without leaving the slab).
  // Inspect interactions are only live when no transition is in flight.
  const mounted = view === 'slab';
  const active = mounted && !transitioning;

  // --- Live customisation -> hand handle ------------------------------------
  // The CustomisePanel (HTML overlay) only writes store.customisation; the hand
  // builds its nails once and exposes an imperative handle, so this stage (which
  // owns the handle, inside the Canvas) applies each change to the live hand.
  const prevCustom = useRef(customisation);
  const flushTween = useRef<gsap.core.Tween | null>(null);
  const lastCreakAt = useRef(0);
  useEffect(() => {
    const h = hand.current;
    if (!h || !active) {
      prevCustom.current = customisation;
      return;
    }
    const prev = prevCustom.current;

    // 8.1 skin tone: tween uFlush 0 -> 1 with the new tone over SKIN_FLUSH.
    if (customisation.skinTone !== prev.skinTone) {
      flushTween.current?.kill();
      const proxy = { f: 0 };
      h.setFlush(0, customisation.skinTone);
      flushTween.current = gsap.to(proxy, {
        f: 1,
        duration: motion(SKIN_FLUSH, { reduceMotion }),
        ease: 'power2.out',
        onUpdate: () => h.setFlush(proxy.f, customisation.skinTone),
        onComplete: () => h.setFlush(1, customisation.skinTone),
      });
    }

    // 8.2 shape: regenerate the nail geometry (fallback, not morphs).
    if (customisation.shape !== prev.shape) h.setNailShape(customisation.shape);

    // 8.3 length: drive the geometry live; throttle the creak one-shot.
    if (customisation.length !== prev.length) {
      h.setNailLength(customisation.length);
      const now = performance.now() / 1000;
      if (now - lastCreakAt.current > LENGTH_CREAK_THROTTLE) {
        lastCreakAt.current = now;
        emit({ type: 'nail:creak' });
      }
    }

    // 8.4 accent nails: recolour only the fingers whose accent changed.
    for (const finger of FINGERS_ALL) {
      const next = customisation.accents[finger];
      if (next !== prev.accents[finger]) {
        const base = colours ? colours[finger] : undefined;
        h.setAccent(finger, next ?? base ?? '#b9bcbf');
      }
    }

    prevCustom.current = customisation;
  }, [customisation, active, reduceMotion, colours]);

  // Seat the hand at the shared end state whenever the slab view becomes active.
  useEffect(() => {
    if (!active) return;
    const t = transform.current;
    const yaw = yawGroup.current;
    if (!t || !yaw) return;
    t.position.set(SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z);
    t.rotation.set(-Math.PI / 2, 0, 0);
    yaw.rotation.set(0, 0, 0);
    pose.current = { ...DEFAULT_POSE };
    velocity.current = { yaw: 0, pitch: 0 };
    zoom.current = ZOOM_DEFAULT;
    zoomedFinger.current = null;
    markInteraction();
  }, [active, markInteraction]);

  // --- Camera zoom to a nail (or back to the resting dolly) -----------------
  const zoomCameraTo = (finger: Finger | null): void => {
    const perspective = camera instanceof PerspectiveCamera ? camera : null;
    if (!perspective) return;
    cameraTween.current?.kill();
    // The enlarged palm-down hand points toward the camera with fingertips at
    // ~SLAB_POSE.z + 1.27 = 4.27; the nail-zoom camera must stay beyond that,
    // so the offset is +2.2 (z=5.2) rather than the old +0.9 that would have
    // placed the camera inside the enlarged hand.
    const target = finger
      ? { x: SLAB_POSE.x, y: SLAB_POSE.y + 0.15, z: SLAB_POSE.z + 2.2 }
      : CAMERA_DOLLY;
    cameraTween.current = gsap.to(perspective.position, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration: motion(NAIL_ZOOM, { reduceMotion }),
      ease: 'power3.inOut',
      onUpdate: () => perspective.lookAt(SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z),
    });
  };

  // --- Click a single nail: wiggle that finger + zoom the camera ------------
  const clickNail = (finger: Finger): void => {
    if (swapTl.current) return;
    markInteraction();
    if (zoomedFinger.current === finger) {
      zoomedFinger.current = null;
      hand.current?.play('idle_relaxed');
      zoomCameraTo(null);
      return;
    }
    zoomedFinger.current = finger;
    // A short per-finger forward motion: `point` extends the index; `nail_tap`
    // reads as a forward wiggle for the other fingers.
    hand.current?.play(finger === 'index' ? 'point' : 'nail_tap', {
      crossfade: motion(NAIL_WIGGLE, { reduceMotion }),
    });
    zoomCameraTo(finger);
  };

  const onHandClick = (e: ThreeEvent<MouseEvent>): void => {
    const finger = fingerFromObjectName(e.object.name);
    if (!finger) return;
    e.stopPropagation();
    clickNail(finger);
  };

  // --- Double-click reset: smooth return to the default pose + camera -------
  const resetInspect = (): void => {
    if (swapTl.current) return;
    markInteraction();
    zoomedFinger.current = null;
    const perspective = camera instanceof PerspectiveCamera ? camera : null;
    const dur = motion(INSPECT_RESET, { reduceMotion });
    velocity.current = { yaw: 0, pitch: 0 };
    gsap.to(pose.current, { yaw: 0, pitch: 0, duration: dur, ease: 'power3.inOut' });
    gsap.to(zoom, { current: ZOOM_DEFAULT, duration: dur, ease: 'power3.inOut' });
    if (perspective) {
      cameraTween.current?.kill();
      cameraTween.current = gsap.to(perspective.position, {
        x: CAMERA_DOLLY.x,
        y: CAMERA_DOLLY.y,
        z: CAMERA_DOLLY.z,
        duration: dur,
        ease: 'power3.inOut',
        onUpdate: () => perspective.lookAt(SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z),
      });
    }
    hand.current?.play('idle_relaxed');
  };

  // --- Pointer drag + wheel zoom on the canvas (window-level) ---------------
  useEffect(() => {
    if (!active) return;

    const onCanvas = (target: EventTarget | null): boolean =>
      !(target as HTMLElement | null)?.closest('[data-overlay]');

    const onPointerDown = (e: PointerEvent): void => {
      if (!onCanvas(e.target)) return;
      dragging.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      velocity.current = { yaw: 0, pitch: 0 };
      setDragging(true);
      markInteraction();
    };
    const onPointerMove = (e: PointerEvent): void => {
      if (!dragging.current || !lastPointer.current) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      const before = pose.current;
      pose.current = applyDrag(before, dx, dy);
      velocity.current = {
        yaw: (pose.current.yaw - before.yaw) * 60,
        pitch: (pose.current.pitch - before.pitch) * 60,
      };
      markInteraction();
    };
    const onPointerUp = (): void => {
      if (!dragging.current) return;
      dragging.current = false;
      lastPointer.current = null;
      setDragging(false);
      markInteraction();
    };
    const onWheel = (e: WheelEvent): void => {
      if (!onCanvas(e.target)) return;
      zoom.current = applyWheel(zoom.current, e.deltaY);
      markInteraction();
    };
    const onDouble = (e: MouseEvent): void => {
      if (!onCanvas(e.target)) return;
      resetInspect();
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('dblclick', onDouble);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('dblclick', onDouble);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, setDragging, markInteraction]);

  // --- Swap-set finger-walk timeline (task 9) -------------------------------
  const runSwap = (productId: string): void => {
    if (swapTl.current) {
      swapTl.current.progress(1);
      return;
    }
    const t = transform.current;
    const yaw = yawGroup.current;
    const h = hand.current;
    const target = getProductById(productId);
    if (!t || !yaw || !h || !target) return;

    markInteraction();
    walkStep.current = 0;
    // Task 9.3: preload the target set's materials BEFORE the reveal.
    preloadNailMaterials(target);

    const repeat = useStore.getState().seenFirstWalk;
    const perspective = camera instanceof PerspectiveCamera ? camera : null;
    const coloursTarget = nailColours(target);

    useStore.getState().setTransitioning(true);
    emit({ type: 'motion:start', kind: 'walk' });

    const finish = (): void => {
      useStore.getState().setSelectedProduct(productId);
      useStore.getState().setTransitioning(false);
      if (!repeat) markSeenFirstWalk();
      emit({ type: 'motion:end', kind: 'walk' });
      swapTl.current = null;
      zoomedFinger.current = null;
    };

    // Reduced motion: a short crossfade. Recolour, swap the product, settle.
    const reduced = motion(1, { reduceMotion }) === REDUCED_CROSSFADE;
    if (reduced) {
      const tl = gsap.timeline({ onComplete: finish });
      swapTl.current = tl;
      tl.add(() => {
        for (const finger of FINGERS_ALL) h.setAccent(finger, coloursTarget[finger]);
      }, 0);
      tl.to({}, { duration: REDUCED_CROSSFADE });
      return;
    }

    swapTl.current = buildSwapTimeline({
      transform: t,
      yaw,
      hand: h,
      camera: perspective,
      targetColours: coloursTarget,
      repeat,
      restPosition: SLAB_POSE,
      reduceMotion,
      bobRef,
      onComplete: finish,
    });
  };

  // --- Add to cart: thumbs_up -> paper wrap -> twine -> parcel arc ----------
  const runAddToCart = (productId: string): void => {
    const h = hand.current;
    const w = wrap.current;
    if (!h || wrapTl.current) return;
    markInteraction();

    // Project the hand's world rest point to a screen pixel so the HTML parcel
    // starts on the hand (design.md: "HTML overlay position projected into 3D").
    const gl = glRef.current;
    let originX: number | undefined;
    let originY: number | undefined;
    if (gl) {
      projected.set(SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z).project(camera);
      const rect = gl.domElement.getBoundingClientRect();
      originX = rect.left + ((projected.x + 1) / 2) * rect.width;
      originY = rect.top + ((1 - projected.y) / 2) * rect.height;
    }

    const thumbs = THUMBS_UP; // played via the hand's own motion()-aware crossfade
    const wrapDur = motion(PAPER_WRAP, { reduceMotion });
    const tieDur = motion(TWINE_TIE, { reduceMotion });

    h.play('thumbs_up', { crossfade: motion(0.2, { reduceMotion }) });

    const proxy = { r: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        wrapTl.current = null;
        w?.setReveal(0);
      },
    });
    wrapTl.current = tl;

    // Butcher-paper wrap reveal along the wrap axis (~0.5s).
    tl.to(proxy, {
      r: 1,
      duration: wrapDur,
      delay: thumbs * 0.5,
      ease: 'power2.inOut',
      onUpdate: () => w?.setReveal(proxy.r),
    });
    // Twine tie + rustle: the AudioDirector maps cart:wrap -> paper_rustle+twine.
    tl.add(() => {
      emit({ type: 'cart:wrap', productId });
    });
    tl.to({}, { duration: tieDur });
    // Parcel arcs to the bag icon; the HTML overlay runs the flight + shake.
    tl.add(() => {
      emit({ type: 'cart:parcel', productId, originX, originY });
    });
    // Unwrap the hand again as the parcel leaves.
    tl.to(proxy, {
      r: 0,
      duration: wrapDur * 0.6,
      ease: 'power2.in',
      onUpdate: () => w?.setReveal(proxy.r),
    });
    tl.add(() => h.play('idle_relaxed'));
  };

  // --- Overlay commands + click-to-skip over the event bus ------------------
  useEffect(() => {
    if (!active) return;
    const offAdd = on('cart:add', (e) => runAddToCart(e.productId));
    const offLinger = on('slab:priceLinger', (e) => {
      priceLingerStart.current = e.lingering ? Date.now() : null;
      markInteraction();
    });
    const offZoom = on('slab:zoomNail', (e) => {
      if (e.finger) clickNail(e.finger);
      else resetInspect();
    });
    const offSwap = on('slab:swap', (e) => runSwap(e.productId));
    return () => {
      offAdd();
      offLinger();
      offZoom();
      offSwap();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Click-to-skip the swap / wrap timeline (design.md: any click -> progress(1)).
  useEffect(() => {
    const skip = (): void => {
      if (swapTl.current) swapTl.current.progress(1);
      if (wrapTl.current) wrapTl.current.progress(1);
    };
    window.addEventListener('pointerdown', skip);
    return () => window.removeEventListener('pointerdown', skip);
  }, []);

  // --- Per-frame: inertia + pose + zoom + idle/price watchers ---------------
  useFrame((_, delta) => {
    if (!active) return;
    const t = transform.current;
    const yaw = yawGroup.current;
    if (!t || !yaw) return;

    if (!swapTl.current) {
      // Coast the rotation when not dragging (damped inertia).
      if (!dragging.current) {
        const stepped = stepInertia(pose.current, velocity.current, delta, DRAG_INERTIA_DAMPING);
        pose.current = stepped.pose;
        velocity.current = stepped.velocity;
      }
      yaw.rotation.y = pose.current.yaw;
      t.rotation.x = -Math.PI / 2 + pose.current.pitch;

      // Ease the camera distance toward the zoom target along the view axis,
      // unless a scripted camera tween (nail zoom / reset) is running.
      const perspective = camera instanceof PerspectiveCamera ? camera : null;
      const tweening = cameraTween.current?.isActive() ?? false;
      if (perspective && !tweening && zoomedFinger.current === null) {
        const targetZ = SLAB_POSE.z + clampZoom(zoom.current);
        perspective.position.z += (targetZ - perspective.position.z) * Math.min(6 * delta, 1);
        perspective.lookAt(SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z);
      }
    }

    const now = Date.now();

    // Idle nudge: after IDLE_TAP seconds without interaction in the slab view.
    const sinceInteraction = now - useStore.getState().lastInteractionAt;
    if (!swapTl.current && sinceInteraction > IDLE_TAP * 1000) {
      if (!idleFired.current) {
        idleFired.current = true;
        hand.current?.gesture('nail_tap');
        emit({ type: 'idle:tap' });
      }
    } else {
      idleFired.current = false;
    }

    // Price linger: the overlay marks priceLingerStart on hover-enter; after
    // PRICE_LINGER of resting, play `point` once.
    const lingerStart = priceLingerStart.current;
    if (lingerStart !== null) {
      if (!priceFired.current && (now - lingerStart) / 1000 > PRICE_LINGER) {
        priceFired.current = true;
        hand.current?.gesture('point');
      }
    } else {
      priceFired.current = false;
    }
  });

  if (!mounted || !product || !colours) return null;

  return (
    <group>
      <Slab />
      <ButcherPaperWrap ref={wrap} position={[SLAB_POSE.x, SLAB_POSE.y, SLAB_POSE.z]} />
      <group ref={transform} onClick={onHandClick}>
        <group ref={yawGroup}>
          {/* Fingers-down base orientation matching the rail/selection hand. */}
          <group rotation={[0, 0, Math.PI]}>
            <Hand
              key={product.id}
              ref={hand}
              productId={product.id}
              customisation={customisation}
              finish={product.finish}
              nailColours={colours}
              reduceMotion={reduceMotion}
              onStep={(finger) => {
                // Each fingertip ground contact during finger_walk_cycle fires
                // walk:step (knuckle crackle + bob are handled by task 10 /
                // the swap timeline); only emit while the swap walk runs.
                if (!swapTl.current) return;
                walkStep.current += 1;
                // Nudge the camera bob on the actual fingertip contact.
                bobRef.current();
                emit({ type: 'walk:step', step: walkStep.current, finger });
              }}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
