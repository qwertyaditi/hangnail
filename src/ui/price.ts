/**
 * Customised-set pricing (task 8.5). The catalogue price is the base for the
 * product's default length and no accents; customising the set adds small
 * surcharges so the displayed price reacts to the panel. Pure and rounded to a
 * whole currency unit so it is easy to read and to unit test.
 *
 * Rules (kept simple and legible, not a real tariff):
 *  - Longer-than-default nails cost more; shorter cost nothing extra.
 *  - Each accent nail (a finger painted a non-default colour) adds a flat fee.
 *  - Skin tone is free.
 */

import type { Customisation, Product } from '../data/types';

/** Surcharge at full extra length (length 1.0 vs the product default). */
export const LENGTH_SURCHARGE_MAX = 6;
/** Flat fee per accent nail. */
export const ACCENT_FEE = 2;

/** The surcharge for a given length relative to the product's default length. */
export function lengthSurcharge(product: Product, length: number): number {
  const extra = Math.max(0, length - product.defaultLength);
  // Normalise by the headroom above the default so a default-length set is free.
  const headroom = Math.max(1 - product.defaultLength, 1e-6);
  return (extra / headroom) * LENGTH_SURCHARGE_MAX;
}

/** The number of accent nails applied in a customisation. */
export function accentCount(customisation: Customisation): number {
  return Object.values(customisation.accents).filter((c): c is string => Boolean(c)).length;
}

/** The whole-unit price for a product with a given customisation. */
export function customisedPrice(product: Product, customisation: Customisation): number {
  const total =
    product.price +
    lengthSurcharge(product, customisation.length) +
    accentCount(customisation) * ACCENT_FEE;
  return Math.round(total);
}
