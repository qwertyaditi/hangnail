---
inclusion: always
---

# Visual, motion and sound style guide

## Palette
- Background: near-black cold blue `#0b0d10` → `#151a1f`
- Fog: desaturated teal-grey `#2a3236`
- Skin (default): pale grey `#b9bcbf` with cool subsurface tint
- Stitches: dark waxed thread `#2b1f1a`
- Bulb light: warm sodium `#ffcf8a` (the only warm light — draws the eye)
- Butcher paper: `#c9a87c`; twine `#8a6f4e`
- Accent / CTA: sickly green `#9be36d`; danger/discount: `#e3463b`

## Typography
- Display: a condensed, slightly distressed serif (e.g. "IM Fell English" or similar OFL font)
- Tags/labels: typewriter mono (e.g. "Special Elite", OFL)
- UI body: clean sans for readability (e.g. "Inter")

## The hand (most important visual)
- Pale grey, slightly waxy skin: `MeshPhysicalMaterial` with sheen + subtle transmission/thickness for fake subsurface scattering.
- Visible **stitch line around the wrist**: a ring of thread geometry plus a normal map for the puckered seam.
- Faint vein detail and knuckle creases via normal + roughness maps.
- Nails are **separate submeshes** (`nail_thumb`, `nail_index`, `nail_middle`, `nail_ring`, `nail_pinky`) so each can take its own material.
- Nail materials: high clearcoat gloss by default; variants for matte, chrome (metalness 1, low roughness), iridescent (iridescence), glitter (sparkle normal map + bloom).
- Strong **rim light** from behind so the hand silhouette reads against the dark.

## Scene
- A cold room: tiled back wall barely visible through fog, a long steel rail with hooks, a single swinging bulb.
- Floating dust particles in the bulb's light cone.
- Postprocessing: subtle film grain, vignette, light bloom on bulb and glitter, tiny chromatic aberration only during scares and transitions.

## Motion principles
- **Weighty, not floaty.** Hands have mass: they swing and settle with damped spring motion.
- **Anticipation → action → settle.** Every big move has a small wind-up (fingers curl before the reach) and an overshoot that settles.
- Easing: `power3.inOut` for camera, `back.out(1.4)` for reaches, springs for sway.
- Big transitions ≤ 1.6 s first time, ≤ 0.8 s on repeat, always skippable by click.
- Nothing blocks input for longer than the transition itself.

## Sound principles
- Music is a **bed of layers** that crossfade with the view, not separate tracks that cut.
- Every major movement has a matching sound (creak, chain clank, bone crackle, paper rustle).
- Default master volume is moderate; sound toggle always visible top-right.
- Duck music by ~8 dB under jumpscare stingers.

## Accessibility
- "Reduce motion" toggle (also auto from OS setting): replaces walks/reaches with crossfades, disables camera shake, makes scares a gentle peek.
- "Scares" toggle: on / gentle / off.
- All UI is keyboard reachable; 3D selections mirrored by focusable HTML buttons.
- Text contrast ≥ 4.5:1 despite the dark theme.
