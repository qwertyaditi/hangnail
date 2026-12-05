/**
 * ViewDirector (task 6): owns the transition lifecycle around store.view and
 * store.transitioning and runs the GSAP timelines that carry a hand off the
 * rail, through the reach, and down onto the slab (and back again).
 *
 * Architecture: this provider owns the *request* state (which product, select
 * vs back, a monotonically increasing nonce) and the handle to the currently
 * running GSAP timeline. The actual timeline is built inside <SelectionStage>,
 * which lives in the R3F Canvas so it can drive the real camera and the
 * selected hand's HandHandle. Any pointer press while a timeline is active
 * jumps it to the end via timeline.progress(1) (design.md: "Any click ->
 * timeline.progress(1)").
 *
 * Reduced motion collapses the whole timeline to a ~250ms crossfade with no
 * camera dolly or overshoot; the view/transitioning updates and the
 * motion:start / motion:reach / motion:end events still fire so audio (task 10)
 * stays wired.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useStore } from '../store/store';

/** What the active transition is doing. */
export type TransitionMode = 'select' | 'back';

/** A single transition request handed to <SelectionStage>. */
export interface TransitionRequest {
  productId: string;
  mode: TransitionMode;
  /** Bumped on every request so the stage re-runs even for the same product. */
  nonce: number;
}

export interface ViewDirectorValue {
  /** The transition currently being staged, or null when idle. */
  request: TransitionRequest | null;
  /** Unhook the product and reach it down onto the slab. */
  selectProduct: (productId: string) => void;
  /** Reverse the reach, rehang the hand and return to the rail. */
  backToRail: () => void;
  /**
   * Register the timeline the stage is currently playing so a pointer press
   * can skip it to the end. Pass null when the timeline finishes.
   */
  setActiveTimeline: (timeline: gsap.core.Timeline | null) => void;
  /** Called by the stage when a transition's timeline has fully completed. */
  completeTransition: () => void;
}

const ViewDirectorContext = createContext<ViewDirectorValue | null>(null);

/** Access the ViewDirector. Throws if used outside its provider. */
export function useViewDirector(): ViewDirectorValue {
  const ctx = useContext(ViewDirectorContext);
  if (!ctx) throw new Error('useViewDirector must be used within a ViewDirectorProvider');
  return ctx;
}

export interface ViewDirectorProviderProps {
  children: ReactNode;
}

export function ViewDirectorProvider({ children }: ViewDirectorProviderProps): JSX.Element {
  const setView = useStore((s) => s.setView);
  const setSelectedProduct = useStore((s) => s.setSelectedProduct);
  const selectedProductId = useStore((s) => s.selectedProductId);

  const [request, setRequest] = useState<TransitionRequest | null>(null);
  const nonceRef = useRef(0);
  const activeTimeline = useRef<gsap.core.Timeline | null>(null);

  const setActiveTimeline = useCallback((timeline: gsap.core.Timeline | null) => {
    activeTimeline.current = timeline;
  }, []);

  const selectProduct = useCallback(
    (productId: string) => {
      // Ignore re-entrant requests while a timeline is already running.
      if (activeTimeline.current) return;
      setSelectedProduct(productId);
      nonceRef.current += 1;
      setRequest({ productId, mode: 'select', nonce: nonceRef.current });
    },
    [setSelectedProduct],
  );

  const backToRail = useCallback(() => {
    if (activeTimeline.current) return;
    if (!selectedProductId) {
      setView('rail');
      return;
    }
    nonceRef.current += 1;
    setRequest({ productId: selectedProductId, mode: 'back', nonce: nonceRef.current });
  }, [selectedProductId, setView]);

  const completeTransition = useCallback(() => {
    setActiveTimeline(null);
    setRequest(null);
  }, [setActiveTimeline]);

  // Skip-on-click: any pointer press while a timeline runs jumps it to the end.
  useEffect(() => {
    const skip = (): void => {
      const tl = activeTimeline.current;
      if (tl) tl.progress(1);
    };
    window.addEventListener('pointerdown', skip);
    return () => window.removeEventListener('pointerdown', skip);
  }, []);

  const value = useMemo<ViewDirectorValue>(
    () => ({
      request,
      selectProduct,
      backToRail,
      setActiveTimeline,
      completeTransition,
    }),
    [request, selectProduct, backToRail, setActiveTimeline, completeTransition],
  );

  return <ViewDirectorContext.Provider value={value}>{children}</ViewDirectorContext.Provider>;
}
