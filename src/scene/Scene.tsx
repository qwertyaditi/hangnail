import { PerformanceMonitor, Preload } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useState } from 'react';
import { Color, FogExp2 } from 'three';
import { on } from '../app/event-bus';
import Rail from '../rail/Rail';
import ScareStage from '../scares/ScareStage';
import SlabStage from '../slab/SlabStage';
import { useStore } from '../store/store';
import SelectionStage from '../transitions/SelectionStage';
import { useViewDirector } from '../transitions/ViewDirector';
import BackWall from './BackWall';
import CameraRig from './CameraRig';
import AssetBoundary from './AssetBoundary';
import Dust from './Dust';
import Effects from './Effects';
import Lighting from './Lighting';

/** Near-black cold-blue background (style.md). */
const BG_COLOUR = '#0b0d10';
/** Desaturated teal-grey fog (style.md). */
const FOG_COLOUR = '#2a3236';
const FOG_DENSITY = 0.055;

/** DPR is capped at 2 and dropped to 1.5 by the PerformanceMonitor. */
const DPR_FULL = 2;
const DPR_LOW = 1.5;

/**
 * The single full-screen R3F canvas holding the whole cold room: dark fog,
 * lighting with the swinging flickering bulb, drifting dust, a faint tiled back
 * wall, and the postprocessing stack. A PerformanceMonitor steps the device
 * pixel ratio down when the frame rate dips.
 */
export default function Scene(): JSX.Element {
  const [dpr, setDpr] = useState<number>(DPR_FULL);
  // Bumped by an `asset:retry` from the failure toast so the AssetBoundary (and
  // the suspended GLB subtree beneath it) remounts and drei retries the load.
  const [retryKey, setRetryKey] = useState(0);
  const view = useStore((s) => s.view);
  const { selectProduct } = useViewDirector();

  useEffect(() => on('asset:retry', () => setRetryKey((k) => k + 1)), []);

  // The rail is mounted for the rail view and throughout the select / back
  // transitions (SelectionStage keeps view==='rail' until the timeline finishes,
  // so the un-selected hands dim in place). The slab swap runs with view==='slab'
  // and transitioning===true, where the rail must stay hidden.
  const showRail = view === 'rail';

  return (
    <Canvas
      dpr={dpr}
      shadows
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh' }}
      onCreated={({ scene }) => {
        scene.background = new Color(BG_COLOUR);
        scene.fog = new FogExp2(FOG_COLOUR, FOG_DENSITY);
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(DPR_LOW)}
        onIncline={() => setDpr(DPR_FULL)}
      />
      <CameraRig />
      <Suspense fallback={null}>
        <Lighting />
        <Dust />
        <BackWall />
        {/* The GLB-dependent subtree sits under an error boundary so a failed
            asset load raises the retry toast instead of blanking the Canvas. */}
        <AssetBoundary key={retryKey}>
          {showRail && <Rail onSelect={selectProduct} />}
          <SelectionStage />
          <SlabStage />
        </AssetBoundary>
        {/* In-Canvas ghost scares (rush/peek/reflection), driven by the
            GhostDirector over the event bus. */}
        <ScareStage />
        {/* Warm every GPU resource used by the mounted subtree (geometries,
            materials, textures) so the first rail/slab transition never stalls
            on an upload (task 15.4). Pairs with useGLTF.preload in Hand.tsx. */}
        <Preload all />
      </Suspense>
      <Effects />
    </Canvas>
  );
}
