import { describe, expect, it } from 'vitest';
import type { Filters, Product } from './types';
import { deriveFilterOptions, filterProducts } from './filter';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'p',
    name: 'Product',
    price: 20,
    defaultShape: 'square',
    defaultLength: 0.5,
    finish: 'gloss',
    colourFamily: 'grey',
    nails: {
      thumb: { colour: '#000000' },
      index: { colour: '#000000' },
      middle: { colour: '#000000' },
      ring: { colour: '#000000' },
      pinky: { colour: '#000000' },
    },
    palette: ['#000000'],
    tagline: 'tagline',
    ...overrides,
  };
}

const square = makeProduct({ id: 'square', defaultShape: 'square', finish: 'matte', colourFamily: 'grey', price: 10 });
const round = makeProduct({ id: 'round', defaultShape: 'round', finish: 'gloss', colourFamily: 'black', price: 20 });
const almond = makeProduct({ id: 'almond', defaultShape: 'almond', finish: 'chrome', colourFamily: 'silver', price: 30 });
const coffin = makeProduct({ id: 'coffin', defaultShape: 'coffin', finish: 'iridescent', colourFamily: 'green', price: 40 });

const catalogue: Product[] = [square, round, almond, coffin];

const noFilters: Filters = { shapes: [], colourFamilies: [], finishes: [], price: [0, 1000] };

function ids(products: Product[]): string[] {
  return products.map((p) => p.id);
}

describe('filterProducts', () => {
  it('returns every product when no axis constrains and price is wide open', () => {
    expect(ids(filterProducts(catalogue, noFilters))).toEqual(['square', 'round', 'almond', 'coffin']);
  });

  it('filters on a single shape axis', () => {
    const result = filterProducts(catalogue, { ...noFilters, shapes: ['almond'] });
    expect(ids(result)).toEqual(['almond']);
  });

  it('filters on a single finish axis', () => {
    const result = filterProducts(catalogue, { ...noFilters, finishes: ['iridescent'] });
    expect(ids(result)).toEqual(['coffin']);
  });

  it('filters on a single colourFamily axis', () => {
    const result = filterProducts(catalogue, { ...noFilters, colourFamilies: ['black'] });
    expect(ids(result)).toEqual(['round']);
  });

  it('includes a shape axis with multiple accepted values', () => {
    const result = filterProducts(catalogue, { ...noFilters, shapes: ['square', 'coffin'] });
    expect(ids(result)).toEqual(['square', 'coffin']);
  });

  it('treats the price range as inclusive on both bounds', () => {
    const result = filterProducts(catalogue, { ...noFilters, price: [20, 30] });
    expect(ids(result)).toEqual(['round', 'almond']);
  });

  it('excludes products priced outside the range', () => {
    const result = filterProducts(catalogue, { ...noFilters, price: [11, 39] });
    expect(ids(result)).toEqual(['round', 'almond']);
    expect(ids(result)).not.toContain('square');
    expect(ids(result)).not.toContain('coffin');
  });

  it('applies all active axes with AND semantics', () => {
    const result = filterProducts(catalogue, {
      shapes: ['round', 'almond'],
      colourFamilies: ['black', 'silver'],
      finishes: ['gloss'],
      price: [0, 1000],
    });
    expect(ids(result)).toEqual(['round']);
  });

  it('returns an empty array when nothing matches every axis', () => {
    const result = filterProducts(catalogue, { ...noFilters, shapes: ['stiletto'] });
    expect(result).toEqual([]);
  });

  it('returns an empty array when the price range excludes everything', () => {
    const result = filterProducts(catalogue, { ...noFilters, price: [100, 200] });
    expect(result).toEqual([]);
  });
});

describe('deriveFilterOptions', () => {
  it('returns the distinct shapes, colour families and finishes', () => {
    const options = deriveFilterOptions(catalogue);
    expect([...options.shapes].sort()).toEqual(['almond', 'coffin', 'round', 'square']);
    expect([...options.colourFamilies].sort()).toEqual(['black', 'green', 'grey', 'silver']);
    expect([...options.finishes].sort()).toEqual(['chrome', 'gloss', 'iridescent', 'matte']);
  });

  it('deduplicates repeated option values', () => {
    const dupes: Product[] = [
      makeProduct({ id: 'a', defaultShape: 'square', finish: 'matte', colourFamily: 'grey' }),
      makeProduct({ id: 'b', defaultShape: 'square', finish: 'matte', colourFamily: 'grey' }),
    ];
    const options = deriveFilterOptions(dupes);
    expect(options.shapes).toEqual(['square']);
    expect(options.finishes).toEqual(['matte']);
    expect(options.colourFamilies).toEqual(['grey']);
  });

  it('computes inclusive min and max price bounds', () => {
    expect(deriveFilterOptions(catalogue).price).toEqual([10, 40]);
  });

  it('returns [0, 0] price bounds for an empty list', () => {
    const options = deriveFilterOptions([]);
    expect(options.price).toEqual([0, 0]);
    expect(options.shapes).toEqual([]);
    expect(options.finishes).toEqual([]);
    expect(options.colourFamilies).toEqual([]);
  });
});
