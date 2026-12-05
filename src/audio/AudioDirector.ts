/**
 * AudioDirector (task 10): a lazily-built Tone.js graph that produces ALL sound
 * from synths/patches - there are no audio files anywhere in the pipeline (user
 * requirement; design.md lists synth generation as the preferred fallback).
 *
 * Hard rule: nothing in this module may create an AudioContext or make a sound
 * until `unlock()` is called from the first user gesture (the splash Enter
 * click). The Tone.js nodes are created inside `unlock()`, never at module
 * load, so importing this file in tests or before the click is inert.
 *
 * Graph:
 *
 *   layers (drone/musicbox/heartbeat/whisper)
 *        -> each layer Volume -> bedFilter (low-pass) -> musicBus (Volume, ducked)
 *   one-shots -> oneShotBus (Volume)
 *   musicBus + oneShotBus -> master (Volume+Gain, bound to settings) -> destination
 */

import * as Tone from 'tone';
import {
  AUDIO_DUCK_RECOVER,
  AUDIO_SCARE_DUCK_MS,
  AUDIO_VIEW_RAMP,
} from '../transitions/timings';
import {
  SILENT_MIX,
  SOUND_MAP,
  crackleVariantFor,
  mixForView,
  randomDetuneCents,
  randomGainDb,
  type LayerMix,
  type MusicLayer,
  type OneShotName,
  type SoundSpec,
} from './soundMap';

/** Bed filter sweep targets (Hz), design.md: 1.2 kHz at rest -> 6 kHz on motion. */
const FILTER_REST_HZ = 1200;
const FILTER_OPEN_HZ = 6000;
/** Heartbeat target while a motion is active (design.md: ~ -4 dB). */
const HEARTBEAT_MOTION_DB = -4;
/** Default scare duck depth in dB (design.md: -8 dB). */
const DEFAULT_DUCK_DB = 8;

interface Layers {
  drone: { synth: Tone.PolySynth; volume: Tone.Volume; loop: Tone.Loop };
  musicbox: { synth: Tone.Synth; volume: Tone.Volume; loop: Tone.Loop };
  heartbeat: { synth: Tone.MembraneSynth; volume: Tone.Volume; loop: Tone.Loop };
  whisper: { noise: Tone.Noise; filter: Tone.Filter; volume: Tone.Volume };
}

/** A D-minor-ish palette (Hz) shared by the generated layers. */
const DRONE_NOTES = ['D2', 'A2', 'D3'];
const MUSICBOX_MELODY = ['D5', 'F5', 'A5', 'G5', 'F5', 'A4', 'D5', 'C5'];

/**
 * The AudioDirector singleton. Stateful but defensive: every public method is a
 * no-op while the graph is unavailable (before unlock, after a failure, or
 * while muted), so callers never need to guard.
 */
class AudioDirectorImpl {
  private unlocked = false;
  private failed = false;
  private enabled = true;
  private volume = 0.7;
  private currentMix: LayerMix = SILENT_MIX;

  private master?: Tone.Volume;
  private masterGain?: Tone.Gain;
  private musicBus?: Tone.Volume;
  private oneShotBus?: Tone.Volume;
  private bedFilter?: Tone.Filter;
  private layers?: Layers;

  /** True once the graph is live and sound may be produced. */
  get isReady(): boolean {
    return this.unlocked && !this.failed;
  }

  /** True if audio initialisation has failed (so the UI shows the toggle off). */
  get hasFailed(): boolean {
    return this.failed;
  }

  /**
   * Unlock audio from a user gesture. Calls Tone.start() and builds the graph
   * exactly once. On any failure, silently disables sound and marks failed so
   * the toggle can reflect "off" (design.md error handling). Safe to call more
   * than once.
   */
  async unlock(): Promise<void> {
    if (this.unlocked || this.failed) return;
    try {
      await Tone.start();
      this.buildGraph();
      this.unlocked = true;
      this.applyMasterState();
      // Start from silence; the first setView() ramps to the live mix.
      this.applyMix(SILENT_MIX, 0);
    } catch {
      this.failed = true;
      this.disposeGraph();
    }
  }

  /** Build the whole synth graph. Only called from unlock(), after Tone.start(). */
  private buildGraph(): void {
    const master = new Tone.Volume(this.dbForVolume()).toDestination();
    const masterGain = new Tone.Gain(this.enabled ? 1 : 0).connect(master);
    const musicBus = new Tone.Volume(0);
    const oneShotBus = new Tone.Volume(-2).connect(masterGain);
    const bedFilter = new Tone.Filter(FILTER_REST_HZ, 'lowpass').connect(musicBus);
    musicBus.connect(masterGain);

    // --- drone: detuned low pad ---------------------------------------------
    const droneVol = new Tone.Volume(-Infinity).connect(bedFilter);
    const droneSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', spread: 24, count: 3 },
      envelope: { attack: 3, decay: 1, sustain: 0.9, release: 6 },
      volume: -14,
    }).connect(droneVol);
    const droneLoop = new Tone.Loop((time) => {
      droneSynth.triggerAttackRelease(DRONE_NOTES, '1m', time);
    }, '1m').start(0);

    // --- musicbox: slow detuned melody --------------------------------------
    const musicboxVol = new Tone.Volume(-Infinity).connect(bedFilter);
    const musicboxSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 1.2, sustain: 0, release: 1.5 },
      detune: 6,
      volume: -8,
    }).connect(musicboxVol);
    let step = 0;
    const musicboxLoop = new Tone.Loop((time) => {
      const note = MUSICBOX_MELODY[step % MUSICBOX_MELODY.length];
      musicboxSynth.triggerAttackRelease(note, '2n', time);
      step += 1;
    }, '2n').start('2n');

    // --- heartbeat: soft low double pulse -----------------------------------
    const heartbeatVol = new Tone.Volume(-Infinity).connect(bedFilter);
    const heartbeatSynth = new Tone.MembraneSynth({
      pitchDecay: 0.08,
      octaves: 2,
      envelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 },
      volume: -6,
    }).connect(heartbeatVol);
    const heartbeatLoop = new Tone.Loop((time) => {
      heartbeatSynth.triggerAttackRelease('C1', '16n', time);
      heartbeatSynth.triggerAttackRelease('C1', '16n', time + 0.28);
    }, '1m').start(0);

    // --- whisper: airy filtered noise pad -----------------------------------
    const whisperVol = new Tone.Volume(-Infinity).connect(bedFilter);
    const whisperFilter = new Tone.Filter(2600, 'bandpass').connect(whisperVol);
    whisperFilter.Q.value = 0.7;
    const whisperNoise = new Tone.Noise({ type: 'pink', volume: -2 })
      .connect(whisperFilter)
      .start(0);

    this.master = master;
    this.masterGain = masterGain;
    this.musicBus = musicBus;
    this.oneShotBus = oneShotBus;
    this.bedFilter = bedFilter;
    this.layers = {
      drone: { synth: droneSynth, volume: droneVol, loop: droneLoop },
      musicbox: { synth: musicboxSynth, volume: musicboxVol, loop: musicboxLoop },
      heartbeat: { synth: heartbeatSynth, volume: heartbeatVol, loop: heartbeatLoop },
      whisper: { noise: whisperNoise, filter: whisperFilter, volume: whisperVol },
    };

    Tone.getTransport().start();
  }

  private disposeGraph(): void {
    this.layers?.drone.loop.dispose();
    this.layers?.musicbox.loop.dispose();
    this.layers?.heartbeat.loop.dispose();
    this.layers?.whisper.noise.dispose();
    this.layers = undefined;
    this.master?.dispose();
    this.masterGain?.dispose();
    this.musicBus?.dispose();
    this.oneShotBus?.dispose();
    this.bedFilter?.dispose();
    this.master = undefined;
    this.masterGain = undefined;
    this.musicBus = undefined;
    this.oneShotBus = undefined;
    this.bedFilter = undefined;
  }

  /** Dispose everything and stop producing sound. For teardown/tests. */
  dispose(): void {
    this.disposeGraph();
    this.unlocked = false;
  }

  // --- settings --------------------------------------------------------------

  /** Mirror store.settings.sound: mute/unmute the master without tearing down. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.applyMasterState();
  }

  /** Mirror store.settings.volume (0..1): scale the master gain. */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    this.applyMasterState();
  }

  private dbForVolume(): number {
    // Map a 0..1 volume to a musical dB curve; 0 -> silent, 1 -> 0 dB.
    if (this.volume <= 0) return -Infinity;
    return 20 * Math.log10(this.volume);
  }

  private applyMasterState(): void {
    if (!this.master || !this.masterGain) return;
    this.master.volume.rampTo(this.dbForVolume(), 0.08);
    this.masterGain.gain.rampTo(this.enabled ? 1 : 0, 0.08);
  }

  // --- music bed mix ---------------------------------------------------------

  /** Ramp the bed to the mix for a view over AUDIO_VIEW_RAMP (design.md). */
  setView(view: string): void {
    const mix = mixForView(view);
    this.currentMix = mix;
    this.applyMix(mix, AUDIO_VIEW_RAMP);
  }

  private applyMix(mix: LayerMix, ramp: number): void {
    if (!this.layers) return;
    (Object.keys(mix) as MusicLayer[]).forEach((layer) => {
      this.layers?.[layer].volume.volume.rampTo(mix[layer], ramp);
    });
  }

  // --- motion reactivity -----------------------------------------------------

  /** motion:start - raise the heartbeat and open the bed's low-pass filter. */
  motionStart(): void {
    if (!this.isReady || !this.layers || !this.bedFilter) return;
    this.layers.heartbeat.volume.volume.rampTo(HEARTBEAT_MOTION_DB, 0.3);
    this.bedFilter.frequency.rampTo(FILTER_OPEN_HZ, 0.3);
  }

  /** motion:end - restore heartbeat + filter over AUDIO_DUCK_RECOVER. */
  motionEnd(): void {
    if (!this.isReady || !this.layers || !this.bedFilter) return;
    this.layers.heartbeat.volume.volume.rampTo(this.currentMix.heartbeat, AUDIO_DUCK_RECOVER);
    this.bedFilter.frequency.rampTo(FILTER_REST_HZ, AUDIO_DUCK_RECOVER);
  }

  // --- ducking ---------------------------------------------------------------

  /**
   * Duck the MUSIC bus (not one-shots) by `amountDb` quickly, hold, then
   * recover. design.md: scare:fire ducks -8 dB in 50 ms and returns over
   * ~1.2 s. Exposed so the GhostDirector (FEAT-003) can call it directly.
   */
  duck(
    amountDb = DEFAULT_DUCK_DB,
    holdMs = AUDIO_SCARE_DUCK_MS,
    recoverMs = AUDIO_DUCK_RECOVER * 1000,
  ): void {
    if (!this.isReady || !this.musicBus) return;
    const bus = this.musicBus;
    bus.volume.rampTo(-amountDb, AUDIO_SCARE_DUCK_MS / 1000);
    const recoverSeconds = recoverMs / 1000;
    window.setTimeout(() => {
      bus.volume.rampTo(0, recoverSeconds);
    }, holdMs);
  }

  // --- one-shots -------------------------------------------------------------

  /**
   * A tiny mischievous laugh when a BOO10 discount tag is clicked (task 11.7).
   * A short staccato triad arpeggio on a bright FM voice; disposes itself after
   * it rings out. No-op until unlock(), like every other voice.
   */
  playLaugh(): void {
    if (!this.isReady || !this.oneShotBus) return;
    const bus = this.oneShotBus;
    const trim = new Tone.Volume(randomGainDb() - 2).connect(bus);
    const synth = new Tone.FMSynth({
      harmonicity: 2.2,
      modulationIndex: 5,
      envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 },
      volume: -12,
    }).connect(trim);
    const now = Tone.now();
    ['C5', 'E5', 'G5', 'E5'].forEach((note, i) => {
      synth.triggerAttackRelease(note, '32n', now + i * 0.09);
    });
    this.disposeAfter([synth, trim], 0.8);
  }

  /** Trigger the one-shot(s) mapped to an event type, if any. */
  playForEvent(type: keyof typeof SOUND_MAP): void {
    const spec = SOUND_MAP[type];
    if (spec) this.playSpec(spec);
  }

  private playSpec(spec: SoundSpec): void {
    if (Array.isArray(spec)) {
      spec.forEach((name) => this.playOneShot(name));
    } else {
      this.playOneShot(spec as OneShotName);
    }
  }

  /** Trigger a specific crackle variant for a walk step (frame-synced). */
  playWalkStep(step: number, finger: string): void {
    this.playOneShot(crackleVariantFor(step, finger));
  }

  /**
   * Build and fire a short-lived synth for a one-shot, with +/-5% pitch and
   * +/-2 dB random variation (design.md). Each voice disposes itself after it
   * rings out so the pool never leaks nodes.
   */
  private playOneShot(name: OneShotName): void {
    if (!this.isReady || !this.oneShotBus) return;
    const bus = this.oneShotBus;
    const detune = randomDetuneCents();
    const gainDb = randomGainDb();
    const now = Tone.now();

    switch (name) {
      case 'creak':
      case 'chain': {
        // Creak = tight resonant filtered noise sweep; chain = brighter + longer.
        const bright = name === 'chain';
        const trim = new Tone.Volume(gainDb).connect(bus);
        const filter = new Tone.Filter(bright ? 1800 : 700, 'bandpass').connect(trim);
        filter.Q.value = bright ? 2 : 6;
        const noise = new Tone.NoiseSynth({
          noise: { type: bright ? 'white' : 'brown' },
          envelope: { attack: 0.004, decay: bright ? 0.28 : 0.18, sustain: 0 },
          volume: bright ? -10 : -14,
        }).connect(filter);
        noise.triggerAttackRelease(bright ? 0.3 : 0.2, now);
        this.disposeAfter([noise, filter, trim], bright ? 0.8 : 0.6);
        break;
      }
      case 'knuckle_crackle_1':
      case 'knuckle_crackle_2':
      case 'knuckle_crackle_3': {
        const variant = Number(name.slice(-1));
        const trim = new Tone.Volume(gainDb - 2).connect(bus);
        const synth = new Tone.MembraneSynth({
          pitchDecay: 0.02 + variant * 0.01,
          octaves: 1.5,
          envelope: { attack: 0.001, decay: 0.07 + variant * 0.01, sustain: 0 },
          volume: -8,
        }).connect(trim);
        synth.detune.value = detune;
        synth.triggerAttackRelease(['G3', 'B3', 'D4'][variant - 1], '32n', now);
        this.disposeAfter([synth, trim], 0.4);
        break;
      }
      case 'whoosh': {
        const trim = new Tone.Volume(gainDb).connect(bus);
        const filter = new Tone.Filter(400, 'lowpass').connect(trim);
        filter.frequency.rampTo(3200, 0.35, now);
        const noise = new Tone.NoiseSynth({
          noise: { type: 'pink' },
          envelope: { attack: 0.08, decay: 0.3, sustain: 0 },
          volume: -12,
        }).connect(filter);
        noise.triggerAttackRelease(0.35, now);
        this.disposeAfter([noise, filter, trim], 0.9);
        break;
      }
      case 'nail_tap': {
        const trim = new Tone.Volume(gainDb).connect(bus);
        const synth = new Tone.MetalSynth({
          envelope: { attack: 0.001, decay: 0.08, release: 0.05 },
          harmonicity: 5.1,
          resonance: 4000,
          volume: -22,
        }).connect(trim);
        synth.detune.value = detune;
        synth.triggerAttackRelease('C6', '64n', now);
        this.disposeAfter([synth, trim], 0.4);
        break;
      }
      case 'paper_rustle': {
        const trim = new Tone.Volume(gainDb - 4).connect(bus);
        const filter = new Tone.Filter(3500, 'highpass').connect(trim);
        const noise = new Tone.NoiseSynth({
          noise: { type: 'white' },
          envelope: { attack: 0.02, decay: 0.25, sustain: 0.05, release: 0.2 },
          volume: -18,
        }).connect(filter);
        noise.triggerAttackRelease(0.3, now);
        this.disposeAfter([noise, filter, trim], 0.8);
        break;
      }
      case 'twine': {
        const trim = new Tone.Volume(gainDb).connect(bus);
        const synth = new Tone.PluckSynth({
          attackNoise: 2,
          dampening: 1800,
          resonance: 0.8,
          volume: -10,
        }).connect(trim);
        synth.triggerAttackRelease('A3', '8n', now);
        this.disposeAfter([synth, trim], 0.8);
        break;
      }
      case 'wax_stamp': {
        const trim = new Tone.Volume(gainDb).connect(bus);
        const thud = new Tone.MembraneSynth({
          pitchDecay: 0.1,
          octaves: 3,
          envelope: { attack: 0.001, decay: 0.2, sustain: 0 },
          volume: -6,
        }).connect(trim);
        thud.detune.value = detune;
        thud.triggerAttackRelease('A1', '8n', now);
        this.disposeAfter([thud, trim], 0.6);
        break;
      }
      case 'ghost_boo': {
        const trim = new Tone.Volume(gainDb + 2).connect(bus);
        const synth = new Tone.FMSynth({
          harmonicity: 1.4,
          modulationIndex: 8,
          envelope: { attack: 0.01, decay: 0.4, sustain: 0.3, release: 0.6 },
          modulationEnvelope: { attack: 0.2, decay: 0.3, sustain: 0.2, release: 0.5 },
          volume: -6,
        }).connect(trim);
        synth.detune.value = detune;
        synth.triggerAttack('A3', now);
        synth.frequency.rampTo('D3', 0.6, now);
        synth.triggerRelease(now + 0.7);
        this.disposeAfter([synth, trim], 1.6);
        break;
      }
      case 'ghost_whisper': {
        const trim = new Tone.Volume(gainDb - 4).connect(bus);
        const filter = new Tone.Filter(4000, 'bandpass').connect(trim);
        filter.Q.value = 1.4;
        const noise = new Tone.NoiseSynth({
          noise: { type: 'pink' },
          envelope: { attack: 0.15, decay: 0.5, sustain: 0.1, release: 0.4 },
          volume: -14,
        }).connect(filter);
        noise.triggerAttackRelease(0.6, now);
        this.disposeAfter([noise, filter, trim], 1.4);
        break;
      }
    }
  }

  /** Dispose a set of nodes after `seconds`, once they have finished ringing. */
  private disposeAfter(nodes: Array<{ dispose: () => void }>, seconds: number): void {
    window.setTimeout(() => {
      nodes.forEach((node) => node.dispose());
    }, seconds * 1000);
  }
}

/** The single shared AudioDirector instance. */
export const audioDirector = new AudioDirectorImpl();

export type AudioDirector = AudioDirectorImpl;
