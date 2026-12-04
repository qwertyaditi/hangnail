/**
 * A deliberately minimal splash affordance. The full splash screen is task 13;
 * this only exists so the default 'splash' view can reach the 'rail' view and
 * the select -> reach flow is reachable. A single "Enter" button flips the view.
 */

import { useStore } from '../store/store';

const ACCENT = '#9be36d';

export default function SplashEnter(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);

  if (view !== 'splash') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        background: 'rgba(11,13,16,0.55)',
        font: "16px/1.4 'Courier New', monospace",
        color: '#e7e9ec',
      }}
    >
      <div style={{ fontSize: 40, letterSpacing: 2 }}>HANGNAIL</div>
      <button
        type="button"
        onClick={() => setView('rail')}
        style={{
          cursor: 'pointer',
          padding: '10px 22px',
          borderRadius: 6,
          border: `1px solid ${ACCENT}`,
          background: 'rgba(11,13,16,0.85)',
          color: ACCENT,
          font: 'inherit',
        }}
      >
        Enter the shop
      </button>
    </div>
  );
}
