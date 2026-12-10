import { type MythicHeroVisual } from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import {
  buildArticulatedDeityLeg,
  buildArticulatedSplineArm,
  buildHumanoidMythicHero,
  buildMythicNeckGrid,
} from './humanoidRig';
import {
  buildBloomingLotusGrid,
  buildCrescentRelicGrid,
  buildCrystalPrismGrid,
  buildStarburstCrestGrid,
  buildStarletDiamondGrid,
} from './animatedProps';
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
 * High-resolution MagicaVoxel-style Mayari (Goddess of the Moon).
 * Built on U = 0.135 micro-voxel grid (~106 voxels tall = 14.31u, 4x arena scale)
 * with a full 18-bone biomechanical articulated skeleton, stationary lunar crescent dais,
 * iconic scarred left eye, continuous gap-free 2-voxel filigree Moon-Halo,
 * solid lunar orb ring, Crescent Scepter, and pleated slit gown.
 */
export function createMythicHeroMayari(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const SKIN_BASE = 0xd29973;
  const SKIN_LIGHT = 0xe3af8a;
  const SKIN_SHADE = 0xb97e59;
  const SKIN_BLUSH = 0xd67c6c;
  const LIP_ROSE = 0xb6525d;
  const LIP_HIGH = 0xce6e78;

  const HAIR_DEEP = 0x0d1229;
  const HAIR_MID = 0x182145;
  const HAIR_HIGH = 0x2b3c75;

  const GOWN_ABYSS = 0x0f142e;
  const GOWN_MID = 0x1e2854;
  const GOWN_ROYAL = 0x2f3e7a;
  const GOWN_SILK = 0x4b63ad;

  const SILVER_SHADE = 0x9fb2cc;
  const SILVER = 0xd6e3f5;
  const SILVER_BRIGHT = 0xf2f7ff;
  const STAR_GOLD = 0xf5dc84;
  const STAR_GOLD_DEEP = 0xc8a446;
  const MOON_CYAN = 0x9be2ff;
  const MOON_CORE = 0xf4fbff;

  const SCLERA_WHITE = 0xf7f8fc;
  const PUPIL_BLACK = 0x0b0f1e;
  const IRIS_DEEP = 0x1b479e;
  const IRIS_BRIGHT = 0x499cf5;

  const stanceWidth = 3.4;
  const hipX = stanceWidth * 0.88;
  const kneeX = stanceWidth;

  const leftArmMetrics = {
    elbow: [1.9, -9.0, 1.9] as [number, number, number],
    wristFromElbow: [-0.6, -2.4, 5.5] as [number, number, number],
    handOrigin: [1.3, -11.4, 7.4] as [number, number, number],
  };
  const rightArmMetrics = {
    elbow: [-3.4, -9.5, 2.1] as [number, number, number],
    wristFromElbow: [-2.0, -3.3, 4.9] as [number, number, number],
    handOrigin: [-5.4, -12.8, 7.0] as [number, number, number],
  };

  return buildHumanoidMythicHero({
    id: 'mayari',
    config: {
      id: 'mayari',
      name: 'Mayari',
      title: 'Goddess of the Moon',
      podiumCenter,
      castShadow,
      emissiveHex: 0x9edbff,
      emissiveIntensity: 1.35,
      shadowRadius: 4.7,
      inspectCenterY: 7.2,
      inspectDefaultDistance: 22.5,
      inspectMinDistance: 7.5,
      inspectMaxDistance: 44.0,
    },
    stanceWidth,
    neckYInTorso: 17.5,
    headYInNeck: 4.0,
    leftShoulderPosInTorso: [8.2, 16.5, 0],
    rightShoulderPosInTorso: [-8.2, 16.5, 0],
    leftElbowPosInArm: leftArmMetrics.elbow,
    leftWristFromElbow: leftArmMetrics.wristFromElbow,
    rightElbowPosInArm: rightArmMetrics.elbow,
    rightWristFromElbow: rightArmMetrics.wristFromElbow,
    emissiveBaseIntensity: 1.3,
    emissivePulseAmp: 0.2,
    emissivePulseSpeed: 2.5,
    locomotionMode: 'glide',
    attackStyle: 'scepterBeam',
    beatPeaks: [0.44],
    basePose: {
      rightArmRotX: -0.06,
      leftArmRotX: -0.22,
    },

    buildPelvis: () => {
      const grid = new VoxelSculptGrid();
      const hipY = 40;
      // Solid inner pelvic hip plug ensuring single cohesive pelvis mesh & zero seam gap
      grid.fillBox(-6, -2, -4, 6, 5, 4, GOWN_ABYSS, 'scale');

      for (let gy = 3; gy <= 44; gy++) {
        const y = gy - hipY;
        const t = (gy - 3) / 41;
        const baseRx = 11.8 - Math.pow(t, 0.82) * 4.8;
        const baseRz = 10.4 - Math.pow(t, 0.82) * 5.6;
        const numPleats = 14;
        for (let x = -14; x <= 14; x++) {
          for (let z = -13; z <= 13; z++) {
            const angle = Math.atan2(x, z);
            const pleatWave = Math.cos(angle * numPleats);
            const pleatDepth = (1.1 - t * 0.65) * pleatWave;
            const slitCenterAngle = -0.38 - (1 - t) * 0.15;
            const slitHalfWidth = gy < 29 ? (1 - gy / 30) * 0.68 + 0.16 : 0;
            if (gy < 29 && Math.abs(angle - slitCenterAngle) < slitHalfWidth && z > 0) continue;

            const nx = x / (baseRx + pleatDepth);
            const nz = z / (baseRz + pleatDepth * 0.85);
            const d2 = nx * nx + nz * nz;
            const innerR = gy >= 41 ? 0 : 0.72 + t * 0.12;
            if (d2 <= 1.0 && d2 >= innerR * innerR) {
              const nearSlitEdge =
                gy < 30 &&
                z > 0 &&
                Math.abs(Math.abs(angle - slitCenterAngle) - slitHalfWidth) < 0.14;
              const isHemBorder = gy <= 5;
              const isInnerHemTrim = gy === 6;
              if (nearSlitEdge || isHemBorder) {
                grid.set(x, y, z, gy === 3 ? SILVER_BRIGHT : SILVER, 'brass');
              } else if (isInnerHemTrim) {
                grid.set(x, y, z, STAR_GOLD_DEEP, 'brass');
              } else {
                const col =
                  pleatWave > 0.35
                    ? lerpHex(GOWN_MID, GOWN_SILK, t * 0.65 + 0.15)
                    : pleatWave < -0.25
                      ? GOWN_ABYSS
                      : lerpHex(GOWN_ABYSS, GOWN_ROYAL, t * 0.7);
                grid.set(x, y, z, col, pleatWave > 0.2 ? 'fin' : 'scale');
              }
            }
          }
        }
      }
      for (let gy = 41; gy <= 45; gy++) {
        const y = gy - hipY;
        for (let x = -8; x <= 8; x++) {
          for (let z = -6; z <= 6; z++) {
            const d2 = (x / 7.5) ** 2 + (z / 5.0) ** 2;
            if (d2 <= 1.0) {
              const isShell = d2 >= 0.66;
              const isGoldTrim = gy === 41 || gy === 45;
              grid.set(x, y, z, isShell ? (isGoldTrim ? STAR_GOLD : SILVER) : GOWN_ABYSS, isShell ? 'brass' : 'scale');
            }
          }
        }
      }
      grid.fillEllipsoid(0, 43 - hipY, 5.4, 2.6, 2.2, 0.9, SILVER_BRIGHT, 'brass');
      grid.fillEllipsoid(0, 43 - hipY, 6.0, 1.3, 1.3, 0.6, MOON_CYAN, 'emissive');
      grid.set(0, 43 - hipY, 6, MOON_CORE, 'emissive');
      return grid;
    },

    buildLeftLeg: () =>
      buildArticulatedDeityLeg({
        side: 1,
        hipX,
        kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: STAR_GOLD_DEEP,
        strapColor: STAR_GOLD,
        muscleScale: 1.22,
      }),

    buildRightLeg: () =>
      buildArticulatedDeityLeg({
        side: -1,
        hipX: -hipX,
        kneeX: -kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: STAR_GOLD_DEEP,
        strapColor: STAR_GOLD,
        muscleScale: 1.22,
      }),

    buildTorso: () => {
      const torsoGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 18; y++) {
        let rx = 6.2;
        let rz = 3.8;
        if (y <= 5) {
          const wt = y / 5;
          rx = 6.6 - Math.sin(wt * Math.PI) * 1.0;
          rz = 4.4 - Math.sin(wt * Math.PI) * 0.7;
        } else if (y <= 15) {
          const rt = (y - 5) / 10;
          rx = 5.6 + rt * 2.4;
          rz = 3.7 + Math.sin(rt * Math.PI * 0.8) * 1.1;
        } else {
          const st = (y - 15) / 4;
          rx = 8.0 - st * 1.8;
          rz = 4.0 - st * 1.0;
        }
        for (let x = -9; x <= 9; x++) {
          for (let z = -6; z <= 6; z++) {
            let extraFrontZ = 0;
            if (y >= 8 && y <= 14 && z > 0) {
              const bustY = 1 - Math.abs(y - 11) / 3.2;
              const bustX = Math.max(0, 1 - Math.abs(Math.abs(x) - 2.5) / 2.8);
              extraFrontZ = Math.max(0, bustY) * bustX * 1.35;
            }
            const effRz = z > 0 ? rz + extraFrontZ : rz;
            if ((x / rx) ** 2 + (z / effRz) ** 2 <= 1.0) {
              const isBodice = y <= 14 || (y <= 16 && Math.abs(x) >= 3.8 && Math.abs(x) <= 6.5);
              if (isBodice) {
                const isTrim =
                  y === 14 ||
                  (y >= 11 && y <= 15 && Math.abs(Math.abs(x) - 2.8) < 0.7 && z > 1);
                const col = isTrim
                  ? SILVER_BRIGHT
                  : z > 2
                    ? GOWN_ROYAL
                    : lerpHex(GOWN_ABYSS, GOWN_MID, y / 15);
                torsoGrid.set(x, y, z, col, isTrim ? 'brass' : 'fin');
              } else {
                torsoGrid.set(x, y, z, y >= 17 && z > 1 ? SKIN_LIGHT : SKIN_BASE, 'fin');
              }
            }
          }
        }
      }
      torsoGrid.fillEllipsoid(0, 10.5, 4.8, 2.3, 2.1, 0.7, SILVER, 'brass');
      torsoGrid.fillEllipsoid(0, 10.5, 5.3, 1.15, 1.15, 0.5, MOON_CYAN, 'emissive');
      torsoGrid.set(0, 10, 5, MOON_CORE, 'emissive');
      for (let i = -4; i <= 4; i++) {
        const ny = 18 - Math.round((1 - (i / 4) ** 2) * 2.2);
        const nz = Math.round(4.1 - (i / 4) ** 2 * 1.4);
        const isCenter = i === 0;
        torsoGrid.set(
          i,
          ny,
          nz,
          isCenter ? MOON_CYAN : Math.abs(i) % 2 === 0 ? STAR_GOLD : SILVER_BRIGHT,
          isCenter ? 'emissive' : 'brass'
        );
      }
      for (const side of [-1, 1] as const) {
        torsoGrid.fillSpline(
          [
            { x: side * 6.6, y: 17.5, z: 0.4, rx: 1.5, ry: 1.1, rz: 2.2 },
            { x: side * 9.2, y: 19.0, z: -0.4, rx: 1.6, ry: 1.0, rz: 1.8 },
            { x: side * 11.4, y: 21.0, z: -1.4, rx: 1.0, ry: 0.8, rz: 1.1 },
          ],
          (_x, y) => (y > 19.8 ? SILVER_BRIGHT : SILVER),
          'brass',
          7
        );
      }
      return torsoGrid;
    },

    buildNeck: () => buildMythicNeckGrid(SKIN_BASE, SKIN_LIGHT, false),

    buildHeadPack: () => {
      const headGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 17; y++) {
        const jawInset = y === 0 ? 2 : y === 1 ? 1 : 0;
        const topInset = y === 17 ? 2 : y === 16 ? 1 : 0;
        const inset = Math.max(jawInset, topInset);
        const maxX = 8 - inset;
        const maxZ = 7 - (y === 0 ? 1 : topInset);
        for (let x = -maxX; x <= maxX; x++) {
          for (let z = -maxZ; z <= maxZ; z++) {
            const corner = Math.abs(x) >= maxX - 1 && Math.abs(z) >= maxZ - 1;
            const hardCorner = Math.abs(x) === maxX && Math.abs(z) === maxZ;
            if (hardCorner || (corner && (y <= 2 || y >= 15))) continue;
            let col = SKIN_BASE;
            if (y === 0) {
              col = SKIN_SHADE;
            } else if (z === maxZ && y >= 5 && y <= 6 && Math.abs(x) >= 5 && Math.abs(x) <= 6) {
              col = SKIN_BLUSH;
            } else if (z === maxZ && y >= 9) {
              col = SKIN_LIGHT;
            }
            headGrid.set(x, y, z, col, 'fin');
          }
        }
      }
      headGrid.set(0, 6, 8, SKIN_LIGHT, 'fin');
      headGrid.set(0, 5, 8, SKIN_BASE, 'fin');
      headGrid.set(0, 4, 7, SKIN_SHADE, 'fin');
      headGrid.set(-1, 2, 7, LIP_ROSE, 'fin');
      headGrid.set(0, 2, 7, LIP_HIGH, 'fin');
      headGrid.set(1, 2, 7, LIP_ROSE, 'fin');
      for (const side of [-1, 1] as const) {
        headGrid.set(side * 9, 7, 0, SKIN_BASE, 'fin');
        headGrid.set(side * 9, 8, 0, SKIN_LIGHT, 'fin');
        headGrid.set(side * 9, 6, 0, SKIN_SHADE, 'fin');
        headGrid.set(side * 9, 5, 0, SILVER_BRIGHT, 'brass');
        headGrid.set(side * 9, 4, 0, MOON_CYAN, 'emissive');
      }
      headGrid.carveBox(2, 7, 7, 6, 12, 7);
      headGrid.carveBox(-6, 7, 7, -2, 12, 7);
      for (let y = 2; y <= 19; y++) {
        for (let x = -9; x <= 9; x++) {
          for (let z = -9; z <= 8; z++) {
            if (z > 4 && y < 13 && Math.abs(x) <= 7) continue;
            if (y === 19 && (Math.abs(x) > 7 || Math.abs(z) > 6)) continue;
            if (y === 18 && (Math.abs(x) > 8 || Math.abs(z) > 7)) continue;
            const insideShell =
              Math.abs(x) <= 9 &&
              Math.abs(z) <= 8 &&
              !(Math.abs(x) === 9 && Math.abs(z) === 8) &&
              (y >= 14 || z <= 3 || Math.abs(x) >= 8);
            if (insideShell && !headGrid.has(x, y, z)) {
              const highlight = y >= 17 || (Math.abs(x) >= 8 && y >= 10 && y % 3 === 0);
              headGrid.set(x, y, z, highlight ? HAIR_HIGH : HAIR_MID, 'scale');
            }
          }
        }
      }
      headGrid.fillBox(-7, 14, 8, 7, 17, 8, HAIR_MID, 'scale');
      headGrid.fillBox(-7, 13, 8, -5, 13, 8, HAIR_HIGH, 'scale');
      headGrid.fillBox(-3, 13, 8, -1, 13, 8, HAIR_MID, 'scale');
      headGrid.fillBox(2, 13, 8, 4, 13, 8, HAIR_MID, 'scale');
      headGrid.fillBox(6, 13, 8, 7, 13, 8, HAIR_HIGH, 'scale');
      headGrid.fillBox(-8, 7, 7, -8, 13, 8, HAIR_DEEP, 'scale');
      headGrid.fillBox(8, 7, 7, 8, 13, 8, HAIR_DEEP, 'scale');
      headGrid.set(-7, 13, 8, STAR_GOLD, 'emissive');
      headGrid.set(7, 13, 8, STAR_GOLD, 'emissive');
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 8.5, y: 13, z: 4.5, rx: 1.4, ry: 1.2, rz: 1.5 },
            { x: side * 9.5, y: 8, z: 4.8, rx: 1.5, ry: 1.2, rz: 1.6 },
            { x: side * 8.6, y: 3, z: 5.4, rx: 1.4, ry: 1.2, rz: 1.5 },
            { x: side * 9.4, y: -2, z: 4.4, rx: 1.3, ry: 1.2, rz: 1.4 },
            { x: side * 8.4, y: -7, z: 4.8, rx: 1.1, ry: 1.0, rz: 1.2 },
            { x: side * 8.8, y: -12, z: 3.8, rx: 0.75, ry: 0.8, rz: 0.85 },
          ],
          (x, y) => (Math.abs(x) > 8 && y % 4 === 0 ? HAIR_HIGH : HAIR_DEEP),
          'scale',
          9
        );
        headGrid.fillSpline(
          [
            { x: side * 8.5, y: 13, z: -1.0, rx: 1.5, ry: 1.3, rz: 1.6 },
            { x: side * 9.8, y: 6, z: -2.5, rx: 1.6, ry: 1.4, rz: 1.6 },
            { x: side * 9.0, y: -1, z: -3.2, rx: 1.5, ry: 1.4, rz: 1.5 },
            { x: side * 9.8, y: -8, z: -3.6, rx: 1.3, ry: 1.2, rz: 1.3 },
            { x: side * 8.8, y: -15, z: -4.0, rx: 0.9, ry: 0.9, rz: 0.9 },
          ],
          (_x, y) => (y > 3 ? HAIR_MID : HAIR_DEEP),
          'scale',
          8
        );
      }
      headGrid.fillSpline(
        [
          { x: 0, y: 12, z: -7.8, rx: 7.5, ry: 1.5, rz: 1.5 },
          { x: 0, y: 4, z: -8.2, rx: 8.0, ry: 1.5, rz: 1.6 },
          { x: 0, y: -3, z: -7.8, rx: 7.2, ry: 1.5, rz: 1.5 },
          { x: 0, y: -10, z: -7.2, rx: 5.8, ry: 1.4, rz: 1.3 },
          { x: 0, y: -16, z: -6.6, rx: 3.6, ry: 1.0, rz: 1.0 },
        ],
        (x) => (Math.abs(x) % 3 === 0 ? HAIR_MID : HAIR_DEEP),
        'scale',
        8
      );
      headGrid.fillBox(-8, 18, 7, 8, 19, 8, SILVER, 'brass');
      headGrid.fillBox(-5, 20, 7, 5, 20, 8, SILVER_BRIGHT, 'brass');
      headGrid.set(0, 20, 9, MOON_CYAN, 'emissive');
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 2.5, y: 20.5, z: 4.5, rx: 1.15, ry: 1.0, rz: 1.0 },
            { x: side * 6.8, y: 23.5, z: 2.5, rx: 1.25, ry: 1.05, rz: 1.1 },
            { x: side * 8.4, y: 28.5, z: 1.5, rx: 1.1, ry: 1.0, rz: 1.0 },
            { x: side * 7.0, y: 34.0, z: 1.2, rx: 0.85, ry: 0.85, rz: 0.85 },
            { x: side * 4.5, y: 38.5, z: 1.2, rx: 0.65, ry: 0.7, rz: 0.65 },
          ],
          (_x, y) => (y > 32 ? SILVER_BRIGHT : SILVER),
          'brass',
          9
        );
      }
      headGrid.fillTaperedSegment(0, 20, 2, 0, 29, 1.4, 1.0, 0.8, 0.8, 0.9, 0.8, 0.8, SILVER_BRIGHT, 'brass', 0.4);
      headGrid.fillEllipsoid(0, 31.0, 1.4, 2.3, 2.3, 2.3, MOON_CYAN, 'emissive');
      headGrid.fillEllipsoid(0, 31.0, 2.4, 1.15, 1.15, 1.0, MOON_CORE, 'emissive');
      headGrid.fillTaperedSegment(0, 33, 1.4, 0, 40, 1.4, 0.9, 0.8, 0.9, 0.45, 0.6, 0.45, STAR_GOLD, 'emissive', 0.4);

      const eyesOpenGrid = new VoxelSculptGrid();
      eyesOpenGrid.set(2, 7, 7, IRIS_DEEP, 'fin');
      eyesOpenGrid.set(3, 7, 7, IRIS_BRIGHT, 'fin');
      eyesOpenGrid.set(4, 7, 7, IRIS_BRIGHT, 'fin');
      eyesOpenGrid.set(5, 7, 7, SCLERA_WHITE, 'fin');
      eyesOpenGrid.set(6, 7, 7, SKIN_BASE, 'fin');
      eyesOpenGrid.set(2, 8, 7, IRIS_DEEP, 'fin');
      eyesOpenGrid.set(3, 8, 7, PUPIL_BLACK, 'fin');
      eyesOpenGrid.set(4, 8, 7, IRIS_BRIGHT, 'fin');
      eyesOpenGrid.set(5, 8, 7, SCLERA_WHITE, 'fin');
      eyesOpenGrid.set(6, 8, 7, SCLERA_WHITE, 'fin');
      eyesOpenGrid.set(2, 9, 7, IRIS_DEEP, 'fin');
      eyesOpenGrid.set(3, 9, 7, PUPIL_BLACK, 'fin');
      eyesOpenGrid.set(4, 9, 7, SCLERA_WHITE, 'fin');
      eyesOpenGrid.set(5, 9, 7, SCLERA_WHITE, 'fin');
      eyesOpenGrid.set(6, 9, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.fillBox(2, 10, 7, 5, 10, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(6, 10, 7, SKIN_BASE, 'fin');
      eyesOpenGrid.fillBox(2, 11, 7, 6, 11, 7, SKIN_LIGHT, 'fin');
      eyesOpenGrid.set(2, 12, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(3, 12, 7, HAIR_MID, 'scale');
      eyesOpenGrid.set(4, 12, 7, HAIR_MID, 'scale');
      eyesOpenGrid.set(5, 12, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(6, 12, 7, SKIN_LIGHT, 'fin');

      eyesOpenGrid.fillBox(-6, 7, 7, -2, 12, 7, SKIN_BASE, 'fin');
      eyesOpenGrid.fillBox(-6, 11, 7, -2, 11, 7, SKIN_LIGHT, 'fin');
      eyesOpenGrid.fillBox(-5, 8, 7, -2, 8, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(-6, 9, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(-5, 10, 7, SILVER_BRIGHT, 'brass');
      eyesOpenGrid.set(-4, 9, 7, SILVER_BRIGHT, 'brass');
      eyesOpenGrid.set(-3, 8, 7, MOON_CYAN, 'emissive');
      eyesOpenGrid.set(-2, 7, 7, SILVER_BRIGHT, 'brass');
      eyesOpenGrid.set(-2, 12, 7, HAIR_DEEP, 'scale');
      eyesOpenGrid.set(-3, 12, 7, HAIR_MID, 'scale');
      eyesOpenGrid.set(-4, 12, 7, HAIR_MID, 'scale');
      eyesOpenGrid.set(-5, 12, 7, HAIR_DEEP, 'scale');

      const eyesClosedGrid = new VoxelSculptGrid();
      eyesClosedGrid.fillBox(2, 7, 7, 6, 12, 7, SKIN_BASE, 'fin');
      eyesClosedGrid.fillBox(2, 11, 7, 6, 11, 7, SKIN_LIGHT, 'fin');
      eyesClosedGrid.fillBox(2, 8, 7, 5, 8, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(6, 9, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(2, 12, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(3, 12, 7, HAIR_MID, 'scale');
      eyesClosedGrid.set(4, 12, 7, HAIR_MID, 'scale');
      eyesClosedGrid.set(5, 12, 7, HAIR_DEEP, 'scale');

      eyesClosedGrid.fillBox(-6, 7, 7, -2, 12, 7, SKIN_BASE, 'fin');
      eyesClosedGrid.fillBox(-6, 11, 7, -2, 11, 7, SKIN_LIGHT, 'fin');
      eyesClosedGrid.fillBox(-5, 8, 7, -2, 8, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(-6, 9, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(-5, 10, 7, SILVER_BRIGHT, 'brass');
      eyesClosedGrid.set(-4, 9, 7, SILVER_BRIGHT, 'brass');
      eyesClosedGrid.set(-3, 8, 7, MOON_CYAN, 'emissive');
      eyesClosedGrid.set(-2, 7, 7, SILVER_BRIGHT, 'brass');
      eyesClosedGrid.set(-2, 12, 7, HAIR_DEEP, 'scale');
      eyesClosedGrid.set(-3, 12, 7, HAIR_MID, 'scale');
      eyesClosedGrid.set(-4, 12, 7, HAIR_MID, 'scale');
      eyesClosedGrid.set(-5, 12, 7, HAIR_DEEP, 'scale');

      return { headGrid, eyesOpenGrid, eyesClosedGrid };
    },

    buildLeftArm: () => {
      const segs = buildArticulatedSplineArm({
        side: 1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        cuffColor: SILVER_BRIGHT,
        cuffFinish: 'brass',
        cuffZRange: [4.0, 6.2],
        upperPts: [
          { x: 0, y: 0, z: 0, rx: 2.35, ry: 2.35, rz: 2.35 },
          { x: 1.5, y: -5.2, z: 0.6, rx: 2.05, ry: 2.0, rz: 2.05 },
          { x: 1.9, y: -9.0, z: 1.9, rx: 1.75, ry: 1.75, rz: 1.75 },
        ],
        forearmPts: [
          { x: 1.9, y: -9.0, z: 1.9, rx: 1.75, ry: 1.75, rz: 1.75 },
          { x: 1.6, y: -11.0, z: 4.8, rx: 1.7, ry: 1.7, rz: 1.7 },
          { x: 1.3, y: -11.4, z: 7.4, rx: 1.45, ry: 1.4, rz: 1.45 },
        ],
      });
      segs.handGrid.fillBox(-1.3, -0.6, -0.4, 0.7, 0.4, 1.6, SKIN_BASE, 'fin');
      segs.handGrid.set(-0.3, 0.4, 2.6, SKIN_LIGHT, 'fin');
      return segs;
    },

    buildRightArm: () => {
      const segs = buildArticulatedSplineArm({
        side: -1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        cuffColor: SILVER_BRIGHT,
        cuffFinish: 'brass',
        cuffYRange: [-12.5, -10.5],
        upperPts: [
          { x: 0, y: 0, z: 0, rx: 2.35, ry: 2.35, rz: 2.35 },
          { x: -2.0, y: -5.5, z: 0.6, rx: 2.05, ry: 2.0, rz: 2.05 },
          { x: -3.4, y: -9.5, z: 2.1, rx: 1.75, ry: 1.75, rz: 1.75 },
        ],
        forearmPts: [
          { x: -3.4, y: -9.5, z: 2.1, rx: 1.75, ry: 1.75, rz: 1.75 },
          { x: -4.6, y: -12.0, z: 4.8, rx: 1.7, ry: 1.7, rz: 1.7 },
          { x: -5.4, y: -12.8, z: 7.0, rx: 1.45, ry: 1.45, rz: 1.45 },
        ],
      });
      // Shift hand fist & Crescent Moon Scepter by (-rightArmMetrics.handOrigin)
      const [hx, hy, hz] = rightArmMetrics.handOrigin;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;
      segs.handGrid.fillBox(-6.5 + sx, -14 + sy, 6 + sz, -4.4 + sx, -12 + sy, 8 + sz, SKIN_BASE, 'fin');
      segs.handGrid.set(-4.3 + sx, -12 + sy, 8 + sz, SKIN_LIGHT, 'fin');
      segs.handGrid.set(-5.6 + sx, -13 + sy, 9 + sz, SKIN_LIGHT, 'fin');

      const scepterBot = { x: -2.2 + sx, y: -45.0 + sy, z: 5.2 + sz };
      const scepterTop = { x: -8.46 + sx, y: 18.0 + sy, z: 8.72 + sz };
      segs.handGrid.fillTaperedSegment(
        scepterBot.x,
        scepterBot.y,
        scepterBot.z,
        scepterTop.x,
        scepterTop.y,
        scepterTop.z,
        0.92,
        0.92,
        0.92,
        0.9,
        0.9,
        0.9,
        (_x, y, z, u) => {
          const oy = y - sy;
          const oz = z - sz;
          if (u < 0.06 || u > 0.93) return SILVER_BRIGHT;
          if (Math.abs(u - 0.22) < 0.016 || Math.abs(u - 0.78) < 0.016) return STAR_GOLD;
          if (u >= 0.46 && u <= 0.57) {
            return Math.round(oy) % 3 === 0 ? STAR_GOLD : GOWN_SILK;
          }
          return oz > 7.2 ? GOWN_ROYAL : GOWN_MID;
        },
        (_x, y, _z, u) => {
          const oy = y - sy;
          if (u < 0.06 || u > 0.93) return 'brass';
          if (Math.abs(u - 0.22) < 0.016 || Math.abs(u - 0.78) < 0.016) return 'brass';
          if (u >= 0.46 && u <= 0.57 && Math.round(oy) % 3 === 0) return 'brass';
          return 'scale';
        },
        0.4
      );
      segs.handGrid.fillEllipsoid(-2.15 + sx, -45.5 + sy, 5.17 + sz, 1.3, 1.0, 1.3, SILVER_BRIGHT, 'brass');
      segs.handGrid.fillTaperedSegment(
        -2.15 + sx,
        -45.5 + sy,
        5.17 + sz,
        -1.72 + sx,
        -49.8 + sy,
        4.93 + sz,
        1.0,
        1.0,
        1.0,
        0.45,
        0.6,
        0.45,
        (_x, y) => (y - sy < -47.5 ? MOON_CYAN : SILVER),
        (_x, y) => (y - sy < -47.5 ? 'emissive' : 'brass'),
        0.4
      );
      const cx = -9.28 + sx;
      const cy = 26.2 + sy;
      const cz = 9.18 + sz;
      segs.handGrid.fillTaperedSegment(
        scepterTop.x,
        scepterTop.y,
        scepterTop.z,
        cx,
        cy - 5.2,
        cz,
        1.25,
        1.1,
        1.2,
        1.6,
        1.15,
        1.25,
        (_x, y) => (y - sy > 19.5 ? STAR_GOLD : SILVER_BRIGHT),
        'brass',
        0.4
      );
      for (const wingSide of [-1, 1] as const) {
        segs.handGrid.fillTaperedSegment(
          cx + wingSide * 1.1,
          19.6 + sy,
          cz,
          cx + wingSide * 2.6,
          21.0 + sy,
          cz,
          0.8,
          0.7,
          0.8,
          0.45,
          0.55,
          0.55,
          STAR_GOLD,
          'brass',
          0.4
        );
      }
      segs.handGrid.fillSpline(
        [
          { x: cx - 3.9, y: cy + 5.4, z: cz, rx: 0.55, ry: 0.6, rz: 0.55 },
          { x: cx - 5.0, y: cy + 1.4, z: cz, rx: 0.85, ry: 0.9, rz: 0.8 },
          { x: cx - 4.1, y: cy - 3.0, z: cz, rx: 1.2, ry: 1.2, rz: 1.0 },
          { x: cx, y: cy - 5.2, z: cz, rx: 1.4, ry: 1.4, rz: 1.1 },
          { x: cx + 4.1, y: cy - 3.0, z: cz, rx: 1.2, ry: 1.2, rz: 1.0 },
          { x: cx + 5.0, y: cy + 1.4, z: cz, rx: 0.85, ry: 0.9, rz: 0.8 },
          { x: cx + 3.9, y: cy + 5.4, z: cz, rx: 0.55, ry: 0.6, rz: 0.55 },
        ],
        (_x, y) => (y > cy + 2.6 ? STAR_GOLD : y > cy - 2.0 ? SILVER_BRIGHT : SILVER),
        'brass',
        12
      );
      segs.handGrid.fillTaperedSegment(cx, cy - 4.2, cz, cx, cy - 1.4, cz, 0.55, 0.55, 0.55, 0.45, 0.45, 0.45, STAR_GOLD, 'brass', 0.4);
      segs.handGrid.fillEllipsoid(cx, cy + 0.4, cz, 1.8, 1.8, 1.8, MOON_CYAN, 'emissive');
      segs.handGrid.fillEllipsoid(cx, cy + 0.7, cz + 0.8, 0.95, 0.95, 0.95, MOON_CORE, 'emissive');
      return segs;
    },

    attachExtras: ({ U, hipPivot, waistPivot, torsoChain, leftHandPivot, attachSlot, relOffset }) => {
      const haloOff = relOffset('backProp', 'waist', U);
      const haloGroup = waistPivot.clone(false);
      haloGroup.name = 'haloGroup';
      haloGroup.clear();
      haloGroup.position.set(haloOff[0], 31.0 * U + haloOff[1], -8.5 * U + haloOff[2]);
      attachSlot(
        haloGroup,
        () => {
          const haloGrid = new VoxelSculptGrid();
          for (let a = 0; a < 144; a++) {
            const rad = (a / 144) * Math.PI * 2;
            for (const radius of [13.6, 14.3]) {
              const hx = Math.round(Math.cos(rad) * radius);
              const hy = Math.round(Math.sin(rad) * radius);
              const isStarPoint = a % 18 === 0;
              haloGrid.set(hx, hy, 0, isStarPoint ? STAR_GOLD : SILVER_BRIGHT, 'brass');
              haloGrid.set(hx, hy, 1, SILVER_SHADE, 'brass');
            }
            if (a % 18 === 0) {
              for (const sr of [15.0, 15.8]) {
                haloGrid.set(
                  Math.round(Math.cos(rad) * sr),
                  Math.round(Math.sin(rad) * sr),
                  0,
                  sr > 15.2 ? MOON_CYAN : STAR_GOLD,
                  sr > 15.2 ? 'emissive' : 'brass'
                );
              }
            }
          }
          return haloGrid;
        },
        true
      );
      waistPivot.add(haloGroup);

      // Inner counter-spinning 8-ray starlight constellation seal cleanly behind haloGroup (-2.2*U Z clearance)
      const innerHaloRing = haloGroup.clone(false);
      innerHaloRing.name = 'innerHaloRing';
      innerHaloRing.position.set(haloOff[0], 31.0 * U + haloOff[1], -10.7 * U + haloOff[2]);
      attachSlot(
        innerHaloRing,
        () =>
          buildStarburstCrestGrid({
            innerRadius: 7.4,
            longRayLength: 4.0,
            shortRayLength: 2.1,
            rayCount: 8,
            colorHub: STAR_GOLD,
            colorRay: SILVER_BRIGHT,
            colorTip: MOON_CYAN,
            hubFinish: 'brass',
            rayFinish: 'emissive',
            plane: 'xy',
          }),
        false
      );
      waistPivot.add(innerHaloRing);

      const orbOff = relOffset('leftProp', 'leftHand', U);
      const moonOrb = leftHandPivot.clone(false);
      moonOrb.name = 'moonOrb';
      moonOrb.clear();
      moonOrb.position.set(4.0 * U + orbOff[0], 7.4 * U + orbOff[1], 7.4 * U + orbOff[2]);

      // Faceted Moonstone Crystal Spire cradled inside a 4-petal silver-cyan Lunar Lotus
      const moonCore = moonOrb.clone(false);
      moonCore.name = 'moonCore';
      moonCore.position.set(0, 0, 0);
      attachSlot(
        moonCore,
        () => {
          const crystal = buildCrystalPrismGrid({
            radius: 2.0,
            halfHeight: 4.5,
            colorCore: MOON_CORE,
            colorFacet: MOON_CYAN,
            colorTip: STAR_GOLD,
            finish: 'emissive',
          });
          const lotus = buildBloomingLotusGrid({
            radius: 4.1,
            height: 4.0,
            petalCount: 4,
            colorCore: MOON_CORE,
            colorPetalBase: SILVER_BRIGHT,
            colorPetalTip: MOON_CYAN,
            petalFinish: 'brass',
            innerRingOnly: true,
          });
          lotus.forEachCell((ix, iy, iz, cell) => {
            crystal.set(ix, iy - 2, iz, cell.color, cell.finish);
          });
          return crystal;
        },
        true
      );
      moonOrb.add(moonCore);

      // Twin sculpted counter-tilted Crescent Moon Blades framing the lunar lotus crystal
      const moonRing = moonOrb.clone(false);
      moonRing.name = 'moonRing';
      moonRing.position.set(0.011 * U, 0.017 * U, 0.019 * U);
      moonRing.rotation.set(0.28, 0, 0.22);
      attachSlot(
        moonRing,
        () =>
          buildCrescentRelicGrid({
            radius: 6.4,
            arcCount: 2,
            spanRad: Math.PI * 0.72,
            thickness: 0.9,
            colorMain: SILVER_BRIGHT,
            colorTip: MOON_CYAN,
            finishMain: 'brass',
            finishTip: 'emissive',
            vertical: false,
          }),
        true
      );
      moonOrb.add(moonRing);

      const moonStarlets: Array<{ node: typeof moonOrb; phaseOffset: number }> = [];
      for (let i = 0; i < 3; i++) {
        const starlet = moonOrb.clone(false);
        starlet.name = `moonStarlet_${i}`;
        starlet.position.set(Math.cos(i * 2.1) * 8.8 * U, 0, Math.sin(i * 2.1) * 8.8 * U);
        attachSlot(
          starlet,
          () => buildStarletDiamondGrid(MOON_CORE, i % 2 === 0 ? STAR_GOLD : MOON_CYAN),
          false
        );
        moonOrb.add(starlet);
        moonStarlets.push({ node: starlet, phaseOffset: i * ((Math.PI * 2) / 3) });
      }
      leftHandPivot.add(moonOrb);

      // Coupled 2-segment starlight cloak mounted on upper back
      const capeUpOff = relOffset('chestClothUpper', 'waist', U);
      const capeUpperPivot = waistPivot.clone(false);
      capeUpperPivot.name = 'capeUpperPivot';
      capeUpperPivot.clear();
      capeUpperPivot.position.set(capeUpOff[0], 17.0 * U + capeUpOff[1], -4.2 * U + capeUpOff[2]);
      attachSlot(
        capeUpperPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -24; ly <= 0; ly++) {
            const gy = 17 + ly;
            const t = (gy + 32) / 49;
            const halfW = Math.round(10.8 - t * 4.5);
            const baseZ = -(1 - t) * 4.2;
            for (let x = -halfW; x <= halfW; x++) {
              const ripple = Math.round(Math.sin(x * 0.62 + t * 2.0) * (1.2 - t * 0.7));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1;
              const isStar = !isEdge && gy < 12 && Math.abs(x * 7 + gy * 13) % 29 === 0;
              g.set(
                x,
                ly,
                lz,
                isStar ? (gy % 2 === 0 ? MOON_CYAN : STAR_GOLD) : isEdge ? SILVER : lerpHex(GOWN_ABYSS, GOWN_MID, t * 0.7),
                isStar ? 'emissive' : isEdge ? 'brass' : 'scale'
              );
              g.set(x, ly, lz + 1, isEdge ? SILVER_SHADE : GOWN_ABYSS, isEdge ? 'brass' : 'scale');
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
      capeLowerPivot.position.set(capeLowOff[0], -24.0 * U + capeLowOff[1], -2.1 * U + capeLowOff[2]);
      attachSlot(
        capeLowerPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -25; ly <= 0; ly++) {
            const gy = -7 + ly;
            const t = (gy + 32) / 49;
            const halfW = Math.round(10.8 - t * 4.5);
            const baseZ = -(1 - t) * 4.2 + 2.1;
            for (let x = -halfW; x <= halfW; x++) {
              const ripple = Math.round(Math.sin(x * 0.62 + t * 2.0) * (1.2 - t * 0.7));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1 || gy <= -30;
              const isStar = !isEdge && gy > -28 && Math.abs(x * 7 + gy * 13) % 29 === 0;
              g.set(
                x,
                ly,
                lz,
                isStar ? (gy % 2 === 0 ? MOON_CYAN : STAR_GOLD) : isEdge ? SILVER : lerpHex(GOWN_ABYSS, GOWN_MID, t * 0.7),
                isStar ? 'emissive' : isEdge ? 'brass' : 'scale'
              );
              g.set(x, ly, lz + 1, isEdge ? SILVER_SHADE : GOWN_ABYSS, isEdge ? 'brass' : 'scale');
            }
          }
          return g;
        },
        true
      );
      capeUpperPivot.add(capeLowerPivot);

      // Twin wing sleeve silk drapes
      const buildSleeveDrape = (side: 1 | -1) => {
        const g = new VoxelSculptGrid();
        g.fillSpline(
          [
            { x: 0, y: 0, z: 0, rx: 1.1, ry: 0.8, rz: 0.9 },
            { x: side * 4.6, y: -4.0, z: -2.2, rx: 1.3, ry: 0.8, rz: 0.9 },
            { x: side * 6.2, y: -13.0, z: -3.6, rx: 1.1, ry: 0.8, rz: 0.8 },
            { x: side * 3.8, y: -24.0, z: -4.4, rx: 1.0, ry: 0.7, rz: 0.7 },
            { x: side * 5.2, y: -35.0, z: -5.2, rx: 0.8, ry: 0.7, rz: 0.6 },
          ],
          (_x, ly) => (ly < -31 ? MOON_CYAN : lerpHex(GOWN_SILK, SILVER_BRIGHT, 0.35)),
          (_x, ly) => (ly < -31 ? 'emissive' : 'fin'),
          10
        );
        return g;
      };
      const leftDrapeOff = relOffset('leftSleeveDrape', 'waist', U);
      const leftSleeveDrapePivot = waistPivot.clone(false);
      leftSleeveDrapePivot.name = 'leftSleeveDrapePivot';
      leftSleeveDrapePivot.clear();
      leftSleeveDrapePivot.position.set(8.0 * U + leftDrapeOff[0], 17.0 * U + leftDrapeOff[1], -2.0 * U + leftDrapeOff[2]);
      attachSlot(leftSleeveDrapePivot, () => buildSleeveDrape(1), true);
      waistPivot.add(leftSleeveDrapePivot);

      const rightDrapeOff = relOffset('rightSleeveDrape', 'waist', U);
      const rightSleeveDrapePivot = waistPivot.clone(false);
      rightSleeveDrapePivot.name = 'rightSleeveDrapePivot';
      rightSleeveDrapePivot.clear();
      rightSleeveDrapePivot.position.set(-8.0 * U + rightDrapeOff[0], 17.0 * U + rightDrapeOff[1], -2.0 * U + rightDrapeOff[2]);
      attachSlot(rightSleeveDrapePivot, () => buildSleeveDrape(-1), true);
      waistPivot.add(rightSleeveDrapePivot);

      // Hip silver silk sashes
      const buildHipSash = (side: 1 | -1) => {
        const g = new VoxelSculptGrid();
        g.fillSpline(
          [
            { x: 0, y: 0, z: 0, rx: 1.2, ry: 0.9, rz: 1.6 },
            { x: side * 1.4, y: -8, z: 0.6, rx: 1.0, ry: 0.9, rz: 1.8 },
            { x: side * 2.1, y: -16, z: 0.2, rx: 0.85, ry: 0.8, rz: 1.4 },
          ],
          (_x, ly) => (ly < -13 ? SILVER_BRIGHT : GOWN_SILK),
          (_x, ly) => (ly < -13 ? 'brass' : 'fin'),
          7
        );
        g.set(side * 2, -17, 0, MOON_CYAN, 'emissive');
        return g;
      };
      const leftSashOff = relOffset('pelvisClothLeft', 'hip', U);
      const leftSashPivot = hipPivot.clone(false);
      leftSashPivot.name = 'leftSashPivot';
      leftSashPivot.clear();
      leftSashPivot.position.set(7.2 * U + leftSashOff[0], 2.0 * U + leftSashOff[1], 1.2 * U + leftSashOff[2]);
      attachSlot(leftSashPivot, () => buildHipSash(1), true);
      hipPivot.add(leftSashPivot);

      const rightSashOff = relOffset('pelvisClothRight', 'hip', U);
      const rightSashPivot = hipPivot.clone(false);
      rightSashPivot.name = 'rightSashPivot';
      rightSashPivot.clear();
      rightSashPivot.position.set(-7.2 * U + rightSashOff[0], 2.0 * U + rightSashOff[1], 1.2 * U + rightSashOff[2]);
      attachSlot(rightSashPivot, () => buildHipSash(-1), true);
      hipPivot.add(rightSashPivot);

      const capeCloth = createCloth2SegmentState();
      const drapeLeftSpring = createSpring2DState();
      const drapeRightSpring = createSpring2DState();
      const sashLeftSpring = createSpring2DState();
      const sashRightSpring = createSpring2DState();
      const windSample = { windX: 0, windZ: 0, gust: 0 };
      const tiltSample = { x: 0, z: 0 };
      const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
      const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;

      return {
        onAnimate: (dt, elapsed, motion) => {
          const strikeBoost = motion?.attackStrike ?? 0;
          const defeatDrop = motion?.defeatDrop ?? 0;
          const windBack = motion?.windBackBoost ?? 0;

          haloGroup.rotation.z = -elapsed * 0.35 * (1 - defeatDrop * 0.75);
          innerHaloRing.rotation.z = elapsed * (0.72 + strikeBoost * 1.4) * (1 - defeatDrop * 0.75);

          moonOrb.position.y = (7.4 + Math.sin(elapsed * 2.8) * 0.7) * U + orbOff[1];
          moonCore.rotation.y = elapsed * 0.75;
          const corePulse = (1 + Math.sin(elapsed * 2.6) * 0.045 + strikeBoost * 0.2) * (1 - defeatDrop * 0.35);
          moonCore.scale.setScalar(corePulse);

          moonRing.rotation.y = -elapsed * (1.45 + strikeBoost * 2.0);
          moonRing.rotation.z = 0.22 + Math.sin(elapsed * 1.6) * 0.18;
          moonRing.rotation.x = 0.28 + Math.cos(elapsed * 1.25) * 0.14;

          for (let i = 0; i < moonStarlets.length; i++) {
            const st = moonStarlets[i];
            const ang = st.phaseOffset + elapsed * 1.6;
            const rad = 11.2 * U;
            st.node.position.set(
              Math.cos(ang) * rad,
              Math.sin(elapsed * 2.3 + st.phaseOffset) * 2.8 * U,
              Math.sin(ang) * rad
            );
            st.node.rotation.y = -ang;
            st.node.scale.setScalar((0.8 + Math.sin(elapsed * 4.2 + i) * 0.25 + strikeBoost * 0.3) * (1 - defeatDrop * 0.65));
          }

          sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 1.3, windSample);
          sampleParentTiltForHinge(torsoChain, clothPreset.gravityWeight, tiltSample);
          stepCoupledCloth2Segment(
            capeCloth,
            dt,
            0.045 + windBack * 1.25 + Math.max(0, tiltSample.x),
            tiltSample.z,
            0,
            0,
            windSample.windZ * 0.85,
            Math.max(0, windSample.windX * 0.72) + windBack * 1.75,
            elapsed,
            1.3,
            clothPreset,
            plumePreset
          );
          capeUpperPivot.rotation.set(capeCloth.upper.angleX, 0, capeCloth.upper.angleZ);
          capeLowerPivot.rotation.set(capeCloth.lower.angleX, 0, capeCloth.lower.angleZ);

          stepSpring2D(
            drapeLeftSpring,
            dt,
            0.03 + windBack * 0.9 + windSample.windX * 0.09 * clothPreset.windScale,
            tiltSample.z + windSample.windZ * 0.08 * clothPreset.windScale + Math.sin(elapsed * 2.1) * 0.03,
            0,
            0,
            clothPreset
          );
          stepSpring2D(
            drapeRightSpring,
            dt,
            0.03 + windBack * 0.9 + windSample.windX * 0.09 * clothPreset.windScale,
            tiltSample.z + windSample.windZ * 0.08 * clothPreset.windScale - Math.sin(elapsed * 2.1 + 0.5) * 0.03,
            0,
            0,
            clothPreset
          );
          leftSleeveDrapePivot.rotation.set(drapeLeftSpring.angleX, 0, drapeLeftSpring.angleZ);
          rightSleeveDrapePivot.rotation.set(drapeRightSpring.angleX, 0, drapeRightSpring.angleZ);

          sampleParentTiltForHinge([hipPivot], clothPreset.gravityWeight, tiltSample);
          stepSpring2D(
            sashLeftSpring,
            dt,
            tiltSample.x + windSample.windX * 0.08 + windBack * 0.5,
            tiltSample.z + windSample.windZ * 0.07,
            0,
            0,
            clothPreset
          );
          stepSpring2D(
            sashRightSpring,
            dt,
            tiltSample.x + windSample.windX * 0.08 + windBack * 0.5,
            tiltSample.z + windSample.windZ * 0.07,
            0,
            0,
            clothPreset
          );
          leftSashPivot.rotation.set(sashLeftSpring.angleX, 0, sashLeftSpring.angleZ);
          rightSashPivot.rotation.set(sashRightSpring.angleX, 0, sashRightSpring.angleZ);
        },
      };
    },
  });
}
