import {
  beginBuildingConstruction,
  clearBuildingSlot,
  completeBuildingInSlot,
  createBattleLanes,
  createEastMultiplayerLanes,
  destroyBuildingInSlot,
  getLaneAtPosition,
  reserveBuildingSlot,
  type BattleLane,
  type LaneBuildingSlot,
  type LaneIndex,
} from './lanes';
import {
  getUnitDefinition,
  type ProjectileKind,
  type UnitAnimationState,
  type UnitClassId,
  type UnitFaction,
  type UnitId,
} from './units';
import {
  getPlayableAttackPattern,
  getPlayableUnitMeta,
  isMythicHeroId,
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
  type PlayableCardClassKey,
  type PlayableUnitId,
} from './mythicHeroes';
import { getUnitTacticalProfile } from './unitTacticalCodex';
import { BUILDING_DEFINITIONS, type BuildingId } from './voxelBuildings';
import {
  BRIDGE_HALF_SPAN_X,
  BRIDGE_HALF_WIDTH_Z,
  BRIDGE_LANE_CENTERS_Z,
  DEPLOYMENT_GROUND_Y,
  PLAYER_DEPLOYMENT_ZONE,
  PLAYER_ISLAND_COUNT,
  WEST_ISLAND_THEMES,
  getRiverCenterX,
  isIslandTile,
  type IslandSlotIndex,
} from './voxelWorld';
import {
  computeBuffModifiers,
  createDefaultBuffModifiers,
  getRoguelikeBuffDefinition,
  rollEnemyRoguelikeBuff,
  type ComputedBuffModifiers,
  type RoguelikeBuffDefinition,
  type RoguelikeBuffId,
} from './roguelikeBuffs';
import {
  activateMythicActiveSkill,
  applyDamageToUnit,
  applyHealingToUnit,
  createEmptyBattlefieldEffects,
  createInitialUnitCombatState,
  getBattleTerrainAt,
  getEffectiveAttackCadence,
  getEffectiveAttackDamageMultiplier,
  getEffectiveAttackRange,
  getEffectiveMoveSpeed,
  handleMythicBasicAttackHit,
  isFlyingUnit,
  isNoncombatantMaker,
  isPathBlockedByObstacle,
  isUnitDetectedByEnemyFaction,
  isUnitIncapacitated,
  resetCombatStateForNewRound,
  selectTargetWithSkillPriorities,
  spawnDenStartGuardsIfNeeded,
  stepBattlefieldSkillsAndStatuses,
  UNIT_SKILL_SPECS,
  type BattlefieldEffectsState,
  type BattleObstacle,
  type BattleTerrainType,
  type MythicSkillActivationResult,
  type MythicSkillTargetOptions,
  type SkillBattleContext,
  type UnitCombatState,
} from './skills';

import {
  PHYSICAL_CARD_COUNT,
  parsePhysicalCardCode,
  formatPhysicalCardCode,
} from './cardNumberFormat';
import type { DeckCardCategory, PhygitalCardPoolEntry } from './deck';
import type { PlayMode } from './types';
import {
  checkUnitEquipmentCompatibility,
  getEquipmentDefinition,
  isEquipmentCardId,
  type BattleCardId,
  type EquipmentCardId,
  type FoodCardId,
  type ToolCardId,
} from './equipment';

export type { RoguelikeBuffDefinition, RoguelikeBuffId } from './roguelikeBuffs';
export type {
  BattleCardId,
  EquipmentCardId,
  FoodCardId,
  ToolCardId,
} from './equipment';
export {
  destroyBuildingInSlot,
} from './lanes';
export {
  UNIT_SKILL_SPECS,
  getBattleTerrainAt,
  isFlyingUnit,
  isNoncombatantMaker,
  isUnitIncapacitated,
  type BattlefieldEffectsState,
  type BattleObstacle,
  type BattleTerrainType,
  type MythicSkillActivationResult,
  type MythicSkillTargetOptions,
  type UnitCombatState,
} from './skills';

export const BATTLE_DECK_SIZE = 8;
export const BATTLE_HAND_SIZE = 5;
export const STARTING_CARD_BOX_COUNT = BATTLE_DECK_SIZE - BATTLE_HAND_SIZE;
export const ROUND_CARD_BOX_GRANT = 3;
export const MAX_CARD_BOX_SIZE = 10;
export const MAX_PEARLS = 600;
export const STARTING_PEARLS = 220;
export const BASE_TURN_PEARL_GRANT = 180;
export const BUILDING_TURN_PEARL_BONUS = 45;
export const KEEP_MAX_HP = 750;
export const PLAYER_MAX_HP = 5;
export const PLAYER_PREP_DURATION_SEC = 60;
export const AI_PREP_DURATION_SEC = 1.8;
export const KEEP_BREACH_SETTLE_SEC = 1.1;
export const BUFF_DRAFT_DURATION_SEC = 10;
export const SHOP_SLOT_COUNT = 6;
export const DROP_ZONE_SECTION_COUNT = 4;
export const DROP_ZONE_SLOTS_PER_SECTION = 4;
export const DROP_ZONE_TOTAL_SLOTS = DROP_ZONE_SECTION_COUNT * DROP_ZONE_SLOTS_PER_SECTION;
export const MAX_COMBAT_UNITS_DEPLOYED = 4;
export const MAX_UNITS_PER_COMBAT_TYPE = 2;
export const MAX_MYTHIC_UNITS_DEPLOYED = 3;

export type CombatUnitClass = 'frontiers' | 'weavers' | 'fables';

export function isCombatUnitClass(unitClass: PlayableCardClassKey): unitClass is CombatUnitClass {
  return unitClass === 'frontiers' || unitClass === 'weavers' || unitClass === 'fables';
}

export interface MapSpawnPoint {
  index: number;
  label: string;
  x: number;
  z: number;
}

export const PLAYER_MAP_SPAWN_POINTS: readonly MapSpawnPoint[] = [
  { index: 0, label: 'Vanguard North', x: -36.2, z: -6.3 },
  { index: 1, label: 'Vanguard South', x: -36.2, z: 6.3 },
  { index: 2, label: 'Bastion North', x: -52.1, z: -6.3 },
  { index: 3, label: 'Bastion South', x: -52.1, z: 6.3 },
];

export type BattleTurnPhase = 'player_prep' | 'ai_prep' | 'battle' | 'finished';

export type SquadFormationId =
  | 'three_front_one_back'
  | 'one_front_three_back'
  | 'two_front_two_back'
  | 'horizontal_line'
  | 'vertical_line'
  | 'diamond';

export interface SquadFormationOption {
  id: SquadFormationId;
  shortLabel: string;
  label: string;
}

export const SQUAD_FORMATION_OPTIONS: readonly SquadFormationOption[] = [
  { id: 'three_front_one_back', shortLabel: '3-1', label: '3 Front / 1 Back' },
  { id: 'one_front_three_back', shortLabel: '1-3', label: '1 Front / 3 Back' },
  { id: 'two_front_two_back', shortLabel: '2-2', label: '2 Front / 2 Back' },
  { id: 'horizontal_line', shortLabel: 'H-Line', label: 'Horizontal Line' },
  { id: 'vertical_line', shortLabel: 'V-Line', label: 'Vertical Line' },
  { id: 'diamond', shortLabel: 'Diamond', label: 'Diamond Formation' },
];

export const DEFAULT_SQUAD_FORMATION: SquadFormationId = 'two_front_two_back';

export const DEFAULT_BATTLE_DECK: readonly UnitId[] = [
  'magsasaka',
  'manggugubat',
  'sundalo',
  'albularyo',
  'santelmo',
  'panday',
  'arnisador',
  'sarangay',
];

const BUILDING_BY_MAKER = new Map<string, BuildingId>(
  BUILDING_DEFINITIONS.map((b) => [b.makerUnitId, b.id])
);

const HEALER_SUPPORT_UNITS = new Set<UnitId>(['doktor', 'albularyo', 'pari', 'diwata']);

export function getMakerBuildingId(unitId: UnitId): BuildingId | null {
  return BUILDING_BY_MAKER.get(unitId) ?? null;
}

export function parseNumericRange(rangeStr: string): number {
  const match = /(\d+(?:\.\d+)?)/.exec(rangeStr);
  const raw = match ? parseFloat(match[1]) : 1.8;
  if (raw >= 4.4) {
    return raw;
  }
  return Math.max(2.1, raw + 0.5);
}

const BRIDGE_CROSS_HALF_X = BRIDGE_HALF_SPAN_X + 0.9;
const BRIDGE_APPROACH_X = BRIDGE_HALF_SPAN_X + 2.2;
const BRIDGE_SAFE_HALF_Z = BRIDGE_HALF_WIDTH_Z - 0.45;
const RIVER_NO_WALK_HALF_X = BRIDGE_HALF_SPAN_X + 0.35;

export function isOnAnyBridgeDeck(x: number, z: number): boolean {
  if (Math.abs(x) > BRIDGE_CROSS_HALF_X) return false;
  return BRIDGE_LANE_CENTERS_Z.some((bz) => Math.abs(z - bz) <= BRIDGE_SAFE_HALF_Z + 0.25);
}

export function isUnitInRiverWater(x: number, z: number): boolean {
  return !isIslandTile(Math.round(x), Math.round(z)) && !isOnAnyBridgeDeck(x, z);
}

export function getBattleLaneGroundY(x: number, z?: number): number {
  const absX = Math.abs(x);
  if (absX > BRIDGE_HALF_SPAN_X + 0.6) {
    return DEPLOYMENT_GROUND_Y;
  }
  if (z !== undefined && !BRIDGE_LANE_CENTERS_Z.some((bz) => Math.abs(z - bz) <= BRIDGE_HALF_WIDTH_Z + 0.35)) {
    return DEPLOYMENT_GROUND_Y;
  }
  const bridgeBlend = Math.min(1, (BRIDGE_HALF_SPAN_X + 0.6 - absX) / 0.9);
  const archLift = Math.max(0, 1 - absX / (BRIDGE_HALF_SPAN_X + 0.5)) * 0.68;
  const bridgeTop = 2.36 + archLift;
  return DEPLOYMENT_GROUND_Y + (bridgeTop - DEPLOYMENT_GROUND_Y) * bridgeBlend;
}

export interface LaneUnitEntity {
  uid: string;
  unitId: PlayableUnitId;
  faction: UnitFaction;
  unitClass: PlayableCardClassKey;
  laneIndex: LaneIndex;
  laneOffsetZ: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  startX: number;
  startY: number;
  startZ: number;
  startHeading: number;
  startLaneIndex: LaneIndex;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  attackRange: number;
  cadenceSec: number;
  cost: number;
  animState: UnitAnimationState;
  attackCooldown: number;
  defeatTimer: number;
  buildTimer: number;
  isBuilding: boolean;
  targetBuildingSlotId: string | null;
  pendingBuildingId: BuildingId | null;
  isHealer: boolean;
  equippedItemId: EquipmentCardId | null;
  originalBaseMaxHp: number;
  originalBaseAttack: number;
  originalBaseSpeed: number;
  originalBaseRange: number;
  originalBaseCadenceSec: number;
  squadSectionIndex?: number;
  squadSlotIndex?: number;
  manuallyPlaced?: boolean;
  cardCode?: string;
  combat: UnitCombatState;
}

export interface BattleSparkEvent {
  x: number;
  y: number;
  z: number;
  color: number;
  kind: 'strike' | 'heal' | 'build' | 'keep';
}

export interface BattleProjectileEvent {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  color: number;
  kind: ProjectileKind;
  arcHeight: number;
  durationSec: number;
  scale: number;
}

export interface CompletedBuildingEvent {
  slotId: string;
  laneIndex: LaneIndex;
  buildingId: BuildingId;
}

export interface LaneBattleStepEvents {
  spawnedUnits: LaneUnitEntity[];
  removedUnitIds: string[];
  completedBuildings: CompletedBuildingEvent[];
  sparks: BattleSparkEvent[];
  projectiles: BattleProjectileEvent[];
  buffDraftTriggered: boolean;
  buffDraftAutoSelected: RoguelikeBuffId | null;
  shopOpened: boolean;
  phaseChanged: boolean;
  roundCardsGranted: number;
}

export interface ActiveRoguelikeBuffEntry {
  buff: RoguelikeBuffDefinition;
  stacks: number;
}

export interface PlayerIslandSummary {
  index: IslandSlotIndex;
  name: string;
  subtitle: string;
  accentHex: string;
  unitCount: number;
  hasBuilding: boolean;
  buildingId: BuildingId | null;
  buildingInProgress: boolean;
}

export interface PlayerIslandState {
  index: IslandSlotIndex;
  lanes: BattleLane[];
  units: LaneUnitEntity[];
  miniatures: LaneUnitEntity[];
  nextSpawnPointCursor: number;
}

export interface CardDropZoneSlot {
  sectionIndex: number;
  slotIndex: number;
  uid: string | null;
  unitId: BattleCardId | null;
  costPaid: number;
  deployed: boolean;
  attachedToUnitUid?: string | null;
  cardCode?: string;
}

export interface DeployedMythicHudState {
  uid: string;
  unitId: MythicHeroId;
  name: string;
  attackStyle: 'melee' | 'range';
  hp: number;
  maxHp: number;
  shieldHp: number;
  eclipseShieldStacks: number;
  cooldownRemaining: number;
  resourceLabel: string | null;
  canActivate: boolean;
}

export interface BattleUnitHudProfile {
  uid: string;
  unitId: PlayableUnitId;
  name: string;
  faction: UnitFaction;
  hp: number;
  maxHp: number;
  shieldHp: number;
  isMythic: boolean;
}

export interface PhygitalHandSlot {
  code: string;
  cardId: BattleCardId;
  category: DeckCardCategory;
}

export interface StagedScanPickup {
  handIndex: number;
  code: string;
  cardId: BattleCardId;
  category: DeckCardCategory;
  physicalPutAwaySafe: true;
}

export interface LaneBattleHudSnapshot {
  playMode: PlayMode;
  pearls: number;
  maxPearls: number;
  turnPearlGrant: number;
  westKeepHp: number;
  westKeepMaxHp: number;
  eastKeepHp: number;
  eastKeepMaxHp: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  round: number;
  phase: BattleTurnPhase;
  prepSecLeft: number;
  firstAttacker: UnitFaction | null;
  activeAttacker: UnitFaction | null;
  nextPrepSide: UnitFaction | null;
  pendingBuffChoices: readonly RoguelikeBuffDefinition[] | null;
  buffDraftSecLeft: number;
  shopAvailable: boolean;
  shopSlotCount: number;
  activeBuffs: readonly ActiveRoguelikeBuffEntry[];
  enemyActiveBuffs: readonly ActiveRoguelikeBuffEntry[];
  lastEnemyBuff: RoguelikeBuffDefinition | null;
  costMultiplier: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  hand: readonly (BattleCardId | null)[];
  handCardCodes: readonly (string | null)[];
  nextCard: BattleCardId | null;
  cardBox: readonly BattleCardId[];
  cardBoxCount: number;
  roundCardGrant: number;
  emptyHandSlots: number;
  deck: readonly UnitId[];
  dropZoneSlots: readonly CardDropZoneSlot[];
  makerSlots: readonly CardDropZoneSlot[];
  toolFoodSlots: readonly CardDropZoneSlot[];
  builtCount: number;
  alliesAlive: number;
  enemiesAlive: number;
  activeWestIsland: IslandSlotIndex;
  activeEastIsland: IslandSlotIndex;
  nextSpawnPointIndex: number;
  activeFormation: SquadFormationId;
  westIslands: readonly PlayerIslandSummary[];
  mythicalReserve: readonly MythicHeroId[];
  deployedMythics: readonly DeployedMythicHudState[];
  battleUnitProfiles: readonly BattleUnitHudProfile[];
  phygitalHand: readonly (PhygitalHandSlot | null)[];
  phygitalDrawCount: number;
  phygitalDiscardCount: number;
  activeScanPickup: StagedScanPickup | null;
  stagedScanPickups: readonly StagedScanPickup[];
  isMultiplayer: boolean;
}

export interface LaneBattleState {
  playMode: PlayMode;
  isMultiplayer: boolean;
  lanes: BattleLane[];
  eastLanes?: BattleLane[];
  activeWestIsland: IslandSlotIndex;
  activeEastIsland: IslandSlotIndex;
  westIslands: PlayerIslandState[];
  deck: UnitId[];
  toolPool: ToolCardId[];
  foodPool: FoodCardId[];
  mythicalReserve: MythicHeroId[];
  hand: (BattleCardId | null)[];
  handCardCodes: (string | null)[];
  cardBox: BattleCardId[];
  queue: BattleCardId[];
  roundDrawCursor: number;
  nextDigitalCardSeq: number;
  phygitalDrawPile: PhygitalCardPoolEntry[];
  phygitalHand: (PhygitalHandSlot | null)[];
  phygitalDiscardPile: PhygitalCardPoolEntry[];
  nextPhygitalCardSeq: number;
  activeScanPickup: StagedScanPickup | null;
  stagedScanPickups: StagedScanPickup[];
  dropZoneSlots: CardDropZoneSlot[];
  makerSlots: CardDropZoneSlot[];
  toolFoodSlots: CardDropZoneSlot[];
  pearls: number;
  westKeepHp: number;
  westKeepMaxHp: number;
  eastKeepHp: number;
  eastKeepMaxHp: number;
  playerHp: number;
  enemyHp: number;
  round: number;
  phase: BattleTurnPhase;
  playerPrepCount: number;
  aiPrepCount: number;
  prepTimer: number;
  aiPrepTimer: number;
  firstAttacker: UnitFaction | null;
  activeAttacker: UnitFaction | null;
  nextPrepSide: UnitFaction | null;
  battleRoundElapsed: number;
  siegeEndTimer: number | null;
  guardianCooldown: number;
  eastGuardianCooldown: number;
  units: LaneUnitEntity[];
  miniatures: LaneUnitEntity[];
  effects: BattlefieldEffectsState;
  obstacles?: BattleObstacle[];
  terrainOverride?: (x: number, z: number) => BattleTerrainType;
  nextEntitySeq: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  elapsed: number;
  pendingBuffChoices: RoguelikeBuffId[] | null;
  buffDraftTimer: number;
  activeBuffs: Partial<Record<RoguelikeBuffId, number>>;
  buffModifiers: ComputedBuffModifiers;
  enemyActiveBuffs: Partial<Record<RoguelikeBuffId, number>>;
  enemyBuffModifiers: ComputedBuffModifiers;
  lastEnemyBuffId: RoguelikeBuffId | null;
  activeFormation: SquadFormationId;
}

const WAVE_TEMPLATES: readonly (readonly UnitId[])[] = [
  ['pulis', 'tiyanak', 'manggugubat', 'doktor'],
  ['tanod', 'sundalo', 'sigbin', 'guro'],
  ['mangkukulam', 'manggugubat', 'santelmo', 'bumbero'],
  ['tikbalang', 'mambabarang', 'aswang', 'kapre'],
  ['engkanto', 'bungisngis', 'berberoka', 'manananggal', 'albularyo', 'batibat'],
];

const SYSTEMA_COMBAT_FALLBACK_POOL: readonly UnitId[] = [
  'pulis',
  'sundalo',
  'arnisador',
  'manggugubat',
  'kapre',
  'doktor',
  'guro',
  'albularyo',
  'mangkukulam',
  'engkanto',
  'tiyanak',
  'sigbin',
  'santelmo',
  'manananggal',
  'batibat',
];

function normalizeDeck(deckInput?: readonly UnitId[]): UnitId[] {
  const list = deckInput && deckInput.length > 0 ? [...deckInput] : [...DEFAULT_BATTLE_DECK];
  const seen = new Set<UnitId>();
  const clean: UnitId[] = [];
  for (const id of list) {
    if (!seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
    if (clean.length === BATTLE_DECK_SIZE) break;
  }
  for (const fallback of DEFAULT_BATTLE_DECK) {
    if (clean.length >= BATTLE_DECK_SIZE) break;
    if (!seen.has(fallback)) {
      seen.add(fallback);
      clean.push(fallback);
    }
  }
  return clean;
}

function findWestIslandState(
  state: Pick<LaneBattleState, 'westIslands'>,
  islandIndex: IslandSlotIndex
): PlayerIslandState | undefined {
  return state.westIslands.find((isl) => isl.index === islandIndex);
}

function normalizeSelectedIslands(
  selectedIslands?: readonly IslandSlotIndex[]
): IslandSlotIndex[] {
  if (selectedIslands && selectedIslands.length > 0) {
    const seen = new Set<IslandSlotIndex>();
    const clean: IslandSlotIndex[] = [];
    for (const idx of selectedIslands) {
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < PLAYER_ISLAND_COUNT &&
        !seen.has(idx)
      ) {
        seen.add(idx);
        clean.push(idx);
      }
    }
    if (clean.length > 0) {
      return clean.sort((a, b) => a - b);
    }
  }
  const all: IslandSlotIndex[] = [];
  for (let i = 0; i < PLAYER_ISLAND_COUNT; i++) {
    all.push(i as IslandSlotIndex);
  }
  return all;
}

function normalizeMythicalReserve(mythicalIds?: readonly MythicHeroId[]): MythicHeroId[] {
  if (!mythicalIds || mythicalIds.length === 0) return [];
  const seen = new Set<MythicHeroId>();
  const out: MythicHeroId[] = [];
  for (const id of mythicalIds) {
    if (!isMythicHeroId(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_MYTHIC_UNITS_DEPLOYED) break;
  }
  return out;
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const raw = rng();
    const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
    const j = Math.floor(safe * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function inferCategoryForBattleCardId(cardId: BattleCardId): DeckCardCategory {
  if (isEquipmentCardId(cardId)) {
    return getEquipmentDefinition(cardId).category;
  }
  if (isMythicHeroId(cardId)) {
    return 'mythical';
  }
  return getUnitDefinition(cardId).unitClass === 'makers' ? 'maker' : 'unit';
}

function buildPhygitalPoolFromInputs(
  deck: readonly UnitId[],
  mythicalIds: readonly MythicHeroId[],
  toolPool: readonly ToolCardId[],
  foodPool: readonly FoodCardId[],
  cardPool?: readonly PhygitalCardPoolEntry[]
): PhygitalCardPoolEntry[] {
  if (cardPool && cardPool.length > 0) {
    return cardPool.map((entry) => ({
      cardId: entry.cardId,
      category: entry.category,
    }));
  }
  const combined: BattleCardId[] = [...deck, ...mythicalIds, ...toolPool, ...foodPool];
  const entries: PhygitalCardPoolEntry[] = [];
  for (let i = 0; i < PHYSICAL_CARD_COUNT; i++) {
    const cardId = combined[i % combined.length];
    entries.push({
      cardId,
      category: inferCategoryForBattleCardId(cardId),
    });
  }
  return entries;
}

function formatSequentialCardAppearanceCode(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return formatPhysicalCardCode(safeSeq) ?? String(safeSeq).padStart(3, '0');
}

function assignNextPhygitalCardCode(state: {
  phygitalHand: readonly (PhygitalHandSlot | null)[];
  nextPhygitalCardSeq: number;
}): string {
  const usedInHand = new Set(
    state.phygitalHand
      .filter((slot): slot is PhygitalHandSlot => slot !== null)
      .map((slot) => slot.code)
  );
  for (let attempt = 0; attempt < PHYSICAL_CARD_COUNT; attempt++) {
    const num = ((state.nextPhygitalCardSeq - 1) % PHYSICAL_CARD_COUNT) + 1;
    state.nextPhygitalCardSeq += 1;
    const candidate = formatPhysicalCardCode(num) ?? '001';
    if (!usedInHand.has(candidate)) {
      return candidate;
    }
  }
  const fallbackNum = ((state.nextPhygitalCardSeq - 1) % PHYSICAL_CARD_COUNT) + 1;
  state.nextPhygitalCardSeq += 1;
  return formatPhysicalCardCode(fallbackNum) ?? '001';
}

export function createSeededRng(seed: number): () => number {
  let t = (Math.floor(seed) || 1) >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CreateLaneBattleOptions {
  playMode?: PlayMode;
  isMultiplayer?: boolean;
  selectedIslands?: readonly IslandSlotIndex[];
  extraUnitIds?: readonly UnitId[];
  mythicalIds?: readonly MythicHeroId[];
  toolIds?: readonly ToolCardId[];
  foodIds?: readonly FoodCardId[];
  phygitalDeckCards?: readonly PhygitalCardPoolEntry[];
  rng?: () => number;
}

export function createLaneBattleState(
  lanes: BattleLane[],
  deckInput?: readonly UnitId[],
  options?: CreateLaneBattleOptions
): LaneBattleState {
  const playMode: PlayMode = options?.playMode ?? 'digital';
  const rng = options?.rng ?? Math.random;
  const deck = normalizeDeck(deckInput);
  const unitPool =
    options?.extraUnitIds && options.extraUnitIds.length > 0 ? [...options.extraUnitIds] : [...deck];
  const mythicalReserve = normalizeMythicalReserve(options?.mythicalIds);
  const toolPool = options?.toolIds ? options.toolIds.filter((id) => isEquipmentCardId(id)) : [];
  const foodPool = options?.foodIds ? options.foodIds.filter((id) => isEquipmentCardId(id)) : [];
  const hasCustomPool =
    toolPool.length > 0 ||
    foodPool.length > 0 ||
    mythicalReserve.length > 0 ||
    Boolean(options?.extraUnitIds && options.extraUnitIds.length > 0);

  let hand: (BattleCardId | null)[];
  let cardBox: BattleCardId[];
  let queue: BattleCardId[];

  if (!hasCustomPool) {
    hand = deck.slice(0, BATTLE_HAND_SIZE);
    cardBox = deck.slice(BATTLE_HAND_SIZE, BATTLE_HAND_SIZE + MAX_CARD_BOX_SIZE);
    queue = deck.slice(BATTLE_HAND_SIZE + MAX_CARD_BOX_SIZE);
  } else {
    const equipInterleaved: EquipmentCardId[] = [];
    const maxLen = Math.max(toolPool.length, foodPool.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < toolPool.length) equipInterleaved.push(toolPool[i]);
      if (i < foodPool.length) equipInterleaved.push(foodPool[i]);
    }
    const startingMythicCount = mythicalReserve.length > 0 ? 1 : 0;
    const startingEquipCount = equipInterleaved.length > 0 ? 1 : 0;
    const startingUnitTarget = Math.max(1, BATTLE_HAND_SIZE - startingMythicCount - startingEquipCount);

    const startingUnits = unitPool.slice(0, startingUnitTarget);
    const startingMythic = mythicalReserve.slice(0, startingMythicCount);
    const startingEquip = equipInterleaved.slice(0, startingEquipCount);

    const remainingUnits = unitPool.slice(startingUnits.length);
    const remainingMythics = mythicalReserve.slice(startingMythic.length);
    const remainingEquip = equipInterleaved.slice(startingEquip.length);

    const combinedPool: BattleCardId[] = [...startingUnits, ...startingMythic, ...startingEquip];
    const supplyInterleaved: BattleCardId[] = [];
    const supplyMax = Math.max(remainingUnits.length, remainingMythics.length, remainingEquip.length);
    for (let i = 0; i < supplyMax; i++) {
      if (i < remainingUnits.length) supplyInterleaved.push(remainingUnits[i]);
      if (i < remainingMythics.length) supplyInterleaved.push(remainingMythics[i]);
      if (i < remainingEquip.length) supplyInterleaved.push(remainingEquip[i]);
    }
    combinedPool.push(...supplyInterleaved);

    hand = combinedPool.slice(0, BATTLE_HAND_SIZE);
    while (hand.length < BATTLE_HAND_SIZE) hand.push(null);
    cardBox = combinedPool.slice(BATTLE_HAND_SIZE, BATTLE_HAND_SIZE + MAX_CARD_BOX_SIZE);
    queue = combinedPool.slice(BATTLE_HAND_SIZE + MAX_CARD_BOX_SIZE);
  }

  let phygitalDrawPile: PhygitalCardPoolEntry[] = [];
  const phygitalHand: (PhygitalHandSlot | null)[] = Array.from({ length: BATTLE_HAND_SIZE }, () => null);
  const phygitalDiscardPile: PhygitalCardPoolEntry[] = [];
  const phygitalSeqTracker = { phygitalHand, nextPhygitalCardSeq: 1 };

  if (playMode === 'phygital') {
    const shuffled = shuffleInPlace(
      buildPhygitalPoolFromInputs(
        deck,
        mythicalReserve,
        toolPool,
        foodPool,
        options?.phygitalDeckCards
      ),
      rng
    );
    const initialCount = Math.min(BATTLE_HAND_SIZE, shuffled.length);
    for (let i = 0; i < initialCount; i++) {
      const entry = shuffled[i];
      phygitalHand[i] = {
        code: assignNextPhygitalCardCode(phygitalSeqTracker),
        cardId: entry.cardId,
        category: entry.category,
      };
    }
    phygitalDrawPile = shuffled.slice(BATTLE_HAND_SIZE);
  }

  const activeIslandIndices = normalizeSelectedIslands(options?.selectedIslands);

  const westIslands: PlayerIslandState[] = activeIslandIndices.map((slotIndex, pos) => ({
    index: slotIndex,
    lanes: pos === 0 ? lanes : createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    units: [],
    miniatures: [],
    nextSpawnPointCursor: 0,
  }));

  const dropZoneSlots: CardDropZoneSlot[] = [];
  for (let s = 0; s < DROP_ZONE_SECTION_COUNT; s++) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      dropZoneSlots.push({
        sectionIndex: s,
        slotIndex: k,
        uid: null,
        unitId: null,
        costPaid: 0,
        deployed: false,
      });
    }
  }

  let nextDigitalCardSeq = 1;
  const handCardCodes: (string | null)[] = hand.map((cardId) =>
    cardId ? formatSequentialCardAppearanceCode(nextDigitalCardSeq++) : null
  );

  const isMultiplayer = Boolean(options?.isMultiplayer);
  return {
    playMode,
    isMultiplayer,
    lanes: westIslands[0].lanes,
    eastLanes: isMultiplayer ? createEastMultiplayerLanes() : undefined,
    activeWestIsland: westIslands[0].index,
    activeEastIsland: 0,
    westIslands,
    deck,
    toolPool,
    foodPool,
    mythicalReserve,
    hand,
    handCardCodes,
    cardBox,
    queue,
    roundDrawCursor: 0,
    nextDigitalCardSeq,
    phygitalDrawPile,
    phygitalHand,
    phygitalDiscardPile,
    nextPhygitalCardSeq: phygitalSeqTracker.nextPhygitalCardSeq,
    activeScanPickup: null,
    stagedScanPickups: [],
    dropZoneSlots,
    makerSlots: createEmptyMakerSlots(),
    toolFoodSlots: createEmptyToolFoodSlots(),
    pearls: STARTING_PEARLS,
    westKeepHp: KEEP_MAX_HP,
    westKeepMaxHp: KEEP_MAX_HP,
    eastKeepHp: KEEP_MAX_HP,
    eastKeepMaxHp: KEEP_MAX_HP,
    playerHp: PLAYER_MAX_HP,
    enemyHp: PLAYER_MAX_HP,
    round: 1,
    phase: 'player_prep',
    playerPrepCount: 1,
    aiPrepCount: 0,
    prepTimer: PLAYER_PREP_DURATION_SEC,
    aiPrepTimer: 0,
    firstAttacker: null,
    activeAttacker: null,
    nextPrepSide: null,
    battleRoundElapsed: 0,
    siegeEndTimer: null,
    guardianCooldown: 0,
    eastGuardianCooldown: 0,
    units: [],
    miniatures: [],
    effects: createEmptyBattlefieldEffects(),
    nextEntitySeq: 1,
    outcome: 'ongoing',
    elapsed: 0,
    pendingBuffChoices: null,
    buffDraftTimer: 0,
    activeBuffs: {},
    buffModifiers: createDefaultBuffModifiers(),
    enemyActiveBuffs: {},
    enemyBuffModifiers: createDefaultBuffModifiers(),
    lastEnemyBuffId: null,
    activeFormation: DEFAULT_SQUAD_FORMATION,
  };
}

export function getEffectiveUnitCost(
  state: { buffModifiers: Pick<ComputedBuffModifiers, 'costMultiplier'> },
  cardId: BattleCardId
): number {
  if (isEquipmentCardId(cardId)) {
    return getEquipmentDefinition(cardId).cost;
  }
  const baseCost = getUnitTacticalProfile(cardId, 'allies').stats.cost;
  return Math.max(15, Math.round(baseCost * state.buffModifiers.costMultiplier));
}

export function getTurnPearlGrant(
  state: Pick<LaneBattleState, 'buffModifiers'>,
  builtCount: number
): number {
  return (
    BASE_TURN_PEARL_GRANT +
    builtCount * (BUILDING_TURN_PEARL_BONUS + state.buffModifiers.buildingPearlBonusExtra * 10) +
    state.buffModifiers.pearlRateBonus * 8
  );
}

export function createUnitEntity(
  state: LaneBattleState,
  unitId: PlayableUnitId,
  faction: UnitFaction,
  laneIndex: LaneIndex,
  x: number,
  z: number
): LaneUnitEntity {
  const profile = getUnitTacticalProfile(unitId, faction);
  const meta = getPlayableUnitMeta(unitId);
  const seq = state.nextEntitySeq++;
  const uid = `${faction}-${unitId}-${seq}`;
  const offsetPattern = ((seq % 5) - 2) * 0.58;
  const heading = faction === 'allies' ? Math.PI / 2 : -Math.PI / 2;
  const makerBuilding =
    (faction === 'allies' || (state.isMultiplayer && faction === 'systema')) && !meta.isMythic
      ? getMakerBuildingId(unitId as UnitId)
      : null;
  const targetLanes = faction === 'allies' ? state.lanes : (state.eastLanes ?? state.lanes);
  const lane = targetLanes[laneIndex] ?? targetLanes[0];
  let emptySlot = null;
  if (makerBuilding && lane) {
    let bestDist = Infinity;
    for (const s of lane.buildingSlots) {
      if (s.status !== 'empty') continue;
      const d = Math.hypot(s.center.x - x, s.center.z - z);
      if (d < bestDist) {
        bestDist = d;
        emptySlot = s;
      }
    }
  }
  const reserved = emptySlot ? reserveBuildingSlot(emptySlot, uid) : false;
  const isMaker = meta.cardClassKey === 'makers';

  const originalBaseMaxHp = isMaker ? 100 : profile.stats.hp;
  const originalBaseAttack = isMaker ? 0 : profile.stats.attack;
  const originalBaseSpeed = isMaker ? 5.0 : profile.stats.speed;
  const originalBaseRange = isMaker ? 0 : parseNumericRange(profile.stats.range);
  const originalBaseCadenceSec = isMaker ? 0 : profile.stats.cadenceSec;

  const mods = faction === 'allies' ? state.buffModifiers : state.enemyBuffModifiers;
  const maxHp = isMaker ? 100 : Math.max(1, Number((originalBaseMaxHp * mods.maxHpMultiplier).toFixed(2)));
  const attack = isMaker ? 0 : Math.max(0.25, Number((originalBaseAttack * mods.attackMultiplier).toFixed(2)));
  const defense = isMaker ? 0 : profile.stats.defense + mods.defenseBonus;
  const speed = isMaker ? 5.0 : Number((originalBaseSpeed * mods.speedMultiplier).toFixed(2));
  const attackRange = isMaker ? 0 : originalBaseRange + mods.attackRangeBonus;
  const cadenceSec = isMaker ? 0 : Math.max(0.35, Number((originalBaseCadenceSec * mods.cadenceMultiplier).toFixed(2)));
  const cost = faction === 'allies' ? getEffectiveUnitCost(state, unitId) : profile.stats.cost;
  const buildTimer = Number((1.65 / mods.buildSpeedMultiplier).toFixed(2));

  const startY = getBattleLaneGroundY(x, z);
  return {
    uid,
    unitId,
    faction,
    unitClass: meta.cardClassKey,
    laneIndex,
    laneOffsetZ: offsetPattern,
    x,
    y: startY,
    z,
    heading,
    startX: x,
    startY,
    startZ: z,
    startHeading: heading,
    startLaneIndex: laneIndex,
    hp: maxHp,
    maxHp,
    attack,
    defense,
    speed,
    attackRange,
    cadenceSec,
    cost,
    animState: state.phase === 'battle' ? 'walk' : 'idle',
    attackCooldown: 0,
    defeatTimer: 0.72,
    buildTimer,
    isBuilding: false,
    targetBuildingSlotId: reserved && emptySlot ? emptySlot.id : null,
    pendingBuildingId: reserved && emptySlot && makerBuilding ? makerBuilding : null,
    isHealer: !meta.isMythic && HEALER_SUPPORT_UNITS.has(unitId as UnitId),
    equippedItemId: null,
    originalBaseMaxHp,
    originalBaseAttack,
    originalBaseSpeed,
    originalBaseRange,
    originalBaseCadenceSec,
    combat: createInitialUnitCombatState(attack),
  };
}

export function createDuwendeGuardEntity(
  state: LaneBattleState,
  slot: LaneBuildingSlot,
  spawnX: number,
  spawnZ: number
): LaneUnitEntity {
  const seq = state.nextEntitySeq++;
  const laneIndex = (slot.laneIndex ?? 0) as LaneIndex;
  const faction: UnitFaction = slot.side === 'east' ? 'systema' : 'allies';
  const heading = faction === 'allies' ? Math.PI / 2 : -Math.PI / 2;
  const startY = getBattleLaneGroundY(spawnX, spawnZ);
  return {
    uid: `${faction}-duwende-guard-${seq}`,
    unitId: 'duwende',
    faction,
    unitClass: 'makers',
    laneIndex,
    laneOffsetZ: 0,
    x: spawnX,
    y: startY,
    z: spawnZ,
    heading,
    startX: spawnX,
    startY,
    startZ: spawnZ,
    startHeading: heading,
    startLaneIndex: laneIndex,
    hp: 55,
    maxHp: 55,
    attack: 8,
    defense: 0,
    speed: 4.0,
    attackRange: 2.0,
    cadenceSec: Number((1 / 1.2).toFixed(4)),
    cost: 0,
    animState: state.phase === 'battle' ? 'walk' : 'idle',
    attackCooldown: 0,
    defeatTimer: 0.55,
    buildTimer: 0,
    isBuilding: false,
    targetBuildingSlotId: null,
    pendingBuildingId: null,
    isHealer: false,
    equippedItemId: null,
    originalBaseMaxHp: 55,
    originalBaseAttack: 8,
    originalBaseSpeed: 4.0,
    originalBaseRange: 2.0,
    originalBaseCadenceSec: Number((1 / 1.2).toFixed(4)),
    combat: createInitialUnitCombatState(8, {
      renderScale: 0.65,
      isDuwendeGuard: true,
      guardHomeX: slot.center.x,
      guardHomeZ: slot.center.z,
      guardDetectionRange: 10,
    }),
  };
}

const FRONTIER_MINIATURE_OFFSETS: readonly { dx: number; dz: number }[] = [
  { dx: -1.35, dz: -1.35 },
  { dx: -1.35, dz: 1.35 },
  { dx: -2.25, dz: -0.75 },
  { dx: -2.25, dz: 0.75 },
];

export const FRONTIER_MINIATURE_COUNT = FRONTIER_MINIATURE_OFFSETS.length;

export function syncLeaderMiniaturesAnchor(
  state: Pick<LaneBattleState, 'lanes' | 'miniatures' | 'phase'>,
  leader: LaneUnitEntity
): void {
  if (leader.unitClass !== 'frontiers' || leader.combat.isMiniature) return;
  const dirSign = leader.faction === 'allies' ? 1 : -1;
  let slotIdx = 0;
  for (let i = 0; i < state.miniatures.length; i++) {
    const m = state.miniatures[i];
    if (m.hp <= 0 || m.combat.leaderUid !== leader.uid) continue;
    const off = FRONTIER_MINIATURE_OFFSETS[slotIdx % FRONTIER_MINIATURE_OFFSETS.length];
    slotIdx++;
    const rawX = leader.x + off.dx * dirSign;
    const rawZ = leader.z + off.dz;
    const prevX = m.x;
    const prevZ = m.z;
    if (leader.faction === 'allies' && state.phase === 'player_prep') {
      m.x = Number(Math.max(PLAYER_DEPLOYMENT_ZONE.minX + 1.2, Math.min(PLAYER_DEPLOYMENT_ZONE.maxX - 1.0, rawX)).toFixed(2));
      m.z = Number(Math.max(PLAYER_DEPLOYMENT_ZONE.minZ + 1.2, Math.min(PLAYER_DEPLOYMENT_ZONE.maxZ - 1.2, rawZ)).toFixed(2));
      m.y = getBattleLaneGroundY(m.x, m.z);
    } else {
      m.x = Number(rawX.toFixed(2));
      m.z = Number(rawZ.toFixed(2));
      constrainToDryGroundOrBridge(m, prevX, prevZ, state.lanes);
    }
    m.heading = leader.heading;
    m.laneIndex = leader.laneIndex;
    m.startX = m.x;
    m.startY = m.y;
    m.startZ = m.z;
    m.startHeading = m.heading;
    m.startLaneIndex = m.laneIndex;
  }
}

export function spawnFrontierMiniaturesForLeader(
  state: LaneBattleState,
  leader: LaneUnitEntity
): LaneUnitEntity[] {
  if (
    leader.unitClass !== 'frontiers' ||
    leader.combat.isMiniature ||
    leader.combat.miniaturesInitialized ||
    leader.hp <= 0
  ) {
    return [];
  }
  leader.combat.miniaturesInitialized = true;
  const dirSign = leader.faction === 'allies' ? 1 : -1;
  const spawned: LaneUnitEntity[] = [];
  const miniHp = Math.max(1, Number((leader.maxHp * 0.25).toFixed(2)));
  const miniAtk = Math.max(0.25, Number((leader.attack * 0.25).toFixed(2)));
  const miniBaseAtk = Math.max(0.25, Number((leader.combat.baseAttack * 0.25).toFixed(2)));
  const miniDef = Math.round(leader.defense * 0.25);

  for (let i = 0; i < FRONTIER_MINIATURE_OFFSETS.length; i++) {
    const off = FRONTIER_MINIATURE_OFFSETS[i];
    const seq = state.nextEntitySeq++;
    const rawX = leader.x + off.dx * dirSign;
    const rawZ = leader.z + off.dz;
    const mx =
      leader.faction === 'allies'
        ? Number(Math.max(PLAYER_DEPLOYMENT_ZONE.minX + 1.2, Math.min(PLAYER_DEPLOYMENT_ZONE.maxX - 1.0, rawX)).toFixed(2))
        : Number(rawX.toFixed(2));
    const mz =
      leader.faction === 'allies'
        ? Number(Math.max(PLAYER_DEPLOYMENT_ZONE.minZ + 1.2, Math.min(PLAYER_DEPLOYMENT_ZONE.maxZ - 1.2, rawZ)).toFixed(2))
        : Number(rawZ.toFixed(2));
    const my = getBattleLaneGroundY(mx, mz);

    const mini: LaneUnitEntity = {
      uid: `${leader.faction}-${leader.unitId}-mini-${seq}`,
      unitId: leader.unitId,
      faction: leader.faction,
      unitClass: leader.unitClass,
      laneIndex: leader.laneIndex,
      laneOffsetZ: off.dz * 0.5,
      x: mx,
      y: my,
      z: mz,
      heading: leader.heading,
      startX: mx,
      startY: my,
      startZ: mz,
      startHeading: leader.heading,
      startLaneIndex: leader.laneIndex,
      hp: miniHp,
      maxHp: miniHp,
      attack: miniAtk,
      defense: miniDef,
      speed: leader.speed,
      attackRange: leader.attackRange,
      cadenceSec: leader.cadenceSec,
      cost: 0,
      animState: state.phase === 'battle' ? 'walk' : 'idle',
      attackCooldown: 0,
      defeatTimer: 0.55,
      buildTimer: 0,
      isBuilding: false,
      targetBuildingSlotId: null,
      pendingBuildingId: null,
      isHealer: false,
      equippedItemId: null,
      originalBaseMaxHp: Number((leader.originalBaseMaxHp * 0.25).toFixed(2)),
      originalBaseAttack: Number((leader.originalBaseAttack * 0.25).toFixed(2)),
      originalBaseSpeed: leader.originalBaseSpeed,
      originalBaseRange: leader.originalBaseRange,
      originalBaseCadenceSec: leader.originalBaseCadenceSec,
      combat: createInitialUnitCombatState(miniBaseAtk, {
        isMiniature: true,
        leaderUid: leader.uid,
        renderScale: 0.56,
      }),
    };
    state.miniatures.push(mini);
    spawned.push(mini);
  }
  return spawned;
}

export interface FactionCombatCounts {
  total: number;
  byType: Record<CombatUnitClass, number>;
}

export function getFactionCombatUnitCounts(
  state: Pick<LaneBattleState, 'units' | 'dropZoneSlots'>,
  faction: UnitFaction,
  excludeDropZoneSlot?: { sectionIndex: number; slotIndex: number }
): FactionCombatCounts {
  const byType: Record<CombatUnitClass, number> = {
    frontiers: 0,
    weavers: 0,
    fables: 0,
  };
  let total = 0;

  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (
      u.faction !== faction ||
      u.hp <= 0 ||
      u.combat.isMiniature ||
      u.combat.isSeveredUpperBody ||
      u.combat.isDuwendeGuard
    ) {
      continue;
    }
    if (isCombatUnitClass(u.unitClass)) {
      byType[u.unitClass]++;
      total++;
    }
  }

  if (faction === 'allies') {
    for (let i = 0; i < state.dropZoneSlots.length; i++) {
      const slot = state.dropZoneSlots[i];
      if (!slot.unitId || slot.deployed || slot.uid === null) continue;
      if (isEquipmentCardId(slot.unitId)) continue;
      if (
        excludeDropZoneSlot &&
        slot.sectionIndex === excludeDropZoneSlot.sectionIndex &&
        slot.slotIndex === excludeDropZoneSlot.slotIndex
      ) {
        continue;
      }
      const cls = getPlayableUnitMeta(slot.unitId).cardClassKey;
      if (isCombatUnitClass(cls)) {
        byType[cls]++;
        total++;
      }
    }
  }

  return { total, byType };
}

export function validateCombatUnitDeploymentLimit(
  state: Pick<LaneBattleState, 'units' | 'dropZoneSlots'>,
  faction: UnitFaction,
  unitId: PlayableUnitId,
  excludeDropZoneSlot?: { sectionIndex: number; slotIndex: number }
): { ok: true } | { ok: false; reason: 'unit_cap_reached' | 'type_cap_reached' } {
  const cls = getPlayableUnitMeta(unitId).cardClassKey;
  if (!isCombatUnitClass(cls)) {
    return { ok: true };
  }
  const counts = getFactionCombatUnitCounts(state, faction, excludeDropZoneSlot);
  if (counts.total >= MAX_COMBAT_UNITS_DEPLOYED) {
    return { ok: false, reason: 'unit_cap_reached' };
  }
  if (counts.byType[cls] >= MAX_UNITS_PER_COMBAT_TYPE) {
    return { ok: false, reason: 'type_cap_reached' };
  }
  return { ok: true };
}

export function validateMythicDeployment(
  state: Pick<LaneBattleState, 'units' | 'westIslands' | 'activeWestIsland' | 'dropZoneSlots'>,
  mythicId: MythicHeroId,
  excludeDropZoneSlot?: { sectionIndex: number; slotIndex: number }
): { ok: true } | { ok: false; reason: 'already_deployed' | 'mythic_cap_reached' } {
  const deployedMythicsAll = getAllPlayerUnitsAcrossIslands(state).filter(
    (u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId)
  );
  const activeMythicIds = new Set<MythicHeroId>(
    deployedMythicsAll.map((u) => u.unitId as MythicHeroId)
  );
  let totalCount = deployedMythicsAll.length;

  for (const slot of state.dropZoneSlots) {
    if (!slot.unitId || slot.deployed || slot.uid === null || !isMythicHeroId(slot.unitId)) {
      continue;
    }
    if (
      excludeDropZoneSlot &&
      slot.sectionIndex === excludeDropZoneSlot.sectionIndex &&
      slot.slotIndex === excludeDropZoneSlot.slotIndex
    ) {
      continue;
    }
    activeMythicIds.add(slot.unitId);
    totalCount++;
  }

  if (activeMythicIds.has(mythicId)) {
    return { ok: false, reason: 'already_deployed' };
  }
  if (totalCount >= MAX_MYTHIC_UNITS_DEPLOYED) {
    return { ok: false, reason: 'mythic_cap_reached' };
  }
  return { ok: true };
}

export function deployHandCard(
  state: LaneBattleState,
  handIndex: number,
  laneIndex: LaneIndex,
  worldX: number,
  worldZ: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'insufficient_pearls';
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = cardId;
  if (isMythicHeroId(unitId)) {
    const mythicCheck = validateMythicDeployment(state, unitId);
    if (!mythicCheck.ok) {
      return { ok: false, reason: mythicCheck.reason };
    }
  } else {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
    if (!limitCheck.ok) {
      return { ok: false, reason: limitCheck.reason };
    }
  }
  const effectiveCost = getEffectiveUnitCost(state, unitId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const lane = state.lanes[laneIndex];
  if (!lane) {
    return { ok: false, reason: 'invalid_slot' };
  }

  const clampedX = Math.max(
    PLAYER_DEPLOYMENT_ZONE.minX + 2,
    Math.min(PLAYER_DEPLOYMENT_ZONE.maxX - 1.5, worldX)
  );
  const clampedZ = Math.max(lane.bounds.minZ + 2, Math.min(lane.bounds.maxZ - 2, worldZ));

  state.pearls -= effectiveCost;
  if (isMythicHeroId(unitId)) {
    const reserveIdx = state.mythicalReserve.indexOf(unitId);
    if (reserveIdx !== -1) state.mythicalReserve.splice(reserveIdx, 1);
  }

  // Spend card to round replenishment pool and leave hand slot empty until player draws from Card Box
  const cardCode = state.handCardCodes[handIndex] ?? undefined;
  state.queue.push(unitId);
  state.hand[handIndex] = null;
  state.handCardCodes[handIndex] = null;

  const spawned = createUnitEntity(state, unitId, 'allies', laneIndex, clampedX, clampedZ);
  if (cardCode) spawned.cardCode = cardCode;
  state.units.push(spawned);
  const spawnedMiniatures = spawnFrontierMiniaturesForLeader(state, spawned);

  return { ok: true, spawned, spawnedMiniatures };
}

export function drawCardFromBox(state: LaneBattleState): {
  ok: boolean;
  reason?: 'finished' | 'not_player_prep' | 'buff_pending' | 'box_empty' | 'hand_full';
  unitId?: BattleCardId;
  handIndex?: number;
  cardCode?: string;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  if (state.cardBox.length === 0) {
    return { ok: false, reason: 'box_empty' };
  }
  const emptyIdx = state.hand.findIndex((card) => card === null);
  if (emptyIdx === -1) {
    return { ok: false, reason: 'hand_full' };
  }

  const unitId = state.cardBox.shift()!;
  const cardCode = formatSequentialCardAppearanceCode(state.nextDigitalCardSeq++);
  state.hand[emptyIdx] = unitId;
  state.handCardCodes[emptyIdx] = cardCode;
  return { ok: true, unitId, handIndex: emptyIdx, cardCode };
}

export function grantRoundCardsToBox(
  state: LaneBattleState,
  count = ROUND_CARD_BOX_GRANT
): number {
  let granted = 0;
  while (granted < count && state.cardBox.length < MAX_CARD_BOX_SIZE) {
    let nextCard = state.queue.shift();
    if (!nextCard && state.deck.length > 0) {
      nextCard = state.deck[state.roundDrawCursor % state.deck.length];
      state.roundDrawCursor++;
    }
    if (!nextCard) break;
    state.cardBox.push(nextCard);
    granted++;
  }
  return granted;
}

export function previewNextPlayerSpawnPointIndex(state: Pick<LaneBattleState, 'units' | 'westIslands' | 'activeWestIsland'>): number {
  const island = findWestIslandState(state, state.activeWestIsland);
  const cursor = ((island?.nextSpawnPointCursor ?? 0) % PLAYER_MAP_SPAWN_POINTS.length + PLAYER_MAP_SPAWN_POINTS.length) % PLAYER_MAP_SPAWN_POINTS.length;
  const allies = state.units.filter((u) => u.faction === 'allies' && u.hp > 0);

  let bestIdx = cursor;
  let bestCount = Infinity;
  for (let step = 0; step < PLAYER_MAP_SPAWN_POINTS.length; step++) {
    const idx = (cursor + step) % PLAYER_MAP_SPAWN_POINTS.length;
    const pt = PLAYER_MAP_SPAWN_POINTS[idx];
    let nearCount = 0;
    for (let j = 0; j < allies.length; j++) {
      if (Math.hypot(allies[j].x - pt.x, allies[j].z - pt.z) <= 4.4) {
        nearCount++;
      }
    }
    if (nearCount < bestCount) {
      bestCount = nearCount;
      bestIdx = idx;
      if (nearCount === 0) break;
    }
  }
  return bestIdx;
}

export function selectNextPlayerSpawnPoint(state: LaneBattleState): {
  pointIndex: number;
  x: number;
  z: number;
} {
  const pointIndex = previewNextPlayerSpawnPointIndex(state);
  const pt = PLAYER_MAP_SPAWN_POINTS[pointIndex] ?? PLAYER_MAP_SPAWN_POINTS[0];
  const island = findWestIslandState(state, state.activeWestIsland);
  if (island) {
    island.nextSpawnPointCursor = (pointIndex + 1) % PLAYER_MAP_SPAWN_POINTS.length;
  }

  const allies = state.units.filter((u) => u.faction === 'allies' && u.hp > 0);
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2.2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.8;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2.2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2.2;

  const isClear = (cx: number, cz: number, minDist = 2.4): boolean => {
    for (let i = 0; i < allies.length; i++) {
      if (Math.hypot(allies[i].x - cx, allies[i].z - cz) < minDist) {
        return false;
      }
    }
    return true;
  };

  if (isClear(pt.x, pt.z, 2.2)) {
    return { pointIndex, x: pt.x, z: pt.z };
  }

  // Spread units in staggered rings around the chosen spawn point so they never pile onto identical coordinates
  for (let ring = 1; ring <= 4; ring++) {
    const radius = 2.6 + (ring - 1) * 1.9;
    const steps = 6 + ring * 2;
    for (let s = 0; s < steps; s++) {
      const angle = (s / steps) * Math.PI * 2 + pointIndex * 0.78;
      const cx = Math.max(minX, Math.min(maxX, pt.x + Math.cos(angle) * radius));
      const cz = Math.max(minZ, Math.min(maxZ, pt.z + Math.sin(angle) * radius));
      if (isClear(cx, cz, 2.1)) {
        return { pointIndex, x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)) };
      }
    }
  }

  return { pointIndex, x: pt.x, z: pt.z };
}

// Equal symmetric spacing inside usable PLAYER_DEPLOYMENT_ZONE (x in [-60.0, -28.3], center -44.15; z in [-10.67, 10.67], center 0)
const ZONE_CENTER_X = -44.15;
const SECTION_COLUMN_CENTERS_X = [-31.1, -39.8, -48.5, -57.2] as const;
const LINE_COLS_X = [-29.45, -39.25, -49.05, -58.85] as const;
const VLINE_Z = [-9.0, -3.0, 3.0, 9.0] as const;
const HLINE_ROW_Z = [-3.0, 3.0, -9.0, 9.0] as const;
const TWO_ROW_Z = [-6.3, 6.3] as const;
const THREE_ROW_Z = [-8.4, 0, 8.4] as const;
const DIAMOND_WING_Z = [-7.8, 7.8] as const;

function clampToDeploymentSafeBounds(rawX: number, rawZ: number): { x: number; z: number } {
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;
  return {
    x: Number(Math.max(minX, Math.min(maxX, rawX)).toFixed(2)),
    z: Number(Math.max(minZ, Math.min(maxZ, rawZ)).toFixed(2)),
  };
}

export function getFormationSlotCoordinates(
  formation: SquadFormationId,
  sectionIndex: number,
  slotIndex: number
): { x: number; z: number } {
  const sec =
    ((Math.floor(sectionIndex) % DROP_ZONE_SECTION_COUNT) + DROP_ZONE_SECTION_COUNT) %
    DROP_ZONE_SECTION_COUNT;
  const sl =
    ((Math.floor(slotIndex) % DROP_ZONE_SLOTS_PER_SECTION) + DROP_ZONE_SLOTS_PER_SECTION) %
    DROP_ZONE_SLOTS_PER_SECTION;

  let rawX: number = ZONE_CENTER_X;
  let rawZ = 0;

  if (formation === 'horizontal_line') {
    rawX = LINE_COLS_X[sl];
    rawZ = HLINE_ROW_Z[sec];
  } else if (formation === 'vertical_line') {
    rawX = LINE_COLS_X[sec];
    rawZ = VLINE_Z[sl];
  } else if (formation === 'three_front_one_back') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl < 3) {
      rawX = cx + 2.15;
      rawZ = THREE_ROW_Z[sl];
    } else {
      rawX = cx - 2.15;
      rawZ = 0;
    }
  } else if (formation === 'one_front_three_back') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl === 0) {
      rawX = cx + 2.15;
      rawZ = 0;
    } else {
      rawX = cx - 2.15;
      rawZ = THREE_ROW_Z[sl - 1];
    }
  } else if (formation === 'diamond') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl === 0) {
      rawX = cx + 2.15;
      rawZ = 0;
    } else if (sl === 1 || sl === 2) {
      rawX = cx;
      rawZ = DIAMOND_WING_Z[sl - 1];
    } else {
      rawX = cx - 2.15;
      rawZ = 0;
    }
  } else {
    // 'two_front_two_back'
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    rawX = sl < 2 ? cx + 2.15 : cx - 2.15;
    rawZ = TWO_ROW_Z[sl % 2];
  }

  return clampToDeploymentSafeBounds(rawX, rawZ);
}

/**
 * Computes evenly distributed, center-balanced formation positions across the entire
 * PLAYER_DEPLOYMENT_ZONE for any active army size N (1..16+).
 */
export function getBalancedArmyFormationTargets(
  formation: SquadFormationId,
  totalCount: number
): Array<{ x: number; z: number }> {
  const n = Math.max(0, Math.floor(totalCount));
  if (n === 0) return [];

  const capped = Math.min(n, DROP_ZONE_TOTAL_SLOTS);
  const groupCount = Math.ceil(capped / DROP_ZONE_SLOTS_PER_SECTION);
  const baseSize = Math.floor(capped / groupCount);
  const extraCount = capped % groupCount;

  const colCentersByCount: Record<number, readonly number[]> = {
    1: [ZONE_CENTER_X],
    2: [-36.2, -52.1],
    3: [-32.65, ZONE_CENTER_X, -55.65],
    4: SECTION_COLUMN_CENTERS_X,
  };
  const vlineColsByCount: Record<number, readonly number[]> = {
    1: [ZONE_CENTER_X],
    2: [-36.2, -52.1],
    3: [-32.65, ZONE_CENTER_X, -55.65],
    4: LINE_COLS_X,
  };
  const hlineRowsByCount: Record<number, readonly number[]> = {
    1: [0],
    2: [-5.3, 5.3],
    3: [-8.0, 0, 8.0],
    4: HLINE_ROW_Z,
  };
  const halfDepthByCount: Record<number, number> = {
    1: 7.95,
    2: 3.6,
    3: 2.6,
    4: 2.15,
  };
  const diamondHalfByCount: Record<number, number> = {
    1: 10.65,
    2: 3.8,
    3: 2.6,
    4: 2.15,
  };

  const hlineCols2 = [-34.35, -53.95] as const;
  const hlineCols3 = [-31.1, ZONE_CENTER_X, -57.2] as const;

  const cols = colCentersByCount[groupCount] ?? SECTION_COLUMN_CENTERS_X;
  const vlineCols = vlineColsByCount[groupCount] ?? LINE_COLS_X;
  const hlineRows = hlineRowsByCount[groupCount] ?? HLINE_ROW_Z;
  const halfX = halfDepthByCount[groupCount] ?? 2.15;
  const diamondHalfX = diamondHalfByCount[groupCount] ?? 2.15;

  const targets: Array<{ x: number; z: number }> = [];

  for (let g = 0; g < groupCount; g++) {
    const k = baseSize + (g < extraCount ? 1 : 0);
    const cx = cols[g] ?? ZONE_CENTER_X;
    const vx = vlineCols[g] ?? ZONE_CENTER_X;
    const hz = hlineRows[g] ?? 0;

    for (let j = 0; j < k; j++) {
      let rawX: number = cx;
      let rawZ = 0;

      if (k === 1) {
        rawX = formation === 'horizontal_line' ? ZONE_CENTER_X : formation === 'vertical_line' ? vx : cx;
        rawZ = formation === 'horizontal_line' ? hz : 0;
      } else if (k === 2) {
        if (formation === 'horizontal_line') {
          rawX = hlineCols2[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = TWO_ROW_Z[j];
        } else if (formation === 'two_front_two_back') {
          rawX = cx;
          rawZ = TWO_ROW_Z[j];
        } else if (formation === 'diamond') {
          rawX = cx + (j === 0 ? diamondHalfX : -diamondHalfX);
          rawZ = 0;
        } else {
          // 3-1 or 1-3 with 2 units: clear front/back balance
          rawX = cx + (j === 0 ? halfX : -halfX);
          rawZ = 0;
        }
      } else if (k === 3) {
        if (formation === 'horizontal_line') {
          rawX = hlineCols3[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = THREE_ROW_Z[j];
        } else if (formation === 'three_front_one_back') {
          if (j < 2) {
            rawX = cx + halfX;
            rawZ = TWO_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        } else if (formation === 'one_front_three_back') {
          if (j === 0) {
            rawX = cx + halfX;
            rawZ = 0;
          } else {
            rawX = cx - halfX;
            rawZ = TWO_ROW_Z[j - 1];
          }
        } else if (formation === 'diamond') {
          if (j === 0) {
            rawX = cx + diamondHalfX;
            rawZ = 0;
          } else {
            rawX = cx - diamondHalfX;
            rawZ = DIAMOND_WING_Z[j - 1];
          }
        } else {
          // 2-2 with 3 units: 2 front, 1 centered back
          if (j < 2) {
            rawX = cx + halfX;
            rawZ = TWO_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        }
      } else {
        // k === 4
        if (formation === 'horizontal_line') {
          rawX = LINE_COLS_X[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = VLINE_Z[j];
        } else if (formation === 'three_front_one_back') {
          if (j < 3) {
            rawX = cx + halfX;
            rawZ = THREE_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        } else if (formation === 'one_front_three_back') {
          if (j === 0) {
            rawX = cx + halfX;
            rawZ = 0;
          } else {
            rawX = cx - halfX;
            rawZ = THREE_ROW_Z[j - 1];
          }
        } else if (formation === 'diamond') {
          if (j === 0) {
            rawX = cx + diamondHalfX;
            rawZ = 0;
          } else if (j === 1 || j === 2) {
            rawX = cx;
            rawZ = DIAMOND_WING_Z[j - 1];
          } else {
            rawX = cx - diamondHalfX;
            rawZ = 0;
          }
        } else {
          rawX = j < 2 ? cx + halfX : cx - halfX;
          rawZ = TWO_ROW_Z[j % 2];
        }
      }

      targets.push(clampToDeploymentSafeBounds(rawX, rawZ));
    }
  }

  // Overflow beyond 16 units (fallback grid offsets around existing targets)
  for (let extra = DROP_ZONE_TOTAL_SLOTS; extra < n; extra++) {
    const anchor = targets[extra % targets.length];
    const ring = Math.floor(extra / DROP_ZONE_TOTAL_SLOTS);
    const angle = ((extra % 8) / 8) * Math.PI * 2 + 0.4;
    targets.push(
      clampToDeploymentSafeBounds(
        anchor.x + Math.cos(angle) * (2.6 + ring * 1.4),
        anchor.z + Math.sin(angle) * (2.6 + ring * 1.4)
      )
    );
  }

  return targets;
}

export interface FormationPreviewPad {
  x: number;
  z: number;
  isNextSpawn: boolean;
}

/**
 * Returns upcoming unplaced spawn preview pads aligned with the active balanced formation.
 * Placed characters have their own ground rings directly following their live coordinates.
 */
export function previewFormationSpawnPads(
  state: Pick<LaneBattleState, 'units' | 'activeFormation'>,
  includeNextWhenOverFour: boolean
): FormationPreviewPad[] {
  const allies = state.units.filter(
    (u) =>
      u.faction === 'allies' &&
      u.hp > 0 &&
      u.squadSectionIndex !== 4 &&
      !u.combat.isDuwendeGuard &&
      !isNoncombatantMaker(u)
  );
  if (allies.length >= DROP_ZONE_TOTAL_SLOTS) {
    return [];
  }

  if (allies.length === 0) {
    const fourTargets = getBalancedArmyFormationTargets(state.activeFormation, 4);
    return fourTargets.map((pt, idx) => ({
      x: pt.x,
      z: pt.z,
      isNextSpawn: idx === 0,
    }));
  }

  if (allies.length < 4) {
    // Show upcoming pads up to 4 total slots without overlapping already-placed characters
    const fourTargets = getBalancedArmyFormationTargets(state.activeFormation, 4);
    const unused = fourTargets.filter((pt) =>
      allies.every((u) => Math.hypot(u.x - pt.x, u.z - pt.z) >= 2.2)
    );
    const needed = 4 - allies.length;
    const picked = unused.slice(0, needed);
    return picked.map((pt, idx) => ({
      x: pt.x,
      z: pt.z,
      isNextSpawn: idx === 0,
    }));
  }

  if (!includeNextWhenOverFour) {
    return [];
  }

  const nextTotal = Math.min(DROP_ZONE_TOTAL_SLOTS, allies.length + 1);
  const nextTargets = getBalancedArmyFormationTargets(state.activeFormation, nextTotal);
  const nextCandidate = nextTargets[nextTargets.length - 1];
  return nextCandidate ? [{ x: nextCandidate.x, z: nextCandidate.z, isNextSpawn: true }] : [];
}

function resolveClearDeploymentCoord(
  tx: number,
  tz: number,
  occupiedCoords: ReadonlyArray<{ x: number; z: number }>,
  minDist = 1.95
): { x: number; z: number } {
  if (occupiedCoords.every((c) => Math.hypot(c.x - tx, c.z - tz) >= minDist)) {
    return clampToDeploymentSafeBounds(tx, tz);
  }
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;
  for (let ring = 1; ring <= 5; ring++) {
    const rad = 2.2 + (ring - 1) * 1.6;
    const steps = 6 + ring * 2;
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2;
      const cx = Math.max(minX, Math.min(maxX, tx + Math.cos(ang) * rad));
      const cz = Math.max(minZ, Math.min(maxZ, tz + Math.sin(ang) * rad));
      if (occupiedCoords.every((c) => Math.hypot(c.x - cx, c.z - cz) >= minDist)) {
        return { x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)) };
      }
    }
  }
  return clampToDeploymentSafeBounds(tx, tz);
}

function getSortedFormationOrder(units: readonly LaneUnitEntity[]): LaneUnitEntity[] {
  return [...units]
    .map((u, originalIdx) => ({ u, originalIdx }))
    .sort((a, b) => {
      const keyA =
        (a.u.squadSectionIndex ?? DROP_ZONE_SECTION_COUNT) * DROP_ZONE_SLOTS_PER_SECTION +
        (a.u.squadSlotIndex ?? DROP_ZONE_SLOTS_PER_SECTION);
      const keyB =
        (b.u.squadSectionIndex ?? DROP_ZONE_SECTION_COUNT) * DROP_ZONE_SLOTS_PER_SECTION +
        (b.u.squadSlotIndex ?? DROP_ZONE_SLOTS_PER_SECTION);
      if (keyA !== keyB) return keyA - keyB;
      return a.originalIdx - b.originalIdx;
    })
    .map((entry) => entry.u);
}

export interface FormationMoveRecord {
  uid: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

function applyBalancedFormationToUnitList(
  units: LaneUnitEntity[],
  lanes: readonly BattleLane[],
  formation: SquadFormationId,
  recordMoves: boolean,
  respectManualPlacement: boolean
): FormationMoveRecord[] {
  const allies = units.filter(
    (u) =>
      u.faction === 'allies' &&
      u.hp > 0 &&
      u.squadSectionIndex !== 4 &&
      !u.combat.isDuwendeGuard &&
      !isNoncombatantMaker(u)
  );
  if (allies.length === 0) return [];

  if (!respectManualPlacement) {
    for (let i = 0; i < allies.length; i++) {
      allies[i].manuallyPlaced = false;
    }
  }

  const fixedUnits = allies.filter((u) => Boolean(u.manuallyPlaced));
  const formationUnits = getSortedFormationOrder(allies.filter((u) => !u.manuallyPlaced));
  const targets = getBalancedArmyFormationTargets(formation, formationUnits.length);

  const usedCoords: Array<{ x: number; z: number }> = fixedUnits.map((u) => ({
    x: u.x,
    z: u.z,
  }));
  const moved: FormationMoveRecord[] = [];

  for (let idx = 0; idx < formationUnits.length; idx++) {
    const u = formationUnits[idx];
    const prevX = u.x;
    const prevZ = u.z;
    const target = targets[idx] ?? { x: ZONE_CENTER_X, z: 0 };
    const resolved = resolveClearDeploymentCoord(target.x, target.z, usedCoords, 1.95);
    usedCoords.push(resolved);
    u.x = resolved.x;
    u.z = resolved.z;
    u.y = getBattleLaneGroundY(u.x, u.z);
    u.heading = Math.PI / 2;
    const lane = getLaneAtPosition(lanes, u.x, u.z);
    if (lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)) {
      u.laneIndex = lane.laneIndex;
    }
    u.startX = u.x;
    u.startY = u.y;
    u.startZ = u.z;
    u.startHeading = u.heading;
    u.startLaneIndex = u.laneIndex;
    if (recordMoves && (Math.abs(resolved.x - prevX) > 0.01 || Math.abs(resolved.z - prevZ) > 0.01)) {
      moved.push({
        uid: u.uid,
        fromX: prevX,
        fromZ: prevZ,
        toX: resolved.x,
        toZ: resolved.z,
      });
    }
  }

  return moved;
}

export function setSquadFormation(
  state: LaneBattleState,
  formation: SquadFormationId
): {
  ok: boolean;
  reason?: 'finished' | 'not_player_prep' | 'buff_pending';
  moved: FormationMoveRecord[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished', moved: [] };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep', moved: [] };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending', moved: [] };
  }

  state.activeFormation = formation;
  const moved = applyBalancedFormationToUnitList(
    state.units,
    state.lanes,
    formation,
    true,
    false
  );
  for (const u of state.units) {
    syncLeaderMiniaturesAnchor(state, u);
  }
  for (const isl of state.westIslands) {
    if (isl.index === state.activeWestIsland) continue;
    applyBalancedFormationToUnitList(isl.units, isl.lanes, formation, false, false);
    for (const u of isl.units) {
      syncLeaderMiniaturesAnchor({ lanes: isl.lanes, miniatures: isl.miniatures, phase: state.phase }, u);
    }
  }

  return { ok: true, moved };
}

export function deployHandCardDirectToMap(
  state: LaneBattleState,
  handIndex: number,
  worldX?: number,
  worldZ?: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'insufficient_pearls';
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
  spawnPointIndex?: number;
  slot?: CardDropZoneSlot;
  moved?: FormationMoveRecord[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = cardId;
  const isMythic = isMythicHeroId(unitId);
  if (isMythic) {
    const mythicCheck = validateMythicDeployment(state, unitId);
    if (!mythicCheck.ok) {
      return { ok: false, reason: mythicCheck.reason };
    }
  } else {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
    if (!limitCheck.ok) {
      return { ok: false, reason: limitCheck.reason };
    }
  }
  const effectiveCost = getEffectiveUnitCost(state, unitId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const hasManualCoords =
    typeof worldX === 'number' &&
    Number.isFinite(worldX) &&
    typeof worldZ === 'number' &&
    Number.isFinite(worldZ);

  const isMaker = !isMythic && getUnitDefinition(unitId).unitClass === 'makers';
  const spawnMeta = selectNextPlayerSpawnPoint(state);

  if (isMaker) {
    let targetMakerSlot = state.makerSlots.find((s) => s.unitId === null) ?? null;
    if (!targetMakerSlot) {
      targetMakerSlot = state.makerSlots.find((s) => s.deployed && s.uid === null) ?? null;
    }
    const existingMakersCount = state.units.filter(
      (u) => u.faction === 'allies' && u.unitClass === 'makers'
    ).length;
    const buildingSlot = state.lanes[0]?.buildingSlots[0];
    const clampedManual = hasManualCoords
      ? clampToDeploymentSafeBounds(worldX!, worldZ!)
      : null;
    const workX = clampedManual
      ? clampedManual.x
      : (buildingSlot?.center.x ?? -72) + 5.8;
    const workZ = clampedManual
      ? clampedManual.z
      : (buildingSlot?.center.z ?? 0) + ((existingMakersCount % 4) - 1.5) * 3.0;

    state.pearls -= effectiveCost;
    const cardCode = state.handCardCodes[handIndex] ?? undefined;
    state.queue.push(unitId);
    state.hand[handIndex] = null;
    state.handCardCodes[handIndex] = null;

    const spawned = createUnitEntity(state, unitId, 'allies', 0, workX, workZ);
    spawned.x = Number(workX.toFixed(2));
    spawned.z = Number(workZ.toFixed(2));
    spawned.y = getBattleLaneGroundY(spawned.x, spawned.z);
    spawned.heading = Math.atan2(
      (buildingSlot?.center.x ?? -72) - spawned.x,
      (buildingSlot?.center.z ?? 0) - spawned.z
    );
    spawned.squadSectionIndex = 4;
    spawned.squadSlotIndex = targetMakerSlot?.slotIndex ?? existingMakersCount;
    spawned.manuallyPlaced = true;
    if (cardCode) spawned.cardCode = cardCode;
    state.units.push(spawned);

    if (targetMakerSlot) {
      targetMakerSlot.uid = null;
      targetMakerSlot.unitId = unitId;
      targetMakerSlot.costPaid = effectiveCost;
      targetMakerSlot.deployed = true;
      targetMakerSlot.cardCode = cardCode;
    }

    return {
      ok: true,
      spawned,
      spawnPointIndex: spawnMeta.pointIndex,
      slot: targetMakerSlot ?? undefined,
      moved: [],
    };
  }

  // Record played unit/mythic card into the matching Card Drop Zone slot (section 3 for Mythics, 0..2 for regular units)
  const slotCandidates = isMythic
    ? state.dropZoneSlots.filter((s) => s.sectionIndex === 3)
    : state.dropZoneSlots.filter((s) => s.sectionIndex < 3);
  let targetSlot = slotCandidates.find((s) => s.unitId === null) ?? null;
  if (!targetSlot) {
    targetSlot = slotCandidates.find((s) => s.deployed && s.uid === null) ?? null;
  }
  const secIdx = isMythic ? 3 : targetSlot?.sectionIndex ?? spawnMeta.pointIndex;
  const slotIdx =
    targetSlot?.slotIndex ??
    (state.units.filter((u) => u.faction === 'allies' && u.unitClass !== 'makers').length %
      DROP_ZONE_SLOTS_PER_SECTION);

  const manualTarget = hasManualCoords
    ? clampToDeploymentSafeBounds(worldX!, worldZ!)
    : { x: ZONE_CENTER_X, z: 0 };
  const targetLaneIndex: LaneIndex = hasManualCoords
    ? ((getLaneAtPosition(state.lanes, manualTarget.x, manualTarget.z)?.laneIndex ?? 0) as LaneIndex)
    : 0;

  const res = deployHandCard(state, handIndex, targetLaneIndex, manualTarget.x, manualTarget.z);
  if (!res.ok || !res.spawned) {
    return res;
  }

  res.spawned.squadSectionIndex = secIdx;
  res.spawned.squadSlotIndex = slotIdx;
  res.spawned.manuallyPlaced = hasManualCoords;

  if (targetSlot) {
    targetSlot.uid = null;
    targetSlot.unitId = unitId;
    targetSlot.costPaid = effectiveCost;
    targetSlot.deployed = true;
    targetSlot.cardCode = res.spawned.cardCode;
  }

  const allMoved = applyBalancedFormationToUnitList(
    state.units,
    state.lanes,
    state.activeFormation,
    true,
    true
  );
  for (const u of state.units) {
    syncLeaderMiniaturesAnchor(state, u);
  }
  const moved = allMoved.filter((m) => m.uid !== res.spawned!.uid);

  return {
    ok: true,
    spawned: res.spawned,
    spawnedMiniatures: res.spawnedMiniatures,
    spawnPointIndex: spawnMeta.pointIndex,
    slot: targetSlot ?? undefined,
    moved,
  };
}

export function putCardInSlotAndSpawnToMap(
  state: LaneBattleState,
  handIndex: number,
  sectionIndex: number,
  preferredSlotIndex?: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'section_full'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'insufficient_pearls';
  slot?: CardDropZoneSlot;
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
  spawnPointIndex?: number;
  moved?: FormationMoveRecord[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = cardId;
  if (sectionIndex < 0 || sectionIndex >= DROP_ZONE_SECTION_COUNT) {
    return { ok: false, reason: 'invalid_slot' };
  }

  let targetSlot: CardDropZoneSlot | null = null;
  if (
    preferredSlotIndex !== undefined &&
    preferredSlotIndex >= 0 &&
    preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
  ) {
    const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
    if (candidate && candidate.unitId === null) {
      targetSlot = candidate;
    }
  }
  if (!targetSlot) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      const candidate = getDropZoneSlot(state, sectionIndex, k);
      if (candidate && candidate.unitId === null) {
        targetSlot = candidate;
        break;
      }
    }
  }
  if (!targetSlot) {
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
    ) {
      const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
      if (candidate && candidate.uid === null && candidate.deployed) {
        targetSlot = candidate;
      }
    }
    if (!targetSlot) {
      for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
        const candidate = getDropZoneSlot(state, sectionIndex, k);
        if (candidate && candidate.uid === null && candidate.deployed) {
          targetSlot = candidate;
          break;
        }
      }
    }
  }
  if (!targetSlot) {
    return { ok: false, reason: 'section_full' };
  }

  if (isMythicHeroId(unitId)) {
    const mythicCheck = validateMythicDeployment(state, unitId);
    if (!mythicCheck.ok) {
      return { ok: false, reason: mythicCheck.reason };
    }
  } else {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
    if (!limitCheck.ok) {
      return { ok: false, reason: limitCheck.reason };
    }
  }

  const effectiveCost = getEffectiveUnitCost(state, unitId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const spawnMeta = selectNextPlayerSpawnPoint(state);
  const deployRes = deployHandCard(state, handIndex, 0, ZONE_CENTER_X, 0);
  if (!deployRes.ok || !deployRes.spawned) {
    return { ok: false, reason: deployRes.reason };
  }

  deployRes.spawned.squadSectionIndex = targetSlot.sectionIndex;
  deployRes.spawned.squadSlotIndex = targetSlot.slotIndex;
  deployRes.spawned.manuallyPlaced = false;

  targetSlot.uid = null;
  targetSlot.unitId = unitId;
  targetSlot.costPaid = effectiveCost;
  targetSlot.deployed = true;
  targetSlot.cardCode = deployRes.spawned.cardCode;

  // Auto-attach staged Tool/Food equipment card waiting in the paired 5+section slot
  const pairedEquipSlot = state.toolFoodSlots.find(
    (s) =>
      s.sectionIndex === 5 + targetSlot!.sectionIndex &&
      s.slotIndex === targetSlot!.slotIndex &&
      s.unitId !== null &&
      !s.deployed
  );
  if (pairedEquipSlot && pairedEquipSlot.unitId && isEquipmentCardId(pairedEquipSlot.unitId)) {
    const attachRes = equipItemOnUnit(state, pairedEquipSlot.unitId, deployRes.spawned);
    if (attachRes.ok) {
      pairedEquipSlot.uid = null;
      pairedEquipSlot.deployed = true;
      pairedEquipSlot.attachedToUnitUid = deployRes.spawned.uid;
    }
  }

  const allMoved = applyBalancedFormationToUnitList(
    state.units,
    state.lanes,
    state.activeFormation,
    true,
    true
  );
  for (const u of state.units) {
    syncLeaderMiniaturesAnchor(state, u);
  }
  const moved = allMoved.filter((m) => m.uid !== deployRes.spawned!.uid);

  return {
    ok: true,
    slot: targetSlot,
    spawned: deployRes.spawned,
    spawnedMiniatures: deployRes.spawnedMiniatures,
    spawnPointIndex: spawnMeta.pointIndex,
    moved,
  };
}

export function placeMakerCardInSlot(
  state: LaneBattleState,
  handIndex: number,
  makerSlotIndex: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'not_maker'
    | 'section_full'
    | 'insufficient_pearls';
  slot?: CardDropZoneSlot;
  spawned?: LaneUnitEntity;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || isEquipmentCardId(cardId) || isMythicHeroId(cardId)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = cardId;
  if (getUnitDefinition(unitId).unitClass !== 'makers') {
    return { ok: false, reason: 'not_maker' };
  }
  const targetSlot = state.makerSlots[makerSlotIndex];
  if (!targetSlot) {
    return { ok: false, reason: 'invalid_slot' };
  }
  if (targetSlot.unitId !== null) {
    return { ok: false, reason: 'section_full' };
  }

  const effectiveCost = getEffectiveUnitCost(state, unitId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const buildingSlot = state.lanes[0]?.buildingSlots[0];
  const existingMakersCount = state.units.filter(
    (u) => u.faction === 'allies' && u.unitClass === 'makers'
  ).length;
  const workX = (buildingSlot?.center.x ?? -72) + 5.8;
  const workZ = (buildingSlot?.center.z ?? 0) + ((existingMakersCount % 4) - 1.5) * 2.6;

  state.pearls -= effectiveCost;
  const cardCode = state.handCardCodes[handIndex] ?? undefined;
  state.queue.push(unitId);
  state.hand[handIndex] = null;
  state.handCardCodes[handIndex] = null;

  const spawned = createUnitEntity(state, unitId, 'allies', 0, workX, workZ);
  spawned.x = Number(workX.toFixed(2));
  spawned.z = Number(workZ.toFixed(2));
  spawned.y = getBattleLaneGroundY(spawned.x, spawned.z);
  spawned.heading = Math.atan2(
    (buildingSlot?.center.x ?? -72) - spawned.x,
    (buildingSlot?.center.z ?? 0) - spawned.z
  );
  spawned.squadSectionIndex = 4;
  spawned.squadSlotIndex = makerSlotIndex;
  spawned.manuallyPlaced = true;
  if (cardCode) spawned.cardCode = cardCode;
  state.units.push(spawned);

  targetSlot.uid = null;
  targetSlot.unitId = unitId;
  targetSlot.costPaid = effectiveCost;
  targetSlot.deployed = true;
  targetSlot.cardCode = cardCode;

  return { ok: true, slot: targetSlot, spawned };
}

export function repositionPlayerUnitInZone(
  state: LaneBattleState,
  unitUid: string,
  worldX: number,
  worldZ: number
): {
  ok: boolean;
  reason?: 'finished' | 'not_player_prep' | 'buff_pending' | 'unit_not_found';
  unit?: LaneUnitEntity;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const unit = state.units.find(
    (u) => u.uid === unitUid && u.faction === 'allies' && u.hp > 0
  );
  if (!unit) {
    return { ok: false, reason: 'unit_not_found' };
  }

  const minX = unit.unitClass === 'makers' ? -74 : PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const clampedX = Math.max(
    minX,
    Math.min(PLAYER_DEPLOYMENT_ZONE.maxX - 1.5, worldX)
  );
  const clampedZ = Math.max(
    PLAYER_DEPLOYMENT_ZONE.minZ + 2,
    Math.min(PLAYER_DEPLOYMENT_ZONE.maxZ - 2, worldZ)
  );
  const lane = getLaneAtPosition(state.lanes, clampedX, clampedZ);
  unit.x = Number(clampedX.toFixed(2));
  unit.z = Number(clampedZ.toFixed(2));
  unit.y = getBattleLaneGroundY(unit.x, unit.z);
  unit.manuallyPlaced = true;
  if (lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)) {
    unit.laneIndex = lane.laneIndex;
  }
  unit.startX = unit.x;
  unit.startY = unit.y;
  unit.startZ = unit.z;
  unit.startLaneIndex = unit.laneIndex;
  syncLeaderMiniaturesAnchor(state, unit);

  return { ok: true, unit };
}

export function createEmptyDropZoneSlots(): CardDropZoneSlot[] {
  const slots: CardDropZoneSlot[] = [];
  for (let s = 0; s < DROP_ZONE_SECTION_COUNT; s++) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      slots.push({
        sectionIndex: s,
        slotIndex: k,
        uid: null,
        unitId: null,
        costPaid: 0,
        deployed: false,
      });
    }
  }
  return slots;
}

export function createEmptyMakerSlots(): CardDropZoneSlot[] {
  const slots: CardDropZoneSlot[] = [];
  for (let k = 0; k < 3; k++) {
    slots.push({
      sectionIndex: 4,
      slotIndex: k,
      uid: null,
      unitId: null,
      costPaid: 0,
      deployed: false,
    });
  }
  return slots;
}

export function createEmptyToolFoodSlots(): CardDropZoneSlot[] {
  const slots: CardDropZoneSlot[] = [];
  for (let col = 0; col < 3; col++) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      slots.push({
        sectionIndex: 5 + col,
        slotIndex: k,
        uid: null,
        unitId: null,
        costPaid: 0,
        deployed: false,
        attachedToUnitUid: null,
      });
    }
  }
  return slots;
}

export function getDropZoneSlot(
  state: Pick<LaneBattleState, 'dropZoneSlots'>,
  sectionIndex: number,
  slotIndex: number
): CardDropZoneSlot | null {
  if (
    sectionIndex < 0 ||
    sectionIndex >= DROP_ZONE_SECTION_COUNT ||
    slotIndex < 0 ||
    slotIndex >= DROP_ZONE_SLOTS_PER_SECTION
  ) {
    return null;
  }
  return state.dropZoneSlots[sectionIndex * DROP_ZONE_SLOTS_PER_SECTION + slotIndex] ?? null;
}

export function recomputeUnitStatsWithEquipment(
  unit: LaneUnitEntity,
  mods: ComputedBuffModifiers,
  adjustHpByMaxDelta = false
): void {
  if (isNoncombatantMaker(unit) && !unit.combat.isDuwendeGuard) return;
  const statScale = unit.combat.isMiniature ? 0.25 : 1.0;
  const baseHp = unit.originalBaseMaxHp * statScale;
  const baseAtk = unit.originalBaseAttack * statScale;
  const prevMaxHp = unit.maxHp;

  let equipHpPct = 0;
  let equipAtkPct = 0;
  if (unit.equippedItemId === 'nilagang_itlog') equipHpPct += 0.1;
  else if (unit.equippedItemId === 'puto') equipHpPct += 0.05;
  if (unit.equippedItemId === 'chicken_adobo') equipAtkPct += 0.1;
  else if (unit.equippedItemId === 'bibingka') equipAtkPct += 0.05;

  const nextMaxHp = Math.max(
    1,
    Number((baseHp * mods.maxHpMultiplier + baseHp * equipHpPct).toFixed(2))
  );
  unit.maxHp = nextMaxHp;
  if (adjustHpByMaxDelta) {
    const hpGain = Math.max(0, Number((nextMaxHp - prevMaxHp).toFixed(2)));
    unit.hp = Math.min(unit.maxHp, Number((unit.hp + hpGain).toFixed(2)));
  } else {
    unit.hp = Math.min(unit.maxHp, unit.hp);
  }

  const nextAttack = Math.max(
    0.25,
    Number((baseAtk * mods.attackMultiplier + baseAtk * equipAtkPct).toFixed(2))
  );
  unit.attack = nextAttack;
  unit.combat.baseAttack = nextAttack;

  const profile = getUnitTacticalProfile(unit.unitId, unit.faction);
  unit.defense = Math.round((profile.stats.defense + mods.defenseBonus) * statScale);
  unit.speed = Number((unit.originalBaseSpeed * mods.speedMultiplier).toFixed(2));
  unit.attackRange = unit.originalBaseRange + mods.attackRangeBonus;
  unit.cadenceSec = Math.max(
    0.35,
    Number((unit.originalBaseCadenceSec * mods.cadenceMultiplier).toFixed(2))
  );
}

export type EquipItemFailureReason =
  | 'finished'
  | 'not_player_prep'
  | 'buff_pending'
  | 'invalid_slot'
  | 'not_equipment'
  | 'unit_not_found'
  | 'already_equipped'
  | 'ranged_required'
  | 'healer_required'
  | 'section_full'
  | 'insufficient_pearls';

export function equipItemOnUnit(
  state: LaneBattleState,
  itemId: EquipmentCardId,
  targetUnit: LaneUnitEntity
): { ok: true; healRestored: number } | { ok: false; reason: EquipItemFailureReason } {
  if (
    targetUnit.hp <= 0 ||
    targetUnit.combat.isMiniature ||
    targetUnit.combat.isDuwendeGuard ||
    targetUnit.combat.isSeveredUpperBody
  ) {
    return { ok: false, reason: 'unit_not_found' };
  }
  if (targetUnit.equippedItemId !== null) {
    return { ok: false, reason: 'already_equipped' };
  }
  const compat = checkUnitEquipmentCompatibility(targetUnit.unitId, itemId);
  if (!compat.compatible) {
    return { ok: false, reason: compat.reason ?? 'unit_not_found' };
  }

  targetUnit.equippedItemId = itemId;
  const mods =
    targetUnit.faction === 'allies' ? state.buffModifiers : state.enemyBuffModifiers;
  recomputeUnitStatsWithEquipment(targetUnit, mods, true);

  let healRestored = 0;
  if (itemId === 'pandesal' && targetUnit.hp < targetUnit.maxHp) {
    const prevHp = targetUnit.hp;
    const restoreAmount = targetUnit.maxHp * 0.15;
    targetUnit.hp = Math.min(
      targetUnit.maxHp,
      Number((targetUnit.hp + restoreAmount).toFixed(2))
    );
    healRestored = Number((targetUnit.hp - prevHp).toFixed(2));
  }

  return { ok: true, healRestored };
}

export function applyHandEquipmentToUnit(
  state: LaneBattleState,
  handIndex: number,
  targetUnitUid: string,
  preferredToolFoodSlot?: { sectionIndex: number; slotIndex: number }
): {
  ok: boolean;
  reason?: EquipItemFailureReason;
  itemId?: EquipmentCardId;
  targetUnit?: LaneUnitEntity;
  slot?: CardDropZoneSlot;
  healRestored?: number;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || !isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'not_equipment' };
  }
  const targetUnit = state.units.find(
    (u) =>
      u.uid === targetUnitUid &&
      u.faction === 'allies' &&
      u.hp > 0 &&
      !u.combat.isMiniature &&
      !u.combat.isDuwendeGuard &&
      !u.combat.isSeveredUpperBody
  );
  if (!targetUnit) {
    return { ok: false, reason: 'unit_not_found' };
  }
  if (targetUnit.equippedItemId !== null) {
    return { ok: false, reason: 'already_equipped' };
  }
  const compat = checkUnitEquipmentCompatibility(targetUnit.unitId, cardId);
  if (!compat.compatible) {
    return { ok: false, reason: compat.reason ?? 'unit_not_found' };
  }
  const effectiveCost = getEffectiveUnitCost(state, cardId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const equipRes = equipItemOnUnit(state, cardId, targetUnit);
  if (!equipRes.ok) {
    return { ok: false, reason: equipRes.reason };
  }

  state.pearls -= effectiveCost;
  const cardCode = state.handCardCodes[handIndex] ?? undefined;
  state.hand[handIndex] = null;
  state.handCardCodes[handIndex] = null;

  let slotToMark: CardDropZoneSlot | undefined;
  if (preferredToolFoodSlot) {
    slotToMark = state.toolFoodSlots.find(
      (s) =>
        s.sectionIndex === preferredToolFoodSlot.sectionIndex &&
        s.slotIndex === preferredToolFoodSlot.slotIndex &&
        s.unitId === null
    );
  }
  if (
    !slotToMark &&
    targetUnit.squadSectionIndex !== undefined &&
    targetUnit.squadSectionIndex >= 0 &&
    targetUnit.squadSectionIndex <= 2 &&
    targetUnit.squadSlotIndex !== undefined
  ) {
    slotToMark = state.toolFoodSlots.find(
      (s) =>
        s.sectionIndex === 5 + targetUnit.squadSectionIndex! &&
        s.slotIndex === targetUnit.squadSlotIndex &&
        s.unitId === null
    );
  }
  if (!slotToMark) {
    slotToMark = state.toolFoodSlots.find((s) => s.unitId === null);
  }
  if (slotToMark) {
    slotToMark.uid = null;
    slotToMark.unitId = cardId;
    slotToMark.costPaid = effectiveCost;
    slotToMark.deployed = true;
    slotToMark.attachedToUnitUid = targetUnit.uid;
    slotToMark.cardCode = cardCode;
  }

  return {
    ok: true,
    itemId: cardId,
    targetUnit,
    slot: slotToMark,
    healRestored: equipRes.healRestored,
  };
}

export function putEquipmentCardInToolFoodSlot(
  state: LaneBattleState,
  handIndex: number,
  toolSectionIndex: number,
  preferredSlotIndex?: number
): {
  ok: boolean;
  reason?: EquipItemFailureReason;
  itemId?: EquipmentCardId;
  targetUnit?: LaneUnitEntity;
  slot?: CardDropZoneSlot;
  healRestored?: number;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || !isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'not_equipment' };
  }
  if (toolSectionIndex < 5 || toolSectionIndex > 7) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitSectionCol = toolSectionIndex - 5;

  let chosenSlot: CardDropZoneSlot | undefined;
  if (
    preferredSlotIndex !== undefined &&
    preferredSlotIndex >= 0 &&
    preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
  ) {
    const candidate = state.toolFoodSlots.find(
      (s) => s.sectionIndex === toolSectionIndex && s.slotIndex === preferredSlotIndex
    );
    if (candidate && candidate.unitId === null) {
      chosenSlot = candidate;
    }
  }
  if (!chosenSlot) {
    chosenSlot = state.toolFoodSlots.find(
      (s) => s.sectionIndex === toolSectionIndex && s.unitId === null
    );
  }
  if (!chosenSlot) {
    return { ok: false, reason: 'section_full' };
  }

  const pairedUnit = state.units.find(
    (u) =>
      u.faction === 'allies' &&
      u.hp > 0 &&
      !u.combat.isMiniature &&
      !u.combat.isDuwendeGuard &&
      !u.combat.isSeveredUpperBody &&
      u.squadSectionIndex === unitSectionCol &&
      u.squadSlotIndex === chosenSlot!.slotIndex
  );
  if (pairedUnit) {
    return applyHandEquipmentToUnit(state, handIndex, pairedUnit.uid, {
      sectionIndex: chosenSlot.sectionIndex,
      slotIndex: chosenSlot.slotIndex,
    });
  }

  const pairedDropSlot = getDropZoneSlot(state, unitSectionCol, chosenSlot.slotIndex);
  if (pairedDropSlot && pairedDropSlot.unitId && !isEquipmentCardId(pairedDropSlot.unitId)) {
    const compat = checkUnitEquipmentCompatibility(pairedDropSlot.unitId, cardId);
    if (!compat.compatible) {
      return { ok: false, reason: compat.reason ?? 'unit_not_found' };
    }
  }

  const effectiveCost = getEffectiveUnitCost(state, cardId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  state.pearls -= effectiveCost;
  const cardCode = state.handCardCodes[handIndex] ?? undefined;
  state.hand[handIndex] = null;
  state.handCardCodes[handIndex] = null;

  chosenSlot.uid = `equip-${state.nextEntitySeq++}`;
  chosenSlot.unitId = cardId;
  chosenSlot.costPaid = effectiveCost;
  chosenSlot.deployed = false;
  chosenSlot.attachedToUnitUid = null;
  chosenSlot.cardCode = cardCode;

  return { ok: true, itemId: cardId, slot: chosenSlot };
}

export function dropHandCardToZone(
  state: LaneBattleState,
  handIndex: number,
  sectionIndex: number,
  preferredSlotIndex?: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'section_full'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'insufficient_pearls';
  slot?: CardDropZoneSlot;
  cost?: number;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const cardId = state.hand[handIndex];
  if (!cardId || isEquipmentCardId(cardId)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = cardId;
  if (sectionIndex < 0 || sectionIndex >= DROP_ZONE_SECTION_COUNT) {
    return { ok: false, reason: 'invalid_slot' };
  }

  let targetSlot: CardDropZoneSlot | null = null;
  if (
    preferredSlotIndex !== undefined &&
    preferredSlotIndex >= 0 &&
    preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
  ) {
    const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
    if (candidate && candidate.unitId === null) {
      targetSlot = candidate;
    }
  }
  if (!targetSlot) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      const candidate = getDropZoneSlot(state, sectionIndex, k);
      if (candidate && candidate.unitId === null) {
        targetSlot = candidate;
        break;
      }
    }
  }
  // If all 4 slots in this section already hold cards, allow recycling an already-deployed slot
  if (!targetSlot) {
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
    ) {
      const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
      if (candidate && candidate.uid === null && candidate.deployed) {
        targetSlot = candidate;
      }
    }
    if (!targetSlot) {
      for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
        const candidate = getDropZoneSlot(state, sectionIndex, k);
        if (candidate && candidate.uid === null && candidate.deployed) {
          targetSlot = candidate;
          break;
        }
      }
    }
  }
  if (!targetSlot) {
    return { ok: false, reason: 'section_full' };
  }

  if (isMythicHeroId(unitId)) {
    const mythicCheck = validateMythicDeployment(state, unitId);
    if (!mythicCheck.ok) {
      return { ok: false, reason: mythicCheck.reason };
    }
  } else {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
    if (!limitCheck.ok) {
      return { ok: false, reason: limitCheck.reason };
    }
  }

  const effectiveCost = getEffectiveUnitCost(state, unitId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  state.pearls -= effectiveCost;
  if (isMythicHeroId(unitId)) {
    const reserveIdx = state.mythicalReserve.indexOf(unitId);
    if (reserveIdx !== -1) state.mythicalReserve.splice(reserveIdx, 1);
  }
  const cardCode = state.handCardCodes[handIndex] ?? undefined;
  state.queue.push(unitId);
  state.hand[handIndex] = null;
  state.handCardCodes[handIndex] = null;

  targetSlot.uid = `drop-${state.nextEntitySeq++}`;
  targetSlot.unitId = unitId;
  targetSlot.costPaid = effectiveCost;
  targetSlot.deployed = false;
  targetSlot.cardCode = cardCode;

  return { ok: true, slot: targetSlot, cost: effectiveCost };
}

export function deployDropZoneSlotUnit(
  state: LaneBattleState,
  sectionIndex: number,
  slotIndex: number,
  laneIndex: LaneIndex,
  worldX: number,
  worldZ: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'empty_slot'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'unit_cap_reached'
    | 'type_cap_reached';
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const slot = getDropZoneSlot(state, sectionIndex, slotIndex);
  if (!slot) {
    return { ok: false, reason: 'invalid_slot' };
  }
  if (!slot.unitId || isEquipmentCardId(slot.unitId)) {
    return { ok: false, reason: 'empty_slot' };
  }
  if (!slot.uid || slot.deployed) {
    return { ok: false, reason: 'already_deployed' };
  }
  if (isMythicHeroId(slot.unitId)) {
    const mythicCheck = validateMythicDeployment(state, slot.unitId, {
      sectionIndex,
      slotIndex,
    });
    if (!mythicCheck.ok) {
      return { ok: false, reason: mythicCheck.reason };
    }
  } else {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', slot.unitId, {
      sectionIndex,
      slotIndex,
    });
    if (!limitCheck.ok) {
      return { ok: false, reason: limitCheck.reason };
    }
  }
  const lane = state.lanes[laneIndex];
  if (!lane) {
    return { ok: false, reason: 'invalid_slot' };
  }

  const clampedX = Math.max(
    PLAYER_DEPLOYMENT_ZONE.minX + 2,
    Math.min(PLAYER_DEPLOYMENT_ZONE.maxX - 1.5, worldX)
  );
  const clampedZ = Math.max(lane.bounds.minZ + 2, Math.min(lane.bounds.maxZ - 2, worldZ));

  if (isMythicHeroId(slot.unitId)) {
    const reserveIdx = state.mythicalReserve.indexOf(slot.unitId);
    if (reserveIdx !== -1) state.mythicalReserve.splice(reserveIdx, 1);
  }
  const spawned = createUnitEntity(state, slot.unitId, 'allies', laneIndex, clampedX, clampedZ);
  spawned.cost = slot.costPaid > 0 ? slot.costPaid : spawned.cost;
  spawned.squadSectionIndex = sectionIndex;
  spawned.squadSlotIndex = slotIndex;
  spawned.manuallyPlaced = true;
  state.units.push(spawned);
  const spawnedMiniatures = spawnFrontierMiniaturesForLeader(state, spawned);

  const pairedEquipSlot = state.toolFoodSlots.find(
    (s) =>
      s.sectionIndex === 5 + sectionIndex &&
      s.slotIndex === slotIndex &&
      s.unitId !== null &&
      !s.deployed
  );
  if (pairedEquipSlot && pairedEquipSlot.unitId && isEquipmentCardId(pairedEquipSlot.unitId)) {
    const attachRes = equipItemOnUnit(state, pairedEquipSlot.unitId, spawned);
    if (attachRes.ok) {
      pairedEquipSlot.uid = null;
      pairedEquipSlot.deployed = true;
      pairedEquipSlot.attachedToUnitUid = spawned.uid;
    }
  }

  // Move only the 3D model onto the island; the physical card stays in its slot
  slot.uid = null;
  slot.deployed = true;

  return { ok: true, spawned, spawnedMiniatures };
}

function getAllPlayerUnitsAcrossIslands(state: Pick<LaneBattleState, 'units' | 'westIslands' | 'activeWestIsland'>): LaneUnitEntity[] {
  const all = [...state.units];
  for (const isl of state.westIslands) {
    if (isl.index !== state.activeWestIsland) {
      all.push(...isl.units);
    }
  }
  return all;
}

export function deployMythicHero(
  state: LaneBattleState,
  mythicId: MythicHeroId,
  worldX?: number,
  worldZ?: number
): {
  ok: boolean;
  reason?:
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'not_in_reserve'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | 'insufficient_pearls';
  spawned?: LaneUnitEntity;
  slot?: CardDropZoneSlot;
  moved?: FormationMoveRecord[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const reserveIdx = state.mythicalReserve.indexOf(mythicId);
  if (reserveIdx === -1) {
    return { ok: false, reason: 'not_in_reserve' };
  }
  const deployedMythicsAll = getAllPlayerUnitsAcrossIslands(state).filter(
    (u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId)
  );
  if (deployedMythicsAll.some((u) => u.unitId === mythicId)) {
    return { ok: false, reason: 'already_deployed' };
  }
  if (deployedMythicsAll.length >= MAX_MYTHIC_UNITS_DEPLOYED) {
    return { ok: false, reason: 'mythic_cap_reached' };
  }

  const effectiveCost = getEffectiveUnitCost(state, mythicId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const manualCoords = worldX !== undefined && worldZ !== undefined;
  const clamped = manualCoords
    ? clampToDeploymentSafeBounds(worldX, worldZ)
    : clampToDeploymentSafeBounds(ZONE_CENTER_X, 0);
  const lane = getLaneAtPosition(state.lanes, clamped.x, clamped.z);
  const laneIndex =
    lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)
      ? lane.laneIndex
      : 0;

  // Record in Section 3 Mythic zone slot if one is free
  let targetSlot: CardDropZoneSlot | null = null;
  for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
    const cand = getDropZoneSlot(state, 3, k);
    if (cand && cand.unitId === null) {
      targetSlot = cand;
      break;
    }
  }

  state.pearls -= effectiveCost;
  state.mythicalReserve.splice(reserveIdx, 1);

  const spawned = createUnitEntity(state, mythicId, 'allies', laneIndex, clamped.x, clamped.z);
  spawned.cost = effectiveCost;
  spawned.squadSectionIndex = 3;
  spawned.squadSlotIndex = targetSlot?.slotIndex ?? deployedMythicsAll.length;
  spawned.manuallyPlaced = manualCoords;
  state.units.push(spawned);

  if (targetSlot) {
    targetSlot.uid = null;
    targetSlot.unitId = mythicId;
    targetSlot.costPaid = effectiveCost;
    targetSlot.deployed = true;
  }

  let moved: FormationMoveRecord[] = [];
  if (!manualCoords) {
    const allMoved = applyBalancedFormationToUnitList(
      state.units,
      state.lanes,
      state.activeFormation,
      true,
      true
    );
    for (const u of state.units) {
      syncLeaderMiniaturesAnchor(state, u);
    }
    moved = allMoved.filter((m) => m.uid !== spawned.uid);
  }

  return {
    ok: true,
    spawned,
    slot: targetSlot ?? undefined,
    moved,
  };
}

function discardPhygitalHandSlot(
  state: LaneBattleState,
  handIndex: number,
  handSlot: PhygitalHandSlot
): void {
  state.phygitalHand[handIndex] = null;
  state.phygitalDiscardPile.push({
    cardId: handSlot.cardId,
    category: handSlot.category,
  });
}

export function replenishPhygitalHand(
  state: LaneBattleState,
  rng: () => number = Math.random
): number {
  if (state.playMode !== 'phygital') return 0;
  let drawn = 0;
  for (let i = 0; i < state.phygitalHand.length; i++) {
    if (state.phygitalHand[i] !== null) continue;
    if (state.phygitalDrawPile.length === 0 && state.phygitalDiscardPile.length > 0) {
      state.phygitalDrawPile = shuffleInPlace([...state.phygitalDiscardPile], rng);
      state.phygitalDiscardPile = [];
    }
    const nextEntry = state.phygitalDrawPile.shift();
    if (!nextEntry) break;
    state.phygitalHand[i] = {
      code: assignNextPhygitalCardCode(state),
      cardId: nextEntry.cardId,
      category: nextEntry.category,
    };
    drawn++;
  }
  return drawn;
}

export type PhygitalScanFailureReason =
  | 'not_phygital_mode'
  | 'finished'
  | 'not_player_prep'
  | 'buff_pending'
  | 'invalid_code'
  | 'not_in_drawn_hand'
  | 'insufficient_pearls'
  | 'unit_cap_reached'
  | 'type_cap_reached'
  | 'already_deployed'
  | 'mythic_cap_reached'
  | 'no_compatible_unit';

function consumeStagedPickup(state: LaneBattleState, code: string): void {
  const idx = state.stagedScanPickups.findIndex((p) => p.code === code);
  if (idx !== -1) {
    state.stagedScanPickups.splice(idx, 1);
  }
  if (state.activeScanPickup?.code === code || !state.activeScanPickup) {
    state.activeScanPickup =
      state.stagedScanPickups[state.stagedScanPickups.length - 1] ?? null;
  }
}

export function selectStagedScanPickup(
  state: LaneBattleState,
  rawCode: string
): StagedScanPickup | null {
  const code = parsePhysicalCardCode(rawCode);
  if (!code) return null;
  const found = state.stagedScanPickups.find((p) => p.code === code) ?? null;
  if (found) {
    state.activeScanPickup = found;
  }
  return found;
}

function getPhygitalSlotDeployBlocker(
  state: LaneBattleState,
  slot: Pick<PhygitalHandSlot, 'cardId' | 'category'>
): PhygitalScanFailureReason | undefined {
  const cost = getEffectiveUnitCost(state, slot.cardId);
  if (state.pearls < cost) {
    return 'insufficient_pearls';
  }
  if (slot.category === 'mythical') {
    const deployedMythicsAll = getAllPlayerUnitsAcrossIslands(state).filter(
      (u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId)
    );
    if (deployedMythicsAll.some((u) => u.unitId === slot.cardId)) {
      return 'already_deployed';
    }
    if (deployedMythicsAll.length >= MAX_MYTHIC_UNITS_DEPLOYED) {
      return 'mythic_cap_reached';
    }
  } else if (slot.category === 'unit') {
    const limitCheck = validateCombatUnitDeploymentLimit(
      state,
      'allies',
      slot.cardId as PlayableUnitId
    );
    if (!limitCheck.ok) {
      return limitCheck.reason;
    }
  } else if (slot.category === 'tool' || slot.category === 'food') {
    const eqId = slot.cardId as EquipmentCardId;
    const hasCompatibleTarget = state.units.some(
      (u) =>
        u.faction === 'allies' &&
        u.hp > 0 &&
        !u.combat.isMiniature &&
        !u.combat.isDuwendeGuard &&
        !u.combat.isSeveredUpperBody &&
        u.equippedItemId === null &&
        checkUnitEquipmentCompatibility(u.unitId, eqId).compatible
    );
    const hasOpenToolSlot = state.toolFoodSlots.some((s) => s.unitId === null);
    if (!hasCompatibleTarget && !hasOpenToolSlot) {
      return 'no_compatible_unit';
    }
  }
  return undefined;
}

export interface CardDeployConfirmationPreview {
  ok: boolean;
  cardId: BattleCardId;
  cardCode?: string;
  cost: number;
  currentPesos: number;
  shortfall: number;
  affordable: boolean;
  canConfirmDeploy: boolean;
  blockerReason?: string;
}

export function evaluatePhygitalPickupConfirmation(
  state: LaneBattleState,
  code?: string
): CardDeployConfirmationPreview | null {
  const pickup = code
    ? state.stagedScanPickups.find((p) => p.code === parsePhysicalCardCode(code))
    : state.activeScanPickup;
  if (!pickup) return null;
  const cost = getEffectiveUnitCost(state, pickup.cardId);
  const currentPesos = Math.floor(state.pearls);
  const shortfall = Math.max(0, cost - currentPesos);
  const affordable = state.pearls >= cost;
  let blockerReason = getPhygitalSlotDeployBlocker(state, pickup);
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    blockerReason = 'finished';
  } else if (state.phase !== 'player_prep') {
    blockerReason = 'not_player_prep';
  } else if (state.pendingBuffChoices !== null) {
    blockerReason = 'buff_pending';
  }
  return {
    ok: true,
    cardId: pickup.cardId,
    cardCode: pickup.code,
    cost,
    currentPesos,
    shortfall,
    affordable,
    canConfirmDeploy: blockerReason === undefined,
    blockerReason,
  };
}

export function evaluateDigitalCardConfirmation(
  state: LaneBattleState,
  cardId: BattleCardId,
  cardCode?: string
): CardDeployConfirmationPreview {
  const cost = getEffectiveUnitCost(state, cardId);
  const currentPesos = Math.floor(state.pearls);
  const shortfall = Math.max(0, cost - currentPesos);
  const affordable = state.pearls >= cost;
  let blockerReason: string | undefined;

  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    blockerReason = 'finished';
  } else if (state.phase !== 'player_prep') {
    blockerReason = 'not_player_prep';
  } else if (state.pendingBuffChoices !== null) {
    blockerReason = 'buff_pending';
  } else if (state.pearls < cost) {
    blockerReason = 'insufficient_pearls';
  } else if (isMythicHeroId(cardId)) {
    const mythicCheck = validateMythicDeployment(state, cardId);
    if (!mythicCheck.ok) {
      blockerReason = mythicCheck.reason;
    }
  } else if (!isEquipmentCardId(cardId)) {
    const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', cardId);
    if (!limitCheck.ok) {
      blockerReason = limitCheck.reason;
    }
  }

  return {
    ok: true,
    cardId,
    cardCode,
    cost,
    currentPesos,
    shortfall,
    affordable,
    canConfirmDeploy: blockerReason === undefined,
    blockerReason,
  };
}

export function scanPhysicalCardCode(
  state: LaneBattleState,
  rawCode: string
): {
  ok: boolean;
  reason?: PhygitalScanFailureReason;
  code?: string;
  pickup?: StagedScanPickup;
  cost?: number;
  affordable?: boolean;
  deployBlockedReason?: PhygitalScanFailureReason;
  alreadyStaged?: boolean;
} {
  if (state.playMode !== 'phygital') {
    return { ok: false, reason: 'not_phygital_mode' };
  }
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const code = parsePhysicalCardCode(rawCode);
  if (!code) {
    return { ok: false, reason: 'invalid_code' };
  }

  const existing = state.stagedScanPickups.find((p) => p.code === code);
  if (existing) {
    state.activeScanPickup = existing;
    const cost = getEffectiveUnitCost(state, existing.cardId);
    const deployBlockedReason = getPhygitalSlotDeployBlocker(state, existing);
    return {
      ok: true,
      code,
      pickup: existing,
      cost,
      affordable: state.pearls >= cost,
      deployBlockedReason,
      alreadyStaged: true,
    };
  }

  const handIndex = state.phygitalHand.findIndex((s) => s !== null && s.code === code);
  if (handIndex === -1) {
    return { ok: false, reason: 'not_in_drawn_hand', code };
  }
  const slot = state.phygitalHand[handIndex]!;
  const cost = getEffectiveUnitCost(state, slot.cardId);
  const deployBlockedReason = getPhygitalSlotDeployBlocker(state, slot);

  // Allow scanning and staging even when Pesos are insufficient (or caps apply)
  // so players can preview and trigger the card's AR effect freely before confirming.
  const pickup: StagedScanPickup = {
    handIndex,
    code: slot.code,
    cardId: slot.cardId,
    category: slot.category,
    physicalPutAwaySafe: true,
  };
  state.stagedScanPickups.push(pickup);
  state.activeScanPickup = pickup;
  return {
    ok: true,
    code,
    pickup,
    cost,
    affordable: state.pearls >= cost,
    deployBlockedReason,
  };
}

export function cancelStagedScanPickup(
  state: LaneBattleState,
  targetCode?: string
): boolean {
  const codeToCancel = targetCode
    ? parsePhysicalCardCode(targetCode)
    : state.activeScanPickup?.code ?? null;
  if (!codeToCancel) return false;
  const idx = state.stagedScanPickups.findIndex((p) => p.code === codeToCancel);
  if (idx === -1 && state.activeScanPickup?.code !== codeToCancel) {
    return false;
  }
  consumeStagedPickup(state, codeToCancel);
  return true;
}

export function deployStagedScanPickupToMap(
  state: LaneBattleState,
  worldX?: number,
  worldZ?: number
): {
  ok: boolean;
  reason?:
    | 'no_staged_pickup'
    | 'equipment_needs_unit'
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'insufficient_pearls'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'already_deployed'
    | 'mythic_cap_reached';
  pickup?: StagedScanPickup;
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
  moved?: FormationMoveRecord[];
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const pickup = state.activeScanPickup;
  if (!pickup) {
    return { ok: false, reason: 'no_staged_pickup' };
  }
  if (pickup.category === 'tool' || pickup.category === 'food') {
    return { ok: false, reason: 'equipment_needs_unit', pickup };
  }

  const handSlot = state.phygitalHand[pickup.handIndex];
  if (!handSlot || handSlot.code !== pickup.code) {
    consumeStagedPickup(state, pickup.code);
    return { ok: false, reason: 'no_staged_pickup' };
  }

  const cost = getEffectiveUnitCost(state, pickup.cardId);
  if (state.pearls < cost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const manualCoords = worldX !== undefined && worldZ !== undefined;

  if (pickup.category === 'maker') {
    const unitId = pickup.cardId as UnitId;
    const existingMakersCount = state.units.filter(
      (u) => u.faction === 'allies' && u.unitClass === 'makers'
    ).length;
    const buildingSlot = state.lanes[0]?.buildingSlots[0];
    const workX =
      manualCoords
        ? clampToDeploymentSafeBounds(worldX, worldZ).x
        : (buildingSlot?.center.x ?? -72) + 5.8;
    const workZ =
      manualCoords
        ? clampToDeploymentSafeBounds(worldX, worldZ).z
        : (buildingSlot?.center.z ?? 0) + ((existingMakersCount % 4) - 1.5) * 3.0;

    state.pearls -= cost;
    discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
    consumeStagedPickup(state, pickup.code);

    const spawned = createUnitEntity(state, unitId, 'allies', 0, workX, workZ);
    spawned.x = Number(workX.toFixed(2));
    spawned.z = Number(workZ.toFixed(2));
    spawned.y = getBattleLaneGroundY(spawned.x, spawned.z);
    spawned.heading = Math.atan2(
      (buildingSlot?.center.x ?? -72) - spawned.x,
      (buildingSlot?.center.z ?? 0) - spawned.z
    );
    spawned.squadSectionIndex = 4;
    spawned.squadSlotIndex = existingMakersCount;
    spawned.manuallyPlaced = true;
    spawned.cardCode = pickup.code;
    state.units.push(spawned);
    return { ok: true, pickup, spawned, moved: [] };
  }

  if (pickup.category === 'mythical') {
    const mythicId = pickup.cardId as MythicHeroId;
    const deployedMythicsAll = getAllPlayerUnitsAcrossIslands(state).filter(
      (u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId)
    );
    if (deployedMythicsAll.some((u) => u.unitId === mythicId)) {
      return { ok: false, reason: 'already_deployed' };
    }
    if (deployedMythicsAll.length >= MAX_MYTHIC_UNITS_DEPLOYED) {
      return { ok: false, reason: 'mythic_cap_reached' };
    }

    const clamped = manualCoords
      ? clampToDeploymentSafeBounds(worldX, worldZ)
      : clampToDeploymentSafeBounds(ZONE_CENTER_X, 0);
    const lane = getLaneAtPosition(state.lanes, clamped.x, clamped.z);
    const laneIndex =
      lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)
        ? lane.laneIndex
        : 0;

    state.pearls -= cost;
    const reserveIdx = state.mythicalReserve.indexOf(mythicId);
    if (reserveIdx !== -1) state.mythicalReserve.splice(reserveIdx, 1);
    discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
    consumeStagedPickup(state, pickup.code);

    const spawned = createUnitEntity(state, mythicId, 'allies', laneIndex, clamped.x, clamped.z);
    spawned.cost = cost;
    spawned.squadSectionIndex = 3;
    spawned.squadSlotIndex = deployedMythicsAll.length;
    spawned.manuallyPlaced = manualCoords;
    spawned.cardCode = pickup.code;
    state.units.push(spawned);

    let moved: FormationMoveRecord[] = [];
    if (!manualCoords) {
      const allMoved = applyBalancedFormationToUnitList(
        state.units,
        state.lanes,
        state.activeFormation,
        true,
        true
      );
      for (const u of state.units) {
        syncLeaderMiniaturesAnchor(state, u);
      }
      moved = allMoved.filter((m) => m.uid !== spawned.uid);
    }

    return { ok: true, pickup, spawned, moved };
  }

  // Standard combat unit
  const unitId = pickup.cardId as UnitId;
  const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
  if (!limitCheck.ok) {
    return { ok: false, reason: limitCheck.reason };
  }

  const clamped = manualCoords
    ? clampToDeploymentSafeBounds(worldX, worldZ)
    : clampToDeploymentSafeBounds(ZONE_CENTER_X, 0);
  const lane = getLaneAtPosition(state.lanes, clamped.x, clamped.z);
  const laneIndex =
    lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)
      ? lane.laneIndex
      : 0;

  state.pearls -= cost;
  discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
  consumeStagedPickup(state, pickup.code);

  const spawned = createUnitEntity(state, unitId, 'allies', laneIndex, clamped.x, clamped.z);
  spawned.manuallyPlaced = manualCoords;
  spawned.cardCode = pickup.code;
  state.units.push(spawned);
  const spawnedMiniatures = spawnFrontierMiniaturesForLeader(state, spawned);

  let moved: FormationMoveRecord[] = [];
  if (!manualCoords) {
    const allMoved = applyBalancedFormationToUnitList(
      state.units,
      state.lanes,
      state.activeFormation,
      true,
      true
    );
    for (const u of state.units) {
      syncLeaderMiniaturesAnchor(state, u);
    }
    moved = allMoved.filter((m) => m.uid !== spawned.uid);
  }

  return { ok: true, pickup, spawned, spawnedMiniatures, moved };
}

export function applyStagedScanPickupEquipmentToUnit(
  state: LaneBattleState,
  targetUnitUid: string
): {
  ok: boolean;
  reason?: 'no_staged_pickup' | EquipItemFailureReason;
  pickup?: StagedScanPickup;
  itemId?: EquipmentCardId;
  targetUnit?: LaneUnitEntity;
  healRestored?: number;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const pickup = state.activeScanPickup;
  if (!pickup) {
    return { ok: false, reason: 'no_staged_pickup' };
  }
  if (pickup.category !== 'tool' && pickup.category !== 'food') {
    return { ok: false, reason: 'not_equipment' };
  }
  const handSlot = state.phygitalHand[pickup.handIndex];
  if (!handSlot || handSlot.code !== pickup.code) {
    consumeStagedPickup(state, pickup.code);
    return { ok: false, reason: 'no_staged_pickup' };
  }

  const eqId = pickup.cardId as EquipmentCardId;
  const targetUnit = state.units.find(
    (u) =>
      u.uid === targetUnitUid &&
      u.faction === 'allies' &&
      u.hp > 0 &&
      !u.combat.isMiniature &&
      !u.combat.isDuwendeGuard &&
      !u.combat.isSeveredUpperBody
  );
  if (!targetUnit) {
    return { ok: false, reason: 'unit_not_found' };
  }
  if (targetUnit.equippedItemId !== null) {
    return { ok: false, reason: 'already_equipped' };
  }
  const compat = checkUnitEquipmentCompatibility(targetUnit.unitId, eqId);
  if (!compat.compatible) {
    return { ok: false, reason: compat.reason ?? 'unit_not_found' };
  }
  const effectiveCost = getEffectiveUnitCost(state, eqId);
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  const equipRes = equipItemOnUnit(state, eqId, targetUnit);
  if (!equipRes.ok) {
    return { ok: false, reason: equipRes.reason };
  }

  state.pearls -= effectiveCost;
  discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
  consumeStagedPickup(state, pickup.code);

  return {
    ok: true,
    pickup,
    itemId: eqId,
    targetUnit,
    healRestored: equipRes.healRestored,
  };
}

export function placePhygitalPickupInSlot(
  state: LaneBattleState,
  sectionIndex: number,
  preferredSlotIndex?: number
): {
  ok: boolean;
  reason?:
    | 'no_staged_pickup'
    | 'finished'
    | 'not_player_prep'
    | 'buff_pending'
    | 'invalid_slot'
    | 'section_full'
    | 'unit_cap_reached'
    | 'type_cap_reached'
    | 'insufficient_pearls'
    | 'already_deployed'
    | 'mythic_cap_reached'
    | EquipItemFailureReason;
  pickup?: StagedScanPickup;
  slot?: CardDropZoneSlot;
  spawned?: LaneUnitEntity;
  spawnedMiniatures?: LaneUnitEntity[];
  moved?: FormationMoveRecord[];
  itemId?: EquipmentCardId;
  targetUnit?: LaneUnitEntity;
  healRestored?: number;
} {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }
  const pickup = state.activeScanPickup;
  if (!pickup) {
    return { ok: false, reason: 'no_staged_pickup' };
  }
  const handSlot = state.phygitalHand[pickup.handIndex];
  if (!handSlot || handSlot.code !== pickup.code) {
    consumeStagedPickup(state, pickup.code);
    return { ok: false, reason: 'no_staged_pickup' };
  }

  const effectiveCost = getEffectiveUnitCost(state, pickup.cardId);

  if (pickup.category === 'tool' || pickup.category === 'food') {
    const toolSectionIndex =
      sectionIndex >= 5 && sectionIndex <= 7
        ? sectionIndex
        : sectionIndex >= 0 && sectionIndex <= 2
          ? sectionIndex + 5
          : -1;
    if (toolSectionIndex < 5 || toolSectionIndex > 7) {
      return { ok: false, reason: 'invalid_slot' };
    }
    const unitSectionCol = toolSectionIndex - 5;

    let chosenSlot: CardDropZoneSlot | undefined;
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
    ) {
      const candidate = state.toolFoodSlots.find(
        (s) => s.sectionIndex === toolSectionIndex && s.slotIndex === preferredSlotIndex
      );
      if (candidate && candidate.unitId === null) {
        chosenSlot = candidate;
      }
    }
    if (!chosenSlot) {
      chosenSlot = state.toolFoodSlots.find(
        (s) => s.sectionIndex === toolSectionIndex && s.unitId === null
      );
    }
    if (!chosenSlot) {
      return { ok: false, reason: 'section_full' };
    }

    const eqId = pickup.cardId as EquipmentCardId;
    const pairedUnit = state.units.find(
      (u) =>
        u.faction === 'allies' &&
        u.hp > 0 &&
        !u.combat.isMiniature &&
        !u.combat.isDuwendeGuard &&
        !u.combat.isSeveredUpperBody &&
        u.squadSectionIndex === unitSectionCol &&
        u.squadSlotIndex === chosenSlot!.slotIndex
    );

    if (pairedUnit) {
      if (pairedUnit.equippedItemId !== null) {
        return { ok: false, reason: 'already_equipped' };
      }
      const compat = checkUnitEquipmentCompatibility(pairedUnit.unitId, eqId);
      if (!compat.compatible) {
        return { ok: false, reason: compat.reason ?? 'unit_not_found' };
      }
      if (state.pearls < effectiveCost) {
        return { ok: false, reason: 'insufficient_pearls' };
      }
      const equipRes = equipItemOnUnit(state, eqId, pairedUnit);
      if (!equipRes.ok) {
        return { ok: false, reason: equipRes.reason };
      }

      state.pearls -= effectiveCost;
      discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
      consumeStagedPickup(state, pickup.code);

      chosenSlot.uid = null;
      chosenSlot.unitId = eqId;
      chosenSlot.costPaid = effectiveCost;
      chosenSlot.deployed = true;
      chosenSlot.attachedToUnitUid = pairedUnit.uid;
      chosenSlot.cardCode = pickup.code;

      return {
        ok: true,
        pickup,
        itemId: eqId,
        slot: chosenSlot,
        targetUnit: pairedUnit,
        healRestored: equipRes.healRestored,
      };
    }

    const pairedDropSlot = getDropZoneSlot(state, unitSectionCol, chosenSlot.slotIndex);
    if (pairedDropSlot && pairedDropSlot.unitId && !isEquipmentCardId(pairedDropSlot.unitId)) {
      const compat = checkUnitEquipmentCompatibility(pairedDropSlot.unitId, eqId);
      if (!compat.compatible) {
        return { ok: false, reason: compat.reason ?? 'unit_not_found' };
      }
    }

    if (state.pearls < effectiveCost) {
      return { ok: false, reason: 'insufficient_pearls' };
    }

    state.pearls -= effectiveCost;
    discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
    consumeStagedPickup(state, pickup.code);

    chosenSlot.uid = `equip-${state.nextEntitySeq++}`;
    chosenSlot.unitId = eqId;
    chosenSlot.costPaid = effectiveCost;
    chosenSlot.deployed = false;
    chosenSlot.attachedToUnitUid = null;
    chosenSlot.cardCode = pickup.code;

    return { ok: true, pickup, itemId: eqId, slot: chosenSlot };
  }

  if (pickup.category === 'maker') {
    if (sectionIndex !== 4) {
      return { ok: false, reason: 'invalid_slot' };
    }
    let targetSlot: CardDropZoneSlot | undefined;
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < state.makerSlots.length
    ) {
      const cand = state.makerSlots[preferredSlotIndex];
      if (cand && cand.unitId === null) {
        targetSlot = cand;
      }
    } else {
      targetSlot = state.makerSlots.find((s) => s.unitId === null);
    }
    if (!targetSlot) {
      return { ok: false, reason: 'section_full' };
    }
    if (state.pearls < effectiveCost) {
      return { ok: false, reason: 'insufficient_pearls' };
    }

    const unitId = pickup.cardId as UnitId;
    const buildingSlot = state.lanes[0]?.buildingSlots[0];
    const existingMakersCount = state.units.filter(
      (u) => u.faction === 'allies' && u.unitClass === 'makers'
    ).length;
    const workX = (buildingSlot?.center.x ?? -72) + 5.8;
    const workZ = (buildingSlot?.center.z ?? 0) + ((existingMakersCount % 4) - 1.5) * 2.6;

    state.pearls -= effectiveCost;
    discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
    consumeStagedPickup(state, pickup.code);

    const spawned = createUnitEntity(state, unitId, 'allies', 0, workX, workZ);
    spawned.x = Number(workX.toFixed(2));
    spawned.z = Number(workZ.toFixed(2));
    spawned.y = getBattleLaneGroundY(spawned.x, spawned.z);
    spawned.heading = Math.atan2(
      (buildingSlot?.center.x ?? -72) - spawned.x,
      (buildingSlot?.center.z ?? 0) - spawned.z
    );
    spawned.squadSectionIndex = 4;
    spawned.squadSlotIndex = targetSlot.slotIndex;
    spawned.manuallyPlaced = true;
    spawned.cardCode = pickup.code;
    state.units.push(spawned);

    targetSlot.uid = null;
    targetSlot.unitId = unitId;
    targetSlot.costPaid = effectiveCost;
    targetSlot.deployed = true;
    targetSlot.cardCode = pickup.code;

    return { ok: true, pickup, slot: targetSlot, spawned, moved: [] };
  }

  if (pickup.category === 'mythical') {
    if (sectionIndex !== 3) {
      return { ok: false, reason: 'invalid_slot' };
    }
    const mythicId = pickup.cardId as MythicHeroId;
    const deployedMythicsAll = getAllPlayerUnitsAcrossIslands(state).filter(
      (u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId)
    );
    if (deployedMythicsAll.some((u) => u.unitId === mythicId)) {
      return { ok: false, reason: 'already_deployed' };
    }
    if (deployedMythicsAll.length >= MAX_MYTHIC_UNITS_DEPLOYED) {
      return { ok: false, reason: 'mythic_cap_reached' };
    }

    let targetSlot: CardDropZoneSlot | null = null;
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
    ) {
      const candidate = getDropZoneSlot(state, 3, preferredSlotIndex);
      if (candidate && candidate.unitId === null) targetSlot = candidate;
    }
    if (!targetSlot) {
      for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
        const candidate = getDropZoneSlot(state, 3, k);
        if (candidate && candidate.unitId === null) {
          targetSlot = candidate;
          break;
        }
      }
    }
    if (!targetSlot) {
      for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
        const candidate = getDropZoneSlot(state, 3, k);
        if (candidate && candidate.uid === null && candidate.deployed) {
          targetSlot = candidate;
          break;
        }
      }
    }
    if (!targetSlot) {
      return { ok: false, reason: 'section_full' };
    }
    if (state.pearls < effectiveCost) {
      return { ok: false, reason: 'insufficient_pearls' };
    }

    state.pearls -= effectiveCost;
    const reserveIdx = state.mythicalReserve.indexOf(mythicId);
    if (reserveIdx !== -1) state.mythicalReserve.splice(reserveIdx, 1);
    discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
    consumeStagedPickup(state, pickup.code);

    const spawned = createUnitEntity(state, mythicId, 'allies', 0, ZONE_CENTER_X, 0);
    spawned.cost = effectiveCost;
    spawned.squadSectionIndex = 3;
    spawned.squadSlotIndex = targetSlot.slotIndex;
    spawned.manuallyPlaced = false;
    spawned.cardCode = pickup.code;
    state.units.push(spawned);

    targetSlot.uid = null;
    targetSlot.unitId = mythicId;
    targetSlot.costPaid = effectiveCost;
    targetSlot.deployed = true;
    targetSlot.cardCode = pickup.code;

    const allMoved = applyBalancedFormationToUnitList(
      state.units,
      state.lanes,
      state.activeFormation,
      true,
      true
    );
    for (const u of state.units) {
      syncLeaderMiniaturesAnchor(state, u);
    }
    const moved = allMoved.filter((m) => m.uid !== spawned.uid);

    return { ok: true, pickup, slot: targetSlot, spawned, moved };
  }

  // Standard combat unit ('unit' -> sections 0..2)
  if (sectionIndex < 0 || sectionIndex > 2) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const unitId = pickup.cardId as UnitId;

  let targetSlot: CardDropZoneSlot | null = null;
  if (
    preferredSlotIndex !== undefined &&
    preferredSlotIndex >= 0 &&
    preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
  ) {
    const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
    if (candidate && candidate.unitId === null) targetSlot = candidate;
  }
  if (!targetSlot) {
    for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
      const candidate = getDropZoneSlot(state, sectionIndex, k);
      if (candidate && candidate.unitId === null) {
        targetSlot = candidate;
        break;
      }
    }
  }
  if (!targetSlot) {
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < DROP_ZONE_SLOTS_PER_SECTION
    ) {
      const candidate = getDropZoneSlot(state, sectionIndex, preferredSlotIndex);
      if (candidate && candidate.uid === null && candidate.deployed) targetSlot = candidate;
    }
    if (!targetSlot) {
      for (let k = 0; k < DROP_ZONE_SLOTS_PER_SECTION; k++) {
        const candidate = getDropZoneSlot(state, sectionIndex, k);
        if (candidate && candidate.uid === null && candidate.deployed) {
          targetSlot = candidate;
          break;
        }
      }
    }
  }
  if (!targetSlot) {
    return { ok: false, reason: 'section_full' };
  }

  const limitCheck = validateCombatUnitDeploymentLimit(state, 'allies', unitId);
  if (!limitCheck.ok) {
    return { ok: false, reason: limitCheck.reason };
  }
  if (state.pearls < effectiveCost) {
    return { ok: false, reason: 'insufficient_pearls' };
  }

  state.pearls -= effectiveCost;
  discardPhygitalHandSlot(state, pickup.handIndex, handSlot);
  consumeStagedPickup(state, pickup.code);

  const spawned = createUnitEntity(state, unitId, 'allies', 0, ZONE_CENTER_X, 0);
  spawned.squadSectionIndex = targetSlot.sectionIndex;
  spawned.squadSlotIndex = targetSlot.slotIndex;
  spawned.manuallyPlaced = false;
  spawned.cardCode = pickup.code;
  state.units.push(spawned);
  const spawnedMiniatures = spawnFrontierMiniaturesForLeader(state, spawned);

  targetSlot.uid = null;
  targetSlot.unitId = unitId;
  targetSlot.costPaid = effectiveCost;
  targetSlot.deployed = true;
  targetSlot.cardCode = pickup.code;

  // Auto-attach any staged Food/Tool card waiting in the paired 5+section slot
  const pairedEquipSlot = state.toolFoodSlots.find(
    (s) =>
      s.sectionIndex === 5 + targetSlot!.sectionIndex &&
      s.slotIndex === targetSlot!.slotIndex &&
      s.unitId !== null &&
      !s.deployed
  );
  if (pairedEquipSlot && pairedEquipSlot.unitId && isEquipmentCardId(pairedEquipSlot.unitId)) {
    const attachRes = equipItemOnUnit(state, pairedEquipSlot.unitId, spawned);
    if (attachRes.ok) {
      pairedEquipSlot.uid = null;
      pairedEquipSlot.deployed = true;
      pairedEquipSlot.attachedToUnitUid = spawned.uid;
    }
  }

  const allMoved = applyBalancedFormationToUnitList(
    state.units,
    state.lanes,
    state.activeFormation,
    true,
    true
  );
  for (const u of state.units) {
    syncLeaderMiniaturesAnchor(state, u);
  }
  const moved = allMoved.filter((m) => m.uid !== spawned.uid);

  return {
    ok: true,
    pickup,
    slot: targetSlot,
    spawned,
    spawnedMiniatures,
    moved,
  };
}

export function activateMythicSkill(
  state: LaneBattleState,
  mythicUid: string,
  targetOpts: MythicSkillTargetOptions = {},
  rng: () => number = Math.random,
  faction: UnitFaction = 'allies'
): {
  ok: boolean;
  reason?: string;
  sparks: BattleSparkEvent[];
  projectiles: BattleProjectileEvent[];
} {
  if (state.outcome !== 'ongoing' || state.phase !== 'battle') {
    return { ok: false, reason: 'Mythical active skills can only be activated during battle.', sparks: [], projectiles: [] };
  }
  const unit = state.units.find(
    (u) => u.uid === mythicUid && u.faction === faction && u.hp > 0 && isMythicHeroId(u.unitId)
  );
  if (!unit) {
    return { ok: false, reason: 'Mythical hero is unavailable.', sparks: [], projectiles: [] };
  }

  const events: {
    spawnedUnits: LaneUnitEntity[];
    removedUnitIds: string[];
    sparks: BattleSparkEvent[];
    projectiles: BattleProjectileEvent[];
  } = {
    spawnedUnits: [],
    removedUnitIds: [],
    sparks: [],
    projectiles: [],
  };

  const aliveAllies: LaneUnitEntity[] = [];
  const aliveSystema: LaneUnitEntity[] = [];
  for (const u of state.units) {
    if (u.hp > 0 && !isNoncombatantMaker(u)) {
      if (u.faction === 'allies') aliveAllies.push(u);
      else aliveSystema.push(u);
    }
  }
  for (const m of state.miniatures) {
    if (m.hp > 0) {
      if (m.faction === 'allies') aliveAllies.push(m);
      else aliveSystema.push(m);
    }
  }

  const skillCtx: SkillBattleContext<LaneUnitEntity, LaneBattleState> = {
    state,
    events,
    rng,
    constrainPosition: (u, prevX, prevZ) => {
      if (isFlyingUnit(u)) {
        u.y = getBattleLaneGroundY(u.x, u.z) + (u.combat.isSeveredUpperBody ? 1.4 : 0);
      } else {
        constrainToDryGroundOrBridge(u, prevX, prevZ, state.lanes);
      }
    },
    getGroundY: (gx, gz) => getBattleLaneGroundY(gx, gz),
    createSeveredUpperBody: (leader) => createSeveredUpperBodyEntity(state, leader),
    createDuwendeGuard: (slot, sx, sz) => createDuwendeGuardEntity(state, slot, sx, sz),
  };

  const res: MythicSkillActivationResult = activateMythicActiveSkill(skillCtx, unit, targetOpts, {
    allies: aliveAllies,
    systema: aliveSystema,
  });

  return {
    ok: res.activated,
    reason: res.reason,
    sparks: events.sparks,
    projectiles: events.projectiles,
  };
}

export function switchPlayerIsland(
  state: LaneBattleState,
  nextIndex: IslandSlotIndex
): { ok: boolean; changed: boolean; reason?: 'finished' | 'not_player_prep' | 'buff_pending' | 'invalid_island' } {
  if (state.outcome !== 'ongoing' || state.phase === 'finished') {
    return { ok: false, changed: false, reason: 'finished' };
  }
  if (state.phase !== 'player_prep') {
    return { ok: false, changed: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, changed: false, reason: 'buff_pending' };
  }
  const nextIsland = findWestIslandState(state, nextIndex);
  if (!nextIsland) {
    return { ok: false, changed: false, reason: 'invalid_island' };
  }
  if (nextIndex === state.activeWestIsland) {
    return { ok: true, changed: false };
  }

  const currentIsland = findWestIslandState(state, state.activeWestIsland);
  if (currentIsland) {
    currentIsland.units = state.units.filter((u) => u.faction === 'allies' && u.hp > 0);
    currentIsland.miniatures = state.miniatures.filter((u) => u.faction === 'allies' && u.hp > 0);
  }
  const systemaUnits = state.units.filter((u) => u.faction === 'systema' && u.hp > 0);
  const systemaMiniatures = state.miniatures.filter((u) => u.faction === 'systema' && u.hp > 0);

  state.activeWestIsland = nextIndex;
  state.lanes = nextIsland.lanes;
  state.units = [...nextIsland.units, ...systemaUnits];
  state.miniatures = [...nextIsland.miniatures, ...systemaMiniatures];
  nextIsland.units = [];
  nextIsland.miniatures = [];

  return { ok: true, changed: true };
}

function applyFactionStatsUpgrade(
  state: LaneBattleState,
  faction: UnitFaction,
  buffId: RoguelikeBuffId
): Array<{ x: number; y: number; z: number }> {
  const mods = faction === 'allies' ? state.buffModifiers : state.enemyBuffModifiers;
  const positions: Array<{ x: number; y: number; z: number }> = [];

  const upgradeUnit = (unit: LaneUnitEntity, collectPos: boolean) => {
    if (unit.faction !== faction || unit.hp <= 0 || unit.combat.isDuwendeGuard) return;
    if (isNoncombatantMaker(unit)) {
      if (faction === 'allies' && !unit.combat.isMiniature && !unit.isBuilding && unit.targetBuildingSlotId) {
        unit.buildTimer = Math.min(unit.buildTimer, Number((1.65 / mods.buildSpeedMultiplier).toFixed(2)));
      }
      return;
    }
    recomputeUnitStatsWithEquipment(unit, mods, true);
    if (buffId === 'babaylan_blessing') {
      unit.hp = Math.min(unit.maxHp, Number((unit.hp + unit.maxHp * 0.35).toFixed(2)));
    }
    if (faction === 'allies' && !unit.combat.isMiniature && !unit.isBuilding && unit.targetBuildingSlotId) {
      unit.buildTimer = Math.min(unit.buildTimer, Number((1.65 / mods.buildSpeedMultiplier).toFixed(2)));
    }
    if (collectPos) {
      positions.push({ x: unit.x, y: unit.y, z: unit.z });
    }
  };

  for (const unit of state.units) {
    upgradeUnit(unit, true);
  }
  for (const mini of state.miniatures) {
    upgradeUnit(mini, false);
  }
  if (faction === 'allies') {
    for (const isl of state.westIslands) {
      if (isl.index === state.activeWestIsland) continue;
      for (const unit of isl.units) {
        upgradeUnit(unit, false);
      }
      for (const mini of isl.miniatures) {
        upgradeUnit(mini, false);
      }
    }
  }
  return positions;
}

export function selectRoguelikeBuff(
  state: LaneBattleState,
  buffId: RoguelikeBuffId
): { ok: boolean; buffedUnitPositions: Array<{ x: number; y: number; z: number }> } {
  if (!state.pendingBuffChoices || !state.pendingBuffChoices.includes(buffId)) {
    return { ok: false, buffedUnitPositions: [] };
  }

  state.activeBuffs[buffId] = (state.activeBuffs[buffId] ?? 0) + 1;
  state.buffModifiers = computeBuffModifiers(state.activeBuffs);

  if (buffId === 'tidal_harvest') {
    state.pearls = Math.min(MAX_PEARLS, state.pearls + 120);
  } else if (buffId === 'tactical_discount') {
    state.pearls = Math.min(MAX_PEARLS, state.pearls + 75);
  } else if (buffId === 'temple_aegis') {
    state.westKeepMaxHp += 120;
    state.westKeepHp = Math.min(state.westKeepMaxHp, state.westKeepHp + 160);
  }

  const buffedUnitPositions = applyFactionStatsUpgrade(state, 'allies', buffId);
  state.pendingBuffChoices = null;
  state.buffDraftTimer = 0;

  return { ok: true, buffedUnitPositions };
}

function applyEnemyRoguelikeBuff(state: LaneBattleState, buffId: RoguelikeBuffId): Array<{ x: number; y: number; z: number }> {
  state.enemyActiveBuffs[buffId] = (state.enemyActiveBuffs[buffId] ?? 0) + 1;
  state.enemyBuffModifiers = computeBuffModifiers(state.enemyActiveBuffs);
  state.lastEnemyBuffId = buffId;
  return applyFactionStatsUpgrade(state, 'systema', buffId);
}

export function enterBattlePhase(
  state: LaneBattleState,
  rng: () => number = Math.random
): LaneUnitEntity[] {
  state.phase = 'battle';
  state.battleRoundElapsed = 0;
  state.siegeEndTimer = null;
  for (const unit of state.units) {
    if (unit.hp > 0) {
      unit.animState = 'walk';
      spawnFrontierMiniaturesForLeader(state, unit);
    }
  }
  for (const mini of state.miniatures) {
    if (mini.hp > 0) {
      mini.animState = 'walk';
    }
  }
  const startEvents = {
    spawnedUnits: [] as LaneUnitEntity[],
    removedUnitIds: [] as string[],
    sparks: [] as BattleSparkEvent[],
    projectiles: [] as BattleProjectileEvent[],
  };
  spawnDenStartGuardsIfNeeded({
    state,
    events: startEvents,
    rng,
    constrainPosition: (u, px, pz) => constrainToDryGroundOrBridge(u, px, pz, state.lanes),
    getGroundY: (gx, gz) => getBattleLaneGroundY(gx, gz),
    createSeveredUpperBody: (leader) => createSeveredUpperBodyEntity(state, leader),
    createDuwendeGuard: (slot, sx, sz) => createDuwendeGuardEntity(state, slot, sx, sz),
  });
  return startEvents.spawnedUnits;
}

export function finishPlayerPrep(state: LaneBattleState): { ok: boolean; reason?: 'not_player_prep' | 'buff_pending' } {
  if (state.outcome !== 'ongoing' || state.phase !== 'player_prep') {
    return { ok: false, reason: 'not_player_prep' };
  }
  if (state.pendingBuffChoices !== null) {
    return { ok: false, reason: 'buff_pending' };
  }

  state.activeScanPickup = null;
  state.stagedScanPickups = [];
  state.prepTimer = 0;
  if (state.isMultiplayer) {
    state.phase = 'ai_prep';
    state.aiPrepTimer = 0;
  } else if (state.round === 1 && state.aiPrepCount === 0) {
    state.aiPrepCount = 1;
    state.phase = 'ai_prep';
    state.aiPrepTimer = AI_PREP_DURATION_SEC;
  } else {
    state.activeAttacker = 'allies';
    state.nextPrepSide = 'systema';
    enterBattlePhase(state);
  }
  return { ok: true };
}

function spawnAiRoundWave(state: LaneBattleState, rng: () => number): LaneUnitEntity[] {
  const poolIdx = Math.min(WAVE_TEMPLATES.length - 1, Math.max(0, state.round - 1));
  const primaryPool = WAVE_TEMPLATES[poolIdx];
  const secondaryPool = WAVE_TEMPLATES[Math.max(0, poolIdx - 1)];

  const counts = getFactionCombatUnitCounts(state, 'systema');
  const availableSlots = Math.max(0, MAX_COMBAT_UNITS_DEPLOYED - counts.total);
  const desiredRoundTotal = Math.min(MAX_COMBAT_UNITS_DEPLOYED, 2 + state.round);
  const spawnCount = Math.min(
    availableSlots,
    Math.max(0, desiredRoundTotal - counts.total)
  );
  if (spawnCount <= 0) {
    return [];
  }

  const pickLegalCandidate = (pool: readonly UnitId[], offset: number): UnitId | null => {
    const rUnit = rng();
    const startIdx = Math.floor(
      (Number.isFinite(rUnit) ? Math.min(0.999999, Math.max(0, rUnit)) : 0) * pool.length
    );
    for (let attempt = 0; attempt < pool.length; attempt++) {
      const candidate = pool[(startIdx + offset + attempt) % pool.length];
      const cls = getUnitDefinition(candidate).unitClass;
      if (!isCombatUnitClass(cls) || counts.byType[cls] < MAX_UNITS_PER_COMBAT_TYPE) {
        return candidate;
      }
    }
    return null;
  };

  const zFormationOffsets = [0, -14, 14, -24, 24, -7, 7];
  const laneCount = Math.max(1, state.lanes.length);
  const spawned: LaneUnitEntity[] = [];
  for (let i = 0; i < spawnCount; i++) {
    const usePrimary = i % 2 === 0;
    const preferredPool = usePrimary ? primaryPool : secondaryPool;
    const alternatePool = usePrimary ? secondaryPool : primaryPool;
    const unitId =
      pickLegalCandidate(preferredPool, i) ??
      pickLegalCandidate(alternatePool, i) ??
      pickLegalCandidate(SYSTEMA_COMBAT_FALLBACK_POOL, i);
    if (!unitId) break;

    const cls = getUnitDefinition(unitId).unitClass;
    if (isCombatUnitClass(cls)) {
      counts.byType[cls]++;
      counts.total++;
    }

    const laneIndex = (i % laneCount) as LaneIndex;
    const lane = state.lanes[laneIndex];
    const spawnX = 54 + (i % 3) * 3.5;
    const spawnZ =
      laneCount === 1
        ? zFormationOffsets[i % zFormationOffsets.length]
        : (lane?.centerZ ?? BRIDGE_LANE_CENTERS_Z[laneIndex] ?? 0) + ((i % 3) - 1) * 0.85;
    const enemy = createUnitEntity(state, unitId, 'systema', laneIndex, spawnX, spawnZ);
    state.units.push(enemy);
    spawned.push(enemy);
    const minis = spawnFrontierMiniaturesForLeader(state, enemy);
    spawned.push(...minis);
  }
  return spawned;
}

function swapUnitsInSupply(
  state: LaneBattleState,
  unitA: UnitId,
  unitB: UnitId
): void {
  const containers: Array<(BattleCardId | null)[]> = [state.hand, state.cardBox, state.queue];
  for (const list of containers) {
    for (let i = 0; i < list.length; i++) {
      if (list[i] === unitA) list[i] = unitB;
      else if (list[i] === unitB) list[i] = unitA;
    }
  }
}

function replaceUnitInSupply(
  state: LaneBattleState,
  fromUnit: UnitId,
  toUnit: UnitId
): boolean {
  let replaced = false;
  const containers: Array<(BattleCardId | null)[]> = [state.hand, state.cardBox, state.queue];
  for (const list of containers) {
    for (let i = 0; i < list.length; i++) {
      if (list[i] === fromUnit) {
        list[i] = toUnit;
        replaced = true;
      }
    }
  }
  return replaced;
}

export function setDeckSlotUnit(
  state: LaneBattleState,
  deckIndex: number,
  nextUnitId: UnitId
): boolean {
  if (deckIndex < 0 || deckIndex >= state.deck.length) return false;
  const existingIdx = state.deck.indexOf(nextUnitId);
  if (existingIdx === deckIndex) return true;

  const displaced = state.deck[deckIndex];
  if (existingIdx >= 0) {
    // Swap inside deck and across hand / cardBox / queue so uniqueness is preserved
    state.deck[existingIdx] = displaced;
    state.deck[deckIndex] = nextUnitId;
    swapUnitsInSupply(state, displaced, nextUnitId);
    return true;
  }

  state.deck[deckIndex] = nextUnitId;
  if (!replaceUnitInSupply(state, displaced, nextUnitId)) {
    state.queue.push(nextUnitId);
  }
  return true;
}

export function getBuiltSlotCount(lanes: readonly BattleLane[]): number {
  let count = 0;
  for (const lane of lanes) {
    for (const slot of lane.buildingSlots) {
      if (slot.status === 'occupied') count++;
    }
  }
  return count;
}

export function getTotalBuiltSlotCount(state: Pick<LaneBattleState, 'westIslands'>): number {
  let count = 0;
  for (const island of state.westIslands) {
    count += getBuiltSlotCount(island.lanes);
  }
  return count;
}

function mapBuffEntries(
  map: Partial<Record<RoguelikeBuffId, number>>
): ActiveRoguelikeBuffEntry[] {
  const result: ActiveRoguelikeBuffEntry[] = [];
  for (const [id, count] of Object.entries(map) as Array<[RoguelikeBuffId, number | undefined]>) {
    if (count && count > 0) {
      result.push({
        buff: getRoguelikeBuffDefinition(id),
        stacks: count,
      });
    }
  }
  return result;
}

export function getLaneBattleHudSnapshot(state: LaneBattleState): LaneBattleHudSnapshot {
  const builtCount = getTotalBuiltSlotCount(state);
  let alliesAlive = 0;
  let enemiesAlive = 0;
  for (const u of state.units) {
    if (u.hp > 0) {
      if (u.faction === 'allies') alliesAlive++;
      else enemiesAlive++;
    }
  }

  const westIslands: PlayerIslandSummary[] = state.westIslands.map((island) => {
    const theme = WEST_ISLAND_THEMES[island.index] ?? WEST_ISLAND_THEMES[0];
    const slot = island.lanes[0]?.buildingSlots[0];
    let unitCount = 0;
    if (island.index === state.activeWestIsland) {
      unitCount = alliesAlive;
    } else {
      for (let i = 0; i < island.units.length; i++) {
        if (island.units[i].hp > 0) unitCount++;
      }
    }
    return {
      index: island.index,
      name: theme.name,
      subtitle: theme.subtitle,
      accentHex: theme.accentHex,
      unitCount,
      hasBuilding: slot?.status === 'occupied',
      buildingId: (slot?.buildingKind as BuildingId | null) ?? null,
      buildingInProgress:
        slot?.status === 'reserved' || slot?.status === 'under_construction',
    };
  });

  const deployedMythics: DeployedMythicHudState[] = state.units
    .filter((u) => u.faction === 'allies' && u.hp > 0 && isMythicHeroId(u.unitId))
    .map((u) => {
      const mId = u.unitId as MythicHeroId;
      const def = MYTHIC_HERO_DEFINITIONS.find((d) => d.id === mId);
      const pattern = getPlayableAttackPattern(mId);
      let resourceLabel: string | null = null;
      if (mId === 'bakunawa') resourceLabel = `Eclipse ${u.combat.eclipseCounters}/5`;
      else if (mId === 'lalahon') resourceLabel = `Heat Stg ${u.combat.heatStage}`;
      else if (mId === 'mayari') resourceLabel = `Moon ${Math.ceil(u.combat.lunarBlessingTimer)}s`;
      else if (mId === 'minokawa' && u.combat.statuses.minokawaFrenzyTimer > 0) resourceLabel = 'Frenzy +10%';
      else if (mId === 'arimaonga' && u.combat.arimaongaConsecutiveHits > 0) resourceLabel = `Combo ${u.combat.arimaongaConsecutiveHits}/3`;
      else if (mId === 'sarimanok') resourceLabel = `Fortune ${u.combat.fortuneCharges}/2`;
      else if (mId === 'apolaki') resourceLabel = `Solar ${u.combat.solarCharges}/5`;
      else if (mId === 'lakapati') resourceLabel = `Harvest ${u.combat.harvestCharges}/3`;
      else if (mId === 'bacobaco' && u.combat.statuses.resilienceTimer > 0 && u.combat.statuses.resilienceStacks > 0) {
        resourceLabel = `Resil ${u.combat.statuses.resilienceStacks}/5`;
      }

      const canActivate =
        state.outcome === 'ongoing' &&
        state.phase === 'battle' &&
        u.hp > 0 &&
        u.combat.activeCooldown <= 0 &&
        u.combat.statuses.silenceTimer <= 0 &&
        !isUnitIncapacitated(u) &&
        (mId !== 'bakunawa' || u.combat.eclipseCounters >= 1);

      return {
        uid: u.uid,
        unitId: mId,
        name: def?.name ?? mId,
        attackStyle: pattern.attackStyle,
        hp: Math.round(u.hp),
        maxHp: Math.round(u.maxHp),
        shieldHp: Math.round(u.combat.statuses.shieldHp),
        eclipseShieldStacks: u.combat.statuses.eclipseShieldStacks,
        cooldownRemaining: Number(u.combat.activeCooldown.toFixed(1)),
        resourceLabel,
        canActivate,
      };
    });

  const battleUnitProfiles: BattleUnitHudProfile[] = state.units
    .filter((u) => !u.combat.isMiniature)
    .sort((a, b) => {
      if (a.faction !== b.faction) {
        return a.faction === 'allies' ? -1 : 1;
      }
      const aMythic = isMythicHeroId(a.unitId) ? 0 : 1;
      const bMythic = isMythicHeroId(b.unitId) ? 0 : 1;
      if (aMythic !== bMythic) return aMythic - bMythic;
      return a.uid.localeCompare(b.uid);
    })
    .slice(0, 12)
    .map((u) => {
      const meta = getPlayableUnitMeta(u.unitId);
      return {
        uid: u.uid,
        unitId: u.unitId,
        name: meta.name,
        faction: u.faction,
        hp: Math.max(0, Math.round(u.hp)),
        maxHp: Math.max(1, Math.round(u.maxHp)),
        shieldHp: Math.max(0, Math.round(u.combat.statuses.shieldHp)),
        isMythic: meta.isMythic,
      };
    });

  return {
    playMode: state.playMode,
    pearls: Math.floor(state.pearls),
    maxPearls: MAX_PEARLS,
    turnPearlGrant: getTurnPearlGrant(state, builtCount),
    westKeepHp: Math.max(0, Math.round(state.westKeepHp)),
    westKeepMaxHp: state.westKeepMaxHp,
    eastKeepHp: Math.max(0, Math.round(state.eastKeepHp)),
    eastKeepMaxHp: state.eastKeepMaxHp,
    playerHp: state.playerHp,
    playerMaxHp: PLAYER_MAX_HP,
    enemyHp: state.enemyHp,
    enemyMaxHp: PLAYER_MAX_HP,
    round: state.round,
    phase: state.phase,
    prepSecLeft: Math.max(0, Math.ceil(state.prepTimer)),
    firstAttacker: state.firstAttacker,
    activeAttacker: state.activeAttacker,
    nextPrepSide: state.nextPrepSide,
    pendingBuffChoices: state.pendingBuffChoices
      ? state.pendingBuffChoices.map((id) => getRoguelikeBuffDefinition(id))
      : null,
    buffDraftSecLeft: state.pendingBuffChoices ? Math.max(0, Math.ceil(state.buffDraftTimer)) : 0,
    shopAvailable: state.phase === 'player_prep' && state.outcome === 'ongoing',
    shopSlotCount: SHOP_SLOT_COUNT,
    activeBuffs: mapBuffEntries(state.activeBuffs),
    enemyActiveBuffs: mapBuffEntries(state.enemyActiveBuffs),
    lastEnemyBuff: state.lastEnemyBuffId ? getRoguelikeBuffDefinition(state.lastEnemyBuffId) : null,
    costMultiplier: state.buffModifiers.costMultiplier,
    outcome: state.outcome,
    hand: [...state.hand],
    handCardCodes: [...state.handCardCodes],
    nextCard: state.cardBox[0] ?? null,
    cardBox: [...state.cardBox],
    cardBoxCount: state.cardBox.length,
    roundCardGrant: ROUND_CARD_BOX_GRANT,
    emptyHandSlots: state.hand.filter((card) => card === null).length,
    deck: [...state.deck],
    dropZoneSlots: state.dropZoneSlots.map((slot) => ({ ...slot })),
    makerSlots: state.makerSlots.map((slot) => ({ ...slot })),
    toolFoodSlots: state.toolFoodSlots.map((slot) => ({ ...slot })),
    builtCount,
    alliesAlive,
    enemiesAlive,
    activeWestIsland: state.activeWestIsland,
    activeEastIsland: state.activeEastIsland,
    nextSpawnPointIndex: previewNextPlayerSpawnPointIndex(state),
    activeFormation: state.activeFormation,
    westIslands,
    mythicalReserve: [...state.mythicalReserve],
    deployedMythics,
    battleUnitProfiles,
    phygitalHand: state.phygitalHand.map((slot) => (slot ? { ...slot } : null)),
    phygitalDrawCount: state.phygitalDrawPile.length,
    phygitalDiscardCount: state.phygitalDiscardPile.length,
    activeScanPickup: state.activeScanPickup ? { ...state.activeScanPickup } : null,
    stagedScanPickups: state.stagedScanPickups.map((p) => ({ ...p })),
    isMultiplayer: state.isMultiplayer,
  };
}

function getBridgeDeckZ(unit: LaneUnitEntity, lanes: readonly BattleLane[]): number {
  const lane = lanes[unit.laneIndex];
  return BRIDGE_LANE_CENTERS_Z[unit.laneIndex] ?? lane?.bridgeCenterZ ?? BRIDGE_LANE_CENTERS_Z[0] ?? 0;
}

function getTargetBridgeLaneZ(unit: LaneUnitEntity, lanes: readonly BattleLane[]): number {
  const bridgeZ = getBridgeDeckZ(unit, lanes);
  const spread = Math.max(0.95, BRIDGE_SAFE_HALF_Z - 1.1);
  const bridgeOffset = Math.max(-spread, Math.min(spread, unit.laneOffsetZ * 1.4));
  return bridgeZ + bridgeOffset;
}

function constrainToDryGroundOrBridge(
  unit: LaneUnitEntity,
  prevX: number,
  prevZ: number,
  lanes: readonly BattleLane[]
): void {
  const bridgeZ = getBridgeDeckZ(unit, lanes);
  const rc = getRiverCenterX(unit.z);
  const distFromRiver = Math.abs(unit.x - rc);

  if (distFromRiver < RIVER_NO_WALK_HALF_X) {
    const matchedBridgeZ =
      BRIDGE_LANE_CENTERS_Z.find((bz) => Math.abs(unit.z - bz) <= BRIDGE_SAFE_HALF_Z + 0.15) ??
      (Math.abs(unit.z - bridgeZ) <= BRIDGE_SAFE_HALF_Z + 0.15 ? bridgeZ : null);

    if (matchedBridgeZ !== null && Math.abs(unit.x) <= BRIDGE_CROSS_HALF_X) {
      unit.z = Math.max(
        matchedBridgeZ - BRIDGE_SAFE_HALF_Z,
        Math.min(matchedBridgeZ + BRIDGE_SAFE_HALF_Z, unit.z)
      );
    } else {
      const prevRc = getRiverCenterX(prevZ);
      const bankSide =
        prevX !== prevRc
          ? Math.sign(prevX - prevRc)
          : unit.faction === 'allies'
            ? -1
            : 1;
      unit.x = rc + bankSide * (RIVER_NO_WALK_HALF_X + 0.2);
    }
  } else if (Math.abs(unit.x) <= BRIDGE_CROSS_HALF_X && Math.abs(unit.z - bridgeZ) <= BRIDGE_HALF_WIDTH_Z + 0.4) {
    unit.z = Math.max(bridgeZ - BRIDGE_SAFE_HALF_Z, Math.min(bridgeZ + BRIDGE_SAFE_HALF_Z, unit.z));
  }

  // Keep units clear of outer coastal ocean tiles around either circular island, sliding smoothly along curved shores
  if (isUnitInRiverWater(unit.x, unit.z)) {
    const islandCenterX = unit.x >= 0 ? 48 : -48;
    if (!isUnitInRiverWater(prevX, prevZ)) {
      if (!isUnitInRiverWater(unit.x, prevZ * 0.94)) {
        unit.z = prevZ * 0.94;
      } else if (!isUnitInRiverWater(prevX, unit.z * 0.94)) {
        unit.x = prevX;
        unit.z *= 0.94;
      } else {
        unit.x = prevX + Math.sign(islandCenterX - prevX) * 0.25;
        unit.z = prevZ * 0.94;
        if (isUnitInRiverWater(unit.x, unit.z)) {
          unit.x = prevX;
          unit.z = prevZ;
        }
      }
    } else {
      unit.x += Math.sign(islandCenterX - unit.x) * 0.6;
      unit.z *= 0.92;
    }
  }

  unit.y = getBattleLaneGroundY(unit.x, unit.z);
}

export function resetUnitToStartingPosition(unit: LaneUnitEntity): void {
  if (unit.hp <= 0) return;
  unit.x = unit.startX;
  unit.y = unit.startY;
  unit.z = unit.startZ;
  unit.heading = unit.startHeading;
  unit.laneIndex = unit.startLaneIndex;
  unit.attackCooldown = 0;
  unit.animState = 'idle';
  resetCombatStateForNewRound(unit);
}

function transitionToNextPrepTurn(
  state: LaneBattleState,
  events: LaneBattleStepEvents,
  rng: () => number
): void {
  if (state.isMultiplayer) {
    const keptUnits: LaneUnitEntity[] = [];
    for (let i = 0; i < state.units.length; i++) {
      const u = state.units[i];
      if (u.hp <= 0 || u.combat.isSeveredUpperBody) {
        events.removedUnitIds.push(u.uid);
      } else {
        keptUnits.push(u);
      }
    }
    state.units = keptUnits;
  }

  // Remove temporary Manananggal severed upper bodies; permanent dead miniatures stay dead
  const keptMiniatures: LaneUnitEntity[] = [];
  for (let i = 0; i < state.miniatures.length; i++) {
    const m = state.miniatures[i];
    if (m.combat.isSeveredUpperBody || m.hp <= 0) {
      events.removedUnitIds.push(m.uid);
    } else {
      keptMiniatures.push(m);
    }
  }
  state.miniatures = keptMiniatures;
  state.effects = createEmptyBattlefieldEffects();

  for (const unit of state.units) {
    resetUnitToStartingPosition(unit);
  }
  for (const mini of state.miniatures) {
    resetUnitToStartingPosition(mini);
  }
  for (const island of state.westIslands) {
    if (island.index === state.activeWestIsland) continue;
    for (const unit of island.units) {
      resetUnitToStartingPosition(unit);
    }
    island.miniatures = island.miniatures.filter((m) => m.hp > 0 && !m.combat.isSeveredUpperBody);
    for (const mini of island.miniatures) {
      resetUnitToStartingPosition(mini);
    }
  }

  const nextSide = state.isMultiplayer
    ? 'allies'
    : (state.nextPrepSide ?? (state.activeAttacker === 'allies' ? 'systema' : 'allies'));
  const builtCount = getTotalBuiltSlotCount(state);

  if (nextSide === 'allies') {
    state.playerPrepCount += 1;
    state.round = Math.max(state.round, state.playerPrepCount);
    state.phase = 'player_prep';
    state.prepTimer = PLAYER_PREP_DURATION_SEC;
    state.pearls = Math.min(MAX_PEARLS, state.pearls + getTurnPearlGrant(state, builtCount));
    events.roundCardsGranted =
      state.playMode === 'phygital'
        ? replenishPhygitalHand(state, rng)
        : grantRoundCardsToBox(state, ROUND_CARD_BOX_GRANT);

    if (state.playerPrepCount >= 2) {
      state.pendingBuffChoices = null;
      state.buffDraftTimer = 0;
      events.shopOpened = true;
    }
  } else {
    state.aiPrepCount += 1;
    state.round = Math.max(state.round, state.aiPrepCount);
    state.activeEastIsland = ((state.aiPrepCount - 1) % PLAYER_ISLAND_COUNT) as IslandSlotIndex;
    state.phase = 'ai_prep';
    state.aiPrepTimer = AI_PREP_DURATION_SEC;

    if (state.aiPrepCount >= 2) {
      const enemyBuffId = rollEnemyRoguelikeBuff(rng);
      const buffedPositions = applyEnemyRoguelikeBuff(state, enemyBuffId);
      for (const pos of buffedPositions) {
        events.sparks.push({
          x: pos.x,
          y: pos.y + 1.8,
          z: pos.z,
          color: 0xff4058,
          kind: 'strike',
        });
      }
    }
  }

  state.siegeEndTimer = null;
  state.battleRoundElapsed = 0;
  events.phaseChanged = true;
}

function getPlayableTargetHeight(unitId: PlayableUnitId): number {
  return isMythicHeroId(unitId) ? 2.2 : getUnitDefinition(unitId).targetHeight;
}

function maybeEmitRangeProjectile(
  unit: LaneUnitEntity,
  toX: number,
  toY: number,
  toZ: number,
  events: LaneBattleStepEvents
): void {
  const pattern = getPlayableAttackPattern(unit.unitId);
  if (pattern.attackStyle !== 'range' || !pattern.projectile) return;
  const spec = pattern.projectile;
  const scale = unit.combat.renderScale;
  const launchHeight = Math.max(0.85, getPlayableTargetHeight(unit.unitId) * 0.62 * scale);
  const dx = toX - unit.x;
  const dz = toZ - unit.z;
  const horizLen = Math.hypot(dx, dz) || 1;
  const fwdX = dx / horizLen;
  const fwdZ = dz / horizLen;
  events.projectiles.push({
    fromX: unit.x + fwdX * 0.55 * scale,
    fromY: unit.y + launchHeight,
    fromZ: unit.z + fwdZ * 0.55 * scale,
    toX,
    toY,
    toZ,
    color: spec.colorHex,
    kind: spec.kind,
    arcHeight: spec.arcHeight,
    durationSec: spec.durationSec,
    scale: spec.scale * scale,
  });
}

function createSeveredUpperBodyEntity(
  state: LaneBattleState,
  leader: LaneUnitEntity
): LaneUnitEntity {
  const seq = state.nextEntitySeq++;
  const offsetX = leader.faction === 'allies' ? 1.1 : -1.1;
  const ux = leader.x + offsetX;
  const uz = leader.z;
  const uy = getBattleLaneGroundY(ux, uz) + 1.4;
  return {
    uid: `${leader.faction}-manananggal-upper-${seq}`,
    unitId: 'manananggal',
    faction: leader.faction,
    unitClass: 'fables',
    laneIndex: leader.laneIndex,
    laneOffsetZ: 0,
    x: ux,
    y: uy,
    z: uz,
    heading: leader.heading,
    startX: ux,
    startY: uy,
    startZ: uz,
    startHeading: leader.heading,
    startLaneIndex: leader.laneIndex,
    hp: Math.max(1, Math.round(leader.maxHp * 0.7)),
    maxHp: Math.max(1, Math.round(leader.maxHp * 0.7)),
    attack: leader.combat.baseAttack,
    defense: Math.round(leader.defense * 0.7),
    speed: leader.speed * 1.15,
    attackRange: Math.max(2.0, leader.attackRange),
    cadenceSec: leader.cadenceSec,
    cost: 0,
    animState: 'walk',
    attackCooldown: 0,
    defeatTimer: 0.35,
    buildTimer: 0,
    isBuilding: false,
    targetBuildingSlotId: null,
    pendingBuildingId: null,
    isHealer: false,
    equippedItemId: null,
    originalBaseMaxHp: Math.max(1, Math.round(leader.maxHp * 0.7)),
    originalBaseAttack: leader.combat.baseAttack,
    originalBaseSpeed: leader.speed * 1.15,
    originalBaseRange: Math.max(2.0, leader.attackRange),
    originalBaseCadenceSec: leader.cadenceSec,
    combat: createInitialUnitCombatState(leader.combat.baseAttack, {
      isMiniature: false,
      leaderUid: leader.uid,
      renderScale: 0.86,
      isSeveredUpperBody: true,
      lowerBodyUid: leader.uid,
    }),
  };
}

export function stepLaneBattle(
  state: LaneBattleState,
  dt: number,
  paused = false,
  rng: () => number = Math.random
): LaneBattleStepEvents {
  const events: LaneBattleStepEvents = {
    spawnedUnits: [],
    removedUnitIds: [],
    completedBuildings: [],
    sparks: [],
    projectiles: [],
    buffDraftTriggered: false,
    buffDraftAutoSelected: null,
    shopOpened: false,
    phaseChanged: false,
    roundCardsGranted: 0,
  };

  if (paused || state.outcome !== 'ongoing' || state.phase === 'finished') {
    return events;
  }

  // Handle Player Preparation Phase (60s prep clock waits during 10s Blessing Draft)
  if (state.phase === 'player_prep') {
    if (state.pendingBuffChoices !== null) {
      state.buffDraftTimer = Math.max(0, state.buffDraftTimer - dt);
      if (state.buffDraftTimer <= 0 && state.pendingBuffChoices.length > 0) {
        const raw = rng();
        const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
        const chosenIdx = Math.floor(safe * state.pendingBuffChoices.length);
        const chosenId = state.pendingBuffChoices[chosenIdx] ?? state.pendingBuffChoices[0];
        const res = selectRoguelikeBuff(state, chosenId);
        if (res.ok) {
          events.buffDraftAutoSelected = chosenId;
          for (const pos of res.buffedUnitPositions) {
            events.sparks.push({
              x: pos.x,
              y: pos.y + 1.8,
              z: pos.z,
              color: 0xf0c86e,
              kind: 'build',
            });
          }
        }
      }
      return events;
    }
    state.prepTimer = Math.max(0, state.prepTimer - dt);
    if (state.prepTimer <= 0) {
      finishPlayerPrep(state);
      events.phaseChanged = true;
    }
    return events;
  }

  // Handle Systema AI Quick Preparation Phase (in multiplayer, hold for server match:clash_start)
  if (state.phase === 'ai_prep') {
    if (state.isMultiplayer) {
      return events;
    }
    state.aiPrepTimer = Math.max(0, state.aiPrepTimer - dt);
    if (state.aiPrepTimer <= 0) {
      const spawnedWave = spawnAiRoundWave(state, rng);
      events.spawnedUnits.push(...spawnedWave);

      if (state.firstAttacker === null) {
        const raw = rng();
        const clamped = Number.isFinite(raw) ? raw : 0.5;
        const winner: UnitFaction = clamped < 0.5 ? 'allies' : 'systema';
        state.firstAttacker = winner;
        state.activeAttacker = winner;
        state.nextPrepSide = winner === 'allies' ? 'systema' : 'allies';
      } else {
        state.activeAttacker = 'systema';
        state.nextPrepSide = 'allies';
      }
      const startGuards = enterBattlePhase(state);
      if (startGuards.length > 0) {
        events.spawnedUnits.push(...startGuards);
      }
      events.phaseChanged = true;
    }
    return events;
  }

  // Shared Clash Battle Phase
  state.elapsed += dt;
  state.battleRoundElapsed += dt;

  // West Mythic Sanctuary Guardian defense bolt if invaders breach deep West (x <= -36)
  state.guardianCooldown = Math.max(0, state.guardianCooldown - dt);
  if (state.guardianCooldown <= 0) {
    let breachTarget: LaneUnitEntity | null = null;
    for (const u of state.units) {
      if (u.faction === 'systema' && u.hp > 0 && u.x <= -36) {
        if (!breachTarget || u.x < breachTarget.x) {
          breachTarget = u;
        }
      }
    }
    if (breachTarget) {
      state.guardianCooldown = 2.6 * state.buffModifiers.guardianCooldownMultiplier;
      const boltDmg = 24 + Math.round(state.buffModifiers.guardianDamageBonus * 0.25);
      breachTarget.hp = Math.max(0, Number((breachTarget.hp - boltDmg).toFixed(2)));
      events.projectiles.push({
        fromX: -72,
        fromY: 4.8,
        fromZ: 0,
        toX: breachTarget.x,
        toY: breachTarget.y + 1.6,
        toZ: breachTarget.z,
        color: 0x35d6f5,
        kind: 'lance',
        arcHeight: 0.65,
        durationSec: 0.24,
        scale: 1.35,
      });
      events.sparks.push({
        x: breachTarget.x,
        y: breachTarget.y + 1.8,
        z: breachTarget.z,
        color: 0x35d6f5,
        kind: 'strike',
      });
    }
  }

  // Symmetric East Sanctuary Guardian defense bolt in 1v1 Multiplayer if Allies breach deep East (x >= 36)
  if (state.isMultiplayer) {
    state.eastGuardianCooldown = Math.max(0, state.eastGuardianCooldown - dt);
    if (state.eastGuardianCooldown <= 0) {
      let eastBreachTarget: LaneUnitEntity | null = null;
      for (const u of state.units) {
        if (u.faction === 'allies' && u.hp > 0 && u.x >= 36) {
          if (!eastBreachTarget || u.x > eastBreachTarget.x) {
            eastBreachTarget = u;
          }
        }
      }
      if (eastBreachTarget) {
        state.eastGuardianCooldown = 2.6 * state.enemyBuffModifiers.guardianCooldownMultiplier;
        const boltDmg = 24 + Math.round(state.enemyBuffModifiers.guardianDamageBonus * 0.25);
        eastBreachTarget.hp = Math.max(0, Number((eastBreachTarget.hp - boltDmg).toFixed(2)));
        events.projectiles.push({
          fromX: 72,
          fromY: 4.8,
          fromZ: 0,
          toX: eastBreachTarget.x,
          toY: eastBreachTarget.y + 1.6,
          toZ: eastBreachTarget.z,
          color: 0xff4058,
          kind: 'lance',
          arcHeight: 0.65,
          durationSec: 0.24,
          scale: 1.35,
        });
        events.sparks.push({
          x: eastBreachTarget.x,
          y: eastBreachTarget.y + 1.8,
          z: eastBreachTarget.z,
          color: 0xff4058,
          kind: 'strike',
        });
      }
    }
  }

  // Pre-partition alive combatant units + surviving Frontier miniatures by faction
  const aliveAllies: LaneUnitEntity[] = [];
  const aliveSystema: LaneUnitEntity[] = [];
  for (let i = 0; i < state.units.length; i++) {
    const u = state.units[i];
    if (u.hp > 0 && !isNoncombatantMaker(u)) {
      if (u.faction === 'allies') aliveAllies.push(u);
      else aliveSystema.push(u);
    }
  }
  for (let i = 0; i < state.miniatures.length; i++) {
    const m = state.miniatures[i];
    if (m.hp > 0) {
      if (m.faction === 'allies') aliveAllies.push(m);
      else aliveSystema.push(m);
    }
  }

  const skillCtx: SkillBattleContext<LaneUnitEntity, LaneBattleState> = {
    state,
    events,
    rng,
    constrainPosition: (u, prevX, prevZ) => {
      if (isFlyingUnit(u)) {
        u.y = getBattleLaneGroundY(u.x, u.z) + (u.combat.isSeveredUpperBody ? 1.4 : 0);
      } else {
        constrainToDryGroundOrBridge(u, prevX, prevZ, state.lanes);
      }
    },
    getGroundY: (gx, gz) => getBattleLaneGroundY(gx, gz),
    createSeveredUpperBody: (leader) => createSeveredUpperBodyEntity(state, leader),
    createDuwendeGuard: (slot, sx, sz) => createDuwendeGuardEntity(state, slot, sx, sz),
  };

  stepBattlefieldSkillsAndStatuses(skillCtx, dt, {
    allies: aliveAllies,
    systema: aliveSystema,
  });

  const stepCombatEntity = (unit: LaneUnitEntity): void => {
    if (unit.hp <= 0) {
      if (unit.equippedItemId) {
        // Equipment Rule 7: Equipment is removed when its equipped unit is eliminated
        unit.equippedItemId = null;
        for (const tSlot of state.toolFoodSlots) {
          if (tSlot.attachedToUnitUid === unit.uid) {
            tSlot.uid = null;
            tSlot.unitId = null;
            tSlot.costPaid = 0;
            tSlot.deployed = false;
            tSlot.attachedToUnitUid = null;
          }
        }
      }
      if (unit.targetBuildingSlotId) {
        const factionLanes = unit.faction === 'allies' ? state.lanes : (state.eastLanes ?? state.lanes);
        const lane = factionLanes[unit.laneIndex];
        const slot = lane?.buildingSlots.find((s) => s.id === unit.targetBuildingSlotId);
        if (slot && slot.reservedByUnitId === unit.uid && slot.status !== 'occupied') {
          clearBuildingSlot(slot);
        }
        unit.targetBuildingSlotId = null;
        unit.pendingBuildingId = null;
        unit.isBuilding = false;
      }
      unit.animState = 'defeat';
      unit.defeatTimer -= dt;
      if (unit.defeatTimer <= 0) {
        events.removedUnitIds.push(unit.uid);
      }
      return;
    }

    unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);

    if (isNoncombatantMaker(unit) && !unit.combat.isMiniature) {
      // Passive Makers are invulnerable, construct the island building, and work beside it without fighting
      unit.hp = unit.maxHp;
      const factionLanes = unit.faction === 'allies' ? state.lanes : (state.eastLanes ?? state.lanes);

      if ((unit.faction === 'allies' || (state.isMultiplayer && unit.faction === 'systema')) && unit.targetBuildingSlotId && unit.pendingBuildingId) {
        const lane = factionLanes[unit.laneIndex];
        const slot = lane?.buildingSlots.find((s) => s.id === unit.targetBuildingSlotId);
        if (
          !slot ||
          slot.status === 'occupied' ||
          (slot.reservedByUnitId !== null && slot.reservedByUnitId !== unit.uid)
        ) {
          unit.targetBuildingSlotId = null;
          unit.pendingBuildingId = null;
          unit.isBuilding = false;
        } else {
          const dxSlot = slot.center.x - unit.x;
          const dzSlot = slot.center.z - unit.z;
          const distSlotSq = dxSlot * dxSlot + dzSlot * dzSlot;
          if (distSlotSq > 1.35 * 1.35) {
            const distSlot = Math.sqrt(distSlotSq);
            const prevX = unit.x;
            const prevZ = unit.z;
            const step = Math.min(distSlot, unit.speed * dt);
            unit.x += (dxSlot / distSlot) * step;
            unit.z += (dzSlot / distSlot) * step;
            constrainToDryGroundOrBridge(unit, prevX, prevZ, state.lanes);
            unit.heading = Math.atan2(dxSlot, dzSlot);
            unit.animState = 'walk';
            return;
          } else {
            if (!unit.isBuilding) {
              beginBuildingConstruction(slot, unit.uid, unit.pendingBuildingId);
              unit.isBuilding = true;
            }
            unit.animState = 'attack';
            unit.heading = unit.faction === 'allies' ? Math.PI / 2 : -Math.PI / 2;
            unit.buildTimer -= dt;
            if (unit.buildTimer <= 0) {
              const buildingId = unit.pendingBuildingId;
              completeBuildingInSlot(slot, `${buildingId}-${slot.id}`, buildingId);
              events.completedBuildings.push({
                slotId: slot.id,
                laneIndex: unit.laneIndex,
                buildingId,
              });
              events.sparks.push({
                x: slot.center.x,
                y: slot.center.y + 2.4,
                z: slot.center.z,
                color: unit.faction === 'allies' ? 0xf0c86e : 0xff4058,
                kind: 'build',
              });
              unit.targetBuildingSlotId = null;
              unit.pendingBuildingId = null;
              unit.isBuilding = false;
            }
            return;
          }
        }
      }

      // Station passive Maker right beside the dedicated building slot to tend/work peacefully
      const homeSlot =
        factionLanes[unit.laneIndex]?.buildingSlots[0] ?? factionLanes[0]?.buildingSlots[0];
      const homeX = homeSlot?.center.x ?? (unit.faction === 'allies' ? -72 : 72);
      const homeZ = homeSlot?.center.z ?? 0;
      const workX = homeX + (unit.faction === 'allies' ? 5.8 : -5.8);
      const workZ = homeZ + unit.laneOffsetZ * 2.2;
      const dxWork = workX - unit.x;
      const dzWork = workZ - unit.z;
      const distWorkSq = dxWork * dxWork + dzWork * dzWork;
      if (distWorkSq > 1.25 * 1.25) {
        const distWork = Math.sqrt(distWorkSq);
        const prevX = unit.x;
        const prevZ = unit.z;
        const step = Math.min(distWork, unit.speed * dt);
        unit.x += (dxWork / distWork) * step;
        unit.z += (dzWork / distWork) * step;
        constrainToDryGroundOrBridge(unit, prevX, prevZ, state.lanes);
        unit.heading = Math.atan2(dxWork, dzWork);
        unit.animState = 'walk';
      } else {
        unit.heading = Math.atan2(homeX - unit.x, homeZ - unit.z);
        unit.animState = 'idle';
      }
      return;
    }

    // Incapacitated (Stun, Sleep, Enchanted Veil, Transported, Severed lower body, Charging, Casting)
    if (
      isUnitIncapacitated(unit) ||
      unit.combat.castRemaining > 0 ||
      unit.combat.chargeState !== null ||
      unit.combat.transportCarrier !== null ||
      (unit.combat.isMiniature &&
        unit.combat.frontierCoord.mode === 'tikbalang' &&
        unit.combat.frontierCoord.chargeRemainingDist > 0)
    ) {
      if (unit.combat.statuses.stunTimer > 0 || unit.combat.statuses.sleepTimer > 0 || unit.combat.severedState !== null) {
        unit.animState = 'idle';
      }
      return;
    }

    // Autonomous Duwende Guard AI (Underground Den defenders tethered to their island)
    if (unit.combat.isDuwendeGuard) {
      const enemies = unit.faction === 'allies' ? aliveSystema : aliveAllies;
      const allies = unit.faction === 'allies' ? aliveAllies : aliveSystema;
      const homeX = unit.combat.guardHomeX;
      const homeZ = unit.combat.guardHomeZ;
      const detRange = unit.combat.guardDetectionRange;
      const pursuitMaxRangeFromDen = detRange + 6;

      const isValidGuardTarget = (e: LaneUnitEntity): boolean => {
        if (e.hp <= 0 || isNoncombatantMaker(e)) return false;
        if (e.combat.statuses.veilTimer > 0) return false;
        if (isFlyingUnit(e) && !e.combat.vulnerableToGroundTraps) return false;
        if (Math.hypot(e.x - homeX, e.z - homeZ) > pursuitMaxRangeFromDen) return false;
        if (e.unitId === 'sigbin' && !e.combat.isMiniature) {
          const d = Math.hypot(e.x - unit.x, e.z - unit.z);
          if (d > unit.attackRange + 0.5 && !isUnitDetectedByEnemyFaction(state, e, allies)) {
            return false;
          }
        }
        return true;
      };

      let guardTarget: LaneUnitEntity | null = null;
      let guardBestDist = Infinity;
      for (let gIdx = 0; gIdx < enemies.length; gIdx++) {
        const e = enemies[gIdx];
        if (!isValidGuardTarget(e)) continue;
        const dUnit = Math.hypot(e.x - unit.x, e.z - unit.z);
        const dHome = Math.hypot(e.x - homeX, e.z - homeZ);
        if (dUnit <= detRange || dHome <= detRange) {
          if (dUnit < guardBestDist) {
            guardBestDist = dUnit;
            guardTarget = e;
          }
        }
      }
      unit.combat.currentTargetUid = guardTarget?.uid ?? null;

      const effectiveRange = getEffectiveAttackRange(state.effects, unit, state);
      if (guardTarget && guardBestDist <= effectiveRange) {
        unit.animState = 'attack';
        unit.heading = Math.atan2(guardTarget.x - unit.x, guardTarget.z - unit.z);
        if (unit.attackCooldown <= 0) {
          unit.attackCooldown = getEffectiveAttackCadence(unit, allies);
          unit.combat.lastAttackTargetUid = guardTarget.uid;
          unit.combat.lastAttackTargetFaction = guardTarget.faction;
          unit.combat.lastAttackAge = 0;
          const dmgRes = applyDamageToUnit(
            skillCtx,
            {
              attacker: unit,
              target: guardTarget,
              rawDamage: unit.attack,
              isBasicAttack: true,
              isSkillDamage: false,
            },
            { allies: aliveAllies, systema: aliveSystema }
          );
          if (dmgRes.hit) {
            events.sparks.push({
              x: guardTarget.x,
              y: guardTarget.y + 1.4,
              z: guardTarget.z,
              color: 0x8ef5a8,
              kind: 'strike',
            });
          }
        }
        return;
      }

      const destX = guardTarget ? guardTarget.x : homeX + 2.4;
      const destZ = guardTarget ? guardTarget.z : homeZ;
      const dxG = destX - unit.x;
      const dzG = destZ - unit.z;
      const distG = Math.hypot(dxG, dzG);
      if (distG > (guardTarget ? 0.1 : 1.35)) {
        const effSpeed = getEffectiveMoveSpeed(state, unit, allies, enemies, Boolean(guardTarget));
        const step = Math.min(distG, effSpeed * dt);
        const prevX = unit.x;
        const prevZ = unit.z;
        const nx = unit.x + (dxG / distG) * step;
        const nz = unit.z + (dzG / distG) * step;
        if (!isPathBlockedByObstacle(state, prevX, prevZ, nx, nz, 'movement')) {
          unit.x = nx;
          unit.z = nz;
          constrainToDryGroundOrBridge(unit, prevX, prevZ, state.lanes);
          unit.heading = Math.atan2(dxG, dzG);
          unit.animState = 'walk';
        } else {
          unit.animState = 'idle';
        }
      } else {
        unit.animState = 'idle';
        unit.heading = Math.PI / 2;
      }
      return;
    }

    const enemies = unit.faction === 'allies' ? aliveSystema : aliveAllies;
    const allies = unit.faction === 'allies' ? aliveAllies : aliveSystema;
    const { target: closestEnemy, moveOverride } = selectTargetWithSkillPriorities(
      skillCtx,
      unit,
      enemies,
      { allies: aliveAllies, systema: aliveSystema }
    );
    unit.combat.currentTargetUid = closestEnemy?.uid ?? null;
    if (
      unit.unitId === 'arimaonga' &&
      unit.combat.arimaongaConsecutiveHits > 0 &&
      (!closestEnemy || closestEnemy.uid !== unit.combat.arimaongaConsecutiveTargetUid)
    ) {
      unit.combat.arimaongaConsecutiveHits = 0;
      unit.combat.arimaongaConsecutiveTargetUid = closestEnemy?.uid ?? null;
    }
    const closestDist = closestEnemy
      ? Math.hypot(closestEnemy.x - unit.x, closestEnemy.z - unit.z)
      : Infinity;
    const effectiveRange = getEffectiveAttackRange(state.effects, unit, state);

    // Arnisador Rapid Strikes: miniature extra attack once within reach of target
    if (
      unit.combat.isMiniature &&
      unit.combat.frontierCoord.mode === 'arnisador' &&
      unit.combat.frontierCoord.extraAttackPending &&
      closestEnemy &&
      closestEnemy.uid === unit.combat.frontierCoord.targetUid &&
      closestDist <= effectiveRange
    ) {
      unit.combat.frontierCoord.extraAttackPending = false;
      applyDamageToUnit(
        skillCtx,
        {
          attacker: unit,
          target: closestEnemy,
          rawDamage: unit.attack * 0.3,
          isBasicAttack: false,
          isSkillDamage: true,
        },
        { allies: aliveAllies, systema: aliveSystema }
      );
      events.sparks.push({
        x: closestEnemy.x,
        y: closestEnemy.y + 1.4,
        z: closestEnemy.z,
        color: 0xf0c86e,
        kind: 'strike',
      });
    }

    // Standard Healer Weaver check (Doktor, Albularyo, Pari, Diwata) when not a miniature
    if (unit.isHealer && !unit.combat.isMiniature && unit.attackCooldown <= 0) {
      const healRangeSq = (effectiveRange + 1.5) * (effectiveRange + 1.5);
      let hurtAlly: LaneUnitEntity | null = null;
      let lowestRatio = 0.92;
      for (let aIdx = 0; aIdx < allies.length; aIdx++) {
        const ally = allies[aIdx];
        if (ally.hp <= 0 || ally.uid === unit.uid) continue;
        const ratio = ally.hp / ally.maxHp;
        if (ratio >= lowestRatio) continue;
        const dxA = ally.x - unit.x;
        const dzA = ally.z - unit.z;
        if (dxA * dxA + dzA * dzA <= healRangeSq) {
          lowestRatio = ratio;
          hurtAlly = ally;
        }
      }
      if (hurtAlly) {
        applyHealingToUnit(
          skillCtx,
          unit.faction,
          hurtAlly,
          unit.attack * 1.15,
          allies,
          unit
        );
        unit.attackCooldown = getEffectiveAttackCadence(unit, allies);
        unit.animState = 'attack';
        unit.heading = Math.atan2(hurtAlly.x - unit.x, hurtAlly.z - unit.z);
        maybeEmitRangeProjectile(
          unit,
          hurtAlly.x,
          hurtAlly.y + Math.max(1.1, getPlayableTargetHeight(hurtAlly.unitId) * 0.55),
          hurtAlly.z,
          events
        );
        events.sparks.push({
          x: hurtAlly.x,
          y: hurtAlly.y + 1.9,
          z: hurtAlly.z,
          color: 0x45e0a8,
          kind: 'heal',
        });
        return;
      }
    }

    // Engage enemy unit if in effective attackRange (unless Pulis miniature waiting in coordinated shot mode)
    if (closestEnemy && closestDist <= effectiveRange) {
      unit.animState = 'attack';
      unit.heading = Math.atan2(closestEnemy.x - unit.x, closestEnemy.z - unit.z);
      if (unit.attackCooldown <= 0) {
        unit.attackCooldown = getEffectiveAttackCadence(unit, allies);
        unit.combat.lastAttackTargetUid = closestEnemy.uid;
        unit.combat.lastAttackTargetFaction = closestEnemy.faction;
        unit.combat.lastAttackAge = 0;

        const dmgRes = applyDamageToUnit(
          skillCtx,
          {
            attacker: unit,
            target: closestEnemy,
            rawDamage: unit.attack,
            isBasicAttack: true,
            isSkillDamage: false,
            isFireDamage: unit.unitId === 'santelmo' || unit.unitId === 'lalahon',
          },
          { allies: aliveAllies, systema: aliveSystema }
        );
        maybeEmitRangeProjectile(
          unit,
          closestEnemy.x,
          closestEnemy.y + Math.max(1.1, getPlayableTargetHeight(closestEnemy.unitId) * 0.55),
          closestEnemy.z,
          events
        );
        if (dmgRes.hit) {
          handleMythicBasicAttackHit(skillCtx, unit, closestEnemy, dmgRes, {
            allies: aliveAllies,
            systema: aliveSystema,
          });
          events.sparks.push({
            x: closestEnemy.x,
            y: closestEnemy.y + 1.6,
            z: closestEnemy.z,
            color: unit.faction === 'allies' ? 0xf0c86e : 0xff4058,
            kind: 'strike',
          });
        }
      }
      return;
    }

    // Attack enemy Keep / West lane deployment end once pushed to end of lane
    const lane = state.lanes[unit.laneIndex];
    const westLaneEndX = state.isMultiplayer
      ? -68
      : (lane?.bounds.minX ?? PLAYER_DEPLOYMENT_ZONE.minX);
    const atEnemyKeep =
      !unit.combat.isSeveredUpperBody &&
      !moveOverride &&
      (unit.faction === 'allies'
        ? unit.x >= 68 - effectiveRange * 0.4
        : unit.x <= westLaneEndX + effectiveRange * 0.4);

    if (atEnemyKeep) {
      unit.animState = 'attack';
      unit.heading = unit.faction === 'allies' ? Math.PI / 2 : -Math.PI / 2;
      if (unit.attackCooldown <= 0) {
        unit.attackCooldown = getEffectiveAttackCadence(unit, allies);
        const siegeDmg = Math.max(
          1,
          Number((unit.attack * getEffectiveAttackDamageMultiplier(unit) * 1.2).toFixed(2))
        );
        if (unit.faction === 'allies') {
          state.eastKeepHp = Math.max(0, state.eastKeepHp - siegeDmg);
          maybeEmitRangeProjectile(unit, 72, 3.4, unit.z, events);
          events.sparks.push({
            x: 72,
            y: 3.4,
            z: unit.z,
            color: 0xf0c86e,
            kind: 'keep',
          });
        } else {
          state.westKeepHp = Math.max(0, state.westKeepHp - siegeDmg);
          const westImpactX = state.isMultiplayer ? -72 : westLaneEndX - 1.5;
          const westImpactY = state.isMultiplayer ? 3.4 : 3.0;
          maybeEmitRangeProjectile(unit, westImpactX, westImpactY, unit.z, events);
          events.sparks.push({
            x: westImpactX,
            y: westImpactY,
            z: unit.z,
            color: 0xff2c45,
            kind: 'keep',
          });
        }
        if (state.activeAttacker === unit.faction && state.siegeEndTimer === null) {
          state.siegeEndTimer = KEEP_BREACH_SETTLE_SEC;
        }
      }
      return;
    }

    // March via island ground -> single middle bridge (z=0) -> East Keep or West island deployment end
    unit.animState = 'walk';
    const bridgeZ = getBridgeDeckZ(unit, state.lanes);
    const bridgeLaneZ = getTargetBridgeLaneZ(unit, state.lanes);
    const dryLaneZ = (state.lanes.length <= 1 ? unit.laneOffsetZ * 6 : lane ? lane.centerZ + unit.laneOffsetZ : bridgeZ);
    const movingEast = unit.faction === 'allies';

    let targetX = movingEast ? 68 : westLaneEndX;
    let targetZ = dryLaneZ;

    const onBridge = Math.abs(unit.x) <= BRIDGE_CROSS_HALF_X;
    const needsBridgeCrossing = movingEast
      ? unit.x < BRIDGE_CROSS_HALF_X
      : unit.x > -BRIDGE_CROSS_HALF_X;

    if (moveOverride) {
      targetX = moveOverride.x;
      targetZ = moveOverride.z;
    } else if (
      closestEnemy &&
      (unit.combat.isSeveredUpperBody ||
        (closestDist <= effectiveRange + 22 &&
          ((Math.abs(unit.x) > BRIDGE_APPROACH_X &&
            Math.abs(closestEnemy.x) > BRIDGE_APPROACH_X &&
            Math.sign(unit.x) === Math.sign(closestEnemy.x)) ||
            (onBridge && Math.abs(closestEnemy.x) <= BRIDGE_CROSS_HALF_X))))
    ) {
      targetX = closestEnemy.x;
      targetZ = closestEnemy.z;
    } else if (onBridge) {
      targetX = movingEast ? BRIDGE_APPROACH_X + 1.0 : -(BRIDGE_APPROACH_X + 1.0);
      targetZ = bridgeLaneZ;
    } else if (needsBridgeCrossing) {
      const approachX = movingEast ? -BRIDGE_APPROACH_X : BRIDGE_APPROACH_X;
      const reachedApproachX = movingEast ? unit.x >= approachX - 0.8 : unit.x <= approachX + 0.8;
      const alignedForBridge = Math.abs(unit.z - bridgeZ) <= BRIDGE_SAFE_HALF_Z;

      if (!alignedForBridge) {
        targetX = approachX;
        targetZ = bridgeLaneZ;
      } else if (!reachedApproachX) {
        targetX = approachX;
        targetZ = bridgeLaneZ;
      } else {
        targetX = movingEast ? BRIDGE_APPROACH_X + 1.0 : -(BRIDGE_APPROACH_X + 1.0);
        targetZ = bridgeLaneZ;
      }
    }

    const dx = targetX - unit.x;
    const dz = targetZ - unit.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      const prevX = unit.x;
      const prevZ = unit.z;
      const isPursuing = Boolean(closestEnemy && closestDist > effectiveRange);
      const effSpeed = getEffectiveMoveSpeed(state, unit, allies, enemies, isPursuing);
      const step = Math.min(dist, effSpeed * dt);
      unit.x += (dx / dist) * step;
      unit.z += (dz / dist) * step;
      if (isFlyingUnit(unit)) {
        unit.y = getBattleLaneGroundY(unit.x, unit.z) + (unit.combat.isSeveredUpperBody ? 1.4 : 0);
      } else {
        constrainToDryGroundOrBridge(unit, prevX, prevZ, state.lanes);
      }
      unit.heading = Math.atan2(dx, dz);
    }
  };

  for (let uIdx = 0; uIdx < state.units.length; uIdx++) {
    stepCombatEntity(state.units[uIdx]);
  }
  for (let mIdx = 0; mIdx < state.miniatures.length; mIdx++) {
    stepCombatEntity(state.miniatures[mIdx]);
  }

  // Remove defeated units/miniatures whose defeat timer finished
  if (events.removedUnitIds.length > 0) {
    const removeSet = new Set(events.removedUnitIds);
    state.units = state.units.filter((u) => !removeSet.has(u.uid));
    state.miniatures = state.miniatures.filter((m) => !removeSet.has(m.uid));
  }

  const applyRoundLossAndAdvance = (
    loserFaction: UnitFaction | null,
    keepFell = false
  ): void => {
    if (loserFaction === 'systema') {
      state.enemyHp = Math.max(0, state.enemyHp - 1);
    } else if (loserFaction === 'allies') {
      state.playerHp = Math.max(0, state.playerHp - 1);
    }

    if (state.enemyHp <= 0) {
      if (!keepFell) state.eastKeepHp = Math.max(0, state.eastKeepHp);
      state.outcome = 'victory';
      state.phase = 'finished';
      events.phaseChanged = true;
      return;
    }
    if (state.playerHp <= 0) {
      if (!keepFell) state.westKeepHp = Math.max(0, state.westKeepHp);
      state.outcome = 'defeat';
      state.phase = 'finished';
      events.phaseChanged = true;
      return;
    }

    state.westKeepHp = state.westKeepMaxHp;
    state.eastKeepHp = state.eastKeepMaxHp;
    transitionToNextPrepTurn(state, events, rng);
  };

  // Evaluate Keep breach (loses 1 Crafting HP pip for that round; 0 HP ends the match)
  if (state.eastKeepHp <= 0) {
    state.eastKeepHp = 0;
    applyRoundLossAndAdvance('systema', true);
    return events;
  }
  if (state.westKeepHp <= 0) {
    state.westKeepHp = 0;
    applyRoundLossAndAdvance('allies', true);
    return events;
  }

  // Check if active attacker wave has reached Keep (siege window finished) or was wiped out
  if (state.siegeEndTimer !== null) {
    state.siegeEndTimer -= dt;
    if (state.siegeEndTimer <= 0) {
      const loser: UnitFaction =
        state.eastKeepHp < state.eastKeepMaxHp
          ? 'systema'
          : state.westKeepHp < state.westKeepMaxHp
            ? 'allies'
            : state.activeAttacker === 'systema'
              ? 'allies'
              : 'systema';
      applyRoundLossAndAdvance(loser, false);
      return events;
    }
  } else if (state.activeAttacker && state.battleRoundElapsed >= 0.45) {
    const attackerUnitAlive = state.units.some(
      (u) =>
        u.faction === state.activeAttacker &&
        u.hp > 0 &&
        (!isNoncombatantMaker(u) && !u.combat.isDuwendeGuard ||
          (u.targetBuildingSlotId !== null && u.pendingBuildingId !== null))
    );
    const attackerMiniAlive = state.miniatures.some(
      (m) => m.faction === state.activeAttacker && m.hp > 0 && !m.combat.isSeveredUpperBody
    );
    if (!attackerUnitAlive && !attackerMiniAlive) {
      let loser: UnitFaction | null = null;
      if (state.activeAttacker === 'allies') {
        if (aliveSystema.length > 0 || state.westKeepHp < state.westKeepMaxHp) {
          loser = 'allies';
        }
      } else if (!state.isMultiplayer || aliveAllies.length > 0 || state.eastKeepHp < state.eastKeepMaxHp) {
        loser = 'systema';
      }
      applyRoundLossAndAdvance(loser, false);
    }
  }

  return events;
}
