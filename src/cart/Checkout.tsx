/**
 * Checkout (task 12.4): the demo checkout view. It collects fake details with
 * NO real payment integration, costs the cart with the pure cartMath, and on
 * submit stamps a wax seal over the order summary (emitting `checkout:seal`,
 * which the AudioDirector maps to the wax_stamp sound). A prominent banner
 * states that this is a demo and no payment is taken.
 *
 * It is a plain HTML overlay rendered only while view === 'checkout'. "Back"
 * returns to the rail, matching design.md's rail/slab -> checkout -> rail flow.
 */

import { useState } from 'react';
import { emit } from '../app/event-bus';
import { getProductById } from '../data/products';
import { useStore } from '../store/store';
import { useCartSummary } from './useCartSummary';
import { lineUnitPrice } from './cartMath';

const PAPER = '#c9a87c';
const TWINE = '#8a6f4e';
const ACCENT = '#9be36d';
const DANGER = '#e3463b';
const TEXT = '#e7e9ec';
const INK = '#0b0d10';

export interface CheckoutProps {
  /** Leave checkout and return to the rail. */
  onBack: () => void;
}

export default function Checkout({ onBack }: CheckoutProps): JSX.Element {
  const cart = useStore((s) => s.cart);
  const setCart = useStore((s) => s.setCart);
  const setDiscountCode = useStore((s) => s.setDiscountCode);
  const summary = useCartSummary();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [sealed, setSealed] = useState(false);

  const submit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (sealed || cart.length === 0) return;
    setSealed(true);
    // The wax-seal stamp is the only payment: emit checkout:seal for the stamp
    // sound. No gateway, no charge.
    emit({ type: 'checkout:seal' });
  };

  const finish = (): void => {
    // Clear the (demo) order and the discount, then return to the rail.
    setCart([]);
    setDiscountCode(undefined);
    setSealed(false);
    onBack();
  };

  return (
    <div
      data-overlay
      aria-label="Demo checkout"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(5,6,8,0.78)',
        font: "14px/1.5 'Courier New', monospace",
        color: TEXT,
        pointerEvents: 'auto',
      }}
    >
      <style>{focusCss}</style>
      <section
        style={{
          width: 'min(520px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'rgba(11,13,16,0.97)',
          border: `2px solid ${PAPER}`,
          borderRadius: 10,
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          boxShadow: '0 16px 40px rgba(0,0,0,0.7)',
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ color: PAPER, fontSize: 18 }}>Final wrapping</strong>
          <button
            type="button"
            onClick={onBack}
            className="hangnail-focusable"
            style={ghostButton}
            aria-label="Back to the rail"
          >
            ← Back
          </button>
        </header>

        <p
          role="note"
          style={{
            margin: 0,
            padding: '8px 10px',
            borderRadius: 6,
            border: `2px solid ${DANGER}`,
            background: 'rgba(227,70,59,0.14)',
            color: '#ffd7d2',
            fontWeight: 700,
          }}
        >
          Demo order — no payment taken. Nothing is charged and no details leave your browser.
        </p>

        {/* Order summary, with the wax seal stamping over it once submitted. */}
        <div style={{ position: 'relative' }}>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {cart.map((line, index) => {
              const product = getProductById(line.productId);
              const unit = lineUnitPrice(line, product);
              return (
                <div key={`${line.productId}-${index}`} style={rowStyle}>
                  <dt style={{ opacity: 0.85 }}>
                    {product?.name ?? line.productId} × {line.quantity}
                  </dt>
                  <dd style={{ margin: 0 }}>${unit * line.quantity}</dd>
                </div>
              );
            })}
            {summary.discount > 0 && (
              <div style={rowStyle}>
                <dt style={{ color: DANGER }}>Discount ({summary.appliedCode})</dt>
                <dd style={{ margin: 0, color: DANGER }}>−${summary.discount}</dd>
              </div>
            )}
            <div style={{ ...rowStyle, fontWeight: 700, borderTop: '1px solid #2a2f33', paddingTop: 6 }}>
              <dt>Total</dt>
              <dd style={{ margin: 0, color: ACCENT }}>${summary.total}</dd>
            </div>
          </dl>

          {sealed && (
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: 110,
                height: 110,
                marginLeft: -55,
                marginTop: -55,
                borderRadius: '50%',
                background: `radial-gradient(circle at 38% 34%, #b24a3f, ${DANGER} 55%, #7c261e)`,
                boxShadow: '0 6px 16px rgba(0,0,0,0.6), inset 0 2px 6px rgba(255,255,255,0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2a0b08',
                font: "800 13px/1.1 'Courier New', monospace",
                textAlign: 'center',
                transform: 'rotate(-12deg)',
                animation: 'hangnail-seal-stamp 0.35s cubic-bezier(0.2, 1.4, 0.4, 1) both',
              }}
            >
              SEALED
            </div>
          )}
        </div>

        {!sealed ? (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={fieldStyle}>
              <span>Name on the tag</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.currentTarget.value)}
                className="hangnail-focusable"
                autoComplete="name"
                style={inputStyle}
              />
            </label>
            <label style={fieldStyle}>
              <span>Where to send the receipt (demo)</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
                className="hangnail-focusable"
                autoComplete="email"
                style={inputStyle}
              />
            </label>
            <button
              type="submit"
              disabled={cart.length === 0}
              className="hangnail-focusable"
              style={{
                ...primaryButton,
                opacity: cart.length === 0 ? 0.5 : 1,
                cursor: cart.length === 0 ? 'default' : 'pointer',
              }}
            >
              Stamp the wax seal
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, color: ACCENT, fontWeight: 700 }}>
              Sealed. Thanks for playing — remember, this is a demo and no payment was taken.
            </p>
            <button type="button" onClick={finish} className="hangnail-focusable" style={primaryButton}>
              Back to the rail
            </button>
          </div>
        )}
      </section>

      <style>
        {`@keyframes hangnail-seal-stamp {
            0% { transform: rotate(-12deg) scale(2.4); opacity: 0; }
            60% { transform: rotate(-12deg) scale(0.92); opacity: 1; }
            100% { transform: rotate(-12deg) scale(1); opacity: 1; }
          }`}
      </style>
    </div>
  );
}

const rowStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between' };

const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4 };

const inputStyle: React.CSSProperties = {
  padding: '8px 10px',
  borderRadius: 6,
  border: `1px solid ${TWINE}`,
  background: 'rgba(0,0,0,0.35)',
  color: TEXT,
  font: 'inherit',
};

const ghostButton: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: TEXT,
  cursor: 'pointer',
  font: 'inherit',
  padding: 2,
};

const primaryButton: React.CSSProperties = {
  padding: '10px 14px',
  borderRadius: 6,
  border: `2px solid ${ACCENT}`,
  background: ACCENT,
  color: INK,
  font: "700 14px/1.2 'Courier New', monospace",
};

const focusCss = `.hangnail-focusable:focus-visible {
  outline: 2px solid ${ACCENT};
  outline-offset: 2px;
}`;
