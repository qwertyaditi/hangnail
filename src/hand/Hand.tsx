/**
 * `<Hand>` (task 3.6): loads public/models/hand.glb, clones it per instance
 * with SkeletonUtils so each product on the rail owns its skeleton while
 * sharing the one skin material, attaches five code-built nail meshes to the
 * fingertip bones (the GLB has none), and drives a procedural
 * AnimationController.
 *
 * The GLB has no nail submeshes, no morph targets and no animation clips, so
 * every nail and every "clip" here is synthesised in code. An imperative handle
 * exposes clip playback and live customisation (skin flush, nail shape/length,
 * per-finger accent colour) for the rail, slab and customise panel to call.
 */

import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  Color,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  type BufferGeometry,
  type Group,
  type Material,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Customisation, Finger, Finish } from '../data/types';
import { FINGERS, TIP_BONES, WRIST_BONE } from './bones';
import {
  AnimationController,
  type ClipName,
  type PlayOptions,
  type StepListener,
} from './animationController';
import { buildNailGeometry, tweenNail, type NailState } from './nailGeometry';
import { getNailMaterial } from './nailMaterial';
import {
  createCheapSkinMaterial,
  createSkinMaterial,
  type SkinMaterialHandle,
} from './skinMaterial';
import { createStitchMaterial } from './stitchMaterial';

const MODEL_URL = '/models/hand.glb';

/**
 * Uniform upscale applied to every rendered hand. The GLB is only ~0.212m tall
 * (0.077m wide) at native scale, so drawn 1:1 a hand reads as a thin dark speck
 * (~8.5% of the rail camera's vertical frame). Scaling the whole model up by
 * this factor makes it a chunky, solid hand that fills ~55-70% of the frame.
 * 0.212 * 6 ~= 1.27m tall, 0.077 * 6 ~= 0.46m wide. Because the same <Hand> is
 * reused on the rail, in the select->reach transition and on the slab, this one
 * constant enlarges all three views (intended); the rail/slab/transition poses
 * and cameras are tuned to this value. Keep it uniform so proportions hold.
 */
export const HAND_SCALE = 6;

/** The skinned mesh name inside the GLB. */
const SKIN_MESH_NAME = 'Mesh.001';

/** Shared skin + stitch materials, created lazily once and reused everywhere. */
let sharedSkin: SkinMaterialHandle | null = null;
function getSharedSkin(): SkinMaterialHandle {
  if (!sharedSkin) sharedSkin = createSkinMaterial();
  return sharedSkin;
}
let sharedStitch: ReturnType<typeof createStitchMaterial> | null = null;
function getSharedStitch(): ReturnType<typeof createStitchMaterial> {
  if (!sharedStitch) sharedStitch = createStitchMaterial();
  return sharedStitch;
}
/** Shared cheaper skin material for far rail hands (LOD). */
let sharedCheapSkin: MeshStandardMaterial | null = null;
function getSharedCheapSkin(): MeshStandardMaterial {
  if (!sharedCheapSkin) sharedCheapSkin = createCheapSkinMaterial();
  return sharedCheapSkin;
}

export interface HandProps {
  productId: string;
  customisation: Customisation;
  /** The product's base finish; accent colours override per-finger colour. */
  finish: Finish;
  /** Per-finger base colour before accents are applied. */
  nailColours: Record<Finger, string>;
  /** In-app reduce-motion toggle. */
  reduceMotion?: boolean;
  /**
   * LOD tier (design.md simple LOD). 'far' hands use the cheaper shared skin
   * material and cast no shadows; 'near' (default) uses the full physical skin.
   * Far hands are never customised, so the flush shader is not needed there.
   */
  lod?: 'near' | 'far';
  /** Fired on each fingertip ground contact during finger_walk_cycle. */
  onStep?: StepListener;
}

/** Imperative API the rail/slab/customise panel drive the hand through. */
export interface HandHandle {
  play: (clip: ClipName, options?: PlayOptions) => void;
  gesture: AnimationController['gesture'];
  /** Set the skin-flush amount (0..1) and target tone. */
  setFlush: (amount: number, tone?: string) => void;
  /** Tween nail shape and/or length for all nails. */
  setNailShape: (shape: Customisation['shape']) => void;
  setNailLength: (length: number) => void;
  /** Recolour one nail (accent) by rebuilding its material. */
  setAccent: (finger: Finger, colour: string) => void;
}

interface NailEntry {
  mesh: Mesh;
  state: NailState;
}

export const Hand = forwardRef<HandHandle, HandProps>(function Hand(
  { productId, customisation, finish, nailColours, reduceMotion = false, lod = 'near', onStep },
  ref,
): JSX.Element {
  const gltf = useGLTF(MODEL_URL);
  const groupRef = useRef<Group>(null);

  // Clone the GLB scene (own skeleton) and wire up materials + nails + anim.
  const built = useMemo(() => {
    const root = cloneSkeleton(gltf.scene) as Object3D;
    const skin = getSharedSkin();
    const stitch = getSharedStitch();
    const far = lod === 'far';
    // Far hands use the cheaper shared skin material and skip shadows (LOD).
    const skinMaterial: Material = far ? getSharedCheapSkin() : skin.material;

    // Assign the chosen skin material to the skinned mesh; wrist ring gets the
    // stitch material if a dedicated submesh exists (fallback: skin only).
    root.traverse((obj) => {
      if ((obj as Mesh).isMesh) {
        const mesh = obj as Mesh;
        if (mesh.name === SKIN_MESH_NAME || (mesh as SkinnedMesh).isSkinnedMesh) {
          mesh.material = skinMaterial;
          mesh.frustumCulled = false;
          mesh.castShadow = !far;
          mesh.receiveShadow = !far;
        }
      }
    });

    const controller = new AnimationController(root, { reduceMotion });

    // The GLB has no stitch submesh, so build the wrist thread ring in code and
    // parent it to the wrist bone with the shared stitch material.
    const wristBone = controller.getBone(WRIST_BONE);
    if (wristBone) {
      const ring = new Mesh(new TorusGeometry(0.028, 0.004, 6, 20), stitch);
      ring.name = 'wrist-stitch-ring';
      ring.rotation.x = Math.PI / 2;
      ring.frustumCulled = false;
      wristBone.add(ring);
    }

    // Attach one nail mesh per finger to its tip bone.
    const nails = new Map<Finger, NailEntry>();
    for (const finger of FINGERS) {
      const tipBone = controller.getBone(TIP_BONES[finger]);
      if (!tipBone) continue;
      const colour = customisation.accents[finger] ?? nailColours[finger];
      const material = getNailMaterial(finish, colour);
      const geometry = buildNailGeometry(customisation.shape, customisation.length);
      const mesh = new Mesh(geometry, material);
      mesh.name = `nail-${finger}`;
      mesh.frustumCulled = false;
      // Seat the nail just past the fingertip joint, lying along the finger.
      mesh.rotation.x = -Math.PI / 2;
      tipBone.add(mesh);
      nails.set(finger, {
        mesh,
        state: { shape: customisation.shape, length: customisation.length },
      });
    }

    // Seed the skin flush to the current skin tone.
    skin.setTone(customisation.skinTone);

    return { root, controller, nails };
    // Built once per mount (keyed on the loaded scene + LOD tier); live
    // customisation flows through the imperative handle rather than a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf.scene, lod]);

  // Advance the procedural controller each frame.
  useFrame((_, delta) => {
    built.controller.update(delta);
  });

  // Wire the step listener.
  useEffect(() => {
    built.controller.onStep(onStep ?? null);
    return () => built.controller.onStep(null);
  }, [built, onStep]);

  // Start idling; dispose nail geometries on unmount.
  useEffect(() => {
    built.controller.play('idle_relaxed');
    const nails = built.nails;
    return () => {
      for (const { mesh } of nails.values()) {
        (mesh.geometry as BufferGeometry).dispose();
      }
    };
  }, [built]);

  useImperativeHandle(
    ref,
    (): HandHandle => ({
      play: (clip, options) => built.controller.play(clip, options),
      gesture: (name) => built.controller.gesture(name),
      setFlush: (amount, tone) => {
        const skin = getSharedSkin();
        if (tone) skin.setTone(tone);
        skin.setFlush(amount);
      },
      setNailShape: (shape) => {
        for (const entry of built.nails.values()) {
          tweenNail(
            { shape },
            {
              state: entry.state,
              reduceMotion,
              onGeometry: (geometry) => {
                entry.mesh.geometry.dispose();
                entry.mesh.geometry = geometry;
                entry.mesh.scale.z = 1;
              },
            },
          );
        }
      },
      setNailLength: (length) => {
        for (const entry of built.nails.values()) {
          tweenNail(
            { length },
            {
              state: entry.state,
              reduceMotion,
              // Length is linear in the geometry's Z, so scale the persistent
              // geometry instead of rebuilding a BufferGeometry every frame.
              onScaleZ: (scaleZ) => {
                entry.mesh.scale.z = scaleZ;
              },
              onGeometry: (geometry) => {
                entry.mesh.geometry.dispose();
                entry.mesh.geometry = geometry;
                entry.mesh.scale.z = 1;
              },
            },
          );
        }
      },
      setAccent: (finger, colour) => {
        const entry = built.nails.get(finger);
        if (!entry) return;
        entry.mesh.material = getNailMaterial(finish, colour);
      },
    }),
    [built, finish, reduceMotion],
  );

  return (
    <group ref={groupRef} name={`hand-${productId}`} scale={HAND_SCALE}>
      <primitive object={built.root} />
    </group>
  );
});

useGLTF.preload(MODEL_URL);

/** Expose the shared skin handle so the customise panel can flush every hand. */
export function getSkinFlushHandle(): SkinMaterialHandle {
  return getSharedSkin();
}

/** A new Color from a hex string, handy for callers building nail colour maps. */
export function toColour(hex: string): Color {
  return new Color(hex);
}
