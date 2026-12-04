# Implementation Plan

Build the riskiest part (the hand and its animations) first, then the shop around it. Each task should leave the app runnable.

- [ ] 1. Project scaffold
  - [ ] 1.1 Create Vite + React + TypeScript (strict) project; add three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, gsap, zustand, tone; add Vitest + Testing Library.
  - [ ] 1.2 Create the folder structure from `tech.md`; add MIT `LICENSE`, `CREDITS.md`, README stub.
  - [ ] 1.3 Create the Zustand store with the `AppState` shape from design.md, with settings and cart/wishlist persisted to local storage.
  - [ ] 1.4 Create the typed event bus (`emit`, `on`, `off`) and `AppEvent` union.
  - [ ] 1.5 Create `src/transitions/timings.ts` with all durations and the `motion()` reduced-motion helper (honours OS setting + in-app toggle); unit test it.
  - _Requirements: 13.3, 14.1, 14.2_

- [ ] 2. Scene foundation (the cold room)
  - [ ] 2.1 Full-screen R3F `<Canvas>` with camera rig component; dark background, `FogExp2`.
  - [ ] 2.2 Lighting: low ambient, cold hemisphere fill, cold rim DirectionalLight, warm swinging bulb SpotLight with shadows and noise-driven flicker; flicker increases as the cursor nears the bulb.
  - [ ] 2.3 Dust particles in the bulb cone; faint tiled back wall.
  - [ ] 2.4 Postprocessing: bloom, film grain, vignette, chromatic aberration driven by a `scareFx` value, DOF toggled by state.
  - [ ] 2.5 Add `PerformanceMonitor` with DPR fallback.
  - _Requirements: 9.1, 9.2, 9.4, 13.1_

- [ ] 3. The hand asset and materials
  - [ ] 3.1 Obtain or build a rigged hand GLB (CC0 or self-made) with meshes `skin`, `stitches`, `nail_thumb…nail_pinky`; add nail shape keys (round, almond, coffin, stiletto, length); Draco-compress. Record the licence in `CREDITS.md`.
  - [ ] 3.2 Bake animation clips: `idle_relaxed`, `curl_anticipate`, `reach`, `twitch`, `finger_walk_cycle`, `thumbs_up`, `point`, `beckon`, `nail_tap`, `crawl`.
  - [ ] 3.3 Skin material: pale grey `MeshPhysicalMaterial` with sheen, low transmission/thickness, vein/crease normal map; add `uFlush`/`uTone` shader chunk for the wrist-to-fingertip colour flush.
  - [ ] 3.4 Stitch material with thread normal map.
  - [ ] 3.5 Nail material factory for gloss/matte/chrome/iridescent/glitter, cached by key.
  - [ ] 3.6 `<Hand productId customisation />` component: clones the GLB with SkeletonUtils, applies materials, exposes an animation controller (play clip, crossfade, morph targets).
  - [ ] 3.7 Dev test page showing one hand with all clips and finishes switchable (for tuning the look).
  - _Requirements: 3.1, 5.1–5.5_

- [ ] 4. Product data
  - [ ] 4.1 Define `Product` types and write `products.json` with 10–12 sets covering every shape and finish.
  - [ ] 4.2 Filter logic (shape, colour family, finish, price) with unit tests.
  - _Requirements: 2.1, 2.7_

- [ ] 5. The Rail
  - [ ] 5.1 Steel rail mesh along the X axis + instanced hooks; place a hand on each hook hanging fingers-down in profile (thumb side to camera, ~15° toward camera); camera side-on at hook height, slightly below.
  - [ ] 5.2 Damped-pendulum sway per hand with random phase; rail scroll/drag moves hands like a conveyor and adds swing impulse from acceleration.
  - [ ] 5.3 Hover: spring the hand's yaw from profile to ~45° toward the camera, twitch clip, finger curl, rim light boost, emit `hand:hover`; swing back to profile on hover end.
  - [ ] 5.4 Butcher's tag (drei `<Html>` or 3D plane with canvas texture) tied with a twine line; flips on hover/focus to show details.
  - [ ] 5.5 Filter bar UI; non-matching hands slide off on hooks, matching hands close the gaps; emit `rail:filter`.
  - [ ] 5.6 Empty-filter state: swinging empty hook + "Nothing hangs here… yet" + clear button.
  - [ ] 5.7 Offscreen focusable HTML mirror list for keyboard selection.
  - _Requirements: 2.1–2.8, 13.4_

- [ ] 6. ViewDirector and select → reach
  - [ ] 6.1 ViewDirector that owns `view`/`transitioning` and runs GSAP timelines; any click during a timeline jumps to its end.
  - [ ] 6.2 Select timeline per design.md (turn from profile to face camera → anticipate curl → unhook → reach with overshoot → palm-down on slab), dim + DOF the rail; emit `motion:start`, `motion:reach`, `motion:end`.
  - [ ] 6.3 Shortened repeat version after first time (`seenFirstReach`).
  - [ ] 6.4 Reverse timeline for "Back to the rail" (rehang).
  - [ ] 6.5 Reduced-motion crossfade path.
  - _Requirements: 3.1–3.4, 4.6_

- [ ] 7. The Slab (inspect)
  - [ ] 7.1 Slab surface (cold steel, glossy, with a planar reflection for the reflection scare later).
  - [ ] 7.2 Drag-to-rotate with damped inertia and clamped angles; scroll/pinch zoom with limits; double-click reset.
  - [ ] 7.3 Click a nail → finger wiggles forward, camera zooms to it.
  - [ ] 7.4 Linger on price 2 s → `point` gesture.
  - [ ] 7.5 Idle 10 s → `nail_tap` toward the camera, emit `idle:tap`.
  - [ ] 7.6 Track `isDragging` and `lastInteractionAt` in the store.
  - _Requirements: 4.1–4.5, 9.3_

- [ ] 8. Customise panel
  - [ ] 8.1 Skin-tone swatches (grey + ≥ 6 tones); selecting tweens `uFlush` from wrist to fingertips over ~1 s.
  - [ ] 8.2 Nail shape selector tweening morph-target influences.
  - [ ] 8.3 Length slider driving the length morph target live, with throttled creak sound.
  - [ ] 8.4 Accent nail: select a nail, pick from the set's palette, recolour only that nail.
  - [ ] 8.5 Price updates when customisation changes it.
  - _Requirements: 5.1–5.6_

- [ ] 9. Swap set (finger-walk transition)
  - [ ] 9.1 "Other sets" strip in the Slab view.
  - [ ] 9.2 Swap timeline per design.md: lower onto fingertips → retreat into fog → swap nail materials while hidden → `finger_walk_cycle` toward camera, emitting `walk:step` on each fingertip contact (with a tiny camera bob) → reach → settle and reveal new tag.
  - [ ] 9.3 Preload the target set's textures before the reveal.
  - [ ] 9.4 Shortened repeat version (`seenFirstWalk`), click-to-skip, reduced-motion crossfade.
  - _Requirements: 6.1–6.6_

- [ ] 10. AudioDirector (reactive music)
  - [ ] 10.1 Unlock audio with `Tone.start()` on the splash Enter click; never before.
  - [ ] 10.2 Music bed with 4 layers (drone, music box, heartbeat, whisper) — CC0 loops or Tone.js synth patches in one key; per-view mix table with 1.5 s ramps.
  - [ ] 10.3 Motion reactivity: on `motion:start` raise heartbeat and open the low-pass filter; restore on `motion:end`.
  - [ ] 10.4 One-shot player pool with ±5% pitch and ±2 dB variation; wire the event → sound map.
  - [ ] 10.5 Sync `knuckle_crackle` to `walk:step` events exactly.
  - [ ] 10.6 Music ducking API used by the GhostDirector.
  - [ ] 10.7 Sound toggle + volume in the top-right, persisted.
  - _Requirements: 7.1–7.7_

- [ ] 11. GhostDirector (Kiro ghost jumpscares)
  - [ ] 11.1 Ghost component: Kiro ghost sprite (official brand asset) as a glowing billboard, with appear/vanish shader fade.
  - [ ] 11.2 `canScare` guard + scheduler (first at 45 s, then random 60–150 s, retry every 3 s, max 5/session); unit test with fake timers.
  - [ ] 11.3 Variant `rush`: fly at camera, "BOO!", 0.3 s camera shake, chromatic aberration spike, bulb blackout flicker, stinger + duck music.
  - [ ] 11.4 Variant `peek`: half-out from behind a random rail hand; vanishes with a whisper on hover or after 4 s.
  - [ ] 11.5 Variant `reflection`: faint ghost in the slab reflection; fades when the user rotates.
  - [ ] 11.6 Variant `bag`: ghost pops out of the cart bag icon (only if cart > 0).
  - [ ] 11.7 Discount drop (~30%): floating `BOO10` tag; click applies 10% off with a small laugh.
  - [ ] 11.8 Scares setting On/Gentle/Off (Gentle = peek/reflection only, no shake, quieter); Gentle by default with reduced motion.
  - [ ] 11.9 Hidden ghost easter egg on one hook (once per session).
  - _Requirements: 8.1–8.8_

- [ ] 12. Cart, wishlist and demo checkout
  - [ ] 12.1 Add to cart: `thumbs_up` → butcher-paper wrap shader reveal → twine → parcel arcs into the bag icon; bag shakes and count increments.
  - [ ] 12.2 Wishlist: toe tag tied on the hand; morgue-drawer slide-out listing saved sets.
  - [ ] 12.3 Cart panel: lines, quantity, discount, total; unit tests for totals and discount.
  - [ ] 12.4 Demo checkout form (no real payment), wax-seal stamp over the summary, clear "Demo order – no payment taken" message.
  - _Requirements: 10.1–10.6_

- [ ] 13. Splash, empty and error states
  - [ ] 13.1 Splash: title, flickering bulb, finger-drumming loader with progress, "Enter if you dare".
  - [ ] 13.2 404 with crawling hand; empty cart with hand crawling out of the bag.
  - [ ] 13.3 WebGL-unavailable 2D fallback grid using pre-rendered product PNGs.
  - [ ] 13.4 Asset/audio failure handling per design.md.
  - _Requirements: 1.1–1.4, 12.1–12.3_

- [ ] 14. Compare view (stretch)
  - [ ] 14.1 Two hands palm-down side by side with tags; drag rotates both together.
  - _Requirements: 11.1_

- [ ] 15. Polish, accessibility and performance pass
  - [ ] 15.1 Tune every timing in `timings.ts` for weight and settle; verify no material pop on any swap.
  - [ ] 15.2 Keyboard-only walkthrough of the whole journey; focus rings; contrast check.
  - [ ] 15.3 Reduced-motion walkthrough of the whole journey.
  - [ ] 15.4 Performance: KTX2 textures, preload, shadow limits; confirm ~60 fps on the Rail and < 4 s to interactive.
  - _Requirements: 13.1–13.5_

- [ ] 16. Submission
  - [ ] 16.1 Add a Kiro agent hook (e.g. on save of `src/**/*.tsx`, run lint + tests; or on change to `products.json`, regenerate the 2D fallback images list) and commit `.kiro/`.
  - [ ] 16.2 Deploy to Vercel/Netlify.
  - [ ] 16.3 README: what Hangnail is, Costume Contest category, how specs/steering/hooks were used, how to run, asset credits.
  - [ ] 16.4 Record the demo video showing: rail sway + hover, select/reach, rotate, skin flush, shape/length morph, finger-walk swap, a ghost scare with discount drop, add to cart wrap, wax-seal checkout.
  - _Requirements: 14.1–14.4_
