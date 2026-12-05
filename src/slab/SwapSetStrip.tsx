/**
 * SwapSetStrip (task 9): an 'Other sets' HTML strip listing the products other
 * than the one on the slab. Choosing one emits `slab:swap`, which <SlabStage>
 * turns into the finger-walk swap timeline (lower -> retreat -> swap materials
 * while hidden -> finger_walk_cycle -> reach -> settle + new tag). The strip is
 * disabled while a transition runs so a half-finished walk cannot be retriggered
 * (a pointer press already skips the running timeline to the end).
 *
 * Carries data-overlay so the slab's window-level drag/zoom handlers ignore it.
 */

import { emit } from '../app/event-bus';
import { products as allProducts } from '../data/products';
import { useStore } from '../store/store';

const PAPER = '#c9a87c';
const ACCENT = '#9be36d';

const stripStyle: React.CSSProperties = {
  position: 'fixed',
  left: 12,
  bottom: 12,
  pointerEvents: 'auto',
  background: 'rgba(11,13,16,0.86)',
  color: '#e7e9ec',
  border: `1px solid ${PAPER}`,
  borderRadius: 6,
  padding: '10px 12px',
  font: "12px/1.4 'Courier New', monospace",
  maxWidth: 'min(72vw, 540px)',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

/** A small colour dot row previewing a product's nail colours. */
function swatchRow(colours: string[]): JSX.Element {
  return (
    <span style={{ display: 'inline-flex', gap: 3, marginRight: 6 }}>
      {colours.map((c, i) => (
        <span
          key={`${c}-${i}`}
          style={{ width: 10, height: 10, borderRadius: '50%', background: c }}
        />
      ))}
    </span>
  );
}

export default function SwapSetStrip(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const transitioning = useStore((s) => s.transitioning);
  const selectedProductId = useStore((s) => s.selectedProductId);

  if (view !== 'slab') return null;

  const others = allProducts.filter((p) => p.id !== selectedProductId);

  return (
    <section data-overlay style={stripStyle} aria-label="Other sets">
      <strong style={{ color: PAPER }}>Other sets</strong>
      <div
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          paddingBottom: 2,
        }}
      >
        {others.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={transitioning}
            onClick={() => emit({ type: 'slab:swap', productId: p.id })}
            title={p.tagline}
            style={{
              flex: '0 0 auto',
              cursor: transitioning ? 'default' : 'pointer',
              opacity: transitioning ? 0.5 : 1,
              background: 'rgba(11,13,16,0.6)',
              color: '#e7e9ec',
              border: `1px solid ${ACCENT}`,
              borderRadius: 6,
              padding: '6px 8px',
              font: 'inherit',
              whiteSpace: 'nowrap',
            }}
          >
            {swatchRow([p.nails.thumb.colour, p.nails.middle.colour, p.nails.pinky.colour])}
            {p.name}
          </button>
        ))}
      </div>
    </section>
  );
}
