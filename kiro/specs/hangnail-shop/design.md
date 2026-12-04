# Design Document

## Overview

Hangnail is a static React + React Three Fiber app. One persistent `<Canvas>` holds the whole 3D world (rail, slab, bulb, fog, ghost). HTML overlay components (tags, panels, cart, toggles) sit on top. A small set of "directors" coordinate everything that has to feel synchronised:

- **ViewDirector** — owns the current view and runs GSAP timelines for transitions.
- **HandAnimator** — per-hand animation state machine (sway, hover, reach, walk, gestures).
- **AudioDirector** — Tone.js layered music + one-shots, reacting to events.
- **GhostDirector** — schedules and runs jumpscares under strict guard rules.

They talk through a typed **event bus** so a single action (e.g. "reach started") drives animation, camera, sound and lighting together.

```mermaid
flowchart LR
  UI[HTML overlay & pointer input] --> Store[(Zustand store)]
  Store --> VD[ViewDirector]
  VD -->|GSAP timelines| Cam[Camera rig]
  VD --> HA[HandAnimator]
  HA -->|events| Bus((Event bus))
  VD -->|events| Bus
  Bus --> AD[AudioDirector]
  Bus --> GD[GhostDirector]
  Bus --> FX[Lighting & postprocessing]
  GD --> Ghost[Ghost component]
  GD --> AD
```

## Views and state

```ts
type View = 'splash' | 'rail' | 'slab' | 'compare' | 'checkout';

interface AppState {
  view: View;
  transitioning: boolean;
  selectedProductId?: string;
  customisation: { skinTone: string; shape: NailShape; length: number; accents: Partial<Record<Finger, string>> };
  filters: { shapes: NailShape[]; colourFamilies: string[]; finishes: Finish[]; price: [number, number] };
  cart: CartLine[]; wishlist: string[]; discountCode?: string;
  settings: { sound: boolean; volume: number; reduceMotion: boolean; scares: 'on' | 'gentle' | 'off' };
  seenFirstReach: boolean; seenFirstWalk: boolean;   // for shortened repeat transitions
  lastInteractionAt: number; isDragging: boolean; scaresThisSession: number;
}
```

`View` transitions:

```mermaid
stateDiagram-v2
  [*] --> splash
  splash --> rail: Enter (unlock audio)
  rail --> slab: select (unhook + reach)
  slab --> slab: swap set (drop + finger-walk + reach)
  slab --> rail: back (reverse reach + rehang)
  slab --> compare: compare
  compare --> slab
  slab --> checkout: open cart / checkout
  rail --> checkout
  checkout --> rail
```

## Data model (`src/data/products.json`)

```ts
type NailShape = 'square' | 'round' | 'almond' | 'coffin' | 'stiletto';
type Finish = 'gloss' | 'matte' | 'chrome' | 'iridescent' | 'glitter';
type Finger = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

interface Product {
  id: string; name: string; price: number;
  defaultShape: NailShape; defaultLength: number;  // 0..1
  finish: Finish; colourFamily: string;
  nails: Record<Finger, { colour: string; texture?: string }>; // per-nail design
  palette: string[];    // colours offered for accent nails
  tagline: string;      // printed on the butcher's tag
}
```
Ship 10–12 products to fill the rail.

## The hand asset

- One rigged GLB (`public/models/hand.glb`), Draco-compressed, built/adapted in Blender.
- **Bones**: wrist, and 3 bones per finger + thumb (standard hand rig).
- **Meshes**: `skin`, `stitches` (thread ring at the wrist), and 5 nail submeshes `nail_thumb … nail_pinky`.
- **Shape keys on each nail**: `round`, `almond`, `coffin`, `stiletto` (base = square), and `length`. Shape morphing = tweening morph target influences.
- **Baked animation clips** (NLA actions exported in the GLB):
  - `idle_relaxed`, `curl_anticipate`, `reach`, `twitch`, `finger_walk_cycle`, `thumbs_up`, `point`, `beckon`, `nail_tap`, `crawl`.
- Procedural motion (not baked): hook sway, wrist follow during drag, walk translation across the slab.

### Materials
- **Skin**: `MeshPhysicalMaterial` — base pale grey, `sheen` for waxiness, `thickness` + `transmission` (low) for fake SSS, normal map for veins/creases. A custom `onBeforeCompile` chunk adds a `uFlush` uniform (0→1) and `uTone` colour; a gradient driven by the mesh's local Y (wrist → fingertips) blends grey→tone. This is the "bring it to life" effect.
- **Stitches**: dark rough material + normal map for thread twist.
- **Nails**: one material per nail, created from a small factory by `Finish`:
  - gloss: clearcoat 1, roughness 0.15
  - matte: clearcoat 0, roughness 0.8
  - chrome: metalness 1, roughness 0.05, envMap intensity high
  - iridescent: iridescence 1, iridescenceIOR 1.3
  - glitter: sparkle normal map + emissive flecks picked up by bloom
- Materials are cached by `(productId, finger, finish)` and reused across rail instances.

### Rail rendering
- **Sideways perspective:** the rail runs along the X axis across the screen; the camera looks at it side-on at roughly hook height, slightly below, so hands hang fingers-down in a row like a butcher's rail. Each hand's resting yaw is profile (thumb side to camera) plus ~15° toward the camera so nails stay readable. Yaw is a spring value: rest = profile, hover target = 45°, select target = 90° (facing camera).
- Rail hands use the same GLB cloned with `SkeletonUtils.clone`; skin material shared, nail materials per product.
- Hooks are `InstancedMesh`.
- Hands further than N units from the camera use a cheaper skin material and skip shadows (simple LOD).

## Motion design

### Hook sway (procedural)
Each hand is a damped pendulum around its hook pivot:
`θ'' = -k·θ - c·θ' + impulse`, with per-hand random phase and slight k variation. Rail scroll velocity adds an impulse proportional to acceleration, so hands swing when the rail moves and settle when it stops.

### Select → reach timeline (GSAP)
| t (first time) | event |
|---|---|
| 0.00 | hand turns on its hook from profile to face the camera (yaw spring → 90°), hook creak; others dim + depth-of-field ramps |
| 0.30 | `curl_anticipate` (fingers curl) |
| 0.50 | hand lifts off the hook (small upward pop) |
| 0.60 | `reach` clip + hand tween toward a point in front of camera, ease `back.out(1.4)`; whoosh; heartbeat layer up |
| 1.35 | overshoot settle; camera dolly finishes |
| 1.60 | hand rotates palm-down onto the slab; UI panel fades in |
Repeat-time: all times × 0.5. Any click → `timeline.progress(1)`.

### Swap set → finger walk timeline
| t | event |
|---|---|
| 0.00 | hand lowers to stand on its fingertips at the back of the slab (camera stays) |
| 0.20 | hand tween away into the fog; at 0.45 it's dim/out of focus → **swap nail materials here** |
| 0.50 | `finger_walk_cycle` loops while the hand translates toward the camera; each fingertip contact fires `walk:step` (knuckle crackle + tiny camera bob) |
| 1.15 | `reach` toward the camera, whoosh |
| 1.50 | settle palm-down, reveal new tag |
Repeat-time: skip the walk-away, start from a short 2-step walk (≈0.8 s).

### Add to cart
`thumbs_up` (0.4 s) → butcher-paper mesh wraps around the hand (shader-driven reveal along a wrap axis, 0.5 s) → twine tie + rustle → parcel arcs to the bag icon (HTML overlay position projected into 3D) → bag shakes and its count increments.

### Reduced motion
`timings.ts` exports a `motion()` helper; when reduced motion is on, every timeline is replaced with a 250 ms opacity crossfade, camera shake/bob is disabled, and sway amplitude drops to 20%.

## Audio design (AudioDirector)

Built on Tone.js. Unlocked by `Tone.start()` on the splash "Enter" click.

### Music bed (looping, tempo-free ambient, all in the same key, e.g. D minor)
| Layer | Content | Rail | Slab | Checkout |
|---|---|---|---|---|
| drone | low detuned pad / cello drone | 0 dB | -3 dB | -6 dB |
| musicbox | slow detuned music-box melody | -6 dB | 0 dB | -4 dB |
| heartbeat | soft low pulse | -∞ | -12 dB | -∞ |
| whisper | airy high pad / breathy noise | -10 dB | -14 dB | -∞ |

- View change → each layer's `Volume` ramps to its target over 1.5 s.
- `motion:start` (reach/walk) → heartbeat to -4 dB and a low-pass filter on the bed opens from 1.2 kHz to 6 kHz; `motion:end` → back over 1 s.
- Stems are CC0 audio loops (e.g. from Freesound/Pixabay, verified licence) **or** generated live with Tone.js synths (no licensing risk — preferred fallback).

### One-shots (Tone.Player pool, ±5% pitch, ±2 dB random)
`creak`, `chain`, `knuckle_crackle` (3 variants, one per walk step), `whoosh`, `nail_tap`, `paper_rustle`, `twine`, `wax_stamp`, `ghost_boo`, `ghost_whisper`, `bulb_buzz` (loop, gain follows flicker).

### Event → sound map
```ts
const soundMap: Record<AppEvent['type'], SoundSpec> = {
  'hand:hover': 'creak', 'rail:filter': 'chain', 'motion:reach': 'whoosh',
  'walk:step': 'knuckle_crackle', 'idle:tap': 'nail_tap', 'cart:wrap': ['paper_rustle','twine'],
  'checkout:seal': 'wax_stamp', 'scare:fire': 'ghost_boo', 'scare:peek': 'ghost_whisper',
};
```
Ducking: on `scare:fire` the music bus ramps -8 dB in 50 ms and returns over 1.2 s.

## Ghost jumpscares (GhostDirector)

### Scheduling
```ts
function canScare(s: AppState, now: number) {
  return s.settings.scares !== 'off'
    && s.view !== 'splash' && s.view !== 'checkout'
    && !s.transitioning && !s.isDragging
    && now - s.lastInteractionAt > 10_000
    && s.scaresThisSession < 5;
}
```
- First eligible check at 45 s after entering; then next attempt = now + random(60, 150) s. If `canScare` is false, retry every 3 s until it passes.
- Variant picked by weighted random, filtered by view and setting (`gentle` → peek/reflection only).

### Variants
| Variant | Where | What happens | Duration |
|---|---|---|---|
| `rush` | rail/slab | Ghost sprite/mesh flies from the fog straight at the camera, fills the screen, "BOO!", camera shake 0.3 s, chromatic aberration spike, bulb blackout flicker | 1.2 s |
| `peek` | rail | Ghost slides half out from behind a random hanging hand; vanishes with a whisper when hovered or after 4 s | ≤ 4 s |
| `reflection` | slab | Ghost appears faintly in the slab's glossy reflection behind the hand (planar reflection / mirror plane), fades when the user rotates | ≤ 3 s |
| `bag` | any with cart > 0 | Ghost pops out of the cart bag icon (HTML/CSS + sound) | 1 s |

- ~30% of scares spawn a **discount tag** (`BOO10`) that floats down; clicking it applies 10% off and plays a tiny laugh. Ties the scare to a shopping action.
- Easter egg: a tiny ghost hidden in one hook; clicking triggers `rush` once per session.
- Ghost artwork: Kiro's official ghost brand asset as a billboard sprite with a soft glow, or a simple low-poly ghost in Kiro's style if 3D is wanted — follow Kiro brand guidelines.

## Lighting & postprocessing
- Ambient very low; one hemisphere fill (cold); **bulb** = SpotLight (warm, shadows on, 1024 map) attached to a swinging pendulum; flicker = noise-driven intensity; rim light = cold DirectionalLight from behind.
- Fog: `FogExp2` cold teal; dust = `Points` in the bulb cone.
- EffectComposer: Bloom (luminance threshold high), Noise (film grain, 0.08), Vignette, ChromaticAberration (offset driven by a `uScareFx` value, 0 at rest), DepthOfField (enabled only during select/swap).

## Accessibility
- An offscreen-but-focusable HTML list mirrors the rail (one button per product) — keyboard selection drives the same timelines.
- Settings menu: Sound, Volume, Reduce motion, Scares (On/Gentle/Off).
- All overlay text ≥ 4.5:1 contrast; focus rings in accent green.

## Performance
- Draco GLB, KTX2 textures, `drei/Preload`, `useGLTF.preload`.
- Preload the next/previous product's nail textures when a hand is hovered or selected.
- Cap DPR at 2; drop to 1.5 automatically with `drei/PerformanceMonitor` if FPS dips.
- Shadows only from the bulb, only on the nearest 3 hands and the slab.

## Error handling
- Asset load failure → toast "Something went missing from the cold room" + retry; products still listed via the 2D fallback.
- No WebGL → 2D fallback grid (product images rendered offline from the 3D scene and saved as PNGs).
- Audio failure → silently disable sound and show the toggle as off.

## Testing strategy
- Unit tests (Vitest): `canScare` guard, scare scheduling with fake timers, cart totals and discount, filter logic, `motion()` reduced-motion helper.
- Component tests (Testing Library): keyboard navigation of the rail mirror list, settings persistence.
- Manual QA checklist per transition: no material pop, skippable, reduced-motion path, sound sync.
- Performance check with the R3F perf monitor on a mid-range laptop.
