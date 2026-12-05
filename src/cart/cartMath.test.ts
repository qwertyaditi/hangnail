import { describe, expect, it } from 'vitest';
import type { CartLine, Customisation, Product } from '../data/types';
import { customisedPrice } from '../ui/price';
import {
  BOO10_CODE,
  cartCount,
  cartSubtotal,
  cartSummary,
  discountAmount,
  lineUnitPrice,
} from './cartMath';

const PRODUCT_A: Product = {
  id: 'a',
  name: 'Set A',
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
  tagline: 'a',
};

const PRODUCT_B: Product = { ...PRODUCT_A, id: 'b', name: 'Set B', price: 30 };

const CATALOGUE: Record<string, Product> = { a: PRODUCT_A, b: PRODUCT_B };
const getProduct = (id: string): Product | undefined => CATALOGUE[id];

function custom(patch: Partial<Customisation> = {}): Customisation {
  return { skinTone: '#b9bcbf', shape: 'square', length: 0.4, accents: {}, ...patch };
}

function line(productId: string, quantity: number, patch: Partial<Customisation> = {}): CartLine {
  const product = CATALOGUE[productId];
  const customisation = custom(patch);
  return { productId, quantity, customisation, unitPrice: customisedPrice(product, customisation) };
}

describe('lineUnitPrice', () => {
  it('uses the live customised price when the product is known', () => {
    const l = line('a', 1, { length: 1, accents: { index: '#aaa' } });
    expect(lineUnitPrice(l, PRODUCT_A)).toBe(customisedPrice(PRODUCT_A, l.customisation));
  });

  it('falls back to the frozen unitPrice when the product is gone', () => {
    const l = line('a', 1);
    expect(lineUnitPrice({ ...l, unitPrice: 99 }, undefined)).toBe(99);
  });
});

describe('cartSubtotal', () => {
  it('sums quantity times unit price across multiple lines', () => {
    const lines = [line('a', 2), line('b', 1)];
    // A default = 20, B default = 30 -> 20*2 + 30 = 70
    expect(cartSubtotal(lines, getProduct)).toBe(70);
  });

  it('respects per-line customisation in the unit price', () => {
    const lines = [line('a', 1, { length: 1, accents: { index: '#aaa' } })];
    const expected = customisedPrice(PRODUCT_A, lines[0].customisation);
    expect(cartSubtotal(lines, getProduct)).toBe(expected);
    expect(expected).toBeGreaterThan(20);
  });

  it('is zero for an empty cart', () => {
    expect(cartSubtotal([], getProduct)).toBe(0);
  });
});

describe('discountAmount', () => {
  it('takes exactly 10% off for BOO10', () => {
    expect(discountAmount(70, BOO10_CODE)).toBe(7);
    expect(discountAmount(250, 'BOO10')).toBe(25);
  });

  it('is case-insensitive for the code', () => {
    expect(discountAmount(100, 'boo10')).toBe(10);
  });

  it('is nothing with no code', () => {
    expect(discountAmount(100, undefined)).toBe(0);
  });

  it('is nothing for an unknown code', () => {
    expect(discountAmount(100, 'FREE100')).toBe(0);
  });

  it('rounds to a whole unit', () => {
    // 10% of 75 = 7.5 -> rounds to 8
    expect(discountAmount(75, BOO10_CODE)).toBe(8);
  });
});

describe('cartSummary', () => {
  it('computes subtotal, discount and total together', () => {
    const lines = [line('a', 2), line('b', 1)]; // subtotal 70
    const summary = cartSummary(lines, getProduct, BOO10_CODE);
    expect(summary.subtotal).toBe(70);
    expect(summary.discount).toBe(7);
    expect(summary.total).toBe(63);
    expect(summary.appliedCode).toBe(BOO10_CODE);
  });

  it('BOO10 reduces the total by exactly 10% of the subtotal', () => {
    const lines = [line('a', 1)]; // subtotal 20
    const withCode = cartSummary(lines, getProduct, BOO10_CODE);
    const withoutCode = cartSummary(lines, getProduct, undefined);
    expect(withoutCode.total).toBe(20);
    expect(withCode.total).toBe(18);
    expect(withoutCode.total - withCode.total).toBe(Math.round(withoutCode.subtotal * 0.1));
  });

  it('applies no discount and names no code when none is set', () => {
    const lines = [line('a', 1), line('b', 2)]; // 20 + 60 = 80
    const summary = cartSummary(lines, getProduct, undefined);
    expect(summary.subtotal).toBe(80);
    expect(summary.discount).toBe(0);
    expect(summary.total).toBe(80);
    expect(summary.appliedCode).toBeUndefined();
  });

  it('never drops the total below zero', () => {
    const summary = cartSummary([], getProduct, BOO10_CODE);
    expect(summary.total).toBe(0);
    expect(summary.discount).toBe(0);
  });
});

describe('cartCount', () => {
  it('sums line quantities', () => {
    expect(cartCount([line('a', 2), line('b', 3)])).toBe(5);
    expect(cartCount([])).toBe(0);
  });
});
