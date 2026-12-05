/**
 * CartPanel (task 12.3): a keyboard-reachable HTML panel listing the cart
 * lines (name, adjustable quantity, per-line price), the discount row (shows
 * BOO10 when the ghost tag has been claimed) and the total, all from the pure
 * cartMath. A "Checkout" control routes to the demo checkout view.
 *
 * Contrast and focus: the panel uses the sickly-green accent for focus rings
 * and light text on a near-black panel (>= 4.5:1). Every control is a real
 * button/input so it is reachable by keyboard.
 */

import { getProductById } from '../data/products';
import type { CartLine } from '../data/types';
import { useStore } from '../store/store';
import { useCartSummary } from '../cart/useCartSummary';
import { lineUnitPrice } from '../cart/cartMath';
import CrawlingHand from './CrawlingHand';

const PAPER = '#c9a87c';
const ACCENT = '#9be36d';
const DANGER = '#e3463b';
const TEXT = '#e7e9ec';
const INK = '#0b0d10';

export interface CartPanelProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

/** A compact description of a line's customisation for the panel. */
function lineSubtitle(line: CartLine): string {
  const accents = Object.values(line.customisation.accents).filter(Boolean).length;
  const parts = [
    `${line.customisation.shape}`,
    `${Math.round(line.customisation.length * 100)}% length`,
  ];
  if (accents > 0) parts.push(`${accents} accent${accents === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

export default function CartPanel({ open, onClose, onCheckout }: CartPanelProps): JSX.Element | null {
  const cart = useStore((s) => s.cart);
  const setCart = useStore((s) => s.setCart);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  const summary = useCartSummary();

  if (!open) return null;

  const setQuantity = (index: number, quantity: number): void => {
    const next = cart
      .map((line, i) => (i === index ? { ...line, quantity: Math.max(0, quantity) } : line))
      .filter((line) => line.quantity > 0);
    setCart(next);
  };

  return (
    <aside
      data-overlay
      aria-label="Your cart"
      style={{
        position: 'fixed',
        top: 58,
        right: 16,
        zIndex: 44,
        width: 300,
        maxHeight: '80vh',
        overflowY: 'auto',
        background: 'rgba(11,13,16,0.95)',
        color: TEXT,
        border: `2px solid ${PAPER}`,
        borderRadius: 8,
        padding: '14px 16px',
        font: "13px/1.5 'Courier New', monospace",
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
      }}
    >
      <style>{focusCss}</style>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ color: PAPER, fontSize: 15 }}>The butcher&apos;s cart</strong>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cart"
          className="hangnail-focusable"
          style={ghostButton}
        >
          ✕
        </button>
      </header>

      {cart.length === 0 ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            padding: '12px 4px',
            textAlign: 'center',
          }}
        >
          {/* A hand crawls out of the (empty) bag, prompting a browse. */}
          <CrawlingHand size={88} animate={!reduceMotion} />
          <p style={{ opacity: 0.8, margin: 0 }}>
            Your cart is empty — something crawled out of the bag. Pick a set off the rail.
          </p>
        </div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {cart.map((line, index) => {
            const product = getProductById(line.productId);
            const unit = lineUnitPrice(line, product);
            return (
              <li
                key={`${line.productId}-${index}`}
                style={{ display: 'flex', flexDirection: 'column', gap: 4, borderBottom: '1px solid #2a2f33', paddingBottom: 8 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: TEXT }}>{product?.name ?? line.productId}</span>
                  <span style={{ color: ACCENT }}>${unit * line.quantity}</span>
                </div>
                <span style={{ opacity: 0.7, fontSize: 11 }}>{lineSubtitle(line)}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setQuantity(index, line.quantity - 1)}
                    aria-label={`Decrease quantity of ${product?.name ?? line.productId}`}
                    className="hangnail-focusable"
                    style={qtyButton}
                  >
                    −
                  </button>
                  <span aria-live="polite" style={{ minWidth: 18, textAlign: 'center' }}>
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(index, line.quantity + 1)}
                    aria-label={`Increase quantity of ${product?.name ?? line.productId}`}
                    className="hangnail-focusable"
                    style={qtyButton}
                  >
                    +
                  </button>
                  <span style={{ marginLeft: 'auto', opacity: 0.7, fontSize: 11 }}>${unit} each</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Row label="Subtotal" value={`$${summary.subtotal}`} />
        {summary.discount > 0 && (
          <Row
            label={`Discount (${summary.appliedCode})`}
            value={`−$${summary.discount}`}
            colour={DANGER}
          />
        )}
        <Row label="Total" value={`$${summary.total}`} colour={ACCENT} strong />
      </dl>

      <button
        type="button"
        onClick={onCheckout}
        disabled={cart.length === 0}
        className="hangnail-focusable"
        style={{
          ...primaryButton,
          opacity: cart.length === 0 ? 0.5 : 1,
          cursor: cart.length === 0 ? 'default' : 'pointer',
        }}
      >
        Wrap it up — checkout
      </button>
    </aside>
  );
}

function Row({
  label,
  value,
  colour = TEXT,
  strong = false,
}: {
  label: string;
  value: string;
  colour?: string;
  strong?: boolean;
}): JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: strong ? 700 : 400 }}>
      <dt style={{ opacity: strong ? 1 : 0.8 }}>{label}</dt>
      <dd style={{ margin: 0, color: colour }}>{value}</dd>
    </div>
  );
}

const ghostButton: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: TEXT,
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 15,
  lineHeight: 1,
  padding: 2,
};

const qtyButton: React.CSSProperties = {
  width: 24,
  height: 24,
  borderRadius: 5,
  border: `1px solid ${PAPER}`,
  background: 'transparent',
  color: PAPER,
  cursor: 'pointer',
  font: "700 14px/1 'Courier New', monospace",
};

const primaryButton: React.CSSProperties = {
  padding: '10px 14px',
  borderRadius: 6,
  border: `2px solid ${ACCENT}`,
  background: ACCENT,
  color: INK,
  font: "700 14px/1.2 'Courier New', monospace",
  cursor: 'pointer',
};

/** Accent-green focus ring shared by the panel's controls (keyboard parity). */
const focusCss = `.hangnail-focusable:focus-visible {
  outline: 2px solid ${ACCENT};
  outline-offset: 2px;
}`;
