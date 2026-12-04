# Hangnail

A spooky press-on nail shop, built for the Kiroween Costume Contest.

Hangnail is a static 3D web experience: a cold room where press-on nail sets
hang from a butcher's rail on pale, stitched hands. Pick one and the hand
unhooks and reaches toward you; inspect it on a steel slab, recolour it, swap
sets with a finger-walk through the fog, and check out with a wax seal. The
tone is creepy-cute, never gory.

## Stack

- Vite + React 18 + TypeScript (strict mode)
- three.js via @react-three/fiber and @react-three/drei
- @react-three/postprocessing (bloom, film grain, vignette, chromatic aberration)
- GSAP for timeline transitions; R3F `useFrame` for per-frame procedural motion
- Zustand for app state (persisted: settings, cart, wishlist)
- Tone.js for layered reactive audio
- Vitest + Testing Library for tests

Static deploy (Vercel or Netlify). No backend.

## Running

```bash
npm install      # install dependencies
npm run dev      # start the Vite dev server
npm run build    # type-check (tsc) and build for production
npm run test     # run the Vitest suite once
npm run test:watch  # run Vitest in watch mode
```

## Project layout

```
src/
  app/            App shell, event bus
  scene/          R3F canvas, lighting, fog, postprocessing, camera rig
  hand/           Hand model loader, materials, animation controller
  rail/           Meat rail, hooks, sway physics, filters
  slab/           Inspect view, customisation panel, compare
  transitions/    Timings and reach / finger-walk / wrap timelines
  audio/          AudioDirector, stems, stingers
  scares/         GhostDirector, ghost component, scare variants
  cart/           Cart, wishlist drawer, demo checkout
  data/           Products and shared types
  store/          Zustand store
  ui/             HTML overlay components (tags, panels, toggles)
public/
  models/ textures/ audio/ ghost/
```

## Licensing

MIT (see `LICENSE`). Third-party assets are tracked in `CREDITS.md`; each must
be CC0 or licence-compatible.
