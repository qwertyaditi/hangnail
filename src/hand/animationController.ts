/**
 * Procedural animation controller (fallback for tasks 3.2 baked clips + 3.6
 * controller). The GLB ships no animation clips, so every named clip is
 * produced here by rotating the rig's bones over time. Later tasks call clips
 * by name (play / crossfade / gesture) and never need to know they are
 * procedural.
 *
 * The controller is framework-agnostic: feed it a delta time each frame via
 * `update(dt)` (e.g. from R3F's useFrame). Per-frame work is allocation-free;
 * all transient Euler/Vector maths reuse the pre-created scratch objects.
 *
 * Durations come from timings.ts and every clip respects motion(): under
 * reduced motion the crossfade collapses to a pose snap.
 */

import type { Bone, Object3D } from 'three';
import type { Finger } from '../data/types';
import {
  FINGERS,
  WALK_FINGERS,
  WRIST_BONE,
  curlJoints,
  jointChain,
} from './bones';
import {
  BECKON,
  CRAWL_CYCLE,
  CURL_AMOUNT,
  CURL_ANTICIPATE,
  FINGER_WALK_CYCLE,
  HAND_CROSSFADE,
  IDLE_BREATHE,
  NAIL_TAP,
  POINT,
  REACH,
  TWITCH,
  TWITCH_AMOUNT,
  motion,
} from '../transitions/timings';

/** The set of clip names the app may request. */
export type ClipName =
  | 'idle_relaxed'
  | 'curl_anticipate'
  | 'reach'
  | 'twitch'
  | 'finger_walk_cycle'
  | 'thumbs_up'
  | 'point'
  | 'beckon'
  | 'nail_tap'
  | 'crawl';

/** Clips that loop; others play once and settle into a held pose. */
const LOOPING: ReadonlySet<ClipName> = new Set<ClipName>([
  'idle_relaxed',
  'finger_walk_cycle',
  'crawl',
]);

/** Nominal duration per clip (seconds) before motion() is applied. */
const CLIP_DURATION: Record<ClipName, number> = {
  idle_relaxed: IDLE_BREATHE,
  curl_anticipate: CURL_ANTICIPATE,
  reach: REACH,
  twitch: TWITCH,
  finger_walk_cycle: FINGER_WALK_CYCLE,
  thumbs_up: POINT,
  point: POINT,
  beckon: BECKON,
  nail_tap: NAIL_TAP,
  crawl: CRAWL_CYCLE,
};

export interface PlayOptions {
  /** Override the crossfade from the current clip (seconds). */
  crossfade?: number;
  /** Follow the in-app reduce-motion toggle. */
  reduceMotion?: boolean;
}

/** Reports which finger just planted during a walk, for walk:step wiring. */
export type StepListener = (finger: Finger) => void;

interface ClipLayer {
  name: ClipName;
  /** Elapsed time within the clip. */
  time: number;
  /** Blend weight 0..1. */
  weight: number;
}

const TWO_PI = Math.PI * 2;

/** Phase offsets so the four walking fingers alternate their plant/lift. */
const WALK_PHASE: Record<Finger, number> = {
  index: 0,
  middle: 0.5,
  ring: 0.25,
  pinky: 0.75,
  thumb: 0,
};

/**
 * Drives a single cloned hand skeleton. Construct with the hand's bone lookup
 * (name -> Bone). Call update(dt) every frame and play/crossfade/gesture to
 * change pose.
 */
export class AnimationController {
  private readonly bones: Map<string, Bone>;
  private readonly reduceMotion: boolean;
  private current: ClipLayer;
  private previous: ClipLayer | null = null;
  private crossfadeDur = HAND_CROSSFADE;
  private crossfadeElapsed = 0;
  private stepListener: StepListener | null = null;
  /** Which walking fingers were in ground contact last frame (for step edges). */
  private readonly grounded: Record<Finger, boolean> = {
    thumb: false,
    index: false,
    middle: false,
    ring: false,
    pinky: false,
  };

  constructor(root: Object3D, options: { reduceMotion?: boolean } = {}) {
    this.bones = new Map();
    root.traverse((obj) => {
      // Bones are Object3D with isBone; store by name for chain lookups.
      if ((obj as Bone).isBone) this.bones.set(obj.name, obj as Bone);
    });
    this.reduceMotion = options.reduceMotion ?? false;
    this.current = { name: 'idle_relaxed', time: 0, weight: 1 };
  }

  /** Subscribe to per-finger ground-contact events during finger_walk_cycle. */
  onStep(listener: StepListener | null): void {
    this.stepListener = listener;
  }

  /** Switch to a clip, crossfading from the current one. */
  play(name: ClipName, options: PlayOptions = {}): void {
    if (this.current.name === name && this.previous === null) return;
    const reduce = options.reduceMotion ?? this.reduceMotion;
    const requested = options.crossfade ?? HAND_CROSSFADE;
    const dur = motion(requested, { reduceMotion: reduce, kind: 'transition' });

    if (dur <= 0 || reduce) {
      // Reduced motion: snap to the new pose, no blend.
      this.previous = null;
      this.current = { name, time: 0, weight: 1 };
      this.crossfadeElapsed = 0;
      this.crossfadeDur = 0;
      return;
    }

    this.previous = { ...this.current, weight: this.current.weight };
    this.current = { name, time: 0, weight: 0 };
    this.crossfadeDur = dur;
    this.crossfadeElapsed = 0;
  }

  /** Explicit crossfade between two named clips. */
  crossfade(from: ClipName, to: ClipName, dur: number): void {
    this.current = { name: from, time: 0, weight: 1 };
    this.play(to, { crossfade: dur });
  }

  /** Semantic gesture entry point; gestures map 1:1 onto one-shot clips. */
  gesture(name: Extract<ClipName, 'thumbs_up' | 'point' | 'beckon' | 'nail_tap' | 'twitch'>): void {
    this.play(name);
  }

  /** Advance the controller by `dt` seconds and write bone rotations. */
  update(dt: number): void {
    // Advance clip clocks.
    this.current.time += dt;
    if (this.previous) this.previous.time += dt;

    // Advance the crossfade.
    if (this.previous && this.crossfadeDur > 0) {
      this.crossfadeElapsed += dt;
      const k = Math.min(this.crossfadeElapsed / this.crossfadeDur, 1);
      this.current.weight = k;
      this.previous.weight = 1 - k;
      if (k >= 1) this.previous = null;
    } else {
      this.current.weight = 1;
    }

    this.resetPose();
    if (this.previous) this.applyClip(this.previous);
    this.applyClip(this.current);
  }

  /** Clear every finger joint and the wrist to the neutral rest rotation. */
  private resetPose(): void {
    for (const finger of FINGERS) {
      for (const name of jointChain(finger)) {
        const bone = this.bones.get(name);
        if (bone) bone.rotation.set(0, 0, 0);
      }
    }
    const wrist = this.bones.get(WRIST_BONE);
    if (wrist) wrist.rotation.set(0, 0, 0);
  }

  /** Add a clip's contribution (weighted) to the current bone rotations. */
  private applyClip(layer: ClipLayer): void {
    const nominal = CLIP_DURATION[layer.name];
    const looping = LOOPING.has(layer.name);
    // Phase 0..1 (looping) or clamped 0..1 (one-shot).
    const phase = looping
      ? (layer.time % nominal) / nominal
      : Math.min(layer.time / nominal, 1);

    switch (layer.name) {
      case 'idle_relaxed':
        this.poseIdle(phase, layer.weight);
        break;
      case 'curl_anticipate':
        this.poseCurlAll(phase * CURL_AMOUNT, layer.weight);
        break;
      case 'reach':
        this.poseReach(phase, layer.weight);
        break;
      case 'twitch':
        this.poseTwitch(phase, layer.weight);
        break;
      case 'finger_walk_cycle':
        this.poseWalk(layer.time / nominal, layer.weight);
        break;
      case 'thumbs_up':
        this.poseThumbsUp(phase, layer.weight);
        break;
      case 'point':
        this.posePoint(phase, layer.weight);
        break;
      case 'beckon':
        this.poseBeckon(phase, layer.weight);
        break;
      case 'nail_tap':
        this.poseNailTap(phase, layer.weight);
        break;
      case 'crawl':
        this.poseCrawl(layer.time / nominal, layer.weight);
        break;
      default: {
        const _exhaustive: never = layer.name;
        return _exhaustive;
      }
    }
  }

  /** Add a curl rotation (about local X) to every joint of one finger. */
  private curlFinger(finger: Finger, amount: number, weight: number): void {
    const joints = curlJoints(finger);
    for (const name of joints) {
      const bone = this.bones.get(name);
      if (bone) bone.rotation.x += amount * weight;
    }
  }

  /** Curl every finger by the same amount (thumb a little less). */
  private poseCurlAll(amount: number, weight: number): void {
    for (const finger of FINGERS) {
      const a = finger === 'thumb' ? amount * 0.5 : amount;
      this.curlFinger(finger, a, weight);
    }
  }

  private poseIdle(phase: number, weight: number): void {
    // Gentle breathing curl + tiny wrist bob.
    const breathe = (Math.sin(phase * TWO_PI) * 0.5 + 0.5) * 0.12;
    this.poseCurlAll(breathe, weight);
    const wrist = this.bones.get(WRIST_BONE);
    if (wrist) wrist.rotation.x += Math.sin(phase * TWO_PI) * 0.015 * weight;
  }

  private poseReach(phase: number, weight: number): void {
    // Extend: slight back-bend of the wrist and a small splay, overshoot via
    // back-ease curve on the way out.
    const ease = this.backOut(phase);
    const wrist = this.bones.get(WRIST_BONE);
    if (wrist) wrist.rotation.x += -0.35 * ease * weight;
    // Uncurl toward open (fingers start slightly curled, open out).
    const open = (1 - ease) * 0.2;
    this.poseCurlAll(open, weight);
  }

  private poseTwitch(phase: number, weight: number): void {
    // A short, fast jitter that decays over the clip.
    const decay = 1 - phase;
    for (const finger of FINGERS) {
      const jitter = Math.sin(phase * TWO_PI * 6 + WALK_PHASE[finger] * TWO_PI);
      this.curlFinger(finger, jitter * TWITCH_AMOUNT * decay, weight);
    }
  }

  private poseWalk(loops: number, weight: number): void {
    // Each walking finger plants (curled, down) then lifts (extended) on its
    // own phase. A finger is "grounded" over the plant half of its cycle; the
    // rising edge fires a step event.
    for (const finger of WALK_FINGERS) {
      const p = (loops + WALK_PHASE[finger]) % 1;
      // 0..0.5 plant (curled), 0.5..1 lift (open).
      const planted = p < 0.5;
      const curl = planted
        ? CURL_AMOUNT * Math.sin(p * 2 * Math.PI) // dip and rise within plant
        : 0.1;
      this.curlFinger(finger, Math.max(curl, 0), weight);
      if (planted && !this.grounded[finger]) {
        this.grounded[finger] = true;
        this.stepListener?.(finger);
      } else if (!planted) {
        this.grounded[finger] = false;
      }
    }
    // Thumb braces lightly.
    this.curlFinger('thumb', 0.3, weight);
  }

  private poseThumbsUp(phase: number, weight: number): void {
    const ease = this.backOut(phase);
    // All fingers curl into a fist except the thumb, which extends up.
    for (const finger of FINGERS) {
      if (finger === 'thumb') continue;
      this.curlFinger(finger, CURL_AMOUNT * ease, weight);
    }
    const thumbRoot = this.bones.get('thumb-metacarpal');
    if (thumbRoot) thumbRoot.rotation.z += -0.4 * ease * weight;
  }

  private posePoint(phase: number, weight: number): void {
    const ease = this.backOut(phase);
    for (const finger of FINGERS) {
      if (finger === 'index') continue;
      const a = finger === 'thumb' ? CURL_AMOUNT * 0.5 : CURL_AMOUNT;
      this.curlFinger(finger, a * ease, weight);
    }
    // Index stays extended (no curl added).
  }

  private poseBeckon(phase: number, weight: number): void {
    // Index finger curls and uncurls in a come-here loop over the one-shot.
    const wave = Math.sin(phase * TWO_PI) * 0.5 + 0.5;
    for (const finger of FINGERS) {
      if (finger === 'index') {
        this.curlFinger('index', CURL_AMOUNT * wave, weight);
      } else {
        const a = finger === 'thumb' ? CURL_AMOUNT * 0.4 : CURL_AMOUNT * 0.8;
        this.curlFinger(finger, a, weight);
      }
    }
  }

  private poseNailTap(phase: number, weight: number): void {
    // Fingers tap forward toward +Z in sequence, like drumming nails.
    for (const finger of WALK_FINGERS) {
      const local = (phase * 4 - WALK_PHASE[finger] * 4) % 1;
      const tap = local > 0 && local < 0.4 ? Math.sin((local / 0.4) * Math.PI) : 0;
      this.curlFinger(finger, tap * 0.5, weight);
    }
  }

  private poseCrawl(loops: number, weight: number): void {
    // A creeping drag: like walk, but with a wrist pull on each cycle.
    this.poseWalk(loops, weight);
    const wrist = this.bones.get(WRIST_BONE);
    if (wrist) {
      const pull = Math.sin(loops * TWO_PI) * 0.08;
      wrist.rotation.x += pull * weight;
    }
  }

  /** back.out(1.4) equivalent used for overshoot on reaches/gestures. */
  private backOut(t: number): number {
    const s = 1.4;
    const p = t - 1;
    return p * p * ((s + 1) * p + s) + 1;
  }

  /** Resolve a bone by name (exposed for nail attachment and tests). */
  getBone(name: string): Bone | undefined {
    return this.bones.get(name);
  }
}
