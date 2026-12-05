import type { Finger } from '../data/types';

/**
 * The AppEvent union. Event names are derived from design.md's soundMap plus
 * the motion timeline events (motion:start / motion:end). Each member is a
 * discriminated union with a `type` field and a minimal typed payload.
 */
export type AppEvent =
  | { type: 'hand:hover'; productId: string; hovering: boolean }
  | { type: 'rail:filter'; matchCount: number }
  | { type: 'motion:reach'; productId: string }
  | { type: 'walk:step'; step: number; finger: Finger }
  | { type: 'idle:tap' }
  // The HTML "Add to cart" button (slab overlay) asks the in-Canvas SlabStage
  // (which owns the hand's HandHandle) to run the thumbs_up -> butcher-paper
  // wrap -> twine sequence. The store write happens on the button; this only
  // drives the gesture + wrap + parcel across the Canvas boundary.
  | { type: 'cart:add'; productId: string }
  | { type: 'cart:wrap'; productId: string }
  // The wrap finished and the parcel should fly to the bag: the HTML overlay
  // (CartBag) hears this, runs the parcel arc to the bag icon and the bag
  // shake, and the add-to-cart button has already incremented the store. The
  // origin is the wrap's projected screen point so the parcel starts on the
  // hand; the overlay falls back to screen-centre when it is not supplied.
  | { type: 'cart:parcel'; productId: string; originX?: number; originY?: number }
  | { type: 'checkout:seal' }
  | { type: 'scare:fire'; variant: 'rush' | 'peek' | 'reflection' | 'bag' }
  | { type: 'scare:peek' }
  // Internal GhostDirector -> in-Canvas ScareStage channel. The director lives
  // in the DOM overlay; the ScareStage renders inside the R3F Canvas, so the
  // active 3D scare crosses that boundary through the bus (not React context,
  // which R3F does not forward). Payload is the variant + a start timestamp and
  // optional per-variant hints; a null variant clears the stage.
  | {
      type: 'scare:stage';
      variant: 'rush' | 'peek' | 'reflection' | null;
      startedAt: number;
      peekX?: number;
    }
  | { type: 'motion:start'; kind: 'reach' | 'walk' | 'wrap' }
  | { type: 'motion:end'; kind: 'reach' | 'walk' | 'wrap' }
  // Slab customise one-shots + slab UI -> hand commands. The HTML overlay lives
  // outside the R3F Canvas, so these cross that boundary through the bus (a
  // module singleton) rather than React context, which R3F does not forward.
  // Asset pipeline failure/retry (task 13.4). The in-Canvas error boundary
  // (Scene) emits `asset:failed` when the GLB/textures throw while loading; the
  // DOM shell shows the retry toast. Pressing retry emits `asset:retry`, which
  // remounts the suspended subtree so drei re-attempts the load.
  | { type: 'asset:failed' }
  | { type: 'asset:retry' }
  | { type: 'nail:creak' }
  | { type: 'slab:priceLinger'; lingering: boolean }
  | { type: 'slab:zoomNail'; finger: Finger | null }
  | { type: 'slab:swap'; productId: string };

export type AppEventType = AppEvent['type'];

/** Narrow an AppEvent to the member matching a given type. */
export type EventOfType<T extends AppEventType> = Extract<AppEvent, { type: T }>;

/** A handler receives the fully typed event for the subscribed type. */
export type EventHandler<T extends AppEventType> = (event: EventOfType<T>) => void;

/** Handlers are stored type-erased; the public API keeps them typed. */
type AnyHandler = (event: AppEvent) => void;

const handlers: Map<AppEventType, Set<AnyHandler>> = new Map();

/** Subscribe to an event type. Returns an unsubscribe function. */
export function on<T extends AppEventType>(type: T, handler: EventHandler<T>): () => void {
  let set = handlers.get(type);
  if (!set) {
    set = new Set();
    handlers.set(type, set);
  }
  set.add(handler as AnyHandler);
  return () => off(type, handler);
}

/** Unsubscribe a previously registered handler. */
export function off<T extends AppEventType>(type: T, handler: EventHandler<T>): void {
  const set = handlers.get(type);
  if (!set) return;
  set.delete(handler as AnyHandler);
  if (set.size === 0) handlers.delete(type);
}

/** Emit an event to all subscribers of its type. */
export function emit<E extends AppEvent>(event: E): void {
  const set = handlers.get(event.type);
  if (!set) return;
  for (const handler of set) {
    handler(event);
  }
}

/** Remove every handler. Primarily for tests and teardown. */
export function clear(): void {
  handlers.clear();
}

export const eventBus = { emit, on, off, clear };
