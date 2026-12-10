import * as THREE from 'three';
import { fract, getCrayonPastelTextures } from '../crayonTextures';
import { AabbFaceCuller } from '../voxelSpatialCuller';
import type { VoxelSculptGrid } from './voxelGrid';

export const NORMAL_UNIT_HEIGHT = 3.568;
export const MYTHIC_HERO_SCALE_MULTIPLIER = 4;
// 2x finer voxel grid (0.2 world units per grid cell vs 0.4 previously) at the same 4x arena height
export const MYTHIC_VOXEL_SIZE = 0.2;

export type MythicHeroId =
  | 'bakunawa'
  | 'lalahon'
  | 'mayari'
  | 'sidapa'
  | 'minokawa'
  | 'arimaonga'
  | 'sarimanok'
  | 'apolaki'
  | 'lakapati'
  | 'bacobaco';

export interface MythicHeroDefinition {
  id: MythicHeroId;
  name: string;
  title: string;
  accentHex: number;
}

export type MythicAnimationState = 'idle' | 'walk' | 'attack' | 'defeat';

export interface MythicHeroVisual {
  id: MythicHeroId;
  name: string;
  title: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  heightWorldUnits: number;
  voxelCount: number;
  inspectCenterY: number;
  inspectDefaultDistance: number;
  inspectMinDistance: number;
  inspectMaxDistance: number;
  getPosition: (out: THREE.Vector3) => THREE.Vector3;
  getHeading: () => number;
  setForceEyesClosed: (closed: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export type MythicFinish = 'scale' | 'fin' | 'brass' | 'emissive';

export interface MythicVoxelBox {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  finish?: MythicFinish;
}

const _tmpColor = new THREE.Color();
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

export function shadeMythicHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

function computeBoxBounds(boxes: readonly MythicVoxelBox[]): BoxBounds[] {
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

interface CulledQuadRef {
  boxIndex: number;
  face: number;
}

export function mergeMythicVoxelsByFinish(
  boxes: readonly MythicVoxelBox[],
  voxelSize: number
): Record<MythicFinish, THREE.BufferGeometry | null> {
  const result: Record<MythicFinish, THREE.BufferGeometry | null> = {
    scale: null,
    fin: null,
    brass: null,
    emissive: null,
  };

  if (boxes.length === 0) return result;

  const bounds = computeBoxBounds(boxes);
  const culler = new AabbFaceCuller(bounds, { epsOcc: EPS_OCC });
  const buckets: Record<MythicFinish, CulledQuadRef[]> = {
    scale: [],
    fin: [],
    brass: [],
    emissive: [],
  };

  for (let i = 0; i < boxes.length; i++) {
    const fin = boxes[i].finish ?? 'scale';
    const bucket = buckets[fin];
    for (let face = 0; face < 6; face++) {
      if (!culler.isFaceOccluded(i, face)) {
        bucket.push({ boxIndex: i, face });
      }
    }
  }

  (['scale', 'fin', 'brass', 'emissive'] as const).forEach((finish) => {
    const quads = buckets[finish];
    if (quads.length === 0) return;

    const isEmissive = finish === 'emissive';
    const totalVerts = quads.length * 4;
    const totalIndices = quads.length * 6;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices =
      totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
    const uvWorldScale = 0.48;

    let lastBoxIdx = -1;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let boxJitter = 1;
    let offU = 0;
    let offV = 0;

    for (let q = 0; q < quads.length; q++) {
      const { boxIndex, face } = quads[q];
      if (boxIndex !== lastBoxIdx) {
        lastBoxIdx = boxIndex;
        const box = boxes[boxIndex];
        cx = box.x * voxelSize;
        cy = box.y * voxelSize;
        cz = box.z * voxelSize;
        sx = box.sx * voxelSize;
        sy = box.sy * voxelSize;
        sz = box.sz * voxelSize;
        _tmpColor.setHex(box.color);
        boxJitter = isEmissive
          ? 1
          : 0.97 +
            fract(Math.sin((boxIndex + 1) * 31.7 + box.x * 5.1 + box.z * 8.3) * 437.54) * 0.06;
        offU = fract(Math.sin((boxIndex + 1) * 19.13 + box.x * 3.7 + box.y * 5.3) * 437.54) * 0.35;
        offV = fract(Math.cos((boxIndex + 1) * 23.71 + box.z * 4.1 + box.y * 2.9) * 291.17) * 0.35;
      }

      const [nx, ny, nz] = FACE_NORMALS[face];
      const corners = FACE_CORNERS[face];
      const faceTone =
        ny > 0.5 ? 1.06 : ny < -0.5 ? 0.85 : nz > 0.5 ? 1.02 : nz < -0.5 ? 0.93 : 0.96;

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

        const vertGrad = isEmissive ? (ly > 0 ? 1.03 : 0.97) : ly > 0 ? 1.025 : 0.94;
        const shade = Math.min(1.12, faceTone * vertGrad * boxJitter);
        colors[dst] = Math.min(1, _tmpColor.r * shade);
        colors[dst + 1] = Math.min(1, _tmpColor.g * shade);
        colors[dst + 2] = Math.min(1, _tmpColor.b * shade);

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
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    result[finish] = geo;
  });

  return result;
}

export function mergeMythicPbrAndEmissive(
  boxes: readonly MythicVoxelBox[],
  voxelSize: number
): {
  pbr: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
} {
  if (boxes.length === 0) return { pbr: null, emissive: null };

  const bounds = computeBoxBounds(boxes);
  const culler = new AabbFaceCuller(bounds, { epsOcc: EPS_OCC });
  const pbrQuads: CulledQuadRef[] = [];
  const emissiveQuads: CulledQuadRef[] = [];

  for (let i = 0; i < boxes.length; i++) {
    const bucket = (boxes[i].finish ?? 'scale') === 'emissive' ? emissiveQuads : pbrQuads;
    for (let face = 0; face < 6; face++) {
      if (!culler.isFaceOccluded(i, face)) {
        bucket.push({ boxIndex: i, face });
      }
    }
  }

  const buildBucket = (
    quads: CulledQuadRef[],
    isEmissive: boolean
  ): THREE.BufferGeometry | null => {
    if (quads.length === 0) return null;
    const totalVerts = quads.length * 4;
    const totalIndices = quads.length * 6;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const finishes = isEmissive ? null : new Float32Array(totalVerts * 3);
    const indices =
      totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
    const uvWorldScale = 0.48;

    let lastBoxIdx = -1;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let boxJitter = 1;
    let offU = 0;
    let offV = 0;
    let finMetal = 0.14;
    let finRough = 0.62;
    let finAlbedoMix = 0.4;

    for (let q = 0; q < quads.length; q++) {
      const { boxIndex, face } = quads[q];
      if (boxIndex !== lastBoxIdx) {
        lastBoxIdx = boxIndex;
        const box = boxes[boxIndex];
        cx = box.x * voxelSize;
        cy = box.y * voxelSize;
        cz = box.z * voxelSize;
        sx = box.sx * voxelSize;
        sy = box.sy * voxelSize;
        sz = box.sz * voxelSize;
        _tmpColor.setHex(box.color);
        boxJitter = isEmissive
          ? 1
          : 0.97 +
            fract(Math.sin((boxIndex + 1) * 31.7 + box.x * 5.1 + box.z * 8.3) * 437.54) * 0.06;
        offU = fract(Math.sin((boxIndex + 1) * 19.13 + box.x * 3.7 + box.y * 5.3) * 437.54) * 0.35;
        offV = fract(Math.cos((boxIndex + 1) * 23.71 + box.z * 4.1 + box.y * 2.9) * 291.17) * 0.35;
        if (finishes) {
          if (box.finish === 'brass') {
            finMetal = 0.82;
            finRough = 0.24;
            finAlbedoMix = 0.0;
          } else if (box.finish === 'fin') {
            finMetal = 0.06;
            finRough = 0.72;
            finAlbedoMix = 0.34;
          } else {
            finMetal = 0.14;
            finRough = 0.62;
            finAlbedoMix = 0.4;
          }
        }
      }

      const [nx, ny, nz] = FACE_NORMALS[face];
      const corners = FACE_CORNERS[face];
      const faceTone =
        ny > 0.5 ? 1.06 : ny < -0.5 ? 0.85 : nz > 0.5 ? 1.02 : nz < -0.5 ? 0.93 : 0.96;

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

        const vertGrad = isEmissive ? (ly > 0 ? 1.03 : 0.97) : ly > 0 ? 1.025 : 0.94;
        const shade = Math.min(1.12, faceTone * vertGrad * boxJitter);
        colors[dst] = Math.min(1, _tmpColor.r * shade);
        colors[dst + 1] = Math.min(1, _tmpColor.g * shade);
        colors[dst + 2] = Math.min(1, _tmpColor.b * shade);

        if (finishes) {
          finishes[dst] = finMetal;
          finishes[dst + 1] = finRough;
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
  };

  return {
    pbr: buildBucket(pbrQuads, false),
    emissive: buildBucket(emissiveQuads, true),
  };
}

export interface MythicHeadOptions {
  skin: number;
  hair: number;
  lipColor?: number;
  browColor?: number;
  browStyle?: 'fierce' | 'serene' | 'arched';
  facialHair?: 'none' | 'goatee' | 'elderBeard';
  facePaintColor?: number;
  helmEarPlates?: number;
}

/**
 * High-density 2x sculpted deity head (base y = 0 .. 11.4, width ~10.8, depth ~10.2 in V=0.2 units).
 * Includes stepped cranium dome, brow arches, cheekbones, 4-part ears, 5-part nose, sculpted lips,
 * jaw corners, chin highlight, and layered hair.
 */
export function makeMythicSculptedHead(opts: MythicHeadOptions): MythicVoxelBox[] {
  const skin = opts.skin;
  const skinLight = shadeMythicHex(skin, 1.09);
  const skinShade = shadeMythicHex(skin, 0.92);
  const skinWarm = shadeMythicHex(skin, 1.04);
  const hair = opts.hair;
  const hairLight = shadeMythicHex(hair, 1.18);
  const hairDark = shadeMythicHex(hair, 0.78);
  const lipColor = opts.lipColor ?? 0x964642;
  const lipLight = shadeMythicHex(lipColor, 1.16);

  const boxes: MythicVoxelBox[] = [
    // Smooth, youthful cranium & soft tapered lower jaw
    { x: 0, y: 6.4, z: 0, sx: 10.6, sy: 6.6, sz: 9.8, color: skin, finish: 'fin' },
    { x: 0, y: 1.8, z: -0.06, sx: 9.0, sy: 3.4, sz: 9.0, color: skin, finish: 'fin' },
    { x: 0, y: 10.15, z: -0.1, sx: 9.4, sy: 0.9, sz: 8.6, color: skin, finish: 'fin' },
    { x: 0, y: 0.65, z: 4.5, sx: 4.8, sy: 0.9, sz: 0.6, color: skinLight, finish: 'fin' },
    { x: 0, y: -0.04, z: -0.2, sx: 7.4, sy: 0.34, sz: 7.4, color: skinShade, finish: 'fin' },
    // Soft full youthful cheeks (no gaunt hollows or harsh masseter shadows)
    { x: -3.55, y: 3.7, z: 4.78, sx: 2.3, sy: 1.3, sz: 0.46, color: skinLight, finish: 'fin' },
    { x: 3.55, y: 3.7, z: 4.78, sx: 2.3, sy: 1.3, sz: 0.46, color: skinLight, finish: 'fin' },
    { x: -3.45, y: 2.95, z: 4.58, sx: 1.8, sy: 0.75, sz: 0.36, color: skinWarm, finish: 'fin' },
    { x: 3.45, y: 2.95, z: 4.58, sx: 1.8, sy: 0.75, sz: 0.36, color: skinWarm, finish: 'fin' },
    // Smooth brow highlights (no aged glabella frown crease)
    { x: -2.7, y: 7.35, z: 4.94, sx: 2.6, sy: 0.48, sz: 0.26, color: skinLight, finish: 'fin' },
    { x: 2.7, y: 7.35, z: 4.94, sx: 2.6, sy: 0.48, sz: 0.26, color: skinLight, finish: 'fin' },
    // Refined youthful nose (bridge, tip & soft nostrils)
    { x: 0, y: 5.05, z: 5.12, sx: 1.25, sy: 1.7, sz: 0.72, color: skinLight, finish: 'fin' },
    { x: 0, y: 3.85, z: 5.38, sx: 1.65, sy: 0.96, sz: 0.98, color: skin, finish: 'fin' },
    { x: 0, y: 3.96, z: 5.84, sx: 0.94, sy: 0.52, sz: 0.36, color: skinLight, finish: 'fin' },
    { x: -0.92, y: 3.72, z: 5.14, sx: 0.48, sy: 0.56, sz: 0.4, color: skinShade, finish: 'fin' },
    { x: 0.92, y: 3.72, z: 5.14, sx: 0.48, sy: 0.56, sz: 0.4, color: skinShade, finish: 'fin' },
    // Vibrant sculpted lips
    { x: 0, y: 2.15, z: 4.66, sx: 2.7, sy: 0.56, sz: 0.48, color: lipColor, finish: 'fin' },
    { x: 0, y: 2.5, z: 4.74, sx: 2.0, sy: 0.36, sz: 0.44, color: lipLight, finish: 'fin' },
    // 4-part ears (left & right)
    { x: -5.75, y: 4.8, z: -0.2, sx: 1.0, sy: 2.5, sz: 1.6, color: skin, finish: 'fin' },
    { x: -6.1, y: 4.9, z: -0.35, sx: 0.44, sy: 2.1, sz: 0.78, color: skinLight, finish: 'fin' },
    { x: -6.16, y: 4.85, z: -0.1, sx: 0.4, sy: 1.25, sz: 0.85, color: skinShade, finish: 'fin' },
    { x: -5.68, y: 3.35, z: -0.15, sx: 0.78, sy: 0.58, sz: 0.9, color: skinLight, finish: 'fin' },
    { x: 5.75, y: 4.8, z: -0.2, sx: 1.0, sy: 2.5, sz: 1.6, color: skin, finish: 'fin' },
    { x: 6.1, y: 4.9, z: -0.35, sx: 0.44, sy: 2.1, sz: 0.78, color: skinLight, finish: 'fin' },
    { x: 6.16, y: 4.85, z: -0.1, sx: 0.4, sy: 1.25, sz: 0.85, color: skinShade, finish: 'fin' },
    { x: 5.68, y: 3.35, z: -0.15, sx: 0.78, sy: 0.58, sz: 0.9, color: skinLight, finish: 'fin' },
    // Fuller Youthful Hair Cap, Forehead Fringe / Bangs & Temple Side-Locks
    { x: 0, y: 10.6, z: -0.2, sx: 11.6, sy: 1.9, sz: 10.8, color: hair, finish: 'scale' },
    { x: 0, y: 11.75, z: -0.3, sx: 10.0, sy: 0.85, sz: 9.4, color: hairLight, finish: 'scale' },
    { x: -2.9, y: 9.35, z: 4.95, sx: 4.6, sy: 1.45, sz: 0.7, color: hair, finish: 'scale' },
    { x: 2.9, y: 9.35, z: 4.95, sx: 4.6, sy: 1.45, sz: 0.7, color: hairLight, finish: 'scale' },
    { x: -4.95, y: 6.9, z: 4.2, sx: 1.3, sy: 4.2, sz: 1.4, color: hair, finish: 'scale' },
    { x: 4.95, y: 6.9, z: 4.2, sx: 1.3, sy: 4.2, sz: 1.4, color: hair, finish: 'scale' },
    { x: 0, y: 5.4, z: -5.3, sx: 11.2, sy: 9.8, sz: 1.6, color: hairDark, finish: 'scale' },
    { x: -5.45, y: 7.4, z: -2.2, sx: 1.2, sy: 4.6, sz: 5.6, color: hair, finish: 'scale' },
    { x: 5.45, y: 7.4, z: -2.2, sx: 1.2, sy: 4.6, sz: 5.6, color: hair, finish: 'scale' },
  ];

  if (opts.facialHair === 'goatee') {
    boxes.push(
      { x: 0, y: 2.86, z: 4.92, sx: 4.0, sy: 0.62, sz: 0.5, color: hairDark, finish: 'scale' },
      { x: 0, y: 0.72, z: 4.78, sx: 2.0, sy: 1.2, sz: 0.6, color: hair, finish: 'scale' }
    );
  } else if (opts.facialHair === 'elderBeard') {
    boxes.push(
      { x: 0, y: 2.86, z: 4.92, sx: 4.2, sy: 0.68, sz: 0.54, color: hair, finish: 'scale' },
      { x: 0, y: 0.4, z: 4.8, sx: 3.6, sy: 2.4, sz: 0.7, color: hair, finish: 'scale' },
      { x: 0, y: -1.6, z: 4.7, sx: 1.9, sy: 1.8, sz: 0.58, color: hairDark, finish: 'scale' }
    );
  }

  if (opts.facePaintColor !== undefined) {
    boxes.push(
      { x: -3.5, y: 4.5, z: 4.96, sx: 1.8, sy: 0.36, sz: 0.24, color: opts.facePaintColor, finish: 'brass' },
      { x: 3.5, y: 4.5, z: 4.96, sx: 1.8, sy: 0.36, sz: 0.24, color: opts.facePaintColor, finish: 'brass' }
    );
  }

  return boxes;
}

export interface MythicEyesOptions {
  skin: number;
  browColor: number;
  eyeColor: number;
  coreColor: number;
  browStyle?: 'fierce' | 'serene' | 'arched';
  asymmetricLeftScar?: boolean;
  scarBandColor?: number;
}

export function makeMythicSculptedEyes(opts: MythicEyesOptions): {
  open: MythicVoxelBox[];
  closed: MythicVoxelBox[];
} {
  const skinShade = shadeMythicHex(opts.skin, 0.92);
  const lashColor = shadeMythicHex(opts.browColor, 0.78);
  const browLight = shadeMythicHex(opts.browColor, 1.15);
  const eyeY = 5.9;
  const zLid = 4.98;
  const zEye = 5.08;
  const zIris = 5.2;
  const zBrow = 5.32;

  const browYOff = opts.browStyle === 'arched' ? 1.92 : 1.8;
  const buildBrows = (yOff: number): MythicVoxelBox[] => {
    if (opts.browStyle === 'fierce') {
      return [
        { x: -1.9, y: eyeY + yOff - 0.22, z: zBrow + 0.08, sx: 0.96, sy: 0.58, sz: 0.54, color: opts.browColor, finish: 'scale' },
        { x: -2.9, y: eyeY + yOff + 0.02, z: zBrow + 0.04, sx: 0.98, sy: 0.54, sz: 0.54, color: opts.browColor, finish: 'scale' },
        { x: -3.9, y: eyeY + yOff + 0.22, z: zBrow, sx: 0.9, sy: 0.48, sz: 0.54, color: browLight, finish: 'scale' },
        { x: 1.9, y: eyeY + yOff - 0.22, z: zBrow + 0.08, sx: 0.96, sy: 0.58, sz: 0.54, color: opts.browColor, finish: 'scale' },
        { x: 2.9, y: eyeY + yOff + 0.02, z: zBrow + 0.04, sx: 0.98, sy: 0.54, sz: 0.54, color: opts.browColor, finish: 'scale' },
        { x: 3.9, y: eyeY + yOff + 0.22, z: zBrow, sx: 0.9, sy: 0.48, sz: 0.54, color: browLight, finish: 'scale' },
      ];
    }
    return [
      { x: -1.95, y: eyeY + yOff, z: zBrow + 0.06, sx: 0.94, sy: 0.5, sz: 0.5, color: opts.browColor, finish: 'scale' },
      { x: -2.95, y: eyeY + yOff + 0.24, z: zBrow + 0.08, sx: 1.02, sy: 0.54, sz: 0.5, color: opts.browColor, finish: 'scale' },
      { x: -3.9, y: eyeY + yOff - 0.04, z: zBrow, sx: 0.88, sy: 0.44, sz: 0.5, color: browLight, finish: 'scale' },
      { x: 1.95, y: eyeY + yOff, z: zBrow + 0.06, sx: 0.94, sy: 0.5, sz: 0.5, color: opts.browColor, finish: 'scale' },
      { x: 2.95, y: eyeY + yOff + 0.24, z: zBrow + 0.08, sx: 1.02, sy: 0.54, sz: 0.5, color: opts.browColor, finish: 'scale' },
      { x: 3.9, y: eyeY + yOff - 0.04, z: zBrow, sx: 0.88, sy: 0.44, sz: 0.5, color: browLight, finish: 'scale' },
    ];
  };

  const open: MythicVoxelBox[] = [
    ...buildBrows(browYOff),
    // Right eye (+X): brighter, larger youthful eye with crisp upper lash & white catchlight (no dark eye-bags)
    { x: 3.55, y: eyeY, z: zEye, sx: 1.32, sy: 1.66, sz: 0.46, color: 0xfaf7f2, finish: 'emissive' },
    { x: 2.2, y: eyeY - 0.02, z: zIris, sx: 1.58, sy: 1.72, sz: 0.58, color: opts.eyeColor, finish: 'emissive' },
    { x: 2.2, y: eyeY, z: zIris + 0.16, sx: 0.78, sy: 0.98, sz: 0.32, color: opts.coreColor, finish: 'emissive' },
    { x: 2.55, y: eyeY + 0.44, z: zIris + 0.28, sx: 0.42, sy: 0.44, sz: 0.18, color: 0xffffff, finish: 'emissive' },
    { x: 2.9, y: eyeY + 1.0, z: zLid, sx: 2.85, sy: 0.3, sz: 0.34, color: lashColor, finish: 'scale' },
  ];

  const closed: MythicVoxelBox[] = [
    ...buildBrows(browYOff - 0.34),
    { x: 2.85, y: eyeY + 0.38, z: zEye, sx: 2.76, sy: 0.64, sz: 0.46, color: opts.skin, finish: 'fin' },
    { x: 2.85, y: eyeY - 0.18, z: zIris, sx: 2.92, sy: 0.42, sz: 0.56, color: lashColor, finish: 'scale' },
    { x: 2.85, y: eyeY - 0.66, z: zLid, sx: 2.7, sy: 0.26, sz: 0.42, color: skinShade, finish: 'fin' },
  ];

  if (opts.asymmetricLeftScar) {
    const band = opts.scarBandColor ?? 0xdce6f7;
    open.push(
      { x: -2.85, y: eyeY - 0.1, z: zEye, sx: 2.5, sy: 0.36, sz: 0.4, color: 0x1a1e38, finish: 'scale' },
      { x: -2.85, y: eyeY + 0.12, z: zIris + 0.18, sx: 3.1, sy: 0.95, sz: 0.34, color: band, finish: 'brass' },
      { x: -4.25, y: eyeY + 0.55, z: zIris + 0.14, sx: 0.7, sy: 0.8, sz: 0.3, color: band, finish: 'brass' },
      { x: -1.45, y: eyeY + 0.55, z: zIris + 0.14, sx: 0.7, sy: 0.8, sz: 0.3, color: band, finish: 'brass' }
    );
    closed.push(
      { x: -2.85, y: eyeY + 0.12, z: zIris + 0.18, sx: 3.1, sy: 0.95, sz: 0.34, color: band, finish: 'brass' },
      { x: -4.25, y: eyeY + 0.55, z: zIris + 0.14, sx: 0.7, sy: 0.8, sz: 0.3, color: band, finish: 'brass' },
      { x: -1.45, y: eyeY + 0.55, z: zIris + 0.14, sx: 0.7, sy: 0.8, sz: 0.3, color: band, finish: 'brass' }
    );
  } else {
    open.push(
      { x: -3.55, y: eyeY, z: zEye, sx: 1.32, sy: 1.66, sz: 0.46, color: 0xfaf7f2, finish: 'emissive' },
      { x: -2.2, y: eyeY - 0.02, z: zIris, sx: 1.58, sy: 1.72, sz: 0.58, color: opts.eyeColor, finish: 'emissive' },
      { x: -2.2, y: eyeY, z: zIris + 0.16, sx: 0.78, sy: 0.98, sz: 0.32, color: opts.coreColor, finish: 'emissive' },
      { x: -1.85, y: eyeY + 0.44, z: zIris + 0.28, sx: 0.42, sy: 0.44, sz: 0.18, color: 0xffffff, finish: 'emissive' },
      { x: -2.9, y: eyeY + 1.0, z: zLid, sx: 2.85, sy: 0.3, sz: 0.34, color: lashColor, finish: 'scale' }
    );
    closed.push(
      { x: -2.85, y: eyeY + 0.38, z: zEye, sx: 2.76, sy: 0.64, sz: 0.46, color: opts.skin, finish: 'fin' },
      { x: -2.85, y: eyeY - 0.18, z: zIris, sx: 2.92, sy: 0.42, sz: 0.56, color: lashColor, finish: 'scale' },
      { x: -2.85, y: eyeY - 0.66, z: zLid, sx: 2.7, sy: 0.26, sz: 0.42, color: skinShade, finish: 'fin' }
    );
  }

  return { open, closed };
}

/**
 * 2x Sculpted Deity Arm extending down from shoulder pivot (y = 0 .. -10.8 in V=0.2 units).
 * Grips vertical staffs/spears passing through (x = 0, y = -8.6, z = 4.2) cleanly!
 */
export function makeMythicSculptedArm(
  sleeveColor: number,
  skinColor: number,
  cuffColor: number,
  side: 'left' | 'right',
  gripStaff = false
): MythicVoxelBox[] {
  const sleeveShade = shadeMythicHex(sleeveColor, 0.82);
  const skinLight = shadeMythicHex(skinColor, 1.08);
  const skinShade = shadeMythicHex(skinColor, 0.85);
  const thumbSign = side === 'left' ? -1 : 1;

  const boxes: MythicVoxelBox[] = [
    // Deltoid shoulder dome + upper sleeve + cuff
    { x: 0, y: -1.1, z: 0, sx: 3.8, sy: 2.6, sz: 3.8, color: sleeveColor, finish: 'scale' },
    { x: 0, y: -3.0, z: 0, sx: 3.5, sy: 2.2, sz: 3.5, color: sleeveColor, finish: 'scale' },
    { x: 0, y: -4.1, z: 0, sx: 3.7, sy: 0.56, sz: 3.7, color: sleeveShade, finish: 'scale' },
    // Elbow + tapered forearm + wrist bracer
    { x: 0, y: -5.4, z: 0.1, sx: 2.9, sy: 2.8, sz: 2.9, color: skinColor, finish: 'fin' },
    { x: 0, y: -5.4, z: 1.55, sx: 1.6, sy: 2.0, sz: 0.36, color: skinLight, finish: 'fin' },
    { x: 0, y: -7.2, z: 1.2, sx: 3.2, sy: 1.6, sz: 3.2, color: cuffColor, finish: 'brass' },
    { x: 0, y: -7.2, z: 2.9, sx: 1.4, sy: 1.0, sz: 0.4, color: shadeMythicHex(cuffColor, 1.15), finish: 'brass' },
  ];

  if (gripStaff) {
    // Forearm angling forward to grip staff at (x = 0, y = -8.4, z = 4.2)
    boxes.push(
      { x: 0, y: -8.3, z: 2.9, sx: 2.6, sy: 2.2, sz: 2.4, color: skinColor, finish: 'fin' },
      { x: thumbSign * -1.0, y: -8.4, z: 4.3, sx: 1.1, sy: 1.5, sz: 2.2, color: skinColor, finish: 'fin' },
      { x: thumbSign * 1.0, y: -8.4, z: 4.1, sx: 1.0, sy: 1.4, sz: 2.0, color: skinShade, finish: 'fin' },
      { x: 0, y: -9.3, z: 4.3, sx: 2.4, sy: 0.85, sz: 2.2, color: skinShade, finish: 'fin' },
      { x: thumbSign * 0.7, y: -7.6, z: 4.6, sx: 1.4, sy: 0.7, sz: 1.0, color: skinLight, finish: 'fin' }
    );
  } else {
    boxes.push(
      { x: 0, y: -8.6, z: 1.8, sx: 2.7, sy: 1.6, sz: 2.6, color: skinColor, finish: 'fin' },
      { x: thumbSign * 0.9, y: -9.7, z: 2.2, sx: 0.75, sy: 1.2, sz: 1.5, color: skinColor, finish: 'fin' },
      { x: 0, y: -9.8, z: 2.3, sx: 0.85, sy: 1.3, sz: 1.6, color: skinColor, finish: 'fin' },
      { x: -thumbSign * 0.9, y: -9.6, z: 2.1, sx: 0.75, sy: 1.1, sz: 1.4, color: skinShade, finish: 'fin' },
      { x: thumbSign * 1.3, y: -8.9, z: 2.9, sx: 0.7, sy: 1.0, sz: 1.0, color: skinLight, finish: 'fin' }
    );
  }

  return boxes;
}

export interface MythicBuilderConfig {
  id: MythicHeroId;
  name: string;
  title: string;
  podiumCenter: { x: number; y: number; z: number };
  castShadow: boolean;
  emissiveHex: number;
  emissiveIntensity?: number;
  shadowRadius?: number;
  hitBounds?: { w: number; h: number; d: number; y: number; z: number };
  inspectCenterY?: number;
  inspectDefaultDistance?: number;
  inspectMinDistance?: number;
  inspectMaxDistance?: number;
  maxAnisotropy?: number;
}

export interface MythicAttachedSlotResult {
  pbrMesh: THREE.Mesh | null;
  emissiveMesh: THREE.Mesh | null;
  extremePoints: readonly THREE.Vector3[];
}

export interface MythicFinalizeControls {
  shouldForceEyesClosed?: () => boolean;
  onDispose?: () => void;
}

export interface MythicScaffold {
  V: number;
  heading: number;
  group: THREE.Group;
  rootBody: THREE.Group;
  hitMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  materials: Record<MythicFinish, THREE.MeshStandardMaterial>;
  attachVoxelPart: (parent: THREE.Object3D, boxes: MythicVoxelBox[]) => MythicAttachedSlotResult;
  attachVoxelGrid: (
    parent: THREE.Object3D,
    grid: VoxelSculptGrid,
    cellSize?: number
  ) => MythicAttachedSlotResult;
  attachVoxelGridLazy: (
    parent: THREE.Object3D,
    buildGrid: () => VoxelSculptGrid,
    cellSize?: number
  ) => MythicAttachedSlotResult;
  getVoxelCount: () => number;
  finalize: (
    eyesOpenGroup: THREE.Group,
    eyesClosedGroup: THREE.Group,
    onUpdate: (
      dt: number,
      elapsed: number,
      animState: MythicAnimationState,
      animElapsed: number
    ) => void,
    controls?: MythicFinalizeControls
  ) => MythicHeroVisual;
}

const mythicAnimationControllers = new WeakMap<
  MythicHeroVisual,
  (state: MythicAnimationState, stateElapsed: number) => void
>();

export function driveMythicHeroAnimation(
  hero: MythicHeroVisual,
  state: MythicAnimationState,
  stateElapsed: number
): void {
  mythicAnimationControllers.get(hero)?.(state, stateElapsed);
}

export function dampMythicValue(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  if (!Number.isFinite(dt) || dt <= 0) return target;
  return current + (target - current) * (1 - Math.exp(-lambda * Math.min(0.1, dt)));
}

/**
 * Evaluates a juicy anticipation -> impact -> follow-through curve around
 * normalized attack beat peaks (matching MYTHIC_ATTACK_PATTERNS.beatPeaks).
 */
export function evalBeatStrikeEnvelope(
  animElapsed: number,
  beatPeaks: readonly number[],
  cycleDuration = 0.72,
  out?: { anticipation: number; strike: number; recoil: number; progress: number; beatIndex: number }
): { anticipation: number; strike: number; recoil: number; progress: number; beatIndex: number } {
  const target = out ?? { anticipation: 0, strike: 0, recoil: 0, progress: 0, beatIndex: 0 };
  const t = Math.max(0, animElapsed);
  const p = (t % cycleDuration) / cycleDuration;
  let maxStrike = 0;
  let maxWindup = 0;
  let activeBeatIndex = 0;

  for (let i = 0; i < beatPeaks.length; i++) {
    const peak = beatPeaks[i];
    const windCenter = Math.max(0.06, peak - 0.16);
    const windHalf = 0.15;
    if (p >= windCenter - windHalf && p <= peak) {
      const u = (p - (windCenter - windHalf)) / Math.max(0.05, peak - (windCenter - windHalf));
      const w = Math.sin(Math.min(1, u) * Math.PI);
      if (w > maxWindup) maxWindup = w;
    }
    const strikeWidth = beatPeaks.length > 1 ? 0.14 : 0.18;
    const dist = Math.abs(p - peak);
    if (dist < strikeWidth) {
      const s = Math.cos((dist / strikeWidth) * (Math.PI * 0.5));
      const sq = s * s;
      if (sq > maxStrike) {
        maxStrike = sq;
        activeBeatIndex = i;
      }
    }
  }

  const lastPeak = beatPeaks[beatPeaks.length - 1] ?? 0.46;
  const recoil = p > lastPeak ? Math.sin(Math.min(1, (p - lastPeak) / Math.max(0.08, 1 - lastPeak)) * Math.PI) : 0;

  target.anticipation = maxWindup * (1 - maxStrike * 0.85);
  target.strike = maxStrike;
  target.recoil = recoil;
  target.progress = p;
  target.beatIndex = activeBeatIndex;
  return target;
}

interface CachedMythicSlot {
  pbr: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
  voxelCount: number;
  extremePoints: THREE.Vector3[];
}

const mythicSlotCache = new Map<MythicHeroId, CachedMythicSlot[]>();

const EXTREME_DIRECTIONS: readonly [number, number, number][] = (() => {
  const count = 320;
  const dirs: [number, number, number][] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
  }
  return dirs;
})();

function computeGeometryExtremePoints(
  pbr: THREE.BufferGeometry | null,
  emissive: THREE.BufferGeometry | null
): THREE.Vector3[] {
  const geos: THREE.BufferGeometry[] = [];
  if (pbr) geos.push(pbr);
  if (emissive) geos.push(emissive);
  if (geos.length === 0) return [];

  const dirCount = EXTREME_DIRECTIONS.length;
  const bestDot = new Float64Array(dirCount).fill(-Infinity);
  const bestX = new Float64Array(dirCount);
  const bestY = new Float64Array(dirCount);
  const bestZ = new Float64Array(dirCount);

  for (let g = 0; g < geos.length; g++) {
    const pos = geos[g].getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      for (let d = 0; d < dirCount; d++) {
        const dir = EXTREME_DIRECTIONS[d];
        const dot = x * dir[0] + y * dir[1] + z * dir[2];
        if (dot > bestDot[d]) {
          bestDot[d] = dot;
          bestX[d] = x;
          bestY[d] = y;
          bestZ[d] = z;
        }
      }
    }
  }

  const unique: THREE.Vector3[] = [];
  const seen = new Set<string>();
  for (let d = 0; d < dirCount; d++) {
    if (!Number.isFinite(bestDot[d])) continue;
    const key = `${Math.round(bestX[d] * 1e4)},${Math.round(bestY[d] * 1e4)},${Math.round(bestZ[d] * 1e4)}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(new THREE.Vector3(bestX[d], bestY[d], bestZ[d]));
    }
  }
  return unique;
}

let sharedMythicPbrMaterial: THREE.MeshStandardMaterial | null = null;
let sharedMythicScaleMat: THREE.MeshStandardMaterial | null = null;
let sharedMythicFinMat: THREE.MeshStandardMaterial | null = null;
let sharedMythicBrassMat: THREE.MeshStandardMaterial | null = null;
let sharedMythicHitGeo: THREE.BoxGeometry | null = null;
let sharedMythicHitMat: THREE.MeshBasicMaterial | null = null;
let sharedMythicShadowGeo: THREE.CircleGeometry | null = null;
let sharedMythicShadowMat: THREE.MeshBasicMaterial | null = null;

function getSharedMythicPbrMaterial(maxAnisotropy?: number): THREE.MeshStandardMaterial {
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  if (sharedMythicPbrMaterial) return sharedMythicPbrMaterial;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.014,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 1.0,
    metalness: 1.0,
  });
  mat.customProgramCacheKey = () => 'mythic-unified-pbr-v2';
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
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp( vFinish.y * mix( 1.0, roughnessFactor / 0.88, clamp( vFinish.z * 2.0, 0.0, 1.0 ) ), 0.14, 0.98 );`
      )
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.x;');
  };
  sharedMythicPbrMaterial = mat;
  return mat;
}

function getSharedStaticMythicFinishMaterials(maxAnisotropy?: number): {
  scale: THREE.MeshStandardMaterial;
  fin: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
} {
  const crayonTextures = getCrayonPastelTextures(maxAnisotropy);
  if (!sharedMythicScaleMat) {
    const scaleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: crayonTextures.albedoMap,
      bumpMap: crayonTextures.bumpMap,
      bumpScale: 0.014,
      roughnessMap: crayonTextures.roughnessMap,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.14,
    });
    scaleMat.customProgramCacheKey = () => 'mythic-static-scale-v1';
    scaleMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, 0.40 );
        #endif`
      );
    };
    sharedMythicScaleMat = scaleMat;
  }
  if (!sharedMythicFinMat) {
    const finMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: crayonTextures.albedoMap,
      bumpMap: crayonTextures.bumpMap,
      bumpScale: 0.012,
      roughnessMap: crayonTextures.roughnessMap,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.06,
    });
    finMat.customProgramCacheKey = () => 'mythic-static-fin-v1';
    finMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, 0.34 );
        #endif`
      );
    };
    sharedMythicFinMat = finMat;
  }
  if (!sharedMythicBrassMat) {
    sharedMythicBrassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.82,
    });
  }
  return {
    scale: sharedMythicScaleMat,
    fin: sharedMythicFinMat,
    brass: sharedMythicBrassMat,
  };
}

function getSharedMythicHitResources(): {
  geo: THREE.BoxGeometry;
  mat: THREE.MeshBasicMaterial;
} {
  if (!sharedMythicHitGeo) sharedMythicHitGeo = new THREE.BoxGeometry(1, 1, 1);
  if (!sharedMythicHitMat) sharedMythicHitMat = new THREE.MeshBasicMaterial({ visible: false });
  return { geo: sharedMythicHitGeo, mat: sharedMythicHitMat };
}

function getSharedMythicShadowResources(): {
  geo: THREE.CircleGeometry;
  mat: THREE.MeshBasicMaterial;
} {
  if (!sharedMythicShadowGeo) {
    sharedMythicShadowGeo = new THREE.CircleGeometry(1, 32);
    sharedMythicShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!sharedMythicShadowMat) {
    sharedMythicShadowMat = new THREE.MeshBasicMaterial({
      color: 0x07131c,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
  }
  return { geo: sharedMythicShadowGeo, mat: sharedMythicShadowMat };
}

export function getSharedMythicShowcaseMaterials(maxAnisotropy?: number): THREE.Material[] {
  return [getSharedMythicPbrMaterial(maxAnisotropy)];
}

export function createMythicScaffold(config: MythicBuilderConfig): MythicScaffold {
  const V = MYTHIC_VOXEL_SIZE;
  const heading = Math.PI / 2;

  const group = new THREE.Group();
  group.position.set(config.podiumCenter.x, config.podiumCenter.y, config.podiumCenter.z);
  group.rotation.y = heading;

  const rootBody = new THREE.Group();
  group.add(rootBody);

  const hb = config.hitBounds ?? { w: 11.4, h: 15.0, d: 11.8, y: 7.2, z: 0.2 };
  const hitRes = getSharedMythicHitResources();
  const hitMesh = new THREE.Mesh(hitRes.geo, hitRes.mat);
  hitMesh.scale.set(hb.w, hb.h, hb.d);
  hitMesh.position.set(0, hb.y, hb.z);
  group.add(hitMesh);

  const shadowRes = getSharedMythicShadowResources();
  const shadowMesh = new THREE.Mesh(shadowRes.geo, shadowRes.mat);
  const shadowR = config.shadowRadius ?? 5.2;
  shadowMesh.scale.set(shadowR, 1, shadowR);
  shadowMesh.position.y = 0.03;
  shadowMesh.renderOrder = 2;
  group.add(shadowMesh);

  const crayonTextures = getCrayonPastelTextures(config.maxAnisotropy);
  const pbrMaterial = getSharedMythicPbrMaterial(config.maxAnisotropy);
  const staticFinishes = getSharedStaticMythicFinishMaterials(config.maxAnisotropy);
  const emissiveMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crayonTextures.albedoMap,
    bumpMap: crayonTextures.bumpMap,
    bumpScale: 0.006,
    roughnessMap: crayonTextures.roughnessMap,
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.08,
    emissive: new THREE.Color(config.emissiveHex),
    emissiveIntensity: config.emissiveIntensity ?? 1.45,
  });
  emissiveMaterial.customProgramCacheKey = () => 'mythic-emissive-crayon-v1';
  emissiveMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        #ifdef DECODE_VIDEO_TEXTURE
          sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
        #endif
        diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, 0.22 );
      #endif`
    );
  };

  const materials: Record<MythicFinish, THREE.MeshStandardMaterial> = {
    scale: staticFinishes.scale,
    fin: staticFinishes.fin,
    brass: staticFinishes.brass,
    emissive: emissiveMaterial,
  };

  const cachedSlots = mythicSlotCache.get(config.id);
  const buildingSlots: CachedMythicSlot[] | null = cachedSlots ? null : [];
  let slotCursor = 0;
  let totalBoxes = 0;

  const attachEntryMeshes = (
    parent: THREE.Object3D,
    entry: CachedMythicSlot
  ): MythicAttachedSlotResult => {
    totalBoxes += entry.voxelCount;
    let pbrMesh: THREE.Mesh | null = null;
    let emissiveMesh: THREE.Mesh | null = null;
    if (entry.pbr) {
      pbrMesh = new THREE.Mesh(entry.pbr, pbrMaterial);
      pbrMesh.castShadow = config.castShadow;
      pbrMesh.receiveShadow = config.castShadow;
      parent.add(pbrMesh);
    }
    if (entry.emissive) {
      emissiveMesh = new THREE.Mesh(entry.emissive, emissiveMaterial);
      emissiveMesh.castShadow = false;
      emissiveMesh.receiveShadow = config.castShadow;
      parent.add(emissiveMesh);
    }
    return {
      pbrMesh,
      emissiveMesh,
      extremePoints: entry.extremePoints,
    };
  };

  const attachVoxelPart = (
    parent: THREE.Object3D,
    boxes: MythicVoxelBox[]
  ): MythicAttachedSlotResult => {
    const idx = slotCursor++;
    if (cachedSlots && idx < cachedSlots.length) {
      return attachEntryMeshes(parent, cachedSlots[idx]);
    }
    const merged = mergeMythicPbrAndEmissive(boxes, V);
    const entry: CachedMythicSlot = {
      pbr: merged.pbr,
      emissive: merged.emissive,
      voxelCount: boxes.length,
      extremePoints: computeGeometryExtremePoints(merged.pbr, merged.emissive),
    };
    if (buildingSlots) buildingSlots.push(entry);
    return attachEntryMeshes(parent, entry);
  };

  const attachVoxelGrid = (
    parent: THREE.Object3D,
    grid: VoxelSculptGrid,
    cellSize = V
  ): MythicAttachedSlotResult => {
    const idx = slotCursor++;
    if (cachedSlots && idx < cachedSlots.length) {
      return attachEntryMeshes(parent, cachedSlots[idx]);
    }
    const merged = grid.buildMythicPbrAndEmissive(cellSize);
    const entry: CachedMythicSlot = {
      pbr: merged.pbr,
      emissive: merged.emissive,
      voxelCount: grid.size,
      extremePoints: computeGeometryExtremePoints(merged.pbr, merged.emissive),
    };
    if (buildingSlots) buildingSlots.push(entry);
    return attachEntryMeshes(parent, entry);
  };

  const attachVoxelGridLazy = (
    parent: THREE.Object3D,
    buildGrid: () => VoxelSculptGrid,
    cellSize = V
  ): MythicAttachedSlotResult => {
    const idx = slotCursor++;
    if (cachedSlots && idx < cachedSlots.length) {
      return attachEntryMeshes(parent, cachedSlots[idx]);
    }
    const grid = buildGrid();
    const merged = grid.buildMythicPbrAndEmissive(cellSize);
    const entry: CachedMythicSlot = {
      pbr: merged.pbr,
      emissive: merged.emissive,
      voxelCount: grid.size,
      extremePoints: computeGeometryExtremePoints(merged.pbr, merged.emissive),
    };
    if (buildingSlots) buildingSlots.push(entry);
    return attachEntryMeshes(parent, entry);
  };

  const finalize = (
    eyesOpenGroup: THREE.Group,
    eyesClosedGroup: THREE.Group,
    onUpdate: (
      dt: number,
      elapsed: number,
      animState: MythicAnimationState,
      animElapsed: number
    ) => void,
    controls?: MythicFinalizeControls
  ): MythicHeroVisual => {
    if (buildingSlots) {
      mythicSlotCache.set(config.id, buildingSlots);
    }
    group.updateMatrixWorld(true);
    const measuredBox = new THREE.Box3();
    rootBody.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj !== shadowMesh && obj !== hitMesh && obj.visible) {
        measuredBox.expandByObject(obj);
      }
    });
    const heightWorldUnits = measuredBox.max.y - measuredBox.min.y;

    let forceEyesClosed = false;
    let nextBlinkAt = 3.0 + (config.id.length % 4) * 0.4;
    let blinkUntil = 0;
    let currentAnimState: MythicAnimationState = 'idle';
    let currentAnimElapsed = 0;

    const visual: MythicHeroVisual = {
      id: config.id,
      name: config.name,
      title: config.title,
      group,
      hitMesh,
      heightWorldUnits,
      voxelCount: totalBoxes,
      inspectCenterY: config.inspectCenterY ?? 6.8,
      inspectDefaultDistance: config.inspectDefaultDistance ?? 24.5,
      inspectMinDistance: config.inspectMinDistance ?? 10.5,
      inspectMaxDistance: config.inspectMaxDistance ?? 46.0,
      getPosition: (out: THREE.Vector3) =>
        out.set(config.podiumCenter.x, config.podiumCenter.y, config.podiumCenter.z),
      getHeading: () => group.rotation.y,
      setForceEyesClosed: (closed: boolean) => {
        forceEyesClosed = closed;
        eyesOpenGroup.visible = !closed;
        eyesClosedGroup.visible = closed;
      },
      update: (dt: number, elapsed: number) => {
        onUpdate(dt, elapsed, currentAnimState, currentAnimElapsed);
        if (elapsed >= nextBlinkAt) {
          blinkUntil = elapsed + 0.22;
          nextBlinkAt = elapsed + 3.2 + (Math.sin(elapsed * 11.3) * 0.5 + 0.5) * 2.4;
        }
        const defeatClosed = currentAnimState === 'defeat' && currentAnimElapsed >= 0.14;
        const shouldCloseEyes =
          forceEyesClosed ||
          defeatClosed ||
          Boolean(controls?.shouldForceEyesClosed?.()) ||
          elapsed < blinkUntil;
        if (eyesClosedGroup.visible !== shouldCloseEyes) {
          eyesOpenGroup.visible = !shouldCloseEyes;
          eyesClosedGroup.visible = shouldCloseEyes;
        }
      },
      dispose: () => {
        // Cached prototype geometries & shared PBR/hit/shadow resources are retained;
        // only the per-instance emissive material is disposed.
        emissiveMaterial.dispose();
        controls?.onDispose?.();
      },
    };

    mythicAnimationControllers.set(visual, (state, stateElapsed) => {
      currentAnimState = state;
      currentAnimElapsed = Number.isFinite(stateElapsed) && stateElapsed > 0 ? stateElapsed : 0;
    });

    return visual;
  };

  return {
    V,
    heading,
    group,
    rootBody,
    hitMesh,
    shadowMesh,
    materials,
    attachVoxelPart,
    attachVoxelGrid,
    attachVoxelGridLazy,
    getVoxelCount: () => totalBoxes,
    finalize,
  };
}
