// Shared domain types for Hangnail. See .kiro/specs/hangnail-shop/design.md.

export type View = 'splash' | 'rail' | 'slab' | 'compare' | 'checkout';

export type NailShape = 'square' | 'round' | 'almond' | 'coffin' | 'stiletto';

export type Finish = 'gloss' | 'matte' | 'chrome' | 'iridescent' | 'glitter';

export type Finger = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

/** A single nail's design within a product. */
export interface NailDesign {
  colour: string;
  texture?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  defaultShape: NailShape;
  /** 0..1 */
  defaultLength: number;
  finish: Finish;
  colourFamily: string;
  /** per-nail design */
  nails: Record<Finger, NailDesign>;
  /** colours offered for accent nails */
  palette: string[];
  /** printed on the butcher's tag */
  tagline: string;
}

/** A line in the cart: a product plus the customisation it was added with. */
export interface CartLine {
  productId: string;
  quantity: number;
  customisation: Customisation;
  unitPrice: number;
}

export interface Customisation {
  skinTone: string;
  shape: NailShape;
  /** 0..1 */
  length: number;
  accents: Partial<Record<Finger, string>>;
}

export type ScaresSetting = 'on' | 'gentle' | 'off';

export interface Settings {
  sound: boolean;
  volume: number;
  reduceMotion: boolean;
  scares: ScaresSetting;
}

export interface Filters {
  shapes: NailShape[];
  colourFamilies: string[];
  finishes: Finish[];
  price: [number, number];
}
