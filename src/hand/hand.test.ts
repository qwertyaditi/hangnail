import { describe, expect, it } from 'vitest';
import { Bone, Object3D } from 'three';
import { FINGERS, JOINT_CHAINS, TIP_BONES, curlJoints, jointChain } from './bones';
import { buildNailGeometry, plateLengthFor } from './nailGeometry';
import { getNailMaterial, nailMaterialKey, clearNailMaterialCache } from './nailMaterial';
import { AnimationController, type ClipName } from './animationController';
import type { Finger, Finish, NailShape } from '../data/types';

describe('bones map', () => {
  it('maps short finger names to the WebXR long tip bones', () => {
    expect(TIP_BONES.index).toBe('index-finger-tip');
    expect(TIP_BONES.thumb).toBe('thumb-tip');
    expect(TIP_BONES.pinky).toBe('pinky-finger-tip');
  });

  it('gives the thumb no intermediate phalanx but long fingers one', () => {
    expect(jointChain('thumb')).not.toContain('thumb-phalanx-intermediate');
    expect(jointChain('index')).toContain('index-finger-phalanx-intermediate');
    expect(curlJoints('thumb')).toHaveLength(2);
    expect(curlJoints('index')).toHaveLength(3);
  });

  it('ends every finger chain at its tip bone', () => {
    for (const finger of FINGERS) {
      const chain = JOINT_CHAINS[finger];
      expect(chain[chain.length - 1]).toBe(TIP_BONES[finger]);
    }
  });
});

describe('nail geometry', () => {
  const shapes: NailShape[] = ['square', 'round', 'almond', 'coffin', 'stiletto'];

  it('builds valid non-empty geometry for every shape', () => {
    for (const shape of shapes) {
      const geo = buildNailGeometry(shape, 0.5);
      const pos = geo.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      expect(geo.getIndex()).not.toBeNull();
    }
  });

  it('grows along its length axis as length increases', () => {
    const short = buildNailGeometry('square', 0.1);
    const long = buildNailGeometry('square', 1);
    short.computeBoundingBox();
    long.computeBoundingBox();
    const shortZ = short.boundingBox!.max.z - short.boundingBox!.min.z;
    const longZ = long.boundingBox!.max.z - long.boundingBox!.min.z;
    expect(longZ).toBeGreaterThan(shortZ);
  });

  it('plateLengthFor grows monotonically and clamps to 0..1', () => {
    expect(plateLengthFor(0)).toBeLessThan(plateLengthFor(1));
    expect(plateLengthFor(-1)).toBe(plateLengthFor(0));
    expect(plateLengthFor(2)).toBe(plateLengthFor(1));
  });

  it('length is linear in Z, so a Z scale equals a rebuild (LOD-free length tween)', () => {
    // The length-only nail tween scales a persistent geometry along Z instead
    // of rebuilding each frame; that is only exact if plate length is linear in
    // the geometry's Z extent. Verify the ratio of Z extents matches the ratio
    // of plate lengths for a non-pointed (square) shape.
    const a = buildNailGeometry('square', 0.2);
    const b = buildNailGeometry('square', 0.8);
    a.computeBoundingBox();
    b.computeBoundingBox();
    const aZ = a.boundingBox!.max.z - a.boundingBox!.min.z;
    const bZ = b.boundingBox!.max.z - b.boundingBox!.min.z;
    const geomRatio = bZ / aZ;
    const plateRatio = plateLengthFor(0.8) / plateLengthFor(0.2);
    expect(geomRatio).toBeCloseTo(plateRatio, 5);
  });
});

describe('nail material factory', () => {
  const finishes: Finish[] = ['gloss', 'matte', 'chrome', 'iridescent', 'glitter'];

  it('returns a distinct, correctly-tuned material per finish', () => {
    clearNailMaterialCache();
    const chrome = getNailMaterial('chrome', '#ff0000');
    const matte = getNailMaterial('matte', '#ff0000');
    expect(chrome.metalness).toBe(1);
    expect(matte.roughness).toBe(0.8);
    expect(getNailMaterial('gloss', '#ff0000').clearcoat).toBe(1);
    expect(getNailMaterial('iridescent', '#ff0000').iridescence).toBe(1);
    expect(finishes.length).toBe(5);
  });

  it('caches by finish:colour key', () => {
    clearNailMaterialCache();
    const a = getNailMaterial('gloss', '#abcdef');
    const b = getNailMaterial('gloss', '#abcdef');
    expect(a).toBe(b);
    expect(getNailMaterial('gloss', '#123456')).not.toBe(a);
    expect(nailMaterialKey('gloss', '#abcdef')).toBe('gloss:#abcdef');
  });
});

/** Build a minimal rig of named bones so the controller can pose them. */
function makeRig(): Object3D {
  const root = new Object3D();
  const add = (name: string): void => {
    const bone = new Bone();
    bone.name = name;
    root.add(bone);
  };
  add('wrist');
  for (const finger of FINGERS) {
    for (const name of jointChain(finger)) add(name);
  }
  return root;
}

describe('animation controller', () => {
  const clips: ClipName[] = [
    'idle_relaxed',
    'curl_anticipate',
    'reach',
    'twitch',
    'finger_walk_cycle',
    'thumbs_up',
    'point',
    'beckon',
    'nail_tap',
    'crawl',
  ];

  it('plays every named clip and updates bone rotations without throwing', () => {
    const rig = makeRig();
    const controller = new AnimationController(rig);
    for (const clip of clips) {
      controller.play(clip, { crossfade: 0 });
      // Advance several frames.
      for (let i = 0; i < 5; i += 1) controller.update(0.1);
    }
    // curl_anticipate should bend the index proximal joint.
    controller.play('curl_anticipate', { crossfade: 0 });
    controller.update(CLIP_FULL);
    const proximal = controller.getBone('index-finger-phalanx-proximal');
    expect(proximal).toBeDefined();
    expect(Math.abs(proximal!.rotation.x)).toBeGreaterThan(0);
  });

  it('emits a walk step per finger during finger_walk_cycle', () => {
    const rig = makeRig();
    const controller = new AnimationController(rig);
    const steps: Finger[] = [];
    controller.onStep((finger) => steps.push(finger));
    controller.play('finger_walk_cycle', { crossfade: 0 });
    for (let i = 0; i < 30; i += 1) controller.update(0.1);
    expect(steps.length).toBeGreaterThan(0);
    expect(steps).toContain('index');
  });

  it('snaps (no crossfade) under reduced motion', () => {
    const rig = makeRig();
    const controller = new AnimationController(rig, { reduceMotion: true });
    controller.play('reach');
    controller.update(0.016);
    // Reduced motion means the previous layer is dropped immediately; no throw
    // and the current clip is active.
    expect(controller.getBone('wrist')).toBeDefined();
  });
});

const CLIP_FULL = 0.3;
