# Hangnail

A spooky press-on nail shop, built for the **Kiroween Costume Contest**
(category: **Costume Contest** — a Kiro-built web experience dressed up for
Halloween). The whole thing is a static 3D web app: no backend, no logins,
just a cold room and a rail of hands.

Hangnail is a 3D web experience: a cold room where press-on nail sets hang from
a butcher's rail on pale, stitched hands. Pick one and the hand unhooks and
reaches toward you; inspect it on a steel slab, recolour it, swap sets with a
finger-walk through the fog, add it to the bag wrapped in butcher paper, and
check out with a wax seal. Scares are opt-out and every spooky beat still does
a shopping job. The tone is creepy-cute, never gory.

## Stack

- Vite + React 18 + TypeScript (strict mode)
- three.js via @react-three/fiber and @react-three/drei
- @react-three/postprocessing (bloom, film grain, vignette, chromatic aberration)
- GSAP for timeline transitions; R3F `useFrame` for per-frame procedural motion
- Zustand for app state (persisted: settings, cart, wishlist)
- Tone.js for layered reactive audio, **fully synthesised** (see Audio below)
- Vitest + Testing Library for tests

Static deploy (Vercel or Netlify). No backend.

## Running

```bash
npm install         # install dependencies
npm run dev         # start the Vite dev server
npm run build       # type-check (tsc) and build for production -> dist/
npm run preview     # serve the production build locally
npm run test        # run the Vitest suite once
npm run test:watch  # run Vitest in watch mode
```

Node 22 / npm 11 is the tested toolchain. `npm run build` runs `tsc` (strict,
no `any`) before `vite build`, so a type error fails the build.

## How this was built with Kiro

Hangnail was built spec-first with Kiro. The three Kiro surfaces under `.kiro/`
are tracked in the repo so the process is reproducible:

- **Specs — `.kiro/specs/hangnail-shop/`.** `requirements.md`, `design.md` and
  `tasks.md` are the source of truth. `design.md` holds the authoritative audio
  mix table, the `soundMap`, the `canScare` scheduling guard, the scare-variant
  table, and the cart/checkout timelines. `tasks.md` is the numbered build plan
  (tasks 1–16); each task below maps to a section there. Work was done one task
  at a time, with the spec as the contract.
- **Steering — `.kiro/steering/`.** `product.md` (what the shop is and the "every
  spooky element does a shopping job, and is skippable" rule), `style.md`
  (palette, easings, motion and sound principles), and `tech.md` (strict TS,
  small typed components, all durations centralised in
  `src/transitions/timings.ts`, audio never before the first click, 60fps
  targets). Steering shaped every component so the code stays consistent with
  the design language.
- **Hooks — `.kiro/hooks/`.** `lint-test-on-save.kiro.hook` runs the Vitest
  suite whenever a file under `src/` is saved, so a change that breaks a view
  (hand, rail, slab, scare, cart) is caught before it is committed. It is an
  `askAgent` hook: on save it asks the agent to run `npm run test` and report
  any failing specs.

## Audio (synthesised, no downloads)

All music layers and sound effects are generated at runtime with **Tone.js
synths and patches** — there are no audio files in the repo. This is a
deliberate design choice: `src/audio/AudioDirector.ts` and `src/audio/soundMap.ts`
build the ambient drone, the reactive layers and the stingers (reach, wax seal,
scare, laugh) from oscillators and noise, so `public/audio/` stays empty and
nothing is fetched over the network. Audio is unlocked on the first user
gesture (`Tone.start()` on the splash **Enter**), never before.

## The `?demo=1` flag

Add `?demo=1` to the URL (for example `http://localhost:5173/?demo=1`) to put
the shop in **demo / recording mode**. It is a recording aid and changes the
ghost scheduler in exactly three ways:

- the **first ghost scare fires 20 seconds** after you enter the shop,
- then a scare fires **every 40 seconds** thereafter (the normal random
  60–150s window and the 5-per-session cap are lifted in demo mode), and
- **every** scare **always drops the BOO10 discount tag** (10% off), instead of
  the normal ~30% chance.

Every other safety guard still applies: no scares when sound/scares are off, and
none on the splash or checkout screens, mid-transition, mid-drag, or within 10s
of your last interaction. Use `?demo=1` to force a scare on cue while recording
the demo video (see the shot list below).

## Demo video — script / shot list

> **Manual step.** Video cannot be recorded in this environment, so the actual
> screen capture is left to the author. Run with `?demo=1` so the ghost scare
> fires on a predictable cadence. Suggested length: ~60–75s.

Record at 1080p, sound on, with `?demo=1` in the URL:

1. **Splash & enter.** Title card, the flickering warm bulb, the finger-drumming
   loader. Click **Enter if you dare** (this unlocks audio).
2. **Rail sway + hover.** The lit rail of hanging hands swaying. Move the cursor
   over a hand so its butcher-paper tag flips up and reveals the set (hover-only;
   the tag is hidden until you hover).
3. **Select & reach.** Click a hand. It unhooks and reaches toward the camera.
4. **Rotate on the slab.** On the steel slab, drag to rotate the hand and inspect
   the nails.
5. **Skin flush.** Trigger the skin recolour so the hand flushes a new tone.
6. **Shape & length morph.** Change the nail shape and length; watch the nails
   morph and the price update.
7. **Finger-walk swap.** Swap to another set and watch the hand finger-walk
   through the fog to bring the new one in.
8. **Ghost scare + discount drop.** Wait for the demo scare (~20s in, then every
   40s). A ghost rushes/peeks and the **BOO10** discount tag drifts down — click
   it to apply 10% off.
9. **Add to cart.** Add the set to the bag; it wraps in butcher paper.
10. **Checkout.** Open the cart and check out with the **wax-seal** confirmation.
11. **Outro.** Linger on the cold room; optionally show the sound toggle and the
    scares setting to make the point that everything is skippable.

## Deploying (manual step)

Hangnail is a static SPA; `npm run build` emits everything to `dist/`. Deploy
config is included for both hosts, but **the live deploy is a manual step** — no
credentials or network access are wired up here.

**Vercel** (`vercel.json`): build `npm run build`, output `dist`, SPA rewrite to
`/index.html`.

```bash
npm i -g vercel        # once
vercel                 # preview deploy, or `vercel --prod` for production
```

Or import the repo in the Vercel dashboard — the framework preset is Vite and
`vercel.json` supplies the build command, output dir and rewrite.

**Netlify** (`netlify.toml`): build `npm run build`, publish `dist`, SPA
redirect to `/index.html`.

```bash
npm i -g netlify-cli   # once
netlify deploy         # draft deploy, or `netlify deploy --prod`
```

Or connect the repo in the Netlify dashboard — `netlify.toml` supplies the
build command, publish dir and redirect.

## Project layout

```
src/
  app/            App shell, event bus
  scene/          R3F canvas, lighting, fog, postprocessing, camera rig
  hand/           Hand model loader, materials, animation controller
  rail/           Meat rail, hooks, sway physics, filters
  slab/           Inspect view, customisation panel
  transitions/    Timings and reach / finger-walk / wrap timelines
  audio/          AudioDirector, synthesised stems and stingers
  scares/         GhostDirector, ghost, scare variants, discount tag, scheduler
  cart/           Cart math, butcher-paper wrap, wax-seal checkout, wishlist
  data/           Products and shared types
  store/          Zustand store
  ui/             HTML overlay components (tags, panels, toggles, fallbacks)
public/
  models/ textures/ audio/ ghost/
```

## Error, empty and fallback states

- **Splash:** title, flickering warm bulb and a finger-drumming loader whose fill
  tracks real asset load progress (drei `useProgress`). "Enter if you dare"
  unlocks audio on the first gesture and reveals the lit rail.
- **404:** an unknown URL shows a crawling hand with a "Back to the rail" link.
- **Empty cart:** a hand crawls out of the (empty) bag with a prompt to browse.
- **No WebGL:** when the browser cannot create a WebGL context, a 2D grid of all
  12 sets (name, price, finish, swatch colours, tagline) renders instead of the
  Canvas so the shop is still usable.
- **Asset load failure:** a keyboard-dismissable toast, "Something went missing
  from the cold room", with a Retry that remounts the suspended 3D subtree.
- **Audio failure:** sound is silently disabled and the toggle shows "off".

## Credits & assets

See `CREDITS.md` for the full list. In short:

- **Hand model (`public/models/hand.glb`)** — the base hand mesh/rig the shop
  loads and re-skins. See `CREDITS.md` for its source and licence.
- **Audio** — self-made, **synthesised at runtime with Tone.js** (no files).
- **Ghost** — a **stylised placeholder** rendered procedurally (no official Kiro
  brand asset is bundled). To ship the real artwork, drop Kiro's official brand
  ghost sprite into `public/ghost/` and swap the procedural material in
  `src/scares/Ghost.tsx`. Use only Kiro's official brand assets under Kiro's
  brand guidelines.

## Skipped and deferred items

These are intentionally out of scope for this build:

- **Task 14 — compare view (skipped).** The optional stretch goal of comparing
  two sets side by side on the slab was skipped to stay within scope. The rest
  of the slab flow (inspect, recolour, shape/length, finger-walk swap) is
  complete.
- **Product PNG pre-render (deferred).** The 2D no-WebGL fallback is meant to use
  images pre-rendered offline from the 3D scene. There is no offline render
  harness here, so the fallback grid is driven by `products.json` with colour
  swatches standing in for per-set imagery. Wiring in pre-rendered PNGs is a
  drop-in follow-up (replace the swatch block in `src/ui/ProductGrid.tsx`).
- **`bulb_buzz` audio loop (deferred).** design.md lists a bulb-buzz loop whose
  gain tracks the warm bulb's flicker. The flicker is computed per frame inside
  the render loop in `src/scene/Lighting.tsx` (noise plus pointer proximity plus
  the rush blackout envelope); tying a Tone.js gain to that exact value would
  mean pushing the per-frame intensity across the event bus into the
  AudioDirector every frame, coupling the render loop to the audio graph. That
  is disproportionate to a background buzz, so it is left as a minor audio-polish
  follow-up. All other audio layers and one-shots in the spec are implemented.
- **Live deploy (manual).** Deploy config is provided; running the actual
  Vercel/Netlify deploy is a manual step (no credentials/network here).
- **Demo video recording (manual).** The shot list above is ready; the capture
  itself is a manual step.
- **Official Kiro ghost art (manual).** A stylised placeholder ships today; drop
  in the official brand asset to replace it.

## Licensing

MIT (see `LICENSE`). Third-party assets are tracked in `CREDITS.md`; each must
be CC0 or licence-compatible.
