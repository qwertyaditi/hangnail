/**
 * Wishlist (task 12.2): the morgue theme of "saving a set for later".
 *
 *  - On the slab, a toe-tag toggle ties/unties the current set onto the hand
 *    (store.toggleWishlist). A tied toe-tag shows the set is saved.
 *  - A morgue-drawer slide-out HTML panel lists the saved sets; it slides in
 *    from the left edge over DRAWER_SLIDE (routed through motion() so reduced
 *    motion shortens it). Clicking a saved set re-selects it via the
 *    ViewDirector, carrying the shopper back onto the slab for that set.
 *
 * The drawer handle is always available once shopping starts so saved sets can
 * be revisited from any view.
 */

import { useState } from 'react';
import { getProductById } from '../data/products';
import { useStore } from '../store/store';
import { useViewDirector } from '../transitions/ViewDirector';
import { DRAWER_SLIDE, motion } from '../transitions/timings';

const PAPER = '#c9a87c';
const TWINE = '#8a6f4e';
const ACCENT = '#9be36d';
const TEXT = '#e7e9ec';
const STEEL = '#8b9196';

export default function Wishlist(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const wishlist = useStore((s) => s.wishlist);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const toggleWishlist = useStore((s) => s.toggleWishlist);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const { selectProduct } = useViewDirector();

  const [open, setOpen] = useState(false);

  if (view === 'splash') return null;

  const slideMs = Math.round(motion(DRAWER_SLIDE, { reduceMotion }) * 1000);
  const saved = selectedProductId ? wishlist.includes(selectedProductId) : false;

  const reselect = (productId: string): void => {
    setOpen(false);
    selectProduct(productId);
  };

  return (
    <>
      <style>{focusCss}</style>

      {/* The toe-tag toggle: only meaningful on the slab, where a set is open. */}
      {view === 'slab' && selectedProductId && (
        <button
          data-overlay
          type="button"
          onClick={() => toggleWishlist(selectedProductId)}
          aria-pressed={saved}
          aria-label={saved ? 'Remove this set from your saved list' : 'Save this set for later'}
          className="hangnail-focusable"
          style={{
            position: 'fixed',
            left: 16,
            bottom: 90,
            zIndex: 42,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 8,
            border: `2px solid ${saved ? ACCENT : TWINE}`,
            background: 'rgba(11,13,16,0.9)',
            color: saved ? ACCENT : PAPER,
            font: "13px/1 'Courier New', monospace",
            cursor: 'pointer',
            pointerEvents: 'auto',
          }}
        >
          <span aria-hidden style={{ fontSize: 16 }}>
            {'\u{1F3F7}'}
          </span>
          {saved ? 'Saved (toe-tag tied)' : 'Tie a toe-tag'}
        </button>
      )}

      {/* The morgue-drawer handle on the left edge. */}
      <button
        data-overlay
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="hangnail-morgue-drawer"
        className="hangnail-focusable"
        style={{
          position: 'fixed',
          left: 0,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 43,
          padding: '14px 8px',
          borderRadius: '0 8px 8px 0',
          border: `2px solid ${STEEL}`,
          borderLeft: 'none',
          background: 'rgba(20,24,27,0.95)',
          color: STEEL,
          font: "700 11px/1.2 'Courier New', monospace",
          letterSpacing: 1,
          cursor: 'pointer',
          writingMode: 'vertical-rl',
          pointerEvents: 'auto',
        }}
      >
        SAVED · {wishlist.length}
      </button>

      {/* The sliding drawer panel. */}
      <aside
        id="hangnail-morgue-drawer"
        data-overlay
        aria-label="Saved sets"
        aria-hidden={!open}
        style={{
          position: 'fixed',
          left: 0,
          top: '50%',
          transform: `translateY(-50%) translateX(${open ? '0' : '-110%'})`,
          transition: `transform ${slideMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          zIndex: 44,
          width: 260,
          maxHeight: '70vh',
          overflowY: 'auto',
          background: 'linear-gradient(90deg, rgba(20,24,27,0.98), rgba(14,17,19,0.98))',
          color: TEXT,
          borderRight: `3px solid ${STEEL}`,
          borderRadius: '0 10px 10px 0',
          padding: '16px 18px',
          font: "13px/1.5 'Courier New', monospace",
          boxShadow: '8px 0 24px rgba(0,0,0,0.6)',
          pointerEvents: open ? 'auto' : 'none',
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <strong style={{ color: STEEL }}>The morgue drawer</strong>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close saved sets"
            className="hangnail-focusable"
            style={ghostButton}
          >
            ✕
          </button>
        </header>

        {wishlist.length === 0 ? (
          <p style={{ opacity: 0.7, margin: 0 }}>No sets saved yet. Tie a toe-tag on the slab.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {wishlist.map((id) => {
              const product = getProductById(id);
              return (
                <li key={id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => reselect(id)}
                    className="hangnail-focusable"
                    style={savedItemButton}
                  >
                    <span style={{ color: PAPER }}>{product?.name ?? id}</span>
                    {product && <span style={{ opacity: 0.65, fontSize: 11 }}>{product.tagline}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(id)}
                    aria-label={`Remove ${product?.name ?? id} from saved sets`}
                    className="hangnail-focusable"
                    style={ghostButton}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </>
  );
}

const ghostButton: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: TEXT,
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 14,
  lineHeight: 1,
  padding: 2,
};

const savedItemButton: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: 6,
  border: `1px solid ${TWINE}`,
  background: 'rgba(0,0,0,0.3)',
  color: TEXT,
  font: 'inherit',
  cursor: 'pointer',
};

const focusCss = `.hangnail-focusable:focus-visible {
  outline: 2px solid ${ACCENT};
  outline-offset: 2px;
}`;
