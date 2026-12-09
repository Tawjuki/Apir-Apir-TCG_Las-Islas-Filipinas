import * as THREE from 'three';
import {
  createMythicScaffold,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid } from './voxelGrid';
import { buildVoxelSparkGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  applyGravityPendulumSpringPivot,
  createSpring2DState,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Sarimanok (Iridescent Maranao Royal Bird of Fortune).
 * Built on U = 0.14 micro-voxel grid (~101 voxels = 14.14u, 4x arena scale) perched
 * atop a sculpted iridescent Okir cloud-wave pedestal, with steeply arched V-dihedral
 * rainbow wings, forward-projected S-neck & Lucky Fish cleanly separated from tail fan.
 */
export function createMythicHeroSarimanok(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const U = 0.18;
  const scaffold = createMythicScaffold({
    id: 'sarimanok',
    name: 'Sarimanok',
    title: 'Royal Bird of Fortune',
    podiumCenter,
    castShadow,
    emissiveHex: 0xffc83d,
    emissiveIntensity: 1.35,
    shadowRadius: 5.0,
    hitBounds: { w: 11.4, h: 15.0, d: 11.8, y: 7.2, z: 0.2 },
    inspectCenterY: 7.1,
    inspectDefaultDistance: 24.5,
    inspectMinDistance: 7.5,
    inspectMaxDistance: 46.0,
  });
  const { rootBody, attachVoxelGridLazy, materials } = scaffold;
  rootBody.position.y = 0.52 * U;

  const COBALT = 0x1c3a8a;
  const TURQUOISE = 0x18a39e;
  const EMERALD = 0x229954;
  const SCARLET = 0xc92a2a;
  const VIOLET = 0x6f2da8;
  const GOLD = 0xe8b931;
  const GOLD_BRIGHT = 0xffe46e;
  const FISH_SILVER = 0xdbe8f5;
  const EYE_GLOW = 0xffdd55;
  const PUPIL_DARK = 0x101422;
  const rainbowColors = [SCARLET, GOLD, TURQUOISE, EMERALD, COBALT, VIOLET];

  // =========================================================================
  // 1. ROYAL AVIAN TORSO, FORWARD S-NECK & GROUNDED GOLDEN ROOSTER TALONS
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0.023 * U, (16.5 + 0.031) * U, (1.5 + 0.029) * U);
  attachVoxelGridLazy(torsoPivot, () => {
    const torsoGrid = new VoxelSculptGrid();

  // Proud S-curved neck thrusting head cleanly forward (+Z up to 14.5) of tail fan!
  torsoGrid.fillSpline(
    [
      { x: 0, y: -4, z: -9, rx: 4.8, ry: 3.6, rz: 4.5 },
      { x: 0, y: 0, z: -1, rx: 7.4, ry: 6.0, rz: 6.4 },
      { x: 0, y: 5, z: 7, rx: 6.8, ry: 5.8, rz: 5.8 },
      { x: 0, y: 13, z: 12.5, rx: 4.3, ry: 4.1, rz: 4.3 },
      { x: 0, y: 21, z: 14.8, rx: 3.7, ry: 3.6, rz: 3.7 },
      { x: 0, y: 29, z: 14.2, rx: 3.4, ry: 3.2, rz: 3.4 },
    ],
    (_x, y, _z, u, _ny, nz) => {
      if (nz > 0.45 && y > -1 && y < 15) {
        return rainbowColors[Math.floor(u * 12) % rainbowColors.length];
      }
      return y > 18 ? SCARLET : y > 8 ? TURQUOISE : COBALT;
    },
    (_x, y, _z, u, _ny, nz) => (nz > 0.45 && y > -1 && y < 15 && Math.floor(u * 12) % 2 === 1 ? 'brass' : 'scale'),
    12
  );

  // Golden Maranao Breast Shield & Throat Collar
  torsoGrid.fillEllipsoid(0, 5.0, 12.4, 2.6, 2.6, 0.9, GOLD_BRIGHT, 'brass');
  torsoGrid.fillEllipsoid(0, 5.0, 13.0, 1.2, 1.2, 0.5, EYE_GLOW, 'emissive');
  torsoGrid.fillEllipsoid(0, 20.0, 17.5, 2.5, 3.6, 0.7, GOLD_BRIGHT, 'brass');

  // Strong Rooster Legs, Spurs & Grounded Talons standing directly on y = 0
  for (const side of [-1, 1] as const) {
    torsoGrid.fillSpline(
      [
        { x: side * 4.4, y: -3.5, z: -1.0, rx: 2.4, ry: 2.4, rz: 2.7 },
        { x: side * 4.6, y: -9.5, z: -1.4, rx: 1.3, ry: 1.4, rz: 1.5 },
        { x: side * 4.5, y: -14.8, z: -0.5, rx: 1.4, ry: 1.2, rz: 1.5 },
      ],
      (_x, y) => (y < -6.5 ? GOLD_BRIGHT : SCARLET),
      (_x, y) => (y < -6.5 ? 'brass' : 'scale'),
      8
    );
    torsoGrid.set(side * 4.6, -10.5, -2.8, GOLD_BRIGHT, 'brass');
    for (const dx of [-1.3, 0, 1.3]) {
      torsoGrid.fillTaperedSegment(
        side * 4.5 + dx,
        -14.8,
        0.0,
        side * 4.5 + dx * 1.15,
        -15.6,
        3.0,
        0.5,
        0.45,
        0.5,
        0.35,
        0.35,
        0.35,
        GOLD_BRIGHT,
        'brass',
        0.4
      );
    }
    torsoGrid.fillTaperedSegment(
      side * 4.5,
      -14.8,
      -1.0,
      side * 4.5,
      -15.6,
      -3.2,
      0.5,
      0.45,
      0.5,
      0.35,
      0.35,
      0.35,
      GOLD_BRIGHT,
      'brass',
      0.4
    );
  }

    return torsoGrid;
  }, U);
  rootBody.add(torsoPivot);

  // =========================================================================
  // 3. STEEPLY ARCHED RAINBOW OKIR WINGS (V-dihedral, max x <= ±34*U = 6.12u)
  // =========================================================================
  const buildRainbowWingGrid = (side: 1 | -1): VoxelSculptGrid => {
    const wg = new VoxelSculptGrid();
    wg.fillSpline(
      [
        { x: 0, y: 0, z: 0, rx: 1.9, ry: 1.6, rz: 2.1 },
        { x: side * 8.5, y: 10.5, z: -2.0, rx: 1.7, ry: 1.4, rz: 1.9 },
        { x: side * 17.5, y: 19.0, z: -5.5, rx: 1.3, ry: 1.1, rz: 1.6 },
        { x: side * 25.0, y: 24.5, z: -10.0, rx: 0.8, ry: 0.8, rz: 1.1 },
      ],
      (_x, y) => (y > 20 ? EYE_GLOW : GOLD_BRIGHT),
      (_x, y) => (y > 20 ? 'emissive' : 'brass'),
      11
    );
    for (let f = 0; f < 10; f++) {
      const u = f / 9;
      const fx = side * (3.0 + u * 22.0);
      const fy = u * 23.5;
      const fzStart = -0.5 - u * 8.5;
      const featherDrop = 11.5 - u * 2.4 + (f % 2) * 1.3;
      wg.fillTaperedSegment(
        fx,
        fy,
        fzStart,
        fx + side * 2.0,
        fy - featherDrop * 0.72,
        fzStart - featherDrop * 0.75,
        1.5,
        0.7,
        1.4,
        0.9,
        0.45,
        0.95,
        (_x, y) =>
          y < fy - featherDrop * 0.5
            ? f >= 5
              ? EYE_GLOW
              : GOLD_BRIGHT
            : rainbowColors[f % rainbowColors.length],
        (_x, y) =>
          y < fy - featherDrop * 0.5
            ? f >= 5
              ? 'emissive'
              : 'brass'
            : f % 2 === 1
              ? 'brass'
              : 'scale',
        0.45
      );
    }
    return wg;
  };
  const leftWing = new THREE.Group();
  leftWing.position.set((6.0 + 0.037) * U, (5.5 + 0.041) * U, (1.5 + 0.019) * U);
  attachVoxelGridLazy(leftWing, () => buildRainbowWingGrid(1), U);
  const rightWing = new THREE.Group();
  rightWing.position.set((-6.0 - 0.041) * U, (5.5 + 0.043) * U, (1.5 - 0.023) * U);
  attachVoxelGridLazy(rightWing, () => buildRainbowWingGrid(-1), U);
  torsoPivot.add(leftWing, rightWing);

  // =========================================================================
  // 4. SOARING 9-PLUME RAINBOW TAIL FAN (peaks at 39 - 2 + 63.5 = 100.5*U = 14.07u)
  // =========================================================================
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.017 * U, (-2.0 - 0.023) * U, (-10.5 - 0.037) * U);
  attachVoxelGridLazy(tailPivot, () => {
    const tailGrid = new VoxelSculptGrid();
    tailGrid.fillEllipsoid(0, 0, -2.0, 4.4, 2.6, 3.8, GOLD, 'brass');
    for (let p = -4; p <= 4; p++) {
      const absP = Math.abs(p);
      const colA = rainbowColors[(p + 4) % rainbowColors.length];
      const colB = rainbowColors[(p + 7) % rainbowColors.length];
      const peakY = 61.5 - absP * 5.0;
      tailGrid.fillSpline(
        [
          { x: p * 1.1, y: 0, z: -2.0, rx: 1.0, ry: 0.7, rz: 1.0 },
          { x: p * 2.4, y: 13 - absP * 1.0, z: -14.0 + absP * 0.6, rx: 0.95, ry: 0.9, rz: 1.0 },
          { x: p * 3.3, y: peakY * 0.62, z: -21.0 + absP * 1.0, rx: 0.9, ry: 0.9, rz: 0.9 },
          { x: p * 3.5, y: peakY, z: -17.5 + absP * 1.0, rx: 0.85, ry: 0.9, rz: 0.85 },
        ],
        (_x, _y, _z, u) => (u > 0.86 ? GOLD_BRIGHT : u > 0.45 ? colB : colA),
        (_x, _y, _z, u) => (u > 0.86 ? 'brass' : 'scale'),
        11
      );
      tailGrid.fillEllipsoid(p * 3.5, peakY + 1.5, -17.5 + absP * 1.0, 1.5, 1.7, 1.0, GOLD_BRIGHT, 'brass');
      tailGrid.set(Math.round(p * 3.5), Math.round(peakY + 1.5), Math.round(-16.5 + absP * 1.0), EYE_GLOW, 'emissive');
    }
    return tailGrid;
  }, U);
  torsoPivot.add(tailPivot);

  // =========================================================================
  // 5. NOBLE ROOSTER HEAD, SCALLOPED COMB & LUCKY SILVER-GOLD FISH
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0.029 * U, (29.5 + 0.037) * U, (14.2 + 0.031) * U);
  attachVoxelGridLazy(headPivot, () => {
    const headGrid = new VoxelSculptGrid();

  headGrid.fillEllipsoid(0, 4.5, 0.8, 4.6, 4.4, 5.2, TURQUOISE, 'scale');
  headGrid.fillEllipsoid(0, 8.6, 0.5, 3.8, 1.4, 4.4, GOLD, 'brass');
  for (let c = 0; c < 4; c++) {
    headGrid.fillTaperedSegment(
      0,
      9.0,
      3.0 - c * 2.2,
      0,
      14.5 - Math.abs(c - 1.2) * 1.2,
      2.2 - c * 2.6,
      1.0,
      1.0,
      1.2,
      0.55,
      0.65,
      0.8,
      c % 2 === 1 ? GOLD_BRIGHT : SCARLET,
      c % 2 === 1 ? 'brass' : 'fin',
      0.45
    );
  }
  for (const side of [-1, 1] as const) {
    headGrid.fillEllipsoid(side * 1.8, 0.6, 5.2, 0.95, 1.9, 1.2, SCARLET, 'fin');
    headGrid.fillEllipsoid(side * 4.5, 3.2, -0.5, 0.9, 1.8, 2.0, VIOLET, 'scale');
    headGrid.fillBox(side * 3, 4, 2, side * 3, 5, 4, COBALT, 'scale');
  }
  headGrid.fillSpline(
    [
      { x: 0, y: 4.5, z: 4.8, rx: 2.2, ry: 1.6, rz: 1.8 },
      { x: 0, y: 4.2, z: 8.8, rx: 1.3, ry: 1.1, rz: 1.6 },
      { x: 0, y: 3.4, z: 11.4, rx: 0.7, ry: 0.7, rz: 1.0 },
    ],
    GOLD_BRIGHT,
    'brass',
    7
  );
  headGrid.fillTaperedSegment(0, 2.8, 4.8, 0, 2.6, 9.5, 1.5, 0.8, 1.0, 0.65, 0.55, 0.8, GOLD, 'brass', 0.45);

  headGrid.carveBox(4, 4, 2, 4, 5, 4);
  headGrid.carveBox(-4, 4, 2, -4, 5, 4);
    return headGrid;
  }, U);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.043 * U, 0.017 * U, 0.047 * U);
  attachVoxelGridLazy(eyesOpenGroup, () => {
    const eyesOpenGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      const ex = side * 4;
      eyesOpenGrid.set(ex, 5, 4, EYE_GLOW, 'emissive');
      eyesOpenGrid.set(ex, 4, 4, EYE_GLOW, 'emissive');
      eyesOpenGrid.set(ex, 5, 3, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 4, 3, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 5, 2, EYE_GLOW, 'emissive');
      eyesOpenGrid.set(ex, 4, 2, GOLD_BRIGHT, 'brass');
    }
    return eyesOpenGrid;
  }, U);
  headPivot.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.043 * U, 0.017 * U, 0.047 * U);
  attachVoxelGridLazy(eyesClosedGroup, () => {
    const eyesClosedGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesClosedGrid.fillBox(side * 4, 5, 2, side * 4, 5, 4, TURQUOISE, 'scale');
      eyesClosedGrid.fillBox(side * 4, 4, 2, side * 4, 4, 4, COBALT, 'scale');
    }
    return eyesClosedGrid;
  }, U);
  eyesClosedGroup.visible = false;
  headPivot.add(eyesClosedGroup);

  // Lucky Silver-Gold Fish suspended crisply forward from beak
  const luckyFish = new THREE.Group();
  luckyFish.position.set(0.011 * U, (2.2 + 0.053) * U, (12.2 + 0.019) * U);
  attachVoxelGridLazy(luckyFish, () => {
    const fishGrid = new VoxelSculptGrid();
    fishGrid.fillSpline(
      [
        { x: -4.2, y: 0, z: 0, rx: 1.3, ry: 2.0, rz: 1.5 },
        { x: 0, y: 0, z: 0, rx: 2.2, ry: 2.4, rz: 1.7 },
        { x: 3.8, y: 0, z: 0, rx: 1.2, ry: 1.3, rz: 1.1 },
      ],
      (_x, y) => (y > 0 ? FISH_SILVER : GOLD_BRIGHT),
      'brass',
      8
    );
    fishGrid.fillTaperedSegment(3.8, 0, 0, 6.2, 2.2, 0, 0.7, 0.7, 0.5, 0.5, 0.9, 0.4, GOLD_BRIGHT, 'brass', 0.45);
    fishGrid.fillTaperedSegment(3.8, 0, 0, 6.2, -2.2, 0, 0.7, 0.7, 0.5, 0.5, 0.9, 0.4, GOLD_BRIGHT, 'brass', 0.45);
    fishGrid.fillTaperedSegment(0, 2.2, 0, 1.0, 3.8, 0, 1.2, 0.6, 0.5, 0.8, 0.6, 0.4, GOLD, 'brass', 0.45);
    fishGrid.set(-2, 1, 2, EYE_GLOW, 'emissive');
    return fishGrid;
  }, U);
  headPivot.add(luckyFish);

  const fortuneSparkles: Array<{ node: THREE.Group; phaseOffset: number }> = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Group();
    const phaseOffset = i * ((Math.PI * 2) / 3) + 0.43;
    const ang = phaseOffset;
    sp.position.set(
      Math.cos(ang) * 8.4 * U,
      (3.471 + Math.sin(phaseOffset) * 2.1) * U,
      12.2 * U + Math.sin(ang) * 5.8 * U
    );
    sp.scale.setScalar(0.65 + Math.sin(i * 1.9) * 0.32);
    attachVoxelGridLazy(
      sp,
      () => buildVoxelSparkGrid(i % 2 === 0 ? EYE_GLOW : TURQUOISE, GOLD_BRIGHT, 1.0),
      U
    );
    headPivot.add(sp);
    fortuneSparkles.push({ node: sp, phaseOffset });
  }
  torsoPivot.add(headPivot);

  const fishSpring = createSpring2DState();
  const leftWingSpring = createSpring2DState();
  const rightWingSpring = createSpring2DState();
  const tailSpring = createSpring2DState();
  const windSample = { windX: 0, windZ: 0, gust: 0 };
  const pendulumPreset = SECONDARY_SPRING_PRESETS.heavyPendulum;
  const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
  const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;
  const parentChain: readonly THREE.Object3D[] = [torsoPivot, headPivot];

  return scaffold.finalize(
    eyesOpenGroup,
    eyesClosedGroup,
    (dt, elapsed) => {
      torsoPivot.position.set(0.023 * U, (16.5 + 0.031) * U, (1.5 + 0.029) * U);
      torsoPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      luckyFish.rotation.set(0, 0, 0);
      leftWing.rotation.set(0, 0, 0);
      rightWing.rotation.set(0, 0, 0);
      tailPivot.rotation.set(0, 0, 0);

      const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
      const breathWave = Math.sin(elapsed * 2.5);
      const breathSlope = Math.cos(elapsed * 2.5);
      torsoPivot.position.y = (16.531 + breathWave * 0.45) * U;
      torsoPivot.rotation.x = breathSlope * 0.03;
      headPivot.rotation.y = Math.sin(elapsed * 1.1) * 0.12;

      sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 4.1, windSample);

      stepSpring2D(
        fishSpring,
        safeDt,
        breathSlope * 0.04 + windSample.windX * 0.08 * pendulumPreset.windScale,
        Math.sin(elapsed * 3.0) * 0.12 + windSample.windZ * 0.1 * pendulumPreset.windScale,
        -Math.sin(elapsed * 1.1) * 1.6,
        breathSlope * 1.4,
        pendulumPreset,
        Math.sin(elapsed * 1.9) * 0.08
      );
      applyGravityPendulumSpringPivot(
        luckyFish,
        parentChain,
        fishSpring.angleX,
        fishSpring.angleZ,
        pendulumPreset.gravityWeight,
        fishSpring.yaw
      );
      luckyFish.position.y = (2.253 + Math.sin(elapsed * 2.6) * 0.35) * U;

      stepSpring2D(
        leftWingSpring,
        safeDt,
        breathSlope * 0.06 + windSample.windX * 0.04,
        breathWave * 0.18 + windSample.windZ * 0.04,
        0,
        0,
        clothPreset
      );
      stepSpring2D(
        rightWingSpring,
        safeDt,
        breathSlope * 0.06 + windSample.windX * 0.04,
        -breathWave * 0.18 + windSample.windZ * 0.04,
        0,
        0,
        clothPreset
      );
      leftWing.rotation.set(leftWingSpring.angleX, 0, leftWingSpring.angleZ);
      rightWing.rotation.set(rightWingSpring.angleX, 0, rightWingSpring.angleZ);

      stepSpring2D(
        tailSpring,
        safeDt,
        -breathWave * 0.08 + windSample.windX * 0.06 * plumePreset.windScale,
        windSample.windZ * 0.07 * plumePreset.windScale,
        -breathSlope * 1.1,
        0,
        plumePreset
      );
      tailPivot.rotation.set(tailSpring.angleX, 0, tailSpring.angleZ);

      for (let i = 0; i < fortuneSparkles.length; i++) {
        const sp = fortuneSparkles[i];
        const ang = sp.phaseOffset + elapsed * 1.65;
        const rx = 8.4 * U;
        const rz = 5.8 * U;
        sp.node.position.set(
          Math.cos(ang) * rx,
          (3.471 + Math.sin(elapsed * 3.1 + sp.phaseOffset) * 2.1) * U,
          12.2 * U + Math.sin(ang) * rz
        );
        sp.node.scale.setScalar(0.65 + Math.sin(elapsed * 4.8 + i * 1.9) * 0.32);
      }

      materials.emissive.emissiveIntensity = 1.25 + Math.sin(elapsed * 2.8) * 0.2;
    }
  );
}
