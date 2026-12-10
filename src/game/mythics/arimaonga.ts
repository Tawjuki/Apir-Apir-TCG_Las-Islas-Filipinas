import * as THREE from 'three';
import {
  createMythicScaffold,
  evalBeatStrikeEnvelope,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid } from './voxelGrid';
import {
  buildCrescentRelicGrid,
  buildFlameMantleGrid,
  buildStarletDiamondGrid,
} from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Arimaonga (Maranao Celestial Eclipse Lion).
 * Built on U = 0.14 micro-voxel grid (~101 voxels = 14.14u, 4x arena scale) with
 * wide splayed hind haunches separated visually from inward-framed forelegs,
 * steeply arched guardian wings sweeping up/back, roaring wide-muzzled lion head
 * with golden Okir brow crest (no awkward center stick), and solid-ring Moon Orb.
 */
export function createMythicHeroArimaonga(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const U = 0.156;
  const scaffold = createMythicScaffold({
    id: 'arimaonga',
    name: 'Arimaonga',
    title: 'Celestial Eclipse Lion',
    podiumCenter,
    castShadow,
    emissiveHex: 0xffc83d,
    emissiveIntensity: 1.45,
    shadowRadius: 5.3,
    hitBounds: { w: 11.4, h: 15.0, d: 11.8, y: 7.2, z: 0.2 },
    inspectCenterY: 7.1,
    inspectDefaultDistance: 24.5,
    inspectMinDistance: 7.5,
    inspectMaxDistance: 46.0,
  });
  const { rootBody, attachVoxelGridLazy, materials } = scaffold;
  rootBody.position.y = 0.52 * U;

  const BRONZE_DARK = 0x3b170f;
  const CRIMSON_FUR = 0x8c2419;
  const CRIMSON_BRIGHT = 0xb83525;
  const GOLD_BRIGHT = 0xffdf70;
  const EMERALD = 0x1e6b4f;
  const EMERALD_BRIGHT = 0x329c74;
  const MOON_SILVER = 0xe8f2ff;
  const SOLAR_GLOW = 0xffcc40;
  const IVORY = 0xf2ebd9;
  const PUPIL_DARK = 0x1c0804;

  // =========================================================================
  // 1. WIDE SPLAYED HIND HAUNCHES & CLAWED PAWS GROUNDED AT Y = 0
  // =========================================================================
  attachVoxelGridLazy(rootBody, () => {
    const baseGrid = new VoxelSculptGrid();

    // Wide splayed muscular hind haunches planted cleanly on y = 0 (no plinth box!)
    for (const side of [-1, 1] as const) {
      baseGrid.fillSpline(
        [
          { x: side * 8.5, y: 16, z: -5.5, rx: 3.8, ry: 4.0, rz: 4.5 },
          { x: side * 11.2, y: 7, z: -4.5, rx: 3.5, ry: 3.6, rz: 4.2 },
          { x: side * 11.4, y: 1.5, z: 2.0, rx: 3.0, ry: 2.2, rz: 4.0 },
          { x: side * 11.0, y: 1.0, z: 6.5, rx: 2.8, ry: 1.6, rz: 2.8 },
        ],
        (_x, y) => (y < 3 ? CRIMSON_BRIGHT : CRIMSON_FUR),
        'scale',
        8
      );
      for (const dx of [-1.4, 0, 1.4]) {
        baseGrid.fillBox(side * 11.0 + dx, 0, 8.5, side * 11.0 + dx, 1, 10.5, IVORY, 'fin');
      }
    }
    baseGrid.carveBox(-24, -6, -24, 24, -1, 24);

    return baseGrid;
  }, U);

  // =========================================================================
  // 2. MUSCULAR LION TORSO, OKIR CHESTPLATE & RADIALLY LAYERED FLAME MANE
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0.017 * U, (18 + 0.023) * U, 0.013 * U);
  attachVoxelGridLazy(torsoPivot, () => {
    const torsoGrid = new VoxelSculptGrid();

  torsoGrid.fillSpline(
    [
      { x: 0, y: 2, z: -3.5, rx: 9.2, ry: 6.4, rz: 9.2 },
      { x: 0, y: 12, z: -1.0, rx: 10.6, ry: 7.4, rz: 9.6 },
      { x: 0, y: 22, z: 1.5, rx: 11.2, ry: 7.8, rz: 9.4 },
      { x: 0, y: 31, z: 2.5, rx: 7.4, ry: 5.5, rz: 7.4 },
    ],
    (_x, y, _z, _u, _ny, nz) => {
      if (nz > 0.45 && y > 10 && y < 27) return EMERALD;
      return y > 14 ? CRIMSON_BRIGHT : CRIMSON_FUR;
    },
    'scale',
    12
  );

  // Ornate Maranao Okir Chestplate
  torsoGrid.fillEllipsoid(0, 18.5, 10.4, 6.4, 6.0, 1.4, EMERALD_BRIGHT, 'scale');
  torsoGrid.fillEllipsoid(0, 18.5, 11.4, 4.4, 4.0, 0.9, GOLD_BRIGHT, 'brass');
  torsoGrid.fillEllipsoid(0, 18.5, 12.0, 2.0, 2.0, 0.6, SOLAR_GLOW, 'emissive');

  // Thick 2-tier Flame Mane framing shoulders & head
  for (let m = 0; m < 20; m++) {
    const a = (m / 20) * Math.PI * 2;
    torsoGrid.fillSpline(
      [
        { x: Math.cos(a) * 8.2, y: 30 + Math.sin(a) * 4.5, z: 2.0, rx: 2.4, ry: 2.4, rz: 2.4 },
        { x: Math.cos(a) * 14.0, y: 31 + Math.sin(a) * 8.5, z: 0.5, rx: 1.6, ry: 1.8, rz: 1.6 },
        { x: Math.cos(a) * 16.5, y: 31.5 + Math.sin(a) * 10.5, z: -1.0, rx: 0.9, ry: 1.0, rz: 0.9 },
      ],
      (_x, _y, z) => (z < -0.2 ? SOLAR_GLOW : m % 2 === 0 ? GOLD_BRIGHT : CRIMSON_BRIGHT),
      (_x, _y, z) => (z < -0.2 ? 'emissive' : m % 2 === 0 ? 'brass' : 'scale'),
      6
    );
  }

    return torsoGrid;
  }, U);
  rootBody.add(torsoPivot);

  // Sweeping Tufted Okir Tail (-Z)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.017 * U, (4.0 - 0.023) * U, (-11.0 - 0.037) * U);
  attachVoxelGridLazy(tailPivot, () => {
    const tailGrid = new VoxelSculptGrid();
  tailGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: 1.6, ry: 1.6, rz: 1.6 },
      { x: 0, y: 6, z: -6.5, rx: 1.4, ry: 1.4, rz: 1.4 },
      { x: 0, y: 15, z: -9.0, rx: 1.2, ry: 1.2, rz: 1.2 },
      { x: 0, y: 22, z: -7.5, rx: 2.5, ry: 2.8, rz: 2.5 },
      { x: 0, y: 26, z: -7.0, rx: 1.2, ry: 1.6, rz: 1.2 },
    ],
    (_x, y) => (y > 23 ? SOLAR_GLOW : y > 18 ? GOLD_BRIGHT : CRIMSON_BRIGHT),
    (_x, y) => (y > 23 ? 'emissive' : y > 18 ? 'brass' : 'scale'),
    10
  );
    return tailGrid;
  }, U);
  torsoPivot.add(tailPivot);

  // =========================================================================
  // 3. STEEPLY ARCHED GUARDIAN OKIR WINGS (V-dihedral, max x <= ±38*U = 5.32u)
  // =========================================================================
  const buildOkirWingGrid = (side: 1 | -1): VoxelSculptGrid => {
    const wg = new VoxelSculptGrid();
    wg.fillSpline(
      [
        { x: 0, y: 0, z: 0, rx: 1.9, ry: 1.6, rz: 2.0 },
        { x: side * 8.5, y: 8.5, z: -2.0, rx: 1.6, ry: 1.4, rz: 1.9 },
        { x: side * 17.5, y: 16.5, z: -5.5, rx: 1.3, ry: 1.1, rz: 1.5 },
        { x: side * 25.5, y: 22.0, z: -9.5, rx: 0.85, ry: 0.8, rz: 1.1 },
      ],
      (_x, y) => (y > 18 ? SOLAR_GLOW : GOLD_BRIGHT),
      (_x, y) => (y > 18 ? 'emissive' : 'brass'),
      10
    );
    for (let f = 0; f < 9; f++) {
      const u = f / 8;
      const fx = side * (3.0 + u * 22.5);
      const fy = u * 21.0;
      const fzStart = -0.5 - u * 7.5;
      const featherDrop = 10.5 - u * 2.0 + (f % 2) * 1.2;
      wg.fillTaperedSegment(
        fx,
        fy,
        fzStart,
        fx + side * 2.0,
        fy - featherDrop * 0.72,
        fzStart - featherDrop * 0.75,
        1.45,
        0.65,
        1.3,
        0.9,
        0.45,
        0.9,
        (_x, y) =>
          y < fy - featherDrop * 0.5
            ? f >= 5
              ? SOLAR_GLOW
              : GOLD_BRIGHT
            : f % 2 === 0
              ? CRIMSON_BRIGHT
              : EMERALD_BRIGHT,
        (_x, y) =>
          y < fy - featherDrop * 0.5
            ? f >= 5
              ? 'emissive'
              : 'brass'
            : 'scale',
        0.45
      );
    }
    return wg;
  };
  const leftWing = new THREE.Group();
  leftWing.position.set((8.8 + 0.037) * U, (24.0 + 0.041) * U, (-1.5 + 0.019) * U);
  attachVoxelGridLazy(leftWing, () => buildOkirWingGrid(1), U);
  const rightWing = new THREE.Group();
  rightWing.position.set((-8.8 - 0.041) * U, (24.0 + 0.043) * U, (-1.5 - 0.023) * U);
  attachVoxelGridLazy(rightWing, () => buildOkirWingGrid(-1), U);
  torsoPivot.add(leftWing, rightWing);

  // =========================================================================
  // 4. INWARD-FRAMED MUSCULAR FORELEGS CRADLING SOLID-RING FULL MOON ORB
  // =========================================================================
  const foreLegs = new THREE.Group();
  foreLegs.position.set(0.029 * U, (12.0 + 0.031) * U, (7.5 + 0.027) * U);
  attachVoxelGridLazy(foreLegs, () => {
    const foreGrid = new VoxelSculptGrid();
  for (const side of [-1, 1] as const) {
    // Angled shoulder -> inward forearm -> forward planted lion paw flanking the moon orb!
    foreGrid.fillSpline(
      [
        { x: side * 8.2, y: 5.0, z: -1.0, rx: 3.1, ry: 3.1, rz: 3.2 },
        { x: side * 7.2, y: -1.5, z: 2.5, rx: 2.5, ry: 2.5, rz: 2.8 },
        { x: side * 5.8, y: -5.5, z: 6.5, rx: 2.5, ry: 1.7, rz: 2.8 },
      ],
      (_x, y) => (y < -3.5 ? GOLD_BRIGHT : CRIMSON_BRIGHT),
      (_x, y) => (y < -3.5 ? 'brass' : 'scale'),
      8
    );
    for (const dx of [-1.2, 0, 1.2]) {
      foreGrid.fillBox(side * 5.8 + dx, -6.5, 9, side * 5.8 + dx, -5.5, 11, IVORY, 'fin');
    }
  }
    return foreGrid;
  }, U);

  // Floating Royal Maranao Okir Crescent Relic & Emerald-Gold Spirit Flame Brazier
  const moonOrb = new THREE.Group();
  moonOrb.position.set(0.053 * U, (-2.5 + 0.061) * U, (10.5 + 0.037) * U);

  const moonCore = new THREE.Group();
  attachVoxelGridLazy(
    moonCore,
    () =>
      buildCrescentRelicGrid({
        radius: 3.7,
        arcCount: 1,
        spanRad: Math.PI * 1.28,
        thickness: 1.05,
        colorMain: MOON_SILVER,
        colorTip: SOLAR_GLOW,
        finishMain: 'emissive',
        finishTip: 'emissive',
        vertical: true,
      }),
    U
  );
  moonOrb.add(moonCore);

  const moonOkirFlames = new THREE.Group();
  moonOkirFlames.position.set(0.011 * U, (-1.2 + 0.017) * U, 0.019 * U);
  attachVoxelGridLazy(
    moonOkirFlames,
    () =>
      buildFlameMantleGrid({
        innerRadius: 4.5,
        topHeight: 7.2,
        tongueCount: 3,
        colorBase: GOLD_BRIGHT,
        colorMid: EMERALD_BRIGHT,
        colorTip: SOLAR_GLOW,
        baseFinish: 'brass',
      }),
    U
  );
  moonOrb.add(moonOkirFlames);

  const moonWisps: Array<{ node: THREE.Group; phaseOffset: number }> = [];
  for (let i = 0; i < 2; i++) {
    const w = new THREE.Group();
    w.position.set(Math.cos(i * Math.PI) * 7.2 * U, 0, Math.sin(i * Math.PI) * 7.2 * U);
    attachVoxelGridLazy(w, () => buildStarletDiamondGrid(SOLAR_GLOW, EMERALD_BRIGHT), U);
    moonOrb.add(w);
    moonWisps.push({ node: w, phaseOffset: i * Math.PI });
  }
  foreLegs.add(moonOrb);
  torsoPivot.add(foreLegs);

  // =========================================================================
  // 5. FIERCE ROARING LION HEAD, CRESCENT DIADEM, FLUSH EYES & OKIR HORNS
  //    (peaks at 29 + 34 + 37.5 = 100.5*U = 14.07u)
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0.031 * U, (34.0 + 0.037) * U, (3.5 + 0.023) * U);
  attachVoxelGridLazy(headPivot, () => {
    const headGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 7.0, 0.5, 8.2, 6.8, 7.0, CRIMSON_FUR, 'scale');
  // Wide sculpted lion cheek jowls & muzzle pads
  for (const side of [-1, 1] as const) {
    headGrid.fillEllipsoid(side * 2.4, 4.8, 8.2, 3.2, 2.8, 3.2, GOLD_BRIGHT, 'brass');
  }
  headGrid.fillEllipsoid(0, 7.2, 11.2, 2.1, 1.4, 1.2, BRONZE_DARK, 'scale');
  headGrid.fillEllipsoid(0, 0.5, 6.8, 4.2, 1.6, 3.8, CRIMSON_BRIGHT, 'scale');
  headGrid.fillEllipsoid(0, 2.5, 6.5, 2.2, 1.1, 2.2, SOLAR_GLOW, 'emissive');

  for (const side of [-1, 1] as const) {
    headGrid.fillTaperedSegment(side * 3.0, 3.2, 10.0, side * 3.0, 0.8, 9.8, 0.65, 0.65, 0.65, 0.35, 0.35, 0.35, IVORY, 'fin', 0.4);
    headGrid.fillTaperedSegment(side * 2.2, 1.2, 9.4, side * 2.2, 3.0, 9.6, 0.55, 0.55, 0.55, 0.3, 0.3, 0.3, IVORY, 'fin', 0.4);
    headGrid.fillEllipsoid(side * 7.6, 13.0, 0.5, 2.1, 2.3, 1.6, CRIMSON_BRIGHT, 'scale');
    headGrid.fillEllipsoid(side * 7.6, 13.0, 1.5, 1.0, 1.2, 0.7, GOLD_BRIGHT, 'brass');
    headGrid.fillBox(side * 2, 10, 7, side * 5, 11, 8, GOLD_BRIGHT, 'brass');
    headGrid.fillBox(side * 5, 4, 8, side * 7, 4, 8, IVORY, 'fin');
    headGrid.fillBox(side * 5, 5, 8, side * 7, 5, 8, IVORY, 'fin');

    // Sweeping Curved Maranao Okir Horns
    headGrid.fillSpline(
      [
        { x: side * 4.8, y: 13.0, z: 0.0, rx: 1.8, ry: 1.5, rz: 1.8 },
        { x: side * 8.6, y: 21.0, z: -1.8, rx: 1.5, ry: 1.4, rz: 1.5 },
        { x: side * 9.8, y: 30.0, z: -2.2, rx: 1.2, ry: 1.2, rz: 1.2 },
        { x: side * 7.2, y: 37.5, z: -0.8, rx: 0.85, ry: 0.9, rz: 0.85 },
      ],
      (_x, y) => (y > 32 ? SOLAR_GLOW : y > 22 ? EMERALD_BRIGHT : GOLD_BRIGHT),
      (_x, y) => (y > 32 ? 'emissive' : y > 22 ? 'scale' : 'brass'),
      10
    );
  }

  // Sculpted Royal Crescent Emerald Brow Diadem (replaces awkward straight stick!)
  headGrid.fillEllipsoid(0, 12.8, 5.2, 3.0, 1.6, 1.3, GOLD_BRIGHT, 'brass');
  headGrid.fillEllipsoid(0, 13.5, 5.8, 1.4, 1.4, 1.0, EMERALD_BRIGHT, 'scale');
  headGrid.set(0, 14, 6, SOLAR_GLOW, 'emissive');

  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 2, 7, 5, side * 5, 9, 5, BRONZE_DARK, 'scale');
  }
  headGrid.carveBox(2, 7, 6, 5, 9, 7);
  headGrid.carveBox(-5, 7, 6, -2, 9, 7);

    return headGrid;
  }, U);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.011 * U, 0.013 * U, 0.041 * U);
  attachVoxelGridLazy(eyesOpenGroup, () => {
    const eyesOpenGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesOpenGrid.fillBox(side * 2, 7, 6, side * 5, 8, 6, SOLAR_GLOW, 'emissive');
      eyesOpenGrid.set(side * 3, 7, 6, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(side * 3, 8, 6, PUPIL_DARK, 'scale');
      eyesOpenGrid.fillBox(side * 2, 9, 6, side * 5, 9, 6, GOLD_BRIGHT, 'brass');
    }
    return eyesOpenGrid;
  }, U);
  headPivot.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.011 * U, 0.013 * U, 0.041 * U);
  attachVoxelGridLazy(eyesClosedGroup, () => {
    const eyesClosedGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesClosedGrid.fillBox(side * 2, 8, 6, side * 5, 9, 6, CRIMSON_FUR, 'scale');
      eyesClosedGrid.fillBox(side * 2, 7, 6, side * 5, 7, 6, BRONZE_DARK, 'scale');
    }
    return eyesClosedGrid;
  }, U);
  eyesClosedGroup.visible = false;
  headPivot.add(eyesClosedGroup);
  torsoPivot.add(headPivot);

  const leftWingSpring = createSpring2DState();
  const rightWingSpring = createSpring2DState();
  const tailSpring = createSpring2DState();
  const windSample = { windX: 0, windZ: 0, gust: 0 };
  const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
  const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;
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

      walkBlend = damp(walkBlend, animState === 'walk' ? 1 : 0, 10.5);
      attackBlend = damp(attackBlend, animState === 'attack' ? 1 : 0, 14.5);
      defeatBlend = damp(defeatBlend, animState === 'defeat' ? 1 : 0, 8.0);
      const defeatDrop = animState === 'defeat' ? Math.min(1, animElapsed / 0.52) * defeatBlend : defeatBlend;

      const BASE_ROOT_Y = 0.52 * U;
      rootBody.position.set(0, BASE_ROOT_Y, 0);
      rootBody.rotation.set(0, 0, 0);
      torsoPivot.position.set(0.017 * U, (18 + 0.023) * U, 0.013 * U);
      torsoPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      foreLegs.rotation.set(0, 0, 0);
      leftWing.rotation.set(0, 0, 0);
      rightWing.rotation.set(0, 0, 0);
      tailPivot.rotation.set(0, 0, 0);
      moonOrb.position.set(0.053 * U, (-2.5 + 0.061) * U, (10.5 + 0.037) * U);

      const breath = Math.sin(elapsed * 2.0);
      const idleScale = Math.max(0, 1 - defeatDrop * 0.9);
      let bodyRotX = 0;
      let bodyRotY = 0;
      let bodyRotZ = 0;
      let bodyLiftY = BASE_ROOT_Y;
      let torsoY = (18.023 + breath * 0.5 * idleScale) * U;
      let torsoZ = 0.013 * U;
      let torsoRotX = 0;
      let torsoRotZ = 0;
      let forePitch = 0;
      let foreRoll = 0;
      let headRotX = 0;
      let headRotY = Math.sin(elapsed * 0.9) * 0.08 * idleScale;
      let lWingPitch = Math.cos(elapsed * 2.4) * 0.06 * idleScale;
      let lWingRoll = Math.sin(elapsed * 2.4) * 0.14 * idleScale;
      let rWingPitch = Math.cos(elapsed * 2.4) * 0.06 * idleScale;
      let rWingRoll = -Math.sin(elapsed * 2.4) * 0.14 * idleScale;
      let tailRoll = Math.sin(elapsed * 2.5) * 0.1 * idleScale;
      let tailYaw = 0;

      // Walk = Grounded Quadruped Lion Bound/Prowl with rhythmic wing-assist
      if (walkBlend > 0.002) {
        const w = walkBlend;
        const lope = elapsed * 6.8;
        const halfLope = elapsed * 3.4;
        const strideSin = Math.sin(lope);
        const strideCos = Math.cos(lope);
        bodyRotX += strideSin * 0.095 * w;
        bodyRotY += Math.cos(halfLope) * 0.12 * w;
        bodyRotZ += Math.sin(halfLope) * 0.07 * w;
        // Safety clearance for tilted hind paws + low prowling push-off (stays < 0.75 grounded)
        bodyLiftY += (0.24 + Math.max(0, -strideSin) * 0.2 + Math.abs(Math.sin(halfLope)) * 0.16) * w;
        torsoRotX += (0.26 + strideCos * 0.15) * w;
        torsoZ += strideCos * 1.45 * U * w;
        torsoRotZ += Math.cos(halfLope) * 0.09 * w;
        forePitch += (-0.34 + Math.sin(lope + 0.45) * 0.44) * w;
        foreRoll += Math.sin(halfLope) * 0.16 * w;
        headRotX += (-0.22 - strideCos * 0.1) * w;
        headRotY += -Math.cos(halfLope) * 0.12 * w;
        const wingAssist = Math.sin(lope - 0.3) * 0.38;
        lWingRoll = lWingRoll * (1 - w) + wingAssist * w;
        rWingRoll = rWingRoll * (1 - w) - wingAssist * w;
        tailYaw += Math.sin(halfLope) * 0.36 * w;
      }

      // Attack = Rear high onto hind haunches, then slam forward with Solar Lion Maul [0.44]
      if (attackBlend > 0.002) {
        evalBeatStrikeEnvelope(animElapsed, [0.44], 0.72, attackEnv);
        const a = attackBlend;
        const { anticipation, strike } = attackEnv;
        bodyRotX += (-0.12 * anticipation + 0.14 * strike) * a;
        bodyLiftY += (0.34 * anticipation + 0.24 * strike) * a;
        torsoRotX += (-0.38 * anticipation + 0.36 * strike) * a;
        torsoZ += (-1.2 * anticipation + 4.0 * strike) * U * a;
        forePitch += (-0.65 * anticipation + 0.52 * strike) * a;
        headRotX += (-0.18 * anticipation + 0.2 * strike) * a;
        lWingRoll += (0.4 * anticipation - 0.34 * strike) * a;
        rWingRoll += (-0.4 * anticipation + 0.34 * strike) * a;
      }

      // Defeat = Drop onto belly/forelegs, wings draped low, head bowed
      if (defeatDrop > 0.002) {
        const d = defeatDrop;
        bodyLiftY = Math.max(BASE_ROOT_Y, bodyLiftY * (1 - d) + 0.34 * d);
        torsoY -= 3.0 * U * d;
        torsoRotX += 0.44 * d;
        torsoRotZ += 0.16 * d;
        forePitch += 0.42 * d;
        headRotX += 0.38 * d;
        lWingRoll = lWingRoll * (1 - d) - 0.44 * d;
        rWingRoll = rWingRoll * (1 - d) + 0.44 * d;
      }

      rootBody.position.y = bodyLiftY;
      rootBody.rotation.set(bodyRotX, bodyRotY, bodyRotZ);
      torsoPivot.position.set(0.017 * U, torsoY, torsoZ);
      torsoPivot.rotation.set(torsoRotX, 0, torsoRotZ);
      foreLegs.rotation.set(forePitch, 0, foreRoll);
      headPivot.rotation.set(headRotX, headRotY, 0);

      sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 6.2, windSample);

      stepSpring2D(
        leftWingSpring,
        safeDt,
        lWingPitch + windSample.windX * 0.04,
        lWingRoll + windSample.windZ * 0.04,
        0,
        0,
        clothPreset
      );
      stepSpring2D(
        rightWingSpring,
        safeDt,
        rWingPitch + windSample.windX * 0.04,
        rWingRoll + windSample.windZ * 0.04,
        0,
        0,
        clothPreset
      );
      leftWing.rotation.set(leftWingSpring.angleX, 0, leftWingSpring.angleZ);
      rightWing.rotation.set(rightWingSpring.angleX, 0, rightWingSpring.angleZ);

      stepSpring2D(
        tailSpring,
        safeDt,
        windSample.windX * 0.07 * plumePreset.windScale,
        tailRoll + windSample.windZ * 0.08 * plumePreset.windScale,
        0,
        0,
        plumePreset,
        tailYaw
      );
      tailPivot.rotation.set(tailSpring.angleX, tailSpring.yaw, tailSpring.angleZ);

      const orbScale = 1 - defeatDrop * 0.35;
      moonOrb.position.y = (-2.439 + Math.sin(elapsed * 2.8) * 0.6 * idleScale) * U;
      moonCore.rotation.y = Math.sin(elapsed * 1.1) * 0.38 * idleScale;
      moonCore.rotation.z = Math.cos(elapsed * 0.95) * 0.14 * idleScale;
      moonCore.scale.setScalar((1 + Math.sin(elapsed * 2.6) * 0.055) * orbScale);
      moonOkirFlames.rotation.y = -elapsed * 2.05 * (1 - defeatDrop * 0.75);
      moonOkirFlames.scale.set(
        (0.95 + Math.sin(elapsed * 3.4) * 0.06) * orbScale,
        (0.94 + Math.cos(elapsed * 4.1) * 0.1 + attackEnv.strike * 0.18) * orbScale,
        (0.95 + Math.sin(elapsed * 3.4) * 0.06) * orbScale
      );
      for (let i = 0; i < moonWisps.length; i++) {
        const w = moonWisps[i];
        const ang = w.phaseOffset + elapsed * 1.7;
        w.node.position.set(
          Math.cos(ang) * 7.2 * U,
          Math.sin(elapsed * 2.7 + i * 2.2) * 2.0 * U,
          Math.sin(ang) * 7.2 * U
        );
        w.node.rotation.y = -ang;
        w.node.scale.setScalar((0.8 + Math.sin(elapsed * 4.1 + i) * 0.25) * (1 - defeatDrop * 0.65));
      }

      materials.emissive.emissiveIntensity =
        (1.32 + Math.sin(elapsed * 3.0) * 0.22 + attackEnv.strike * attackBlend * 0.55) *
        (1 - defeatDrop * 0.8);
    }
  );
}
