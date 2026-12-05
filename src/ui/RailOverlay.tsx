/**
 * RailOverlay: the rail's HTML controls (the FilterBar and the keyboard
 * RailMirror) rendered as a plain DOM overlay OUTSIDE the R3F Canvas.
 *
 * These used to live inside a drei <Html fullscreen> nested in the Rail's
 * group, which is translated to y=RAIL_HEIGHT. drei applies the parent group's
 * world transform to the overlay container, so the "fullscreen" layer was
 * pushed down-screen and the fixed-position FilterBar floated in the middle of
 * the viewport. Rendering them here, outside the Canvas, makes their
 * `position:fixed` anchor to the viewport as intended (an edge-anchored filter
 * bar, an offscreen-until-focused mirror list).
 */

import { useStore } from '../store/store';
import FilterBar from './FilterBar';
import RailMirror from './RailMirror';

export default function RailOverlay(): JSX.Element | null {
  const view = useStore((s) => s.view);
  // Only while the rail is the active view; hidden on splash and the slab.
  if (view !== 'rail') return null;
  return (
    <>
      <FilterBar />
      <RailMirror />
    </>
  );
}
