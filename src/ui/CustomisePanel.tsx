/**
 * CustomisePanel (task 8): the HTML overlay for customising the hand on the
 * slab. It only writes to store.customisation; <SlabStage> (inside the Canvas,
 * which owns the hand's imperative handle) reacts to those writes and drives
 * the live hand:
 *  - 8.1 skin-tone swatches (grey + >=6 tones) -> customisation.skinTone, which
 *    the stage tweens onto uFlush wrist->fingertips over SKIN_FLUSH;
 *  - 8.2 nail shape selector -> customisation.shape (geometry fallback);
 *  - 8.3 length slider -> customisation.length (live geometry, throttled creak);
 *  - 8.4 accent nail: pick a finger then a palette colour -> accents[finger];
 *  - 8.5 the displayed price updates when a customisation changes it.
 *
 * All controls carry data-overlay so the slab's window-level drag/zoom handlers
 * ignore presses here.
 */

import { useState } from 'react';
import { emit } from '../app/event-bus';
import { getProductById } from '../data/products';
import type { Finger, NailShape } from '../data/types';
import { useStore } from '../store/store';
import { customisedPrice } from './price';

const ACCENT = '#9be36d';
const PAPER = '#c9a87c';
const GREY = '#b9bcbf';

/** Grey plus six warmer/cooler skin tones (task 8.1 requires grey + >=6). */
const SKIN_TONES: readonly string[] = [
  GREY,
  '#d9b8a6',
  '#c69079',
  '#9c6b52',
  '#6f4a39',
  '#4a3a30',
  '#8fb0a6',
];

const SHAPES: readonly NailShape[] = ['square', 'round', 'almond', 'coffin', 'stiletto'];

const FINGER_LABELS: Record<Finger, string> = {
  thumb: 'Thumb',
  index: 'Index',
  middle: 'Middle',
  ring: 'Ring',
  pinky: 'Pinky',
};
const FINGERS: readonly Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

const panelStyle: React.CSSProperties = {
  position: 'fixed',
  top: 12,
  right: 12,
  pointerEvents: 'auto',
  background: 'rgba(11,13,16,0.86)',
  color: '#e7e9ec',
  border: `1px solid ${PAPER}`,
  borderRadius: 6,
  padding: '12px 14px',
  font: "12px/1.5 'Courier New', monospace",
  width: 230,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

function swatchStyle(colour: string, selected: boolean): React.CSSProperties {
  return {
    width: 22,
    height: 22,
    borderRadius: '50%',
    background: colour,
    cursor: 'pointer',
    border: selected ? `2px solid ${ACCENT}` : '2px solid #44494d',
    boxShadow: selected ? `0 0 6px ${ACCENT}` : 'none',
    padding: 0,
  };
}

function chipStyle(active: boolean): React.CSSProperties {
  return {
    cursor: 'pointer',
    padding: '2px 7px',
    margin: '0 4px 4px 0',
    borderRadius: 10,
    border: `1px solid ${active ? ACCENT : '#555b60'}`,
    background: active ? ACCENT : 'transparent',
    color: active ? '#0b0d10' : '#cfd2d6',
    textTransform: 'capitalize',
    font: 'inherit',
  };
}

export default function CustomisePanel(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const customisation = useStore((s) => s.customisation);
  const setCustomisation = useStore((s) => s.setCustomisation);

  const [accentFinger, setAccentFinger] = useState<Finger>('index');

  if (view !== 'slab') return null;
  const product = selectedProductId ? getProductById(selectedProductId) : undefined;
  if (!product) return null;

  const price = customisedPrice(product, customisation);

  return (
    <aside data-overlay style={panelStyle} aria-label="Customise your set">
      <strong style={{ color: PAPER }}>Customise</strong>

      {/* 8.5 price readout reflecting the current customisation. Lingering the
          pointer here for > PRICE_LINGER drives the hand's point gesture (7.4);
          the stage owns the timer, this just signals enter/leave. */}
      <div
        aria-live="polite"
        onPointerEnter={() => emit({ type: 'slab:priceLinger', lingering: true })}
        onPointerLeave={() => emit({ type: 'slab:priceLinger', lingering: false })}
        style={{ cursor: 'help' }}
      >
        <span style={{ opacity: 0.8 }}>Price</span>{' '}
        <span style={{ color: ACCENT, fontSize: 15 }}>${price}</span>
      </div>

      {/* 8.1 skin tone. */}
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 4 }}>Bring it to life</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SKIN_TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={tone === GREY ? 'Cold grey' : `Skin tone ${tone}`}
              aria-pressed={customisation.skinTone === tone}
              style={swatchStyle(tone, customisation.skinTone === tone)}
              onClick={() => setCustomisation({ skinTone: tone })}
            />
          ))}
        </div>
      </fieldset>

      {/* 8.2 nail shape. */}
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 4 }}>Shape</legend>
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-pressed={customisation.shape === shape}
            style={chipStyle(customisation.shape === shape)}
            onClick={() => setCustomisation({ shape })}
          >
            {shape}
          </button>
        ))}
      </fieldset>

      {/* 8.3 length slider. */}
      <label style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span>Length: {Math.round(customisation.length * 100)}%</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(customisation.length * 100)}
          onChange={(e) => setCustomisation({ length: Number(e.currentTarget.value) / 100 })}
          style={{ accentColor: ACCENT }}
        />
      </label>

      {/* 8.4 accent nail: pick a finger, then a palette colour. */}
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 4 }}>Accent nail</legend>
        <div style={{ marginBottom: 6 }}>
          {FINGERS.map((finger) => (
            <button
              key={finger}
              type="button"
              aria-pressed={accentFinger === finger}
              style={chipStyle(accentFinger === finger)}
              onClick={() => setAccentFinger(finger)}
            >
              {FINGER_LABELS[finger]}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {product.palette.map((colour) => (
            <button
              key={colour}
              type="button"
              aria-label={`Accent ${FINGER_LABELS[accentFinger]} ${colour}`}
              aria-pressed={customisation.accents[accentFinger] === colour}
              style={swatchStyle(colour, customisation.accents[accentFinger] === colour)}
              onClick={() =>
                setCustomisation({
                  accents: { ...customisation.accents, [accentFinger]: colour },
                })
              }
            />
          ))}
          {customisation.accents[accentFinger] && (
            <button
              type="button"
              style={{ ...chipStyle(false), margin: 0 }}
              onClick={() => {
                const next = { ...customisation.accents };
                delete next[accentFinger];
                setCustomisation({ accents: next });
              }}
            >
              clear
            </button>
          )}
        </div>
      </fieldset>
    </aside>
  );
}
