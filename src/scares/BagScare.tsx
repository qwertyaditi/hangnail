/**
 * BagScare (task 11.6): the `bag` variant is pure HTML/CSS - a tiny ghost pops
 * out of the cart bag icon for ~1s with a boo. It is only ever triggered when
 * the cart is non-empty (gated in scheduler.eligibleVariants), so it always
 * reads as "something jumped out of your bag".
 *
 * The cart bag icon itself is FEAT-005; this overlay anchors to the top-right
 * where that icon lives, so when the icon ships the ghost pops from it. It is
 * mounted only while active (GhostDirector controls its lifetime).
 */

const GLOW = '#9be36d';

export default function BagScare(): JSX.Element {
  return (
    <div
      aria-hidden
      style={{
        position: 'fixed',
        top: 52,
        right: 18,
        zIndex: 41,
        pointerEvents: 'none',
        fontSize: 34,
        lineHeight: 1,
        filter: `drop-shadow(0 0 10px ${GLOW})`,
        animation: 'hangnail-bag-pop 1s ease-out forwards',
      }}
    >
      {'\u{1F47B}'}
      <style>
        {`@keyframes hangnail-bag-pop {
            0%   { transform: translateY(8px) scale(0.2); opacity: 0; }
            25%  { transform: translateY(-14px) scale(1.1); opacity: 1; }
            70%  { transform: translateY(-14px) scale(1); opacity: 1; }
            100% { transform: translateY(6px) scale(0.3); opacity: 0; }
          }`}
      </style>
    </div>
  );
}
