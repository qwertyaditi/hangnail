/**
 * RailMirror (task 5.7, requirement 13.4): an offscreen-but-focusable HTML list
 * that mirrors the rail, one <button> per visible product. Focusing or hovering
 * a button drives the same hover behaviour as pointing at the 3D hand; pressing
 * Enter/Space activates it, selecting the product. The focus ring is a visible
 * accent-green (#9be36d) outline so keyboard users can see where they are.
 *
 * The list is positioned off the left edge of the viewport (not display:none,
 * which would remove it from the tab order) and pops into view when any of its
 * buttons has focus, so sighted keyboard users can follow along.
 */

import { useState } from 'react';
import type { Product } from '../data/types';

const ACCENT = '#9be36d';

export interface RailMirrorProps {
  products: Product[];
  hoveredId: string | null;
  onHover: (productId: string, hovering: boolean) => void;
  onSelect: (productId: string) => void;
}

export default function RailMirror({
  products,
  hoveredId,
  onHover,
  onSelect,
}: RailMirrorProps): JSX.Element {
  const [focusWithin, setFocusWithin] = useState(false);

  const listStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: focusWithin ? 12 : -9999,
    transform: 'translateY(-50%)',
    pointerEvents: 'auto',
    background: 'rgba(11,13,16,0.9)',
    border: `1px solid ${ACCENT}`,
    borderRadius: 6,
    padding: 8,
    margin: 0,
    listStyle: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    font: "12px/1.3 'Courier New', monospace",
    maxHeight: '70vh',
    overflow: 'auto',
    zIndex: 10,
  };

  return (
    <ul
      style={listStyle}
      aria-label="Hands on the rail"
      onFocusCapture={() => setFocusWithin(true)}
      onBlurCapture={() => setFocusWithin(false)}
    >
      {products.map((p) => {
        const active = hoveredId === p.id;
        return (
          <li key={p.id} style={{ margin: 0 }}>
            <button
              type="button"
              style={{
                width: '100%',
                textAlign: 'left',
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: 4,
                border: '1px solid transparent',
                background: active ? 'rgba(155,227,109,0.18)' : 'transparent',
                color: '#e7e9ec',
                font: 'inherit',
                outline: active ? `2px solid ${ACCENT}` : 'none',
                outlineOffset: 1,
              }}
              onFocus={() => onHover(p.id, true)}
              onBlur={() => onHover(p.id, false)}
              onPointerEnter={() => onHover(p.id, true)}
              onPointerLeave={() => onHover(p.id, false)}
              onClick={() => onSelect(p.id)}
            >
              {p.name} (${p.price})
            </button>
          </li>
        );
      })}
    </ul>
  );
}
