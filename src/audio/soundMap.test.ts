import { describe, expect, it } from 'vitest';
import {
  KNUCKLE_CRACKLE_VARIANTS,
  MIX_TABLE,
  SILENT_MIX,
  SOUND_MAP,
  crackleVariantFor,
  mixForView,
  randomDetuneCents,
  randomGainDb,
} from './soundMap';

describe('mixForView', () => {
  it('returns the design.md mix for the three audible views', () => {
    expect(mixForView('rail')).toEqual(MIX_TABLE.rail);
    expect(mixForView('slab')).toEqual(MIX_TABLE.slab);
    expect(mixForView('checkout')).toEqual(MIX_TABLE.checkout);
  });

  it('is silent for splash and any non-audible view', () => {
    expect(mixForView('splash')).toEqual(SILENT_MIX);
    expect(mixForView('compare')).toEqual(SILENT_MIX);
  });

  it('matches the exact dB targets from the design mix table', () => {
    expect(MIX_TABLE.rail).toEqual({ drone: 0, musicbox: -6, heartbeat: -Infinity, whisper: -10 });
    expect(MIX_TABLE.slab).toEqual({ drone: -3, musicbox: 0, heartbeat: -12, whisper: -14 });
    expect(MIX_TABLE.checkout).toEqual({
      drone: -6,
      musicbox: -4,
      heartbeat: -Infinity,
      whisper: -Infinity,
    });
  });
});

describe('crackleVariantFor', () => {
  it('is deterministic for a given step + finger', () => {
    expect(crackleVariantFor(2, 'index')).toBe(crackleVariantFor(2, 'index'));
  });

  it('only ever returns one of the three crackle variants', () => {
    for (let step = 0; step < 12; step += 1) {
      for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
        expect(KNUCKLE_CRACKLE_VARIANTS).toContain(crackleVariantFor(step, finger));
      }
    }
  });

  it('varies across consecutive steps for the same finger', () => {
    const variants = [0, 1, 2].map((step) => crackleVariantFor(step, 'middle'));
    expect(new Set(variants).size).toBe(3);
  });

  it('handles unknown fingers without throwing and stays in range', () => {
    expect(KNUCKLE_CRACKLE_VARIANTS).toContain(crackleVariantFor(5, 'elbow'));
  });
});

describe('SOUND_MAP', () => {
  it('maps the design.md events to one-shots', () => {
    expect(SOUND_MAP['hand:hover']).toBe('creak');
    expect(SOUND_MAP['rail:filter']).toBe('chain');
    expect(SOUND_MAP['motion:reach']).toBe('whoosh');
    expect(SOUND_MAP['idle:tap']).toBe('nail_tap');
    expect(SOUND_MAP['cart:wrap']).toEqual(['paper_rustle', 'twine']);
    expect(SOUND_MAP['checkout:seal']).toBe('wax_stamp');
    expect(SOUND_MAP['scare:fire']).toBe('ghost_boo');
    expect(SOUND_MAP['scare:peek']).toBe('ghost_whisper');
  });

  it('leaves walk:step out of the fixed map (variant chosen per step)', () => {
    expect(SOUND_MAP['walk:step']).toBeUndefined();
  });
});

describe('random variation', () => {
  it('keeps detune within +/-5% (~+/-85 cents)', () => {
    const maxCents = 1200 * Math.log2(1.05);
    expect(randomDetuneCents(() => 0)).toBeCloseTo(-maxCents, 5);
    expect(randomDetuneCents(() => 1)).toBeCloseTo(maxCents, 5);
    expect(randomDetuneCents(() => 0.5)).toBeCloseTo(0, 5);
  });

  it('keeps gain trim within +/-2 dB', () => {
    expect(randomGainDb(() => 0)).toBeCloseTo(-2, 5);
    expect(randomGainDb(() => 1)).toBeCloseTo(2, 5);
    expect(randomGainDb(() => 0.5)).toBeCloseTo(0, 5);
  });
});
