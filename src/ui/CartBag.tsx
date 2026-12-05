/**
 * CartBag (task 12.1 / 12.3): the top-right cart bag icon. It shows the live
 * set count, is the arc target for the add-to-cart parcel, shakes when a parcel
 * lands, and opens the <CartPanel>. It is anchored to the same top-right corner
 * as the FEAT-003 `bag` scare (BagScare: top 52 / right 18) so the ghost pops
 * out of this icon.
 *
 * The add-to-cart parcel is an HTML overlay: when a `cart:parcel` event fires,
 * a little butcher-paper parcel animates from the wrap's projected screen point
 * to this icon, then the icon shakes. The store count has already incremented
 * (the add-to-cart button owns the store write), so the badge updates live.
 */

import { useEffect, useRef, useState } from 'react';
import { on } from '../app/event-bus';
import { useStore } from '../store/store';
import { useCartSummary } from '../cart/useCartSummary';
import { PAPER_WRAP, motion } from '../transitions/timings';

const PAPER = '#c9a87c';
const TWINE = '#8a6f4e';
const ACCENT = '#9be36d';
const INK = '#0b0d10';

/** Fixed anchor shared with BagScare so the two line up. */
const BAG_TOP = 14;
const BAG_RIGHT = 16;

interface Parcel {
  key: number;
  fromX: number;
  fromY: number;
}

export interface CartBagProps {
  /** Open the cart panel. */
  onOpen: () => void;
}

export default function CartBag({ onOpen }: CartBagProps): JSX.Element | null {
  const view = useStore((s) => s.view);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const { count } = useCartSummary();

  const bagRef = useRef<HTMLButtonElement>(null);
  const [shaking, setShaking] = useState(false);
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const nextKey = useRef(0);
  const shakeTimers = useRef<number[]>([]);

  // The parcel-arc duration mirrors the wrap beat so the whole gesture reads as
  // one motion; reduced motion collapses it (motion() returns the crossfade).
  const arcMs = Math.round(motion(PAPER_WRAP, { reduceMotion }) * 1000);

  useEffect(() => {
    const offParcel = on('cart:parcel', (e) => {
      const fromX = e.originX ?? window.innerWidth / 2;
      const fromY = e.originY ?? window.innerHeight / 2;
      // Land the parcel, then shake the bag. Under reduced motion the arc is
      // near-instant but the bag still gives a short acknowledgement shake.
      nextKey.current += 1;
      setParcel({ key: nextKey.current, fromX, fromY });
      const land = window.setTimeout(() => {
        setParcel(null);
        setShaking(true);
        const stop = window.setTimeout(() => setShaking(false), 420);
        shakeTimers.current.push(stop);
      }, arcMs);
      shakeTimers.current.push(land);
    });
    const timers = shakeTimers.current;
    return () => {
      offParcel();
      for (const t of timers) clearTimeout(t);
      timers.length = 0;
    };
  }, [arcMs]);

  // Hidden on the splash; visible on rail, slab and checkout so the count and
  // the scare anchor are always available once shopping has started.
  if (view === 'splash') return null;

  const bagRect = bagRef.current?.getBoundingClientRect();
  const toX = bagRect ? bagRect.left + bagRect.width / 2 : window.innerWidth - BAG_RIGHT - 22;
  const toY = bagRect ? bagRect.top + bagRect.height / 2 : BAG_TOP + 22;

  return (
    <>
      <button
        ref={bagRef}
        type="button"
        onClick={onOpen}
        aria-label={`Open cart, ${count} ${count === 1 ? 'set' : 'sets'}`}
        style={{
          position: 'fixed',
          top: BAG_TOP,
          right: BAG_RIGHT,
          zIndex: 42,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 12px',
          borderRadius: 8,
          border: `2px solid ${PAPER}`,
          background: 'rgba(11,13,16,0.9)',
          color: PAPER,
          font: "700 14px/1 'Courier New', monospace",
          cursor: 'pointer',
          pointerEvents: 'auto',
          animation: shaking ? 'hangnail-bag-shake 0.4s ease-in-out' : undefined,
        }}
      >
        <span aria-hidden style={{ fontSize: 18 }}>
          {'\u{1F6CD}'}
        </span>
        <span
          aria-hidden
          style={{
            minWidth: 20,
            height: 20,
            padding: '0 5px',
            borderRadius: 10,
            background: count > 0 ? ACCENT : '#44494d',
            color: INK,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
          }}
        >
          {count}
        </span>
      </button>

      {parcel && (
        <div
          key={parcel.key}
          aria-hidden
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            zIndex: 43,
            width: 26,
            height: 20,
            borderRadius: 3,
            background: PAPER,
            boxShadow: `inset 0 0 0 2px ${TWINE}, 0 4px 10px rgba(0,0,0,0.5)`,
            pointerEvents: 'none',
            // Crossed twine on the parcel.
            backgroundImage: `linear-gradient(90deg, transparent 45%, ${TWINE} 45%, ${TWINE} 55%, transparent 55%)`,
            ['--from-x' as string]: `${parcel.fromX}px`,
            ['--from-y' as string]: `${parcel.fromY}px`,
            ['--to-x' as string]: `${toX}px`,
            ['--to-y' as string]: `${toY}px`,
            animation: `hangnail-parcel-arc ${arcMs}ms cubic-bezier(0.33, 0, 0.3, 1) forwards`,
          }}
        />
      )}

      <style>
        {`@keyframes hangnail-bag-shake {
            0%, 100% { transform: translateX(0) rotate(0); }
            20% { transform: translateX(-3px) rotate(-4deg); }
            40% { transform: translateX(3px) rotate(4deg); }
            60% { transform: translateX(-2px) rotate(-2deg); }
            80% { transform: translateX(2px) rotate(2deg); }
          }
          @keyframes hangnail-parcel-arc {
            0% {
              transform: translate(var(--from-x), var(--from-y)) scale(1);
              opacity: 1;
            }
            60% {
              transform: translate(
                  calc((var(--from-x) + var(--to-x)) / 2),
                  calc(min(var(--from-y), var(--to-y)) - 80px)
                )
                scale(0.9);
              opacity: 1;
            }
            100% {
              transform: translate(var(--to-x), var(--to-y)) scale(0.3);
              opacity: 0;
            }
          }`}
      </style>
    </>
  );
}
