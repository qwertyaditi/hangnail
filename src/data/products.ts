// Product catalogue for Hangnail. Data lives in products.json (resolveJsonModule).
// See .kiro/specs/hangnail-shop/design.md and .kiro/steering/product.md.

import type { Finish, NailShape, Product } from './types';
import productData from './products.json';

export const products: Product[] = productData as Product[];

/** Look up a product by id, or undefined if none matches. */
export function getProductById(id: string): Product | undefined {
  return products.find((product) => product.id === id);
}

// Fail fast at module load if the catalogue stops covering every shape/finish,
// which the Rail filter bar and the design brief both rely on.
const ALL_SHAPES: readonly NailShape[] = ['square', 'round', 'almond', 'coffin', 'stiletto'];
const ALL_FINISHES: readonly Finish[] = ['gloss', 'matte', 'chrome', 'iridescent', 'glitter'];

const presentShapes = new Set(products.map((product) => product.defaultShape));
const presentFinishes = new Set(products.map((product) => product.finish));

const missingShapes = ALL_SHAPES.filter((shape) => !presentShapes.has(shape));
const missingFinishes = ALL_FINISHES.filter((finish) => !presentFinishes.has(finish));

if (missingShapes.length > 0) {
  throw new Error(`products.json is missing shapes: ${missingShapes.join(', ')}`);
}
if (missingFinishes.length > 0) {
  throw new Error(`products.json is missing finishes: ${missingFinishes.join(', ')}`);
}
