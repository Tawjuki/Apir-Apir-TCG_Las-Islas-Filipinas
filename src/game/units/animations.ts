import {
  UNIT_ATTACK_PATTERNS,
  beatPulse,
  evaluatePatternEnvelope,
  oscillateWindow,
  type AttackVfxKind,
} from './attackPatterns';
import type {
  FableUnitId,
  FrontierUnitId,
  MakerUnitId,
  UnitAnimationState,
  UnitClassId,
  UnitId,
  WeaverUnitId,
} from './types';

export type ArticulatedAnimUnitId = MakerUnitId | FrontierUnitId | WeaverUnitId | FableUnitId;

export interface EulerPose {
  x: number;
  y: number;
  z: number;
}

export interface UnitPoseOutput {
  bodyPos: { x: number; y: number; z: number };
  bodyRot: EulerPose;
  hipPos: { x: number; y: number; z: number };
  hipRot: EulerPose;
  waistRot: EulerPose;
  neckRot: EulerPose;
  headRot: EulerPose;
  leftShoulderRot: EulerPose;
  rightShoulderRot: EulerPose;
  leftArmRot: EulerPose;
  leftElbowRot: EulerPose;
  leftHandRot: EulerPose;
  rightArmRot: EulerPose;
  rightElbowRot: EulerPose;
  rightHandRot: EulerPose;
  leftLegRot: EulerPose;
  leftKneeRot: EulerPose;
  leftFootRot: EulerPose;
  rightLegRot: EulerPose;
  rightKneeRot: EulerPose;
  rightFootRot: EulerPose;
  leftWingRot: EulerPose;
  rightWingRot: EulerPose;
  tailRot: EulerPose;
  emissiveScale: number;
  shadowScale: number;
  shadowOpacity: number;
  forceEyesClosed: boolean;
  attackVfxStrength?: number;
  attackVfxKind?: AttackVfxKind;
  attackVfxBeat?: number;
  attackVfxColorHex?: number;
  attackVfxSide?: 'right' | 'left' | 'both' | 'center';
}

export interface ArticulatedAnimConfig {
  strideSpeed: number;
  legAmp: number;
  walkLeftArmSwing: number;
  walkRightArmSwing: number;
  walkLeanX: number;
  walkTwistY: number;
  walkRollZ: number;
  walkHeadStabilize: number;
  attackDuration: number;
  attackCooldown: number;
  defeatDuration: number;
  defeatSideRoll: number;
  defeatPitchX: number;
  defeatTwistY: number;
}

export type MakerAnimConfig = ArticulatedAnimConfig;

const MAKER_IDS = new Set<string>([
  'magsasaka',
  'panday',
  'mangingisda',
  'tindera',
  'maglalako',
  'mason',
  'karpintero',
  'duwende',
  'nuno_sa_punso',
  'sarangay',
]);

const FRONTIER_IDS = new Set<string>([
  'pulis',
  'sundalo',
  'arnisador',
  'bumbero',
  'tanod',
  'manggugubat',
  'tikbalang',
  'kapre',
  'bungisngis',
  'siyokoy',
]);

const WEAVER_IDS = new Set<string>([
  'doktor',
  'guro',
  'abogado',
  'albularyo',
  'pari',
  'mangkukulam',
  'mambabarang',
  'diwata',
  'engkanto',
  'tamawo',
]);

const FABLE_IDS = new Set<string>([
  'tsuper',
  'musikero',
  'tiyanak',
  'sigbin',
  'santelmo',
  'tigmamanukan',
  'manananggal',
  'aswang',
  'berberoka',
  'batibat',
]);

export function isMakerUnitId(id: UnitId | string): id is MakerUnitId {
  return MAKER_IDS.has(id);
}

export function isFrontierUnitId(id: UnitId | string): id is FrontierUnitId {
  return FRONTIER_IDS.has(id);
}

export function isWeaverUnitId(id: UnitId | string): id is WeaverUnitId {
  return WEAVER_IDS.has(id);
}

export function isFableUnitId(id: UnitId | string): id is FableUnitId {
  return FABLE_IDS.has(id);
}

export function isArticulatedUnitId(id: UnitId | string): id is ArticulatedAnimUnitId {
  return MAKER_IDS.has(id) || FRONTIER_IDS.has(id) || WEAVER_IDS.has(id) || FABLE_IDS.has(id);
}

export function supportsFullCombatAnimations(unitClass: UnitClassId, id?: UnitId): boolean {
  if (
    unitClass === 'makers' ||
    unitClass === 'frontiers' ||
    unitClass === 'weavers' ||
    unitClass === 'fables'
  ) {
    return true;
  }
  return id !== undefined && isArticulatedUnitId(id);
}

export const MAKER_ANIM_CONFIGS: Record<MakerUnitId, ArticulatedAnimConfig> = {
  magsasaka: {
    strideSpeed: 8.0,
    legAmp: 0.54,
    walkLeftArmSwing: 0.44,
    walkRightArmSwing: 0.14,
    walkLeanX: 0.06,
    walkTwistY: 0.075,
    walkRollZ: 0.032,
    walkHeadStabilize: 0.6,
    attackDuration: 1.04,
    attackCooldown: 0.44,
    defeatDuration: 0.95,
    defeatSideRoll: 0.22,
    defeatPitchX: -1.42,
    defeatTwistY: 0.24,
  },
  panday: {
    strideSpeed: 7.2,
    legAmp: 0.5,
    walkLeftArmSwing: 0.34,
    walkRightArmSwing: 0.22,
    walkLeanX: 0.055,
    walkTwistY: 0.08,
    walkRollZ: 0.045,
    walkHeadStabilize: 0.55,
    attackDuration: 1.1,
    attackCooldown: 0.48,
    defeatDuration: 1.02,
    defeatSideRoll: 0.34,
    defeatPitchX: -1.38,
    defeatTwistY: -0.22,
  },
  mangingisda: {
    strideSpeed: 8.4,
    legAmp: 0.5,
    walkLeftArmSwing: 0.08,
    walkRightArmSwing: 0.14,
    walkLeanX: 0.04,
    walkTwistY: 0.065,
    walkRollZ: 0.032,
    walkHeadStabilize: 0.62,
    attackDuration: 1.04,
    attackCooldown: 0.48,
    defeatDuration: 0.95,
    defeatSideRoll: -0.34,
    defeatPitchX: -1.38,
    defeatTwistY: -0.25,
  },
  tindera: {
    strideSpeed: 8.6,
    legAmp: 0.22,
    walkLeftArmSwing: 0.36,
    walkRightArmSwing: 0.06,
    walkLeanX: 0.015,
    walkTwistY: 0.055,
    walkRollZ: 0.026,
    walkHeadStabilize: 1.0,
    attackDuration: 0.9,
    attackCooldown: 0.44,
    defeatDuration: 0.92,
    defeatSideRoll: 0.28,
    defeatPitchX: -1.34,
    defeatTwistY: 0.3,
  },
  maglalako: {
    strideSpeed: 7.0,
    legAmp: 0.45,
    walkLeftArmSwing: 0.06,
    walkRightArmSwing: 0.26,
    walkLeanX: 0.035,
    walkTwistY: 0.05,
    walkRollZ: 0.036,
    walkHeadStabilize: 0.68,
    attackDuration: 0.96,
    attackCooldown: 0.46,
    defeatDuration: 1.0,
    defeatSideRoll: 1.42,
    defeatPitchX: -0.18,
    defeatTwistY: 0.15,
  },
  mason: {
    strideSpeed: 7.4,
    legAmp: 0.48,
    walkLeftArmSwing: 0.06,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.05,
    walkTwistY: 0.07,
    walkRollZ: 0.036,
    walkHeadStabilize: 0.6,
    attackDuration: 0.94,
    attackCooldown: 0.46,
    defeatDuration: 0.98,
    defeatSideRoll: 0.22,
    defeatPitchX: -1.42,
    defeatTwistY: 0.18,
  },
  karpintero: {
    strideSpeed: 7.6,
    legAmp: 0.5,
    walkLeftArmSwing: 0.08,
    walkRightArmSwing: 0.28,
    walkLeanX: 0.05,
    walkTwistY: 0.07,
    walkRollZ: 0.036,
    walkHeadStabilize: 0.6,
    attackDuration: 1.12,
    attackCooldown: 0.46,
    defeatDuration: 0.96,
    defeatSideRoll: 0.26,
    defeatPitchX: -1.4,
    defeatTwistY: 0.24,
  },
  duwende: {
    strideSpeed: 10.6,
    legAmp: 0.38,
    walkLeftArmSwing: 0.16,
    walkRightArmSwing: 0.38,
    walkLeanX: 0.07,
    walkTwistY: 0.09,
    walkRollZ: 0.072,
    walkHeadStabilize: 0.48,
    attackDuration: 0.92,
    attackCooldown: 0.4,
    defeatDuration: 0.88,
    defeatSideRoll: 0.16,
    defeatPitchX: -1.45,
    defeatTwistY: 0.35,
  },
  nuno_sa_punso: {
    strideSpeed: 7.0,
    legAmp: 0.32,
    walkLeftArmSwing: 0.26,
    walkRightArmSwing: 0.22,
    walkLeanX: 0.09,
    walkTwistY: 0.06,
    walkRollZ: 0.052,
    walkHeadStabilize: 0.5,
    attackDuration: 1.14,
    attackCooldown: 0.48,
    defeatDuration: 0.96,
    defeatSideRoll: -0.2,
    defeatPitchX: -1.42,
    defeatTwistY: -0.22,
  },
  sarangay: {
    strideSpeed: 5.5,
    legAmp: 0.44,
    walkLeftArmSwing: 0.38,
    walkRightArmSwing: 0.28,
    walkLeanX: 0.06,
    walkTwistY: 0.085,
    walkRollZ: 0.05,
    walkHeadStabilize: 0.5,
    attackDuration: 1.24,
    attackCooldown: 0.52,
    defeatDuration: 1.15,
    defeatSideRoll: 0.28,
    defeatPitchX: -1.4,
    defeatTwistY: 0.2,
  },
};

export const FRONTIER_ANIM_CONFIGS: Record<FrontierUnitId, ArticulatedAnimConfig> = {
  pulis: {
    strideSpeed: 8.4,
    legAmp: 0.56,
    walkLeftArmSwing: 0.42,
    walkRightArmSwing: 0.24,
    walkLeanX: 0.04,
    walkTwistY: 0.07,
    walkRollZ: 0.032,
    walkHeadStabilize: 0.6,
    attackDuration: 0.84,
    attackCooldown: 0.42,
    defeatDuration: 0.94,
    defeatSideRoll: 0.24,
    defeatPitchX: -1.38,
    defeatTwistY: 0.28,
  },
  sundalo: {
    strideSpeed: 8.2,
    legAmp: 0.54,
    walkLeftArmSwing: 0.26,
    walkRightArmSwing: 0.08,
    walkLeanX: 0.055,
    walkTwistY: 0.06,
    walkRollZ: 0.03,
    walkHeadStabilize: 0.65,
    attackDuration: 1.06,
    attackCooldown: 0.44,
    defeatDuration: 0.96,
    defeatSideRoll: -0.34,
    defeatPitchX: -1.36,
    defeatTwistY: -0.26,
  },
  arnisador: {
    strideSpeed: 9.4,
    legAmp: 0.6,
    walkLeftArmSwing: 0.28,
    walkRightArmSwing: 0.28,
    walkLeanX: 0.06,
    walkTwistY: 0.09,
    walkRollZ: 0.035,
    walkHeadStabilize: 0.65,
    attackDuration: 0.86,
    attackCooldown: 0.36,
    defeatDuration: 0.92,
    defeatSideRoll: 0.42,
    defeatPitchX: -1.32,
    defeatTwistY: 0.36,
  },
  bumbero: {
    strideSpeed: 7.0,
    legAmp: 0.48,
    walkLeftArmSwing: 0.38,
    walkRightArmSwing: 0.22,
    walkLeanX: 0.055,
    walkTwistY: 0.075,
    walkRollZ: 0.045,
    walkHeadStabilize: 0.55,
    attackDuration: 1.12,
    attackCooldown: 0.48,
    defeatDuration: 1.04,
    defeatSideRoll: 0.22,
    defeatPitchX: 1.42,
    defeatTwistY: -0.22,
  },
  tanod: {
    strideSpeed: 7.8,
    legAmp: 0.5,
    walkLeftArmSwing: 0.2,
    walkRightArmSwing: 0.26,
    walkLeanX: 0.05,
    walkTwistY: 0.07,
    walkRollZ: 0.04,
    walkHeadStabilize: 0.6,
    attackDuration: 1.02,
    attackCooldown: 0.44,
    defeatDuration: 0.98,
    defeatSideRoll: -0.26,
    defeatPitchX: -1.36,
    defeatTwistY: -0.28,
  },
  manggugubat: {
    strideSpeed: 8.6,
    legAmp: 0.56,
    walkLeftArmSwing: 0.14,
    walkRightArmSwing: 0.28,
    walkLeanX: 0.07,
    walkTwistY: 0.08,
    walkRollZ: 0.038,
    walkHeadStabilize: 0.6,
    attackDuration: 1.04,
    attackCooldown: 0.44,
    defeatDuration: 1.02,
    defeatSideRoll: -1.44,
    defeatPitchX: -0.32,
    defeatTwistY: -0.22,
  },
  tikbalang: {
    strideSpeed: 7.4,
    legAmp: 0.56,
    walkLeftArmSwing: 0.38,
    walkRightArmSwing: 0.38,
    walkLeanX: 0.065,
    walkTwistY: 0.085,
    walkRollZ: 0.048,
    walkHeadStabilize: 0.55,
    attackDuration: 1.08,
    attackCooldown: 0.46,
    defeatDuration: 1.12,
    defeatSideRoll: 0.52,
    defeatPitchX: -1.34,
    defeatTwistY: 0.32,
  },
  kapre: {
    strideSpeed: 5.0,
    legAmp: 0.44,
    walkLeftArmSwing: 0.22,
    walkRightArmSwing: 0.28,
    walkLeanX: 0.06,
    walkTwistY: 0.08,
    walkRollZ: 0.055,
    walkHeadStabilize: 0.45,
    attackDuration: 1.24,
    attackCooldown: 0.52,
    defeatDuration: 1.24,
    defeatSideRoll: -0.26,
    defeatPitchX: 1.42,
    defeatTwistY: 0.24,
  },
  bungisngis: {
    strideSpeed: 5.5,
    legAmp: 0.46,
    walkLeftArmSwing: 0.34,
    walkRightArmSwing: 0.26,
    walkLeanX: 0.05,
    walkTwistY: 0.08,
    walkRollZ: 0.055,
    walkHeadStabilize: 0.48,
    attackDuration: 1.2,
    attackCooldown: 0.5,
    defeatDuration: 1.2,
    defeatSideRoll: 1.42,
    defeatPitchX: -0.34,
    defeatTwistY: 0.28,
  },
  siyokoy: {
    strideSpeed: 8.8,
    legAmp: 0.58,
    walkLeftArmSwing: 0.36,
    walkRightArmSwing: 0.24,
    walkLeanX: 0.085,
    walkTwistY: 0.09,
    walkRollZ: 0.04,
    walkHeadStabilize: 0.65,
    attackDuration: 0.94,
    attackCooldown: 0.44,
    defeatDuration: 1.06,
    defeatSideRoll: -1.42,
    defeatPitchX: -0.34,
    defeatTwistY: -0.3,
  },
};

export const WEAVER_ANIM_CONFIGS: Record<WeaverUnitId, ArticulatedAnimConfig> = {
  doktor: {
    strideSpeed: 8.0,
    legAmp: 0.48,
    walkLeftArmSwing: 0.36,
    walkRightArmSwing: 0.36,
    walkLeanX: 0.04,
    walkTwistY: 0.065,
    walkRollZ: 0.03,
    walkHeadStabilize: 0.6,
    attackDuration: 0.9,
    attackCooldown: 0.44,
    defeatDuration: 0.96,
    defeatSideRoll: -0.26,
    defeatPitchX: -1.4,
    defeatTwistY: -0.22,
  },
  guro: {
    strideSpeed: 8.4,
    legAmp: 0.46,
    walkLeftArmSwing: 0.38,
    walkRightArmSwing: 0.38,
    walkLeanX: 0.03,
    walkTwistY: 0.06,
    walkRollZ: 0.028,
    walkHeadStabilize: 0.65,
    attackDuration: 0.88,
    attackCooldown: 0.42,
    defeatDuration: 0.94,
    defeatSideRoll: 0.44,
    defeatPitchX: -1.34,
    defeatTwistY: 0.28,
  },
  abogado: {
    strideSpeed: 8.0,
    legAmp: 0.48,
    walkLeftArmSwing: 0.14,
    walkRightArmSwing: 0.38,
    walkLeanX: 0.035,
    walkTwistY: 0.065,
    walkRollZ: 0.03,
    walkHeadStabilize: 0.65,
    attackDuration: 0.88,
    attackCooldown: 0.42,
    defeatDuration: 0.98,
    defeatSideRoll: 1.42,
    defeatPitchX: -0.28,
    defeatTwistY: 0.2,
  },
  albularyo: {
    strideSpeed: 7.4,
    legAmp: 0.44,
    walkLeftArmSwing: 0.12,
    walkRightArmSwing: 0.36,
    walkLeanX: 0.05,
    walkTwistY: 0.06,
    walkRollZ: 0.032,
    walkHeadStabilize: 0.6,
    attackDuration: 1.0,
    attackCooldown: 0.46,
    defeatDuration: 0.98,
    defeatSideRoll: -0.34,
    defeatPitchX: -1.36,
    defeatTwistY: -0.24,
  },
  pari: {
    strideSpeed: 7.2,
    legAmp: 0.22,
    walkLeftArmSwing: 0.12,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.025,
    walkTwistY: 0.05,
    walkRollZ: 0.03,
    walkHeadStabilize: 0.7,
    attackDuration: 0.98,
    attackCooldown: 0.46,
    defeatDuration: 1.04,
    defeatSideRoll: -1.42,
    defeatPitchX: -0.24,
    defeatTwistY: -0.22,
  },
  mangkukulam: {
    strideSpeed: 7.6,
    legAmp: 0.22,
    walkLeftArmSwing: 0.12,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.04,
    walkTwistY: 0.055,
    walkRollZ: 0.028,
    walkHeadStabilize: 0.65,
    attackDuration: 0.96,
    attackCooldown: 0.44,
    defeatDuration: 1.0,
    defeatSideRoll: 0.24,
    defeatPitchX: 1.38,
    defeatTwistY: 0.24,
  },
  mambabarang: {
    strideSpeed: 8.2,
    legAmp: 0.48,
    walkLeftArmSwing: 0.38,
    walkRightArmSwing: 0.16,
    walkLeanX: 0.055,
    walkTwistY: 0.07,
    walkRollZ: 0.034,
    walkHeadStabilize: 0.6,
    attackDuration: 0.94,
    attackCooldown: 0.44,
    defeatDuration: 0.98,
    defeatSideRoll: -1.44,
    defeatPitchX: -0.3,
    defeatTwistY: -0.26,
  },
  diwata: {
    strideSpeed: 6.2,
    legAmp: 0,
    walkLeftArmSwing: 0.18,
    walkRightArmSwing: 0.08,
    walkLeanX: 0.08,
    walkTwistY: 0.06,
    walkRollZ: 0.035,
    walkHeadStabilize: 0.75,
    attackDuration: 1.02,
    attackCooldown: 0.48,
    defeatDuration: 1.08,
    defeatSideRoll: 0.52,
    defeatPitchX: -1.28,
    defeatTwistY: 0.55,
  },
  engkanto: {
    strideSpeed: 8.4,
    legAmp: 0.44,
    walkLeftArmSwing: 0.36,
    walkRightArmSwing: 0.14,
    walkLeanX: 0.035,
    walkTwistY: 0.065,
    walkRollZ: 0.028,
    walkHeadStabilize: 0.7,
    attackDuration: 0.94,
    attackCooldown: 0.44,
    defeatDuration: 1.0,
    defeatSideRoll: 0.32,
    defeatPitchX: -1.38,
    defeatTwistY: 0.24,
  },
  tamawo: {
    strideSpeed: 6.4,
    legAmp: 0.44,
    walkLeftArmSwing: 0.34,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.05,
    walkTwistY: 0.075,
    walkRollZ: 0.045,
    walkHeadStabilize: 0.55,
    attackDuration: 1.06,
    attackCooldown: 0.5,
    defeatDuration: 1.16,
    defeatSideRoll: -0.24,
    defeatPitchX: 1.42,
    defeatTwistY: 0.22,
  },
};

export const FABLE_ANIM_CONFIGS: Record<FableUnitId, ArticulatedAnimConfig> = {
  tsuper: {
    strideSpeed: 7.6,
    legAmp: 0.48,
    walkLeftArmSwing: 0.36,
    walkRightArmSwing: 0.36,
    walkLeanX: 0.04,
    walkTwistY: 0.075,
    walkRollZ: 0.042,
    walkHeadStabilize: 0.55,
    attackDuration: 0.9,
    attackCooldown: 0.44,
    defeatDuration: 0.98,
    defeatSideRoll: 0.24,
    defeatPitchX: -1.4,
    defeatTwistY: 0.2,
  },
  musikero: {
    strideSpeed: 8.4,
    legAmp: 0.5,
    walkLeftArmSwing: 0,
    walkRightArmSwing: 0,
    walkLeanX: 0.03,
    walkTwistY: 0.06,
    walkRollZ: 0.03,
    walkHeadStabilize: 0.65,
    attackDuration: 1.04,
    attackCooldown: 0.44,
    defeatDuration: 1.0,
    defeatSideRoll: 1.42,
    defeatPitchX: -0.26,
    defeatTwistY: 0.24,
  },
  tiyanak: {
    strideSpeed: 11.2,
    legAmp: 0.42,
    walkLeftArmSwing: 0.3,
    walkRightArmSwing: 0.3,
    walkLeanX: 0.095,
    walkTwistY: 0.095,
    walkRollZ: 0.075,
    walkHeadStabilize: 0.45,
    attackDuration: 0.86,
    attackCooldown: 0.38,
    defeatDuration: 0.88,
    defeatSideRoll: -0.22,
    defeatPitchX: -1.44,
    defeatTwistY: -0.34,
  },
  sigbin: {
    strideSpeed: 10.4,
    legAmp: 0.48,
    walkLeftArmSwing: 0.26,
    walkRightArmSwing: 0.26,
    walkLeanX: 0.085,
    walkTwistY: 0.09,
    walkRollZ: 0.052,
    walkHeadStabilize: 0.55,
    attackDuration: 0.96,
    attackCooldown: 0.42,
    defeatDuration: 1.02,
    defeatSideRoll: -1.42,
    defeatPitchX: -0.32,
    defeatTwistY: -0.28,
  },
  santelmo: {
    strideSpeed: 7.0,
    legAmp: 0,
    walkLeftArmSwing: 0.24,
    walkRightArmSwing: 0.24,
    walkLeanX: 0.08,
    walkTwistY: 0.14,
    walkRollZ: 0.04,
    walkHeadStabilize: 0.6,
    attackDuration: 1.06,
    attackCooldown: 0.44,
    defeatDuration: 1.06,
    defeatSideRoll: 0.38,
    defeatPitchX: -1.36,
    defeatTwistY: 0.62,
  },
  tigmamanukan: {
    strideSpeed: 8.8,
    legAmp: 0,
    walkLeftArmSwing: 0,
    walkRightArmSwing: 0,
    walkLeanX: 0.09,
    walkTwistY: 0.06,
    walkRollZ: 0.055,
    walkHeadStabilize: 0.75,
    attackDuration: 0.96,
    attackCooldown: 0.42,
    defeatDuration: 1.04,
    defeatSideRoll: 0.08,
    defeatPitchX: 1.45,
    defeatTwistY: 0.14,
  },
  manananggal: {
    strideSpeed: 6.4,
    legAmp: 0,
    walkLeftArmSwing: 0.16,
    walkRightArmSwing: 0.16,
    walkLeanX: 0.09,
    walkTwistY: 0.075,
    walkRollZ: 0.04,
    walkHeadStabilize: 0.7,
    attackDuration: 1.02,
    attackCooldown: 0.44,
    defeatDuration: 1.08,
    defeatSideRoll: -0.16,
    defeatPitchX: 1.42,
    defeatTwistY: -0.22,
  },
  aswang: {
    strideSpeed: 9.8,
    legAmp: 0.44,
    walkLeftArmSwing: 0.34,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.08,
    walkTwistY: 0.09,
    walkRollZ: 0.042,
    walkHeadStabilize: 0.6,
    attackDuration: 0.94,
    attackCooldown: 0.42,
    defeatDuration: 1.04,
    defeatSideRoll: -1.42,
    defeatPitchX: -0.34,
    defeatTwistY: -0.28,
  },
  berberoka: {
    strideSpeed: 6.2,
    legAmp: 0.46,
    walkLeftArmSwing: 0.34,
    walkRightArmSwing: 0.34,
    walkLeanX: 0.055,
    walkTwistY: 0.085,
    walkRollZ: 0.058,
    walkHeadStabilize: 0.45,
    attackDuration: 1.2,
    attackCooldown: 0.52,
    defeatDuration: 1.22,
    defeatSideRoll: -0.24,
    defeatPitchX: 1.42,
    defeatTwistY: 0.22,
  },
  batibat: {
    strideSpeed: 5.4,
    legAmp: 0.42,
    walkLeftArmSwing: 0.32,
    walkRightArmSwing: 0.32,
    walkLeanX: 0.05,
    walkTwistY: 0.08,
    walkRollZ: 0.055,
    walkHeadStabilize: 0.45,
    attackDuration: 1.26,
    attackCooldown: 0.54,
    defeatDuration: 1.26,
    defeatSideRoll: 0.26,
    defeatPitchX: 1.4,
    defeatTwistY: -0.22,
  },
};

export const ARTICULATED_ANIM_CONFIGS: Record<ArticulatedAnimUnitId, ArticulatedAnimConfig> = {
  ...MAKER_ANIM_CONFIGS,
  ...FRONTIER_ANIM_CONFIGS,
  ...WEAVER_ANIM_CONFIGS,
  ...FABLE_ANIM_CONFIGS,
};

function clamp01(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothPulse(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  if (t < peak) return easeOutCubic((t - start) / Math.max(1e-4, peak - start));
  return 1 - easeInOutCubic((t - peak) / Math.max(1e-4, end - peak));
}

function isCradleLeftArm(id: ArticulatedAnimUnitId): boolean {
  return (
    id === 'mason' ||
    id === 'karpintero' ||
    id === 'albularyo' ||
    id === 'pari' ||
    id === 'mangkukulam'
  );
}

function isLevelPalmLeftCradle(id: ArticulatedAnimUnitId): boolean {
  return id === 'albularyo' || id === 'pari' || id === 'mangkukulam';
}

export interface EvaluateArticulatedParams {
  id: ArticulatedAnimUnitId;
  state: UnitAnimationState;
  stateTime: number;
  elapsed: number;
  walkPhase: number;
  baseLeftArmRot: readonly [number, number, number];
  baseRightArmRot: readonly [number, number, number];
  baseBodyTiltX?: number;
  bounceAmp: number;
  heightWorldUnits?: number;
  loopAttack?: boolean;
}

export interface EvaluateMakerParams extends EvaluateArticulatedParams {
  id: MakerUnitId;
}

export interface EvaluateFrontierParams extends EvaluateArticulatedParams {
  id: FrontierUnitId;
}

export interface EvaluateWeaverParams extends EvaluateArticulatedParams {
  id: WeaverUnitId;
}

export interface EvaluateFableParams extends EvaluateArticulatedParams {
  id: FableUnitId;
}

export function createEmptyUnitPose(): UnitPoseOutput {
  return {
    bodyPos: { x: 0, y: 0, z: 0 },
    bodyRot: { x: 0, y: 0, z: 0 },
    hipPos: { x: 0, y: 0, z: 0 },
    hipRot: { x: 0, y: 0, z: 0 },
    waistRot: { x: 0, y: 0, z: 0 },
    neckRot: { x: 0, y: 0, z: 0 },
    headRot: { x: 0, y: 0, z: 0 },
    leftShoulderRot: { x: 0, y: 0, z: 0 },
    rightShoulderRot: { x: 0, y: 0, z: 0 },
    leftArmRot: { x: 0, y: 0, z: 0 },
    leftElbowRot: { x: 0, y: 0, z: 0 },
    leftHandRot: { x: 0, y: 0, z: 0 },
    rightArmRot: { x: 0, y: 0, z: 0 },
    rightElbowRot: { x: 0, y: 0, z: 0 },
    rightHandRot: { x: 0, y: 0, z: 0 },
    leftLegRot: { x: 0, y: 0, z: 0 },
    leftKneeRot: { x: 0, y: 0, z: 0 },
    leftFootRot: { x: 0, y: 0, z: 0 },
    rightLegRot: { x: 0, y: 0, z: 0 },
    rightKneeRot: { x: 0, y: 0, z: 0 },
    rightFootRot: { x: 0, y: 0, z: 0 },
    leftWingRot: { x: 0, y: 0, z: 0 },
    rightWingRot: { x: 0, y: 0, z: 0 },
    tailRot: { x: 0, y: 0, z: 0 },
    emissiveScale: 1,
    shadowScale: 1,
    shadowOpacity: 0.55,
    forceEyesClosed: false,
    attackVfxStrength: undefined,
    attackVfxKind: undefined,
    attackVfxBeat: undefined,
    attackVfxColorHex: undefined,
    attackVfxSide: undefined,
  };
}

function resetUnitPose(
  pose: UnitPoseOutput,
  baseBodyTiltX: number,
  lBaseX: number,
  lBaseY: number,
  lBaseZ: number,
  idleLeftElbow: number,
  rBaseX: number,
  rBaseY: number,
  rBaseZ: number,
  idleRightElbow: number,
  baseIdleKnee: number
): UnitPoseOutput {
  pose.bodyPos.x = 0; pose.bodyPos.y = 0; pose.bodyPos.z = 0;
  pose.bodyRot.x = baseBodyTiltX; pose.bodyRot.y = 0; pose.bodyRot.z = 0;
  pose.hipPos.x = 0; pose.hipPos.y = 0; pose.hipPos.z = 0;
  pose.hipRot.x = 0; pose.hipRot.y = 0; pose.hipRot.z = 0;
  pose.waistRot.x = 0; pose.waistRot.y = 0; pose.waistRot.z = 0;
  pose.neckRot.x = 0; pose.neckRot.y = 0; pose.neckRot.z = 0;
  pose.headRot.x = 0; pose.headRot.y = 0; pose.headRot.z = 0;
  pose.leftShoulderRot.x = 0; pose.leftShoulderRot.y = 0; pose.leftShoulderRot.z = 0;
  pose.rightShoulderRot.x = 0; pose.rightShoulderRot.y = 0; pose.rightShoulderRot.z = 0;
  pose.leftArmRot.x = lBaseX; pose.leftArmRot.y = lBaseY; pose.leftArmRot.z = lBaseZ;
  pose.leftElbowRot.x = idleLeftElbow; pose.leftElbowRot.y = 0; pose.leftElbowRot.z = 0;
  pose.leftHandRot.x = 0; pose.leftHandRot.y = 0; pose.leftHandRot.z = 0;
  pose.rightArmRot.x = rBaseX; pose.rightArmRot.y = rBaseY; pose.rightArmRot.z = rBaseZ;
  pose.rightElbowRot.x = idleRightElbow; pose.rightElbowRot.y = 0; pose.rightElbowRot.z = 0;
  pose.rightHandRot.x = 0; pose.rightHandRot.y = 0; pose.rightHandRot.z = 0;
  pose.leftLegRot.x = 0; pose.leftLegRot.y = 0; pose.leftLegRot.z = 0;
  pose.leftKneeRot.x = baseIdleKnee; pose.leftKneeRot.y = 0; pose.leftKneeRot.z = 0;
  pose.leftFootRot.x = 0; pose.leftFootRot.y = 0; pose.leftFootRot.z = 0;
  pose.rightLegRot.x = 0; pose.rightLegRot.y = 0; pose.rightLegRot.z = 0;
  pose.rightKneeRot.x = baseIdleKnee; pose.rightKneeRot.y = 0; pose.rightKneeRot.z = 0;
  pose.rightFootRot.x = 0; pose.rightFootRot.y = 0; pose.rightFootRot.z = 0;
  pose.leftWingRot.x = 0; pose.leftWingRot.y = 0; pose.leftWingRot.z = 0;
  pose.rightWingRot.x = 0; pose.rightWingRot.y = 0; pose.rightWingRot.z = 0;
  pose.tailRot.x = 0; pose.tailRot.y = 0; pose.tailRot.z = 0;
  pose.emissiveScale = 1;
  pose.shadowScale = 1;
  pose.shadowOpacity = 0.55;
  pose.forceEyesClosed = false;
  pose.attackVfxStrength = undefined;
  pose.attackVfxKind = undefined;
  pose.attackVfxBeat = undefined;
  pose.attackVfxColorHex = undefined;
  pose.attackVfxSide = undefined;
  return pose;
}

/**
 * Pure deterministic animation pose evaluator for all articulated units (Makers & Frontiers).
 * Drives full articulated body rigs: pelvis (body), waist (chest), neck/head,
 * shoulders, elbows (forearms), hips, knees (shins), and tail.
 */
export function evaluateArticulatedPose(
  params: EvaluateArticulatedParams,
  outPose?: UnitPoseOutput
): UnitPoseOutput {
  const {
    id,
    state,
    stateTime,
    elapsed,
    walkPhase,
    baseLeftArmRot,
    baseRightArmRot,
    baseBodyTiltX = 0,
    bounceAmp,
    heightWorldUnits = 3.5,
    loopAttack = true,
  } = params;

  const cfg = ARTICULATED_ANIM_CONFIGS[id];
  const lBaseX = baseLeftArmRot[0];
  const lBaseY = baseLeftArmRot[1];
  const lBaseZ = baseLeftArmRot[2];
  const rBaseX = baseRightArmRot[0];
  const rBaseY = baseRightArmRot[1];
  const rBaseZ = baseRightArmRot[2];

  const idleLeftElbow = isCradleLeftArm(id)
    ? -0.18
    : id === 'musikero'
    ? -0.14
    : id === 'arnisador'
    ? -0.58
    : id === 'manggugubat' || id === 'sundalo' || id === 'tanod' || id === 'santelmo'
    ? -0.44
    : id === 'maglalako' || id === 'kapre'
    ? -0.34
    : id === 'tikbalang' || id === 'siyokoy' || id === 'sigbin' || id === 'aswang' || id === 'manananggal'
    ? -0.38
    : id === 'tiyanak'
    ? -0.42
    : id === 'abogado'
    ? -0.22
    : -0.26;
  const idleRightElbow =
    id === 'musikero'
      ? -0.3
      : id === 'arnisador'
      ? -0.52
      : id === 'maglalako' || id === 'santelmo'
      ? -0.44
      : id === 'bumbero' ||
        id === 'tanod' ||
        id === 'manggugubat' ||
        id === 'tikbalang' ||
        id === 'sigbin' ||
        id === 'aswang' ||
        id === 'manananggal'
      ? -0.38
      : id === 'tiyanak'
      ? -0.42
      : id === 'panday' ||
        id === 'sarangay' ||
        id === 'kapre' ||
        id === 'bungisngis' ||
        id === 'berberoka' ||
        id === 'batibat'
      ? -0.34
      : id === 'pulis'
      ? -0.26
      : id === 'sundalo'
      ? -0.18
      : id === 'siyokoy'
      ? -0.32
      : id === 'diwata'
      ? -0.22
      : id === 'mambabarang' || id === 'engkanto'
      ? -0.14
      : id === 'magsasaka' || id === 'nuno_sa_punso' || id === 'mangingisda'
      ? -0.22
      : -0.28;

  const isHover =
    id === 'diwata' || id === 'santelmo' || id === 'tigmamanukan' || id === 'manananggal';
  const hasWings = id === 'diwata' || id === 'tigmamanukan' || id === 'manananggal';
  const baseIdleKnee = isHover
    ? 0
    : id === 'tikbalang' || id === 'sigbin'
    ? 0.16
    : id === 'manggugubat' ||
      id === 'siyokoy' ||
      id === 'arnisador' ||
      id === 'tiyanak' ||
      id === 'aswang'
    ? 0.12
    : 0.08;

  const pose: UnitPoseOutput = resetUnitPose(
    outPose ?? createEmptyUnitPose(),
    baseBodyTiltX,
    lBaseX,
    lBaseY,
    lBaseZ,
    idleLeftElbow,
    rBaseX,
    rBaseY,
    rBaseZ,
    idleRightElbow,
    baseIdleKnee
  );

  const heavyPropLeftHand =
    id === 'manggugubat' ||
    id === 'karpintero' ||
    id === 'mason' ||
    id === 'abogado' ||
    id === 'mangingisda' ||
    id === 'maglalako' ||
    id === 'sundalo' ||
    id === 'bumbero' ||
    id === 'tanod' ||
    isLevelPalmLeftCradle(id);
  const heavyPropRightHand =
    id === 'tindera' ||
    id === 'sundalo' ||
    id === 'engkanto' ||
    id === 'pulis' ||
    id === 'bumbero' ||
    id === 'tanod' ||
    id === 'mambabarang' ||
    id === 'diwata' ||
    id === 'tsuper' ||
    id === 'mangingisda';

  if (state === 'idle') {
    const breathe = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
    const breathLag = Math.sin(elapsed * 2.6 - 0.5);
    pose.bodyPos.y = isHover ? Math.sin(elapsed * 2.4) * 0.2 : breathe * 0.022;
    if (!isHover && id !== 'tindera') {
      const sway = Math.sin(elapsed * 1.15);
      pose.hipPos.x = sway * 0.015;
      pose.hipRot.z = -sway * 0.018;
      pose.hipRot.y = Math.sin(elapsed * 0.85) * 0.018;
      pose.hipRot.x = breathe * 0.01;
    }
    pose.waistRot.x =
      id === 'tindera' || id === 'pari'
        ? 0.015 + Math.sin(elapsed * 2.6) * 0.012
        : id === 'engkanto' || id === 'aswang'
        ? 0.012 + Math.sin(elapsed * 2.4) * 0.012
        : id === 'bungisngis'
        ? 0.03 + Math.sin(elapsed * 5.2) * 0.032
        : 0.025 + Math.sin(elapsed * 2.6) * 0.02;
    pose.waistRot.y =
      id === 'santelmo'
        ? Math.sin(elapsed * 2.8) * 0.14
        : Math.sin(elapsed * 1.4) * (id === 'tindera' ? 0.02 : 0.045);

    if (!isHover) {
      const kneeRelax =
        (id === 'tindera' || id === 'pari' || id === 'mangkukulam'
          ? 0.06
          : id === 'tikbalang' || id === 'sigbin'
          ? 0.16
          : id === 'manggugubat' ||
            id === 'siyokoy' ||
            id === 'arnisador' ||
            id === 'tiyanak' ||
            id === 'aswang'
          ? 0.12
          : 0.09) +
        breathe * 0.035;
      pose.leftLegRot.x = -kneeRelax * 0.45;
      pose.rightLegRot.x = -kneeRelax * 0.45;
      pose.leftKneeRot.x = kneeRelax;
      pose.rightKneeRot.x = kneeRelax;
      // Keep soles planted smoothly against floor
      pose.leftFootRot.x = -(pose.leftLegRot.x + pose.leftKneeRot.x + pose.hipRot.x) * 0.86;
      pose.rightFootRot.x = -(pose.rightLegRot.x + pose.rightKneeRot.x + pose.hipRot.x) * 0.86;
    }

    // Subtle clavicle respiration
    if (id !== 'tigmamanukan') {
      const shScale = id === 'tindera' || id === 'maglalako' || id === 'musikero' ? 0.35 : 1;
      pose.leftShoulderRot.z = breathe * 0.024 * shScale;
      pose.rightShoulderRot.z = -breathe * 0.024 * shScale;
      pose.leftShoulderRot.x = breathLag * 0.012 * shScale;
      pose.rightShoulderRot.x = breathLag * 0.012 * shScale;
    }

    if (id === 'musikero') {
      // Hold fretboard softly while right forearm strums rhythmically over soundhole
      pose.leftArmRot.x = lBaseX + Math.sin(elapsed * 2.2) * 0.02;
      pose.leftArmRot.z = lBaseZ + 0.04;
      pose.leftElbowRot.x = idleLeftElbow - breathe * 0.03;
      pose.rightArmRot.x = rBaseX + Math.sin(elapsed * 7.2) * 0.05;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightElbowRot.x = idleRightElbow - Math.sin(elapsed * 7.2) * 0.15;
    } else if (id === 'magsasaka') {
      // Farmer surveys paddies resting heavy Asarol hoe comfortably across right hip
      pose.bodyPos.x = Math.sin(elapsed * 1.1) * 0.018;
      pose.leftArmRot.x = lBaseX + Math.sin(elapsed * 2.6) * 0.04;
      pose.leftElbowRot.x = idleLeftElbow - breathe * 0.06;
      pose.rightArmRot.x = rBaseX + 0.14 - Math.sin(elapsed * 2.6) * 0.025;
      pose.rightArmRot.z = rBaseZ - 0.05;
      pose.rightElbowRot.x = idleRightElbow - breathe * 0.05;
    } else if (id === 'panday') {
      // Blacksmith coiled forge-ready stance: left tong-cuff hand braced, right hand gently hefts hammer
      const heft = Math.sin(elapsed * 2.4);
      pose.waistRot.y = 0.06 + Math.sin(elapsed * 1.2) * 0.03;
      pose.leftArmRot.x = lBaseX - 0.22 + heft * 0.03;
      pose.leftArmRot.y = lBaseY - 0.12;
      pose.leftElbowRot.x = -0.48 - breathe * 0.06;
      pose.rightArmRot.x = rBaseX - heft * 0.05;
      pose.rightArmRot.z = rBaseZ - 0.04;
      pose.rightElbowRot.x = -0.36 - heft * 0.08;
    } else if (id === 'mangingisda') {
      // Fisherman keeps left Bangus bucket hanging plumb-vertical while lightly jigging bamboo rod tip
      const jig = Math.sin(elapsed * 3.2);
      pose.leftArmRot.x = lBaseX - pose.bodyRot.x - pose.waistRot.x * 0.85;
      pose.leftArmRot.z = lBaseZ + 0.07;
      pose.leftElbowRot.x = -0.18 - breathe * 0.02;
      pose.rightArmRot.x = rBaseX + 0.12 + jig * 0.04;
      pose.rightArmRot.y = rBaseY + Math.sin(elapsed * 1.3) * 0.06;
      pose.rightElbowRot.x = -0.22 - jig * 0.06;
    } else if (id === 'tindera') {
      // Market queen balances Bilao tray level on head and keeps right produce basket upright at hip
      pose.leftArmRot.x = lBaseX - 0.1 + Math.sin(elapsed * 2.4) * 0.04;
      pose.leftElbowRot.x = -0.36 - breathe * 0.07;
      pose.rightArmRot.x = rBaseX - pose.waistRot.x * 0.7;
      pose.rightArmRot.z = rBaseZ - 0.05;
      pose.rightElbowRot.x = -0.22 - breathe * 0.02;
    } else if (id === 'maglalako') {
      // Left hand grips directly onto bamboo Pingga pole while right hand gives brass bell a double-chime
      const cycle = ((elapsed * 0.3) % 1 + 1) % 1;
      const bellChime = Math.sin(cycle * Math.PI * 6) * smoothPulse(cycle, 0.55, 0.72, 0.9);
      pose.waistRot.y = Math.sin(elapsed * 1.1) * 0.022;
      pose.leftArmRot.x = -0.68 - breathe * 0.015;
      pose.leftArmRot.y = -0.04;
      pose.leftArmRot.z = -0.12;
      pose.leftElbowRot.x = -1.78 - breathe * 0.015;
      pose.rightArmRot.x = rBaseX + bellChime * 0.12;
      pose.rightArmRot.z = rBaseZ - Math.abs(bellChime) * 0.06;
      pose.rightElbowRot.x = idleRightElbow - Math.abs(bellChime) * 0.26;
    } else if (id === 'mason') {
      // Left arm cradles concrete hollow block tight while right steel trowel skims gently in front
      const skim = Math.sin(elapsed * 2.1);
      pose.leftArmRot.x = lBaseX + breathe * 0.02;
      pose.leftElbowRot.x = -0.22 - breathe * 0.03;
      pose.rightArmRot.x = rBaseX - 0.14 + skim * 0.04;
      pose.rightArmRot.y = rBaseY + 0.12 + skim * 0.1;
      pose.rightElbowRot.x = -0.34 - breathe * 0.06;
    } else if (id === 'karpintero') {
      // Cradles 2x4 timber beam under left arm while testing Lagari handsaw angle gently
      const sawTest = Math.sin(elapsed * 2.8);
      pose.leftArmRot.x = lBaseX + breathe * 0.02;
      pose.leftArmRot.z = lBaseZ + 0.05;
      pose.leftElbowRot.x = -0.2 - breathe * 0.03;
      pose.rightArmRot.x = rBaseX + sawTest * 0.05;
      pose.rightArmRot.z = rBaseZ - 0.04;
      pose.rightElbowRot.x = idleRightElbow - sawTest * 0.09;
    } else if (id === 'duwende') {
      // Raises glowing brass lantern ahead to peer into dark while cocking miner's pickaxe on shoulder
      pose.leftArmRot.x = -0.68 - breathe * 0.04;
      pose.leftArmRot.z = 0.28;
      pose.leftElbowRot.x = -0.52 - breathe * 0.05;
      pose.rightArmRot.x = rBaseX - 0.34 - Math.sin(elapsed * 2.6) * 0.04;
      pose.rightElbowRot.x = -0.38 - breathe * 0.06;
      pose.emissiveScale = 0.96 + breathe * 0.24;
    } else if (id === 'nuno_sa_punso') {
      // Ancient elder leans forward onto planted crystal staff with slow breathing nod
      pose.waistRot.x = 0.09 + Math.sin(elapsed * 2.0) * 0.02;
      pose.leftArmRot.x = lBaseX - 0.08 + Math.sin(elapsed * 2.0) * 0.03;
      pose.leftElbowRot.x = -0.32 - breathe * 0.05;
      pose.rightArmRot.x = rBaseX - 0.08 + Math.sin(elapsed * 2.0) * 0.02;
      pose.rightElbowRot.x = -0.2 - breathe * 0.03;
      pose.emissiveScale = 0.95 + breathe * 0.22;
    } else if (id === 'sarangay') {
      // Hulking bull colossus snorts, shifts weight, and holds double battle-axe menacingly clear of legs
      pose.waistRot.x = 0.04 + Math.sin(elapsed * 1.9) * 0.03;
      pose.leftArmRot.x = lBaseX + Math.sin(elapsed * 1.9) * 0.04;
      pose.leftArmRot.z = lBaseZ + 0.06;
      pose.leftElbowRot.x = -0.32 - breathe * 0.06;
      pose.rightArmRot.x = rBaseX - Math.sin(elapsed * 1.9) * 0.04;
      pose.rightArmRot.z = rBaseZ - 0.08;
      pose.rightElbowRot.x = -0.36 - breathe * 0.05;
      pose.emissiveScale = 0.96 + breathe * 0.18;
    } else if (id === 'sundalo') {
      // Tactical low-ready: tucks carbine stock into shoulder pocket well clear of helmet visor while support hand grips forend
      pose.rightArmRot.x = rBaseX + 0.98 - breathe * 0.015;
      pose.rightArmRot.y = rBaseY + 0.04;
      pose.rightArmRot.z = rBaseZ + 0.24;
      pose.rightElbowRot.x = -1.16 - breathe * 0.02;
      pose.leftArmRot.x = lBaseX - 0.44 - breathe * 0.015;
      pose.leftArmRot.y = lBaseY - 0.36;
      pose.leftArmRot.z = lBaseZ - 0.08;
      pose.leftElbowRot.x = -0.18 - breathe * 0.02;
    } else if (id === 'bumbero') {
      // Pressurized fire-hose ready stance: nozzle aims straight down-lane while left support hand reaches across to brace barrel
      pose.rightArmRot.x = rBaseX - Math.sin(elapsed * 2.4) * 0.025;
      pose.rightArmRot.y = rBaseY - 0.04;
      pose.rightArmRot.z = rBaseZ + 0.22;
      pose.rightElbowRot.x = idleRightElbow - breathe * 0.03;
      pose.leftArmRot.x = lBaseX - 0.48 - breathe * 0.02;
      pose.leftArmRot.y = lBaseY - 1.02;
      pose.leftArmRot.z = lBaseZ - 0.14;
      pose.leftElbowRot.x = -0.22 - breathe * 0.03;
    } else if (id !== 'tigmamanukan') {
      pose.leftArmRot.x = lBaseX + Math.sin(elapsed * 2.6) * 0.035;
      pose.rightArmRot.x = rBaseX - Math.sin(elapsed * 2.6) * 0.035;
      pose.leftElbowRot.x = idleLeftElbow - breathe * (isCradleLeftArm(id) ? 0.02 : 0.07);
      pose.rightElbowRot.x = idleRightElbow - breathe * (id === 'diwata' ? 0.02 : 0.06);
    }

    // Idle cervical spine & wrist micro-poise
    if (id === 'musikero') {
      pose.leftHandRot.y = Math.sin(elapsed * 2.2) * 0.04;
      pose.rightHandRot.z = Math.sin(elapsed * 7.2 + 0.45) * 0.16;
      pose.rightHandRot.x = Math.sin(elapsed * 7.2 + 0.45) * 0.06;
    } else if (id === 'mangingisda') {
      pose.leftHandRot.x = -(pose.waistRot.x * 0.15);
      pose.rightHandRot.x = 0.26 + Math.sin(elapsed * 3.2 - 0.5) * 0.08;
    } else if (id === 'maglalako') {
      const cycle = ((elapsed * 0.3) % 1 + 1) % 1;
      const bellChime = Math.sin(cycle * Math.PI * 6) * smoothPulse(cycle, 0.55, 0.72, 0.9);
      pose.leftHandRot.x = 0.15;
      pose.rightHandRot.x = bellChime * 0.24;
      pose.rightHandRot.z = -bellChime * 0.1;
    } else if (id === 'pulis' || id === 'bumbero') {
      pose.rightHandRot.x = 0.06 + breathLag * 0.03;
      if (id === 'bumbero') pose.leftHandRot.x = 0.06;
    } else if (id === 'sundalo') {
      pose.rightHandRot.x = 0.14;
      pose.leftHandRot.x = 0.12;
    } else if (id === 'tanod') {
      pose.leftHandRot.x = 0.34 - breathLag * 0.03;
      pose.rightHandRot.x = 0.28 + breathLag * 0.04;
    } else if (id === 'mambabarang') {
      pose.rightHandRot.x = 0.42 + breathLag * 0.04;
      pose.leftHandRot.x = -breathLag * 0.045;
    } else if (isLevelPalmLeftCradle(id)) {
      pose.leftHandRot.x =
        -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.leftArmRot.x + pose.leftElbowRot.x) *
        0.92;
      pose.rightHandRot.x = breathLag * 0.055;
    } else if (id === 'diwata') {
      pose.leftHandRot.x = -breathLag * 0.045;
      pose.rightHandRot.x =
        -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.rightArmRot.x + pose.rightElbowRot.x) *
        0.9;
    } else if (id === 'tsuper') {
      pose.leftHandRot.x = -breathLag * 0.045;
      pose.rightHandRot.x = 0.26 + breathLag * 0.04;
    } else if (id !== 'tigmamanukan') {
      if (!heavyPropLeftHand) pose.leftHandRot.x = -breathLag * 0.045;
      if (!heavyPropRightHand) pose.rightHandRot.x = breathLag * 0.055;
    }

    if (id === 'tindera') {
      pose.neckRot.x = -(pose.hipRot.x + pose.waistRot.x) * 0.45;
      pose.neckRot.y = -pose.waistRot.y * 0.22;
      pose.neckRot.z = -(pose.hipRot.z + pose.waistRot.z) * 0.45;
      pose.headRot.x = -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.neckRot.x);
      pose.headRot.y = -(pose.waistRot.y + pose.neckRot.y) * 0.45 + Math.sin(elapsed * 1.6) * 0.04;
      pose.headRot.z = -(pose.bodyRot.z + pose.hipRot.z + pose.waistRot.z + pose.neckRot.z);
    } else if (id === 'duwende') {
      pose.neckRot.y = Math.sin(elapsed * 2.4 - 0.35) * 0.055;
      pose.neckRot.x = -0.02 + Math.sin(elapsed * 3.8 - 0.35) * 0.015;
      pose.headRot.y = Math.sin(elapsed * 2.4) * 0.1;
      pose.headRot.x = -0.02 + Math.sin(elapsed * 3.8) * 0.025;
    } else if (id === 'nuno_sa_punso') {
      pose.neckRot.y = Math.sin(elapsed * 1.2 - 0.3) * 0.03;
      pose.neckRot.x = 0.025;
      pose.headRot.y = Math.sin(elapsed * 1.2) * 0.05;
      pose.headRot.x = 0.02 + Math.sin(elapsed * 2.0) * 0.03;
    } else if (id === 'sarangay') {
      pose.neckRot.y = Math.sin(elapsed * 1.5 - 0.35) * 0.04;
      pose.neckRot.x = 0.03;
      pose.headRot.y = Math.sin(elapsed * 1.5) * 0.06;
      pose.headRot.x = 0.03 + Math.sin(elapsed * 1.9) * 0.03;
    } else if (id === 'bungisngis') {
      pose.neckRot.y = Math.sin(elapsed * 1.8 - 0.3) * 0.05;
      pose.neckRot.x = -0.02 + Math.sin(elapsed * 5.2 - 0.3) * 0.02;
      pose.headRot.y = Math.sin(elapsed * 1.8) * 0.08;
      pose.headRot.x = -0.02 + Math.sin(elapsed * 5.2) * 0.035;
    } else if (id === 'musikero') {
      pose.neckRot.y = Math.sin(elapsed * 1.8 - 0.3) * 0.03;
      pose.neckRot.x = 0.02 + Math.sin(elapsed * 3.6 - 0.3) * 0.018;
      pose.headRot.y = Math.sin(elapsed * 1.8) * 0.05;
      pose.headRot.x = 0.015 + Math.sin(elapsed * 3.6) * 0.026;
    } else {
      pose.neckRot.y = Math.sin(elapsed * 1.8 - 0.35) * 0.04;
      pose.neckRot.x = -breathLag * 0.014;
      pose.headRot.y = Math.sin(elapsed * 1.8) * 0.07;
      pose.headRot.x = Math.sin(elapsed * 2.6) * 0.02;
    }

    if (id === 'tanod') {
      pose.leftArmRot.y = lBaseY + Math.sin(elapsed * 1.5) * 0.16;
      pose.leftHandRot.y = Math.sin(elapsed * 1.5 - 0.4) * 0.08;
      pose.emissiveScale = 1 + breathe * 0.14;
    } else if (id === 'kapre') {
      const puff = 0.5 + 0.5 * Math.sin(elapsed * 1.9);
      pose.leftArmRot.x = lBaseX - Math.sin(elapsed * 2.2) * 0.04;
      pose.leftArmRot.z = lBaseZ + 0.04;
      pose.leftElbowRot.x = idleLeftElbow - puff * 0.06;
      pose.emissiveScale = 0.95 + puff * 0.35;
    } else if (hasWings) {
      const flapSpeed = id === 'tigmamanukan' ? 8.2 : id === 'manananggal' ? 5.6 : 7.0;
      const flapAmp = id === 'tigmamanukan' ? 0.44 : id === 'manananggal' ? 0.4 : 0.38;
      const flap = Math.sin(elapsed * flapSpeed) * flapAmp;
      pose.leftWingRot.z = flap;
      pose.rightWingRot.z = -flap;
      pose.emissiveScale = 0.96 + breathe * 0.2;
    } else if (
      id === 'albularyo' ||
      id === 'mangkukulam' ||
      id === 'mambabarang' ||
      id === 'engkanto' ||
      id === 'tamawo' ||
      id === 'musikero' ||
      id === 'tiyanak' ||
      id === 'sigbin' ||
      id === 'santelmo' ||
      id === 'aswang' ||
      id === 'berberoka' ||
      id === 'batibat'
    ) {
      pose.emissiveScale = 0.95 + breathe * 0.2;
    }

    if (id === 'sarangay' || id === 'tikbalang') {
      pose.tailRot.y = Math.sin(elapsed * 3.0) * 0.24;
    } else if (id === 'siyokoy') {
      pose.tailRot.y = Math.sin(elapsed * 3.2) * 0.28;
      pose.tailRot.z = Math.cos(elapsed * 3.2) * 0.08;
    } else if (id === 'sigbin' || id === 'aswang') {
      pose.tailRot.y = Math.sin(elapsed * 3.4) * 0.3;
      pose.tailRot.x = Math.cos(elapsed * 2.8) * 0.08;
    } else if (id === 'tigmamanukan') {
      pose.tailRot.x = Math.sin(elapsed * 2.4) * 0.1;
      pose.tailRot.y = Math.sin(elapsed * 1.8) * 0.12;
    }
    return pose;
  }

  if (state === 'walk') {
    const stride = Math.sin(walkPhase);
    const doubleStep = Math.abs(stride);
    const wristLag = Math.sin(walkPhase - 0.45);

    if (isHover) {
      // Hover glide (winged flyers Diwata/Tigmamanukan/Manananggal & swirling fire vortex Santelmo)
      const flap = hasWings ? Math.sin(walkPhase * 2) * (id === 'tigmamanukan' ? 0.65 : 0.56) : 0;
      pose.bodyPos.y = (id === 'tigmamanukan' ? 0.08 : 0.06) + Math.sin(walkPhase * 2) * 0.14;
      pose.bodyPos.x = stride * 0.025;
      pose.bodyRot.x = baseBodyTiltX + (id === 'tigmamanukan' ? 0.15 : 0.11) + doubleStep * 0.03;
      pose.hipRot.y = stride * cfg.walkTwistY * 0.72;
      pose.hipRot.z = stride * cfg.walkRollZ * 0.72;
      pose.bodyRot.y = stride * cfg.walkTwistY * 0.28;
      pose.bodyRot.z = stride * cfg.walkRollZ * 0.28;
      pose.waistRot.x = id === 'santelmo' ? 0.08 : 0.055;
      pose.waistRot.y = -stride * cfg.walkTwistY * (id === 'santelmo' ? 1.5 : 1.35);
      pose.waistRot.z = -stride * cfg.walkRollZ * 0.65;
      if (id !== 'tigmamanukan') {
        pose.leftShoulderRot.y = -stride * 0.045;
        pose.rightShoulderRot.y = stride * 0.045;
        pose.leftArmRot.x = lBaseX + 0.14 - stride * cfg.walkLeftArmSwing;
        pose.leftArmRot.z = lBaseZ + doubleStep * 0.08;
        pose.leftElbowRot.x = idleLeftElbow - doubleStep * 0.1;
        pose.leftHandRot.x = -wristLag * 0.08;
        pose.rightArmRot.x = rBaseX + (id === 'santelmo' ? 0.14 + stride * cfg.walkRightArmSwing : -doubleStep * 0.07);
        pose.rightElbowRot.x = idleRightElbow - doubleStep * 0.08;
        pose.rightHandRot.x =
          id === 'santelmo'
            ? wristLag * 0.09
            : id === 'diwata'
              ? -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.rightArmRot.x + pose.rightElbowRot.x) * 0.9
              : -doubleStep * 0.05;
      }
      if (hasWings) {
        pose.leftWingRot.z = flap;
        pose.leftWingRot.y = -0.14 + Math.cos(walkPhase * 2) * 0.14;
        pose.rightWingRot.z = -flap;
        pose.rightWingRot.y = 0.14 - Math.cos(walkPhase * 2) * 0.14;
      }
      if (id === 'tigmamanukan') {
        pose.tailRot.x = -0.12 + Math.cos(walkPhase * 2) * 0.18;
        pose.tailRot.y = stride * 0.18;
      }
      const totalYaw = pose.bodyRot.y + pose.hipRot.y + pose.waistRot.y;
      const totalRoll = pose.bodyRot.z + pose.hipRot.z + pose.waistRot.z;
      pose.neckRot.y = -totalYaw * (cfg.walkHeadStabilize * 0.35);
      pose.neckRot.x = -0.02;
      pose.headRot.y =
        Math.sin(walkPhase * 0.5) * 0.06 - totalYaw * (cfg.walkHeadStabilize * 0.65);
      pose.headRot.x = -0.03;
      pose.headRot.z = -totalRoll * 0.5;
      pose.emissiveScale = 1.04 + doubleStep * 0.2;
      return pose;
    }

    // Passing-phase & stance-cushion knee flexion (strictly >= 0 backward calf bend)
    const leftSwingKnee = Math.max(0, -Math.cos(walkPhase - 0.35));
    const rightSwingKnee = Math.max(0, Math.cos(walkPhase - 0.35));
    const leftStanceCushion = Math.max(0, Math.cos(walkPhase + 0.3)) * 0.14;
    const rightStanceCushion = Math.max(0, -Math.cos(walkPhase + 0.3)) * 0.14;
    const isSkirtedWalk = id === 'tindera' || id === 'pari' || id === 'mangkukulam';
    const kneeAmp = isSkirtedWalk
      ? 0.24
      : id === 'duwende' || id === 'nuno_sa_punso' || id === 'tiyanak'
      ? 0.54
      : id === 'sarangay' ||
        id === 'kapre' ||
        id === 'bungisngis' ||
        id === 'tamawo' ||
        id === 'berberoka' ||
        id === 'batibat'
      ? 0.54
      : id === 'tikbalang' || id === 'sigbin'
      ? 0.62
      : id === 'arnisador' || id === 'siyokoy' || id === 'aswang'
      ? 0.72
      : 0.68;
    const thighLiftScale = isSkirtedWalk
      ? 0.06
      : id === 'tikbalang' || id === 'sigbin'
      ? 0.2
      : 0.16;

    pose.leftLegRot.x = stride * cfg.legAmp - leftSwingKnee * thighLiftScale;
    pose.rightLegRot.x = -stride * cfg.legAmp - rightSwingKnee * thighLiftScale;
    pose.leftKneeRot.x =
      (id === 'tikbalang' || id === 'sigbin' ? 0.12 : 0.07) + leftSwingKnee * kneeAmp + leftStanceCushion;
    pose.rightKneeRot.x =
      (id === 'tikbalang' || id === 'sigbin' ? 0.12 : 0.07) + rightSwingKnee * kneeAmp + rightStanceCushion;

    // 3-phase ankle dorsiflexion (heel-strike / swing clearance) & plantarflexion (toe-off push)
    const ankleScale = isSkirtedWalk ? 0.42 : 1.0;
    const lHeelStrike = Math.max(0, Math.sin(walkPhase - 0.15));
    const lToeOff = Math.max(0, -Math.sin(walkPhase + 0.2));
    const rHeelStrike = Math.max(0, -Math.sin(walkPhase - 0.15));
    const rToeOff = Math.max(0, Math.sin(walkPhase + 0.2));
    pose.leftFootRot.x = (-lHeelStrike * 0.18 - leftSwingKnee * 0.22 + lToeOff * 0.25) * ankleScale;
    pose.rightFootRot.x = (-rHeelStrike * 0.18 - rightSwingKnee * 0.22 + rToeOff * 0.25) * ankleScale;
    pose.leftFootRot.z = -stride * cfg.walkRollZ * 0.45 * ankleScale;
    pose.rightFootRot.z = -stride * cfg.walkRollZ * 0.45 * ankleScale;

    // Pelvic Trendelenburg sway + counter-twisting upper chest at the waist
    pose.bodyRot.x = baseBodyTiltX + cfg.walkLeanX * 0.35 + doubleStep * 0.014;
    pose.bodyRot.y = stride * cfg.walkTwistY * 0.2;
    pose.bodyRot.z = stride * cfg.walkRollZ * 0.2;
    pose.bodyPos.y = doubleStep * bounceAmp;

    pose.hipPos.x = stride * 0.025;
    pose.hipPos.y = -Math.cos(walkPhase * 2) * 0.01;
    pose.hipRot.y = stride * cfg.walkTwistY * 0.85;
    pose.hipRot.z = stride * cfg.walkRollZ * 0.85;
    pose.hipRot.x = doubleStep * 0.012;

    pose.waistRot.x = cfg.walkLeanX * (id === 'engkanto' || id === 'aswang' ? 0.45 : 0.85) + doubleStep * 0.024;
    pose.waistRot.y = -stride * cfg.walkTwistY * (id === 'maglalako' ? 0.85 : 1.35);
    pose.waistRot.z = -stride * cfg.walkRollZ * 0.72;

    // Shoulder girdle elevation + scapular protraction coupled with arm swing
    const shSwing = id === 'tindera' || id === 'maglalako' || id === 'musikero' ? 0.35 : 1.0;
    pose.leftShoulderRot.y = -stride * 0.058 * shSwing;
    pose.rightShoulderRot.y = stride * 0.058 * shSwing;
    pose.leftShoulderRot.z = (doubleStep * 0.018 + Math.max(0, stride) * 0.022) * shSwing;
    pose.rightShoulderRot.z = (-doubleStep * 0.018 - Math.max(0, -stride) * 0.022) * shSwing;

    pose.leftArmRot.x = lBaseX - stride * cfg.walkLeftArmSwing;
    pose.leftArmRot.z = lBaseZ + Math.abs(stride) * 0.04;
    pose.rightArmRot.x =
      id === 'engkanto' ? rBaseX + stride * 0.12 : rBaseX + stride * cfg.walkRightArmSwing;
    pose.rightArmRot.z = rBaseZ - Math.abs(stride) * 0.03;

    // Natural elbow pumping (negative = forward/up flexion)
    pose.leftElbowRot.x = isCradleLeftArm(id)
      ? -0.18 - doubleStep * 0.07
      : id === 'musikero'
      ? -0.14 - doubleStep * 0.04
      : id === 'maglalako'
      ? -0.34 - doubleStep * 0.06
      : id === 'abogado'
      ? -0.22 - doubleStep * 0.06
      : id === 'arnisador'
      ? -0.48 - Math.max(0, stride) * 0.24 - Math.max(0, -stride) * 0.1
      : -0.22 - Math.max(0, stride) * (cfg.walkLeftArmSwing * 1.15) - Math.max(0, -stride) * 0.08;
    pose.rightElbowRot.x =
      id === 'musikero'
        ? -0.32 - Math.abs(Math.sin(walkPhase * 2)) * 0.2
        : id === 'engkanto' || id === 'mambabarang'
        ? -0.15 - doubleStep * 0.05
        : id === 'sundalo'
        ? -0.18 - doubleStep * 0.04
        : id === 'pulis' || id === 'bumbero' || id === 'tanod'
        ? -0.26 - doubleStep * 0.05
        : id === 'tsuper'
        ? -0.24 - doubleStep * 0.06
        : id === 'arnisador'
        ? -0.46 - Math.max(0, -stride) * 0.24 - Math.max(0, stride) * 0.1
        : -0.24 - Math.max(0, -stride) * (cfg.walkRightArmSwing * 1.15 + 0.14) - Math.max(0, stride) * 0.08;

    // Delayed wrist follow-through on free hands
    if (!heavyPropLeftHand) {
      pose.leftHandRot.x = -wristLag * cfg.walkLeftArmSwing * 0.22;
    }
    if (!heavyPropRightHand) {
      pose.rightHandRot.x = wristLag * cfg.walkRightArmSwing * 0.22;
    }

    // Signature Maker, Frontier, Weaver & Fable gait nuances
    if (id === 'musikero') {
      // Keeps fretboard fretted while strumming lively walking rhythm
      pose.rightArmRot.x = rBaseX + Math.sin(walkPhase * 2) * 0.07;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightHandRot.z = Math.sin(walkPhase * 2 + 0.5) * 0.16;
      pose.rightHandRot.x = Math.sin(walkPhase * 2 + 0.5) * 0.06;
      pose.neckRot.x = 0.015 + doubleStep * 0.02;
      pose.headRot.x = 0.025 + doubleStep * 0.03;
    } else if (id === 'magsasaka') {
      // Carries Asarol hoe comfortably angled outboard/hip level while striding under Bakid harvest basket
      pose.rightArmRot.x = rBaseX + 0.12 + stride * 0.12;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightElbowRot.x = -0.26 - doubleStep * 0.06;
      pose.rightHandRot.x = wristLag * 0.06;
    } else if (id === 'panday') {
      // Heavy braced forge-smith trudge: left forearm tucked, right hammer kept clear of thigh
      pose.leftArmRot.x = lBaseX - 0.16 - stride * 0.26;
      pose.leftElbowRot.x = -0.44 - Math.max(0, stride) * 0.16;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightHandRot.x = wristLag * 0.06;
    } else if (id === 'mangingisda') {
      // Left Bangus fish bucket stays plumb upright; right bamboo rod stays level-forward above ground
      pose.leftArmRot.x = lBaseX - pose.bodyRot.x - pose.waistRot.x * 0.7 - stride * 0.06;
      pose.leftArmRot.z = lBaseZ + 0.09;
      pose.leftElbowRot.x = -0.18 - doubleStep * 0.04;
      pose.leftHandRot.x = -(pose.hipRot.x + pose.waistRot.x) * 0.25;
      pose.rightArmRot.x = rBaseX + 0.08 + doubleStep * 0.04;
      pose.rightArmRot.y = rBaseY + stride * 0.12;
      pose.rightElbowRot.x = -0.22 - doubleStep * 0.05;
      pose.rightHandRot.x = 0.24 + wristLag * 0.08;
    } else if (id === 'maglalako') {
      // Left hand grips directly onto front Pingga yoke while right hand rings brass street bell on each double-step
      pose.waistRot.y = -stride * cfg.walkTwistY * 0.72;
      pose.leftArmRot.x = -0.68 - doubleStep * 0.015;
      pose.leftArmRot.y = -0.04;
      pose.leftArmRot.z = -0.12;
      pose.leftElbowRot.x = -1.78 - doubleStep * 0.015;
      pose.leftHandRot.x = 0.15;
      pose.rightArmRot.x = rBaseX + Math.sin(walkPhase * 2) * 0.22;
      pose.rightArmRot.z = rBaseZ - Math.cos(walkPhase * 2) * 0.09;
      pose.rightElbowRot.x = -0.44 - Math.abs(Math.sin(walkPhase * 2)) * 0.36;
      pose.rightHandRot.x = Math.sin(walkPhase * 2 + 0.4) * 0.18;
    } else if (id === 'tindera') {
      // Tight Patadyong steps, Bilao tray stabilized level atop head, right produce basket anchored upright
      pose.hipPos.x = stride * 0.012;
      pose.hipRot.z = stride * 0.018;
      pose.waistRot.x = 0.015;
      pose.waistRot.y = -stride * 0.045;
      pose.waistRot.z = -stride * 0.02;
      pose.rightArmRot.x = rBaseX - pose.bodyRot.x - 0.02;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightElbowRot.x = -0.2 - doubleStep * 0.03;
      const tYaw = pose.bodyRot.y + pose.hipRot.y + pose.waistRot.y;
      const tRoll = pose.bodyRot.z + pose.hipRot.z + pose.waistRot.z;
      pose.neckRot.x = -(pose.hipRot.x + pose.waistRot.x) * 0.45;
      pose.neckRot.z = -tRoll * 0.45;
      pose.neckRot.y = -tYaw * 0.22;
      pose.headRot.x = -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.neckRot.x);
      pose.headRot.z = -(tRoll + pose.neckRot.z) * 0.92;
      pose.headRot.y = -(tYaw + pose.neckRot.y) * 0.45 + Math.sin(walkPhase * 0.5) * 0.04;
    } else if (id === 'mason') {
      // Left arm hugs concrete hollow block steady while right trowel arm clears belt
      pose.leftArmRot.x = lBaseX - doubleStep * 0.04;
      pose.leftElbowRot.x = -0.22 - doubleStep * 0.04;
      pose.rightArmRot.y = rBaseY + 0.08;
    } else if (id === 'karpintero') {
      // Left arm steadies long 2x4 plank outboard; right Lagari handsaw rides angled forward-outward
      pose.leftArmRot.x = lBaseX - doubleStep * 0.05;
      pose.leftArmRot.z = lBaseZ + 0.06;
      pose.leftElbowRot.x = -0.2 - doubleStep * 0.05;
      pose.rightArmRot.z = rBaseZ - 0.06;
    } else if (id === 'duwende' || id === 'tiyanak') {
      pose.bodyPos.y = doubleStep * Math.max(bounceAmp, 0.11);
      if (id === 'duwende') {
        // Raises brass gnome lantern ahead as he trots, cocking miner pickaxe on right stride
        pose.leftArmRot.x = -0.74 - stride * 0.14;
        pose.leftArmRot.z = 0.28;
        pose.leftElbowRot.x = -0.52 - Math.max(0, stride) * 0.18;
        pose.leftHandRot.x = -stride * 0.06;
        pose.rightArmRot.x = rBaseX - 0.26 + stride * 0.36;
        pose.rightHandRot.x = wristLag * 0.12;
        pose.emissiveScale = 1.02 + doubleStep * 0.18;
      }
    } else if (id === 'nuno_sa_punso') {
      // Elder hunch & rhythmic walking-stick plant synchronized opposite left footstep
      pose.waistRot.x = 0.09 + doubleStep * 0.03;
      pose.rightArmRot.x = rBaseX - 0.08 + Math.sin(walkPhase) * 0.22;
      pose.rightElbowRot.x = -0.22 - Math.max(0, -stride) * 0.28;
      pose.rightHandRot.x = Math.sin(walkPhase + 0.3) * 0.08;
    } else if (id === 'sundalo') {
      pose.rightArmRot.x = rBaseX + 0.98 + stride * 0.04;
      pose.rightArmRot.y = rBaseY + 0.04 - stride * 0.04;
      pose.rightArmRot.z = rBaseZ + 0.24;
      pose.rightElbowRot.x = -1.16 - doubleStep * 0.04;
      pose.rightHandRot.x = 0.14;
      pose.leftArmRot.x = lBaseX - 0.44 - stride * 0.04;
      pose.leftArmRot.y = lBaseY - 0.36 - stride * 0.04;
      pose.leftArmRot.z = lBaseZ - 0.08;
      pose.leftElbowRot.x = -0.18 - doubleStep * 0.04;
      pose.leftHandRot.x = 0.12;
    } else if (id === 'pulis') {
      pose.rightArmRot.x = rBaseX + stride * 0.14;
      pose.rightElbowRot.x = -0.26 - doubleStep * 0.05;
      pose.rightHandRot.x = 0.04 - wristLag * 0.06;
    } else if (id === 'bumbero') {
      pose.rightArmRot.x = rBaseX + stride * 0.10;
      pose.rightArmRot.y = rBaseY - 0.04 - stride * 0.06;
      pose.rightArmRot.z = rBaseZ + 0.22;
      pose.rightElbowRot.x = -0.26 - doubleStep * 0.05;
      pose.rightHandRot.x = 0.04 - wristLag * 0.06;
      pose.leftArmRot.x = lBaseX - 0.48 - stride * 0.08;
      pose.leftArmRot.y = lBaseY - 1.02;
      pose.leftArmRot.z = lBaseZ - 0.14;
      pose.leftElbowRot.x = -0.22 - doubleStep * 0.05;
      pose.leftHandRot.x = 0.06;
    } else if (id === 'tanod') {
      pose.leftArmRot.x = lBaseX + stride * 0.10;
      pose.leftArmRot.y = lBaseY + Math.sin(walkPhase * 0.75) * 0.22;
      pose.leftElbowRot.x = -0.28 - doubleStep * 0.06;
      pose.leftHandRot.x = 0.36 - stride * 0.06;
      pose.leftHandRot.y = Math.sin(walkPhase * 0.75 - 0.35) * 0.08;
      pose.rightHandRot.x = 0.26 + wristLag * 0.08;
    } else if (id === 'mambabarang') {
      pose.rightArmRot.x = rBaseX + 0.08 + stride * 0.10;
      pose.rightElbowRot.x = -0.15 - doubleStep * 0.04;
      pose.rightHandRot.x = 0.32 - wristLag * 0.06;
    } else if (isLevelPalmLeftCradle(id)) {
      pose.leftHandRot.x =
        -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.leftArmRot.x + pose.leftElbowRot.x) *
        0.92;
    } else if (id === 'tsuper') {
      pose.rightHandRot.x = 0.22 + wristLag * 0.10;
    } else if (id === 'manggugubat') {
      pose.leftArmRot.y = lBaseY + 0.14;
      pose.leftElbowRot.x = -0.44 - doubleStep * 0.08;
    } else if (id === 'abogado') {
      pose.leftArmRot.z = lBaseZ + 0.06;
    } else if (id === 'sarangay' || id === 'tikbalang' || id === 'sigbin' || id === 'aswang') {
      if (id === 'sarangay') {
        pose.rightArmRot.z = rBaseZ - 0.1;
      }
      pose.tailRot.y = Math.sin(walkPhase * 1.2) * (id === 'tikbalang' || id === 'sigbin' ? 0.42 : 0.36);
      pose.tailRot.x = -0.08 + doubleStep * 0.08;
    } else if (id === 'siyokoy') {
      pose.tailRot.y = Math.sin(walkPhase * 1.15) * 0.44;
      pose.tailRot.z = Math.cos(walkPhase * 1.15) * 0.12;
    }

    if (id !== 'tindera') {
      const totalYaw = pose.bodyRot.y + pose.hipRot.y + pose.waistRot.y;
      const totalRoll = pose.bodyRot.z + pose.hipRot.z + pose.waistRot.z;
      pose.neckRot.y = -totalYaw * (cfg.walkHeadStabilize * 0.35);
      pose.neckRot.z = -totalRoll * 0.22;
      pose.neckRot.x = -doubleStep * 0.015;
      pose.headRot.y =
        Math.sin(walkPhase * 0.5) * 0.08 - totalYaw * (cfg.walkHeadStabilize * 0.65);
      pose.headRot.z = -totalRoll * 0.28;
    }
    return pose;
  }

  if (state === 'attack') {
    const cycleTotal = cfg.attackDuration + cfg.attackCooldown;
    const localTime = loopAttack
      ? ((stateTime % cycleTotal) + cycleTotal) % cycleTotal
      : Math.min(stateTime, cfg.attackDuration);
    const u = localTime <= cfg.attackDuration ? localTime / cfg.attackDuration : 1;

    // 4-phase combat envelope:
    // 0.00 - 0.32: windup (coil back waist & elbow, load knees)
    // 0.32 - 0.52: strike (explosive waist whip & limb extension)
    // 0.52 - 0.72: follow-through hold & recoil
    // 0.72 - 1.00: smooth recovery to combat stance
    const windup = smoothPulse(u, 0.0, 0.3, 0.44);
    const strike = smoothPulse(u, 0.28, 0.48, 0.96);
    const wristSnap = smoothPulse(u, 0.32, 0.5, 0.88);
    const impactFlash = smoothPulse(u, 0.34, 0.48, 0.68);
    const patternSpec = UNIT_ATTACK_PATTERNS[id];
    const patternVfx = evaluatePatternEnvelope(u, patternSpec.beatPeaks);
    pose.attackVfxStrength = patternVfx.strength;
    pose.attackVfxBeat = patternVfx.activeBeat;
    pose.attackVfxKind = patternSpec.vfxKind;
    pose.attackVfxColorHex = patternSpec.vfxColorHex;
    pose.attackVfxSide = patternSpec.vfxSide;

    // Base combat stance legs + knee flexion (omitted for legless hover unit Diwata)
    const stance = smoothPulse(u, 0.02, 0.42, 0.98);
    const isSkirted = id === 'tindera' || id === 'pari' || id === 'mangkukulam';
    if (!isHover) {
      const legLunge = isSkirted ? 0.2 : 0.44;
      pose.leftLegRot.x = -legLunge * stance + windup * 0.12;
      pose.rightLegRot.x = legLunge * 0.85 * stance - windup * 0.1;
      pose.leftLegRot.z = 0.07 * stance;
      pose.rightLegRot.z = -0.07 * stance;
      pose.leftKneeRot.x = 0.08 + (isSkirted ? 0.2 : 0.48) * stance + windup * 0.14;
      pose.rightKneeRot.x = 0.08 + windup * (isSkirted ? 0.24 : 0.62) + strike * (isSkirted ? 0.1 : 0.18);
      // Plant front foot flat on floor & drive rear ankle into push-off plantarflexion
      const ankleAmp = isSkirted ? 0.45 : 1.0;
      pose.leftFootRot.x = -(pose.leftLegRot.x + pose.leftKneeRot.x) * 0.72 * ankleAmp;
      pose.rightFootRot.x = (strike * 0.22 - windup * 0.14) * ankleAmp;
      pose.leftFootRot.z = -0.05 * stance * ankleAmp;
      pose.rightFootRot.z = 0.05 * stance * ankleAmp;
    }

    // Pelvic lunge & hip-lead anticipation
    pose.hipPos.z = -windup * 0.04 + strike * 0.08;
    pose.hipRot.y = id === 'tindera' ? windup * 0.12 - strike * 0.16 : -windup * 0.12 + strike * 0.15;
    pose.hipRot.x = -windup * 0.03 + strike * 0.05;

    // Clavicle/shoulder girdle drive into attack
    if (id !== 'tigmamanukan') {
      if (id === 'tindera') {
        pose.leftShoulderRot.y = windup * 0.09 - strike * 0.14;
        pose.leftShoulderRot.z = strike * 0.05;
      } else if (id === 'nuno_sa_punso') {
        pose.rightShoulderRot.y = strike * 0.1;
        pose.rightShoulderRot.z = windup * 0.04 + strike * 0.03;
        pose.leftShoulderRot.y = windup * 0.05 - strike * 0.07;
      } else if (id === 'magsasaka' || id === 'mangingisda') {
        pose.rightShoulderRot.y = -windup * 0.03 + strike * 0.14;
        pose.rightShoulderRot.z = windup * 0.04 + strike * 0.04;
        pose.leftShoulderRot.y = windup * 0.06 - strike * 0.08;
      } else {
        pose.rightShoulderRot.y = -windup * 0.03 + strike * 0.14;
        pose.rightShoulderRot.z = windup * 0.05 + strike * 0.04;
        pose.leftShoulderRot.y = windup * 0.06 - strike * 0.08;
      }
    }

    if (id === 'magsasaka') {
      // Asarol Mattock Cleave & Furrow Back-Drag: raises hoe over right shoulder, slams iron blade down, then drags soil back
      const chop = beatPulse(u, 0.28, 0.47, 0.68);
      const tillDrag = beatPulse(u, 0.58, 0.74, 0.92);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.16 + chop * 0.38 - tillDrag * 0.13;
      pose.bodyRot.y = -windup * 0.26 + chop * 0.32 - tillDrag * 0.14;
      pose.waistRot.x = -windup * 0.14 + chop * 0.24 - tillDrag * 0.10;
      pose.waistRot.y = -windup * 0.24 + chop * 0.26 - tillDrag * 0.11;
      pose.bodyPos.z = -windup * 0.08 + chop * 0.26 - tillDrag * 0.12;
      pose.bodyPos.y = windup * 0.06 - chop * 0.08 + tillDrag * 0.03;
      pose.rightArmRot.x = rBaseX - windup * 1.24 + chop * 0.68 - tillDrag * 0.32;
      pose.rightArmRot.y = rBaseY - windup * 0.36 + chop * 0.36 - tillDrag * 0.14;
      pose.rightArmRot.z = rBaseZ - 0.12 - windup * 0.58 - chop * 0.08;
      pose.rightElbowRot.x = -0.24 - windup * 0.46 + chop * 0.18 - tillDrag * 0.56;
      pose.leftArmRot.x = lBaseX - windup * 0.52 + chop * 0.46 - tillDrag * 0.28;
      pose.leftArmRot.z = lBaseZ + stance * 0.24;
      pose.leftElbowRot.x = -0.26 - windup * 0.54 - chop * 0.18;
    } else if (id === 'panday') {
      // Anvil Double-Tap & Tempering Slam: high forge coil -> heavy anvil drop -> rebound -> crisp second quench tap
      const drop1 = beatPulse(u, 0.3, 0.48, 0.62);
      const rebound = beatPulse(u, 0.55, 0.66, 0.76);
      const drop2 = beatPulse(u, 0.68, 0.79, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.18 + drop1 * 0.40 + drop2 * 0.26;
      pose.bodyRot.y = -windup * 0.34 + drop1 * 0.40 + drop2 * 0.26;
      pose.bodyRot.z = windup * 0.08 - drop1 * 0.10;
      pose.waistRot.x = -windup * 0.15 + drop1 * 0.26 - rebound * 0.12 + drop2 * 0.18;
      pose.waistRot.y = -windup * 0.26 + drop1 * 0.28 + drop2 * 0.18;
      pose.waistRot.z = windup * 0.05 - drop1 * 0.06;
      pose.bodyPos.z = -windup * 0.08 + drop1 * 0.26 + drop2 * 0.18;
      pose.bodyPos.y = windup * 0.06 - drop1 * 0.1 + rebound * 0.04 - drop2 * 0.07;
      pose.rightArmRot.x = rBaseX - windup * 1.56 + drop1 * 0.64 - rebound * 0.92 + drop2 * 0.52;
      pose.rightArmRot.y = rBaseY - windup * 0.38 + drop1 * 0.44 + drop2 * 0.26;
      pose.rightArmRot.z = rBaseZ - windup * 0.58 - drop1 * 0.14 - drop2 * 0.1;
      pose.rightElbowRot.x = -0.3 - windup * 0.48 + drop1 * 0.2 - rebound * 0.42 + drop2 * 0.18;
      pose.leftArmRot.x = lBaseX - windup * 0.68 + drop1 * 0.36 + drop2 * 0.24;
      pose.leftArmRot.y = lBaseY - stance * 0.32;
      pose.leftArmRot.z = lBaseZ + stance * 0.18;
      pose.leftElbowRot.x = -0.36 - windup * 0.52 - drop1 * 0.14;
      pose.emissiveScale = 1 + (drop1 + drop2) * 0.72;
    } else if (id === 'mangingisda') {
      // Overhead Whip-Cast, Rod-Tip Bait Twitch & Upward Hook-Set Yank (keeps bucket upright and rod aimed forward)
      const castStroke = beatPulse(u, 0.28, 0.46, 0.62);
      const rodTwitch = oscillateWindow(u, 0.5, 0.68, 2.0);
      const hookSet = beatPulse(u, 0.62, 0.76, 0.96);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.17 + castStroke * 0.28 - hookSet * 0.24;
      pose.bodyRot.y = -windup * 0.25 + castStroke * 0.31 - hookSet * 0.16;
      pose.waistRot.x = -windup * 0.17 + castStroke * 0.22 - hookSet * 0.18;
      pose.waistRot.y = -windup * 0.19 + castStroke * 0.21 - hookSet * 0.13;
      pose.bodyPos.z = -windup * 0.06 + castStroke * 0.22 - hookSet * 0.12;
      pose.rightArmRot.x = rBaseX - windup * 1.28 - castStroke * 0.04 - hookSet * 0.18 + rodTwitch * 0.14;
      pose.rightArmRot.y = rBaseY + windup * 0.18 - castStroke * 0.38 - hookSet * 0.10;
      pose.rightArmRot.z = rBaseZ - 0.12 - windup * 0.68 - hookSet * 0.14;
      pose.rightElbowRot.x = -0.22 - windup * 0.24 + castStroke * 0.08 + rodTwitch * 0.14 - hookSet * 0.52;
      pose.leftArmRot.x = lBaseX - pose.bodyRot.x * 0.8 + windup * 0.24;
      pose.leftArmRot.z = lBaseZ + 0.1 + stance * 0.18;
      pose.leftElbowRot.x = -0.18 - stance * 0.16;
    } else if (id === 'tindera') {
      // Bilao-Poised Overhand Produce Pitch: keeps head tray flat & right basket upright while left palm fires crisp overhand produce volleys
      const pitch1 = beatPulse(u, 0.26, 0.44, 0.62);
      const pitch2 = beatPulse(u, 0.54, 0.72, 0.92);
      const pitchSum = pitch1 + pitch2 * 0.92;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.05 + pitchSum * 0.11;
      pose.bodyRot.y = windup * 0.26 - pitchSum * 0.34;
      pose.waistRot.x = -windup * 0.06 + pitchSum * 0.10;
      pose.waistRot.y = windup * 0.22 - pitch1 * 0.34 - pitch2 * 0.28;
      pose.bodyPos.z = -windup * 0.05 + pitch1 * 0.16 + pitch2 * 0.14;
      pose.bodyPos.y = windup * 0.03 + (pitch1 + pitch2) * 0.025;
      // Right basket stays cradled upright at hip instead of flipping upside down
      pose.rightArmRot.x = rBaseX - windup * 0.14 - pose.waistRot.x * 0.7;
      pose.rightArmRot.y = rBaseY - pitchSum * 0.12;
      pose.rightArmRot.z = rBaseZ - 0.06 - stance * 0.08;
      pose.rightElbowRot.x = -0.22 - windup * 0.20 + pitch1 * 0.06;
      // Free left arm winds back and whips overhand produce throws down the lane
      pose.leftArmRot.x = lBaseX + windup * 0.36 - pitch1 * 1.48 - pitch2 * 1.32;
      pose.leftArmRot.y = lBaseY + windup * 0.18 - pitch1 * 0.42 + pitch2 * 0.16;
      pose.leftArmRot.z = lBaseZ + 0.12 + stance * 0.24;
      pose.leftElbowRot.x = -0.28 - windup * 0.82 + pitch1 * 0.44 + pitch2 * 0.42;
      pose.headRot.x = -(pose.bodyRot.x + pose.waistRot.x) * 0.96;
      pose.headRot.z = -(pose.bodyRot.z + pose.waistRot.z) * 0.94;
      pose.headRot.y = -(pose.bodyRot.y + pose.waistRot.y) * 0.72;
    } else if (id === 'maglalako') {
      // Triple Bell Chime & Steaming Taho Bolt: left hand anchors Pingga yoke, right hand rings 3 ranged brass tolls clear of yoke
      const toll1 = beatPulse(u, 0.22, 0.34, 0.45);
      const toll2 = beatPulse(u, 0.40, 0.52, 0.64);
      const toll3 = beatPulse(u, 0.58, 0.72, 0.90);
      const chimeCast = beatPulse(u, 0.30, 0.50, 0.82);
      const tollSum = toll1 + toll2 * 1.06 + toll3 * 1.12;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + chimeCast * 0.14;
      pose.bodyRot.y = -windup * 0.14 + chimeCast * 0.16;
      pose.bodyRot.z = -chimeCast * 0.04;
      pose.waistRot.x = -windup * 0.09 + chimeCast * 0.14;
      pose.waistRot.y = -windup * 0.12 + chimeCast * 0.14;
      pose.bodyPos.z = -windup * 0.06 + chimeCast * 0.16;
      pose.bodyPos.x = chimeCast * 0.05;
      pose.rightArmRot.x = rBaseX - windup * 0.84 - tollSum * 0.48;
      pose.rightArmRot.y = rBaseY + chimeCast * 0.08 + (toll2 - toll1) * 0.14;
      pose.rightArmRot.z = rBaseZ - windup * 0.16 - chimeCast * 0.12;
      pose.rightElbowRot.x = -0.44 - windup * 0.64 + toll1 * 0.32 - toll2 * 0.24 + toll3 * 0.34;
      pose.leftArmRot.x = -0.68 - stance * 0.015;
      pose.leftArmRot.y = -0.04;
      pose.leftArmRot.z = -0.12;
      pose.leftElbowRot.x = -1.78 - stance * 0.015;
      pose.emissiveScale = 1 + (toll1 + toll2 + toll3) * 0.50;
    } else if (id === 'mason') {
      // Hollow-Block Shield Ram & Twin Steel Trowel Mortar-Fling
      const blockRam = beatPulse(u, 0.12, 0.3, 0.52);
      const trowel1 = beatPulse(u, 0.34, 0.52, 0.68);
      const trowel2 = beatPulse(u, 0.6, 0.76, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.09 + blockRam * 0.19 + (trowel1 + trowel2) * 0.14;
      pose.bodyRot.y = blockRam * 0.34 - windup * 0.24 + trowel1 * 0.44 - trowel2 * 0.34;
      pose.waistRot.x = -windup * 0.08 + blockRam * 0.14 + trowel1 * 0.16 + trowel2 * 0.11;
      pose.waistRot.y = blockRam * 0.22 - windup * 0.20 + trowel1 * 0.32 - trowel2 * 0.26;
      pose.bodyPos.z = -windup * 0.06 + blockRam * 0.2 + (trowel1 + trowel2) * 0.14;
      pose.leftArmRot.x = lBaseX - blockRam * 0.68 - trowel1 * 0.16;
      pose.leftArmRot.y = lBaseY + blockRam * 0.24 + trowel1 * 0.12;
      pose.leftArmRot.z = lBaseZ + blockRam * 0.28;
      pose.leftElbowRot.x = -0.22 - blockRam * 0.26;
      pose.rightArmRot.x = rBaseX - windup * 0.75 - trowel1 * 0.66 - trowel2 * 0.52;
      pose.rightArmRot.y = rBaseY - windup * 0.56 + trowel1 * 0.74 - trowel2 * 0.68;
      pose.rightArmRot.z = rBaseZ - windup * 0.36 + trowel1 * 0.12 - trowel2 * 0.24;
      pose.rightElbowRot.x = -0.32 - windup * 0.72 + trowel1 * 0.2 + trowel2 * 0.26;
      pose.rightElbowRot.y = trowel1 * 0.38 - trowel2 * 0.36;
    } else if (id === 'karpintero') {
      // Clamped Plank Guard & 3-Stroke Lagari Push-Pull Rip-Saw
      const sawWave = oscillateWindow(u, 0.24, 0.88, 3.0);
      const pushOut = Math.max(0, sawWave);
      const pullIn = Math.max(0, -sawWave);
      const clampBrace = beatPulse(u, 0.1, 0.48, 0.92);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.09 + clampBrace * 0.24 + pushOut * 0.08;
      pose.bodyRot.y = -windup * 0.22 + clampBrace * 0.30 + sawWave * 0.12;
      pose.waistRot.x = -windup * 0.08 + clampBrace * 0.18 + pushOut * 0.06 - pullIn * 0.05;
      pose.waistRot.y = -windup * 0.18 + clampBrace * 0.24 + sawWave * 0.12;
      pose.bodyPos.z = -windup * 0.06 + clampBrace * 0.22 + sawWave * 0.08;
      pose.rightArmRot.x = rBaseX - windup * 0.42 - clampBrace * 0.64 - pushOut * 0.36 + pullIn * 0.34;
      pose.rightArmRot.y = rBaseY + clampBrace * 0.18;
      pose.rightArmRot.z = rBaseZ - 0.06;
      pose.rightElbowRot.x = -0.36 - windup * 0.78 + clampBrace * 0.2 + pushOut * 0.34 - pullIn * 0.62;
      pose.leftArmRot.x = lBaseX - clampBrace * 0.48;
      pose.leftArmRot.y = lBaseY + clampBrace * 0.26;
      pose.leftArmRot.z = lBaseZ + 0.06;
      pose.leftElbowRot.x = -0.2 - clampBrace * 0.22;
    } else if (id === 'duwende') {
      // Lantern Blind-Flash & Twin Tunnel-Pickaxe Hop
      const lanternFlash = beatPulse(u, 0.12, 0.3, 0.5);
      const pick1 = beatPulse(u, 0.3, 0.47, 0.63);
      const pick2 = beatPulse(u, 0.58, 0.74, 0.92);
      const hop = beatPulse(u, 0.2, 0.45, 0.78);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.14 + pick1 * 0.33 + pick2 * 0.27;
      pose.bodyRot.y = -windup * 0.22 + pick1 * 0.31 - pick2 * 0.23;
      pose.waistRot.x = -windup * 0.11 + pick1 * 0.17 + pick2 * 0.14;
      pose.waistRot.y = -windup * 0.16 + pick1 * 0.17 - pick2 * 0.13;
      pose.bodyPos.y = -windup * 0.05 + hop * 0.28;
      pose.bodyPos.z = -windup * 0.05 + (pick1 + pick2) * 0.14;
      pose.leftKneeRot.x = 0.08 + windup * 0.68 + hop * 0.3;
      pose.rightKneeRot.x = 0.08 + windup * 0.78 + hop * 0.24;
      pose.rightArmRot.x = rBaseX - windup * 1.24 - pick1 * 0.28 - pick2 * 0.85;
      pose.rightArmRot.y = rBaseY - windup * 0.38 + pick1 * 0.44 - pick2 * 0.3;
      pose.rightArmRot.z = rBaseZ - windup * 0.64 - pick1 * 0.14 - pick2 * 0.24;
      pose.rightElbowRot.x = -0.26 - windup * 0.44 + pick1 * 0.2 + pick2 * 0.18;
      pose.leftArmRot.x = -0.72 - lanternFlash * 0.78 - pick2 * 0.25;
      pose.leftArmRot.z = 0.28 + stance * 0.16;
      pose.leftElbowRot.x = -0.48 - lanternFlash * 0.38;
      pose.emissiveScale = 1 + lanternFlash * 0.9 + (pick1 + pick2) * 0.65;
    } else if (id === 'nuno_sa_punso') {
      // Double Earth-Staff Knock & Ancestral Mound Hex
      const knock1 = beatPulse(u, 0.16, 0.28, 0.4);
      const knock2 = beatPulse(u, 0.36, 0.48, 0.6);
      const hexCast = beatPulse(u, 0.56, 0.74, 0.94);
      const knocks = knock1 + knock2 * 1.05;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.11 + knocks * 0.24 + hexCast * 0.19;
      pose.bodyRot.y = -windup * 0.18 + knocks * 0.22 - hexCast * 0.34;
      pose.waistRot.x = 0.04 - windup * 0.10 + knocks * 0.17 + hexCast * 0.14;
      pose.waistRot.y = -windup * 0.13 + knocks * 0.17 - hexCast * 0.24;
      pose.bodyPos.y = windup * 0.04 - knocks * 0.05 + hexCast * 0.04;
      pose.bodyPos.z = -windup * 0.04 + knocks * 0.14 + hexCast * 0.22;
      pose.rightArmRot.x = rBaseX - windup * 0.85 + knock1 * 0.4 + knock2 * 0.44 - hexCast * 0.45;
      pose.rightArmRot.z = rBaseZ - windup * 0.16 - knocks * 0.1;
      pose.rightElbowRot.x = -0.22 - windup * 0.44 + knocks * 0.12;
      pose.leftArmRot.x = lBaseX - windup * 0.5 - knocks * 0.35 - hexCast * 1.32;
      pose.leftArmRot.y = lBaseY - hexCast * 0.42;
      pose.leftArmRot.z = lBaseZ + stance * 0.24 + hexCast * 0.22;
      pose.leftElbowRot.x = -0.28 - windup * 0.48 + hexCast * 0.28;
      pose.emissiveScale = 1 + knocks * 0.68 + hexCast * 1.25;
    } else if (id === 'sarangay') {
      // Bull Horn Gore & Figure-8 Double-Crescent Battle-Axe Cleave
      const hornGore = beatPulse(u, 0.08, 0.26, 0.42);
      const cleave1 = beatPulse(u, 0.32, 0.5, 0.68);
      const cleave2 = beatPulse(u, 0.62, 0.78, 0.96);
      pose.bodyRot.x = baseBodyTiltX + hornGore * 0.24 + cleave1 * 0.08 + cleave2 * 0.20;
      pose.bodyRot.y = -hornGore * 0.38 + cleave1 * 0.65 - cleave2 * 0.55;
      pose.bodyRot.z = hornGore * 0.09 - cleave1 * 0.12 + cleave2 * 0.12;
      pose.waistRot.x = hornGore * 0.18 + cleave1 * 0.16 + cleave2 * 0.14;
      pose.waistRot.y = -hornGore * 0.24 + cleave1 * 0.27 - cleave2 * 0.25;
      pose.waistRot.z = hornGore * 0.04 - cleave1 * 0.06 + cleave2 * 0.05;
      pose.bodyPos.z = -hornGore * 0.06 + cleave1 * 0.36 + cleave2 * 0.24;
      pose.bodyPos.y = windup * 0.06 - cleave1 * 0.1 - cleave2 * 0.08;
      pose.rightArmRot.x = rBaseX - windup * 1.56 + cleave1 * 0.42 - cleave2 * 0.78;
      pose.rightArmRot.y = rBaseY - windup * 0.36 + cleave1 * 0.78 - cleave2 * 0.66;
      pose.rightArmRot.z = rBaseZ - 0.1 - windup * 0.44 - cleave1 * 0.22 + cleave2 * 0.34;
      pose.rightElbowRot.x = -0.34 - windup * 0.72 + cleave1 * 0.22 + cleave2 * 0.24;
      pose.leftArmRot.x = lBaseX - windup * 0.62 + cleave1 * 0.36 - cleave2 * 0.45;
      pose.leftArmRot.z = lBaseZ + stance * 0.32;
      pose.leftElbowRot.x = -0.32 - windup * 0.52;
      pose.tailRot.y = -hornGore * 0.38 + cleave1 * 0.72 - cleave2 * 0.55;
      pose.emissiveScale = 1 + (hornGore * 0.35 + cleave1 * 0.85 + cleave2 * 0.95);
    } else if (id === 'pulis') {
      // Service Pistol: brisk marksman draw -> steady level down-lane sightline & crisp double-tap recoil
      const aimHold = beatPulse(u, 0.10, 0.50, 0.94);
      const shot1 = beatPulse(u, 0.32, 0.42, 0.54);
      const shot2 = beatPulse(u, 0.60, 0.70, 0.84);
      const recoil = shot1 + shot2 * 1.08;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + aimHold * 0.12 - recoil * 0.04;
      pose.bodyRot.y = -windup * 0.22 + aimHold * 0.22;
      pose.waistRot.x = -windup * 0.06 + aimHold * 0.10 - recoil * 0.03;
      pose.waistRot.y = -windup * 0.26 + aimHold * 0.18;
      pose.bodyPos.z = -windup * 0.06 + aimHold * 0.14 - recoil * 0.05;
      pose.rightArmRot.x = rBaseX + windup * 0.14 - aimHold * 0.40 - recoil * 0.14;
      pose.rightArmRot.y = rBaseY - windup * 0.12 - aimHold * 0.36;
      pose.rightArmRot.z = rBaseZ - 0.04;
      pose.rightElbowRot.x = -0.22 - windup * 0.24 - recoil * 0.10;
      pose.leftArmRot.x = lBaseX - windup * 0.28 + aimHold * 0.22 - recoil * 0.12;
      pose.leftArmRot.z = lBaseZ + stance * 0.22;
      pose.leftElbowRot.x = -0.34 - windup * 0.45;
      pose.emissiveScale = 1 + recoil * 0.85;
    } else if (id === 'sundalo') {
      // Tactical Carbine: level shoulder-pocket sight picture, two-hand forend grip & 3-round staccato burst recoil
      const shot1 = beatPulse(u, 0.33, 0.42, 0.51);
      const shot2 = beatPulse(u, 0.49, 0.58, 0.67);
      const shot3 = beatPulse(u, 0.65, 0.74, 0.85);
      const aimHold = beatPulse(u, 0.1, 0.48, 0.92);
      const burst = shot1 + shot2 * 1.05 + shot3 * 1.15;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.06 + aimHold * 0.12 - burst * 0.04;
      pose.bodyRot.y = -windup * 0.18 + aimHold * 0.22;
      pose.waistRot.x = -windup * 0.12 + aimHold * 0.12 - burst * 0.04;
      pose.waistRot.y = -windup * 0.22 + aimHold * 0.20 - burst * 0.03;
      pose.bodyPos.z = -windup * 0.08 + aimHold * 0.18 - burst * 0.05;
      pose.rightArmRot.x = rBaseX + 0.98 + windup * 0.14 - aimHold * 0.10 - burst * 0.18;
      pose.rightArmRot.y = rBaseY + 0.04 - aimHold * 0.40;
      pose.rightArmRot.z = rBaseZ + 0.24;
      pose.rightElbowRot.x = -1.16 - windup * 0.10 - burst * 0.06;
      pose.leftArmRot.x = lBaseX - 0.44 + windup * 0.12 - aimHold * 0.14 - burst * 0.14;
      pose.leftArmRot.y = lBaseY - 0.36 - aimHold * 0.22;
      pose.leftArmRot.z = lBaseZ - 0.08 - aimHold * 0.04;
      pose.leftElbowRot.x = -0.18 - windup * 0.08 - aimHold * 0.04 - burst * 0.06;
      pose.emissiveScale = 1 + (shot1 + shot2 + shot3) * 0.95;
    } else if (id === 'arnisador') {
      // Twin-Yantok 4-Beat Sinawali X-Weave Flurry (keeps lateral clearance outside skull)
      const beat1 = beatPulse(u, 0.14, 0.28, 0.42);
      const beat2 = beatPulse(u, 0.32, 0.46, 0.6);
      const beat3 = beatPulse(u, 0.5, 0.64, 0.78);
      const beat4 = beatPulse(u, 0.68, 0.82, 0.96);
      const rightSwing = beat1 + beat3;
      const leftSwing = beat2 + beat4 * 0.95;
      pose.bodyRot.x = baseBodyTiltX + stance * 0.17 + beat4 * 0.08;
      pose.bodyRot.y = -beat1 * 0.32 + beat2 * 0.40 - beat3 * 0.34 + beat4 * 0.30;
      pose.waistRot.x = stance * 0.14 + beat4 * 0.05;
      pose.waistRot.y = -windup * 0.14 + beat1 * 0.28 - beat2 * 0.30 + beat3 * 0.26 - beat4 * 0.24;
      pose.bodyPos.z = stance * 0.2 + beat4 * 0.08;
      pose.bodyPos.y = windup * 0.04 - (beat2 + beat4) * 0.04;
      pose.rightArmRot.x = rBaseX - windup * 0.85 - rightSwing * 0.72 - beat4 * 0.48;
      pose.rightArmRot.y = rBaseY - windup * 0.16 + beat1 * 0.42 - beat3 * 0.32;
      pose.rightArmRot.z = rBaseZ - 0.14 - windup * 0.24 - rightSwing * 0.34;
      pose.rightElbowRot.x = -0.44 - windup * 0.4 + rightSwing * 0.26 + beat4 * 0.2;
      pose.leftArmRot.x = lBaseX - leftSwing * 0.78 - beat4 * 0.34;
      pose.leftArmRot.y = lBaseY + 0.18 - beat2 * 0.34 + beat4 * 0.26;
      pose.leftArmRot.z = lBaseZ + 0.2 + leftSwing * 0.34;
      pose.leftElbowRot.x = -0.44 - leftSwing * 0.32 + beat4 * 0.18;
    } else if (id === 'bumbero') {
      // Pressurized Fire Hose & Brass Nozzle: braces hose with both hands and sweeps twin horizontal high-pressure jets down the lane
      const braceHold = beatPulse(u, 0.12, 0.52, 0.94);
      const jet1 = beatPulse(u, 0.30, 0.42, 0.56);
      const jet2 = beatPulse(u, 0.58, 0.72, 0.90);
      const jetKick = jet1 + jet2 * 1.05;
      const sweepWave = jet1 * 0.14 - jet2 * 0.16;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.10 + braceHold * 0.14 - jetKick * 0.04;
      pose.bodyRot.y = -windup * 0.14 + braceHold * 0.12 + sweepWave * 0.35;
      pose.waistRot.x = -windup * 0.06 + braceHold * 0.10 - jetKick * 0.03;
      pose.waistRot.y = -windup * 0.12 + braceHold * 0.10 + sweepWave * 0.30;
      pose.bodyPos.z = -windup * 0.08 + braceHold * 0.18 - jetKick * 0.06;
      pose.rightArmRot.x = rBaseX + windup * 0.08 - braceHold * 0.30 - jetKick * 0.08;
      pose.rightArmRot.y = rBaseY - 0.04 - windup * 0.06 - braceHold * 0.18 + sweepWave * 0.14;
      pose.rightArmRot.z = rBaseZ + 0.22;
      pose.rightElbowRot.x = -0.24 - windup * 0.12 - jetKick * 0.06;
      pose.leftArmRot.x = lBaseX - 0.48 + windup * 0.06 - braceHold * 0.30 - jetKick * 0.06;
      pose.leftArmRot.y = lBaseY - 1.02 - braceHold * 0.04 + sweepWave * 0.14;
      pose.leftArmRot.z = lBaseZ - 0.14;
      pose.leftElbowRot.x = -0.22 - windup * 0.08 - braceHold * 0.08;
      pose.emissiveScale = 1 + jetKick * 0.85;
    } else if (id === 'tanod') {
      // High-Lumen Strobe Flashlight & Patrol Guard: snaps left-arm strobe beam horizontally down-lane in 3 flares while batuta holds guard
      const aimBeam = beatPulse(u, 0.08, 0.52, 0.94);
      const flare1 = beatPulse(u, 0.20, 0.32, 0.44);
      const flare2 = beatPulse(u, 0.42, 0.54, 0.66);
      const flare3 = beatPulse(u, 0.64, 0.76, 0.90);
      const flares = flare1 + flare2 * 1.1 + flare3 * 1.2;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + aimBeam * 0.14 - flares * 0.04;
      pose.bodyRot.y = -windup * 0.22 + aimBeam * 0.22;
      pose.waistRot.x = -windup * 0.06 + aimBeam * 0.10;
      pose.waistRot.y = -windup * 0.18 + aimBeam * 0.18 + (flare2 - flare1) * 0.10;
      pose.bodyPos.z = -windup * 0.06 + aimBeam * 0.16;
      pose.leftArmRot.x = lBaseX + windup * 0.12 - aimBeam * 0.34 - flares * 0.05;
      pose.leftArmRot.y = lBaseY - aimBeam * 0.32 - (flare2 - flare1) * 0.10;
      pose.leftArmRot.z = lBaseZ + 0.06;
      pose.leftElbowRot.x = -0.24 - windup * 0.20 - flares * 0.06;
      pose.rightArmRot.x = rBaseX + windup * 0.06 - aimBeam * 0.10;
      pose.rightArmRot.y = rBaseY + windup * 0.16 - aimBeam * 0.22;
      pose.rightArmRot.z = rBaseZ - 0.08;
      pose.rightElbowRot.x = -0.28 - windup * 0.08 + aimBeam * 0.06;
      pose.emissiveScale = 1 + aimBeam * 0.50 + flares * 1.25;
    } else if (id === 'manggugubat') {
      // Kalasag Shield-Check Bash -> Rising Kampilan Broadsword Cleave
      const shieldBash = beatPulse(u, 0.08, 0.28, 0.5);
      const swordCleave = beatPulse(u, 0.32, 0.52, 0.84);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.13 + swordCleave * 0.28;
      pose.bodyRot.y = shieldBash * 0.38 - windup * 0.24 + swordCleave * 0.46;
      pose.waistRot.x = -windup * 0.10 + swordCleave * 0.22;
      pose.waistRot.y = shieldBash * 0.24 - windup * 0.20 + swordCleave * 0.34;
      pose.bodyPos.z = shieldBash * 0.16 + swordCleave * 0.26;
      pose.leftArmRot.x = lBaseX - shieldBash * 0.28 + swordCleave * 0.22;
      pose.leftArmRot.y = lBaseY - shieldBash * 0.34;
      pose.leftArmRot.z = lBaseZ + shieldBash * 0.32;
      pose.leftElbowRot.x = -0.26 - shieldBash * 0.28;
      pose.rightArmRot.x = rBaseX - windup * 1.24 - swordCleave * 0.42;
      pose.rightArmRot.y = rBaseY + windup * 0.24 + swordCleave * 0.52;
      pose.rightArmRot.z = rBaseZ - 0.1 - windup * 0.64 - swordCleave * 0.24;
      pose.rightElbowRot.x = -0.28 - windup * 0.34 + swordCleave * 0.26;
    } else if (id === 'tikbalang') {
      // Digitigrade Rearing Stifle Leap -> Cross-Claw Rends -> Stallion Tail-Lash
      const pounce = beatPulse(u, 0.22, 0.46, 0.72);
      const clawR = beatPulse(u, 0.28, 0.46, 0.64);
      const clawL = beatPulse(u, 0.46, 0.64, 0.84);
      const tailWhip = Math.sin(clamp01(u) * Math.PI * 2.5);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.20 + clawR * 0.36 + clawL * 0.24;
      pose.bodyRot.y = -windup * 0.34 + clawR * 0.52 - clawL * 0.47;
      pose.waistRot.x = -windup * 0.12 + clawR * 0.20 + clawL * 0.14;
      pose.waistRot.y = -windup * 0.16 + clawR * 0.22 - clawL * 0.19;
      pose.bodyPos.y = -windup * 0.08 + pounce * 0.3;
      pose.bodyPos.z = -windup * 0.1 + (clawR + clawL) * 0.2;
      pose.leftKneeRot.x = 0.16 + windup * 0.82 + pounce * 0.24;
      pose.rightKneeRot.x = 0.16 + windup * 0.86 + pounce * 0.2;
      pose.rightArmRot.x = rBaseX - windup * 1.38 - clawR * 0.42;
      pose.rightArmRot.y = rBaseY - windup * 0.24 + clawR * 0.48;
      pose.rightElbowRot.x = -0.38 - windup * 0.78 + clawR * 0.28;
      pose.leftArmRot.x = lBaseX - windup * 1.0 - clawL * 0.62;
      pose.leftArmRot.y = lBaseY + windup * 0.2 - clawL * 0.48;
      pose.leftElbowRot.x = -0.38 - windup * 0.64 + clawL * 0.28;
      pose.tailRot.y = -windup * 0.42 + strike * 0.72 + tailWhip * 0.28;
      pose.tailRot.x = -0.14 + pounce * 0.26;
      pose.emissiveScale = 1 + windup * 0.35 + (clawR + clawL) * 0.85;
    } else if (id === 'kapre') {
      // Glowing Mouth-Tabako Ember Flare -> Sweeping Club Home-Run Arc & Follow-Up Slam with Brawler Left Guard
      const emberDrag = beatPulse(u, 0.08, 0.24, 0.4);
      const homerun = beatPulse(u, 0.3, 0.48, 0.68);
      const slamFollow = beatPulse(u, 0.6, 0.74, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.18 + homerun * 0.38 + slamFollow * 0.22;
      pose.bodyRot.y = -windup * 0.44 + homerun * 0.63 - slamFollow * 0.30;
      pose.bodyRot.z = windup * 0.05 - homerun * 0.08;
      pose.waistRot.x = -windup * 0.13 + homerun * 0.18 + slamFollow * 0.15;
      pose.waistRot.y = -windup * 0.19 + homerun * 0.25 - slamFollow * 0.18;
      pose.waistRot.z = windup * 0.03 - homerun * 0.05;
      pose.bodyPos.z = -windup * 0.12 + homerun * 0.34 + slamFollow * 0.18;
      pose.bodyPos.y = windup * 0.06 - homerun * 0.11 - slamFollow * 0.08;
      pose.rightArmRot.x = rBaseX - windup * 1.72 - homerun * 0.44 + slamFollow * 0.24;
      pose.rightArmRot.y = rBaseY - windup * 0.34 + homerun * 0.62 - slamFollow * 0.32;
      pose.rightArmRot.z = rBaseZ - windup * 0.26 - homerun * 0.22;
      pose.rightElbowRot.x = -0.34 - windup * 0.94 + homerun * 0.24 + slamFollow * 0.18;
      pose.leftArmRot.x = lBaseX - emberDrag * 0.22 - homerun * 0.18;
      pose.leftArmRot.z = lBaseZ + 0.08 + stance * 0.16;
      pose.leftElbowRot.x = -0.34 - emberDrag * 0.24;
      pose.emissiveScale = 1 + emberDrag * 0.7 + (homerun + slamFollow) * 0.95;
    } else if (id === 'bungisngis') {
      // Belly-Laugh Roaring Windup -> Two-Stage Boulder Mace Crush
      const laughCoil = beatPulse(u, 0.06, 0.26, 0.42);
      const crush1 = beatPulse(u, 0.3, 0.48, 0.66);
      const crush2 = beatPulse(u, 0.6, 0.76, 0.95);
      pose.bodyRot.x = baseBodyTiltX - laughCoil * 0.26 + crush1 * 0.38 + crush2 * 0.26;
      pose.bodyRot.y = -laughCoil * 0.36 + crush1 * 0.44 + crush2 * 0.28;
      pose.waistRot.x = -laughCoil * 0.15 + crush1 * 0.22 + crush2 * 0.16;
      pose.waistRot.y = -laughCoil * 0.22 + crush1 * 0.28 + crush2 * 0.18;
      pose.bodyPos.z = -laughCoil * 0.1 + crush1 * 0.3 + crush2 * 0.18;
      pose.bodyPos.y = laughCoil * 0.06 - crush1 * 0.1 - crush2 * 0.07;
      pose.rightArmRot.x = rBaseX - laughCoil * 1.24 - crush1 * 0.46 + crush2 * 0.18;
      pose.rightArmRot.y = rBaseY + laughCoil * 0.26 + crush1 * 0.42 - crush2 * 0.26;
      pose.rightArmRot.z = rBaseZ - 0.1 - laughCoil * 0.68 - crush1 * 0.16;
      pose.rightElbowRot.x = -0.28 - laughCoil * 0.34 + crush1 * 0.24 + crush2 * 0.22;
      pose.leftArmRot.x = lBaseX - laughCoil * 0.9 + crush1 * 0.3;
      pose.leftArmRot.z = lBaseZ + stance * 0.34;
      pose.leftElbowRot.x = -0.3 - laughCoil * 0.56;
      pose.emissiveScale = 1 + (crush1 + crush2) * 0.72;
    } else if (id === 'siyokoy') {
      // Hydro-Coil Twin Coral Trident Skewer & Paddle Tail-Snap
      const skewer1 = beatPulse(u, 0.28, 0.46, 0.6);
      const skewer2 = beatPulse(u, 0.54, 0.68, 0.88);
      const skewers = skewer1 + skewer2 * 1.08;
      const tailSnap = Math.sin(clamp01(u) * Math.PI * 3);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.13 + skewers * 0.34;
      pose.bodyRot.y = -windup * 0.38 + skewers * 0.44;
      pose.waistRot.x = -windup * 0.10 + skewers * 0.20;
      pose.waistRot.y = -windup * 0.26 + skewers * 0.28;
      pose.bodyPos.z = -windup * 0.12 + skewers * 0.32;
      pose.bodyPos.y = -windup * 0.06 + (skewer1 + skewer2) * 0.04;
      pose.rightArmRot.x = rBaseX + windup * 0.48 - skewer1 * 1.08 - skewer2 * 1.14;
      pose.rightArmRot.y = rBaseY - windup * 0.22 + skewers * 0.24;
      pose.rightElbowRot.x = -0.32 - windup * 0.86 + skewer1 * 0.26 + skewer2 * 0.3;
      pose.leftArmRot.x = lBaseX - windup * 0.56 + skewers * 0.42;
      pose.leftArmRot.z = lBaseZ + stance * 0.26;
      pose.leftElbowRot.x = -0.38 - windup * 0.48;
      pose.tailRot.y = -windup * 0.45 + strike * 0.78 + tailSnap * 0.26;
      pose.tailRot.z = tailSnap * 0.16;
      pose.emissiveScale = 1 + windup * 0.4 + (skewer1 + skewer2) * 0.92;
    } else if (id === 'doktor') {
      // Clinical Cross-Incision Snaps & Two-Hand Triage Pulse
      const snip1 = beatPulse(u, 0.14, 0.28, 0.42);
      const snip2 = beatPulse(u, 0.34, 0.48, 0.62);
      const triage = beatPulse(u, 0.56, 0.72, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.09 + (snip2 + triage) * 0.15;
      pose.bodyRot.y = -snip1 * 0.22 + snip2 * 0.24;
      pose.waistRot.x = -windup * 0.08 + snip1 * 0.11 + snip2 * 0.15 + triage * 0.12;
      pose.waistRot.y = -snip1 * 0.18 + snip2 * 0.22;
      pose.bodyPos.z = -windup * 0.06 + snip2 * 0.18 + triage * 0.22;
      pose.bodyPos.y = windup * 0.04 - snip2 * 0.04 + triage * 0.04;
      pose.rightArmRot.x = rBaseX - windup * 0.52 - snip1 * 0.85 - triage * 0.96;
      pose.rightArmRot.y = rBaseY + snip1 * 0.44 - triage * 0.18;
      pose.rightArmRot.z = rBaseZ - windup * 0.12 + snip1 * 0.22 - triage * 0.12;
      pose.rightElbowRot.x = -0.26 - windup * 0.58 + snip1 * 0.32 + triage * 0.24;
      pose.leftArmRot.x = lBaseX - windup * 0.44 - snip2 * 0.88 - triage * 0.84;
      pose.leftArmRot.y = lBaseY - snip2 * 0.42 + triage * 0.18;
      pose.leftArmRot.z = lBaseZ + windup * 0.12 - snip2 * 0.22 + triage * 0.12;
      pose.leftElbowRot.x = -0.26 - windup * 0.54 + snip2 * 0.3 + triage * 0.22;
      pose.emissiveScale = 1 + triage * 0.85;
    } else if (id === 'guro') {
      // Double Chalkboard Pointer Desk-Tap & Stern Full-Arm Decree Thrust
      const tap1 = beatPulse(u, 0.12, 0.24, 0.36);
      const tap2 = beatPulse(u, 0.32, 0.44, 0.56);
      const decree = beatPulse(u, 0.52, 0.68, 0.92);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + (tap2 + decree) * 0.16;
      pose.bodyRot.y = -windup * 0.26 + tap1 * 0.18 + decree * 0.36;
      pose.waistRot.x = -windup * 0.07 + tap1 * 0.08 + tap2 * 0.11 + decree * 0.15;
      pose.waistRot.y = -windup * 0.22 + tap2 * 0.16 + decree * 0.30;
      pose.bodyPos.z = -windup * 0.05 + decree * 0.24;
      pose.rightArmRot.x = rBaseX - windup * 0.84 - tap1 * 0.48 - tap2 * 0.56 - decree * 1.24;
      pose.rightArmRot.y = rBaseY - windup * 0.18 + decree * 0.3;
      pose.rightArmRot.z = rBaseZ - windup * 0.14 - decree * 0.14;
      pose.rightElbowRot.x = -0.26 - windup * 0.78 + tap1 * 0.38 + tap2 * 0.44 + decree * 0.58;
      pose.leftArmRot.x = lBaseX - windup * 0.36 + decree * 0.28;
      pose.leftArmRot.z = lBaseZ + stance * 0.22;
      pose.leftElbowRot.x = -0.26 - stance * 0.38;
    } else if (id === 'abogado') {
      // Briefcase Anchor -> Sharp Cross-Exam Finger-Jab -> Skyward "Objection!" Gavel Slam
      const jab1 = beatPulse(u, 0.16, 0.3, 0.42);
      const jab2 = beatPulse(u, 0.36, 0.48, 0.6);
      const objection = beatPulse(u, 0.56, 0.74, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.10 + jab2 * 0.15 + objection * 0.26;
      pose.bodyRot.y = -windup * 0.26 + jab1 * 0.22 + objection * 0.42;
      pose.waistRot.x = -windup * 0.08 + jab2 * 0.11 + objection * 0.18;
      pose.waistRot.y = -windup * 0.20 + jab1 * 0.18 + objection * 0.32;
      pose.bodyPos.z = -windup * 0.06 + jab2 * 0.12 + objection * 0.26;
      pose.leftArmRot.x = lBaseX + windup * 0.2 + (jab2 + objection) * 0.22;
      pose.leftArmRot.z = lBaseZ + stance * 0.26;
      pose.leftElbowRot.x = -0.22 - windup * 0.26;
      pose.rightArmRot.x = rBaseX - windup * 0.7 - jab1 * 0.65 - jab2 * 0.78 - objection * 1.54;
      pose.rightArmRot.y = rBaseY + (jab1 + objection) * 0.24;
      pose.rightArmRot.z = rBaseZ - windup * 0.14 - objection * 0.2;
      pose.rightElbowRot.x = -0.26 - windup * 0.92 + jab1 * 0.42 + jab2 * 0.48 + objection * 0.72;
    } else if (id === 'albularyo') {
      // Two-Stage Mortar Herb Stir -> Twin Healing Smoke-Fumigation Wave
      const mortarStir = oscillateWindow(u, 0.08, 0.4, 2.0);
      const wave1 = beatPulse(u, 0.32, 0.48, 0.66);
      const wave2 = beatPulse(u, 0.58, 0.74, 0.94);
      const waveSum = wave1 + wave2 * 0.9;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.09 + wave1 * 0.20 + wave2 * 0.12;
      pose.bodyRot.y = -windup * 0.26 + mortarStir * 0.14 + wave1 * 0.43 - wave2 * 0.28;
      pose.waistRot.x = -windup * 0.08 + wave1 * 0.14 + wave2 * 0.12;
      pose.waistRot.y = -windup * 0.13 + mortarStir * 0.12 + wave1 * 0.19 - wave2 * 0.20;
      pose.bodyPos.z = -windup * 0.05 + wave1 * 0.22 + wave2 * 0.14;
      pose.leftArmRot.x = lBaseX - stance * 0.22;
      pose.leftArmRot.y = lBaseY + stance * 0.12;
      pose.leftArmRot.z = lBaseZ + stance * 0.1;
      pose.leftElbowRot.x = -0.18 - stance * 0.14;
      pose.rightArmRot.x = rBaseX - windup * 0.88 - waveSum * 1.1 + mortarStir * 0.18;
      pose.rightArmRot.y = rBaseY - windup * 0.36 + mortarStir * 0.34 + wave1 * 0.48 - wave2 * 0.42;
      pose.rightArmRot.z = rBaseZ - wave1 * 0.24 + wave2 * 0.16;
      pose.rightElbowRot.x = -0.26 - windup * 0.7 + wave1 * 0.42 + wave2 * 0.28;
      pose.emissiveScale = 1 + windup * 0.42 + (wave1 + wave2) * 1.15;
    } else if (id === 'pari') {
      // Elevated Scripture & Two-Stroke Cross-Shaped Benediction Trace (vertical drop then horizontal sweep)
      const crossVert = beatPulse(u, 0.28, 0.46, 0.64);
      const crossHoriz = beatPulse(u, 0.56, 0.74, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + crossVert * 0.16 + crossHoriz * 0.12;
      pose.bodyRot.y = -windup * 0.22 + crossVert * 0.20 - crossHoriz * 0.44;
      pose.waistRot.x = -windup * 0.08 + crossVert * 0.15 + crossHoriz * 0.11;
      pose.waistRot.y = -windup * 0.17 + crossVert * 0.16 - crossHoriz * 0.20;
      pose.bodyPos.z = -windup * 0.04 + (crossVert + crossHoriz) * 0.16;
      pose.leftArmRot.x = lBaseX - windup * 0.4 - crossVert * 0.32;
      pose.leftArmRot.y = lBaseY + stance * 0.08;
      pose.leftArmRot.z = lBaseZ + stance * 0.12;
      pose.leftElbowRot.x = -0.18 - windup * 0.24 - crossVert * 0.12;
      pose.rightArmRot.x = rBaseX - windup * 1.48 - crossVert * 0.42 - crossHoriz * 0.88;
      pose.rightArmRot.y = rBaseY + crossVert * 0.16 + crossHoriz * 0.68;
      pose.rightArmRot.z = rBaseZ - windup * 0.2 - crossHoriz * 0.32;
      pose.rightElbowRot.x = -0.26 - windup * 0.84 + crossVert * 0.46 + crossHoriz * 0.34;
      pose.emissiveScale = 1 + (crossVert + crossHoriz) * 0.72;
    } else if (id === 'mangkukulam') {
      // Cradled Voodoo-Doll Triple Needle-Pierce (3 staccato pin jabs toward doll held at chest)
      const pin1 = beatPulse(u, 0.16, 0.3, 0.42);
      const pin2 = beatPulse(u, 0.36, 0.48, 0.6);
      const pin3 = beatPulse(u, 0.56, 0.7, 0.9);
      const pins = pin1 + pin2 * 1.05 + pin3 * 1.15;
      const dollHold = smoothPulse(u, 0.04, 0.50, 0.98);
      const pinHold = Math.min(1, dollHold * 1.45);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + (pin2 + pin3) * 0.14;
      pose.bodyRot.y = -windup * 0.22 + (pin2 + pin3) * 0.22;
      pose.waistRot.x = -windup * 0.14 + (pin1 + pin2 + pin3) * 0.12;
      pose.waistRot.y = -windup * 0.24 + pin1 * 0.22 + pin2 * 0.24 + pin3 * 0.26;
      pose.bodyPos.z = -windup * 0.05 + (pin2 + pin3) * 0.15;
      pose.leftArmRot.x = lBaseX - 0.06 - dollHold * 0.12;
      pose.leftArmRot.y = lBaseY - dollHold * 0.34;
      pose.leftArmRot.z = lBaseZ - dollHold * 0.02;
      pose.leftElbowRot.x = -0.30 - dollHold * 0.22;
      pose.rightArmRot.x = rBaseX - pinHold * 0.52 + windup * 0.28 - pins * 0.10;
      pose.rightArmRot.y = rBaseY - windup * 0.08 + pinHold * 0.20 + pin1 * 0.28 + pin2 * 0.34 + pin3 * 0.38;
      pose.rightArmRot.z = rBaseZ + pinHold * 0.06;
      pose.rightElbowRot.x = -0.48 - pinHold * 0.40 - windup * 0.24 + pin1 * 0.14 - pin2 * 0.10 + pin3 * 0.14;
      pose.emissiveScale = 1 + windup * 0.42 + (pin1 + pin2 + pin3) * 1.1;
    } else if (id === 'mambabarang') {
      // Upright Bamboo-Canister Rattle -> Unstopper Snap -> Forward Beetle Swarm Unleash Sweep
      const rattle = oscillateWindow(u, 0.1, 0.46, 3.0);
      const uncap = beatPulse(u, 0.34, 0.48, 0.64);
      const unleash = beatPulse(u, 0.56, 0.74, 0.94);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.04 + (uncap + unleash) * 0.18;
      pose.bodyRot.y = -windup * 0.22 + uncap * 0.20 + unleash * 0.42;
      pose.waistRot.x = -windup * 0.03 + uncap * 0.12 + unleash * 0.16;
      pose.waistRot.y = -windup * 0.16 + uncap * 0.16 + unleash * 0.30;
      pose.bodyPos.z = -windup * 0.06 + (uncap + unleash) * 0.18;
      pose.bodyPos.y = windup * 0.05 - unleash * 0.05;
      pose.rightArmRot.x = rBaseX - windup * 0.02 - unleash * 0.34 + rattle * 0.12;
      pose.rightArmRot.y = rBaseY - windup * 0.18 + unleash * 0.32;
      pose.rightArmRot.z = rBaseZ + 0.12 + windup * 0.12 + unleash * 0.18 + rattle * 0.10;
      pose.rightElbowRot.x = -0.14 - windup * 0.04 - Math.abs(rattle) * 0.04 + uncap * 0.04;
      pose.leftArmRot.x = lBaseX - windup * 0.52 - uncap * 0.68 - unleash * 0.24;
      pose.leftArmRot.y = lBaseY - uncap * 0.38;
      pose.leftElbowRot.x = -0.24 - windup * 0.52 + uncap * 0.22;
      pose.emissiveScale = 1 + windup * 0.45 + (uncap + unleash) * 1.25;
    } else if (id === 'diwata') {
      // Petal Helix Hover, Dual Wing-Gust & Two-Stage Lotus Orb Pulse
      const hoverLift = beatPulse(u, 0.08, 0.46, 0.92);
      const wingGust1 = beatPulse(u, 0.14, 0.48, 0.68);
      const wingGust2 = beatPulse(u, 0.58, 0.76, 0.92);
      const wingFlare = wingGust1 + wingGust2 * 0.75;
      pose.bodyPos.y = -windup * 0.06 + hoverLift * 0.44;
      pose.bodyPos.z = -windup * 0.08 + wingGust1 * 0.24 + wingGust2 * 0.2;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.12 + wingGust1 * 0.22;
      pose.bodyRot.y = -windup * 0.22 + wingGust1 * 0.32 - wingGust2 * 0.24;
      pose.waistRot.x = -windup * 0.09 + wingGust1 * 0.16 + wingGust2 * 0.10;
      pose.waistRot.y = -windup * 0.18 + wingGust1 * 0.24 - wingGust2 * 0.20;
      pose.rightArmRot.x = rBaseX - windup * 0.42 - wingGust1 * 0.58 - wingGust2 * 0.42;
      pose.rightArmRot.y = rBaseY - windup * 0.18 - wingGust1 * 0.08 + wingGust2 * 0.22;
      pose.rightArmRot.z = rBaseZ - stance * 0.26;
      pose.rightElbowRot.x = -0.22 - windup * 0.32 + wingGust1 * 0.16;
      pose.leftArmRot.x = lBaseX - windup * 0.72 - wingGust1 * 0.92 - wingGust2 * 0.68;
      pose.leftArmRot.y = lBaseY - windup * 0.24 + wingGust1 * 0.44;
      pose.leftArmRot.z = lBaseZ + stance * 0.36;
      pose.leftElbowRot.x = -0.26 - windup * 0.5 + wingGust1 * 0.24;
      pose.leftWingRot.z = 0.48 * windup - 0.84 * wingFlare;
      pose.leftWingRot.y = -0.44 * wingFlare;
      pose.rightWingRot.z = -(0.48 * windup - 0.84 * wingFlare);
      pose.rightWingRot.y = 0.44 * wingFlare;
      pose.emissiveScale = 1 + windup * 0.48 + (wingGust1 + wingGust2) * 1.25;
    } else if (id === 'engkanto') {
      // Crystal Arcane Spear: levels halberd forward into aimed lance channel while left hand weaves a crackling storm seal
      const aimSpear = beatPulse(u, 0.14, 0.36, 0.58);
      const lancePulse = beatPulse(u, 0.42, 0.54, 0.68);
      const stormCast = beatPulse(u, 0.52, 0.72, 0.92);
      const channel = aimSpear + lancePulse * 0.85 + stormCast * 0.6;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + channel * 0.09;
      pose.bodyRot.y = -windup * 0.24 + aimSpear * 0.22 - stormCast * 0.26;
      pose.waistRot.x = -windup * 0.06 + channel * 0.07;
      pose.waistRot.y = -windup * 0.26 + (aimSpear + lancePulse) * 0.22 + stormCast * 0.20;
      pose.bodyPos.z = -windup * 0.08 + (aimSpear + lancePulse) * 0.14 + stormCast * 0.12;
      pose.bodyPos.y = -windup * 0.03 + (lancePulse + stormCast) * 0.05;
      pose.rightArmRot.x = rBaseX + windup * 0.08 + aimSpear * 0.98 + lancePulse * 0.48 - stormCast * 0.14;
      pose.rightArmRot.y = rBaseY + windup * 0.14 - aimSpear * 0.22;
      pose.rightArmRot.z = rBaseZ - windup * 0.14 - (aimSpear + lancePulse) * 0.18;
      pose.rightElbowRot.x = -0.16 - windup * 0.06 - (aimSpear + lancePulse) * 0.04;
      pose.leftArmRot.x = lBaseX - windup * 0.48 + (aimSpear + lancePulse) * 0.22 - stormCast * 1.25;
      pose.leftArmRot.y = lBaseY + windup * 0.12 - stormCast * 0.32;
      pose.leftArmRot.z = lBaseZ + stance * 0.28;
      pose.leftElbowRot.x = -0.24 - windup * 0.52 + (aimSpear + stormCast) * 0.24;
      pose.emissiveScale = 1 + windup * 0.35 + (aimSpear + lancePulse + stormCast) * 0.95;
    } else if (id === 'tamawo') {
      // Emerald Sap Gauntlets: twin open-palm thorn-vine & forest spore volley casts down the lane
      const volley1 = beatPulse(u, 0.26, 0.44, 0.62);
      const volley2 = beatPulse(u, 0.56, 0.74, 0.94);
      const volleys = volley1 + volley2 * 0.95;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.14 + volleys * 0.20;
      pose.bodyRot.y = -windup * 0.20 + volley1 * 0.28 - volley2 * 0.22;
      pose.waistRot.x = -windup * 0.10 + volleys * 0.14;
      pose.waistRot.y = -windup * 0.18 + volley1 * 0.22 - volley2 * 0.18;
      pose.bodyPos.z = -windup * 0.08 + volley1 * 0.16 + volley2 * 0.18;
      pose.bodyPos.y = windup * 0.05 + volleys * 0.04;
      pose.rightArmRot.x = rBaseX + windup * 0.24 - volley1 * 1.18 - volley2 * 1.24;
      pose.rightArmRot.y = rBaseY - windup * 0.26 + volleys * 0.32;
      pose.rightArmRot.z = rBaseZ - windup * 0.16 - volleys * 0.18;
      pose.rightElbowRot.x = -0.32 - windup * 0.74 + volleys * 0.48;
      pose.leftArmRot.x = lBaseX + windup * 0.24 - volley1 * 1.14 - volley2 * 1.20;
      pose.leftArmRot.y = lBaseY + windup * 0.26 - volleys * 0.32;
      pose.leftArmRot.z = lBaseZ + windup * 0.16 + volleys * 0.18;
      pose.leftElbowRot.x = -0.32 - windup * 0.74 + volleys * 0.48;
      pose.emissiveScale = 1 + windup * 0.45 + volleys * 1.15;
    } else if (id === 'tsuper') {
      // Chrome Mechanic Wrench & Lug-Nut Hurl: winds up wide sidearm and whips two level throws straight down-lane
      const throw1 = beatPulse(u, 0.26, 0.42, 0.58);
      const throw2 = beatPulse(u, 0.56, 0.72, 0.92);
      const throws = throw1 + throw2 * 0.95;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.10 + throws * 0.20;
      pose.bodyRot.y = -windup * 0.34 + throw1 * 0.26 + throw2 * 0.24;
      pose.waistRot.x = -windup * 0.08 + throws * 0.12;
      pose.waistRot.y = -windup * 0.18 + throw1 * 0.16 + throw2 * 0.14;
      pose.bodyPos.z = -windup * 0.08 + throws * 0.18;
      pose.bodyPos.y = windup * 0.04 + throws * 0.03;
      pose.rightArmRot.x = rBaseX + windup * 0.56 - throw1 * 0.66 - throw2 * 0.62;
      pose.rightArmRot.y = rBaseY - windup * 0.36 - throws * 0.18;
      pose.rightArmRot.z = rBaseZ - 0.10 - windup * 0.36 + throws * 0.10;
      pose.rightElbowRot.x = -0.28 - windup * 0.68 + throws * 0.16;
      pose.leftArmRot.x = lBaseX - windup * 0.68 + throws * 0.34;
      pose.leftArmRot.z = lBaseZ + 0.14 + windup * 0.24;
      pose.leftElbowRot.x = -0.32 - windup * 0.46 + throws * 0.16;
    } else if (id === 'musikero') {
      // Harana Guitarist: Flamenco Rasgueado Roll + Power-Chord Blast (fretboard safe spacing)
      const rasgueado = oscillateWindow(u, 0.14, 0.54, 3);
      const chordHit1 = beatPulse(u, 0.32, 0.48, 0.62);
      const powerChord = beatPulse(u, 0.58, 0.72, 0.92);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.12 + chordHit1 * 0.22 + powerChord * 0.28;
      pose.bodyRot.y = -windup * 0.24 + chordHit1 * 0.26 + powerChord * 0.38;
      pose.waistRot.x = -windup * 0.09 + chordHit1 * 0.15 + powerChord * 0.21;
      pose.waistRot.y = -windup * 0.18 + chordHit1 * 0.22 + powerChord * 0.28;
      pose.bodyPos.z = -windup * 0.06 + chordHit1 * 0.18 + powerChord * 0.26;
      pose.bodyPos.y = windup * 0.05 - chordHit1 * 0.03 + powerChord * 0.06;
      pose.leftArmRot.x = lBaseX - windup * 0.06 - chordHit1 * 0.05 - powerChord * 0.08;
      pose.leftArmRot.z = lBaseZ + 0.09 + stance * 0.06;
      pose.leftElbowRot.x = -0.11 - windup * 0.05 - powerChord * 0.06;
      pose.rightArmRot.x = rBaseX - windup * 0.28 - chordHit1 * 0.1 + rasgueado * 0.12 - powerChord * 0.22;
      pose.rightArmRot.z = rBaseZ - 0.08 - windup * 0.16 - powerChord * 0.14;
      pose.rightElbowRot.x = -0.34 - windup * 0.24 + chordHit1 * 0.12 + rasgueado * 0.1 + powerChord * 0.18;
      pose.emissiveScale = 1 + windup * 0.45 + (chordHit1 + powerChord) * 1.15;
    } else if (id === 'tiyanak') {
      // Feral Goblin-Infant: Ankle Pounce + 3-Hit Alternating Claw Frenzy
      const pounce = beatPulse(u, 0.2, 0.44, 0.7);
      const clawR1 = beatPulse(u, 0.34, 0.46, 0.58);
      const clawL2 = beatPulse(u, 0.52, 0.64, 0.76);
      const clawBoth3 = beatPulse(u, 0.68, 0.8, 0.96);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.22 + (clawR1 + clawL2) * 0.22 + clawBoth3 * 0.34;
      pose.bodyRot.y = -windup * 0.26 + clawR1 * 0.38 - clawL2 * 0.38 + clawBoth3 * 0.20;
      pose.waistRot.x = -windup * 0.14 + pounce * 0.20 + clawBoth3 * 0.18;
      pose.waistRot.y = -windup * 0.20 + clawR1 * 0.28 - clawL2 * 0.28;
      pose.bodyPos.y = -windup * 0.08 + pounce * 0.32;
      pose.bodyPos.z = -windup * 0.1 + pounce * 0.24 + clawBoth3 * 0.16;
      pose.leftKneeRot.x = 0.14 + windup * 0.78 + pounce * 0.22;
      pose.rightKneeRot.x = 0.14 + windup * 0.82 + pounce * 0.22;
      pose.rightArmRot.x = rBaseX - windup * 1.12 - clawR1 * 0.58 - clawBoth3 * 0.64;
      pose.rightArmRot.y = rBaseY + clawR1 * 0.42 + clawBoth3 * 0.28;
      pose.rightArmRot.z = rBaseZ - 0.1 - windup * 0.18;
      pose.rightElbowRot.x = -0.4 - windup * 0.68 + clawR1 * 0.34 + clawBoth3 * 0.34;
      pose.leftArmRot.x = lBaseX - windup * 1.06 - clawL2 * 0.62 - clawBoth3 * 0.62;
      pose.leftArmRot.y = lBaseY - clawL2 * 0.42 - clawBoth3 * 0.28;
      pose.leftArmRot.z = lBaseZ + 0.1 + windup * 0.18;
      pose.leftElbowRot.x = -0.4 - windup * 0.66 + clawL2 * 0.36 + clawBoth3 * 0.32;
      pose.emissiveScale = 1 + windup * 0.35 + (clawR1 + clawL2 + clawBoth3) * 0.95;
    } else if (id === 'sigbin') {
      // Digitigrade Kangaroo-Hyena: Backwards Coil + Ember Tail-Whip + Cross Rend
      const tailWhipSwing = beatPulse(u, 0.32, 0.48, 0.64);
      const crossRend = beatPulse(u, 0.56, 0.74, 0.94);
      const tailWhip = Math.sin(clamp01(u) * Math.PI * 2.5);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.24 + tailWhipSwing * 0.28 + crossRend * 0.38;
      pose.bodyRot.y = -windup * 0.30 + tailWhipSwing * 0.42 - crossRend * 0.30;
      pose.waistRot.x = -windup * 0.12 + tailWhipSwing * 0.18 + crossRend * 0.22;
      pose.waistRot.y = -windup * 0.22 + tailWhipSwing * 0.30 - crossRend * 0.24;
      pose.bodyPos.y = -windup * 0.1 + tailWhipSwing * 0.26 + crossRend * 0.32;
      pose.bodyPos.z = -windup * 0.14 + tailWhipSwing * 0.24 + crossRend * 0.36;
      pose.leftKneeRot.x = 0.18 + windup * 0.84 + crossRend * 0.26;
      pose.rightKneeRot.x = 0.18 + windup * 0.86 + crossRend * 0.24;
      pose.rightArmRot.x = rBaseX - windup * 1.24 - tailWhipSwing * 0.42 - crossRend * 0.56;
      pose.rightArmRot.y = rBaseY - windup * 0.22 + crossRend * 0.36;
      pose.rightArmRot.z = rBaseZ - 0.08 - windup * 0.26 - crossRend * 0.16;
      pose.rightElbowRot.x = -0.34 - windup * 0.58 + crossRend * 0.32;
      pose.leftArmRot.x = lBaseX - windup * 1.12 - tailWhipSwing * 0.4 - crossRend * 0.54;
      pose.leftArmRot.y = lBaseY + windup * 0.22 - crossRend * 0.36;
      pose.leftArmRot.z = lBaseZ + 0.08 + windup * 0.26 + crossRend * 0.16;
      pose.leftElbowRot.x = -0.34 - windup * 0.56 + crossRend * 0.3;
      pose.tailRot.y = -windup * 0.56 + tailWhipSwing * 0.92 + tailWhip * 0.28;
      pose.tailRot.x = -0.16 + tailWhipSwing * 0.32;
      pose.emissiveScale = 1 + windup * 0.4 + (tailWhipSwing + crossRend) * 1.05;
    } else if (id === 'santelmo') {
      // Flame Spirit: Alternating Left/Right Fireball Hurl + Twin Inferno Blast
      const surge = smoothPulse(u, 0.08, 0.5, 0.92);
      const hurlL = beatPulse(u, 0.16, 0.3, 0.44);
      const hurlR = beatPulse(u, 0.36, 0.5, 0.64);
      const twinBlast = beatPulse(u, 0.58, 0.74, 0.94);
      pose.bodyPos.y = -windup * 0.06 + surge * 0.38;
      pose.bodyPos.z = -windup * 0.08 + hurlR * 0.18 + twinBlast * 0.32;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.14 + hurlR * 0.22 + twinBlast * 0.34;
      pose.bodyRot.y = -hurlL * 0.44 + hurlR * 0.48;
      pose.waistRot.x = -windup * 0.09 + twinBlast * 0.20;
      pose.waistRot.y = -hurlL * 0.28 + hurlR * 0.32;
      pose.leftArmRot.x = lBaseX - windup * 0.9 - hurlL * 0.66 - twinBlast * 0.74;
      pose.leftArmRot.y = lBaseY + hurlL * 0.36 - twinBlast * 0.28;
      pose.leftArmRot.z = lBaseZ + 0.1 + windup * 0.16;
      pose.leftElbowRot.x = -0.42 - windup * 0.7 + hurlL * 0.42 + twinBlast * 0.38;
      pose.rightArmRot.x = rBaseX - windup * 0.96 - hurlR * 0.72 - twinBlast * 0.76;
      pose.rightArmRot.y = rBaseY - hurlR * 0.38 + twinBlast * 0.28;
      pose.rightArmRot.z = rBaseZ - 0.1 - windup * 0.16;
      pose.rightElbowRot.x = -0.42 - windup * 0.72 + hurlR * 0.44 + twinBlast * 0.38;
      pose.emissiveScale = 1 + windup * 0.55 + (hurlL + hurlR + twinBlast) * 1.15;
    } else if (id === 'tigmamanukan') {
      // Armless Bathala Omen Raptor: Wing-Crest Hover & Triple Razor Omen-Feather Volley
      const hoverFlare = beatPulse(u, 0.14, 0.48, 0.88);
      const featherSnap = oscillateWindow(u, 0.36, 0.84, 3);
      pose.bodyPos.y = windup * 0.26 + hoverFlare * 0.46;
      pose.bodyPos.z = -windup * 0.10 + hoverFlare * 0.22;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.20 + hoverFlare * 0.22;
      pose.bodyRot.y = -windup * 0.22 + hoverFlare * 0.28;
      pose.waistRot.x = -windup * 0.10 + hoverFlare * 0.16;
      pose.waistRot.y = -windup * 0.16 + hoverFlare * 0.22;
      pose.leftWingRot.z = 0.62 * windup - 0.68 * hoverFlare + featherSnap * 0.20;
      pose.leftWingRot.y = -0.48 * hoverFlare;
      pose.rightWingRot.z = -(0.62 * windup - 0.68 * hoverFlare + featherSnap * 0.20);
      pose.rightWingRot.y = 0.48 * hoverFlare;
      pose.tailRot.x = -windup * 0.26 + hoverFlare * 0.38;
      pose.tailRot.y = -windup * 0.18 + hoverFlare * 0.24;
      pose.emissiveScale = 1 + windup * 0.45 + (hoverFlare + Math.abs(featherSnap) * 0.55) * 1.1;
    } else if (id === 'manananggal') {
      // Bat-Wing Nocturne: Wing-Clap Shockwave + Twin Talon Swoop
      const wingClap = beatPulse(u, 0.16, 0.32, 0.48);
      const talonDive = beatPulse(u, 0.38, 0.54, 0.88);
      const wingBeat = Math.sin(u * 22) * talonDive * 0.14;
      pose.bodyPos.y = -windup * 0.05 + wingClap * 0.28 + talonDive * 0.38;
      pose.bodyPos.z = -windup * 0.08 + talonDive * 0.36;
      pose.bodyRot.x = baseBodyTiltX - windup * 0.18 + talonDive * 0.36;
      pose.bodyRot.y = -windup * 0.26 + talonDive * 0.38;
      pose.waistRot.x = -windup * 0.09 + talonDive * 0.18;
      pose.waistRot.y = -windup * 0.18 + talonDive * 0.28;
      pose.rightArmRot.x = rBaseX - windup * 1.12 - talonDive * 0.62;
      pose.rightArmRot.y = rBaseY + talonDive * 0.42;
      pose.rightArmRot.z = rBaseZ - 0.08 - windup * 0.16;
      pose.rightElbowRot.x = -0.38 - windup * 0.7 + talonDive * 0.34;
      pose.leftArmRot.x = lBaseX - windup * 1.06 - talonDive * 0.58;
      pose.leftArmRot.y = lBaseY - talonDive * 0.4;
      pose.leftArmRot.z = lBaseZ + 0.08 + windup * 0.16;
      pose.leftElbowRot.x = -0.38 - windup * 0.66 + talonDive * 0.32;
      pose.leftWingRot.z = 0.52 * windup + wingClap * 0.32 - 0.86 * talonDive + wingBeat;
      pose.leftWingRot.y = wingClap * 0.52 - 0.44 * talonDive;
      pose.rightWingRot.z = -(0.52 * windup + wingClap * 0.32 - 0.86 * talonDive + wingBeat);
      pose.rightWingRot.y = -wingClap * 0.52 + 0.44 * talonDive;
      pose.emissiveScale = 1 + windup * 0.4 + (wingClap + talonDive) * 1.1;
    } else if (id === 'aswang') {
      // Cape-Swathed Shapeshifter: Cloak Shroud Feint + Staggered Left/Right Talon Rend + Tail Snap (cape-safe waist pitch)
      const talonL = beatPulse(u, 0.32, 0.46, 0.62);
      const talonR = beatPulse(u, 0.5, 0.64, 0.78);
      const tailFinisher = beatPulse(u, 0.66, 0.8, 0.95);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.08 + (talonL + talonR) * 0.20 + tailFinisher * 0.18;
      pose.bodyRot.y = -windup * 0.32 + talonL * 0.44 - talonR * 0.46 + tailFinisher * 0.28;
      pose.waistRot.x = -windup * 0.05 + (talonL + talonR) * 0.11;
      pose.waistRot.y = -windup * 0.22 + talonL * 0.28 - talonR * 0.30 + tailFinisher * 0.16;
      pose.bodyPos.z = -windup * 0.1 + talonL * 0.24 + talonR * 0.3;
      pose.bodyPos.y = -windup * 0.04 + (talonL + talonR) * 0.04;
      pose.leftArmRot.x = lBaseX - windup * 1.12 - talonL * 0.58 - tailFinisher * 0.36;
      pose.leftArmRot.y = lBaseY + windup * 0.24 - talonL * 0.46;
      pose.leftArmRot.z = lBaseZ + 0.1 + windup * 0.18;
      pose.leftElbowRot.x = -0.38 - windup * 0.72 + talonL * 0.32;
      pose.rightArmRot.x = rBaseX - windup * 1.24 - talonR * 0.62 - tailFinisher * 0.42;
      pose.rightArmRot.y = rBaseY - windup * 0.24 + talonR * 0.48;
      pose.rightArmRot.z = rBaseZ - 0.1 - windup * 0.18;
      pose.rightElbowRot.x = -0.38 - windup * 0.78 + talonR * 0.34;
      pose.tailRot.y = -windup * 0.38 + tailFinisher * 0.82;
      pose.emissiveScale = 1 + windup * 0.4 + (talonL + talonR + tailFinisher) * 1.05;
    } else if (id === 'berberoka') {
      // Swamp Giant: Tide-Water Inhale + Alternating Left/Right Boulder-Fist Hammers
      const inhale = beatPulse(u, 0.08, 0.28, 0.44);
      const smashL = beatPulse(u, 0.34, 0.48, 0.64);
      const smashR = beatPulse(u, 0.58, 0.76, 0.95);
      pose.bodyRot.x = baseBodyTiltX - inhale * 0.22 + smashL * 0.38 + smashR * 0.48;
      pose.bodyRot.y = -inhale * 0.22 + smashL * 0.52 - smashR * 0.54;
      pose.waistRot.x = -inhale * 0.11 + smashL * 0.13 + smashR * 0.13;
      pose.waistRot.y = -inhale * 0.11 + smashL * 0.14 - smashR * 0.15;
      pose.bodyPos.z = -inhale * 0.12 + smashL * 0.28 + smashR * 0.34;
      pose.bodyPos.y = inhale * 0.1 - smashL * 0.08 - smashR * 0.12;
      pose.leftArmRot.x = lBaseX - windup * 1.48 - smashL * 0.52;
      pose.leftArmRot.z = lBaseZ + 0.16 + windup * 0.24;
      pose.leftElbowRot.x = -0.34 - windup * 0.84 + smashL * 0.38;
      pose.rightArmRot.x = rBaseX - windup * 1.54 - smashR * 0.54;
      pose.rightArmRot.z = rBaseZ - 0.16 - windup * 0.24;
      pose.rightElbowRot.x = -0.34 - windup * 0.86 + smashR * 0.38;
      pose.emissiveScale = 1 + inhale * 0.4 + (smashL + smashR) * 1.1;
    } else if (id === 'batibat') {
      // Towering Balete Giant: Chest-Pound Double Drum + Full-Weight Earth Crush
      const drumL = beatPulse(u, 0.14, 0.28, 0.42);
      const drumR = beatPulse(u, 0.34, 0.48, 0.62);
      const earthCrush = beatPulse(u, 0.56, 0.74, 0.96);
      pose.bodyRot.x = baseBodyTiltX - windup * 0.20 + drumR * 0.20 + earthCrush * 0.44;
      pose.bodyRot.y = -drumL * 0.36 + drumR * 0.38;
      pose.waistRot.x = -windup * 0.11 + earthCrush * 0.22;
      pose.waistRot.y = -drumL * 0.22 + drumR * 0.24;
      pose.bodyPos.z = -windup * 0.12 + drumR * 0.18 + earthCrush * 0.38;
      pose.bodyPos.y = windup * 0.1 - earthCrush * 0.14;
      pose.leftArmRot.x = lBaseX - windup * 1.44 - drumL * 0.38 - earthCrush * 0.48;
      pose.leftArmRot.z = lBaseZ + 0.12 + windup * 0.24;
      pose.leftElbowRot.x = -0.34 - windup * 0.8 + drumL * 0.24 + earthCrush * 0.32;
      pose.rightArmRot.x = rBaseX - windup * 1.56 - drumR * 0.4 - earthCrush * 0.52;
      pose.rightArmRot.z = rBaseZ - 0.12 - windup * 0.24;
      pose.rightElbowRot.x = -0.34 - windup * 0.88 + drumR * 0.24 + earthCrush * 0.34;
      pose.emissiveScale = 1 + windup * 0.45 + (drumL + drumR + earthCrush) * 1.05;
    }

    if (id !== 'tindera') {
      // Wrist snap & cervical gaze stabilization on attack
      if (id !== 'tigmamanukan') {
        if (id === 'musikero') {
          pose.rightHandRot.z =
            oscillateWindow(u, 0.14, 0.54, 3) * 0.24 - beatPulse(u, 0.58, 0.72, 0.92) * 0.28;
          pose.rightHandRot.x =
            oscillateWindow(u, 0.14, 0.54, 3) * 0.1 + beatPulse(u, 0.58, 0.72, 0.92) * 0.12;
        } else if (id === 'maglalako') {
          const bellToll = Math.sin(u * 46) * (windup * 0.18 + impactFlash * 0.28);
          pose.rightHandRot.x = bellToll * 0.38;
          pose.leftHandRot.x = 0.15;
        } else if (id === 'karpintero') {
          const sawCycle = u >= 0.24 && u <= 0.88 ? Math.sin((u - 0.24) * 34) * stance : 0;
          pose.rightHandRot.x = sawCycle * 0.2;
        } else if (id === 'engkanto') {
          const aimSpear = beatPulse(u, 0.14, 0.36, 0.58);
          const lancePulse = beatPulse(u, 0.42, 0.54, 0.68);
          pose.rightHandRot.x = -windup * 0.08 + (aimSpear + lancePulse) * 0.30;
        } else if (id === 'sundalo') {
          const burst =
            smoothPulse(u, 0.34, 0.46, 0.58) + smoothPulse(u, 0.56, 0.68, 0.82);
          pose.rightHandRot.x = 0.14 - burst * 0.06;
          pose.leftHandRot.x = 0.12;
        } else if (id === 'pulis') {
          const shot1 = beatPulse(u, 0.32, 0.42, 0.54);
          const shot2 = beatPulse(u, 0.60, 0.70, 0.84);
          const recoil = shot1 + shot2 * 1.08;
          pose.rightHandRot.x = -windup * 0.06 + recoil * 0.10;
        } else if (id === 'bumbero') {
          const braceHold = beatPulse(u, 0.12, 0.52, 0.94);
          const jet1 = beatPulse(u, 0.30, 0.42, 0.56);
          const jet2 = beatPulse(u, 0.58, 0.72, 0.90);
          const jetKick = jet1 + jet2 * 1.05;
          pose.rightHandRot.x = -windup * 0.04 + braceHold * 0.02 + jetKick * 0.06;
          pose.leftHandRot.x = 0.06;
        } else if (id === 'tanod') {
          const aimBeam = beatPulse(u, 0.08, 0.52, 0.94);
          pose.rightHandRot.x = 0.28 + windup * 0.08 + aimBeam * 0.04;
          pose.leftHandRot.x = 0.34 - windup * 0.06 + aimBeam * 0.10;
        } else if (id === 'mambabarang') {
          const rattle = oscillateWindow(u, 0.1, 0.46, 3.0);
          const uncap = beatPulse(u, 0.34, 0.48, 0.64);
          const unleash = beatPulse(u, 0.56, 0.74, 0.94);
          pose.rightHandRot.x = 0.46 - rattle * 0.20 + uncap * 0.26 + unleash * 0.50;
          pose.rightHandRot.z = -rattle * 0.08 - unleash * 0.08;
        } else if (id === 'mangingisda') {
          const castStroke = beatPulse(u, 0.28, 0.46, 0.62);
          const hookSet = beatPulse(u, 0.62, 0.76, 0.96);
          pose.rightHandRot.x = 0.26 - windup * 0.04 + castStroke * 0.34 + hookSet * 0.92;
          pose.rightHandRot.z = -windup * 0.05 - castStroke * 0.06;
        } else if (id === 'diwata') {
          pose.rightHandRot.x =
            -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.rightArmRot.x + pose.rightElbowRot.x) *
            0.9;
        } else if (id === 'tsuper') {
          pose.rightHandRot.x = 0.24 - windup * 0.10 + wristSnap * 0.38;
        } else if (id === 'magsasaka') {
          pose.rightHandRot.x = -windup * 0.04 + wristSnap * 0.24;
          pose.rightHandRot.z = -windup * 0.05 - wristSnap * 0.06;
        } else if (id === 'sarangay' || id === 'kapre') {
          pose.rightHandRot.x = -windup * 0.1 + wristSnap * 0.18;
        } else if (id === 'tiyanak' || id === 'aswang') {
          const multiSnap = beatPulse(u, 0.34, 0.46, 0.58) + beatPulse(u, 0.52, 0.64, 0.76) + beatPulse(u, 0.68, 0.8, 0.94);
          pose.rightHandRot.x = -windup * 0.06 + multiSnap * 0.26;
          pose.leftHandRot.x = -windup * 0.06 + multiSnap * 0.24;
        } else if (id === 'duwende' || id === 'nuno_sa_punso' || id === 'arnisador' || id === 'bungisngis' || id === 'manananggal') {
          pose.rightHandRot.x = windup * 0.04 + wristSnap * 0.24;
          pose.rightHandRot.z = -wristSnap * 0.08;
        } else {
          pose.rightHandRot.x = -windup * 0.08 + wristSnap * 0.28;
          pose.rightHandRot.z = -wristSnap * 0.08;
        }
        if (isLevelPalmLeftCradle(id)) {
          pose.leftHandRot.x =
            -(pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x + pose.leftArmRot.x + pose.leftElbowRot.x) *
            0.96;
        } else if (!heavyPropLeftHand && id !== 'tiyanak' && id !== 'aswang') {
          pose.leftHandRot.x = -windup * 0.08 + wristSnap * 0.18;
        } else if (id === 'manggugubat') {
          const shieldBash = smoothPulse(u, 0.1, 0.28, 0.52);
          pose.leftHandRot.y = -shieldBash * 0.14;
        }
      }

      const totalAttackYaw = pose.bodyRot.y + pose.hipRot.y + pose.waistRot.y;
      const totalAttackPitch = pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x;
      pose.neckRot.y = -totalAttackYaw * 0.22;
      pose.headRot.y = -totalAttackYaw * 0.38;
      if (id === 'tigmamanukan') {
        const crestSnap = Math.max(0, oscillateWindow(u, 0.36, 0.84, 3));
        pose.neckRot.x = -windup * 0.12 + crestSnap * 0.18;
        pose.headRot.x = -windup * 0.10 + crestSnap * 0.22;
      } else if (id === 'bungisngis') {
        pose.neckRot.x = -windup * 0.06 + strike * 0.08;
        pose.headRot.x = -windup * 0.12 + strike * 0.12;
      } else if (id === 'sarangay') {
        pose.neckRot.x = windup * 0.05 + impactFlash * 0.1;
        pose.headRot.x = windup * 0.07 + impactFlash * 0.14;
      } else if (id === 'nuno_sa_punso') {
        pose.neckRot.x = -totalAttackPitch * 0.14;
        pose.headRot.x = -totalAttackPitch * 0.15 + impactFlash * 0.06;
      } else {
        pose.neckRot.x = -totalAttackPitch * 0.14 - strike * 0.04;
        pose.headRot.x = -totalAttackPitch * 0.14 + impactFlash * 0.07;
      }
    } else {
      const tYaw = pose.bodyRot.y + pose.hipRot.y + pose.waistRot.y;
      const tPitch = pose.bodyRot.x + pose.hipRot.x + pose.waistRot.x;
      const tRoll = pose.bodyRot.z + pose.hipRot.z + pose.waistRot.z;
      pose.neckRot.x = -tPitch * 0.44;
      pose.neckRot.z = -tRoll * 0.44;
      pose.neckRot.y = -tYaw * 0.3;
      pose.headRot.x = -(tPitch + pose.neckRot.x) * 0.96;
      pose.headRot.z = -(tRoll + pose.neckRot.z) * 0.94;
      pose.headRot.y = -(tYaw + pose.neckRot.y) * 0.72;
      pose.leftHandRot.x = -windup * 0.18 + wristSnap * 0.28;
    }
    return pose;
  }

  // state === 'defeat'
  const u = clamp01(stateTime / cfg.defeatDuration);
  const stagger = smoothPulse(u, 0.0, 0.16, 0.4);
  const fall = easeInCubic(clamp01((u - 0.22) / 0.56));
  const impactBounce = Math.sin(clamp01((u - 0.76) / 0.24) * Math.PI) * (u >= 0.76 ? 1 : 0);
  const centerSlide = Math.min(1.65, heightWorldUnits * 0.34);
  const forwardCollapse = cfg.defeatPitchX > 0;

  pose.forceEyesClosed = u >= 0.04;
  pose.bodyRot.x =
    baseBodyTiltX -
    stagger * (forwardCollapse ? 0.12 : 0.18) +
    fall * cfg.defeatPitchX +
    impactBounce * (forwardCollapse ? -0.07 : 0.08);
  pose.bodyRot.y = stagger * (isHover ? 0.22 : 0.1) + fall * cfg.defeatTwistY;
  pose.bodyRot.z = fall * cfg.defeatSideRoll;
  const rxCenter = fall * cfg.defeatPitchX;
  const rzCenter = fall * cfg.defeatSideRoll;
  pose.bodyPos.x = Math.sin(rzCenter) * centerSlide;
  pose.bodyPos.z = -stagger * 0.14 - Math.sin(rxCenter) * Math.cos(rzCenter) * centerSlide;
  if (isHover) {
    pose.bodyPos.y = stagger * 0.08 - fall * (id === 'santelmo' ? 0.48 : 0.56);
  } else {
    pose.hipPos.z = -stagger * 0.05;
    pose.hipRot.x = -stagger * 0.08 + fall * (forwardCollapse ? 0.05 : -0.05);
    pose.hipRot.z = fall * (cfg.defeatSideRoll >= 0 ? 0.08 : -0.08);
  }

  // Waist recoils back/hunches on hit stagger, then slumps onto ground without over-gapping
  pose.waistRot.x =
    (id === 'engkanto' || id === 'aswang'
      ? -stagger * 0.09 + fall * 0.07
      : id === 'tigmamanukan'
        ? stagger * 0.15 + fall * 0.07
        : id === 'manananggal'
          ? stagger * 0.15 - fall * 0.06
          : (forwardCollapse ? stagger * 0.17 : -stagger * 0.16) + fall * 0.10) + impactBounce * 0.05;
  pose.waistRot.y = stagger * 0.08 - fall * (cfg.defeatTwistY * 0.20);
  pose.waistRot.z = fall * (cfg.defeatSideRoll >= 0 ? 0.06 : -0.06);

  // Cervical snap & chin drop + shoulder collapse
  pose.neckRot.x = -stagger * 0.12 + fall * (forwardCollapse ? 0.12 : -0.04);
  pose.neckRot.y = fall * (cfg.defeatSideRoll >= 0 ? 0.1 : -0.1);
  pose.neckRot.z = fall * (cfg.defeatSideRoll >= 0 ? 0.08 : -0.08);
  pose.headRot.x =
    id === 'tigmamanukan' || id === 'manananggal'
      ? -stagger * 0.22 - fall * 0.16
      : -stagger * 0.14 + fall * (forwardCollapse ? 0.12 : 0.04);
  pose.headRot.y = fall * (cfg.defeatSideRoll >= 0 ? 0.2 : -0.2);
  pose.headRot.z = fall * (cfg.defeatSideRoll >= 0 ? 0.14 : -0.14);

  if (id !== 'tigmamanukan') {
    pose.leftShoulderRot.z = stagger * 0.14 - fall * 0.08;
    pose.rightShoulderRot.z = -stagger * 0.14 + fall * 0.08;
    pose.leftShoulderRot.x = fall * 0.12;
    pose.rightShoulderRot.x = fall * 0.12;
    pose.leftHandRot.x = fall * 0.22;
    pose.rightHandRot.x = fall * 0.22;
    pose.leftHandRot.z = fall * 0.1;
    pose.rightHandRot.z = -fall * 0.1;
  }

  // Arms fling out on stagger with bent elbows, then go limp beside/across fallen torso (omitted for armless Tigmamanukan)
  const isLateralFall = Math.abs(cfg.defeatSideRoll) > 0.7;
  if (id === 'tigmamanukan') {
    // No arm pivots
  } else if (id === 'maglalako') {
    // Releases bamboo yoke as he topples onto right side so Pingga & Taho pots settle high on left
    pose.leftArmRot.x = -0.76 + stagger * 0.2 + fall * 0.92;
    pose.leftArmRot.z = 0.1 + stagger * 0.24 + fall * 0.12;
    pose.leftElbowRot.x = -0.66 + stagger * 0.22 + fall * 0.26;
    pose.rightArmRot.x = rBaseX - stagger * 0.45 + fall * (0.25 - rBaseX);
    pose.rightArmRot.z = rBaseZ - stagger * 0.32 - fall * 0.35;
    pose.rightElbowRot.x = -0.44 - stagger * 0.48 + fall * 0.16;
  } else if (id === 'mangingisda') {
    // Collapses backward-left while laying right bamboo rod outward flat along plinth
    pose.leftArmRot.x = lBaseX - stagger * 0.32 + fall * (-0.12 - lBaseX);
    pose.leftArmRot.z = lBaseZ + 0.08 + stagger * 0.22 + fall * 0.38;
    pose.leftElbowRot.x = -0.18 - stagger * 0.28 + fall * 0.04;
    pose.rightArmRot.x = rBaseX - stagger * 0.36 + fall * (-0.18 - rBaseX);
    pose.rightArmRot.z = rBaseZ - stagger * 0.28 - fall * 0.46;
    pose.rightElbowRot.x = -0.24 - stagger * 0.42 + fall * 0.08;
  } else if (id === 'nuno_sa_punso') {
    // Slumps backward while leaning crystal staff outward to right side clear of mound cap
    pose.leftArmRot.x = lBaseX - stagger * 0.48 + fall * (0.22 - lBaseX);
    pose.leftArmRot.z = lBaseZ + stagger * 0.3 + fall * 0.36;
    pose.leftElbowRot.x = -0.26 - stagger * 0.52 + fall * 0.06;
    pose.rightArmRot.x = rBaseX - stagger * 0.3 + fall * (-0.16 - rBaseX);
    pose.rightArmRot.z = rBaseZ - stagger * 0.28 - fall * 0.48;
    pose.rightElbowRot.x = -0.22 - stagger * 0.34 + fall * 0.06;
  } else if (id === 'tindera') {
    // Side-cradles produce basket as she stumbles backward-right
    pose.leftArmRot.x = lBaseX - stagger * 0.44 + fall * (0.24 - lBaseX);
    pose.leftArmRot.z = lBaseZ + stagger * 0.34 + fall * 0.4;
    pose.leftElbowRot.x = -0.28 - stagger * 0.5 + fall * 0.08;
    pose.rightArmRot.x = rBaseX - stagger * 0.24 + fall * (0.14 - rBaseX);
    pose.rightArmRot.z = rBaseZ - stagger * 0.24 - fall * 0.38;
    pose.rightElbowRot.x = -0.22 - stagger * 0.32 + fall * 0.06;
  } else if (isLateralFall) {
    const fallLeftDown = cfg.defeatSideRoll < 0;
    if (fallLeftDown) {
      pose.leftArmRot.x = lBaseX - stagger * 0.4 + fall * (-0.52 - lBaseX);
      pose.leftArmRot.y = lBaseY * (1 - fall);
      pose.leftArmRot.z = lBaseZ + stagger * 0.25 + fall * 0.18;
      pose.leftElbowRot.x = isCradleLeftArm(id)
        ? -0.18 - stagger * 0.18
        : -0.28 - stagger * 0.42 - fall * 0.28;
      pose.rightArmRot.x = rBaseX - stagger * 0.42 + fall * (-0.68 - rBaseX);
      pose.rightArmRot.z = rBaseZ - stagger * 0.22 + fall * (0.34 - rBaseZ);
      pose.rightElbowRot.x = -0.3 - stagger * 0.52 - fall * 0.45;
    } else {
      pose.leftArmRot.x = lBaseX - stagger * 0.42 + fall * (-0.68 - lBaseX);
      pose.leftArmRot.z = lBaseZ + stagger * 0.22 + fall * (-0.34 - lBaseZ);
      pose.leftElbowRot.x = isCradleLeftArm(id)
        ? -0.18 - stagger * 0.18
        : id === 'musikero'
        ? -0.14 - stagger * 0.22
        : -0.3 - stagger * 0.52 - fall * 0.45;
      pose.rightArmRot.x = rBaseX - stagger * 0.4 + fall * (-0.48 - rBaseX);
      pose.rightArmRot.y = rBaseY * (1 - fall);
      pose.rightArmRot.z = rBaseZ - stagger * 0.25 - fall * 0.18;
      pose.rightElbowRot.x = id === 'musikero' ? -0.3 - stagger * 0.3 : -0.28 - stagger * 0.42 - fall * 0.28;
    }
  } else if (forwardCollapse) {
    pose.leftArmRot.x = lBaseX - stagger * 0.44 + fall * (-1.34 - lBaseX);
    pose.leftArmRot.y = lBaseY * (1 - fall);
    pose.leftArmRot.z = lBaseZ + stagger * 0.25 + fall * 0.44;
    pose.leftElbowRot.x = isCradleLeftArm(id)
      ? -0.18 - stagger * 0.2
      : -0.24 - stagger * 0.42 - fall * 0.14;
    pose.rightArmRot.x = rBaseX - stagger * 0.44 + fall * (-1.32 - rBaseX);
    pose.rightArmRot.y = rBaseY * (1 - fall);
    pose.rightArmRot.z = rBaseZ - stagger * 0.25 - fall * 0.44;
    pose.rightElbowRot.x = -0.26 - stagger * 0.44 - fall * 0.12;
  } else {
    pose.leftArmRot.x = lBaseX - stagger * 0.52 + fall * (0.26 - lBaseX);
    pose.leftArmRot.z = lBaseZ + stagger * 0.34 + fall * 0.42;
    pose.leftElbowRot.x = isCradleLeftArm(id)
      ? -0.18 - stagger * 0.25
      : -0.26 - stagger * 0.58 + fall * 0.06;
    pose.rightArmRot.x =
      id === 'engkanto'
        ? rBaseX - stagger * 0.4 + fall * (-0.5 - rBaseX)
        : rBaseX - stagger * 0.46 + fall * (0.28 - rBaseX);
    pose.rightArmRot.z = rBaseZ - stagger * 0.34 - fall * (id === 'sarangay' ? 0.56 : 0.42);
    pose.rightElbowRot.x =
      id === 'diwata'
        ? -0.22 - stagger * 0.2
        : -0.28 - stagger * 0.62 + fall * 0.08;
  }

  // Wings sweep along body & lie flat on plinth on defeat (keeps horizontal footprint wide & height low)
  if (hasWings) {
    if (id === 'tigmamanukan') {
      pose.leftWingRot.y = stagger * 0.18 - fall * 0.35;
      pose.leftWingRot.z = stagger * 0.22 - fall * 0.48;
      pose.rightWingRot.y = -(stagger * 0.18 - fall * 0.35);
      pose.rightWingRot.z = -(stagger * 0.22 - fall * 0.48);
    } else if (id === 'manananggal') {
      pose.leftWingRot.y = stagger * 0.18 + fall * 0.12;
      pose.leftWingRot.z = stagger * 0.22 - fall * 0.96;
      pose.rightWingRot.y = -(stagger * 0.18 + fall * 0.12);
      pose.rightWingRot.z = -(stagger * 0.22 - fall * 0.96);
    } else {
      pose.leftWingRot.y = stagger * 0.18 + fall * 0.62;
      pose.leftWingRot.z = stagger * 0.22 - fall * 0.28;
      pose.rightWingRot.y = -(stagger * 0.18 + fall * 0.62);
      pose.rightWingRot.z = -(stagger * 0.22 - fall * 0.28);
    }
  }

  // Knees buckle sharply during stagger, then settle with natural slack bend on ground (omitted for legless hover)
  if (!isHover) {
    const isSkirted = id === 'tindera' || id === 'pari' || id === 'mangkukulam';
    const legSpread = isSkirted || isLateralFall ? 0.08 : 0.16;
    pose.leftLegRot.x = -stagger * (isSkirted ? 0.2 : 0.38) - fall * 0.14 + impactBounce * 0.05;
    pose.rightLegRot.x = -stagger * (isSkirted ? 0.14 : 0.28) + fall * 0.08 + impactBounce * 0.04;
    pose.leftLegRot.z = fall * (isLateralFall ? (cfg.defeatSideRoll < 0 ? 0.06 : -0.12) : legSpread);
    pose.rightLegRot.z = fall * (isLateralFall ? (cfg.defeatSideRoll < 0 ? 0.12 : -0.06) : -legSpread);
    pose.leftKneeRot.x =
      (id === 'tikbalang' || id === 'sigbin' ? 0.16 : 0.08) +
      stagger * (isSkirted ? 0.28 : 0.78) +
      fall * (isSkirted ? 0.14 : 0.36);
    pose.rightKneeRot.x =
      (id === 'tikbalang' || id === 'sigbin' ? 0.16 : 0.08) +
      stagger * (isSkirted ? 0.22 : 0.64) +
      fall * (isSkirted ? 0.1 : 0.28);
    // Slack plantarflexion droop at ankle joints on collapse
    pose.leftFootRot.x = stagger * 0.12 + fall * (isSkirted ? 0.18 : 0.36);
    pose.rightFootRot.x = stagger * 0.1 + fall * (isSkirted ? 0.16 : 0.32);
    pose.leftFootRot.z = fall * 0.12;
    pose.rightFootRot.z = -fall * 0.12;
  }

  if (
    id === 'sarangay' ||
    id === 'tikbalang' ||
    id === 'siyokoy' ||
    id === 'sigbin' ||
    id === 'tigmamanukan' ||
    id === 'aswang'
  ) {
    pose.tailRot.y = stagger * 0.42 - fall * 0.18;
    pose.tailRot.x = id === 'tigmamanukan' ? -stagger * 0.18 - fall * 1.48 : -fall * 0.24;
  }

  // Dim glowing eyes, embers, orbs, flames & aura on defeat & widen contact shadow
  pose.emissiveScale = 1 - easeOutCubic(clamp01(u / 0.65)) * 0.82;
  pose.shadowScale = 1 + fall * 0.48;
  pose.shadowOpacity = 0.55 - fall * 0.16;

  return pose;
}

export function evaluateMakerPose(params: EvaluateMakerParams): UnitPoseOutput {
  return evaluateArticulatedPose(params);
}

export function evaluateFrontierPose(params: EvaluateFrontierParams): UnitPoseOutput {
  return evaluateArticulatedPose(params);
}

export function evaluateWeaverPose(params: EvaluateWeaverParams): UnitPoseOutput {
  return evaluateArticulatedPose(params);
}

export function evaluateFablePose(params: EvaluateFableParams): UnitPoseOutput {
  return evaluateArticulatedPose(params);
}

