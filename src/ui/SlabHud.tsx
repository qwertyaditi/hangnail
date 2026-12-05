/**
 * SlabHud: the slab-view bottom overlay. Names the selected product and offers
 * the "Back to the rail" control that drives the ViewDirector's reverse
 * (rehang) timeline, keeping the select -> slab -> rail flow exercisable
 * alongside the CustomisePanel (task 8) and SwapSetStrip (task 9).
 *
 * Carries data-overlay so the slab's window-level drag/zoom handlers ignore
 * presses here.
 */

import { emit } from '../app/event-bus';
import { getProductById } from '../data/products';
import type { CartLine } from '../data/types';
import { useStore } from '../store/store';
import { useViewDirector } from '../transitions/ViewDirector';
import { customisedPrice } from './price';

const ACCENT = '#9be36d';
const PAPER = '#c9a87c';
const INK = '#0b0d10';

export default function SlabHud(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const transitioning = useStore((s) => s.transitioning);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const customisation = useStore((s) => s.customisation);
  const addToCart = useStore((s) => s.addToCart);
  const { backToRail } = useViewDirector();

  if (view !== 'slab') return null;

  const product = selectedProductId ? getProductById(selectedProductId) : undefined;

  const handleAddToCart = (): void => {
    if (!product || transitioning) return;
    const line: CartLine = {
      productId: product.id,
      quantity: 1,
      customisation: {
        ...customisation,
        accents: { ...customisation.accents },
      },
      unitPrice: customisedPrice(product, customisation),
    };
    // The store write increments the bag count immediately; the in-Canvas
    // SlabStage runs the thumbs_up -> wrap -> twine -> parcel gesture.
    addToCart(line);
    emit({ type: 'cart:add', productId: product.id });
  };

  return (
    <div
      data-overlay
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        padding: '18px 16px 26px',
        pointerEvents: 'none',
        font: "14px/1.4 'Courier New', monospace",
        color: '#e7e9ec',
        textShadow: '0 1px 2px rgba(0,0,0,0.8)',
      }}
    >
      {product && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18 }}>{product.name}</div>
          <div style={{ opacity: 0.8 }}>{product.tagline}</div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, pointerEvents: 'auto' }}>
        <button
          type="button"
          onClick={backToRail}
          disabled={transitioning}
          style={{
            cursor: transitioning ? 'default' : 'pointer',
            opacity: transitioning ? 0.5 : 1,
            padding: '8px 16px',
            borderRadius: 6,
            border: `1px solid ${ACCENT}`,
            background: 'rgba(11,13,16,0.85)',
            color: ACCENT,
            font: 'inherit',
          }}
        >
          ← Back to the rail
        </button>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={transitioning || !product}
          style={{
            cursor: transitioning ? 'default' : 'pointer',
            opacity: transitioning ? 0.5 : 1,
            padding: '8px 16px',
            borderRadius: 6,
            border: `2px solid ${PAPER}`,
            background: PAPER,
            color: INK,
            font: "700 14px/1.4 'Courier New', monospace",
          }}
        >
          {product ? `Wrap it up — add to cart ($${customisedPrice(product, customisation)})` : 'Add to cart'}
        </button>
      </div>
    </div>
  );
}
