import * as THREE from 'three';
import {
  createMythicScaffold,
  evalBeatStrikeEnvelope,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid } from './voxelGrid';
import {
  buildCrystalPrismGrid,
  buildFlameMantleGrid,
  buildStarburstCrestGrid,
  buildStarletDiamondGrid,
} from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Minokawa (Bagobo Sky-Bird of the Eclipse).
 * Built on U = 0.145 micro-voxel grid (~98 voxels = 14.21u, 4x arena scale) perched
 * fiercely atop a jagged obsidian-and-amber eclipse crag spire rising from the wind vortex,
 * with steeply arched V-dihedral steel wings, fierce hooked eagle skull & recessed slit eyes,
 * spread golden talons gripping the spire peak, and hovering eclipse orb.
 */
export function createMythicHeroMinokawa(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const U = 0.178;
  const scaffold = createMythicScaffold({
    id: 'minokawa',
    name: 'Minokawa',
    title: 'Sky-Bird of the Eclipse',
    podiumCenter,
    castShadow,
    emissiveHex: 0xff5a2a,
    emissiveIntensity: 1.48,
    shadowRadius: 5.3,
    hitBounds: { w: 11.6, h: 15.0, d: 11.8, y: 7.2, z: 0.2 },
    inspectCenterY: 7.1,
    inspectDefaultDistance: 24.5,
    inspectMinDistance: 7.5,
    inspectMaxDistance: 46.0,
  });
  const { rootBody, attachVoxelGridLazy, materials } = scaffold;
  rootBody.position.y = 0.52 * U;

  const COSMIC_ABYSS = 0x101324;
  const COSMIC_INDIGO = 0x1b2342;
  const COSMIC_SLATE = 0x2c3763;
  const STEEL_DARK = 0x708299;
  const STEEL_BLADE = 0xb5c9de;
  const STEEL_BRIGHT = 0xe3eef7;
  const BRASS_BRIGHT = 0xf7d674;
  const MIRROR_AMBER = 0xffb838;
  const MIRROR_CRIMSON = 0xff4c24;
  const PUPIL_DARK = 0x120604;

  // =========================================================================
  // 1. POWERFUL PERCHED RAPTOR BODY, SPREAD GOLDEN TALONS & BREASTPLATE
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0.023 * U, (17.5 + 0.031) * U, (0.5 + 0.029) * U);
  attachVoxelGridLazy(torsoPivot, () => {
    const torsoGrid = new VoxelSculptGrid();

  // Rising muscular avian chest & arched eagle neck
  torsoGrid.fillSpline(
    [
      { x: 0, y: -6, z: -10, rx: 5.0, ry: 3.8, rz: 4.8 },
      { x: 0, y: -2, z: -3, rx: 7.8, ry: 6.0, rz: 6.6 },
      { x: 0, y: 4, z: 4, rx: 7.6, ry: 6.2, rz: 6.2 },
      { x: 0, y: 12, z: 10, rx: 5.0, ry: 4.6, rz: 4.8 },
      { x: 0, y: 19, z: 12.5, rx: 4.0, ry: 3.8, rz: 4.0 },
      { x: 0, y: 25, z: 13.5, rx: 3.6, ry: 3.4, rz: 3.8 },
    ],
    (x, y, z, _u, ny, nz) => {
      if (nz > 0.42 && y > -1 && y < 14) {
        return Math.abs(Math.round(y)) % 3 === 0 ? BRASS_BRIGHT : STEEL_BLADE;
      }
      const feather = (Math.abs(Math.round(x)) + Math.abs(Math.round(y)) + Math.abs(Math.round(z))) % 4 === 0;
      return feather ? COSMIC_SLATE : ny > 0.35 ? COSMIC_INDIGO : COSMIC_ABYSS;
    },
    (_x, y, _z, _u, _ny, nz) => (nz > 0.42 && y > -1 && y < 14 ? 'brass' : 'scale'),
    12
  );

  // Glowing Eclipse Core Crest on Chest
  torsoGrid.fillEllipsoid(0, 4.0, 10.6, 2.9, 2.9, 1.0, BRASS_BRIGHT, 'brass');
  torsoGrid.fillEllipsoid(0, 4.0, 11.4, 1.5, 1.5, 0.6, MIRROR_CRIMSON, 'emissive');
  torsoGrid.set(0, 4, 12, MIRROR_AMBER, 'emissive');

  // Muscular Feathered Thighs, Armored Golden Tarsi & Grounded Talons (y = 0)
  for (const side of [-1, 1] as const) {
    torsoGrid.fillSpline(
      [
        { x: side * 5.2, y: -3.5, z: -2.0, rx: 2.7, ry: 2.7, rz: 3.1 },
        { x: side * 5.6, y: -10.0, z: -2.5, rx: 1.5, ry: 1.6, rz: 1.7 },
        { x: side * 5.5, y: -15.5, z: -1.5, rx: 1.6, ry: 1.3, rz: 1.7 },
      ],
      (_x, y) => (y < -7.5 ? BRASS_BRIGHT : COSMIC_INDIGO),
      (_x, y) => (y < -7.5 ? 'brass' : 'scale'),
      8
    );
    for (const dx of [-1.5, 0, 1.5]) {
      torsoGrid.fillTaperedSegment(
        side * 5.5 + dx,
        -15.5,
        -1.0,
        side * 5.5 + dx * 1.2,
        -16.4,
        2.8,
        0.55,
        0.5,
        0.55,
        0.35,
        0.35,
        0.35,
        BRASS_BRIGHT,
        'brass',
        0.4
      );
    }
    torsoGrid.fillTaperedSegment(
      side * 5.5,
      -15.5,
      -2.0,
      side * 5.5,
      -16.4,
      -4.2,
      0.55,
      0.5,
      0.55,
      0.35,
      0.35,
      0.35,
      BRASS_BRIGHT,
      'brass',
      0.4
    );
  }

    return torsoGrid;
  }, U);
  rootBody.add(torsoPivot);

  // =========================================================================
  // 3. FANNED 9-BLADE STEEL-SWORD TAIL RUDDER
  // =========================================================================
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.017 * U, (-5.0 - 0.023) * U, (-11.5 - 0.037) * U);
  attachVoxelGridLazy(tailPivot, () => {
    const tailGrid = new VoxelSculptGrid();
    tailGrid.fillEllipsoid(0, 0, -2.0, 4.4, 2.2, 4.0, COSMIC_ABYSS, 'scale');
    for (let p = -4; p <= 4; p++) {
      const absP = Math.abs(p);
      const len = 18.0 - absP * 2.0;
      const endX = p * 3.0;
      const endZ = -len;
      tailGrid.fillTaperedSegment(
        p * 0.9,
        0,
        -3.0,
        endX,
        -4.0 + absP * 0.5,
        endZ,
        1.15,
        0.55,
        1.2,
        0.65,
        0.4,
        0.8,
        (_x, _y, z) => (z < endZ + 3 ? MIRROR_AMBER : absP % 2 === 0 ? STEEL_BLADE : COSMIC_SLATE),
        (_x, _y, z) => (z < endZ + 3 ? 'emissive' : absP % 2 === 0 ? 'brass' : 'scale'),
        0.45
      );
    }
    return tailGrid;
  }, U);
  torsoPivot.add(tailPivot);

  // =========================================================================
  // 4. DRAMATIC V-ARCHED RAPTOR WINGS (steep upward dihedral, max x <= ±38*U = 5.51u)
  // =========================================================================
  const buildWingGrid = (side: 1 | -1): VoxelSculptGrid => {
    const wg = new VoxelSculptGrid();
    wg.fillSpline(
      [
        { x: 0, y: 0, z: 0, rx: 2.0, ry: 1.8, rz: 2.2 },
        { x: side * 8.5, y: 11.5, z: -2.0, rx: 1.8, ry: 1.6, rz: 2.1 },
        { x: side * 18.0, y: 21.0, z: -5.5, rx: 1.4, ry: 1.2, rz: 1.7 },
        { x: side * 26.0, y: 26.5, z: -10.5, rx: 0.85, ry: 0.85, rz: 1.2 },
      ],
      (_x, y) => (y > 22 ? MIRROR_AMBER : BRASS_BRIGHT),
      (_x, y) => (y > 22 ? 'emissive' : 'brass'),
      11
    );
    for (let f = 0; f < 11; f++) {
      const u = f / 10;
      const fx = side * (3.0 + u * 23.0);
      const fy = u * 25.5;
      const fzStart = -0.5 - u * 9.0;
      const featherDrop = 12.5 - u * 3.0 + (f % 2) * 1.5;
      wg.fillTaperedSegment(
        fx,
        fy,
        fzStart,
        fx + side * 2.2,
        fy - featherDrop * 0.72,
        fzStart - featherDrop * 0.78,
        1.55,
        0.75,
        1.45,
        0.9,
        0.45,
        1.0,
        (_x, y) =>
          y < fy - featherDrop * 0.52
            ? f >= 6
              ? MIRROR_AMBER
              : STEEL_BRIGHT
            : f % 2 === 0
              ? STEEL_BLADE
              : COSMIC_INDIGO,
        (_x, y) =>
          y < fy - featherDrop * 0.52
            ? f >= 6
              ? 'emissive'
              : 'brass'
            : f % 2 === 0
              ? 'brass'
              : 'scale',
        0.45
      );
      wg.fillTaperedSegment(
        fx,
        fy + 0.6,
        fzStart + 0.5,
        fx + side * 1.2,
        fy - featherDrop * 0.32,
        fzStart - featherDrop * 0.35,
        1.6,
        0.65,
        1.3,
        1.1,
        0.45,
        0.9,
        f % 2 === 0 ? COSMIC_SLATE : STEEL_DARK,
        f % 2 === 0 ? 'scale' : 'brass',
        0.5
      );
    }
    return wg;
  };

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set((6.2 + 0.037) * U, (5.5 + 0.041) * U, (1.5 + 0.019) * U);
  attachVoxelGridLazy(leftWingPivot, () => buildWingGrid(1), U);
  torsoPivot.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set((-6.2 - 0.041) * U, (5.5 + 0.043) * U, (1.5 - 0.023) * U);
  attachVoxelGridLazy(rightWingPivot, () => buildWingGrid(-1), U);
  torsoPivot.add(rightWingPivot);

  // =========================================================================
  // 5. SLEEK FIERCE RAPTOR SKULL, LONG HOOKED BEAK, SLIT EYES & ECLIPSE ORB
  //    (peaks around 41 + 25.5 + 32 = 98.5*U = 14.28u -> 4.00x height!)
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0.029 * U, (25.5 + 0.037) * U, (13.5 + 0.031) * U);
  attachVoxelGridLazy(headPivot, () => {
    const headGrid = new VoxelSculptGrid();

  // Narrow tapered predatory skull
  headGrid.fillSpline(
    [
      { x: 0, y: 4.0, z: -2.0, rx: 4.6, ry: 3.8, rz: 4.0 },
      { x: 0, y: 4.2, z: 3.5, rx: 3.8, ry: 3.4, rz: 3.8 },
      { x: 0, y: 3.8, z: 8.5, rx: 2.5, ry: 2.4, rz: 3.0 },
    ],
    (_x, y) => (y > 6.0 ? COSMIC_SLATE : COSMIC_INDIGO),
    'scale',
    10
  );

  // Sharp downward-hooking steel-and-gold eagle beak dominating front face
  headGrid.fillSpline(
    [
      { x: 0, y: 4.2, z: 6.5, rx: 2.4, ry: 2.0, rz: 2.2 },
      { x: 0, y: 3.4, z: 11.8, rx: 1.6, ry: 1.7, rz: 2.0 },
      { x: 0, y: -0.6, z: 14.4, rx: 0.85, ry: 1.6, rz: 1.1 },
    ],
    (_x, y) => (y < 1.2 ? BRASS_BRIGHT : STEEL_BLADE),
    'brass',
    10
  );
  headGrid.fillSpline(
    [
      { x: 0, y: 0.4, z: 5.5, rx: 1.7, ry: 0.8, rz: 1.8 },
      { x: 0, y: 0.1, z: 9.8, rx: 1.1, ry: 0.7, rz: 1.5 },
    ],
    COSMIC_ABYSS,
    'scale',
    7
  );
  headGrid.fillEllipsoid(0, 2.0, 7.5, 1.3, 0.7, 2.0, MIRROR_CRIMSON, 'emissive');

  // Heavy Angled Raptor Brow Shields + Sweeping Crown Plumes
  headGrid.fillEllipsoid(0, 8.2, 3.0, 1.3, 1.3, 0.9, MIRROR_CRIMSON, 'emissive');
  for (const side of [-1, 1] as const) {
    headGrid.fillSpline(
      [
        { x: side * 2.2, y: 6.2, z: 6.5, rx: 0.9, ry: 0.8, rz: 1.4 },
        { x: side * 4.0, y: 7.2, z: 2.0, rx: 1.0, ry: 0.9, rz: 1.8 },
        { x: side * 5.2, y: 8.8, z: -3.5, rx: 0.8, ry: 1.2, rz: 1.8 },
      ],
      BRASS_BRIGHT,
      'brass',
      7
    );
    headGrid.fillSpline(
      [
        { x: side * 2.4, y: 8.0, z: 0.0, rx: 1.2, ry: 1.2, rz: 1.5 },
        { x: side * 4.2, y: 17.0, z: -3.8, rx: 1.05, ry: 1.15, rz: 1.4 },
        { x: side * 5.2, y: 26.5, z: -8.0, rx: 0.85, ry: 1.0, rz: 1.2 },
        { x: side * 5.4, y: 34.5, z: -11.5, rx: 0.6, ry: 0.75, rz: 0.85 },
      ],
      (_x, y) => (y > 24 ? MIRROR_AMBER : y > 16 ? STEEL_BRIGHT : BRASS_BRIGHT),
      (_x, y) => (y > 24 ? 'emissive' : 'brass'),
      9
    );
    // Solid recessed eye socket backing inside tapered skull
    headGrid.fillBox(side * 2, 4, 3, side * 3, 5, 6, COSMIC_ABYSS, 'scale');
  }
  headGrid.carveBox(3, 4, 3, 4, 5, 6);
  headGrid.carveBox(-4, 4, 3, -3, 5, 6);

    return headGrid;
  }, U);

  // Recessed Glowing Slit Raptor Eyes (sharp narrow slits, NOT huge orange side squares!)
  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.043 * U, 0.017 * U, 0.047 * U);
  attachVoxelGridLazy(eyesOpenGroup, () => {
    const eyesOpenGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      const ex = side * 3;
      eyesOpenGrid.set(ex, 5, 6, MIRROR_AMBER, 'emissive');
      eyesOpenGrid.set(ex, 4, 6, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 5, 5, MIRROR_CRIMSON, 'emissive');
      eyesOpenGrid.set(ex, 4, 5, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 5, 4, MIRROR_AMBER, 'emissive');
      eyesOpenGrid.set(ex, 4, 4, MIRROR_AMBER, 'emissive');
      eyesOpenGrid.set(ex, 5, 3, STEEL_BRIGHT, 'brass');
    }
    return eyesOpenGrid;
  }, U);
  headPivot.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.043 * U, 0.017 * U, 0.047 * U);
  attachVoxelGridLazy(eyesClosedGroup, () => {
    const eyesClosedGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesClosedGrid.fillBox(side * 3, 5, 3, side * 3, 5, 6, STEEL_DARK, 'brass');
      eyesClosedGrid.fillBox(side * 3, 4, 3, side * 3, 4, 6, COSMIC_ABYSS, 'scale');
    }
    return eyesClosedGrid;
  }, U);
  eyesClosedGroup.visible = false;
  headPivot.add(eyesClosedGroup);

  // Dark-Core Obsidian Eclipse Diamond with Radiating Flare Rays & Swirling Corona Flames
  const eclipseOrb = new THREE.Group();
  eclipseOrb.position.set(0.011 * U, (7.4 + 0.053) * U, (17.6 + 0.019) * U);

  const eclipseCore = new THREE.Group();
  attachVoxelGridLazy(
    eclipseCore,
    () =>
      buildCrystalPrismGrid({
        radius: 1.8,
        halfHeight: 2.7,
        colorCore: COSMIC_ABYSS,
        colorFacet: COSMIC_INDIGO,
        colorTip: MIRROR_CRIMSON,
        finish: 'scale',
      }),
    U
  );
  eclipseOrb.add(eclipseCore);

  const amberCoronaRays = new THREE.Group();
  amberCoronaRays.position.set(0.007 * U, 0.011 * U, -4.1 * U);
  amberCoronaRays.rotation.set(0.04, 0, 0.2);
  attachVoxelGridLazy(
    amberCoronaRays,
    () =>
      buildStarburstCrestGrid({
        innerRadius: 2.2,
        longRayLength: 2.7,
        shortRayLength: 1.5,
        rayCount: 8,
        colorHub: BRASS_BRIGHT,
        colorRay: MIRROR_AMBER,
        colorTip: MIRROR_CRIMSON,
        hubFinish: 'brass',
        rayFinish: 'emissive',
        plane: 'xy',
      }),
    U
  );
  eclipseOrb.add(amberCoronaRays);

  const crimsonFlameVortex = new THREE.Group();
  crimsonFlameVortex.position.set(-0.011 * U, -0.2 * U, 1.3 * U);
  attachVoxelGridLazy(
    crimsonFlameVortex,
    () =>
      buildFlameMantleGrid({
        innerRadius: 3.15,
        topHeight: 4.4,
        tongueCount: 3,
        colorBase: MIRROR_CRIMSON,
        colorMid: MIRROR_AMBER,
        colorTip: BRASS_BRIGHT,
        baseFinish: 'emissive',
      }),
    U
  );
  eclipseOrb.add(crimsonFlameVortex);

  const eclipseSparks: Array<{ node: THREE.Group; phaseOffset: number }> = [];
  for (let i = 0; i < 2; i++) {
    const sp = new THREE.Group();
    sp.position.set(Math.cos(i * Math.PI) * 5.2 * U, 0, Math.sin(i * Math.PI) * 5.2 * U);
    attachVoxelGridLazy(sp, () => buildStarletDiamondGrid(MIRROR_AMBER, MIRROR_CRIMSON), U);
    eclipseOrb.add(sp);
    eclipseSparks.push({ node: sp, phaseOffset: i * Math.PI });
  }
  headPivot.add(eclipseOrb);
  torsoPivot.add(headPivot);

  const leftWingSpring = createSpring2DState();
  const rightWingSpring = createSpring2DState();
  const tailSpring = createSpring2DState();
  const headSpring = createSpring2DState();
  const windSample = { windX: 0, windZ: 0, gust: 0 };
  const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
  const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
  const baseShadowR = scaffold.shadowMesh.scale.x || 5.2;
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
      attackBlend = damp(attackBlend, animState === 'attack' ? 1 : 0, 15.0);
      defeatBlend = damp(defeatBlend, animState === 'defeat' ? 1 : 0, 8.0);
      const defeatDrop = animState === 'defeat' ? Math.min(1, animElapsed / 0.52) * defeatBlend : defeatBlend;

      const BASE_ROOT_Y = 0.52 * U;
      rootBody.position.set(0, BASE_ROOT_Y, 0);
      rootBody.rotation.set(0, 0, 0);
      torsoPivot.position.set(0.023 * U, (17.5 + 0.031) * U, (0.5 + 0.029) * U);
      torsoPivot.rotation.set(0, 0, 0);
      leftWingPivot.rotation.set(0, 0, 0);
      rightWingPivot.rotation.set(0, 0, 0);
      tailPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      eclipseOrb.position.set(0.011 * U, (7.4 + 0.053) * U, (17.6 + 0.019) * U);

      const breathWave = Math.sin(elapsed * 2.5);
      const breathSlope = Math.cos(elapsed * 2.5);
      const idleScale = Math.max(0, 1 - defeatDrop * 0.9);
      let bodyLiftY = BASE_ROOT_Y;
      let torsoY = (17.531 + breathWave * 0.45 * idleScale) * U;
      let torsoZ = 0.529 * U;
      let torsoRotX = breathSlope * 0.035 * idleScale;
      let torsoRotZ = 0;
      let lWingPitch = breathSlope * 0.06 * idleScale;
      let lWingRoll = breathWave * 0.16 * idleScale;
      let rWingPitch = breathSlope * 0.06 * idleScale;
      let rWingRoll = -breathWave * 0.16 * idleScale;
      let tailPitch = -breathWave * 0.08 * idleScale;
      let headPitch = -breathSlope * 0.02 * idleScale;
      let headYaw = Math.sin(elapsed * 0.9) * 0.1 * idleScale;

      // Walk = Raptor Flight: forward torso pitch tucks talons back, deep wingbeats, head locked level
      if (walkBlend > 0.002) {
        const w = walkBlend;
        const flapTime = elapsed * 7.6;
        const flapWave = Math.sin(flapTime) - 0.18 * Math.sin(flapTime * 2);
        const flapCos = Math.cos(flapTime);
        bodyLiftY += (2.48 - flapWave * 0.22) * w;
        torsoRotX = torsoRotX * (1 - w) + (0.34 + flapCos * 0.06) * w;
        torsoRotZ += Math.sin(elapsed * 3.8) * 0.07 * w;
        const downSweep = -0.14 + flapWave * 0.56;
        lWingRoll = lWingRoll * (1 - w) + downSweep * w;
        rWingRoll = rWingRoll * (1 - w) - downSweep * w;
        const featherTwist = 0.16 + flapCos * 0.2;
        lWingPitch = lWingPitch * (1 - w) + featherTwist * w;
        rWingPitch = rWingPitch * (1 - w) + featherTwist * w;
        tailPitch = tailPitch * (1 - w) + (-0.24 + flapWave * 0.12) * w;
        headPitch = headPitch * (1 - w) + (-0.28 - flapCos * 0.05) * w;
      }

      // Attack = 2-Beat Eclipse Talon Slash [0.34, 0.72]
      if (attackBlend > 0.002) {
        evalBeatStrikeEnvelope(animElapsed, [0.34, 0.72], 0.78, attackEnv);
        const a = attackBlend;
        const { anticipation, strike, beatIndex } = attackEnv;
        const sideBank = beatIndex === 0 ? 1 : -1;
        bodyLiftY += (0.95 + 0.42 * anticipation + 0.15 * strike) * a;
        torsoZ += (-1.2 * anticipation + 4.4 * strike) * U * a;
        torsoRotX += (-0.26 * anticipation + 0.42 * strike) * a;
        torsoRotZ += sideBank * 0.2 * strike * a;
        lWingRoll += (0.44 * anticipation - 0.52 * strike) * a;
        rWingRoll += (-0.44 * anticipation + 0.52 * strike) * a;
        lWingPitch += 0.24 * strike * a;
        rWingPitch += 0.24 * strike * a;
        headPitch += (0.14 * anticipation - 0.26 * strike) * a;
        tailPitch += (-0.2 * anticipation + 0.18 * strike) * a;
      }

      // Defeat = Wing-fold stall drop onto claws/breast, keeping minY >= 0
      if (defeatDrop > 0.002) {
        const d = defeatDrop;
        bodyLiftY = Math.max(BASE_ROOT_Y, bodyLiftY * (1 - d) + 0.65 * d);
        torsoY -= 1.6 * U * d;
        torsoRotX += 0.42 * d;
        torsoRotZ += 0.2 * d;
        lWingRoll = lWingRoll * (1 - d) - 0.48 * d;
        rWingRoll = rWingRoll * (1 - d) + 0.48 * d;
        lWingPitch = lWingPitch * (1 - d) + 0.24 * d;
        rWingPitch = rWingPitch * (1 - d) + 0.24 * d;
        headPitch += 0.44 * d;
        tailPitch -= 0.22 * d;
      }

      rootBody.position.y = bodyLiftY;
      torsoPivot.position.set(0.023 * U, torsoY, torsoZ);
      torsoPivot.rotation.set(torsoRotX, 0, torsoRotZ);

      const shadowScale = baseShadowR * Math.max(0.6, 1 - Math.min(1, bodyLiftY / 2.2) * 0.3);
      scaffold.shadowMesh.scale.set(shadowScale, 1, shadowScale);

      sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 4.9, windSample);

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
      leftWingPivot.rotation.set(leftWingSpring.angleX, 0, leftWingSpring.angleZ);
      rightWingPivot.rotation.set(rightWingSpring.angleX, 0, rightWingSpring.angleZ);

      stepSpring2D(
        tailSpring,
        safeDt,
        tailPitch + windSample.windX * 0.05 * leatherPreset.windScale,
        windSample.windZ * 0.06 * leatherPreset.windScale,
        -breathSlope * 0.9 * idleScale,
        0,
        leatherPreset
      );
      tailPivot.rotation.set(tailSpring.angleX, 0, tailSpring.angleZ);

      stepSpring2D(
        headSpring,
        safeDt,
        headPitch,
        windSample.windZ * 0.02,
        0,
        0,
        leatherPreset,
        headYaw
      );
      headPivot.rotation.set(headSpring.angleX, headSpring.yaw, headSpring.angleZ);

      const orbScale = 1 - defeatDrop * 0.35;
      eclipseOrb.position.y = (7.453 + Math.sin(elapsed * 3.1) * 0.7 * idleScale) * U;
      eclipseCore.rotation.y = elapsed * 1.25 * (1 - defeatDrop * 0.7);
      eclipseCore.scale.setScalar((1 + Math.sin(elapsed * 3.0) * 0.055) * orbScale);
      amberCoronaRays.rotation.z = elapsed * (1.45 + attackEnv.strike * 2.0) * (1 - defeatDrop * 0.75);
      amberCoronaRays.rotation.x = 0.04 + Math.sin(elapsed * 1.4) * 0.06;
      crimsonFlameVortex.rotation.y = -elapsed * 2.4 * (1 - defeatDrop * 0.7);
      crimsonFlameVortex.scale.setScalar((0.95 + Math.sin(elapsed * 4.2) * 0.08 + attackEnv.strike * 0.16) * orbScale);

      for (let i = 0; i < eclipseSparks.length; i++) {
        const s = eclipseSparks[i];
        const ang = s.phaseOffset + elapsed * 2.0;
        s.node.position.set(
          Math.cos(ang) * 5.2 * U,
          Math.sin(elapsed * 3.2 + i * 2.1) * 1.8 * U,
          Math.sin(ang) * 5.2 * U
        );
        s.node.rotation.y = -ang;
        s.node.scale.setScalar((0.8 + Math.sin(elapsed * 4.4 + i) * 0.25) * (1 - defeatDrop * 0.65));
      }

      materials.emissive.emissiveIntensity =
        (1.4 + Math.sin(elapsed * 3.4) * 0.25 + attackEnv.strike * attackBlend * 0.6) *
        (1 - defeatDrop * 0.8);
    }
  );
}
