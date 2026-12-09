import { VoxelSculptGrid, type VoxelCell } from '../mythics/voxelGrid';
import type { MythicFinish } from '../mythics/shared';
import type { SecondarySpringPresetId } from '../secondarySpring';
import type {
  FableUnitId,
  FrontierUnitId,
  MakerUnitId,
  UnitBlueprint,
  WeaverUnitId,
} from './types';

export type ArticulatedUnitId = MakerUnitId | FrontierUnitId | WeaverUnitId | FableUnitId;

export interface ArticulatedJointSpec {
  waistY: number;
  leftElbowY: number;
  rightElbowY: number;
  leftKneeY: number;
  rightKneeY: number;
  /** Optional pelvis hip pivot height in torso-local voxels (defaults to blueprint.legHipY) */
  hipY?: number;
  /** Cervical spine cut height in original torso voxels separating chest/collar from neck */
  neckY?: number;
  /** Maximum |x| for cervical neck column (excludes wide collars, yokes, and shoulders) */
  neckMaxAbsX?: number;
  /** Minimum/maximum Z relative to headZ for cervical neck (excludes dorsal humps and capes) */
  neckMinZOffset?: number;
  neckMaxZOffset?: number;
  /** Wrist cut coordinate in forearm-local voxels (vertical Y, forward Z, or across-body X axis) */
  leftWristAxis?: 'x' | 'y' | 'z';
  leftWristCut?: number;
  rightWristAxis?: 'x' | 'y' | 'z';
  rightWristCut?: number;
  /** Keep hand-held weapon/prop voxels attached to hand segment across wrist cut */
  leftHandPropMinZ?: number;
  leftHandPropMinAbsZ?: number;
  leftHandPropMinX?: number;
  leftHandPropColors?: readonly number[];
  rightHandPropMinZ?: number;
  rightHandPropMinAbsZ?: number;
  rightHandPropMaxX?: number;
  rightHandPropColors?: readonly number[];
  /** Ankle cut height in shin-local voxels separating lower shin and foot/hoof/paw */
  leftAnkleY?: number;
  rightAnkleY?: number;
  /** Keep Maglalako's hanging shoulder-yoke Taho pots attached to chest regardless of Y */
  chestZAbsThreshold?: number;
  /** Optional minimum Z when measuring waist cut slice (excludes trailing dorsal capes from waist cap fitting) */
  waistSliceMinZ?: number;
  /** Keep shoulder-draped back capes attached to chest even when extending below waistY */
  chestNegZThreshold?: number;
  /** Keep cradled prop voxels (Mason CHB / Karpintero plank / Pari Bible / Albularyo herbs / Mangkukulam doll) attached to left forearm above elbowY */
  leftForearmPropMinZ?: number;
  leftForearmPropColors?: readonly number[];
  /** Keep right-hand held prop extensions (Sundalo rifle / Diwata orb / Mambabarang canister / Engkanto spear) attached to right forearm above elbowY */
  rightForearmPropMinZ?: number;
  rightForearmPropColors?: readonly number[];
  /** Scale of rounded joint caps relative to local cross-section radii (0.78..0.90) */
  capRadiusScale?: number;
}

export type MakerJointSpec = ArticulatedJointSpec;

export const MAKER_JOINT_SPECS: Record<MakerUnitId, ArticulatedJointSpec> = {
  magsasaka: {
    waistY: 44,
    neckY: 67,
    neckMinZOffset: -4,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
  panday: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.86,
  },
  mangingisda: {
    waistY: 44,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftHandPropMinX: 3,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.84,
  },
  tindera: {
    waistY: 44,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMaxX: -3,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.84,
  },
  maglalako: {
    waistY: 43,
    neckY: 67,
    neckMaxAbsX: 4,
    neckMinZOffset: -4,
    neckMaxZOffset: 4,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    chestZAbsThreshold: 11,
    capRadiusScale: 0.85,
  },
  mason: {
    waistY: 44,
    neckY: 67,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'z',
    leftWristCut: 7,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    leftForearmPropMinZ: 6,
    leftForearmPropColors: [0x8d9196, 0x3b3f45],
    capRadiusScale: 0.86,
  },
  karpintero: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'z',
    leftWristCut: 7,
    leftHandPropColors: [0xa6733f, 0xc99659],
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    leftForearmPropMinZ: 4,
    leftForearmPropColors: [0xa6733f, 0xc99659],
    capRadiusScale: 0.86,
  },
  duwende: {
    waistY: 26,
    neckY: 39,
    neckMinZOffset: -4,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -8,
    leftHandPropMinZ: 4,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -10,
    rightKneeY: -10,
    leftAnkleY: -7,
    rightAnkleY: -7,
    capRadiusScale: 0.85,
  },
  nuno_sa_punso: {
    waistY: 27,
    neckY: 38,
    leftElbowY: -11,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 4,
    leftKneeY: -9,
    rightKneeY: -9,
    leftAnkleY: -7,
    rightAnkleY: -7,
    capRadiusScale: 0.85,
  },
  sarangay: {
    waistY: 40,
    neckY: 64,
    neckMaxAbsX: 6,
    leftElbowY: -12,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -9,
    rightHandPropMinZ: 6,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -14,
    rightAnkleY: -14,
    capRadiusScale: 0.86,
  },
};

export const FRONTIER_JOINT_SPECS: Record<FrontierUnitId, ArticulatedJointSpec> = {
  pulis: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
  sundalo: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -13,
    rightElbowY: -13,
    leftWristAxis: 'y',
    leftWristCut: -6,
    rightWristAxis: 'y',
    rightWristCut: -6,
    rightHandPropMinZ: 4,
    rightHandPropColors: [0x171a20, 0x232730],
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    waistSliceMinZ: -4,
    rightForearmPropMinZ: 4,
    rightForearmPropColors: [0x171a20, 0x232730],
    capRadiusScale: 0.85,
  },
  arnisador: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -13,
    rightElbowY: -13,
    leftWristAxis: 'y',
    leftWristCut: -6,
    leftHandPropMinZ: 4,
    rightWristAxis: 'y',
    rightWristCut: -6,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.84,
  },
  bumbero: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.86,
  },
  tanod: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -13,
    rightElbowY: -13,
    leftWristAxis: 'y',
    leftWristCut: -6,
    leftHandPropMinZ: 4,
    rightWristAxis: 'y',
    rightWristCut: -6,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.86,
  },
  manggugubat: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    leftHandPropMinAbsZ: 6,
    leftHandPropMinX: 4,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.86,
  },
  tikbalang: {
    waistY: 40,
    neckY: 66,
    neckMaxAbsX: 5,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -9,
    leftKneeY: -10,
    rightKneeY: -10,
    leftAnkleY: -21,
    rightAnkleY: -21,
    capRadiusScale: 0.86,
  },
  kapre: {
    waistY: 40,
    neckY: 64,
    neckMaxAbsX: 6,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 6,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -14,
    rightAnkleY: -14,
    capRadiusScale: 0.86,
  },
  bungisngis: {
    waistY: 40,
    neckY: 64,
    neckMaxAbsX: 6,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -9,
    rightHandPropMinZ: 6,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -14,
    rightAnkleY: -14,
    capRadiusScale: 0.86,
  },
  siyokoy: {
    waistY: 39,
    neckY: 65,
    neckMaxAbsX: 5,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -8,
    rightHandPropMinZ: 6,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
};

export const WEAVER_JOINT_SPECS: Record<WeaverUnitId, ArticulatedJointSpec> = {
  doktor: {
    waistY: 45,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
  guro: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.84,
  },
  abogado: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    leftHandPropMinX: 3,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
  albularyo: {
    waistY: 43,
    neckY: 66,
    leftElbowY: -11,
    rightElbowY: -12,
    leftWristAxis: 'z',
    leftWristCut: 6,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    waistSliceMinZ: -3,
    leftForearmPropMinZ: 7,
    capRadiusScale: 0.84,
  },
  pari: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -11,
    rightElbowY: -12,
    leftWristAxis: 'z',
    leftWristCut: 7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    leftForearmPropMinZ: 7,
    capRadiusScale: 0.85,
  },
  mangkukulam: {
    waistY: 43,
    neckY: 66,
    leftElbowY: -11,
    rightElbowY: -12,
    leftWristAxis: 'z',
    leftWristCut: 6,
    rightWristAxis: 'y',
    rightWristCut: -7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    leftForearmPropMinZ: 7,
    capRadiusScale: 0.84,
  },
  mambabarang: {
    waistY: 44,
    neckY: 66,
    leftElbowY: -12,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'z',
    rightWristCut: 5,
    rightHandPropColors: [0x9c8248, 0x524634],
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    rightForearmPropMinZ: 7,
    capRadiusScale: 0.84,
  },
  diwata: {
    waistY: 45,
    neckY: 66,
    leftElbowY: -12,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'z',
    rightWristCut: 8,
    leftKneeY: -17,
    rightKneeY: -17,
    rightForearmPropMinZ: 7,
    capRadiusScale: 0.84,
  },
  engkanto: {
    waistY: 43,
    neckY: 67,
    neckMinZOffset: -4,
    leftElbowY: -12,
    rightElbowY: -11,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'z',
    rightWristCut: 4,
    rightHandPropColors: [0xe8f0f2, 0x7ef5c4],
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    waistSliceMinZ: -6,
    rightForearmPropMinZ: 7,
    capRadiusScale: 0.84,
  },
  tamawo: {
    waistY: 43,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    leftHandPropMinZ: 4,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.86,
  },
};

export const FABLE_JOINT_SPECS: Record<FableUnitId, ArticulatedJointSpec> = {
  tsuper: {
    waistY: 45,
    neckY: 67,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -7,
    rightWristAxis: 'y',
    rightWristCut: -7,
    rightHandPropMinZ: 4,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.85,
  },
  musikero: {
    waistY: 43,
    neckY: 66,
    leftElbowY: -11,
    rightElbowY: -9,
    leftWristAxis: 'z',
    leftWristCut: 6,
    rightWristAxis: 'x',
    rightWristCut: 9,
    leftForearmPropMinZ: 6,
    rightForearmPropMinZ: 7,
    leftKneeY: -17,
    rightKneeY: -17,
    leftAnkleY: -15,
    rightAnkleY: -15,
    capRadiusScale: 0.84,
  },
  tiyanak: {
    waistY: 27,
    neckY: 40,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    leftKneeY: -10,
    rightKneeY: -10,
    leftAnkleY: -7,
    rightAnkleY: -7,
    capRadiusScale: 0.84,
  },
  sigbin: {
    waistY: 36,
    neckY: 46,
    neckMaxAbsX: 4,
    neckMinZOffset: -4,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    leftKneeY: -10,
    rightKneeY: -10,
    leftAnkleY: -14,
    rightAnkleY: -14,
    capRadiusScale: 0.85,
  },
  santelmo: {
    waistY: 33,
    neckY: 49,
    neckMaxAbsX: 4,
    neckMinZOffset: -3,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'z',
    leftWristCut: 6,
    rightWristAxis: 'z',
    rightWristCut: 6,
    leftKneeY: -17,
    rightKneeY: -17,
    leftForearmPropMinZ: 9,
    rightForearmPropMinZ: 9,
    capRadiusScale: 0.85,
  },
  tigmamanukan: {
    waistY: 26,
    neckY: 38,
    neckMaxAbsX: 4,
    neckMinZOffset: -5,
    leftElbowY: -12,
    rightElbowY: -12,
    leftKneeY: -10,
    rightKneeY: -10,
    capRadiusScale: 0.84,
  },
  manananggal: {
    waistY: 39,
    neckY: 56,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    leftKneeY: -17,
    rightKneeY: -17,
    capRadiusScale: 0.84,
  },
  aswang: {
    waistY: 42,
    neckY: 59,
    neckMinZOffset: -3,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -8,
    rightWristAxis: 'y',
    rightWristCut: -8,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -12,
    rightAnkleY: -12,
    waistSliceMinZ: -6,
    chestNegZThreshold: -7,
    capRadiusScale: 0.85,
  },
  berberoka: {
    waistY: 50,
    neckY: 62,
    neckMaxAbsX: 6,
    neckMinZOffset: -5,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -9,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -13,
    rightAnkleY: -13,
    capRadiusScale: 0.86,
  },
  batibat: {
    waistY: 47,
    neckY: 63,
    neckMaxAbsX: 6,
    leftElbowY: -12,
    rightElbowY: -12,
    leftWristAxis: 'y',
    leftWristCut: -9,
    rightWristAxis: 'y',
    rightWristCut: -9,
    leftKneeY: -16,
    rightKneeY: -16,
    leftAnkleY: -14,
    rightAnkleY: -14,
    capRadiusScale: 0.86,
  },
};

export const ARTICULATED_JOINT_SPECS: Record<ArticulatedUnitId, ArticulatedJointSpec> = {
  ...MAKER_JOINT_SPECS,
  ...FRONTIER_JOINT_SPECS,
  ...WEAVER_JOINT_SPECS,
  ...FABLE_JOINT_SPECS,
};

export interface MakerSegmentedGrids {
  hipY: number;
  pelvis: VoxelSculptGrid;
  chest: VoxelSculptGrid;
  neck: VoxelSculptGrid | null;
  waistPivotVoxels: [number, number, number];
  neckPivotVoxels: [number, number, number] | null;
  leftUpperArm: VoxelSculptGrid | null;
  leftForearm: VoxelSculptGrid | null;
  leftHand: VoxelSculptGrid | null;
  leftElbowPivotVoxels: [number, number, number] | null;
  leftWristPivotVoxels: [number, number, number] | null;
  rightUpperArm: VoxelSculptGrid | null;
  rightForearm: VoxelSculptGrid | null;
  rightHand: VoxelSculptGrid | null;
  rightElbowPivotVoxels: [number, number, number] | null;
  rightWristPivotVoxels: [number, number, number] | null;
  leftThigh: VoxelSculptGrid | null;
  leftShin: VoxelSculptGrid | null;
  leftFoot: VoxelSculptGrid | null;
  leftKneePivotVoxels: [number, number, number] | null;
  leftAnklePivotVoxels: [number, number, number] | null;
  rightThigh: VoxelSculptGrid | null;
  rightShin: VoxelSculptGrid | null;
  rightFoot: VoxelSculptGrid | null;
  rightKneePivotVoxels: [number, number, number] | null;
  rightAnklePivotVoxels: [number, number, number] | null;
  leftHangingLantern?: VoxelSculptGrid | null;
  leftLanternPivotVoxels?: [number, number, number] | null;
  leftHangingPreset?: SecondarySpringPresetId | null;
  leftHangingGravityWeight?: number;
  rightRodTip?: VoxelSculptGrid | null;
  rightRodTipPivotVoxels?: [number, number, number] | null;
  rightHangingProp?: VoxelSculptGrid | null;
  rightHangingPropPivotVoxels?: [number, number, number] | null;
  rightHangingPreset?: SecondarySpringPresetId | null;
  rightHangingGravityWeight?: number;
  yokeFrontProp?: VoxelSculptGrid | null;
  yokeFrontPivotVoxels?: [number, number, number] | null;
  yokeBackProp?: VoxelSculptGrid | null;
  yokeBackPivotVoxels?: [number, number, number] | null;
  chestClothUpper?: VoxelSculptGrid | null;
  chestClothUpperPivotVoxels?: [number, number, number] | null;
  chestClothUpperPreset?: SecondarySpringPresetId | null;
  chestClothLower?: VoxelSculptGrid | null;
  chestClothLowerPivotVoxels?: [number, number, number] | null;
  chestClothLowerPreset?: SecondarySpringPresetId | null;
  pelvisCloth?: VoxelSculptGrid | null;
  pelvisClothPivotVoxels?: [number, number, number] | null;
  pelvisClothPreset?: SecondarySpringPresetId | null;
  headTrimmed?: VoxelSculptGrid | null;
  headAccessory?: VoxelSculptGrid | null;
  headAccessoryPivotVoxels?: [number, number, number] | null;
  headAccessoryPreset?: SecondarySpringPresetId | null;
}

interface IndexedVoxel {
  ix: number;
  iy: number;
  iz: number;
  cell: VoxelCell;
}

function collectCells(grid: VoxelSculptGrid): IndexedVoxel[] {
  const out: IndexedVoxel[] = [];
  grid.forEachCell((ix, iy, iz, cell) => {
    out.push({ ix, iy, iz, cell });
  });
  return out;
}

/**
 * Ensures a voxel grid contains a single 26-connected main component by discarding tiny
 * orphaned single/double-voxel cut slivers that can arise on complex seams.
 */
export function pruneToLargestConnectedComponent(grid: VoxelSculptGrid): void {
  const coords: Array<[number, number, number]> = [];
  const keySet = new Set<string>();
  grid.forEachCell((ix, iy, iz) => {
    coords.push([ix, iy, iz]);
    keySet.add(`${ix},${iy},${iz}`);
  });
  if (coords.length <= 1) return;

  const visited = new Set<string>();
  const components: Array<Array<[number, number, number]>> = [];

  for (const [sx, sy, sz] of coords) {
    const startKey = `${sx},${sy},${sz}`;
    if (visited.has(startKey)) continue;
    const comp: Array<[number, number, number]> = [[sx, sy, sz]];
    visited.add(startKey);
    const queue: Array<[number, number, number]> = [[sx, sy, sz]];
    while (queue.length > 0) {
      const [cx, cy, cz] = queue.pop()!;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            const nz = cz + dz;
            const nk = `${nx},${ny},${nz}`;
            if (keySet.has(nk) && !visited.has(nk)) {
              visited.add(nk);
              const pt: [number, number, number] = [nx, ny, nz];
              queue.push(pt);
              comp.push(pt);
            }
          }
        }
      }
    }
    components.push(comp);
  }

  if (components.length <= 1) return;

  let largestIdx = 0;
  for (let i = 1; i < components.length; i++) {
    if (components[i].length > components[largestIdx].length) {
      largestIdx = i;
    }
  }
  for (let i = 0; i < components.length; i++) {
    if (i === largestIdx) continue;
    for (const [ix, iy, iz] of components[i]) {
      grid.unset(ix, iy, iz);
    }
  }
}

interface SliceSummary {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  coreColor: number;
  coreFinish: MythicFinish;
  rimColor: number;
  rimFinish: MythicFinish;
}

function summarizeCutSlice(
  cells: readonly IndexedVoxel[],
  yMin: number,
  yMax: number,
  maxAbsZ?: number,
  sliceMinZ?: number
): SliceSummary | null {
  const band = cells.filter(
    (c) =>
      c.iy >= yMin &&
      c.iy <= yMax &&
      (maxAbsZ === undefined || Math.abs(c.iz) <= maxAbsZ) &&
      (sliceMinZ === undefined || c.iz >= sliceMinZ)
  );
  if (band.length === 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumX = 0;
  let sumZ = 0;

  for (const c of band) {
    if (c.ix < minX) minX = c.ix;
    if (c.ix > maxX) maxX = c.ix;
    if (c.iz < minZ) minZ = c.iz;
    if (c.iz > maxZ) maxZ = c.iz;
    sumX += c.ix;
    sumZ += c.iz;
  }

  const cx = sumX / band.length;
  const cz = sumZ / band.length;
  const rx = Math.max(1.4, (maxX - minX + 1) * 0.5);
  const rz = Math.max(1.4, (maxZ - minZ + 1) * 0.5);

  // Pick representative interior/core and outer-perimeter colors from the slice
  let bestCore = band[0];
  let bestCoreDist = Infinity;
  let bestRim = band[0];
  let bestRimDist = -1;

  for (const c of band) {
    const d = Math.hypot(c.ix - cx, c.iz - cz);
    if (d < bestCoreDist) {
      bestCoreDist = d;
      bestCore = c;
    }
    if (c.cell.finish !== 'emissive' && d > bestRimDist) {
      bestRimDist = d;
      bestRim = c;
    }
  }

  return {
    cx,
    cz,
    rx,
    rz,
    coreColor: bestCore.cell.finish === 'emissive' ? bestRim.cell.color : bestCore.cell.color,
    coreFinish: bestCore.cell.finish === 'emissive' ? bestRim.cell.finish : bestCore.cell.finish,
    rimColor: bestRim.cell.color,
    rimFinish: bestRim.cell.finish,
  };
}

/**
 * Stamps a rounded overlapping voxel cap only into empty cells so existing outer details
 * are preserved while creating a smooth convex ball-joint inside the seam.
 */
function fillRoundedJointCap(
  grid: VoxelSculptGrid,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  summary: SliceSummary,
  scaleFactor: number
): void {
  const capRx = Math.max(1.0, rx * scaleFactor);
  const capRy = Math.max(1.3, ry);
  const capRz = Math.max(1.0, rz * scaleFactor);
  const x0 = Math.floor(cx - capRx);
  const x1 = Math.ceil(cx + capRx);
  const y0 = Math.floor(cy - capRy);
  const y1 = Math.ceil(cy + capRy);
  const z0 = Math.floor(cz - capRz);
  const z1 = Math.ceil(cz + capRz);
  const invRx = 1 / capRx;
  const invRy = 1 / capRy;
  const invRz = 1 / capRz;

  for (let x = x0; x <= x1; x++) {
    const dx = (x - cx) * invRx;
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) * invRy;
      for (let z = z0; z <= z1; z++) {
        const dz = (z - cz) * invRz;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > 1.0) continue;
        if (grid.has(x, y, z)) continue;
        const useRim = distSq > 0.56;
        grid.set(
          x,
          y,
          z,
          useRim ? summary.rimColor : summary.coreColor,
          useRim ? summary.rimFinish : summary.coreFinish
        );
      }
    }
  }
}


function splitTorsoWithRoundedWaistCap(
  torso: VoxelSculptGrid,
  spec: ArticulatedJointSpec,
  hipY: number
): {
  pelvis: VoxelSculptGrid;
  chest: VoxelSculptGrid;
  waistPivotVoxels: [number, number, number];
} {
  const cells = collectCells(torso);
  const waistY = spec.waistY;
  const maxAbsZ =
    spec.chestZAbsThreshold !== undefined ? spec.chestZAbsThreshold - 1 : undefined;
  const minZ = spec.waistSliceMinZ;
  const fallbackSlice: SliceSummary = {
    cx: 0,
    cz: 0,
    rx: 6,
    rz: 4.5,
    coreColor: 0x3b2d21,
    coreFinish: 'scale',
    rimColor: 0x382618,
    rimFinish: 'scale',
  };
  const midSlice = summarizeCutSlice(cells, waistY - 1, waistY + 1, maxAbsZ, minZ) ?? fallbackSlice;
  const pelvisSlice = summarizeCutSlice(cells, waistY - 1, waistY, maxAbsZ, minZ) ?? midSlice;
  const chestSlice = summarizeCutSlice(cells, waistY + 1, waistY + 2, maxAbsZ, minZ) ?? midSlice;

  // Center waist pivot on the true cross-sectional centroid so wide/potbellied torsos swing symmetrically
  const px = 0;
  const pz = Math.round(midSlice.cz);
  const pelvis = new VoxelSculptGrid();
  const chest = new VoxelSculptGrid();

  for (const { ix, iy, iz, cell } of cells) {
    const forceChest =
      (spec.chestZAbsThreshold !== undefined && Math.abs(iz) >= spec.chestZAbsThreshold) ||
      (spec.chestNegZThreshold !== undefined && iz <= spec.chestNegZThreshold);
    if (forceChest || iy > waistY) {
      chest.set(ix - px, iy - waistY, iz - pz, cell.color, cell.finish);
    } else {
      pelvis.set(ix, iy - hipY, iz, cell.color, cell.finish);
    }
  }

  // Gather per-Y slice envelopes so deep ball caps never protrude outside tapered waists or hip-socket notches
  const sliceMap = new Map<number, SliceSummary>();
  let minTorsoY = Infinity;
  let maxTorsoY = -Infinity;
  for (const c of cells) {
    if (c.iy < minTorsoY) minTorsoY = c.iy;
    if (c.iy > maxTorsoY) maxTorsoY = c.iy;
  }
  for (let wy = Math.max(minTorsoY, waistY - 10); wy <= Math.min(maxTorsoY, waistY + 10); wy++) {
    const s = summarizeCutSlice(cells, wy, wy, maxAbsZ, minZ);
    if (s) sliceMap.set(wy, s);
  }

  // Find solid pelvis span below waistY (stopping above leg-swing clearance notches)
  let solidPelvisFloors = 0;
  for (let dy = 1; dy <= 9; dy++) {
    const s = sliceMap.get(waistY - dy);
    if (!s || s.rx < pelvisSlice.rx * 0.7 || s.rz < pelvisSlice.rz * 0.7) break;
    solidPelvisFloors++;
  }
  const chestCeilingY = spec.neckY !== undefined ? spec.neckY - 2 : maxTorsoY - 2;
  const chestSpanAbove = Math.max(2, chestCeilingY - waistY);

  const capScale = spec.capRadiusScale ?? 0.85;
  const waistMaxR = Math.max(midSlice.rx, midSlice.rz);
  const baseCapRy = Math.max(2.6, Math.min(6.4, waistMaxR * 0.45));
  const pelvisCapRy = Math.max(2.0, Math.min(baseCapRy, chestSpanAbove));
  const chestCapRy = Math.max(1.8, Math.min(baseCapRy, Math.max(2.0, solidPelvisFloors + 0.5)));
  const domeRadialScale = Math.min(1.0, capScale + 0.14);

  const isStrictlyInteriorToTorso = (wx: number, wy: number, wz: number): boolean => {
    if (!torso.has(wx, wy, wz)) return false;
    if (
      !torso.has(wx + 1, wy, wz) ||
      !torso.has(wx - 1, wy, wz) ||
      !torso.has(wx, wy, wz + 1) ||
      !torso.has(wx, wy, wz - 1)
    ) {
      return false;
    }
    return torso.has(wx, wy + 1, wz) && torso.has(wx, wy - 1, wz);
  };

  // Stamp deep convex pelvis dome strictly inside chest interior shell (and matching chest cup inside pelvis)
  const stampBoundedCap = (
    target: VoxelSculptGrid,
    localCx: number,
    localCy: number,
    localCz: number,
    rx: number,
    ry: number,
    rz: number,
    summary: SliceSummary,
    scaleFactor: number,
    worldOffsetX: number,
    worldOffsetY: number,
    worldOffsetZ: number,
    isPelvisDome: boolean
  ) => {
    const capRx = Math.max(1.0, rx * scaleFactor);
    const capRy = Math.max(1.5, ry);
    const capRz = Math.max(1.0, rz * scaleFactor);
    const x0 = Math.floor(localCx - capRx);
    const x1 = Math.ceil(localCx + capRx);
    const y0 = Math.floor(localCy - capRy);
    const y1 = Math.ceil(localCy + capRy);
    const z0 = Math.floor(localCz - capRz);
    const z1 = Math.ceil(localCz + capRz);
    const invRx = 1 / capRx;
    const invRy = 1 / capRy;
    const invRz = 1 / capRz;

    for (let y = y0; y <= y1; y++) {
      const dy = (y - localCy) * invRy;
      const worldY = y + worldOffsetY;
      // Never stamp extra voxels onto a segment's own side of waistY
      if (isPelvisDome ? worldY <= waistY : worldY > waistY) continue;

      for (let x = x0; x <= x1; x++) {
        const dx = (x - localCx) * invRx;
        const wx = x + worldOffsetX;
        for (let z = z0; z <= z1; z++) {
          const dz = (z - localCz) * invRz;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq > 1.0) continue;
          const wz = z + worldOffsetZ;
          if (!isStrictlyInteriorToTorso(wx, worldY, wz)) continue;
          if (target.has(x, y, z)) continue;
          const useRim = distSq > 0.52;
          target.set(
            x,
            y,
            z,
            useRim ? summary.rimColor : summary.coreColor,
            useRim ? summary.rimFinish : summary.coreFinish
          );
        }
      }
    }
  };

  // Rounded convex dome rising from pelvis top (tucked safely inside chest contour)
  stampBoundedCap(
    pelvis,
    pelvisSlice.cx,
    waistY - hipY + 0.35,
    pelvisSlice.cz,
    pelvisSlice.rx,
    pelvisCapRy,
    pelvisSlice.rz,
    pelvisSlice,
    domeRadialScale,
    0,
    hipY,
    0,
    true
  );

  // Matching deep rounded bottom cup at chest local origin (tucked safely inside pelvis contour)
  stampBoundedCap(
    chest,
    chestSlice.cx - px,
    -0.35,
    chestSlice.cz - pz,
    chestSlice.rx,
    chestCapRy,
    chestSlice.rz,
    chestSlice,
    domeRadialScale,
    px,
    waistY,
    pz,
    false
  );

  pruneToLargestConnectedComponent(pelvis);
  pruneToLargestConnectedComponent(chest);

  return {
    pelvis,
    chest,
    waistPivotVoxels: [px, waistY, pz],
  };
}

function splitChestAndNeck(
  chest: VoxelSculptGrid,
  waistPivotVoxels: [number, number, number],
  blueprint: UnitBlueprint,
  spec: ArticulatedJointSpec
): {
  chest: VoxelSculptGrid;
  neck: VoxelSculptGrid | null;
  neckPivotVoxels: [number, number, number] | null;
} {
  if (spec.neckY === undefined) {
    return { chest, neck: null, neckPivotVoxels: null };
  }

  const [, waistY, waistZ] = waistPivotVoxels;
  const neckCutY = spec.neckY - waistY;
  const headZLocal = Math.round((blueprint.headZ ?? 0) - waistZ);
  const maxAbsX = spec.neckMaxAbsX ?? 4;
  const minZ = headZLocal + (spec.neckMinZOffset ?? -4);
  const maxZ = headZLocal + (spec.neckMaxZOffset ?? 4);

  const cells = collectCells(chest);
  const isNeckVoxel = (c: IndexedVoxel): boolean => {
    if (c.iy < neckCutY) return false;
    if (Math.abs(c.ix) > maxAbsX) return false;
    if (c.iz < minZ || c.iz > maxZ) return false;
    if (spec.chestZAbsThreshold !== undefined && Math.abs(c.iz + waistZ) >= spec.chestZAbsThreshold) {
      return false;
    }
    if (spec.chestNegZThreshold !== undefined && c.iz + waistZ <= spec.chestNegZThreshold) {
      return false;
    }
    return true;
  };

  const neckCells = cells.filter(isNeckVoxel);
  if (neckCells.length < 6) {
    return { chest, neck: null, neckPivotVoxels: null };
  }

  const neckSlice =
    summarizeCutSlice(neckCells, neckCutY, neckCutY + 1) ??
    summarizeCutSlice(neckCells, neckCutY, neckCutY + 3);
  if (!neckSlice) {
    return { chest, neck: null, neckPivotVoxels: null };
  }

  const chestTopSlice =
    summarizeCutSlice(
      cells.filter((c) => !isNeckVoxel(c)),
      neckCutY - 2,
      neckCutY - 1,
      maxAbsX + 2,
      minZ - 1
    ) ?? neckSlice;

  const px = 0;
  const py = neckCutY;
  const pz = Math.round(neckSlice.cz);

  const nextChest = new VoxelSculptGrid();
  const neck = new VoxelSculptGrid();
  for (const c of cells) {
    if (isNeckVoxel(c)) {
      neck.set(c.ix - px, c.iy - py, c.iz - pz, c.cell.color, c.cell.finish);
    } else {
      nextChest.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }

  const capScale = spec.capRadiusScale ?? 0.85;
  const capRy = Math.max(1.3, Math.min(2.1, Math.min(neckSlice.rx, neckSlice.rz) * 0.65));

  fillRoundedJointCap(
    nextChest,
    neckSlice.cx,
    neckCutY + 0.25,
    neckSlice.cz,
    Math.min(neckSlice.rx, chestTopSlice.rx),
    capRy,
    Math.min(neckSlice.rz, chestTopSlice.rz),
    neckSlice,
    capScale * 0.92
  );

  fillRoundedJointCap(
    neck,
    neckSlice.cx - px,
    -0.35,
    neckSlice.cz - pz,
    neckSlice.rx,
    capRy,
    neckSlice.rz,
    neckSlice,
    capScale * 0.94
  );

  pruneToLargestConnectedComponent(nextChest);
  pruneToLargestConnectedComponent(neck);

  if (neck.size < 4) {
    return { chest, neck: null, neckPivotVoxels: null };
  }

  return {
    chest: nextChest,
    neck,
    neckPivotVoxels: [px, py, pz],
  };
}

function summarizeCutSliceZ(
  cells: readonly IndexedVoxel[],
  zMin: number,
  zMax: number
): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  coreColor: number;
  coreFinish: MythicFinish;
  rimColor: number;
  rimFinish: MythicFinish;
} | null {
  const band = cells.filter((c) => c.iz >= zMin && c.iz <= zMax);
  if (band.length === 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;

  for (const c of band) {
    if (c.ix < minX) minX = c.ix;
    if (c.ix > maxX) maxX = c.ix;
    if (c.iy < minY) minY = c.iy;
    if (c.iy > maxY) maxY = c.iy;
    sumX += c.ix;
    sumY += c.iy;
  }

  const cx = sumX / band.length;
  const cy = sumY / band.length;
  const rx = Math.max(1.3, (maxX - minX + 1) * 0.5);
  const ry = Math.max(1.3, (maxY - minY + 1) * 0.5);

  let bestCore = band[0];
  let bestCoreDist = Infinity;
  let bestRim = band[0];
  let bestRimDist = -1;
  for (const c of band) {
    const d = Math.hypot(c.ix - cx, c.iy - cy);
    if (d < bestCoreDist) {
      bestCoreDist = d;
      bestCore = c;
    }
    if (c.cell.finish !== 'emissive' && d > bestRimDist) {
      bestRimDist = d;
      bestRim = c;
    }
  }

  return {
    cx,
    cy,
    rx,
    ry,
    coreColor: bestCore.cell.finish === 'emissive' ? bestRim.cell.color : bestCore.cell.color,
    coreFinish: bestCore.cell.finish === 'emissive' ? bestRim.cell.finish : bestCore.cell.finish,
    rimColor: bestRim.cell.color,
    rimFinish: bestRim.cell.finish,
  };
}

function summarizeCutSliceX(
  cells: readonly IndexedVoxel[],
  xMin: number,
  xMax: number
): {
  cy: number;
  cz: number;
  ry: number;
  rz: number;
  coreColor: number;
  coreFinish: MythicFinish;
  rimColor: number;
  rimFinish: MythicFinish;
} | null {
  const band = cells.filter((c) => c.ix >= xMin && c.ix <= xMax);
  if (band.length === 0) return null;

  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumY = 0;
  let sumZ = 0;

  for (const c of band) {
    if (c.iy < minY) minY = c.iy;
    if (c.iy > maxY) maxY = c.iy;
    if (c.iz < minZ) minZ = c.iz;
    if (c.iz > maxZ) maxZ = c.iz;
    sumY += c.iy;
    sumZ += c.iz;
  }

  const cy = sumY / band.length;
  const cz = sumZ / band.length;
  const ry = Math.max(1.3, (maxY - minY + 1) * 0.5);
  const rz = Math.max(1.3, (maxZ - minZ + 1) * 0.5);

  let bestCore = band[0];
  let bestCoreDist = Infinity;
  let bestRim = band[0];
  let bestRimDist = -1;
  for (const c of band) {
    const d = Math.hypot(c.iy - cy, c.iz - cz);
    if (d < bestCoreDist) {
      bestCoreDist = d;
      bestCore = c;
    }
    if (c.cell.finish !== 'emissive' && d > bestRimDist) {
      bestRimDist = d;
      bestRim = c;
    }
  }

  return {
    cy,
    cz,
    ry,
    rz,
    coreColor: bestCore.cell.finish === 'emissive' ? bestRim.cell.color : bestCore.cell.color,
    coreFinish: bestCore.cell.finish === 'emissive' ? bestRim.cell.finish : bestCore.cell.finish,
    rimColor: bestRim.cell.color,
    rimFinish: bestRim.cell.finish,
  };
}

function splitLimbWithRoundedJointCap(
  limb: VoxelSculptGrid,
  cutY: number,
  capScale: number,
  opts?: {
    propMinZ?: number;
    propMinAbsZ?: number;
    propMinX?: number;
    propMaxX?: number;
    propColors?: readonly number[];
    propColorsAnyZ?: boolean;
  }
): {
  upper: VoxelSculptGrid;
  lower: VoxelSculptGrid;
  pivotVoxels: [number, number, number];
} {
  const cells = collectCells(limb);
  const propColorSet = opts?.propColors ? new Set(opts.propColors) : null;

  const isHeldPropVoxel = (c: IndexedVoxel): boolean => {
    if (opts?.propMinZ !== undefined && c.iz >= opts.propMinZ) return true;
    if (opts?.propMinAbsZ !== undefined && Math.abs(c.iz) >= opts.propMinAbsZ) return true;
    if (opts?.propMinX !== undefined && c.ix >= opts.propMinX) return true;
    if (opts?.propMaxX !== undefined && c.ix <= opts.propMaxX) return true;
    if (propColorSet && propColorSet.has(c.cell.color) && (opts?.propColorsAnyZ || c.iz >= 2)) {
      return true;
    }
    return false;
  };

  const isHeldPropAboveCut = (c: IndexedVoxel): boolean => c.iy >= cutY && isHeldPropVoxel(c);

  const armBandCells = cells.filter((c) => !isHeldPropAboveCut(c));
  const fallbackLimbSlice: SliceSummary = {
    cx: 0,
    cz: 0,
    rx: 2.2,
    rz: 2.2,
    coreColor: 0xad683e,
    coreFinish: 'fin',
    rimColor: 0x824a28,
    rimFinish: 'fin',
  };
  const upperSliceRaw = summarizeCutSlice(armBandCells, cutY, cutY + 1);
  const limbSliceCells = cells.filter((c) => {
    if (isHeldPropVoxel(c)) return false;
    if (upperSliceRaw) {
      if (Math.abs(c.ix - upperSliceRaw.cx) > upperSliceRaw.rx + 2.5) return false;
      if (Math.abs(c.iz - upperSliceRaw.cz) > upperSliceRaw.rz + 2.5) return false;
    }
    return true;
  });
  const midSlice = summarizeCutSlice(limbSliceCells, cutY - 1, cutY + 1) ?? upperSliceRaw ?? fallbackLimbSlice;
  const upperSlice = upperSliceRaw ?? midSlice;
  const lowerSlice = summarizeCutSlice(limbSliceCells, cutY - 2, cutY - 1) ?? midSlice;

  const px = Math.round(midSlice.cx);
  const py = cutY;
  const pz = Math.round(midSlice.cz);

  const upper = new VoxelSculptGrid();
  const lower = new VoxelSculptGrid();

  for (const c of cells) {
    if (!isHeldPropAboveCut(c) && c.iy >= cutY) {
      upper.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    } else {
      lower.set(c.ix - px, c.iy - py, c.iz - pz, c.cell.color, c.cell.finish);
    }
  }

  const capRy = Math.max(1.5, Math.min(2.6, Math.min(midSlice.rx, midSlice.rz) * 0.84));

  // Upper segment rounded downward ball cap
  fillRoundedJointCap(
    upper,
    upperSlice.cx,
    cutY - 0.35,
    upperSlice.cz,
    upperSlice.rx,
    capRy,
    upperSlice.rz,
    upperSlice,
    capScale
  );

  // Lower segment rounded upward ball cap centered around local joint pivot (0, 0, 0)
  fillRoundedJointCap(
    lower,
    lowerSlice.cx - px,
    0.35,
    lowerSlice.cz - pz,
    lowerSlice.rx,
    capRy,
    lowerSlice.rz,
    lowerSlice,
    capScale * 0.96
  );

  pruneToLargestConnectedComponent(upper);
  pruneToLargestConnectedComponent(lower);

  return {
    upper,
    lower,
    pivotVoxels: [px, py, pz],
  };
}

function splitForearmAlongZ(
  forearm: VoxelSculptGrid,
  cutZ: number,
  capScale: number,
  propColors?: readonly number[]
): {
  forearm: VoxelSculptGrid;
  hand: VoxelSculptGrid;
  wristPivotVoxels: [number, number, number];
} {
  const cells = collectCells(forearm);
  const propColorSet = propColors ? new Set(propColors) : null;
  const isProp = (c: IndexedVoxel): boolean => propColorSet !== null && propColorSet.has(c.cell.color);

  const armOnlyCells = cells.filter((c) => !isProp(c));
  const midSlice =
    summarizeCutSliceZ(armOnlyCells, cutZ - 1, cutZ) ??
    summarizeCutSliceZ(armOnlyCells, cutZ - 2, cutZ + 1) ?? {
      cx: 0,
      cy: 0,
      rx: 1.8,
      ry: 1.8,
      coreColor: 0xad683e,
      coreFinish: 'fin' as MythicFinish,
      rimColor: 0x824a28,
      rimFinish: 'fin' as MythicFinish,
    };

  const px = Math.round(midSlice.cx);
  const py = Math.round(midSlice.cy);
  const pz = cutZ;

  const upper = new VoxelSculptGrid();
  const hand = new VoxelSculptGrid();

  for (const c of cells) {
    if (!isProp(c) && c.iz < cutZ) {
      upper.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    } else {
      hand.set(c.ix - px, c.iy - py, c.iz - pz, c.cell.color, c.cell.finish);
    }
  }

  const capRz = Math.max(1.3, Math.min(2.2, Math.min(midSlice.rx, midSlice.ry) * 0.8));
  const summary: SliceSummary = {
    cx: midSlice.cx,
    cz: cutZ,
    rx: midSlice.rx,
    rz: capRz,
    coreColor: midSlice.coreColor,
    coreFinish: midSlice.coreFinish,
    rimColor: midSlice.rimColor,
    rimFinish: midSlice.rimFinish,
  };

  fillRoundedJointCap(
    upper,
    midSlice.cx,
    midSlice.cy,
    cutZ - 0.35,
    midSlice.rx,
    midSlice.ry,
    capRz,
    summary,
    capScale * 0.92
  );

  fillRoundedJointCap(
    hand,
    midSlice.cx - px,
    midSlice.cy - py,
    0.35,
    midSlice.rx,
    midSlice.ry,
    capRz,
    summary,
    capScale * 0.92
  );

  pruneToLargestConnectedComponent(upper);
  pruneToLargestConnectedComponent(hand);

  return {
    forearm: upper,
    hand,
    wristPivotVoxels: [px, py, pz],
  };
}

function splitForearmAlongX(
  forearm: VoxelSculptGrid,
  cutX: number,
  capScale: number,
  propColors?: readonly number[]
): {
  forearm: VoxelSculptGrid;
  hand: VoxelSculptGrid;
  wristPivotVoxels: [number, number, number];
} {
  const cells = collectCells(forearm);
  const propColorSet = propColors ? new Set(propColors) : null;
  const isProp = (c: IndexedVoxel): boolean => propColorSet !== null && propColorSet.has(c.cell.color);

  const armOnlyCells = cells.filter((c) => !isProp(c));
  const midSlice =
    summarizeCutSliceX(armOnlyCells, cutX - 1, cutX) ??
    summarizeCutSliceX(armOnlyCells, cutX - 2, cutX + 1) ?? {
      cy: 0,
      cz: 0,
      ry: 1.6,
      rz: 1.6,
      coreColor: 0xad683e,
      coreFinish: 'fin' as MythicFinish,
      rimColor: 0x824a28,
      rimFinish: 'fin' as MythicFinish,
    };

  const px = cutX;
  const py = Math.round(midSlice.cy);
  const pz = Math.round(midSlice.cz);

  const upper = new VoxelSculptGrid();
  const hand = new VoxelSculptGrid();

  for (const c of cells) {
    if (!isProp(c) && c.ix < cutX) {
      upper.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    } else {
      hand.set(c.ix - px, c.iy - py, c.iz - pz, c.cell.color, c.cell.finish);
    }
  }

  const capRx = Math.max(1.3, Math.min(2.2, Math.min(midSlice.ry, midSlice.rz) * 0.8));
  const summary: SliceSummary = {
    cx: cutX,
    cz: midSlice.cz,
    rx: capRx,
    rz: midSlice.rz,
    coreColor: midSlice.coreColor,
    coreFinish: midSlice.coreFinish,
    rimColor: midSlice.rimColor,
    rimFinish: midSlice.rimFinish,
  };

  const capScaleEff = capScale * 0.92;
  fillRoundedJointCap(
    upper,
    cutX - 0.35,
    midSlice.cy,
    midSlice.cz,
    capRx / capScaleEff,
    midSlice.ry * capScaleEff,
    midSlice.rz,
    summary,
    capScaleEff
  );

  fillRoundedJointCap(
    hand,
    0.35,
    midSlice.cy - py,
    midSlice.cz - pz,
    capRx / capScaleEff,
    midSlice.ry * capScaleEff,
    midSlice.rz,
    summary,
    capScaleEff
  );

  pruneToLargestConnectedComponent(upper);
  pruneToLargestConnectedComponent(hand);

  return {
    forearm: upper,
    hand,
    wristPivotVoxels: [px, py, pz],
  };
}

function splitForearmAndHand(
  forearm: VoxelSculptGrid | null,
  axis: 'x' | 'y' | 'z' | undefined,
  cut: number | undefined,
  capScale: number,
  opts?: {
    propMinZ?: number;
    propMinAbsZ?: number;
    propMinX?: number;
    propMaxX?: number;
    propColors?: readonly number[];
  }
): {
  forearm: VoxelSculptGrid | null;
  hand: VoxelSculptGrid | null;
  wristPivotVoxels: [number, number, number] | null;
} {
  if (!forearm || cut === undefined) {
    return { forearm, hand: null, wristPivotVoxels: null };
  }
  if (axis === 'x') {
    const res = splitForearmAlongX(forearm, cut, capScale, opts?.propColors);
    return {
      forearm: res.forearm,
      hand: res.hand,
      wristPivotVoxels: res.wristPivotVoxels,
    };
  }
  if (axis === 'z') {
    const res = splitForearmAlongZ(forearm, cut, capScale, opts?.propColors);
    return {
      forearm: res.forearm,
      hand: res.hand,
      wristPivotVoxels: res.wristPivotVoxels,
    };
  }
  const res = splitLimbWithRoundedJointCap(forearm, cut, capScale, {
    propMinZ: opts?.propMinZ,
    propMinAbsZ: opts?.propMinAbsZ,
    propMinX: opts?.propMinX,
    propMaxX: opts?.propMaxX,
    propColors: opts?.propColors,
    propColorsAnyZ: true,
  });
  return {
    forearm: res.upper,
    hand: res.lower,
    wristPivotVoxels: res.pivotVoxels,
  };
}

function splitDuwendeHangingLantern(
  hand: VoxelSculptGrid | null,
  elbowPivot: readonly [number, number, number] | null,
  wristPivot: readonly [number, number, number] | null
): {
  hand: VoxelSculptGrid | null;
  lantern: VoxelSculptGrid | null;
  pivotVoxels: [number, number, number] | null;
} {
  if (!hand || !elbowPivot || !wristPivot) {
    return { hand, lantern: null, pivotVoxels: null };
  }
  const offX = elbowPivot[0] + wristPivot[0];
  const offY = elbowPivot[1] + wristPivot[1];
  const offZ = elbowPivot[2] + wristPivot[2];
  // Suspension bail ring sits at original leftArm coords [2, -25, 8]
  const px = 2 - offX;
  const py = -25 - offY;
  const pz = 8 - offZ;

  const lantern = new VoxelSculptGrid();
  const keptHand = new VoxelSculptGrid();
  for (const c of collectCells(hand)) {
    const armY = c.iy + offY;
    if (armY <= -25) {
      lantern.set(c.ix - px, c.iy - py, c.iz - pz, c.cell.color, c.cell.finish);
    } else {
      keptHand.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }
  if (lantern.size === 0 || keptHand.size === 0) {
    return { hand, lantern: null, pivotVoxels: null };
  }

  pruneToLargestConnectedComponent(keptHand);
  pruneToLargestConnectedComponent(lantern);
  return {
    hand: keptHand,
    lantern,
    pivotVoxels: [px, py, pz],
  };
}

function splitMangingisdaFishingRig(
  hand: VoxelSculptGrid | null,
  elbowPivot: readonly [number, number, number] | null,
  wristPivot: readonly [number, number, number] | null
): {
  hand: VoxelSculptGrid | null;
  rodTip: VoxelSculptGrid | null;
  rodTipPivotVoxels: [number, number, number] | null;
  hangingProp: VoxelSculptGrid | null;
  hangingPropPivotVoxels: [number, number, number] | null;
} {
  if (!hand || !elbowPivot || !wristPivot) {
    return {
      hand,
      rodTip: null,
      rodTipPivotVoxels: null,
      hangingProp: null,
      hangingPropPivotVoxels: null,
    };
  }
  const offX = elbowPivot[0] + wristPivot[0];
  const offY = elbowPivot[1] + wristPivot[1];
  const offZ = elbowPivot[2] + wristPivot[2];

  // Flexible bamboo upper rod tip flexes around original rightArm coords [-1, -19, 25]
  const tipArmX = -1;
  const tipArmY = -19;
  const tipArmZ = 25;
  const tipPx = tipArmX - offX;
  const tipPy = tipArmY - offY;
  const tipPz = tipArmZ - offZ;

  // Rigged fishing line, bobber & hook pivot from brass tip eyelet at [-1, -20, 42]
  const hangArmX = -1;
  const hangArmY = -20;
  const hangArmZ = 42;
  const hangRelX = hangArmX - tipArmX;
  const hangRelY = hangArmY - tipArmY;
  const hangRelZ = hangArmZ - tipArmZ;

  const keptHand = new VoxelSculptGrid();
  const rodTip = new VoxelSculptGrid();
  const hangingProp = new VoxelSculptGrid();

  for (const c of collectCells(hand)) {
    const armX = c.ix + offX;
    const armY = c.iy + offY;
    const armZ = c.iz + offZ;
    if (armY <= -21 && armZ >= 40) {
      hangingProp.set(armX - hangArmX, armY - hangArmY, armZ - hangArmZ, c.cell.color, c.cell.finish);
    } else if (armZ >= tipArmZ) {
      rodTip.set(armX - tipArmX, armY - tipArmY, armZ - tipArmZ, c.cell.color, c.cell.finish);
    } else {
      keptHand.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }

  if (rodTip.size === 0 || hangingProp.size === 0 || keptHand.size === 0) {
    return {
      hand,
      rodTip: null,
      rodTipPivotVoxels: null,
      hangingProp: null,
      hangingPropPivotVoxels: null,
    };
  }

  // Brass ferrule collar at the tip-flex seam & brass swivel eyelet at the line-hang pivot
  keptHand.set(tipPx, tipPy, tipPz, 0xdca84a, 'brass');
  rodTip.set(0, 0, 0, 0xdca84a, 'brass');
  hangingProp.set(0, 0, 0, 0xdca84a, 'brass');

  pruneToLargestConnectedComponent(keptHand);
  pruneToLargestConnectedComponent(rodTip);
  pruneToLargestConnectedComponent(hangingProp);

  return {
    hand: keptHand,
    rodTip,
    rodTipPivotVoxels: [tipPx, tipPy, tipPz],
    hangingProp,
    hangingPropPivotVoxels: [hangRelX, hangRelY, hangRelZ],
  };
}

function splitHangingArmPropBelowGrip(
  hand: VoxelSculptGrid | null,
  elbowPivot: readonly [number, number, number] | null,
  wristPivot: readonly [number, number, number] | null,
  opts: {
    pivotArmPos: readonly [number, number, number];
    cutArmY: number;
    bridgeColor: number;
    bridgeFinish: MythicFinish;
    bridgeSpanX?: readonly [number, number];
    bridgeSpanZ?: readonly [number, number];
    includeExtra?: (armX: number, armY: number, armZ: number, cell: VoxelCell) => boolean;
  }
): {
  hand: VoxelSculptGrid | null;
  prop: VoxelSculptGrid | null;
  pivotVoxels: [number, number, number] | null;
} {
  if (!hand || !elbowPivot || !wristPivot) {
    return { hand, prop: null, pivotVoxels: null };
  }
  const offX = elbowPivot[0] + wristPivot[0];
  const offY = elbowPivot[1] + wristPivot[1];
  const offZ = elbowPivot[2] + wristPivot[2];
  const [ax, ay, az] = opts.pivotArmPos;
  const px = ax - offX;
  const py = ay - offY;
  const pz = az - offZ;

  const prop = new VoxelSculptGrid();
  const keptHand = new VoxelSculptGrid();
  for (const c of collectCells(hand)) {
    const armX = c.ix + offX;
    const armY = c.iy + offY;
    const armZ = c.iz + offZ;
    if (armY <= opts.cutArmY || (opts.includeExtra && opts.includeExtra(armX, armY, armZ, c.cell))) {
      prop.set(armX - ax, armY - ay, armZ - az, c.cell.color, c.cell.finish);
    } else {
      keptHand.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }
  if (prop.size === 0 || keptHand.size === 0) {
    return { hand, prop: null, pivotVoxels: null };
  }

  const [bx0, bx1] = opts.bridgeSpanX ?? [0, 0];
  const [bz0, bz1] = opts.bridgeSpanZ ?? [0, 0];
  for (let bx = bx0; bx <= bx1; bx++) {
    for (let bz = bz0; bz <= bz1; bz++) {
      prop.set(bx, 0, bz, opts.bridgeColor, opts.bridgeFinish);
      prop.set(bx, -1, bz, opts.bridgeColor, opts.bridgeFinish);
    }
  }

  pruneToLargestConnectedComponent(keptHand);
  pruneToLargestConnectedComponent(prop);
  if (prop.size === 0 || keptHand.size === 0) {
    return { hand, prop: null, pivotVoxels: null };
  }
  return {
    hand: keptHand,
    prop,
    pivotVoxels: [px, py, pz],
  };
}

function splitMaglalakoHandbell(
  hand: VoxelSculptGrid | null,
  elbowPivot: readonly [number, number, number] | null,
  wristPivot: readonly [number, number, number] | null
): {
  hand: VoxelSculptGrid | null;
  bell: VoxelSculptGrid | null;
  pivotVoxels: [number, number, number] | null;
} {
  if (!hand || !elbowPivot || !wristPivot) {
    return { hand, bell: null, pivotVoxels: null };
  }
  const offX = elbowPivot[0] + wristPivot[0];
  const offY = elbowPivot[1] + wristPivot[1];
  const offZ = elbowPivot[2] + wristPivot[2];
  // Hand grip center is [-1, -22, 3], brass bell starts at armZ = 8 (hz + 5)
  const pivArmX = -1;
  const pivArmY = -22;
  const pivArmZ = 7;
  const px = pivArmX - offX;
  const py = pivArmY - offY;
  const pz = pivArmZ - offZ;

  const keptHand = new VoxelSculptGrid();
  const bell = new VoxelSculptGrid();
  for (const c of collectCells(hand)) {
    const armX = c.ix + offX;
    const armY = c.iy + offY;
    const armZ = c.iz + offZ;
    if (armZ >= 8) {
      bell.set(armX - pivArmX, armY - pivArmY, armZ - pivArmZ, c.cell.color, c.cell.finish);
    } else {
      keptHand.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }
  if (bell.size === 0 || keptHand.size === 0) {
    return { hand, bell: null, pivotVoxels: null };
  }
  bell.set(0, 0, 0, 0xdca84a, 'brass');
  bell.set(0, 0, 1, 0xdca84a, 'brass');
  pruneToLargestConnectedComponent(keptHand);
  pruneToLargestConnectedComponent(bell);
  return {
    hand: keptHand,
    bell,
    pivotVoxels: [px, py, pz],
  };
}

function cloneGridWithFilter(
  source: VoxelSculptGrid,
  extractPredicate: (c: IndexedVoxel) => boolean
): { kept: VoxelSculptGrid; extracted: VoxelSculptGrid } {
  const kept = new VoxelSculptGrid();
  const extracted = new VoxelSculptGrid();
  for (const c of collectCells(source)) {
    if (extractPredicate(c)) {
      extracted.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    } else {
      kept.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
    }
  }
  return { kept, extracted };
}

function splitSecondaryTorsoAttachments(
  id: ArticulatedUnitId,
  torso: VoxelSculptGrid,
  spec: ArticulatedJointSpec
): {
  torso: VoxelSculptGrid;
  chestClothUpperRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null;
  chestClothLowerRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null;
  pelvisClothRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null;
  yokeFrontRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number] } | null;
  yokeBackRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number] } | null;
} {
  let workingTorso = torso;
  let chestClothUpperRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null = null;
  let chestClothLowerRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null = null;
  let pelvisClothRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number]; preset: SecondarySpringPresetId } | null = null;
  let yokeFrontRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number] } | null = null;
  let yokeBackRaw: { grid: VoxelSculptGrid; worldPivot: [number, number, number] } | null = null;

  if (id === 'maglalako') {
    const front = new VoxelSculptGrid();
    const back = new VoxelSculptGrid();
    const kept = new VoxelSculptGrid();
    const fPiv: [number, number, number] = [14, 68, 22];
    const bPiv: [number, number, number] = [14, 68, -22];

    for (const c of collectCells(workingTorso)) {
      if (c.ix >= 7 && c.iy <= 67 && c.iz >= 15) {
        front.set(c.ix - fPiv[0], c.iy - fPiv[1], c.iz - fPiv[2], c.cell.color, c.cell.finish);
      } else if (c.ix >= 7 && c.iy <= 67 && c.iz <= -15) {
        back.set(c.ix - bPiv[0], c.iy - bPiv[1], c.iz - bPiv[2], c.cell.color, c.cell.finish);
      } else {
        kept.set(c.ix, c.iy, c.iz, c.cell.color, c.cell.finish);
      }
    }
    if (front.size > 0 && back.size > 0 && kept.size > 0) {
      front.set(0, 0, 0, 0x5c361d, 'scale');
      back.set(0, 0, 0, 0x5c361d, 'scale');
      pruneToLargestConnectedComponent(front);
      pruneToLargestConnectedComponent(back);
      pruneToLargestConnectedComponent(kept);
      workingTorso = kept;
      yokeFrontRaw = { grid: front, worldPivot: fPiv };
      yokeBackRaw = { grid: back, worldPivot: bPiv };
    }
  } else if (id === 'engkanto') {
    const pivUpper: [number, number, number] = [0, 63, -7];
    const pivLower: [number, number, number] = [0, 45, -10];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => c.iy >= 24 && c.iy <= 63 && c.iz <= -7 && c.cell.color === 0x163328
    );
    if (extracted.size > 20 && kept.size > 20) {
      const upper = new VoxelSculptGrid();
      const lower = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        if (c.iy >= 45) {
          upper.set(c.ix - pivUpper[0], c.iy - pivUpper[1], c.iz - pivUpper[2], c.cell.color, c.cell.finish);
        } else {
          lower.set(c.ix - pivLower[0], c.iy - pivLower[1], c.iz - pivLower[2], c.cell.color, c.cell.finish);
        }
      }
      // Collar anchor overlap so upper cape tucks behind collar & lower hem tucks smoothly under upper cape
      upper.fillBox(-5, 0, 0, 5, 1, 1, 0x163328, 'scale');
      lower.fillBox(-6, 0, 0, 6, 1, 1, 0x163328, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(upper);
      pruneToLargestConnectedComponent(lower);
      if (upper.size > 0 && lower.size > 0) {
        workingTorso = kept;
        chestClothUpperRaw = { grid: upper, worldPivot: pivUpper, preset: 'flowingCloth' };
        chestClothLowerRaw = { grid: lower, worldPivot: pivLower, preset: 'lightPlume' };
      }
    }
  } else if (id === 'aswang') {
    const pivUpper: [number, number, number] = [0, 57, -6];
    const pivLower: [number, number, number] = [0, 42, -8];
    const isCloakColor = (col: number) => col === 0x1a121a || col === 0x140f17 || col === 0x7d1424;
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => c.iy >= 24 && c.iy <= 57 && c.iz <= -6 && isCloakColor(c.cell.color)
    );
    if (extracted.size > 20 && kept.size > 20) {
      const upper = new VoxelSculptGrid();
      const lower = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        if (c.iy >= 43) {
          upper.set(c.ix - pivUpper[0], c.iy - pivUpper[1], c.iz - pivUpper[2], c.cell.color, c.cell.finish);
        } else {
          lower.set(c.ix - pivLower[0], c.iy - pivLower[1], c.iz - pivLower[2], c.cell.color, c.cell.finish);
        }
      }
      upper.fillBox(-7, 0, -1, 7, 1, 0, 0x140f17, 'scale');
      lower.fillBox(-6, 0, -1, 6, 1, 0, 0x140f17, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(upper);
      pruneToLargestConnectedComponent(lower);
      if (upper.size > 0 && lower.size > 0) {
        workingTorso = kept;
        chestClothUpperRaw = { grid: upper, worldPivot: pivUpper, preset: 'flowingCloth' };
        chestClothLowerRaw = { grid: lower, worldPivot: pivLower, preset: 'lightPlume' };
      }
    }
  } else if (id === 'diwata') {
    const piv: [number, number, number] = [0, 42, -4];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => c.iy <= 42 && c.iz <= -4 && c.cell.color === 0x1b8f5a
    );
    if (extracted.size > 8 && kept.size > 20) {
      const cloth = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        cloth.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      // Small waist tie bar linking left and right emerald sash ribbons
      cloth.fillBox(-2, 0, 0, 2, 0, 0, 0x1b8f5a, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(cloth);
      workingTorso = kept;
      chestClothUpperRaw = { grid: cloth, worldPivot: piv, preset: 'flowingCloth' };
    }
  }

  // Waist / hip sashes, aprons & bahag flaps (mounted on pelvis hipPivot)
  if (id === 'arnisador') {
    const piv: [number, number, number] = [0, 40, 5];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => c.iy >= 33 && c.iy <= 40 && c.iz >= 5 && c.cell.color === 0x992424
    );
    if (extracted.size > 4 && kept.size > 20) {
      const sash = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        sash.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      sash.fillBox(-2, 0, 0, 2, 0, 0, 0x992424, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(sash);
      workingTorso = kept;
      pelvisClothRaw = { grid: sash, worldPivot: piv, preset: 'flowingCloth' };
    }
  } else if (id === 'manggugubat') {
    const piv: [number, number, number] = [0, 35, 5];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) =>
        Math.abs(c.ix) <= 1 &&
        c.iy >= 28 &&
        c.iy <= 35 &&
        c.iz >= 5 &&
        (c.cell.color === 0x8f221b || c.cell.color === 0xdca84a)
    );
    if (extracted.size > 4 && kept.size > 20) {
      const flap = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        flap.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      flap.fillBox(-1, 0, 0, 1, 0, 1, 0x8f221b, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(flap);
      workingTorso = kept;
      pelvisClothRaw = { grid: flap, worldPivot: piv, preset: 'flowingCloth' };
    }
  } else if (id === 'sarangay') {
    const piv: [number, number, number] = [0, 35, 8];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) =>
        Math.abs(c.ix) <= 4 &&
        c.iy >= 28 &&
        c.iy <= 35 &&
        c.iz >= 8 &&
        (c.cell.color === 0x454a54 || c.cell.color === 0xdca84a)
    );
    if (extracted.size > 6 && kept.size > 20) {
      const apron = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        apron.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      apron.fillBox(-3, 0, -1, 3, 0, 1, 0x454a54, 'brass');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(apron);
      workingTorso = kept;
      pelvisClothRaw = { grid: apron, worldPivot: piv, preset: 'mediumLeather' };
    }
  } else if (id === 'panday') {
    const piv: [number, number, number] = [0, 35, 5];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => Math.abs(c.ix) <= 1 && c.iy >= 32 && c.iy <= 34 && c.iz >= 5 && c.cell.color === 0x381f10
    );
    if (extracted.size > 2 && kept.size > 20) {
      const tab = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        tab.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      tab.fillBox(-1, 0, 0, 1, 0, 1, 0x381f10, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(tab);
      workingTorso = kept;
      pelvisClothRaw = { grid: tab, worldPivot: piv, preset: 'mediumLeather' };
    }
  } else if (id === 'mangkukulam') {
    const piv: [number, number, number] = [0, 39, 4];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) => c.iy >= 34 && c.iy <= 39 && c.iz >= 4 && c.cell.color === 0xe8dec8
    );
    if (extracted.size > 2 && kept.size > 20) {
      const charms = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        charms.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      charms.fillBox(-4, 0, 0, 4, 0, 1, 0x8c1e2a, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(charms);
      workingTorso = kept;
      pelvisClothRaw = { grid: charms, worldPivot: piv, preset: 'lightPlume' };
    }
  } else if (id === 'magsasaka') {
    const piv: [number, number, number] = [-9, 42, 0];
    const { kept, extracted } = cloneGridWithFilter(
      workingTorso,
      (c) =>
        c.ix <= -9 &&
        c.iy >= 38 &&
        c.iy <= 42 &&
        c.iz >= -2 &&
        c.iz <= 3 &&
        (c.cell.color === 0xb58d4e || c.cell.color === 0x8a642e || c.cell.color === 0xdca84a)
    );
    if (extracted.size > 3 && kept.size > 20) {
      const pouch = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        pouch.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      pouch.fillBox(0, 0, -1, 1, 0, 1, 0x8a642e, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(pouch);
      workingTorso = kept;
      pelvisClothRaw = { grid: pouch, worldPivot: piv, preset: 'mediumLeather' };
    }
  }

  void spec;
  return {
    torso: workingTorso,
    chestClothUpperRaw,
    chestClothLowerRaw,
    pelvisClothRaw,
    yokeFrontRaw,
    yokeBackRaw,
  };
}

function splitHeadAccessory(
  id: ArticulatedUnitId,
  head: VoxelSculptGrid
): {
  headTrimmed: VoxelSculptGrid | null;
  headAccessory: VoxelSculptGrid | null;
  headAccessoryPivotVoxels: [number, number, number] | null;
  headAccessoryPreset: SecondarySpringPresetId | null;
} {
  if (id === 'manggugubat') {
    const piv: [number, number, number] = [0, 20, 0];
    const { kept, extracted } = cloneGridWithFilter(
      head,
      (c) =>
        c.iy >= 20 &&
        c.iz <= 3 &&
        (c.cell.color === 0xc9352b || c.cell.color === 0xebc254)
    );
    if (extracted.size > 3 && kept.size > 20) {
      const plume = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        plume.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      plume.set(0, 0, 0, 0xc9352b, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(plume);
      return {
        headTrimmed: kept,
        headAccessory: plume,
        headAccessoryPivotVoxels: piv,
        headAccessoryPreset: 'lightPlume',
      };
    }
  } else if (id === 'arnisador' || id === 'albularyo') {
    const piv: [number, number, number] = [2, 15, -8];
    const clothColor = id === 'arnisador' ? 0x731818 : 0x573a25;
    const { kept, extracted } = cloneGridWithFilter(
      head,
      (c) => c.iy <= 14 && c.iz <= -8 && c.ix >= 1 && c.cell.color === clothColor
    );
    if (extracted.size > 2 && kept.size > 20) {
      const ribbon = new VoxelSculptGrid();
      for (const c of collectCells(extracted)) {
        ribbon.set(c.ix - piv[0], c.iy - piv[1], c.iz - piv[2], c.cell.color, c.cell.finish);
      }
      ribbon.set(0, 0, 0, clothColor, 'scale');
      pruneToLargestConnectedComponent(kept);
      pruneToLargestConnectedComponent(ribbon);
      return {
        headTrimmed: kept,
        headAccessory: ribbon,
        headAccessoryPivotVoxels: piv,
        headAccessoryPreset: 'lightPlume',
      };
    }
  }
  return {
    headTrimmed: null,
    headAccessory: null,
    headAccessoryPivotVoxels: null,
    headAccessoryPreset: null,
  };
}

/**
 * Decomposes an articulated character's sculpted torso, neck, arms, hands, legs, and feet
 * into multi-bone segments with sculpted rounded overlapping voxel joint caps plus
 * secondary spring-rigged cloth, capes, sashes, plumes, and suspended handheld props.
 */
export function buildSegmentedArticulatedGrids(
  id: ArticulatedUnitId,
  blueprint: UnitBlueprint
): MakerSegmentedGrids | null {
  const sc = blueprint.sculpted;
  if (!sc) {
    return null;
  }

  const spec = ARTICULATED_JOINT_SPECS[id];
  const capScale = spec.capRadiusScale ?? 0.85;
  const hipY = spec.hipY ?? blueprint.legHipY;

  const torsoAttachSplit = splitSecondaryTorsoAttachments(id, sc.torso, spec);
  const waistSplit = splitTorsoWithRoundedWaistCap(torsoAttachSplit.torso, spec, hipY);
  const neckSplit = splitChestAndNeck(waistSplit.chest, waistSplit.waistPivotVoxels, blueprint, spec);

  const [, waistY, waistZ] = waistSplit.waistPivotVoxels;
  const chestClothUpper = torsoAttachSplit.chestClothUpperRaw?.grid ?? null;
  const chestClothUpperPivotVoxels: [number, number, number] | null = torsoAttachSplit.chestClothUpperRaw
    ? [
        torsoAttachSplit.chestClothUpperRaw.worldPivot[0],
        torsoAttachSplit.chestClothUpperRaw.worldPivot[1] - waistY,
        torsoAttachSplit.chestClothUpperRaw.worldPivot[2] - waistZ,
      ]
    : null;
  const chestClothLower = torsoAttachSplit.chestClothLowerRaw?.grid ?? null;
  const chestClothLowerPivotVoxels: [number, number, number] | null =
    torsoAttachSplit.chestClothLowerRaw && torsoAttachSplit.chestClothUpperRaw
      ? [
          torsoAttachSplit.chestClothLowerRaw.worldPivot[0] -
            torsoAttachSplit.chestClothUpperRaw.worldPivot[0],
          torsoAttachSplit.chestClothLowerRaw.worldPivot[1] -
            torsoAttachSplit.chestClothUpperRaw.worldPivot[1],
          torsoAttachSplit.chestClothLowerRaw.worldPivot[2] -
            torsoAttachSplit.chestClothUpperRaw.worldPivot[2],
        ]
      : null;

  const pelvisCloth = torsoAttachSplit.pelvisClothRaw?.grid ?? null;
  const pelvisClothPivotVoxels: [number, number, number] | null = torsoAttachSplit.pelvisClothRaw
    ? [
        torsoAttachSplit.pelvisClothRaw.worldPivot[0],
        torsoAttachSplit.pelvisClothRaw.worldPivot[1] - hipY,
        torsoAttachSplit.pelvisClothRaw.worldPivot[2],
      ]
    : null;

  const yokeFrontProp = torsoAttachSplit.yokeFrontRaw?.grid ?? null;
  const yokeFrontPivotVoxels: [number, number, number] | null = torsoAttachSplit.yokeFrontRaw
    ? [
        torsoAttachSplit.yokeFrontRaw.worldPivot[0],
        torsoAttachSplit.yokeFrontRaw.worldPivot[1] - waistY,
        torsoAttachSplit.yokeFrontRaw.worldPivot[2] - waistZ,
      ]
    : null;
  const yokeBackProp = torsoAttachSplit.yokeBackRaw?.grid ?? null;
  const yokeBackPivotVoxels: [number, number, number] | null = torsoAttachSplit.yokeBackRaw
    ? [
        torsoAttachSplit.yokeBackRaw.worldPivot[0],
        torsoAttachSplit.yokeBackRaw.worldPivot[1] - waistY,
        torsoAttachSplit.yokeBackRaw.worldPivot[2] - waistZ,
      ]
    : null;

  const headSplit = splitHeadAccessory(id, sc.head);

  const leftArmSplit = sc.leftArm
    ? splitLimbWithRoundedJointCap(sc.leftArm, spec.leftElbowY, capScale, {
        propMinZ: spec.leftForearmPropMinZ,
        propColors: spec.leftForearmPropColors,
      })
    : null;
  const leftWristSplit = splitForearmAndHand(
    leftArmSplit ? leftArmSplit.lower : null,
    spec.leftWristAxis,
    spec.leftWristCut,
    capScale,
    {
      propMinZ: spec.leftHandPropMinZ,
      propMinAbsZ: spec.leftHandPropMinAbsZ,
      propMinX: spec.leftHandPropMinX,
      propColors: spec.leftHandPropColors,
    }
  );

  const rightArmSplit = sc.rightArm
    ? splitLimbWithRoundedJointCap(sc.rightArm, spec.rightElbowY, capScale, {
        propMinZ: spec.rightForearmPropMinZ,
        propColors: spec.rightForearmPropColors,
      })
    : null;
  const rightWristSplit = splitForearmAndHand(
    rightArmSplit ? rightArmSplit.lower : null,
    spec.rightWristAxis,
    spec.rightWristCut,
    capScale,
    {
      propMinZ: spec.rightHandPropMinZ,
      propMinAbsZ: spec.rightHandPropMinAbsZ,
      propMaxX: spec.rightHandPropMaxX,
      propColors: spec.rightHandPropColors,
    }
  );

  const leftLegSplit = sc.leftLeg
    ? splitLimbWithRoundedJointCap(sc.leftLeg, spec.leftKneeY, capScale)
    : null;
  const leftAnkleSplit =
    leftLegSplit && spec.leftAnkleY !== undefined
      ? splitLimbWithRoundedJointCap(leftLegSplit.lower, spec.leftAnkleY, capScale)
      : null;

  const rightLegSplit = sc.rightLeg
    ? splitLimbWithRoundedJointCap(sc.rightLeg, spec.rightKneeY, capScale)
    : null;
  const rightAnkleSplit =
    rightLegSplit && spec.rightAnkleY !== undefined
      ? splitLimbWithRoundedJointCap(rightLegSplit.lower, spec.rightAnkleY, capScale)
      : null;

  let finalLeftHand = leftWristSplit.hand;
  let leftHangingProp: VoxelSculptGrid | null = null;
  let leftHangingPivotVoxels: [number, number, number] | null = null;
  let leftHangingPreset: SecondarySpringPresetId | null = null;
  let leftHangingGravityWeight = 1.0;

  if (id === 'duwende') {
    const duwendeLanternSplit = splitDuwendeHangingLantern(
      finalLeftHand,
      leftArmSplit ? leftArmSplit.pivotVoxels : null,
      leftWristSplit.wristPivotVoxels
    );
    finalLeftHand = duwendeLanternSplit.hand;
    leftHangingProp = duwendeLanternSplit.lantern;
    leftHangingPivotVoxels = duwendeLanternSplit.pivotVoxels;
    leftHangingPreset = 'heavyPendulum';
    leftHangingGravityWeight = 0.92;
  } else if (id === 'abogado') {
    const bagSplit = splitHangingArmPropBelowGrip(
      finalLeftHand,
      leftArmSplit ? leftArmSplit.pivotVoxels : null,
      leftWristSplit.wristPivotVoxels,
      {
        pivotArmPos: [1, -23, 3],
        cutArmY: -24,
        bridgeColor: 0xdca84a,
        bridgeFinish: 'brass',
        bridgeSpanX: [0, 2],
        bridgeSpanZ: [-4, 4],
      }
    );
    finalLeftHand = bagSplit.hand;
    leftHangingProp = bagSplit.prop;
    leftHangingPivotVoxels = bagSplit.pivotVoxels;
    leftHangingPreset = 'heavyPendulum';
    leftHangingGravityWeight = 0.88;
  } else if (id === 'mangingisda') {
    const bucketSplit = splitHangingArmPropBelowGrip(
      finalLeftHand,
      leftArmSplit ? leftArmSplit.pivotVoxels : null,
      leftWristSplit.wristPivotVoxels,
      {
        pivotArmPos: [2, -24, 3],
        cutArmY: -24,
        bridgeColor: 0x7a5724,
        bridgeFinish: 'scale',
        bridgeSpanX: [0, 0],
        bridgeSpanZ: [-2, 2],
        includeExtra: (_ax, ay, az) => ay === -23 && az >= 5,
      }
    );
    finalLeftHand = bucketSplit.hand;
    leftHangingProp = bucketSplit.prop;
    leftHangingPivotVoxels = bucketSplit.pivotVoxels;
    leftHangingPreset = 'heavyPendulum';
    leftHangingGravityWeight = 0.92;
  }

  let finalRightHand = rightWristSplit.hand;
  let rightRodTip: VoxelSculptGrid | null = null;
  let rightRodTipPivotVoxels: [number, number, number] | null = null;
  let rightHangingProp: VoxelSculptGrid | null = null;
  let rightHangingPropPivotVoxels: [number, number, number] | null = null;
  let rightHangingPreset: SecondarySpringPresetId | null = null;
  let rightHangingGravityWeight = 1.0;

  if (id === 'mangingisda') {
    const fishingRigSplit = splitMangingisdaFishingRig(
      finalRightHand,
      rightArmSplit ? rightArmSplit.pivotVoxels : null,
      rightWristSplit.wristPivotVoxels
    );
    finalRightHand = fishingRigSplit.hand;
    rightRodTip = fishingRigSplit.rodTip;
    rightRodTipPivotVoxels = fishingRigSplit.rodTipPivotVoxels;
    rightHangingProp = fishingRigSplit.hangingProp;
    rightHangingPropPivotVoxels = fishingRigSplit.hangingPropPivotVoxels;
    rightHangingPreset = 'lightPlume';
    rightHangingGravityWeight = 0.94;
  } else if (id === 'tindera') {
    const basketSplit = splitHangingArmPropBelowGrip(
      finalRightHand,
      rightArmSplit ? rightArmSplit.pivotVoxels : null,
      rightWristSplit.wristPivotVoxels,
      {
        pivotArmPos: [-2, -24, 3],
        cutArmY: -24,
        bridgeColor: 0x8f662e,
        bridgeFinish: 'scale',
        bridgeSpanX: [0, 0],
        bridgeSpanZ: [-2, 2],
      }
    );
    finalRightHand = basketSplit.hand;
    rightHangingProp = basketSplit.prop;
    rightHangingPropPivotVoxels = basketSplit.pivotVoxels;
    rightHangingPreset = 'heavyPendulum';
    rightHangingGravityWeight = 0.9;
  } else if (id === 'maglalako') {
    const bellSplit = splitMaglalakoHandbell(
      finalRightHand,
      rightArmSplit ? rightArmSplit.pivotVoxels : null,
      rightWristSplit.wristPivotVoxels
    );
    finalRightHand = bellSplit.hand;
    rightHangingProp = bellSplit.bell;
    rightHangingPropPivotVoxels = bellSplit.pivotVoxels;
    rightHangingPreset = 'lightPlume';
    rightHangingGravityWeight = 0.22;
  }

  return {
    hipY,
    pelvis: waistSplit.pelvis,
    chest: neckSplit.chest,
    neck: neckSplit.neck,
    waistPivotVoxels: waistSplit.waistPivotVoxels,
    neckPivotVoxels: neckSplit.neckPivotVoxels,
    leftUpperArm: leftArmSplit ? leftArmSplit.upper : null,
    leftForearm: leftWristSplit.forearm,
    leftHand: finalLeftHand,
    leftElbowPivotVoxels: leftArmSplit ? leftArmSplit.pivotVoxels : null,
    leftWristPivotVoxels: leftWristSplit.wristPivotVoxels,
    rightUpperArm: rightArmSplit ? rightArmSplit.upper : null,
    rightForearm: rightWristSplit.forearm,
    rightHand: finalRightHand,
    rightElbowPivotVoxels: rightArmSplit ? rightArmSplit.pivotVoxels : null,
    rightWristPivotVoxels: rightWristSplit.wristPivotVoxels,
    leftThigh: leftLegSplit ? leftLegSplit.upper : null,
    leftShin: leftAnkleSplit ? leftAnkleSplit.upper : leftLegSplit ? leftLegSplit.lower : null,
    leftFoot: leftAnkleSplit ? leftAnkleSplit.lower : null,
    leftKneePivotVoxels: leftLegSplit ? leftLegSplit.pivotVoxels : null,
    leftAnklePivotVoxels: leftAnkleSplit ? leftAnkleSplit.pivotVoxels : null,
    rightThigh: rightLegSplit ? rightLegSplit.upper : null,
    rightShin: rightAnkleSplit ? rightAnkleSplit.upper : rightLegSplit ? rightLegSplit.lower : null,
    rightFoot: rightAnkleSplit ? rightAnkleSplit.lower : null,
    rightKneePivotVoxels: rightLegSplit ? rightLegSplit.pivotVoxels : null,
    rightAnklePivotVoxels: rightAnkleSplit ? rightAnkleSplit.pivotVoxels : null,
    leftHangingLantern: leftHangingProp,
    leftLanternPivotVoxels: leftHangingPivotVoxels,
    leftHangingPreset,
    leftHangingGravityWeight,
    rightRodTip,
    rightRodTipPivotVoxels,
    rightHangingProp,
    rightHangingPropPivotVoxels,
    rightHangingPreset,
    rightHangingGravityWeight,
    yokeFrontProp,
    yokeFrontPivotVoxels,
    yokeBackProp,
    yokeBackPivotVoxels,
    chestClothUpper,
    chestClothUpperPivotVoxels,
    chestClothUpperPreset: torsoAttachSplit.chestClothUpperRaw?.preset ?? null,
    chestClothLower,
    chestClothLowerPivotVoxels,
    chestClothLowerPreset: torsoAttachSplit.chestClothLowerRaw?.preset ?? null,
    pelvisCloth,
    pelvisClothPivotVoxels,
    pelvisClothPreset: torsoAttachSplit.pelvisClothRaw?.preset ?? null,
    headTrimmed: headSplit.headTrimmed,
    headAccessory: headSplit.headAccessory,
    headAccessoryPivotVoxels: headSplit.headAccessoryPivotVoxels,
    headAccessoryPreset: headSplit.headAccessoryPreset,
  };
}

export function buildSegmentedMakerGrids(
  id: MakerUnitId,
  blueprint: UnitBlueprint
): MakerSegmentedGrids | null {
  return buildSegmentedArticulatedGrids(id, blueprint);
}
