import * as THREE from 'three';
import {
  createMythicScaffold,
  evalBeatStrikeEnvelope,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import { buildVoxelSparkGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Bacobaco (Volcanic Sea-Turtle Spirit).
 * Built on U = 0.14 micro-voxel grid (~100 voxels = 14.00u, 4x arena scale) with
 * wide low-slung sea-turtle carapace dome (rx=26, rz=27, ry=22), rugged stepped
 * basalt volcano cone (y=18..42), meandering magma veins, blossoming multi-puff
 * ash-and-fire eruption cloud rising cleanly from the glowing caldera, and bold
 * forward-thrusting snapping-turtle head with glowing ember eyes.
 */
export function createMythicHeroBacobaco(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const U = 0.14;
  const scaffold = createMythicScaffold({
    id: 'bacobaco',
    name: 'Bacobaco',
    title: 'Volcanic Sea-Turtle Spirit',
    podiumCenter,
    castShadow,
    emissiveHex: 0xff5e14,
    emissiveIntensity: 1.5,
    shadowRadius: 5.5,
    hitBounds: { w: 11.6, h: 15.0, d: 11.8, y: 7.2, z: 0.2 },
    inspectCenterY: 7.0,
    inspectDefaultDistance: 24.5,
    inspectMinDistance: 7.5,
    inspectMaxDistance: 46.0,
  });
  const { rootBody, attachVoxelGridLazy, materials } = scaffold;

  const SHELL_DARK = 0x1e2426;
  const SHELL_STONE = 0x353f42;
  const ASH_MID = 0x485156;
  const ASH_DARK = 0x262b2e;
  const MOSS_TEAL = 0x26594f;
  const MOSS_BRIGHT = 0x3d8773;
  const BELLY_IVORY = 0xc9b58d;
  const BELLY_SHADE = 0x998462;
  const SKIN_TURTLE = 0x2f4d4a;
  const BARNACLE_GOLD = 0xe3b45b;
  const MAGMA_ORANGE = 0xff621a;
  const MAGMA_CORE = 0xffcf54;
  const PUPIL_DARK = 0x1a0803;

  // =========================================================================
  // 1. SEGMENTED PLASTRON BELLY & 4 CLAWED PADDLE-FLIPPERS (y = 0 .. 11)
  // =========================================================================
  attachVoxelGridLazy(rootBody, () => {
    const lowerGrid = new VoxelSculptGrid();
  lowerGrid.fillEllipsoid(
    0,
    5.5,
    0,
    20.0,
    5.0,
    21.5,
    (_x, y, z) => {
      if (y > 7.5) return BELLY_IVORY;
      return Math.abs(Math.round(z)) % 6 === 0 ? BELLY_IVORY : BELLY_SHADE;
    },
    'fin'
  );
  lowerGrid.carveBox(-22, -2, -24, 22, 0, 24);

  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      lowerGrid.fillSpline(
        [
          { x: sx * 15.0, y: 6.0, z: sz * 11.5, rx: 3.8, ry: 2.8, rz: 4.2 },
          { x: sx * 24.5, y: 4.0, z: sz * 15.5, rx: 4.6, ry: 2.0, rz: 4.8 },
          { x: sx * 31.5, y: 2.2, z: sz * 17.5, rx: 3.3, ry: 1.5, rz: 3.8 },
        ],
        (x, y, z) => {
          if (y > 4.8 && Math.abs(Math.round(x + z)) % 5 === 0) return BARNACLE_GOLD;
          if (Math.abs(Math.round(x)) > 28 && y > 2.8) return MAGMA_ORANGE;
          return y < 3.2 ? MOSS_TEAL : SKIN_TURTLE;
        },
        (x, y, z) => {
          if (y > 4.8 && Math.abs(Math.round(x + z)) % 5 === 0) return 'brass';
          if (Math.abs(Math.round(x)) > 28 && y > 2.8) return 'emissive';
          return 'scale';
        },
        9
      );
      for (const dz of [-2.2, 0, 2.2]) {
        lowerGrid.fillTaperedSegment(
          sx * 32.5,
          1.8,
          sz * 18.0 + dz,
          sx * 35.8,
          1.2,
          sz * 18.6 + dz,
          0.9,
          0.7,
          0.7,
          0.45,
          0.45,
          0.45,
          BELLY_IVORY,
          'fin',
          0.45
        );
      }
    }
  }
    return lowerGrid;
  }, U);

  // =========================================================================
  // 2. BROAD SEA-TURTLE VOLCANO CARAPACE & BLOSSOMING ERUPTION CLOUD
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0.017 * U, (10.5 + 0.023) * U, 0.013 * U);
  attachVoxelGridLazy(torsoPivot, () => {
    const shellGrid = new VoxelSculptGrid();

  // Wide, low-slung authentic turtle carapace dome (rx=26.5, rz=27.5, ry=21.5)
  shellGrid.fillEllipsoid(
    0,
    1.0,
    0,
    26.5,
    21.5,
    27.5,
    (x, y, z) => {
      if (y < 0) return null;
      const distRim = Math.hypot(x / 26.5, z / 27.5);
      const meanderX = x + Math.sin(y * 0.35 + z * 0.16) * 2.5;
      const meanderZ = z + Math.cos(y * 0.32 + x * 0.16) * 2.5;
      const onLavaVein =
        y > 4 &&
        (Math.abs(meanderX) < 1.1 || Math.abs(meanderZ) < 1.1) &&
        distRim > 0.25 &&
        distRim < 0.92;
      if (onLavaVein) return Math.sin(x * 0.5 + y * 0.5) > 0.2 ? MAGMA_CORE : MAGMA_ORANGE;
      if (distRim > 0.89 && y < 5.5) return BARNACLE_GOLD;
      const scute =
        (Math.abs(Math.round(x / 3)) + Math.abs(Math.round(y / 3)) + Math.abs(Math.round(z / 3))) % 2 === 0;
      if (y > 14) return scute ? SHELL_STONE : SHELL_DARK;
      return scute ? MOSS_TEAL : lerpHex(SHELL_DARK, MOSS_BRIGHT, 0.35);
    },
    (x, y, z) => {
      const distRim = Math.hypot(x / 26.5, z / 27.5);
      const meanderX = x + Math.sin(y * 0.35 + z * 0.16) * 2.5;
      const meanderZ = z + Math.cos(y * 0.32 + x * 0.16) * 2.5;
      const onLavaVein =
        y > 4 &&
        (Math.abs(meanderX) < 1.1 || Math.abs(meanderZ) < 1.1) &&
        distRim > 0.25 &&
        distRim < 0.92;
      if (onLavaVein) return 'emissive';
      if (distRim > 0.89 && y < 5.5) return 'brass';
      return 'scale';
    }
  );

  // Rugged wide volcanic crater mountain crowning the shell (y = 18 .. 43)
  shellGrid.fillSpline(
    [
      { x: 0, y: 18, z: -1, rx: 16.5, ry: 4.0, rz: 16.5 },
      { x: 0, y: 27, z: -1, rx: 13.0, ry: 4.0, rz: 13.0 },
      { x: 0, y: 35, z: -1, rx: 10.2, ry: 3.5, rz: 10.2 },
      { x: 0, y: 42, z: -1, rx: 8.8, ry: 2.5, rz: 8.8 },
    ],
    (x, y, z) => {
      const meander = Math.sin(y * 0.36 + x * 0.22) + Math.cos(y * 0.32 + z * 0.22);
      if (Math.abs(meander) < 0.3 && y < 40) return MAGMA_ORANGE;
      return y > 38 ? SHELL_DARK : SHELL_STONE;
    },
    (x, y, z) => {
      const meander = Math.sin(y * 0.36 + x * 0.22) + Math.cos(y * 0.32 + z * 0.22);
      return Math.abs(meander) < 0.3 && y < 40 ? 'emissive' : 'scale';
    },
    10
  );

  // Jagged basalt rock spurs gripping the mountain cone
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    shellGrid.fillTaperedSegment(
      Math.cos(a) * 16.5,
      14,
      -1 + Math.sin(a) * 16.5,
      Math.cos(a) * 9.5,
      36,
      -1 + Math.sin(a) * 9.5,
      3.4,
      2.6,
      3.4,
      1.5,
      1.8,
      1.5,
      i % 2 === 0 ? SHELL_DARK : SHELL_STONE,
      'scale',
      0.55
    );
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    shellGrid.fillEllipsoid(
      Math.cos(a) * 21.5,
      9.0,
      Math.sin(a) * 22.0,
      2.3,
      2.0,
      2.3,
      i % 3 === 0 ? BARNACLE_GOLD : MOSS_BRIGHT,
      i % 3 === 0 ? 'brass' : 'scale'
    );
  }

  // Wide jagged crater mouth & bubbling molten magma pool (y = 39 .. 44)
  shellGrid.carveEllipsoid(0, 44, -1, 6.0, 3.8, 6.0);
  shellGrid.fillEllipsoid(0, 40.5, -1, 5.6, 1.8, 5.6, MAGMA_ORANGE, 'emissive');
  shellGrid.fillEllipsoid(0, 41.5, -1, 3.4, 1.4, 3.4, MAGMA_CORE, 'emissive');

  // Armored Magma Tail (-Z)
  shellGrid.fillSpline(
    [
      { x: 0, y: 3, z: -24, rx: 4.5, ry: 3.2, rz: 3.5 },
      { x: 0, y: 2.5, z: -31, rx: 3.0, ry: 2.2, rz: 3.0 },
      { x: 0, y: 2.0, z: -36, rx: 1.5, ry: 1.3, rz: 2.0 },
    ],
    (_x, y) => (y > 3.8 ? MAGMA_ORANGE : SHELL_DARK),
    (_x, y) => (y > 3.8 ? 'emissive' : 'scale'),
    8
  );

    return shellGrid;
  }, U);

  // Animated surging lava jet rising from the caldera mouth
  const lavaJetGroup = new THREE.Group();
  lavaJetGroup.position.set(0.017 * U, 42.387 * U, -1.029 * U);
  lavaJetGroup.rotation.y = 0.27;
  attachVoxelGridLazy(lavaJetGroup, () => {
    const jetGrid = new VoxelSculptGrid();
    jetGrid.fillSpline(
      [
        { x: 0, y: 0, z: 0, rx: 3.4, ry: 2.5, rz: 3.4 },
        { x: 0, y: 8, z: 0, rx: 2.8, ry: 3.0, rz: 2.8 },
        { x: 0, y: 17, z: 0, rx: 3.6, ry: 3.2, rz: 3.6 },
      ],
      (_x, y) => (y < 10 ? MAGMA_CORE : MAGMA_ORANGE),
      'emissive',
      8
    );
    return jetGrid;
  }, U);
  torsoPivot.add(lavaJetGroup);

  // Lower billowing ember-lit eruption cloud canopy
  const ashLowerGroup = new THREE.Group();
  ashLowerGroup.position.set(0.031 * U, 66.419 * U, -1.037 * U);
  ashLowerGroup.rotation.y = 0.41;
  attachVoxelGridLazy(ashLowerGroup, () => {
    const lowerAsh = new VoxelSculptGrid();
    const puffs: Array<[number, number, number, number, number, number]> = [
      [0, -2, 0, 7.2, 5.8, 7.2],
      [-6.0, 1, 3.0, 6.2, 5.2, 6.0],
      [6.2, 2, -1.5, 6.4, 5.2, 6.0],
    ];
    for (const [cx, cy, cz, rx, ry, rz] of puffs) {
      lowerAsh.fillEllipsoid(
        cx,
        cy,
        cz,
        rx,
        ry,
        rz,
        (_x, y) => (y < cy - ry * 0.25 ? MAGMA_ORANGE : y > cy + ry * 0.25 ? ASH_DARK : ASH_MID),
        (_x, y) => (y < cy - ry * 0.25 ? 'emissive' : 'scale')
      );
    }
    return lowerAsh;
  }, U);
  torsoPivot.add(ashLowerGroup);

  // Upper swirling ash crown puffs
  const ashUpperGroup = new THREE.Group();
  ashUpperGroup.position.set(-0.043 * U, 79.631 * U, -1.053 * U);
  ashUpperGroup.rotation.y = -0.52;
  attachVoxelGridLazy(ashUpperGroup, () => {
    const upperAsh = new VoxelSculptGrid();
    const puffs: Array<[number, number, number, number, number, number]> = [
      [0, -4, 4.5, 6.8, 5.5, 6.2],
      [-4.5, 0, -1.0, 6.5, 5.5, 6.2],
      [5.0, 1, 2.5, 6.2, 5.2, 5.8],
      [0, 6, 0, 7.0, 4.8, 6.8],
    ];
    for (const [cx, cy, cz, rx, ry, rz] of puffs) {
      upperAsh.fillEllipsoid(
        cx,
        cy,
        cz,
        rx,
        ry,
        rz,
        (_x, y) => (y > cy + ry * 0.25 ? ASH_DARK : ASH_MID),
        'scale'
      );
    }
    return upperAsh;
  }, U);
  torsoPivot.add(ashUpperGroup);

  // Cyclically erupting glowing magma cinders blasting out of the caldera
  const volcanoEmbers: Array<{ node: THREE.Group; phaseOffset: number; baseAng: number }> = [];
  for (let i = 0; i < 4; i++) {
    const ember = new THREE.Group();
    const phaseOffset = i * 0.25 + 0.13;
    const baseAng = (i * Math.PI) / 2;
    const initAng = baseAng + phaseOffset * 1.4;
    const initRad = (9.0 + phaseOffset * 5.2) * U;
    ember.position.set(
      Math.cos(initAng) * initRad,
      (45.271 + phaseOffset * 28.0) * U,
      (-1.037 + Math.sin(initAng) * initRad / U) * U
    );
    ember.rotation.y = 0.33 + i * 0.7;
    attachVoxelGridLazy(
      ember,
      () => buildVoxelSparkGrid(i % 2 === 0 ? MAGMA_CORE : MAGMA_ORANGE, 0xfff0a8, 1.0),
      U
    );
    torsoPivot.add(ember);
    volcanoEmbers.push({ node: ember, phaseOffset, baseAng });
  }

  rootBody.add(torsoPivot);

  // =========================================================================
  // 3. PROUD EXTENDED DRAGON-TURTLE HEAD CLEAR OF SHELL RIM
  //    (headPivot at y = 10*U, z = 25*U -> snout reaches z = 44.5*U = 6.23u < 6.8u)
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0.031 * U, (10.0 + 0.029) * U, (25.0 + 0.023) * U);
  attachVoxelGridLazy(headPivot, () => {
    const headGrid = new VoxelSculptGrid();

  headGrid.fillSpline(
    [
      { x: 0, y: 0, z: -2, rx: 6.0, ry: 4.6, rz: 4.5 },
      { x: 0, y: 2.4, z: 5.5, rx: 6.6, ry: 5.0, rz: 5.5 },
      { x: 0, y: 3.8, z: 12.0, rx: 6.0, ry: 4.6, rz: 5.0 },
    ],
    (_x, y) => (y > 6.4 ? MOSS_TEAL : y < 0.5 ? BELLY_SHADE : SHELL_STONE),
    (_x, y) => (y < 0.5 ? 'fin' : 'scale'),
    10
  );
  headGrid.fillSpline(
    [
      { x: 0, y: 3.4, z: 14.0, rx: 4.3, ry: 2.3, rz: 2.4 },
      { x: 0, y: 2.4, z: 18.0, rx: 2.5, ry: 1.9, rz: 2.0 },
      { x: 0, y: 0.2, z: 19.6, rx: 1.5, ry: 1.6, rz: 1.2 },
    ],
    (_x, y) => (y < 1.8 ? BARNACLE_GOLD : SHELL_DARK),
    (_x, y) => (y < 1.8 ? 'brass' : 'scale'),
    8
  );
  headGrid.fillSpline(
    [
      { x: 0, y: -1.2, z: 9.5, rx: 4.6, ry: 1.5, rz: 3.0 },
      { x: 0, y: -0.8, z: 15.5, rx: 3.1, ry: 1.3, rz: 2.6 },
    ],
    BELLY_SHADE,
    'fin',
    7
  );

  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 3, 6.5, 11.5, side * 5.8, 7.5, 13.8, BARNACLE_GOLD, 'brass');
    headGrid.fillEllipsoid(side * 4, -2.0, 10.0, 1.3, 1.3, 1.3, BARNACLE_GOLD, 'brass');
    headGrid.fillSpline(
      [
        { x: side * 5.0, y: 7.8, z: 5.5, rx: 1.5, ry: 1.4, rz: 1.7 },
        { x: side * 6.8, y: 11.5, z: 2.5, rx: 1.2, ry: 1.2, rz: 1.3 },
        { x: side * 7.8, y: 14.8, z: 0.0, rx: 0.8, ry: 0.9, rz: 0.8 },
      ],
      (_x, y) => (y > 12.5 ? MAGMA_ORANGE : BARNACLE_GOLD),
      (_x, y) => (y > 12.5 ? 'emissive' : 'brass'),
      7
    );
    headGrid.fillBox(side * 5, 3.5, 10, side * 5, 5.5, 13, SHELL_DARK, 'scale');
  }
  headGrid.carveBox(6, 3, 10, 6, 6, 13);
  headGrid.carveBox(-6, 3, 10, -6, 6, 13);
    return headGrid;
  }, U);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.position.set(0.011 * U, 0.013 * U, 0.041 * U);
  attachVoxelGridLazy(eyesOpenGroup, () => {
    const eyesOpenGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      const ex = side * 6;
      eyesOpenGrid.fillBox(ex, 4, 10, ex, 6, 13, MAGMA_ORANGE, 'emissive');
      eyesOpenGrid.set(ex, 5, 12, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 4, 12, PUPIL_DARK, 'scale');
      eyesOpenGrid.set(ex, 5, 11, MAGMA_CORE, 'emissive');
    }
    return eyesOpenGrid;
  }, U);
  headPivot.add(eyesOpenGroup);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.position.set(0.011 * U, 0.013 * U, 0.041 * U);
  attachVoxelGridLazy(eyesClosedGroup, () => {
    const eyesClosedGrid = new VoxelSculptGrid();
    for (const side of [-1, 1] as const) {
      eyesClosedGrid.fillBox(side * 6, 5, 10, side * 6, 6, 13, SKIN_TURTLE, 'scale');
      eyesClosedGrid.fillBox(side * 6, 4, 10, side * 6, 4, 13, SHELL_DARK, 'scale');
    }
    return eyesClosedGrid;
  }, U);
  eyesClosedGroup.visible = false;
  headPivot.add(eyesClosedGroup);
  torsoPivot.add(headPivot);

  const headSpring = createSpring2DState();
  const ashLowerSpring = createSpring2DState();
  const ashUpperSpring = createSpring2DState();
  const windSample = { windX: 0, windZ: 0, gust: 0 };
  const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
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

      walkBlend = damp(walkBlend, animState === 'walk' ? 1 : 0, 9.0);
      attackBlend = damp(attackBlend, animState === 'attack' ? 1 : 0, 13.5);
      defeatBlend = damp(defeatBlend, animState === 'defeat' ? 1 : 0, 7.5);
      const defeatDrop = animState === 'defeat' ? Math.min(1, animElapsed / 0.52) * defeatBlend : defeatBlend;

      rootBody.position.set(0, 0, 0);
      rootBody.rotation.set(0, 0, 0);
      torsoPivot.position.set(0.017 * U, (10.5 + 0.023) * U, 0.013 * U);
      torsoPivot.rotation.set(0, 0, 0);
      headPivot.position.set(0.031 * U, (10.0 + 0.029) * U, (25.0 + 0.023) * U);
      headPivot.rotation.set(0, 0, 0);

      const breath = Math.sin(elapsed * 1.45);
      const idleScale = Math.max(0, 1 - defeatDrop * 0.9);
      let bodyRotX = 0;
      let bodyRotY = 0;
      let bodyRotZ = 0;
      let bodyLiftY = 0;
      let torsoY = (10.523 + breath * 0.45 * idleScale) * U;
      let torsoZ = 0.013 * U;
      let torsoRotX = 0;
      let torsoRotZ = 0;
      let headY = 10.029 * U;
      let headZ = 25.023 * U;
      let headPitch = breath * 0.04 * idleScale;
      let headYaw = Math.sin(elapsed * 0.75) * 0.08 * idleScale;

      // Walk = Grounded Heavy Quadrupedal Sea-Turtle Paddle Lumber (zero vertical hopping!)
      if (walkBlend > 0.002) {
        const w = walkBlend;
        const waddle = elapsed * 4.6;
        const padSin = Math.sin(waddle);
        const padCos = Math.cos(waddle);
        // Subtle lower-paddle yaw twist & mild lateral roll with automatic outer-claw ground clearance
        bodyRotY += padCos * 0.095 * w;
        bodyRotZ += padSin * 0.026 * w;
        bodyRotX += Math.sin(waddle * 2) * 0.02 * w;
        bodyLiftY += (Math.abs(bodyRotZ) * 26.0 + Math.abs(bodyRotX) * 25.0) * U * w;
        // Massive volcanic shell sways heftily atop the paddles
        torsoRotZ += padSin * 0.09 * w;
        torsoRotX += (0.04 + Math.cos(waddle * 2) * 0.03) * w;
        headZ += (1.8 + padCos * 0.9) * U * w;
        headYaw += -padCos * 0.1 * w;
      }

      // Attack = Heave Basalt Shell Back, then Slam Forward-Down with Volcano Surge [0.54]
      if (attackBlend > 0.002) {
        evalBeatStrikeEnvelope(animElapsed, [0.54], 0.82, attackEnv);
        const a = attackBlend;
        const { anticipation, strike } = attackEnv;
        torsoRotX += (-0.22 * anticipation + 0.28 * strike) * a;
        torsoZ += (-1.5 * anticipation + 4.2 * strike) * U * a;
        torsoY += (1.4 * anticipation - 1.2 * strike) * U * a;
        headZ += (-5.0 * anticipation + 2.5 * strike) * U * a;
        headPitch += (-0.16 * anticipation + 0.14 * strike) * a;
      }

      // Defeat = Retract head inside stone shell, carapace settles down, caldera dims
      if (defeatDrop > 0.002) {
        const d = defeatDrop;
        torsoY -= 2.2 * U * d;
        torsoRotX += 0.12 * d;
        headZ -= 9.5 * U * d;
        headY -= 2.4 * U * d;
        headPitch += 0.3 * d;
      }

      rootBody.position.y = bodyLiftY;
      rootBody.rotation.set(bodyRotX, bodyRotY, bodyRotZ);
      torsoPivot.position.set(0.017 * U, torsoY, torsoZ);
      torsoPivot.rotation.set(torsoRotX, 0, torsoRotZ);
      headPivot.position.set(0.031 * U, headY, headZ);

      sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 7.1, windSample);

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

      const jetPower = 1 + attackEnv.strike * attackBlend * 0.38 - defeatDrop * 0.58;
      const jetSurge = (1 + Math.sin(elapsed * 3.8) * 0.12 * idleScale + Math.cos(elapsed * 6.5) * 0.04 * idleScale) * jetPower;
      const jetRad = 1 / Math.sqrt(Math.max(0.45, jetSurge));
      lavaJetGroup.scale.set(jetRad, Math.max(0.35, jetSurge), jetRad);
      lavaJetGroup.rotation.y = 0.27 + elapsed * 1.15 * (1 - defeatDrop * 0.75);

      const lowerHeave = Math.sin(elapsed * 2.1);
      stepSpring2D(
        ashLowerSpring,
        safeDt,
        windSample.windZ * 0.06 * clothPreset.windScale - torsoRotX * 0.35,
        -windSample.windX * 0.06 * clothPreset.windScale - torsoRotZ * 0.35,
        0,
        0,
        clothPreset
      );
      ashLowerGroup.position.y = (66.419 + lowerHeave * 0.9 * idleScale - defeatDrop * 5.0) * U;
      ashLowerGroup.rotation.set(ashLowerSpring.angleX, 0.41 + elapsed * 0.35 * (1 - defeatDrop * 0.7), ashLowerSpring.angleZ);
      ashLowerGroup.scale.setScalar((1 + Math.sin(elapsed * 2.6) * 0.045) * (1 - defeatDrop * 0.35));

      const upperHeave = Math.sin(elapsed * 1.85 - 0.8);
      stepSpring2D(
        ashUpperSpring,
        safeDt,
        windSample.windZ * 0.095 * plumePreset.windScale + ashLowerSpring.angleX * 0.25,
        -windSample.windX * 0.095 * plumePreset.windScale + ashLowerSpring.angleZ * 0.25,
        0,
        0,
        plumePreset
      );
      ashUpperGroup.position.y = (79.631 + upperHeave * 1.1 * idleScale - defeatDrop * 7.5) * U;
      ashUpperGroup.rotation.set(ashUpperSpring.angleX, -0.52 - elapsed * 0.28 * (1 - defeatDrop * 0.7), ashUpperSpring.angleZ);
      ashUpperGroup.scale.setScalar((1 + Math.cos(elapsed * 2.3) * 0.055) * (1 - defeatDrop * 0.45));

      for (let i = 0; i < volcanoEmbers.length; i++) {
        const e = volcanoEmbers[i];
        const phase = (elapsed * 0.72 + e.phaseOffset) % 1;
        const ang = e.baseAng + phase * 1.4;
        const rad = (9.0 + phase * 5.2) * U;
        const life = Math.sin(phase * Math.PI);
        e.node.visible = life > 0.08 && defeatDrop < 0.7;
        if (e.node.visible) {
          e.node.position.set(
            Math.cos(ang) * rad,
            (45.271 + phase * 28.0) * U,
            (-1.037 + Math.sin(ang) * rad / U) * U
          );
          e.node.rotation.y = 0.33 + i * 0.7 + elapsed * 2.1;
          e.node.scale.setScalar((0.6 + life * 0.65) * (1 - defeatDrop * 0.5));
        }
      }

      materials.emissive.emissiveIntensity =
        (1.42 + Math.sin(elapsed * 3.2) * 0.28 + attackEnv.strike * attackBlend * 0.7) *
        (1 - defeatDrop * 0.82);
    }
  );
}
