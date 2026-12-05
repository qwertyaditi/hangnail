/**
 * ScareStage (tasks 11.3-11.5): the IN-CANVAS half of a scare. The GhostDirector
 * decides WHEN and WHICH variant; this component, mounted inside Scene.tsx's
 * Canvas, actually renders and animates the Ghost for the three 3D variants:
 *
 *   - rush:       ghost flies out of the fog straight at the camera, a 0.3s
 *                 camera shake (via motion({kind:'shake'}) so reduced motion
 *                 disables it) and a chromatic-aberration spike (store.scareFx).
 *   - peek:       ghost slides half-out from behind a random hanging hand,
 *                 lingering until hovered-away or 4s elapse.
 *   - reflection: a faint ghost in the slab's reflection, fading as the user
 *                 rotates (store.isDragging).
 *
 * The `bag` variant is pure HTML and lives in BagScare.tsx (outside the Canvas).
 *
 * The active scare is passed in as a small immutable descriptor; `onDone` is
 * called when the variant's timeline finishes so the director can clear it.
 */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Vector3 } from 'three';
import { emit, on } from '../app/event-bus';
import { useStore } from '../store/store';
import {
  SCARE_FX_PEAK,
  SCARE_PEEK,
  SCARE_REFLECTION,
  SCARE_RUSH,
  SCARE_SHAKE,
  motion,
} from '../transitions/timings';
import Ghost from './Ghost';
import type { ScareVariant } from './scheduler';

/** The variants ScareStage renders in 3D (bag is HTML, handled elsewhere). */
export type CanvasScareVariant = Exclude<ScareVariant, 'bag'>;

export interface ActiveScare {
  variant: CanvasScareVariant;
  /** performance.now() when the scare started. */
  startedAt: number;
  /** World X of the hand the peek ghost hides behind (rail only). */
  peekX?: number;
}

/**
 * The in-Canvas scare renderer. It listens on the event bus for the
 * GhostDirector's `scare:stage` signal (the director lives in the DOM overlay,
 * outside the Canvas) and animates the active 3D variant. `onDone` is emitted
 * back as a `scare:stage` clear so the director can stop/reschedule.
 */
export default function ScareStage(): JSX.Element | null {
  const camera = useThree((s) => s.camera);
  const setScareFx = useStore((s) => s.setScareFx);
  const isDragging = useStore((s) => s.isDragging);
  const reduceMotion = useStore((s) => s.settings.reduceMotion);

  const [active, setActive] = useState<ActiveScare | null>(null);

  // rush starts deep in the fog and rushes to just in front of the camera.
  const rushStart = useMemo(() => new Vector3(0, 1.6, -5), []);
  const rushEnd = useMemo(() => new Vector3(0, 1.55, 2.6), []);

  useEffect(() => {
    return on('scare:stage', (e) => {
      if (e.variant === null) {
        setActive(null);
      } else {
        setActive({ variant: e.variant, startedAt: e.startedAt, peekX: e.peekX });
      }
    });
  }, []);

  const onDone = (): void => {
    setActive(null);
    emit({ type: 'scare:stage', variant: null, startedAt: 0 });
  };

  const fade = useRef(0);
  const pos = useRef(new Vector3());
  // Captured once per scare so camera shake restores the exact rest position.
  const camRest = useRef(new Vector3());
  const doneFired = useRef(false);
  // Latches once the user starts rotating during a reflection scare.
  const rotatedAway = useRef(false);

  const duration = useMemo(() => {
    if (!active) return 0;
    switch (active.variant) {
      case 'rush':
        return SCARE_RUSH;
      case 'peek':
        return SCARE_PEEK;
      case 'reflection':
        return SCARE_REFLECTION;
      default:
        return SCARE_RUSH;
    }
  }, [active]);

  // Reset per-scare latches and remember the camera's rest position.
  useEffect(() => {
    if (!active) return;
    doneFired.current = false;
    rotatedAway.current = false;
    fade.current = 0;
    camRest.current.copy(camera.position);
  }, [active, camera]);

  // Always reset scareFx when the scare clears, even if it ended early.
  useEffect(() => {
    if (!active) setScareFx(0);
  }, [active, setScareFx]);

  useFrame(() => {
    if (!active) return;
    const t = (performance.now() - active.startedAt) / 1000;
    const p = Math.min(t / duration, 1);

    if (active.variant === 'rush') {
      // Ease-out rush toward the camera; quick appear, hold, then vanish.
      const eased = 1 - Math.pow(1 - p, 3);
      pos.current.lerpVectors(rushStart, rushEnd, eased);
      fade.current = p < 0.8 ? Math.min(1, p * 4) : Math.max(0, (1 - p) / 0.2);

      // Chromatic-aberration spike: fast rise, hold at peak, ease out.
      const fxPeakFrac = SCARE_FX_PEAK / SCARE_RUSH;
      const fx = p < fxPeakFrac ? Math.min(1, p / 0.15) : Math.max(0, (1 - p) / (1 - fxPeakFrac));
      setScareFx(fx);

      // 0.3s camera shake (disabled under reduced motion by motion()).
      const shakeDur = motion(SCARE_SHAKE, { reduceMotion, kind: 'shake' });
      if (shakeDur > 0 && t < shakeDur) {
        const decay = 1 - t / shakeDur;
        const amp = 0.06 * decay;
        camera.position.set(
          camRest.current.x + (Math.random() - 0.5) * amp * 2,
          camRest.current.y + (Math.random() - 0.5) * amp * 2,
          camRest.current.z,
        );
      } else {
        camera.position.copy(camRest.current);
      }
    } else if (active.variant === 'peek') {
      // Slide half-out from behind the hand, hold, then whisper away at 4s.
      const slideIn = Math.min(1, p * 8);
      fade.current = p < 0.92 ? slideIn : Math.max(0, (1 - p) / 0.08);
      const x = active.peekX ?? 0;
      pos.current.set(x - 0.55, 1.4, -0.3);
    } else if (active.variant === 'reflection') {
      // Faint ghost in the slab reflection; fades out as the user rotates.
      if (isDragging) rotatedAway.current = true;
      // reflection is faint (0.6x) and already low; it fades as you rotate.
      const base = (p < 0.9 ? Math.min(0.5, p * 2) : Math.max(0, (1 - p) / 0.1) * 0.5) * 0.6;
      fade.current = rotatedAway.current ? Math.max(0, fade.current - 0.08) : base;
      pos.current.set(0.2, 1.3, -1.4);
    }

    if (p >= 1 && !doneFired.current) {
      doneFired.current = true;
      if (active.variant === 'rush') camera.position.copy(camRest.current);
      onDone();
    }
  });

  if (!active) return null;

  return (
    <Ghost
      positionRef={pos.current}
      getFade={() => fade.current}
      scale={active.variant === 'rush' ? 2.2 : active.variant === 'reflection' ? 1.0 : 1.3}
    />
  );
}
