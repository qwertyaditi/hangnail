import { useEffect, useState } from 'react';
import { emit, on } from './event-bus';
import AudioDirectorMount from '../audio/AudioDirectorMount';
import Checkout from '../cart/Checkout';
import Wishlist from '../cart/Wishlist';
import GhostDirector from '../scares/GhostDirector';
import Scene from '../scene/Scene';
import SwapSetStrip from '../slab/SwapSetStrip';
import { useStore } from '../store/store';
import { ViewDirectorProvider } from '../transitions/ViewDirector';
import CartBag from '../ui/CartBag';
import CartPanel from '../ui/CartPanel';
import CustomisePanel from '../ui/CustomisePanel';
import NotFound, { isUnknownPath } from '../ui/NotFound';
import ProductGrid from '../ui/ProductGrid';
import RailOverlay from '../ui/RailOverlay';
import SlabHud from '../ui/SlabHud';
import SoundControls from '../ui/SoundControls';
import SplashEnter from '../ui/SplashEnter';
import Toast from '../ui/Toast';
import { isWebGLAvailable } from '../ui/webgl';

const WEBGL_NOTICE =
  'Your browser cannot show the 3D cold room, so here is the flat catalogue. ' +
  'Product renders are coming soon.';
const ASSET_FAIL_MESSAGE = 'Something went missing from the cold room';

/**
 * App shell. It first branches on the two states that replace the whole shop:
 * an unknown URL (404) and a browser with no WebGL (the 2D product grid). Only
 * when neither applies does it mount the live 3D app.
 */
export default function App(): JSX.Element {
  // Both checks are environment facts for the session, so they are read once.
  const [notFound] = useState(() =>
    typeof window === 'undefined' ? false : isUnknownPath(window.location.pathname),
  );
  const [webGL] = useState(() => isWebGLAvailable());

  if (notFound) return <NotFound />;
  if (!webGL) return <ProductGrid notice={WEBGL_NOTICE} />;
  return <Shop />;
}

/** The live 3D shop: the Canvas, every HTML overlay and the directors. */
function Shop(): JSX.Element {
  // Asset-load failure (GLB/textures). The AssetBoundary in Scene emits
  // `asset:failed`; we raise the retry toast. Retry re-attempts the load and
  // clears the toast optimistically; a repeat failure re-raises it.
  const [assetFailed, setAssetFailed] = useState(false);

  useEffect(() => on('asset:failed', () => setAssetFailed(true)), []);

  const retryAssets = (): void => {
    setAssetFailed(false);
    emit({ type: 'asset:retry' });
  };

  return (
    <ViewDirectorProvider>
      <main className="app-canvas">
        <Scene />
        <RailOverlay />
        <SplashEnter />
        <CustomisePanel />
        <SwapSetStrip />
        <SlabHud />
        <CartOverlay />
        <Wishlist />
        <SoundControls />
        <AudioDirectorMount />
        <GhostDirector />
        {assetFailed && (
          <Toast
            message={ASSET_FAIL_MESSAGE}
            onRetry={retryAssets}
            onDismiss={() => setAssetFailed(false)}
          />
        )}
      </main>
    </ViewDirectorProvider>
  );
}

/**
 * CartOverlay owns the cart bag icon, the slide-out cart panel and the demo
 * checkout view, plus the panel's open state and the rail/slab -> checkout ->
 * rail transitions (design.md state chart).
 */
function CartOverlay(): JSX.Element {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const [panelOpen, setPanelOpen] = useState(false);

  const openCheckout = (): void => {
    setPanelOpen(false);
    setView('checkout');
  };
  const backToRail = (): void => setView('rail');

  return (
    <>
      <CartBag onOpen={() => setPanelOpen((v) => !v)} />
      <CartPanel
        open={panelOpen && view !== 'checkout'}
        onClose={() => setPanelOpen(false)}
        onCheckout={openCheckout}
      />
      {view === 'checkout' && <Checkout onBack={backToRail} />}
    </>
  );
}
