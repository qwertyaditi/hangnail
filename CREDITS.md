# Credits

Hangnail is released under the MIT License (see `LICENSE`).

Hand model: "generic-hand" from @webxr-input-profiles/assets, © 2019 Amazon, MIT License — https://github.com/immersive-web/webxr-input-profiles

## Audio (self-made, synthesised)

All music layers and sound effects are **synthesised at runtime with Tone.js
synths and patches** — no audio files are bundled or downloaded. The ambient
drone, the reactive layers, and the stingers (reach, wax seal, scare, laugh)
are generated in code (`src/audio/AudioDirector.ts`, `src/audio/soundMap.ts`);
`public/audio/` holds only a `.gitkeep`. This audio is original to the project
and covered by the repository's MIT licence.

## Third-party assets

The hand model (`public/models/hand.glb`) is the only bundled third-party asset;
it is listed below. All audio is synthesised (see above) and the ghost is a
procedural placeholder (see below), so no third-party textures, audio, or fonts
are bundled.

When assets are added, every third-party asset must be either CC0 or under a
licence compatible with MIT redistribution, and must be listed here with:

- the asset file,
- its source and author,
- its licence,
- a link to the licence terms.

Kiro ghost artwork may only be used from Kiro's official brand assets, following
Kiro's brand guidelines.

## Ghost placeholder

The jumpscare ghost (`src/scares/Ghost.tsx`) is a simple stylised placeholder
rendered procedurally in a shader: a rounded sheet-ghost silhouette with a soft
accent-green glow and two eyes, billboarded to face the camera with an
appear/vanish dissolve. No official Kiro brand ghost asset is bundled
(`public/ghost/` holds only a `.gitkeep`).

To ship the real artwork, drop Kiro's official brand ghost sprite into
`public/ghost/` and swap the procedural `shaderMaterial` in `Ghost.tsx` for a
textured material. Use only Kiro's official brand assets, under Kiro's brand
guidelines; do not substitute any other brand.

## Scope notes

Task 14 (the optional compare-view stretch goal) was skipped. Product PNG
pre-render, the live Vercel/Netlify deploy, the demo video recording, and
dropping in the official Kiro ghost art are documented manual/deferred steps.
See the "Skipped and deferred items" section of `README.md`.
