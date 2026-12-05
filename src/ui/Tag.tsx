/**
 * Tag (task 5.4): a butcher's-paper price tag tied to a hanging hand's wrist by
 * a twine line. It shows the set name, nail shape and price; on hover/focus it
 * flips to reveal finish, length and nail count (requirements 2.5, 2.6).
 *
 * Rendered with drei's <Html> so the text stays crisp and screen-reader
 * reachable; the paper is a CSS card and the twine a thin line above it. The
 * flip is a CSS 3D rotation whose duration comes from timings.ts (TAG_FLIP).
 */

import { Html } from '@react-three/drei';
import type { Product } from '../data/types';
import { TAG_FLIP, motion } from '../transitions/timings';

/** Butcher-paper + twine palette (style.md). */
const PAPER = '#c9a87c';
const TWINE = '#8a6f4e';
const INK = '#2b1f1a';

export interface TagProps {
  product: Product;
  /** Flip to the back face when true (driven by hover/focus on the hand). */
  flipped: boolean;
  /**
   * Reveal the tag (fade/scale in from hidden). Driven by the hand's hover OR
   * its RailMirror button focus, so the tag is hidden at rest and only appears
   * for the hand the user is pointing at or has keyboard-focused (req 2.5/2.6).
   */
  revealed: boolean;
  /** In-app reduce-motion toggle; gates the flip duration through motion(). */
  reduceMotion?: boolean;
}

/** Nail count is always five (one per finger); kept explicit for the tag copy. */
const NAIL_COUNT = 5;

const faceBase: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
  background: PAPER,
  color: INK,
  borderRadius: 3,
  padding: '6px 8px',
  boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
  fontFamily: "'Courier New', monospace",
  fontSize: 11,
  lineHeight: 1.3,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

/**
 * The tag card. Non-interactive (pointerEvents none) so it never steals hover
 * from the hand mesh underneath; the hand drives `flipped`.
 */
export default function Tag({ product, flipped, revealed, reduceMotion }: TagProps): JSX.Element {
  // Route the flip duration through motion() so reduced motion instant-snaps
  // the flip (motion('transition') collapses to the 250ms crossfade; 'shake'
  // -> 0). We want an instant snap under reduced motion, so a 0 duration is
  // used when reduced, otherwise the designed TAG_FLIP.
  const flipDuration = motion(TAG_FLIP, { reduceMotion, kind: 'shake' });
  // The reveal fade shares the tag's flip timing so hover feels like one move;
  // routed through the same motion() helper so reduced motion snaps it in.
  const revealDuration = flipDuration;
  return (
    <Html
      center
      distanceFactor={6}
      // A hair in front of the wrist, toward the camera, so it reads clearly.
      position={[0, -0.12, 0.08]}
      style={{ pointerEvents: 'none', userSelect: 'none' }}
    >
      <div
        style={{
          width: 92,
          perspective: 400,
          // Hidden at rest; fades + scales in only while the hand is hovered or
          // keyboard-focused. pointerEvents stays none so it never steals hover.
          opacity: revealed ? 1 : 0,
          transform: revealed ? 'scale(1)' : 'scale(0.9)',
          transition: `opacity ${revealDuration}s ease, transform ${revealDuration}s ease`,
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      >
        {/* Twine tying the tag to the wrist. */}
        <div
          style={{
            width: 2,
            height: 14,
            margin: '0 auto',
            background: TWINE,
            borderRadius: 1,
          }}
        />
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: 58,
            transformStyle: 'preserve-3d',
            transition: `transform ${flipDuration}s ease`,
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* Front face: name / shape / price. */}
          <div style={faceBase}>
            <strong style={{ fontSize: 12 }}>{product.name}</strong>
            <span style={{ textTransform: 'capitalize' }}>{product.defaultShape}</span>
            <span style={{ fontWeight: 700 }}>${product.price}</span>
          </div>
          {/* Back face: finish / length / nail count. */}
          <div style={{ ...faceBase, transform: 'rotateY(180deg)' }}>
            <span style={{ textTransform: 'capitalize' }}>{product.finish}</span>
            <span>length {Math.round(product.defaultLength * 100)}%</span>
            <span>{NAIL_COUNT} nails</span>
          </div>
        </div>
      </div>
    </Html>
  );
}
