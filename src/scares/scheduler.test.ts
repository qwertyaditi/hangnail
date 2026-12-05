import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEMO_FIRST_ATTEMPT_MS,
  DEMO_GAP_MS,
  DISCOUNT_CHANCE,
  FIRST_ATTEMPT_MS,
  MAX_GAP_MS,
  MAX_SCARES_PER_SESSION,
  MIN_GAP_MS,
  RETRY_MS,
  canScare,
  canScareDemo,
  eligibleVariants,
  guardFor,
  nextAttemptDelayMs,
  pickVariant,
  readDemoFlag,
  shouldDropDiscount,
  type ScareGuardState,
} from './scheduler';

/** A guard state that passes every canScare() check at a given `now`. */
function okState(now: number, overrides: Partial<ScareGuardState> = {}): ScareGuardState {
  return {
    settings: { scares: 'on' },
    view: 'rail',
    transitioning: false,
    isDragging: false,
    // idle well past the 10s guard
    lastInteractionAt: now - 20_000,
    scaresThisSession: 0,
    ...overrides,
  };
}

/**
 * A minimal re-implementation of the GhostDirector's self-rescheduling timer
 * loop built ONLY from the pure scheduler functions, so the test exercises the
 * real scheduling maths under fake timers without a Canvas or the store.
 *
 * It fires at most one scare per attempt; when the guard fails it retries every
 * RETRY_MS; the next attempt gap comes from nextAttemptDelayMs(firedCount).
 */
function makeLoop(opts: {
  demo: boolean;
  getState: () => ScareGuardState;
  rng?: () => number;
  onFire: () => void;
}) {
  const rng = opts.rng ?? (() => 0.5);
  let fired = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (delay: number): void => {
    timer = setTimeout(attempt, delay);
  };

  const attempt = (): void => {
    const now = Date.now();
    if (guardFor(opts.demo, opts.getState(), now)) {
      fired += 1;
      opts.onFire();
      // Stop at the session cap in normal mode (mirrors the director).
      if (!opts.demo && fired >= MAX_SCARES_PER_SESSION) return;
      schedule(nextAttemptDelayMs(fired, opts.demo, rng));
    } else {
      schedule(RETRY_MS);
    }
  };

  return {
    start(): void {
      schedule(nextAttemptDelayMs(fired, opts.demo, rng));
    },
    stop(): void {
      if (timer) clearTimeout(timer);
    },
    get fired(): number {
      return fired;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('canScare (design.md guard)', () => {
  it('passes when every condition is met', () => {
    expect(canScare(okState(60_000), 60_000)).toBe(true);
  });

  it('is false when scares are off', () => {
    expect(canScare(okState(60_000, { settings: { scares: 'off' } }), 60_000)).toBe(false);
  });

  it('is false on splash and checkout', () => {
    expect(canScare(okState(60_000, { view: 'splash' }), 60_000)).toBe(false);
    expect(canScare(okState(60_000, { view: 'checkout' }), 60_000)).toBe(false);
  });

  it('is false while transitioning or dragging', () => {
    expect(canScare(okState(60_000, { transitioning: true }), 60_000)).toBe(false);
    expect(canScare(okState(60_000, { isDragging: true }), 60_000)).toBe(false);
  });

  it('is false until the user has been idle > 10s', () => {
    const s = okState(60_000, { lastInteractionAt: 55_000 });
    expect(canScare(s, 60_000)).toBe(false); // only 5s idle
    expect(canScare(s, 66_000)).toBe(true); // now 11s idle
  });

  it('is false once the session cap is reached', () => {
    expect(canScare(okState(60_000, { scaresThisSession: MAX_SCARES_PER_SESSION }), 60_000)).toBe(
      false,
    );
  });
});

describe('nextAttemptDelayMs', () => {
  it('normal: first attempt at 45s, then random(60,150)s', () => {
    expect(nextAttemptDelayMs(0, false)).toBe(FIRST_ATTEMPT_MS);
    expect(nextAttemptDelayMs(1, false, () => 0)).toBe(MIN_GAP_MS);
    expect(nextAttemptDelayMs(1, false, () => 1)).toBe(MAX_GAP_MS);
    expect(nextAttemptDelayMs(3, false, () => 0.5)).toBe((MIN_GAP_MS + MAX_GAP_MS) / 2);
  });

  it('demo: first at 20s, then every 40s regardless of rng', () => {
    expect(nextAttemptDelayMs(0, true, () => 0.99)).toBe(DEMO_FIRST_ATTEMPT_MS);
    expect(nextAttemptDelayMs(1, true, () => 0.0)).toBe(DEMO_GAP_MS);
    expect(nextAttemptDelayMs(9, true, () => 0.0)).toBe(DEMO_GAP_MS);
  });
});

describe('normal schedule under fake timers', () => {
  it('fires no scare before 45s', () => {
    const loop = makeLoop({ demo: false, getState: () => okState(Date.now()), onFire: () => {} });
    loop.start();
    vi.advanceTimersByTime(FIRST_ATTEMPT_MS - 1);
    expect(loop.fired).toBe(0);
    vi.advanceTimersByTime(1);
    expect(loop.fired).toBe(1);
    loop.stop();
  });

  it('retries every 3s while canScare is blocked, then fires once unblocked', () => {
    let blocked = true;
    const loop = makeLoop({
      demo: false,
      getState: () =>
        okState(Date.now(), blocked ? { transitioning: true } : {}),
      onFire: () => {},
    });
    loop.start();
    // Reach the first attempt at 45s - blocked, so no fire.
    vi.advanceTimersByTime(FIRST_ATTEMPT_MS);
    expect(loop.fired).toBe(0);
    // Still blocked across several 3s retries.
    vi.advanceTimersByTime(RETRY_MS * 3);
    expect(loop.fired).toBe(0);
    // Unblock, then the next retry (within 3s) fires.
    blocked = false;
    vi.advanceTimersByTime(RETRY_MS);
    expect(loop.fired).toBe(1);
    loop.stop();
  });

  it('stops after 5 scares in a session', () => {
    let count = 0;
    const loop = makeLoop({
      demo: false,
      rng: () => 0, // shortest legal gap (60s) so the run is bounded
      getState: () => okState(Date.now(), { scaresThisSession: count }),
      onFire: () => {
        count += 1;
      },
    });
    loop.start();
    // Run far past five full gaps.
    vi.advanceTimersByTime(FIRST_ATTEMPT_MS + MIN_GAP_MS * 20);
    expect(loop.fired).toBe(MAX_SCARES_PER_SESSION);
    loop.stop();
  });
});

describe('?demo=1 cadence under fake timers', () => {
  it('fires first at ~20s then every ~40s, ignoring the 5/session cap', () => {
    // In demo mode scaresThisSession keeps climbing but must not stop the loop.
    let count = 0;
    const loop = makeLoop({
      demo: true,
      getState: () => okState(Date.now(), { scaresThisSession: count }),
      onFire: () => {
        count += 1;
      },
    });
    loop.start();

    vi.advanceTimersByTime(DEMO_FIRST_ATTEMPT_MS - 1);
    expect(loop.fired).toBe(0);
    vi.advanceTimersByTime(1); // 20s
    expect(loop.fired).toBe(1);

    vi.advanceTimersByTime(DEMO_GAP_MS); // 60s
    expect(loop.fired).toBe(2);
    vi.advanceTimersByTime(DEMO_GAP_MS); // 100s
    expect(loop.fired).toBe(3);

    // Past where a 5/session cap would have stopped a normal run.
    vi.advanceTimersByTime(DEMO_GAP_MS * 4); // +160s
    expect(loop.fired).toBe(7);
    loop.stop();
  });

  it('canScareDemo keeps the other guards but drops the 5/session cap', () => {
    const now = 60_000;
    expect(canScareDemo(okState(now, { scaresThisSession: 99 }), now)).toBe(true);
    expect(canScareDemo(okState(now, { view: 'splash' }), now)).toBe(false);
    expect(canScareDemo(okState(now, { transitioning: true }), now)).toBe(false);
    expect(canScareDemo(okState(now, { settings: { scares: 'off' } }), now)).toBe(false);
  });
});

describe('shouldDropDiscount', () => {
  it('demo always drops the tag', () => {
    expect(shouldDropDiscount(true, () => 0.99)).toBe(true);
    expect(shouldDropDiscount(true, () => 0.0)).toBe(true);
  });

  it('normal drops ~30% of the time', () => {
    expect(shouldDropDiscount(false, () => DISCOUNT_CHANCE - 0.01)).toBe(true);
    expect(shouldDropDiscount(false, () => DISCOUNT_CHANCE + 0.01)).toBe(false);
  });
});

describe('eligibleVariants + pickVariant', () => {
  it('gentle allows only peek/reflection (no rush, no bag beyond cart rule)', () => {
    expect(eligibleVariants('rail', 'gentle', 0)).toEqual(['peek']);
    expect(eligibleVariants('slab', 'gentle', 0)).toEqual(['reflection']);
    expect(eligibleVariants('rail', 'gentle', 0)).not.toContain('rush');
  });

  it('on allows rush on rail/slab and bag only with a non-empty cart', () => {
    expect(eligibleVariants('rail', 'on', 0)).toEqual(['rush', 'peek']);
    expect(eligibleVariants('slab', 'on', 0)).toEqual(['rush', 'reflection']);
    expect(eligibleVariants('rail', 'on', 2)).toContain('bag');
  });

  it('pickVariant returns null when nothing is eligible', () => {
    expect(pickVariant('checkout', 'on', 0)).toBeNull();
    expect(pickVariant('splash', 'gentle', 0)).toBeNull();
  });

  it('pickVariant always returns an eligible variant', () => {
    for (let i = 0; i <= 10; i += 1) {
      const v = pickVariant('rail', 'on', 1, () => i / 10);
      expect(['rush', 'peek', 'bag']).toContain(v);
    }
  });
});

describe('readDemoFlag', () => {
  it('is true only for demo=1', () => {
    expect(readDemoFlag('?demo=1')).toBe(true);
    expect(readDemoFlag('?demo=0')).toBe(false);
    expect(readDemoFlag('?foo=bar')).toBe(false);
    expect(readDemoFlag('')).toBe(false);
  });
});
