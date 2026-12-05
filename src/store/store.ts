import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  CartLine,
  Customisation,
  Filters,
  NailShape,
  Settings,
  View,
} from '../data/types';

/**
 * AppState mirrors the interface in .kiro/specs/hangnail-shop/design.md
 * ("Views and state") field-for-field.
 */
export interface AppState {
  view: View;
  transitioning: boolean;
  selectedProductId?: string;
  /**
   * The product currently hovered or keyboard-focused on the rail. Shared in
   * the store (not local to the Rail) so the 3D hands and the DOM RailMirror
   * overlay drive the same hover state and the butcher's tag reveals in parity
   * for pointer and keyboard (requirements 2.5/2.6).
   */
  hoveredProductId: string | null;
  customisation: Customisation;
  filters: Filters;
  cart: CartLine[];
  wishlist: string[];
  discountCode?: string;
  settings: Settings;
  seenFirstReach: boolean;
  seenFirstWalk: boolean;
  lastInteractionAt: number;
  isDragging: boolean;
  scaresThisSession: number;
  /**
   * Scare/transition intensity, 0 at rest. Drives the chromatic aberration
   * offset in postprocessing; the GhostDirector raises it during scares.
   */
  scareFx: number;
}

/** Actions layered on top of the state. */
export interface AppActions {
  setView: (view: View) => void;
  setTransitioning: (transitioning: boolean) => void;
  setSelectedProduct: (id: string | undefined) => void;
  setHoveredProduct: (id: string | null) => void;
  setCustomisation: (patch: Partial<Customisation>) => void;
  setFilters: (patch: Partial<Filters>) => void;
  setCart: (cart: CartLine[]) => void;
  addToCart: (line: CartLine) => void;
  setWishlist: (wishlist: string[]) => void;
  toggleWishlist: (productId: string) => void;
  setDiscountCode: (code: string | undefined) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setDragging: (isDragging: boolean) => void;
  markInteraction: (now?: number) => void;
  markSeenFirstReach: () => void;
  markSeenFirstWalk: () => void;
  incrementScares: () => void;
  setScareFx: (scareFx: number) => void;
}

export type AppStore = AppState & AppActions;

/** Fields persisted to localStorage. Transient fields are never persisted. */
export interface PersistedState {
  settings: Settings;
  cart: CartLine[];
  wishlist: string[];
}

const DEFAULT_PRICE_RANGE: [number, number] = [0, 100];

const initialState: AppState = {
  view: 'splash',
  transitioning: false,
  selectedProductId: undefined,
  hoveredProductId: null,
  customisation: {
    skinTone: '#b9bcbf',
    shape: 'square',
    length: 0.5,
    accents: {},
  },
  filters: {
    shapes: [],
    colourFamilies: [],
    finishes: [],
    price: DEFAULT_PRICE_RANGE,
  },
  cart: [],
  wishlist: [],
  discountCode: undefined,
  settings: {
    sound: true,
    volume: 0.7,
    reduceMotion: false,
    scares: 'on',
  },
  seenFirstReach: false,
  seenFirstWalk: false,
  lastInteractionAt: 0,
  isDragging: false,
  scaresThisSession: 0,
  scareFx: 0,
};

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      setView: (view) => set({ view }),
      setTransitioning: (transitioning) => set({ transitioning }),
      setSelectedProduct: (selectedProductId) => set({ selectedProductId }),
      setHoveredProduct: (hoveredProductId) => set({ hoveredProductId }),
      setCustomisation: (patch) =>
        set((state) => ({ customisation: { ...state.customisation, ...patch } })),
      setFilters: (patch) => set((state) => ({ filters: { ...state.filters, ...patch } })),
      setCart: (cart) => set({ cart }),
      // Each add appends a new line rather than merging identical set +
      // customisation lines. This is intentional: every CartLine carries its
      // own frozen customisation snapshot (skin tone, shape, length, accents),
      // so two "identical" adds are still distinct, independently-editable
      // orders of the same customised set. Quantity controls and cartCount sum
      // quantities, so totals stay correct. (Review finding 2: deliberate, not
      // a bug — identical-line merging would be a nicety, not a correctness fix.)
      addToCart: (line) => set((state) => ({ cart: [...state.cart, line] })),
      setWishlist: (wishlist) => set({ wishlist }),
      toggleWishlist: (productId) => {
        const { wishlist } = get();
        set({
          wishlist: wishlist.includes(productId)
            ? wishlist.filter((id) => id !== productId)
            : [...wishlist, productId],
        });
      },
      setDiscountCode: (discountCode) => set({ discountCode }),
      setSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
      setDragging: (isDragging) => set({ isDragging }),
      markInteraction: (now = Date.now()) => set({ lastInteractionAt: now }),
      markSeenFirstReach: () => set({ seenFirstReach: true }),
      markSeenFirstWalk: () => set({ seenFirstWalk: true }),
      incrementScares: () => set((state) => ({ scaresThisSession: state.scaresThisSession + 1 })),
      setScareFx: (scareFx) => set({ scareFx }),
    }),
    {
      name: 'hangnail-store',
      storage: createJSONStorage(() => localStorage),
      // Persist ONLY settings, cart and wishlist. Transient view / transition
      // state (view, transitioning, isDragging, ...) is intentionally left out.
      partialize: (state): PersistedState => ({
        settings: state.settings,
        cart: state.cart,
        wishlist: state.wishlist,
      }),
    },
  ),
);

/** A read-only accessor for the current shape of the pure state, handy in tests. */
export const getNailShapes = (): NailShape[] => useStore.getState().filters.shapes;
