import Scene from '../scene/Scene';

/**
 * App shell. Mounts the single full-screen R3F scene (the cold room). HTML
 * overlay views (splash, rail panels, cart, toggles) are layered on top by
 * later features.
 */
export default function App(): JSX.Element {
  return (
    <main className="app-canvas">
      <Scene />
    </main>
  );
}
