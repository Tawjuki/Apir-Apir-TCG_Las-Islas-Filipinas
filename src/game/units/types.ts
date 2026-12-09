import type * as THREE from 'three';
import type { VoxelSculptGrid } from '../mythics/voxelGrid';

export type UnitClassId = 'makers' | 'frontiers' | 'weavers' | 'fables';

export type MakerUnitId =
  | 'magsasaka'
  | 'panday'
  | 'mangingisda'
  | 'tindera'
  | 'maglalako'
  | 'mason'
  | 'karpintero'
  | 'duwende'
  | 'nuno_sa_punso'
  | 'sarangay';

export type FrontierUnitId =
  | 'pulis'
  | 'sundalo'
  | 'arnisador'
  | 'bumbero'
  | 'tanod'
  | 'manggugubat'
  | 'tikbalang'
  | 'kapre'
  | 'bungisngis'
  | 'siyokoy';

export type WeaverUnitId =
  | 'doktor'
  | 'guro'
  | 'abogado'
  | 'albularyo'
  | 'pari'
  | 'mangkukulam'
  | 'mambabarang'
  | 'diwata'
  | 'engkanto'
  | 'tamawo';

export type FableUnitId =
  | 'tsuper'
  | 'musikero'
  | 'tiyanak'
  | 'sigbin'
  | 'santelmo'
  | 'tigmamanukan'
  | 'manananggal'
  | 'aswang'
  | 'berberoka'
  | 'batibat';

export type UnitId = MakerUnitId | FrontierUnitId | WeaverUnitId | FableUnitId;

export type RigArchetype = 'biped' | 'brute' | 'beast' | 'hover';

export type BodyArchetype =
  | 'vanguard'
  | 'agile'
  | 'civic'
  | 'sage'
  | 'sprite'
  | 'beast'
  | 'colossus'
  | 'hover';

export type BodyBuild =
  | 'skinny'
  | 'slender'
  | 'athletic'
  | 'muscular'
  | 'chubby'
  | 'stocky'
  | 'beast'
  | 'colossus';

export type UnitVoxelFinish = 'matte' | 'brass' | 'steel' | 'emissive';

export interface UnitVoxelBox {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  finish?: UnitVoxelFinish;
}

export interface UnitClassInfo {
  id: UnitClassId;
  name: string;
  roleSummary: string;
  trimColorHex: number;
}

export interface UnitDefinition {
  id: UnitId;
  name: string;
  subtitle: string;
  unitClass: UnitClassId;
  rigArchetype: RigArchetype;
  bodyArchetype: BodyArchetype;
  bodyBuild: BodyBuild;
  voxelScale: number;
  targetHeight: number;
}

export interface UnitSculptedParts {
  torso: VoxelSculptGrid;
  torsoProp?: VoxelSculptGrid;
  head: VoxelSculptGrid;
  eyesOpen: VoxelSculptGrid;
  eyesClosed: VoxelSculptGrid;
  leftArm?: VoxelSculptGrid;
  rightArm?: VoxelSculptGrid;
  leftLeg?: VoxelSculptGrid;
  rightLeg?: VoxelSculptGrid;
  leftWing?: VoxelSculptGrid;
  rightWing?: VoxelSculptGrid;
  tail?: VoxelSculptGrid;
  aura?: VoxelSculptGrid;
}

export type UnitAnimatedPropKind =
  | 'fireball'
  | 'spiritOrb'
  | 'lanternFlame'
  | 'crystalMotes'
  | 'smokePlume'
  | 'hexSparks'
  | 'waterSparkles'
  | 'earthRunes'
  | 'swarmBeetles'
  | 'healingWisps'
  | 'forestLeaves';

export interface UnitAnimatedPropSpec {
  attach: 'leftHand' | 'rightHand' | 'head' | 'torso';
  kind: UnitAnimatedPropKind;
  localVoxels: readonly [number, number, number];
  scale?: number;
  primaryColor?: number;
  secondaryColor?: number;
  accentColor?: number;
}

export interface UnitBlueprint {
  voxelScale: number;
  legHipY: number;
  legX: number;
  shoulderX: number;
  shoulderY: number;
  headY: number;
  headZ?: number;
  emissiveColor?: number;
  emissiveIntensity?: number;
  hoverBaseY?: number;
  shadowRadius?: number;
  strideSpeed?: number;
  bodyTiltX?: number;
  torso: UnitVoxelBox[];
  head: UnitVoxelBox[];
  eyesOpen: UnitVoxelBox[];
  eyesClosed: UnitVoxelBox[];
  leftArm: UnitVoxelBox[];
  rightArm: UnitVoxelBox[];
  leftLeg?: UnitVoxelBox[];
  rightLeg?: UnitVoxelBox[];
  leftWing?: UnitVoxelBox[];
  rightWing?: UnitVoxelBox[];
  wingPos?: [number, number, number];
  tail?: UnitVoxelBox[];
  tailPos?: [number, number, number];
  aura?: UnitVoxelBox[];
  auraPos?: [number, number, number];
  leftArmBaseRot?: [number, number, number];
  rightArmBaseRot?: [number, number, number];
  armSwingScale?: number;
  walkLegAmp?: number;
  rightArmStrumAmp?: number;
  torsoProp?: {
    pos: [number, number, number];
    rot: [number, number, number];
    boxes: UnitVoxelBox[];
  };
  animatedProps?: UnitAnimatedPropSpec[];
  sculpted?: UnitSculptedParts;
}

export interface UnitModelEntry {
  definition: UnitDefinition;
  blueprint: UnitBlueprint;
}

export type UnitFaction = 'allies' | 'systema';

export interface CreateUnitModelOptions {
  position?: { x: number; y: number; z: number };
  heading?: number;
  castShadow?: boolean;
  maxAnisotropy?: number;
  faction?: UnitFaction;
}

export type UnitAnimationState = 'idle' | 'walk' | 'attack' | 'defeat';

export type UnitLodLevel = 'high' | 'medium' | 'low' | 'culled';

export interface UnitVisual {
  id: UnitId;
  name: string;
  subtitle: string;
  unitClass: UnitClassId;
  faction: UnitFaction;
  rigArchetype: RigArchetype;
  heightWorldUnits: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  getPosition: (out: THREE.Vector3) => THREE.Vector3;
  getHeading: () => number;
  getAnimationState: () => UnitAnimationState;
  setAnimationState: (state: UnitAnimationState, restart?: boolean) => void;
  setForceEyesClosed: (closed: boolean) => void;
  setDetailLevel?: (level: UnitLodLevel) => void;
  setCastShadow?: (cast: boolean) => void;
  resetForPool?: (options?: CreateUnitModelOptions) => void;
  update: (
    dt: number,
    elapsed: number,
    isMovingOrState?: boolean | UnitAnimationState
  ) => void;
  dispose: () => void;
}
