import type { BattleLane } from './lanes';
import type { UnitFaction, UnitId } from './units';
import {
  getPlayableAttackPattern,
  getPlayableUnitMeta,
  isMythicHeroId,
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
  type PlayableUnitId,
} from './mythicHeroes';
import type { BuildingId } from './voxelBuildings';
import { WEST_ISLAND_THEMES, type IslandSlotIndex } from './voxelWorld';
import {
  getRoguelikeBuffDefinition,
  type RoguelikeBuffDefinition,
  type RoguelikeBuffId,
} from './roguelikeBuffs';
import { isUnitIncapacitated, type UnitCombatState } from './skills';
import type { DeckCardCategory } from './deck';
import type { PlayMode } from './types';
import type { BattleCardId } from './equipment';
import type { SquadFormationId } from './laneBattleFormation';

export type BattleTurnPhase = 'player_prep' | 'ai_prep' | 'battle' | 'finished';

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

export interface HudUnitSource {
  uid: string;
  unitId: PlayableUnitId;
  faction: UnitFaction;
  hp: number;
  maxHp: number;
  combat: UnitCombatState;
}

export interface HudIslandSource {
  index: IslandSlotIndex;
  lanes: readonly BattleLane[];
  units: readonly { hp: number }[];
}

export interface LaneBattleHudSourceState {
  playMode: PlayMode;
  isMultiplayer: boolean;
  pearls: number;
  westKeepHp: number;
  westKeepMaxHp: number;
  eastKeepHp: number;
  eastKeepMaxHp: number;
  playerHp: number;
  enemyHp: number;
  round: number;
  phase: BattleTurnPhase;
  prepTimer: number;
  firstAttacker: UnitFaction | null;
  activeAttacker: UnitFaction | null;
  nextPrepSide: UnitFaction | null;
  pendingBuffChoices: readonly RoguelikeBuffId[] | null;
  buffDraftTimer: number;
  activeBuffs: Partial<Record<RoguelikeBuffId, number>>;
  enemyActiveBuffs: Partial<Record<RoguelikeBuffId, number>>;
  lastEnemyBuffId: RoguelikeBuffId | null;
  buffModifiers: { costMultiplier: number };
  outcome: 'ongoing' | 'victory' | 'defeat';
  hand: readonly (BattleCardId | null)[];
  handCardCodes: readonly (string | null)[];
  cardBox: readonly BattleCardId[];
  deck: readonly UnitId[];
  dropZoneSlots: readonly CardDropZoneSlot[];
  makerSlots: readonly CardDropZoneSlot[];
  toolFoodSlots: readonly CardDropZoneSlot[];
  units: readonly HudUnitSource[];
  activeWestIsland: IslandSlotIndex;
  activeEastIsland: IslandSlotIndex;
  activeFormation: SquadFormationId;
  westIslands: readonly HudIslandSource[];
  mythicalReserve: readonly MythicHeroId[];
  phygitalHand: readonly (PhygitalHandSlot | null)[];
  phygitalDrawPile: readonly unknown[];
  phygitalDiscardPile: readonly unknown[];
  activeScanPickup: StagedScanPickup | null;
  stagedScanPickups: readonly StagedScanPickup[];
}

export interface LaneBattleHudMetaArgs {
  maxPearls: number;
  playerMaxHp: number;
  shopSlotCount: number;
  roundCardGrant: number;
  turnPearlGrant: number;
  nextSpawnPointIndex: number;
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

export function getTotalBuiltSlotCount(state: { westIslands: readonly HudIslandSource[] }): number {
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

export function buildLaneBattleHudSnapshot(
  state: LaneBattleHudSourceState,
  meta: LaneBattleHudMetaArgs
): LaneBattleHudSnapshot {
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
        !isUnitIncapacitated(u as Parameters<typeof isUnitIncapacitated>[0]) &&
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
      const unitMeta = getPlayableUnitMeta(u.unitId);
      return {
        uid: u.uid,
        unitId: u.unitId,
        name: unitMeta.name,
        faction: u.faction,
        hp: Math.max(0, Math.round(u.hp)),
        maxHp: Math.max(1, Math.round(u.maxHp)),
        shieldHp: Math.max(0, Math.round(u.combat.statuses.shieldHp)),
        isMythic: unitMeta.isMythic,
      };
    });

  return {
    playMode: state.playMode,
    pearls: Math.floor(state.pearls),
    maxPearls: meta.maxPearls,
    turnPearlGrant: meta.turnPearlGrant,
    westKeepHp: Math.max(0, Math.round(state.westKeepHp)),
    westKeepMaxHp: state.westKeepMaxHp,
    eastKeepHp: Math.max(0, Math.round(state.eastKeepHp)),
    eastKeepMaxHp: state.eastKeepMaxHp,
    playerHp: state.playerHp,
    playerMaxHp: meta.playerMaxHp,
    enemyHp: state.enemyHp,
    enemyMaxHp: meta.playerMaxHp,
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
    shopSlotCount: meta.shopSlotCount,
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
    roundCardGrant: meta.roundCardGrant,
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
    nextSpawnPointIndex: meta.nextSpawnPointIndex,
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
