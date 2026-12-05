/**
 * Toast (task 13.4): a small keyboard-dismissable notice anchored to the
 * bottom-centre of the viewport. Used for the asset-load-failure message
 * ("Something went missing from the cold room") with a Retry action, but kept
 * generic so other transient notices can reuse it.
 *
 * Accessibility: rendered with role="alert" so it is announced; Escape (or the
 * Dismiss button) closes it; the Retry and Dismiss controls show the
 * accent-green focus ring. Light text (#e7e9ec) on a near-black panel keeps the
 * contrast >= 4.5:1.
 */

import { useEffect } from 'react';

const ACCENT = '#9be36d';
const DANGER = '#e3463b';
const TEXT = '#e7e9ec';
const INK = '#0b0d10';

export interface ToastProps {
  message: string;
  /** Optional retry action; when present a "Retry" button is shown. */
  onRetry?: () => void;
  /** Dismiss the toast (Escape or the Dismiss button). */
  onDismiss: () => void;
  /** Retry button label; defaults to "Retry". */
  retryLabel?: string;
}

export default function Toast({
  message,
  onRetry,
  onDismiss,
  retryLabel = 'Retry',
}: ToastProps): JSX.Element {
  // Escape dismisses from anywhere, so the toast never traps the user.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 24,
        transform: 'translateX(-50%)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        maxWidth: 'min(92vw, 520px)',
        padding: '12px 16px',
        borderRadius: 8,
        border: `2px solid ${DANGER}`,
        background: 'rgba(11,13,16,0.97)',
        color: TEXT,
        font: "13px/1.4 'Courier New', monospace",
        boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
        pointerEvents: 'auto',
      }}
    >
      <style>{focusCss}</style>
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="hangnail-toast-btn"
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: `2px solid ${ACCENT}`,
            background: ACCENT,
            color: INK,
            font: "700 13px/1 'Courier New', monospace",
            cursor: 'pointer',
          }}
        >
          {retryLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="hangnail-toast-btn"
        style={{
          padding: '6px 10px',
          borderRadius: 6,
          border: `1px solid ${TEXT}`,
          background: 'transparent',
          color: TEXT,
          font: "13px/1 'Courier New', monospace",
          cursor: 'pointer',
        }}
      >
        Dismiss
      </button>
    </div>
  );
}

const focusCss = `.hangnail-toast-btn:focus-visible {
  outline: 2px solid ${ACCENT};
  outline-offset: 2px;
}`;
