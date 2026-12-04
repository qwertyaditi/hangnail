/**
 * FilterBar (task 5.5): an HTML overlay of shape / colour-family / finish /
 * price controls. Options are derived from the catalogue via deriveFilterOptions
 * (FEAT-002); changes are written to store.filters with setFilters, which makes
 * the Rail re-run filterProducts, slide non-matching hands off and close gaps,
 * and emit rail:filter.
 */

import { useMemo } from 'react';
import { deriveFilterOptions } from '../data/filter';
import { products } from '../data/products';
import type { Finish, NailShape } from '../data/types';
import { useStore } from '../store/store';

const ACCENT = '#9be36d';
const PAPER = '#c9a87c';

/** Toggle a value in/out of a string-like array filter axis. */
function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

const panelStyle: React.CSSProperties = {
  position: 'fixed',
  top: 12,
  left: 12,
  pointerEvents: 'auto',
  background: 'rgba(11,13,16,0.82)',
  color: '#e7e9ec',
  border: `1px solid ${PAPER}`,
  borderRadius: 6,
  padding: '10px 12px',
  font: "12px/1.4 'Courier New', monospace",
  maxWidth: 220,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

function chipStyle(active: boolean): React.CSSProperties {
  return {
    cursor: 'pointer',
    padding: '2px 7px',
    marginRight: 4,
    marginBottom: 4,
    borderRadius: 10,
    border: `1px solid ${active ? ACCENT : '#555b60'}`,
    background: active ? ACCENT : 'transparent',
    color: active ? '#0b0d10' : '#cfd2d6',
    textTransform: 'capitalize',
    font: 'inherit',
  };
}

export default function FilterBar(): JSX.Element {
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);

  const options = useMemo(() => deriveFilterOptions(products), []);

  return (
    <aside style={panelStyle} aria-label="Filter the rail">
      <strong style={{ color: PAPER }}>Pick your poison</strong>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 2 }}>Shape</legend>
        {options.shapes.map((shape: NailShape) => (
          <button
            key={shape}
            type="button"
            aria-pressed={filters.shapes.includes(shape)}
            style={chipStyle(filters.shapes.includes(shape))}
            onClick={() => setFilters({ shapes: toggle(filters.shapes, shape) })}
          >
            {shape}
          </button>
        ))}
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 2 }}>Colour</legend>
        {options.colourFamilies.map((family: string) => (
          <button
            key={family}
            type="button"
            aria-pressed={filters.colourFamilies.includes(family)}
            style={chipStyle(filters.colourFamilies.includes(family))}
            onClick={() => setFilters({ colourFamilies: toggle(filters.colourFamilies, family) })}
          >
            {family}
          </button>
        ))}
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 2 }}>Finish</legend>
        {options.finishes.map((finish: Finish) => (
          <button
            key={finish}
            type="button"
            aria-pressed={filters.finishes.includes(finish)}
            style={chipStyle(filters.finishes.includes(finish))}
            onClick={() => setFilters({ finishes: toggle(filters.finishes, finish) })}
          >
            {finish}
          </button>
        ))}
      </fieldset>

      <label style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span>
          Max price: ${filters.price[1]}
        </span>
        <input
          type="range"
          min={options.price[0]}
          max={options.price[1]}
          value={filters.price[1]}
          onChange={(e) =>
            setFilters({ price: [options.price[0], Number(e.currentTarget.value)] })
          }
          style={{ accentColor: ACCENT }}
        />
      </label>
    </aside>
  );
}
