/**
 * useCartSummary: a thin React hook that costs the live store cart with the
 * active discount code, using the pure cartMath + the product catalogue. Kept
 * separate from cartMath so the maths stays framework-free and testable.
 */

import { getProductById } from '../data/products';
import { useStore } from '../store/store';
import { cartCount, cartSummary, type CartSummary } from './cartMath';

export interface LiveCart extends CartSummary {
  /** Number of sets in the bag (summed quantities). */
  count: number;
}

export function useCartSummary(): LiveCart {
  const cart = useStore((s) => s.cart);
  const discountCode = useStore((s) => s.discountCode);
  const summary = cartSummary(cart, getProductById, discountCode);
  return { ...summary, count: cartCount(cart) };
}
