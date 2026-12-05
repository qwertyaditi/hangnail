/**
 * NotFound (task 13.2): the 404 state. Hangnail is a single-view app rather than
 * a multi-route site, so "unknown path" means any pathname that is not the app
 * root. The shell checks this before mounting the shop; when it matches, we show
 * a crawling hand with a friendly return link back to the rail.
 *
 * It is a plain DOM overlay, keyboard reachable with a visible accent-green
 * focus ring. The return link navigates to the app root so the shop mounts.
 */

import { useStore } from '../store/store';
import CrawlingHand from './CrawlingHand';

const ACCENT = '#9be36d';
const TEXT = '#e7e9ec';

/**
 * True when the current pathname is a real "somewhere else" route. The app is
 * served from "/" (and Vite's dev base), so anything deeper than a single
 * trailing slash is treated as not found. Guarded for non-DOM/test use.
 */
export function isUnknownPath(pathname: string): boolean {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed !== '' && trimmed !== '/index.html';
}

export default function NotFound(): JSX.Element {
  const reduceMotion = useStore((s) => s.settings.reduceMotion);

  return (
    <main
      aria-label="Page not found"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        background: 'radial-gradient(ellipse at 50% 35%, #151a1f 0%, #0b0d10 72%)',
        color: TEXT,
        textAlign: 'center',
        padding: 24,
        boxSizing: 'border-box',
      }}
    >
      <CrawlingHand size={120} animate={!reduceMotion} />
      <h1
        style={{
          margin: 0,
          font: "700 72px/0.9 Georgia, 'Times New Roman', serif",
          letterSpacing: '0.06em',
        }}
      >
        404
      </h1>
      <p style={{ margin: 0, font: "15px/1.5 'Courier New', monospace", maxWidth: 420 }}>
        Nothing hangs here. A hand crawled off with this page.
      </p>
      <a
        href="/"
        className="hangnail-404-link"
        style={{
          padding: '10px 22px',
          borderRadius: 8,
          border: `2px solid ${ACCENT}`,
          background: 'rgba(155,227,109,0.12)',
          color: ACCENT,
          font: "700 15px/1 'Courier New', monospace",
          textDecoration: 'none',
        }}
      >
        Back to the rail
      </a>
      <style>{`.hangnail-404-link:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 3px; }
        .hangnail-404-link:hover { background: rgba(155,227,109,0.22); }`}</style>
    </main>
  );
}
