import * as THREE from 'three';
import type {
  BodyArchetype,
  UnitAnimatedPropKind,
  UnitAnimatedPropSpec,
  UnitAnimationState,
  UnitBlueprint,
  UnitDefinition,
  UnitFaction,
  UnitLodLevel,
  UnitVisual,
  UnitVoxelBox,
  UnitVoxelFinish,
  CreateUnitModelOptions,
} from './types';
import {
  ARTICULATED_ANIM_CONFIGS,
  createEmptyUnitPose,
  evaluateArticulatedPose,
  isArticulatedUnitId,
} from './animations';
import { ARTICULATED_JOINT_SPECS, buildSegmentedArticulatedGrids } from './jointRig';
import { fract, getCrayonPastelTextures } from '../crayonTextures';
import {
  SECONDARY_SPRING_PRESETS,
  type SecondarySpringPresetId,
  MotionImpulseTracker,
  type Cloth2SegmentState,
  type SettlementWindSample,
  type Spring2DState,
  applyGravityPendulumSpringPivot,
  createCloth2SegmentState,
  createSpring2DState,
  projectWorldVectorToLocalOut,
  resetCloth2SegmentState,
  resetSpring2DState,
  sampleParentTiltForHinge,
  sampleSettlementWind,
  stepCoupledCloth2Segment,
  stepSpring2D,
} from '../secondarySpring';
import { VoxelSculptGrid } from '../mythics/voxelGrid';
import {
  buildBloomingLotusGrid,
  buildCrystalPrismGrid,
  buildFlameMantleGrid,
  buildHexSigilGrid,
  buildSeaVortexRibbonGrid,
  buildStarburstCrestGrid,
  buildStarletDiamondGrid,
  buildVoxelSparkGrid,
  buildWingedWispGrid,
} from '../mythics/animatedProps';
import { AabbFaceCuller } from '../voxelSpatialCuller';

const _tmpColor = new THREE.Color();
const _sysColor = new THREE.Color();
const _sysHsl = { h: 0, s: 0, l: 0 };
const _poseGroundBox = new THREE.Box3();
const _partWorldMat = new THREE.Matrix4();
const _hingeParentTilt = { x: 0, z: 0 };

const EPS_OCC = 0.001;

interface BoxBounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

const FACE_NORMALS: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const FACE_CORNERS: readonly (readonly [number, number, number][])[] = [
  [
    [0.5, 0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, -0.5, -0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, -0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, -0.5, 0.5],
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0.5, -0.5, 0.5],
  ],
  [
    [-0.5, 0.5, 0.5],
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
  ],
  [
    [0.5, 0.5, -0.5],
    [0.5, -0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, 0.5, -0.5],
  ],
];

function computePartBounds(boxes: readonly UnitVoxelBox[]): BoxBounds[] {
  const bounds: BoxBounds[] = new Array(boxes.length);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const hx = b.sx * 0.5;
    const hy = b.sy * 0.5;
    const hz = b.sz * 0.5;
    bounds[i] = {
      x0: b.x - hx,
      x1: b.x + hx,
      y0: b.y - hy,
      y1: b.y + hy,
      z0: b.z - hz,
      z1: b.z + hz,
    };
  }
  return bounds;
}

export function shadeHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

export const CLASS_TRIM_HEX = {
  makers: 0xd4943a, // Warm Harvest Amber
  frontiers: 0xb52922, // Valor Crimson
  weavers: 0x2ea6a6, // Luminous Pearl-Teal
  fables: 0x7d3cc9, // Mystic Eclipse-Violet
} as const;

export const SYSTEMA_TRIM_HEX = 0xd9162f;

export const SKIN_TONES = {
  moreno: 0xad734c,
  morenoLight: 0xbe845c,
  morenoShade: 0x915c39,
  sunBronzed: 0x965b36,
  sunBronzedLight: 0xa86c45,
  sunBronzedShade: 0x784626,
  goldenTan: 0xb87c52,
  goldenTanLight: 0xc98d62,
  goldenTanShade: 0x99633d,
  fairWarm: 0xc7926c,
  fairWarmLight: 0xd6a47e,
  fairWarmShade: 0xa87551,
  weathered: 0xa16a46,
  weatheredLight: 0xb27b56,
  weatheredShade: 0x825132,
  ashen: 0x8f6655,
  ashenLight: 0xa37a68,
  ashenShade: 0x6e4b3d,
  paleSpirit: 0xd2dce0,
  paleSpiritShade: 0xaabac2,
  barkDark: 0x3b2a1e,
  barkMid: 0x523c2c,
  swampGreen: 0x3f6e52,
  swampDark: 0x2a4d38,
  seaTeal: 0x266b6b,
  seaDark: 0x19474a,
  shadowHide: 0x2b2533,
  shadowMid: 0x3f364a,
} as const;

export type HeadBuildProfile = 'balanced' | 'broad' | 'slender' | 'elder' | 'sprite';
export type ArmBuildProfile = 'balanced' | 'heavy' | 'slender' | 'rolledSleeve' | 'longSleeve';
export type LegBuildProfile = 'balanced' | 'heavy' | 'slender' | 'boots' | 'barefoot' | 'skirtLeg';

export interface StandardEyeOptions {
  browStyle?: 'neutral' | 'furrowed' | 'arched' | 'thick' | 'stern';
  lashes?: boolean;
  underEyeShade?: boolean;
  eyeHeight?: number;
  eyeSpread?: number;
}

export interface StandardHeadOptions {
  jawStyle?: 'standard' | 'square' | 'slender';
  headProfile?: HeadBuildProfile;
  noseStyle?: 'standard' | 'broad' | 'narrow' | 'button' | 'elder';
  mouthStyle?: 'neutral' | 'smile' | 'smirk' | 'grin' | 'grim' | 'lips';
  hairStyle?:
    | 'short'
    | 'sidePart'
    | 'spiky'
    | 'bangsParted'
    | 'buzz'
    | 'saltPepper'
    | 'longWild';
  facialHair?:
    | 'none'
    | 'mustache'
    | 'handlebar'
    | 'goatee'
    | 'stubble'
    | 'elderBeard'
    | 'fullBeard';
  cheekStyle?: 'none' | 'rosy' | 'hollow' | 'soot' | 'sunburn' | 'freckles';
  wrinkles?: boolean;
  scar?: 'none' | 'cheekLeft' | 'cheekRight' | 'browRight';
  warPaint?: 'none' | 'pintados' | 'hexer' | 'swarm';
}

export interface ArchetypeTorsoOptions {
  lowerColor: number;
  upperColor: number;
  skinColor: number;
  beltColor?: number;
  buckleColor?: number;
  collarColor?: number;
  hemColor?: number;
  skirtMode?: 'none' | 'patadyong' | 'cassock' | 'robe' | 'tattered';
  stoop?: boolean;
  potbelly?: boolean;
  openChest?: boolean;
  neckYTop?: number;
  headZ?: number;
}

let cachedContactShadowTexture: THREE.DataTexture | null = null;

function getSoftContactShadowTexture(): THREE.DataTexture {
  if (cachedContactShadowTexture) return cachedContactShadowTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const dist = Math.sqrt(nx * nx + ny * ny);
      const t = Math.max(0, 1 - dist);
      const alpha = Math.round(Math.pow(t, 1.85) * 210);
      const idx = (y * size + x) * 4;
      data[idx] = 8;
      data[idx + 1] = 12;
      data[idx + 2] = 20;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedContactShadowTexture = tex;
  return tex;
}

interface CulledQuadRef {
  boxIndex: number;
  face: number;
}

function buildGeometryFromCulledQuads(
  boxes: readonly UnitVoxelBox[],
  quadRefs: readonly CulledQuadRef[],
  voxelSize: number,
  isEmissive: boolean,
  includeFinishAttr: boolean
): THREE.BufferGeometry | null {
  if (quadRefs.length === 0) return null;

  const totalVerts = quadRefs.length * 4;
  const totalIndices = quadRefs.length * 6;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const finishes = includeFinishAttr ? new Float32Array(totalVerts * 3) : null;
  const indices =
    totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  const uvWorldScale = 1.45;
  let lastBoxIndex = -1;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let offU = 0;
  let offV = 0;
  let boxJitter = 1;
  let finMetal = 0.03;
  let finRoughScale = 1.0;
  let finAlbedoMix = 1.0;

  for (let q = 0; q < quadRefs.length; q++) {
    const { boxIndex, face } = quadRefs[q];
    if (boxIndex !== lastBoxIndex) {
      lastBoxIndex = boxIndex;
      const box = boxes[boxIndex];
      cx = box.x * voxelSize;
      cy = box.y * voxelSize;
      cz = box.z * voxelSize;
      sx = box.sx * voxelSize;
      sy = box.sy * voxelSize;
      sz = box.sz * voxelSize;

      offU =
        fract(Math.sin((boxIndex + 1) * 19.13 + box.x * 3.7 + box.y * 5.3) * 437.54) * 0.35;
      offV =
        fract(Math.cos((boxIndex + 1) * 23.71 + box.z * 4.1 + box.y * 2.9) * 291.17) * 0.35;

      _tmpColor.setHex(box.color);
      boxJitter = isEmissive
        ? 1
        : 0.975 +
          fract(Math.sin((boxIndex + 1) * 31.7 + box.x * 7.3 + box.z * 11.1) * 437.54) * 0.05;

      if (finishes) {
        const fin = box.finish ?? 'matte';
        if (fin === 'brass') {
          finMetal = 0.84;
          finRoughScale = 0.26;
          finAlbedoMix = 0.0;
        } else if (fin === 'steel') {
          finMetal = 0.9;
          finRoughScale = 0.21;
          finAlbedoMix = 0.0;
        } else {
          finMetal = 0.03;
          finRoughScale = 1.0;
          finAlbedoMix = 1.0;
        }
      }
    }

    const [nx, ny, nz] = FACE_NORMALS[face];
    const corners = FACE_CORNERS[face];
    const faceTone =
      ny > 0.5 ? 1.06 : ny < -0.5 ? 0.84 : nz > 0.5 ? 1.02 : nz < -0.5 ? 0.93 : 0.96;
    const warmLift = ny > 0.5 || nz > 0.5 ? 1.012 : 0.992;
    const coolBounce = ny < -0.5 ? 1.02 : 0.995;

    const vOffset = q * 4;
    for (let c = 0; c < 4; c++) {
      const dst = (vOffset + c) * 3;
      const lx = corners[c][0];
      const ly = corners[c][1];
      const lz = corners[c][2];
      const wx = lx * sx + cx;
      const wy = ly * sy + cy;
      const wz = lz * sz + cz;

      positions[dst] = wx;
      positions[dst + 1] = wy;
      positions[dst + 2] = wz;

      normals[dst] = nx;
      normals[dst + 1] = ny;
      normals[dst + 2] = nz;

      let shadeR = 1;
      let shadeG = 1;
      let shadeB = 1;
      if (isEmissive) {
        const coreLift = ny > 0.5 ? 1.05 : ly > 0 ? 1.02 : 0.96;
        shadeR = coreLift;
        shadeG = coreLift;
        shadeB = coreLift;
      } else {
        const vertGrad = ly > 0 ? 1.025 : 0.935;
        const combined = faceTone * vertGrad * boxJitter;
        shadeR = Math.min(1.12, combined * warmLift);
        shadeG = Math.min(1.12, combined);
        shadeB = Math.min(1.12, combined * coolBounce);
      }

      colors[dst] = Math.min(1, _tmpColor.r * shadeR);
      colors[dst + 1] = Math.min(1, _tmpColor.g * shadeG);
      colors[dst + 2] = Math.min(1, _tmpColor.b * shadeB);

      if (finishes) {
        finishes[dst] = finMetal;
        finishes[dst + 1] = finRoughScale;
        finishes[dst + 2] = finAlbedoMix;
      }

      const uvDst = (vOffset + c) * 2;
      if (Math.abs(nx) > 0.5) {
        uvs[uvDst] = wz * uvWorldScale + offU;
        uvs[uvDst + 1] = wy * uvWorldScale + offV;
      } else if (Math.abs(ny) > 0.5) {
        uvs[uvDst] = wx * uvWorldScale + offU;
        uvs[uvDst + 1] = wz * uvWorldScale + offV;
      } else {
        uvs[uvDst] = wx * uvWorldScale + offU;
        uvs[uvDst + 1] = wy * uvWorldScale + offV;
      }
    }

    const iOffset = q * 6;
    indices[iOffset] = vOffset;
    indices[iOffset + 1] = vOffset + 1;
    indices[iOffset + 2] = vOffset + 2;
    indices[iOffset + 3] = vOffset;
    indices[iOffset + 4] = vOffset + 2;
    indices[iOffset + 5] = vOffset + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (finishes) {
    geo.setAttribute('aFinish', new THREE.BufferAttribute(finishes, 3));
  }
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

interface MergedPartGeometries {
  pbr: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
}

function mergeUnitPartGeometries(
  boxes: readonly UnitVoxelBox[],
  voxelSize: number
): MergedPartGeometries {
  if (boxes.length === 0) {
    return { pbr: null, emissive: null };
  }
  const bounds = computePartBounds(boxes);
  const culler = new AabbFaceCuller(bounds, { epsOcc: EPS_OCC });
  const pbrQuads: CulledQuadRef[] = [];
  const emissiveQuads: CulledQuadRef[] = [];

  for (let i = 0; i < boxes.length; i++) {
    const target = (boxes[i].finish ?? 'matte') === 'emissive' ? emissiveQuads : pbrQuads;
    for (let face = 0; face < 6; face++) {
      if (!culler.isFaceOccluded(i, face)) {
        target.push({ boxIndex: i, face });
      }
    }
  }

  return {
    pbr: buildGeometryFromCulledQuads(boxes, pbrQuads, voxelSize, false, true),
    emissive: buildGeometryFromCulledQuads(boxes, emissiveQuads, voxelSize, true, false),
  };
}

export function mergeUnitVoxelsByFinish(
  boxes: readonly UnitVoxelBox[],
  voxelSize: number
): Record<UnitVoxelFinish, THREE.BufferGeometry | null> {
  const result: Record<UnitVoxelFinish, THREE.BufferGeometry | null> = {
    matte: null,
    brass: null,
    steel: null,
    emissive: null,
  };
  if (boxes.length === 0) return result;

  const bounds = computePartBounds(boxes);
  const culler = new AabbFaceCuller(bounds, { epsOcc: EPS_OCC });
  const buckets: Record<UnitVoxelFinish, CulledQuadRef[]> = {
    matte: [],
    brass: [],
    steel: [],
    emissive: [],
  };

  for (let i = 0; i < boxes.length; i++) {
    const fin = boxes[i].finish ?? 'matte';
    const bucket = buckets[fin];
    for (let face = 0; face < 6; face++) {
      if (!culler.isFaceOccluded(i, face)) {
        bucket.push({ boxIndex: i, face });
      }
    }
  }

  (['matte', 'brass', 'steel', 'emissive'] as const).forEach((finish) => {
    result[finish] = buildGeometryFromCulledQuads(
      boxes,
      buckets[finish],
      voxelSize,
      finish === 'emissive',
      false
    );
  });

  return result;
}

/**
 * 2x High-Density sculpted eyes + expressive eyebrows (open & closed blink states).
 * Uses strictly staggered Z and X bounds so sclera, limbal ring, iris, pupil, eyelids, lashes,
 * and brow segments NEVER share a coplanar surface.
 */
export function makeStandardEyes(
  yCenter: number,
  zFace: number,
  browColor: number,
  skinColor: number,
  skinShade: number,
  irisColor = 0x1a110b,
  whiteColor = 0xf4f1ea,
  glowIris = false,
  options: StandardEyeOptions = {}
): { open: UnitVoxelBox[]; closed: UnitVoxelBox[] } {
  const zSclera = zFace + 0.08;
  const zIris = zFace + 0.16;
  const zBrow = zFace + 0.28;
  const browStyle = options.browStyle ?? 'neutral';
  const eyeH = options.eyeHeight ?? 1.44;
  const spread = options.eyeSpread ?? 1.0;
  const irisH = eyeH + 0.12;
  const irisRimColor = shadeHex(irisColor, 0.7);
  const skinLight = shadeHex(skinColor, 1.1);
  const browLight = shadeHex(browColor, 1.16);

  const bxInner = 1.92 * spread;
  const bxMid = 2.92 * spread;
  const bxOuter = 3.92 * spread;

  const buildBrows = (yOffset: number): UnitVoxelBox[] => {
    if (browStyle === 'furrowed') {
      return [
        { x: -bxInner, y: yCenter + yOffset - 0.36, z: zBrow + 0.1, sx: 0.96, sy: 0.68, sz: 0.6, color: browColor },
        { x: -bxMid, y: yCenter + yOffset - 0.08, z: zBrow + 0.05, sx: 0.94, sy: 0.64, sz: 0.6, color: browColor },
        { x: -bxOuter, y: yCenter + yOffset + 0.2, z: zBrow, sx: 0.92, sy: 0.56, sz: 0.6, color: browLight },
        { x: bxInner, y: yCenter + yOffset - 0.36, z: zBrow + 0.1, sx: 0.96, sy: 0.68, sz: 0.6, color: browColor },
        { x: bxMid, y: yCenter + yOffset - 0.08, z: zBrow + 0.05, sx: 0.94, sy: 0.64, sz: 0.6, color: browColor },
        { x: bxOuter, y: yCenter + yOffset + 0.2, z: zBrow, sx: 0.92, sy: 0.56, sz: 0.6, color: browLight },
      ];
    }
    if (browStyle === 'arched') {
      return [
        { x: -bxInner, y: yCenter + yOffset + 0.04, z: zBrow + 0.04, sx: 0.82, sy: 0.46, sz: 0.54, color: browColor },
        { x: -bxMid, y: yCenter + yOffset + 0.28, z: zBrow + 0.08, sx: 1.0, sy: 0.52, sz: 0.54, color: browColor },
        { x: -bxOuter, y: yCenter + yOffset - 0.04, z: zBrow, sx: 0.86, sy: 0.42, sz: 0.54, color: browLight },
        { x: bxInner, y: yCenter + yOffset + 0.04, z: zBrow + 0.04, sx: 0.82, sy: 0.46, sz: 0.54, color: browColor },
        { x: bxMid, y: yCenter + yOffset + 0.28, z: zBrow + 0.08, sx: 1.0, sy: 0.52, sz: 0.54, color: browColor },
        { x: bxOuter, y: yCenter + yOffset - 0.04, z: zBrow, sx: 0.86, sy: 0.42, sz: 0.54, color: browLight },
      ];
    }
    if (browStyle === 'thick') {
      return [
        { x: -bxInner - 0.12, y: yCenter + yOffset - 0.04, z: zBrow + 0.08, sx: 1.16, sy: 0.96, sz: 0.68, color: browColor },
        { x: -bxMid - 0.22, y: yCenter + yOffset + 0.08, z: zBrow + 0.04, sx: 1.1, sy: 0.88, sz: 0.68, color: browColor },
        { x: -bxOuter - 0.24, y: yCenter + yOffset - 0.08, z: zBrow, sx: 0.7, sy: 0.72, sz: 0.68, color: browLight },
        { x: bxInner + 0.12, y: yCenter + yOffset - 0.04, z: zBrow + 0.08, sx: 1.16, sy: 0.96, sz: 0.68, color: browColor },
        { x: bxMid + 0.22, y: yCenter + yOffset + 0.08, z: zBrow + 0.04, sx: 1.1, sy: 0.88, sz: 0.68, color: browColor },
        { x: bxOuter + 0.24, y: yCenter + yOffset - 0.08, z: zBrow, sx: 0.7, sy: 0.72, sz: 0.68, color: browLight },
      ];
    }
    if (browStyle === 'stern') {
      return [
        { x: -bxInner - 0.1, y: yCenter + yOffset - 0.28, z: zBrow + 0.09, sx: 1.0, sy: 0.76, sz: 0.64, color: browColor },
        { x: -bxMid - 0.06, y: yCenter + yOffset - 0.16, z: zBrow + 0.04, sx: 0.94, sy: 0.68, sz: 0.64, color: browColor },
        { x: -bxOuter, y: yCenter + yOffset - 0.08, z: zBrow, sx: 0.76, sy: 0.58, sz: 0.64, color: browLight },
        { x: bxInner + 0.1, y: yCenter + yOffset - 0.28, z: zBrow + 0.09, sx: 1.0, sy: 0.76, sz: 0.64, color: browColor },
        { x: bxMid + 0.06, y: yCenter + yOffset - 0.16, z: zBrow + 0.04, sx: 0.94, sy: 0.68, sz: 0.64, color: browColor },
        { x: bxOuter, y: yCenter + yOffset - 0.08, z: zBrow, sx: 0.76, sy: 0.58, sz: 0.64, color: browLight },
      ];
    }
    return [
      { x: -bxInner - 0.14, y: yCenter + yOffset, z: zBrow + 0.07, sx: 1.06, sy: 0.72, sz: 0.6, color: browColor },
      { x: -bxMid - 0.1, y: yCenter + yOffset - 0.08, z: zBrow + 0.03, sx: 0.94, sy: 0.64, sz: 0.6, color: browColor },
      { x: -bxOuter + 0.04, y: yCenter + yOffset - 0.12, z: zBrow, sx: 0.72, sy: 0.54, sz: 0.6, color: browLight },
      { x: bxInner + 0.14, y: yCenter + yOffset, z: zBrow + 0.07, sx: 1.06, sy: 0.72, sz: 0.6, color: browColor },
      { x: bxMid + 0.1, y: yCenter + yOffset - 0.08, z: zBrow + 0.03, sx: 0.94, sy: 0.64, sz: 0.6, color: browColor },
      { x: bxOuter - 0.04, y: yCenter + yOffset - 0.12, z: zBrow, sx: 0.72, sy: 0.54, sz: 0.6, color: browLight },
    ];
  };

  const sclX = 3.64 * spread;
  const irisX = 2.12 * spread;
  const midX = 2.9 * spread;
  const ductX = 1.22 * spread;

  const open: UnitVoxelBox[] = [
    ...buildBrows(1.88),
    // Outer sclera (cleanly separated from iris on X and Z)
    {
      x: -sclX,
      y: yCenter,
      z: zSclera,
      sx: 1.24,
      sy: eyeH,
      sz: 0.5,
      color: whiteColor,
      finish: glowIris ? 'emissive' : 'matte',
    },
    {
      x: -irisX,
      y: yCenter - 0.02,
      z: zIris,
      sx: 1.48,
      sy: irisH,
      sz: 0.62,
      color: irisColor,
      finish: glowIris ? 'emissive' : 'matte',
    },
    {
      x: sclX,
      y: yCenter,
      z: zSclera,
      sx: 1.24,
      sy: eyeH,
      sz: 0.5,
      color: whiteColor,
      finish: glowIris ? 'emissive' : 'matte',
    },
    {
      x: irisX,
      y: yCenter - 0.02,
      z: zIris,
      sx: 1.48,
      sy: irisH,
      sz: 0.62,
      color: irisColor,
      finish: glowIris ? 'emissive' : 'matte',
    },
  ];

  if (!glowIris) {
    open.push(
      // Limbal iris ring + deep pupil + dual specular catchlights
      { x: -irisX, y: yCenter - 0.06, z: zIris + 0.12, sx: 1.12, sy: irisH * 0.76, sz: 0.44, color: irisRimColor },
      { x: irisX, y: yCenter - 0.06, z: zIris + 0.12, sx: 1.12, sy: irisH * 0.76, sz: 0.44, color: irisRimColor },
      { x: -irisX, y: yCenter - 0.04, z: zIris + 0.24, sx: 0.74, sy: 0.78, sz: 0.26, color: 0x0d0907 },
      { x: irisX, y: yCenter - 0.04, z: zIris + 0.24, sx: 0.74, sy: 0.78, sz: 0.26, color: 0x0d0907 },
      { x: -irisX - 0.26, y: yCenter + irisH * 0.2, z: zIris + 0.34, sx: 0.4, sy: 0.38, sz: 0.18, color: whiteColor },
      { x: irisX - 0.26, y: yCenter + irisH * 0.2, z: zIris + 0.34, sx: 0.4, sy: 0.38, sz: 0.18, color: whiteColor },
      { x: -irisX + 0.24, y: yCenter - irisH * 0.18, z: zIris + 0.32, sx: 0.22, sy: 0.22, sz: 0.16, color: whiteColor },
      { x: irisX + 0.24, y: yCenter - irisH * 0.18, z: zIris + 0.32, sx: 0.22, sy: 0.22, sz: 0.16, color: whiteColor }
    );
  } else {
    open.push(
      { x: -irisX, y: yCenter, z: zIris + 0.18, sx: 0.62, sy: irisH * 0.56, sz: 0.32, color: whiteColor, finish: 'emissive' },
      { x: irisX, y: yCenter, z: zIris + 0.18, sx: 0.62, sy: irisH * 0.56, sz: 0.32, color: whiteColor, finish: 'emissive' }
    );
  }

  // Sculpted upper eyelid arch + inner tear duct + lower lid highlight + lateral canthus + brow bridge
  open.push(
    { x: -midX, y: yCenter + eyeH * 0.64, z: zSclera - 0.05, sx: 2.84, sy: 0.26, sz: 0.28, color: skinShade },
    { x: midX, y: yCenter + eyeH * 0.64, z: zSclera - 0.05, sx: 2.84, sy: 0.26, sz: 0.28, color: skinShade },
    { x: -midX, y: yCenter + eyeH * 0.84, z: zSclera - 0.09, sx: 2.4, sy: 0.22, sz: 0.22, color: skinLight },
    { x: midX, y: yCenter + eyeH * 0.84, z: zSclera - 0.09, sx: 2.4, sy: 0.22, sz: 0.22, color: skinLight },
    { x: -ductX, y: yCenter - 0.06, z: zSclera - 0.02, sx: 0.28, sy: eyeH * 0.58, sz: 0.38, color: skinShade },
    { x: ductX, y: yCenter - 0.06, z: zSclera - 0.02, sx: 0.28, sy: eyeH * 0.58, sz: 0.38, color: skinShade },
    { x: -midX, y: yCenter - eyeH * 0.56, z: zSclera - 0.06, sx: 2.6, sy: 0.2, sz: 0.3, color: skinLight },
    { x: midX, y: yCenter - eyeH * 0.56, z: zSclera - 0.06, sx: 2.6, sy: 0.2, sz: 0.3, color: skinLight },
    { x: -(4.48 * spread), y: yCenter - 0.12, z: zSclera + 0.02, sx: 0.44, sy: 0.24, sz: 0.22, color: skinShade },
    { x: 4.48 * spread, y: yCenter - 0.12, z: zSclera + 0.02, sx: 0.44, sy: 0.24, sz: 0.22, color: skinShade },
    { x: -(1.42 * spread), y: yCenter + 1.48, z: zBrow + 0.03, sx: 0.56, sy: 0.32, sz: 0.42, color: browLight },
    { x: 1.42 * spread, y: yCenter + 1.48, z: zBrow + 0.03, sx: 0.56, sy: 0.32, sz: 0.42, color: browLight }
  );

  if (options.lashes) {
    const lx1 = 4.42 * spread;
    const lx2 = 4.78 * spread;
    open.push(
      { x: -lx1, y: yCenter + eyeH * 0.34, z: zIris + 0.02, sx: 0.56, sy: 0.4, sz: 0.48, color: browColor },
      { x: lx1, y: yCenter + eyeH * 0.34, z: zIris + 0.02, sx: 0.56, sy: 0.4, sz: 0.48, color: browColor },
      { x: -lx2, y: yCenter + eyeH * 0.5, z: zIris + 0.1, sx: 0.42, sy: 0.3, sz: 0.44, color: browColor },
      { x: lx2, y: yCenter + eyeH * 0.5, z: zIris + 0.1, sx: 0.42, sy: 0.3, sz: 0.44, color: browColor }
    );
  }

  if (options.underEyeShade) {
    open.push(
      { x: -midX, y: yCenter - eyeH * 0.74, z: zSclera - 0.08, sx: 2.42, sy: 0.26, sz: 0.22, color: skinShade },
      { x: midX, y: yCenter - eyeH * 0.74, z: zSclera - 0.08, sx: 2.42, sy: 0.26, sz: 0.22, color: skinShade }
    );
  }

  const closed: UnitVoxelBox[] = [
    ...buildBrows(1.54),
    { x: -midX, y: yCenter + 0.42, z: zSclera, sx: 2.76, sy: 0.66, sz: 0.46, color: skinColor },
    { x: midX, y: yCenter + 0.42, z: zSclera, sx: 2.76, sy: 0.66, sz: 0.46, color: skinColor },
    { x: -midX, y: yCenter - 0.18, z: zIris, sx: 2.94, sy: 0.42, sz: 0.58, color: 0x241610 },
    { x: midX, y: yCenter - 0.18, z: zIris, sx: 2.94, sy: 0.42, sz: 0.58, color: 0x241610 },
    { x: -midX, y: yCenter - 0.68, z: zSclera - 0.04, sx: 2.7, sy: 0.32, sz: 0.42, color: skinShade },
    { x: midX, y: yCenter - 0.68, z: zSclera - 0.04, sx: 2.7, sy: 0.32, sz: 0.42, color: skinShade },
  ];

  return { open, closed };
}

/**
 * 2x Sculpted Head Base with archetype-differentiated skull/jaw proportions, cheekbones,
 * brow ridge, 4-part ears, 6-part nose, sculpted lips, facial hair, and layered hair.
 */
export function makeStandardHeadBase(
  skin: number,
  skinLight: number,
  skinShade: number,
  hair: number,
  mouthColor = 0x6e3f27,
  options: StandardHeadOptions = {}
): UnitVoxelBox[] {
  const jawStyle = options.jawStyle ?? 'standard';
  const profile: HeadBuildProfile =
    options.headProfile ??
    (jawStyle === 'square' ? 'broad' : jawStyle === 'slender' ? 'slender' : 'balanced');

  const noseStyle = options.noseStyle ?? 'standard';
  const mouthStyle = options.mouthStyle ?? 'neutral';
  const hairStyle = options.hairStyle ?? 'short';
  const facialHair = options.facialHair ?? 'none';
  const cheekStyle = options.cheekStyle ?? 'none';
  const scar = options.scar ?? 'none';
  const warPaint = options.warPaint ?? 'none';

  // Archetype-specific head widths/depths (strictly non-uniform across human & folklore silhouettes)
  const headWidth =
    profile === 'broad'
      ? 10.6
      : profile === 'slender'
      ? 9.5
      : profile === 'elder'
      ? 9.9
      : profile === 'sprite'
      ? 11.2
      : 10.3;
  const headDepth =
    profile === 'broad'
      ? 9.8
      : profile === 'slender'
      ? 9.0
      : profile === 'elder'
      ? 9.4
      : profile === 'sprite'
      ? 10.2
      : 9.6;
  const jawWidth =
    profile === 'broad'
      ? 10.1
      : profile === 'slender'
      ? 7.8
      : profile === 'elder'
      ? 8.4
      : profile === 'sprite'
      ? 10.2
      : 9.2;
  const jawDepth = headDepth - 0.56;
  const faceZ = headDepth * 0.5;
  const sideX = headWidth * 0.5;

  const boxes: UnitVoxelBox[] = [
    // Upper cranium core: y in [2.6, 8.9], strictly staggered from lower jaw and crown cap
    { x: 0, y: 5.75, z: 0, sx: headWidth, sy: 6.3, sz: headDepth, color: skin },
    // Lower jaw & chin block: y in [0.0, 3.0], narrower sx/sz so zero coplanar faces with cranium
    { x: 0, y: 1.5, z: -0.04, sx: jawWidth, sy: 3.0, sz: jawDepth, color: skin },
    // Rounded cranium dome crown cap (y in [8.5, 9.4])
    { x: 0, y: 8.95, z: -0.1, sx: headWidth - 1.2, sy: 0.9, sz: headDepth - 1.1, color: skin },
    // Subtle chin projection & under-jaw neck shadow
    { x: 0, y: 0.65, z: faceZ - 0.1, sx: jawWidth * 0.58, sy: 0.78, sz: 0.52, color: skinLight },
    { x: 0, y: -0.12, z: -0.18, sx: jawWidth - 1.0, sy: 0.34, sz: jawDepth - 0.9, color: skinShade },
    // Supraorbital brow arches, glabella crease & temple planes
    { x: -sideX * 0.54, y: 6.76, z: faceZ + 0.06, sx: 2.6, sy: 0.4, sz: 0.24, color: skinLight },
    { x: sideX * 0.54, y: 6.76, z: faceZ + 0.06, sx: 2.6, sy: 0.4, sz: 0.24, color: skinLight },
    { x: 0, y: 6.6, z: faceZ + 0.06, sx: 0.72, sy: 0.62, sz: 0.2, color: skinShade },
    { x: -(sideX + 0.04), y: 4.35, z: 2.9, sx: 0.22, sy: 1.84, sz: 1.32, color: skinShade },
    { x: sideX + 0.04, y: 4.35, z: 2.9, sx: 0.22, sy: 1.84, sz: 1.32, color: skinShade },
    // Sculpted 5-part ears (helix rim + outer ear + concha shadow + tragus + earlobe)
    { x: -(sideX + 0.44), y: 4.52, z: -0.2, sx: 1.0, sy: 2.44, sz: 1.66, color: skin },
    { x: -(sideX + 0.78), y: 4.62, z: -0.32, sx: 0.42, sy: 2.1, sz: 0.76, color: skinLight },
    { x: -(sideX + 0.84), y: 4.6, z: -0.12, sx: 0.4, sy: 1.32, sz: 0.86, color: skinShade },
    { x: -(sideX + 0.62), y: 4.18, z: 0.38, sx: 0.34, sy: 0.64, sz: 0.42, color: skinLight },
    { x: -(sideX + 0.4), y: 3.12, z: -0.16, sx: 0.78, sy: 0.56, sz: 0.9, color: skinLight },
    { x: sideX + 0.44, y: 4.52, z: -0.2, sx: 1.0, sy: 2.44, sz: 1.66, color: skin },
    { x: sideX + 0.78, y: 4.62, z: -0.32, sx: 0.42, sy: 2.1, sz: 0.76, color: skinLight },
    { x: sideX + 0.84, y: 4.6, z: -0.12, sx: 0.4, sy: 1.32, sz: 0.86, color: skinShade },
    { x: sideX + 0.62, y: 4.18, z: 0.38, sx: 0.34, sy: 0.64, sz: 0.42, color: skinLight },
    { x: sideX + 0.4, y: 3.12, z: -0.16, sx: 0.78, sy: 0.56, sz: 0.9, color: skinLight },
    // Frontal forehead bossing, zygomatic highlights, lateral skull temple ridges & occipital curve
    { x: 0, y: 8.14, z: faceZ - 0.08, sx: headWidth - 3.6, sy: 0.48, sz: 0.34, color: skinLight },
    { x: -(sideX - 1.24), y: 4.02, z: faceZ - 0.06, sx: 1.24, sy: 0.5, sz: 0.32, color: skinLight },
    { x: sideX - 1.24, y: 4.02, z: faceZ - 0.06, sx: 1.24, sy: 0.5, sz: 0.32, color: skinLight },
    { x: -1.78, y: 3.04, z: faceZ - 0.02, sx: 0.46, sy: 0.74, sz: 0.3, color: skinShade },
    { x: 1.78, y: 3.04, z: faceZ - 0.02, sx: 0.46, sy: 0.74, sz: 0.3, color: skinShade },
    { x: -(sideX + 0.04), y: 6.6, z: 1.45, sx: 0.24, sy: 1.8, sz: 1.1, color: skinShade },
    { x: sideX + 0.04, y: 6.6, z: 1.45, sx: 0.24, sy: 1.8, sz: 1.1, color: skinShade },
    { x: 0, y: 9.48, z: -0.14, sx: headWidth - 2.8, sy: 0.44, sz: headDepth - 2.7, color: skin },
    { x: 0, y: 2.05, z: -(faceZ - 0.22), sx: jawWidth - 1.4, sy: 1.3, sz: 0.42, color: skinShade },
    { x: -(sideX - 0.94), y: 3.16, z: -(faceZ - 0.32), sx: 0.96, sy: 1.16, sz: 0.56, color: skinShade },
    { x: sideX - 0.94, y: 3.16, z: -(faceZ - 0.32), sx: 0.96, sy: 1.16, sz: 0.56, color: skinShade },
    // Sculpted jaw-angle masseters, chin corners, throat taper & mental ridge
    { x: -(jawWidth * 0.5 - 0.18), y: 2.02, z: -0.5, sx: 0.66, sy: 1.44, sz: 2.8, color: skinShade },
    { x: jawWidth * 0.5 - 0.18, y: 2.02, z: -0.5, sx: 0.66, sy: 1.44, sz: 2.8, color: skinShade },
    { x: -(jawWidth * 0.32), y: 0.58, z: -0.04 + jawDepth * 0.5 + 0.04, sx: 0.68, sy: 0.58, sz: 0.32, color: skin },
    { x: jawWidth * 0.32, y: 0.58, z: -0.04 + jawDepth * 0.5 + 0.04, sx: 0.68, sy: 0.58, sz: 0.32, color: skin },
    { x: 0, y: 1.24, z: -0.04 + jawDepth * 0.5 + 0.11, sx: 1.38, sy: 0.28, sz: 0.24, color: skinLight },
    { x: 0, y: -0.26, z: -0.24, sx: jawWidth - 2.2, sy: 0.28, sz: jawDepth - 2.0, color: skinShade },
  ];

  // Philtrum & lower-chin cleft when not occluded
  if (facialHair === 'none' || facialHair === 'goatee' || facialHair === 'stubble') {
    boxes.push({ x: 0, y: 2.62, z: faceZ + 0.09, sx: 0.38, sy: 0.24, sz: 0.14, color: skinShade });
  }

  // Cheeks & cheekbone contouring
  const cheekX = sideX * 0.68;
  boxes.push(
    { x: -cheekX * 0.88, y: 2.48, z: -0.04 + jawDepth * 0.5 - 0.06, sx: 1.42, sy: 0.68, sz: 0.36, color: skinShade },
    { x: cheekX * 0.88, y: 2.48, z: -0.04 + jawDepth * 0.5 - 0.06, sx: 1.42, sy: 0.68, sz: 0.36, color: skinShade }
  );
  if (cheekStyle === 'rosy') {
    boxes.push(
      { x: -cheekX, y: 3.3, z: faceZ + 0.04, sx: 1.9, sy: 0.92, sz: 0.46, color: 0xd97c73 },
      { x: cheekX, y: 3.3, z: faceZ + 0.04, sx: 1.9, sy: 0.92, sz: 0.46, color: 0xd97c73 }
    );
  } else if (cheekStyle === 'hollow') {
    boxes.push(
      { x: -cheekX * 0.96, y: 3.12, z: faceZ - 0.08, sx: 1.95, sy: 0.88, sz: 0.42, color: skinShade },
      { x: cheekX * 0.96, y: 3.12, z: faceZ - 0.08, sx: 1.95, sy: 0.88, sz: 0.42, color: skinShade }
    );
  } else {
    boxes.push(
      { x: -cheekX, y: 3.34, z: faceZ - 0.04, sx: 1.96, sy: 1.0, sz: 0.46, color: skinLight },
      { x: cheekX, y: 3.34, z: faceZ - 0.04, sx: 1.96, sy: 1.0, sz: 0.46, color: skinLight }
    );
    if (cheekStyle === 'soot') {
      boxes.push(
        { x: -cheekX * 0.98, y: 3.28, z: faceZ + 0.32, sx: 1.6, sy: 0.7, sz: 0.26, color: 0x3b2e28 },
        { x: -cheekX * 0.86, y: 3.55, z: faceZ + 0.46, sx: 0.9, sy: 0.36, sz: 0.16, color: 0x2b201b }
      );
    } else if (cheekStyle === 'sunburn') {
      boxes.push(
        { x: -cheekX * 0.95, y: 3.44, z: faceZ + 0.24, sx: 1.72, sy: 0.72, sz: 0.3, color: 0xc26546 },
        { x: cheekX * 0.95, y: 3.44, z: faceZ + 0.24, sx: 1.72, sy: 0.72, sz: 0.3, color: 0xc26546 }
      );
    } else if (cheekStyle === 'freckles') {
      boxes.push(
        { x: -cheekX * 0.84, y: 3.48, z: faceZ + 0.25, sx: 0.42, sy: 0.38, sz: 0.26, color: 0x6e3e22 },
        { x: -cheekX * 1.08, y: 3.16, z: faceZ + 0.25, sx: 0.42, sy: 0.38, sz: 0.26, color: 0x6e3e22 },
        { x: cheekX * 0.84, y: 3.48, z: faceZ + 0.25, sx: 0.42, sy: 0.38, sz: 0.26, color: 0x6e3e22 },
        { x: cheekX * 1.08, y: 3.16, z: faceZ + 0.25, sx: 0.42, sy: 0.38, sz: 0.26, color: 0x6e3e22 }
      );
    }
  }

  // Sculpted 6-part nose variations (upper bridge + lower ridge + tip + alar nostrils + shadow)
  if (noseStyle === 'broad') {
    boxes.push(
      { x: 0, y: 4.72, z: faceZ + 0.22, sx: 1.66, sy: 1.56, sz: 0.72, color: skinLight },
      { x: 0, y: 3.54, z: faceZ + 0.52, sx: 2.08, sy: 1.02, sz: 1.08, color: skin },
      { x: 0, y: 3.68, z: faceZ + 0.96, sx: 1.18, sy: 0.56, sz: 0.36, color: skinLight },
      { x: -1.24, y: 3.44, z: faceZ + 0.28, sx: 0.62, sy: 0.66, sz: 0.4, color: skinShade },
      { x: 1.24, y: 3.44, z: faceZ + 0.28, sx: 0.62, sy: 0.66, sz: 0.4, color: skinShade },
      { x: 0, y: 3.06, z: faceZ + 0.36, sx: 1.84, sy: 0.24, sz: 0.38, color: skinShade }
    );
  } else if (noseStyle === 'narrow') {
    boxes.push(
      { x: 0, y: 4.8, z: faceZ + 0.26, sx: 1.0, sy: 1.76, sz: 0.82, color: skinLight },
      { x: 0, y: 3.64, z: faceZ + 0.52, sx: 1.28, sy: 0.84, sz: 0.94, color: skin },
      { x: 0, y: 3.74, z: faceZ + 0.92, sx: 0.74, sy: 0.48, sz: 0.32, color: skinLight },
      { x: -0.78, y: 3.52, z: faceZ + 0.28, sx: 0.42, sy: 0.5, sz: 0.4, color: skinShade },
      { x: 0.78, y: 3.52, z: faceZ + 0.28, sx: 0.42, sy: 0.5, sz: 0.4, color: skinShade },
      { x: 0, y: 3.22, z: faceZ + 0.36, sx: 1.06, sy: 0.24, sz: 0.38, color: skinShade }
    );
  } else if (noseStyle === 'button') {
    boxes.push(
      { x: 0, y: 4.54, z: faceZ + 0.2, sx: 1.04, sy: 1.2, sz: 0.66, color: skinLight },
      { x: 0, y: 3.64, z: faceZ + 0.44, sx: 1.4, sy: 0.86, sz: 0.9, color: skin },
      { x: 0, y: 3.72, z: faceZ + 0.82, sx: 0.86, sy: 0.5, sz: 0.3, color: skinLight },
      { x: -0.86, y: 3.52, z: faceZ + 0.28, sx: 0.42, sy: 0.5, sz: 0.4, color: skinShade },
      { x: 0.86, y: 3.52, z: faceZ + 0.28, sx: 0.42, sy: 0.5, sz: 0.4, color: skinShade },
      { x: 0, y: 3.18, z: faceZ + 0.36, sx: 1.14, sy: 0.24, sz: 0.38, color: skinShade }
    );
  } else if (noseStyle === 'elder') {
    boxes.push(
      { x: 0, y: 4.78, z: faceZ + 0.3, sx: 1.28, sy: 1.92, sz: 0.9, color: skinLight },
      { x: 0, y: 3.44, z: faceZ + 0.64, sx: 1.6, sy: 1.06, sz: 1.22, color: skin },
      { x: 0, y: 3.3, z: faceZ + 1.12, sx: 1.0, sy: 0.6, sz: 0.4, color: skinLight },
      { x: -0.94, y: 3.32, z: faceZ + 0.28, sx: 0.5, sy: 0.58, sz: 0.4, color: skinShade },
      { x: 0.94, y: 3.32, z: faceZ + 0.28, sx: 0.5, sy: 0.58, sz: 0.4, color: skinShade },
      { x: 0, y: 2.92, z: faceZ + 0.36, sx: 1.3, sy: 0.24, sz: 0.38, color: skinShade }
    );
  } else {
    boxes.push(
      { x: 0, y: 4.68, z: faceZ + 0.24, sx: 1.32, sy: 1.7, sz: 0.74, color: skinLight },
      { x: 0, y: 3.56, z: faceZ + 0.48, sx: 1.6, sy: 0.94, sz: 1.02, color: skin },
      { x: 0, y: 3.66, z: faceZ + 0.88, sx: 0.92, sy: 0.52, sz: 0.32, color: skinLight },
      { x: -0.94, y: 3.44, z: faceZ + 0.28, sx: 0.46, sy: 0.54, sz: 0.4, color: skinShade },
      { x: 0.94, y: 3.44, z: faceZ + 0.28, sx: 0.46, sy: 0.54, sz: 0.4, color: skinShade },
      { x: 0, y: 3.08, z: faceZ + 0.36, sx: 1.36, sy: 0.24, sz: 0.38, color: skinShade }
    );
  }

  // Mouth expressions (jaw front plane sits at z = -0.04 + jawDepth * 0.5)
  const jawFront = -0.04 + jawDepth * 0.5;
  if (mouthStyle === 'smile') {
    boxes.push(
      { x: 0, y: 2.04, z: jawFront + 0.14, sx: 2.72, sy: 0.52, sz: 0.48, color: mouthColor },
      { x: -1.66, y: 2.34, z: jawFront + 0.18, sx: 0.7, sy: 0.46, sz: 0.44, color: mouthColor },
      { x: 1.66, y: 2.34, z: jawFront + 0.18, sx: 0.7, sy: 0.46, sz: 0.44, color: mouthColor },
      { x: 0, y: 1.62, z: jawFront + 0.08, sx: 1.54, sy: 0.2, sz: 0.22, color: skinShade }
    );
  } else if (mouthStyle === 'smirk') {
    boxes.push(
      { x: 0.2, y: 2.1, z: jawFront + 0.14, sx: 2.6, sy: 0.5, sz: 0.48, color: mouthColor },
      { x: 1.78, y: 2.38, z: jawFront + 0.18, sx: 0.74, sy: 0.46, sz: 0.44, color: mouthColor },
      { x: 0.12, y: 1.64, z: jawFront + 0.08, sx: 1.46, sy: 0.2, sz: 0.22, color: skinShade }
    );
  } else if (mouthStyle === 'grin') {
    boxes.push(
      { x: 0, y: 2.16, z: jawFront + 0.18, sx: 2.92, sy: 0.66, sz: 0.48, color: 0xf4efe2 },
      { x: 0, y: 1.64, z: jawFront + 0.12, sx: 2.52, sy: 0.34, sz: 0.44, color: mouthColor },
      { x: -1.74, y: 2.34, z: jawFront + 0.18, sx: 0.62, sy: 0.5, sz: 0.4, color: mouthColor },
      { x: 1.74, y: 2.34, z: jawFront + 0.18, sx: 0.62, sy: 0.5, sz: 0.4, color: mouthColor }
    );
  } else if (mouthStyle === 'grim') {
    boxes.push(
      { x: 0, y: 2.12, z: jawFront + 0.14, sx: 3.26, sy: 0.38, sz: 0.46, color: mouthColor },
      { x: -1.86, y: 1.88, z: jawFront + 0.18, sx: 0.54, sy: 0.38, sz: 0.42, color: mouthColor },
      { x: 1.86, y: 1.88, z: jawFront + 0.18, sx: 0.54, sy: 0.38, sz: 0.42, color: mouthColor },
      { x: 0, y: 1.64, z: jawFront + 0.08, sx: 1.66, sy: 0.2, sz: 0.22, color: skinShade }
    );
  } else if (mouthStyle === 'lips') {
    const lipLight = shadeHex(mouthColor, 1.12);
    boxes.push(
      { x: 0, y: 2.02, z: jawFront + 0.14, sx: 2.58, sy: 0.56, sz: 0.52, color: mouthColor },
      { x: 0, y: 2.38, z: jawFront + 0.2, sx: 1.72, sy: 0.34, sz: 0.48, color: lipLight },
      { x: 0, y: 1.56, z: jawFront + 0.08, sx: 1.42, sy: 0.2, sz: 0.22, color: skinShade }
    );
  } else {
    boxes.push(
      { x: 0, y: 2.16, z: jawFront + 0.14, sx: 3.06, sy: 0.6, sz: 0.48, color: mouthColor },
      { x: 0, y: 1.64, z: jawFront + 0.08, sx: 1.5, sy: 0.2, sz: 0.22, color: skinShade }
    );
  }

  // Facial hair
  const hairShadow = shadeHex(hair, 0.8);
  const hairHighlight = shadeHex(hair, 1.18);
  if (facialHair === 'mustache') {
    boxes.push(
      { x: 0, y: 2.76, z: jawFront + 0.38, sx: 4.0, sy: 0.68, sz: 0.52, color: hair },
      { x: -2.24, y: 2.52, z: jawFront + 0.32, sx: 0.78, sy: 0.5, sz: 0.48, color: hairShadow },
      { x: 2.24, y: 2.52, z: jawFront + 0.32, sx: 0.78, sy: 0.5, sz: 0.48, color: hairShadow }
    );
  } else if (facialHair === 'handlebar') {
    boxes.push(
      { x: 0, y: 2.76, z: jawFront + 0.38, sx: 3.7, sy: 0.64, sz: 0.52, color: hair },
      { x: -2.24, y: 2.98, z: jawFront + 0.32, sx: 0.84, sy: 0.84, sz: 0.48, color: hairShadow },
      { x: 2.24, y: 2.98, z: jawFront + 0.32, sx: 0.84, sy: 0.84, sz: 0.48, color: hairShadow }
    );
  } else if (facialHair === 'goatee') {
    boxes.push(
      { x: 0, y: 0.62, z: jawFront + 0.22, sx: 1.88, sy: 0.96, sz: 0.58, color: hair },
      { x: 0, y: 0.1, z: jawFront + 0.16, sx: 1.1, sy: 0.42, sz: 0.44, color: hairShadow }
    );
  } else if (facialHair === 'stubble') {
    boxes.push(
      { x: 0, y: 0.78, z: jawFront + 0.1, sx: jawWidth + 0.4, sy: 1.18, sz: 0.32, color: hair },
      { x: 0, y: 0.64, z: jawFront + 0.24, sx: 3.1, sy: 0.82, sz: 0.28, color: hairShadow }
    );
  } else if (facialHair === 'elderBeard') {
    boxes.push(
      { x: 0, y: 2.72, z: jawFront + 0.38, sx: 4.14, sy: 0.66, sz: 0.5, color: hair },
      { x: 0, y: 0.48, z: jawFront + 0.28, sx: 3.4, sy: 2.24, sz: 0.66, color: hair },
      { x: 0, y: -1.44, z: jawFront + 0.2, sx: 1.84, sy: 1.32, sz: 0.54, color: hairShadow }
    );
  } else if (facialHair === 'fullBeard') {
    boxes.push(
      { x: 0, y: 0.9, z: jawFront + 0.04, sx: jawWidth + 0.6, sy: 2.02, sz: 1.36, color: hair },
      { x: 0, y: -0.62, z: jawFront - 0.12, sx: 6.1, sy: 1.32, sz: 1.08, color: hairShadow },
      { x: 0, y: 2.72, z: jawFront + 0.5, sx: 4.1, sy: 0.66, sz: 0.54, color: hair }
    );
  }

  // Age creases
  if (options.wrinkles) {
    boxes.push(
      { x: 0, y: 8.0, z: faceZ + 0.08, sx: 4.8, sy: 0.3, sz: 0.28, color: skinShade },
      { x: -cheekX * 0.66, y: 2.8, z: jawFront + 0.14, sx: 0.38, sy: 1.0, sz: 0.28, color: skinShade },
      { x: cheekX * 0.66, y: 2.8, z: jawFront + 0.14, sx: 0.38, sy: 1.0, sz: 0.28, color: skinShade }
    );
  }

  // Scars
  if (scar === 'cheekLeft') {
    boxes.push(
      { x: cheekX * 0.74, y: 4.08, z: faceZ + 0.18, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 },
      { x: cheekX * 0.85, y: 3.64, z: faceZ + 0.22, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 },
      { x: cheekX * 0.96, y: 3.2, z: faceZ + 0.26, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 }
    );
  } else if (scar === 'cheekRight') {
    boxes.push(
      { x: -cheekX * 0.74, y: 4.08, z: faceZ + 0.18, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 },
      { x: -cheekX * 0.85, y: 3.64, z: faceZ + 0.22, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 },
      { x: -cheekX * 0.96, y: 3.2, z: faceZ + 0.26, sx: 0.46, sy: 0.46, sz: 0.3, color: 0x7d3a30 }
    );
  } else if (scar === 'browRight') {
    boxes.push(
      { x: -sideX * 0.62, y: 7.8, z: faceZ + 0.22, sx: 0.42, sy: 1.08, sz: 0.3, color: 0x7d3a30 },
      { x: -sideX * 0.66, y: 4.36, z: faceZ + 0.22, sx: 0.42, sy: 0.66, sz: 0.3, color: 0x7d3a30 }
    );
  }

  // Ritual markings
  if (warPaint === 'pintados') {
    boxes.push(
      { x: -cheekX * 0.96, y: 3.32, z: faceZ + 0.24, sx: 1.84, sy: 0.46, sz: 0.3, color: 0x212936 },
      { x: cheekX * 0.96, y: 3.32, z: faceZ + 0.24, sx: 1.84, sy: 0.46, sz: 0.3, color: 0x212936 },
      { x: 0, y: 0.88, z: jawFront + 0.22, sx: 0.7, sy: 0.9, sz: 0.3, color: 0x212936 }
    );
  } else if (warPaint === 'hexer') {
    boxes.push(
      { x: 0, y: 7.82, z: faceZ + 0.2, sx: 0.82, sy: 1.06, sz: 0.3, color: 0x8f2447 },
      { x: -cheekX * 0.95, y: 3.24, z: faceZ + 0.24, sx: 0.7, sy: 0.7, sz: 0.3, color: 0x8f2447 },
      { x: cheekX * 0.95, y: 3.24, z: faceZ + 0.24, sx: 0.7, sy: 0.7, sz: 0.3, color: 0x8f2447 }
    );
  } else if (warPaint === 'swarm') {
    boxes.push(
      { x: -cheekX * 0.94, y: 3.28, z: faceZ + 0.24, sx: 1.68, sy: 0.46, sz: 0.3, color: 0x3b5932 },
      { x: cheekX * 0.94, y: 3.28, z: faceZ + 0.24, sx: 1.68, sy: 0.46, sz: 0.3, color: 0x3b5932 }
    );
  }

  // 2x Layered Sculpted Hairstyles (zero coplanar overlaps with cranium bounds)
  const hairTopY = 9.85;
  const hairBackZ = -(headDepth * 0.5 + 0.38);
  const hairW = headWidth + 0.56;
  const hairD = headDepth + 0.72;

  if (hairStyle === 'buzz') {
    boxes.push(
      { x: 0, y: 5.8, z: hairBackZ + 0.08, sx: hairW - 0.16, sy: 6.6, sz: 1.06, color: hair },
      { x: 0, y: 9.7, z: -0.35, sx: hairW + 0.1, sy: 1.15, sz: hairD - 0.2, color: hair },
      { x: 0, y: 9.04, z: faceZ - 0.24, sx: headWidth - 1.4, sy: 0.72, sz: 0.76, color: hair },
      { x: 0, y: 2.75, z: hairBackZ - 0.18, sx: headWidth - 1.8, sy: 0.82, sz: 0.62, color: hairShadow }
    );
  } else if (hairStyle === 'sidePart') {
    boxes.push(
      { x: 0, y: 5.4, z: hairBackZ, sx: hairW, sy: 7.4, sz: 1.38, color: hair },
      { x: 0, y: hairTopY + 0.04, z: -0.4, sx: hairW + 0.34, sy: 1.62, sz: hairD + 0.2, color: hair },
      { x: 0.84, y: hairTopY + 1.12, z: -0.18, sx: headWidth - 2.3, sy: 0.54, sz: headDepth - 1.1, color: hairHighlight },
      { x: 1.2, y: 8.88, z: faceZ - 0.1, sx: headWidth * 0.62, sy: 1.12, sz: 0.96, color: hair },
      { x: -sideX * 0.62, y: 9.1, z: faceZ - 0.2, sx: 2.1, sy: 0.74, sz: 0.78, color: hair },
      { x: -(sideX + 0.24), y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: sideX + 0.24, y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: -(sideX + 0.14), y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow },
      { x: sideX + 0.14, y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow },
      { x: 0, y: 2.6, z: hairBackZ - 0.44, sx: headWidth - 1.9, sy: 1.75, sz: 0.7, color: hairShadow }
    );
  } else if (hairStyle === 'spiky') {
    boxes.push(
      { x: 0, y: 5.4, z: hairBackZ, sx: hairW, sy: 7.4, sz: 1.38, color: hair },
      { x: 0, y: hairTopY + 0.1, z: -0.45, sx: hairW + 0.26, sy: 1.72, sz: hairD + 0.1, color: hair },
      { x: -2.15, y: hairTopY + 1.3, z: 0.2, sx: 2.55, sy: 1.04, sz: 2.85, color: hairHighlight },
      { x: 0.4, y: hairTopY + 1.5, z: -1.15, sx: 3.05, sy: 1.2, sz: 3.05, color: hair },
      { x: 2.55, y: hairTopY + 1.25, z: 0.75, sx: 2.4, sy: 0.92, sz: 2.65, color: hairHighlight },
      { x: -2.6, y: 8.92, z: faceZ - 0.12, sx: 2.15, sy: 1.26, sz: 0.88, color: hair },
      { x: 0, y: 8.72, z: faceZ + 0.02, sx: 2.35, sy: 1.54, sz: 0.92, color: hairHighlight },
      { x: 2.6, y: 8.92, z: faceZ - 0.12, sx: 2.15, sy: 1.26, sz: 0.88, color: hair },
      { x: -(sideX + 0.24), y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: sideX + 0.24, y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: -(sideX + 0.14), y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow },
      { x: sideX + 0.14, y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow }
    );
  } else if (hairStyle === 'bangsParted') {
    boxes.push(
      { x: 0, y: 5.4, z: hairBackZ, sx: hairW, sy: 7.4, sz: 1.38, color: hair },
      { x: 0, y: hairTopY + 0.1, z: -0.45, sx: hairW + 0.26, sy: 1.72, sz: hairD + 0.1, color: hair },
      { x: 0, y: hairTopY + 1.12, z: -0.65, sx: headWidth - 1.9, sy: 0.5, sz: headDepth - 1.9, color: hairHighlight },
      { x: -2.2, y: 8.88, z: faceZ - 0.18, sx: 3.4, sy: 1.08, sz: 0.88, color: hair },
      { x: 2.2, y: 8.88, z: faceZ - 0.18, sx: 3.4, sy: 1.08, sz: 0.88, color: hair },
      { x: -(sideX - 0.62), y: 6.85, z: faceZ - 0.3, sx: 1.46, sy: 3.3, sz: 0.8, color: hairShadow },
      { x: sideX - 0.62, y: 6.85, z: faceZ - 0.3, sx: 1.46, sy: 3.3, sz: 0.8, color: hairShadow },
      { x: -(sideX + 0.24), y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: sideX + 0.24, y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: -(sideX + 0.14), y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hair },
      { x: sideX + 0.14, y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hair }
    );
  } else if (hairStyle === 'saltPepper') {
    boxes.push(
      { x: 0, y: 5.4, z: hairBackZ, sx: hairW, sy: 7.4, sz: 1.38, color: hair },
      { x: 0, y: hairTopY + 0.08, z: -0.45, sx: hairW + 0.22, sy: 1.7, sz: hairD + 0.1, color: hair },
      { x: 0, y: 9.02, z: faceZ - 0.24, sx: headWidth - 1.4, sy: 0.92, sz: 0.84, color: hair },
      { x: -(sideX + 0.26), y: 6.55, z: -2.6, sx: 0.88, sy: 4.2, sz: 3.2, color: 0x9aa3ad },
      { x: sideX + 0.26, y: 6.55, z: -2.6, sx: 0.88, sy: 4.2, sz: 3.2, color: 0x9aa3ad },
      { x: -(sideX + 0.14), y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: 0x9aa3ad },
      { x: sideX + 0.14, y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: 0x9aa3ad },
      { x: 0, y: 2.86, z: hairBackZ - 0.44, sx: headWidth - 1.6, sy: 1.66, sz: 0.7, color: 0x9aa3ad }
    );
  } else if (hairStyle === 'longWild') {
    boxes.push(
      { x: 0, y: 3.0, z: hairBackZ - 0.08, sx: hairW + 0.36, sy: 10.9, sz: 1.56, color: hair },
      { x: -3.25, y: 0.45, z: hairBackZ - 0.64, sx: 3.0, sy: 6.8, sz: 1.0, color: hairShadow },
      { x: 3.25, y: 0.95, z: hairBackZ - 0.64, sx: 3.0, sy: 6.2, sz: 1.0, color: hairShadow },
      { x: 0, y: hairTopY + 0.12, z: -0.45, sx: hairW + 0.32, sy: 1.8, sz: hairD + 0.2, color: hair },
      { x: 0, y: 8.98, z: faceZ - 0.22, sx: headWidth - 1.44, sy: 1.06, sz: 0.88, color: hair },
      { x: -(sideX + 0.26), y: 5.15, z: -0.85, sx: 1.0, sy: 6.2, sz: 3.7, color: hair },
      { x: sideX + 0.26, y: 5.15, z: -0.85, sx: 1.0, sy: 6.2, sz: 3.7, color: hair }
    );
  } else {
    boxes.push(
      { x: 0, y: 5.4, z: hairBackZ, sx: hairW, sy: 7.4, sz: 1.38, color: hair },
      { x: 0, y: hairTopY + 0.08, z: -0.45, sx: hairW + 0.22, sy: 1.7, sz: hairD + 0.1, color: hair },
      { x: 0, y: hairTopY + 1.08, z: -0.45, sx: headWidth - 1.9, sy: 0.46, sz: headDepth - 1.9, color: hairHighlight },
      { x: 0, y: 9.02, z: faceZ - 0.24, sx: headWidth - 1.4, sy: 0.92, sz: 0.84, color: hair },
      { x: -(sideX + 0.24), y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: sideX + 0.24, y: 6.55, z: -2.6, sx: 0.84, sy: 4.2, sz: 3.2, color: hair },
      { x: -(sideX + 0.14), y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow },
      { x: sideX + 0.14, y: 5.75, z: 1.42, sx: 0.6, sy: 2.6, sz: 1.0, color: hairShadow }
    );
  }

  return boxes;
}

/**
 * 2x Sculpted Body-Archetype Torso Builder (y ~ 12.6 .. 26.2).
 * Differentiates silhouettes across broad laborers, slender agile fighters, balanced civic roles,
 * stooped/robed sages, diminutive sprites, and colossi with layered anatomy & garment bevels.
 */
export function makeArchetypeTorso(
  archetype: BodyArchetype,
  opts: ArchetypeTorsoOptions
): UnitVoxelBox[] {
  const { lowerColor, upperColor, skinColor, beltColor, buckleColor, collarColor, hemColor } = opts;
  const lowerShade = shadeHex(lowerColor, 0.82);
  const upperShade = shadeHex(upperColor, 0.84);
  const upperLight = shadeHex(upperColor, 1.1);
  const skinShade = shadeHex(skinColor, 0.88);
  const resolvedBelt = beltColor ?? shadeHex(lowerColor, 0.64);
  const resolvedCollar = collarColor ?? upperShade;
  const resolvedHem = hemColor ?? lowerShade;
  const headZ = opts.headZ ?? (opts.stoop ? 0.55 : 0);

  const boxes: UnitVoxelBox[] = [];

  if (archetype === 'vanguard') {
    // Broad barrel chest, pronounced traps, oblique waist taper, wide muscular pelvis & neck
    boxes.push(
      { x: 0, y: 14.3, z: 0, sx: 10.2, sy: 3.0, sz: 6.1, color: lowerColor },
      { x: 0, y: 16.25, z: 0, sx: 10.7, sy: 1.35, sz: 6.5, color: resolvedBelt },
      { x: 0, y: 18.0, z: 0, sx: 10.1, sy: 2.4, sz: 6.15, color: upperShade },
      { x: 0, y: 21.0, z: 0.08, sx: 11.4, sy: 4.5, sz: 6.75, color: upperColor },
      // Sculpted pectoral & upper back shoulder relief
      { x: -2.4, y: 21.5, z: 3.45, sx: 4.2, sy: 2.6, sz: 0.5, color: upperLight },
      { x: 2.4, y: 21.5, z: 3.45, sx: 4.2, sy: 2.6, sz: 0.5, color: upperLight },
      { x: 0, y: 21.4, z: -3.4, sx: 8.6, sy: 3.1, sz: 0.45, color: upperShade },
      // Trapezoid shoulder shelf + collar + thick neck
      { x: 0, y: 23.6, z: 0, sx: 8.6, sy: 1.0, sz: 5.7, color: resolvedCollar },
      { x: 0, y: 24.95, z: headZ, sx: 4.8, sy: 2.9, sz: 4.3, color: skinShade }
    );
  } else if (archetype === 'agile') {
    // Sleek V-tapered athletic chest / slender bodice + trim cinched waist
    if (opts.skirtMode === 'patadyong') {
      boxes.push(
        { x: 0, y: 10.2, z: 0, sx: 10.5, sy: 1.2, sz: 7.0, color: resolvedHem },
        { x: 0, y: 12.8, z: 0, sx: 9.8, sy: 4.4, sz: 6.6, color: lowerColor },
        { x: 0, y: 15.6, z: 0, sx: 8.9, sy: 2.6, sz: 6.0, color: lowerShade }
      );
    } else {
      boxes.push(
        { x: 0, y: 14.3, z: 0, sx: 8.9, sy: 2.9, sz: 5.5, color: lowerColor },
        { x: 0, y: 16.2, z: 0, sx: 8.5, sy: 1.35, sz: 5.4, color: resolvedBelt }
      );
    }
    boxes.push(
      { x: 0, y: 18.0, z: 0, sx: 8.2, sy: 2.6, sz: 5.2, color: upperShade },
      { x: 0, y: 20.85, z: 0.06, sx: 9.2, sy: 4.1, sz: 5.75, color: upperColor },
      { x: -1.9, y: 21.3, z: 2.96, sx: 3.1, sy: 2.2, sz: 0.36, color: upperLight },
      { x: 1.9, y: 21.3, z: 2.96, sx: 3.1, sy: 2.2, sz: 0.36, color: upperLight },
      { x: 0, y: 23.25, z: 0, sx: 6.8, sy: 0.9, sz: 4.8, color: resolvedCollar },
      { x: 0, y: 24.75, z: headZ, sx: 4.0, sy: 2.9, sz: 3.8, color: skinShade }
    );
  } else if (archetype === 'sage') {
    const stoopZ = opts.stoop ? 0.38 : 0;
    if (opts.skirtMode === 'cassock' || opts.skirtMode === 'robe') {
      boxes.push(
        { x: 0, y: 6.8, z: 0, sx: 11.2, sy: 5.8, sz: 7.0, color: lowerShade },
        { x: 0, y: 12.6, z: 0, sx: 10.3, sy: 6.6, sz: 6.45, color: lowerColor },
        { x: 0, y: 16.2, z: 0, sx: 10.6, sy: 1.45, sz: 6.6, color: resolvedBelt }
      );
    } else {
      boxes.push(
        { x: 0, y: 14.3, z: 0, sx: 9.5, sy: 3.0, sz: 5.8, color: lowerColor },
        { x: 0, y: 16.2, z: 0, sx: 10.2, sy: 1.45, sz: 6.3, color: resolvedBelt }
      );
    }
    boxes.push(
      { x: 0, y: 18.1, z: stoopZ * 0.4, sx: 9.4, sy: 2.8, sz: 5.85, color: upperShade },
      { x: 0, y: 21.0, z: stoopZ, sx: 9.9, sy: 4.1, sz: 6.1, color: upperColor },
      { x: 0, y: 21.9, z: -2.9 + stoopZ, sx: 7.4, sy: 2.6, sz: 0.72, color: upperShade },
      { x: 0, y: 23.35, z: stoopZ + 0.1, sx: 7.1, sy: 1.0, sz: 5.1, color: resolvedCollar },
      { x: 0, y: 24.85, z: headZ, sx: 4.3, sy: 2.9, sz: 4.0, color: skinShade }
    );
  } else {
    // Balanced 'civic' torso with rib bevels, collared shoulders & athletic neck
    boxes.push(
      { x: 0, y: 14.35, z: 0, sx: 9.5, sy: 3.0, sz: 5.85, color: lowerColor },
      { x: 0, y: 16.2, z: 0, sx: 10.3, sy: 1.4, sz: 6.4, color: resolvedBelt },
      { x: 0, y: 18.1, z: 0, sx: 9.4, sy: 2.6, sz: 5.75, color: upperShade },
      { x: 0, y: 20.9, z: 0.04, sx: 10.1, sy: 4.1, sz: 6.15, color: upperColor },
      { x: -2.1, y: 21.4, z: 3.14, sx: 3.5, sy: 2.2, sz: 0.34, color: upperLight },
      { x: 2.1, y: 21.4, z: 3.14, sx: 3.5, sy: 2.2, sz: 0.34, color: upperLight },
      { x: 0, y: 23.3, z: 0, sx: 7.6, sy: 0.9, sz: 5.1, color: resolvedCollar },
      { x: 0, y: 24.9, z: headZ, sx: 4.4, sy: 2.9, sz: 4.0, color: skinShade }
    );
  }

  if (buckleColor !== undefined) {
    boxes.push({
      x: 0,
      y: 16.2,
      z: archetype === 'agile' ? 2.9 : 3.34,
      sx: 1.75,
      sy: 1.42,
      sz: 0.46,
      color: buckleColor,
      finish: 'brass',
    });
  }

  if (opts.openChest) {
    boxes.push({
      x: 0,
      y: 21.5,
      z: archetype === 'vanguard' ? 3.42 : 3.12,
      sx: 2.35,
      sy: 3.4,
      sz: 0.32,
      color: skinColor,
    });
  }

  // Sculpted 2x torso anatomy, tailoring seams, belt loops, dorsal shoulder blades & hem pleats
  const torsoDims =
    archetype === 'vanguard'
      ? {
          lowerY: 14.3,
          lowerW: 10.2,
          lowerD: 6.1,
          beltY: 16.25,
          beltW: 10.7,
          beltD: 6.5,
          midY: 18.0,
          midW: 10.1,
          midD: 6.15,
          chestY: 21.0,
          chestW: 11.4,
          chestH: 4.5,
          chestD: 6.75,
          chestZ: 0.08,
          collarY: 23.6,
          collarW: 8.6,
          neckY: 24.95,
          neckD: 4.3,
        }
      : archetype === 'agile'
      ? {
          lowerY: opts.skirtMode === 'patadyong' ? 12.8 : 14.3,
          lowerW: opts.skirtMode === 'patadyong' ? 9.8 : 8.9,
          lowerD: opts.skirtMode === 'patadyong' ? 6.6 : 5.5,
          beltY: 16.2,
          beltW: 8.5,
          beltD: 5.4,
          midY: 18.0,
          midW: 8.2,
          midD: 5.2,
          chestY: 20.85,
          chestW: 9.2,
          chestH: 4.1,
          chestD: 5.75,
          chestZ: 0.06,
          collarY: 23.25,
          collarW: 6.8,
          neckY: 24.75,
          neckD: 3.8,
        }
      : archetype === 'sage'
      ? {
          lowerY: opts.skirtMode === 'cassock' || opts.skirtMode === 'robe' ? 12.6 : 14.3,
          lowerW: opts.skirtMode === 'cassock' || opts.skirtMode === 'robe' ? 10.3 : 9.5,
          lowerD: opts.skirtMode === 'cassock' || opts.skirtMode === 'robe' ? 6.45 : 5.8,
          beltY: 16.2,
          beltW: opts.skirtMode === 'cassock' || opts.skirtMode === 'robe' ? 10.6 : 10.2,
          beltD: opts.skirtMode === 'cassock' || opts.skirtMode === 'robe' ? 6.6 : 6.3,
          midY: 18.1,
          midW: 9.4,
          midD: 5.85,
          chestY: 21.0,
          chestW: 9.9,
          chestH: 4.1,
          chestD: 6.1,
          chestZ: opts.stoop ? 0.38 : 0,
          collarY: 23.35,
          collarW: 7.1,
          neckY: 24.85,
          neckD: 4.0,
        }
      : {
          lowerY: 14.35,
          lowerW: 9.5,
          lowerD: 5.85,
          beltY: 16.2,
          beltW: 10.3,
          beltD: 6.4,
          midY: 18.1,
          midW: 9.4,
          midD: 5.75,
          chestY: 20.9,
          chestW: 10.1,
          chestH: 4.1,
          chestD: 6.15,
          chestZ: 0.04,
          collarY: 23.3,
          collarW: 7.6,
          neckY: 24.9,
          neckD: 4.0,
        };

  const chestFrontZ = torsoDims.chestZ + torsoDims.chestD * 0.5;
  const chestBackZ = torsoDims.chestZ - torsoDims.chestD * 0.5;
  const midBackZ = (archetype === 'sage' && opts.stoop ? 0.15 : 0) - torsoDims.midD * 0.5;
  const midFrontZ = (archetype === 'sage' && opts.stoop ? 0.15 : 0) + torsoDims.midD * 0.5;

  boxes.push(
    // Shoulder seam caps & upper trapezius collar slopes
    { x: -torsoDims.chestW * 0.44, y: torsoDims.chestY + 1.48, z: torsoDims.chestZ, sx: 1.46, sy: 1.48, sz: torsoDims.chestD - 1.42, color: upperShade },
    { x: torsoDims.chestW * 0.44, y: torsoDims.chestY + 1.48, z: torsoDims.chestZ, sx: 1.46, sy: 1.48, sz: torsoDims.chestD - 1.42, color: upperShade },
    { x: -torsoDims.collarW * 0.38, y: torsoDims.collarY + 0.56, z: headZ * 0.5 - 0.14, sx: 1.72, sy: 0.78, sz: 3.44, color: resolvedCollar },
    { x: torsoDims.collarW * 0.38, y: torsoDims.collarY + 0.56, z: headZ * 0.5 - 0.14, sx: 1.72, sy: 0.78, sz: 3.44, color: resolvedCollar },
    // Clavicle highlights, lower pectoral shadow lines & lateral flank ribs
    { x: -torsoDims.collarW * 0.3, y: torsoDims.collarY - 0.36, z: chestFrontZ - 0.12, sx: 1.66, sy: 0.38, sz: 0.32, color: upperLight },
    { x: torsoDims.collarW * 0.3, y: torsoDims.collarY - 0.36, z: chestFrontZ - 0.12, sx: 1.66, sy: 0.38, sz: 0.32, color: upperLight },
    { x: -torsoDims.chestW * 0.22, y: torsoDims.chestY - 1.18, z: chestFrontZ - 0.04, sx: 3.12, sy: 0.42, sz: 0.3, color: upperShade },
    { x: torsoDims.chestW * 0.22, y: torsoDims.chestY - 1.18, z: chestFrontZ - 0.04, sx: 3.12, sy: 0.42, sz: 0.3, color: upperShade },
    { x: -(torsoDims.chestW * 0.5 + 0.02), y: torsoDims.chestY - 0.52, z: torsoDims.chestZ + 0.04, sx: 0.22, sy: 2.34, sz: torsoDims.chestD * 0.52, color: upperShade },
    { x: torsoDims.chestW * 0.5 + 0.02, y: torsoDims.chestY - 0.52, z: torsoDims.chestZ + 0.04, sx: 0.22, sy: 2.34, sz: torsoDims.chestD * 0.52, color: upperShade },
    // Mid-rib oblique side bevels & front abdomen tuck panels
    { x: -torsoDims.midW * 0.46, y: torsoDims.midY + 0.24, z: 0.06, sx: 0.72, sy: 1.88, sz: torsoDims.midD - 0.64, color: upperColor },
    { x: torsoDims.midW * 0.46, y: torsoDims.midY + 0.24, z: 0.06, sx: 0.72, sy: 1.88, sz: torsoDims.midD - 0.64, color: upperColor },
    { x: -torsoDims.midW * 0.24, y: torsoDims.midY - 0.18, z: midFrontZ + 0.04, sx: 2.18, sy: 1.84, sz: 0.28, color: upperColor },
    { x: torsoDims.midW * 0.24, y: torsoDims.midY - 0.18, z: midFrontZ + 0.04, sx: 2.18, sy: 1.84, sz: 0.28, color: upperColor },
    // Dorsal scapula reliefs, central spine seam & lower lumbar curve
    { x: -torsoDims.chestW * 0.25, y: torsoDims.chestY + 0.32, z: chestBackZ - 0.08, sx: 2.64, sy: 2.38, sz: 0.32, color: upperLight },
    { x: torsoDims.chestW * 0.25, y: torsoDims.chestY + 0.32, z: chestBackZ - 0.08, sx: 2.64, sy: 2.38, sz: 0.32, color: upperLight },
    { x: 0, y: torsoDims.chestY - 0.42, z: chestBackZ - 0.16, sx: 0.58, sy: torsoDims.chestH * 0.88, sz: 0.26, color: upperShade },
    { x: 0, y: torsoDims.midY + 0.08, z: midBackZ - 0.12, sx: torsoDims.midW * 0.62, sy: 1.88, sz: 0.26, color: upperShade },
    // Lower hip side-seams, front belt loops & rear belt cinch pads
    { x: -torsoDims.lowerW * 0.48, y: torsoDims.lowerY - 0.12, z: 0.04, sx: 0.64, sy: 2.28, sz: torsoDims.lowerD * 0.62, color: lowerShade },
    { x: torsoDims.lowerW * 0.48, y: torsoDims.lowerY - 0.12, z: 0.04, sx: 0.64, sy: 2.28, sz: torsoDims.lowerD * 0.62, color: lowerShade },
    { x: -torsoDims.beltW * 0.28, y: torsoDims.beltY + 0.02, z: torsoDims.beltD * 0.5 + 0.04, sx: 0.54, sy: 1.56, sz: 0.28, color: lowerShade },
    { x: torsoDims.beltW * 0.28, y: torsoDims.beltY + 0.02, z: torsoDims.beltD * 0.5 + 0.04, sx: 0.54, sy: 1.56, sz: 0.28, color: lowerShade },
    { x: -torsoDims.beltW * 0.24, y: torsoDims.beltY - 0.06, z: -(torsoDims.beltD * 0.5 + 0.05), sx: 1.48, sy: 1.04, sz: 0.26, color: resolvedBelt },
    { x: torsoDims.beltW * 0.24, y: torsoDims.beltY - 0.06, z: -(torsoDims.beltD * 0.5 + 0.05), sx: 1.48, sy: 1.04, sz: 0.26, color: resolvedBelt },
    // Throat front contour & rear nape tendon
    { x: 0, y: torsoDims.neckY - 0.22, z: headZ + torsoDims.neckD * 0.5, sx: 1.18, sy: 1.38, sz: 0.26, color: skinColor },
    { x: 0, y: torsoDims.neckY - 0.36, z: headZ - torsoDims.neckD * 0.5, sx: 1.88, sy: 1.56, sz: 0.28, color: skinShade }
  );

  if (!opts.openChest) {
    boxes.push({
      x: 0,
      y: torsoDims.chestY + 0.12,
      z: chestFrontZ + 0.08,
      sx: 0.62,
      sy: torsoDims.chestH * 0.74,
      sz: 0.18,
      color: upperShade,
    });
  }

  if (opts.skirtMode === 'patadyong' || opts.skirtMode === 'cassock' || opts.skirtMode === 'robe') {
    const pleatY = opts.skirtMode === 'patadyong' ? 12.6 : 11.4;
    const pleatH = opts.skirtMode === 'patadyong' ? 3.8 : 6.2;
    const pleatZ = torsoDims.lowerD * 0.5 + 0.16;
    boxes.push(
      { x: -2.2, y: pleatY, z: pleatZ, sx: 1.12, sy: pleatH, sz: 0.24, color: lowerShade },
      { x: 2.2, y: pleatY, z: pleatZ, sx: 1.12, sy: pleatH, sz: 0.24, color: lowerShade },
      { x: -2.2, y: pleatY, z: -pleatZ, sx: 1.12, sy: pleatH, sz: 0.24, color: lowerShade },
      { x: 2.2, y: pleatY, z: -pleatZ, sx: 1.12, sy: pleatH, sz: 0.24, color: lowerShade }
    );
  }

  return boxes;
}

/**
 * 2x Intricate Filipino Salakot woven hat with radial bamboo ribs, braided rim binding,
 * herringbone weave studs, chin cord toggle, and turned 3-tier brass finial.
 */
export function makeSalakotHat(
  baseY: number,
  brimColor: number,
  crownColor: number,
  trimColor: number,
  finialColor = 0xf0c96e
): UnitVoxelBox[] {
  const brimEdge = shadeHex(brimColor, 0.8);
  const brimUnder = shadeHex(brimColor, 0.72);
  const rib = shadeHex(crownColor, 0.76);
  return [
    // Wide flared brim + underside shadow bevel
    { x: 0, y: baseY, z: 0, sx: 17.6, sy: 0.84, sz: 17.6, color: brimColor },
    { x: 0, y: baseY - 0.52, z: 0, sx: 14.8, sy: 0.36, sz: 14.8, color: brimUnder },
    { x: 0, y: baseY - 0.72, z: 0, sx: 11.4, sy: 0.32, sz: 11.4, color: brimEdge },
    // Woven rim binding strips
    { x: 0, y: baseY + 0.08, z: 8.92, sx: 17.9, sy: 0.54, sz: 0.46, color: brimEdge },
    { x: 0, y: baseY + 0.08, z: -8.92, sx: 17.9, sy: 0.54, sz: 0.46, color: brimEdge },
    { x: -8.92, y: baseY + 0.08, z: 0, sx: 0.46, sy: 0.54, sz: 17.0, color: brimEdge },
    { x: 8.92, y: baseY + 0.08, z: 0, sx: 0.46, sy: 0.54, sz: 17.0, color: brimEdge },
    // 6-tier conical woven crown
    { x: 0, y: baseY + 0.82, z: 0, sx: 14.4, sy: 0.84, sz: 14.4, color: crownColor },
    { x: 0, y: baseY + 1.58, z: 0, sx: 11.8, sy: 0.78, sz: 11.8, color: brimColor },
    { x: 0, y: baseY + 2.3, z: 0, sx: 9.4, sy: 0.74, sz: 9.4, color: trimColor },
    { x: 0, y: baseY + 2.98, z: 0, sx: 6.8, sy: 0.78, sz: 6.8, color: crownColor },
    { x: 0, y: baseY + 3.64, z: 0, sx: 4.2, sy: 0.68, sz: 4.2, color: trimColor },
    { x: 0, y: baseY + 4.18, z: 0, sx: 2.6, sy: 0.48, sz: 2.6, color: brimColor },
    // Staggered radial structural bamboo ribs & diagonal weave buttresses
    { x: 0, y: baseY + 2.18, z: 0, sx: 12.8, sy: 0.3, sz: 0.64, color: rib },
    { x: 0, y: baseY + 2.04, z: 0, sx: 0.64, sy: 0.3, sz: 12.8, color: rib },
    { x: -5.0, y: baseY + 1.42, z: 5.0, sx: 1.0, sy: 0.34, sz: 1.0, color: rib },
    { x: 5.0, y: baseY + 1.42, z: 5.0, sx: 1.0, sy: 0.34, sz: 1.0, color: rib },
    { x: -5.0, y: baseY + 1.42, z: -5.0, sx: 1.0, sy: 0.34, sz: 1.0, color: rib },
    { x: 5.0, y: baseY + 1.42, z: -5.0, sx: 1.0, sy: 0.34, sz: 1.0, color: rib },
    // Corner weave studs (lower & upper crown rings)
    { x: -3.6, y: baseY + 2.74, z: 3.6, sx: 0.7, sy: 0.32, sz: 0.7, color: trimColor },
    { x: 3.6, y: baseY + 2.74, z: 3.6, sx: 0.7, sy: 0.32, sz: 0.7, color: trimColor },
    { x: -3.6, y: baseY + 2.74, z: -3.6, sx: 0.7, sy: 0.32, sz: 0.7, color: trimColor },
    { x: 3.6, y: baseY + 2.74, z: -3.6, sx: 0.7, sy: 0.32, sz: 0.7, color: trimColor },
    { x: -2.2, y: baseY + 3.42, z: 2.2, sx: 0.54, sy: 0.28, sz: 0.54, color: crownColor },
    { x: 2.2, y: baseY + 3.42, z: 2.2, sx: 0.54, sy: 0.28, sz: 0.54, color: crownColor },
    { x: -2.2, y: baseY + 3.42, z: -2.2, sx: 0.54, sy: 0.28, sz: 0.54, color: crownColor },
    { x: 2.2, y: baseY + 3.42, z: -2.2, sx: 0.54, sy: 0.28, sz: 0.54, color: crownColor },
    // Chin cord loops & toggle
    { x: -5.5, y: baseY - 0.72, z: 0.64, sx: 0.3, sy: 0.94, sz: 0.44, color: brimEdge },
    { x: 5.5, y: baseY - 0.72, z: 0.64, sx: 0.3, sy: 0.94, sz: 0.44, color: brimEdge },
    // 3-tier turned brass spire finial + collar washer
    { x: 0, y: baseY + 4.38, z: 0, sx: 2.86, sy: 0.26, sz: 2.86, color: shadeHex(finialColor, 0.85), finish: 'brass' },
    { x: 0, y: baseY + 4.66, z: 0, sx: 2.3, sy: 0.56, sz: 2.3, color: finialColor, finish: 'brass' },
    { x: 0, y: baseY + 5.14, z: 0, sx: 1.45, sy: 0.62, sz: 1.45, color: finialColor, finish: 'brass' },
    { x: 0, y: baseY + 5.66, z: 0, sx: 0.76, sy: 0.54, sz: 0.76, color: shadeHex(finialColor, 1.12), finish: 'brass' },
  ];
}

/**
 * 2x Sculpted articulated leg extending down from hip pivot (y = 0 .. -13.0).
 * Supports archetype width profiles ('balanced', 'heavy', 'slender', 'boots', 'barefoot', 'skirtLeg').
 */
export function makeStandardLeg(
  pantsColor: number,
  skinColor: number,
  shoeColor: number,
  trimColor?: number,
  profile: LegBuildProfile = 'balanced'
): UnitVoxelBox[] {
  const pantsShadow = shadeHex(pantsColor, 0.82);
  const pantsLight = shadeHex(pantsColor, 1.12);
  const skinShadow = shadeHex(skinColor, 0.88);
  const shoeLight = shadeHex(shoeColor, 1.14);
  const soleColor = shadeHex(shoeColor, 0.64);
  const wScale = profile === 'heavy' || profile === 'boots' ? 1.14 : profile === 'slender' ? 0.86 : 1.0;

  const tW = 4.04 * wScale;
  const cW = 3.44 * wScale;
  const sW = 4.08 * wScale;

  const boxes: UnitVoxelBox[] = [
    // Hip socket cap + upper thigh muscle volume
    { x: 0, y: -0.6, z: 0, sx: tW - 0.4, sy: 1.5, sz: tW - 0.4, color: pantsShadow },
    { x: 0, y: -2.8, z: 0, sx: tW, sy: 4.4, sz: tW, color: pantsColor },
    // Quadriceps ridge, hamstring contour, outer/inner vastus bevels & crease
    { x: 0, y: -2.95, z: tW * 0.48, sx: tW * 0.56, sy: 3.1, sz: 0.38, color: pantsLight },
    { x: 0, y: -2.85, z: -(tW * 0.48), sx: tW * 0.62, sy: 2.9, sz: 0.36, color: pantsShadow },
    { x: tW * 0.48, y: -3.6, z: 0.24, sx: 0.28, sy: 2.6, sz: tW * 0.44, color: pantsLight },
    { x: -(tW * 0.48), y: -3.6, z: -0.24, sx: 0.28, sy: 2.6, sz: tW * 0.44, color: pantsShadow },
    { x: 0, y: -4.45, z: tW * 0.48, sx: tW * 0.68, sy: 0.34, sz: 0.28, color: pantsShadow },
    // Thigh pocket flap + side seam piping
    { x: 0, y: -1.9, z: tW * 0.5 + 0.08, sx: tW * 0.54, sy: 0.42, sz: 0.3, color: pantsShadow },
    { x: tW * 0.5 + 0.08, y: -2.9, z: 0, sx: 0.22, sy: 4.8, sz: 0.66, color: trimColor ?? pantsShadow },
    { x: -(tW * 0.5 + 0.08), y: -2.9, z: 0, sx: 0.22, sy: 4.8, sz: 0.66, color: trimColor ?? pantsShadow },
    // Sculpted knee joint, patella cap, knee condyles & folded trouser cuff
    { x: 0, y: -5.68, z: 0.28, sx: tW - 0.28, sy: 1.42, sz: tW - 0.16, color: pantsLight },
    { x: -(tW * 0.44), y: -5.68, z: 0.14, sx: 0.3, sy: 0.92, sz: 1.18, color: pantsShadow },
    { x: tW * 0.44, y: -5.68, z: 0.14, sx: 0.3, sy: 0.92, sz: 1.18, color: pantsShadow },
    { x: 0, y: -5.66, z: tW * 0.5 + 0.34, sx: tW * 0.46, sy: 0.56, sz: 0.24, color: pantsLight },
    { x: 0, y: -6.28, z: 0.08, sx: tW + 0.1, sy: 0.54, sz: tW + 0.1, color: pantsShadow },
    // Lower shin, anterior tibia ridge, calf swell, Achilles tendon & malleolus ankle bones
    { x: 0, y: -8.24, z: 0, sx: cW, sy: 3.84, sz: cW + 0.04, color: skinColor },
    { x: 0, y: -8.12, z: cW * 0.48, sx: cW * 0.42, sy: 2.6, sz: 0.3, color: shadeHex(skinColor, 1.08) },
    { x: 0, y: -8.7, z: -(cW * 0.42), sx: cW * 0.84, sy: 2.3, sz: 1.12, color: skinShadow },
    { x: 0, y: -9.05, z: -(cW * 0.48), sx: cW * 0.44, sy: 1.36, sz: 0.32, color: skinShadow },
    { x: -(cW * 0.48), y: -9.85, z: 0.06, sx: 0.34, sy: 0.72, sz: 0.88, color: skinShadow },
    { x: cW * 0.48, y: -9.85, z: 0.06, sx: 0.34, sy: 0.72, sz: 0.88, color: skinShadow },
    { x: 0, y: -9.44, z: 0.08, sx: cW + 0.24, sy: 0.48, sz: cW + 0.28, color: trimColor ?? 0xd9cfc0 },
  ];

  if (trimColor !== undefined) {
    boxes.push({ x: 0, y: -5.7, z: 0.28, sx: tW - 0.08, sy: 0.72, sz: tW + 0.12, color: trimColor });
  }

  if (profile === 'barefoot') {
    const skinLight = shadeHex(skinColor, 1.08);
    // Sculpted ankle, instep arch, heel & 3 toes flush at y = -13.0
    boxes.push(
      { x: 0, y: -10.5, z: 0.1, sx: cW - 0.2, sy: 1.8, sz: cW - 0.1, color: skinColor },
      { x: 0, y: -10.55, z: -(cW * 0.46), sx: cW * 0.34, sy: 1.72, sz: 0.42, color: skinShadow },
      { x: 0, y: -11.9, z: 0.45, sx: sW * 0.88, sy: 1.4, sz: 4.0, color: skinColor },
      { x: 0, y: -11.55, z: 1.25, sx: sW * 0.56, sy: 0.56, sz: 1.6, color: skinLight },
      { x: 0, y: -12.6, z: 0.45, sx: sW * 0.94, sy: 0.8, sz: 4.3, color: skinShadow },
      { x: -sW * 0.26, y: -12.6, z: 2.9, sx: 0.82, sy: 0.68, sz: 0.85, color: skinColor },
      { x: 0, y: -12.56, z: 3.0, sx: 0.88, sy: 0.74, sz: 0.94, color: skinColor },
      { x: sW * 0.26, y: -12.6, z: 2.9, sx: 0.82, sy: 0.68, sz: 0.85, color: skinColor },
      { x: -sW * 0.26, y: -12.36, z: 3.16, sx: 0.48, sy: 0.24, sz: 0.36, color: skinLight },
      { x: sW * 0.26, y: -12.36, z: 3.16, sx: 0.48, sy: 0.24, sz: 0.36, color: skinLight }
    );
  } else {
    // Multi-voxel footwear: padded collar, vamp, lace rungs, toe cap, heel counter, welt & treaded sole lugs flush at -13.00
    boxes.push(
      { x: 0, y: -9.92, z: 0.2, sx: sW - 0.2, sy: 0.72, sz: 4.16, color: shoeLight },
      { x: 0, y: -11.08, z: 0.36, sx: sW, sy: 2.12, sz: 4.8, color: shoeColor },
      { x: 0, y: -10.35, z: 2.78, sx: sW * 0.34, sy: 0.24, sz: 0.32, color: trimColor ?? 0xd9cfc0 },
      { x: 0, y: -10.68, z: 2.74, sx: sW * 0.44, sy: 0.88, sz: 0.36, color: trimColor ?? 0xd9cfc0 },
      { x: 0, y: -11.02, z: 2.8, sx: sW * 0.36, sy: 0.24, sz: 0.32, color: trimColor ?? 0xd9cfc0 },
      { x: 0, y: -11.34, z: 2.74, sx: sW * 0.4, sy: 0.32, sz: 0.44, color: shoeLight },
      { x: 0, y: -11.76, z: 2.32, sx: sW - 0.16, sy: 1.12, sz: 1.84, color: shoeLight },
      { x: 0, y: -11.88, z: -1.68, sx: sW + 0.08, sy: 1.28, sz: 1.36, color: soleColor },
      { x: 0, y: -12.04, z: 0.84, sx: sW + 0.32, sy: 0.28, sz: 5.64, color: shoeLight },
      // Outsole bottom strictly at -12.56 - 0.44 = -13.00 + recessed front/rear tread lugs
      { x: 0, y: -12.56, z: 0.84, sx: sW + 0.24, sy: 0.88, sz: 5.56, color: soleColor },
      { x: 0, y: -12.82, z: 2.48, sx: sW * 0.82, sy: 0.34, sz: 1.32, color: soleColor },
      { x: 0, y: -12.82, z: -1.16, sx: sW * 0.84, sy: 0.34, sz: 1.24, color: soleColor }
    );
  }

  return boxes;
}

/**
 * 2x Heavy Brute leg extending from hip pivot (y = 0 .. -13.6).
 */
export function makeBruteLeg(
  pantsColor: number,
  skinColor: number,
  footColor: number,
  trimColor?: number
): UnitVoxelBox[] {
  const pantsShadow = shadeHex(pantsColor, 0.8);
  const pantsLight = shadeHex(pantsColor, 1.12);
  const skinLight = shadeHex(skinColor, 1.08);
  const skinShadow = shadeHex(skinColor, 0.88);
  const footDark = shadeHex(footColor, 0.72);
  const boxes: UnitVoxelBox[] = [
    { x: 0, y: -0.8, z: 0, sx: 4.5, sy: 1.8, sz: 4.5, color: pantsShadow },
    { x: 0, y: -3.4, z: 0, sx: 5.04, sy: 7.2, sz: 5.04, color: pantsColor },
    { x: 0, y: -3.1, z: 2.44, sx: 2.9, sy: 4.1, sz: 0.42, color: pantsLight },
    { x: 0, y: -3.0, z: -2.44, sx: 3.1, sy: 4.0, sz: 0.4, color: pantsShadow },
    { x: 2.52, y: -3.6, z: 0.38, sx: 0.34, sy: 2.9, sz: 1.9, color: pantsLight },
    { x: -2.52, y: -3.6, z: -0.38, sx: 0.34, sy: 2.9, sz: 1.9, color: pantsShadow },
    { x: -2.44, y: -3.3, z: 0.04, sx: 0.36, sy: 4.8, sz: 1.4, color: trimColor ?? pantsShadow },
    { x: 2.44, y: -3.3, z: 0.04, sx: 0.36, sy: 4.8, sz: 1.4, color: trimColor ?? pantsShadow },
    { x: 0, y: -5.3, z: 0.32, sx: 4.76, sy: 1.44, sz: 4.96, color: pantsShadow },
    { x: -2.42, y: -5.3, z: 0.22, sx: 0.34, sy: 1.16, sz: 1.6, color: pantsLight },
    { x: 2.42, y: -5.3, z: 0.22, sx: 0.34, sy: 1.16, sz: 1.6, color: pantsLight },
    { x: 0, y: -5.44, z: 2.88, sx: 2.48, sy: 0.88, sz: 0.36, color: pantsLight },
    { x: 0, y: -8.4, z: 0.16, sx: 4.32, sy: 4.8, sz: 4.32, color: skinColor },
    { x: 0, y: -8.3, z: 2.26, sx: 1.72, sy: 3.1, sz: 0.36, color: skinLight },
    { x: 0, y: -8.8, z: -1.64, sx: 3.7, sy: 2.8, sz: 1.48, color: skinShadow },
    { x: 0, y: -9.35, z: -2.14, sx: 1.24, sy: 2.1, sz: 0.38, color: skinShadow },
    { x: 0, y: -11.5, z: 0.64, sx: 5.2, sy: 3.3, sz: 6.12, color: footColor },
    // Treaded sole bottom flush at -12.96 - 0.64 = -13.60 + front/rear lugs
    { x: 0, y: -12.96, z: 0.72, sx: 5.36, sy: 1.28, sz: 6.32, color: footDark },
    { x: 0, y: -13.38, z: 2.74, sx: 4.4, sy: 0.42, sz: 1.44, color: footDark },
    { x: 0, y: -13.38, z: -1.28, sx: 4.4, sy: 0.42, sz: 1.36, color: footDark },
    { x: -1.56, y: -12.4, z: 3.84, sx: 1.12, sy: 1.16, sz: 0.88, color: footDark },
    { x: 0, y: -12.4, z: 3.92, sx: 1.16, sy: 1.24, sz: 0.96, color: footDark },
    { x: 1.56, y: -12.4, z: 3.84, sx: 1.12, sy: 1.16, sz: 0.88, color: footDark },
  ];
  if (trimColor !== undefined) {
    boxes.push({ x: 0, y: -6.4, z: 0.16, sx: 4.84, sy: 1.1, sz: 4.84, color: trimColor });
  }
  return boxes;
}

/**
 * 2x Sculpted articulated humanoid arm extending down from shoulder pivot (y = 0 .. -9.6).
 * Centered grip channel at (x = 0, y = -8.44, z = 0.44) for 'gripZ'.
 */
export function makeStandardArm(
  sleeveColor: number,
  skinColor: number,
  cuffColor?: number,
  gripMode: 'relaxed' | 'gripZ' | 'cradle' | 'clawed' = 'relaxed',
  side: 'left' | 'right' = 'left',
  clawColor?: number,
  profile: ArmBuildProfile = 'balanced'
): UnitVoxelBox[] {
  const sleeveHem = shadeHex(sleeveColor, 0.82);
  const sleeveLight = shadeHex(sleeveColor, 1.1);
  const skinShadow = shadeHex(skinColor, 0.88);
  const skinLight = shadeHex(skinColor, 1.08);
  const resolvedClawColor = clawColor ?? shadeHex(skinColor, 0.55);
  const thumbSign = side === 'left' ? -1 : 1;

  const armScale =
    profile === 'heavy' ? 1.14 : profile === 'slender' ? 0.86 : 1.0;
  const sW = 3.76 * armScale;
  const fW = 2.84 * armScale;

  const boxes: UnitVoxelBox[] = [
    // Deltoid shoulder dome + rear deltoid contour + upper sleeve seam + bicep/tricep + rolled cuff hem
    { x: 0, y: -0.9, z: 0, sx: sW, sy: 2.36, sz: sW, color: sleeveColor },
    { x: 0, y: -1.15, z: -(sW * 0.45), sx: sW * 0.62, sy: 1.54, sz: 0.26, color: sleeveHem },
    { x: thumbSign * -0.12, y: -0.12, z: 0, sx: sW * 0.82, sy: 0.92, sz: sW * 0.84, color: sleeveColor },
    { x: thumbSign * -(sW * 0.49), y: -1.35, z: 0, sx: 0.28, sy: 2.8, sz: 0.72, color: sleeveHem },
    { x: 0, y: -1.92, z: 0, sx: sW + 0.12, sy: 0.44, sz: sW + 0.12, color: sleeveHem },
    { x: 0, y: -2.8, z: 0, sx: sW * 0.94, sy: 2.16, sz: sW * 0.94, color: sleeveColor },
    { x: 0, y: -2.65, z: sW * 0.46, sx: sW * 0.58, sy: 1.56, sz: 0.32, color: sleeveLight },
    { x: 0, y: -2.85, z: -(sW * 0.45), sx: sW * 0.56, sy: 1.48, sz: 0.28, color: sleeveHem },
    { x: 0, y: -3.48, z: sW * 0.48, sx: sW * 0.72, sy: 0.32, sz: 0.24, color: sleeveLight },
    { x: 0, y: -3.72, z: 0, sx: sW * 0.98, sy: 0.48, sz: sW * 0.98, color: sleeveHem },
    // Elbow fold/olecranon + tapered muscular forearm/ulna/brachioradialis + anatomical wrist taper
    { x: 0, y: -4.56, z: -0.28, sx: fW + 0.12, sy: 1.0, sz: fW - 0.04, color: skinShadow },
    { x: 0, y: -4.55, z: -(fW * 0.48), sx: fW * 0.52, sy: 0.88, sz: 0.36, color: skinColor },
    { x: 0, y: -5.4, z: 0, sx: fW, sy: 3.36, sz: fW, color: skinColor },
    { x: 0, y: -5.3, z: fW * 0.44, sx: fW * 0.56, sy: 2.0, sz: 0.36, color: skinLight },
    { x: 0, y: -5.5, z: -(fW * 0.46), sx: fW * 0.48, sy: 2.36, sz: 0.32, color: skinShadow },
    { x: thumbSign * -(fW * 0.48), y: -5.45, z: 0.04, sx: 0.32, sy: 2.48, sz: fW * 0.54, color: skinLight },
    { x: thumbSign * (fW * 0.48), y: -5.35, z: 0.1, sx: 0.3, sy: 2.34, sz: fW * 0.5, color: skinShadow },
    { x: 0, y: -7.2, z: 0.04, sx: fW * 0.92, sy: 0.68, sz: fW * 0.9, color: skinShadow },
    { x: thumbSign * -(fW * 0.46), y: -6.95, z: 0.06, sx: 0.28, sy: 0.48, sz: 0.56, color: skinLight },
    { x: 0, y: -7.14, z: -(fW * 0.42), sx: fW * 0.54, sy: 0.48, sz: 0.28, color: skinColor },
    { x: thumbSign * (fW * 0.34), y: -7.42, z: 0.38, sx: 0.38, sy: 0.64, sz: 0.68, color: skinLight },
    // Dorsal metacarpal hand ridge
    { x: 0, y: -7.72, z: -(fW * 0.34), sx: fW * 0.78, sy: 0.42, sz: 0.24, color: skinLight },
  ];

  if (cuffColor !== undefined) {
    boxes.push({ x: 0, y: -6.84, z: 0, sx: fW + 0.24, sy: 0.88, sz: fW + 0.24, color: cuffColor });
  }

  if (gripMode === 'gripZ') {
    // Compact sculpted fist wrapped snugly around handles passing through (x=0, y=-8.44, z=0.44)
    boxes.push(
      { x: 0, y: -7.58, z: 0.4, sx: 2.8, sy: 0.8, sz: 2.48, color: skinColor },
      { x: -thumbSign * 0.96, y: -8.44, z: 0.44, sx: 1.14, sy: 1.28, sz: 2.36, color: skinColor },
      { x: thumbSign * 0.95, y: -8.42, z: 0.3, sx: 1.08, sy: 1.2, sz: 2.16, color: skinShadow },
      { x: thumbSign * 0.74, y: -9.1, z: 0.46, sx: 0.84, sy: 0.68, sz: 2.28, color: skinColor },
      { x: 0, y: -9.14, z: 0.52, sx: 1.06, sy: 0.72, sz: 2.3, color: skinColor },
      { x: -thumbSign * 0.74, y: -9.06, z: 0.32, sx: 0.8, sy: 0.64, sz: 2.08, color: skinShadow },
      { x: thumbSign * 0.58, y: -7.9, z: 1.34, sx: 1.44, sy: 0.64, sz: 0.84, color: skinLight },
      { x: -0.48, y: -7.32, z: 1.08, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight },
      { x: 0.48, y: -7.32, z: 1.08, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight }
    );
  } else if (gripMode === 'cradle') {
    boxes.push(
      { x: 0, y: -7.88, z: 0.48, sx: 2.92, sy: 1.0, sz: 2.64, color: skinColor },
      { x: 0, y: -8.36, z: 0.24, sx: 2.48, sy: 0.44, sz: 2.04, color: skinShadow },
      { x: thumbSign * 0.9, y: -7.98, z: 1.94, sx: 0.76, sy: 0.76, sz: 1.12, color: skinColor },
      { x: 0, y: -8.02, z: 2.04, sx: 0.8, sy: 0.8, sz: 1.2, color: skinColor },
      { x: -thumbSign * 0.9, y: -7.94, z: 1.88, sx: 0.72, sy: 0.72, sz: 1.04, color: skinShadow },
      { x: thumbSign * 1.44, y: -7.56, z: 0.92, sx: 0.68, sy: 0.8, sz: 1.36, color: skinLight },
      { x: -0.48, y: -7.36, z: 1.14, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight },
      { x: 0.48, y: -7.36, z: 1.14, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight }
    );
  } else if (gripMode === 'clawed') {
    boxes.push(
      { x: 0, y: -7.8, z: 0.2, sx: 2.84, sy: 1.32, sz: 2.36, color: skinColor },
      { x: -thumbSign * 0.92, y: -8.88, z: 0.48, sx: 0.68, sy: 1.08, sz: 1.44, color: skinShadow },
      { x: -thumbSign * 0.92, y: -9.68, z: 1.04, sx: 0.48, sy: 0.92, sz: 1.12, color: resolvedClawColor },
      { x: 0, y: -8.96, z: 0.56, sx: 0.76, sy: 1.2, sz: 1.52, color: skinColor },
      { x: 0, y: -9.84, z: 1.16, sx: 0.52, sy: 1.04, sz: 1.24, color: resolvedClawColor },
      { x: thumbSign * 0.92, y: -8.84, z: 0.44, sx: 0.68, sy: 1.04, sz: 1.4, color: skinShadow },
      { x: thumbSign * 0.92, y: -9.64, z: 1.0, sx: 0.48, sy: 0.88, sz: 1.08, color: resolvedClawColor },
      { x: thumbSign * 1.36, y: -7.96, z: 1.12, sx: 0.68, sy: 0.88, sz: 1.04, color: skinColor },
      { x: thumbSign * 1.44, y: -8.36, z: 1.72, sx: 0.44, sy: 0.64, sz: 0.8, color: resolvedClawColor },
      { x: -0.48, y: -7.24, z: 1.04, sx: 0.46, sy: 0.34, sz: 0.32, color: skinShadow },
      { x: 0.48, y: -7.24, z: 1.04, sx: 0.46, sy: 0.34, sz: 0.32, color: skinShadow }
    );
  } else {
    boxes.push(
      { x: 0, y: -7.76, z: 0.1, sx: 2.8, sy: 1.28, sz: 2.36, color: skinColor },
      { x: -thumbSign * 1.12, y: -8.08, z: 0.08, sx: 0.68, sy: 0.68, sz: 2.08, color: skinShadow },
      { x: thumbSign * 0.88, y: -8.78, z: 0.28, sx: 0.72, sy: 0.96, sz: 1.8, color: skinColor },
      { x: 0, y: -8.86, z: 0.32, sx: 0.8, sy: 1.04, sz: 1.84, color: skinColor },
      { x: -thumbSign * 0.88, y: -8.7, z: 0.2, sx: 0.68, sy: 0.88, sz: 1.72, color: skinShadow },
      { x: thumbSign * 1.28, y: -8.02, z: 1.02, sx: 0.68, sy: 0.92, sz: 0.96, color: skinLight },
      { x: -0.48, y: -7.24, z: 1.02, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight },
      { x: 0.48, y: -7.24, z: 1.02, sx: 0.48, sy: 0.34, sz: 0.32, color: skinLight }
    );
  }
  return boxes;
}

/**
 * 2x Heavy brute arm extending from shoulder pivot (y = 0 .. -10.6).
 * Centered grip channel at (x = 0, y = -8.70, z = 0.48) for 'gripZ'.
 */
export function makeBruteArm(
  upperColor: number,
  skinColor: number,
  bracerColor?: number,
  gripMode: 'relaxed' | 'gripZ' | 'clawed' = 'relaxed',
  side: 'left' | 'right' = 'left',
  clawColor?: number
): UnitVoxelBox[] {
  const upperShadow = shadeHex(upperColor, 0.82);
  const skinShadow = shadeHex(skinColor, 0.85);
  const skinLight = shadeHex(skinColor, 1.08);
  const resolvedClawColor = clawColor ?? shadeHex(skinColor, 0.55);
  const thumbSign = side === 'left' ? -1 : 1;

  const boxes: UnitVoxelBox[] = [
    { x: 0, y: -1.0, z: 0, sx: 4.96, sy: 3.56, sz: 4.96, color: upperColor },
    { x: 0, y: -1.12, z: 2.46, sx: 3.2, sy: 2.1, sz: 0.38, color: upperShadow },
    { x: 0, y: -1.12, z: -2.46, sx: 3.2, sy: 2.1, sz: 0.38, color: upperShadow },
    { x: thumbSign * -0.16, y: -0.08, z: 0, sx: 4.08, sy: 1.12, sz: 4.16, color: upperColor },
    { x: thumbSign * -2.52, y: -1.1, z: 0.04, sx: 0.36, sy: 2.2, sz: 2.4, color: upperShadow },
    { x: 0, y: -2.5, z: 0, sx: 5.16, sy: 0.68, sz: 5.16, color: upperShadow },
    { x: 0, y: -4.4, z: 0, sx: 4.32, sy: 4.4, sz: 4.32, color: skinColor },
    { x: 0, y: -4.2, z: 2.0, sx: 2.4, sy: 2.4, sz: 0.44, color: skinLight },
    { x: 0, y: -4.4, z: -2.04, sx: 2.3, sy: 2.6, sz: 0.4, color: skinShadow },
    { x: thumbSign * -2.14, y: -4.5, z: 0, sx: 0.36, sy: 2.8, sz: 2.2, color: skinLight },
    { x: thumbSign * 2.14, y: -4.65, z: 0.14, sx: 0.36, sy: 2.5, sz: 1.9, color: skinShadow },
    { x: 0, y: -4.0, z: -0.44, sx: 4.52, sy: 1.16, sz: 3.84, color: skinShadow },
    { x: 0, y: -5.5, z: -1.9, sx: 1.8, sy: 1.1, sz: 0.44, color: skinShadow },
    { x: 0, y: -7.06, z: -1.96, sx: 2.1, sy: 0.62, sz: 0.36, color: skinLight },
    { x: 0, y: -7.52, z: -1.04, sx: 3.1, sy: 0.58, sz: 0.32, color: skinLight },
  ];
  if (bracerColor !== undefined) {
    boxes.push({ x: 0, y: -6.7, z: 0, sx: 4.96, sy: 1.56, sz: 4.96, color: bracerColor });
  }
  if (gripMode === 'gripZ') {
    boxes.push(
      { x: 0, y: -7.52, z: 0.44, sx: 4.44, sy: 1.08, sz: 3.72, color: skinColor },
      { x: -thumbSign * 1.52, y: -8.7, z: 0.48, sx: 1.6, sy: 1.84, sz: 3.56, color: skinColor },
      { x: thumbSign * 1.5, y: -8.66, z: 0.32, sx: 1.52, sy: 1.72, sz: 3.32, color: skinShadow },
      { x: thumbSign * 1.12, y: -9.84, z: 0.5, sx: 1.2, sy: 0.96, sz: 3.36, color: skinColor },
      { x: 0, y: -9.9, z: 0.56, sx: 1.28, sy: 1.04, sz: 3.44, color: skinColor },
      { x: -thumbSign * 1.12, y: -9.8, z: 0.36, sx: 1.16, sy: 0.92, sz: 3.16, color: skinShadow },
      { x: thumbSign * 0.88, y: -7.84, z: 1.84, sx: 2.12, sy: 0.88, sz: 1.08, color: skinLight },
      { x: -0.76, y: -7.24, z: 1.56, sx: 0.72, sy: 0.44, sz: 0.44, color: skinLight },
      { x: 0.76, y: -7.24, z: 1.56, sx: 0.72, sy: 0.44, sz: 0.44, color: skinLight }
    );
  } else if (gripMode === 'clawed') {
    boxes.push(
      { x: 0, y: -7.96, z: 0.28, sx: 4.36, sy: 1.84, sz: 3.56, color: skinColor },
      { x: -thumbSign * 1.44, y: -9.4, z: 0.6, sx: 1.08, sy: 1.48, sz: 2.24, color: skinShadow },
      { x: -thumbSign * 1.44, y: -10.48, z: 1.36, sx: 0.76, sy: 1.32, sz: 1.68, color: resolvedClawColor },
      { x: 0, y: -9.52, z: 0.68, sx: 1.16, sy: 1.64, sz: 2.36, color: skinColor },
      { x: 0, y: -10.68, z: 1.48, sx: 0.84, sy: 1.44, sz: 1.8, color: resolvedClawColor },
      { x: thumbSign * 1.44, y: -9.36, z: 0.56, sx: 1.08, sy: 1.44, sz: 2.16, color: skinShadow },
      { x: thumbSign * 1.44, y: -10.4, z: 1.32, sx: 0.76, sy: 1.28, sz: 1.6, color: resolvedClawColor },
      { x: thumbSign * 2.04, y: -8.16, z: 1.6, sx: 1.0, sy: 1.28, sz: 1.48, color: skinColor },
      { x: thumbSign * 2.16, y: -8.76, z: 2.48, sx: 0.68, sy: 0.92, sz: 1.16, color: resolvedClawColor },
      { x: -0.76, y: -7.42, z: 1.44, sx: 0.72, sy: 0.44, sz: 0.44, color: skinShadow },
      { x: 0.76, y: -7.42, z: 1.44, sx: 0.72, sy: 0.44, sz: 0.44, color: skinShadow }
    );
  } else {
    boxes.push(
      { x: 0, y: -7.92, z: 0.2, sx: 4.36, sy: 1.84, sz: 3.52, color: skinColor },
      { x: -thumbSign * 1.72, y: -8.34, z: 0.16, sx: 1.04, sy: 0.96, sz: 3.08, color: skinShadow },
      { x: thumbSign * 1.36, y: -9.32, z: 0.4, sx: 1.08, sy: 1.32, sz: 2.76, color: skinColor },
      { x: 0, y: -9.44, z: 0.48, sx: 1.2, sy: 1.44, sz: 2.88, color: skinColor },
      { x: -thumbSign * 1.36, y: -9.24, z: 0.32, sx: 1.04, sy: 1.24, sz: 2.64, color: skinShadow },
      { x: thumbSign * 1.96, y: -8.24, z: 1.52, sx: 0.96, sy: 1.36, sz: 1.36, color: skinLight },
      { x: -0.76, y: -7.42, z: 1.42, sx: 0.72, sy: 0.44, sz: 0.44, color: skinLight },
      { x: 0.76, y: -7.42, z: 1.42, sx: 0.72, sy: 0.44, sz: 0.44, color: skinLight }
    );
  }
  return boxes;
}

let sharedUnitPbrMaterial: THREE.MeshStandardMaterial | null = null;
let sharedStaticEmissiveMaterial: THREE.MeshStandardMaterial | null = null;
let sharedSystemaPbrMaterial: THREE.MeshStandardMaterial | null = null;
let sharedSystemaStaticEmissiveMaterial: THREE.MeshStandardMaterial | null = null;
let sharedShadowGeometry: THREE.CircleGeometry | null = null;
let sharedShadowMaterial: THREE.MeshBasicMaterial | null = null;
let sharedHitGeometry: THREE.BoxGeometry | null = null;
let sharedHitMaterial: THREE.MeshBasicMaterial | null = null;
let sharedVfxArcGeometry: THREE.TorusGeometry | null = null;
let sharedVfxBurstGeometry: THREE.OctahedronGeometry | null = null;

export const SYSTEMA_UNIT_OPACITY = 0.72;
export const SYSTEMA_EMISSIVE_OPACITY = 0.88;

function remapLinearRgbToSystema(
  r: number,
  g: number,
  b: number,
  metalness: number,
  isEmissive: boolean,
  out: [number, number, number]
): void {
  _sysColor.setRGB(r, g, b);
  _sysColor.getHSL(_sysHsl, THREE.SRGBColorSpace);
  const { h, s, l } = _sysHsl;

  let nh = 0.972;
  let ns = s;
  let nl = l;

  if (isEmissive) {
    if (l > 0.86 && s < 0.16) {
      // Bright neutral cores -> ghostly rose-ice
      nh = 0.95;
      ns = 0.34;
      nl = Math.min(0.94, l);
    } else if (l < 0.12) {
      nh = 0.96;
      ns = 0.65;
      nl = 0.14;
    } else if (h >= 0.42 && h <= 0.86) {
      // Cool cyan/blue/purple glows -> corrupt violet-magenta plasma
      nh = 0.885 + ((h - 0.42) / 0.44) * 0.065;
      ns = Math.max(0.78, Math.min(0.96, s));
      nl = Math.max(0.45, Math.min(0.68, l * 0.98));
    } else {
      // Warm glows -> Systema crimson-red laser glow
      nh = 0.975;
      ns = Math.max(0.84, Math.min(0.98, s));
      nl = Math.max(0.44, Math.min(0.66, l * 0.96));
    }
  } else if (metalness >= 0.85) {
    // Steel -> dark obsidian titanium
    nh = 0.75;
    ns = 0.2;
    nl = Math.max(0.18, Math.min(0.48, l * 0.62));
  } else if (metalness >= 0.45) {
    // Brass/gold trim -> corrupt crimson-bronze hardware
    nh = 0.965;
    ns = 0.72;
    nl = Math.max(0.24, Math.min(0.54, l * 0.78));
  } else if (l > 0.76 && s < 0.24) {
    // Crisp sclera, teeth, white linen -> icy spectral lavender-white
    nh = 0.76;
    ns = 0.16;
    nl = Math.max(0.68, Math.min(0.88, l * 0.93));
  } else if (l < 0.17) {
    // Deep blacks, pupils, brows -> abyssal void-violet black
    nh = 0.76;
    ns = 0.36;
    nl = Math.max(0.06, Math.min(0.16, l * 0.9));
  } else if (s < 0.18) {
    // Neutral greys -> dark obsidian-violet slate
    nh = 0.76;
    ns = 0.22;
    nl = Math.max(0.14, Math.min(0.52, l * 0.66));
  } else if (h >= 0.02 && h <= 0.14 && l >= 0.18 && l <= 0.78) {
    if (s > 0.65 && l > 0.48) {
      // Vivid gold/orange accents -> Systema blood crimson
      nh = 0.972;
      ns = 0.82;
      nl = Math.max(0.3, Math.min(0.56, l * 0.84));
    } else {
      // Natural warm skin, wood, leather -> shadowed ashen-plum flesh/hide
      nh = 0.76;
      ns = Math.min(0.28, Math.max(0.16, s * 0.54));
      nl = Math.max(0.18, Math.min(0.52, l * 0.68));
    }
  } else if (h >= 0.36 && h <= 0.86) {
    // Cool saturated greens/teals/blues/purples -> corrupt abyssal violet-magenta
    nh = 0.77 + ((h - 0.36) / 0.5) * 0.11;
    ns = Math.max(0.52, Math.min(0.84, s * 0.96));
    nl = Math.max(0.2, Math.min(0.52, l * 0.76));
  } else {
    // Warm crimson/scarlet/amber outfits -> Systema crimson
    nh = 0.972;
    ns = Math.max(0.68, Math.min(0.88, s));
    nl = Math.max(0.22, Math.min(0.54, l * 0.82));
  }

  _sysColor.setHSL(nh, ns, nl, THREE.SRGBColorSpace);
  out[0] = _sysColor.r;
  out[1] = _sysColor.g;
  out[2] = _sysColor.b;
}

const _sysRgbOut: [number, number, number] = [0, 0, 0];

function remapHexToSystema(hex: number, isEmissive: boolean): number {
  _tmpColor.setHex(hex);
  remapLinearRgbToSystema(_tmpColor.r, _tmpColor.g, _tmpColor.b, 0.03, isEmissive, _sysRgbOut);
  _tmpColor.setRGB(_sysRgbOut[0], _sysRgbOut[1], _sysRgbOut[2]);
  return _tmpColor.getHex();
}

function cloneGeometryWithSystemaColors(
  src: THREE.BufferGeometry | null,
  isEmissive: boolean
): THREE.BufferGeometry | null {
  if (!src) return null;
  const posAttr = src.getAttribute('position');
  const normAttr = src.getAttribute('normal');
  const uvAttr = src.getAttribute('uv');
  const colAttr = src.getAttribute('color');
  const finAttr = src.getAttribute('aFinish');
  const skinIdxAttr = src.getAttribute('skinIndex');
  const skinWtAttr = src.getAttribute('skinWeight');
  if (!colAttr) return src;

  const vertCount = colAttr.count;
  const newColors = new Float32Array(vertCount * 3);
  const rgb: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < vertCount; i++) {
    const r = colAttr.getX(i);
    const g = colAttr.getY(i);
    const b = colAttr.getZ(i);
    const metal = finAttr ? finAttr.getX(i) : 0.03;
    remapLinearRgbToSystema(r, g, b, metal, isEmissive, rgb);
    const dst = i * 3;
    newColors[dst] = rgb[0];
    newColors[dst + 1] = rgb[1];
    newColors[dst + 2] = rgb[2];
  }

  const geo = new THREE.BufferGeometry();
  if (posAttr) geo.setAttribute('position', posAttr);
  if (normAttr) geo.setAttribute('normal', normAttr);
  if (uvAttr) geo.setAttribute('uv', uvAttr);
  if (finAttr) geo.setAttribute('aFinish', finAttr);
  if (skinIdxAttr) geo.setAttribute('skinIndex', skinIdxAttr);
  if (skinWtAttr) geo.setAttribute('skinWeight', skinWtAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(newColors, 3));
  const idx = src.getIndex();
  if (idx) geo.setIndex(idx);
  if (src.boundingBox) geo.boundingBox = src.boundingBox.clone();
  else geo.computeBoundingBox();
  if (src.boundingSphere) geo.boundingSphere = src.boundingSphere.clone();
  else geo.computeBoundingSphere();
  return geo;
}

function cloneMergedPartsForSystema(part: MergedPartGeometries | null): MergedPartGeometries | null {
  if (!part) return null;
  return {
    pbr: cloneGeometryWithSystemaColors(part.pbr, false),
    emissive: cloneGeometryWithSystemaColors(part.emissive, true),
  };
}

function getSharedUnitPbrMaterial(maxAnisotropy?: number): THREE.MeshStandardMaterial {
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  if (sharedUnitPbrMaterial) return sharedUnitPbrMaterial;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.024,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
  });
  mat.customProgramCacheKey = () => 'voxel-unit-pbr-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFinish;\nvarying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = aFinish;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinish;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, vFinish.z );
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\nroughnessFactor *= vFinish.y;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.x;`
      );
  };
  sharedUnitPbrMaterial = mat;
  return mat;
}

function getSharedSystemaPbrMaterial(maxAnisotropy?: number): THREE.MeshStandardMaterial {
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  if (sharedSystemaPbrMaterial) return sharedSystemaPbrMaterial;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.024,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.08,
    transparent: true,
    opacity: SYSTEMA_UNIT_OPACITY,
    depthWrite: true,
  });
  mat.customProgramCacheKey = () => 'voxel-unit-systema-pbr-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aFinish;\nvarying vec3 vFinish;\nvarying vec3 vSysViewNormal;\nvarying vec3 vSysViewPos;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFinish = aFinish;'
      )
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSysViewNormal = normalize( transformedNormal );\nvSysViewPos = -mvPosition.xyz;'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vFinish;\nvarying vec3 vSysViewNormal;\nvarying vec3 vSysViewPos;'
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, vFinish.z );
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\nroughnessFactor *= vFinish.y;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.x;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float sysRim = pow(1.0 - clamp(abs(dot(normalize(vSysViewNormal), normalize(vSysViewPos))), 0.0, 1.0), 2.1);
        totalEmissiveRadiance += vec3(0.85, 0.08, 0.24) * sysRim * 0.42;`
      );
  };
  sharedSystemaPbrMaterial = mat;
  return mat;
}

function createUnitEmissiveMaterial(
  colorHex: number,
  intensity: number,
  maxAnisotropy?: number,
  isSystema = false
): THREE.MeshStandardMaterial {
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.008,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.05,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: intensity,
    transparent: isSystema,
    opacity: isSystema ? SYSTEMA_EMISSIVE_OPACITY : 1,
    depthWrite: true,
  });
}

function getSharedStaticEmissiveMaterial(maxAnisotropy?: number): THREE.MeshStandardMaterial {
  getCrayonPastelTextures(maxAnisotropy);
  if (!sharedStaticEmissiveMaterial) {
    sharedStaticEmissiveMaterial = createUnitEmissiveMaterial(0x78e8ff, 1.05, maxAnisotropy, false);
  }
  return sharedStaticEmissiveMaterial;
}

function getSharedSystemaStaticEmissiveMaterial(
  maxAnisotropy?: number
): THREE.MeshStandardMaterial {
  getCrayonPastelTextures(maxAnisotropy);
  if (!sharedSystemaStaticEmissiveMaterial) {
    sharedSystemaStaticEmissiveMaterial = createUnitEmissiveMaterial(
      0xff1e38,
      1.28,
      maxAnisotropy,
      true
    );
  }
  return sharedSystemaStaticEmissiveMaterial;
}

function getSharedShadowResources(): {
  geometry: THREE.CircleGeometry;
  material: THREE.MeshBasicMaterial;
} {
  if (!sharedShadowGeometry) {
    sharedShadowGeometry = new THREE.CircleGeometry(1, 24);
    sharedShadowGeometry.rotateX(-Math.PI / 2);
  }
  if (!sharedShadowMaterial) {
    sharedShadowMaterial = new THREE.MeshBasicMaterial({
      map: getSoftContactShadowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
  }
  return { geometry: sharedShadowGeometry, material: sharedShadowMaterial };
}

function getSharedHitResources(): {
  geometry: THREE.BoxGeometry;
  material: THREE.MeshBasicMaterial;
} {
  if (!sharedHitGeometry) {
    sharedHitGeometry = new THREE.BoxGeometry(1, 1, 1);
  }
  if (!sharedHitMaterial) {
    sharedHitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  }
  return { geometry: sharedHitGeometry, material: sharedHitMaterial };
}

function getSharedAttackVfxGeometries(): {
  arcGeo: THREE.TorusGeometry;
  burstGeo: THREE.OctahedronGeometry;
} {
  if (!sharedVfxArcGeometry) {
    sharedVfxArcGeometry = new THREE.TorusGeometry(0.7, 0.068, 4, 14, Math.PI * 1.1);
  }
  if (!sharedVfxBurstGeometry) {
    sharedVfxBurstGeometry = new THREE.OctahedronGeometry(0.32, 0);
  }
  return { arcGeo: sharedVfxArcGeometry, burstGeo: sharedVfxBurstGeometry };
}

export function getSharedUnitShowcaseMaterials(maxAnisotropy?: number): THREE.Material[] {
  return [
    getSharedUnitPbrMaterial(maxAnisotropy),
    getSharedStaticEmissiveMaterial(maxAnisotropy),
  ];
}

export function getSharedSystemaUnitShowcaseMaterials(maxAnisotropy?: number): THREE.Material[] {
  return [
    getSharedSystemaPbrMaterial(maxAnisotropy),
    getSharedSystemaStaticEmissiveMaterial(maxAnisotropy),
  ];
}

interface AuraIslandPrototype {
  centerVoxels: readonly [number, number, number];
  parts: MergedPartGeometries;
  isEmissive: boolean;
  isFlatRibbon: boolean;
}

interface CachedAnimatedPropPrototype {
  core: MergedPartGeometries | null;
  mantle: MergedPartGeometries | null;
  ring: MergedPartGeometries | null;
  innerRing: MergedPartGeometries | null;
  sparks: MergedPartGeometries[];
  puffs: MergedPartGeometries[];
}

const animatedPropProtoCache = new Map<string, CachedAnimatedPropPrototype>();

function splitSculptGridIslands(grid: VoxelSculptGrid, V: number): AuraIslandPrototype[] {
  interface CellItem {
    ix: number;
    iy: number;
    iz: number;
    color: number;
    finish: VoxelSculptGrid extends never ? never : 'scale' | 'fin' | 'brass' | 'emissive';
  }
  const map = new Map<string, CellItem>();
  grid.forEachCell((ix, iy, iz, cell) => {
    map.set(`${ix},${iy},${iz}`, { ix, iy, iz, color: cell.color, finish: cell.finish });
  });
  const visited = new Set<string>();
  const islands: AuraIslandPrototype[] = [];

  for (const [key, start] of map) {
    if (visited.has(key)) continue;
    visited.add(key);
    const queue: CellItem[] = [start];
    const comp: CellItem[] = [];
    while (queue.length > 0) {
      const cur = queue.pop()!;
      comp.push(cur);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nk = `${cur.ix + dx},${cur.iy + dy},${cur.iz + dz}`;
            if (visited.has(nk)) continue;
            const neighbor = map.get(nk);
            if (neighbor) {
              visited.add(nk);
              queue.push(neighbor);
            }
          }
        }
      }
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    let hasEmissive = false;
    for (const c of comp) {
      if (c.ix < minX) minX = c.ix;
      if (c.ix > maxX) maxX = c.ix;
      if (c.iy < minY) minY = c.iy;
      if (c.iy > maxY) maxY = c.iy;
      if (c.iz < minZ) minZ = c.iz;
      if (c.iz > maxZ) maxZ = c.iz;
      sumX += c.ix;
      sumY += c.iy;
      sumZ += c.iz;
      if (c.finish === 'emissive') hasEmissive = true;
    }
    const cx = Math.round(sumX / comp.length);
    const cy = Math.round(sumY / comp.length);
    const cz = Math.round(sumZ / comp.length);
    const localGrid = new VoxelSculptGrid();
    for (const c of comp) {
      localGrid.set(c.ix - cx, c.iy - cy, c.iz - cz, c.color, c.finish);
    }
    const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
    islands.push({
      centerVoxels: [cx, cy, cz],
      parts: localGrid.buildUnitGeometries(V),
      isEmissive: hasEmissive,
      isFlatRibbon: maxSpan >= 10,
    });
  }
  return islands;
}

function getAnimatedPropPrototype(
  spec: UnitAnimatedPropSpec,
  V: number,
  faction: UnitFaction = 'allies'
): CachedAnimatedPropPrototype {
  const isSystema = faction === 'systema';
  const rawC1 = spec.primaryColor ?? 0xffb833;
  const rawC2 = spec.secondaryColor ?? 0xff5a1f;
  const rawC3 = spec.accentColor ?? 0xffe49c;
  const c1 = isSystema ? remapHexToSystema(rawC1, true) : rawC1;
  const c2 = isSystema ? remapHexToSystema(rawC2, true) : rawC2;
  const c3 = isSystema ? remapHexToSystema(rawC3, true) : rawC3;
  const key = `${faction}|${spec.kind}|${V.toFixed(5)}|${c1}|${c2}|${c3}`;
  const existing = animatedPropProtoCache.get(key);
  if (existing) return existing;

  let proto: CachedAnimatedPropPrototype;
  if (spec.kind === 'fireball') {
    const coreGrid = buildCrystalPrismGrid({
      radius: 2.1,
      halfHeight: 3.1,
      colorCore: c3,
      colorFacet: c1,
      colorTip: c2,
      finish: 'emissive',
    });
    const mantleGrid = buildFlameMantleGrid({
      innerRadius: 2.6,
      topHeight: 5.2,
      tongueCount: 4,
      colorBase: c2,
      colorMid: c1,
      colorTip: c3,
      baseFinish: 'emissive',
    });
    const sparkA = buildStarletDiamondGrid(c3, c2).buildUnitGeometries(V);
    const sparkB = buildStarletDiamondGrid(c1, c3).buildUnitGeometries(V);
    proto = {
      core: coreGrid.buildUnitGeometries(V),
      mantle: mantleGrid.buildUnitGeometries(V),
      ring: null,
      innerRing: null,
      sparks: [sparkA, sparkB, sparkA, sparkB],
      puffs: [],
    };
  } else if (spec.kind === 'spiritOrb') {
    const coreGrid = buildCrystalPrismGrid({
      radius: 1.5,
      halfHeight: 2.3,
      colorCore: c1,
      colorFacet: c2,
      colorTip: c3,
      finish: 'emissive',
    });
    const lotusOuter = buildBloomingLotusGrid({
      radius: 3.9,
      height: 3.2,
      petalCount: 6,
      colorCore: c2,
      colorPetalBase: c3,
      colorPetalTip: c1,
      petalFinish: 'brass',
      innerRingOnly: true,
    });
    const lotusInner = buildBloomingLotusGrid({
      radius: 2.35,
      height: 2.1,
      petalCount: 3,
      colorCore: c2,
      colorPetalBase: c1,
      colorPetalTip: c2,
      petalFinish: 'emissive',
      innerRingOnly: true,
    });
    const butterflyA = buildWingedWispGrid({
      bodyColor: c3,
      wingColor: c1,
      wingTipColor: c2,
      bodyFinish: 'brass',
      wingspan: 2,
    }).buildUnitGeometries(V);
    const butterflyB = buildWingedWispGrid({
      bodyColor: c3,
      wingColor: c2,
      wingTipColor: c1,
      bodyFinish: 'brass',
      wingspan: 2,
    }).buildUnitGeometries(V);
    proto = {
      core: coreGrid.buildUnitGeometries(V),
      mantle: null,
      ring: lotusOuter.buildUnitGeometries(V),
      innerRing: lotusInner.buildUnitGeometries(V),
      sparks: [butterflyA, butterflyB, butterflyA],
      puffs: [],
    };
  } else if (spec.kind === 'lanternFlame') {
    const coreGrid = new VoxelSculptGrid();
    coreGrid.fillEllipsoid(0, 0, 0, 1.0, 1.0, 1.0, c1, 'emissive');
    const mantleGrid = new VoxelSculptGrid();
    mantleGrid.set(0, 0, 0, c2, 'emissive');
    mantleGrid.set(0, 1, 0, c1, 'emissive');
    const spark = buildVoxelSparkGrid(c1, c2, 0.75, 'emissive').buildUnitGeometries(V);
    proto = {
      core: coreGrid.buildUnitGeometries(V),
      mantle: mantleGrid.buildUnitGeometries(V),
      ring: null,
      innerRing: null,
      sparks: [spark, spark],
      puffs: [],
    };
  } else if (spec.kind === 'smokePlume') {
    const emberGrid = new VoxelSculptGrid();
    emberGrid.fillEllipsoid(0, 0, 0, 1.35, 1.1, 1.35, c2, 'emissive');
    const puffA = new VoxelSculptGrid();
    puffA.fillEllipsoid(0, 0, 0, 1.6, 1.35, 1.6, c1, 'scale');
    const puffB = new VoxelSculptGrid();
    puffB.fillEllipsoid(0, 0, 0, 1.8, 1.5, 1.8, c3, 'scale');
    const spark = buildVoxelSparkGrid(c2, 0xffb84d, 0.8, 'emissive').buildUnitGeometries(V);
    proto = {
      core: emberGrid.buildUnitGeometries(V),
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [spark, spark],
      puffs: [puffA.buildUnitGeometries(V), puffB.buildUnitGeometries(V), puffA.buildUnitGeometries(V)],
    };
  } else if (spec.kind === 'crystalMotes') {
    const sunSeal = buildStarburstCrestGrid({
      innerRadius: 0.5,
      longRayLength: 2.4,
      shortRayLength: 1.4,
      rayCount: 6,
      colorHub: c2,
      colorRay: c1,
      colorTip: 0xffffff,
      hubFinish: 'brass',
      rayFinish: 'emissive',
      plane: 'xz',
    });
    const shard = buildCrystalPrismGrid({
      radius: 0.9,
      halfHeight: 2.0,
      colorCore: c1,
      colorFacet: c2,
      colorTip: 0xffffff,
      finish: 'emissive',
    }).buildUnitGeometries(V);
    const starlet = buildStarletDiamondGrid(c1, c2).buildUnitGeometries(V);
    proto = {
      core: sunSeal.buildUnitGeometries(V),
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [shard, starlet, shard, starlet, shard],
      puffs: [],
    };
  } else if (spec.kind === 'hexSparks') {
    const curseSigil = buildHexSigilGrid({
      radius: 3.0,
      sides: 3,
      colorFrame: c1,
      colorNode: c2,
      frameFinish: 'emissive',
    });
    const needle = buildCrystalPrismGrid({
      radius: 0.65,
      halfHeight: 2.1,
      colorCore: c2,
      colorFacet: c1,
      colorTip: 0xfff0ff,
      finish: 'emissive',
    }).buildUnitGeometries(V);
    const star = buildStarletDiamondGrid(c2, c1).buildUnitGeometries(V);
    proto = {
      core: null,
      mantle: null,
      ring: curseSigil.buildUnitGeometries(V),
      innerRing: null,
      sparks: [needle, star, needle, star, needle],
      puffs: [],
    };
  } else if (spec.kind === 'swarmBeetles') {
    const coreSpore = buildStarletDiamondGrid(c1, c2);
    const beetleA = buildWingedWispGrid({
      bodyColor: 0x24211a,
      wingColor: c1,
      wingTipColor: c2,
      bodyFinish: 'scale',
      wingspan: 2,
    }).buildUnitGeometries(V);
    const beetleB = buildWingedWispGrid({
      bodyColor: 0x24211a,
      wingColor: c2,
      wingTipColor: c1,
      bodyFinish: 'scale',
      wingspan: 2,
    }).buildUnitGeometries(V);
    proto = {
      core: coreSpore.buildUnitGeometries(V),
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [beetleA, beetleB, beetleA, beetleB],
      puffs: [],
    };
  } else if (spec.kind === 'waterSparkles') {
    const vortex = buildSeaVortexRibbonGrid({
      radiusBase: 2.3,
      radiusTop: 4.1,
      height: 4.5,
      ribbonCount: 3,
      turns: 0.85,
      colorDeep: c1,
      colorFoam: c2,
      finishDeep: 'emissive',
    });
    const bubbleA = buildStarletDiamondGrid(c2, c1).buildUnitGeometries(V);
    const bubbleB = buildStarletDiamondGrid(c1, c2).buildUnitGeometries(V);
    proto = {
      core: null,
      mantle: null,
      ring: vortex.buildUnitGeometries(V),
      innerRing: null,
      sparks: [bubbleA, bubbleB, bubbleA, bubbleB],
      puffs: [],
    };
  } else if (spec.kind === 'earthRunes') {
    const earthRune = buildStarburstCrestGrid({
      innerRadius: 0.0,
      longRayLength: 2.4,
      shortRayLength: 1.4,
      rayCount: 6,
      colorHub: c1,
      colorRay: c1,
      colorTip: c2,
      hubFinish: 'emissive',
      rayFinish: 'emissive',
      plane: 'xy',
    });
    const fireflyA = buildWingedWispGrid({
      bodyColor: 0x452d19,
      wingColor: c1,
      wingTipColor: c2,
      bodyFinish: 'scale',
      wingspan: 1,
    }).buildUnitGeometries(V);
    const fireflyB = buildWingedWispGrid({
      bodyColor: 0x452d19,
      wingColor: c2,
      wingTipColor: c1,
      bodyFinish: 'scale',
      wingspan: 1,
    }).buildUnitGeometries(V);
    proto = {
      core: earthRune.buildUnitGeometries(V),
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [fireflyA, fireflyB, fireflyA],
      puffs: [],
    };
  } else if (spec.kind === 'healingWisps') {
    const salveStar = buildStarletDiamondGrid(c1, c3);
    const herbMote = buildStarletDiamondGrid(c2, c1).buildUnitGeometries(V);
    const herbWisp = buildWingedWispGrid({
      bodyColor: c3,
      wingColor: c2,
      wingTipColor: c1,
      bodyFinish: 'brass',
      wingspan: 1,
    }).buildUnitGeometries(V);
    proto = {
      core: salveStar.buildUnitGeometries(V),
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [herbMote, herbWisp, herbMote],
      puffs: [],
    };
  } else {
    // 'forestLeaves'
    const leafShard = buildCrystalPrismGrid({
      radius: 0.8,
      halfHeight: 2.0,
      colorCore: c3,
      colorFacet: c1,
      colorTip: c2,
      finish: 'emissive',
    }).buildUnitGeometries(V);
    const canopyFly = buildWingedWispGrid({
      bodyColor: 0x523c2c,
      wingColor: c1,
      wingTipColor: c2,
      bodyFinish: 'scale',
      wingspan: 2,
    }).buildUnitGeometries(V);
    proto = {
      core: null,
      mantle: null,
      ring: null,
      innerRing: null,
      sparks: [leafShard, canopyFly, leafShard, canopyFly],
      puffs: [],
    };
  }

  if (isSystema) {
    proto = {
      core: cloneMergedPartsForSystema(proto.core),
      mantle: cloneMergedPartsForSystema(proto.mantle),
      ring: cloneMergedPartsForSystema(proto.ring),
      innerRing: cloneMergedPartsForSystema(proto.innerRing),
      sparks: proto.sparks.map((s) => cloneMergedPartsForSystema(s)!),
      puffs: proto.puffs.map((p) => cloneMergedPartsForSystema(p)!),
    };
  }

  animatedPropProtoCache.set(key, proto);
  return proto;
}

interface ArticulatedMakerPrototype {
  hipY: number;
  pelvis: MergedPartGeometries;
  chest: MergedPartGeometries;
  neck: MergedPartGeometries | null;
  waistPivotVoxels: readonly [number, number, number];
  neckPivotVoxels: readonly [number, number, number] | null;
  leftUpperArm: MergedPartGeometries | null;
  leftForearm: MergedPartGeometries | null;
  leftHand: MergedPartGeometries | null;
  leftElbowPivotVoxels: readonly [number, number, number] | null;
  leftWristPivotVoxels: readonly [number, number, number] | null;
  rightUpperArm: MergedPartGeometries | null;
  rightForearm: MergedPartGeometries | null;
  rightHand: MergedPartGeometries | null;
  rightElbowPivotVoxels: readonly [number, number, number] | null;
  rightWristPivotVoxels: readonly [number, number, number] | null;
  leftThigh: MergedPartGeometries | null;
  leftShin: MergedPartGeometries | null;
  leftFoot: MergedPartGeometries | null;
  leftKneePivotVoxels: readonly [number, number, number] | null;
  leftAnklePivotVoxels: readonly [number, number, number] | null;
  rightThigh: MergedPartGeometries | null;
  rightShin: MergedPartGeometries | null;
  rightFoot: MergedPartGeometries | null;
  rightKneePivotVoxels: readonly [number, number, number] | null;
  rightAnklePivotVoxels: readonly [number, number, number] | null;
  leftHangingLantern: MergedPartGeometries | null;
  leftLanternPivotVoxels: readonly [number, number, number] | null;
  leftHangingPreset: SecondarySpringPresetId | null;
  leftHangingGravityWeight: number;
  rightRodTip: MergedPartGeometries | null;
  rightRodTipPivotVoxels: readonly [number, number, number] | null;
  rightHangingProp: MergedPartGeometries | null;
  rightHangingPropPivotVoxels: readonly [number, number, number] | null;
  rightHangingPreset: SecondarySpringPresetId | null;
  rightHangingGravityWeight: number;
  yokeFrontProp: MergedPartGeometries | null;
  yokeFrontPivotVoxels: readonly [number, number, number] | null;
  yokeBackProp: MergedPartGeometries | null;
  yokeBackPivotVoxels: readonly [number, number, number] | null;
  chestClothUpper: MergedPartGeometries | null;
  chestClothUpperPivotVoxels: readonly [number, number, number] | null;
  chestClothUpperPreset: SecondarySpringPresetId | null;
  chestClothLower: MergedPartGeometries | null;
  chestClothLowerPivotVoxels: readonly [number, number, number] | null;
  chestClothLowerPreset: SecondarySpringPresetId | null;
  pelvisCloth: MergedPartGeometries | null;
  pelvisClothPivotVoxels: readonly [number, number, number] | null;
  pelvisClothPreset: SecondarySpringPresetId | null;
  headTrimmed: MergedPartGeometries | null;
  headAccessory: MergedPartGeometries | null;
  headAccessoryPivotVoxels: readonly [number, number, number] | null;
  headAccessoryPreset: SecondarySpringPresetId | null;
}

interface CachedUnitPrototype {
  torso: MergedPartGeometries;
  torsoProp: MergedPartGeometries | null;
  head: MergedPartGeometries;
  eyesOpen: MergedPartGeometries;
  eyesClosed: MergedPartGeometries;
  leftArm: MergedPartGeometries;
  rightArm: MergedPartGeometries;
  leftLeg: MergedPartGeometries | null;
  rightLeg: MergedPartGeometries | null;
  leftWing: MergedPartGeometries | null;
  rightWing: MergedPartGeometries | null;
  tail: MergedPartGeometries | null;
  aura: MergedPartGeometries | null;
  auraIslands: AuraIslandPrototype[];
  articulated: ArticulatedMakerPrototype | null;
  heightWorldUnits: number;
  localSpanX: number;
  localSpanZ: number;
  restGroundLift: number;
  walkLiftPerStride: number;
}

const unitPrototypeCache = new Map<string, CachedUnitPrototype>();
const systemaUnitPrototypeCache = new Map<string, CachedUnitPrototype>();

function getUnitPrototype(
  definition: UnitDefinition,
  blueprint: UnitBlueprint,
  faction: UnitFaction = 'allies'
): CachedUnitPrototype {
  if (faction === 'systema') {
    const sysCached = systemaUnitPrototypeCache.get(definition.id);
    if (sysCached) return sysCached;

    const base = getUnitPrototype(definition, blueprint, 'allies');
    const baseArt = base.articulated;
    const sysArt: ArticulatedMakerPrototype | null = baseArt
      ? {
          ...baseArt,
          pelvis: cloneMergedPartsForSystema(baseArt.pelvis)!,
          chest: cloneMergedPartsForSystema(baseArt.chest)!,
          neck: cloneMergedPartsForSystema(baseArt.neck),
          leftUpperArm: cloneMergedPartsForSystema(baseArt.leftUpperArm),
          leftForearm: cloneMergedPartsForSystema(baseArt.leftForearm),
          leftHand: cloneMergedPartsForSystema(baseArt.leftHand),
          rightUpperArm: cloneMergedPartsForSystema(baseArt.rightUpperArm),
          rightForearm: cloneMergedPartsForSystema(baseArt.rightForearm),
          rightHand: cloneMergedPartsForSystema(baseArt.rightHand),
          leftThigh: cloneMergedPartsForSystema(baseArt.leftThigh),
          leftShin: cloneMergedPartsForSystema(baseArt.leftShin),
          leftFoot: cloneMergedPartsForSystema(baseArt.leftFoot),
          rightThigh: cloneMergedPartsForSystema(baseArt.rightThigh),
          rightShin: cloneMergedPartsForSystema(baseArt.rightShin),
          rightFoot: cloneMergedPartsForSystema(baseArt.rightFoot),
          leftHangingLantern: cloneMergedPartsForSystema(baseArt.leftHangingLantern),
          rightRodTip: cloneMergedPartsForSystema(baseArt.rightRodTip),
          rightHangingProp: cloneMergedPartsForSystema(baseArt.rightHangingProp),
          yokeFrontProp: cloneMergedPartsForSystema(baseArt.yokeFrontProp),
          yokeBackProp: cloneMergedPartsForSystema(baseArt.yokeBackProp),
          chestClothUpper: cloneMergedPartsForSystema(baseArt.chestClothUpper),
          chestClothLower: cloneMergedPartsForSystema(baseArt.chestClothLower),
          pelvisCloth: cloneMergedPartsForSystema(baseArt.pelvisCloth),
          headTrimmed: cloneMergedPartsForSystema(baseArt.headTrimmed),
          headAccessory: cloneMergedPartsForSystema(baseArt.headAccessory),
        }
      : null;

    const sysProto: CachedUnitPrototype = {
      ...base,
      torso: cloneMergedPartsForSystema(base.torso)!,
      torsoProp: cloneMergedPartsForSystema(base.torsoProp),
      head: cloneMergedPartsForSystema(base.head)!,
      eyesOpen: cloneMergedPartsForSystema(base.eyesOpen)!,
      eyesClosed: cloneMergedPartsForSystema(base.eyesClosed)!,
      leftArm: cloneMergedPartsForSystema(base.leftArm)!,
      rightArm: cloneMergedPartsForSystema(base.rightArm)!,
      leftLeg: cloneMergedPartsForSystema(base.leftLeg),
      rightLeg: cloneMergedPartsForSystema(base.rightLeg),
      leftWing: cloneMergedPartsForSystema(base.leftWing),
      rightWing: cloneMergedPartsForSystema(base.rightWing),
      tail: cloneMergedPartsForSystema(base.tail),
      aura: cloneMergedPartsForSystema(base.aura),
      auraIslands: base.auraIslands.map((isl) => ({
        ...isl,
        parts: cloneMergedPartsForSystema(isl.parts)!,
      })),
      articulated: sysArt,
    };

    systemaUnitPrototypeCache.set(definition.id, sysProto);
    return sysProto;
  }

  const cached = unitPrototypeCache.get(definition.id);
  if (cached) return cached;

  const V = blueprint.voxelScale;
  const sc = blueprint.sculpted;

  let articulated: ArticulatedMakerPrototype | null = null;
  if (sc && isArticulatedUnitId(definition.id)) {
    const segmented = buildSegmentedArticulatedGrids(definition.id, blueprint);
    if (segmented) {
      const jointSpec = ARTICULATED_JOINT_SPECS[definition.id];
      const hipY = segmented.hipY;
      const [waistPx, waistPy, waistPz] = segmented.waistPivotVoxels;
      const seamY = waistPy + 0.5;
      const hasArm = segmented.leftUpperArm !== null || segmented.rightUpperArm !== null;
      const hasLegs = segmented.leftThigh !== null || segmented.rightThigh !== null;
      const chestUpLimit = hasArm
        ? Math.max(2.2, (blueprint.shoulderY - waistPy) * 0.55)
        : Math.max(2.2, (blueprint.headY - waistPy) * 0.5);
      const waistHalfBand = Math.min(
        4.4,
        Math.max(2.2, (waistPy - hipY) * 0.55),
        chestUpLimit
      );
      const waistBandMin = seamY - waistHalfBand;
      const waistBandMax = seamY + waistHalfBand;

      const legHipY = blueprint.legHipY;
      const legX = blueprint.legX;
      const hipThighTop = Math.min(legHipY + 2.8, seamY - 0.6);
      const leftKneeWorldY = legHipY + (jointSpec.leftKneeY ?? -16) + 0.5;
      const rightKneeWorldY = legHipY + (jointSpec.rightKneeY ?? -16) + 0.5;
      const hipThighBotL = Math.max(leftKneeWorldY + 2.2, legHipY - 5.2);
      const hipThighBotR = Math.max(rightKneeWorldY + 2.2, legHipY - 5.2);
      const hipThighBotMin = Math.min(hipThighBotL, hipThighBotR);
      const pelvisBounds = segmented.pelvis.getBounds();
      const pelvisMinWorldY = (pelvisBounds ? pelvisBounds.minY : hipY) + hipY;
      const isSkirtedPelvis = pelvisMinWorldY < legHipY - 8.5;

      const smoothstep01 = (a: number, b: number, x: number): number => {
        const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
        return t * t * (3 - 2 * t);
      };

      const paintSkinPart = (
        part: MergedPartGeometries | null,
        role: 'pelvis' | 'chest' | 'leftThigh' | 'rightThigh',
        offsetVox: readonly [number, number, number]
      ): MergedPartGeometries | null => {
        if (!part) return null;
        const paintGeo = (geo: THREE.BufferGeometry | null) => {
          if (!geo) return;
          const pos = geo.getAttribute('position');
          if (!pos) return;
          const vCount = pos.count;
          const skinIndices = new Uint16Array(vCount * 4);
          const skinWeights = new Float32Array(vCount * 4);

          for (let i = 0; i < vCount; i++) {
            const vx = pos.getX(i) / V + offsetVox[0];
            const vy = pos.getY(i) / V + offsetVox[1];
            const vz = pos.getZ(i) / V + offsetVox[2];

            let wHip = 0;
            let wWaist = 0;
            let wLeft = 0;
            let wRight = 0;

            if (role === 'chest') {
              const rigidPropChest =
                (jointSpec.chestZAbsThreshold !== undefined &&
                  Math.abs(vz) >= jointSpec.chestZAbsThreshold - 0.55) ||
                (jointSpec.chestNegZThreshold !== undefined &&
                  vz <= jointSpec.chestNegZThreshold + 0.55);
              wWaist = rigidPropChest ? 1.0 : smoothstep01(waistBandMin, waistBandMax, vy);
              wHip = 1.0 - wWaist;
            } else if (role === 'pelvis') {
              wWaist = smoothstep01(waistBandMin, waistBandMax, vy);
              const wLower = 1.0 - wWaist;
              if (!hasLegs) {
                wHip = wLower;
              } else {
                const absX = Math.abs(vx);
                const lat = smoothstep01(legX * 0.35, legX * 0.9, absX);
                const hipBot = vx >= 0 ? hipThighBotL : hipThighBotR;
                const uHip = smoothstep01(hipBot, hipThighTop, vy);
                const maxLegShare = isSkirtedPelvis ? 0.24 : 0.56;
                const wLeg = wLower * (1.0 - uHip) * maxLegShare * lat;
                wLeft = vx > 0 ? wLeg : 0;
                wRight = vx < 0 ? wLeg : 0;
                wHip = Math.max(0, 1.0 - wWaist - wLeft - wRight);
              }
            } else if (role === 'leftThigh') {
              const u = smoothstep01(hipThighBotL, hipThighTop, vy);
              wHip = u;
              wLeft = 1.0 - u;
            } else {
              const u = smoothstep01(hipThighBotR, hipThighTop, vy);
              wHip = u;
              wRight = 1.0 - u;
            }

            const dst = i * 4;
            skinIndices[dst] = 0;
            skinIndices[dst + 1] = 1;
            skinIndices[dst + 2] = 2;
            skinIndices[dst + 3] = 3;
            skinWeights[dst] = wHip;
            skinWeights[dst + 1] = wWaist;
            skinWeights[dst + 2] = wLeft;
            skinWeights[dst + 3] = wRight;
          }

          geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
          geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
        };

        paintGeo(part.pbr);
        paintGeo(part.emissive);
        return part;
      };

      const pelvisSplitOpts = {
        ySliceBands: hasLegs
          ? ([
              [waistBandMin - hipY, waistBandMax - hipY],
              [hipThighBotMin - hipY, hipThighTop - hipY],
            ] as const)
          : ([[waistBandMin - hipY, waistBandMax - hipY]] as const),
        xSliceBands: hasLegs
          ? [{ xMin: -legX * 0.95, xMax: legX * 0.95, yMax: hipThighTop - hipY + 0.5 }]
          : undefined,
      };

      const pelvisGeo = paintSkinPart(
        segmented.pelvis.buildUnitGeometries(V, pelvisSplitOpts),
        'pelvis',
        [0, hipY, 0]
      )!;
      const chestGeo = paintSkinPart(
        segmented.chest.buildUnitGeometries(V, {
          ySliceBands: [[waistBandMin - waistPy, waistBandMax - waistPy]],
        }),
        'chest',
        [waistPx, waistPy, waistPz]
      )!;
      const leftThighGeo = segmented.leftThigh
        ? paintSkinPart(
            segmented.leftThigh.buildUnitGeometries(V, {
              ySliceBands: [[hipThighBotL - legHipY, hipThighTop - legHipY]],
            }),
            'leftThigh',
            [legX, legHipY, 0]
          )
        : null;
      const rightThighGeo = segmented.rightThigh
        ? paintSkinPart(
            segmented.rightThigh.buildUnitGeometries(V, {
              ySliceBands: [[hipThighBotR - legHipY, hipThighTop - legHipY]],
            }),
            'rightThigh',
            [-legX, legHipY, 0]
          )
        : null;

      articulated = {
        hipY: segmented.hipY,
        pelvis: pelvisGeo,
        chest: chestGeo,
        neck: segmented.neck ? segmented.neck.buildUnitGeometries(V) : null,
        waistPivotVoxels: segmented.waistPivotVoxels,
        neckPivotVoxels: segmented.neckPivotVoxels,
        leftUpperArm: segmented.leftUpperArm ? segmented.leftUpperArm.buildUnitGeometries(V) : null,
        leftForearm: segmented.leftForearm ? segmented.leftForearm.buildUnitGeometries(V) : null,
        leftHand: segmented.leftHand ? segmented.leftHand.buildUnitGeometries(V) : null,
        leftElbowPivotVoxels: segmented.leftElbowPivotVoxels,
        leftWristPivotVoxels: segmented.leftWristPivotVoxels,
        rightUpperArm: segmented.rightUpperArm ? segmented.rightUpperArm.buildUnitGeometries(V) : null,
        rightForearm: segmented.rightForearm ? segmented.rightForearm.buildUnitGeometries(V) : null,
        rightHand: segmented.rightHand ? segmented.rightHand.buildUnitGeometries(V) : null,
        rightElbowPivotVoxels: segmented.rightElbowPivotVoxels,
        rightWristPivotVoxels: segmented.rightWristPivotVoxels,
        leftThigh: leftThighGeo,
        leftShin: segmented.leftShin ? segmented.leftShin.buildUnitGeometries(V) : null,
        leftFoot: segmented.leftFoot ? segmented.leftFoot.buildUnitGeometries(V) : null,
        leftKneePivotVoxels: segmented.leftKneePivotVoxels,
        leftAnklePivotVoxels: segmented.leftAnklePivotVoxels,
        rightThigh: rightThighGeo,
        rightShin: segmented.rightShin ? segmented.rightShin.buildUnitGeometries(V) : null,
        rightFoot: segmented.rightFoot ? segmented.rightFoot.buildUnitGeometries(V) : null,
        rightKneePivotVoxels: segmented.rightKneePivotVoxels,
        rightAnklePivotVoxels: segmented.rightAnklePivotVoxels,
        leftHangingLantern: segmented.leftHangingLantern
          ? segmented.leftHangingLantern.buildUnitGeometries(V)
          : null,
        leftLanternPivotVoxels: segmented.leftLanternPivotVoxels ?? null,
        leftHangingPreset: segmented.leftHangingPreset ?? null,
        leftHangingGravityWeight: segmented.leftHangingGravityWeight ?? 1.0,
        rightRodTip: segmented.rightRodTip ? segmented.rightRodTip.buildUnitGeometries(V) : null,
        rightRodTipPivotVoxels: segmented.rightRodTipPivotVoxels ?? null,
        rightHangingProp: segmented.rightHangingProp
          ? segmented.rightHangingProp.buildUnitGeometries(V)
          : null,
        rightHangingPropPivotVoxels: segmented.rightHangingPropPivotVoxels ?? null,
        rightHangingPreset: segmented.rightHangingPreset ?? null,
        rightHangingGravityWeight: segmented.rightHangingGravityWeight ?? 1.0,
        yokeFrontProp: segmented.yokeFrontProp ? segmented.yokeFrontProp.buildUnitGeometries(V) : null,
        yokeFrontPivotVoxels: segmented.yokeFrontPivotVoxels ?? null,
        yokeBackProp: segmented.yokeBackProp ? segmented.yokeBackProp.buildUnitGeometries(V) : null,
        yokeBackPivotVoxels: segmented.yokeBackPivotVoxels ?? null,
        chestClothUpper: segmented.chestClothUpper ? segmented.chestClothUpper.buildUnitGeometries(V) : null,
        chestClothUpperPivotVoxels: segmented.chestClothUpperPivotVoxels ?? null,
        chestClothUpperPreset: segmented.chestClothUpperPreset ?? null,
        chestClothLower: segmented.chestClothLower ? segmented.chestClothLower.buildUnitGeometries(V) : null,
        chestClothLowerPivotVoxels: segmented.chestClothLowerPivotVoxels ?? null,
        chestClothLowerPreset: segmented.chestClothLowerPreset ?? null,
        pelvisCloth: segmented.pelvisCloth ? segmented.pelvisCloth.buildUnitGeometries(V) : null,
        pelvisClothPivotVoxels: segmented.pelvisClothPivotVoxels ?? null,
        pelvisClothPreset: segmented.pelvisClothPreset ?? null,
        headTrimmed: segmented.headTrimmed ? segmented.headTrimmed.buildUnitGeometries(V) : null,
        headAccessory: segmented.headAccessory ? segmented.headAccessory.buildUnitGeometries(V) : null,
        headAccessoryPivotVoxels: segmented.headAccessoryPivotVoxels ?? null,
        headAccessoryPreset: segmented.headAccessoryPreset ?? null,
      };
    }
  }

  const auraIslands = sc?.aura ? splitSculptGridIslands(sc.aura, V) : [];

  const proto: CachedUnitPrototype = sc
    ? {
        torso: sc.torso.buildUnitGeometries(V),
        torsoProp: sc.torsoProp ? sc.torsoProp.buildUnitGeometries(V) : null,
        head: sc.head.buildUnitGeometries(V),
        eyesOpen: sc.eyesOpen.buildUnitGeometries(V),
        eyesClosed: sc.eyesClosed.buildUnitGeometries(V),
        leftArm: sc.leftArm ? sc.leftArm.buildUnitGeometries(V) : { pbr: null, emissive: null },
        rightArm: sc.rightArm ? sc.rightArm.buildUnitGeometries(V) : { pbr: null, emissive: null },
        leftLeg: sc.leftLeg ? sc.leftLeg.buildUnitGeometries(V) : null,
        rightLeg: sc.rightLeg ? sc.rightLeg.buildUnitGeometries(V) : null,
        leftWing: sc.leftWing ? sc.leftWing.buildUnitGeometries(V) : null,
        rightWing: sc.rightWing ? sc.rightWing.buildUnitGeometries(V) : null,
        tail: sc.tail ? sc.tail.buildUnitGeometries(V) : null,
        aura: sc.aura ? sc.aura.buildUnitGeometries(V) : null,
        auraIslands,
        articulated,
        heightWorldUnits: definition.targetHeight,
        localSpanX: 2.0,
        localSpanZ: 2.0,
        restGroundLift: 0,
        walkLiftPerStride: 0,
      }
    : {
        torso: mergeUnitPartGeometries(blueprint.torso, V),
        torsoProp:
          blueprint.torsoProp && blueprint.torsoProp.boxes.length > 0
            ? mergeUnitPartGeometries(blueprint.torsoProp.boxes, V)
            : null,
        head: mergeUnitPartGeometries(blueprint.head, V),
        eyesOpen: mergeUnitPartGeometries(blueprint.eyesOpen, V),
        eyesClosed: mergeUnitPartGeometries(blueprint.eyesClosed, V),
        leftArm: mergeUnitPartGeometries(blueprint.leftArm, V),
        rightArm: mergeUnitPartGeometries(blueprint.rightArm, V),
        leftLeg:
          blueprint.leftLeg && blueprint.leftLeg.length > 0
            ? mergeUnitPartGeometries(blueprint.leftLeg, V)
            : null,
        rightLeg:
          blueprint.rightLeg && blueprint.rightLeg.length > 0
            ? mergeUnitPartGeometries(blueprint.rightLeg, V)
            : null,
        leftWing:
          blueprint.leftWing && blueprint.leftWing.length > 0
            ? mergeUnitPartGeometries(blueprint.leftWing, V)
            : null,
        rightWing:
          blueprint.rightWing && blueprint.rightWing.length > 0
            ? mergeUnitPartGeometries(blueprint.rightWing, V)
            : null,
        tail:
          blueprint.tail && blueprint.tail.length > 0
            ? mergeUnitPartGeometries(blueprint.tail, V)
            : null,
        aura:
          blueprint.aura && blueprint.aura.length > 0
            ? mergeUnitPartGeometries(blueprint.aura, V)
            : null,
        auraIslands: [],
        articulated: null,
        heightWorldUnits: definition.targetHeight,
        localSpanX: 2.0,
        localSpanZ: 2.0,
        restGroundLift: 0,
        walkLiftPerStride: 0,
      };

  // Measure unrotated rest bounding box once using precomputed BufferGeometry boundingBoxes
  const tempRoot = new THREE.Group();
  const tempBody = new THREE.Group();
  tempBody.position.y = blueprint.hoverBaseY ?? 0;
  if (blueprint.bodyTiltX) tempBody.rotation.x = blueprint.bodyTiltX;
  tempRoot.add(tempBody);

  const addForBounds = (parent: THREE.Object3D, part: MergedPartGeometries | null) => {
    if (!part) return;
    if (part.pbr) {
      const m = new THREE.Mesh(part.pbr);
      parent.add(m);
    }
    if (part.emissive) {
      const m = new THREE.Mesh(part.emissive);
      parent.add(m);
    }
  };

  if (articulated) {
    const tempHip = new THREE.Group();
    tempHip.position.set(0, articulated.hipY * V, 0);
    addForBounds(tempHip, articulated.pelvis);
    tempBody.add(tempHip);

    const tempWaist = new THREE.Group();
    const [wx, wy, wz] = articulated.waistPivotVoxels;
    tempWaist.position.set(wx * V, (wy - articulated.hipY) * V, wz * V);
    addForBounds(tempWaist, articulated.chest);
    tempHip.add(tempWaist);

    if (articulated.leftThigh && articulated.leftShin && articulated.leftKneePivotVoxels) {
      const lg = new THREE.Group();
      lg.position.set(blueprint.legX * V, (blueprint.legHipY - articulated.hipY) * V, 0);
      addForBounds(lg, articulated.leftThigh);
      const lkg = new THREE.Group();
      lkg.position.set(
        articulated.leftKneePivotVoxels[0] * V,
        articulated.leftKneePivotVoxels[1] * V,
        articulated.leftKneePivotVoxels[2] * V
      );
      addForBounds(lkg, articulated.leftShin);
      if (articulated.leftFoot && articulated.leftAnklePivotVoxels) {
        const lfg = new THREE.Group();
        lfg.position.set(
          articulated.leftAnklePivotVoxels[0] * V,
          articulated.leftAnklePivotVoxels[1] * V,
          articulated.leftAnklePivotVoxels[2] * V
        );
        addForBounds(lfg, articulated.leftFoot);
        lkg.add(lfg);
      }
      lg.add(lkg);
      tempHip.add(lg);
    }

    if (articulated.rightThigh && articulated.rightShin && articulated.rightKneePivotVoxels) {
      const rg = new THREE.Group();
      rg.position.set(-blueprint.legX * V, (blueprint.legHipY - articulated.hipY) * V, 0);
      addForBounds(rg, articulated.rightThigh);
      const rkg = new THREE.Group();
      rkg.position.set(
        articulated.rightKneePivotVoxels[0] * V,
        articulated.rightKneePivotVoxels[1] * V,
        articulated.rightKneePivotVoxels[2] * V
      );
      addForBounds(rkg, articulated.rightShin);
      if (articulated.rightFoot && articulated.rightAnklePivotVoxels) {
        const rfg = new THREE.Group();
        rfg.position.set(
          articulated.rightAnklePivotVoxels[0] * V,
          articulated.rightAnklePivotVoxels[1] * V,
          articulated.rightAnklePivotVoxels[2] * V
        );
        addForBounds(rfg, articulated.rightFoot);
        rkg.add(rfg);
      }
      rg.add(rkg);
      tempHip.add(rg);
    }

    const hg = new THREE.Group();
    const boundsHead = articulated.headTrimmed ?? proto.head;
    if (articulated.neck && articulated.neckPivotVoxels) {
      const [nx, ny, nz] = articulated.neckPivotVoxels;
      const tempNeck = new THREE.Group();
      tempNeck.position.set(nx * V, ny * V, nz * V);
      addForBounds(tempNeck, articulated.neck);
      hg.position.set(
        (-wx - nx) * V,
        (blueprint.headY - wy - ny) * V,
        ((blueprint.headZ ?? 0) - wz - nz) * V
      );
      addForBounds(hg, boundsHead);
      addForBounds(hg, proto.eyesOpen);
      if (articulated.headAccessory && articulated.headAccessoryPivotVoxels) {
        const ha = new THREE.Group();
        ha.position.set(
          articulated.headAccessoryPivotVoxels[0] * V,
          articulated.headAccessoryPivotVoxels[1] * V,
          articulated.headAccessoryPivotVoxels[2] * V
        );
        addForBounds(ha, articulated.headAccessory);
        hg.add(ha);
      }
      tempNeck.add(hg);
      tempWaist.add(tempNeck);
    } else {
      hg.position.set(-wx * V, (blueprint.headY - wy) * V, ((blueprint.headZ ?? 0) - wz) * V);
      addForBounds(hg, boundsHead);
      addForBounds(hg, proto.eyesOpen);
      if (articulated.headAccessory && articulated.headAccessoryPivotVoxels) {
        const ha = new THREE.Group();
        ha.position.set(
          articulated.headAccessoryPivotVoxels[0] * V,
          articulated.headAccessoryPivotVoxels[1] * V,
          articulated.headAccessoryPivotVoxels[2] * V
        );
        addForBounds(ha, articulated.headAccessory);
        hg.add(ha);
      }
      tempWaist.add(hg);
    }

    if (articulated.pelvisCloth && articulated.pelvisClothPivotVoxels) {
      const pc = new THREE.Group();
      pc.position.set(
        articulated.pelvisClothPivotVoxels[0] * V,
        articulated.pelvisClothPivotVoxels[1] * V,
        articulated.pelvisClothPivotVoxels[2] * V
      );
      addForBounds(pc, articulated.pelvisCloth);
      tempHip.add(pc);
    }
    if (articulated.chestClothUpper && articulated.chestClothUpperPivotVoxels) {
      const ccu = new THREE.Group();
      ccu.position.set(
        articulated.chestClothUpperPivotVoxels[0] * V,
        articulated.chestClothUpperPivotVoxels[1] * V,
        articulated.chestClothUpperPivotVoxels[2] * V
      );
      addForBounds(ccu, articulated.chestClothUpper);
      if (articulated.chestClothLower && articulated.chestClothLowerPivotVoxels) {
        const ccl = new THREE.Group();
        ccl.position.set(
          articulated.chestClothLowerPivotVoxels[0] * V,
          articulated.chestClothLowerPivotVoxels[1] * V,
          articulated.chestClothLowerPivotVoxels[2] * V
        );
        addForBounds(ccl, articulated.chestClothLower);
        ccu.add(ccl);
      }
      tempWaist.add(ccu);
    }
    if (articulated.yokeFrontProp && articulated.yokeFrontPivotVoxels) {
      const yfp = new THREE.Group();
      yfp.position.set(
        articulated.yokeFrontPivotVoxels[0] * V,
        articulated.yokeFrontPivotVoxels[1] * V,
        articulated.yokeFrontPivotVoxels[2] * V
      );
      addForBounds(yfp, articulated.yokeFrontProp);
      tempWaist.add(yfp);
    }
    if (articulated.yokeBackProp && articulated.yokeBackPivotVoxels) {
      const ybp = new THREE.Group();
      ybp.position.set(
        articulated.yokeBackPivotVoxels[0] * V,
        articulated.yokeBackPivotVoxels[1] * V,
        articulated.yokeBackPivotVoxels[2] * V
      );
      addForBounds(ybp, articulated.yokeBackProp);
      tempWaist.add(ybp);
    }

    const clavicleX = Math.min(blueprint.shoulderX * 0.4, 3.2);
    if (articulated.leftUpperArm && articulated.leftForearm && articulated.leftElbowPivotVoxels) {
      const lsh = new THREE.Group();
      lsh.position.set((clavicleX - wx) * V, (blueprint.shoulderY - wy) * V, -wz * V);
      const la = new THREE.Group();
      la.rotation.order = 'YXZ';
      la.position.set((blueprint.shoulderX - clavicleX) * V, 0, 0);
      if (blueprint.leftArmBaseRot) la.rotation.set(...blueprint.leftArmBaseRot);
      addForBounds(la, articulated.leftUpperArm);
      const lea = new THREE.Group();
      lea.position.set(
        articulated.leftElbowPivotVoxels[0] * V,
        articulated.leftElbowPivotVoxels[1] * V,
        articulated.leftElbowPivotVoxels[2] * V
      );
      addForBounds(lea, articulated.leftForearm);
      if (articulated.leftHand && articulated.leftWristPivotVoxels) {
        const lwa = new THREE.Group();
        lwa.position.set(
          articulated.leftWristPivotVoxels[0] * V,
          articulated.leftWristPivotVoxels[1] * V,
          articulated.leftWristPivotVoxels[2] * V
        );
        addForBounds(lwa, articulated.leftHand);
        if (articulated.leftHangingLantern && articulated.leftLanternPivotVoxels) {
          const llan = new THREE.Group();
          llan.position.set(
            articulated.leftLanternPivotVoxels[0] * V,
            articulated.leftLanternPivotVoxels[1] * V,
            articulated.leftLanternPivotVoxels[2] * V
          );
          addForBounds(llan, articulated.leftHangingLantern);
          lwa.add(llan);
        }
        lea.add(lwa);
      }
      la.add(lea);
      lsh.add(la);
      tempWaist.add(lsh);
    }

    if (articulated.rightUpperArm && articulated.rightForearm && articulated.rightElbowPivotVoxels) {
      const rsh = new THREE.Group();
      rsh.position.set((-clavicleX - wx) * V, (blueprint.shoulderY - wy) * V, -wz * V);
      const ra = new THREE.Group();
      ra.rotation.order = 'YXZ';
      ra.position.set((-blueprint.shoulderX + clavicleX) * V, 0, 0);
      if (blueprint.rightArmBaseRot) ra.rotation.set(...blueprint.rightArmBaseRot);
      addForBounds(ra, articulated.rightUpperArm);
      const rea = new THREE.Group();
      rea.position.set(
        articulated.rightElbowPivotVoxels[0] * V,
        articulated.rightElbowPivotVoxels[1] * V,
        articulated.rightElbowPivotVoxels[2] * V
      );
      addForBounds(rea, articulated.rightForearm);
      if (articulated.rightHand && articulated.rightWristPivotVoxels) {
        const rwa = new THREE.Group();
        rwa.position.set(
          articulated.rightWristPivotVoxels[0] * V,
          articulated.rightWristPivotVoxels[1] * V,
          articulated.rightWristPivotVoxels[2] * V
        );
        addForBounds(rwa, articulated.rightHand);
        if (articulated.rightRodTip && articulated.rightRodTipPivotVoxels) {
          const rrt = new THREE.Group();
          rrt.position.set(
            articulated.rightRodTipPivotVoxels[0] * V,
            articulated.rightRodTipPivotVoxels[1] * V,
            articulated.rightRodTipPivotVoxels[2] * V
          );
          addForBounds(rrt, articulated.rightRodTip);
          if (articulated.rightHangingProp && articulated.rightHangingPropPivotVoxels) {
            const rhp = new THREE.Group();
            rhp.position.set(
              articulated.rightHangingPropPivotVoxels[0] * V,
              articulated.rightHangingPropPivotVoxels[1] * V,
              articulated.rightHangingPropPivotVoxels[2] * V
            );
            addForBounds(rhp, articulated.rightHangingProp);
            rrt.add(rhp);
          }
          rwa.add(rrt);
        } else if (articulated.rightHangingProp && articulated.rightHangingPropPivotVoxels) {
          const rhp = new THREE.Group();
          rhp.position.set(
            articulated.rightHangingPropPivotVoxels[0] * V,
            articulated.rightHangingPropPivotVoxels[1] * V,
            articulated.rightHangingPropPivotVoxels[2] * V
          );
          addForBounds(rhp, articulated.rightHangingProp);
          rwa.add(rhp);
        }
        rea.add(rwa);
      }
      ra.add(rea);
      rsh.add(ra);
      tempWaist.add(rsh);
    }

    if (proto.leftWing) {
      const [wwx, wwy, wwz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
      const g = new THREE.Group();
      g.position.set((wwx - wx) * V, (wwy - wy) * V, (wwz - wz) * V);
      addForBounds(g, proto.leftWing);
      tempWaist.add(g);
    }
    if (proto.rightWing) {
      const [wwx, wwy, wwz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
      const g = new THREE.Group();
      g.position.set((-wwx - wx) * V, (wwy - wy) * V, (wwz - wz) * V);
      addForBounds(g, proto.rightWing);
      tempWaist.add(g);
    }
    if (proto.tail) {
      const [tx, ty, tz] = blueprint.tailPos ?? [0, blueprint.legHipY, -3.2];
      const g = new THREE.Group();
      g.position.set(tx * V, (ty - articulated.hipY) * V, tz * V);
      addForBounds(g, proto.tail);
      tempHip.add(g);
    }
    if (proto.aura) {
      const [ax, ay, az] = blueprint.auraPos ?? [0, blueprint.shoulderY, 0];
      const g = new THREE.Group();
      g.position.set((ax - wx) * V, (ay - wy) * V, (az - wz) * V);
      addForBounds(g, proto.aura);
      tempWaist.add(g);
    }
    if (proto.torsoProp && blueprint.torsoProp) {
      const [px, py, pz] = blueprint.torsoProp.pos;
      const g = new THREE.Group();
      g.position.set((px - wx) * V, (py - wy) * V, (pz - wz) * V);
      g.rotation.set(...blueprint.torsoProp.rot);
      addForBounds(g, proto.torsoProp);
      tempWaist.add(g);
    }
  } else {
    addForBounds(tempBody, proto.torso);
    if (proto.leftLeg) {
      const g = new THREE.Group();
      g.position.set(blueprint.legX * V, blueprint.legHipY * V, 0);
      addForBounds(g, proto.leftLeg);
      tempBody.add(g);
    }
    if (proto.rightLeg) {
      const g = new THREE.Group();
      g.position.set(-blueprint.legX * V, blueprint.legHipY * V, 0);
      addForBounds(g, proto.rightLeg);
      tempBody.add(g);
    }
    const hg = new THREE.Group();
    hg.position.set(0, blueprint.headY * V, (blueprint.headZ ?? 0) * V);
    addForBounds(hg, proto.head);
    addForBounds(hg, proto.eyesOpen);
    tempBody.add(hg);

    const la = new THREE.Group();
    la.rotation.order = 'YXZ';
    la.position.set(blueprint.shoulderX * V, blueprint.shoulderY * V, 0);
    if (blueprint.leftArmBaseRot) la.rotation.set(...blueprint.leftArmBaseRot);
    addForBounds(la, proto.leftArm);
    tempBody.add(la);

    const ra = new THREE.Group();
    ra.rotation.order = 'YXZ';
    ra.position.set(-blueprint.shoulderX * V, blueprint.shoulderY * V, 0);
    if (blueprint.rightArmBaseRot) ra.rotation.set(...blueprint.rightArmBaseRot);
    addForBounds(ra, proto.rightArm);
    tempBody.add(ra);

    if (proto.leftWing) {
      const [wx, wy, wz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
      const g = new THREE.Group();
      g.position.set(wx * V, wy * V, wz * V);
      addForBounds(g, proto.leftWing);
      tempBody.add(g);
    }
    if (proto.rightWing) {
      const [wx, wy, wz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
      const g = new THREE.Group();
      g.position.set(-wx * V, wy * V, wz * V);
      addForBounds(g, proto.rightWing);
      tempBody.add(g);
    }
    if (proto.tail) {
      const [tx, ty, tz] = blueprint.tailPos ?? [0, blueprint.legHipY, -3.2];
      const g = new THREE.Group();
      g.position.set(tx * V, ty * V, tz * V);
      addForBounds(g, proto.tail);
      tempBody.add(g);
    }
    if (proto.aura) {
      const [ax, ay, az] = blueprint.auraPos ?? [0, blueprint.shoulderY, 0];
      const g = new THREE.Group();
      g.position.set(ax * V, ay * V, az * V);
      addForBounds(g, proto.aura);
      tempBody.add(g);
    }
    if (proto.torsoProp && blueprint.torsoProp) {
      const [px, py, pz] = blueprint.torsoProp.pos;
      const g = new THREE.Group();
      g.position.set(px * V, py * V, pz * V);
      g.rotation.set(...blueprint.torsoProp.rot);
      addForBounds(g, proto.torsoProp);
      tempBody.add(g);
    }
  }

  tempRoot.updateMatrixWorld(true);
  const measuredBox = new THREE.Box3();
  tempBody.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      measuredBox.expandByObject(obj);
    }
  });
  proto.heightWorldUnits = Math.max(0.5, measuredBox.max.y - measuredBox.min.y);
  proto.localSpanX = Math.max(0.6, measuredBox.max.x - measuredBox.min.x);
  proto.localSpanZ = Math.max(0.6, measuredBox.max.z - measuredBox.min.z);

  const isHoverUnit = definition.rigArchetype === 'hover' || blueprint.hoverBaseY !== undefined;
  proto.restGroundLift = isHoverUnit ? 0 : Math.max(0, -measuredBox.min.y + 0.002);

  if (isHoverUnit || (!proto.leftLeg && !proto.rightLeg)) {
    proto.walkLiftPerStride = 0;
  } else {
    const legAmpVal = blueprint.walkLegAmp ?? (definition.rigArchetype === 'brute' ? 0.48 : 0.62);
    const tilt = blueprint.bodyTiltX ?? 0;
    const legBox = new THREE.Box3();
    for (const lp of [proto.leftLeg, proto.rightLeg]) {
      if (!lp) continue;
      if (lp.pbr?.boundingBox) legBox.union(lp.pbr.boundingBox);
      if (lp.emissive?.boundingBox) legBox.union(lp.emissive.boundingBox);
    }
    if (legBox.isEmpty()) {
      proto.walkLiftPerStride = 0;
    } else {
      const ys = [legBox.min.y, legBox.max.y];
      const zs = [legBox.min.z, legBox.max.z];
      const hipYWorld = blueprint.legHipY * V;
      let maxRequiredSlope = 0;
      for (let i = 1; i <= 20; i++) {
        const s = i / 20;
        const thAbs = s * legAmpVal;
        let minAtStep = Infinity;
        for (const theta of [-thAbs, thAbs]) {
          const cosA = Math.cos(theta);
          const sinA = Math.sin(theta);
          for (const ly of ys) {
            for (const lz of zs) {
              const hy = hipYWorld + ly * cosA + lz * sinA;
              const hz = lz * cosA - ly * sinA;
              const worldY = hy * Math.cos(tilt) - hz * Math.sin(tilt);
              if (worldY < minAtStep) minAtStep = worldY;
            }
          }
        }
        const deficit = -(minAtStep + proto.restGroundLift) + 0.004;
        if (deficit > 0) {
          maxRequiredSlope = Math.max(maxRequiredSlope, deficit / s);
        }
      }
      proto.walkLiftPerStride = maxRequiredSlope;
    }
  }

  unitPrototypeCache.set(definition.id, proto);
  return proto;
}

export function buildArticulatedUnitVisual(
  definition: UnitDefinition,
  blueprint: UnitBlueprint,
  options: CreateUnitModelOptions = {}
): UnitVisual {
  const V = blueprint.voxelScale;
  const faction: UnitFaction = options.faction ?? 'allies';
  const isSystema = faction === 'systema';
  const castShadow = options.castShadow ?? true;
  const heading = options.heading ?? Math.PI / 2;
  const startPos = options.position ?? { x: 0, y: 0, z: 0 };

  const proto = getUnitPrototype(definition, blueprint, faction);
  const pbrMaterial = isSystema
    ? getSharedSystemaPbrMaterial(options.maxAnisotropy)
    : getSharedUnitPbrMaterial(options.maxAnisotropy);

  const baseEmissiveIntensity = (blueprint.emissiveIntensity ?? 1.05) * (isSystema ? 1.18 : 1);
  const hasPulsingEmissive = blueprint.emissiveColor !== undefined;
  const resolvedEmissiveColor = isSystema
    ? remapHexToSystema(blueprint.emissiveColor ?? 0x78e8ff, true)
    : (blueprint.emissiveColor ?? 0x78e8ff);
  const emissiveMaterial = hasPulsingEmissive
    ? createUnitEmissiveMaterial(
        resolvedEmissiveColor,
        baseEmissiveIntensity,
        options.maxAnisotropy,
        isSystema
      )
    : isSystema
      ? getSharedSystemaStaticEmissiveMaterial(options.maxAnisotropy)
      : getSharedStaticEmissiveMaterial(options.maxAnisotropy);

  const group = new THREE.Group();
  group.position.set(startPos.x, startPos.y, startPos.z);
  group.rotation.y = heading;

  const baseRestY = (blueprint.hoverBaseY ?? 0) + proto.restGroundLift;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = baseRestY;
  if (blueprint.bodyTiltX) {
    bodyGroup.rotation.x = blueprint.bodyTiltX;
  }
  group.add(bodyGroup);

  const shadowRadius = blueprint.shadowRadius ?? Math.max(0.8, definition.targetHeight * 0.28);
  const { geometry: shadowGeo, material: shadowMat } = getSharedShadowResources();
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  const shadowScale = shadowRadius * 1.18;
  shadowMesh.scale.set(shadowScale, 1, shadowScale);
  shadowMesh.position.y = 0.025;
  shadowMesh.renderOrder = 2;
  group.add(shadowMesh);

  interface GroundCheckNode {
    mesh: THREE.Mesh;
    chain: THREE.Object3D[];
    box: THREE.Box3;
  }
  const groundCheckNodes: GroundCheckNode[] = [];
  const uprightGroundCheckNodes: GroundCheckNode[] = [];
  const shadowCasterMeshes: THREE.Mesh[] = [];
  let currentCastShadow = castShadow;
  const registerGroundChain = (
    mesh: THREE.Mesh,
    chain: THREE.Object3D[],
    geo: THREE.BufferGeometry,
    uprightCandidate: boolean
  ) => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
      const node = { mesh, chain, box: geo.boundingBox };
      groundCheckNodes.push(node);
      if (uprightCandidate) {
        uprightGroundCheckNodes.push(node);
      }
    }
  };

  const skinnedHipPelvisMeshes: THREE.SkinnedMesh[] = [];
  let hipPelvisSkeleton: THREE.Skeleton | null = null;

  const attachMergedPart = (
    parent: THREE.Object3D,
    part: MergedPartGeometries | null,
    allowShadow = true,
    chainFromBody?: THREE.Object3D[],
    useHipPelvisSkinning = false,
    uprightCandidate = true
  ) => {
    if (!part) return;
    if (part.pbr) {
      const canSkin = useHipPelvisSkinning && Boolean(part.pbr.getAttribute('skinIndex'));
      const mesh = canSkin
        ? new THREE.SkinnedMesh(part.pbr, pbrMaterial)
        : new THREE.Mesh(part.pbr, pbrMaterial);
      mesh.castShadow = currentCastShadow && allowShadow;
      mesh.receiveShadow = false;
      if (allowShadow) {
        shadowCasterMeshes.push(mesh);
      }
      parent.add(mesh);
      if (mesh instanceof THREE.SkinnedMesh) {
        skinnedHipPelvisMeshes.push(mesh);
      }
      if (chainFromBody) {
        registerGroundChain(mesh, [...chainFromBody, mesh], part.pbr, uprightCandidate);
      }
    }
    if (part.emissive) {
      const canSkin = useHipPelvisSkinning && Boolean(part.emissive.getAttribute('skinIndex'));
      const mesh = canSkin
        ? new THREE.SkinnedMesh(part.emissive, emissiveMaterial)
        : new THREE.Mesh(part.emissive, emissiveMaterial);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      parent.add(mesh);
      if (mesh instanceof THREE.SkinnedMesh) {
        skinnedHipPelvisMeshes.push(mesh);
      }
      if (chainFromBody) {
        registerGroundChain(mesh, [...chainFromBody, mesh], part.emissive, uprightCandidate);
      }
    }
  };

  const art = proto.articulated;
  const hasHip = art !== null;
  const hasWaist = art !== null;
  const hipPivot = new THREE.Group();
  hipPivot.rotation.order = 'YXZ';
  const waistPivot = new THREE.Group();
  waistPivot.rotation.order = 'YXZ';
  const hipBone = new THREE.Bone();
  const waistBone = new THREE.Bone();
  const leftLegBone = new THREE.Bone();
  const rightLegBone = new THREE.Bone();
  const hipOffY = art ? art.hipY : 0;
  const hipBaseX = 0.005 * V;
  const hipBaseY = (hipOffY + 0.005) * V;
  const hipBaseZ = 0.003 * V;
  let chestOffX = 0;
  let chestOffY = 0;
  let chestOffZ = 0;
  if (art) {
    hipPivot.position.set(hipBaseX, hipBaseY, hipBaseZ);
    hipPivot.add(hipBone);
    attachMergedPart(hipPivot, art.pelvis, true, [hipPivot], true);
    bodyGroup.add(hipPivot);

    [chestOffX, chestOffY, chestOffZ] = art.waistPivotVoxels;
    waistPivot.position.set(
      (chestOffX + 0.007) * V,
      (chestOffY - hipOffY + 0.011) * V,
      (chestOffZ + 0.013) * V
    );
    waistPivot.add(waistBone);
    attachMergedPart(waistPivot, art.chest, true, [hipPivot, waistPivot], true, false);
    hipPivot.add(waistPivot);
  } else {
    attachMergedPart(bodyGroup, proto.torso, true, [], false, true);
  }

  const hipParent: THREE.Object3D = hasHip ? hipPivot : bodyGroup;
  const hipChain: THREE.Object3D[] = hasHip ? [hipPivot] : [];
  const upperBodyParent: THREE.Object3D = hasWaist ? waistPivot : bodyGroup;
  const upperBodyChain: THREE.Object3D[] = hasWaist ? [hipPivot, waistPivot] : [];

  const hasLeftLeg = proto.leftLeg !== null;
  const hasRightLeg = proto.rightLeg !== null;
  const hasLegs = hasLeftLeg || hasRightLeg;
  const hasLeftKnee = art !== null && hasLeftLeg;
  const hasRightKnee = art !== null && hasRightLeg;
  const hasLeftFoot = art !== null && art.leftFoot !== null && art.leftAnklePivotVoxels !== null;
  const hasRightFoot = art !== null && art.rightFoot !== null && art.rightAnklePivotVoxels !== null;
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const leftKneePivot = new THREE.Group();
  const rightKneePivot = new THREE.Group();
  const leftFootPivot = new THREE.Group();
  const rightFootPivot = new THREE.Group();
  leftLegPivot.rotation.order = 'YXZ';
  rightLegPivot.rotation.order = 'YXZ';
  leftKneePivot.rotation.order = 'YXZ';
  rightKneePivot.rotation.order = 'YXZ';
  leftFootPivot.rotation.order = 'YXZ';
  rightFootPivot.rotation.order = 'YXZ';
  if (hasLeftLeg) {
    leftLegPivot.position.set(
      (blueprint.legX + 0.013) * V,
      (blueprint.legHipY - hipOffY + 0.017) * V,
      0.019 * V
    );
    if (art) {
      leftLegPivot.add(leftLegBone);
      attachMergedPart(leftLegPivot, art.leftThigh, true, [...hipChain, leftLegPivot], true);
      if (art.leftKneePivotVoxels) {
        const [lkx, lky, lkz] = art.leftKneePivotVoxels;
        leftKneePivot.position.set((lkx + 0.029) * V, (lky + 0.031) * V, (lkz + 0.037) * V);
      }
      attachMergedPart(leftKneePivot, art.leftShin, true, [
        ...hipChain,
        leftLegPivot,
        leftKneePivot,
      ]);
      if (hasLeftFoot && art.leftAnklePivotVoxels) {
        const [lax, lay, laz] = art.leftAnklePivotVoxels;
        leftFootPivot.position.set((lax + 0.037) * V, (lay + 0.041) * V, (laz + 0.043) * V);
        attachMergedPart(leftFootPivot, art.leftFoot, false, [
          ...hipChain,
          leftLegPivot,
          leftKneePivot,
          leftFootPivot,
        ]);
        leftKneePivot.add(leftFootPivot);
      }
      leftLegPivot.add(leftKneePivot);
    } else {
      attachMergedPart(leftLegPivot, proto.leftLeg, true, [...hipChain, leftLegPivot]);
    }
    hipParent.add(leftLegPivot);
  }
  if (hasRightLeg) {
    rightLegPivot.position.set(
      (-blueprint.legX - 0.023) * V,
      (blueprint.legHipY - hipOffY + 0.029) * V,
      -0.021 * V
    );
    if (art) {
      rightLegPivot.add(rightLegBone);
      attachMergedPart(rightLegPivot, art.rightThigh, true, [...hipChain, rightLegPivot], true);
      if (art.rightKneePivotVoxels) {
        const [rkx, rky, rkz] = art.rightKneePivotVoxels;
        rightKneePivot.position.set((rkx - 0.031) * V, (rky + 0.041) * V, (rkz - 0.043) * V);
      }
      attachMergedPart(rightKneePivot, art.rightShin, true, [
        ...hipChain,
        rightLegPivot,
        rightKneePivot,
      ]);
      if (hasRightFoot && art.rightAnklePivotVoxels) {
        const [rax, ray, raz] = art.rightAnklePivotVoxels;
        rightFootPivot.position.set((rax - 0.041) * V, (ray + 0.047) * V, (raz - 0.053) * V);
        attachMergedPart(rightFootPivot, art.rightFoot, false, [
          ...hipChain,
          rightLegPivot,
          rightKneePivot,
          rightFootPivot,
        ]);
        rightKneePivot.add(rightFootPivot);
      }
      rightLegPivot.add(rightKneePivot);
    } else {
      attachMergedPart(rightLegPivot, proto.rightLeg, true, [...hipChain, rightLegPivot]);
    }
    hipParent.add(rightLegPivot);
  }

  if (art && skinnedHipPelvisMeshes.length > 0) {
    if (!hasLeftLeg) hipBone.add(leftLegBone);
    if (!hasRightLeg) hipBone.add(rightLegBone);
    group.updateMatrixWorld(true);
    hipPelvisSkeleton = new THREE.Skeleton([hipBone, waistBone, leftLegBone, rightLegBone]);
    hipPelvisSkeleton.calculateInverses();
    for (let i = 0; i < skinnedHipPelvisMeshes.length; i++) {
      const skinned = skinnedHipPelvisMeshes[i];
      skinned.bind(hipPelvisSkeleton, skinned.matrixWorld);
      if (skinned.geometry.boundingBox) {
        skinned.boundingBox = skinned.geometry.boundingBox.clone();
      }
      if (skinned.geometry.boundingSphere) {
        skinned.boundingSphere = skinned.geometry.boundingSphere.clone();
      }
    }
  }

  const hasNeck = art !== null && art.neck !== null && art.neckPivotVoxels !== null;
  const neckPivot = new THREE.Group();
  neckPivot.rotation.order = 'YXZ';
  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';

  const resolvedHeadGeo = art?.headTrimmed ?? proto.head;
  const headChain: THREE.Object3D[] = hasNeck
    ? [...upperBodyChain, neckPivot, headGroup]
    : [...upperBodyChain, headGroup];

  if (hasNeck && art && art.neckPivotVoxels) {
    const [nx, ny, nz] = art.neckPivotVoxels;
    neckPivot.position.set((nx + 0.013) * V, (ny + 0.017) * V, (nz + 0.019) * V);
    attachMergedPart(neckPivot, art.neck, false, [...upperBodyChain, neckPivot], false, false);
    upperBodyParent.add(neckPivot);

    headGroup.position.set(
      (-chestOffX - nx + 0.011) * V,
      (blueprint.headY - chestOffY - ny + 0.013) * V,
      ((blueprint.headZ ?? 0) - chestOffZ - nz + 0.017) * V
    );
    attachMergedPart(headGroup, resolvedHeadGeo, true, headChain, false, false);
    neckPivot.add(headGroup);
  } else {
    headGroup.position.set(
      (0.011 - chestOffX) * V,
      (blueprint.headY + 0.013 - chestOffY) * V,
      ((blueprint.headZ ?? 0) + 0.017 - chestOffZ) * V
    );
    attachMergedPart(headGroup, resolvedHeadGeo, true, headChain, false, false);
    upperBodyParent.add(headGroup);
  }

  const hasHeadAccessory =
    art !== null && art.headAccessory !== null && art.headAccessoryPivotVoxels !== null;
  const headAccessoryPivot = new THREE.Group();
  headAccessoryPivot.rotation.order = 'YXZ';
  const isUpwardPlume = definition.id === 'manggugubat';
  if (hasHeadAccessory && art?.headAccessoryPivotVoxels) {
    const [hx, hy, hz] = art.headAccessoryPivotVoxels;
    headAccessoryPivot.position.set((hx + 0.013) * V, (hy + 0.017) * V, (hz - 0.019) * V);
    attachMergedPart(headAccessoryPivot, art.headAccessory, false, [...headChain, headAccessoryPivot], false, false);
    headGroup.add(headAccessoryPivot);
  }

  const hasChestClothUpper =
    art !== null && art.chestClothUpper !== null && art.chestClothUpperPivotVoxels !== null;
  const hasChestClothLower =
    hasChestClothUpper &&
    art !== null &&
    art.chestClothLower !== null &&
    art.chestClothLowerPivotVoxels !== null;
  const chestClothUpperPivot = new THREE.Group();
  chestClothUpperPivot.rotation.order = 'YXZ';
  const chestClothLowerPivot = new THREE.Group();
  chestClothLowerPivot.rotation.order = 'YXZ';
  const chestClothParentChain: THREE.Object3D[] = [bodyGroup, ...upperBodyChain];
  if (hasChestClothUpper && art?.chestClothUpperPivotVoxels) {
    const [cx, cy, cz] = art.chestClothUpperPivotVoxels;
    chestClothUpperPivot.position.set((cx + 0.011) * V, (cy + 0.019) * V, (cz - 0.013) * V);
    attachMergedPart(chestClothUpperPivot, art.chestClothUpper, false, [
      ...upperBodyChain,
      chestClothUpperPivot,
    ]);
    if (hasChestClothLower && art.chestClothLowerPivotVoxels) {
      const [lx, ly, lz] = art.chestClothLowerPivotVoxels;
      chestClothLowerPivot.position.set((lx - 0.017) * V, (ly - 0.011) * V, (lz - 0.013) * V);
      attachMergedPart(chestClothLowerPivot, art.chestClothLower, false, [
        ...upperBodyChain,
        chestClothUpperPivot,
        chestClothLowerPivot,
      ]);
      chestClothUpperPivot.add(chestClothLowerPivot);
    }
    upperBodyParent.add(chestClothUpperPivot);
  }

  const hasPelvisCloth =
    art !== null && art.pelvisCloth !== null && art.pelvisClothPivotVoxels !== null;
  const pelvisClothPivot = new THREE.Group();
  pelvisClothPivot.rotation.order = 'YXZ';
  const pelvisClothParentChain: THREE.Object3D[] = [bodyGroup, ...hipChain];
  if (hasPelvisCloth && art?.pelvisClothPivotVoxels) {
    const [px, py, pz] = art.pelvisClothPivotVoxels;
    pelvisClothPivot.position.set((px + 0.037) * V, (py - 0.029) * V, (pz + 0.041) * V);
    attachMergedPart(pelvisClothPivot, art.pelvisCloth, false, [...hipChain, pelvisClothPivot]);
    hipParent.add(pelvisClothPivot);
  }

  const hasYokeFront =
    art !== null && art.yokeFrontProp !== null && art.yokeFrontPivotVoxels !== null;
  const hasYokeBack =
    art !== null && art.yokeBackProp !== null && art.yokeBackPivotVoxels !== null;
  const yokeFrontPivot = new THREE.Group();
  const yokeBackPivot = new THREE.Group();
  yokeFrontPivot.rotation.order = 'YXZ';
  yokeBackPivot.rotation.order = 'YXZ';
  const yokeParentChain: THREE.Object3D[] = [bodyGroup, ...upperBodyChain];
  if (hasYokeFront && art?.yokeFrontPivotVoxels) {
    const [fx, fy, fz] = art.yokeFrontPivotVoxels;
    yokeFrontPivot.position.set((fx + 0.013) * V, (fy - 0.017) * V, (fz + 0.023) * V);
    attachMergedPart(yokeFrontPivot, art.yokeFrontProp, true, [...upperBodyChain, yokeFrontPivot]);
    upperBodyParent.add(yokeFrontPivot);
  }
  if (hasYokeBack && art?.yokeBackPivotVoxels) {
    const [bx, by, bz] = art.yokeBackPivotVoxels;
    yokeBackPivot.position.set((bx + 0.017) * V, (by - 0.013) * V, (bz - 0.023) * V);
    attachMergedPart(yokeBackPivot, art.yokeBackProp, true, [...upperBodyChain, yokeBackPivot]);
    upperBodyParent.add(yokeBackPivot);
  }

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.007 * V, 0.005 * V, 0.011 * V);
  attachMergedPart(eyesOpenGroup, proto.eyesOpen, false);
  headGroup.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.007 * V, 0.005 * V, 0.011 * V);
  attachMergedPart(eyesClosedGroup, proto.eyesClosed, false);
  eyesClosedGroup.visible = false;
  headGroup.add(eyesClosedGroup);

  const hasLeftArm = art
    ? art.leftUpperArm !== null
    : proto.leftArm.pbr !== null || proto.leftArm.emissive !== null;
  const hasRightArm = art
    ? art.rightUpperArm !== null
    : proto.rightArm.pbr !== null || proto.rightArm.emissive !== null;
  const hasLeftShoulder = art !== null && hasLeftArm;
  const hasRightShoulder = art !== null && hasRightArm;
  const hasLeftElbow = art !== null && art.leftUpperArm !== null && art.leftForearm !== null;
  const hasRightElbow = art !== null && art.rightUpperArm !== null && art.rightForearm !== null;
  const hasLeftHand = art !== null && art.leftHand !== null && art.leftWristPivotVoxels !== null;
  const hasRightHand = art !== null && art.rightHand !== null && art.rightWristPivotVoxels !== null;
  const hasLeftLantern =
    hasLeftHand && art !== null && art.leftHangingLantern !== null && art.leftLanternPivotVoxels !== null;
  const hasRightRodTip =
    hasRightHand && art !== null && art.rightRodTip !== null && art.rightRodTipPivotVoxels !== null;
  const hasRightHangingProp =
    hasRightHand &&
    art !== null &&
    art.rightHangingProp !== null &&
    art.rightHangingPropPivotVoxels !== null;

  const clavicleX = Math.min(blueprint.shoulderX * 0.4, 3.2);
  const leftShoulderPivot = new THREE.Group();
  const leftArmPivot = new THREE.Group();
  const leftElbowPivot = new THREE.Group();
  const leftHandPivot = new THREE.Group();
  const leftLanternPivot = new THREE.Group();
  leftShoulderPivot.rotation.order = 'YXZ';
  leftArmPivot.rotation.order = 'YXZ';
  leftElbowPivot.rotation.order = 'YXZ';
  leftHandPivot.rotation.order = 'YXZ';
  leftLanternPivot.rotation.order = 'YXZ';
  let leftLanternParentChain: THREE.Object3D[] = [];
  if (hasLeftArm) {
    const leftArmChain: THREE.Object3D[] = hasLeftShoulder
      ? [...upperBodyChain, leftShoulderPivot, leftArmPivot]
      : [...upperBodyChain, leftArmPivot];
    if (hasLeftShoulder) {
      leftShoulderPivot.position.set(
        (clavicleX - chestOffX + 0.017) * V,
        (blueprint.shoulderY - chestOffY + 0.019) * V,
        (-chestOffZ + 0.007) * V
      );
      leftArmPivot.position.set(
        (blueprint.shoulderX - clavicleX + 0.014) * V,
        0.004 * V,
        0.006 * V
      );
      leftShoulderPivot.add(leftArmPivot);
      upperBodyParent.add(leftShoulderPivot);
    } else {
      leftArmPivot.position.set(
        (blueprint.shoulderX + 0.031 - chestOffX) * V,
        (blueprint.shoulderY + 0.023 - chestOffY) * V,
        (0.013 - chestOffZ) * V
      );
      upperBodyParent.add(leftArmPivot);
    }
    if (blueprint.leftArmBaseRot) {
      leftArmPivot.rotation.set(...blueprint.leftArmBaseRot);
    }
    if (art && art.leftUpperArm) {
      attachMergedPart(leftArmPivot, art.leftUpperArm, true, leftArmChain, false, false);
      if (art.leftElbowPivotVoxels) {
        const [lex, ley, lez] = art.leftElbowPivotVoxels;
        leftElbowPivot.position.set((lex + 0.017) * V, (ley + 0.019) * V, (lez + 0.023) * V);
      }
      attachMergedPart(leftElbowPivot, art.leftForearm, true, [...leftArmChain, leftElbowPivot]);
      if (hasLeftHand && art.leftWristPivotVoxels) {
        const [lwx, lwy, lwz] = art.leftWristPivotVoxels;
        leftHandPivot.position.set((lwx + 0.023) * V, (lwy + 0.029) * V, (lwz + 0.031) * V);
        attachMergedPart(leftHandPivot, art.leftHand, false, [
          ...leftArmChain,
          leftElbowPivot,
          leftHandPivot,
        ]);
        if (hasLeftLantern && art.leftLanternPivotVoxels) {
          const [llx, lly, llz] = art.leftLanternPivotVoxels;
          leftLanternPivot.position.set((llx - 0.007) * V, (lly - 0.011) * V, (llz + 0.009) * V);
          leftLanternParentChain = [bodyGroup, ...leftArmChain, leftElbowPivot, leftHandPivot];
          attachMergedPart(leftLanternPivot, art.leftHangingLantern, false, [
            ...leftArmChain,
            leftElbowPivot,
            leftHandPivot,
            leftLanternPivot,
          ]);
          leftHandPivot.add(leftLanternPivot);
        }
        leftElbowPivot.add(leftHandPivot);
      }
      leftArmPivot.add(leftElbowPivot);
    } else {
      attachMergedPart(leftArmPivot, proto.leftArm, true, leftArmChain);
    }
  }

  const rightShoulderPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const rightElbowPivot = new THREE.Group();
  const rightHandPivot = new THREE.Group();
  const rightRodTipPivot = new THREE.Group();
  const rightHangingPropPivot = new THREE.Group();
  rightShoulderPivot.rotation.order = 'YXZ';
  rightArmPivot.rotation.order = 'YXZ';
  rightElbowPivot.rotation.order = 'YXZ';
  rightHandPivot.rotation.order = 'YXZ';
  rightRodTipPivot.rotation.order = 'YXZ';
  rightHangingPropPivot.rotation.order = 'YXZ';
  let rightHangingParentChain: THREE.Object3D[] = [];
  if (hasRightArm) {
    const rightArmChain: THREE.Object3D[] = hasRightShoulder
      ? [...upperBodyChain, rightShoulderPivot, rightArmPivot]
      : [...upperBodyChain, rightArmPivot];
    if (hasRightShoulder) {
      rightShoulderPivot.position.set(
        (-clavicleX - chestOffX - 0.019) * V,
        (blueprint.shoulderY - chestOffY + 0.021) * V,
        (-chestOffZ - 0.009) * V
      );
      rightArmPivot.position.set(
        (-blueprint.shoulderX + clavicleX - 0.018) * V,
        0.008 * V,
        -0.008 * V
      );
      rightShoulderPivot.add(rightArmPivot);
      upperBodyParent.add(rightShoulderPivot);
    } else {
      rightArmPivot.position.set(
        (-blueprint.shoulderX - 0.037 - chestOffX) * V,
        (blueprint.shoulderY + 0.029 - chestOffY) * V,
        (-0.017 - chestOffZ) * V
      );
      upperBodyParent.add(rightArmPivot);
    }
    if (blueprint.rightArmBaseRot) {
      rightArmPivot.rotation.set(...blueprint.rightArmBaseRot);
    }
    if (art && art.rightUpperArm) {
      attachMergedPart(rightArmPivot, art.rightUpperArm, true, rightArmChain, false, false);
      if (art.rightElbowPivotVoxels) {
        const [rex, rey, rez] = art.rightElbowPivotVoxels;
        rightElbowPivot.position.set((rex - 0.019) * V, (rey + 0.029) * V, (rez - 0.031) * V);
      }
      attachMergedPart(rightElbowPivot, art.rightForearm, true, [...rightArmChain, rightElbowPivot]);
      if (hasRightHand && art.rightWristPivotVoxels) {
        const [rwx, rwy, rwz] = art.rightWristPivotVoxels;
        rightHandPivot.position.set((rwx - 0.029) * V, (rwy + 0.037) * V, (rwz - 0.037) * V);
        attachMergedPart(rightHandPivot, art.rightHand, false, [
          ...rightArmChain,
          rightElbowPivot,
          rightHandPivot,
        ]);
        if (hasRightRodTip && art.rightRodTipPivotVoxels) {
          const [rtx, rty, rtz] = art.rightRodTipPivotVoxels;
          rightRodTipPivot.position.set((rtx - 0.007) * V, (rty + 0.009) * V, (rtz - 0.011) * V);
          attachMergedPart(rightRodTipPivot, art.rightRodTip, false, [
            ...rightArmChain,
            rightElbowPivot,
            rightHandPivot,
            rightRodTipPivot,
          ]);
          if (hasRightHangingProp && art.rightHangingPropPivotVoxels) {
            const [rhx, rhy, rhz] = art.rightHangingPropPivotVoxels;
            rightHangingPropPivot.position.set((rhx + 0.005) * V, (rhy - 0.009) * V, (rhz + 0.007) * V);
            rightHangingParentChain = [
              bodyGroup,
              ...rightArmChain,
              rightElbowPivot,
              rightHandPivot,
              rightRodTipPivot,
            ];
            attachMergedPart(rightHangingPropPivot, art.rightHangingProp, false, [
              ...rightArmChain,
              rightElbowPivot,
              rightHandPivot,
              rightRodTipPivot,
              rightHangingPropPivot,
            ]);
            rightRodTipPivot.add(rightHangingPropPivot);
          }
          rightHandPivot.add(rightRodTipPivot);
        } else if (hasRightHangingProp && art.rightHangingPropPivotVoxels) {
          const [rhx, rhy, rhz] = art.rightHangingPropPivotVoxels;
          rightHangingPropPivot.position.set((rhx + 0.005) * V, (rhy - 0.009) * V, (rhz + 0.007) * V);
          rightHangingParentChain = [
            bodyGroup,
            ...rightArmChain,
            rightElbowPivot,
            rightHandPivot,
          ];
          attachMergedPart(rightHangingPropPivot, art.rightHangingProp, false, [
            ...rightArmChain,
            rightElbowPivot,
            rightHandPivot,
            rightHangingPropPivot,
          ]);
          rightHandPivot.add(rightHangingPropPivot);
        }
        rightElbowPivot.add(rightHandPivot);
      }
      rightArmPivot.add(rightElbowPivot);
    } else {
      attachMergedPart(rightArmPivot, proto.rightArm, true, rightArmChain);
    }
  }

  const hasWings = proto.leftWing !== null || proto.rightWing !== null;
  const leftWingPivot = new THREE.Group();
  const rightWingPivot = new THREE.Group();
  if (proto.leftWing) {
    const [wx, wy, wz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
    leftWingPivot.position.set(
      (wx + 0.041 - chestOffX) * V,
      (wy + 0.037 - chestOffY) * V,
      (wz - 0.029 - chestOffZ) * V
    );
    attachMergedPart(leftWingPivot, proto.leftWing, true, [...upperBodyChain, leftWingPivot], false, false);
    upperBodyParent.add(leftWingPivot);
  }
  if (proto.rightWing) {
    const [wx, wy, wz] = blueprint.wingPos ?? [4.0, blueprint.shoulderY, -2.6];
    rightWingPivot.position.set(
      (-wx - 0.043 - chestOffX) * V,
      (wy + 0.041 - chestOffY) * V,
      (wz - 0.031 - chestOffZ) * V
    );
    attachMergedPart(rightWingPivot, proto.rightWing, true, [...upperBodyChain, rightWingPivot], false, false);
    upperBodyParent.add(rightWingPivot);
  }

  const hasTail = proto.tail !== null;
  const tailPivot = new THREE.Group();
  if (proto.tail) {
    const [tx, ty, tz] = blueprint.tailPos ?? [0, blueprint.legHipY, -3.2];
    tailPivot.position.set((tx + 0.019) * V, (ty - hipOffY + 0.031) * V, (tz - 0.037) * V);
    attachMergedPart(tailPivot, proto.tail, false, [...hipChain, tailPivot]);
    hipParent.add(tailPivot);
  }

  interface AuraIslandRuntime {
    group: THREE.Group;
    basePos: [number, number, number];
    isEmissive: boolean;
    isFlatRibbon: boolean;
  }
  const hasAura = proto.aura !== null;
  const auraPivot = new THREE.Group();
  const auraIslandRuntimes: AuraIslandRuntime[] = [];
  const baseAuraY = ((blueprint.auraPos?.[1] ?? blueprint.shoulderY) + 0.053 - chestOffY) * V;
  if (proto.aura) {
    const [ax, , az] = blueprint.auraPos ?? [0, blueprint.shoulderY, 0];
    auraPivot.position.set((ax + 0.047 - chestOffX) * V, baseAuraY, (az + 0.043 - chestOffZ) * V);
    if (proto.auraIslands.length > 0) {
      for (const island of proto.auraIslands) {
        const g = new THREE.Group();
        const bx = island.centerVoxels[0] * V;
        const by = island.centerVoxels[1] * V;
        const bz = island.centerVoxels[2] * V;
        g.position.set(bx, by, bz);
        attachMergedPart(g, island.parts, false);
        auraPivot.add(g);
        auraIslandRuntimes.push({
          group: g,
          basePos: [bx, by, bz],
          isEmissive: island.isEmissive,
          isFlatRibbon: island.isFlatRibbon,
        });
      }
    } else {
      attachMergedPart(auraPivot, proto.aura, false);
    }
    upperBodyParent.add(auraPivot);
  }

  interface AnimatedPropRuntime {
    kind: UnitAnimatedPropKind;
    root: THREE.Group;
    core: THREE.Group | null;
    mantle: THREE.Group | null;
    ring: THREE.Group | null;
    innerRing: THREE.Group | null;
    sparks: THREE.Group[];
    puffs: THREE.Group[];
    phaseOffset: number;
  }
  const animatedPropRuntimes: AnimatedPropRuntime[] = [];
  if (blueprint.animatedProps && blueprint.animatedProps.length > 0) {
    for (let pIdx = 0; pIdx < blueprint.animatedProps.length; pIdx++) {
      const spec = blueprint.animatedProps[pIdx];
      const propProto = getAnimatedPropPrototype(spec, V, faction);
      const root = new THREE.Group();
      root.scale.setScalar(spec.scale ?? 1.0);
      const [lx, ly, lz] = spec.localVoxels;
      let parentObj: THREE.Object3D = upperBodyParent;
      let ox = lx - chestOffX;
      let oy = ly - chestOffY;
      let oz = lz - chestOffZ;

      if (spec.attach === 'leftHand') {
        if (
          spec.kind === 'lanternFlame' &&
          hasLeftLantern &&
          art?.leftElbowPivotVoxels &&
          art.leftWristPivotVoxels &&
          art.leftLanternPivotVoxels
        ) {
          parentObj = leftLanternPivot;
          ox =
            lx -
            art.leftElbowPivotVoxels[0] -
            art.leftWristPivotVoxels[0] -
            art.leftLanternPivotVoxels[0];
          oy =
            ly -
            art.leftElbowPivotVoxels[1] -
            art.leftWristPivotVoxels[1] -
            art.leftLanternPivotVoxels[1];
          oz =
            lz -
            art.leftElbowPivotVoxels[2] -
            art.leftWristPivotVoxels[2] -
            art.leftLanternPivotVoxels[2];
        } else if (hasLeftHand && art?.leftElbowPivotVoxels && art.leftWristPivotVoxels) {
          parentObj = leftHandPivot;
          ox = lx - art.leftElbowPivotVoxels[0] - art.leftWristPivotVoxels[0];
          oy = ly - art.leftElbowPivotVoxels[1] - art.leftWristPivotVoxels[1];
          oz = lz - art.leftElbowPivotVoxels[2] - art.leftWristPivotVoxels[2];
        } else if (hasLeftElbow && art?.leftElbowPivotVoxels) {
          parentObj = leftElbowPivot;
          ox = lx - art.leftElbowPivotVoxels[0];
          oy = ly - art.leftElbowPivotVoxels[1];
          oz = lz - art.leftElbowPivotVoxels[2];
        } else {
          parentObj = leftArmPivot;
          ox = lx;
          oy = ly;
          oz = lz;
        }
      } else if (spec.attach === 'rightHand') {
        if (hasRightHand && art?.rightElbowPivotVoxels && art.rightWristPivotVoxels) {
          parentObj = rightHandPivot;
          ox = lx - art.rightElbowPivotVoxels[0] - art.rightWristPivotVoxels[0];
          oy = ly - art.rightElbowPivotVoxels[1] - art.rightWristPivotVoxels[1];
          oz = lz - art.rightElbowPivotVoxels[2] - art.rightWristPivotVoxels[2];
        } else if (hasRightElbow && art?.rightElbowPivotVoxels) {
          parentObj = rightElbowPivot;
          ox = lx - art.rightElbowPivotVoxels[0];
          oy = ly - art.rightElbowPivotVoxels[1];
          oz = lz - art.rightElbowPivotVoxels[2];
        } else {
          parentObj = rightArmPivot;
          ox = lx;
          oy = ly;
          oz = lz;
        }
      } else if (spec.attach === 'head') {
        parentObj = headGroup;
        ox = lx;
        oy = ly;
        oz = lz;
      }

      root.position.set(ox * V, oy * V, oz * V);
      parentObj.add(root);

      const makeChild = (parts: MergedPartGeometries | null): THREE.Group | null => {
        if (!parts) return null;
        const g = new THREE.Group();
        attachMergedPart(g, parts, false);
        root.add(g);
        return g;
      };

      const core = makeChild(propProto.core);
      const mantle = makeChild(propProto.mantle);
      const ring = makeChild(propProto.ring);
      const innerRing = makeChild(propProto.innerRing);
      const sparks = propProto.sparks.map((sp) => {
        const g = new THREE.Group();
        attachMergedPart(g, sp, false);
        root.add(g);
        return g;
      });
      const puffs = propProto.puffs.map((pf) => {
        const g = new THREE.Group();
        attachMergedPart(g, pf, false);
        root.add(g);
        return g;
      });

      animatedPropRuntimes.push({
        kind: spec.kind,
        root,
        core,
        mantle,
        ring,
        innerRing,
        sparks,
        puffs,
        phaseOffset: pIdx * 1.37,
      });
    }
  }

  if (proto.torsoProp && blueprint.torsoProp) {
    const propGroup = new THREE.Group();
    const [px, py, pz] = blueprint.torsoProp.pos;
    propGroup.position.set(
      (px + 0.029 - chestOffX) * V,
      (py + 0.019 - chestOffY) * V,
      (pz + 0.027 - chestOffZ) * V
    );
    propGroup.rotation.set(...blueprint.torsoProp.rot);
    attachMergedPart(propGroup, proto.torsoProp, true, [...upperBodyChain, propGroup], false, false);
    upperBodyParent.add(propGroup);
  }

  const heightWorldUnits = proto.heightWorldUnits;
  const absCos = Math.abs(Math.cos(heading));
  const absSin = Math.abs(Math.sin(heading));
  const widthX = Math.max(1.8, proto.localSpanX * absCos + proto.localSpanZ * absSin + 1.2);
  const depthZ = Math.max(1.8, proto.localSpanX * absSin + proto.localSpanZ * absCos + 1.2);

  const { geometry: hitGeo, material: hitMat } = getSharedHitResources();
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.scale.set(widthX, heightWorldUnits + 0.8, depthZ);
  hitMesh.position.set(0, heightWorldUnits * 0.5, 0);
  group.add(hitMesh);

  const { arcGeo, burstGeo } = getSharedAttackVfxGeometries();
  const attackVfxMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const attackVfxGroup = new THREE.Group();
  const attackVfxArc = new THREE.Mesh(arcGeo, attackVfxMat);
  const attackVfxBurst = new THREE.Mesh(burstGeo, attackVfxMat);
  attackVfxArc.castShadow = false;
  attackVfxArc.receiveShadow = false;
  attackVfxBurst.castShadow = false;
  attackVfxBurst.receiveShadow = false;
  attackVfxArc.visible = false;
  attackVfxBurst.visible = false;
  attackVfxGroup.position.set(0, Math.max(0.72, heightWorldUnits * 0.56), 0);
  attackVfxGroup.add(attackVfxArc, attackVfxBurst);
  attackVfxGroup.visible = false;
  group.add(attackVfxGroup);

  let forceEyesClosed = false;
  let nextBlinkAt = 2.4 + ((definition.id.length * 0.37) % 1.8);
  let blinkUntil = 0;
  let walkPhase = 0;
  let animState: UnitAnimationState = 'idle';
  let stateTime = 0;

  const articulatedConfig = isArticulatedUnitId(definition.id)
    ? ARTICULATED_ANIM_CONFIGS[definition.id]
    : null;
  const isArticulated = articulatedConfig !== null;
  const isHover = definition.rigArchetype === 'hover';
  const legAmp = blueprint.walkLegAmp ?? (definition.rigArchetype === 'brute' ? 0.48 : 0.62);
  const bounceAmp = Math.max(
    definition.rigArchetype === 'brute' ? 0.14 : 0.09,
    proto.walkLiftPerStride
  );
  const baseHoverY = blueprint.hoverBaseY ?? 0;
  const baseLeftArmRot: readonly [number, number, number] = blueprint.leftArmBaseRot ?? [0, 0, 0];
  const baseRightArmRot: readonly [number, number, number] = blueprint.rightArmBaseRot ?? [0, 0, 0];
  const baseLeftArmX = baseLeftArmRot[0];
  const baseRightArmX = baseRightArmRot[0];
  const baseBodyTiltX = blueprint.bodyTiltX ?? 0;
  const strideSpeed = articulatedConfig ? articulatedConfig.strideSpeed : (blueprint.strideSpeed ?? 8.0);
  const armSwingScale = blueprint.armSwingScale ?? 1;
  const strumAmp = blueprint.rightArmStrumAmp ?? 0;

  const poseBuf = createEmptyUnitPose();
  const windProj = { lat: 0, fwd: 0 };
  let detailLevel: UnitLodLevel = 'high';
  let lodAccumulator = 0;
  let propLodAccumulator = 0;
  let lastFullPoseApplied = false;
  let hadRenderedPose = false;
  let poseBlendRemaining = 0;
  let poseBlendRate = 16;
  let settledDefeatFloorY: number | null = null;
  let lastUprightFloorY = baseRestY;
  let cachedUprightMinRelY: number | null = null;
  let uSig0 = NaN;
  let uSig1 = 0;
  let uSig2 = 0;
  let uSig3 = 0;
  let uSig4 = 0;
  let uSig5 = 0;
  let uSig6 = 0;
  let uSig7 = 0;
  let uSig8 = 0;
  let uSig9 = 0;
  let uSig10 = 0;
  let uSig11 = 0;

  const computeBodyFloorClampY = (desiredY: number, isUprightPose: boolean): number => {
    const nodes =
      isUprightPose && uprightGroundCheckNodes.length > 0
        ? uprightGroundCheckNodes
        : groundCheckNodes;
    if (nodes.length === 0) return desiredY;

    const canUseUprightCache =
      isUprightPose &&
      !hasChestClothUpper &&
      !hasChestClothLower &&
      !hasPelvisCloth &&
      !hasYokeFront &&
      !hasYokeBack &&
      !hasLeftLantern &&
      !hasRightRodTip &&
      !hasRightHangingProp &&
      !hasTail;

    if (canUseUprightCache) {
      const s0 = bodyGroup.rotation.x;
      const s1 = bodyGroup.rotation.z;
      const s2 = hipPivot.position.y;
      const s3 = hipPivot.rotation.x;
      const s4 = hipPivot.rotation.z;
      const s5 = leftLegPivot.rotation.x;
      const s6 = leftLegPivot.rotation.z;
      const s7 = rightLegPivot.rotation.x;
      const s8 = rightLegPivot.rotation.z;
      const s9 = leftKneePivot.rotation.x;
      const s10 = rightKneePivot.rotation.x;
      const s11 = leftFootPivot.rotation.x + rightFootPivot.rotation.x * 0.137;
      if (
        cachedUprightMinRelY !== null &&
        Math.abs(s0 - uSig0) < 1e-6 &&
        Math.abs(s1 - uSig1) < 1e-6 &&
        Math.abs(s2 - uSig2) < 1e-6 &&
        Math.abs(s3 - uSig3) < 1e-6 &&
        Math.abs(s4 - uSig4) < 1e-6 &&
        Math.abs(s5 - uSig5) < 1e-6 &&
        Math.abs(s6 - uSig6) < 1e-6 &&
        Math.abs(s7 - uSig7) < 1e-6 &&
        Math.abs(s8 - uSig8) < 1e-6 &&
        Math.abs(s9 - uSig9) < 1e-6 &&
        Math.abs(s10 - uSig10) < 1e-6 &&
        Math.abs(s11 - uSig11) < 1e-6
      ) {
        return Math.max(desiredY, -cachedUprightMinRelY + 0.002);
      }
      uSig0 = s0;
      uSig1 = s1;
      uSig2 = s2;
      uSig3 = s3;
      uSig4 = s4;
      uSig5 = s5;
      uSig6 = s6;
      uSig7 = s7;
      uSig8 = s8;
      uSig9 = s9;
      uSig10 = s10;
      uSig11 = s11;
    } else {
      cachedUprightMinRelY = null;
    }

    bodyGroup.position.y = 0;
    bodyGroup.updateMatrix();
    if (hasHip) hipPivot.updateMatrix();
    if (hasWaist && !isUprightPose) waistPivot.updateMatrix();
    if (hasNeck && !isUprightPose) neckPivot.updateMatrix();
    if (!isUprightPose) headGroup.updateMatrix();
    if (hasLeftShoulder) leftShoulderPivot.updateMatrix();
    if (hasRightShoulder) rightShoulderPivot.updateMatrix();
    if (hasLeftArm) leftArmPivot.updateMatrix();
    if (hasRightArm) rightArmPivot.updateMatrix();
    if (hasLeftElbow) leftElbowPivot.updateMatrix();
    if (hasRightElbow) rightElbowPivot.updateMatrix();
    if (hasLeftHand) leftHandPivot.updateMatrix();
    if (hasLeftLantern) leftLanternPivot.updateMatrix();
    if (hasRightHand) rightHandPivot.updateMatrix();
    if (hasRightRodTip) rightRodTipPivot.updateMatrix();
    if (hasRightHangingProp) rightHangingPropPivot.updateMatrix();
    if (hasLeftLeg) leftLegPivot.updateMatrix();
    if (hasRightLeg) rightLegPivot.updateMatrix();
    if (hasLeftKnee) leftKneePivot.updateMatrix();
    if (hasRightKnee) rightKneePivot.updateMatrix();
    if (hasLeftFoot) leftFootPivot.updateMatrix();
    if (hasRightFoot) rightFootPivot.updateMatrix();
    if (hasHeadAccessory && !isUprightPose) headAccessoryPivot.updateMatrix();
    if (hasChestClothUpper) {
      if (isUprightPose && hasWaist) waistPivot.updateMatrix();
      chestClothUpperPivot.updateMatrix();
    }
    if (hasChestClothLower) chestClothLowerPivot.updateMatrix();
    if (hasPelvisCloth) pelvisClothPivot.updateMatrix();
    if (hasYokeFront) {
      if (isUprightPose && hasWaist) waistPivot.updateMatrix();
      yokeFrontPivot.updateMatrix();
    }
    if (hasYokeBack) {
      if (isUprightPose && hasWaist) waistPivot.updateMatrix();
      yokeBackPivot.updateMatrix();
    }
    if (hasWings && !isUprightPose) {
      leftWingPivot.updateMatrix();
      rightWingPivot.updateMatrix();
    }
    if (hasTail) tailPivot.updateMatrix();

    let minRelY = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      _partWorldMat.copy(bodyGroup.matrix);
      for (let j = 0; j < node.chain.length; j++) {
        _partWorldMat.multiply(node.chain[j].matrix);
      }
      _poseGroundBox.copy(node.box).applyMatrix4(_partWorldMat);
      if (_poseGroundBox.min.y < minRelY) {
        minRelY = _poseGroundBox.min.y;
      }
    }
    if (!Number.isFinite(minRelY)) return desiredY;
    if (canUseUprightCache) {
      cachedUprightMinRelY = minRelY;
    }
    return Math.max(desiredY, -minRelY + 0.002);
  };

  const animateAuraAndProps = (elapsed: number, emissiveScale: number, isDefeat: boolean) => {
    if (hasAura) {
      const auraBobAmp = isDefeat ? 0.03 : 0.12;
      const auraSpinRate = isDefeat ? 0.35 : 1.4;
      auraPivot.rotation.y = elapsed * auraSpinRate;
      auraPivot.position.y = baseAuraY + Math.sin(elapsed * 3.0) * auraBobAmp;
      const auraScale = emissiveScale < 0.99 ? Math.max(0.42, emissiveScale) : 1;
      auraPivot.scale.setScalar(auraScale);

      for (let i = 0; i < auraIslandRuntimes.length; i++) {
        const isl = auraIslandRuntimes[i];
        const [bx, by, bz] = isl.basePos;
        if (!isl.isEmissive && !isl.isFlatRibbon) {
          // Billowing smoke clouds (e.g. Kapre)
          const cycle = (elapsed * 0.42 + i * 0.47) % 1;
          const fade = Math.sin(cycle * Math.PI);
          isl.group.position.set(
            bx + Math.sin(elapsed * 1.8 + i) * 0.9 * V,
            by + cycle * 6.5 * V,
            bz + Math.cos(elapsed * 1.5 + i) * 0.8 * V
          );
          isl.group.rotation.y = elapsed * 0.9 + i;
          isl.group.scale.setScalar(0.55 + fade * 0.65);
        } else if (isl.isFlatRibbon) {
          isl.group.position.set(bx, by + Math.sin(elapsed * 4.2 + i * Math.PI) * 1.1 * V, bz);
          isl.group.scale.setScalar(0.95 + Math.sin(elapsed * 5.8 + i) * 0.08);
        } else {
          // Floating spirit wisps, beetles, rune motes
          isl.group.position.set(
            bx + Math.cos(elapsed * 2.5 + i * 1.7) * 0.7 * V,
            by + Math.sin(elapsed * (3.6 + i * 0.35) + i * 1.9) * 1.35 * V,
            bz + Math.sin(elapsed * 2.3 + i * 1.3) * 0.7 * V
          );
          isl.group.rotation.y = elapsed * (i % 2 === 0 ? 2.4 : -2.1) + i;
          isl.group.rotation.x = Math.sin(elapsed * 4.0 + i * 1.4) * 0.24;
          isl.group.rotation.z = Math.cos(elapsed * 3.5 + i * 1.1) * 0.2;
          isl.group.scale.setScalar(0.84 + Math.sin(elapsed * 5.4 + i * 1.6) * 0.18);
        }
      }
    }

    const activeScale = isDefeat ? 0.35 : 1.0;
    for (let p = 0; p < animatedPropRuntimes.length; p++) {
      const rt = animatedPropRuntimes[p];
      const t = elapsed + rt.phaseOffset;
      rt.root.scale.setScalar((blueprint.animatedProps?.[p]?.scale ?? 1.0) * activeScale);

      if (rt.kind === 'fireball') {
        if (rt.core) {
          const pulse = 0.88 + Math.sin(t * 14.0) * 0.14 + Math.cos(t * 9.5) * 0.07;
          rt.core.scale.set(pulse, pulse * 1.18, pulse);
          rt.core.rotation.set(Math.sin(t * 5.0) * 0.25, t * 4.4, Math.cos(t * 4.2) * 0.2);
        }
        if (rt.mantle) {
          rt.mantle.rotation.y = -t * 5.8;
          rt.mantle.rotation.x = Math.sin(t * 4.6) * 0.16;
          rt.mantle.scale.set(
            0.94 + Math.sin(t * 10.2) * 0.1,
            0.9 + Math.sin(t * 12.6 + 0.8) * 0.18,
            0.94 + Math.cos(t * 9.4) * 0.1
          );
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const cycle = (t * 1.12 + i / rt.sparks.length + 0.17) % 1;
          const ang = cycle * Math.PI * 3.6 + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (2.4 + (1 - cycle) * 1.7) * V;
          rt.sparks[i].position.set(Math.cos(ang) * rad, (-1.0 + cycle * 8.2) * V, Math.sin(ang) * rad);
          rt.sparks[i].scale.setScalar(0.2 + Math.sin(cycle * Math.PI) * 0.85);
          rt.sparks[i].rotation.y = ang * 1.4;
        }
      } else if (rt.kind === 'spiritOrb') {
        if (rt.core) {
          const pulse = 0.92 + Math.sin(t * 3.6) * 0.12;
          rt.core.scale.set(pulse, 1.05 + Math.sin(t * 3.6 + 0.7) * 0.14, pulse);
          rt.core.position.y = Math.sin(t * 2.8) * 0.45 * V;
          rt.core.rotation.y = t * 1.4;
        }
        if (rt.ring) {
          const bloom = 0.9 + Math.sin(t * 2.6) * 0.12;
          rt.ring.scale.set(bloom, 0.95 + Math.cos(t * 2.6) * 0.08, bloom);
          rt.ring.rotation.set(0.14 + Math.sin(t * 1.4) * 0.12, t * 1.2, Math.cos(t * 1.2) * 0.12);
        }
        if (rt.innerRing) {
          const innerBloom = 0.92 + Math.cos(t * 3.1) * 0.1;
          rt.innerRing.scale.setScalar(innerBloom);
          rt.innerRing.rotation.set(-0.12, -t * 1.9, 0.1);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const ang = t * 2.4 + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (4.6 + Math.sin(t * 3.2 + i) * 0.6) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (1.4 + Math.sin(t * 4.5 + i * 2.1) * 2.1) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.y = -ang + Math.PI * 0.5;
          rt.sparks[i].rotation.z = Math.sin(t * 12.0 + i) * 0.28;
          rt.sparks[i].scale.set(0.85, 0.75 + Math.sin(t * 14.0 + i) * 0.25, 0.85);
        }
      } else if (rt.kind === 'lanternFlame') {
        if (rt.core) {
          const flick = 0.86 + Math.sin(t * 15.0) * 0.14 + Math.sin(t * 23.0) * 0.06;
          rt.core.position.set(0.011 * V, -0.35 * V, 0.013 * V);
          rt.core.scale.set(0.84 + Math.cos(t * 13.0) * 0.07, flick, 0.84 + Math.sin(t * 11.0) * 0.07);
          rt.core.rotation.z = Math.sin(t * 9.0) * 0.08;
        }
        if (rt.mantle) {
          rt.mantle.position.set(0.023 * V, 2.05 * V, 0.019 * V);
          rt.mantle.rotation.y = t * 3.6 + 0.35;
          rt.mantle.rotation.z = Math.sin(t * 12.0) * 0.16;
          rt.mantle.scale.set(0.82, 0.78 + Math.sin(t * 16.5) * 0.18, 0.82);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const cycle = (t * 0.72 + i * 0.5 + 0.19) % 1;
          const ang = t * 2.2 + i * Math.PI + 0.4;
          const rad = (7.1 + i * 0.6) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (-0.6 + cycle * 5.2 + i * 0.37) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].scale.setScalar(0.2 + Math.sin(cycle * Math.PI) * 0.65);
        }
      } else if (rt.kind === 'smokePlume') {
        if (rt.core) {
          const emberPulse = 0.86 + Math.sin(t * 8.5) * 0.18;
          rt.core.scale.setScalar(emberPulse);
        }
        for (let i = 0; i < rt.puffs.length; i++) {
          const cycle = (t * 0.52 + i / rt.puffs.length + 0.13) % 1;
          const fade = Math.sin(cycle * Math.PI);
          rt.puffs[i].position.set(
            Math.sin(cycle * 5.2 + i * 1.7) * 1.5 * V,
            (3.1 + cycle * 9.5) * V,
            Math.cos(cycle * 4.3 + i) * 1.2 * V
          );
          rt.puffs[i].rotation.y = t * 1.4 + i;
          rt.puffs[i].scale.setScalar(0.42 + fade * 0.65);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const cycle = (t * 0.95 + i * 0.5 + 0.21) % 1;
          const ang = cycle * Math.PI * 2.4 + i * 3.1;
          rt.sparks[i].position.set(Math.cos(ang) * 2.4 * V, (1.4 + cycle * 6.5) * V, Math.sin(ang) * 2.4 * V);
          rt.sparks[i].scale.setScalar(0.18 + Math.sin(cycle * Math.PI) * 0.65);
        }
      } else if (rt.kind === 'crystalMotes') {
        if (rt.core) {
          rt.core.rotation.set(Math.sin(t * 1.8) * 0.2, t * 2.4, Math.cos(t * 1.6) * 0.2);
          rt.core.scale.setScalar(0.9 + Math.sin(t * 3.8) * 0.1);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const ang = t * 2.8 + i * ((Math.PI * 2) / rt.sparks.length);
          const isPrism = i % 2 === 0;
          const rad = (isPrism ? 3.2 : 2.3) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (Math.sin(t * 3.2 + i * 1.7) * (isPrism ? 1.5 : 2.2)) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.set(isPrism ? 0.35 : 0, -ang + t * 1.4, isPrism ? 0.28 : 0);
          rt.sparks[i].scale.setScalar(isPrism ? 0.9 : 0.65 + Math.sin(t * 6.2 + i) * 0.25);
        }
      } else if (rt.kind === 'hexSparks') {
        if (rt.ring) {
          rt.ring.rotation.set(0.28 + Math.sin(t * 2.2) * 0.22, t * 2.9, Math.cos(t * 1.9) * 0.22);
          rt.ring.position.y = Math.sin(t * 3.5) * 0.55 * V;
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const isNeedle = i % 2 === 0;
          const ang = -t * 2.4 + i * ((Math.PI * 2) / rt.sparks.length);
          const thrust = isNeedle ? Math.sin(t * 5.2 + i * 1.9) * 0.95 : 0;
          const rad = (3.1 + thrust) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (0.6 + Math.sin(t * 4.0 + i * 1.4) * 1.6) * V,
            Math.sin(ang) * rad
          );
          if (isNeedle) {
            // Point piercing hex needles inward toward center
            rt.sparks[i].rotation.set(Math.PI * 0.5, 0, ang + Math.PI * 0.5);
          } else {
            rt.sparks[i].rotation.y = t * 3.8 + i;
          }
          rt.sparks[i].scale.setScalar(isNeedle ? 0.85 : 0.65 + Math.sin(t * 6.8 + i) * 0.25);
        }
      } else if (rt.kind === 'swarmBeetles') {
        if (rt.core) {
          rt.core.rotation.y = t * 3.5;
          rt.core.scale.setScalar(0.85 + Math.sin(t * 6.0) * 0.15);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const ang = t * (3.6 + (i % 2) * 0.7) + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (2.8 + Math.sin(t * 4.8 + i * 2.3) * 0.95) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (Math.sin(t * 5.5 + i * 1.7) * 2.2) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.y = -ang + Math.PI * 0.5;
          rt.sparks[i].rotation.z = Math.sin(t * 14.0 + i) * 0.25;
          rt.sparks[i].scale.set(0.88, 0.72 + Math.sin(t * 22.0 + i) * 0.28, 0.88);
        }
      } else if (rt.kind === 'waterSparkles') {
        if (rt.ring) {
          rt.ring.rotation.y = t * 4.2;
          rt.ring.rotation.x = Math.sin(t * 2.5) * 0.16;
          rt.ring.scale.set(
            0.94 + Math.sin(t * 4.4) * 0.08,
            0.92 + Math.cos(t * 5.2) * 0.1,
            0.94 + Math.sin(t * 4.4) * 0.08
          );
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const cycle = (t * 0.95 + i / rt.sparks.length + 0.12) % 1;
          const ang = cycle * Math.PI * 4.0 + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (2.3 + cycle * 1.9) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (-1.8 + cycle * 6.0) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.y = ang * 1.2;
          rt.sparks[i].scale.setScalar(0.25 + Math.sin(cycle * Math.PI) * 0.78);
        }
      } else if (rt.kind === 'earthRunes') {
        if (rt.core) {
          rt.core.rotation.set(Math.sin(t * 1.4) * 0.15, Math.sin(t * 1.1) * 0.25, t * 1.3);
          rt.core.position.y = Math.sin(t * 2.6) * 0.45 * V;
          rt.core.scale.setScalar(0.92 + Math.sin(t * 3.4) * 0.1);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const ang = t * 1.9 + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (3.1 + Math.sin(t * 2.3 + i) * 0.55) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (Math.sin(t * 3.1 + i * 2.0) * 1.8) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.y = -ang + Math.PI * 0.5;
          rt.sparks[i].scale.setScalar(0.75 + Math.sin(t * 5.2 + i) * 0.22);
        }
      } else if (rt.kind === 'healingWisps') {
        if (rt.core) {
          rt.core.rotation.y = t * 2.0;
          rt.core.position.y = Math.sin(t * 3.0) * 0.4 * V;
          rt.core.scale.setScalar(0.85 + Math.sin(t * 4.0) * 0.15);
        }
        for (let i = 0; i < rt.sparks.length; i++) {
          const cycle = (t * 0.65 + i / rt.sparks.length) % 1;
          const ang = cycle * Math.PI * 2.6 + i * 2.1;
          const rad = (1.6 + Math.sin(cycle * Math.PI) * 1.2) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (-0.6 + cycle * 4.8) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.y = ang;
          rt.sparks[i].scale.setScalar(0.25 + Math.sin(cycle * Math.PI) * 0.72);
        }
      } else {
        // forestLeaves (orbits wide clear of Tamawo pauldrons)
        for (let i = 0; i < rt.sparks.length; i++) {
          const ang = t * 2.1 + i * ((Math.PI * 2) / rt.sparks.length);
          const rad = (16.5 + Math.sin(t * 2.4 + i) * 1.2) * V;
          rt.sparks[i].position.set(
            Math.cos(ang) * rad,
            (Math.sin(t * 2.9 + i * 1.8) * 3.4) * V,
            Math.sin(ang) * rad
          );
          rt.sparks[i].rotation.set(0.3 * Math.sin(t * 3.0 + i), -ang, 0.25 * Math.cos(t * 2.7 + i));
          rt.sparks[i].scale.setScalar(0.82 + Math.sin(t * 4.5 + i) * 0.18);
        }
      }
    }
  };

  const impulseTracker = new MotionImpulseTracker();
  impulseTracker.reset(startPos.x, startPos.z, heading);
  const windSample: SettlementWindSample = { windX: 0, windZ: 0, gust: 1 };
  const phaseSeed = (definition.id.charCodeAt(0) * 0.73 + definition.id.length * 1.19) % 6.28;

  const leftLanternSpring: Spring2DState | null = hasLeftLantern ? createSpring2DState() : null;
  const rightRodTipSpring: Spring2DState | null = hasRightRodTip ? createSpring2DState() : null;
  const rightHangingSpring: Spring2DState | null = hasRightHangingProp ? createSpring2DState() : null;
  const yokeFrontSpring: Spring2DState | null = hasYokeFront ? createSpring2DState() : null;
  const yokeBackSpring: Spring2DState | null = hasYokeBack ? createSpring2DState() : null;
  const chestClothState: Cloth2SegmentState | null = hasChestClothUpper
    ? createCloth2SegmentState()
    : null;
  const pelvisClothSpring: Spring2DState | null = hasPelvisCloth ? createSpring2DState() : null;
  const headAccessorySpring: Spring2DState | null = hasHeadAccessory ? createSpring2DState() : null;
  const tailSpring: Spring2DState | null = hasTail ? createSpring2DState() : null;

  const updateSecondaryPropRigs = (
    dt: number,
    state: UnitAnimationState,
    sTime: number,
    elapsed: number,
    wPhase: number
  ) => {
    const motion = impulseTracker.update(group.position.x, group.position.z, group.rotation.y, dt);
    sampleSettlementWind(group.position.x, group.position.z, elapsed, phaseSeed, windSample);
    projectWorldVectorToLocalOut(
      windSample.windX,
      windSample.windZ,
      group.rotation.y,
      windProj
    );
    const windLat = windProj.lat;
    const windFwd = windProj.fwd;

    const isWalk = state === 'walk';
    const isAttack = state === 'attack';
    const isDefeat = state === 'defeat';
    const defeatRatio = isDefeat ? Math.min(1, sTime / 0.85) : 0;

    // Velocity/acceleration inertia pushing hanging mass opposite to character motion
    const inertiaFwdX = motion.localFwdVel * 0.032 + motion.forwardAccel * 0.022;
    const inertiaLatZ = -motion.localLatVel * 0.028 - motion.lateralAccel * 0.02 - motion.turnRate * 0.042;
    const bounceDrive = isWalk ? Math.sin(wPhase * 2) * 2.2 : 0;

    if (hasLeftLantern && leftLanternSpring && art) {
      const preset = SECONDARY_SPRING_PRESETS[art.leftHangingPreset ?? 'heavyPendulum'];
      let targetX = windFwd * -0.05 * preset.windScale + inertiaFwdX + Math.sin(elapsed * 1.9 + phaseSeed) * 0.03;
      let targetZ = windLat * 0.05 * preset.windScale + inertiaLatZ + Math.cos(elapsed * 1.5 + phaseSeed) * 0.03;
      let impX = motion.forwardAccel * 0.45 * preset.impulseGain;
      let impZ = -motion.turnRate * 0.55 * preset.turnGain;

      if (isWalk) {
        targetX += Math.sin(wPhase + 0.55) * 0.16;
        targetZ += Math.cos(wPhase + 0.35) * 0.09;
        impX += Math.cos(wPhase * 2) * 1.1;
      } else if (isAttack) {
        const atkDur = articulatedConfig?.attackDuration ?? 0.95;
        const u = (sTime % atkDur) / atkDur;
        const flash = Math.sin(Math.min(1, u / 0.55) * Math.PI);
        targetX += Math.sin(u * Math.PI * 3.0) * 0.2 * flash;
        targetZ += Math.cos(u * Math.PI * 2.5) * 0.14;
        impX += Math.cos(u * Math.PI * 3.0) * 2.4 * flash;
      } else if (isDefeat) {
        targetX *= 1 - defeatRatio * 0.7;
        targetZ *= 1 - defeatRatio * 0.7;
      }

      stepSpring2D(leftLanternSpring, dt, targetX, targetZ, impX, impZ, preset);
      const gravityWeight = isDefeat
        ? Math.max(0.18, art.leftHangingGravityWeight * (1 - defeatRatio * 0.8))
        : art.leftHangingGravityWeight;
      applyGravityPendulumSpringPivot(
        leftLanternPivot,
        leftLanternParentChain,
        leftLanternSpring.angleX,
        leftLanternSpring.angleZ,
        gravityWeight
      );
    }

    if (hasRightRodTip && rightRodTipSpring) {
      const rodPreset = SECONDARY_SPRING_PRESETS.lightPlume;
      let targetX = 0.04 + Math.sin(elapsed * 2.8 - 0.4) * 0.06 - windFwd * 0.05;
      let targetZ = Math.cos(elapsed * 1.8) * 0.04 + windLat * 0.05;
      let impX = motion.forwardAccel * 0.25 + bounceDrive * 0.65;
      let impZ = -motion.turnRate * 0.4;

      if (isAttack) {
        const atkDur = articulatedConfig?.attackDuration ?? 1.05;
        const u = (sTime % atkDur) / atkDur;
        const wind = Math.exp(-Math.pow((u - 0.22) / 0.11, 2));
        const whip = Math.exp(-Math.pow((u - 0.44) / 0.09, 2));
        const hook = Math.exp(-Math.pow((u - 0.72) / 0.12, 2));
        targetX += -wind * 0.3 + whip * 0.38 + hook * 0.3;
        impX += (whip - wind) * 4.0;
        targetZ += Math.sin(u * Math.PI * 4) * 0.06;
      } else if (isWalk) {
        targetX += 0.04 + Math.sin(wPhase * 2 - 0.5) * 0.09;
        targetZ += Math.cos(wPhase - 0.4) * 0.05;
      } else if (isDefeat) {
        targetX = 0.05 * (1 - defeatRatio);
        targetZ = 0;
      }

      stepSpring2D(rightRodTipSpring, dt, targetX, targetZ, impX, impZ, rodPreset);
      rightRodTipPivot.rotation.set(rightRodTipSpring.angleX, 0, rightRodTipSpring.angleZ);
    }

    if (hasRightHangingProp && rightHangingSpring && art) {
      const preset = SECONDARY_SPRING_PRESETS[art.rightHangingPreset ?? 'heavyPendulum'];
      let targetX = windFwd * -0.07 * preset.windScale + inertiaFwdX + Math.sin(elapsed * 2.0 + 0.5) * 0.035;
      let targetZ = windLat * 0.07 * preset.windScale + inertiaLatZ + Math.cos(elapsed * 1.6 + 0.3) * 0.035;
      let impX = motion.forwardAccel * 0.5 * preset.impulseGain + (hasRightRodTip && rightRodTipSpring ? -rightRodTipSpring.velX * 0.35 : 0);
      let impZ = -motion.turnRate * 0.6 * preset.turnGain;

      if (isWalk) {
        targetX += Math.sin(wPhase * 2 + 0.6) * 0.14 + Math.sin(wPhase + 0.4) * 0.1;
        targetZ += Math.cos(wPhase + 0.4) * 0.11;
      } else if (isAttack) {
        const atkDur = articulatedConfig?.attackDuration ?? 1.05;
        const u = (sTime % atkDur) / atkDur;
        targetX +=
          -Math.exp(-Math.pow((u - 0.25) / 0.12, 2)) * 0.25 +
          Math.exp(-Math.pow((u - 0.48) / 0.14, 2)) * 0.42;
        impX += Math.sin(u * Math.PI * 5) * 2.6;
        targetZ += Math.cos(u * Math.PI * 3.5) * 0.14;
      } else if (isDefeat) {
        targetX *= 1 - defeatRatio * 0.72;
        targetZ *= 1 - defeatRatio * 0.72;
      }

      stepSpring2D(rightHangingSpring, dt, targetX, targetZ, impX, impZ, preset);
      const gravityWeight = isDefeat
        ? Math.max(0.15, art.rightHangingGravityWeight * (1 - defeatRatio * 0.85))
        : art.rightHangingGravityWeight;
      applyGravityPendulumSpringPivot(
        rightHangingPropPivot,
        rightHangingParentChain,
        rightHangingSpring.angleX,
        rightHangingSpring.angleZ,
        gravityWeight
      );
    }

    if ((hasYokeFront || hasYokeBack) && (yokeFrontSpring || yokeBackSpring)) {
      const potPreset = SECONDARY_SPRING_PRESETS.heavyPendulum;
      const bounceZ = isWalk ? Math.cos(wPhase * 2) * 0.06 : 0;
      const attackKick = isAttack ? Math.sin(sTime * 8.0) * 0.14 : 0;
      const potTargetX = inertiaFwdX * 0.9 - windFwd * 0.03 + attackKick;
      const potTargetZ = inertiaLatZ * 0.9 + windLat * 0.03 + bounceZ;
      const potGravity = isDefeat ? Math.max(0.25, 0.9 * (1 - defeatRatio * 0.72)) : 0.9;

      if (hasYokeFront && yokeFrontSpring) {
        stepSpring2D(
          yokeFrontSpring,
          dt,
          potTargetX + Math.sin(elapsed * 2.1) * 0.025,
          potTargetZ + Math.cos(elapsed * 1.7) * 0.025,
          motion.forwardAccel * 0.35 + bounceDrive * 0.45,
          -motion.turnRate * 0.5,
          potPreset
        );
        applyGravityPendulumSpringPivot(
          yokeFrontPivot,
          yokeParentChain,
          yokeFrontSpring.angleX,
          yokeFrontSpring.angleZ,
          potGravity
        );
      }
      if (hasYokeBack && yokeBackSpring) {
        stepSpring2D(
          yokeBackSpring,
          dt,
          potTargetX - Math.sin(elapsed * 2.0 + 0.9) * 0.025,
          potTargetZ + Math.cos(elapsed * 1.8 + 0.6) * 0.025,
          motion.forwardAccel * 0.35 - bounceDrive * 0.45,
          -motion.turnRate * 0.55,
          potPreset
        );
        applyGravityPendulumSpringPivot(
          yokeBackPivot,
          yokeParentChain,
          yokeBackSpring.angleX,
          yokeBackSpring.angleZ,
          potGravity
        );
      }
    }

    if (hasChestClothUpper && chestClothState && art) {
      const upPreset = SECONDARY_SPRING_PRESETS[art.chestClothUpperPreset ?? 'flowingCloth'];
      const lowPreset = SECONDARY_SPRING_PRESETS[art.chestClothLowerPreset ?? 'lightPlume'];
      sampleParentTiltForHinge(chestClothParentChain, 0.45, _hingeParentTilt);

      let baseX =
        _hingeParentTilt.x * 0.45 +
        inertiaFwdX * 1.25 +
        (isWalk ? 0.14 + Math.sin(wPhase * 2) * 0.05 : 0.03);
      let baseZ = _hingeParentTilt.z * 0.45 + inertiaLatZ * 0.95;
      let impX = motion.forwardAccel * 0.65 + (isWalk ? Math.cos(wPhase * 2) * 1.4 : 0);
      let impZ = -motion.turnRate * 0.85;

      if (isAttack) {
        const atkDur = articulatedConfig?.attackDuration ?? 0.95;
        const u = (sTime % atkDur) / atkDur;
        const surge = Math.sin(Math.min(1, u / 0.5) * Math.PI);
        baseX += surge * 0.24;
        impX += Math.cos(u * Math.PI * 2) * 3.0;
      } else if (isDefeat) {
        // Deflect back cape smoothly along body angle so hem rests flush above floor
        baseX = -0.18 * defeatRatio;
        baseZ = 0.04 * defeatRatio;
        impX = 0;
        impZ = 0;
      }

      stepCoupledCloth2Segment(
        chestClothState,
        dt,
        baseX,
        baseZ,
        impX,
        impZ,
        windLat * 0.65,
        -windFwd * 0.65,
        elapsed,
        phaseSeed,
        upPreset,
        lowPreset
      );
      chestClothUpperPivot.rotation.set(
        chestClothState.upper.angleX,
        chestClothState.upper.yaw * 0.4,
        chestClothState.upper.angleZ
      );
      if (hasChestClothLower) {
        const lowerScale = isDefeat ? 1 - defeatRatio * 0.65 : 1;
        chestClothLowerPivot.rotation.set(
          chestClothState.lower.angleX * lowerScale,
          chestClothState.lower.yaw * 0.5 * lowerScale,
          chestClothState.lower.angleZ * lowerScale
        );
      }
    }

    if (hasPelvisCloth && pelvisClothSpring && art) {
      const preset = SECONDARY_SPRING_PRESETS[art.pelvisClothPreset ?? 'flowingCloth'];
      sampleParentTiltForHinge(pelvisClothParentChain, 0.35, _hingeParentTilt);
      // Center leg stride kicks waist aprons / bahag flaps forward slightly while wind ripples
      const legKick = isWalk ? Math.abs(Math.sin(wPhase)) * 0.14 : 0;
      let targetX =
        _hingeParentTilt.x * 0.35 -
        legKick +
        inertiaFwdX * 0.75 -
        windFwd * 0.1 * preset.windScale +
        Math.sin(elapsed * 2.6 + phaseSeed) * 0.025;
      let targetZ =
        _hingeParentTilt.z * 0.35 +
        inertiaLatZ * 0.75 +
        windLat * 0.1 * preset.windScale +
        Math.cos(elapsed * 2.1 + phaseSeed) * 0.025;
      let impX = motion.forwardAccel * 0.4 - (isWalk ? Math.cos(wPhase * 2) * 1.1 : 0);
      let impZ = -motion.turnRate * 0.55;
      if (isDefeat) {
        targetX = -0.1 * defeatRatio;
        targetZ = 0;
      }
      stepSpring2D(pelvisClothSpring, dt, targetX, targetZ, impX, impZ, preset);
      pelvisClothPivot.rotation.set(
        pelvisClothSpring.angleX,
        pelvisClothSpring.yaw * 0.25,
        pelvisClothSpring.angleZ
      );
    }

    if (hasHeadAccessory && headAccessorySpring && art) {
      const preset = SECONDARY_SPRING_PRESETS[art.headAccessoryPreset ?? 'lightPlume'];
      const dirSign = isUpwardPlume ? 1 : -1;
      const flutter = Math.sin(elapsed * 5.8 + phaseSeed) * 0.055;
      let targetX =
        dirSign * (-inertiaFwdX * 0.8 + windFwd * 0.14 * preset.windScale + flutter);
      let targetZ =
        inertiaLatZ * (isUpwardPlume ? -0.7 : 0.7) +
        windLat * (isUpwardPlume ? -0.12 : 0.12) * preset.windScale +
        Math.cos(elapsed * 4.5 + phaseSeed) * 0.04;
      let impX = dirSign * (-motion.forwardAccel * 0.45 - (isWalk ? Math.sin(wPhase * 2) * 1.6 : 0));
      let impZ = (isUpwardPlume ? 1 : -1) * motion.turnRate * 0.5;
      if (isAttack) {
        impX += dirSign * Math.cos(sTime * 9.0) * 2.5;
      } else if (isDefeat) {
        targetX *= 1 - defeatRatio * 0.5;
        targetZ *= 1 - defeatRatio * 0.5;
      }
      stepSpring2D(headAccessorySpring, dt, targetX, targetZ, impX, impZ, preset);
      headAccessoryPivot.rotation.set(
        headAccessorySpring.angleX,
        headAccessorySpring.yaw * 0.3,
        headAccessorySpring.angleZ
      );
    }
  };

  updateSecondaryPropRigs(0, 'idle', 0, 0, 0);
  animateAuraAndProps(0, 1, false);

  const setCastShadowFn = (cast: boolean) => {
    if (currentCastShadow === cast) return;
    currentCastShadow = cast;
    for (let i = 0; i < shadowCasterMeshes.length; i++) {
      shadowCasterMeshes[i].castShadow = cast;
    }
  };

  return {
    id: definition.id,
    name: definition.name,
    subtitle: definition.subtitle,
    unitClass: definition.unitClass,
    faction,
    rigArchetype: definition.rigArchetype,
    heightWorldUnits,
    group,
    hitMesh,
    getPosition: (out: THREE.Vector3) => out.copy(group.position),
    getHeading: () => group.rotation.y,
    getAnimationState: () => animState,
    setAnimationState: (nextState: UnitAnimationState, restart = false) => {
      if (animState !== nextState || restart) {
        const prevWasDefeat = animState === 'defeat';
        if (restart || prevWasDefeat) {
          poseBlendRemaining = 0;
          if (restart) hadRenderedPose = false;
        } else if (isArticulated && hadRenderedPose) {
          poseBlendRemaining =
            nextState === 'attack' ? 0.11 : nextState === 'defeat' ? 0.14 : 0.18;
          poseBlendRate =
            nextState === 'attack' ? 24 : nextState === 'defeat' ? 18 : 14;
        }
        animState = nextState;
        stateTime = 0;
        lastFullPoseApplied = false;
        settledDefeatFloorY = null;
      }
    },
    setForceEyesClosed: (closed: boolean) => {
      forceEyesClosed = closed;
      const effectiveClosed = closed || (isArticulated && animState === 'defeat');
      eyesOpenGroup.visible = !effectiveClosed;
      eyesClosedGroup.visible = effectiveClosed;
    },
    setDetailLevel: (level: UnitLodLevel) => {
      if (detailLevel !== level) {
        if (detailLevel === 'culled' && level !== 'culled') {
          lastFullPoseApplied = false;
          hadRenderedPose = false;
          poseBlendRemaining = 0;
        }
        detailLevel = level;
      }
    },
    setCastShadow: setCastShadowFn,
    resetForPool: (resetOpts?: CreateUnitModelOptions) => {
      const pos = resetOpts?.position ?? { x: 0, y: 0, z: 0 };
      const nextHeading = resetOpts?.heading ?? Math.PI / 2;
      group.position.set(pos.x, pos.y, pos.z);
      group.rotation.y = nextHeading;
      group.scale.set(1, 1, 1);
      group.visible = true;
      if (resetOpts?.castShadow !== undefined) {
        setCastShadowFn(resetOpts.castShadow);
      }
      animState = 'idle';
      stateTime = 0;
      walkPhase = 0;
      forceEyesClosed = false;
      detailLevel = 'high';
      lodAccumulator = 0;
      propLodAccumulator = 0;
      lastFullPoseApplied = false;
      hadRenderedPose = false;
      poseBlendRemaining = 0;
      settledDefeatFloorY = null;
      lastUprightFloorY = baseRestY;
      eyesOpenGroup.visible = true;
      eyesClosedGroup.visible = false;
      attackVfxGroup.visible = false;
      attackVfxArc.visible = false;
      attackVfxBurst.visible = false;
      impulseTracker.reset(pos.x, pos.z, nextHeading);
      if (leftLanternSpring) resetSpring2DState(leftLanternSpring);
      if (rightRodTipSpring) resetSpring2DState(rightRodTipSpring);
      if (rightHangingSpring) resetSpring2DState(rightHangingSpring);
      if (yokeFrontSpring) resetSpring2DState(yokeFrontSpring);
      if (yokeBackSpring) resetSpring2DState(yokeBackSpring);
      if (chestClothState) resetCloth2SegmentState(chestClothState);
      if (pelvisClothSpring) resetSpring2DState(pelvisClothSpring);
      if (headAccessorySpring) resetSpring2DState(headAccessorySpring);
      if (tailSpring) resetSpring2DState(tailSpring);
      bodyGroup.position.set(0, baseRestY, 0);
      bodyGroup.rotation.set(baseBodyTiltX, 0, 0);
      if (hasHip) {
        hipPivot.position.set(hipBaseX, hipBaseY, hipBaseZ);
        hipPivot.rotation.set(0, 0, 0);
      }
      if (hasWaist) waistPivot.rotation.set(0, 0, 0);
      if (hasNeck) neckPivot.rotation.set(0, 0, 0);
      headGroup.rotation.set(0, 0, 0);
      if (hasLeftArm) leftArmPivot.rotation.set(...baseLeftArmRot);
      if (hasRightArm) rightArmPivot.rotation.set(...baseRightArmRot);
      updateSecondaryPropRigs(0, 'idle', 0, 0, 0);
      animateAuraAndProps(0, 1, false);
    },
    update: (
      dt: number,
      elapsed: number,
      isMovingOrState?: boolean | UnitAnimationState
    ) => {
      if (typeof isMovingOrState === 'string') {
        if (animState !== isMovingOrState) {
          const prevWasDefeat = animState === 'defeat';
          if (prevWasDefeat) {
            poseBlendRemaining = 0;
          } else if (isArticulated && hadRenderedPose) {
            poseBlendRemaining =
              isMovingOrState === 'attack' ? 0.11 : isMovingOrState === 'defeat' ? 0.14 : 0.18;
            poseBlendRate =
              isMovingOrState === 'attack' ? 24 : isMovingOrState === 'defeat' ? 18 : 14;
          }
          animState = isMovingOrState;
          stateTime = 0;
          lastFullPoseApplied = false;
          settledDefeatFloorY = null;
        }
      } else if (typeof isMovingOrState === 'boolean') {
        const mappedState: UnitAnimationState = isMovingOrState ? 'walk' : 'idle';
        if (animState !== mappedState) {
          const prevWasDefeat = animState === 'defeat';
          if (prevWasDefeat) {
            poseBlendRemaining = 0;
          } else if (isArticulated && hadRenderedPose) {
            poseBlendRemaining = 0.18;
            poseBlendRate = 14;
          }
          animState = mappedState;
          stateTime = 0;
          lastFullPoseApplied = false;
          settledDefeatFloorY = null;
        }
      }

      const safeDt = Math.max(0, dt);
      stateTime += safeDt;

      if (detailLevel === 'culled') {
        if (animState === 'walk') {
          walkPhase += safeDt * strideSpeed;
        }
        lastFullPoseApplied = false;
        hadRenderedPose = false;
        poseBlendRemaining = 0;
        return;
      }

      let stepDt = safeDt;
      if (detailLevel === 'medium') {
        lodAccumulator += safeDt;
        if (lastFullPoseApplied && lodAccumulator < 0.024) {
          if (animState === 'walk') walkPhase += safeDt * strideSpeed;
          return;
        }
        stepDt = Math.min(0.05, Math.max(safeDt, lodAccumulator));
        lodAccumulator = 0;
      } else if (detailLevel === 'low') {
        lodAccumulator += safeDt;
        if (lastFullPoseApplied && lodAccumulator < 0.038) {
          if (animState === 'walk') walkPhase += safeDt * strideSpeed;
          return;
        }
        stepDt = Math.min(0.05, Math.max(safeDt, lodAccumulator));
        lodAccumulator = 0;
      }

      attackVfxGroup.visible = false;
      attackVfxArc.visible = false;
      attackVfxBurst.visible = false;

      if (detailLevel !== 'low' && elapsed >= nextBlinkAt) {
        blinkUntil = elapsed + 0.18;
        nextBlinkAt = elapsed + 2.8 + (Math.sin(elapsed * 13.1) * 0.5 + 0.5) * 2.2;
      }

      if (isArticulated) {
        if (animState === 'walk') {
          walkPhase += (detailLevel === 'high' ? safeDt : safeDt) * strideSpeed;
        }
        const pose = evaluateArticulatedPose(
          {
            id: definition.id as Parameters<typeof evaluateArticulatedPose>[0]['id'],
            state: animState,
            stateTime,
            elapsed,
            walkPhase,
            baseLeftArmRot,
            baseRightArmRot,
            baseBodyTiltX,
            bounceAmp,
            heightWorldUnits,
            loopAttack: true,
          },
          poseBuf
        );

        const shouldCloseEyes =
          forceEyesClosed ||
          pose.forceEyesClosed ||
          (detailLevel !== 'low' && elapsed < blinkUntil);
        if (eyesClosedGroup.visible !== shouldCloseEyes) {
          eyesOpenGroup.visible = !shouldCloseEyes;
          eyesClosedGroup.visible = shouldCloseEyes;
        }

        const blendAlpha =
          poseBlendRemaining > 0 && stepDt > 0
            ? Math.min(1, 1 - Math.exp(-poseBlendRate * stepDt))
            : 1;
        if (poseBlendRemaining > 0 && stepDt > 0) {
          poseBlendRemaining = Math.max(0, poseBlendRemaining - stepDt);
        }

        if (blendAlpha < 0.999) {
          bodyGroup.position.x += (pose.bodyPos.x - bodyGroup.position.x) * blendAlpha;
          bodyGroup.position.z += (pose.bodyPos.z - bodyGroup.position.z) * blendAlpha;
          bodyGroup.rotation.x += (pose.bodyRot.x - bodyGroup.rotation.x) * blendAlpha;
          bodyGroup.rotation.y += (pose.bodyRot.y - bodyGroup.rotation.y) * blendAlpha;
          bodyGroup.rotation.z += (pose.bodyRot.z - bodyGroup.rotation.z) * blendAlpha;
          if (hasHip) {
            const tx = hipBaseX + pose.hipPos.x;
            const ty = hipBaseY + pose.hipPos.y;
            const tz = hipBaseZ + pose.hipPos.z;
            hipPivot.position.set(
              hipPivot.position.x + (tx - hipPivot.position.x) * blendAlpha,
              hipPivot.position.y + (ty - hipPivot.position.y) * blendAlpha,
              hipPivot.position.z + (tz - hipPivot.position.z) * blendAlpha
            );
            hipPivot.rotation.set(
              hipPivot.rotation.x + (pose.hipRot.x - hipPivot.rotation.x) * blendAlpha,
              hipPivot.rotation.y + (pose.hipRot.y - hipPivot.rotation.y) * blendAlpha,
              hipPivot.rotation.z + (pose.hipRot.z - hipPivot.rotation.z) * blendAlpha
            );
          }
          if (hasWaist) {
            waistPivot.rotation.set(
              waistPivot.rotation.x + (pose.waistRot.x - waistPivot.rotation.x) * blendAlpha,
              waistPivot.rotation.y + (pose.waistRot.y - waistPivot.rotation.y) * blendAlpha,
              waistPivot.rotation.z + (pose.waistRot.z - waistPivot.rotation.z) * blendAlpha
            );
          }
          if (hasNeck) {
            neckPivot.rotation.set(
              neckPivot.rotation.x + (pose.neckRot.x - neckPivot.rotation.x) * blendAlpha,
              neckPivot.rotation.y + (pose.neckRot.y - neckPivot.rotation.y) * blendAlpha,
              neckPivot.rotation.z + (pose.neckRot.z - neckPivot.rotation.z) * blendAlpha
            );
          }
          headGroup.rotation.set(
            headGroup.rotation.x + (pose.headRot.x - headGroup.rotation.x) * blendAlpha,
            headGroup.rotation.y + (pose.headRot.y - headGroup.rotation.y) * blendAlpha,
            headGroup.rotation.z + (pose.headRot.z - headGroup.rotation.z) * blendAlpha
          );
          if (hasLeftShoulder) {
            leftShoulderPivot.rotation.set(
              leftShoulderPivot.rotation.x + (pose.leftShoulderRot.x - leftShoulderPivot.rotation.x) * blendAlpha,
              leftShoulderPivot.rotation.y + (pose.leftShoulderRot.y - leftShoulderPivot.rotation.y) * blendAlpha,
              leftShoulderPivot.rotation.z + (pose.leftShoulderRot.z - leftShoulderPivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftArm) {
            leftArmPivot.rotation.set(
              leftArmPivot.rotation.x + (pose.leftArmRot.x - leftArmPivot.rotation.x) * blendAlpha,
              leftArmPivot.rotation.y + (pose.leftArmRot.y - leftArmPivot.rotation.y) * blendAlpha,
              leftArmPivot.rotation.z + (pose.leftArmRot.z - leftArmPivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftElbow) {
            leftElbowPivot.rotation.set(
              leftElbowPivot.rotation.x + (pose.leftElbowRot.x - leftElbowPivot.rotation.x) * blendAlpha,
              leftElbowPivot.rotation.y + (pose.leftElbowRot.y - leftElbowPivot.rotation.y) * blendAlpha,
              leftElbowPivot.rotation.z + (pose.leftElbowRot.z - leftElbowPivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftHand) {
            leftHandPivot.rotation.set(
              leftHandPivot.rotation.x + (pose.leftHandRot.x - leftHandPivot.rotation.x) * blendAlpha,
              leftHandPivot.rotation.y + (pose.leftHandRot.y - leftHandPivot.rotation.y) * blendAlpha,
              leftHandPivot.rotation.z + (pose.leftHandRot.z - leftHandPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightShoulder) {
            rightShoulderPivot.rotation.set(
              rightShoulderPivot.rotation.x + (pose.rightShoulderRot.x - rightShoulderPivot.rotation.x) * blendAlpha,
              rightShoulderPivot.rotation.y + (pose.rightShoulderRot.y - rightShoulderPivot.rotation.y) * blendAlpha,
              rightShoulderPivot.rotation.z + (pose.rightShoulderRot.z - rightShoulderPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightArm) {
            rightArmPivot.rotation.set(
              rightArmPivot.rotation.x + (pose.rightArmRot.x - rightArmPivot.rotation.x) * blendAlpha,
              rightArmPivot.rotation.y + (pose.rightArmRot.y - rightArmPivot.rotation.y) * blendAlpha,
              rightArmPivot.rotation.z + (pose.rightArmRot.z - rightArmPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightElbow) {
            rightElbowPivot.rotation.set(
              rightElbowPivot.rotation.x + (pose.rightElbowRot.x - rightElbowPivot.rotation.x) * blendAlpha,
              rightElbowPivot.rotation.y + (pose.rightElbowRot.y - rightElbowPivot.rotation.y) * blendAlpha,
              rightElbowPivot.rotation.z + (pose.rightElbowRot.z - rightElbowPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightHand) {
            rightHandPivot.rotation.set(
              rightHandPivot.rotation.x + (pose.rightHandRot.x - rightHandPivot.rotation.x) * blendAlpha,
              rightHandPivot.rotation.y + (pose.rightHandRot.y - rightHandPivot.rotation.y) * blendAlpha,
              rightHandPivot.rotation.z + (pose.rightHandRot.z - rightHandPivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftLeg) {
            leftLegPivot.rotation.set(
              leftLegPivot.rotation.x + (pose.leftLegRot.x - leftLegPivot.rotation.x) * blendAlpha,
              leftLegPivot.rotation.y + (pose.leftLegRot.y - leftLegPivot.rotation.y) * blendAlpha,
              leftLegPivot.rotation.z + (pose.leftLegRot.z - leftLegPivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftKnee) {
            leftKneePivot.rotation.set(
              leftKneePivot.rotation.x + (pose.leftKneeRot.x - leftKneePivot.rotation.x) * blendAlpha,
              leftKneePivot.rotation.y + (pose.leftKneeRot.y - leftKneePivot.rotation.y) * blendAlpha,
              leftKneePivot.rotation.z + (pose.leftKneeRot.z - leftKneePivot.rotation.z) * blendAlpha
            );
          }
          if (hasLeftFoot) {
            leftFootPivot.rotation.set(
              leftFootPivot.rotation.x + (pose.leftFootRot.x - leftFootPivot.rotation.x) * blendAlpha,
              leftFootPivot.rotation.y + (pose.leftFootRot.y - leftFootPivot.rotation.y) * blendAlpha,
              leftFootPivot.rotation.z + (pose.leftFootRot.z - leftFootPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightLeg) {
            rightLegPivot.rotation.set(
              rightLegPivot.rotation.x + (pose.rightLegRot.x - rightLegPivot.rotation.x) * blendAlpha,
              rightLegPivot.rotation.y + (pose.rightLegRot.y - rightLegPivot.rotation.y) * blendAlpha,
              rightLegPivot.rotation.z + (pose.rightLegRot.z - rightLegPivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightKnee) {
            rightKneePivot.rotation.set(
              rightKneePivot.rotation.x + (pose.rightKneeRot.x - rightKneePivot.rotation.x) * blendAlpha,
              rightKneePivot.rotation.y + (pose.rightKneeRot.y - rightKneePivot.rotation.y) * blendAlpha,
              rightKneePivot.rotation.z + (pose.rightKneeRot.z - rightKneePivot.rotation.z) * blendAlpha
            );
          }
          if (hasRightFoot) {
            rightFootPivot.rotation.set(
              rightFootPivot.rotation.x + (pose.rightFootRot.x - rightFootPivot.rotation.x) * blendAlpha,
              rightFootPivot.rotation.y + (pose.rightFootRot.y - rightFootPivot.rotation.y) * blendAlpha,
              rightFootPivot.rotation.z + (pose.rightFootRot.z - rightFootPivot.rotation.z) * blendAlpha
            );
          }
          if (hasWings) {
            leftWingPivot.rotation.set(
              leftWingPivot.rotation.x + (pose.leftWingRot.x - leftWingPivot.rotation.x) * blendAlpha,
              leftWingPivot.rotation.y + (pose.leftWingRot.y - leftWingPivot.rotation.y) * blendAlpha,
              leftWingPivot.rotation.z + (pose.leftWingRot.z - leftWingPivot.rotation.z) * blendAlpha
            );
            rightWingPivot.rotation.set(
              rightWingPivot.rotation.x + (pose.rightWingRot.x - rightWingPivot.rotation.x) * blendAlpha,
              rightWingPivot.rotation.y + (pose.rightWingRot.y - rightWingPivot.rotation.y) * blendAlpha,
              rightWingPivot.rotation.z + (pose.rightWingRot.z - rightWingPivot.rotation.z) * blendAlpha
            );
          }
        } else {
          bodyGroup.position.set(pose.bodyPos.x, 0, pose.bodyPos.z);
          bodyGroup.rotation.set(pose.bodyRot.x, pose.bodyRot.y, pose.bodyRot.z);
          if (hasHip) {
            hipPivot.position.set(
              hipBaseX + pose.hipPos.x,
              hipBaseY + pose.hipPos.y,
              hipBaseZ + pose.hipPos.z
            );
            hipPivot.rotation.set(pose.hipRot.x, pose.hipRot.y, pose.hipRot.z);
          }
          if (hasWaist) {
            waistPivot.rotation.set(pose.waistRot.x, pose.waistRot.y, pose.waistRot.z);
          }
          if (hasNeck) {
            neckPivot.rotation.set(pose.neckRot.x, pose.neckRot.y, pose.neckRot.z);
          }
          headGroup.rotation.set(pose.headRot.x, pose.headRot.y, pose.headRot.z);
          if (hasLeftShoulder) {
            leftShoulderPivot.rotation.set(
              pose.leftShoulderRot.x,
              pose.leftShoulderRot.y,
              pose.leftShoulderRot.z
            );
          }
          if (hasLeftArm) {
            leftArmPivot.rotation.set(pose.leftArmRot.x, pose.leftArmRot.y, pose.leftArmRot.z);
          }
          if (hasLeftElbow) {
            leftElbowPivot.rotation.set(
              pose.leftElbowRot.x,
              pose.leftElbowRot.y,
              pose.leftElbowRot.z
            );
          }
          if (hasLeftHand) {
            leftHandPivot.rotation.set(pose.leftHandRot.x, pose.leftHandRot.y, pose.leftHandRot.z);
          }
          if (hasRightShoulder) {
            rightShoulderPivot.rotation.set(
              pose.rightShoulderRot.x,
              pose.rightShoulderRot.y,
              pose.rightShoulderRot.z
            );
          }
          if (hasRightArm) {
            rightArmPivot.rotation.set(pose.rightArmRot.x, pose.rightArmRot.y, pose.rightArmRot.z);
          }
          if (hasRightElbow) {
            rightElbowPivot.rotation.set(
              pose.rightElbowRot.x,
              pose.rightElbowRot.y,
              pose.rightElbowRot.z
            );
          }
          if (hasRightHand) {
            rightHandPivot.rotation.set(
              pose.rightHandRot.x,
              pose.rightHandRot.y,
              pose.rightHandRot.z
            );
          }
          if (hasLeftLeg) {
            leftLegPivot.rotation.set(pose.leftLegRot.x, pose.leftLegRot.y, pose.leftLegRot.z);
          }
          if (hasLeftKnee) {
            leftKneePivot.rotation.set(
              pose.leftKneeRot.x,
              pose.leftKneeRot.y,
              pose.leftKneeRot.z
            );
          }
          if (hasLeftFoot) {
            leftFootPivot.rotation.set(pose.leftFootRot.x, pose.leftFootRot.y, pose.leftFootRot.z);
          }
          if (hasRightLeg) {
            rightLegPivot.rotation.set(pose.rightLegRot.x, pose.rightLegRot.y, pose.rightLegRot.z);
          }
          if (hasRightKnee) {
            rightKneePivot.rotation.set(
              pose.rightKneeRot.x,
              pose.rightKneeRot.y,
              pose.rightKneeRot.z
            );
          }
          if (hasRightFoot) {
            rightFootPivot.rotation.set(
              pose.rightFootRot.x,
              pose.rightFootRot.y,
              pose.rightFootRot.z
            );
          }
          if (hasWings) {
            leftWingPivot.rotation.set(pose.leftWingRot.x, pose.leftWingRot.y, pose.leftWingRot.z);
            rightWingPivot.rotation.set(
              pose.rightWingRot.x,
              pose.rightWingRot.y,
              pose.rightWingRot.z
            );
          }
        }
        if (detailLevel !== 'low') {
          updateSecondaryPropRigs(stepDt, animState, stateTime, elapsed, walkPhase);
          if (hasTail && tailSpring) {
            const motion = impulseTracker.sampleOut;
            const defeatScale = animState === 'defeat' ? 0.15 : 1;
            const tailTargetX =
              animState === 'walk' ? Math.abs(motion.localFwdVel) * 0.018 : 0;
            const tailTargetZ =
              (-motion.turnRate * 0.06 + Math.cos(elapsed * 2.4 + phaseSeed) * 0.035) * defeatScale;
            stepSpring2D(
              tailSpring,
              stepDt,
              tailTargetX * defeatScale,
              tailTargetZ,
              motion.forwardAccel * 0.22 * defeatScale,
              -motion.turnRate * 0.45 * defeatScale,
              SECONDARY_SPRING_PRESETS.mediumLeather
            );
            tailPivot.rotation.set(
              pose.tailRot.x + tailSpring.angleX,
              pose.tailRot.y + tailSpring.yaw,
              pose.tailRot.z + tailSpring.angleZ
            );
          }
        } else if (hasTail) {
          tailPivot.rotation.set(pose.tailRot.x, pose.tailRot.y, pose.tailRot.z);
        }

        const isDefeatState = animState === 'defeat';
        const isUprightPose =
          !isDefeatState &&
          Math.abs(bodyGroup.rotation.x) < 0.32 &&
          Math.abs(bodyGroup.rotation.z) < 0.32;
        if (isDefeatState && settledDefeatFloorY !== null) {
          bodyGroup.position.y = settledDefeatFloorY;
        } else if (detailLevel === 'low' && isUprightPose && lastFullPoseApplied) {
          bodyGroup.position.y = Math.max(baseRestY + pose.bodyPos.y, lastUprightFloorY);
        } else {
          const clampedY = computeBodyFloorClampY(baseRestY + pose.bodyPos.y, isUprightPose);
          bodyGroup.position.y = clampedY;
          if (isUprightPose) {
            lastUprightFloorY = clampedY - pose.bodyPos.y;
          } else if (
            isDefeatState &&
            articulatedConfig &&
            stateTime > articulatedConfig.defeatDuration + 0.45
          ) {
            settledDefeatFloorY = clampedY;
          }
        }

        const fallSpreadX = Math.abs(Math.sin(bodyGroup.rotation.z)) * 0.45;
        const fallSpreadZ = Math.abs(Math.sin(bodyGroup.rotation.x)) * 0.45;
        shadowMesh.position.set(
          bodyGroup.position.x - Math.sin(bodyGroup.rotation.z) * (heightWorldUnits * 0.44),
          0.025,
          bodyGroup.position.z +
            Math.sin(bodyGroup.rotation.x) *
              Math.cos(bodyGroup.rotation.z) *
              (heightWorldUnits * 0.44)
        );
        shadowMesh.scale.set(
          shadowScale * pose.shadowScale * (1 + fallSpreadX),
          1,
          shadowScale * pose.shadowScale * (1 + fallSpreadZ)
        );

        if (detailLevel === 'high') {
          animateAuraAndProps(elapsed, pose.emissiveScale, isDefeatState);
        } else if (detailLevel === 'medium') {
          propLodAccumulator += stepDt;
          if (!lastFullPoseApplied || propLodAccumulator >= 0.04) {
            propLodAccumulator = 0;
            animateAuraAndProps(elapsed, pose.emissiveScale, isDefeatState);
          }
        }
        if (hasPulsingEmissive) {
          emissiveMaterial.emissiveIntensity = Math.max(
            0.08,
            (baseEmissiveIntensity + Math.sin(elapsed * 3.6 + phaseSeed) * 0.16) * pose.emissiveScale
          );
        }
        lastFullPoseApplied = true;
        hadRenderedPose = true;

        const vfxStr = pose.attackVfxStrength ?? 0;
        if (animState === 'attack' && vfxStr > 0.14) {
          const s = Math.max(0.75, heightWorldUnits * 0.24);
          const beat = pose.attackVfxBeat ?? 0;
          const kind = pose.attackVfxKind ?? 'slash';
          const sideSign = pose.attackVfxSide === 'left' ? 1 : pose.attackVfxSide === 'right' ? -1 : 0;
          const sideOffset = sideSign * 0.34 * s;
          attackVfxGroup.visible = true;
          const baseVfxColor = pose.attackVfxColorHex ?? 0xffc864;
          attackVfxMat.color.setHex(
            isSystema ? remapHexToSystema(baseVfxColor, true) : baseVfxColor
          );
          attackVfxMat.opacity = Math.min(0.92, Math.pow(vfxStr, 0.78) * 0.9);

          const hoverLift = Math.max(0, bodyGroup.position.y - baseRestY);
          const baseY =
            (kind === 'slam'
              ? Math.max(0.55, heightWorldUnits * 0.24)
              : kind === 'chord'
                ? Math.max(0.68, heightWorldUnits * 0.44)
                : Math.max(0.72, heightWorldUnits * 0.56)) +
            hoverLift * 0.65;
          const forwardZ =
            kind === 'thrust' || kind === 'chord'
              ? s * (1.28 + beat * 0.38)
              : s * (1.16 + beat * 0.26);
          attackVfxGroup.position.set(sideOffset, baseY, forwardZ);

          if (kind === 'thrust') {
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            attackVfxArc.scale.set(s * 0.58, s * 0.58, s * 0.58);
            attackVfxArc.rotation.set(0.18, 0.22, beat * 1.4 + elapsed * 2.1);
            attackVfxBurst.scale.set(s * 0.52, s * 0.52, s * (1.7 + vfxStr * 0.85));
            attackVfxBurst.rotation.set(0.24, 0.18, elapsed * 5.2);
          } else if (kind === 'slam') {
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            attackVfxArc.scale.set(s * (0.9 + vfxStr * 0.55), s * (0.9 + vfxStr * 0.55), s * 0.8);
            attackVfxArc.rotation.set(Math.PI * 0.44, 0.12, -0.55 + beat * 0.8);
            attackVfxBurst.scale.set(s * (0.95 + vfxStr * 0.4), s * 0.48, s * (0.95 + vfxStr * 0.4));
            attackVfxBurst.rotation.set(0.32, elapsed * 3.8, 0.22);
          } else if (kind === 'chord' || kind === 'wave') {
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            const ringScale = s * (0.72 + Math.min(0.46, beat * 0.23) + vfxStr * 0.28);
            attackVfxArc.scale.set(ringScale, ringScale, ringScale * 0.8);
            attackVfxArc.rotation.set(0.38, 0.26, elapsed * 4.4);
            attackVfxBurst.scale.setScalar(s * (0.62 + vfxStr * 0.42));
            attackVfxBurst.rotation.set(0.45, elapsed * 3.6, 0.28);
          } else if (kind === 'cast' || kind === 'hex') {
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            attackVfxArc.scale.setScalar(s * (0.82 + vfxStr * 0.42));
            attackVfxArc.rotation.set(0.72, 0.24, elapsed * 3.4);
            attackVfxBurst.scale.setScalar(s * (0.68 + vfxStr * 0.46));
            attackVfxBurst.rotation.set(0.42, elapsed * 4.8, 0.31);
          } else if (kind === 'flock' || kind === 'burst') {
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            attackVfxArc.scale.setScalar(s * (0.72 + Math.min(0.42, beat * 0.21) + vfxStr * 0.24));
            attackVfxArc.rotation.set(0.28, -0.35 + beat * 0.5, elapsed * 5.2);
            attackVfxBurst.scale.setScalar(s * (0.82 + vfxStr * 0.48));
            attackVfxBurst.rotation.set(elapsed * 4.2, elapsed * 5.1, 0.35);
          } else {
            // slash
            attackVfxArc.visible = true;
            attackVfxBurst.visible = true;
            attackVfxArc.scale.set(s * (0.95 + vfxStr * 0.38), s * (0.95 + vfxStr * 0.38), s * 0.85);
            attackVfxArc.rotation.set(0.24, 0.18 + beat * 0.36, sideSign * 0.68 - 0.35 + beat * 0.85);
            attackVfxBurst.scale.setScalar(s * (0.58 + vfxStr * 0.36));
            attackVfxBurst.rotation.set(0.34, elapsed * 4.2, 0.24);
          }
        } else {
          attackVfxGroup.visible = false;
          attackVfxArc.visible = false;
          attackVfxBurst.visible = false;
        }
        return;
      }

      const shouldCloseEyes = forceEyesClosed || elapsed < blinkUntil;
      if (eyesClosedGroup.visible !== shouldCloseEyes) {
        eyesOpenGroup.visible = !shouldCloseEyes;
        eyesClosedGroup.visible = shouldCloseEyes;
      }

      const isMoving = animState === 'walk';

      if (isHover) {
        bodyGroup.position.y = baseHoverY + Math.sin(elapsed * 2.6) * 0.24;
        headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.1;
        if (hasWings) {
          const flap = Math.sin(elapsed * 7.2) * 0.42;
          leftWingPivot.rotation.z = flap;
          rightWingPivot.rotation.z = -flap;
        }
        if (armSwingScale !== 0) {
          const armOff = Math.sin(elapsed * 2.2) * 0.14 * armSwingScale;
          leftArmPivot.rotation.x = baseLeftArmX + armOff;
          rightArmPivot.rotation.x = baseRightArmX - armOff;
        }
      } else if (isMoving) {
        walkPhase += safeDt * strideSpeed;
        const stride = Math.sin(walkPhase);
        if (hasLegs) {
          leftLegPivot.rotation.x = stride * legAmp;
          rightLegPivot.rotation.x = -stride * legAmp;
        }
        if (armSwingScale !== 0) {
          const swing = stride * 0.35 * armSwingScale;
          leftArmPivot.rotation.x = baseLeftArmX - swing;
          rightArmPivot.rotation.x =
            baseRightArmX + swing + (strumAmp > 0 ? Math.sin(elapsed * 8.5) * strumAmp : 0);
        } else if (strumAmp > 0) {
          rightArmPivot.rotation.x = baseRightArmX + Math.sin(elapsed * 8.5) * strumAmp;
        }
        headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.08;
        bodyGroup.position.y = baseRestY + Math.abs(stride) * bounceAmp;
      } else {
        const damp = stepDt > 0 ? 1 - Math.exp(-10 * stepDt) : 0;
        if (hasLegs && damp > 0) {
          if (Math.abs(leftLegPivot.rotation.x) > 1e-4) leftLegPivot.rotation.x *= 1 - damp;
          if (Math.abs(rightLegPivot.rotation.x) > 1e-4) rightLegPivot.rotation.x *= 1 - damp;
        }
        if (damp > 0) {
          if (Math.abs(leftArmPivot.rotation.x - baseLeftArmX) > 1e-4) {
            leftArmPivot.rotation.x += (baseLeftArmX - leftArmPivot.rotation.x) * damp;
          }
          const desiredRightArmX =
            baseRightArmX + (strumAmp > 0 ? Math.sin(elapsed * 7.2) * strumAmp : 0);
          if (Math.abs(rightArmPivot.rotation.x - desiredRightArmX) > 1e-4) {
            rightArmPivot.rotation.x += (desiredRightArmX - rightArmPivot.rotation.x) * damp;
          }
        }
        headGroup.rotation.y = Math.sin(elapsed * 2.0) * 0.12;
        const curStrideRatio =
          hasLegs && legAmp > 1e-4 ? Math.abs(leftLegPivot.rotation.x) / legAmp : 0;
        bodyGroup.position.y =
          baseRestY +
          curStrideRatio * proto.walkLiftPerStride +
          (0.5 + 0.5 * Math.sin(elapsed * 2.8)) * 0.03;
      }

      if (detailLevel !== 'low' && hasTail && tailSpring) {
        const motion = impulseTracker.update(group.position.x, group.position.z, group.rotation.y, stepDt);
        const wagY = Math.sin(elapsed * 3.2) * 0.22;
        stepSpring2D(
          tailSpring,
          stepDt,
          motion.localFwdVel * 0.015,
          -motion.turnRate * 0.05,
          motion.forwardAccel * 0.2,
          -motion.turnRate * 0.45,
          SECONDARY_SPRING_PRESETS.mediumLeather,
          wagY
        );
        tailPivot.rotation.set(tailSpring.angleX, tailSpring.yaw, tailSpring.angleZ);
      }
      if (detailLevel !== 'low') {
        animateAuraAndProps(elapsed, 1, animState === 'defeat');
      }
      if (hasPulsingEmissive) {
        emissiveMaterial.emissiveIntensity =
          baseEmissiveIntensity + Math.sin(elapsed * 3.6) * 0.16;
      }
      lastFullPoseApplied = true;
    },
    dispose: () => {
      if (hipPelvisSkeleton) {
        hipPelvisSkeleton.dispose();
      }
      if (hasPulsingEmissive) {
        emissiveMaterial.dispose();
      }
      attackVfxMat.dispose();
    },
  };
}
