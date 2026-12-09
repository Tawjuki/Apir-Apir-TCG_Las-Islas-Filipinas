import * as THREE from 'three';
import { VoxelSculptGrid, lerpHex } from './mythics/voxelGrid';
import type { MythicFinish } from './mythics/shared';
import { type BattleCardId } from './equipment';
import { getSharedUnitShowcaseMaterials } from './units/voxelRig';
import {
  buildVoxelCardGeometryByClass,
  getBattleCardClassKey,
  paintVoxelCardFaceCanvas,
} from './voxelCard';

export type PlayerHandPoseId =
  | 'idle'
  | 'hover'
  | 'pinch_card'
  | 'place_card'
  | 'chess_grip';

export interface FingerJointRig {
  proximalPivot: THREE.Group;
  midPivot: THREE.Group;
  distalPivot: THREE.Group;
}

export interface ThumbJointRig {
  basePivot: THREE.Group;
  distalPivot: THREE.Group;
}

/**
 * Hand-only anatomical joint rig (no arm/forearm segments).
 */
export interface PlayerHandRig {
  shoulderPivot: THREE.Group;
  upperArmMidPivot: THREE.Group;
  elbowPivot: THREE.Group;
  forearmMidPivot: THREE.Group;
  wristPivot: THREE.Group;
  cardAnchor: THREE.Group;
  thumb: ThumbJointRig;
  index: FingerJointRig;
  middle: FingerJointRig;
  ring: FingerJointRig;
  pinky: FingerJointRig;
}

export interface PlayerHandVisual {
  group: THREE.Group;
  rig: PlayerHandRig;
  hitMesh: THREE.Mesh;
  setHeldCardUnit: (
    unitId: BattleCardId | null,
    portraitUrls?: Partial<Record<BattleCardId, string>>
  ) => void;
  heightWorldUnits: number;
  voxelCount: number;
  partCount: number;
  setPose: (pose: PlayerHandPoseId, immediate?: boolean) => void;
  setSampleCardVisible: (visible: boolean) => void;
  triggerSwing: (
    holdCard?: boolean,
    options?: { fromGrab?: boolean; kind?: 'card' | 'chess' }
  ) => void;
  isSwinging: () => boolean;
  isSwingStartedFromGrab: () => boolean;
  getSwingProgress: () => number;
  update: (dt: number, elapsed: number, poseOverride?: PlayerHandPoseId) => void;
  dispose: () => void;
}

export interface CreatePlayerHandOptions {
  castShadow?: boolean;
  maxAnisotropy?: number;
  initialPose?: PlayerHandPoseId;
  showSampleCard?: boolean;
  tabletopArm?: boolean;
  fpsArm?: boolean;
}

export const HAND_VOXEL_CELL = 0.03;
const VOXEL_RES = 0.042 / HAND_VOXEL_CELL; // 1.4x grid resolution per axis

const SKIN_HIGHLIGHT = 0xc1865e;
const SKIN_MID = 0xad734c;
const SKIN_WARM_SHADE = 0x975f3c;
const SKIN_DEEP_SHADE = 0x824e2f;
const NAIL_TINT = 0xe6cbb4;
const PINA_CREAM = 0xf2e9d8;
const BARONG_CRIMSON = 0xb52922;
const BRASS_GOLD = 0xe5b842;
const BRASS_ANTIQUE = 0xc9922c;
const LEATHER_DARK = 0x1a2230;
const LEATHER_STITCH = 0x38465c;
const PEARL_GEM = 0xfff5d6;
const SANCTUARY_TEAL_GEM = 0x4de0dc;

export interface JointAngleSet {
  shoulder: [number, number, number];
  upperArmMid: [number, number, number];
  elbow: [number, number, number];
  forearmMid: [number, number, number];
  wrist: [number, number, number];
  thumbBase: [number, number, number];
  thumbDistal: number;
  index: [number, number, number, number]; // [spreadZ, proxX, midX, distX]
  middle: [number, number, number, number];
  ring: [number, number, number, number];
  pinky: [number, number, number, number];
}

const HAND_POSE_PRESETS: Record<PlayerHandPoseId, JointAngleSet> = {
  idle: {
    shoulder: [0, 0, 0],
    upperArmMid: [0, 0, 0],
    elbow: [0, 0, 0],
    forearmMid: [0, 0, 0],
    wrist: [-0.24, -0.06, 0.04],
    thumbBase: [-0.18, -0.58, 0.34],
    thumbDistal: -0.22,
    index: [0.05, -0.12, -0.14, -0.1],
    middle: [0.01, -0.32, -0.42, -0.26],
    ring: [-0.03, -0.52, -0.66, -0.42],
    pinky: [-0.08, -0.66, -0.8, -0.52],
  },
  hover: {
    shoulder: [0, 0, 0],
    upperArmMid: [0, 0, 0],
    elbow: [0, 0, 0],
    forearmMid: [0, 0, 0],
    wrist: [-0.26, -0.04, 0.02],
    thumbBase: [-0.22, -0.66, 0.34],
    thumbDistal: -0.26,
    index: [0.06, -0.1, -0.12, -0.08],
    middle: [0.01, -0.36, -0.46, -0.3],
    ring: [-0.04, -0.58, -0.72, -0.48],
    pinky: [-0.09, -0.72, -0.86, -0.58],
  },
  pinch_card: {
    shoulder: [0, 0, 0],
    upperArmMid: [0, 0, 0],
    elbow: [0, 0, 0],
    forearmMid: [0, 0, 0],
    wrist: [-0.04, 0.08, 0.02],
    // Sideway right-hand pinch: upright thumb pad on front bezel directly opposite curled index (pointy) finger pad on back.
    thumbBase: [-0.04, -1.36, 0.52],
    thumbDistal: -0.06,
    index: [-0.48, -1.04, -1.72, -1.06],
    middle: [-0.08, -1.26, -1.52, -1.12],
    ring: [-0.05, -1.4, -1.5, -1.08],
    pinky: [-0.06, -1.5, -1.42, -1.02],
  },
  place_card: {
    shoulder: [0, 0, 0],
    upperArmMid: [0, 0, 0],
    elbow: [0, 0, 0],
    forearmMid: [0, 0, 0],
    wrist: [-0.22, 0.0, 0.04],
    thumbBase: [-0.18, -0.48, 0.28],
    thumbDistal: -0.18,
    index: [0.04, -0.22, -0.26, -0.18],
    middle: [0.0, -0.26, -0.3, -0.2],
    ring: [-0.04, -0.62, -0.76, -0.5],
    pinky: [-0.08, -0.76, -0.9, -0.58],
  },
  chess_grip: {
    shoulder: [0, 0, 0],
    upperArmMid: [0, 0, 0],
    elbow: [0, 0, 0],
    forearmMid: [0, 0, 0],
    wrist: [-0.2, -0.18, -0.04],
    thumbBase: [-0.56, -0.76, 0.1],
    thumbDistal: -0.42,
    index: [0.03, -0.54, -0.7, -0.44],
    middle: [-0.01, -0.5, -0.66, -0.42],
    ring: [-0.04, -0.84, -0.96, -0.64],
    pinky: [-0.09, -0.94, -1.04, -0.7],
  },
};

export function evaluateHandPosePreset(pose: PlayerHandPoseId): JointAngleSet {
  return HAND_POSE_PRESETS[pose];
}

export interface MinecraftFpsArmTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  pose: PlayerHandPoseId;
}

export function evaluateMinecraftSwingCurve(swingProgress: number): {
  swingSin: number;
  swingSqSin: number;
  swingDouble: number;
} {
  const p = Math.max(0, Math.min(1, swingProgress));
  return {
    swingSin: Math.sin(Math.sqrt(p) * Math.PI),
    swingSqSin: Math.sin(p * p * Math.PI),
    swingDouble: Math.sin(p * Math.PI),
  };
}

export type CursorHandMode =
  | 'idle_cursor'
  | 'hover_ally'
  | 'hold_card'
  | 'grab_carry'
  | 'grab_release'
  | 'card_place';

export function evaluateMinecraftFpsArmPose(opts: {
  aspect: number;
  fovDeg: number;
  swingProgress: number;
  elapsed: number;
  slotsAnchored?: boolean;
  clickTilt?: number;
}): MinecraftFpsArmTransform {
  const safeAspect = Math.max(0.75, Math.min(2.6, opts.aspect || 16 / 9));
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((opts.fovDeg || 46) * 0.5));
  const refDepth = 1.66;
  const halfH = refDepth * tanHalfFov;
  const halfW = halfH * safeAspect;

  const { swingSin, swingSqSin, swingDouble } = evaluateMinecraftSwingCurve(opts.swingProgress);
  const tilt = THREE.MathUtils.clamp(opts.clickTilt ?? 0, 0, 1);
  const idleBobY = Math.sin(opts.elapsed * 2.15) * 0.01;
  const idleBobX = Math.cos(opts.elapsed * 1.45) * 0.007;

  const baseX = opts.slotsAnchored ? halfW * 0.42 : halfW * 0.38;
  const baseY = opts.slotsAnchored ? -halfH * 0.42 : -halfH * 0.36;
  const baseZ = -1.66;

  const posX = baseX + idleBobX - halfW * 0.08 * swingSin - 0.03 * tilt;
  const posY =
    baseY + idleBobY + halfH * 0.1 * swingDouble - halfH * 0.06 * swingSqSin - 0.03 * tilt;
  const posZ = baseZ - 0.14 * swingSin - 0.04 * tilt;

  const rotX = -0.58 - 0.1 * swingSin - 0.1 * tilt;
  const rotY = 0.22 + 0.08 * swingSin;
  const rotZ = 0.34 + 0.06 * swingSqSin + 0.06 * tilt;

  const pose: PlayerHandPoseId =
    opts.swingProgress > 0.02 && opts.swingProgress < 0.72 ? 'place_card' : 'hover';

  return {
    position: [posX, posY, posZ],
    rotation: [rotX, rotY, rotZ],
    scale: opts.slotsAnchored ? 0.52 : 0.56,
    pose,
  };
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const span = Math.max(1e-5, edge1 - edge0);
  const t = THREE.MathUtils.clamp((x - edge0) / span, 0, 1);
  return t * t * (3 - 2 * t);
}

const _cursorAnchorVec = new THREE.Vector3();
const _cursorSegVec = new THREE.Vector3();
const _cursorRootQuat = new THREE.Quaternion();
const _cursorWristQuat = new THREE.Quaternion();
const _cursorProxQuat = new THREE.Quaternion();
const _cursorMidQuat = new THREE.Quaternion();
const _cursorDistQuat = new THREE.Quaternion();
const _cursorEuler = new THREE.Euler();

const INDEX_KNUCKLE_LOCAL = new THREE.Vector3(
  -4.3 * VOXEL_RES * HAND_VOXEL_CELL,
  14.35 * VOXEL_RES * HAND_VOXEL_CELL,
  0
);
const INDEX_MID_OFFSET_Y = (5.8 + 0.52) * VOXEL_RES * HAND_VOXEL_CELL;
const INDEX_DIST_OFFSET_Y = (4.3 + 0.52) * VOXEL_RES * HAND_VOXEL_CELL;
const INDEX_TIP_LEN_Y = 3.6 * VOXEL_RES * HAND_VOXEL_CELL;

// Shared grip constants matching createPlayerHandModel(fpsArm: true) and showcase pinch_card
const FPS_CARD_ANCHOR_POS = new THREE.Vector3(-0.2051, 0.5198, -0.3761);
const FPS_CARD_OFFSET_POS = new THREE.Vector3(0, 0, 0);
const FPS_HOLD_BASE_ROT: readonly [number, number, number] = [-0.06, 1.38, 0.02];
const FPS_HELD_CARD_LOCAL_EULER = (() => {
  // Exact inverse of FPS_HOLD_BASE_ROT + pinch_card wrist [-0.04, 0.08, 0.02] so held card stands upright facing camera (+Z)
  const qHand = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(FPS_HOLD_BASE_ROT[0], FPS_HOLD_BASE_ROT[1], FPS_HOLD_BASE_ROT[2], 'YXZ')
  );
  const qWrist = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, 0.08, 0.02, 'YXZ'));
  const qCardWorld = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, 0.16, 0, 'YXZ'));
  const qInv = qHand.multiply(qWrist).invert().multiply(qCardWorld);
  const e = new THREE.Euler().setFromQuaternion(qInv, 'YXZ');
  return [e.x, e.y, e.z] as const;
})();

function computeIndexTipOffsetInCameraSpace(
  pose: PlayerHandPoseId,
  handRot: readonly [number, number, number],
  scale: number
): THREE.Vector3 {
  const a = HAND_POSE_PRESETS[pose];
  _cursorEuler.set(handRot[0], handRot[1], handRot[2], 'YXZ');
  _cursorRootQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.wrist[0], a.wrist[1], a.wrist[2], 'YXZ');
  _cursorWristQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.index[1], 0, a.index[0], 'YXZ');
  _cursorProxQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.index[2], 0, 0, 'YXZ');
  _cursorMidQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.index[3], 0, 0, 'YXZ');
  _cursorDistQuat.setFromEuler(_cursorEuler);

  // Chain from distal tip up to rootGroup
  _cursorAnchorVec.set(0, INDEX_TIP_LEN_Y, 0).applyQuaternion(_cursorDistQuat);
  _cursorAnchorVec.y += INDEX_DIST_OFFSET_Y;
  _cursorAnchorVec.applyQuaternion(_cursorMidQuat);
  _cursorAnchorVec.y += INDEX_MID_OFFSET_Y;
  _cursorAnchorVec.applyQuaternion(_cursorProxQuat);
  _cursorAnchorVec.add(INDEX_KNUCKLE_LOCAL);
  _cursorAnchorVec.applyQuaternion(_cursorWristQuat);
  _cursorAnchorVec.multiplyScalar(scale).applyQuaternion(_cursorRootQuat);
  return _cursorAnchorVec;
}

function computeHeldCardCenterOffsetInCameraSpace(
  pose: PlayerHandPoseId,
  handRot: readonly [number, number, number],
  scale: number
): THREE.Vector3 {
  const a = HAND_POSE_PRESETS[pose];
  _cursorEuler.set(handRot[0], handRot[1], handRot[2], 'YXZ');
  _cursorRootQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.wrist[0], a.wrist[1], a.wrist[2], 'YXZ');
  _cursorWristQuat.setFromEuler(_cursorEuler);

  _cursorSegVec
    .copy(FPS_CARD_OFFSET_POS)
    .add(FPS_CARD_ANCHOR_POS)
    .applyQuaternion(_cursorWristQuat)
    .multiplyScalar(scale)
    .applyQuaternion(_cursorRootQuat);
  return _cursorSegVec;
}

function computePinchPocketOffsetInCameraSpace(
  pose: PlayerHandPoseId,
  handRot: readonly [number, number, number],
  scale: number
): THREE.Vector3 {
  const a = HAND_POSE_PRESETS[pose];
  _cursorEuler.set(handRot[0], handRot[1], handRot[2], 'YXZ');
  _cursorRootQuat.setFromEuler(_cursorEuler);
  _cursorEuler.set(a.wrist[0], a.wrist[1], a.wrist[2], 'YXZ');
  _cursorWristQuat.setFromEuler(_cursorEuler);

  _cursorSegVec
    .set(-0.08, 0.72, -0.22)
    .applyQuaternion(_cursorWristQuat)
    .multiplyScalar(scale)
    .applyQuaternion(_cursorRootQuat);
  return _cursorSegVec;
}

/**
 * Arm-less floating right cursor hand acting as the player's mouse pointer over the board, card slots, and floating deck board.
 * Anchors the exact anatomical interaction point (index fingertip / held card center / chess grip center) directly to the cursor NDC coordinate.
 */
export function evaluateCursorHandPose(opts: {
  aspect: number;
  fovDeg: number;
  targetNdcX: number;
  targetNdcY: number;
  mode: CursorHandMode;
  elapsed: number;
  clickTilt?: number;
  grabProgress?: number;
  putProgress?: number;
}): MinecraftFpsArmTransform {
  const safeAspect = Math.max(0.75, Math.min(2.6, opts.aspect || 16 / 9));
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((opts.fovDeg || 46) * 0.5));
  const anchorZ = -1.72;
  const visHalfH = Math.abs(anchorZ) * tanHalfFov;
  const visHalfW = visHalfH * safeAspect;

  const tilt = THREE.MathUtils.clamp(opts.clickTilt ?? 0, 0, 1);
  const bobY = Math.sin(opts.elapsed * 2.2) * 0.003;

  if (opts.mode === 'hold_card') {
    const safeSpanX = Math.max(0.2, visHalfW - 0.19);
    const safeSpanY = Math.max(0.18, visHalfH - 0.23);
    const cardX = THREE.MathUtils.clamp(opts.targetNdcX, -0.94, 0.94) * safeSpanX;
    const cardY = THREE.MathUtils.clamp(opts.targetNdcY, -0.92, 0.92) * safeSpanY;
    const scale = 0.52;
    const rot: [number, number, number] = [
      FPS_HOLD_BASE_ROT[0] + opts.targetNdcY * 0.04 - 0.06 * tilt,
      FPS_HOLD_BASE_ROT[1] - opts.targetNdcX * 0.05,
      FPS_HOLD_BASE_ROT[2] + 0.03 * tilt,
    ];
    const cardOffset = computeHeldCardCenterOffsetInCameraSpace('pinch_card', rot, scale);
    return {
      position: [
        cardX - cardOffset.x,
        cardY - cardOffset.y + bobY - 0.015 * tilt,
        anchorZ - cardOffset.z + 0.04 - 0.02 * tilt,
      ],
      rotation: rot,
      scale,
      pose: 'pinch_card',
    };
  }

  if (opts.mode === 'card_place') {
    const p = THREE.MathUtils.clamp(opts.putProgress ?? 0.5, 0, 1);
    const dipArc = Math.sin(smoothstep01(0.05, 0.72, p) * Math.PI);
    const settleBack = smoothstep01(0.45, 1.0, p);
    const ptrX = THREE.MathUtils.clamp(opts.targetNdcX, -0.92, 0.92) * visHalfW;
    const ptrY = THREE.MathUtils.clamp(opts.targetNdcY, -0.9, 0.9) * visHalfH;
    const scale = 0.53;
    const rot: [number, number, number] = [
      THREE.MathUtils.lerp(FPS_HOLD_BASE_ROT[0], -0.44, settleBack) - 0.16 * dipArc,
      THREE.MathUtils.lerp(FPS_HOLD_BASE_ROT[1], 0.2, settleBack),
      THREE.MathUtils.lerp(FPS_HOLD_BASE_ROT[2], 0.28, settleBack),
    ];
    const pose: PlayerHandPoseId = p < 0.5 ? 'place_card' : 'hover';
    const anchorOff =
      p < 0.5
        ? computeHeldCardCenterOffsetInCameraSpace(pose, rot, scale)
        : computeIndexTipOffsetInCameraSpace(pose, rot, scale);
    return {
      position: [
        ptrX - anchorOff.x,
        ptrY - anchorOff.y - 0.04 * dipArc + bobY,
        anchorZ - anchorOff.z - 0.12 * dipArc,
      ],
      rotation: rot,
      scale,
      pose,
    };
  }

  const ptrX = THREE.MathUtils.clamp(opts.targetNdcX, -0.96, 0.96) * visHalfW;
  const ptrY = THREE.MathUtils.clamp(opts.targetNdcY, -0.94, 0.94) * visHalfH;

  if (opts.mode === 'grab_carry' || opts.mode === 'grab_release') {
    let liftOffY = 0;
    let rotPressX = 0;
    let rotOpenZ = 0;
    let pose: PlayerHandPoseId = 'chess_grip';

    if (opts.mode === 'grab_release') {
      const p = THREE.MathUtils.clamp(opts.putProgress ?? 1, 0, 1);
      const downT = smoothstep01(0, 0.45, p);
      const releaseT = smoothstep01(0.45, 1.0, p);
      liftOffY = -0.045 * Math.sin(downT * Math.PI * 0.7) + 0.06 * releaseT;
      rotPressX = -0.14 * Math.sin(downT * Math.PI) + 0.12 * releaseT;
      rotOpenZ = 0.1 * releaseT;
      pose = p < 0.48 ? 'chess_grip' : 'hover';
    } else {
      const grabT = THREE.MathUtils.clamp(opts.grabProgress ?? 1, 0, 1);
      const closeT = smoothstep01(0.18, 0.85, grabT);
      liftOffY =
        0.05 * (1 - closeT) + 0.02 * closeT + Math.sin(opts.elapsed * 4.5) * 0.008 * closeT;
      rotPressX = 0.12 * (1 - closeT);
      pose = grabT < 0.48 ? 'hover' : 'chess_grip';
    }

    const scale = 0.54;
    const rot: [number, number, number] = [-0.62 + rotPressX, 0.2, 0.24 + rotOpenZ];
    const pocketOff = computePinchPocketOffsetInCameraSpace(pose, rot, scale);
    return {
      position: [
        ptrX - pocketOff.x,
        ptrY - pocketOff.y + liftOffY,
        anchorZ - pocketOff.z + 0.06,
      ],
      rotation: rot,
      scale,
      pose,
    };
  }

  // idle_cursor / hover_ally: anchor the exact Index Fingertip right on the OS cursor pixel (ptrX, ptrY)!
  const isHoverTarget = opts.mode === 'hover_ally';
  const targetDepth = anchorZ + (isHoverTarget ? 0.05 : 0) - 0.04 * tilt;
  const tipHalfH = Math.abs(targetDepth) * tanHalfFov;
  const tipHalfW = tipHalfH * safeAspect;
  const exactTipX = THREE.MathUtils.clamp(opts.targetNdcX, -0.96, 0.96) * tipHalfW;
  const exactTipY = THREE.MathUtils.clamp(opts.targetNdcY, -0.94, 0.94) * tipHalfH;
  const scale = isHoverTarget ? 0.51 : 0.49;
  const rot: [number, number, number] = [
    -0.46 + (isHoverTarget ? -0.05 : 0) - 0.1 * tilt,
    0.3 - THREE.MathUtils.clamp(opts.targetNdcX, -1, 1) * 0.05,
    0.26 + 0.05 * tilt,
  ];
  const tipOff = computeIndexTipOffsetInCameraSpace('hover', rot, scale);
  return {
    position: [
      exactTipX - tipOff.x,
      exactTipY - tipOff.y + bobY - 0.014 * tilt,
      targetDepth - tipOff.z,
    ],
    rotation: rot,
    scale,
    pose: 'hover',
  };
}

export function evaluateChessGripFpsArmPose(opts: {
  aspect: number;
  fovDeg: number;
  targetNdcX: number;
  targetNdcY: number;
  lifted: boolean;
  elapsed: number;
  grabProgress?: number;
  putProgress?: number;
  fromGrab?: boolean;
}): MinecraftFpsArmTransform {
  return evaluateCursorHandPose({
    aspect: opts.aspect,
    fovDeg: opts.fovDeg,
    targetNdcX: opts.targetNdcX,
    targetNdcY: opts.targetNdcY,
    mode: opts.putProgress !== undefined ? 'grab_release' : 'grab_carry',
    elapsed: opts.elapsed,
    grabProgress: opts.grabProgress,
    putProgress: opts.putProgress,
  });
}

export function evaluateSlotRightHandPose(opts: {
  aspect: number;
  fovDeg: number;
  targetNdcX: number;
  targetNdcY: number;
  swingProgress: number;
  elapsed: number;
  stationarySlots?: boolean;
  clickTilt?: number;
}): MinecraftFpsArmTransform {
  return evaluateCursorHandPose({
    aspect: opts.aspect,
    fovDeg: opts.fovDeg,
    targetNdcX: opts.stationarySlots ? 0.36 : opts.targetNdcX,
    targetNdcY: opts.stationarySlots ? -0.14 : opts.targetNdcY,
    mode: 'hold_card',
    elapsed: opts.elapsed,
    clickTilt: opts.clickTilt,
  });
}

function buildGridMeshes(
  name: string,
  grid: VoxelSculptGrid,
  materials: THREE.Material[],
  castShadow: boolean,
  geometriesToDispose: THREE.BufferGeometry[]
): THREE.Group {
  const partGroup = new THREE.Group();
  partGroup.name = name;
  const built = grid.buildUnitGeometries(HAND_VOXEL_CELL);

  if (built.pbr) {
    geometriesToDispose.push(built.pbr);
    const pbrMesh = new THREE.Mesh(built.pbr, materials[0]);
    pbrMesh.name = `${name}_PBR`;
    pbrMesh.castShadow = castShadow;
    pbrMesh.receiveShadow = castShadow;
    partGroup.add(pbrMesh);
  }
  if (built.emissive) {
    geometriesToDispose.push(built.emissive);
    const emMesh = new THREE.Mesh(built.emissive, materials[1]);
    emMesh.name = `${name}_Emissive`;
    emMesh.castShadow = false;
    emMesh.receiveShadow = false;
    partGroup.add(emMesh);
  }
  return partGroup;
}

/**
 * Builds a single articulated finger/thumb phalanx kept strictly inside [0, len - gap]
 * so adjacent joints never share coplanar overlapping faces or Z-fight when flexed.
 */
function paintFingerPhalanx(
  grid: VoxelSculptGrid,
  lengthVox: number,
  rx: number,
  rz: number,
  options: {
    hasNail?: boolean;
    hasSignetRing?: boolean;
  } = {}
): void {
  const { hasNail = false, hasSignetRing = false } = options;
  const r = VOXEL_RES;
  const len = lengthVox * r;
  const rxS = rx * r;
  const rzS = rz * r;
  const startY = 0.75 * r;
  const endY = len - (hasNail ? 0.2 : 1.55) * r;

  // Tapered main phalanx shaft cleanly inside [startY, endY]
  grid.fillTaperedSegment(
    0,
    startY,
    0,
    0,
    endY,
    0,
    rxS * 0.88,
    rxS * 0.82,
    rzS * 0.88,
    rxS * (hasNail ? 0.76 : 0.84),
    rxS * (hasNail ? 0.76 : 0.84),
    rzS * (hasNail ? 0.72 : 0.84),
    (_x, _y, _z, t, ny, nz) => {
      const isJointBand = t < 0.12 || t > 0.88;
      const midPad = t > 0.28 && t < 0.72 && nz < -0.15 ? 0.08 : 0;
      const dorsal = 0.2 + (nz * 0.5 + 0.5) * 0.44 + midPad - (isJointBand ? 0.14 : 0);
      const pad = nz < -0.2 && ny < 0.2 ? -0.08 : 0;
      return lerpHex(SKIN_WARM_SHADE, SKIN_HIGHLIGHT, Math.max(0, Math.min(1, dorsal + pad)));
    },
    'scale',
    0.4
  );

  // Clean base knuckle collar strictly >= y=0 inside grid
  for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
      if (Math.hypot(x / (rxS * 0.85), z / (rzS * 0.85)) <= 0.95) {
        grid.set(x, 0, z, z > 0 ? SKIN_MID : SKIN_DEEP_SHADE, 'scale');
      }
    }
  }

  if (hasNail) {
    const nailY0 = Math.max(2, Math.floor(endY * 0.52));
    const nailY1 = Math.max(nailY0 + 1, Math.floor(endY * 0.88));
    for (let y = nailY0; y <= nailY1; y++) {
      for (let x = -1; x <= 1; x++) {
        if (Math.abs(x) === 1 && y === nailY1) continue;
        for (let z = Math.ceil(rzS) + 2; z >= 2; z--) {
          if (grid.has(x, y, z)) {
            grid.set(x, y, z, NAIL_TINT, 'fin');
            break;
          }
        }
      }
    }
  }

  if (hasSignetRing) {
    const ryMid = Math.round(len * 0.46);
    for (let y = ryMid - 1; y <= ryMid + 1; y++) {
      for (let x = -4; x <= 4; x++) {
        for (let z = -4; z <= 4; z++) {
          const rNorm = Math.hypot(x / (rxS + 0.65), z / (rzS + 0.65));
          if (rNorm >= 0.76 && rNorm <= 1.08) {
            const isTop = z > rzS * 0.55 && Math.abs(x) <= 1;
            if (isTop && y === ryMid && x === 0) {
              grid.set(x, y, z, PEARL_GEM, 'emissive');
            } else {
              grid.set(x, y, z, isTop ? BRASS_GOLD : BRASS_ANTIQUE, 'brass');
            }
          }
        }
      }
    }
  }
}

/**
 * Compact wrist cuff kept strictly at y <= -1 so it never overlaps or Z-fights with HandPalm (y >= 0).
 */
function buildWristCuffGrid(): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const r = VOXEL_RES;

  const y0 = Math.round(-2.3 * r); // -3
  const y1 = -1; // strictly below palm base y=0
  for (let y = y0; y <= y1; y++) {
    const t = Math.max(0, Math.min(1, (y - y0) / Math.max(1, y1 - y0)));
    const radX = (3.1 + t * 0.55) * r;
    const radZ = (2.1 + t * 0.35) * r;
    for (let x = -7; x <= 7; x++) {
      for (let z = -6; z <= 6; z++) {
        const rNorm = Math.hypot(x / radX, z / radZ);
        if (rNorm > 1.0) continue;
        if (y === y0) {
          grid.set(x, y, z, LEATHER_DARK, 'fin');
        } else if (y === y1) {
          grid.set(x, y, z, PINA_CREAM, 'fin');
        } else {
          const isMidBand = y === y0 + 1;
          if (isMidBand && Math.abs(x) <= Math.round(0.9 * r) && z > Math.round(1.4 * r)) {
            grid.set(x, y, z, SANCTUARY_TEAL_GEM, 'emissive');
          } else if (isMidBand) {
            const isGold = ((x + y) & 1) === 0;
            grid.set(x, y, z, isGold ? BRASS_GOLD : BARONG_CRIMSON, isGold ? 'brass' : 'fin');
          } else {
            grid.set(x, y, z, LEATHER_STITCH, 'fin');
          }
        }
      }
    }
  }
  return grid;
}

/**
 * Sculpted palm kept strictly at y >= 0 so there is zero voxel overlap against the wrist cuff (y <= -1).
 */
function buildPalmGrid(): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const r = VOXEL_RES;
  const maxY = Math.round(14 * r); // 0..20

  for (let y = 0; y <= maxY; y++) {
    const uY = y / r;
    const ty = Math.max(0, Math.min(1, uY / 14));
    const minX = (-3.4 - ty * 2.3) * r;
    const maxX = (3.4 + ty * 2.2) * r;
    const halfZ = (2.35 - Math.abs(ty - 0.35) * 0.35) * r;

    for (let x = -9; x <= 9; x++) {
      const uX = x / r;
      const ulnarTiltY = uX > 1 ? 14 - (uX - 1) * 0.55 : 14;
      if (uY > ulnarTiltY) continue;
      if (x < minX || x > maxX) continue;

      for (let z = -6; z <= 5; z++) {
        const thenarDist = Math.hypot((uX + 2.6) / 2.6, (uY - 4.4) / 4.0);
        const isThenarPad = thenarDist <= 1.0 && z < 0;
        const hypoDist = Math.hypot((uX - 3.3) / 1.9, (uY - 5.2) / 5.0);
        const isHypothenar = hypoDist <= 1.0 && z < 0;
        const palmHollowDist = Math.hypot(uX / 2.1, (uY - 7.5) / 3.2);
        const isPalmHollow = palmHollowDist <= 1.0 && z <= -Math.round(1.6 * r);
        if (isPalmHollow) continue;

        let localMinZ = -halfZ;
        if (isThenarPad) localMinZ -= (1.0 - thenarDist * 0.55) * 1.1 * r;
        else if (isHypothenar) localMinZ -= (1.0 - hypoDist * 0.5) * 0.65 * r;

        let localMaxZ = halfZ;
        const isTendonRidge =
          z > 0 &&
          uY >= 3 &&
          (Math.abs(uX + 4) < 0.55 ||
            Math.abs(uX + 1.2) < 0.55 ||
            Math.abs(uX - 1.6) < 0.55 ||
            Math.abs(uX - 4.1) < 0.55);
        if (isTendonRidge && uY >= 6) localMaxZ += 0.55 * r;

        if (z < localMinZ || z > localMaxZ) continue;
        if (uY <= 1 && Math.hypot(uX / 3.7, z / (2.5 * r)) > 1.06) continue;

        let hex = SKIN_MID;
        const finish: MythicFinish = 'scale';
        if (z >= Math.floor(localMaxZ)) {
          hex = isTendonRidge ? SKIN_HIGHLIGHT : lerpHex(SKIN_MID, SKIN_HIGHLIGHT, 0.45);
        } else if (z <= Math.ceil(localMinZ)) {
          hex =
            isThenarPad || isHypothenar
              ? lerpHex(SKIN_MID, SKIN_HIGHLIGHT, isThenarPad ? 0.34 : 0.22)
              : Math.abs(uY - 8.2) < 0.45 || Math.abs(uY - 5.2) < 0.45
                ? SKIN_DEEP_SHADE
                : SKIN_WARM_SHADE;
        }
        grid.set(x, y, z, hex, finish);
      }
    }
  }

  const knuckleSpecs = [
    { x: -4.2, y: 13.4 },
    { x: -1.4, y: 13.8 },
    { x: 1.5, y: 13.0 },
    { x: 4.3, y: 11.4 },
  ];
  for (const k of knuckleSpecs) {
    grid.fillEllipsoid(
      k.x * r,
      k.y * r,
      0.65 * r,
      1.25 * r,
      1.1 * r,
      1.3 * r,
      (_x, _y, _z, _dx, _dy, dz) => (dz > 0 ? SKIN_HIGHLIGHT : SKIN_MID)
    );
  }

  return grid;
}

function buildThumbSegments(): { proximal: VoxelSculptGrid; distal: VoxelSculptGrid; distOffsetY: number } {
  const proximal = new VoxelSculptGrid();
  paintFingerPhalanx(proximal, 5.4, 1.5, 1.4);

  const distal = new VoxelSculptGrid();
  paintFingerPhalanx(distal, 4.6, 1.35, 1.25, { hasNail: true });

  return { proximal, distal, distOffsetY: 5.85 * VOXEL_RES * HAND_VOXEL_CELL };
}

function buildFingerSegments(
  proxLen: number,
  midLen: number,
  distLen: number,
  radius: number,
  hasSignetRing = false
): {
  proximal: VoxelSculptGrid;
  mid: VoxelSculptGrid;
  distal: VoxelSculptGrid;
  midOffsetY: number;
  distOffsetY: number;
} {
  const proximal = new VoxelSculptGrid();
  paintFingerPhalanx(proximal, proxLen, radius, radius * 0.94, { hasSignetRing });

  const mid = new VoxelSculptGrid();
  paintFingerPhalanx(mid, midLen, radius * 0.9, radius * 0.86);

  const distal = new VoxelSculptGrid();
  paintFingerPhalanx(distal, distLen, radius * 0.82, radius * 0.78, { hasNail: true });

  return {
    proximal,
    mid,
    distal,
    midOffsetY: (proxLen + 0.52) * VOXEL_RES * HAND_VOXEL_CELL,
    distOffsetY: (midLen + 0.52) * VOXEL_RES * HAND_VOXEL_CELL,
  };
}

const EMPTY_CARD_VOXEL_GEO = new THREE.BufferGeometry();

export function createPlayerHandModel(options: CreatePlayerHandOptions = {}): PlayerHandVisual {
  const {
    castShadow = false,
    maxAnisotropy = 4,
    initialPose = 'idle',
    showSampleCard = false,
    tabletopArm = false,
  } = options;

  const materials = getSharedUnitShowcaseMaterials(maxAnisotropy);
  const geometries: THREE.BufferGeometry[] = [];
  const disposableExtras: Array<{ dispose: () => void }> = [];
  const rootGroup = new THREE.Group();
  rootGroup.name = 'PlayerHandRig';

  const shoulderPivot = new THREE.Group();
  shoulderPivot.name = 'ShoulderPivot';
  rootGroup.add(shoulderPivot);

  const upperArmMidPivot = new THREE.Group();
  upperArmMidPivot.name = 'UpperArmMidPivot';
  shoulderPivot.add(upperArmMidPivot);

  const elbowPivot = new THREE.Group();
  elbowPivot.name = 'ElbowPivot';
  upperArmMidPivot.add(elbowPivot);

  const forearmMidPivot = new THREE.Group();
  forearmMidPivot.name = 'ForearmMidPivot';
  elbowPivot.add(forearmMidPivot);

  const wristPivot = new THREE.Group();
  wristPivot.name = 'WristPivot';
  forearmMidPivot.add(wristPivot);

  const wristCuffGrid = buildWristCuffGrid();
  wristPivot.add(buildGridMeshes('HandWristCuff', wristCuffGrid, materials, castShadow, geometries));

  const palmGrid = buildPalmGrid();
  wristPivot.add(buildGridMeshes('HandPalm', palmGrid, materials, castShadow, geometries));

  const cardAnchor = new THREE.Group();
  cardAnchor.name = 'CardAnchor';
  if (tabletopArm) {
    cardAnchor.position.set(
      -2.4 * VOXEL_RES * HAND_VOXEL_CELL,
      19.2 * VOXEL_RES * HAND_VOXEL_CELL,
      -4.6 * VOXEL_RES * HAND_VOXEL_CELL
    );
    cardAnchor.rotation.set(0, 0, 0);
  } else {
    cardAnchor.position.copy(FPS_CARD_ANCHOR_POS);
    cardAnchor.rotation.set(0, 0, 0);
  }
  wristPivot.add(cardAnchor);

  const heldCardH = tabletopArm ? 0.42 : 0.56;
  const heldCardGeoByClass = buildVoxelCardGeometryByClass(heldCardH, geometries, {
    depthScale: tabletopArm ? 1 : 0.26,
  });
  const defaultHeldGeo = heldCardGeoByClass['makers:1'];

  const heldCardGroup = new THREE.Group();
  heldCardGroup.name = 'HeldCardGroup';
  heldCardGroup.visible = showSampleCard;
  if (!tabletopArm) {
    // Nested inside cardAnchor: seats the card cleanly in the middle between front thumb pad and curled index (pointy) finger pad
    heldCardGroup.position.copy(FPS_CARD_OFFSET_POS);
    heldCardGroup.rotation.set(
      FPS_HELD_CARD_LOCAL_EULER[0],
      FPS_HELD_CARD_LOCAL_EULER[1],
      FPS_HELD_CARD_LOCAL_EULER[2],
      'YXZ'
    );
  }
  cardAnchor.add(heldCardGroup);

  const heldChassisGroup = new THREE.Group();
  heldChassisGroup.name = 'HeldSampleCard';
  heldChassisGroup.visible = showSampleCard;
  const heldChassisPbrMesh = new THREE.Mesh(
    defaultHeldGeo.pbr ?? EMPTY_CARD_VOXEL_GEO,
    materials[0]
  );
  heldChassisPbrMesh.name = 'HeldVoxelCard_PBR';
  const heldChassisEmissiveMesh = new THREE.Mesh(
    defaultHeldGeo.emissive ?? EMPTY_CARD_VOXEL_GEO,
    materials[1]
  );
  heldChassisEmissiveMesh.name = 'HeldVoxelCard_Emissive';
  heldChassisGroup.add(heldChassisPbrMesh, heldChassisEmissiveMesh);
  heldCardGroup.add(heldChassisGroup);

  const heldCardCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (heldCardCanvas) {
    heldCardCanvas.width = 192;
    heldCardCanvas.height = 268;
  }
  const heldCardTex = heldCardCanvas ? new THREE.CanvasTexture(heldCardCanvas) : null;
  if (heldCardTex) {
    heldCardTex.colorSpace = THREE.SRGBColorSpace;
    disposableExtras.push(heldCardTex);
  }
  const heldCardMat = new THREE.MeshBasicMaterial({
    ...(heldCardTex ? { map: heldCardTex } : {}),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposableExtras.push(heldCardMat);
  const heldCardFaceMesh = new THREE.Mesh(defaultHeldGeo.faceGeo, heldCardMat);
  heldCardFaceMesh.name = 'HeldCardFaceMesh';
  heldCardFaceMesh.position.set(0, 0, defaultHeldGeo.faceZ + 0.003);
  heldCardFaceMesh.visible = false;
  heldCardGroup.add(heldCardFaceMesh);

  const portraitImgCache = new Map<string, HTMLImageElement>();
  let renderedHeldUnit: BattleCardId | null = null;
  let renderedHeldUrl: string | null = null;
  const setHeldCardUnit: PlayerHandVisual['setHeldCardUnit'] = (unitId, portraitUrls) => {
    if (!unitId) {
      heldCardFaceMesh.visible = false;
      renderedHeldUnit = null;
      renderedHeldUrl = null;
      return;
    }
    heldCardFaceMesh.visible = true;
    const classKey = getBattleCardClassKey(unitId);
    const geoSet = heldCardGeoByClass[`${classKey}:1`];
    heldChassisPbrMesh.geometry = geoSet.pbr ?? EMPTY_CARD_VOXEL_GEO;
    heldChassisEmissiveMesh.geometry = geoSet.emissive ?? EMPTY_CARD_VOXEL_GEO;

    const portraitUrl = portraitUrls?.[unitId] ?? null;
    let portraitImg: HTMLImageElement | null = null;
    if (portraitUrl && typeof Image !== 'undefined') {
      portraitImg = portraitImgCache.get(portraitUrl) ?? null;
      if (!portraitImg) {
        portraitImg = new Image();
        portraitImg.src = portraitUrl;
        portraitImg.onload = () => {
          if (heldCardCanvas && heldCardTex && renderedHeldUnit === unitId) {
            paintVoxelCardFaceCanvas(heldCardCanvas, unitId, {
              portraitImg,
              highlighted: true,
              showClassBadge: true,
            });
            heldCardTex.needsUpdate = true;
          }
        };
        portraitImgCache.set(portraitUrl, portraitImg);
      }
    }
    if (renderedHeldUnit !== unitId || renderedHeldUrl !== portraitUrl) {
      if (heldCardCanvas && heldCardTex) {
        paintVoxelCardFaceCanvas(heldCardCanvas, unitId, {
          portraitImg,
          highlighted: true,
          showClassBadge: true,
        });
        heldCardTex.needsUpdate = true;
      }
      renderedHeldUnit = unitId;
      renderedHeldUrl = portraitUrl;
    }
  };

  // Opposable Thumb (2 articulated segments)
  const thumbData = buildThumbSegments();
  const thumbBasePivot = new THREE.Group();
  thumbBasePivot.name = 'ThumbBasePivot';
  thumbBasePivot.position.set(
    -4.6 * VOXEL_RES * HAND_VOXEL_CELL,
    5.4 * VOXEL_RES * HAND_VOXEL_CELL,
    -0.5 * VOXEL_RES * HAND_VOXEL_CELL
  );
  wristPivot.add(thumbBasePivot);
  thumbBasePivot.add(
    buildGridMeshes('ThumbProximal', thumbData.proximal, materials, castShadow, geometries)
  );

  const thumbDistalPivot = new THREE.Group();
  thumbDistalPivot.name = 'ThumbDistalPivot';
  thumbDistalPivot.position.set(0, thumbData.distOffsetY, 0);
  thumbBasePivot.add(thumbDistalPivot);
  thumbDistalPivot.add(
    buildGridMeshes('ThumbDistal', thumbData.distal, materials, castShadow, geometries)
  );

  // Four Articulated Fingers (cleanly separated at knuckle boundary y = 14.35*VOXEL_RES so no overlap with palm)
  const makeFinger = (
    label: string,
    xVox: number,
    yVox: number,
    zVox: number,
    proxLen: number,
    midLen: number,
    distLen: number,
    radius: number,
    hasSignetRing = false
  ): { rig: FingerJointRig; voxels: number } => {
    const seg = buildFingerSegments(proxLen, midLen, distLen, radius, hasSignetRing);
    const proximalPivot = new THREE.Group();
    proximalPivot.name = `${label}ProximalPivot`;
    proximalPivot.position.set(
      xVox * VOXEL_RES * HAND_VOXEL_CELL,
      yVox * VOXEL_RES * HAND_VOXEL_CELL,
      zVox * VOXEL_RES * HAND_VOXEL_CELL
    );
    wristPivot.add(proximalPivot);
    proximalPivot.add(
      buildGridMeshes(`${label}Proximal`, seg.proximal, materials, castShadow, geometries)
    );

    const midPivot = new THREE.Group();
    midPivot.name = `${label}MidPivot`;
    midPivot.position.set(0, seg.midOffsetY, 0);
    proximalPivot.add(midPivot);
    midPivot.add(buildGridMeshes(`${label}Mid`, seg.mid, materials, castShadow, geometries));

    const distalPivot = new THREE.Group();
    distalPivot.name = `${label}DistalPivot`;
    distalPivot.position.set(0, seg.distOffsetY, 0);
    midPivot.add(distalPivot);
    distalPivot.add(buildGridMeshes(`${label}Distal`, seg.distal, materials, castShadow, geometries));

    return {
      rig: { proximalPivot, midPivot, distalPivot },
      voxels: seg.proximal.size + seg.mid.size + seg.distal.size,
    };
  };

  const indexBuilt = makeFinger('Index', -4.3, 14.35, 0, 5.8, 4.3, 3.8, 1.32);
  const middleBuilt = makeFinger('Middle', -1.4, 14.65, 0.1, 6.7, 4.8, 4.0, 1.36);
  const ringBuilt = makeFinger('Ring', 1.5, 13.85, 0, 6.0, 4.4, 3.8, 1.28, true);
  const pinkyBuilt = makeFinger('Pinky', 4.4, 12.15, -0.2, 4.6, 3.3, 3.1, 1.15);

  const index = indexBuilt.rig;
  const middle = middleBuilt.rig;
  const ring = ringBuilt.rig;
  const pinky = pinkyBuilt.rig;

  const rig: PlayerHandRig = {
    shoulderPivot,
    upperArmMidPivot,
    elbowPivot,
    forearmMidPivot,
    wristPivot,
    cardAnchor,
    thumb: { basePivot: thumbBasePivot, distalPivot: thumbDistalPivot },
    index,
    middle,
    ring,
    pinky,
  };

  const voxelCount =
    wristCuffGrid.size +
    palmGrid.size +
    thumbData.proximal.size +
    thumbData.distal.size +
    indexBuilt.voxels +
    middleBuilt.voxels +
    ringBuilt.voxels +
    pinkyBuilt.voxels;

  const hitGeo = new THREE.BoxGeometry(0.68, 0.96, 0.56);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  geometries.push(hitGeo);
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(0, 0.36, -0.06);
  rootGroup.add(hitMesh);

  let currentPoseId: PlayerHandPoseId = initialPose;
  const currentAngles: JointAngleSet = structuredClone(HAND_POSE_PRESETS[initialPose]);

  const applyJointAngles = (a: JointAngleSet, breathe = 0, sway = 0) => {
    shoulderPivot.rotation.set(0, 0, 0);
    upperArmMidPivot.rotation.set(0, 0, 0);
    elbowPivot.rotation.set(0, 0, 0);
    forearmMidPivot.rotation.set(0, 0, 0);
    wristPivot.rotation.set(
      a.wrist[0] - breathe * 0.3,
      a.wrist[1],
      a.wrist[2] + sway * 0.35,
      'YXZ'
    );

    thumbBasePivot.rotation.set(
      a.thumbBase[0],
      a.thumbBase[1],
      a.thumbBase[2],
      'YXZ'
    );
    thumbDistalPivot.rotation.set(a.thumbDistal, 0, 0);

    const applyFinger = (f: FingerJointRig, vals: [number, number, number, number]) => {
      f.proximalPivot.rotation.set(vals[1] + breathe * 0.3, 0, vals[0], 'YXZ');
      f.midPivot.rotation.set(vals[2] + breathe * 0.2, 0, 0);
      f.distalPivot.rotation.set(vals[3], 0, 0);
    };
    applyFinger(index, a.index);
    applyFinger(middle, a.middle);
    applyFinger(ring, a.ring);
    applyFinger(pinky, a.pinky);
  };

  applyJointAngles(currentAngles);

  const dampTuple3 = (
    cur: [number, number, number],
    tgt: readonly [number, number, number],
    alpha: number
  ) => {
    cur[0] += (tgt[0] - cur[0]) * alpha;
    cur[1] += (tgt[1] - cur[1]) * alpha;
    cur[2] += (tgt[2] - cur[2]) * alpha;
  };
  const dampTuple4 = (
    cur: [number, number, number, number],
    tgt: readonly [number, number, number, number],
    alpha: number
  ) => {
    cur[0] += (tgt[0] - cur[0]) * alpha;
    cur[1] += (tgt[1] - cur[1]) * alpha;
    cur[2] += (tgt[2] - cur[2]) * alpha;
    cur[3] += (tgt[3] - cur[3]) * alpha;
  };

  const setPose = (pose: PlayerHandPoseId, immediate = false) => {
    currentPoseId = pose;
    if (immediate) {
      const target = HAND_POSE_PRESETS[pose];
      currentAngles.shoulder = [...target.shoulder];
      currentAngles.upperArmMid = [...target.upperArmMid];
      currentAngles.elbow = [...target.elbow];
      currentAngles.forearmMid = [...target.forearmMid];
      currentAngles.wrist = [...target.wrist];
      currentAngles.thumbBase = [...target.thumbBase];
      currentAngles.thumbDistal = target.thumbDistal;
      currentAngles.index = [...target.index];
      currentAngles.middle = [...target.middle];
      currentAngles.ring = [...target.ring];
      currentAngles.pinky = [...target.pinky];
      applyJointAngles(currentAngles);
    }
  };

  const setSampleCardVisible = (visible: boolean) => {
    heldCardGroup.visible = visible;
    heldChassisGroup.visible = visible;
    heldCardFaceMesh.visible = visible && renderedHeldUnit !== null;
  };

  let swingActive = false;
  let swingElapsed = 0;
  let swingDuration = 0.42;
  let swingShowsCard = false;
  let swingFromGrab = false;

  const triggerSwing: PlayerHandVisual['triggerSwing'] = (holdCard = false, swingOpts) => {
    swingActive = true;
    swingElapsed = 0;
    swingShowsCard = holdCard;
    const kind = swingOpts?.kind ?? (holdCard ? 'card' : 'chess');
    swingDuration = kind === 'chess' ? 0.36 : 0.44;
    swingFromGrab = Boolean(swingOpts?.fromGrab);
    if (holdCard) {
      setSampleCardVisible(true);
    }
  };

  const isSwinging = () => swingActive;
  const isSwingStartedFromGrab = () => swingFromGrab;
  const getSwingProgress = () =>
    swingActive ? Math.min(1, swingElapsed / swingDuration) : 0;

  const update = (dt: number, elapsed: number, poseOverride?: PlayerHandPoseId) => {
    let activePose = poseOverride ?? currentPoseId;
    if (swingActive && dt > 0) {
      swingElapsed += dt;
      if (swingElapsed >= swingDuration) {
        swingActive = false;
        swingElapsed = 0;
        swingFromGrab = false;
        if (swingShowsCard) {
          setSampleCardVisible(false);
          swingShowsCard = false;
        }
      } else {
        const prog = swingElapsed / swingDuration;
        if (swingShowsCard && prog >= 0.48) {
          setSampleCardVisible(false);
        }
        if (!poseOverride) {
          activePose = prog < 0.48 ? 'place_card' : 'hover';
        }
      }
    }
    currentPoseId = activePose;
    const target = HAND_POSE_PRESETS[activePose];
    const alpha = dt <= 0 ? 1 : 1 - Math.exp(-16 * Math.min(0.1, dt));

    dampTuple3(currentAngles.shoulder, target.shoulder, alpha);
    dampTuple3(currentAngles.upperArmMid, target.upperArmMid, alpha);
    dampTuple3(currentAngles.elbow, target.elbow, alpha);
    dampTuple3(currentAngles.forearmMid, target.forearmMid, alpha);
    dampTuple3(currentAngles.wrist, target.wrist, alpha);
    dampTuple3(currentAngles.thumbBase, target.thumbBase, alpha);
    currentAngles.thumbDistal += (target.thumbDistal - currentAngles.thumbDistal) * alpha;
    dampTuple4(currentAngles.index, target.index, alpha);
    dampTuple4(currentAngles.middle, target.middle, alpha);
    dampTuple4(currentAngles.ring, target.ring, alpha);
    dampTuple4(currentAngles.pinky, target.pinky, alpha);

    const breathe = dt > 0 ? Math.sin(elapsed * 2.1) * 0.022 : 0;
    const sway = dt > 0 ? Math.cos(elapsed * 1.45) * 0.018 : 0;
    applyJointAngles(currentAngles, breathe, sway);
  };

  const dispose = () => {
    for (const geo of geometries) {
      geo.dispose();
    }
    for (const ex of disposableExtras) {
      ex.dispose();
    }
    hitMat.dispose();
  };

  return {
    group: rootGroup,
    rig,
    hitMesh,
    setHeldCardUnit,
    heightWorldUnits: 0.85,
    voxelCount,
    partCount: 16,
    setPose,
    setSampleCardVisible,
    triggerSwing,
    isSwinging,
    isSwingStartedFromGrab,
    getSwingProgress,
    update,
    dispose,
  };
}
