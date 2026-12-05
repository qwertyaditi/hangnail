/**
 * DiscountTag (task 11.7): a floating BOO10 discount tag that drifts down the
 * screen after a scare. Clicking it applies 10% off (store.setDiscountCode
 * 'BOO10' - the cart in FEAT-005 honours it) and plays a tiny laugh. It
 * auto-dismisses if ignored.
 *
 * ~30% of normal scares spawn this; EVERY demo-mode scare does (the drop gate
 * lives in the GhostDirector / scheduler).
 */

import { useEffect, useRef, useState } from 'react';
import { audioDirector } from '../audio/AudioDirector';
import { useStore } from '../store/store';
import { motion } from '../transitions/timings';

/** design.md danger red for the tag. */
const DANGER = '#e3463b';
const TEXT = '#1a0f0e';
/** How long the tag drifts before it auto-dismisses (ms). */
const LIFETIME_MS = 9000;

export interface DiscountTagProps {
  /** Called when the tag is clicked or times out. */
  onDismiss: () => void;
}

export default function DiscountTag({ onDismiss }: DiscountTagProps): JSX.Element {
  const setDiscountCode = useStore((s) => s.setDiscountCode);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const [claimed, setClaimed] = useState(false);
  const [leftPct] = useState(() => 20 + Math.random() * 60);
  const timeout = useRef<ReturnType<typeof setTimeout>>();

  // Gate the continuous drift through motion() (kind 'transition'): under
  // reduced motion the 9s drift collapses to the 250ms crossfade, so the tag
  // fades in at a static resting position instead of travelling down the full
  // height of the screen. It stays clickable and visible either way. This
  // matters because the peek/reflection scares that survive the reduced-motion
  // downgrade can still drop the tag (review finding 1).
  const driftMs = motion(LIFETIME_MS / 1000, { reduceMotion, kind: 'transition' }) * 1000;
  const reduced = driftMs < LIFETIME_MS;

  useEffect(() => {
    timeout.current = window.setTimeout(onDismiss, LIFETIME_MS);
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, [onDismiss]);

  const claim = (): void => {
    if (claimed) return;
    setClaimed(true);
    setDiscountCode('BOO10');
    audioDirector.playLaugh();
    // Let the "claimed" flash show briefly before the tag leaves.
    window.setTimeout(onDismiss, 900);
  };

  return (
    <button
      type="button"
      onClick={claim}
      aria-label="Claim the BOO10 discount: 10% off"
      style={{
        position: 'fixed',
        left: `${leftPct}%`,
        zIndex: 40,
        transform: 'translateX(-50%)',
        padding: '10px 16px',
        borderRadius: 8,
        border: `2px solid ${DANGER}`,
        background: claimed ? '#9be36d' : DANGER,
        color: claimed ? '#0b0d10' : TEXT,
        font: "700 15px/1.2 'Courier New', monospace",
        letterSpacing: 1,
        cursor: 'pointer',
        boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
        // Reduced motion: snap to a static resting position and only fade in
        // over the short crossfade (no continuous down-screen drift).
        top: reduced ? '12%' : 0,
        animation: reduced
          ? `hangnail-tag-appear ${driftMs}ms ease-out forwards`
          : `hangnail-tag-drift ${LIFETIME_MS}ms linear forwards`,
        pointerEvents: 'auto',
      }}
    >
      {claimed ? 'BOO10 applied — 10% off!' : 'BOO10 · 10% off — grab it!'}
      <style>
        {`@keyframes hangnail-tag-drift {
            0%   { top: -8%; opacity: 0; }
            12%  { top: 8%;  opacity: 1; }
            88%  { top: 78%; opacity: 1; }
            100% { top: 92%; opacity: 0; }
          }
          @keyframes hangnail-tag-appear {
            0%   { opacity: 0; }
            100% { opacity: 1; }
          }`}
      </style>
    </button>
  );
}
