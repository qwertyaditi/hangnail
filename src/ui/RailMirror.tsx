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
 *
 * It renders as a plain DOM overlay (in <RailOverlay>, outside the R3F Canvas)
 * so its `position:fixed` anchors to the viewport. Hover is read from and
 * written to the store so pointer hover on the 3D hands and keyboard focus here
 * drive the same shared state; selection goes through the ViewDirector.
 */

import { useMemo, useState } from 'react';
import { filterProducts } from '../data/filter';
import { products as allProducts } from '../data/products';
import type { Product } from '../data/types';
import { useStore } from '../store/store';
import { useViewDirector } from '../transitions/ViewDirector';

const ACCENT = '#9be36d';

export default function RailMirror(): JSX.Element {
  const filters = useStore((s) => s.filters);
  const hoveredId = useStore((s) => s.hoveredProductId);
  const setHoveredProduct = useStore((s) => s.setHoveredProduct);
  const { selectProduct } = useViewDirector();

  const products = useMemo<Product[]>(() => filterProducts(allProducts, filters), [filters]);

  const [focusWithin, setFocusWithin] = useState(false);

  /** Clear hover only if this product is still the hovered one. */
  const clearHover = (id: string): void => {
    if (useStore.getState().hoveredProductId === id) setHoveredProduct(null);
  };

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
              onFocus={() => setHoveredProduct(p.id)}
              onBlur={() => clearHover(p.id)}
              onPointerEnter={() => setHoveredProduct(p.id)}
              onPointerLeave={() => clearHover(p.id)}
              onClick={() => selectProduct(p.id)}
            >
              {p.name} (${p.price})
            </button>
          </li>
        );
      })}
    </ul>
  );
}
