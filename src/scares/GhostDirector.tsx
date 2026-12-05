/**
 * GhostDirector (task 11, controller): mounted ONCE in the app shell. It owns
 * the real timer loop, reads the store for the canScare guard, chooses variants
 * by weighted random, and:
 *   - for the 3D variants (rush/peek/reflection), emits `scare:stage` so the
 *     in-Canvas ScareStage renders the Ghost,
 *   - for `bag`, flips local state so the DOM BagScare overlay pops,
 *   - emits `scare:fire` / `scare:peek` (the AudioDirector maps these to the
 *     ghost_boo / ghost_whisper one-shots and ducks the music), and
 *   - occasionally (~30%, ALWAYS in demo mode) drops a BOO10 discount tag.
 *
 * ?demo=1 (user requirement): parsed ONCE at mount. In demo mode the scheduler
 * fires 20s after entering the shop, then every 40s, and every demo scare drops
 * the discount tag (see scheduler.ts for the two relaxed guards).
 *
 * All DOM/event side effects live in effects, so importing this module is inert
 * in tests (jsdom has no WebGL/WebAudio).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { emit } from '../app/event-bus';
import { useStore } from '../store/store';
import { prefersReducedMotionOS } from '../transitions/timings';
import BagScare from './BagScare';
import DiscountTag from './DiscountTag';
import {
  RETRY_MS,
  guardFor,
  nextAttemptDelayMs,
  pickVariant,
  readDemoFlag,
  shouldDropDiscount,
  type ScareGuardState,
  type ScareVariant,
} from './scheduler';

/** The randomised X of a rail hook the peek ghost can hide behind. */
const PEEK_XS = [-1.4, 0, 1.4];

/**
 * The effective scares setting for variant choice. Under reduced motion (the
 * in-app toggle OR the OS media query) a user left on 'on' is downgraded to
 * 'gentle' - peek/reflection only, no camera shake (task 11.8 default). 'off'
 * never produces a scare (canScare already blocks it); 'gentle' stays gentle.
 */
function effectiveScares(): ScareGuardState['settings']['scares'] {
  const s = useStore.getState();
  if (s.settings.scares === 'on' && (s.settings.reduceMotion || prefersReducedMotionOS())) {
    return 'gentle';
  }
  return s.settings.scares;
}

/** Read the guard slice out of the live store. */
function guardState(): ScareGuardState {
  const s = useStore.getState();
  return {
    settings: { scares: s.settings.scares },
    view: s.view,
    transitioning: s.transitioning,
    isDragging: s.isDragging,
    lastInteractionAt: s.lastInteractionAt,
    scaresThisSession: s.scaresThisSession,
  };
}

export default function GhostDirector(): JSX.Element {
  // Parse ?demo=1 once.
  const demo = useRef(readDemoFlag()).current;

  const [bagActive, setBagActive] = useState(false);
  const [discountKey, setDiscountKey] = useState(0);
  const [discountVisible, setDiscountVisible] = useState(false);

  const firedRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const easterEggFiredRef = useRef(false);

  const incrementScares = useStore((s) => s.incrementScares);

  /** Run one scare of the given variant: raise FX, emit audio, maybe discount. */
  const runScare = useCallback(
    (variant: ScareVariant): void => {
      incrementScares();

      if (variant === 'bag') {
        setBagActive(true);
        emit({ type: 'scare:fire', variant: 'bag' });
        window.setTimeout(() => setBagActive(false), 1000);
      } else if (variant === 'peek') {
        const peekX = PEEK_XS[Math.floor(Math.random() * PEEK_XS.length)];
        emit({ type: 'scare:stage', variant: 'peek', startedAt: performance.now(), peekX });
        emit({ type: 'scare:peek' });
      } else {
        // rush or reflection: render in the Canvas + fire the boo (ducks music).
        emit({ type: 'scare:stage', variant, startedAt: performance.now() });
        emit({ type: 'scare:fire', variant });
      }

      // Discount drop: ~30% normally, ALWAYS in demo mode.
      if (shouldDropDiscount(demo)) {
        setDiscountKey((k) => k + 1);
        setDiscountVisible(true);
      }
    },
    [demo, incrementScares],
  );

  /** The self-rescheduling attempt loop (mirrors scheduler.test.ts's driver). */
  const schedule = useCallback(
    (delayMs: number): void => {
      timerRef.current = window.setTimeout(() => {
        const now = Date.now();
        const state = guardState();
        if (guardFor(demo, state, now)) {
          const variant = pickVariant(state.view, effectiveScares(), useStore.getState().cart.length);
          if (variant) {
            firedRef.current += 1;
            runScare(variant);
          }
          schedule(nextAttemptDelayMs(firedRef.current, demo));
        } else {
          // Blocked: retry every 3s until canScare passes (design.md).
          schedule(RETRY_MS);
        }
      }, delayMs);
    },
    [demo, runScare],
  );

  // Start the loop once the shop is entered (view leaves 'splash'); restart the
  // clock relative to that entry so "45s after entering" (or 20s in demo) holds.
  useEffect(() => {
    let started = false;
    const begin = (): void => {
      if (started) return;
      started = true;
      schedule(nextAttemptDelayMs(firedRef.current, demo));
    };

    if (useStore.getState().view !== 'splash') begin();
    const unsub = useStore.subscribe((s, prev) => {
      if (prev.view === 'splash' && s.view !== 'splash') begin();
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [demo, schedule]);

  // Hidden-ghost easter egg (task 11.9): the easter-egg hook (HangingHand)
  // dispatches a DOM custom event when its tiny hidden ghost is clicked; firing
  // a rush is gated to once per session here. It runs through the same runScare,
  // so in ?demo=1 it also drops a BOO10 tag via shouldDropDiscount(demo). That
  // is intended: demo mode always drops the tag (user requirement), and the
  // easter egg is a deliberate, once-per-session player action, not the
  // scheduler cadence (review finding 5: harmless, left as-is).
  useEffect(() => {
    const handler = (): void => {
      if (easterEggFiredRef.current) return;
      easterEggFiredRef.current = true;
      runScare('rush');
    };
    window.addEventListener('hangnail:easter-egg', handler);
    return () => window.removeEventListener('hangnail:easter-egg', handler);
  }, [runScare]);

  return (
    <>
      {bagActive ? <BagScare /> : null}
      {discountVisible ? (
        <DiscountTag key={discountKey} onDismiss={() => setDiscountVisible(false)} />
      ) : null}
    </>
  );
}
