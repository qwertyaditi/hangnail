/**
 * AssetBoundary (task 13.4): a React error boundary that wraps the suspended 3D
 * subtree (the hand GLB + its textures). drei's loaders throw on a failed
 * fetch; without a boundary that would blank the whole Canvas. Instead we catch
 * it, emit `asset:failed` so the DOM shell can raise the "Something went missing
 * from the cold room" retry toast, and render nothing in-scene (the rest of the
 * cold room stays up and the 2D product grid remains reachable).
 *
 * Retry is driven from the toast: the shell bumps a `key` on this boundary so
 * React remounts the subtree and drei re-attempts the load.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { emit } from '../app/event-bus';

export interface AssetBoundaryProps {
  children: ReactNode;
}

interface AssetBoundaryState {
  failed: boolean;
}

export default class AssetBoundary extends Component<AssetBoundaryProps, AssetBoundaryState> {
  constructor(props: AssetBoundaryProps) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): AssetBoundaryState {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Tell the DOM shell to offer a retry. The boundary itself renders nothing.
    emit({ type: 'asset:failed' });
  }

  render(): ReactNode {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
