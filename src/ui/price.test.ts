import { describe, expect, it } from 'vitest';
import type { Customisation, Product } from '../data/types';
import {
  ACCENT_FEE,
  LENGTH_SURCHARGE_MAX,
  accentCount,
  customisedPrice,
  lengthSurcharge,
} from './price';

const PRODUCT: Product = {
  id: 'test',
  name: 'Test',
  price: 20,
  defaultShape: 'square',
  defaultLength: 0.4,
  finish: 'matte',
  colourFamily: 'grey',
  nails: {
    thumb: { colour: '#fff' },
    index: { colour: '#fff' },
    middle: { colour: '#fff' },
    ring: { colour: '#fff' },
    pinky: { colour: '#fff' },
  },
  palette: ['#aaa', '#bbb'],
  tagline: 'test',
};

function custom(patch: Partial<Customisation>): Customisation {
  return { skinTone: '#b9bcbf', shape: 'square', length: 0.4, accents: {}, ...patch };
}

describe('lengthSurcharge', () => {
  it('is zero at or below the default length', () => {
    expect(lengthSurcharge(PRODUCT, 0.4)).toBe(0);
    expect(lengthSurcharge(PRODUCT, 0.1)).toBe(0);
  });

  it('is the full surcharge at maximum length', () => {
    expect(lengthSurcharge(PRODUCT, 1)).toBeCloseTo(LENGTH_SURCHARGE_MAX);
  });

  it('scales between default and max', () => {
    const half = lengthSurcharge(PRODUCT, 0.4 + (1 - 0.4) / 2);
    expect(half).toBeCloseTo(LENGTH_SURCHARGE_MAX / 2);
  });
});

describe('accentCount', () => {
  it('counts only painted accents', () => {
    expect(accentCount(custom({}))).toBe(0);
    expect(accentCount(custom({ accents: { index: '#aaa', ring: '#bbb' } }))).toBe(2);
  });
});

describe('customisedPrice', () => {
  it('equals the base price for a default set', () => {
    expect(customisedPrice(PRODUCT, custom({}))).toBe(20);
  });

  it('adds length surcharge and accent fees, rounded', () => {
    const price = customisedPrice(PRODUCT, custom({ length: 1, accents: { index: '#aaa' } }));
    expect(price).toBe(Math.round(20 + LENGTH_SURCHARGE_MAX + ACCENT_FEE));
  });

  it('rises when a customisation changes it', () => {
    const base = customisedPrice(PRODUCT, custom({}));
    const longer = customisedPrice(PRODUCT, custom({ length: 1 }));
    expect(longer).toBeGreaterThan(base);
  });
});
