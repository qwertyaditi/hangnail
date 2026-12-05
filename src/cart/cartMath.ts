/**
 * Pure cart maths (task 12.3). Turns the persisted cart lines plus an optional
 * discount code into a subtotal, a discount amount and a total. It reuses the
 * per-set pricing from src/ui/price.ts for the unit price of a line, so the
 * cart and the customise panel always agree on what a set costs.
 *
 * This module imports nothing from React, Zustand or Tone.js and has no side
 * effects, so it is trivially unit testable and safe to load anywhere.
 *
 * Discount rule (design.md "Variants"): the BOO10 tag dropped by a ghost scare
 * applies exactly 10% off the subtotal. Any other (or absent) code is no
 * discount. Money is rounded to whole currency units, matching customisedPrice.
 */

import type { CartLine, Product } from '../data/types';
import { customisedPrice } from '../ui/price';

/** The one discount code the shop honours, and its fraction off. */
export const BOO10_CODE = 'BOO10';
export const BOO10_FRACTION = 0.1;

/** A fully-costed cart summary. All amounts are whole currency units. */
export interface CartSummary {
  /** Sum of every line's quantity times its unit price. */
  subtotal: number;
  /** Amount removed by the discount code (0 when none applies). */
  discount: number;
  /** subtotal - discount, never below zero. */
  total: number;
  /** The code that produced the discount, or undefined when none applied. */
  appliedCode?: string;
}

/**
 * The unit price for a line. Prefer the authoritative live price from the
 * product + customisation (via customisedPrice); fall back to the price frozen
 * on the line when the product is no longer in the catalogue. A line's own
 * unitPrice keeps older persisted carts working if pricing rules change.
 */
export function lineUnitPrice(line: CartLine, product?: Product): number {
  if (product) return customisedPrice(product, line.customisation);
  return Math.round(line.unitPrice);
}

/** The subtotal of every line (quantity times unit price). */
export function cartSubtotal(
  lines: CartLine[],
  getProduct: (id: string) => Product | undefined,
): number {
  return lines.reduce((sum, line) => {
    const unit = lineUnitPrice(line, getProduct(line.productId));
    return sum + unit * line.quantity;
  }, 0);
}

/**
 * The discount amount for a subtotal and code. BOO10 (case-insensitive) is
 * exactly 10% off, rounded to a whole unit; anything else is nothing off.
 */
export function discountAmount(subtotal: number, code?: string): number {
  if (!code) return 0;
  if (code.toUpperCase() !== BOO10_CODE) return 0;
  return Math.round(subtotal * BOO10_FRACTION);
}

/** Compute the full cart summary (subtotal, discount, total). */
export function cartSummary(
  lines: CartLine[],
  getProduct: (id: string) => Product | undefined,
  code?: string,
): CartSummary {
  const subtotal = cartSubtotal(lines, getProduct);
  const discount = discountAmount(subtotal, code);
  const total = Math.max(0, subtotal - discount);
  return {
    subtotal,
    discount,
    total,
    appliedCode: discount > 0 ? BOO10_CODE : undefined,
  };
}

/** The number of sets in the cart (summed quantities), for the bag count. */
export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
