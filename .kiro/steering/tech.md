---
inclusion: always
---

# Tech stack and conventions

## Stack
- **Vite + React 18 + TypeScript** (strict mode)
- **three.js** via **@react-three/fiber** and **@react-three/drei**
- **@react-three/postprocessing** for film grain, vignette, bloom, chromatic aberration
- **GSAP** for timeline-based transitions (camera moves, UI reveals); R3F `useFrame` for per-frame procedural motion (sway, flicker)
- **Zustand** for app state (current view, selected hand, customisation, cart, audio/scare settings)
- **Tone.js** for audio (layered ambient loops, crossfades, stingers, ducking)
- Static deploy (Vercel or Netlify). No backend.

## Project structure
```
src/
  app/            App shell, routing between views, splash
  scene/          R3F canvas, lighting, fog, postprocessing, camera rig
  hand/           Hand model loader, materials, animation controller
  rail/           Meat rail, hooks, sway physics, filters
  slab/           Inspect view, customisation panel, compare
  transitions/    Reach, finger-walk, wrap-in-paper timelines
  audio/          AudioDirector, stems, stingers
  scares/         GhostDirector, ghost component, scare variants
  cart/           Cart, wishlist drawer, demo checkout
  data/           products.json, types
  ui/             HTML overlay components (tags, panels, toggles)
public/
  models/hand.glb
  textures/ audio/ ghost/
```

## Conventions
- **One rigged hand model** for every product. Product variants only swap nail materials/textures. Never load a separate model per product.
- All animation durations live in `src/transitions/timings.ts` so feel can be tuned in one place.
- Every animation must respect `prefers-reduced-motion` and the in-app "Reduce motion" toggle.
- Audio never plays before the user's first click (browser autoplay policy).
- Target **60 fps** on a mid-range laptop. Keep draw calls low: instanced hooks, shared materials, compressed textures (KTX2), Draco-compressed GLB.
- Components are small and typed; no `any`.

## Licensing (hackathon requirement)
- Repo must be public with an OSI-approved licence (use MIT).
- Every third-party asset (model, texture, audio, font) must be CC0 or licence-compatible and listed in `CREDITS.md`.
- Use Kiro ghost artwork only from Kiro's official brand assets, following their brand guidelines.
