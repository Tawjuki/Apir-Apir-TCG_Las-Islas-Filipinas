import { type MythicHeroVisual } from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import { buildMagicaHeadAndEyes } from './humanoidSculpt';
import {
  buildArticulatedDeityLeg,
  buildArticulatedWarriorArm,
  buildHumanoidMythicHero,
  buildMythicNeckGrid,
  getWarriorArmMetrics,
} from './humanoidRig';
import { buildFlameMantleGrid, buildSwirlArcsGrid, buildVoxelSparkGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleParentTiltForHinge,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Lalahon (Goddess of Volcanic Fire).
 * Built on U = 0.135 micro-voxel grid (~105 voxels = 14.18u, 4x arena scale) with a
 * full 18-bone biomechanical articulated skeleton, stationary volcanic basalt plinth,
 * obsidian battle trousers + knee boots, glowing hovering fireball orb above open palm,
 * and bold twin-horned Obsidian Volcano Glaive.
 */
export function createMythicHeroLalahon(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const SKIN_BASE = 0xc98a63;
  const SKIN_LIGHT = 0xdea17a;
  const SKIN_SHADE = 0xa86b47;
  const SKIN_BLUSH = 0xcf6c5a;
  const LIP_ROSE = 0xb33830;
  const LIP_HIGH = 0xd15046;

  const HAIR_DEEP = 0x160f14;
  const HAIR_MID = 0x26181e;
  const HAIR_HIGH = 0x522520;

  const BASALT_ABYSS = 0x171115;
  const BASALT_MID = 0x2b1e24;
  const BASALT_WARM = 0x472c30;
  const CRIMSON_SILK = 0xa8251a;
  const CRIMSON_BRIGHT = 0xc93b28;

  const BRASS = 0xdca84a;
  const BRASS_BRIGHT = 0xf5cf76;
  const MAGMA_ORANGE = 0xff6e1a;
  const EMBER_GOLD = 0xffcb57;

  const IRIS_DEEP = 0x9c2810;
  const IRIS_BRIGHT = 0xf07a1a;

  const stanceWidth = 4.5;
  const hipX = stanceWidth * 0.88;
  const kneeX = stanceWidth;
  const leftArmMetrics = getWarriorArmMetrics(1, 'staffOutward');
  const rightArmMetrics = getWarriorArmMetrics(-1, 'lanternForward');

  return buildHumanoidMythicHero({
    id: 'lalahon',
    config: {
      id: 'lalahon',
      name: 'Lalahon',
      title: 'Goddess of Volcanic Fire',
      podiumCenter,
      castShadow,
      emissiveHex: 0xff6b1a,
      emissiveIntensity: 1.5,
      shadowRadius: 4.9,
      inspectCenterY: 7.2,
      inspectDefaultDistance: 22.5,
      inspectMinDistance: 7.5,
      inspectMaxDistance: 44.0,
    },
    stanceWidth,
    neckYInTorso: 17.5,
    headYInNeck: 4.0,
    leftShoulderPosInTorso: [8.5, 16.5, 0],
    rightShoulderPosInTorso: [-8.5, 16.5, 0],
    leftElbowPosInArm: leftArmMetrics.elbow,
    leftWristFromElbow: leftArmMetrics.wristFromElbow,
    rightElbowPosInArm: rightArmMetrics.elbow,
    rightWristFromElbow: rightArmMetrics.wristFromElbow,
    emissiveBaseIntensity: 1.42,
    emissivePulseAmp: 0.25,
    emissivePulseSpeed: 3.4,
    locomotionMode: 'stride',
    attackStyle: 'emberHurl',
    beatPeaks: [0.48],
    basePose: {
      leftArmRotZ: -0.04,
    },

    buildPelvis: () => {
      const grid = new VoxelSculptGrid();
      const hipY = 40;
      grid.fillBox(-6, -2, -4, 6, 4, 4, BASALT_ABYSS, 'scale');
      for (let gy = 5; gy <= 42; gy++) {
        const y = gy - hipY;
        const t = (gy - 5) / 37;
        const baseRx = 12.6 - t * 4.6;
        const baseRz = 10.8 - t * 5.6;
        for (let x = -13; x <= 13; x++) {
          for (let z = -12; z <= 8; z++) {
            const angle = Math.atan2(x, z);
            if (z > -1 && angle < 0.85 && angle > -1.8) continue;
            const d2 = (x / baseRx) ** 2 + (z / baseRz) ** 2;
            if (d2 <= 1.0 && d2 >= (0.76 + t * 0.08) ** 2) {
              const isFlameHem = gy <= 8 || (z > -1 && Math.abs(angle - 0.85) < 0.22);
              grid.set(
                x,
                y,
                z,
                isFlameHem ? (gy % 2 === 0 ? EMBER_GOLD : MAGMA_ORANGE) : lerpHex(BASALT_ABYSS, CRIMSON_BRIGHT, t * 0.75),
                isFlameHem ? 'emissive' : 'fin'
              );
            }
          }
        }
      }
      for (let gy = 41; gy <= 45; gy++) {
        const y = gy - hipY;
        for (let x = -8; x <= 8; x++) {
          for (let z = -5; z <= 5; z++) {
            const d2 = (x / 7.2) ** 2 + (z / 4.8) ** 2;
            if (d2 <= 1.0 && d2 >= 0.68) {
              grid.set(x, y, z, gy === 41 || gy === 45 ? BRASS_BRIGHT : CRIMSON_SILK, gy === 41 || gy === 45 ? 'brass' : 'fin');
            }
          }
        }
      }
      grid.fillEllipsoid(0, 43 - hipY, 5.1, 2.3, 1.9, 0.8, BRASS_BRIGHT, 'brass');
      grid.fillEllipsoid(0, 43 - hipY, 5.6, 1.1, 1.1, 0.5, MAGMA_ORANGE, 'emissive');
      return grid;
    },

    buildLeftLeg: () =>
      buildArticulatedDeityLeg({
        side: 1,
        hipX,
        kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: BASALT_WARM,
        strapColor: BRASS_BRIGHT,
        bootHighColor: BASALT_ABYSS,
        bootEndY: 20,
        trouserColor: BASALT_MID,
        trouserTrimColor: MAGMA_ORANGE,
        trouserHighlightColor: BASALT_WARM,
        muscleScale: 1.24,
      }),

    buildRightLeg: () =>
      buildArticulatedDeityLeg({
        side: -1,
        hipX: -hipX,
        kneeX: -kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: BASALT_WARM,
        strapColor: BRASS_BRIGHT,
        bootHighColor: BASALT_ABYSS,
        bootEndY: 20,
        trouserColor: BASALT_MID,
        trouserTrimColor: MAGMA_ORANGE,
        trouserHighlightColor: BASALT_WARM,
        muscleScale: 1.24,
      }),

    buildTorso: () => {
      const torsoGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 18; y++) {
        let rx = 6.2;
        let rz = 3.8;
        if (y <= 6) {
          rx = 6.4 - Math.sin((y / 6) * Math.PI) * 0.9;
          rz = 4.3 - Math.sin((y / 6) * Math.PI) * 0.6;
        } else if (y <= 15) {
          const rt = (y - 6) / 9;
          rx = 5.6 + rt * 2.6;
          rz = 3.8 + Math.sin(rt * Math.PI * 0.8) * 1.1;
        } else {
          const st = (y - 15) / 4;
          rx = 8.2 - st * 1.8;
          rz = 4.1 - st * 1.0;
        }
        for (let x = -9; x <= 9; x++) {
          for (let z = -6; z <= 6; z++) {
            let extraFrontZ = 0;
            if (y >= 8 && y <= 14 && z > 0) {
              const bustY = 1 - Math.abs(y - 11) / 3.2;
              const bustX = Math.max(0, 1 - Math.abs(Math.abs(x) - 2.6) / 2.8);
              extraFrontZ = Math.max(0, bustY) * bustX * 1.35;
            }
            const effRz = z > 0 ? rz + extraFrontZ : rz;
            if ((x / rx) ** 2 + (z / effRz) ** 2 <= 1.0) {
              const isHalter = (y >= 7 && y <= 15) || (y >= 15 && Math.abs(x) <= 2 && z > 1);
              if (isHalter) {
                const isTrim = y === 7 || y === 15;
                torsoGrid.set(x, y, z, isTrim ? BRASS_BRIGHT : z > 2 ? CRIMSON_BRIGHT : BASALT_WARM, isTrim ? 'brass' : 'fin');
              } else {
                const isAbLine = y >= 1 && y <= 5 && z > 2 && (Math.abs(x) === 0 || Math.abs(x) === 3);
                torsoGrid.set(x, y, z, isAbLine ? SKIN_SHADE : z > 1 ? SKIN_LIGHT : SKIN_BASE, 'fin');
              }
            }
          }
        }
      }
      for (const abY of [2.5, 5.0]) {
        for (const side of [-1, 1] as const) {
          torsoGrid.fillEllipsoid(side * 1.5, abY, 3.8, 0.9, 0.8, 0.5, SKIN_LIGHT, 'fin');
        }
      }
      torsoGrid.fillEllipsoid(0, 11.0, 4.9, 2.2, 2.0, 0.7, BRASS_BRIGHT, 'brass');
      torsoGrid.fillEllipsoid(0, 11.0, 5.4, 1.15, 1.15, 0.5, MAGMA_ORANGE, 'emissive');
      for (const side of [-1, 1] as const) {
        torsoGrid.fillSpline(
          [
            { x: side * 6.5, y: 17.5, z: 0.2, rx: 1.7, ry: 1.3, rz: 2.2 },
            { x: side * 10.0, y: 21.0, z: -0.8, rx: 1.5, ry: 1.3, rz: 1.8 },
            { x: side * 12.4, y: 25.5, z: -2.0, rx: 1.1, ry: 1.2, rz: 1.1 },
            { x: side * 11.2, y: 29.0, z: -3.0, rx: 0.7, ry: 0.9, rz: 0.8 },
          ],
          (_x, y) => (y > 26 ? EMBER_GOLD : y > 21 ? MAGMA_ORANGE : BASALT_WARM),
          (_x, y) => (y > 21 ? 'emissive' : 'scale'),
          9
        );
        torsoGrid.fillSpline(
          [
            { x: side * 6.8, y: 16.5, z: -2.2, rx: 1.2, ry: 1.0, rz: 1.2 },
            { x: side * 11.5, y: 18.0, z: -3.5, rx: 1.0, ry: 0.9, rz: 1.0 },
            { x: side * 14.5, y: 21.0, z: -4.5, rx: 0.7, ry: 0.7, rz: 0.7 },
          ],
          (_x, y) => (y > 19 ? MAGMA_ORANGE : BASALT_ABYSS),
          (_x, y) => (y > 19 ? 'emissive' : 'scale'),
          7
        );
      }
      return torsoGrid;
    },

    buildNeck: () => buildMythicNeckGrid(SKIN_BASE, SKIN_LIGHT, false),

    buildHeadPack: () => {
      const headGrid = new VoxelSculptGrid();
      const { eyesOpenGrid, eyesClosedGrid } = buildMagicaHeadAndEyes(headGrid, {
        archetype: 'femaleFierce',
        hairStyle: 'volcanicSweep',
        hatFit: 'circlet',
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        skinBlush: SKIN_BLUSH,
        lipColor: LIP_ROSE,
        lipHighlight: LIP_HIGH,
        hairDeep: HAIR_DEEP,
        hairMid: HAIR_MID,
        hairHigh: HAIR_HIGH,
        irisDeep: IRIS_DEEP,
        irisBright: IRIS_BRIGHT,
        facePaintColor: MAGMA_ORANGE,
        facePaintFinish: 'emissive',
      });
      headGrid.fillEllipsoid(0, 18, -8, 3.0, 2.8, 2.6, BRASS_BRIGHT, 'brass');
      headGrid.fillBox(-8, 18, 6, 8, 19, 8, BRASS, 'brass');
      headGrid.fillBox(-3, 19, 7, 3, 21, 8, BRASS_BRIGHT, 'brass');
      headGrid.set(0, 20, 9, MAGMA_ORANGE, 'emissive');
      headGrid.fillSpline(
        [
          { x: 0, y: 20, z: 3.5, rx: 2.4, ry: 1.6, rz: 2.0 },
          { x: 0, y: 27, z: 2.8, rx: 2.1, ry: 1.6, rz: 1.8 },
          { x: 0, y: 34, z: 2.0, rx: 1.4, ry: 1.4, rz: 1.2 },
          { x: 0, y: 40, z: 1.5, rx: 0.7, ry: 0.9, rz: 0.7 },
        ],
        (_x, y) => (y > 33 ? EMBER_GOLD : y > 25 ? MAGMA_ORANGE : CRIMSON_BRIGHT),
        (_x, y) => (y > 25 ? 'emissive' : 'fin'),
        10
      );
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 4.2, y: 19.5, z: 3.2, rx: 1.5, ry: 1.3, rz: 1.4 },
            { x: side * 6.8, y: 26.5, z: 2.4, rx: 1.2, ry: 1.1, rz: 1.1 },
            { x: side * 5.6, y: 32.5, z: 1.8, rx: 0.75, ry: 0.9, rz: 0.75 },
          ],
          (_x, y) => (y > 28 ? EMBER_GOLD : MAGMA_ORANGE),
          'emissive',
          8
        );
      }
      return { headGrid, eyesOpenGrid, eyesClosedGrid };
    },

    buildLeftArm: () => {
      const segs = buildArticulatedWarriorArm({
        side: 1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: BRASS_BRIGHT,
        armThick: 1.15,
        pose: 'staffOutward',
      });
      // Shift Obsidian Volcano Glaive into left hand space (-wrist)
      const [hx, hy, hz] = leftArmMetrics.handPosFromShoulder;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;
      const haftBot = { x: 5.0 + sx, y: -42.0 + sy, z: 4.7 + sz };
      const haftTop = { x: 4.4 + sx, y: 16.0 + sy, z: 9.3 + sz };
      segs.handGrid.fillTaperedSegment(
        haftBot.x,
        haftBot.y,
        haftBot.z,
        haftTop.x,
        haftTop.y,
        haftTop.z,
        1.08,
        1.08,
        1.08,
        1.08,
        1.08,
        1.08,
        (_x, y, z, u) => {
          const oy = y - sy;
          const oz = z - sz;
          if (u < 0.06 || u > 0.93) return BRASS_BRIGHT;
          if (u >= 0.45 && u <= 0.56) return Math.round(oy) % 3 === 0 ? BRASS_BRIGHT : CRIMSON_SILK;
          if (Math.abs(u - 0.25) < 0.015 || Math.abs(u - 0.78) < 0.015) return MAGMA_ORANGE;
          return oz > 7.2 ? 0x3b2f45 : BASALT_MID;
        },
        (_x, y, _z, u) => {
          const oy = y - sy;
          if (u < 0.06 || u > 0.93) return 'brass';
          if (u >= 0.45 && u <= 0.56 && Math.round(oy) % 3 === 0) return 'brass';
          if (Math.abs(u - 0.25) < 0.015 || Math.abs(u - 0.78) < 0.015) return 'emissive';
          return 'scale';
        },
        0.4
      );
      segs.handGrid.fillEllipsoid(haftTop.x, haftTop.y, haftTop.z, 2.45, 0.85, 1.75, BRASS_BRIGHT, 'brass');
      segs.handGrid.fillEllipsoid(haftTop.x, haftTop.y - 1.0, haftTop.z, 1.45, 0.7, 1.35, BRASS, 'brass');
      for (const gSide of [-1, 1] as const) {
        segs.handGrid.fillTaperedSegment(
          haftTop.x + gSide * 1.4,
          haftTop.y + 0.2,
          haftTop.z,
          haftTop.x + gSide * 3.1,
          haftTop.y + 1.6,
          haftTop.z + gSide * 0.4,
          0.85,
          0.7,
          0.75,
          0.45,
          0.55,
          0.45,
          BRASS_BRIGHT,
          'brass',
          0.4
        );
      }
      segs.handGrid.fillSpline(
        [
          { x: 4.5 + sx, y: 17.0 + sy, z: 9.3 + sz, rx: 1.9, ry: 1.5, rz: 1.4 },
          { x: 5.8 + sx, y: 24.5 + sy, z: 10.2 + sz, rx: 3.1, ry: 2.0, rz: 1.9 },
          { x: 6.4 + sx, y: 32.5 + sy, z: 10.6 + sz, rx: 2.8, ry: 1.9, rz: 1.7 },
          { x: 6.0 + sx, y: 39.0 + sy, z: 10.0 + sz, rx: 1.6, ry: 1.5, rz: 1.1 },
          { x: 4.6 + sx, y: 44.0 + sy, z: 8.6 + sz, rx: 0.55, ry: 0.9, rz: 0.5 },
        ],
        (x, y, z) => {
          const ox = x - sx;
          const oy = y - sy;
          const oz = z - sz;
          if (oy > 39.5) return EMBER_GOLD;
          if (ox > 6.8 || oz > 11.1) return oy > 31 ? EMBER_GOLD : MAGMA_ORANGE;
          if (ox > 5.8 || oz > 10.2) return MAGMA_ORANGE;
          return BASALT_MID;
        },
        (x, y, z) => {
          const ox = x - sx;
          const oy = y - sy;
          const oz = z - sz;
          return oy > 39.5 || ox > 5.8 || oz > 10.2 ? 'emissive' : 'scale';
        },
        14
      );
      segs.handGrid.fillSpline(
        [
          { x: 4.8 + sx, y: 21.0 + sy, z: 8.6 + sz, rx: 0.95, ry: 0.9, rz: 0.95 },
          { x: 6.6 + sx, y: 22.8 + sy, z: 6.4 + sz, rx: 0.75, ry: 0.75, rz: 0.75 },
          { x: 7.4 + sx, y: 25.4 + sy, z: 5.0 + sz, rx: 0.45, ry: 0.55, rz: 0.45 },
        ],
        (_x, y) => (y - sy > 23.6 ? EMBER_GOLD : BRASS_BRIGHT),
        (_x, y) => (y - sy > 23.6 ? 'emissive' : 'brass'),
        8
      );
      segs.handGrid.fillEllipsoid(haftBot.x, haftBot.y - 0.3, haftBot.z, 1.4, 0.95, 1.4, BRASS_BRIGHT, 'brass');
      segs.handGrid.fillTaperedSegment(
        haftBot.x,
        haftBot.y - 0.3,
        haftBot.z,
        4.9 + sx,
        -48.5 + sy,
        4.2 + sz,
        1.1,
        1.0,
        1.1,
        0.45,
        0.6,
        0.45,
        (_x, y) => (y - sy < -45.5 ? MAGMA_ORANGE : BASALT_MID),
        (_x, y) => (y - sy < -45.5 ? 'emissive' : 'scale'),
        0.4
      );
      return segs;
    },

    buildRightArm: () =>
      buildArticulatedWarriorArm({
        side: -1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: BRASS_BRIGHT,
        armThick: 1.15,
        pose: 'lanternForward',
      }),

    attachExtras: ({ U, waistPivot, headPivot, torsoChain, headChain, rightHandPivot, attachSlot, relOffset }) => {
      const flameOff = relOffset('rightProp', 'rightHand', U);
      const flameRoot = rightHandPivot.clone(false);
      flameRoot.name = 'flameSpiral';
      flameRoot.clear();
      const basePosY = 10.8 * U + flameOff[1];
      flameRoot.position.set(-1.0 * U + flameOff[0], basePosY, 2.6 * U + flameOff[2]);

      // 1. Pulsing white-hot & ember-gold inner core
      const fireCore = flameRoot.clone(false);
      fireCore.name = 'fireCore';
      fireCore.position.set(0, 0, 0);
      attachSlot(
        fireCore,
        () => {
          const coreGrid = new VoxelSculptGrid();
          coreGrid.fillEllipsoid(0, 0, 0, 2.25, 2.45, 2.25, EMBER_GOLD, 'emissive');
          coreGrid.fillEllipsoid(0, 0.4, 0, 1.3, 1.5, 1.3, 0xfff0a8, 'emissive');
          return coreGrid;
        },
        true
      );
      flameRoot.add(fireCore);

      // 2. Swirling hollow magma-orange flame mantle & rising vortex spire (strictly outside core)
      const fireMantle = flameRoot.clone(false);
      fireMantle.name = 'fireMantle';
      fireMantle.position.set(0.013 * U, 0.017 * U, 0.019 * U);
      attachSlot(
        fireMantle,
        () =>
          buildFlameMantleGrid({
            innerRadius: 3.55,
            topHeight: 14.5,
            tongueCount: 3,
            colorBase: CRIMSON_BRIGHT,
            colorMid: MAGMA_ORANGE,
            colorTip: EMBER_GOLD,
            baseFinish: 'fin',
          }),
        true
      );
      flameRoot.add(fireMantle);

      // 3. Counter-rotating tilted magma flame-whorl halo around fireball equator
      const flameHalo = flameRoot.clone(false);
      flameHalo.name = 'flameHalo';
      flameHalo.position.set(-0.017 * U, 0.023 * U, -0.013 * U);
      flameHalo.rotation.set(0.42, 0, -0.32);
      attachSlot(
        flameHalo,
        () =>
          buildSwirlArcsGrid({
            radius: 4.85,
            arcCount: 2,
            arcSpanRad: Math.PI * 0.64,
            colorMain: MAGMA_ORANGE,
            colorTip: EMBER_GOLD,
          }),
        true
      );
      flameRoot.add(flameHalo);

      // 4. Cyclically rising helical ember sparks lifting off the fireball
      const sparks: Array<{ node: typeof flameRoot; phaseOffset: number; baseAng: number }> = [];
      for (let i = 0; i < 4; i++) {
        const spark = flameRoot.clone(false);
        spark.name = `fireSpark_${i}`;
        spark.position.set((3.6 + i * 0.13) * U, (1.5 + i * 2.2) * U, 0);
        attachSlot(
          spark,
          () => buildVoxelSparkGrid(i % 2 === 0 ? EMBER_GOLD : MAGMA_ORANGE, 0xfff0a8, 1.0),
          false
        );
        flameRoot.add(spark);
        sparks.push({ node: spark, phaseOffset: i * 0.25, baseAng: (i * Math.PI) / 2 });
      }

      rightHandPivot.add(flameRoot);

      // Twin trailing crimson-flame sleeve drapes on upper back
      const buildFlameDrape = (side: 1 | -1) => {
        const g = new VoxelSculptGrid();
        g.fillSpline(
          [
            { x: 0, y: 0, z: 0, rx: 1.5, ry: 1.1, rz: 1.0 },
            { x: side * 5.0, y: -9, z: -3.3, rx: 1.6, ry: 1.0, rz: 1.0 },
            { x: side * 8.0, y: -22, z: -5.3, rx: 1.4, ry: 0.9, rz: 0.9 },
            { x: side * 6.0, y: -36, z: -6.3, rx: 1.0, ry: 0.9, rz: 0.8 },
          ],
          (_x, ly) => (ly < -30 ? EMBER_GOLD : ly < -19 ? MAGMA_ORANGE : CRIMSON_SILK),
          (_x, ly) => (ly < -19 ? 'emissive' : 'fin'),
          10
        );
        return g;
      };
      const leftDrapeOff = relOffset('leftSleeveDrape', 'waist', U);
      const leftDrapePivot = waistPivot.clone(false);
      leftDrapePivot.name = 'leftDrapePivot';
      leftDrapePivot.clear();
      leftDrapePivot.position.set(4.8 * U + leftDrapeOff[0], 15.0 * U + leftDrapeOff[1], -4.2 * U + leftDrapeOff[2]);
      attachSlot(leftDrapePivot, () => buildFlameDrape(1), true);
      waistPivot.add(leftDrapePivot);

      const rightDrapeOff = relOffset('rightSleeveDrape', 'waist', U);
      const rightDrapePivot = waistPivot.clone(false);
      rightDrapePivot.name = 'rightDrapePivot';
      rightDrapePivot.clear();
      rightDrapePivot.position.set(-4.8 * U + rightDrapeOff[0], 15.0 * U + rightDrapeOff[1], -4.2 * U + rightDrapeOff[2]);
      attachSlot(rightDrapePivot, () => buildFlameDrape(-1), true);
      waistPivot.add(rightDrapePivot);

      // Articulated volcanic ponytail anchored to back hair clasp
      const ponyOff = relOffset('headAccessory', 'head', U);
      const ponytailPivot = headPivot.clone(false);
      ponytailPivot.name = 'ponytailPivot';
      ponytailPivot.clear();
      ponytailPivot.position.set(ponyOff[0], 18.0 * U + ponyOff[1], -8.5 * U + ponyOff[2]);
      attachSlot(
        ponytailPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: 0, y: 1, z: -0.5, rx: 2.8, ry: 2.8, rz: 2.5 },
              { x: 0, y: 6, z: -4.5, rx: 3.6, ry: 3.2, rz: 3.2 },
              { x: 0, y: -1, z: -8.0, rx: 3.2, ry: 3.6, rz: 2.8 },
              { x: 0, y: -12, z: -9.0, rx: 2.2, ry: 3.0, rz: 2.2 },
              { x: 0, y: -22, z: -8.0, rx: 1.2, ry: 2.2, rz: 1.2 },
            ],
            (_x, ly) => (ly < -16 ? EMBER_GOLD : ly < -6 ? MAGMA_ORANGE : ly > 3 ? HAIR_HIGH : HAIR_DEEP),
            (_x, ly) => (ly < -6 ? 'emissive' : 'scale'),
            10
          );
          return g;
        },
        true
      );
      headPivot.add(ponytailPivot);

      const drapeLeftSpring = createSpring2DState();
      const drapeRightSpring = createSpring2DState();
      const ponySpring = createSpring2DState(0.06, 0, 0);
      const windSample = { windX: 0, windZ: 0, gust: 0 };
      const tiltSample = { x: 0, z: 0 };
      const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
      const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;

      return {
        onAnimate: (dt, elapsed, motion) => {
          const strikeBoost = motion?.attackStrike ?? 0;
          const defeatDrop = motion?.defeatDrop ?? 0;
          const windBack = motion?.windBackBoost ?? 0;
          const flameScale = (1 + strikeBoost * 0.34) * (1 - defeatDrop * 0.5);

          flameRoot.position.y = basePosY + Math.sin(elapsed * 3.5) * 0.65 * U;

          const flicker = (1 + Math.sin(elapsed * 7.8) * 0.08 + Math.cos(elapsed * 12.4) * 0.05) * flameScale;
          fireCore.scale.set(flicker, (1 + Math.sin(elapsed * 9.2) * 0.12) * flameScale, flicker);
          fireCore.rotation.y = elapsed * (1.4 + strikeBoost * 1.8);

          fireMantle.rotation.y = elapsed * (2.85 + strikeBoost * 2.2);
          fireMantle.rotation.x = Math.sin(elapsed * 4.1) * 0.08;
          fireMantle.rotation.z = Math.cos(elapsed * 3.7) * 0.08;
          const mantleScale = (1 + Math.sin(elapsed * 5.6) * 0.05) * flameScale;
          fireMantle.scale.set(mantleScale, (1 + Math.cos(elapsed * 6.3) * 0.08) * flameScale, mantleScale);

          flameHalo.rotation.y = -elapsed * 3.4;
          flameHalo.rotation.x = 0.42 + Math.sin(elapsed * 2.7) * 0.14;

          for (let i = 0; i < sparks.length; i++) {
            const s = sparks[i];
            const phase = (elapsed * 0.85 + s.phaseOffset) % 1;
            const ang = s.baseAng + phase * Math.PI * 2.4;
            const rad = (3.4 + phase * 1.45) * U;
            const lifeScale = Math.sin(phase * Math.PI);
            s.node.visible = lifeScale > 0.08 && defeatDrop < 0.7;
            if (s.node.visible) {
              s.node.position.set(
                Math.cos(ang) * rad,
                (-0.4 + phase * 14.5) * U,
                Math.sin(ang) * rad
              );
              s.node.scale.setScalar((0.55 + lifeScale * 0.65) * flameScale);
              s.node.rotation.y = ang;
            }
          }

          sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 3.7, windSample);
          sampleParentTiltForHinge(torsoChain, clothPreset.gravityWeight, tiltSample);
          stepSpring2D(
            drapeLeftSpring,
            dt,
            0.04 + windBack + Math.max(0, tiltSample.x) + windSample.windX * 0.1 * clothPreset.windScale,
            tiltSample.z + windSample.windZ * 0.09 * clothPreset.windScale + Math.sin(elapsed * 2.6) * 0.04,
            0,
            0,
            clothPreset
          );
          stepSpring2D(
            drapeRightSpring,
            dt,
            0.04 + windBack + Math.max(0, tiltSample.x) + windSample.windX * 0.1 * clothPreset.windScale,
            tiltSample.z + windSample.windZ * 0.09 * clothPreset.windScale - Math.sin(elapsed * 2.6 + 0.5) * 0.04,
            0,
            0,
            clothPreset
          );
          leftDrapePivot.rotation.set(drapeLeftSpring.angleX, 0, drapeLeftSpring.angleZ);
          rightDrapePivot.rotation.set(drapeRightSpring.angleX, 0, drapeRightSpring.angleZ);

          sampleParentTiltForHinge(headChain, plumePreset.gravityWeight, tiltSample);
          stepSpring2D(
            ponySpring,
            dt,
            0.06 + windBack * 1.1 + Math.max(0, tiltSample.x) + windSample.windX * 0.14 * plumePreset.windScale,
            tiltSample.z + windSample.windZ * 0.14 * plumePreset.windScale,
            0,
            0,
            plumePreset
          );
          ponytailPivot.rotation.set(ponySpring.angleX, 0, ponySpring.angleZ);
        },
      };
    },
  });
}
