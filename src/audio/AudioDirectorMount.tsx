/**
 * AudioDirectorMount (task 10, wiring): a render-less effect component that
 * connects the AudioDirector singleton to React. It subscribes to the event bus
 * and the store (view + sound settings), forwards each signal to the director,
 * and unsubscribes on unmount. All node-graph logic stays in src/audio; this
 * file only routes events.
 *
 * It does NOT unlock audio - that happens on the splash Enter gesture (see
 * SplashEnter). Until unlock(), every director method is an inert no-op, so
 * mounting this component creates no AudioContext and makes no sound.
 */

import { useEffect } from 'react';
import { on } from '../app/event-bus';
import { useStore } from '../store/store';
import { audioDirector } from './AudioDirector';

export default function AudioDirectorMount(): null {
  useEffect(() => {
    // --- event bus -> one-shots + motion reactivity + ducking ---------------
    const unsubscribers = [
      on('hand:hover', (e) => {
        if (e.hovering) audioDirector.playForEvent('hand:hover');
      }),
      on('rail:filter', () => audioDirector.playForEvent('rail:filter')),
      on('motion:reach', () => audioDirector.playForEvent('motion:reach')),
      on('idle:tap', () => audioDirector.playForEvent('idle:tap')),
      on('cart:wrap', () => audioDirector.playForEvent('cart:wrap')),
      on('checkout:seal', () => audioDirector.playForEvent('checkout:seal')),
      on('scare:peek', () => audioDirector.playForEvent('scare:peek')),
      on('scare:fire', () => {
        audioDirector.playForEvent('scare:fire');
        audioDirector.duck();
      }),
      on('walk:step', (e) => audioDirector.playWalkStep(e.step, e.finger)),
      on('motion:start', () => audioDirector.motionStart()),
      on('motion:end', () => audioDirector.motionEnd()),
    ];

    // --- store.view -> music bed mix ----------------------------------------
    audioDirector.setView(useStore.getState().view);
    const unsubView = useStore.subscribe((state, prev) => {
      if (state.view !== prev.view) audioDirector.setView(state.view);
    });

    // --- store.settings.sound / volume -> master ----------------------------
    const applySettings = (sound: boolean, volume: number): void => {
      audioDirector.setEnabled(sound);
      audioDirector.setVolume(volume);
    };
    const initial = useStore.getState().settings;
    applySettings(initial.sound, initial.volume);
    const unsubSettings = useStore.subscribe((state, prev) => {
      if (state.settings.sound !== prev.settings.sound || state.settings.volume !== prev.settings.volume) {
        applySettings(state.settings.sound, state.settings.volume);
      }
    });

    return () => {
      unsubscribers.forEach((off) => off());
      unsubView();
      unsubSettings();
    };
  }, []);

  return null;
}
