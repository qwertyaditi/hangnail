import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import { Color, FogExp2 } from 'three';
import Rail from '../rail/Rail';
import SlabStage from '../slab/SlabStage';
import { useStore } from '../store/store';
import SelectionStage from '../transitions/SelectionStage';
import { useViewDirector } from '../transitions/ViewDirector';
import BackWall from './BackWall';
import CameraRig from './CameraRig';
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
  const view = useStore((s) => s.view);
  const { selectProduct } = useViewDirector();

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
        {showRail && <Rail onSelect={selectProduct} />}
        <SelectionStage />
        <SlabStage />
      </Suspense>
      <Effects />
    </Canvas>
  );
}
