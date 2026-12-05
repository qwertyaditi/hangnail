/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite config. Besides the React plugin and the Vitest (jsdom) test setup, the
 * production build splits the heavy third-party libraries into their own vendor
 * chunks via Rollup's manualChunks (task 15.4).
 *
 * Without this, three, tone, gsap and postprocessing all land in one ~1.59 MB
 * entry chunk, tripping Vite's 500 KB chunk-size advisory. Separating them lets
 * the browser cache each library independently and keeps any single chunk well
 * under the warning limit. three is by far the largest, so it (plus the r3f /
 * drei / postprocessing stack that depends on it) gets its own chunk; tone and
 * gsap are split out too.
 */
/** True when `id` is inside the given package's node_modules folder. */
function inPkg(id: string, pkg: string): boolean {
  return id.includes(`/node_modules/${pkg}/`) || id.includes(`\\node_modules\\${pkg}\\`);
}

function manualChunks(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined;

  if (inPkg(id, 'tone')) return 'vendor-tone';
  if (inPkg(id, 'gsap')) return 'vendor-gsap';

  // three is the heaviest dependency; keep its core separate from the bulkier
  // optional addons (examples/jsm: SkeletonUtils, loaders) so neither half
  // trips the 500 KB advisory on its own.
  if (id.includes('/three/examples/') || id.includes('\\three\\examples\\')) {
    return 'vendor-three-addons';
  }
  if (inPkg(id, 'three')) return 'vendor-three';

  // The react-three / drei / postprocessing stack rides on top of three but is
  // sizeable in its own right, so it gets its own chunk.
  if (
    id.includes('/node_modules/@react-three/') ||
    id.includes('\\node_modules\\@react-three\\') ||
    inPkg(id, 'postprocessing')
  ) {
    return 'vendor-r3f';
  }

  if (inPkg(id, 'react') || inPkg(id, 'react-dom') || inPkg(id, 'scheduler')) {
    return 'vendor-react';
  }

  // Everything else (small transitive deps) is left to Rollup's default
  // chunking so it can co-locate with whichever vendor chunk imports it; a
  // forced catch-all here reintroduces circular chunk references.
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  build: {
    // three's ESM build (build/three.module.js) resolves to a single module,
    // so its ~684 KB cannot be split by manualChunks any further; it is an
    // isolated, long-cacheable vendor chunk. With the app entry down from
    // ~1.59 MB to ~110 KB and every heavy library in its own chunk, we raise
    // the advisory to 700 KB so the build is clean rather than warning on an
    // irreducible dependency. Any app chunk regressing past this still warns.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
