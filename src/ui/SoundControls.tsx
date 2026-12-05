/**
 * SoundControls (task 10.7): the always-visible top-right sound toggle and
 * volume slider. It reads and writes store.settings.sound / store.settings.volume
 * (already persisted to localStorage), so the AudioDirectorMount effect mirrors
 * the same values onto the Tone master - toggling mutes/unmutes and the slider
 * scales the master gain.
 *
 * Keyboard reachable with an accent-green (#9be36d) focus ring; the label text
 * is #e7e9ec on a near-black panel for >= 4.5:1 contrast.
 */

import { useState } from 'react';
import { audioDirector } from '../audio/AudioDirector';
import type { ScaresSetting } from '../data/types';
import { useStore } from '../store/store';

const ACCENT = '#9be36d';
const TEXT = '#e7e9ec';

const SCARE_OPTIONS: ScaresSetting[] = ['on', 'gentle', 'off'];
const SCARE_LABEL: Record<ScaresSetting, string> = {
  on: 'On',
  gentle: 'Gentle',
  off: 'Off',
};

export default function SoundControls(): JSX.Element {
  const sound = useStore((s) => s.settings.sound);
  const volume = useStore((s) => s.settings.volume);
  const scares = useStore((s) => s.settings.scares);
  const setSettings = useStore((s) => s.setSettings);

  const [soundFocused, setSoundFocused] = useState(false);
  const [volFocused, setVolFocused] = useState(false);
  const [scaresFocused, setScaresFocused] = useState(false);

  // When audio init has failed (AudioDirector.unlock() threw, e.g. no
  // AudioContext), the graph can never produce sound. The toggle must reflect
  // that honestly: force OFF and disable it rather than re-labelling to "on"
  // over a silent graph (tasks 10.7 / 13.4, review finding 3).
  const audioFailed = audioDirector.hasFailed;
  const effectiveSound = sound && !audioFailed;

  const focusRing = (on: boolean): string => (on ? `2px solid ${ACCENT}` : 'none');

  const toggleSound = (): void => {
    // A failed audio graph stays visibly off and cannot be toggled on.
    if (audioFailed) {
      if (sound) setSettings({ sound: false });
      return;
    }
    setSettings({ sound: !sound });
  };

  return (
    <div
      role="group"
      aria-label="Sound"
      style={{
        position: 'fixed',
        top: 12,
        right: 12,
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '6px 10px',
        borderRadius: 6,
        border: `1px solid ${ACCENT}`,
        background: 'rgba(11,13,16,0.9)',
        font: "12px/1.3 'Courier New', monospace",
        color: TEXT,
        pointerEvents: 'auto',
      }}
    >
      <button
        type="button"
        aria-pressed={effectiveSound}
        aria-disabled={audioFailed}
        aria-label={
          audioFailed
            ? 'Sound unavailable: audio failed to start'
            : effectiveSound
              ? 'Mute sound'
              : 'Unmute sound'
        }
        title={audioFailed ? 'Audio failed to start' : undefined}
        onClick={toggleSound}
        onFocus={() => setSoundFocused(true)}
        onBlur={() => setSoundFocused(false)}
        style={{
          cursor: audioFailed ? 'not-allowed' : 'pointer',
          padding: '4px 10px',
          borderRadius: 4,
          border: `1px solid ${ACCENT}`,
          background: effectiveSound ? 'rgba(155,227,109,0.18)' : 'transparent',
          color: effectiveSound ? ACCENT : TEXT,
          opacity: audioFailed ? 0.6 : 1,
          font: 'inherit',
          outline: focusRing(soundFocused),
          outlineOffset: 1,
        }}
      >
        {audioFailed ? 'Sound off' : effectiveSound ? 'Sound on' : 'Sound off'}
      </button>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>Vol</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          aria-label="Volume"
          onChange={(e) => setSettings({ volume: Number(e.target.value) })}
          onFocus={() => setVolFocused(true)}
          onBlur={() => setVolFocused(false)}
          style={{
            width: 90,
            accentColor: ACCENT,
            outline: focusRing(volFocused),
            outlineOffset: 2,
            cursor: 'pointer',
          }}
        />
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>Scares</span>
        <select
          value={scares}
          aria-label="Scares"
          onChange={(e) => setSettings({ scares: e.target.value as ScaresSetting })}
          onFocus={() => setScaresFocused(true)}
          onBlur={() => setScaresFocused(false)}
          style={{
            font: 'inherit',
            color: TEXT,
            background: 'rgba(11,13,16,0.9)',
            border: `1px solid ${ACCENT}`,
            borderRadius: 4,
            padding: '3px 4px',
            outline: focusRing(scaresFocused),
            outlineOffset: 1,
            cursor: 'pointer',
          }}
        >
          {SCARE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {SCARE_LABEL[option]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
