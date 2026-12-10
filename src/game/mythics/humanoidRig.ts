import * as THREE from 'three';
import {
  createMythicScaffold,
  evalBeatStrikeEnvelope,
  type MythicAnimationState,
  type MythicAttachedSlotResult,
  type MythicBuilderConfig,
  type MythicFinish,
  type MythicHeroVisual,
} from './shared';
import { VoxelSculptGrid, type VoxelSplinePoint } from './voxelGrid';

export type HumanoidMythicId = 'apolaki' | 'mayari' | 'sidapa' | 'lakapati' | 'lalahon';

export const MYTHIC_MICRO_U = 0.135;

/**
 * Distinct prime-spaced cumulative fractional offsets (in U = 0.135 units) across all 24 slots
 * so no two articulated meshes or static attachments can ever share a coplanar world face.
 */
const SLOT_FRACS = {
  hip: [0.013, 0.017, 0.011],
  waist: [0.029, 0.031, 0.023],
  neck: [0.043, 0.047, 0.037],
  head: [0.059, 0.061, 0.053],
  eyesOpen: [0.071, 0.073, 0.067],
  eyesClosed: [0.083, 0.089, 0.079],
  backProp: [0.097, 0.103, -0.223],
  leftShoulder: [0.109, 0.117, 0.091],
  leftArm: [0.121, 0.131, 0.103],
  leftElbow: [0.137, 0.149, 0.117],
  leftHand: [0.151, 0.163, 0.131],
  leftProp: [0.167, 0.179, 0.149],
  rightShoulder: [-0.109, -0.117, -0.091],
  rightArm: [-0.121, -0.131, -0.103],
  rightElbow: [-0.137, -0.149, -0.117],
  rightHand: [-0.151, -0.163, -0.131],
  rightProp: [-0.167, -0.179, -0.149],
  leftThigh: [0.181, -0.017, 0.163],
  leftShin: [0.193, -0.031, 0.179],
  leftFoot: [0.211, -0.047, 0.193],
  rightThigh: [-0.181, -0.061, -0.163],
  rightShin: [-0.193, -0.073, -0.179],
  rightFoot: [-0.211, -0.089, -0.193],
  chestClothUpper: [0.037, -0.059, -0.241],
  chestClothLower: [0.053, -0.071, -0.263],
  pelvisClothLeft: [0.173, -0.053, 0.139],
  pelvisClothRight: [-0.173, -0.067, -0.139],
  leftSleeveDrape: [0.127, 0.141, -0.197],
  rightSleeveDrape: [-0.127, -0.141, -0.211],
  headAccessory: [0.067, 0.083, -0.233],
} as const;

type SlotFracKey = keyof typeof SLOT_FRACS;

function relOffset(child: SlotFracKey, parent: SlotFracKey, U: number): [number, number, number] {
  const c = SLOT_FRACS[child];
  const p = SLOT_FRACS[parent];
  return [(c[0] - p[0]) * U, (c[1] - p[1]) * U, (c[2] - p[2]) * U];
}

export interface ArticulatedLegSegments {
  thighGrid: VoxelSculptGrid;
  shinGrid: VoxelSculptGrid;
  footGrid: VoxelSculptGrid;
}

export interface ArticulatedArmSegments {
  shoulderGrid: VoxelSculptGrid;
  armGrid: VoxelSculptGrid;
  elbowGrid: VoxelSculptGrid;
  handGrid: VoxelSculptGrid;
}

export interface ArticulatedMaleLegConfig {
  side: -1 | 1;
  hipX: number;
  kneeX: number;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  bootColor: number;
  trimColor: number;
  thighColor: number;
  thighFinish?: MythicFinish;
  calfRadius?: number;
  thighRadius?: number;
  kneeGuardColor?: number;
  kneeGuardFinish?: MythicFinish;
  kneeGemColor?: number;
}

/**
 * Builds articulated Thigh (hip-relative y=-18..0), Shin (knee-relative y=-18..0),
 * and Foot (ankle-relative y=-4..0) grids with overlapping rounded joint caps.
 */
export function buildArticulatedMaleLeg(cfg: ArticulatedMaleLegConfig): ArticulatedLegSegments {
  const {
    side,
    hipX,
    kneeX,
    skinBase,
    skinLight,
    skinShade,
    bootColor,
    trimColor,
    thighColor,
    thighFinish = 'scale',
    calfRadius = 3.05,
    thighRadius = 4.05,
  } = cfg;

  const thighGrid = new VoxelSculptGrid();
  const shinGrid = new VoxelSculptGrid();
  const footGrid = new VoxelSculptGrid();

  const dxKnee = kneeX - hipX;
  // 1. Thigh: hip socket (0,0,0) down to knee cap (dxKnee, -18, 0)
  thighGrid.fillEllipsoid(0, 0.5, 0, thighRadius * 0.92, 2.8, thighRadius * 0.9, thighColor, thighFinish);
  thighGrid.fillSpline(
    [
      { x: 0, y: 1.5, z: 0, rx: thighRadius + 0.3, ry: thighRadius + 0.2, rz: thighRadius + 0.25 },
      { x: dxKnee * 0.45, y: -8, z: 0.2, rx: thighRadius, ry: thighRadius, rz: thighRadius + 0.35 },
      { x: dxKnee, y: -17.5, z: 0, rx: calfRadius - 0.15, ry: calfRadius - 0.15, rz: calfRadius + 0.05 },
    ],
    (x, y, z) => {
      if (y <= -16 && y >= -18.5) return skinLight;
      if (thighColor === skinBase) {
        const isQuadPeak = z > 1.5 && Math.abs(x - dxKnee * 0.5) < 1.6;
        if (isQuadPeak) return skinLight;
        return x * side > 0.6 ? skinLight : Math.abs(x - dxKnee * 0.5) > thighRadius - 0.6 ? skinShade : skinBase;
      }
      return thighColor;
    },
    (_x, y) => (y <= -16 && y >= -18.5 ? 'fin' : thighColor === skinBase ? 'fin' : thighFinish),
    10
  );
  thighGrid.fillEllipsoid(
    dxKnee + side * 0.3,
    -9,
    1.1,
    1.7,
    4.2,
    1.7,
    thighColor === skinBase ? skinLight : thighColor,
    thighColor === skinBase ? 'fin' : thighFinish
  );

  // 2. Shin: knee cap (0, 0, 0) down to ankle (0, -18, 0) (global y = 22 -> 4)
  shinGrid.fillEllipsoid(0, 0.2, 0, calfRadius - 0.15, 2.4, calfRadius - 0.1, skinLight, 'fin');
  shinGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: calfRadius - 0.2, ry: calfRadius - 0.15, rz: calfRadius },
      { x: 0, y: -10, z: -0.2, rx: calfRadius, ry: calfRadius, rz: calfRadius + 0.35 },
      { x: 0, y: -18, z: -0.2, rx: 2.1, ry: 2.0, rz: 2.2 },
    ],
    (_x, y) => {
      if (y <= -3) return (y + 22) % 6 === 0 ? trimColor : bootColor;
      return skinLight;
    },
    (_x, y) => (y <= -3 ? 'brass' : 'fin'),
    10
  );
  if (cfg.kneeGuardColor !== undefined) {
    shinGrid.fillEllipsoid(
      0,
      0.2,
      calfRadius + 0.1,
      1.9,
      1.8,
      1.1,
      cfg.kneeGuardColor,
      cfg.kneeGuardFinish ?? 'brass'
    );
    if (cfg.kneeGemColor !== undefined) {
      shinGrid.set(0, 0, calfRadius + 1.2, cfg.kneeGemColor, 'emissive');
    }
  }

  // 3. Foot: ankle (0, 0, 0) down to sole y = -4 (global y = 0)
  footGrid.fillEllipsoid(0, 0.2, -0.2, 1.95, 1.6, 2.0, trimColor, 'brass');
  footGrid.fillBox(-2.0, -2, -2.2, 2.0, -1, 3.0, trimColor, 'brass');
  footGrid.fillBox(-2.3, -4, -2.6, 2.3, -3, 4.2, bootColor, 'brass');

  return { thighGrid, shinGrid, footGrid };
}

export interface ArticulatedDeityLegConfig {
  side: -1 | 1;
  hipX: number;
  kneeX: number;
  skinBase: number;
  skinLight: number;
  soleColor: number;
  strapColor: number;
  bootHighColor?: number;
  bootEndY?: number; // in global y (e.g. 20)
  trouserColor?: number;
  trouserTrimColor?: number;
  trouserHighlightColor?: number;
  muscleScale?: number;
  sandalOnlyFoot?: boolean;
}

/**
 * Builds articulated Deity Thigh/Shin/Foot grids for Mayari, Lalahon, and Lakapati.
 */
export function buildArticulatedDeityLeg(cfg: ArticulatedDeityLegConfig): ArticulatedLegSegments {
  const {
    side,
    hipX,
    kneeX,
    skinBase,
    skinLight,
    soleColor,
    strapColor,
    bootHighColor,
    bootEndY,
    trouserColor,
    trouserTrimColor,
    trouserHighlightColor,
    muscleScale = 1.15,
  } = cfg;

  const thighGrid = new VoxelSculptGrid();
  const shinGrid = new VoxelSculptGrid();
  const footGrid = new VoxelSculptGrid();

  const dxKnee = kneeX - hipX;
  // 1. Thigh (y = 0..-18 relative to hipY = 40)
  thighGrid.fillEllipsoid(
    0,
    0.5,
    0,
    3.0 * muscleScale,
    2.6 * muscleScale,
    2.9 * muscleScale,
    trouserColor ?? skinBase,
    trouserColor ? 'scale' : 'fin'
  );
  thighGrid.fillSpline(
    [
      { x: 0, y: 1.5, z: 0, rx: 3.1 * muscleScale, ry: 3.0 * muscleScale, rz: 3.1 * muscleScale },
      { x: dxKnee * 0.5, y: -8.5, z: 0, rx: 2.75 * muscleScale, ry: 2.75 * muscleScale, rz: 2.85 * muscleScale },
      { x: dxKnee, y: -18.0, z: 0, rx: 2.05 * muscleScale, ry: 2.05 * muscleScale, rz: 2.15 * muscleScale },
    ],
    (x, y, z) => {
      if (trouserColor !== undefined) {
        const gy = Math.round(y + 40);
        if (trouserTrimColor !== undefined && gy % 7 === 0) return trouserTrimColor;
        if (trouserHighlightColor !== undefined && z > 1.8 && Math.abs(x - dxKnee * 0.5) < 1.8) {
          return trouserHighlightColor;
        }
        return trouserColor;
      }
      return x * side > 0.4 ? skinLight : skinBase;
    },
    (_x, y) => {
      if (trouserColor !== undefined) {
        const gy = Math.round(y + 40);
        if (trouserTrimColor !== undefined && gy % 7 === 0) return 'emissive';
        return 'scale';
      }
      return 'fin';
    },
    9
  );

  // 2. Shin (y = 0..-18 relative to kneeY = 22)
  const kneeMatColor =
    bootHighColor !== undefined && bootEndY !== undefined && 22 <= bootEndY ? bootHighColor : skinBase;
  const kneeMatFinish: MythicFinish =
    bootHighColor !== undefined && bootEndY !== undefined && 22 <= bootEndY ? 'scale' : 'fin';
  shinGrid.fillEllipsoid(0, 0.2, 0, 1.95 * muscleScale, 1.9 * muscleScale, 2.0 * muscleScale, kneeMatColor, kneeMatFinish);
  shinGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: 2.0 * muscleScale, ry: 2.0 * muscleScale, rz: 2.1 * muscleScale },
      { x: 0, y: -10, z: -0.2, rx: 2.2 * muscleScale, ry: 2.2 * muscleScale, rz: 2.35 * muscleScale },
      { x: 0, y: -18.5, z: -0.2, rx: 1.55 * muscleScale, ry: 1.55 * muscleScale, rz: 1.65 * muscleScale },
    ],
    (x, y) => {
      const gy = Math.round(y + 22);
      if (bootHighColor !== undefined && bootEndY !== undefined && gy <= bootEndY) {
        return gy === bootEndY ? strapColor : bootHighColor;
      }
      return x * side > 0.3 ? skinLight : skinBase;
    },
    (_x, y) => {
      const gy = Math.round(y + 22);
      if (bootHighColor !== undefined && bootEndY !== undefined && gy <= bootEndY) {
        return gy === bootEndY ? 'brass' : 'scale';
      }
      return 'fin';
    },
    9
  );

  // 3. Foot (y = 0..-4 relative to ankleY = 4 -> global 0..4)
  if (cfg.sandalOnlyFoot) {
    footGrid.fillEllipsoid(0, 0.2, -0.2, 1.45, 1.4, 1.45, skinBase, 'fin');
    footGrid.fillBox(-1.4, -3, -1.8, 1.4, -1, 2.8, skinBase, 'fin');
    footGrid.fillBox(-1.4, -2, 0.8, 1.4, -2, 1.8, strapColor, 'brass');
    footGrid.fillBox(-1.6, -4, -2.0, 1.6, -4, 3.2, soleColor, 'brass');
  } else {
    const ankleColor = bootHighColor ?? skinBase;
    const ankleFinish: MythicFinish = bootHighColor ? 'scale' : 'fin';
    footGrid.fillEllipsoid(0, 0.2, -0.2, 1.5 * muscleScale, 1.5 * muscleScale, 1.6 * muscleScale, ankleColor, ankleFinish);
    footGrid.fillBox(-1.5, -3, -2.1, 1.5, -2, 3.3, ankleColor, ankleFinish);
    footGrid.fillBox(-1.4, -2, 1.0, 1.4, -2, 2.0, strapColor, 'brass');
    footGrid.fillBox(-1.7, -4, -2.3, 1.7, -4, 3.5, soleColor, 'brass');
  }

  return { thighGrid, shinGrid, footGrid };
}

export interface ArticulatedWarriorArmSpec {
  side: -1 | 1;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  bracerColor: number;
  armThick?: number;
  pose: 'spearRaised' | 'shieldForward' | 'lanternForward' | 'staffOutward';
}

export interface ArmPoseMetrics {
  elbow: [number, number, number];
  wristFromElbow: [number, number, number];
  handPosFromShoulder: [number, number, number];
}

export function getWarriorArmMetrics(side: -1 | 1, pose: ArticulatedWarriorArmSpec['pose']): ArmPoseMetrics {
  const dir = side;
  if (pose === 'spearRaised') {
    const elbow: [number, number, number] = [dir * 3.0, -6.8, 4.5];
    const wrist: [number, number, number] = [dir * 2.0, 3.0, 10.5];
    return {
      elbow,
      wristFromElbow: [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
      handPosFromShoulder: wrist,
    };
  }
  if (pose === 'shieldForward') {
    const elbow: [number, number, number] = [dir * 6.8, -8.5, 4.5];
    const wrist: [number, number, number] = [dir * 6.5, -6.5, 12.0];
    return {
      elbow,
      wristFromElbow: [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
      handPosFromShoulder: wrist,
    };
  }
  if (pose === 'lanternForward') {
    const elbow: [number, number, number] = [dir * 2.0, -8.6, 6.4];
    const wrist: [number, number, number] = [dir * 1.4, -5.6, 11.4];
    return {
      elbow,
      wristFromElbow: [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
      handPosFromShoulder: wrist,
    };
  }
  const elbow: [number, number, number] = [dir * 3.8, -11.4, 3.5];
  const wrist: [number, number, number] = [dir * 4.0, -13.0, 6.2];
  return {
    elbow,
    wristFromElbow: [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
    handPosFromShoulder: wrist,
  };
}

/**
 * Builds articulated Shoulder (clavicle cap), Upper Arm, Forearm (elbow-relative),
 * and Hand (wrist-relative) grids matching buildWarriorArm proportions identically.
 */
export function buildArticulatedWarriorArm(
  spec: ArticulatedWarriorArmSpec
): ArticulatedArmSegments & { metrics: ArmPoseMetrics } {
  const dir = spec.side;
  const th = spec.armThick ?? 1.25;
  const metrics = getWarriorArmMetrics(dir, spec.pose);
  const [ex, ey, ez] = metrics.elbow;
  const [wx, wy, wz] = metrics.wristFromElbow;

  const shoulderGrid = new VoxelSculptGrid();
  const armGrid = new VoxelSculptGrid();
  const elbowGrid = new VoxelSculptGrid();
  const handGrid = new VoxelSculptGrid();

  // Clavicle / rotator cuff bridge from chest (-dir*1) into shoulder pivot (+dir*1)
  shoulderGrid.fillTaperedSegment(
    -dir * 1.0,
    0.2,
    0,
    dir * 1.0,
    0,
    0,
    2.4 * th,
    2.3 * th,
    2.4 * th,
    2.35 * th,
    2.25 * th,
    2.35 * th,
    spec.skinLight,
    'fin',
    0.45
  );

  // Upper arm (shoulder-relative 0 -> elbow)
  let bicepMid: VoxelSplinePoint;
  if (spec.pose === 'spearRaised') {
    bicepMid = { x: dir * 2.2, y: -4.2, z: 1.5, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th };
  } else if (spec.pose === 'shieldForward') {
    bicepMid = { x: dir * 4.2, y: -4.8, z: 1.8, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th };
  } else if (spec.pose === 'lanternForward') {
    bicepMid = { x: dir * 1.8, y: -5.8, z: 1.6, rx: 2.35 * th, ry: 2.35 * th, rz: 2.4 * th };
  } else {
    bicepMid = { x: dir * 2.5, y: -6.0, z: 1.0, rx: 2.35 * th, ry: 2.3 * th, rz: 2.35 * th };
  }
  armGrid.fillSpline(
    [
      { x: 0, y: 0, z: 0, rx: 2.75 * th, ry: 2.75 * th, rz: 2.75 * th },
      bicepMid,
      { x: ex, y: ey, z: ez, rx: 2.05 * th, ry: 2.0 * th, rz: 2.05 * th },
    ],
    (x, y) => (y > -2 || x * dir > 2.2 ? spec.skinLight : spec.skinBase),
    'fin',
    9
  );
  armGrid.fillEllipsoid(dir * 0.4, 0.3, 0, 2.85 * th, 2.65 * th, 2.85 * th, spec.skinLight, 'fin');

  // Forearm (elbow-relative 0 -> wrist)
  const elbowPts: VoxelSplinePoint[] = [{ x: 0, y: 0, z: 0, rx: 2.0 * th, ry: 1.95 * th, rz: 2.0 * th }];
  if (spec.pose === 'spearRaised') {
    elbowPts.push({
      x: dir * 2.5 - ex,
      y: -2.0 - ey,
      z: 8.5 - ez,
      rx: 2.2 * th,
      ry: 2.15 * th,
      rz: 2.2 * th,
    });
  }
  elbowPts.push({ x: wx, y: wy, z: wz, rx: 1.75 * th, ry: 1.75 * th, rz: 1.75 * th });

  const bracerMinZ = spec.pose === 'shieldForward' ? 6.2 : 4.5;
  const bracerMaxZ = spec.pose === 'shieldForward' ? 10.2 : 8.2;
  elbowGrid.fillSpline(
    elbowPts,
    (x, y, z) => {
      const sz = z + ez;
      if (sz >= bracerMinZ && sz <= bracerMaxZ) return spec.bracerColor;
      return y + ey > -2 || (x + ex) * dir > 2.2 ? spec.skinLight : spec.skinBase;
    },
    (_x, _y, z) => {
      const sz = z + ez;
      return sz >= bracerMinZ && sz <= bracerMaxZ ? 'brass' : 'fin';
    },
    9
  );

  // Hand (wrist-relative)
  if (spec.pose === 'shieldForward') {
    // Wrist base + cupped palm & wrapped fingers closing around vertical shield grip at (0, 0, 2.5)
    handGrid.fillEllipsoid(0, 0, 0.2, 1.45 * th, 1.45 * th, 1.35 * th, spec.skinBase, 'fin');
    // Outer palm/back of hand (+dir side) and inner palm heel (-dir side)
    handGrid.fillBox(dir * 0.5, -1.6, 0.4, dir * 1.9, 1.4, 2.8, spec.skinLight, 'fin');
    handGrid.fillBox(-dir * 1.4, -1.5, 0.3, -dir * 0.5, 1.3, 2.3, spec.skinBase, 'fin');
    // Curled fingers wrapping across front of vertical handle (+Z)
    handGrid.fillBox(-1.2, -1.7, 2.7, 1.2, 1.2, 3.6, spec.skinBase, 'fin');
    handGrid.fillBox(-0.8, -1.4, 3.4, 0.8, 0.9, 3.8, spec.skinShade, 'fin');
    // Thumb braced cleanly on top of the handle
    handGrid.fillBox(-0.9, 1.3, 0.9, 1.1, 2.2, 3.0, spec.skinLight, 'fin');
  } else {
    handGrid.fillEllipsoid(0, 0, 0, 1.65 * th, 1.65 * th, 1.65 * th, spec.skinBase, 'fin');
    let fistOff: [number, number, number];
    if (spec.pose === 'spearRaised') {
      fistOff = [0, 1.0, 0.5];
    } else if (spec.pose === 'lanternForward') {
      fistOff = [0, 0.6, 0.6];
    } else {
      fistOff = [0, 0, 0.8];
    }
    const [hx, hy, hz] = fistOff;
    handGrid.fillBox(hx - 1, hy - 1, hz - 1, hx + 1, hy + 1, hz + 1, spec.skinLight, 'fin');
    handGrid.set(hx, hy + 1, hz + 1, spec.skinBase, 'fin');
    handGrid.set(hx - dir, hy, hz + 1, spec.skinShade, 'fin');
  }

  return { shoulderGrid, armGrid, elbowGrid, handGrid, metrics };
}

export interface ArticulatedSplineArmConfig {
  side: -1 | 1;
  skinBase: number;
  skinLight: number;
  cuffColor: number;
  cuffFinish?: MythicFinish;
  cuffZRange?: [number, number];
  cuffYRange?: [number, number];
  shoulderCapRadius?: number;
  upperPts: readonly VoxelSplinePoint[]; // relative to shoulder (start (0,0,0), end at elbow)
  forearmPts: readonly VoxelSplinePoint[]; // relative to shoulder (start at elbow, end at wrist)
  handRadius?: number;
}

/**
 * Splits a custom spline-sculpted deity arm (Mayari / Lakapati) cleanly into
 * shoulder clavicle cap, upper arm, elbow forearm, and wrist hand grids.
 */
export function buildArticulatedSplineArm(
  cfg: ArticulatedSplineArmConfig
): ArticulatedArmSegments & { elbow: [number, number, number]; wristFromElbow: [number, number, number]; handOriginFromShoulder: [number, number, number] } {
  const elbowEnd = cfg.upperPts[cfg.upperPts.length - 1];
  const wristEnd = cfg.forearmPts[cfg.forearmPts.length - 1];
  const elbow: [number, number, number] = [elbowEnd.x, elbowEnd.y, elbowEnd.z];
  const handOrigin: [number, number, number] = [wristEnd.x, wristEnd.y, wristEnd.z];
  const wristFromElbow: [number, number, number] = [
    handOrigin[0] - elbow[0],
    handOrigin[1] - elbow[1],
    handOrigin[2] - elbow[2],
  ];

  const shoulderGrid = new VoxelSculptGrid();
  const armGrid = new VoxelSculptGrid();
  const elbowGrid = new VoxelSculptGrid();
  const handGrid = new VoxelSculptGrid();

  const shCapR = cfg.shoulderCapRadius ?? 2.25;
  shoulderGrid.fillTaperedSegment(
    -cfg.side * 1.0,
    0.2,
    0,
    cfg.side * 1.0,
    0,
    0,
    shCapR,
    shCapR * 0.92,
    shCapR,
    shCapR,
    shCapR * 0.92,
    shCapR,
    cfg.skinLight,
    'fin',
    0.45
  );

  armGrid.fillSpline(
    cfg.upperPts,
    (x, y) => (y > -2 || x * cfg.side > 1.8 ? cfg.skinLight : cfg.skinBase),
    'fin',
    8
  );
  armGrid.fillEllipsoid(cfg.side * 0.2, 0.2, 0, shCapR + 0.1, shCapR - 0.1, shCapR + 0.1, cfg.skinLight, 'fin');

  const shiftedForearm: VoxelSplinePoint[] = cfg.forearmPts.map((pt) => ({
    ...pt,
    x: pt.x - elbow[0],
    y: pt.y - elbow[1],
    z: pt.z - elbow[2],
  }));
  elbowGrid.fillSpline(
    shiftedForearm,
    (x, y, z) => {
      const sx = x + elbow[0];
      const sy = y + elbow[1];
      const sz = z + elbow[2];
      const inCuffZ = cfg.cuffZRange ? sz >= cfg.cuffZRange[0] && sz <= cfg.cuffZRange[1] : false;
      const inCuffY = cfg.cuffYRange ? sy >= cfg.cuffYRange[0] && sy <= cfg.cuffYRange[1] : true;
      if (cfg.cuffZRange && inCuffZ && inCuffY) return cfg.cuffColor;
      if (!cfg.cuffZRange && cfg.cuffYRange && inCuffY) return cfg.cuffColor;
      return sy > -2 || sx * cfg.side > 1.8 ? cfg.skinLight : cfg.skinBase;
    },
    (_x, y, z) => {
      const sy = y + elbow[1];
      const sz = z + elbow[2];
      const inCuffZ = cfg.cuffZRange ? sz >= cfg.cuffZRange[0] && sz <= cfg.cuffZRange[1] : false;
      const inCuffY = cfg.cuffYRange ? sy >= cfg.cuffYRange[0] && sy <= cfg.cuffYRange[1] : true;
      if ((cfg.cuffZRange && inCuffZ && inCuffY) || (!cfg.cuffZRange && cfg.cuffYRange && inCuffY)) {
        return cfg.cuffFinish ?? 'brass';
      }
      return 'fin';
    },
    8
  );

  const hr = cfg.handRadius ?? 1.45;
  handGrid.fillEllipsoid(0, 0, 0, hr, hr, hr, cfg.skinBase, 'fin');

  return {
    shoulderGrid,
    armGrid,
    elbowGrid,
    handGrid,
    elbow,
    wristFromElbow,
    handOriginFromShoulder: handOrigin,
  };
}

/**
 * Sculpted cervical neck column connecting torso upper chest socket cleanly into head base.
 */
export function buildMythicNeckGrid(skinBase: number, skinLight: number, isMaleWarlord: boolean): VoxelSculptGrid {
  const neckGrid = new VoxelSculptGrid();
  const rBottomX = isMaleWarlord ? 3.4 : 2.6;
  const rBottomZ = isMaleWarlord ? 3.1 : 2.4;
  const rTopX = isMaleWarlord ? 3.0 : 2.3;
  const rTopZ = isMaleWarlord ? 2.8 : 2.2;
  neckGrid.fillTaperedSegment(
    0,
    -1.0,
    0,
    0,
    5.5,
    0.2,
    rBottomX,
    1.2,
    rBottomZ,
    rTopX,
    1.2,
    rTopZ,
    (_x, _y, z) => (z > 1 ? skinLight : skinBase),
    'fin',
    0.45
  );
  return neckGrid;
}

export interface HumanoidMythicRigSetup {
  id: HumanoidMythicId;
  config: MythicBuilderConfig;
  stanceWidth: number;
  hipY?: number; // default 40
  kneeY?: number; // default 22
  ankleY?: number; // default 4
  neckYInTorso: number; // 18 for Apolaki/Sidapa, 17.5 for Mayari/Lakapati/Lalahon
  headYInNeck?: number; // default 4.0 -> 22.0 or 21.5 above torso!
  leftShoulderPosInTorso: [number, number, number];
  rightShoulderPosInTorso: [number, number, number];
  leftElbowPosInArm: [number, number, number];
  leftWristFromElbow: [number, number, number];
  rightElbowPosInArm: [number, number, number];
  rightWristFromElbow: [number, number, number];
  buildPelvis: () => VoxelSculptGrid;
  buildLeftLeg: () => ArticulatedLegSegments;
  buildRightLeg: () => ArticulatedLegSegments;
  buildTorso: () => VoxelSculptGrid;
  buildNeck: () => VoxelSculptGrid;
  buildHeadPack: () => {
    headGrid: VoxelSculptGrid;
    eyesOpenGrid: VoxelSculptGrid;
    eyesClosedGrid: VoxelSculptGrid;
  };
  buildLeftArm: () => ArticulatedArmSegments;
  buildRightArm: () => ArticulatedArmSegments;
  /** Optional extra mounted props with per-frame animation hook */
  attachExtras?: (ctx: {
    U: number;
    bodyPivot: THREE.Group;
    hipPivot: THREE.Group;
    waistPivot: THREE.Group;
    neckPivot: THREE.Group;
    headPivot: THREE.Group;
    leftShoulderPivot: THREE.Group;
    leftArmPivot: THREE.Group;
    leftElbowPivot: THREE.Group;
    leftHandPivot: THREE.Group;
    rightShoulderPivot: THREE.Group;
    rightArmPivot: THREE.Group;
    rightElbowPivot: THREE.Group;
    rightHandPivot: THREE.Group;
    torsoChain: readonly THREE.Object3D[];
    headChain: readonly THREE.Object3D[];
    leftArmChain: readonly THREE.Object3D[];
    rightArmChain: readonly THREE.Object3D[];
    attachSlot: (
      parent: THREE.Object3D,
      buildGrid: () => VoxelSculptGrid,
      groundCheck: boolean
    ) => MythicAttachedSlotResult;
    relOffset: typeof relOffset;
  }) => {
    onAnimate?: (
      dt: number,
      elapsed: number,
      motion?: {
        animState: MythicAnimationState;
        walkBlend: number;
        attackBlend: number;
        attackStrike: number;
        defeatDrop: number;
        windBackBoost: number;
      }
    ) => void;
  };
  locomotionMode?: 'march' | 'stride' | 'glide' | 'malong';
  attackStyle?: 'spearThrust' | 'staffCast' | 'emberHurl' | 'scepterBeam' | 'sheafCast';
  beatPeaks?: readonly number[];
  /** Base idle joint overrides */
  basePose?: {
    leftArmRotX?: number;
    leftArmRotY?: number;
    leftArmRotZ?: number;
    leftElbowRotX?: number;
    rightArmRotX?: number;
    rightArmRotY?: number;
    rightArmRotZ?: number;
    rightElbowRotX?: number;
    leftLegRotX?: number;
    leftKneeRotX?: number;
    leftFootRotX?: number;
    rightLegRotX?: number;
    rightKneeRotX?: number;
    rightFootRotX?: number;
  };
  emissiveBaseIntensity: number;
  emissivePulseAmp: number;
  emissivePulseSpeed: number;
}

interface GroundCheckNode {
  mesh: THREE.Mesh;
  points: readonly THREE.Vector3[];
}

const _tmpCorner = new THREE.Vector3();
const _tmpMatrix = new THREE.Matrix4();
const _rootInvMatrix = new THREE.Matrix4();

/**
 * Constructs a full 18-bone biomechanical humanoid Mythic Hero rig with stationary plinth,
 * cached prototype geometries, zero coplanar overlaps, per-frame dynamic floor clamping,
 * and gentle idle animation only.
 */
export function buildHumanoidMythicHero(setup: HumanoidMythicRigSetup): MythicHeroVisual {
  const U = MYTHIC_MICRO_U;
  const scaffold = createMythicScaffold(setup.config);
  const { rootBody, attachVoxelGridLazy, materials, shadowMesh } = scaffold;

  const hipY = setup.hipY ?? 40;
  const kneeY = setup.kneeY ?? 22;
  const ankleY = setup.ankleY ?? 4;
  const headYInNeck = setup.headYInNeck ?? 4.0;
  const hipX = setup.stanceWidth * 0.88;
  const kneeX = setup.stanceWidth;
  const baseBodyY = 0.52 * U;

  // Ground-check nodes strictly track articulated meshes inside bodyPivot (never stationary plinth)
  const groundCheckNodes: GroundCheckNode[] = [];
  const registerGroundSlot = (
    parent: THREE.Object3D,
    buildGrid: () => VoxelSculptGrid,
    groundCheck = true
  ): MythicAttachedSlotResult => {
    const res = attachVoxelGridLazy(parent, buildGrid, U);
    if (groundCheck && res.extremePoints.length > 0) {
      if (res.pbrMesh) groundCheckNodes.push({ mesh: res.pbrMesh, points: res.extremePoints });
      if (res.emissiveMesh) groundCheckNodes.push({ mesh: res.emissiveMesh, points: res.extremePoints });
    }
    return res;
  };

  // 1. Articulated Body Root (clamped per frame so minY >= 0.003)
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'bodyPivot';
  bodyPivot.position.set(0, baseBodyY, 0);
  rootBody.add(bodyPivot);

  // 3. Hip / Pelvis Pivot
  const hipPivot = new THREE.Group();
  hipPivot.name = 'hipPivot';
  {
    const f = SLOT_FRACS.hip;
    hipPivot.position.set(f[0] * U, (hipY + f[1]) * U, f[2] * U);
  }
  registerGroundSlot(hipPivot, setup.buildPelvis);
  bodyPivot.add(hipPivot);

  // 4. Waist / Torso Pivot
  const waistPivot = new THREE.Group();
  waistPivot.name = 'waistPivot';
  {
    const off = relOffset('waist', 'hip', U);
    waistPivot.position.set(off[0], (44 - hipY) * U + off[1], off[2]);
  }
  registerGroundSlot(waistPivot, setup.buildTorso);
  hipPivot.add(waistPivot);

  // 5. Cervical Neck Pivot -> Head Pivot
  const neckPivot = new THREE.Group();
  neckPivot.name = 'neckPivot';
  {
    const off = relOffset('neck', 'waist', U);
    neckPivot.position.set(off[0], setup.neckYInTorso * U + off[1], off[2]);
  }
  registerGroundSlot(neckPivot, setup.buildNeck);
  waistPivot.add(neckPivot);

  let cachedHeadPack: ReturnType<HumanoidMythicRigSetup['buildHeadPack']> | null = null;
  const getHeadPack = () => {
    if (!cachedHeadPack) cachedHeadPack = setup.buildHeadPack();
    return cachedHeadPack;
  };

  const headPivot = new THREE.Group();
  headPivot.name = 'headPivot';
  {
    const off = relOffset('head', 'neck', U);
    headPivot.position.set(off[0], headYInNeck * U + off[1], off[2]);
  }
  registerGroundSlot(headPivot, () => getHeadPack().headGrid);

  const eyesOpenGroup = new THREE.Group();
  eyesOpenGroup.name = 'eyesOpenGroup';
  {
    const off = relOffset('eyesOpen', 'head', U);
    eyesOpenGroup.position.set(off[0], off[1], off[2]);
  }
  registerGroundSlot(eyesOpenGroup, () => getHeadPack().eyesOpenGrid, false);

  const eyesClosedGroup = new THREE.Group();
  eyesClosedGroup.name = 'eyesClosedGroup';
  {
    const off = relOffset('eyesClosed', 'head', U);
    eyesClosedGroup.position.set(off[0], off[1], off[2]);
  }
  registerGroundSlot(eyesClosedGroup, () => getHeadPack().eyesClosedGrid, false);
  eyesClosedGroup.visible = false;

  headPivot.add(eyesOpenGroup, eyesClosedGroup);
  neckPivot.add(headPivot);

  // 6. Left Leg Hierarchy: leftLegPivot -> leftKneePivot -> leftFootPivot
  let cachedLeftLeg: ArticulatedLegSegments | null = null;
  const getLeftLeg = () => {
    if (!cachedLeftLeg) cachedLeftLeg = setup.buildLeftLeg();
    return cachedLeftLeg;
  };
  const leftLegPivot = new THREE.Group();
  leftLegPivot.name = 'leftLegPivot';
  {
    const off = relOffset('leftThigh', 'hip', U);
    leftLegPivot.position.set(hipX * U + off[0], off[1], off[2]);
  }
  registerGroundSlot(leftLegPivot, () => getLeftLeg().thighGrid);
  hipPivot.add(leftLegPivot);

  const leftKneePivot = new THREE.Group();
  leftKneePivot.name = 'leftKneePivot';
  {
    const off = relOffset('leftShin', 'leftThigh', U);
    leftKneePivot.position.set((kneeX - hipX) * U + off[0], (kneeY - hipY) * U + off[1], off[2]);
  }
  registerGroundSlot(leftKneePivot, () => getLeftLeg().shinGrid);
  leftLegPivot.add(leftKneePivot);

  const leftFootPivot = new THREE.Group();
  leftFootPivot.name = 'leftFootPivot';
  {
    const off = relOffset('leftFoot', 'leftShin', U);
    leftFootPivot.position.set(off[0], (ankleY - kneeY) * U + off[1], off[2]);
  }
  registerGroundSlot(leftFootPivot, () => getLeftLeg().footGrid);
  leftKneePivot.add(leftFootPivot);

  // 7. Right Leg Hierarchy: rightLegPivot -> rightKneePivot -> rightFootPivot
  let cachedRightLeg: ArticulatedLegSegments | null = null;
  const getRightLeg = () => {
    if (!cachedRightLeg) cachedRightLeg = setup.buildRightLeg();
    return cachedRightLeg;
  };
  const rightLegPivot = new THREE.Group();
  rightLegPivot.name = 'rightLegPivot';
  {
    const off = relOffset('rightThigh', 'hip', U);
    rightLegPivot.position.set(-hipX * U + off[0], off[1], off[2]);
  }
  registerGroundSlot(rightLegPivot, () => getRightLeg().thighGrid);
  hipPivot.add(rightLegPivot);

  const rightKneePivot = new THREE.Group();
  rightKneePivot.name = 'rightKneePivot';
  {
    const off = relOffset('rightShin', 'rightThigh', U);
    rightKneePivot.position.set((-kneeX + hipX) * U + off[0], (kneeY - hipY) * U + off[1], off[2]);
  }
  registerGroundSlot(rightKneePivot, () => getRightLeg().shinGrid);
  rightLegPivot.add(rightKneePivot);

  const rightFootPivot = new THREE.Group();
  rightFootPivot.name = 'rightFootPivot';
  {
    const off = relOffset('rightFoot', 'rightShin', U);
    rightFootPivot.position.set(off[0], (ankleY - kneeY) * U + off[1], off[2]);
  }
  registerGroundSlot(rightFootPivot, () => getRightLeg().footGrid);
  rightKneePivot.add(rightFootPivot);

  // 8. Left Arm Hierarchy: leftShoulderPivot -> leftArmPivot -> leftElbowPivot -> leftHandPivot
  let cachedLeftArm: ArticulatedArmSegments | null = null;
  const getLeftArm = () => {
    if (!cachedLeftArm) cachedLeftArm = setup.buildLeftArm();
    return cachedLeftArm;
  };
  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.name = 'leftShoulderPivot';
  {
    const off = relOffset('leftShoulder', 'waist', U);
    leftShoulderPivot.position.set(
      (setup.leftShoulderPosInTorso[0] - 1.0) * U + off[0],
      setup.leftShoulderPosInTorso[1] * U + off[1],
      setup.leftShoulderPosInTorso[2] * U + off[2]
    );
  }
  registerGroundSlot(leftShoulderPivot, () => getLeftArm().shoulderGrid);
  waistPivot.add(leftShoulderPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.name = 'leftArmPivot';
  {
    const off = relOffset('leftArm', 'leftShoulder', U);
    leftArmPivot.position.set(1.0 * U + off[0], off[1], off[2]);
  }
  registerGroundSlot(leftArmPivot, () => getLeftArm().armGrid);
  leftShoulderPivot.add(leftArmPivot);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.name = 'leftElbowPivot';
  {
    const off = relOffset('leftElbow', 'leftArm', U);
    leftElbowPivot.position.set(
      setup.leftElbowPosInArm[0] * U + off[0],
      setup.leftElbowPosInArm[1] * U + off[1],
      setup.leftElbowPosInArm[2] * U + off[2]
    );
  }
  registerGroundSlot(leftElbowPivot, () => getLeftArm().elbowGrid);
  leftArmPivot.add(leftElbowPivot);

  const leftHandPivot = new THREE.Group();
  leftHandPivot.name = 'leftHandPivot';
  {
    const off = relOffset('leftHand', 'leftElbow', U);
    leftHandPivot.position.set(
      setup.leftWristFromElbow[0] * U + off[0],
      setup.leftWristFromElbow[1] * U + off[1],
      setup.leftWristFromElbow[2] * U + off[2]
    );
  }
  registerGroundSlot(leftHandPivot, () => getLeftArm().handGrid);
  leftElbowPivot.add(leftHandPivot);

  // 9. Right Arm Hierarchy: rightShoulderPivot -> rightArmPivot -> rightElbowPivot -> rightHandPivot
  let cachedRightArm: ArticulatedArmSegments | null = null;
  const getRightArm = () => {
    if (!cachedRightArm) cachedRightArm = setup.buildRightArm();
    return cachedRightArm;
  };
  const rightShoulderPivot = new THREE.Group();
  rightShoulderPivot.name = 'rightShoulderPivot';
  {
    const off = relOffset('rightShoulder', 'waist', U);
    rightShoulderPivot.position.set(
      (setup.rightShoulderPosInTorso[0] + 1.0) * U + off[0],
      setup.rightShoulderPosInTorso[1] * U + off[1],
      setup.rightShoulderPosInTorso[2] * U + off[2]
    );
  }
  registerGroundSlot(rightShoulderPivot, () => getRightArm().shoulderGrid);
  waistPivot.add(rightShoulderPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.name = 'rightArmPivot';
  {
    const off = relOffset('rightArm', 'rightShoulder', U);
    rightArmPivot.position.set(-1.0 * U + off[0], off[1], off[2]);
  }
  registerGroundSlot(rightArmPivot, () => getRightArm().armGrid);
  rightShoulderPivot.add(rightArmPivot);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.name = 'rightElbowPivot';
  {
    const off = relOffset('rightElbow', 'rightArm', U);
    rightElbowPivot.position.set(
      setup.rightElbowPosInArm[0] * U + off[0],
      setup.rightElbowPosInArm[1] * U + off[1],
      setup.rightElbowPosInArm[2] * U + off[2]
    );
  }
  registerGroundSlot(rightElbowPivot, () => getRightArm().elbowGrid);
  rightArmPivot.add(rightElbowPivot);

  const rightHandPivot = new THREE.Group();
  rightHandPivot.name = 'rightHandPivot';
  {
    const off = relOffset('rightHand', 'rightElbow', U);
    rightHandPivot.position.set(
      setup.rightWristFromElbow[0] * U + off[0],
      setup.rightWristFromElbow[1] * U + off[1],
      setup.rightWristFromElbow[2] * U + off[2]
    );
  }
  registerGroundSlot(rightHandPivot, () => getRightArm().handGrid);
  rightElbowPivot.add(rightHandPivot);

  // 10. Hero-specific articulated prop mounts (sunRack, haloGroup, moonOrb, lanternGroup, flameSpiral, capes)
  const torsoChain: readonly THREE.Object3D[] = [bodyPivot, hipPivot, waistPivot];
  const headChain: readonly THREE.Object3D[] = [bodyPivot, hipPivot, waistPivot, neckPivot, headPivot];
  const leftArmChain: readonly THREE.Object3D[] = [
    bodyPivot,
    hipPivot,
    waistPivot,
    leftShoulderPivot,
    leftArmPivot,
    leftElbowPivot,
    leftHandPivot,
  ];
  const rightArmChain: readonly THREE.Object3D[] = [
    bodyPivot,
    hipPivot,
    waistPivot,
    rightShoulderPivot,
    rightArmPivot,
    rightElbowPivot,
    rightHandPivot,
  ];
  const extras = setup.attachExtras?.({
    U,
    bodyPivot,
    hipPivot,
    waistPivot,
    neckPivot,
    headPivot,
    leftShoulderPivot,
    leftArmPivot,
    leftElbowPivot,
    leftHandPivot,
    rightShoulderPivot,
    rightArmPivot,
    rightElbowPivot,
    rightHandPivot,
    torsoChain,
    headChain,
    leftArmChain,
    rightArmChain,
    attachSlot: (parent, buildGrid, groundCheck) => registerGroundSlot(parent, buildGrid, groundCheck),
    relOffset,
  });

  // Dynamic per-frame floor clamp inside rootBody space (minY >= 0.003 -> world >= podiumCenter.y + 0.003)
  const computeBodyFloorClampY = (desiredBodyY: number): number => {
    bodyPivot.position.y = desiredBodyY;
    rootBody.updateMatrixWorld(true);
    _rootInvMatrix.copy(rootBody.matrixWorld).invert();

    let minLocalY = Infinity;
    for (let n = 0; n < groundCheckNodes.length; n++) {
      const node = groundCheckNodes[n];
      if (!node.mesh.visible) continue;
      _tmpMatrix.multiplyMatrices(_rootInvMatrix, node.mesh.matrixWorld);
      const pts = node.points;
      for (let i = 0; i < pts.length; i++) {
        _tmpCorner.copy(pts[i]).applyMatrix4(_tmpMatrix);
        if (_tmpCorner.y < minLocalY) {
          minLocalY = _tmpCorner.y;
        }
      }
    }
    if (!Number.isFinite(minLocalY) || minLocalY >= 0.016) {
      return desiredBodyY;
    }
    return desiredBodyY + (0.016 - minLocalY);
  };

  const bp = setup.basePose ?? {};

  const lArmBaseX = bp.leftArmRotX ?? 0;
  const lArmBaseY = bp.leftArmRotY ?? 0;
  const lArmBaseZ = bp.leftArmRotZ ?? 0;
  const lElbBaseX = bp.leftElbowRotX ?? 0;

  const rArmBaseX = bp.rightArmRotX ?? 0;
  const rArmBaseY = bp.rightArmRotY ?? 0;
  const rArmBaseZ = bp.rightArmRotZ ?? 0;
  const rElbBaseX = bp.rightElbowRotX ?? 0;

  const lLegBaseX = bp.leftLegRotX ?? 0.065;
  const lKneeBaseX = bp.leftKneeRotX ?? 0.055;
  const lFootBaseX = bp.leftFootRotX ?? -0.04;

  const rLegBaseX = bp.rightLegRotX ?? -0.075;
  const rKneeBaseX = bp.rightKneeRotX ?? 0.095;
  const rFootBaseX = bp.rightFootRotX ?? -0.025;

  const resetAllJoints = () => {
    bodyPivot.position.set(0, baseBodyY, 0);
    bodyPivot.rotation.set(0, 0, 0);
    hipPivot.position.set(SLOT_FRACS.hip[0] * U, (hipY + SLOT_FRACS.hip[1]) * U, SLOT_FRACS.hip[2] * U);
    hipPivot.rotation.set(0, 0, 0);
    {
      const off = relOffset('waist', 'hip', U);
      waistPivot.position.set(off[0], (44 - hipY) * U + off[1], off[2]);
    }
    waistPivot.rotation.set(0, 0, 0);
    neckPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftShoulderPivot.rotation.set(0, 0, 0);
    rightShoulderPivot.rotation.set(0, 0, 0);
    leftArmPivot.rotation.set(lArmBaseX, lArmBaseY, lArmBaseZ);
    rightArmPivot.rotation.set(rArmBaseX, rArmBaseY, rArmBaseZ);
    leftElbowPivot.rotation.set(lElbBaseX, 0, 0);
    rightElbowPivot.rotation.set(rElbBaseX, 0, 0);
    leftHandPivot.rotation.set(0, 0, 0);
    rightHandPivot.rotation.set(0, 0, 0);
    leftLegPivot.rotation.set(lLegBaseX, 0, 0);
    leftKneePivot.rotation.set(lKneeBaseX, 0, 0);
    leftFootPivot.rotation.set(lFootBaseX, 0, 0);
    rightLegPivot.rotation.set(rLegBaseX, 0, 0);
    rightKneePivot.rotation.set(rKneeBaseX, 0, 0);
    rightFootPivot.rotation.set(rFootBaseX, 0, 0);
  };

  // Initialize neutral resting pose cleanly
  resetAllJoints();
  extras?.onAnimate?.(0, 0);
  bodyPivot.position.y = computeBodyFloorClampY(baseBodyY);

  const locomotionMode = setup.locomotionMode ?? 'stride';
  const attackStyle = setup.attackStyle ?? 'staffCast';
  const beatPeaks = setup.beatPeaks ?? [0.46];
  const baseShadowR = setup.config.shadowRadius ?? 5.0;
  const attackEnv = { anticipation: 0, strike: 0, recoil: 0, progress: 0, beatIndex: 0 };
  const motionInfo = {
    animState: 'idle' as MythicAnimationState,
    walkBlend: 0,
    attackBlend: 0,
    attackStrike: 0,
    defeatDrop: 0,
    windBackBoost: 0,
  };
  let walkBlend = 0;
  let attackBlend = 0;
  let defeatBlend = 0;

  const applyAnimatedPose = (
    dt: number,
    elapsed: number,
    animState: MythicAnimationState,
    animElapsed: number
  ) => {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    const damp = (cur: number, tgt: number, rate: number) =>
      safeDt <= 0 ? tgt : cur + (tgt - cur) * (1 - Math.exp(-rate * safeDt));

    walkBlend = damp(walkBlend, animState === 'walk' ? 1 : 0, 10.5);
    attackBlend = damp(attackBlend, animState === 'attack' ? 1 : 0, 15.0);
    defeatBlend = damp(defeatBlend, animState === 'defeat' ? 1 : 0, 8.0);
    const defeatDrop =
      animState === 'defeat' ? Math.min(1, animElapsed / 0.52) * defeatBlend : defeatBlend;

    resetAllJoints();

    const breath = Math.sin(elapsed * 2.0);
    const breathLag = Math.sin(elapsed * 2.0 - 0.55);
    const neckLag = Math.sin(elapsed * 2.0 - 0.95);
    const sway = Math.sin(elapsed * 1.15);
    const idleScale = Math.max(0, 1 - defeatDrop * 0.9);

    let desiredBodyY = baseBodyY;
    let bodyRotZ = 0;
    let hipRotX = 0;
    let hipRotY = sway * 0.025 * idleScale;
    let hipRotZ = Math.cos(elapsed * 1.15) * 0.014 * idleScale;
    let waistYOffset = breath * 0.35 * idleScale;
    let waistRotX = breath * 0.025 * idleScale;
    let waistRotY = -sway * 0.02 * idleScale;
    let waistRotZ = 0;

    let lShoulZ = breathLag * 0.02 * idleScale;
    let rShoulZ = -breathLag * 0.02 * idleScale;
    let lArmX = lArmBaseX + Math.cos(elapsed * 1.45) * 0.04 * idleScale;
    let lArmY = lArmBaseY + Math.sin(elapsed * 1.2) * 0.035 * idleScale;
    let lArmZ = lArmBaseZ;
    let lElbX = lElbBaseX - breathLag * 0.04 * idleScale;
    let rArmX = rArmBaseX + Math.sin(elapsed * 1.55) * 0.045 * idleScale;
    let rArmY = rArmBaseY;
    let rArmZ = rArmBaseZ;
    let rElbX = rElbBaseX - breathLag * 0.04 * idleScale;
    let lHandX = -breathLag * 0.03 * idleScale;
    let rHandX = breathLag * 0.035 * idleScale;

    let neckRotX = -breathLag * 0.022 * idleScale;
    let neckRotY = Math.sin(elapsed * 0.85) * 0.03 * idleScale;
    let headRotX = -neckLag * 0.02 * idleScale;
    let headRotY = Math.sin(elapsed * 0.85) * 0.065 * idleScale;

    let lLegX = lLegBaseX;
    let lKneeX = lKneeBaseX;
    let lFootX = lFootBaseX;
    let rLegX = rLegBaseX;
    let rKneeX = rKneeBaseX;
    let rFootX = rFootBaseX;
    let hoverShadowFactor = 1;
    let windBackBoost = 0;

    // 1. Locomotion layer ('walk')
    if (walkBlend > 0.002) {
      const w = walkBlend;
      if (locomotionMode === 'glide') {
        // Mayari: serene lunar levitation glide (elevated body, trailed gown legs, tilted scepter & flowing drapes)
        const hoverWave = Math.sin(elapsed * 2.7);
        desiredBodyY += (2.15 + hoverWave * 0.18) * w;
        hoverShadowFactor = 1 - 0.36 * w;
        hipRotX += 0.08 * w;
        waistRotX += (0.09 + Math.cos(elapsed * 2.7) * 0.03) * w;
        lLegX = lLegX * (1 - w) + (0.18 + Math.sin(elapsed * 2.2) * 0.05) * w;
        lKneeX = lKneeX * (1 - w) + (0.28 + Math.sin(elapsed * 2.2) * 0.04) * w;
        lFootX = lFootX * (1 - w) + 0.16 * w;
        rLegX = rLegX * (1 - w) + (0.26 - Math.sin(elapsed * 2.2) * 0.05) * w;
        rKneeX = rKneeX * (1 - w) + (0.36 - Math.sin(elapsed * 2.2) * 0.04) * w;
        rFootX = rFootX * (1 - w) + 0.2 * w;
        lArmX = lArmX * (1 - w) + (-0.28 + Math.sin(elapsed * 2.3) * 0.06) * w;
        lElbX = lElbX * (1 - w) + (-0.36) * w;
        rArmX = rArmX * (1 - w) + (-0.34 + Math.cos(elapsed * 2.3) * 0.05) * w;
        rArmZ = rArmZ * (1 - w) - 0.1 * w;
        rElbX = rElbX * (1 - w) + (-0.46) * w;
        headRotX += (-0.12) * w;
        windBackBoost += 0.24 * w;
      } else if (locomotionMode === 'malong') {
        // Lakapati: Malong-safe ceremonial short-stride shuffle (skirt stays unbroken!)
        const gait = elapsed * 5.2;
        const step = Math.sin(gait);
        const oppStep = -step;
        waistYOffset += Math.abs(Math.sin(gait)) * 0.35 * w;
        hipRotY = hipRotY * (1 - w) + step * 0.085 * w;
        hipRotZ = hipRotZ * (1 - w) + Math.cos(gait) * 0.032 * w;
        waistRotX += 0.05 * w;
        waistRotY = waistRotY * (1 - w) - step * 0.065 * w;
        // Constrained leg swing (<= 0.14 rad) so feet never clip through closed malong
        lLegX = lLegX * (1 - w) + step * 0.13 * w;
        rLegX = rLegX * (1 - w) + oppStep * 0.13 * w;
        lKneeX = lKneeX * (1 - w) + Math.max(0.05, Math.sin(gait + 0.7) * 0.18) * w;
        rKneeX = rKneeX * (1 - w) + Math.max(0.05, Math.sin(gait + Math.PI + 0.7) * 0.18) * w;
        lFootX = lFootX * (1 - w) - lLegX * 0.45 * w;
        rFootX = rFootX * (1 - w) - rLegX * 0.45 * w;
        // Left Banga fertility jar kept level & cradled; right Palay sheaf glides softly
        lArmX = lArmX * (1 - w) + (-0.16 + Math.cos(gait) * 0.05) * w;
        lElbX = lElbX * (1 - w) + (-0.24) * w;
        rArmX = rArmX * (1 - w) + (-0.08 + step * 0.13) * w;
        rElbX = rElbX * (1 - w) + (-0.2) * w;
        windBackBoost += 0.1 * w;
      } else {
        // Exposed-leg warriors & deities: Apolaki ('march'), Sidapa & Lalahon ('stride')
        const isMarch = locomotionMode === 'march';
        const freq = isMarch ? 6.4 : 6.0;
        const gait = elapsed * freq;
        const stride = Math.sin(gait);
        const legAmp = isMarch ? 0.44 : 0.38;
        waistYOffset += Math.abs(Math.sin(gait)) * (isMarch ? 0.52 : 0.44) * w;
        hipRotY = hipRotY * (1 - w) + stride * 0.12 * w;
        hipRotZ = hipRotZ * (1 - w) + Math.cos(gait) * 0.045 * w;
        waistRotX += (isMarch ? 0.11 : 0.09) * w;
        waistRotY = waistRotY * (1 - w) - stride * 0.11 * w;

        // Anatomically grounded leg swing: negative = swing thigh forward, knee bends strictly >= 0 back
        lLegX = lLegX * (1 - w) + (-stride * legAmp) * w;
        rLegX = rLegX * (1 - w) + (stride * legAmp) * w;
        const lKneeBend = Math.max(0.04, 0.24 - Math.cos(gait) * 0.28 + Math.max(0, stride) * 0.26);
        const rKneeBend = Math.max(0.04, 0.24 + Math.cos(gait) * 0.28 + Math.max(0, -stride) * 0.26);
        lKneeX = lKneeX * (1 - w) + lKneeBend * w;
        rKneeX = rKneeX * (1 - w) + rKneeBend * w;
        lFootX = lFootX * (1 - w) + (stride * 0.15 - lKneeBend * 0.35) * w;
        rFootX = rFootX * (1 - w) + (-stride * 0.15 - rKneeBend * 0.35) * w;

        if (isMarch) {
          // Apolaki: guard left Kalasag shield angled forward, swing Sun-Spear steadily on right
          lArmX = lArmX * (1 - w) + (-0.28 + stride * 0.12) * w;
          lArmY = lArmY * (1 - w) + (-0.18) * w;
          lElbX = lElbX * (1 - w) + (-0.42) * w;
          rArmX = rArmX * (1 - w) + (-0.14 - stride * 0.24) * w;
          rElbX = rElbX * (1 - w) + (-0.34) * w;
        } else {
          // Sidapa / Lalahon: natural counter-arm cadence cradling lantern/staff or fireball/glaive
          lArmX = lArmX * (1 - w) + (-0.18 + stride * 0.22) * w;
          lElbX = lElbX * (1 - w) + (-0.32) * w;
          rArmX = rArmX * (1 - w) + (-0.16 - stride * 0.24) * w;
          rElbX = rElbX * (1 - w) + (-0.32) * w;
        }
        headRotX += (-0.07) * w;
        windBackBoost += 0.18 * w;
      }
    }

    // 2. Combat Attack layer ('attack')
    attackEnv.strike = 0;
    if (attackBlend > 0.002) {
      evalBeatStrikeEnvelope(animElapsed, beatPeaks, 0.74, attackEnv);
      const a = attackBlend;
      const { anticipation, strike, recoil } = attackEnv;

      if (attackStyle === 'spearThrust') {
        // Apolaki: brace shield across torso, draw Sun-Spear far back, then drive straight thrust
        waistRotY += (-0.28 * anticipation + 0.34 * strike - 0.08 * recoil) * a;
        waistRotX += (-0.1 * anticipation + 0.2 * strike) * a;
        lArmX += (-0.35 * anticipation - 0.24 * strike) * a;
        lArmY += (-0.32 * anticipation - 0.18 * strike) * a;
        lElbX += (-0.48 * anticipation - 0.2 * strike) * a;
        rArmX += (0.52 * anticipation - 0.96 * strike + 0.16 * recoil) * a;
        rElbX += (-0.75 * anticipation - 0.12 * strike) * a;
        rHandX += (0.28 * strike) * a;
        rLegX += (-0.24 * strike) * a;
        rKneeX += (0.24 * strike) * a;
      } else if (attackStyle === 'emberHurl') {
        // Lalahon: hurl superheated magma fireball from RIGHT hand while bracing Obsidian Glaive left
        waistRotY += (-0.3 * anticipation + 0.36 * strike - 0.08 * recoil) * a;
        waistRotX += (-0.12 * anticipation + 0.18 * strike) * a;
        lArmX += (-0.24 * anticipation + 0.12 * strike) * a;
        lElbX += (-0.32) * a;
        rArmX += (0.58 * anticipation - 1.04 * strike + 0.18 * recoil) * a;
        rArmZ += (-0.34 * anticipation + 0.18 * strike) * a;
        rElbX += (-0.82 * anticipation - 0.12 * strike) * a;
        headRotY += (0.14 * anticipation - 0.14 * strike) * a;
      } else if (attackStyle === 'scepterBeam') {
        // Mayari: elevate serenely & sweep Silver Crescent Scepter forward projecting Moonbeam
        desiredBodyY += (0.48 + 0.32 * strike) * a;
        hoverShadowFactor = Math.min(hoverShadowFactor, 1 - 0.2 * a);
        waistRotY += (-0.24 * anticipation + 0.28 * strike) * a;
        waistRotX += (-0.08 * anticipation + 0.14 * strike) * a;
        lArmX += (-0.3 * anticipation - 0.18 * strike) * a;
        lElbX += (-0.36) * a;
        rArmX += (0.36 * anticipation - 0.96 * strike) * a;
        rArmZ += (-0.34 * anticipation + 0.2 * strike) * a;
        rElbX += (-0.6 * anticipation - 0.12 * strike) * a;
        windBackBoost += 0.2 * a;
      } else if (attackStyle === 'sheafCast') {
        // Lakapati: cradle Banga jar gently left while sweeping Palay harvest sheaf forward
        waistRotY += (-0.2 * anticipation + 0.24 * strike) * a;
        waistRotX += (-0.06 * anticipation + 0.12 * strike) * a;
        lArmX += (-0.22) * a;
        lElbX += (-0.35) * a;
        rArmX += (0.34 * anticipation - 0.86 * strike) * a;
        rArmZ += (-0.22 * anticipation + 0.14 * strike) * a;
        rElbX += (-0.54 * anticipation - 0.16 * strike) * a;
      } else {
        // Sidapa ('staffCast'): hold Spirit Lantern forward-left, sweep Madja-as Staff overhead forward
        waistRotY += (-0.24 * anticipation + 0.28 * strike) * a;
        waistRotX += (-0.1 * anticipation + 0.16 * strike) * a;
        lArmX += (-0.32) * a;
        lElbX += (-0.42) * a;
        rArmX += (0.44 * anticipation - 0.94 * strike) * a;
        rArmZ += (-0.26 * anticipation + 0.1 * strike) * a;
        rElbX += (-0.62 * anticipation - 0.14 * strike) * a;
      }
    }

    // 3. Defeat Collapse layer ('defeat') - grounded kneel/slump clamped cleanly >= 0.016
    if (defeatDrop > 0.002) {
      const d = defeatDrop;
      desiredBodyY -= (locomotionMode === 'malong' ? 1.55 : 2.85) * d;
      bodyRotZ += 0.14 * d;
      hipRotX += 0.28 * d;
      waistRotX += 0.58 * d;
      waistRotZ += 0.1 * d;
      neckRotX += 0.3 * d;
      headRotX += 0.46 * d;
      lShoulZ -= 0.18 * d;
      rShoulZ += 0.18 * d;
      lArmX = lArmX * (1 - d) + 0.42 * d;
      rArmX = rArmX * (1 - d) + 0.36 * d;
      lElbX = lElbX * (1 - d) - 0.34 * d;
      rElbX = rElbX * (1 - d) - 0.34 * d;

      if (locomotionMode === 'malong') {
        // Gentle bowed kneel within closed malong envelope
        lLegX = lLegX * (1 - d) - 0.22 * d;
        lKneeX = lKneeX * (1 - d) + 0.42 * d;
        rLegX = rLegX * (1 - d) + 0.14 * d;
        rKneeX = rKneeX * (1 - d) + 0.32 * d;
      } else {
        // Heroic one-knee drop collapse
        lLegX = lLegX * (1 - d) - 1.05 * d;
        lKneeX = lKneeX * (1 - d) + 1.85 * d;
        rLegX = rLegX * (1 - d) + 0.48 * d;
        rKneeX = rKneeX * (1 - d) + 1.55 * d;
        lFootX = lFootX * (1 - d) - 0.45 * d;
        rFootX = rFootX * (1 - d) + 0.38 * d;
      }
    }

    bodyPivot.rotation.z = bodyRotZ;
    hipPivot.rotation.set(hipRotX, hipRotY, hipRotZ);
    {
      const off = relOffset('waist', 'hip', U);
      waistPivot.position.set(off[0], (44 - hipY + waistYOffset) * U + off[1], off[2]);
    }
    waistPivot.rotation.set(waistRotX, waistRotY, waistRotZ);

    leftShoulderPivot.rotation.z = lShoulZ;
    rightShoulderPivot.rotation.z = rShoulZ;
    leftArmPivot.rotation.set(lArmX, lArmY, lArmZ);
    rightArmPivot.rotation.set(rArmX, rArmY, rArmZ);
    leftElbowPivot.rotation.x = lElbX;
    rightElbowPivot.rotation.x = rElbX;
    leftHandPivot.rotation.x = lHandX;
    rightHandPivot.rotation.x = rHandX;

    leftLegPivot.rotation.x = lLegX;
    leftKneePivot.rotation.x = lKneeX;
    leftFootPivot.rotation.x = lFootX;
    rightLegPivot.rotation.x = rLegX;
    rightKneePivot.rotation.x = rKneeX;
    rightFootPivot.rotation.x = rFootX;

    neckPivot.rotation.set(neckRotX, neckRotY, 0);
    headPivot.rotation.set(headRotX, headRotY, 0);

    if (extras?.onAnimate) {
      motionInfo.animState = animState;
      motionInfo.walkBlend = walkBlend;
      motionInfo.attackBlend = attackBlend;
      motionInfo.attackStrike = attackEnv.strike * attackBlend;
      motionInfo.defeatDrop = defeatDrop;
      motionInfo.windBackBoost = windBackBoost;
      extras.onAnimate(safeDt, elapsed, motionInfo);
    }

    bodyPivot.position.y = computeBodyFloorClampY(desiredBodyY);
    const sRad = baseShadowR * Math.max(0.58, hoverShadowFactor);
    shadowMesh.scale.set(sRad, 1, sRad);
    materials.emissive.emissiveIntensity = Math.max(
      0.22,
      (setup.emissiveBaseIntensity +
        Math.sin(elapsed * setup.emissivePulseSpeed) * setup.emissivePulseAmp +
        attackEnv.strike * attackBlend * 0.55) *
        (1 - defeatDrop * 0.78)
    );
  };

  return scaffold.finalize(eyesOpenGroup, eyesClosedGroup, applyAnimatedPose);
}
