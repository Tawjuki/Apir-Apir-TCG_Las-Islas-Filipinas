import * as THREE from 'three';
import type { LaneDeploymentZone } from './voxelWorld';
import {
  SECONDARY_SPRING_PRESETS,
  MotionImpulseTracker,
  type SettlementWindSample,
  applyGravityPendulumSpringPivot,
  createSpring2DState,
  projectWorldVectorToLocal,
  sampleSettlementWind,
  stepSpring2D,
} from './secondarySpring';
import { AabbFaceCuller } from './voxelSpatialCuller';

export interface RoamingWarriorVisual {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  getPosition: (out: THREE.Vector3) => THREE.Vector3;
  getHeading: () => number;
  setForceEyesClosed: (closed: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

type VoxelFinish = 'matte' | 'brass' | 'steel';

interface MicroVoxelBox {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  finish?: VoxelFinish;
}

const _tmpColor = new THREE.Color();
const EPS_OCC = 0.001;

interface WarriorBoxBounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

const WARRIOR_FACE_NORMALS: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const WARRIOR_FACE_CORNERS: readonly (readonly [number, number, number][])[] = [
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

function mergeMicroVoxelsUnified(
  boxes: readonly MicroVoxelBox[],
  voxelSize: number
): THREE.BufferGeometry | null {
  if (boxes.length === 0) return null;

  const bounds: WarriorBoxBounds[] = new Array(boxes.length);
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

  const culler = new AabbFaceCuller(bounds, { epsOcc: EPS_OCC });
  const quads: Array<{ boxIndex: number; face: number }> = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let face = 0; face < 6; face++) {
      if (!culler.isFaceOccluded(i, face)) {
        quads.push({ boxIndex: i, face });
      }
    }
  }
  if (quads.length === 0) return null;

  const totalVerts = quads.length * 4;
  const totalIndices = quads.length * 6;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const finishes = new Float32Array(totalVerts * 2);
  const indices =
    totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let lastBoxIndex = -1;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let finMetal = 0.03;
  let finRough = 0.8;

  for (let q = 0; q < quads.length; q++) {
    const { boxIndex, face } = quads[q];
    if (boxIndex !== lastBoxIndex) {
      lastBoxIndex = boxIndex;
      const box = boxes[boxIndex];
      cx = box.x * voxelSize;
      cy = box.y * voxelSize;
      cz = box.z * voxelSize;
      sx = box.sx * voxelSize;
      sy = box.sy * voxelSize;
      sz = box.sz * voxelSize;
      _tmpColor.setHex(box.color);

      const fin = box.finish ?? 'matte';
      if (fin === 'brass') {
        finMetal = 0.72;
        finRough = 0.26;
      } else if (fin === 'steel') {
        finMetal = 0.86;
        finRough = 0.18;
      } else {
        finMetal = 0.03;
        finRough = 0.8;
      }
    }

    const [nx, ny, nz] = WARRIOR_FACE_NORMALS[face];
    const corners = WARRIOR_FACE_CORNERS[face];
    const vOffset = q * 4;

    for (let c = 0; c < 4; c++) {
      const dst = (vOffset + c) * 3;
      positions[dst] = corners[c][0] * sx + cx;
      positions[dst + 1] = corners[c][1] * sy + cy;
      positions[dst + 2] = corners[c][2] * sz + cz;

      normals[dst] = nx;
      normals[dst + 1] = ny;
      normals[dst + 2] = nz;

      colors[dst] = _tmpColor.r;
      colors[dst + 1] = _tmpColor.g;
      colors[dst + 2] = _tmpColor.b;

      const fDst = (vOffset + c) * 2;
      finishes[fDst] = finMetal;
      finishes[fDst + 1] = finRough;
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
  geo.setAttribute('aFinish', new THREE.BufferAttribute(finishes, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

let sharedWarriorMaterial: THREE.MeshStandardMaterial | null = null;
let sharedWarriorHitGeo: THREE.BoxGeometry | null = null;
let sharedWarriorHitMat: THREE.MeshBasicMaterial | null = null;
let sharedWarriorShadowGeo: THREE.CircleGeometry | null = null;
let sharedWarriorShadowMat: THREE.MeshBasicMaterial | null = null;

function getSharedWarriorMaterial(): THREE.MeshStandardMaterial {
  if (sharedWarriorMaterial) return sharedWarriorMaterial;
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    metalness: 0.03,
  });
  mat.customProgramCacheKey = () => 'voxel-warrior-pbr-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFinish;\nvarying vec2 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = aFinish;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\nroughnessFactor = vFinish.y;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.x;`
      );
  };
  sharedWarriorMaterial = mat;
  return mat;
}

const warriorGeoCache = new Map<string, THREE.BufferGeometry | null>();

export function createVoxelMandirigmaWarrior(
  zone: LaneDeploymentZone,
  castShadow: boolean
): RoamingWarriorVisual {
  // 2x denser voxel scale (V = 0.08 vs 0.16) preserving exact ~3.568u warrior stature
  const V = 0.08;

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  if (!sharedWarriorHitGeo) {
    sharedWarriorHitGeo = new THREE.BoxGeometry(4.4, 4.2, 4.4);
  }
  if (!sharedWarriorHitMat) {
    sharedWarriorHitMat = new THREE.MeshBasicMaterial({ visible: false });
  }
  const hitMesh = new THREE.Mesh(sharedWarriorHitGeo, sharedWarriorHitMat);
  hitMesh.position.set(0, 1.75, 0);
  group.add(hitMesh);

  if (!sharedWarriorShadowGeo) {
    sharedWarriorShadowGeo = new THREE.CircleGeometry(1.05, 24);
    sharedWarriorShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!sharedWarriorShadowMat) {
    sharedWarriorShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0b160d,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
  }
  const shadowMesh = new THREE.Mesh(sharedWarriorShadowGeo, sharedWarriorShadowMat);
  shadowMesh.position.y = 0.04;
  shadowMesh.renderOrder = 2;
  group.add(shadowMesh);

  const warriorMat = getSharedWarriorMaterial();

  const attachCachedPart = (
    partKey: string,
    parent: THREE.Object3D,
    boxes: MicroVoxelBox[],
    allowShadow = true
  ) => {
    let geo = warriorGeoCache.get(partKey);
    if (geo === undefined) {
      geo = mergeMicroVoxelsUnified(boxes, V);
      warriorGeoCache.set(partKey, geo);
    }
    if (!geo) return;
    const mesh = new THREE.Mesh(geo, warriorMat);
    mesh.castShadow = castShadow && allowShadow;
    mesh.receiveShadow = castShadow && allowShadow;
    parent.add(mesh);
  };

  // Palette constants
  const SKIN = 0xad734c;
  const SKIN_LIGHT = 0xb97f57;
  const SKIN_SHADE = 0x99623e;
  const TATTOO = 0x452b21;
  const HAIR = 0x241710;
  const HAIR_HIGHLIGHT = 0x332016;
  const EYE_WHITE = 0xf4f1ea;
  const EYE_IRIS = 0x1a110b;
  const EYELID_LINE = 0x2d1b12;
  const MOUTH = 0x6e3f27;
  const CRIMSON = 0xb52922;
  const CRIMSON_DARK = 0x8a1c17;
  const CRIMSON_BRIGHT = 0xd9352b;
  const LEATHER = 0x52341f;
  const LEATHER_DARK = 0x3b2313;
  const WOOD = 0x59361f;
  const BRASS = 0xdca84a;
  const BRASS_BRIGHT = 0xf0c96e;
  const BRASS_DARK = 0xb5822e;
  const STEEL = 0xdde5ef;
  const STEEL_EDGE = 0xf8fafc;

  // --- 1. ARTICULATED LEGS (Hip pivots at x = ±3.1 * V, y = 13.0 * V, soles flush at y = 0) ---
  const buildLegBoxes = (side: 'left' | 'right'): MicroVoxelBox[] => {
    const outX = side === 'left' ? 1 : -1;
    return [
      // Muscular Pintados thigh with ancestral tattoo band
      { x: 0, y: -1.6, z: 0, sx: 3.9, sy: 3.2, sz: 3.9, color: SKIN },
      { x: 0, y: -2.4, z: 0, sx: 4.02, sy: 0.72, sz: 4.02, color: TATTOO },
      { x: 0, y: -3.5, z: 0, sx: 3.7, sy: 1.2, sz: 3.7, color: SKIN_SHADE },
      // Crimson warrior wrap + brass knee guard + sculpted calf & shin-greaves
      { x: 0, y: -6.2, z: 0, sx: 4.1, sy: 4.4, sz: 4.1, color: CRIMSON_DARK },
      { x: 0, y: -4.9, z: 2.34, sx: 2.8, sy: 1.6, sz: 0.64, color: BRASS, finish: 'brass' },
      { x: 0, y: -4.9, z: 2.74, sx: 1.3, sy: 0.9, sz: 0.24, color: BRASS_BRIGHT, finish: 'brass' },
      { x: 0, y: -7.1, z: 2.26, sx: 2.2, sy: 2.2, sz: 0.44, color: BRASS_DARK, finish: 'brass' },
      { x: outX * 1.98, y: -6.6, z: 0, sx: 0.32, sy: 3.2, sz: 2.0, color: LEATHER },
      // Ankle cuff & brass strap
      { x: 0, y: -9.3, z: 0, sx: 3.8, sy: 1.8, sz: 3.8, color: LEATHER },
      { x: 0, y: -9.3, z: 2.16, sx: 3.9, sy: 0.76, sz: 0.56, color: BRASS_DARK, finish: 'brass' },
      // Armored war sandal: upper vamp, brass toe-cap, heel counter & heavy sole (bottom flush at -13.0)
      { x: 0, y: -10.8, z: 0.6, sx: 4.2, sy: 1.4, sz: 5.1, color: LEATHER },
      { x: 0, y: -12.35, z: 0.7, sx: 4.4, sy: 1.3, sz: 5.6, color: LEATHER_DARK },
      { x: 0, y: -11.3, z: 3.26, sx: 3.4, sy: 1.1, sz: 0.76, color: BRASS_DARK, finish: 'brass' },
      { x: 0, y: -9.84, z: 2.64, sx: 3.8, sy: 0.72, sz: 1.3, color: BRASS, finish: 'brass' },
      { x: 0, y: -11.6, z: -2.08, sx: 3.6, sy: 1.4, sz: 0.6, color: BRASS_DARK, finish: 'brass' },
    ];
  };

  const WARRIOR_REST_Y = 0.015;
  bodyGroup.position.y = WARRIOR_REST_Y;

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set((3.1 + 0.013) * V, (13.0 + 0.019) * V, 0.011 * V);
  attachCachedPart('leftLeg', leftLegPivot, buildLegBoxes('left'), true);
  bodyGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set((-3.1 - 0.017) * V, (13.0 + 0.029) * V, -0.013 * V);
  attachCachedPart('rightLeg', rightLegPivot, buildLegBoxes('right'), true);
  bodyGroup.add(rightLegPivot);

  // --- 2. VANGUARD TORSO, PINTADOS CUIRASS, BELT & DETACHED BAHAG / TASSETS ---
  const torsoBoxes: MicroVoxelBox[] = [
    // Pelvis core
    { x: 0, y: 14.0, z: 0, sx: 9.8, sy: 2.0, sz: 6.0, color: CRIMSON_DARK },
    // Brass war belt & sun-crest buckle
    { x: 0, y: 15.85, z: 0, sx: 10.6, sy: 1.7, sz: 6.6, color: BRASS, finish: 'brass' },
    { x: 0, y: 15.85, z: 3.66, sx: 2.8, sy: 2.1, sz: 0.72, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 15.85, z: 4.08, sx: 1.1, sy: 1.1, sz: 0.24, color: CRIMSON_BRIGHT },
    { x: 0, y: 15.85, z: -3.6, sx: 2.4, sy: 1.8, sz: 0.6, color: BRASS_DARK, finish: 'brass' },
    // Broad Vanguard chest & muscular Pintados torso
    { x: 0, y: 19.6, z: 0, sx: 10.4, sy: 6.0, sz: 6.4, color: CRIMSON },
    { x: 0, y: 22.9, z: 0, sx: 11.0, sy: 1.6, sz: 6.7, color: CRIMSON_DARK },
    // Layered brass pectoral plates & center sun-medallion
    { x: -2.8, y: 20.6, z: 3.44, sx: 3.1, sy: 3.2, sz: 0.68, color: BRASS, finish: 'brass' },
    { x: -2.8, y: 20.6, z: 3.84, sx: 1.6, sy: 1.6, sz: 0.24, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 2.8, y: 20.6, z: 3.44, sx: 3.1, sy: 3.2, sz: 0.68, color: BRASS, finish: 'brass' },
    { x: 2.8, y: 20.6, z: 3.84, sx: 1.6, sy: 1.6, sz: 0.24, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 20.1, z: 3.48, sx: 2.2, sy: 2.2, sz: 0.76, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 20.1, z: 4.04, sx: 1.1, sy: 1.1, sz: 0.36, color: CRIMSON_BRIGHT },
    // Abdomen ribs/leather straps
    { x: 0, y: 17.8, z: 3.36, sx: 4.4, sy: 1.6, sz: 0.44, color: LEATHER_DARK },
    { x: -2.5, y: 19.7, z: -3.36, sx: 1.3, sy: 5.2, sz: 0.52, color: LEATHER_DARK },
    { x: 2.5, y: 19.7, z: -3.36, sx: 1.3, sy: 5.2, sz: 0.52, color: LEATHER_DARK },
    { x: 0, y: 20.2, z: -3.46, sx: 2.7, sy: 2.7, sz: 0.72, color: BRASS, finish: 'brass' },
    { x: 0, y: 20.2, z: -4.0, sx: 1.2, sy: 1.2, sz: 0.36, color: CRIMSON_BRIGHT },
    // Brass gorget collar & sculpted neck
    { x: 0, y: 24.0, z: 0, sx: 6.6, sy: 1.2, sz: 5.6, color: BRASS_DARK, finish: 'brass' },
    { x: 0, y: 25.2, z: 0, sx: 4.6, sy: 1.5, sz: 4.2, color: SKIN_SHADE },
  ];
  attachCachedPart('torso', bodyGroup, torsoBoxes, true);

  // Hinged crimson Bahag loincloth flaps & side hip tassets
  const frontBahagPivot = new THREE.Group();
  frontBahagPivot.rotation.order = 'YXZ';
  frontBahagPivot.position.set(0.011 * V, (14.3 + 0.017) * V, (3.44 + 0.013) * V);
  attachCachedPart(
    'frontBahag',
    frontBahagPivot,
    [
      { x: 0, y: -1.6, z: 0, sx: 2.2, sy: 4.0, sz: 0.8, color: CRIMSON },
      { x: 0, y: -2.9, z: 0.48, sx: 1.0, sy: 2.2, sz: 0.24, color: BRASS, finish: 'brass' },
      { x: 0, y: -4.05, z: 0, sx: 2.3, sy: 0.9, sz: 0.84, color: BRASS, finish: 'brass' },
    ],
    true
  );
  bodyGroup.add(frontBahagPivot);

  const backBahagPivot = new THREE.Group();
  backBahagPivot.rotation.order = 'YXZ';
  backBahagPivot.position.set(-0.013 * V, (14.3 - 0.019) * V, (-3.44 - 0.011) * V);
  attachCachedPart(
    'backBahag',
    backBahagPivot,
    [
      { x: 0, y: -1.4, z: 0, sx: 2.2, sy: 3.6, sz: 0.8, color: CRIMSON },
      { x: 0, y: -3.65, z: 0, sx: 2.3, sy: 0.9, sz: 0.84, color: BRASS, finish: 'brass' },
    ],
    true
  );
  bodyGroup.add(backBahagPivot);

  const leftTassetPivot = new THREE.Group();
  leftTassetPivot.rotation.order = 'YXZ';
  leftTassetPivot.position.set((5.0 + 0.017) * V, (15.0 - 0.011) * V, 0.013 * V);
  attachCachedPart(
    'leftTasset',
    leftTassetPivot,
    [{ x: 0.15, y: -1.4, z: 0, sx: 0.72, sy: 2.8, sz: 4.2, color: LEATHER_DARK }],
    true
  );
  bodyGroup.add(leftTassetPivot);

  const rightTassetPivot = new THREE.Group();
  rightTassetPivot.rotation.order = 'YXZ';
  rightTassetPivot.position.set((-5.0 - 0.019) * V, (15.0 - 0.013) * V, -0.017 * V);
  attachCachedPart(
    'rightTasset',
    rightTassetPivot,
    [{ x: -0.15, y: -1.4, z: 0, sx: 0.72, sy: 2.8, sz: 4.2, color: LEATHER_DARK }],
    true
  );
  bodyGroup.add(rightTassetPivot);

  // --- 3. HEAD WITH SCULPTED 2X VOXEL FACE, BLINKING EYES & TIERED SALAKOT WAR HELM ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0.023 * V, (25.8 + 0.031) * V, 0.019 * V);

  const headBaseBoxes: MicroVoxelBox[] = [
    // Cranium, broad warrior jaw, cheekbones & nose bridge
    { x: 0, y: 5.65, z: 0, sx: 10.8, sy: 7.7, sz: 10.0, color: SKIN },
    { x: 0, y: 0.9, z: 0, sx: 9.6, sy: 1.8, sz: 9.4, color: SKIN_SHADE },
    { x: 0, y: 0.8, z: 4.96, sx: 4.4, sy: 1.3, sz: 0.52, color: SKIN_LIGHT },
    { x: 0, y: 2.1, z: 5.22, sx: 3.4, sy: 0.72, sz: 0.44, color: MOUTH },
    { x: -3.1, y: 4.3, z: 4.9, sx: 2.2, sy: 1.2, sz: 0.44, color: SKIN_LIGHT },
    { x: 3.1, y: 4.3, z: 4.9, sx: 2.2, sy: 1.2, sz: 0.44, color: SKIN_LIGHT },
    { x: 0, y: 5.1, z: 5.48, sx: 1.56, sy: 1.8, sz: 0.96, color: SKIN_LIGHT },
    { x: 0, y: 3.65, z: 5.64, sx: 1.96, sy: 1.1, sz: 1.28, color: SKIN },
    // Pintados face markings on temples & cheeks
    { x: -4.8, y: 4.6, z: 2.8, sx: 0.4, sy: 0.6, sz: 2.0, color: TATTOO },
    { x: 4.8, y: 4.6, z: 2.8, sx: 0.4, sy: 0.6, sz: 2.0, color: TATTOO },
    // Ears
    { x: -5.9, y: 4.5, z: -0.2, sx: 1.0, sy: 2.6, sz: 1.7, color: SKIN_SHADE },
    { x: 5.9, y: 4.5, z: -0.2, sx: 1.0, sy: 2.6, sz: 1.7, color: SKIN_SHADE },
    // Sculpted Pintados warrior side-braids & brass clasp (war-tail detached below)
    { x: 0, y: 5.65, z: -5.7, sx: 10.8, sy: 7.7, sz: 1.4, color: HAIR },
    { x: -2.4, y: 6.4, z: -6.64, sx: 2.2, sy: 5.4, sz: 0.48, color: HAIR_HIGHLIGHT },
    { x: 2.4, y: 6.4, z: -6.64, sx: 2.2, sy: 5.4, sz: 0.48, color: HAIR_HIGHLIGHT },
    { x: 0, y: 5.6, z: -6.9, sx: 2.4, sy: 1.0, sz: 1.0, color: BRASS, finish: 'brass' },
    { x: 0, y: 1.1, z: -5.3, sx: 8.8, sy: 1.4, sz: 1.2, color: HAIR },
    { x: -5.84, y: 6.6, z: -3.1, sx: 0.88, sy: 5.6, sz: 3.8, color: HAIR },
    { x: 5.84, y: 6.6, z: -3.1, sx: 0.88, sy: 5.6, sz: 3.8, color: HAIR },
    { x: -5.9, y: 2.8, z: -2.6, sx: 0.76, sy: 2.0, sz: 1.8, color: HAIR_HIGHLIGHT },
    { x: 5.9, y: 2.8, z: -2.6, sx: 0.76, sy: 2.0, sz: 1.8, color: HAIR_HIGHLIGHT },
    { x: -5.72, y: 5.8, z: 1.2, sx: 0.64, sy: 3.2, sz: 0.9, color: HAIR },
    { x: 5.72, y: 5.8, z: 1.2, sx: 0.64, sy: 3.2, sz: 0.9, color: HAIR },
    { x: -5.72, y: 3.0, z: 2.7, sx: 0.64, sy: 3.8, sz: 0.8, color: BRASS_DARK, finish: 'brass' },
    { x: 5.72, y: 3.0, z: 2.7, sx: 0.64, sy: 3.8, sz: 0.8, color: BRASS_DARK, finish: 'brass' },

    // Multi-Tiered Brass War Salakot Helm (horsehair crest detached above)
    { x: 0, y: 10.15, z: 0, sx: 17.6, sy: 1.3, sz: 15.2, color: BRASS, finish: 'brass' },
    { x: 0, y: 10.15, z: 8.3, sx: 12.8, sy: 1.3, sz: 1.4, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 10.15, z: -8.3, sx: 12.8, sy: 1.3, sz: 1.4, color: BRASS_DARK, finish: 'brass' },
    { x: 0, y: 11.5, z: 0, sx: 14.0, sy: 1.4, sz: 14.0, color: BRASS, finish: 'brass' },
    { x: 0, y: 12.7, z: 0, sx: 12.0, sy: 1.0, sz: 12.0, color: CRIMSON },
    { x: 0, y: 12.7, z: 6.26, sx: 3.6, sy: 0.8, sz: 0.44, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 14.0, z: 0, sx: 9.6, sy: 1.6, sz: 9.6, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 15.45, z: 0, sx: 6.0, sy: 1.3, sz: 6.0, color: BRASS, finish: 'brass' },
    { x: 0, y: 16.75, z: 0, sx: 2.6, sy: 1.3, sz: 2.6, color: BRASS_BRIGHT, finish: 'brass' },
  ];
  attachCachedPart('head', headGroup, headBaseBoxes, true);

  const hairTailPivot = new THREE.Group();
  hairTailPivot.rotation.order = 'YXZ';
  hairTailPivot.position.set(0.009 * V, (5.1 - 0.013) * V, (-6.9 - 0.017) * V);
  attachCachedPart(
    'hairTail',
    hairTailPivot,
    [
      { x: 0, y: -2.0, z: -0.1, sx: 2.2, sy: 4.0, sz: 1.2, color: HAIR },
      { x: 0, y: -4.7, z: -0.2, sx: 1.4, sy: 1.4, sz: 1.0, color: HAIR_HIGHLIGHT },
    ],
    true
  );
  headGroup.add(hairTailPivot);

  const salakotCrestPivot = new THREE.Group();
  salakotCrestPivot.rotation.order = 'YXZ';
  salakotCrestPivot.position.set(0.013 * V, (17.4 + 0.011) * V, -0.013 * V);
  attachCachedPart(
    'salakotCrest',
    salakotCrestPivot,
    [
      { x: 0, y: 0.7, z: 0.4, sx: 2.0, sy: 1.4, sz: 3.2, color: CRIMSON_BRIGHT },
      { x: 0, y: -0.5, z: -2.5, sx: 1.9, sy: 1.6, sz: 2.6, color: CRIMSON },
      { x: 0, y: -2.3, z: -4.9, sx: 1.76, sy: 2.0, sz: 2.2, color: CRIMSON_DARK },
    ],
    true
  );
  headGroup.add(salakotCrestPivot);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.011 * V, 0.017 * V, 0.041 * V);
  const eyesOpenBoxes: MicroVoxelBox[] = [
    { x: -3.3, y: 7.44, z: 5.44, sx: 2.8, sy: 0.96, sz: 0.88, color: HAIR },
    { x: -1.6, y: 7.12, z: 5.44, sx: 0.6, sy: 0.72, sz: 0.88, color: HAIR },
    { x: 3.3, y: 7.44, z: 5.44, sx: 2.8, sy: 0.96, sz: 0.88, color: HAIR },
    { x: 1.6, y: 7.12, z: 5.44, sx: 0.6, sy: 0.72, sz: 0.88, color: HAIR },
    { x: -3.8, y: 5.5, z: 5.32, sx: 1.4, sy: 1.6, sz: 0.64, color: EYE_WHITE },
    { x: -2.3, y: 5.5, z: 5.34, sx: 1.6, sy: 1.6, sz: 0.68, color: EYE_IRIS },
    { x: -2.0, y: 5.9, z: 5.52, sx: 0.44, sy: 0.44, sz: 0.24, color: EYE_WHITE },
    { x: 3.8, y: 5.5, z: 5.32, sx: 1.4, sy: 1.6, sz: 0.64, color: EYE_WHITE },
    { x: 2.3, y: 5.5, z: 5.34, sx: 1.6, sy: 1.6, sz: 0.68, color: EYE_IRIS },
    { x: 2.0, y: 5.9, z: 5.52, sx: 0.44, sy: 0.44, sz: 0.24, color: EYE_WHITE },
  ];
  attachCachedPart('eyesOpen', eyesOpenGroup, eyesOpenBoxes, false);
  headGroup.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.011 * V, 0.017 * V, 0.041 * V);
  const eyesClosedBoxes: MicroVoxelBox[] = [
    { x: -3.0, y: 7.08, z: 5.42, sx: 3.3, sy: 0.84, sz: 0.84, color: HAIR },
    { x: 3.0, y: 7.08, z: 5.42, sx: 3.3, sy: 0.84, sz: 0.84, color: HAIR },
    { x: -3.0, y: 5.91, z: 5.3, sx: 3.0, sy: 0.78, sz: 0.6, color: SKIN },
    { x: 3.0, y: 5.91, z: 5.3, sx: 3.0, sy: 0.78, sz: 0.6, color: SKIN },
    { x: -3.0, y: 5.26, z: 5.36, sx: 3.08, sy: 0.52, sz: 0.72, color: EYELID_LINE },
    { x: 3.0, y: 5.26, z: 5.36, sx: 3.08, sy: 0.52, sz: 0.72, color: EYELID_LINE },
    { x: -3.0, y: 4.85, z: 5.3, sx: 3.0, sy: 0.3, sz: 0.6, color: SKIN_SHADE },
    { x: 3.0, y: 4.85, z: 5.3, sx: 3.0, sy: 0.3, sz: 0.6, color: SKIN_SHADE },
  ];
  attachCachedPart('eyesClosed', eyesClosedGroup, eyesClosedBoxes, false);
  eyesClosedGroup.visible = false;
  headGroup.add(eyesClosedGroup);

  bodyGroup.add(headGroup);

  // --- 4. ARTICULATED LEFT ARM (+X) + FORWARD-HELD KALASAG SHIELD ---
  const LEFT_SHOULDER_BASE_X = -0.36;
  const LEFT_SHOULDER_BASE_Z = 0.08;
  const LEFT_ELBOW_BASE_X = -1.14;
  const LEFT_ELBOW_BASE_Y = -0.34;

  const leftArmPivot = new THREE.Group();
  leftArmPivot.rotation.order = 'YXZ';
  leftArmPivot.position.set((7.1 + 0.029) * V, (22.2 + 0.037) * V, 0.013 * V);
  leftArmPivot.rotation.set(LEFT_SHOULDER_BASE_X, 0, LEFT_SHOULDER_BASE_Z);

  const leftUpperArmBoxes: MicroVoxelBox[] = [
    // Layered Brass War Pauldron
    { x: 0.5, y: -0.3, z: 0, sx: 4.8, sy: 0.8, sz: 6.0, color: CRIMSON },
    { x: 0.5, y: 1.0, z: 0, sx: 5.0, sy: 1.8, sz: 6.2, color: BRASS, finish: 'brass' },
    { x: 0.9, y: 2.45, z: 0, sx: 3.8, sy: 1.1, sz: 4.8, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 1.2, y: 3.3, z: 0, sx: 2.0, sy: 0.7, sz: 2.8, color: BRASS_DARK, finish: 'brass' },
    // Tattooed upper arm down to elbow
    { x: 0.3, y: -2.3, z: 0, sx: 3.5, sy: 3.2, sz: 3.6, color: SKIN },
    { x: 0.3, y: -2.6, z: 0, sx: 3.64, sy: 0.64, sz: 3.74, color: TATTOO },
    { x: 0.3, y: -4.1, z: 0, sx: 3.1, sy: 0.9, sz: 3.1, color: SKIN_SHADE },
  ];
  attachCachedPart('leftUpperArm', leftArmPivot, leftUpperArmBoxes, true);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.rotation.order = 'YXZ';
  leftElbowPivot.position.set((0.3 + 0.019) * V, (-4.0 + 0.023) * V, 0.029 * V);
  leftElbowPivot.rotation.set(LEFT_ELBOW_BASE_X, LEFT_ELBOW_BASE_Y, 0);

  const leftForearmBoxes: MicroVoxelBox[] = [
    // Forearm + engraved brass bracer
    { x: 0, y: -1.4, z: 0, sx: 3.2, sy: 2.3, sz: 3.3, color: SKIN },
    { x: 0, y: -3.445, z: 0, sx: 3.7, sy: 1.79, sz: 3.8, color: BRASS_DARK, finish: 'brass' },
    { x: 0, y: -3.445, z: 2.02, sx: 2.2, sy: 1.1, sz: 0.28, color: BRASS, finish: 'brass' },
    // Sculpted fist closed around the shield's vertical grip bar along local Z at (0, -5.3, 0)
    { x: 0.12, y: -4.63, z: 0, sx: 2.12, sy: 0.58, sz: 2.08, color: SKIN },
    { x: 0.82, y: -5.3, z: 0, sx: 0.88, sy: 0.76, sz: 2.08, color: SKIN },
    { x: 0.08, y: -6.0, z: 0, sx: 2.36, sy: 0.64, sz: 1.92, color: SKIN_SHADE },
    { x: -0.74, y: -5.3, z: 0, sx: 0.72, sy: 0.76, sz: 1.92, color: SKIN_SHADE },
    { x: -0.2, y: -4.64, z: 1.36, sx: 1.28, sy: 0.56, sz: 0.64, color: SKIN_LIGHT },
  ];
  attachCachedPart('leftForearm', leftElbowPivot, leftForearmBoxes, true);

  const shieldStandGroup = new THREE.Group();
  shieldStandGroup.position.set(0.013 * V, (-5.3 - 0.017) * V, 0.037 * V);
  shieldStandGroup.rotation.order = 'XYZ';
  shieldStandGroup.rotation.set(Math.PI / 2, 0, 0);

  const shieldFaceGroup = new THREE.Group();
  shieldFaceGroup.rotation.order = 'YXZ';
  shieldFaceGroup.rotation.set(0, 0.18, -0.14);

  const shieldBoxes: MicroVoxelBox[] = [
    // Rear hardwood grip handle passing cleanly along the fist's Z tunnel
    { x: 0, y: 0, z: 0, sx: 0.76, sy: 4.72, sz: 0.76, color: WOOD },
    // Upper & lower handle standoffs
    { x: 0, y: 2.0, z: 0.91, sx: 0.88, sy: 0.72, sz: 1.06, color: LEATHER_DARK },
    { x: 0, y: -2.0, z: 0.91, sx: 0.88, sy: 0.72, sz: 1.06, color: LEATHER_DARK },
    // 2x Hardwood Kalasag backing board & brass rim trim
    { x: 0, y: 0, z: 2.14, sx: 13.2, sy: 20.8, sz: 1.4, color: WOOD },
    // 2x Crimson lacquered front face & geometric corner chevrons
    { x: 0, y: 0, z: 3.19, sx: 11.6, sy: 19.2, sz: 0.9, color: CRIMSON },
    { x: -4.0, y: 6.4, z: 3.74, sx: 2.8, sy: 2.8, sz: 0.34, color: BRASS, finish: 'brass' },
    { x: 4.0, y: 6.4, z: 3.74, sx: 2.8, sy: 2.8, sz: 0.34, color: BRASS, finish: 'brass' },
    { x: -4.0, y: -6.4, z: 3.74, sx: 2.8, sy: 2.8, sz: 0.34, color: BRASS, finish: 'brass' },
    { x: 4.0, y: -6.4, z: 3.74, sx: 2.8, sy: 2.8, sz: 0.34, color: BRASS, finish: 'brass' },
    // Iconic top & bottom notched Kalasag swallowtail horns (2x)
    { x: -4.0, y: 12.2, z: 2.34, sx: 4.2, sy: 3.6, sz: 1.4, color: CRIMSON_DARK },
    { x: 4.0, y: 12.2, z: 2.34, sx: 4.2, sy: 3.6, sz: 1.4, color: CRIMSON_DARK },
    { x: -4.0, y: -12.2, z: 2.34, sx: 4.2, sy: 3.6, sz: 1.4, color: CRIMSON_DARK },
    { x: 4.0, y: -12.2, z: 2.34, sx: 4.2, sy: 3.6, sz: 1.4, color: CRIMSON_DARK },
    // Golden vertical ridge rib & multi-stepped brass sun-boss (2x)
    { x: 0, y: 0, z: 3.94, sx: 2.48, sy: 16.8, sz: 0.7, color: BRASS, finish: 'brass' },
    { x: 0, y: 0, z: 4.64, sx: 5.8, sy: 5.8, sz: 0.8, color: BRASS_BRIGHT, finish: 'brass' },
    { x: 0, y: 0, z: 5.18, sx: 2.6, sy: 2.6, sz: 0.4, color: CRIMSON_BRIGHT },
  ];
  attachCachedPart('shield', shieldFaceGroup, shieldBoxes, true);
  shieldStandGroup.add(shieldFaceGroup);
  leftElbowPivot.add(shieldStandGroup);
  leftArmPivot.add(leftElbowPivot);
  bodyGroup.add(leftArmPivot);

  // --- 5. ARTICULATED RIGHT ARM (-X) + GRIPPED SIBAT SPEAR ---
  const RIGHT_SHOULDER_BASE_X = -0.22;
  const RIGHT_SHOULDER_BASE_Z = -0.06;
  const RIGHT_ELBOW_BASE_X = -1.08;
  const RIGHT_ELBOW_BASE_Y = 0.08;

  const rightArmPivot = new THREE.Group();
  rightArmPivot.rotation.order = 'YXZ';
  rightArmPivot.position.set((-7.1 - 0.031) * V, (22.2 + 0.041) * V, -0.017 * V);
  rightArmPivot.rotation.set(RIGHT_SHOULDER_BASE_X, 0, RIGHT_SHOULDER_BASE_Z);

  const rightUpperArmBoxes: MicroVoxelBox[] = [
    // Stepped Brass War Pauldron
    { x: -0.5, y: -0.3, z: 0, sx: 4.8, sy: 0.8, sz: 6.0, color: CRIMSON },
    { x: -0.5, y: 1.0, z: 0, sx: 5.0, sy: 1.8, sz: 6.2, color: BRASS, finish: 'brass' },
    { x: -0.9, y: 2.45, z: 0, sx: 3.8, sy: 1.1, sz: 4.8, color: BRASS_BRIGHT, finish: 'brass' },
    { x: -1.2, y: 3.3, z: 0, sx: 2.0, sy: 0.7, sz: 2.8, color: BRASS_DARK, finish: 'brass' },
    // Tattooed upper arm down to elbow
    { x: -0.3, y: -2.3, z: 0, sx: 3.5, sy: 3.2, sz: 3.6, color: SKIN },
    { x: -0.3, y: -2.6, z: 0, sx: 3.64, sy: 0.64, sz: 3.74, color: TATTOO },
    { x: -0.3, y: -4.1, z: 0, sx: 3.1, sy: 0.9, sz: 3.1, color: SKIN_SHADE },
  ];
  attachCachedPart('rightUpperArm', rightArmPivot, rightUpperArmBoxes, true);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.rotation.order = 'YXZ';
  rightElbowPivot.position.set((-0.3 - 0.023) * V, (-4.0 + 0.029) * V, 0.031 * V);
  rightElbowPivot.rotation.set(RIGHT_ELBOW_BASE_X, RIGHT_ELBOW_BASE_Y, 0);

  const rightForearmBoxes: MicroVoxelBox[] = [
    // Forearm + engraved brass bracer
    { x: 0, y: -1.4, z: 0, sx: 3.2, sy: 2.3, sz: 3.3, color: SKIN },
    { x: 0, y: -3.445, z: 0, sx: 3.7, sy: 1.79, sz: 3.8, color: BRASS_DARK, finish: 'brass' },
    { x: 0, y: -3.445, z: 2.02, sx: 2.2, sy: 1.1, sz: 0.28, color: BRASS, finish: 'brass' },
    // Sculpted fist wrapped around the Sibat shaft channel along local Z at (0, -5.3, 0)
    { x: -0.16, y: -4.58, z: 0, sx: 2.12, sy: 0.48, sz: 2.08, color: SKIN },
    { x: -0.92, y: -5.3, z: 0, sx: 0.88, sy: 0.96, sz: 2.08, color: SKIN },
    { x: -0.08, y: -6.1, z: 0, sx: 2.56, sy: 0.64, sz: 1.92, color: SKIN_SHADE },
    { x: 0.84, y: -5.3, z: 0, sx: 0.72, sy: 0.96, sz: 1.92, color: SKIN_SHADE },
    { x: 0.2, y: -4.54, z: 1.36, sx: 1.28, sy: 0.56, sz: 0.64, color: SKIN_LIGHT },
  ];
  attachCachedPart('rightForearm', rightElbowPivot, rightForearmBoxes, true);

  const spearGroup = new THREE.Group();
  spearGroup.position.set(0.017 * V, (-5.3 - 0.019) * V, 0.043 * V);
  spearGroup.rotation.set(Math.PI / 2, 0, 0.05);

  const spearBoxes: MicroVoxelBox[] = [
    // Brass butt counterweight ferrule
    { x: 0, y: -12.3, z: 0, sx: 1.36, sy: 1.5, sz: 1.36, color: BRASS_DARK, finish: 'brass' },
    { x: 0, y: -13.3, z: 0, sx: 0.9, sy: 0.7, sz: 0.9, color: BRASS, finish: 'brass' },
    // Ironwood voxel shaft with leather grip wrap & brass rings
    { x: 0, y: 3.5, z: 0, sx: 0.96, sy: 30.1, sz: 0.96, color: WOOD },
    { x: 0, y: 1.4, z: 0, sx: 1.12, sy: 3.2, sz: 1.12, color: LEATHER_DARK },
    // Brass collar (crimson war tassel detached below)
    { x: 0, y: 19.5, z: 0, sx: 1.68, sy: 1.9, sz: 1.68, color: BRASS, finish: 'brass' },
    // Multi-stepped forged steel Sibat leaf spearhead
    { x: 0, y: 21.3, z: 0, sx: 2.6, sy: 1.7, sz: 1.2, color: STEEL, finish: 'steel' },
    { x: 0, y: 23.0, z: 0, sx: 3.1, sy: 1.7, sz: 1.0, color: STEEL_EDGE, finish: 'steel' },
    { x: 0, y: 24.64, z: 0, sx: 2.2, sy: 1.6, sz: 0.8, color: STEEL, finish: 'steel' },
    { x: 0, y: 26.14, z: 0, sx: 1.36, sy: 1.4, sz: 0.64, color: STEEL_EDGE, finish: 'steel' },
    { x: 0, y: 27.4, z: 0, sx: 0.68, sy: 1.12, sz: 0.52, color: STEEL_EDGE, finish: 'steel' },
  ];
  attachCachedPart('spear', spearGroup, spearBoxes, true);

  const spearTasselPivot = new THREE.Group();
  spearTasselPivot.rotation.order = 'YXZ';
  spearTasselPivot.position.set(0.011 * V, (19.0 + 0.013) * V, (0.88 + 0.017) * V);
  attachCachedPart(
    'spearTassel',
    spearTasselPivot,
    [
      { x: 0, y: -0.9, z: 0, sx: 0.44, sy: 2.2, sz: 0.44, color: CRIMSON_BRIGHT },
      { x: 0, y: -2.2, z: 0, sx: 0.52, sy: 0.7, sz: 0.52, color: CRIMSON },
    ],
    true
  );
  spearGroup.add(spearTasselPivot);
  const spearChain: THREE.Object3D[] = [bodyGroup, rightArmPivot, rightElbowPivot, spearGroup];

  rightElbowPivot.add(spearGroup);
  rightArmPivot.add(rightElbowPivot);
  bodyGroup.add(rightArmPivot);

  // Patrol waypoints inside PLAYER_DEPLOYMENT_ZONE
  const padX = Math.min(5, (zone.maxX - zone.minX) * 0.16);
  const padZ = Math.min(7, (zone.maxZ - zone.minZ) * 0.18);
  const xL = zone.minX + padX;
  const xR = zone.maxX - padX;
  const xM = (xL + xR) / 2;
  const z0 = zone.minZ + padZ;
  const z1 = zone.minZ + (zone.maxZ - zone.minZ) * 0.34;
  const z2 = zone.minZ + (zone.maxZ - zone.minZ) * 0.66;
  const z3 = zone.maxZ - padZ;

  const waypoints: Array<[number, number]> = [
    [xM, z1],
    [xR, z1],
    [xR, z0],
    [xL, z0],
    [xL, z2],
    [xR, z2],
    [xR, z3],
    [xL, z3],
  ];

  let posX = waypoints[0][0];
  let posZ = waypoints[0][1];
  let wpIdx = 1;
  let heading = Math.PI / 2;
  let walkPhase = 0;
  let pauseTimer = 0;
  let forceEyesClosed = false;
  let nextBlinkAt = 2.6;
  let blinkUntil = 0;

  group.position.set(posX, zone.groundY, posZ);
  group.rotation.y = heading;

  const impulseTracker = new MotionImpulseTracker();
  impulseTracker.reset(posX, posZ, heading);
  const windSample: SettlementWindSample = { windX: 0, windZ: 0, gust: 1 };
  const frontBahagSpring = createSpring2DState();
  const backBahagSpring = createSpring2DState();
  const leftTassetSpring = createSpring2DState();
  const rightTassetSpring = createSpring2DState();
  const hairTailSpring = createSpring2DState();
  const salakotCrestSpring = createSpring2DState();
  const spearTasselSpring = createSpring2DState();

  const updateWarriorSecondaryRig = (dt: number, elapsed: number, isWalking: boolean) => {
    const motion = impulseTracker.update(posX, posZ, heading, dt);
    sampleSettlementWind(posX, posZ, elapsed, 1.37, windSample);
    const [windLat, windFwd] = projectWorldVectorToLocal(
      windSample.windX,
      windSample.windZ,
      heading
    );

    const stride = isWalking ? Math.sin(walkPhase) : 0;
    const bounceDrive = isWalking ? Math.sin(walkPhase * 2) * 1.8 : 0;
    const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
    const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
    const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;

    const fwdTrail = motion.localFwdVel * 0.036 + motion.forwardAccel * 0.024;
    const latSway = -motion.localLatVel * 0.03 - motion.turnRate * 0.05;

    // Front & Back Bahag flaps (kicked outward by leg swing + wind ripple)
    const frontKick = isWalking ? Math.max(0, Math.abs(stride)) * 0.19 : 0;
    stepSpring2D(
      frontBahagSpring,
      dt,
      -frontKick + fwdTrail - windFwd * 0.09,
      latSway + windLat * 0.09 + Math.cos(elapsed * 2.3) * 0.02,
      motion.forwardAccel * 0.45 - bounceDrive * 0.7,
      -motion.turnRate * 0.65,
      clothPreset
    );
    frontBahagPivot.rotation.set(
      frontBahagSpring.angleX,
      frontBahagSpring.yaw * 0.3,
      frontBahagSpring.angleZ
    );

    const backKick = isWalking ? Math.abs(stride) * 0.14 : 0;
    stepSpring2D(
      backBahagSpring,
      dt,
      backKick + fwdTrail * 1.15 - windFwd * 0.11,
      latSway + windLat * 0.11 + Math.sin(elapsed * 2.1 + 0.7) * 0.025,
      motion.forwardAccel * 0.5 + bounceDrive * 0.8,
      -motion.turnRate * 0.7,
      clothPreset
    );
    backBahagPivot.rotation.set(
      backBahagSpring.angleX,
      backBahagSpring.yaw * 0.3,
      backBahagSpring.angleZ
    );

    // Side Leather Hip Tassets flared by hip swing & turn inertia
    stepSpring2D(
      leftTassetSpring,
      dt,
      fwdTrail * 0.7 + (isWalking ? stride * 0.12 : 0) - windFwd * 0.06,
      0.04 + (isWalking ? Math.abs(stride) * 0.09 : 0) + latSway * 0.7 + windLat * 0.06,
      motion.forwardAccel * 0.3,
      -motion.turnRate * 0.45,
      leatherPreset
    );
    leftTassetPivot.rotation.set(leftTassetSpring.angleX, 0, leftTassetSpring.angleZ);

    stepSpring2D(
      rightTassetSpring,
      dt,
      fwdTrail * 0.7 - (isWalking ? stride * 0.12 : 0) - windFwd * 0.06,
      -0.04 - (isWalking ? Math.abs(stride) * 0.09 : 0) + latSway * 0.7 + windLat * 0.06,
      motion.forwardAccel * 0.3,
      -motion.turnRate * 0.45,
      leatherPreset
    );
    rightTassetPivot.rotation.set(rightTassetSpring.angleX, 0, rightTassetSpring.angleZ);

    // Warrior back hair war-tail & Salakot horsehair crest
    stepSpring2D(
      hairTailSpring,
      dt,
      fwdTrail * 1.1 - windFwd * 0.12 + (isWalking ? 0.12 : 0.02),
      latSway * 1.1 + windLat * 0.12 + Math.sin(elapsed * 3.1) * 0.03,
      motion.forwardAccel * 0.55 + bounceDrive * 0.9,
      -motion.turnRate * 0.75,
      plumePreset
    );
    hairTailPivot.rotation.set(hairTailSpring.angleX, hairTailSpring.yaw * 0.25, hairTailSpring.angleZ);

    stepSpring2D(
      salakotCrestSpring,
      dt,
      fwdTrail * 0.85 - windFwd * 0.11 + Math.sin(elapsed * 4.4) * 0.03,
      latSway * 0.9 + windLat * 0.1,
      motion.forwardAccel * 0.4 - bounceDrive * 0.75,
      -motion.turnRate * 0.6,
      plumePreset
    );
    salakotCrestPivot.rotation.set(
      salakotCrestSpring.angleX,
      salakotCrestSpring.yaw * 0.3,
      salakotCrestSpring.angleZ
    );

    // Sibat Spear Crimson War Tassel (gravity-aligned pendulum dangling under spear collar)
    stepSpring2D(
      spearTasselSpring,
      dt,
      fwdTrail * 1.2 - windFwd * 0.14 + Math.sin(elapsed * 3.6 + 0.5) * 0.04,
      latSway * 1.1 + windLat * 0.14 + Math.cos(elapsed * 2.8) * 0.04,
      motion.forwardAccel * 0.6 + (isWalking ? Math.cos(walkPhase) * 1.5 : 0),
      -motion.turnRate * 0.8,
      plumePreset
    );
    applyGravityPendulumSpringPivot(
      spearTasselPivot,
      spearChain,
      spearTasselSpring.angleX,
      spearTasselSpring.angleZ,
      0.86
    );
  };

  updateWarriorSecondaryRig(0, 0, false);

  return {
    group,
    hitMesh,
    getPosition: (out: THREE.Vector3) => out.set(posX, zone.groundY, posZ),
    getHeading: () => heading,
    setForceEyesClosed: (closed: boolean) => {
      forceEyesClosed = closed;
      eyesOpenGroup.visible = !closed;
      eyesClosedGroup.visible = closed;
    },
    update: (dt: number, elapsed: number) => {
      if (elapsed >= nextBlinkAt) {
        blinkUntil = elapsed + 0.18;
        nextBlinkAt = elapsed + 2.8 + ((Math.sin(elapsed * 13.7) * 0.5 + 0.5) * 2.2);
      }
      const shouldCloseEyes = forceEyesClosed || elapsed < blinkUntil;
      if (eyesClosedGroup.visible !== shouldCloseEyes) {
        eyesOpenGroup.visible = !shouldCloseEyes;
        eyesClosedGroup.visible = shouldCloseEyes;
      }

      if (pauseTimer > 0) {
        pauseTimer = Math.max(0, pauseTimer - dt);
        const damp = 1 - Math.exp(-10 * dt);
        leftLegPivot.rotation.x *= 1 - damp;
        rightLegPivot.rotation.x *= 1 - damp;
        leftArmPivot.rotation.x += (LEFT_SHOULDER_BASE_X - leftArmPivot.rotation.x) * damp;
        leftElbowPivot.rotation.x += (LEFT_ELBOW_BASE_X - leftElbowPivot.rotation.x) * damp;
        rightArmPivot.rotation.x += (RIGHT_SHOULDER_BASE_X - rightArmPivot.rotation.x) * damp;
        rightElbowPivot.rotation.x += (RIGHT_ELBOW_BASE_X - rightElbowPivot.rotation.x) * damp;
        headGroup.rotation.y = Math.sin(elapsed * 2.4) * 0.14;
        const curStrideRatio = Math.abs(leftLegPivot.rotation.x) / 0.62;
        bodyGroup.position.y =
          WARRIOR_REST_Y +
          curStrideRatio * 0.14 +
          (0.5 + 0.5 * Math.sin(elapsed * 3.0)) * 0.03;
        updateWarriorSecondaryRig(dt, elapsed, false);
        return;
      }

      const [tx, tz] = waypoints[wpIdx];
      const dx = tx - posX;
      const dz = tz - posZ;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        wpIdx = (wpIdx + 1) % waypoints.length;
        pauseTimer = 0.45;
        updateWarriorSecondaryRig(dt, elapsed, false);
        return;
      }

      const speed = 6.2;
      const step = Math.min(dist, speed * dt);
      posX += (dx / dist) * step;
      posZ += (dz / dist) * step;

      const targetHeading = Math.atan2(dx, dz);
      let diff = targetHeading - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      heading += diff * (1 - Math.exp(-10 * dt));

      walkPhase += dt * 8.4;
      const stride = Math.sin(walkPhase);
      leftLegPivot.rotation.x = stride * 0.62;
      rightLegPivot.rotation.x = -stride * 0.62;
      leftArmPivot.rotation.x = LEFT_SHOULDER_BASE_X - stride * 0.14;
      leftElbowPivot.rotation.x = LEFT_ELBOW_BASE_X + stride * 0.06;
      rightArmPivot.rotation.x = RIGHT_SHOULDER_BASE_X + stride * 0.18;
      rightElbowPivot.rotation.x = RIGHT_ELBOW_BASE_X - stride * 0.09;
      headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.06;
      bodyGroup.position.y = WARRIOR_REST_Y + Math.abs(stride) * 0.14;

      group.position.set(posX, zone.groundY, posZ);
      group.rotation.y = heading;
      updateWarriorSecondaryRig(dt, elapsed, true);
    },
    dispose: () => {},
  };
}
