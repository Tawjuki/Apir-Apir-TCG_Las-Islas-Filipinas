import * as THREE from 'three';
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
import { buildVoxelSparkGrid } from './animatedProps';
import {
  SECONDARY_SPRING_PRESETS,
  applyGravityPendulumSpringPivot,
  createCloth2SegmentState,
  createSpring2DState,
  sampleParentTiltForHinge,
  sampleSettlementWind,
  stepCoupledCloth2Segment,
  stepSpring2D,
} from '../secondarySpring';

const _sidapaHandPos = new THREE.Vector3();

/**
 * High-resolution MagicaVoxel-style Sidapa (Male God — Keeper of the Lifespan Tree).
 * Built on U = 0.135 micro-voxel grid (~105 voxels = 14.18u, 4x arena scale) with a
 * full 18-bone biomechanical articulated skeleton, stationary obsidian-and-bone plinth,
 * sculpted bare pecs & 6-pack abs beneath an asymmetric bone-and-obsidian baldric,
 * wide stance in greaves and warrior bahag + hip tassets, gnarled Madja-as Tree-of-Life
 * branch staff, and forward-held swinging Soul-Jade Spirit Lantern.
 */
export function createMythicHeroSidapa(
  podiumCenter: { x: number; y: number; z: number },
  castShadow: boolean
): MythicHeroVisual {
  const SKIN_BASE = 0xb58669;
  const SKIN_LIGHT = 0xcc9d7f;
  const SKIN_SHADE = 0x8c6047;
  const LIP_NATURAL = 0x855344;

  const HAIR_DEEP = 0x11131f;
  const HAIR_MID = 0x21263d;
  const HAIR_SILVER = 0xa7b8d4;

  const SLATE_ABYSS = 0x141724;
  const SLATE_MID = 0x262c40;
  const PLUM_DARK = 0x341933;
  const PLUM_MID = 0x4f264c;

  const BONE_IVORY = 0xece3d5;
  const WOOD_DARK = 0x382820;
  const WOOD_MID = 0x573e30;
  const GOLD_BRIGHT = 0xf5d682;
  const SOUL_JADE = 0x3ee8cb;
  const SOUL_BRIGHT = 0xb0fff1;

  const IRIS_DEEP = 0x167868;
  const IRIS_BRIGHT = 0x45e0c4;

  const stanceWidth = 5.3;
  const hipX = stanceWidth * 0.88;
  const kneeX = stanceWidth;
  const leftArmMetrics = getWarriorArmMetrics(1, 'lanternForward');
  const rightArmMetrics = getWarriorArmMetrics(-1, 'staffOutward');

  return buildHumanoidMythicHero({
    id: 'sidapa',
    config: {
      id: 'sidapa',
      name: 'Sidapa',
      title: 'Keeper of the Lifespan Tree',
      podiumCenter,
      castShadow,
      emissiveHex: 0x3be0c4,
      emissiveIntensity: 1.45,
      shadowRadius: 5.0,
      inspectCenterY: 7.2,
      inspectDefaultDistance: 22.5,
      inspectMinDistance: 7.5,
      inspectMaxDistance: 44.0,
    },
    stanceWidth,
    neckYInTorso: 18,
    headYInNeck: 4.0,
    leftShoulderPosInTorso: [10.2, 16.5, 0],
    rightShoulderPosInTorso: [-10.2, 16.5, 0],
    leftElbowPosInArm: leftArmMetrics.elbow,
    leftWristFromElbow: leftArmMetrics.wristFromElbow,
    rightElbowPosInArm: rightArmMetrics.elbow,
    rightWristFromElbow: rightArmMetrics.wristFromElbow,
    emissiveBaseIntensity: 1.38,
    emissivePulseAmp: 0.24,
    emissivePulseSpeed: 2.9,
    locomotionMode: 'stride',
    attackStyle: 'staffCast',
    beatPeaks: [0.46],
    basePose: {
      rightArmRotZ: -0.04,
    },

    buildPelvis: () => {
      const grid = new VoxelSculptGrid();
      const hipY = 40;
      grid.fillBox(-6, 38 - hipY, -4, 6, 44 - hipY, 4, SLATE_ABYSS, 'scale');
      for (let gy = 13; gy <= 42; gy++) {
        const y = gy - hipY;
        const t = (gy - 13) / 29;
        const zFront = Math.round(6.1 - t * 1.4);
        const halfW = gy < 17 ? 2 : 3;
        grid.fillBox(-halfW, y, zFront, halfW, y, zFront + 1, gy < 16 ? GOLD_BRIGHT : PLUM_MID, gy < 16 ? 'brass' : 'fin');
        grid.fillBox(-2, y, -5, 2, y, -4, PLUM_DARK, 'fin');
      }
      for (let n = 0; n < 7; n++) {
        const ny = 17 + n * 3 - hipY;
        grid.fillBox(-1, ny, 7, 1, ny, 7, n % 2 === 0 ? SOUL_JADE : BONE_IVORY, n % 2 === 0 ? 'emissive' : 'fin');
      }
      for (let gy = 41; gy <= 45; gy++) {
        const y = gy - hipY;
        for (let x = -9; x <= 9; x++) {
          for (let z = -6; z <= 6; z++) {
            const d2 = (x / 7.8) ** 2 + (z / 5.1) ** 2;
            if (d2 <= 1.0 && d2 >= 0.66) {
              grid.set(x, y, z, gy === 41 || gy === 45 ? GOLD_BRIGHT : SLATE_MID, gy === 41 || gy === 45 ? 'brass' : 'scale');
            }
          }
        }
      }
      grid.fillEllipsoid(0, 43 - hipY, 5.4, 2.7, 2.2, 0.9, GOLD_BRIGHT, 'brass');
      grid.fillEllipsoid(0, 43 - hipY, 6.0, 1.3, 1.3, 0.6, SOUL_JADE, 'emissive');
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
        bootColor: SLATE_MID,
        trimColor: GOLD_BRIGHT,
        thighColor: SKIN_BASE,
        calfRadius: 3.1,
        thighRadius: 4.15,
        kneeGuardColor: BONE_IVORY,
        kneeGuardFinish: 'fin',
        kneeGemColor: SOUL_JADE,
      }),

    buildRightLeg: () =>
      buildArticulatedMaleLeg({
        side: -1,
        hipX: -hipX,
        kneeX: -kneeX,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bootColor: SLATE_MID,
        trimColor: GOLD_BRIGHT,
        thighColor: SKIN_BASE,
        calfRadius: 3.1,
        thighRadius: 4.15,
        kneeGuardColor: BONE_IVORY,
        kneeGuardFinish: 'fin',
        kneeGemColor: SOUL_JADE,
      }),

    buildTorso: () => {
      const torsoGrid = new VoxelSculptGrid();
      for (let y = 0; y <= 18; y++) {
        const rx = y <= 16 ? 6.4 + (y / 16) * 3.8 : 10.2 - ((y - 16) / 4) * 2.2;
        const rz = y <= 16 ? 4.3 + (y / 16) * 1.6 : 5.9 - ((y - 16) / 4) * 1.4;
        for (let x = -11; x <= 11; x++) {
          for (let z = -7; z <= 7; z++) {
            if ((x / rx) ** 2 + (z / rz) ** 2 <= 1.0) {
              const onSash = x + (y - 9) * 0.65 > 1.5 && x + (y - 9) * 0.65 < 6.8;
              const isBackArmor = z < -1 && y >= 5;
              if (onSash) {
                const isEdge = Math.abs(x + (y - 9) * 0.65 - 4.1) > 1.9;
                torsoGrid.set(x, y, z, isEdge ? GOLD_BRIGHT : PLUM_MID, isEdge ? 'brass' : 'scale');
              } else if (isBackArmor) {
                torsoGrid.set(x, y, z, lerpHex(SLATE_ABYSS, PLUM_MID, y / 20), 'scale');
              } else {
                const isRune = z > 3 && x >= -6 && x <= -3 && (y === 13 || (x === -4 && y >= 10 && y <= 14));
                torsoGrid.set(x, y, z, isRune ? SOUL_JADE : z > 2 ? SKIN_LIGHT : SKIN_BASE, isRune ? 'emissive' : 'fin');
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
        chestZ: 5.5,
        abZ: 4.5,
        pecSpreadX: 3.9,
        pecY: 13.0,
      });
      torsoGrid.fillEllipsoid(4.2, 13.5, 6.2, 2.2, 2.0, 0.8, BONE_IVORY, 'fin');
      torsoGrid.fillEllipsoid(4.2, 13.5, 6.8, 1.1, 1.1, 0.5, SOUL_JADE, 'emissive');
      torsoGrid.set(4, 13, 7, SOUL_BRIGHT, 'emissive');
      torsoGrid.fillEllipsoid(-4.2, 18.2, -0.4, 3.4, 1.6, 2.6, SKIN_BASE, 'fin');
      torsoGrid.fillEllipsoid(4.2, 18.2, -0.4, 3.4, 1.6, 2.6, SKIN_BASE, 'fin');
      for (const side of [-1, 1] as const) {
        torsoGrid.fillSpline(
          [
            { x: side * 8.4, y: 17.5, z: 0.4, rx: 2.3, ry: 1.5, rz: 2.9 },
            { x: side * 12.0, y: 19.8, z: -0.2, rx: 2.0, ry: 1.4, rz: 2.3 },
            { x: side * 14.2, y: 23.8, z: -0.8, rx: 1.05, ry: 1.1, rz: 1.2 },
          ],
          (_x, y) => (y > 22.0 ? SOUL_JADE : y > 19.5 ? BONE_IVORY : SLATE_MID),
          (_x, y) => (y > 22.0 ? 'emissive' : y > 19.5 ? 'fin' : 'scale'),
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
        hairStyle: 'sovereignSlickBack',
        hatFit: 'circlet',
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        lipColor: LIP_NATURAL,
        lipHighlight: LIP_NATURAL,
        hairDeep: HAIR_DEEP,
        hairMid: HAIR_MID,
        hairHigh: HAIR_SILVER,
        irisDeep: IRIS_DEEP,
        irisBright: IRIS_BRIGHT,
        facePaintColor: GOLD_BRIGHT,
        facePaintFinish: 'brass',
      });
      headGrid.fillBox(-2, 0, 7, 2, 1, 7, HAIR_DEEP, 'scale');
      headGrid.set(0, 0, 8, HAIR_SILVER, 'scale');
      headGrid.set(-1, 0, 8, HAIR_DEEP, 'scale');
      headGrid.set(1, 0, 8, HAIR_DEEP, 'scale');
      headGrid.fillBox(-2, 3, 7, 2, 3, 7, HAIR_DEEP, 'scale');
      headGrid.fillSpline(
        [
          { x: 0, y: 15, z: -7.5, rx: 6.4, ry: 1.8, rz: 1.8 },
          { x: 0, y: 7, z: -8.6, rx: 6.8, ry: 1.8, rz: 1.8 },
          { x: 0, y: -2, z: -8.4, rx: 5.5, ry: 1.6, rz: 1.5 },
          { x: 0, y: -10, z: -7.8, rx: 3.8, ry: 1.3, rz: 1.2 },
        ],
        (x) => (Math.abs(x) === 3 ? HAIR_SILVER : HAIR_DEEP),
        'scale',
        8
      );
      headGrid.fillBox(-8, 18, 6, 8, 20, 8, SLATE_MID, 'scale');
      headGrid.fillBox(-6, 19, 7, 6, 20, 8, BONE_IVORY, 'fin');
      headGrid.set(0, 19, 9, SOUL_JADE, 'emissive');
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 4.2, y: 20.5, z: 2.0, rx: 1.4, ry: 1.2, rz: 1.3 },
            { x: side * 8.6, y: 26.5, z: 1.0, rx: 1.25, ry: 1.15, rz: 1.15 },
            { x: side * 11.2, y: 33.0, z: 0.2, rx: 1.0, ry: 1.0, rz: 1.0 },
            { x: side * 8.6, y: 38.5, z: 0.0, rx: 0.7, ry: 0.8, rz: 0.7 },
          ],
          (_x, y) => (y > 35 ? SOUL_JADE : BONE_IVORY),
          (_x, y) => (y > 35 ? 'emissive' : 'fin'),
          9
        );
        headGrid.fillSpline(
          [
            { x: side * 8.2, y: 27.0, z: 1.0, rx: 0.9, ry: 0.9, rz: 0.9 },
            { x: side * 5.2, y: 33.2, z: 1.6, rx: 0.65, ry: 0.75, rz: 0.65 },
          ],
          GOLD_BRIGHT,
          'brass',
          6
        );
      }
      return { headGrid, eyesOpenGrid, eyesClosedGrid };
    },

    buildLeftArm: () =>
      buildArticulatedWarriorArm({
        side: 1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: GOLD_BRIGHT,
        armThick: 1.34,
        pose: 'lanternForward',
      }),

    buildRightArm: () => {
      const segs = buildArticulatedWarriorArm({
        side: -1,
        skinBase: SKIN_BASE,
        skinLight: SKIN_LIGHT,
        skinShade: SKIN_SHADE,
        bracerColor: GOLD_BRIGHT,
        armThick: 1.34,
        pose: 'staffOutward',
      });
      // Shift Madja-as Tree-of-Life Staff into right hand space (-wrist)
      const [hx, hy, hz] = rightArmMetrics.handPosFromShoulder;
      const sx = -hx;
      const sy = -hy;
      const sz = -hz;

      segs.handGrid.fillSpline(
        [
          { x: -2.4 + sx, y: -47 + sy, z: 5.4 + sz, rx: 1.15, ry: 1.25, rz: 1.15 },
          { x: -3.2 + sx, y: -30 + sy, z: 6.2 + sz, rx: 1.25, ry: 1.3, rz: 1.25 },
          { x: -4.0 + sx, y: -13 + sy, z: 7.0 + sz, rx: 1.3, ry: 1.3, rz: 1.3 },
          { x: -5.2 + sx, y: 4 + sy, z: 7.6 + sz, rx: 1.3, ry: 1.3, rz: 1.3 },
          { x: -6.4 + sx, y: 16 + sy, z: 8.2 + sz, rx: 1.25, ry: 1.25, rz: 1.25 },
        ],
        (x, y, z) => {
          const ox = x - sx;
          const oy = y - sy;
          const oz = z - sz;
          if (oy >= -15 && oy <= -11) return Math.round(oy) % 2 === 0 ? GOLD_BRIGHT : BONE_IVORY;
          if (oy >= 14 && oy <= 15.5) return GOLD_BRIGHT;
          return (Math.round(ox + oz) & 1) === 0 ? WOOD_MID : WOOD_DARK;
        },
        (_x, y) => {
          const oy = y - sy;
          return (oy >= -15 && oy <= -11 && Math.round(oy) % 2 === 0) || (oy >= 14 && oy <= 15.5) ? 'brass' : 'scale';
        },
        14
      );
      for (const [rx, rz] of [
        [-1.4, 0.8],
        [1.3, -0.8],
        [-0.2, -1.3],
      ] as const) {
        segs.handGrid.fillTaperedSegment(
          -2.4 + sx,
          -46.5 + sy,
          5.4 + sz,
          -2.4 + rx + sx,
          -50.2 + sy,
          5.4 + rz + sz,
          0.85,
          0.85,
          0.85,
          0.45,
          0.55,
          0.45,
          WOOD_DARK,
          'scale',
          0.4
        );
      }
      segs.handGrid.fillSpline(
        [
          { x: -6.4 + sx, y: 16 + sy, z: 8.2 + sz, rx: 1.15, ry: 1.15, rz: 1.15 },
          { x: -5.4 + sx, y: 21.5 + sy, z: 8.1 + sz, rx: 1.05, ry: 1.05, rz: 1.05 },
          { x: -6.0 + sx, y: 25.0 + sy, z: 8.2 + sz, rx: 0.9, ry: 0.9, rz: 0.9 },
        ],
        WOOD_MID,
        'scale',
        8
      );
      for (const [tx, ty] of [
        [-4.3, 27.6],
        [-7.7, 27.8],
      ] as const) {
        segs.handGrid.fillSpline(
          [
            { x: -6.0 + sx, y: 24.4 + sy, z: 8.2 + sz, rx: 0.75, ry: 0.75, rz: 0.75 },
            { x: tx + sx, y: ty + sy, z: 8.2 + sz, rx: 0.55, ry: 0.6, rz: 0.55 },
          ],
          (_x, y) => (y - sy > 26.8 ? SOUL_JADE : WOOD_DARK),
          (_x, y) => (y - sy > 26.8 ? 'emissive' : 'scale'),
          6
        );
      }
      segs.handGrid.fillEllipsoid(-6.0 + sx, 28.0 + sy, 8.2 + sz, 1.55, 2.0, 1.55, SOUL_JADE, 'emissive');
      segs.handGrid.fillEllipsoid(-6.0 + sx, 28.4 + sy, 8.9 + sz, 0.85, 1.0, 0.85, SOUL_BRIGHT, 'emissive');
      segs.handGrid.fillSpline(
        [
          { x: -6.4 + sx, y: 16.5 + sy, z: 8.2 + sz, rx: 1.05, ry: 1.05, rz: 1.05 },
          { x: -10.4 + sx, y: 21.5 + sy, z: 8.5 + sz, rx: 0.9, ry: 0.9, rz: 0.9 },
          { x: -12.0 + sx, y: 25.8 + sy, z: 8.6 + sz, rx: 0.7, ry: 0.75, rz: 0.7 },
        ],
        (_x, y) => (y - sy > 24.2 ? SOUL_JADE : WOOD_DARK),
        (_x, y) => (y - sy > 24.2 ? 'emissive' : 'scale'),
        9
      );
      segs.handGrid.fillTaperedSegment(
        -10.4 + sx,
        21.5 + sy,
        8.5 + sz,
        -13.0 + sx,
        24.5 + sy,
        8.6 + sz,
        0.65,
        0.65,
        0.65,
        0.45,
        0.5,
        0.45,
        WOOD_DARK,
        'scale',
        0.4
      );
      segs.handGrid.fillEllipsoid(-11.4 + sx, 27.0 + sy, 8.6 + sz, 1.35, 1.65, 1.35, SOUL_BRIGHT, 'emissive');
      return segs;
    },

    attachExtras: ({ U, hipPivot, waistPivot, torsoChain, leftArmChain, leftHandPivot, rightHandPivot, attachSlot, relOffset }) => {
      const lanternOff = relOffset('leftProp', 'leftHand', U);
      const lanternGroup = leftHandPivot.clone(false);
      lanternGroup.name = 'lanternGroup';
      lanternGroup.clear();
      lanternGroup.position.set(lanternOff[0], 0.1 * U + lanternOff[1], 2.0 * U + lanternOff[2]);
      attachSlot(
        lanternGroup,
        () => {
          const lanternGrid = new VoxelSculptGrid();
          // Interlocking gold suspension chain links hooking cleanly onto left hand ring
          lanternGrid.fillBox(-1, 0, -1, 1, 1, 1, GOLD_BRIGHT, 'brass');
          lanternGrid.fillBox(0, -3, -1, 0, 0, 1, GOLD_BRIGHT, 'brass');
          lanternGrid.fillBox(-1, -5, 0, 1, -2, 0, GOLD_BRIGHT, 'brass');
          lanternGrid.fillBox(-4, -7, -4, 4, -6, 4, SLATE_ABYSS, 'scale');
          lanternGrid.fillBox(-3, -5, -3, 3, -5, 3, BONE_IVORY, 'fin');
          for (const cx of [-3, 3]) {
            for (const cz of [-3, 3]) {
              lanternGrid.fillBox(cx, -17, cz, cx, -7, cz, GOLD_BRIGHT, 'brass');
            }
          }
          lanternGrid.fillBox(-4, -18, -4, 4, -17, 4, SLATE_ABYSS, 'scale');
          lanternGrid.fillBox(-2, -20, -2, 2, -19, 2, GOLD_BRIGHT, 'brass');
          lanternGrid.fillEllipsoid(0, -21.5, 0, 1.4, 1.8, 1.4, SOUL_BRIGHT, 'emissive');
          return lanternGrid;
        },
        true
      );

      // Flickering inner soul-jade flame strictly clear inside the ±3 brass pillars
      const lanternFlame = lanternGroup.clone(false);
      lanternFlame.name = 'lanternFlame';
      lanternFlame.position.set(0.013 * U, -12.0 * U, 0.017 * U);
      attachSlot(
        lanternFlame,
        () => {
          const flameGrid = new VoxelSculptGrid();
          flameGrid.fillEllipsoid(0, 0, 0, 1.55, 2.8, 1.55, SOUL_JADE, 'emissive');
          flameGrid.fillEllipsoid(0, 0.6, 0, 0.9, 1.5, 0.9, SOUL_BRIGHT, 'emissive');
          return flameGrid;
        },
        false
      );
      lanternGroup.add(lanternFlame);

      // Orbiting soul wisps circling outside the lantern cage
      const lanternWisps: Array<{ node: typeof lanternGroup; phaseOffset: number }> = [];
      for (let i = 0; i < 2; i++) {
        const wisp = lanternGroup.clone(false);
        wisp.name = `lanternWisp_${i}`;
        wisp.position.set(Math.cos(i * Math.PI) * 5.6 * U, -12.0 * U, Math.sin(i * Math.PI) * 5.6 * U);
        attachSlot(wisp, () => buildVoxelSparkGrid(SOUL_JADE, SOUL_BRIGHT, 1.0), false);
        lanternGroup.add(wisp);
        lanternWisps.push({ node: wisp, phaseOffset: i * Math.PI });
      }
      leftHandPivot.add(lanternGroup);

      // Drifting soul-jade spirit sparks hovering around the Madja-as staff crown
      const [rhx, rhy, rhz] = rightArmMetrics.handPosFromShoulder;
      const staffOff = relOffset('rightProp', 'rightHand', U);
      const staffVfx = rightHandPivot.clone(false);
      staffVfx.name = 'staffSoulVfx';
      staffVfx.clear();
      staffVfx.position.set(
        (-8.2 - rhx) * U + staffOff[0],
        (27.5 - rhy) * U + staffOff[1],
        (8.4 - rhz) * U + staffOff[2]
      );
      const staffWisps: Array<{ node: typeof staffVfx; phaseOffset: number }> = [];
      for (let i = 0; i < 2; i++) {
        const w = staffVfx.clone(false);
        w.name = `staffWisp_${i}`;
        w.position.set(Math.cos(i * Math.PI) * 4.4 * U, 0, Math.sin(i * Math.PI) * 4.4 * U);
        attachSlot(w, () => buildVoxelSparkGrid(SOUL_BRIGHT, SOUL_JADE, 1.0), false);
        staffVfx.add(w);
        staffWisps.push({ node: w, phaseOffset: i * Math.PI });
      }
      rightHandPivot.add(staffVfx);

      // Coupled 2-segment obsidian-plum cloak mounted on upper back
      const capeUpOff = relOffset('chestClothUpper', 'waist', U);
      const capeUpperPivot = waistPivot.clone(false);
      capeUpperPivot.name = 'capeUpperPivot';
      capeUpperPivot.clear();
      capeUpperPivot.position.set(capeUpOff[0], 18.0 * U + capeUpOff[1], -5.2 * U + capeUpOff[2]);
      attachSlot(
        capeUpperPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -20; ly <= 0; ly++) {
            const gy = 18 + ly;
            const t = (gy + 22) / 40;
            const halfW = Math.round(11.6 - t * 3.8);
            const baseZ = -(1 - t) * 4.2;
            for (let x = -halfW; x <= halfW; x++) {
              const ripple = Math.round(Math.sin(x * 0.58 + t * 2.0) * (1.1 - t * 0.6));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1;
              const isRune = !isEdge && gy > -14 && gy < 12 && Math.abs(x * 5 + gy * 11) % 29 === 0;
              g.set(
                x,
                ly,
                lz,
                isRune ? SOUL_JADE : isEdge ? GOLD_BRIGHT : lerpHex(SLATE_ABYSS, PLUM_MID, t * 0.75),
                isRune ? 'emissive' : isEdge ? 'brass' : 'scale'
              );
              g.set(x, ly, lz + 1, SLATE_ABYSS, 'scale');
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
      capeLowerPivot.position.set(capeLowOff[0], -20.0 * U + capeLowOff[1], -2.1 * U + capeLowOff[2]);
      attachSlot(
        capeLowerPivot,
        () => {
          const g = new VoxelSculptGrid();
          for (let ly = -20; ly <= 0; ly++) {
            const gy = -2 + ly;
            const t = (gy + 22) / 40;
            const halfW = Math.round(11.6 - t * 3.8);
            const baseZ = -(1 - t) * 4.2 + 2.1;
            for (let x = -halfW; x <= halfW; x++) {
              if (gy < -17 && Math.abs(x) % 3 === 1) continue;
              const ripple = Math.round(Math.sin(x * 0.58 + t * 2.0) * (1.1 - t * 0.6));
              const lz = Math.round(baseZ + ripple);
              const isEdge = Math.abs(x) >= halfW - 1;
              const isRune = !isEdge && gy > -14 && Math.abs(x * 5 + gy * 11) % 29 === 0;
              g.set(
                x,
                ly,
                lz,
                isRune ? SOUL_JADE : isEdge ? GOLD_BRIGHT : lerpHex(SLATE_ABYSS, PLUM_MID, t * 0.75),
                isRune ? 'emissive' : isEdge ? 'brass' : 'scale'
              );
              g.set(x, ly, lz + 1, SLATE_ABYSS, 'scale');
            }
          }
          return g;
        },
        true
      );
      capeUpperPivot.add(capeLowerPivot);

      // Hip slate-and-bone tassets mounted on pelvis
      const buildTasset = (side: 1 | -1) => {
        const g = new VoxelSculptGrid();
        g.fillSpline(
          [
            { x: 0, y: 0, z: 0, rx: 1.2, ry: 1.2, rz: 3.6 },
            { x: side * 1.7, y: -8, z: 0, rx: 1.0, ry: 1.2, rz: 3.1 },
            { x: side * 2.3, y: -16, z: 0, rx: 0.75, ry: 1.1, rz: 2.2 },
          ],
          (_x, ly) => (ly < -13 ? GOLD_BRIGHT : (ly + 41) % 4 === 0 ? BONE_IVORY : SLATE_MID),
          (_x, ly) => (ly < -13 ? 'brass' : (ly + 41) % 4 === 0 ? 'fin' : 'scale'),
          6
        );
        return g;
      };
      const leftTassetOff = relOffset('pelvisClothLeft', 'hip', U);
      const leftTassetPivot = hipPivot.clone(false);
      leftTassetPivot.name = 'leftTassetPivot';
      leftTassetPivot.clear();
      leftTassetPivot.position.set(8.1 * U + leftTassetOff[0], 1.0 * U + leftTassetOff[1], leftTassetOff[2]);
      attachSlot(leftTassetPivot, () => buildTasset(1), true);
      hipPivot.add(leftTassetPivot);

      const rightTassetOff = relOffset('pelvisClothRight', 'hip', U);
      const rightTassetPivot = hipPivot.clone(false);
      rightTassetPivot.name = 'rightTassetPivot';
      rightTassetPivot.clear();
      rightTassetPivot.position.set(-8.1 * U + rightTassetOff[0], 1.0 * U + rightTassetOff[1], rightTassetOff[2]);
      attachSlot(rightTassetPivot, () => buildTasset(-1), true);
      hipPivot.add(rightTassetPivot);

      const lanternSpring = createSpring2DState();
      const capeCloth = createCloth2SegmentState();
      const tassetLeftSpring = createSpring2DState();
      const tassetRightSpring = createSpring2DState();
      const windSample = { windX: 0, windZ: 0, gust: 0 };
      const tiltSample = { x: 0, z: 0 };
      const lanternPreset = SECONDARY_SPRING_PRESETS.heavyPendulum;
      const clothPreset = SECONDARY_SPRING_PRESETS.flowingCloth;
      const leatherPreset = SECONDARY_SPRING_PRESETS.mediumLeather;
      const plumePreset = SECONDARY_SPRING_PRESETS.lightPlume;

      let prevHandX = 0;
      let prevHandZ = 0;
      let prevHandVelX = 0;
      let prevHandVelZ = 0;
      let hasPrevHand = false;

      return {
        onAnimate: (dt, elapsed, motion) => {
          const strikeBoost = motion?.attackStrike ?? 0;
          const defeatDrop = motion?.defeatDrop ?? 0;
          const windBack = motion?.windBackBoost ?? 0;

          sampleSettlementWind(podiumCenter.x, podiumCenter.z, elapsed, 2.1, windSample);

          leftHandPivot.updateWorldMatrix(true, false);
          _sidapaHandPos.setFromMatrixPosition(leftHandPivot.matrixWorld);
          let handAccX = 0;
          let handAccZ = 0;
          if (hasPrevHand && dt > 1e-4) {
            const invDt = 1 / Math.max(0.004, Math.min(0.1, dt));
            const vx = (_sidapaHandPos.x - prevHandX) * invDt;
            const vz = (_sidapaHandPos.z - prevHandZ) * invDt;
            handAccX = (vx - prevHandVelX) * invDt;
            handAccZ = (vz - prevHandVelZ) * invDt;
            prevHandVelX = vx;
            prevHandVelZ = vz;
          }
          prevHandX = _sidapaHandPos.x;
          prevHandZ = _sidapaHandPos.z;
          hasPrevHand = true;

          stepSpring2D(
            lanternSpring,
            dt,
            windSample.windZ * 0.14 * lanternPreset.windScale + Math.sin(elapsed * 1.45) * 0.04,
            windSample.windX * 0.16 * lanternPreset.windScale + Math.cos(elapsed * 1.85) * 0.06,
            -handAccZ * 0.55,
            handAccX * 0.55,
            lanternPreset,
            Math.sin(elapsed * 1.15) * 0.11
          );
          applyGravityPendulumSpringPivot(
            lanternGroup,
            leftArmChain,
            lanternSpring.angleX,
            lanternSpring.angleZ,
            lanternPreset.gravityWeight,
            lanternSpring.yaw
          );

          const flameScaleMul = (1 + strikeBoost * 0.25) * (1 - defeatDrop * 0.55);
          const flamePulse = (0.92 + Math.sin(elapsed * 6.8) * 0.12 + Math.cos(elapsed * 10.4) * 0.05) * flameScaleMul;
          lanternFlame.scale.set(
            (0.96 + Math.sin(elapsed * 5.1) * 0.08) * flameScaleMul,
            flamePulse,
            (0.96 + Math.cos(elapsed * 5.7) * 0.08) * flameScaleMul
          );
          lanternFlame.rotation.y = elapsed * 2.1;
          lanternFlame.position.y = (-12.0 + Math.sin(elapsed * 4.4) * 0.45) * U;

          for (let i = 0; i < lanternWisps.length; i++) {
            const w = lanternWisps[i];
            const ang = w.phaseOffset + elapsed * 1.65;
            w.node.position.set(
              Math.cos(ang) * 5.6 * U,
              (-12.0 + Math.sin(elapsed * 2.8 + i * 2.0) * 2.6) * U,
              Math.sin(ang) * 5.6 * U
            );
            w.node.scale.setScalar((0.75 + Math.sin(elapsed * 4.0 + i) * 0.25) * (1 - defeatDrop * 0.6));
          }

          for (let i = 0; i < staffWisps.length; i++) {
            const w = staffWisps[i];
            const ang = w.phaseOffset - elapsed * 1.45;
            w.node.position.set(
              Math.cos(ang) * 4.3 * U,
              Math.sin(elapsed * 2.4 + i * 1.7) * 2.2 * U,
              Math.sin(ang) * 4.3 * U
            );
            w.node.scale.setScalar((0.72 + Math.sin(elapsed * 3.8 + i) * 0.26 + strikeBoost * 0.3) * (1 - defeatDrop * 0.6));
          }

          sampleParentTiltForHinge(torsoChain, clothPreset.gravityWeight, tiltSample);
          stepCoupledCloth2Segment(
            capeCloth,
            dt,
            0.05 + windBack + Math.max(0, tiltSample.x),
            tiltSample.z,
            0,
            0,
            windSample.windZ * 0.78,
            Math.max(0, windSample.windX * 0.68) + windBack * 1.35,
            elapsed,
            2.1,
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
        },
      };
    },
  });
}
