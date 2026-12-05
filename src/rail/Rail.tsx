/**
 * The Rail (task 5): a horizontal steel bar across the X axis with an
 * InstancedMesh of hooks, one cloned <Hand> per visible product hanging
 * fingers-down, damped-pendulum idle sway, a scroll/drag conveyor that adds a
 * swing impulse, hover behaviour, per-hand butcher's tags, filtering that
 * slides non-matching hands off and closes gaps, an empty-filter state and an
 * offscreen focusable mirror list for keyboard selection.
 *
 * Hover is shared through the store (store.hoveredProductId) so the pointer on
 * the 3D hands and the DOM RailMirror overlay drive the same state; selection
 * sets store.selectedProductId and calls an optional onSelect entry point the
 * ViewDirector connects for the reach timeline. The HTML controls (FilterBar +
 * RailMirror) render outside the Canvas in <RailOverlay>, not here, so their
 * fixed positioning anchors to the viewport rather than the translated rail
 * group.
 */

import { Instance, Instances } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emit } from '../app/event-bus';
import { filterProducts } from '../data/filter';
import { products as allProducts } from '../data/products';
import type { Product } from '../data/types';
import { useStore } from '../store/store';
import {
  CONVEYOR_IMPULSE_SCALE,
  CONVEYOR_SETTLE,
  FILTER_REFLOW,
  FILTER_SLIDE_OFF,
  motion,
} from '../transitions/timings';
import EmptyHook from '../ui/EmptyHook';
import HangingHand from './HangingHand';
import { HOOK_SPACING, RAIL_HEIGHT, RAIL_Z, hookPositions } from './layout';

/** Steel rail colours. */
const STEEL = '#8a9096';

export interface RailProps {
  /**
   * Called when a product is activated (click / keyboard). The ViewDirector
   * (FEAT-004) connects the unhook + reach timeline here; until then the Rail
   * just records the selection in the store.
   */
  onSelect?: (productId: string) => void;
}

/** A small deterministic pseudo-random in [0,1) from an integer seed. */
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export default function Rail({ onSelect }: RailProps): JSX.Element {
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const setSelectedProduct = useStore((s) => s.setSelectedProduct);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const transitioning = useStore((s) => s.transitioning);
  const selectedProductId = useStore((s) => s.selectedProductId);
  // Hover is shared through the store so the 3D hands and the DOM RailMirror
  // overlay (rendered outside the Canvas) drive the same state.
  const hoveredId = useStore((s) => s.hoveredProductId);
  const setHoveredProduct = useStore((s) => s.setHoveredProduct);

  const { camera } = useThree();

  // Products that currently match the filter bar.
  const visible = useMemo<Product[]>(() => filterProducts(allProducts, filters), [filters]);

  // Task 5.5: non-matching hands slide off their hooks before they unmount,
  // rather than vanishing. `exiting` holds the products that dropped out of the
  // filter but are still animating off; they render (with `exiting` set) until a
  // FILTER_SLIDE_OFF timer removes them.
  const [exiting, setExiting] = useState<Product[]>([]);
  const prevVisibleIds = useRef<Set<string>>(new Set(visible.map((p) => p.id)));

  useEffect(() => {
    const nowVisible = new Set(visible.map((p) => p.id));
    // Products that were on the rail last render but no longer match.
    const dropped = allProducts.filter(
      (p) => prevVisibleIds.current.has(p.id) && !nowVisible.has(p.id),
    );
    prevVisibleIds.current = nowVisible;
    if (dropped.length === 0) return;

    // A re-matched product (came back before its slide-off finished) should not
    // also be exiting; keep only still-dropped ones, then add the new drops.
    setExiting((prev) => {
      const kept = prev.filter((p) => !nowVisible.has(p.id));
      const keptIds = new Set(kept.map((p) => p.id));
      const added = dropped.filter((p) => !keptIds.has(p.id));
      return [...kept, ...added];
    });

    const slideOff = motion(FILTER_SLIDE_OFF, { reduceMotion }) * 1000;
    const droppedIds = new Set(dropped.map((p) => p.id));
    const timer = window.setTimeout(() => {
      setExiting((prev) => prev.filter((p) => !droppedIds.has(p.id)));
    }, slideOff);
    return () => window.clearTimeout(timer);
  }, [visible, reduceMotion]);

  // Drop any exiting hand that has become visible again.
  const exitingToRender = useMemo(
    () => exiting.filter((p) => !visible.some((v) => v.id === p.id)),
    [exiting, visible],
  );

  // --- Conveyor state ------------------------------------------------------
  // Scroll/drag velocity decays to rest; its frame-to-frame acceleration is
  // injected into every hand's pendulum as a swing impulse.
  const conveyor = useRef({ velocity: 0, lastVelocity: 0, impulse: 0 });

  // Target vs animated X per product id, so hands slide to new slots when the
  // filter set changes (close gaps) rather than snapping.
  const animX = useRef<Map<string, number>>(new Map());

  // Emit rail:filter whenever the match count changes.
  useEffect(() => {
    emit({ type: 'rail:filter', matchCount: visible.length });
  }, [visible.length]);

  // Seed any newly-visible hand's animated X at its target so first paint is
  // in place; existing hands keep their current X and slide to the new slot.
  const targetX = useMemo(() => {
    const xs = hookPositions(visible.length, HOOK_SPACING);
    const map = new Map<string, number>();
    visible.forEach((p, i) => map.set(p.id, xs[i]));
    return map;
  }, [visible]);

  useEffect(() => {
    for (const [id, x] of targetX) {
      if (!animX.current.has(id)) animX.current.set(id, x);
    }
    // Drop hands no longer visible.
    for (const id of [...animX.current.keys()]) {
      if (!targetX.has(id)) animX.current.delete(id);
    }
  }, [targetX]);

  // Wheel / drag -> conveyor velocity.
  useEffect(() => {
    const onWheel = (e: WheelEvent): void => {
      conveyor.current.velocity += e.deltaY * 0.0008;
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  useFrame((_, delta) => {
    const c = conveyor.current;
    // Decay the conveyor velocity so the rail settles when input stops.
    c.velocity += (0 - c.velocity) * Math.min(CONVEYOR_SETTLE * delta, 1);
    const accel = delta > 0 ? (c.velocity - c.lastVelocity) / delta : 0;
    c.impulse = accel * CONVEYOR_IMPULSE_SCALE * delta;
    c.lastVelocity = c.velocity;

    // Ease each hand's animated X toward its target slot (gap-closing).
    for (const [id, target] of targetX) {
      const current = animX.current.get(id) ?? target;
      const next = current + (target - current) * Math.min((1 / FILTER_REFLOW) * delta, 1);
      animX.current.set(id, next);
    }
  });

  const getImpulse = useCallback(() => conveyor.current.impulse, []);

  const handleHover = useCallback(
    (productId: string, hovering: boolean) => {
      const current = useStore.getState().hoveredProductId;
      if (hovering) {
        setHoveredProduct(productId);
      } else if (current === productId) {
        setHoveredProduct(null);
      }
      emit({ type: 'hand:hover', productId, hovering });
    },
    [setHoveredProduct],
  );

  const handleSelect = useCallback(
    (productId: string) => {
      setSelectedProduct(productId);
      onSelect?.(productId);
    },
    [onSelect, setSelectedProduct],
  );

  const cameraX = camera.position.x;
  const xs = hookPositions(visible.length);
  const rightmost = xs.length > 0 ? xs[xs.length - 1] : 0;
  const railWidth = Math.max(rightmost, 2) * 2 + HOOK_SPACING;

  return (
    <group position={[0, RAIL_HEIGHT, RAIL_Z]}>
      {/* Steel rail bar along X (cylinder rotated onto the X axis). */}
      <mesh castShadow receiveShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, railWidth, 10]} />
        <meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.35} />
      </mesh>

      {/* Hidden-ghost easter egg (task 11.9): a tiny ghost tucked on the first
          hook. Clicking it dispatches a window event the GhostDirector turns
          into a single `rush` per session. Faint and small so it reads as a
          find, not a button. */}
      {visible.length > 0 && (
        <mesh
          position={[(targetX.get(visible[0].id) ?? xs[0] ?? 0) + 0.12, 0.06, 0.12]}
          onClick={(e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent('hangnail:easter-egg'));
          }}
        >
          <sphereGeometry args={[0.035, 10, 10]} />
          <meshStandardMaterial
            color="#9be36d"
            emissive="#9be36d"
            emissiveIntensity={0.4}
            transparent
            opacity={0.5}
          />
        </mesh>
      )}

      {/* Instanced hook rings, one per visible product. */}
      {visible.length > 0 && (
        <Instances castShadow>
          <torusGeometry args={[0.05, 0.012, 6, 12]} />
          <meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.4} />
          {visible.map((p) => (
            <Instance key={p.id} position={[targetX.get(p.id) ?? 0, -0.02, 0]} />
          ))}
        </Instances>
      )}

      {/* One hanging hand per visible product. While a select/back transition
          runs, the chosen hand is hidden here because the ViewDirector's
          SelectionStage owns it, and the remaining hands are dimmed. */}
      {visible.map((p, i) => {
        if (transitioning && p.id === selectedProductId) return null;
        return (
          <HangingHand
            key={p.id}
            product={p}
            getX={() => animX.current.get(p.id) ?? targetX.get(p.id) ?? 0}
            x={targetX.get(p.id) ?? 0}
            cameraX={cameraX}
            hovered={hoveredId === p.id}
            dimmed={transitioning}
            reduceMotion={reduceMotion}
            phase={seededUnit(i + 1)}
            kVariation={seededUnit(i + 7) * 2 - 1}
            getImpulse={getImpulse}
            onHover={handleHover}
            onSelect={handleSelect}
          />
        );
      })}

      {/* Non-matching hands sliding off their hooks before unmounting (5.5). */}
      {exitingToRender.map((p, i) => (
        <HangingHand
          key={`exit-${p.id}`}
          product={p}
          getX={() => animX.current.get(p.id) ?? 0}
          x={animX.current.get(p.id) ?? 0}
          cameraX={cameraX}
          hovered={false}
          exiting
          reduceMotion={reduceMotion}
          phase={seededUnit(i + 1)}
          kVariation={seededUnit(i + 7) * 2 - 1}
          getImpulse={getImpulse}
          onHover={handleHover}
        />
      ))}

      {/* Empty-filter state. */}
      {visible.length === 0 && (
        <EmptyHook onClear={() => setFilters({ shapes: [], colourFamilies: [], finishes: [] })} />
      )}

      {/* The HTML overlays (FilterBar + RailMirror) are NOT rendered here. A
          drei <Html fullscreen> nested in this group (translated to
          y=RAIL_HEIGHT) gets the group's world transform applied to its
          container, which shifted the "fullscreen" overlay down-screen so the
          filter panel floated in the middle. They now render as plain DOM
          overlays in <App>, outside the Canvas, so their fixed positioning
          anchors to the viewport. See src/ui/RailOverlay.tsx. */}
    </group>
  );
}
