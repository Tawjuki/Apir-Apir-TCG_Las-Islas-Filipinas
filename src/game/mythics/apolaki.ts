import { type MythicHeroVisual } from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import { buildMagicaHeadAndEyes, sculptMuscularTorsoRelief } from './humanoidSculpt';
import {
  buildArticulatedMaleLeg,
  buildArticulatedWarriorArm,
  buildHumanoidMythicHero,
  buildMythicNeckGrid,
  getWarriorArmMetrics,
} from './humanoidRig';
import { buildStarburstCrestGrid, buildStarletDiamondGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createCloth2SegmentState,
  createSpring2DState,
  sampleParentTiltForHinge,
  sampleSettlementWind,
  stepCoupledCloth2Segment,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Apolaki (Lord of the Sun & War).
 * Built on U = 0.135 micro-voxel grid (~106 voxels = 14.31u, 4x arena scale) with a
 * full 18-bone biomechanical articulated skeleton, stationary sun-stone plinth,
 * sculpted bare bronze pectorals & 6-pack abs under a golden war baldric,
 * wide armored stance in golden war greaves and crimson bahag + tassets,
 * raised blazing Sun-Spear, 3D carved Kalasag war shield, and sunburst back-crest.
 */
export function createMythicHeroApolaki(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const SKIN_BASE = 0xb87648;
  const SKIN_LIGHT = 0xd18e5d;
  const SKIN_SHADE = 0x8f552f;
  const LIP_NATURAL = 0x8d5034;

  const HAIR_DEEP = 0x17100b;
  const HAIR_MID = 0x2b1d14;
  const HAIR_HIGH = 0x452f20;

  const GOLD_DARK = 0xa8761c;
  const GOLD = 0xe3b138;
  const GOLD_BRIGHT = 0xffdd6e;
  const CRIMSON_DARK = 0x6e1210;
  const CRIMSON = 0xa61e1a;
  const CRIMSON_BRIGHT = 0xc92c24;
  const BRONZE_DARK = 0x3b2416;
  const SUN_GLOW = 0xffca3a;
  const SUN_CORE = 0xfff3a8;

  const IRIS_DEEP = 0x9e5d0b;
  const IRIS_BRIGHT = 0xf5b324;

  const stanceWidth = 5.6;
  const hipX = stanceWidth * 0.88;
  const kneeX = stanceWidth;
  const leftArmMetrics = getWarriorArmMetrics(1, 'shieldForward');
  const rightArmMetrics = getWarriorArmMetrics(-1, 'spearRaised');

  return buildHumanoidMythicHero({
    id: 'apolaki',
    config: {
      id: 'apolaki',
      name: 'Apolaki',
      title: 'Lord of the Sun & War',
      podiumCenter,
      castShadow,
      emissiveHex: 0xffc633,
      emissiveIntensity: 1.5,
      shadowRadius: 5.1,
      inspectCenterY: 7.2,
      inspectDefaultDistance: 22.5,
      inspectMinDistance: 7.5,
      inspectMaxDistance: 44.0,
    },
    stanceWidth,
    neckYInTorso: 18,
    headYInNeck: 4.0,
    leftShoulderPosInTorso: [10.5, 16.5, 0],
    rightShoulderPosInTorso: [-10.5, 16.5, 0],
    leftElbowPosInArm: leftArmMetrics.elbow,
    leftWristFromElbow: leftArmMetrics.wristFromElbow,
    rightElbowPosInArm: rightArmMetrics.elbow,
    rightWristFromElbow: rightArmMetrics.wristFromElbow,
    emissiveBaseIntensity: 1.4,
    emissivePulseAmp: 0.25,
    emissivePulseSpeed: 3.0,
    locomotionMode: 'march',
    attackStyle: 'spearThrust',
    beatPeaks: [0.45],
    basePose: {
      leftArmRotX: -0.02,
      leftArmRotY: 0.04,
    },

    buildPelvis: () => {
      const grid = new VoxelSculptGrid();
      const hipY = 40;
      grid.fillBox(-6, 38 - hipY, -4, 6, 44 - hipY, 4, CRIMSON_DARK, 'fin');
      for (let gy = 14; gy <= 42; gy++) {
        const y = gy - hipY;
        const t = (gy - 14) / 28;
        const zFront = Math.round(6.1 - t * 1.4);
        const halfW = gy < 18 ? 2 : 3;
        grid.fillBox(-halfW, y, zFront, halfW, y, zFront + 1, gy < 17 ? GOLD_BRIGHT : CRIMSON, gy < 17 ? 'brass' : 'fin');
        grid.set(0, y, zFront + 2, gy % 5 === 0 ? SUN_GLOW : GOLD_BRIGHT, gy % 5 === 0 ? 'emissive' : 'brass');
        grid.fillBox(-2, y, -5, 2, y, -4, CRIMSON_DARK, 'fin');
      }
      for (let gy = 41; gy <= 45; gy++) {
        const y = gy - hipY;
        for (let x = -9; x <= 9; x++) {
          for (let z = -6; z <= 6; z++) {
            const d2 = (x / 8.0) ** 2 + (z / 5.1) ** 2;
            if (d2 <= 1.0 && d2 >= 0.66) {
              grid.set(x, y, z, gy === 41 || gy === 45 ? GOLD_BRIGHT : GOLD, 'brass');
            }
          }
        }
      }
      grid.fillEllipsoid(0, 43 - hipY, 5.5, 2.9, 2.3, 0.9, GOLD_BRIGHT, 'brass');
      grid.fillEllipsoid(0, 43 - hipY, 6.1, 1.4, 1.4, 0.6, SUN_GLOW, 'emissive');
      grid.set(0, 43 - hipY, 6, SUN_CORE, 'emissive');
      return grid;
    },

    buildLeftLeg: () =>
      buildArticulatedMaleLeg({
        side: 1,
        hipX,
        kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bootColor: GOLD_DARK,
        trimColor: GOLD_BRIGHT,
        thighColor: SKIN_BASE,
        calfRadius: 3.2,
        thighRadius: 4.25,
        kneeGuardColor: GOLD_BRIGHT,
        kneeGuardFinish: 'brass',
        kneeGemColor: SUN_GLOW,
      }),

    buildRightLeg: () =>
      buildArticulatedMaleLeg({
        side: -1,
        hipX: -hipX,
        kneeX: -kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bootColor: GOLD_DARK,
        trimColor: GOLD_BRIGHT,
        thighColor: SKIN_BASE,
        calfRadius: 3.2,
        thighRadius: 4.25,
        kneeGuardColor: GOLD_BRIGHT,
        kneeGuardFinish: 'brass',
        kneeGemColor: SUN_GLOW,
      }),

    buildTorso: () => {
      const torsoGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 18; y++) {
        const rx = y <= 16 ? 6.6 + (y / 16) * 3.9 : 10.5 - ((y - 16) / 4) * 2.2;
        const rz = y <= 16 ? 4.4 + (y / 16) * 1.6 : 6.0 - ((y - 16) / 4) * 1.4;
        for (let x = -11; x <= 11; x++) {
          for (let z = -7; z <= 7; z++) {
            if ((x / rx) ** 2 + (z / rz) ** 2 <= 1.0) {
              const onBaldric = -x + (y - 9) * 0.65 > 1.8 && -x + (y - 9) * 0.65 < 6.4;
              const isBackArmor = z < -1 && y >= 6;
              if (onBaldric) {
                const isTrim = Math.abs(-x + (y - 9) * 0.65 - 4.1) > 1.7;
                torsoGrid.set(x, y, z, isTrim ? GOLD_BRIGHT : CRIMSON_BRIGHT, isTrim ? 'brass' : 'fin');
              } else if (isBackArmor) {
                torsoGrid.set(x, y, z, y > 12 ? GOLD : BRONZE_DARK, y > 12 ? 'brass' : 'scale');
              } else {
                torsoGrid.set(x, y, z, z > 2 ? SKIN_LIGHT : SKIN_BASE, 'fin');
              }
            }
          }
        }
      }
      sculptMuscularTorsoRelief(torsoGrid, {
        pectoralColor: SKIN_BASE,
        pectoralHighlight: SKIN_LIGHT,
        pectoralShade: SKIN_SHADE,
        pectoralFinish: 'fin',
        abColor: SKIN_BASE,
        abHighlight: SKIN_LIGHT,
        abFinish: 'fin',
        chestZ: 5.6,
        abZ: 4.6,
        pecSpreadX: 4.0,
        pecY: 13.0,
      });
      torsoGrid.fillEllipsoid(-4.0, 13.2, 6.4, 2.3, 2.1, 0.8, GOLD_BRIGHT, 'brass');
      torsoGrid.fillEllipsoid(-4.0, 13.2, 7.0, 1.2, 1.2, 0.5, SUN_GLOW, 'emissive');
      torsoGrid.set(-4, 13, 7, SUN_CORE, 'emissive');
      torsoGrid.fillEllipsoid(-4.4, 18.2, -0.4, 3.6, 1.6, 2.7, SKIN_BASE, 'fin');
      torsoGrid.fillEllipsoid(4.4, 18.2, -0.4, 3.6, 1.6, 2.7, SKIN_BASE, 'fin');
      for (const side of [-1, 1] as const) {
        torsoGrid.fillSpline(
          [
            { x: side * 8.6, y: 17.5, z: 0.4, rx: 2.4, ry: 1.6, rz: 3.0 },
            { x: side * 12.2, y: 19.6, z: -0.2, rx: 2.1, ry: 1.4, rz: 2.4 },
            { x: side * 14.5, y: 23.0, z: -0.8, rx: 1.15, ry: 1.15, rz: 1.25 },
          ],
          (_x, y) => (y > 21.5 ? SUN_GLOW : GOLD_BRIGHT),
          (_x, y) => (y > 21.5 ? 'emissive' : 'brass'),
          7
        );
      }
      return torsoGrid;
    },

    buildNeck: () => buildMythicNeckGrid(SKIN_BASE, SKIN_LIGHT, true),

    buildHeadPack: () => {
      const headGrid = new VoxelSculptGrid();
      const { eyesOpenGrid, eyesClosedGrid } = buildMagicaHeadAndEyes(headGrid, {
        archetype: 'maleWarrior',
        hairStyle: 'datuWarriorTrim',
        hatFit: 'helmet',
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        lipColor: LIP_NATURAL,
        lipHighlight: LIP_NATURAL,
        hairDeep: HAIR_DEEP,
        hairMid: HAIR_MID,
        hairHigh: HAIR_HIGH,
        irisDeep: IRIS_DEEP,
        irisBright: IRIS_BRIGHT,
        facePaintColor: GOLD_BRIGHT,
        facePaintFinish: 'brass',
      });
      for (let y = 13; y <= 20; y++) {
        const inset = y === 20 ? 3 : y === 19 ? 2 : y === 18 ? 1 : 0;
        const maxX = 9 - inset;
        const maxZ = 8 - inset;
        for (let x = -maxX; x <= maxX; x++) {
          for (let z = -maxZ; z <= maxZ; z++) {
            if (Math.abs(x) === maxX && Math.abs(z) === maxZ) continue;
            if (z > 4 && y <= 14 && Math.abs(x) <= 7) continue;
            headGrid.set(x, y, z, y >= 18 ? GOLD_BRIGHT : GOLD, 'brass');
          }
        }
      }
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * 8, 4, 2, side * 9, 13, 5, GOLD_DARK, 'brass');
        headGrid.set(side * 9, 8, 5, GOLD_BRIGHT, 'brass');
        headGrid.fillSpline(
          [
            { x: side * 8.5, y: 15, z: 1, rx: 0.9, ry: 1.2, rz: 1.8 },
            { x: side * 10.5, y: 20, z: -2.5, rx: 0.8, ry: 1.2, rz: 1.8 },
            { x: side * 11.2, y: 25, z: -6.0, rx: 0.6, ry: 0.9, rz: 1.4 },
          ],
          (_x, y) => (y > 23 ? SUN_GLOW : GOLD_BRIGHT),
          (_x, y) => (y > 23 ? 'emissive' : 'brass'),
          6
        );
      }
      headGrid.fillBox(-4, 14, 8, 4, 17, 9, GOLD_BRIGHT, 'brass');
      headGrid.set(0, 15, 10, SUN_GLOW, 'emissive');
      headGrid.fillSpline(
        [
          { x: 0, y: 20, z: 3.5, rx: 1.8, ry: 1.6, rz: 2.5 },
          { x: 0, y: 27, z: 1.5, rx: 1.7, ry: 2.3, rz: 5.5 },
          { x: 0, y: 34, z: -2.5, rx: 1.5, ry: 2.4, rz: 6.2 },
          { x: 0, y: 39, z: -7.0, rx: 1.1, ry: 1.8, rz: 4.0 },
        ],
        (_x, y) => (y > 35 ? SUN_GLOW : y > 28 ? CRIMSON_BRIGHT : CRIMSON),
        (_x, y) => (y > 35 ? 'emissive' : 'fin'),
        11
      );
      return { headGrid, eyesOpenGrid, eyesClosedGrid };
    },

    buildLeftArm: () =>
      buildArticulatedWarriorArm({
        side: 1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: GOLD_BRIGHT,
        armThick: 1.38,
        pose: 'shieldForward',
      }),

    buildRightArm: () => {
      const segs = buildArticulatedWarriorArm({
        side: -1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: GOLD_BRIGHT,
        armThick: 1.38,
        pose: 'spearRaised',
      });
      // Shift Sun-Spear into right hand space (-wrist)
      const [hx, hy, hz] = rightArmMetrics.handPosFromShoulder;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;
      const spearBot = { x: -0.2 + sx, y: -29.0 + sy, z: 8.2 + sz };
      const spearNeck = { x: -3.2 + sx, y: 26.0 + sy, z: 12.87 + sz };
      segs.handGrid.fillTaperedSegment(
        spearBot.x,
        spearBot.y,
        spearBot.z,
        spearNeck.x,
        spearNeck.y,
        spearNeck.z,
        1.08,
        1.08,
        1.08,
        1.05,
        1.05,
        1.05,
        (_x, y, _z, u) => {
          const oy = y - sy;
          if (u < 0.06 || u > 0.93) return GOLD_BRIGHT;
          if (u >= 0.54 && u <= 0.65) return Math.round(oy) % 3 === 0 ? GOLD_BRIGHT : CRIMSON_DARK;
          if (Math.abs(u - 0.28) < 0.015 || Math.abs(u - 0.8) < 0.015) return GOLD;
          return BRONZE_DARK;
        },
        (_x, _y, _z, u) =>
          u < 0.06 || u > 0.93 || Math.abs(u - 0.28) < 0.015 || Math.abs(u - 0.8) < 0.015 ? 'brass' : 'scale',
        0.4
      );
      segs.handGrid.fillEllipsoid(spearBot.x, spearBot.y - 0.4, spearBot.z - 0.03, 1.45, 1.1, 1.45, GOLD_BRIGHT, 'brass');
      segs.handGrid.fillTaperedSegment(
        spearBot.x,
        spearBot.y - 0.4,
        spearBot.z - 0.03,
        0.1 + sx,
        -34.5 + sy,
        7.75 + sz,
        1.1,
        1.0,
        1.1,
        0.45,
        0.6,
        0.45,
        (_x, y) => (y - sy < -32.2 ? SUN_GLOW : GOLD_BRIGHT),
        (_x, y) => (y - sy < -32.2 ? 'emissive' : 'brass'),
        0.4
      );
      segs.handGrid.fillEllipsoid(spearNeck.x, spearNeck.y, spearNeck.z, 1.75, 1.3, 1.45, GOLD_BRIGHT, 'brass');
      segs.handGrid.fillEllipsoid(spearNeck.x, spearNeck.y + 0.3, spearNeck.z + 1.0, 0.85, 0.85, 0.65, SUN_GLOW, 'emissive');
      for (const wSide of [-1, 1] as const) {
        segs.handGrid.fillSpline(
          [
            { x: spearNeck.x + wSide * 1.1, y: spearNeck.y - 0.2, z: spearNeck.z, rx: 0.95, ry: 0.9, rz: 0.9 },
            { x: spearNeck.x + wSide * 2.8, y: spearNeck.y + 0.9, z: spearNeck.z + 0.1, rx: 0.8, ry: 0.75, rz: 0.75 },
            { x: spearNeck.x + wSide * 4.3, y: spearNeck.y + 2.6, z: spearNeck.z + 0.2, rx: 0.5, ry: 0.55, rz: 0.5 },
          ],
          (_x, y) => (y > spearNeck.y + 1.8 ? SUN_GLOW : GOLD_BRIGHT),
          (_x, y) => (y > spearNeck.y + 1.8 ? 'emissive' : 'brass'),
          8
        );
      }
      segs.handGrid.fillSpline(
        [
          { x: spearNeck.x, y: 26.8 + sy, z: 12.95 + sz, rx: 1.5, ry: 1.2, rz: 1.0 },
          { x: -3.48 + sx, y: 31.0 + sy, z: 13.3 + sz, rx: 2.65, ry: 1.5, rz: 0.95 },
          { x: -3.72 + sx, y: 35.5 + sy, z: 13.7 + sz, rx: 1.85, ry: 1.4, rz: 0.75 },
          { x: -3.96 + sx, y: 40.0 + sy, z: 14.05 + sz, rx: 1.05, ry: 1.2, rz: 0.55 },
          { x: -4.2 + sx, y: 44.5 + sy, z: 14.4 + sz, rx: 0.5, ry: 0.9, rz: 0.45 },
        ],
        (x, y) => {
          const ox = x - sx;
          const oy = y - sy;
          const axisX = -3.2 - ((oy - 26.8) / 17.7) * 1.0;
          if (Math.abs(ox - axisX) <= 0.65 && oy < 40.5) return GOLD_BRIGHT;
          return oy > 37 ? SUN_CORE : SUN_GLOW;
        },
        (x, y) => {
          const ox = x - sx;
          const oy = y - sy;
          const axisX = -3.2 - ((oy - 26.8) / 17.7) * 1.0;
          return Math.abs(ox - axisX) <= 0.65 && oy < 40.5 ? 'brass' : 'emissive';
        },
        14
      );
      return segs;
    },

    attachExtras: ({ U, hipPivot, waistPivot, headPivot, torsoChain, headChain, leftHandPivot, rightHandPivot, attachSlot, relOffset }) => {
      // Mount 3D Kalasag war shield centered directly on Apolaki's left fist grip
      const shieldOff = relOffset('leftProp', 'leftHand', U);
      const shieldPivot = leftHandPivot.clone(false);
      shieldPivot.name = 'kalasagShieldPivot';
      shieldPivot.clear();
      shieldPivot.position.set(shieldOff[0], shieldOff[1], 2.5 * U + shieldOff[2]);
      shieldPivot.rotation.set(0, 0.4, 0);
      attachSlot(
        shieldPivot,
        () => {
          const shieldGrid = new VoxelSculptGrid();
          // Central vertical hardwood/bronze grip bar passing directly through fist at (0, 0, 0)
          shieldGrid.fillBox(0, -4, 0, 0, 4, 0, BRONZE_DARK, 'scale');
          // Top and bottom handle standoffs joining the grip bar cleanly into the shield back
          shieldGrid.fillBox(0, 3, 1, 0, 4, 3, GOLD_DARK, 'brass');
          shieldGrid.fillBox(0, -4, 1, 0, -3, 3, GOLD_DARK, 'brass');
          // Rear central vertical stiffening spine along back of Kalasag
          shieldGrid.fillBox(-1, -26, 2, 1, 26, 2, BRONZE_DARK, 'scale');

          for (let dy = -45; dy <= 45; dy++) {
            const absY = Math.abs(dy);
            const maxW = absY <= 14 ? 18 : absY <= 34 ? 24 : absY <= 40 ? 18 : 12;
            for (let dx = -maxW; dx <= maxW; dx++) {
              if (absY >= 37 && Math.abs(dx) <= 4) continue;
              const isBorder = Math.abs(dx) >= maxW - 2 || absY === 35 || absY === 36 || absY >= 43;
              const isRidge = Math.abs(dx) <= 2 && absY <= 34;
              const dist = Math.hypot(dx, dy);
              const isSunRay =
                !isBorder &&
                dist <= 18.4 &&
                (Math.abs(Math.abs(dx) - Math.abs(dy)) <= 1 || Math.abs(dx) <= 2 || absY <= 2);
              const col = isBorder ? GOLD_BRIGHT : isRidge || isSunRay ? GOLD : CRIMSON;
              const fin = isBorder || isRidge || isSunRay ? 'brass' : 'fin';
              shieldGrid.set(dx, dy, 3, BRONZE_DARK, 'scale');
              shieldGrid.set(dx, dy, 4, BRONZE_DARK, 'scale');
              shieldGrid.set(dx, dy, 5, col, fin);
              shieldGrid.set(dx, dy, 6, col, fin);
              if (!isBorder && dist <= 13.6) {
                const bossCol = dist <= 6.2 ? SUN_GLOW : GOLD_BRIGHT;
                const bossFin = dist <= 6.2 ? 'emissive' : 'brass';
                shieldGrid.set(dx, dy, 7, bossCol, bossFin);
                if (dist <= 9.2) {
                  shieldGrid.set(dx, dy, 8, bossCol, bossFin);
                }
                if (dist <= 4.8) {
                  shieldGrid.set(dx, dy, 9, SUN_CORE, 'emissive');
                }
              }
            }
          }
          return shieldGrid;
        },
        true
      );
      leftHandPivot.add(shieldPivot);

      const sunRackOff = relOffset('backProp', 'waist', U);
      const sunRack = waistPivot.clone(false);
      sunRack.name = 'sunRack';
      sunRack.clear();
      sunRack.position.set(sunRackOff[0], 22.0 * U + sunRackOff[1], -7.8 * U + sunRackOff[2]);
      attachSlot(
        sunRack,
        () => {
          const rackGrid = new VoxelSculptGrid();
          rackGrid.fillEllipsoid(0, 0, 0, 4.4, 4.4, 1.4, GOLD_DARK, 'brass');
          rackGrid.fillEllipsoid(0, 0, -0.5, 2.5, 2.5, 1.0, SUN_GLOW, 'emissive');
          for (let i = 0; i < 8; i++) {
            const rad = ((i - 3.5) / 8) * Math.PI * 1.15;
            const len = i % 2 === 0 ? 17.5 : 13.5;
            rackGrid.fillTaperedSegment(
              Math.sin(rad) * 3.2,
              Math.cos(rad) * 3.2,
              0,
              Math.sin(rad) * len,
              Math.cos(rad) * len,
              -0.8,
              1.1,
              1.1,
              0.7,
              0.5,
              0.5,
              0.5,
              i % 2 === 0 ? SUN_GLOW : GOLD_BRIGHT,
              i % 2 === 0 ? 'emissive' : 'brass',
              0.5
            );
          }
          return rackGrid;
        },
        true
      );
      waistPivot.add(sunRack);

      // Rotating golden solar corona wheel cleanly behind sunRack (-2.4*U Z clearance)
      const sunCoronaWheel = sunRack.clone(false);
      sunCoronaWheel.name = 'sunCoronaWheel';
      sunCoronaWheel.position.set(sunRackOff[0], 22.0 * U + sunRackOff[1], -10.2 * U + sunRackOff[2]);
      attachSlot(
        sunCoronaWheel,
        () => {
          const wheelGrid = new VoxelSculptGrid();
          for (let a = 0; a < 80; a++) {
            const rad = (a / 80) * Math.PI * 2;
            const rx = Math.round(Math.cos(rad) * 10.8);
            const ry = Math.round(Math.sin(rad) * 10.8);
            wheelGrid.set(rx, ry, 0, a % 10 === 0 ? SUN_CORE : GOLD_BRIGHT, a % 10 === 0 ? 'emissive' : 'brass');
          }
          for (let i = 0; i < 8; i++) {
            const rad = (i / 8) * Math.PI * 2;
            wheelGrid.fillTaperedSegment(
              Math.cos(rad) * 10.8,
              Math.sin(rad) * 10.8,
              0,
              Math.cos(rad) * 14.5,
              Math.sin(rad) * 14.5,
              0,
              0.7,
              0.7,
              0.5,
              0.4,
              0.4,
              0.4,
              SUN_GLOW,
              'emissive',
              0.5
            );
          }
          return wheelGrid;
        },
        false
      );
      waistPivot.add(sunCoronaWheel);

      // Spinning 8-ray Filipino Sunburst Star Crest hovering cleanly in front of Kalasag shield boss (z = +11)
      const shieldBossAura = shieldPivot.clone(false);
      shieldBossAura.name = 'shieldBossAura';
      shieldBossAura.position.set(0.011 * U, 0.013 * U, 11.2 * U);
      shieldBossAura.rotation.set(Math.PI * 0.5, 0, 0);
      attachSlot(
        shieldBossAura,
        () =>
          buildStarburstCrestGrid({
            innerRadius: 2.2,
            longRayLength: 3.4,
            shortRayLength: 1.9,
            rayCount: 8,
            colorHub: SUN_CORE,
            colorRay: SUN_GLOW,
            colorTip: SUN_CORE,
            hubFinish: 'brass',
            rayFinish: 'emissive',
            plane: 'xz',
          }),
        false
      );
      shieldPivot.add(shieldBossAura);

      // Orbiting sun-flare starlets around the raised Sun-Spear blade tip
      const [rhx, rhy, rhz] = rightArmMetrics.handPosFromShoulder;
      const spearOff = relOffset('rightProp', 'rightHand', U);
      const spearFlareRoot = rightHandPivot.clone(false);
      spearFlareRoot.name = 'spearFlareRoot';
      spearFlareRoot.clear();
      spearFlareRoot.position.set(
        (-3.8 - rhx) * U + spearOff[0],
        (36.0 - rhy) * U + spearOff[1],
        (13.8 - rhz) * U + spearOff[2]
      );
      const spearEmbers: Array<{ node: typeof spearFlareRoot; phaseOffset: number }> = [];
      for (let i = 0; i < 2; i++) {
        const ember = spearFlareRoot.clone(false);
        ember.name = `spearEmber_${i}`;
        ember.position.set(Math.cos(i * Math.PI) * 3.6 * U, 0, Math.sin(i * Math.PI) * 3.6 * U);
        attachSlot(ember, () => buildStarletDiamondGrid(SUN_CORE, SUN_GLOW), false);
        spearFlareRoot.add(ember);
        spearEmbers.push({ node: ember, phaseOffset: i * Math.PI });
      }
      rightHandPivot.add(spearFlareRoot);

      // Coupled 2-segment crimson war cape anchored at shoulder back armor
      const capeUpOff = relOffset('chestClothUpper', 'waist', U);
      const capeUpperPivot = waistPivot.clone(false);
      capeUpperPivot.name = 'capeUpperPivot';
      capeUpperPivot.clear();
      capeUpperPivot.position.set(capeUpOff[0], 17.0 * U + capeUpOff[1], -5.4 * U + capeUpOff[2]);
      attachSlot(
        capeUpperPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -17; ly <= 0; ly++) {
            const gy = 17 + ly;
            const t = (gy + 18) / 35;
            const halfW = Math.round(11.8 - t * 4.0);
            const baseZ = -(1 - t) * 4.5;
            for (let x = -halfW; x <= halfW; x++) {
              const ripple = Math.round(Math.sin(x * 0.58 + t * 1.8) * (1.2 - t * 0.6));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1;
              g.set(
                x,
                ly,
                lz,
                isEdge ? GOLD_BRIGHT : lerpHex(CRIMSON_DARK, CRIMSON_BRIGHT, t * 0.8),
                isEdge ? 'brass' : 'fin'
              );
              g.set(x, ly, lz + 1, CRIMSON_DARK, 'fin');
            }
          }
          return g;
        },
        true
      );
      waistPivot.add(capeUpperPivot);

      const capeLowOff = relOffset('chestClothLower', 'chestClothUpper', U);
      const capeLowerPivot = capeUpperPivot.clone(false);
      capeLowerPivot.name = 'capeLowerPivot';
      capeLowerPivot.clear();
      capeLowerPivot.position.set(capeLowOff[0], -17.0 * U + capeLowOff[1], -2.2 * U + capeLowOff[2]);
      attachSlot(
        capeLowerPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -18; ly <= 0; ly++) {
            const gy = ly;
            const t = (gy + 18) / 35;
            const halfW = Math.round(11.8 - t * 4.0);
            const baseZ = -(1 - t) * 4.5 + 2.2;
            for (let x = -halfW; x <= halfW; x++) {
              const ripple = Math.round(Math.sin(x * 0.58 + t * 1.8) * (1.2 - t * 0.6));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1 || gy <= -16;
              g.set(
                x,
                ly,
                lz,
                isEdge ? GOLD_BRIGHT : lerpHex(CRIMSON_DARK, CRIMSON_BRIGHT, t * 0.8),
                isEdge ? 'brass' : 'fin'
              );
              g.set(x, ly, lz + 1, CRIMSON_DARK, 'fin');
            }
          }
          return g;
        },
        true
      );
      capeUpperPivot.add(capeLowerPivot);

      // Hip leather-brass tassets mounted on pelvis
      const leftTassetOff = relOffset('pelvisClothLeft', 'hip', U);
      const leftTassetPivot = hipPivot.clone(false);
      leftTassetPivot.name = 'leftTassetPivot';
      leftTassetPivot.clear();
      leftTassetPivot.position.set(8.4 * U + leftTassetOff[0], 1.0 * U + leftTassetOff[1], leftTassetOff[2]);
      attachSlot(
        leftTassetPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: 0, y: 0, z: 0, rx: 1.2, ry: 1.2, rz: 3.6 },
              { x: 1.7, y: -8, z: 0, rx: 1.0, ry: 1.2, rz: 3.2 },
              { x: 2.4, y: -16, z: 0, rx: 0.75, ry: 1.1, rz: 2.3 },
            ],
            (_x, ly) => (ly < -13 ? GOLD_BRIGHT : GOLD),
            'brass',
            6
          );
          return g;
        },
        true
      );
      hipPivot.add(leftTassetPivot);

      const rightTassetOff = relOffset('pelvisClothRight', 'hip', U);
      const rightTassetPivot = hipPivot.clone(false);
      rightTassetPivot.name = 'rightTassetPivot';
      rightTassetPivot.clear();
      rightTassetPivot.position.set(-8.4 * U + rightTassetOff[0], 1.0 * U + rightTassetOff[1], rightTassetOff[2]);
      attachSlot(
        rightTassetPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: 0, y: 0, z: 0, rx: 1.2, ry: 1.2, rz: 3.6 },
              { x: -1.7, y: -8, z: 0, rx: 1.0, ry: 1.2, rz: 3.2 },
              { x: -2.4, y: -16, z: 0, rx: 0.75, ry: 1.1, rz: 2.3 },
            ],
            (_x, ly) => (ly < -13 ? GOLD_BRIGHT : GOLD),
            'brass',
            6
          );
          return g;
        },
        true
      );
      hipPivot.add(rightTassetPivot);

      // Articulated crimson horsehair helm tail behind helmet crown
      const hairTailOff = relOffset('headAccessory', 'head', U);
      const hairTailPivot = headPivot.clone(false);
      hairTailPivot.name = 'hairTailPivot';
      hairTailPivot.clear();
      hairTailPivot.position.set(hairTailOff[0], 24.0 * U + hairTailOff[1], -6.5 * U + hairTailOff[2]);
      attachSlot(
        hairTailPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: 0, y: 0, z: 0, rx: 1.5, ry: 1.8, rz: 2.2 },
              { x: 0, y: -9, z: -3.3, rx: 1.4, ry: 2.2, rz: 1.9 },
              { x: 0, y: -21, z: -4.0, rx: 1.1, ry: 1.9, rz: 1.5 },
            ],
            CRIMSON_DARK,
            'fin',
            8
          );
          return g;
        },
        true
      );
      headPivot.add(hairTailPivot);

      const capeCloth = createCloth2SegmentState();
      const tassetLeftSpring = createSpring2DState();
      const tassetRightSpring = createSpring2DState();
      const hairTailSpring = createSpring2DState(0.08, 0, 0);
      const windSample = { windX: 0, windZ: 0, gust: 0 };
      const tiltSample = { x: 0, z: 0 };
      const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
      const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
      const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;

      return {
        onAnimate: (dt, elapsed, motion) => {
          const strikeBoost = motion?.attackStrike ?? 0;
          const defeatDrop = motion?.defeatDrop ?? 0;
          const windBack = motion?.windBackBoost ?? 0;

          sunRack.rotation.z = Math.sin(elapsed * 0.9) * 0.05 * (1 - defeatDrop * 0.8);
          sunCoronaWheel.rotation.z = elapsed * (0.65 + strikeBoost * 1.4) * (1 - defeatDrop * 0.75);
          const coronaPulse = (1 + Math.sin(elapsed * 2.5) * 0.04 + strikeBoost * 0.14) * (1 - defeatDrop * 0.25);
          sunCoronaWheel.scale.set(coronaPulse, coronaPulse, 1);

          shieldBossAura.rotation.y = elapsed * 1.45;
          const auraPulse = 1 + Math.sin(elapsed * 3.2) * 0.07 + strikeBoost * 0.22;
          shieldBossAura.scale.set(auraPulse, 1, auraPulse);

          for (let i = 0; i < spearEmbers.length; i++) {
            const e = spearEmbers[i];
            const ang = e.phaseOffset + elapsed * 2.4;
            e.node.position.set(
              Math.cos(ang) * 3.5 * U,
              Math.sin(elapsed * 3.8 + i * 2.0) * 3.2 * U,
              Math.sin(ang) * 3.5 * U
            );
            e.node.scale.setScalar((0.75 + Math.sin(elapsed * 5.2 + i) * 0.25 + strikeBoost * 0.35) * (1 - defeatDrop * 0.65));
          }

          sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 0.7, windSample);
          sampleParentTiltForHinge(torsoChain, clothPreset.gravityWeight, tiltSample);
          stepCoupledCloth2Segment(
            capeCloth,
            dt,
            0.05 + windBack + Math.max(0, tiltSample.x),
            tiltSample.z,
            0,
            0,
            windSample.windZ * 0.75,
            Math.max(0, windSample.windX * 0.65) + windBack * 1.4,
            elapsed,
            0.7,
            clothPreset,
            plumePreset
          );
          capeUpperPivot.rotation.set(capeCloth.upper.angleX, 0, capeCloth.upper.angleZ);
          capeLowerPivot.rotation.set(capeCloth.lower.angleX, 0, capeCloth.lower.angleZ);

          sampleParentTiltForHinge([hipPivot], leatherPreset.gravityWeight, tiltSample);
          stepSpring2D(
            tassetLeftSpring,
            dt,
            tiltSample.x + windSample.windX * 0.08 + windBack * 0.35,
            tiltSample.z + windSample.windZ * 0.06,
            0,
            0,
            leatherPreset
          );
          stepSpring2D(
            tassetRightSpring,
            dt,
            tiltSample.x + windSample.windX * 0.08 + windBack * 0.35,
            tiltSample.z - windSample.windZ * 0.06,
            0,
            0,
            leatherPreset
          );
          leftTassetPivot.rotation.set(tassetLeftSpring.angleX, 0, tassetLeftSpring.angleZ);
          rightTassetPivot.rotation.set(tassetRightSpring.angleX, 0, tassetRightSpring.angleZ);

          sampleParentTiltForHinge(headChain, plumePreset.gravityWeight, tiltSample);
          stepSpring2D(
            hairTailSpring,
            dt,
            0.08 + windBack * 0.9 + Math.max(0, tiltSample.x) + windSample.windX * 0.14 * plumePreset.windScale,
            tiltSample.z + windSample.windZ * 0.14 * plumePreset.windScale,
            0,
            0,
            plumePreset
          );
          hairTailPivot.rotation.set(hairTailSpring.angleX, 0, hairTailSpring.angleZ);
        },
      };
    },
  });
}
