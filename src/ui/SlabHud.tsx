/**
 * SlabHud: the slab-view bottom overlay. Names the selected product and offers
 * the "Back to the rail" control that drives the ViewDirector's reverse
 * (rehang) timeline, keeping the select -> slab -> rail flow exercisable
 * alongside the CustomisePanel (task 8) and SwapSetStrip (task 9).
 *
 * Carries data-overlay so the slab's window-level drag/zoom handlers ignore
 * presses here.
 */

import { getProductById } from '../data/products';
import { useStore } from '../store/store';
import { useViewDirector } from '../transitions/ViewDirector';

const ACCENT = '#9be36d';

export default function SlabHud(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const transitioning = useStore((s) => s.transitioning);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const { backToRail } = useViewDirector();

  if (view !== 'slab') return null;

  const product = selectedProductId ? getProductById(selectedProductId) : undefined;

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
      <button
        type="button"
        onClick={backToRail}
        disabled={transitioning}
        style={{
          pointerEvents: 'auto',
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
    </div>
  );
}
