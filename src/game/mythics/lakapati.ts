import { type MythicHeroVisual } from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';
import { buildMagicaHeadAndEyes } from './humanoidSculpt';
import {
  buildArticulatedDeityLeg,
  buildArticulatedSplineArm,
  buildHumanoidMythicHero,
  buildMythicNeckGrid,
} from './humanoidRig';
import { buildBloomingLotusGrid, buildWingedWispGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  createSpring2DState,
  sampleParentTiltForHinge,
  sampleSettlementWind,
  stepSpring2D,
} from '../secondarySpring';

/**
 * High-resolution MagicaVoxel-style Lakapati (Deity of Harvest & Plenty).
 * Built on U = 0.135 micro-voxel grid (~104 voxels = 14.04u, 4x arena scale) with a
 * full 18-bone biomechanical articulated skeleton, stationary rice-terrace plinth,
 * inner articulated sandal-clad legs inside woven T'nalak malong, dark burnished
 * terracotta Banga jar, cohesive golden sunburst harvest crown fan, and lush Palay sheaf.
 */
export function createMythicHeroLakapati(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const SKIN_BASE = 0xcc936b;
  const SKIN_LIGHT = 0xe0aa84;
  const SKIN_SHADE = 0xad744f;
  const SKIN_BLUSH = 0xd68474;
  const LIP_ROSE = 0xb55c54;
  const LIP_HIGH = 0xd47a72;

  const HAIR_DEEP = 0x1e130c;
  const HAIR_MID = 0x362115;
  const HAIR_HIGH = 0x573723;

  const EARTH_DARK = 0x3b281c;
  const JAR_DEEP = 0x5c2614;
  const JAR_MID = 0x7d361d;
  const TERRACOTTA = 0x9e4b2b;
  const TERRACOTTA_LIGHT = 0xc96b3d;
  const JADE_DARK = 0x1c4a30;
  const JADE_MID = 0x2f784c;
  const JADE_SILK = 0x55b063;
  const PALAY_GOLD = 0xe6be53;
  const PALAY_BRIGHT = 0xffe48a;
  const SAMPAGUITA = 0xf5f5eb;
  const SEED_GLOW = 0x8ef56e;

  const IRIS_DEEP = 0x257837;
  const IRIS_BRIGHT = 0x62e06e;

  const stanceWidth = 3.5;
  const hipX = stanceWidth * 0.88;
  const kneeX = stanceWidth;

  const leftArmMetrics = {
    elbow: [2.2, -10.5, 4.0] as [number, number, number],
    wristFromElbow: [-2.0, -1.3, 3.4] as [number, number, number],
    handOrigin: [0.2, -11.8, 7.4] as [number, number, number],
  };
  const rightArmMetrics = {
    elbow: [-1.8, -9.0, 6.2] as [number, number, number],
    wristFromElbow: [0.6, 1.5, 4.0] as [number, number, number],
    handOrigin: [-1.2, -7.5, 10.2] as [number, number, number],
  };

  return buildHumanoidMythicHero({
    id: 'lakapati',
    config: {
      id: 'lakapati',
      name: 'Lakapati',
      title: 'Deity of Harvest & Plenty',
      podiumCenter,
      castShadow,
      emissiveHex: 0x7df065,
      emissiveIntensity: 1.35,
      shadowRadius: 4.9,
      inspectCenterY: 7.2,
      inspectDefaultDistance: 22.5,
      inspectMinDistance: 7.5,
      inspectMaxDistance: 44.0,
    },
    stanceWidth,
    neckYInTorso: 17.5,
    headYInNeck: 4.0,
    leftShoulderPosInTorso: [8.4, 15.5, 0],
    rightShoulderPosInTorso: [-8.4, 15.5, 0],
    leftElbowPosInArm: leftArmMetrics.elbow,
    leftWristFromElbow: leftArmMetrics.wristFromElbow,
    rightElbowPosInArm: rightArmMetrics.elbow,
    rightWristFromElbow: rightArmMetrics.wristFromElbow,
    emissiveBaseIntensity: 1.28,
    emissivePulseAmp: 0.2,
    emissivePulseSpeed: 2.6,
    locomotionMode: 'malong',
    attackStyle: 'sheafCast',
    beatPeaks: [0.48],

    buildPelvis: () => {
      const grid = new VoxelSculptGrid();
      const hipY = 40;
      // Solid inner hip plug so malong skirt + waist form one unbroken pelvis segment
      grid.fillBox(-6, -2, -4, 6, 5, 4, JADE_DARK, 'scale');

      for (let gy = 3; gy <= 44; gy++) {
        const y = gy - hipY;
        const t = (gy - 3) / 41;
        const rx = 9.8 - Math.pow(t, 1.1) * 2.5 + Math.sin(t * Math.PI) * 1.8;
        const rz = 7.7 - Math.pow(t, 1.1) * 2.2 + Math.sin(t * Math.PI) * 1.4;
        for (let x = -12; x <= 12; x++) {
          for (let z = -10; z <= 10; z++) {
            const d2 = (x / rx) ** 2 + (z / rz) ** 2;
            const innerR = gy >= 42 ? 0 : 0.72;
            if (d2 <= 1.0 && d2 >= innerR) {
              const isHem = gy <= 5 || gy >= 42;
              const isRim = d2 >= 0.72;
              const zig = Math.abs(((x + gy) % 6) - 3) <= 1 && gy >= 10 && gy <= 36 && gy % 8 < 4;
              const isWrapOverlap = z > 3 && x >= 1 && x <= 3;
              let col = lerpHex(JADE_DARK, JADE_MID, t * 0.65);
              let fin: 'scale' | 'brass' | 'fin' | 'emissive' = 'scale';
              if (isHem && isRim) {
                col = PALAY_GOLD;
                fin = 'brass';
              } else if (isHem) {
                col = JADE_DARK;
                fin = 'scale';
              } else if (isWrapOverlap) {
                col = TERRACOTTA_LIGHT;
                fin = 'fin';
              } else if (zig) {
                col = gy % 16 < 8 ? TERRACOTTA : PALAY_BRIGHT;
                fin = gy % 16 < 8 ? 'fin' : 'brass';
              }
              grid.set(x, y, z, col, fin);
            }
          }
        }
      }
      return grid;
    },

    buildLeftLeg: () =>
      buildArticulatedDeityLeg({
        side: 1,
        hipX,
        kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: EARTH_DARK,
        strapColor: PALAY_GOLD,
        muscleScale: 1.15,
        sandalOnlyFoot: true,
      }),

    buildRightLeg: () =>
      buildArticulatedDeityLeg({
        side: -1,
        hipX: -hipX,
        kneeX: -kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        soleColor: EARTH_DARK,
        strapColor: PALAY_GOLD,
        muscleScale: 1.15,
        sandalOnlyFoot: true,
      }),

    buildTorso: () => {
      const torsoGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 18; y++) {
        const t = y / 19;
        const rx = y <= 14 ? 6.8 + (y / 14) * 1.4 : 8.2 - ((y - 14) / 5) * 1.6;
        const rz = 4.7 + Math.sin(t * Math.PI * 0.8) * 0.7 - (y > 14 ? (y - 14) * 0.25 : 0);
        for (let x = -9; x <= 9; x++) {
          for (let z = -6; z <= 6; z++) {
            let extraFrontZ = 0;
            if (y >= 8 && y <= 14 && z > 0) {
              const bustY = 1 - Math.abs(y - 11) / 3.2;
              const bustX = Math.max(0, 1 - Math.abs(Math.abs(x) - 2.6) / 2.8);
              extraFrontZ = Math.max(0, bustY) * bustX * 1.15;
            }
            const effRz = z > 0 ? rz + extraFrontZ : rz;
            if ((x / rx) ** 2 + (z / effRz) ** 2 <= 1.0) {
              const onSablay = Math.abs(x * 0.85 - (y - 9) * 0.85) < 2.8 && y <= 17;
              const isTunic = y <= 14;
              if (onSablay) {
                torsoGrid.set(x, y, z, Math.abs(x - y) % 4 === 0 ? PALAY_BRIGHT : TERRACOTTA_LIGHT, 'fin');
              } else if (isTunic) {
                torsoGrid.set(x, y, z, z > 2 ? JADE_SILK : JADE_MID, 'fin');
              } else {
                torsoGrid.set(x, y, z, z > 1 ? SKIN_LIGHT : SKIN_BASE, 'fin');
              }
            }
          }
        }
      }
      for (let i = -5; i <= 5; i++) {
        const ny = 17 - Math.round((1 - (i / 5) ** 2) * 3.0);
        const nz = Math.round(4.6 - (i / 5) ** 2 * 1.6);
        torsoGrid.set(i, ny, nz, Math.abs(i) % 2 === 0 ? SAMPAGUITA : SEED_GLOW, Math.abs(i) % 2 === 0 ? 'fin' : 'emissive');
      }
      for (const side of [-1, 1] as const) {
        torsoGrid.fillEllipsoid(side * 7.8, 16.5, 0, 2.5, 1.6, 2.6, JADE_SILK, 'scale');
        torsoGrid.set(side * 8, 17, 2, SAMPAGUITA, 'fin');
      }
      return torsoGrid;
    },

    buildNeck: () => buildMythicNeckGrid(SKIN_BASE, SKIN_LIGHT, false),

    buildHeadPack: () => {
      const headGrid = new VoxelSculptGrid();
      const { eyesOpenGrid, eyesClosedGrid } = buildMagicaHeadAndEyes(headGrid, {
        archetype: 'softRound',
        hairStyle: 'harvestCenterPart',
        hatFit: 'none',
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
        facePaintColor: SAMPAGUITA,
        facePaintFinish: 'fin',
      });
      headGrid.fillBox(-8, 8, 2, -8, 14, 5, HAIR_DEEP, 'scale');
      headGrid.fillBox(8, 8, 2, 8, 14, 5, HAIR_DEEP, 'scale');
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 7.8, y: 12, z: 2.5, rx: 1.6, ry: 1.4, rz: 1.6 },
            { x: side * 7.6, y: 5, z: 3.8, rx: 1.7, ry: 1.4, rz: 1.6 },
            { x: side * 6.5, y: -3, z: 4.8, rx: 1.6, ry: 1.4, rz: 1.6 },
            { x: side * 5.6, y: -9, z: 5.0, rx: 1.1, ry: 1.0, rz: 1.1 },
          ],
          (_x, y) => (Math.abs(Math.round(y)) % 4 === 0 ? SAMPAGUITA : HAIR_MID),
          (_x, y) => (Math.abs(Math.round(y)) % 4 === 0 ? 'fin' : 'scale'),
          9
        );
      }
      headGrid.fillEllipsoid(0, 21.5, -1.5, 5.4, 4.3, 5.2, HAIR_MID, 'scale');
      headGrid.fillEllipsoid(0, 24.5, -1.5, 3.8, 2.6, 3.8, HAIR_HIGH, 'scale');
      for (let a = 0; a < 18; a++) {
        const rad = (a / 18) * Math.PI * 2;
        headGrid.set(
          Math.round(Math.cos(rad) * 5.6),
          20,
          Math.round(-1.5 + Math.sin(rad) * 5.4),
          a % 2 === 0 ? SAMPAGUITA : PALAY_BRIGHT,
          a % 2 === 0 ? 'fin' : 'brass'
        );
      }
      for (let x = -8; x <= 8; x++) {
        const archH = Math.round(35 - x * x * 0.14);
        const scalloped = Math.abs(x) % 3 === 0 ? 3 : 0;
        const topY = Math.min(38, archH + scalloped);
        for (let y = 21; y <= topY; y++) {
          for (let z = -1; z <= 0; z++) {
            const isRim = y >= topY - 1;
            const isEmeraldInlay = y === 26 && Math.abs(x) % 4 === 0;
            headGrid.set(
              x,
              y,
              z,
              isEmeraldInlay ? SEED_GLOW : isRim ? PALAY_BRIGHT : PALAY_GOLD,
              isEmeraldInlay ? 'emissive' : 'brass'
            );
          }
        }
      }
      return { headGrid, eyesOpenGrid, eyesClosedGrid };
    },

    buildLeftArm: () => {
      const segs = buildArticulatedSplineArm({
        side: 1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        cuffColor: PALAY_GOLD,
        cuffFinish: 'brass',
        cuffZRange: [4.21, 99],
        cuffYRange: [-99, -9.01],
        upperPts: [
          { x: 0, y: 0, z: 0, rx: 2.35, ry: 2.35, rz: 2.35 },
          { x: 2.0, y: -5.5, z: 1.2, rx: 2.0, ry: 2.0, rz: 2.0 },
          { x: 2.2, y: -10.5, z: 4.0, rx: 1.75, ry: 1.75, rz: 1.75 },
        ],
        forearmPts: [
          { x: 2.2, y: -10.5, z: 4.0, rx: 1.75, ry: 1.75, rz: 1.75 },
          { x: 0.2, y: -11.8, z: 7.4, rx: 1.5, ry: 1.5, rz: 1.5 },
        ],
      });
      // Shift Terracotta Banga Jar into left hand space (-handOrigin)
      const [hx, hy, hz] = leftArmMetrics.handOrigin;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;
      segs.handGrid.fillEllipsoid(
        3.2 + sx,
        -7.4 + sy,
        10.8 + sz,
        6.8,
        7.4,
        6.8,
        (_x, y) => {
          const oy = y - sy;
          if (oy > -1.7) return PALAY_GOLD;
          if (Math.abs(oy + 7.4) < 1.1) return PALAY_BRIGHT;
          return oy > -6.1 ? JAR_MID : JAR_DEEP;
        },
        (_x, y) => {
          const oy = y - sy;
          return oy > -1.7 || Math.abs(oy + 7.4) < 1.1 ? 'brass' : 'scale';
        }
      );
      segs.handGrid.fillBox(-0.8 + sx, -12.5 + sy, 6.5 + sz, 3.8 + sx, -8.5 + sy, 11.2 + sz, SKIN_BASE, 'fin');
      segs.handGrid.fillEllipsoid(3.2 + sx, 0.3 + sy, 10.8 + sz, 4.6, 2.4, 4.6, SEED_GLOW, 'emissive');
      segs.handGrid.fillEllipsoid(1.1 + sx, 2.6 + sy, 11.6 + sz, 2.2, 2.6, 2.2, JADE_SILK, 'scale');
      segs.handGrid.fillEllipsoid(5.3 + sx, 2.6 + sy, 10.2 + sz, 2.2, 2.6, 2.2, PALAY_BRIGHT, 'brass');
      return segs;
    },

    buildRightArm: () => {
      const segs = buildArticulatedSplineArm({
        side: -1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        cuffColor: PALAY_GOLD,
        cuffFinish: 'brass',
        cuffZRange: [5.5, 8.2],
        upperPts: [
          { x: 0, y: 0, z: 0, rx: 2.35, ry: 2.35, rz: 2.35 },
          { x: -1.6, y: -5.5, z: 1.8, rx: 2.0, ry: 2.0, rz: 2.0 },
          { x: -1.8, y: -9.0, z: 6.2, rx: 1.75, ry: 1.75, rz: 1.75 },
        ],
        forearmPts: [
          { x: -1.8, y: -9.0, z: 6.2, rx: 1.75, ry: 1.75, rz: 1.75 },
          { x: -1.2, y: -7.5, z: 10.2, rx: 1.5, ry: 1.5, rz: 1.5 },
        ],
      });
      // Shift Palay Rice Sheaf into right hand space (-handOrigin)
      const [hx, hy, hz] = rightArmMetrics.handOrigin;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;
      segs.handGrid.fillBox(-2.2 + sx, -9 + sy, 9.8 + sz, 0.2 + sx, -6.8 + sy, 12.2 + sz, SKIN_LIGHT, 'fin');
      segs.handGrid.fillSpline(
        [
          { x: -1.0 + sx, y: -20 + sy, z: 10.4 + sz, rx: 1.85, ry: 2.0, rz: 1.85 },
          { x: -1.0 + sx, y: -13 + sy, z: 10.8 + sz, rx: 2.0, ry: 2.0, rz: 2.0 },
          { x: -1.0 + sx, y: -6 + sy, z: 11.4 + sz, rx: 2.1, ry: 2.1, rz: 2.1 },
          { x: -2.0 + sx, y: 3 + sy, z: 12.8 + sz, rx: 3.4, ry: 3.2, rz: 3.2 },
          { x: -3.2 + sx, y: 12 + sy, z: 15.2 + sz, rx: 2.4, ry: 2.5, rz: 2.4 },
        ],
        (_x, y) => {
          const oy = y - sy;
          return oy > 5 || oy < -17 ? SEED_GLOW : oy > -4 ? PALAY_BRIGHT : JADE_MID;
        },
        (_x, y) => {
          const oy = y - sy;
          return oy > 5 || oy < -17 ? 'emissive' : oy > -4 ? 'brass' : 'scale';
        },
        12
      );
      segs.handGrid.fillSpline(
        [
          { x: -1.2 + sx, y: -4 + sy, z: 11.6 + sz, rx: 1.7, ry: 1.7, rz: 1.7 },
          { x: -5.2 + sx, y: 5 + sy, z: 13.8 + sz, rx: 2.1, ry: 2.0, rz: 2.0 },
          { x: -7.4 + sx, y: 13 + sy, z: 15.6 + sz, rx: 1.4, ry: 1.6, rz: 1.4 },
        ],
        (_x, y) => (y - sy > 8 ? SEED_GLOW : PALAY_BRIGHT),
        (_x, y) => (y - sy > 8 ? 'emissive' : 'brass'),
        8
      );
      return segs;
    },

    attachExtras: ({ U, hipPivot, waistPivot, torsoChain, leftHandPivot, rightHandPivot, attachSlot, relOffset }) => {
      // 1. Banga Jar glowing fertility ring & rising seed-spores above jar mouth
      const [lhx, lhy, lhz] = leftArmMetrics.handOrigin;
      const jarOff = relOffset('leftProp', 'leftHand', U);
      const jarVfx = leftHandPivot.clone(false);
      jarVfx.name = 'bangaSeedVfx';
      jarVfx.clear();
      jarVfx.position.set(
        (5.4 - lhx) * U + jarOff[0],
        (3.8 - lhy) * U + jarOff[1],
        (13.4 - lhz) * U + jarOff[2]
      );

      const jarBlossom = jarVfx.clone(false);
      jarBlossom.name = 'bangaHaloRing';
      jarBlossom.position.set(0, 1.0 * U, 0);
      attachSlot(
        jarBlossom,
        () =>
          buildBloomingLotusGrid({
            radius: 2.7,
            height: 2.3,
            petalCount: 6,
            colorCore: PALAY_BRIGHT,
            colorPetalBase: SEED_GLOW,
            colorPetalTip: 0xd9ffd9,
            petalFinish: 'emissive',
          }),
        false
      );
      jarVfx.add(jarBlossom);

      const jarSpores: Array<{ node: typeof jarVfx; phaseOffset: number; baseAng: number }> = [];
      for (let i = 0; i < 3; i++) {
        const spore = jarVfx.clone(false);
        spore.name = `bangaSpore_${i}`;
        spore.position.set(Math.cos(i * 2.1) * 4.8 * U, (3.6 + i * 0.7) * U, Math.sin(i * 2.1) * 4.8 * U);
        attachSlot(
          spore,
          () =>
            buildWingedWispGrid({
              bodyColor: PALAY_BRIGHT,
              wingColor: i % 2 === 0 ? SEED_GLOW : PALAY_BRIGHT,
              wingTipColor: 0xd9ffd9,
              bodyFinish: 'brass',
              wingspan: 1,
            }),
          false
        );
        jarVfx.add(spore);
        jarSpores.push({ node: spore, phaseOffset: i / 3, baseAng: i * ((Math.PI * 2) / 3) });
      }
      leftHandPivot.add(jarVfx);

      // 2. Palay Rice Sheaf shimmering harvest fireflies (positioned forward/outward clear of head)
      const [rhx, rhy, rhz] = rightArmMetrics.handOrigin;
      const palayOff = relOffset('rightProp', 'rightHand', U);
      const palayVfx = rightHandPivot.clone(false);
      palayVfx.name = 'palayHarvestVfx';
      palayVfx.clear();
      palayVfx.position.set(
        (-4.5 - rhx) * U + palayOff[0],
        (9.2 - rhy) * U + palayOff[1],
        (15.2 - rhz) * U + palayOff[2]
      );

      const harvestMotes: Array<{ node: typeof palayVfx; phaseOffset: number; baseAng: number }> = [];
      for (let i = 0; i < 2; i++) {
        const mote = palayVfx.clone(false);
        mote.name = `palayMote_${i}`;
        mote.position.set(Math.cos(i * Math.PI) * 4.0 * U, 0, Math.sin(i * Math.PI) * 4.0 * U);
        attachSlot(
          mote,
          () =>
            buildWingedWispGrid({
              bodyColor: PALAY_BRIGHT,
              wingColor: i === 0 ? PALAY_BRIGHT : SEED_GLOW,
              wingTipColor: 0xfff4b8,
              bodyFinish: 'brass',
              wingspan: 2,
            }),
          false
        );
        palayVfx.add(mote);
        harvestMotes.push({ node: mote, phaseOffset: i * 0.5, baseAng: i * Math.PI });
      }
      rightHandPivot.add(palayVfx);

      // Flowing T'nalak waist sash on right hip
      const sashOff = relOffset('pelvisClothRight', 'hip', U);
      const hipSashPivot = hipPivot.clone(false);
      hipSashPivot.name = 'hipSashPivot';
      hipSashPivot.clear();
      hipSashPivot.position.set(-6.8 * U + sashOff[0], 2.0 * U + sashOff[1], 2.0 * U + sashOff[2]);
      attachSlot(
        hipSashPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: 0, y: 0, z: 0, rx: 1.5, ry: 1.2, rz: 1.5 },
              { x: -2.0, y: -8, z: 0.6, rx: 1.3, ry: 1.0, rz: 1.2 },
              { x: -2.8, y: -18, z: 0.2, rx: 1.1, ry: 0.9, rz: 1.0 },
            ],
            (_x, ly) => (ly < -15 ? PALAY_BRIGHT : TERRACOTTA_LIGHT),
            (_x, ly) => (ly < -15 ? 'brass' : 'fin'),
            6
          );
          return g;
        },
        true
      );
      hipPivot.add(hipSashPivot);

      // Floating back Sablay shawl anchored across the shoulders
      const shawlOff = relOffset('chestClothUpper', 'waist', U);
      const shawlPivot = waistPivot.clone(false);
      shawlPivot.name = 'shawlPivot';
      shawlPivot.clear();
      shawlPivot.position.set(shawlOff[0], 15.0 * U + shawlOff[1], -2.0 * U + shawlOff[2]);
      attachSlot(
        shawlPivot,
        () => {
          const g = new VoxelSculptGrid();
          g.fillSpline(
            [
              { x: -8.0, y: 0, z: 0, rx: 1.6, ry: 1.1, rz: 1.0 },
              { x: -5.2, y: -7, z: -4.0, rx: 2.0, ry: 1.2, rz: 1.0 },
              { x: 0, y: -11, z: -5.2, rx: 3.5, ry: 1.5, rz: 1.2 },
              { x: 5.2, y: -7, z: -4.0, rx: 2.0, ry: 1.2, rz: 1.0 },
              { x: 8.0, y: 0, z: 0, rx: 1.6, ry: 1.1, rz: 1.0 },
            ],
            (_x, ly) => (ly < -9 ? PALAY_GOLD : JADE_MID),
            (_x, ly) => (ly < -9 ? 'brass' : 'fin'),
            10
          );
          return g;
        },
        true
      );
      waistPivot.add(shawlPivot);

      const sashSpring = createSpring2DState();
      const shawlSpring = createSpring2DState();
      const windSample = { windX: 0, windZ: 0, gust: 0 };
      const tiltSample = { x: 0, z: 0 };
      const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;

      return {
        onAnimate: (dt, elapsed, motion) => {
          const strikeBoost = motion?.attackStrike ?? 0;
          const defeatDrop = motion?.defeatDrop ?? 0;
          const windBack = motion?.windBackBoost ?? 0;

          jarBlossom.rotation.y = elapsed * 0.95 * (1 - defeatDrop * 0.7);
          jarBlossom.position.y = (1.0 + Math.sin(elapsed * 2.4) * 0.3) * U;
          const bloomOpen = (1 + Math.sin(elapsed * 2.8) * 0.08 + strikeBoost * 0.2) * (1 - defeatDrop * 0.35);
          jarBlossom.scale.set(bloomOpen, 1 - Math.sin(elapsed * 2.8) * 0.04, bloomOpen);

          for (let i = 0; i < jarSpores.length; i++) {
            const s = jarSpores[i];
            const phase = (elapsed * 0.48 + s.phaseOffset) % 1;
            const ang = s.baseAng + phase * Math.PI * 2.0;
            const rad = (4.8 + Math.sin(phase * Math.PI) * 0.6) * U;
            const life = Math.sin(phase * Math.PI);
            s.node.visible = life > 0.08 && defeatDrop < 0.7;
            if (s.node.visible) {
              s.node.position.set(
                Math.cos(ang) * rad,
                (3.6 + phase * 2.4) * U,
                Math.sin(ang) * rad
              );
              s.node.rotation.y = -ang;
              s.node.scale.setScalar((0.55 + life * 0.45) * (1 + strikeBoost * 0.3));
            }
          }

          for (let i = 0; i < harvestMotes.length; i++) {
            const m = harvestMotes[i];
            const ang = m.baseAng + elapsed * 1.55;
            const rad = 4.3 * U;
            m.node.position.set(
              Math.cos(ang) * rad,
              Math.sin(elapsed * 2.6 + i * 2.1) * 2.6 * U,
              Math.sin(ang) * rad
            );
            m.node.rotation.y = -ang;
            const twinkle = (0.72 + Math.sin(elapsed * 4.5 + i * 1.8) * 0.25 + strikeBoost * 0.35) * (1 - defeatDrop * 0.65);
            m.node.scale.setScalar(twinkle);
          }

          sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 2.9, windSample);
          sampleParentTiltForHinge([hipPivot], clothPreset.gravityWeight, tiltSample);
          stepSpring2D(
            sashSpring,
            dt,
            tiltSample.x + windSample.windX * 0.1 * clothPreset.windScale + windBack * 0.4,
            tiltSample.z + windSample.windZ * 0.09 * clothPreset.windScale,
            0,
            0,
            clothPreset
          );
          hipSashPivot.rotation.set(sashSpring.angleX, 0, sashSpring.angleZ);

          sampleParentTiltForHinge(torsoChain, clothPreset.gravityWeight, tiltSample);
          stepSpring2D(
            shawlSpring,
            dt,
            0.03 + windBack * 0.8 + windSample.windX * 0.08 * clothPreset.windScale + Math.sin(elapsed * 1.9) * 0.025,
            tiltSample.z * 0.5 + windSample.windZ * 0.05 * clothPreset.windScale,
            0,
            0,
            clothPreset
          );
          shawlPivot.rotation.set(shawlSpring.angleX * 0.55, 0, shawlSpring.angleZ * 0.35);
        },
      };
    },
  });
}
