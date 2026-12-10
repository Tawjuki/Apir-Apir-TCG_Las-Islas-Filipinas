import * as THREE from 'three';
import {
  createMythicScaffold,
  evalBeatStrikeEnvelope,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import {
  buildCrystalPrismGrid,
  buildSeaVortexRibbonGrid,
  buildStarletDiamondGrid,
} from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Bakunawa (The Moon-Eating Sea-Serpent of Philippine Mythology).
 * Built as a true wingless, limbless colossal sea-serpent rising in sweeping S-coils from a clean
 * lunar-tide vortex on U = 0.145 micro-voxel grid (~98 voxels tall = 14.21u, 4x arena scale),
 * with curved swept sea-dragon horns, solid continuous eclipse ring, and unobstructed viper face.
 */
export function createMythicHeroBakunawa(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean,
  maxAnisotropy?: number
): MythicHeroVisual {
  const U = 0.145;
  const scaffold = createMythicScaffold({
    id: 'bakunawa',
    name: 'Bakunawa',
    title: 'Mythic Moon-Eater',
    podiumCenter,
    castShadow,
    emissiveHex: 0x52dcff,
    emissiveIntensity: 1.45,
    shadowRadius: 5.4,
    hitBounds: { w: 11.4, h: 15.0, d: 11.8, y: 7.2, z: 0.2 },
    inspectCenterY: 7.1,
    inspectDefaultDistance: 24.5,
    inspectMinDistance: 7.5,
    inspectMaxDistance: 46.0,
    maxAnisotropy,
  });
  const { rootBody, attachVoxelGridLazy, materials } = scaffold;

  const SCALE_ABYSS = 0x0a1c2b;
  const SCALE_DEEP = 0x123147;
  const SCALE_MID = 0x1b4b69;
  const SCALE_BRIGHT = 0x2a7091;
  const FIN_TEAL = 0x228287;
  const FIN_JADE = 0x3eb89a;
  const FIN_MINT = 0x72ebc4;
  const BELLY_PEARL = 0xe4eff7;
  const BELLY_SILVER = 0xb5cde0;
  const FANG_IVORY = 0xfaf6ec;
  const BRASS = 0xdba544;
  const BRASS_BRIGHT = 0xf7d67e;
  const MOON_CYAN = 0x76efff;
  const MOON_CORE = 0xeefcff;
  const EYELID_DARK = 0x081520;

  // =========================================================================
  // 1. CLEAN SWIRLING LUNAR-TIDE WATER VORTEX (no isolated single-voxel dots!)
  // =========================================================================
  const tideWakeGroup = new THREE.Group();
  tideWakeGroup.position.set(0.011 * U, 0.013 * U, 0.017 * U);
  attachVoxelGridLazy(tideWakeGroup, () => {
    const wakeGrid = new VoxelSculptGrid();
    for (let arm = 0; arm < 4; arm++) {
      const baseAngle = (arm / 4) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 5; s++) {
        const t = s / 5;
        const r = 11 + t * 14;
        const a = baseAngle + t * 1.25;
        pts.push({
          x: Math.cos(a) * r,
          y: 1 + t * 2.4,
          z: Math.sin(a) * r,
          rx: 1.5 - t * 0.5,
          ry: 0.9 - t * 0.25,
          rz: 1.5 - t * 0.5,
        });
      }
      wakeGrid.fillSpline(
        pts,
        (_x, _y, _z, u) => (u > 0.85 ? MOON_CYAN : u > 0.5 ? FIN_JADE : SCALE_MID),
        (_x, _y, _z, u) => (u > 0.85 ? 'emissive' : u > 0.4 ? 'fin' : 'scale'),
        8
      );
    }
    return wakeGrid;
  }, U);
  rootBody.add(tideWakeGroup);

  // =========================================================================
  // 2. LOWER COILED SERPENTINE TAIL & RIBBON OAR-FIN
  // =========================================================================
  const JOINT_Y = 22 * U;
  const JOINT_Z = -6 * U;

  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.019 * U, JOINT_Y + 0.029 * U, JOINT_Z - 0.023 * U);
  attachVoxelGridLazy(tailPivot, () => {
    const tailGrid = new VoxelSculptGrid();

    const tailCurve = [
      { x: 0, y: 0, z: 0, rx: 4.7, ry: 4.4, rz: 4.7 },
      { x: -11, y: -5, z: -3, rx: 4.4, ry: 4.0, rz: 4.4 },
      { x: -19, y: -11, z: 8, rx: 3.9, ry: 3.6, rz: 3.9 },
      { x: -10, y: -15, z: 22, rx: 3.4, ry: 3.1, rz: 3.4 },
      { x: 7, y: -16, z: 23, rx: 2.9, ry: 2.7, rz: 2.9 },
      { x: 20, y: -13, z: 11, rx: 2.5, ry: 2.3, rz: 2.5 },
      { x: 18, y: -6, z: -6, rx: 2.0, ry: 1.9, rz: 2.0 },
      { x: 8, y: 2, z: -16, rx: 1.4, ry: 1.5, rz: 1.4 },
    ];
    tailGrid.fillSpline(
      tailCurve,
      (x, y, z, t, ny) => {
        if (Math.abs((t * 18) % 3) < 0.32) return BRASS;
        if (ny < -0.35) return Math.abs(Math.round(x + z)) % 2 === 0 ? BELLY_PEARL : BELLY_SILVER;
        const scaleDiamond = (Math.abs(Math.round(x)) + Math.abs(Math.round(y)) + Math.abs(Math.round(z))) % 4 === 0;
        return scaleDiamond ? SCALE_BRIGHT : ny > 0.35 ? SCALE_MID : SCALE_DEEP;
      },
      (_x, _y, _z, t, ny) => {
        if (Math.abs((t * 18) % 3) < 0.32) return 'brass';
        return ny < -0.35 ? 'fin' : 'scale';
      },
      12
    );

    tailGrid.fillSpline(
      [
        { x: 0, y: 5.2, z: -1.5, rx: 0.65, ry: 1.7, rz: 0.65 },
        { x: -12.5, y: -0.5, z: -5, rx: 0.65, ry: 1.6, rz: 0.65 },
        { x: -21.5, y: -7.0, z: 8, rx: 0.65, ry: 1.5, rz: 0.65 },
        { x: -11.5, y: -11.5, z: 24, rx: 0.6, ry: 1.4, rz: 0.6 },
        { x: 7.5, y: -12.5, z: 25, rx: 0.55, ry: 1.3, rz: 0.55 },
        { x: 22.0, y: -9.5, z: 11.5, rx: 0.5, ry: 1.2, rz: 0.5 },
        { x: 19.5, y: -3.0, z: -7.5, rx: 0.48, ry: 1.2, rz: 0.48 },
        { x: 8.5, y: 4.5, z: -17.5, rx: 0.45, ry: 1.3, rz: 0.45 },
      ],
      (_x, _y, _z, u) => (u > 0.8 ? MOON_CYAN : lerpHex(FIN_TEAL, FIN_MINT, u)),
      (_x, _y, _z, u) => (u > 0.8 ? 'emissive' : 'fin'),
      10
    );

    tailGrid.fillSpline(
      [
        { x: 8, y: 2, z: -16, rx: 0.65, ry: 2.1, rz: 0.85 },
        { x: 4, y: 7.5, z: -19.5, rx: 0.55, ry: 3.3, rz: 1.4 },
        { x: 1, y: 12.0, z: -21.5, rx: 0.45, ry: 2.0, rz: 1.1 },
      ],
      (_x, _y, _z, u) => (u > 0.75 ? MOON_CYAN : lerpHex(FIN_JADE, FIN_MINT, u)),
      (_x, _y, _z, u) => (u > 0.75 ? 'emissive' : 'fin'),
      8
    );

    return tailGrid;
  }, U);
  rootBody.add(tailPivot);

  // =========================================================================
  // 3. SINUOUS ASCENDING SERPENT BODY & DEEP S-ARCHED NECK
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0.023 * U, JOINT_Y + 0.041 * U, JOINT_Z + 0.019 * U);
  attachVoxelGridLazy(torsoPivot, () => {
    const torsoGrid = new VoxelSculptGrid();

    torsoGrid.fillSpline(
      [
        { x: 0, y: 0, z: 0, rx: 4.7, ry: 4.5, rz: 4.7 },
        { x: 8.5, y: 9, z: 3.0, rx: 4.3, ry: 4.1, rz: 4.3 },
        { x: 9.0, y: 19, z: 9.5, rx: 3.9, ry: 3.8, rz: 3.9 },
        { x: -1.5, y: 29, z: 7.0, rx: 3.5, ry: 3.4, rz: 3.5 },
        { x: -5.5, y: 38, z: -2.0, rx: 3.1, ry: 3.0, rz: 3.1 },
        { x: 0, y: 47.5, z: 10.5, rx: 3.1, ry: 3.0, rz: 3.3 },
      ],
      (x, y, z, t, _ny, nz) => {
        if (nz > 0.42) {
          return Math.abs(Math.round(y)) % 3 === 0 ? BELLY_SILVER : BELLY_PEARL;
        }
        if (Math.abs((t * 16) % 3) < 0.24) return BRASS;
        const diamond = (Math.abs(Math.round(x)) + Math.abs(Math.round(y)) + Math.abs(Math.round(z))) % 4 === 0;
        return diamond ? SCALE_BRIGHT : nz < -0.45 ? SCALE_MID : SCALE_DEEP;
      },
      (_x, _y, _z, t, _ny, nz) => {
        if (Math.abs((t * 16) % 3) < 0.24) return 'brass';
        return nz > 0.42 ? 'fin' : 'scale';
      },
      14
    );

    torsoGrid.fillSpline(
      [
        { x: 0, y: 2, z: -5.0, rx: 0.6, ry: 1.5, rz: 2.2 },
        { x: 8.5, y: 10, z: -1.8, rx: 0.6, ry: 1.5, rz: 2.3 },
        { x: 9.0, y: 20, z: 5.0, rx: 0.55, ry: 1.5, rz: 2.3 },
        { x: -1.5, y: 30, z: 2.5, rx: 0.55, ry: 1.5, rz: 2.4 },
        { x: -5.5, y: 39, z: -6.2, rx: 0.5, ry: 1.5, rz: 2.5 },
        { x: 0, y: 47.5, z: 6.2, rx: 0.5, ry: 1.4, rz: 2.2 },
      ],
      (_x, _y, _z, u) => (u > 0.86 || Math.sin(u * 20) > 0.85 ? MOON_CYAN : lerpHex(FIN_TEAL, FIN_MINT, 0.5 + 0.5 * Math.sin(u * 14))),
      (_x, _y, _z, u) => (u > 0.86 || Math.sin(u * 20) > 0.85 ? 'emissive' : 'fin'),
      13
    );

    for (const side of [-1, 1] as const) {
      torsoGrid.fillBox(-3.5 + side * 3, 38, -2, -3.5 + side * 3, 39, -1, MOON_CYAN, 'emissive');
      torsoGrid.fillBox(-2.0 + side * 3, 42, 3, -2.0 + side * 3, 43, 4, MOON_CYAN, 'emissive');
    }

    torsoGrid.fillEllipsoid(0, 46.8, 9.8, 3.6, 0.9, 3.8, BRASS, 'brass');
    torsoGrid.set(0, 46, 13, MOON_CORE, 'emissive');

    return torsoGrid;
  }, U);
  rootBody.add(torsoPivot);

  // =========================================================================
  // 4. SLEEK VIPER / SEA-SERPENT HEAD, ORGANIC CURVED HORNS & FRILL CREST
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0.031 * U, (48 + 0.037) * U, (11.5 + 0.029) * U);
  attachVoxelGridLazy(headPivot, () => {
    const headGrid = new VoxelSculptGrid();

    headGrid.fillEllipsoid(0, 3.8, 1.0, 5.2, 3.8, 6.0, (_x, y) => (y > 5.4 ? SCALE_BRIGHT : SCALE_DEEP), 'scale');
    headGrid.fillSpline(
      [
        { x: 0, y: 3.4, z: 4.5, rx: 4.4, ry: 2.5, rz: 3.4 },
        { x: 0, y: 3.1, z: 10.5, rx: 3.5, ry: 2.1, rz: 3.2 },
        { x: 0, y: 3.2, z: 16.5, rx: 2.6, ry: 1.9, rz: 2.4 },
      ],
      (_x, y, _z, _u, ny) => (ny > 0.5 || y > 4.6 ? SCALE_BRIGHT : SCALE_MID),
      'scale',
      10
    );
    headGrid.fillSpline(
      [
        { x: 0, y: 5.7, z: 6.0, rx: 1.3, ry: 0.65, rz: 1.4 },
        { x: 0, y: 5.1, z: 11.5, rx: 1.0, ry: 0.6, rz: 1.4 },
        { x: 0, y: 4.8, z: 16.0, rx: 0.8, ry: 0.55, rz: 1.0 },
      ],
      FIN_JADE,
      'fin',
      7
    );

    for (const side of [-1, 1] as const) {
      headGrid.fillSpline(
        [
          { x: side * 2.6, y: 5.6, z: 8.5, rx: 1.1, ry: 0.75, rz: 1.5 },
          { x: side * 4.4, y: 6.0, z: 4.5, rx: 1.2, ry: 0.85, rz: 1.8 },
          { x: side * 5.4, y: 6.7, z: 0.5, rx: 0.85, ry: 0.8, rz: 1.4 },
        ],
        (_x, _y, _z, u) => (u > 0.72 ? BRASS_BRIGHT : SCALE_BRIGHT),
        (_x, _y, _z, u) => (u > 0.72 ? 'brass' : 'scale'),
        7
      );
      headGrid.set(side * 2, 4, 18, BRASS, 'brass');
      headGrid.set(side * 2, 4, 19, MOON_CYAN, 'emissive');
      headGrid.fillBox(side * 3, 3, 4, side * 3, 4, 7, SCALE_ABYSS, 'scale');
    }
    headGrid.carveBox(4, 3, 4, 5, 4, 7);
    headGrid.carveBox(-5, 3, 4, -4, 4, 7);

    for (const side of [-1, 1] as const) {
      headGrid.fillSpline(
        [
          { x: side * 2.7, y: 2.2, z: 15.0, rx: 0.55, ry: 0.55, rz: 0.55 },
          { x: side * 6.8, y: 0.8, z: 13.0, rx: 0.5, ry: 0.5, rz: 0.5 },
          { x: side * 10.6, y: -1.4, z: 8.5, rx: 0.48, ry: 0.48, rz: 0.48 },
          { x: side * 12.2, y: -3.4, z: 3.5, rx: 0.42, ry: 0.42, rz: 0.42 },
        ],
        (_x, _y, _z, u) => (u > 0.8 ? MOON_CYAN : BRASS_BRIGHT),
        (_x, _y, _z, u) => (u > 0.8 ? 'emissive' : 'brass'),
        9
      );

      headGrid.fillSpline(
        [
          { x: side * 4.8, y: 3.8, z: 0.0, rx: 0.85, ry: 1.9, rz: 1.0 },
          { x: side * 8.6, y: 4.8, z: -2.6, rx: 0.75, ry: 2.4, rz: 0.9 },
          { x: side * 11.5, y: 6.2, z: -5.0, rx: 0.5, ry: 1.5, rz: 0.55 },
        ],
        (_x, _y, _z, u) => (u > 0.72 ? FIN_MINT : FIN_TEAL),
        'fin',
        7
      );
    }

    const upperFangZ = [15.8, 12.8, 9.8, 6.8];
    for (let fi = 0; fi < upperFangZ.length; fi++) {
      const fz = upperFangZ[fi];
      const len = fi === 0 ? 2.8 : 1.3;
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * 2.0,
          1.2,
          fz,
          side * 2.0,
          1.2 - len,
          fz - 0.2,
          0.5,
          0.5,
          0.5,
          0.35,
          0.35,
          0.35,
          FANG_IVORY,
          'fin',
          0.38
        );
      }
    }

    // Forehead Moon Crest Jewel, Low Dorsal Fin-Comb & Organic Swept Sea-Dragon Horns
    headGrid.fillEllipsoid(0, 7.8, 4.2, 1.5, 1.5, 1.0, BRASS_BRIGHT, 'brass');
    headGrid.fillEllipsoid(0, 8.0, 5.0, 0.8, 0.85, 0.6, MOON_CORE, 'emissive');
    headGrid.fillSpline(
      [
        { x: 0, y: 7.4, z: 0.5, rx: 0.7, ry: 1.6, rz: 1.2 },
        { x: 0, y: 11.5, z: -3.5, rx: 0.6, ry: 2.0, rz: 1.2 },
        { x: 0, y: 15.5, z: -7.5, rx: 0.45, ry: 1.4, rz: 0.9 },
      ],
      (_x, _y, _z, u) => (u > 0.7 ? FIN_MINT : FIN_JADE),
      'fin',
      7
    );

    for (const side of [-1, 1] as const) {
      headGrid.fillSpline(
        [
          { x: side * 3.4, y: 7.4, z: 0.0, rx: 1.25, ry: 1.2, rz: 1.25 },
          { x: side * 6.8, y: 14.0, z: -3.5, rx: 1.05, ry: 1.0, rz: 1.05 },
          { x: side * 8.6, y: 22.0, z: -7.5, rx: 0.85, ry: 0.85, rz: 0.85 },
          { x: side * 7.5, y: 28.0, z: -10.5, rx: 0.55, ry: 0.65, rz: 0.55 },
        ],
        (_x, y) => (y > 24 ? MOON_CYAN : y > 16 ? BRASS_BRIGHT : BRASS),
        (_x, y) => (y > 24 ? 'emissive' : 'brass'),
        10
      );
    }

    return headGrid;
  }, U);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.041 * U, 0.017 * U, 0.043 * U);
  attachVoxelGridLazy(eyesOpenGroup, () => {
    const eyesOpenGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      const ex = side * 4;
      eyesOpenGrid.set(ex, 4, 7, MOON_CYAN, 'emissive');
      eyesOpenGrid.set(ex, 3, 7, MOON_CYAN, 'emissive');
      eyesOpenGrid.set(ex, 4, 6, EYELID_DARK, 'scale');
      eyesOpenGrid.set(ex, 3, 6, EYELID_DARK, 'scale');
      eyesOpenGrid.set(ex, 4, 5, MOON_CORE, 'emissive');
      eyesOpenGrid.set(ex, 3, 5, MOON_CYAN, 'emissive');
      eyesOpenGrid.set(ex, 4, 4, MOON_CYAN, 'emissive');
      eyesOpenGrid.set(ex, 3, 4, SCALE_DEEP, 'scale');
    }
    return eyesOpenGrid;
  }, U);
  headPivot.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.041 * U, 0.017 * U, 0.043 * U);
  attachVoxelGridLazy(eyesClosedGroup, () => {
    const eyesClosedGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesClosedGrid.fillBox(side * 4, 4, 4, side * 4, 4, 7, SCALE_MID, 'scale');
      eyesClosedGrid.fillBox(side * 4, 3, 4, side * 4, 3, 7, EYELID_DARK, 'scale');
    }
    return eyesClosedGrid;
  }, U);
  eyesClosedGroup.visible = false;
  headPivot.add(eyesClosedGroup);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(-0.017 * U, (0.8 + 0.023) * U, (3.5 + 0.037) * U);
  attachVoxelGridLazy(jawPivot, () => {
    const jawGrid = new VoxelSculptGrid();
    jawGrid.fillSpline(
      [
        { x: 0, y: -1.1, z: 0.0, rx: 3.6, ry: 1.3, rz: 2.0 },
        { x: 0, y: -1.3, z: 6.5, rx: 2.9, ry: 1.15, rz: 2.2 },
        { x: 0, y: -1.1, z: 12.2, rx: 2.1, ry: 1.05, rz: 1.8 },
      ],
      (_x, _y, _z, _u, ny) => (ny < -0.4 ? BELLY_SILVER : SCALE_ABYSS),
      'scale',
      8
    );
    jawGrid.fillTaperedSegment(0, -2.0, 9.0, 0, -4.8, 5.0, 0.7, 0.8, 1.1, 0.4, 0.4, 0.4, FIN_JADE, 'fin', 0.45);
    for (const fz of [11.8, 8.2, 5.2]) {
      const fh = fz > 10 ? 2.2 : 1.2;
      for (const side of [-1, 1] as const) {
        jawGrid.fillTaperedSegment(
          side * 1.8,
          0.0,
          fz,
          side * 1.8,
          fh,
          fz + 0.1,
          0.45,
          0.45,
          0.45,
          0.35,
          0.35,
          0.35,
          FANG_IVORY,
          'fin',
          0.38
        );
      }
    }
    jawGrid.fillEllipsoid(0, 0.1, 4.2, 1.8, 0.7, 2.8, MOON_CYAN, 'emissive');
    return jawGrid;
  }, U);
  headPivot.add(jawPivot);
  torsoPivot.add(headPivot);

  // =========================================================================
  // 5. BITTEN CRESCENT MOON SHARD & ABYSSAL SEA-VORTEX RIBBONS BEFORE JAWS
  // =========================================================================
  const moonOrbGroup = new THREE.Group();
  const MOON_BASE_X = (2.0 + 0.013) * U;
  const MOON_BASE_Y = (40.5 + 0.053) * U;
  const MOON_BASE_Z = (36.0 + 0.011) * U;
  moonOrbGroup.position.set(MOON_BASE_X, MOON_BASE_Y, MOON_BASE_Z);
  attachVoxelGridLazy(moonOrbGroup, () => {
    const orbGrid = new VoxelSculptGrid();
    // Half-devoured glowing crescent moon shard with jagged bite fracture & luminous silver veins
    orbGrid.fillEllipsoid(
      0,
      0,
      0,
      3.8,
      4.0,
      3.4,
      (x, y, z) => {
        // Carve serrated serpent bite out of upper-right quadrant
        const bite = Math.hypot(x - 2.3, y - 1.2, z - 0.8) < 2.9;
        if (bite) return 0;
        const c1 = Math.hypot(x + 1.2, y - 1.2, z - 2.2) < 1.1;
        if (c1) return BELLY_SILVER;
        return Math.abs(x - 0.4) < 0.7 ? MOON_CORE : MOON_CYAN;
      },
      (x, y, z) => {
        const c1 = Math.hypot(x + 1.2, y - 1.2, z - 2.2) < 1.1;
        return c1 ? 'brass' : 'emissive';
      }
    );
    // Remove zero-colored carved bite voxels cleanly
    for (let x = -4; x <= 4; x++) {
      for (let y = -4; y <= 4; y++) {
        for (let z = -4; z <= 4; z++) {
          if (Math.hypot(x - 2.3, y - 1.2, z - 0.8) < 2.9) {
            orbGrid.unset(x, y, z);
          }
        }
      }
    }
    return orbGrid;
  }, U);

  // Swirling helical ocean-tide ribbons spiraling around the bitten moon shard
  const tideVortexGroup = new THREE.Group();
  tideVortexGroup.position.set(0.007 * U, 0.047 * U, 0.019 * U);
  attachVoxelGridLazy(
    tideVortexGroup,
    () =>
      buildSeaVortexRibbonGrid({
        radiusBase: 5.0,
        radiusTop: 6.8,
        height: 8.6,
        ribbonCount: 3,
        turns: 0.75,
        colorDeep: MOON_CYAN,
        colorFoam: MOON_CORE,
        finishDeep: 'emissive',
      }),
    U
  );
  moonOrbGroup.add(tideVortexGroup);

  // Broken glowing moon-rock splinters drifting off the bitten fracture
  const moonSplinters: Array<{ node: THREE.Group; phaseOffset: number; radius: number }> = [];
  for (let i = 0; i < 2; i++) {
    const sp = new THREE.Group();
    sp.position.set(Math.cos(i * Math.PI) * 5.8 * U, (i - 0.5) * 2.2 * U, Math.sin(i * Math.PI) * 5.8 * U);
    attachVoxelGridLazy(
      sp,
      () =>
        buildCrystalPrismGrid({
          radius: 0.9,
          halfHeight: 1.6,
          colorCore: MOON_CORE,
          colorFacet: MOON_CYAN,
          colorTip: BELLY_SILVER,
          finish: 'emissive',
        }),
      U
    );
    moonOrbGroup.add(sp);
    moonSplinters.push({ node: sp, phaseOffset: i * Math.PI, radius: 5.8 + i * 0.8 });
  }

  const moonDroplets: Array<{ node: THREE.Group; phaseOffset: number }> = [];
  for (let i = 0; i < 3; i++) {
    const droplet = new THREE.Group();
    droplet.position.set(Math.cos(i * 2.1) * 8.4 * U, 0, Math.sin(i * 2.1) * 8.4 * U);
    attachVoxelGridLazy(
      droplet,
      () => buildStarletDiamondGrid(MOON_CORE, i % 2 === 0 ? MOON_CYAN : BRASS_BRIGHT),
      U
    );
    moonOrbGroup.add(droplet);
    moonDroplets.push({ node: droplet, phaseOffset: i * ((Math.PI * 2) / 3) });
  }
  torsoPivot.add(moonOrbGroup);

  const tailSpring = createSpring2DState();
  const jawSpring = createSpring2DState(0.26, 0, 0);
  const windSample = { windX: 0, windZ: 0, gust: 0 };
  const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
  const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
  const baseShadowR = scaffold.shadowMesh.scale.x || 5.4;
  const attackEnv = { anticipation: 0, strike: 0, recoil: 0, progress: 0, beatIndex: 0 };
  let walkBlend = 0;
  let attackBlend = 0;
  let defeatBlend = 0;

  return scaffold.finalize(
    eyesOpenGroup,
    eyesClosedGroup,
    (dt, elapsed, animState, animElapsed) => {
      const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
      const damp = (cur: number, tgt: number, rate: number) =>
        safeDt <= 0 ? tgt : cur + (tgt - cur) * (1 - Math.exp(-rate * safeDt));

      walkBlend = damp(walkBlend, animState === 'walk' ? 1 : 0, 9.5);
      attackBlend = damp(attackBlend, animState === 'attack' ? 1 : 0, 14.0);
      defeatBlend = damp(defeatBlend, animState === 'defeat' ? 1 : 0, 7.5);
      const defeatDrop = animState === 'defeat' ? Math.min(1, animElapsed / 0.52) * defeatBlend : defeatBlend;

      // Reset base pivots before layering articulated pose
      rootBody.position.set(0, 0, 0);
      rootBody.rotation.set(0, 0, 0);
      torsoPivot.position.set(0.023 * U, JOINT_Y + 0.041 * U, JOINT_Z + 0.019 * U);
      torsoPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      tailPivot.position.set(-0.019 * U, JOINT_Y + 0.029 * U, JOINT_Z - 0.023 * U);
      tailPivot.rotation.set(0, 0, 0);
      moonOrbGroup.position.set(MOON_BASE_X, MOON_BASE_Y, MOON_BASE_Z);
      tideWakeGroup.position.set(-0.011 * U, (1.0 + 0.017) * U, -0.013 * U);
      tideWakeGroup.scale.set(1, 1, 1);

      // Base idle breath
      const wave = Math.sin(elapsed * 2.2);
      const cosWave = Math.cos(elapsed * 2.2);
      const idleScale = Math.max(0, 1 - defeatDrop * 0.9);
      let torsoY = JOINT_Y + 0.041 * U + wave * 1.15 * U * idleScale;
      let torsoZ = JOINT_Z + 0.019 * U;
      let torsoRotX = cosWave * 0.045 * idleScale;
      let torsoRotY = Math.sin(elapsed * 1.15) * 0.1 * idleScale;
      let torsoRotZ = Math.cos(elapsed * 1.15) * 0.045 * idleScale;
      let headRotX = Math.sin(elapsed * 1.4 - 0.5) * 0.06 * idleScale;
      let headRotY = Math.sin(elapsed * 1.15 + 0.4) * 0.11 * idleScale;
      let tailTargetPitch = -cosWave * 0.035;
      let tailTargetYaw = Math.sin(elapsed * 1.15 - 0.7) * 0.14;
      let tailTargetRoll = 0;
      let jawTarget = 0.14 + (0.5 + 0.5 * Math.sin(elapsed * 1.6)) * 0.25;
      let bodyLiftY = 0;

      // Flying walk: Bakunawa rises airborne and glides in an undulating sky S-wave
      if (walkBlend > 0.002) {
        const w = walkBlend;
        const flyTime = elapsed * 5.0;
        const sWave = Math.sin(flyTime);
        const sCos = Math.cos(flyTime);
        const swoopLift = 2.65 + Math.sin(elapsed * 2.7) * 0.3;
        bodyLiftY += swoopLift * w;
        torsoRotX = torsoRotX * (1 - w) + (0.24 + Math.sin(flyTime - 0.45) * 0.07) * w;
        torsoRotY = torsoRotY * (1 - w) + sWave * 0.22 * w;
        torsoRotZ = torsoRotZ * (1 - w) + sCos * 0.16 * w;
        // Counter-pitch and counter-yaw head to lock fierce dragon gaze forward
        headRotX = headRotX * (1 - w) + (-0.2 + Math.cos(flyTime - 0.65) * 0.06) * w;
        headRotY = headRotY * (1 - w) + (-sWave * 0.16) * w;
        tailTargetPitch = tailTargetPitch * (1 - w) + (-0.08 + Math.sin(flyTime - 1.1) * 0.08) * w;
        tailTargetYaw = tailTargetYaw * (1 - w) + Math.sin(flyTime - 1.35) * 0.34 * w;
        tailTargetRoll = sCos * 0.15 * w;
        jawTarget = jawTarget * (1 - w) + (0.24 + (0.5 + 0.5 * Math.sin(flyTime * 0.5)) * 0.18) * w;

        // Compress surf wake into a swirling aerial moon-mist vortex under the flying serpent
        tideWakeGroup.scale.set(1 - 0.34 * w, 1 - 0.55 * w, 1 - 0.34 * w);
        tideWakeGroup.position.y = (1.0 + 1.4 * w) * U;
      }

      // Attack: coiled S-recoil followed by snapping fang lunge at beatPeak 0.46
      if (attackBlend > 0.002) {
        evalBeatStrikeEnvelope(animElapsed, [0.46], 0.72, attackEnv);
        const a = attackBlend;
        const { anticipation, strike, recoil } = attackEnv;
        bodyLiftY += (0.85 * anticipation + 0.45 * strike) * a;
        torsoZ += (-1.8 * anticipation + 5.2 * strike - 1.1 * recoil) * U * a;
        torsoRotX += (-0.24 * anticipation + 0.36 * strike - 0.1 * recoil) * a;
        torsoRotY += (0.14 * anticipation - 0.12 * strike) * a;
        headRotX += (-0.22 * anticipation + 0.18 * strike) * a;
        tailTargetPitch += (0.16 * anticipation - 0.24 * strike) * a;
        jawTarget = jawTarget * (1 - a) + (0.18 + 0.56 * anticipation + 0.06 * strike) * a;
      }

      // Defeat: spiral settle onto belly, slack jaw, dimmed moon glow (strictly minY >= 0)
      if (defeatDrop > 0.002) {
        const d = defeatDrop;
        bodyLiftY = bodyLiftY * (1 - d) + 0.24 * d;
        torsoY -= 1.2 * U * d;
        torsoRotX += 0.34 * d;
        torsoRotZ += 0.28 * d;
        headRotX += 0.26 * d;
        headRotY -= 0.22 * d;
        tailTargetPitch -= 0.16 * d;
        tailTargetRoll -= 0.22 * d;
        jawTarget = jawTarget * (1 - d) + 0.46 * d;
        tideWakeGroup.scale.setScalar(Math.max(0.45, 1 - 0.45 * d));
      }

      rootBody.position.y = bodyLiftY;
      torsoPivot.position.set(0.023 * U, torsoY, torsoZ);
      torsoPivot.rotation.set(torsoRotX, torsoRotY, torsoRotZ);
      headPivot.rotation.set(headRotX, headRotY, 0);

      // Shrink/soften ground shadow proportionally to airborne height
      const shadowScale = baseShadowR * Math.max(0.62, 1 - Math.min(1, bodyLiftY / 2.2) * 0.28);
      scaffold.shadowMesh.scale.set(shadowScale, 1, shadowScale);

      sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 5.5, windSample);

      stepSpring2D(jawSpring, safeDt, jawTarget, 0, 0, 0, leatherPreset);
      jawPivot.rotation.x = jawSpring.angleX;

      stepSpring2D(
        tailSpring,
        safeDt,
        tailTargetPitch + windSample.windX * 0.03 * clothPreset.windScale,
        tailTargetRoll + windSample.windZ * 0.03 * clothPreset.windScale,
        0,
        0,
        clothPreset,
        tailTargetYaw
      );
      tailPivot.position.y = JOINT_Y + 0.029 * U + wave * 1.05 * U * idleScale;
      tailPivot.rotation.set(tailSpring.angleX, tailSpring.yaw, tailSpring.angleZ);
      tideWakeGroup.rotation.y = elapsed * (1.05 + walkBlend * 1.15) * (1 - defeatDrop * 0.8);

      const moonSpeed = 1 + walkBlend * 0.45 - defeatDrop * 0.7;
      moonOrbGroup.position.y = MOON_BASE_Y + Math.sin(elapsed * 2.1) * 0.24 * idleScale - defeatDrop * 2.2 * U;
      moonOrbGroup.rotation.y = elapsed * 0.65 * moonSpeed;
      const orbPulse = (1 + Math.sin(elapsed * 2.9) * 0.05) * (1 - defeatDrop * 0.22);
      moonOrbGroup.scale.setScalar(orbPulse);
      tideVortexGroup.rotation.y = -elapsed * 1.75 * moonSpeed;
      tideVortexGroup.rotation.x = Math.sin(elapsed * 1.35) * 0.12;

      for (let i = 0; i < moonSplinters.length; i++) {
        const sp = moonSplinters[i];
        const ang = sp.phaseOffset + elapsed * 1.35 * moonSpeed;
        sp.node.position.set(
          Math.cos(ang) * sp.radius * U,
          Math.sin(elapsed * 2.2 + i * 2.4) * 2.4 * U * (1 - defeatDrop * 0.75),
          Math.sin(ang) * sp.radius * U
        );
        sp.node.rotation.set(elapsed * 1.8 + i, elapsed * 1.1, 0.35);
      }

      for (let i = 0; i < moonDroplets.length; i++) {
        const d = moonDroplets[i];
        const cycle = (elapsed * 0.55 + i / moonDroplets.length) % 1;
        const ang = d.phaseOffset + elapsed * 2.0 * moonSpeed;
        d.node.position.set(
          Math.cos(ang) * (7.2 + cycle * 1.8) * U,
          (-3.2 + cycle * 6.8) * U * (1 - defeatDrop * 0.7),
          Math.sin(ang) * (7.2 + cycle * 1.8) * U
        );
        d.node.scale.setScalar((0.55 + Math.sin(cycle * Math.PI) * 0.55) * (1 - defeatDrop * 0.65));
      }

      materials.emissive.emissiveIntensity =
        (1.4 + Math.sin(elapsed * 2.8) * 0.22 + attackEnv.strike * attackBlend * 0.55) *
        (1 - defeatDrop * 0.8);
    }
  );
}
