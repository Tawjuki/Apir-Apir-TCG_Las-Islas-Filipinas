import type {
  CreateUnitModelOptions,
  UnitClassId,
  UnitClassInfo,
  UnitDefinition,
  UnitId,
  UnitModelEntry,
  UnitVisual,
} from './types';
import {
  CLASS_TRIM_HEX,
  SYSTEMA_TRIM_HEX,
  buildArticulatedUnitVisual,
  getSharedSystemaUnitShowcaseMaterials,
  getSharedUnitShowcaseMaterials,
} from './voxelRig';
import { MAKER_UNITS } from './makers';
import { FRONTIER_UNITS } from './frontiers';
import { WEAVER_UNITS } from './weavers';
import { FABLE_UNITS } from './fables';

export { SYSTEMA_TRIM_HEX, getSharedUnitShowcaseMaterials, getSharedSystemaUnitShowcaseMaterials };
export {
  UNIT_ATTACK_PATTERNS,
  getUnitAttackPattern,
  type AttackPatternDescriptor,
  type AttackStyle,
  type AttackVfxKind,
  type ProjectileKind,
  type ProjectileSpec,
} from './attackPatterns';
export {
  ARTICULATED_ANIM_CONFIGS,
  FABLE_ANIM_CONFIGS,
  FRONTIER_ANIM_CONFIGS,
  MAKER_ANIM_CONFIGS,
  WEAVER_ANIM_CONFIGS,
  createEmptyUnitPose,
  evaluateArticulatedPose,
  evaluateFablePose,
  evaluateFrontierPose,
  evaluateMakerPose,
  evaluateWeaverPose,
  isArticulatedUnitId,
  isFableUnitId,
  isFrontierUnitId,
  isMakerUnitId,
  isWeaverUnitId,
  supportsFullCombatAnimations,
  type ArticulatedAnimConfig,
  type ArticulatedAnimUnitId,
  type EulerPose,
  type EvaluateArticulatedParams,
  type EvaluateFableParams,
  type EvaluateFrontierParams,
  type EvaluateMakerParams,
  type EvaluateWeaverParams,
  type MakerAnimConfig,
  type UnitPoseOutput,
} from './animations';
export {
  ARTICULATED_JOINT_SPECS,
  FABLE_JOINT_SPECS,
  FRONTIER_JOINT_SPECS,
  MAKER_JOINT_SPECS,
  WEAVER_JOINT_SPECS,
  buildSegmentedArticulatedGrids,
  buildSegmentedMakerGrids,
  pruneToLargestConnectedComponent,
  type ArticulatedJointSpec,
  type ArticulatedUnitId,
  type MakerJointSpec,
  type MakerSegmentedGrids,
} from './jointRig';

export type {
  BodyArchetype,
  BodyBuild,
  CreateUnitModelOptions,
  FableUnitId,
  FrontierUnitId,
  MakerUnitId,
  RigArchetype,
  UnitAnimationState,
  UnitBlueprint,
  UnitClassId,
  UnitClassInfo,
  UnitDefinition,
  UnitFaction,
  UnitId,
  UnitLodLevel,
  UnitModelEntry,
  UnitVisual,
  UnitVoxelBox,
  UnitVoxelFinish,
  WeaverUnitId,
} from './types';

export const UNIT_CLASSES: Record<UnitClassId, UnitClassInfo> = {
  makers: {
    id: 'makers',
    name: 'Makers',
    roleSummary: 'Construction, crafting, and resource production.',
    trimColorHex: CLASS_TRIM_HEX.makers,
  },
  frontiers: {
    id: 'frontiers',
    name: 'Frontiers',
    roleSummary: 'Attack, defense, and frontline combat.',
    trimColorHex: CLASS_TRIM_HEX.frontiers,
  },
  weavers: {
    id: 'weavers',
    name: 'Weavers',
    roleSummary: 'Healing, buffs, debuffs, and battlefield support.',
    trimColorHex: CLASS_TRIM_HEX.weavers,
  },
  fables: {
    id: 'fables',
    name: 'Fables',
    roleSummary: 'Unique mechanics, special abilities, and unconventional strategies.',
    trimColorHex: CLASS_TRIM_HEX.fables,
  },
};

export const ALL_UNIT_ENTRIES: readonly UnitModelEntry[] = [
  ...MAKER_UNITS,
  ...FRONTIER_UNITS,
  ...WEAVER_UNITS,
  ...FABLE_UNITS,
];

const ENTRY_BY_ID: ReadonlyMap<UnitId, UnitModelEntry> = new Map(
  ALL_UNIT_ENTRIES.map((entry) => [entry.definition.id, entry])
);

export const UNIT_DEFINITIONS: readonly UnitDefinition[] = ALL_UNIT_ENTRIES.map(
  (entry) => entry.definition
);

export const ALL_UNIT_IDS: readonly UnitId[] = UNIT_DEFINITIONS.map((def) => def.id);

export function getUnitDefinition(unitId: UnitId): UnitDefinition {
  const entry = ENTRY_BY_ID.get(unitId);
  if (!entry) {
    throw new Error(`Unknown unit ID: ${String(unitId)}`);
  }
  return entry.definition;
}

export function getUnitsByClass(unitClass: UnitClassId): readonly UnitDefinition[] {
  return UNIT_DEFINITIONS.filter((def) => def.unitClass === unitClass);
}

export function createUnitModel(
  unitId: UnitId,
  options: CreateUnitModelOptions = {}
): UnitVisual {
  const entry = ENTRY_BY_ID.get(unitId);
  if (!entry) {
    throw new Error(`Unknown unit ID: ${String(unitId)}`);
  }
  return buildArticulatedUnitVisual(entry.definition, entry.blueprint, options);
}
