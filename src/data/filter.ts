// Pure product filtering for the Rail filter bar. No React, no side effects.

import type { Filters, Finish, NailShape, Product } from './types';

/**
 * Filter products by the four Filters axes with AND semantics.
 * An empty array on an axis means "no constraint on that axis".
 * Price is an inclusive [min, max] range.
 */
export function filterProducts(products: Product[], filters: Filters): Product[] {
  const [minPrice, maxPrice] = filters.price;

  return products.filter((product) => {
    const shapeOk = filters.shapes.length === 0 || filters.shapes.includes(product.defaultShape);
    const colourOk =
      filters.colourFamilies.length === 0 || filters.colourFamilies.includes(product.colourFamily);
    const finishOk = filters.finishes.length === 0 || filters.finishes.includes(product.finish);
    const priceOk = product.price >= minPrice && product.price <= maxPrice;

    return shapeOk && colourOk && finishOk && priceOk;
  });
}

/** The distinct filter options available for a given product list. */
export interface FilterOptions {
  shapes: NailShape[];
  colourFamilies: string[];
  finishes: Finish[];
  /** Inclusive [min, max] price bounds; [0, 0] for an empty list. */
  price: [number, number];
}

/**
 * Derive the distinct shapes, colour families, finishes and price bounds from a
 * product list, for populating the filter bar UI.
 */
export function deriveFilterOptions(products: Product[]): FilterOptions {
  const shapes = new Set<NailShape>();
  const colourFamilies = new Set<string>();
  const finishes = new Set<Finish>();

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const product of products) {
    shapes.add(product.defaultShape);
    colourFamilies.add(product.colourFamily);
    finishes.add(product.finish);
    if (product.price < min) min = product.price;
    if (product.price > max) max = product.price;
  }

  const hasProducts = products.length > 0;

  return {
    shapes: [...shapes],
    colourFamilies: [...colourFamilies],
    finishes: [...finishes],
    price: hasProducts ? [min, max] : [0, 0],
  };
}
