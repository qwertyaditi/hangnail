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
  | { type: 'cart:wrap'; productId: string }
  | { type: 'checkout:seal' }
  | { type: 'scare:fire'; variant: 'rush' | 'peek' | 'reflection' | 'bag' }
  | { type: 'scare:peek' }
  | { type: 'motion:start'; kind: 'reach' | 'walk' | 'wrap' }
  | { type: 'motion:end'; kind: 'reach' | 'walk' | 'wrap' }
  // Slab customise one-shots + slab UI -> hand commands. The HTML overlay lives
  // outside the R3F Canvas, so these cross that boundary through the bus (a
  // module singleton) rather than React context, which R3F does not forward.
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
