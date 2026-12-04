import Scene from '../scene/Scene';
import SwapSetStrip from '../slab/SwapSetStrip';
import { ViewDirectorProvider } from '../transitions/ViewDirector';
import CustomisePanel from '../ui/CustomisePanel';
import SlabHud from '../ui/SlabHud';
import SplashEnter from '../ui/SplashEnter';

/**
 * App shell. The ViewDirectorProvider owns the view/transition lifecycle and
 * must wrap both the R3F scene (where the reach timeline runs) and the HTML
 * overlay views (splash entry, the slab's "Back to the rail" control).
 */
export default function App(): JSX.Element {
  return (
    <ViewDirectorProvider>
      <main className="app-canvas">
        <Scene />
        <SplashEnter />
        <CustomisePanel />
        <SwapSetStrip />
        <SlabHud />
      </main>
    </ViewDirectorProvider>
  );
}
