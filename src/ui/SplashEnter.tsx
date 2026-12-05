/**
 * SplashEnter (task 13.1): the real cold-room splash. It shows the HANGNAIL
 * title in a distressed serif, a single flickering warm sodium bulb (the only
 * warm light, per style.md), a finger-drumming loader whose fill tracks the
 * REAL asset load progress (drei's useProgress, which reports the GLB +
 * textures loading behind the Suspense boundary in Scene), and an "Enter if you
 * dare" button.
 *
 * The Enter click is the first user gesture, so it is the only place audio may
 * be unlocked (Tone.start()). unlock() is fire-and-forget and silently disables
 * sound on failure, so entering the shop never blocks on audio. After that the
 * view flips to 'rail', which is framed (FEAT-001) so the lit row of hanging
 * hands is visible.
 *
 * The whole splash is a plain DOM overlay OUTSIDE the Canvas, keyboard reachable
 * with a visible accent-green focus ring.
 */

import { useProgress } from '@react-three/drei';
import { audioDirector } from '../audio/AudioDirector';
import { useStore } from '../store/store';
import { motion } from '../transitions/timings';

const ACCENT = '#9be36d';
const BULB = '#ffcf8a';
const TEXT = '#e7e9ec';
const INK = '#0b0d10';

/** The four drumming fingers, thumb aside, index -> pinky. */
const DRUM_FINGERS = [0, 1, 2, 3];

export default function SplashEnter(): JSX.Element | null {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const setSettings = useStore((s) => s.setSettings);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);
  // drei surfaces real loader progress (0..100) + a settled `active` flag for
  // whatever is suspended behind Scene's <Suspense> (the hand GLB + textures).
  const { progress, active } = useProgress();

  if (view !== 'splash') return null;

  const pct = Math.round(progress);
  const ready = !active && pct >= 100;

  const enter = (): void => {
    // unlock() never throws; on audio failure it sets hasFailed. Reflect that
    // in the store so the SoundControls toggle shows "off" (design.md: audio
    // failure silently disables sound). Entering the shop never waits on audio.
    void audioDirector.unlock().then(() => {
      if (audioDirector.hasFailed) setSettings({ sound: false });
    });
    setView('rail');
  };

  // Reduced motion stills the flicker and the drumming; the loader still fills.
  const animate = motion(1, { reduceMotion }) === 1;

  return (
    <div
      data-overlay
      role="dialog"
      aria-label="Enter Hangnail"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 22,
        background: 'radial-gradient(ellipse at 50% 32%, #151a1f 0%, #0b0d10 70%)',
        color: TEXT,
      }}
    >
      <style>{css}</style>

      <div
        aria-hidden
        className={animate ? 'hangnail-bulb hangnail-bulb--flicker' : 'hangnail-bulb'}
      />

      <h1
        style={{
          margin: 0,
          font: "700 clamp(52px, 12vw, 128px)/0.9 Georgia, 'Times New Roman', serif",
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: TEXT,
          textShadow: `0 0 24px rgba(255,207,138,0.35), 0 2px 0 ${INK}`,
          filter: 'contrast(1.15)',
        }}
      >
        Hangnail
      </h1>

      <div
        aria-hidden
        className={animate && !ready ? 'hangnail-drum hangnail-drum--active' : 'hangnail-drum'}
        style={{ display: 'flex', gap: 6, height: 26 }}
      >
        {DRUM_FINGERS.map((finger) => (
          <span
            key={finger}
            className="hangnail-drum__finger"
            style={{ animationDelay: `${finger * 0.12}s` }}
          />
        ))}
      </div>

      <div style={{ width: 'min(70vw, 320px)' }}>
        <div
          role="progressbar"
          aria-label="Loading the cold room"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          style={{
            height: 6,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.12)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: BULB,
              transition: 'width 0.25s ease-out',
            }}
          />
        </div>
        <p
          aria-live="polite"
          style={{
            margin: '8px 0 0',
            textAlign: 'center',
            font: "12px/1.4 'Courier New', monospace",
            color: ready ? ACCENT : TEXT,
            opacity: 0.85,
          }}
        >
          {ready ? 'The hands are ready.' : `Chilling the hands… ${pct}%`}
        </p>
      </div>

      <button
        type="button"
        onClick={enter}
        className="hangnail-enter"
        style={{
          cursor: 'pointer',
          marginTop: 4,
          padding: '12px 28px',
          borderRadius: 8,
          border: `2px solid ${ACCENT}`,
          background: 'rgba(155,227,109,0.12)',
          color: ACCENT,
          font: "700 18px/1 Georgia, 'Times New Roman', serif",
          letterSpacing: '0.04em',
        }}
      >
        Enter if you dare
      </button>
    </div>
  );
}

const css = `
  .hangnail-bulb {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 40%, #fff3d6 0%, ${BULB} 45%, #a8702a 100%);
    box-shadow: 0 0 60px 18px rgba(255,207,138,0.45);
  }
  .hangnail-bulb--flicker {
    animation: hangnail-flicker 3.2s infinite steps(1, end);
  }
  @keyframes hangnail-flicker {
    0%, 100% { opacity: 1; box-shadow: 0 0 60px 18px rgba(255,207,138,0.45); }
    6% { opacity: 0.4; box-shadow: 0 0 20px 6px rgba(255,207,138,0.2); }
    8% { opacity: 1; box-shadow: 0 0 60px 18px rgba(255,207,138,0.45); }
    42% { opacity: 1; }
    44% { opacity: 0.55; box-shadow: 0 0 28px 8px rgba(255,207,138,0.25); }
    46% { opacity: 1; box-shadow: 0 0 60px 18px rgba(255,207,138,0.45); }
    78% { opacity: 1; }
    80% { opacity: 0.3; box-shadow: 0 0 16px 4px rgba(255,207,138,0.18); }
    83% { opacity: 1; box-shadow: 0 0 60px 18px rgba(255,207,138,0.45); }
  }
  .hangnail-drum__finger {
    width: 12px;
    height: 26px;
    border-radius: 6px 6px 3px 3px;
    background: linear-gradient(#b9bcbf, #8e9195);
    transform-origin: bottom center;
  }
  .hangnail-drum--active .hangnail-drum__finger {
    animation: hangnail-tap 0.6s infinite ease-in-out;
  }
  @keyframes hangnail-tap {
    0%, 100% { transform: translateY(0) rotate(0); }
    40% { transform: translateY(-8px) rotate(-6deg); }
    55% { transform: translateY(0) rotate(0); }
  }
  .hangnail-enter:focus-visible {
    outline: 2px solid ${ACCENT};
    outline-offset: 3px;
  }
  .hangnail-enter:hover {
    background: rgba(155,227,109,0.22);
  }
`;
