import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useMemo } from 'react';
import { Vector2 } from 'three';
import { useStore } from '../store/store';

/**
 * Postprocessing stack for the cold room (design.md "Lighting & postprocessing"):
 * Bloom with a high luminance threshold (only the bulb/glitter bloom), film
 * grain Noise at ~0.08, Vignette, ChromaticAberration whose offset is driven by
 * the store's `scareFx` value (0 at rest; raised later by the GhostDirector),
 * and DepthOfField that is only enabled while a select/swap transition runs.
 */
export default function Effects(): JSX.Element {
  const scareFx = useStore((state) => state.scareFx);
  const transitioning = useStore((state) => state.transitioning);

  // Chromatic aberration offset scales with scareFx; 0 at rest. Recomputed only
  // when scareFx changes.
  const caOffset = useMemo(() => new Vector2(scareFx * 0.004, scareFx * 0.004), [scareFx]);

  return (
    <EffectComposer>
      <Bloom
        intensity={0.9}
        luminanceThreshold={0.85}
        luminanceSmoothing={0.2}
        mipmapBlur
      />
      <Noise premultiply blendFunction={BlendFunction.OVERLAY} opacity={0.08} />
      <Vignette eskil={false} offset={0.3} darkness={0.9} />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={caOffset}
        radialModulation={false}
        modulationOffset={0}
      />
      {transitioning ? (
        <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={3} />
      ) : (
        <></>
      )}
    </EffectComposer>
  );
}
