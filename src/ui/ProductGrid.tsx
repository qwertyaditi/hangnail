/**
 * ProductGrid (task 13.3): the WebGL-unavailable 2D fallback. When the browser
 * cannot create a WebGL context we cannot mount the R3F <Canvas>, so the shop
 * still has to be usable as a flat catalogue. This renders a data-driven CSS
 * grid of all 12 sets from products.json (name, price, finish, swatch colours
 * and tagline) so a visitor can still browse the range.
 *
 * It is also reused by the asset-failure state (Toast + retry), where the 3D
 * scene is up but the hand model/textures failed to load: the products are
 * still listed here while the retry is offered.
 *
 * design.md calls for pre-rendered product PNGs rendered offline from the 3D
 * scene. There is no offline render harness in this environment, so PNG
 * pre-rendering is deferred (see README "Deferred: product PNG pre-render");
 * the colour swatches below stand in for the per-set imagery.
 */

import type { Finger, Product } from '../data/types';
import { products } from '../data/products';

const INK = '#0b0d10';
const PANEL = 'rgba(21,26,31,0.95)';
const PAPER = '#c9a87c';
const ACCENT = '#9be36d';
const TEXT = '#e7e9ec';

const FINGER_ORDER: Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

/** The five per-nail swatches for a set, thumb -> pinky. */
function Swatches({ product }: { product: Product }): JSX.Element {
  return (
    <div
      aria-hidden
      style={{ display: 'flex', gap: 4, marginTop: 'auto' }}
    >
      {FINGER_ORDER.map((finger) => (
        <span
          key={finger}
          title={finger}
          style={{
            width: 20,
            height: 28,
            borderRadius: '8px 8px 4px 4px',
            background: product.nails[finger].colour,
            border: '1px solid rgba(255,255,255,0.15)',
          }}
        />
      ))}
    </div>
  );
}

export interface ProductGridProps {
  /** Optional banner shown above the grid (e.g. the WebGL-fallback notice). */
  notice?: string;
}

export default function ProductGrid({ notice }: ProductGridProps): JSX.Element {
  return (
    <section
      aria-label="Hangnail product catalogue"
      style={{
        position: 'fixed',
        inset: 0,
        overflowY: 'auto',
        background: INK,
        color: TEXT,
        padding: '28px clamp(16px, 5vw, 64px) 48px',
        boxSizing: 'border-box',
        zIndex: 5,
      }}
    >
      <header style={{ marginBottom: 20 }}>
        <h1
          style={{
            margin: 0,
            font: "700 36px/1 Georgia, 'Times New Roman', serif",
            letterSpacing: 3,
            color: TEXT,
            textTransform: 'uppercase',
          }}
        >
          Hangnail
        </h1>
        <p style={{ margin: '8px 0 0', color: PAPER, font: "13px/1.5 'Courier New', monospace" }}>
          The cold-room press-on range.
        </p>
        {notice && (
          <p
            role="status"
            style={{
              margin: '12px 0 0',
              padding: '8px 12px',
              borderRadius: 6,
              border: `1px solid ${PAPER}`,
              background: PANEL,
              color: TEXT,
              font: "12px/1.5 'Courier New', monospace",
              maxWidth: 640,
            }}
          >
            {notice}
          </p>
        )}
      </header>

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: 16,
        }}
      >
        {products.map((product) => (
          <li
            key={product.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              minHeight: 160,
              padding: 14,
              borderRadius: 8,
              border: '1px solid #2a2f33',
              background: PANEL,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ color: TEXT, fontSize: 15 }}>{product.name}</strong>
              <span style={{ color: ACCENT, fontWeight: 700 }}>${product.price}</span>
            </div>
            <span
              style={{
                alignSelf: 'flex-start',
                padding: '2px 8px',
                borderRadius: 999,
                border: `1px solid ${ACCENT}`,
                color: ACCENT,
                font: "11px/1.4 'Courier New', monospace",
                textTransform: 'capitalize',
              }}
            >
              {product.finish}
            </span>
            <p style={{ margin: 0, opacity: 0.8, font: "12px/1.5 'Courier New', monospace" }}>
              {product.tagline}
            </p>
            <Swatches product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
