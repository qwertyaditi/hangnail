/**
 * A single product hanging from a rail hook. Owns:
 *  - the cloned <Hand> (fingers-down, profile yaw + ~15deg toward camera),
 *  - a damped-pendulum idle sway driven by the rail's conveyor impulse,
 *  - a yaw spring that turns the hand toward the camera on hover,
 *  - the twitch + slight curl played through the HandHandle on hover,
 *  - a per-hand rim light that brightens on hover,
 *  - the butcher's-paper <Tag>.
 *
 * Hover is lifted to the Rail so the offscreen mirror list and the pointer can
 * both drive it; this component just reacts to the `hovered` prop and reports
 * pointer enter/leave through `onHover`.
 */

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, PointLight } from 'three';
import { Hand, type HandHandle } from '../hand/Hand';
import Tag from '../ui/Tag';
import type { Customisation, Finger, Product } from '../data/types';
import {
  FILTER_SLIDE_OFF,
  HOVER_YAW_STIFFNESS,
  HOVER_YAW_TARGET,
  RAIL_YAW_REST,
  motion,
} from '../transitions/timings';
import { isFarHook } from './layout';
import { useSway, type SwayController } from './useSway';

/** Accent-green rim colour (style.md). */
const RIM_COLOUR = '#9be36d';
const RIM_REST_INTENSITY = 0;
const RIM_HOVER_INTENSITY = 1.6;
/** How far (world units, -Z) a dimmed hand recedes into the fog. */
const DIM_FOG_DEPTH = 2.2;
/** How far (world units) a hand drops as it slides off its hook on a filter change. */
const SLIDE_OFF_DROP = 2.6;
/** How far back into the fog the hand recedes as it slides off. */
const SLIDE_OFF_DEPTH = 2.0;

export interface HangingHandProps {
  product: Product;
  /** Live getter for this hand's X on the rail (animated for gap-closing). */
  getX: () => number;
  /** This hand's target X, used only for the initial placement + LOD. */
  x: number;
  /** Camera X for the simple distance LOD. */
  cameraX: number;
  /** True when this product is the hovered/focused one. */
  hovered: boolean;
  /** True while a select/back transition runs; non-selected hands dim back. */
  dimmed?: boolean;
  /** True while this hand is sliding off its hook after a filter change (5.5). */
  exiting?: boolean;
  reduceMotion: boolean;
  /** 0..1 sway phase seed so no two hands swing in unison. */
  phase: number;
  /** -1..1 per-hand stiffness variation seed. */
  kVariation: number;
  /** Shared live conveyor impulse getter (radians/s to inject this frame). */
  getImpulse: () => number;
  onHover: (productId: string, hovering: boolean) => void;
  /** Click/tap the 3D hand to select it (same entry point as the mirror list). */
  onSelect?: (productId: string) => void;
  /** Keeps the sway controller reachable for tests/debug if needed. */
  swayRef?: (controller: SwayController) => void;
}

/** Build the base (un-accented) customisation for a product on the rail. */
function baseCustomisation(product: Product): Customisation {
  return {
    skinTone: '#b9bcbf',
    shape: product.defaultShape,
    length: product.defaultLength,
    accents: {},
  };
}

/** Per-finger base colour map pulled from the product's nail designs. */
function nailColours(product: Product): Record<Finger, string> {
  return {
    thumb: product.nails.thumb.colour,
    index: product.nails.index.colour,
    middle: product.nails.middle.colour,
    ring: product.nails.ring.colour,
    pinky: product.nails.pinky.colour,
  };
}

export default function HangingHand({
  product,
  getX,
  x,
  cameraX,
  hovered,
  dimmed = false,
  exiting = false,
  reduceMotion,
  phase,
  kVariation,
  getImpulse,
  onHover,
  onSelect,
  swayRef,
}: HangingHandProps): JSX.Element {
  const root = useRef<Group>(null);
  const pivot = useRef<Group>(null);
  const handGroup = useRef<Group>(null);
  const rim = useRef<PointLight>(null);
  const handle = useRef<HandHandle>(null);

  const sway = useSway({ phase, kVariation, reduceMotion });
  const far = isFarHook(x, cameraX);

  /** Eased 0..1 dim amount; pushes the hand back into the fog when transitioning. */
  const dim = useRef(0);
  /** 0..1 slide-off progress while `exiting` (drop off the hook into the fog). */
  const slide = useRef(0);

  const customisation = useMemo(() => baseCustomisation(product), [product]);
  const colours = useMemo(() => nailColours(product), [product]);

  useEffect(() => {
    if (swayRef) swayRef(sway);
  }, [sway, swayRef]);

  // Play twitch + a slight curl and brighten the rim on hover changes.
  useEffect(() => {
    if (!handle.current) return;
    if (hovered) {
      handle.current.play('twitch');
      handle.current.play('curl_anticipate', { crossfade: 0.15 });
    } else {
      handle.current.play('idle_relaxed');
    }
  }, [hovered]);

  useFrame((_, delta) => {
    // --- Dim ease: slide non-selected hands back into the fog -------------
    const dimTarget = dimmed ? 1 : 0;
    dim.current += (dimTarget - dim.current) * Math.min(6 * delta, 1);

    // --- Slide-off progress when leaving the filter (task 5.5) ------------
    if (exiting) {
      const dur = motion(FILTER_SLIDE_OFF, { reduceMotion });
      const rate = dur > 0 ? delta / dur : 1;
      slide.current = Math.min(slide.current + rate, 1);
    }
    // Ease-in cubic so the drop accelerates as it leaves the hook.
    const slideEased = slide.current * slide.current * slide.current;

    // --- Slide along the rail toward the animated slot --------------------
    if (root.current) {
      root.current.position.x = getX();
      // Push back along -Z so the exponential fog darkens the hand, a cheap
      // "dim the others" without mutating the shared skin material. A leaving
      // hand drops off its hook and recedes into the fog.
      root.current.position.y = -slideEased * SLIDE_OFF_DROP;
      root.current.position.z = -dim.current * DIM_FOG_DEPTH - slideEased * SLIDE_OFF_DEPTH;
    }

    // --- Idle sway (pendulum about the hook) ------------------------------
    if (pivot.current) {
      const theta = sway.advance(delta, getImpulse());
      pivot.current.rotation.z = theta;
    }

    // --- Hover yaw spring (rest -> 45deg toward camera) -------------------
    if (handGroup.current) {
      const target = hovered ? HOVER_YAW_TARGET : RAIL_YAW_REST;
      const current = handGroup.current.rotation.y;
      // Critically-ish damped approach; stiffness from timings.ts.
      handGroup.current.rotation.y += (target - current) * Math.min(HOVER_YAW_STIFFNESS * delta, 1);
    }

    // --- Rim light ease ----------------------------------------------------
    if (rim.current) {
      const target = hovered ? RIM_HOVER_INTENSITY : RIM_REST_INTENSITY;
      rim.current.intensity += (target - rim.current.intensity) * Math.min(8 * delta, 1);
    }
  });

  return (
    <group
      ref={root}
      position={[x, 0, 0]}
      onPointerOver={
        exiting
          ? undefined
          : (e) => {
              e.stopPropagation();
              onHover(product.id, true);
            }
      }
      onPointerOut={
        exiting
          ? undefined
          : (e) => {
              e.stopPropagation();
              onHover(product.id, false);
            }
      }
      onClick={
        exiting
          ? undefined
          : (e) => {
              e.stopPropagation();
              onSelect?.(product.id);
            }
      }
    >
      {/* Pivot at the hook; the hand hangs below and swings about it. */}
      <group ref={pivot}>
        {/* Short hook stem the hand dangles from. */}
        <mesh position={[0, -0.08, 0]} castShadow={!far}>
          <cylinderGeometry args={[0.012, 0.012, 0.16, 6]} />
          <meshStandardMaterial color="#6a7076" metalness={0.8} roughness={0.5} />
        </mesh>

        {/* The hand itself: fingers-down (rotate so the wrist is at the top).
            With HAND_SCALE ~6 the hand is ~1.27m tall, so the wrist sits just
            below the hook stem (whose bottom is at y=-0.16) rather than the old
            -0.9 drop that was tuned for the ~0.21m native hand. The short stem
            still visually bridges the rail bar to the wrist. */}
        <group ref={handGroup} position={[0, -0.25, 0]} rotation={[0, RAIL_YAW_REST, Math.PI]}>
          <Hand
            ref={handle}
            productId={product.id}
            customisation={customisation}
            finish={product.finish}
            nailColours={colours}
            reduceMotion={reduceMotion}
            lod={far ? 'far' : 'near'}
          />
          {/* Butcher's tag tied to the wrist. Counter-rotate so the HTML tag
              is not flipped upside down by the fingers-down transform. Kept near
              the wrist (origin) now the hand hangs from just below the hook. */}
          <group rotation={[0, 0, Math.PI]} position={[0, 0.02, 0]}>
            <Tag product={product} flipped={hovered} revealed={hovered} reduceMotion={reduceMotion} />
          </group>
        </group>

        {/* Per-hand accent-green rim light, dark at rest, bright on hover.
            This light is a sibling of handGroup under `pivot`, so its position
            is in PIVOT space. The hand body spans pivot-y [-0.25 (wrist at the
            handGroup offset) .. -1.52 (fingertips, -0.25 - 1.27)], centre
            ~ -0.886. y=-0.9 therefore sits on the hand's body centre (not low):
            the -0.64 figure is the handGroup-LOCAL half-height, a different
            frame. X/Z are pushed out to clear the wider ~0.46m hand and the
            distance (2.6) reaches the taller body. */}
        <pointLight
          ref={rim}
          color={RIM_COLOUR}
          intensity={RIM_REST_INTENSITY}
          distance={2.6}
          decay={2}
          position={[0.5, -0.9, 0.5]}
        />
      </group>
    </group>
  );
}
