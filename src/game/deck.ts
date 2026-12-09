import {
  FOOD_EQUIPMENT_DEFINITIONS,
  TOOL_EQUIPMENT_DEFINITIONS,
  type EquipmentCardId,
  type FoodCardId,
  type ToolCardId,
} from './equipment';
import { MYTHIC_HERO_DEFINITIONS, type MythicHeroId } from './mythicHeroes';
import type { ItemRarity } from './types';
import {
  UNIT_DEFINITIONS,
  type FableUnitId,
  type FrontierUnitId,
  type MakerUnitId,
  type UnitDefinition,
  type UnitId,
  type WeaverUnitId,
} from './units';
import {
  PLAYER_ISLAND_COUNT,
  WEST_ISLAND_THEMES,
  type IslandSlotIndex,
} from './voxelWorld';

export type DeckUnitCardId = FrontierUnitId | WeaverUnitId | FableUnitId;

export type DeckCardCategory =
  | 'unit'
  | 'mythical'
  | 'maker'
  | 'tool'
  | 'food';

export type BattleDeckCardId = UnitId | MythicHeroId | EquipmentCardId;

export interface PhygitalCardPoolEntry {
  category: DeckCardCategory;
  cardId: BattleDeckCardId;
}

export type SpecialDeckCategory = 'tool' | 'food';

export interface SpecialCardDefinition {
  readonly id: EquipmentCardId;
  readonly category: SpecialDeckCategory;
  readonly name: string;
  readonly subtitle: string;
  readonly cost: number;
  readonly rarity: ItemRarity;
  readonly tag: string;
  readonly effectLine: string;
  readonly summary: string;
  readonly accentHex: string;
  readonly compatibilityLabel: string;
}

export interface PlayerDeckConfig {
  selectedIslands: IslandSlotIndex[];
  unitIds: DeckUnitCardId[];
  mythicalIds: MythicHeroId[];
  makerIds: MakerUnitId[];
  toolIds: ToolCardId[];
  foodIds: FoodCardId[];
}

export const DECK_ISLAND_REQUIRED_COUNT = 3;
export const DECK_MAX_CARD_COPIES = 2;
export const DECK_MAX_MYTHICAL_COPIES = 1;
export const BATTLE_DECK_SLOT_COUNT = 8;

export const DECK_QUOTAS: Readonly<Record<DeckCardCategory, number>> = {
  unit: 16,
  mythical: 3,
  maker: 3,
  tool: 4,
  food: 4,
};

export const DECK_TOTAL_CARDS =
  DECK_QUOTAS.unit +
  DECK_QUOTAS.mythical +
  DECK_QUOTAS.maker +
  DECK_QUOTAS.tool +
  DECK_QUOTAS.food; // 16 + 3 + 3 + 4 + 4 = 30

export const DECK_STORAGE_KEY = 'apir_apir_deck_v1';

export const TOOL_CARDS: readonly SpecialCardDefinition[] = TOOL_EQUIPMENT_DEFINITIONS.map(
  (def) => ({
    id: def.id,
    category: 'tool',
    name: def.name,
    subtitle: def.subtitle,
    cost: def.cost,
    rarity: def.rarity,
    tag: def.tag,
    effectLine: def.effectLine,
    summary: def.summary,
    accentHex: def.accentHex,
    compatibilityLabel: def.compatibilityLabel,
  })
);

export const FOOD_CARDS: readonly SpecialCardDefinition[] = FOOD_EQUIPMENT_DEFINITIONS.map(
  (def) => ({
    id: def.id,
    category: 'food',
    name: def.name,
    subtitle: def.subtitle,
    cost: def.cost,
    rarity: def.rarity,
    tag: def.tag,
    effectLine: def.effectLine,
    summary: def.summary,
    accentHex: def.accentHex,
    compatibilityLabel: def.compatibilityLabel,
  })
);

const TOOL_CARD_BY_ID = new Map<string, SpecialCardDefinition>(
  TOOL_CARDS.map((card) => [card.id, card])
);
const FOOD_CARD_BY_ID = new Map<string, SpecialCardDefinition>(
  FOOD_CARDS.map((card) => [card.id, card])
);

const LEGACY_TOOL_ID_ALIASES: Readonly<Record<string, ToolCardId>> = {
  kampilan_whetstone: 'kampilan',
  kalasag_buckler: 'kalasag',
  balangay_compass: 'pana',
  agimat_brass_bell: 'tungkod',
  bamboo_pit_trap: 'lambat',
  panday_bellows: 'salapang',
  parol_beacon: 'kalawit',
  tuba_torch: 'itak',
};

const LEGACY_FOOD_ID_ALIASES: Readonly<Record<string, FoodCardId>> = {
  sinigang_cauldron: 'sinigang',
  adobo_rations: 'chicken_adobo',
  kakanin_platter: 'bibingka',
  halo_halo_tonic: 'halo_halo',
  buko_nectar: 'taho',
  lechon_feast: 'lechon',
  pan_de_sal_pack: 'pandesal',
  salabat_brew: 'puto',
};

export const DECK_ELIGIBLE_UNITS: readonly UnitDefinition[] = UNIT_DEFINITIONS.filter(
  (u) => u.unitClass === 'frontiers' || u.unitClass === 'weavers' || u.unitClass === 'fables'
);

export const DECK_MAKER_UNITS: readonly UnitDefinition[] = UNIT_DEFINITIONS.filter(
  (u) => u.unitClass === 'makers'
);

const DECK_UNIT_ID_SET = new Set<string>(DECK_ELIGIBLE_UNITS.map((u) => u.id));
const DECK_MAKER_ID_SET = new Set<string>(DECK_MAKER_UNITS.map((u) => u.id));
const MYTHIC_ID_SET = new Set<string>(MYTHIC_HERO_DEFINITIONS.map((m) => m.id));

export function isDeckUnitCardId(id: string): id is DeckUnitCardId {
  return DECK_UNIT_ID_SET.has(id);
}

export function isDeckMakerCardId(id: string): id is MakerUnitId {
  return DECK_MAKER_ID_SET.has(id);
}

export function isDeckMythicId(id: string): id is MythicHeroId {
  return MYTHIC_ID_SET.has(id);
}

export function getSpecialCardDefinition(
  category: SpecialDeckCategory,
  id: string
): SpecialCardDefinition | undefined {
  if (category === 'tool') return TOOL_CARD_BY_ID.get(id);
  return FOOD_CARD_BY_ID.get(id);
}

function buildCanonicalDeckEntries(deck: {
  unitIds: readonly DeckUnitCardId[];
  mythicalIds: readonly MythicHeroId[];
  makerIds: readonly MakerUnitId[];
  toolIds: readonly ToolCardId[];
  foodIds: readonly FoodCardId[];
}): PhygitalCardPoolEntry[] {
  const entries: PhygitalCardPoolEntry[] = [];
  for (const id of deck.makerIds) entries.push({ category: 'maker', cardId: id });
  for (const id of deck.unitIds) entries.push({ category: 'unit', cardId: id });
  for (const id of deck.mythicalIds) entries.push({ category: 'mythical', cardId: id });
  for (const id of deck.toolIds) entries.push({ category: 'tool', cardId: id });
  for (const id of deck.foodIds) entries.push({ category: 'food', cardId: id });
  return entries;
}

const DEFAULT_BASE_DECK = {
  selectedIslands: [0, 1, 2] as IslandSlotIndex[],
  unitIds: [
    'sundalo',
    'arnisador',
    'manggugubat',
    'pulis',
    'bumbero',
    'tikbalang',
    'albularyo',
    'doktor',
    'pari',
    'diwata',
    'mangkukulam',
    'santelmo',
    'musikero',
    'sigbin',
    'tigmamanukan',
    'aswang',
  ] as DeckUnitCardId[],
  mythicalIds: ['bakunawa', 'apolaki', 'mayari'] as MythicHeroId[],
  makerIds: ['magsasaka', 'panday', 'sarangay'] as MakerUnitId[],
  toolIds: ['itak', 'kalasag', 'pana', 'salakot'] as ToolCardId[],
  foodIds: ['banana_cue', 'nilagang_itlog', 'chicken_adobo', 'sinigang'] as FoodCardId[],
};

export const DEFAULT_PLAYER_DECK: PlayerDeckConfig = {
  ...DEFAULT_BASE_DECK,
};

export function clonePlayerDeck(deck: PlayerDeckConfig): PlayerDeckConfig {
  return {
    selectedIslands: [...deck.selectedIslands],
    unitIds: [...deck.unitIds],
    mythicalIds: [...deck.mythicalIds],
    makerIds: [...deck.makerIds],
    toolIds: [...deck.toolIds],
    foodIds: [...deck.foodIds],
  };
}

export function createEmptyPlayerDeck(): PlayerDeckConfig {
  return {
    selectedIslands: [],
    unitIds: [],
    mythicalIds: [],
    makerIds: [],
    toolIds: [],
    foodIds: [],
  };
}

function isValidIslandIndex(value: unknown): value is IslandSlotIndex {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < PLAYER_ISLAND_COUNT
  );
}

function sanitizeCardList<T extends string>(
  raw: unknown,
  isValid: (id: string) => id is T,
  maxLength: number,
  maxCopies = DECK_MAX_CARD_COPIES,
  aliasMap?: Readonly<Record<string, T>>
): T[] {
  if (!Array.isArray(raw)) return [];
  const counts = new Map<string, number>();
  const result: T[] = [];
  for (const item of raw) {
    if (result.length >= maxLength) break;
    if (typeof item !== 'string') continue;
    const mapped = aliasMap && item in aliasMap ? aliasMap[item] : item;
    if (!isValid(mapped)) continue;
    const prev = counts.get(mapped) ?? 0;
    if (prev >= maxCopies) continue;
    counts.set(mapped, prev + 1);
    result.push(mapped);
  }
  return result;
}

export function normalizePlayerDeck(input: unknown): PlayerDeckConfig {
  if (!input || typeof input !== 'object') {
    return clonePlayerDeck(DEFAULT_PLAYER_DECK);
  }
  const raw = input as Partial<PlayerDeckConfig> & { mythicalId?: unknown };

  const islandSeen = new Set<IslandSlotIndex>();
  const selectedIslands: IslandSlotIndex[] = [];
  if (Array.isArray(raw.selectedIslands)) {
    for (const isl of raw.selectedIslands) {
      if (!isValidIslandIndex(isl) || islandSeen.has(isl)) continue;
      islandSeen.add(isl);
      selectedIslands.push(isl);
      if (selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT) break;
    }
  }

  const unitIds = sanitizeCardList(
    raw.unitIds,
    isDeckUnitCardId,
    DECK_QUOTAS.unit
  );

  // Support migrating legacy single mythicalId into mythicalIds if present
  const rawMythicSource = Array.isArray(raw.mythicalIds)
    ? raw.mythicalIds
    : typeof raw.mythicalId === 'string'
      ? [raw.mythicalId]
      : [];
  const mythicalIds = sanitizeCardList(
    rawMythicSource,
    isDeckMythicId,
    DECK_QUOTAS.mythical,
    DECK_MAX_MYTHICAL_COPIES
  );

  const makerIds = sanitizeCardList(
    raw.makerIds,
    isDeckMakerCardId,
    DECK_QUOTAS.maker
  );
  const toolIds = sanitizeCardList(
    raw.toolIds,
    (id): id is ToolCardId => TOOL_CARD_BY_ID.has(id),
    DECK_QUOTAS.tool,
    DECK_MAX_CARD_COPIES,
    LEGACY_TOOL_ID_ALIASES
  );
  const foodIds = sanitizeCardList(
    raw.foodIds,
    (id): id is FoodCardId => FOOD_CARD_BY_ID.has(id),
    DECK_QUOTAS.food,
    DECK_MAX_CARD_COPIES,
    LEGACY_FOOD_ID_ALIASES
  );

  const lists = {
    unitIds,
    mythicalIds,
    makerIds,
    toolIds,
    foodIds,
  };

  return {
    selectedIslands: selectedIslands.sort((a, b) => a - b),
    ...lists,
  };
}

export interface DeckCounts {
  islands: number;
  unit: number;
  mythical: number;
  maker: number;
  tool: number;
  food: number;
  totalCards: number;
}

export function getDeckCounts(deck: PlayerDeckConfig): DeckCounts {
  const unit = deck.unitIds.length;
  const mythical = deck.mythicalIds.length;
  const maker = deck.makerIds.length;
  const tool = deck.toolIds.length;
  const food = deck.foodIds.length;
  return {
    islands: deck.selectedIslands.length,
    unit,
    mythical,
    maker,
    tool,
    food,
    totalCards: unit + mythical + maker + tool + food,
  };
}

export interface DeckValidationResult {
  valid: boolean;
  counts: DeckCounts;
  issues: string[];
}

export function validatePlayerDeck(deck: PlayerDeckConfig): DeckValidationResult {
  const counts = getDeckCounts(deck);
  const issues: string[] = [];

  if (counts.islands !== DECK_ISLAND_REQUIRED_COUNT) {
    issues.push(
      `Choose ${DECK_ISLAND_REQUIRED_COUNT} of ${WEST_ISLAND_THEMES.length} West Islands (${counts.islands}/${DECK_ISLAND_REQUIRED_COUNT}).`
    );
  }
  if (counts.unit !== DECK_QUOTAS.unit) {
    issues.push(
      `Unit Cards (Frontiers, Weavers, Fables): ${counts.unit}/${DECK_QUOTAS.unit}.`
    );
  }
  if (counts.mythical !== DECK_QUOTAS.mythical) {
    issues.push(`Mythical Cards: ${counts.mythical}/${DECK_QUOTAS.mythical}.`);
  }
  if (counts.maker !== DECK_QUOTAS.maker) {
    issues.push(`Makers Cards: ${counts.maker}/${DECK_QUOTAS.maker}.`);
  }
  if (counts.tool !== DECK_QUOTAS.tool) {
    issues.push(`Tool Cards: ${counts.tool}/${DECK_QUOTAS.tool}.`);
  }
  if (counts.food !== DECK_QUOTAS.food) {
    issues.push(`Food Cards: ${counts.food}/${DECK_QUOTAS.food}.`);
  }

  return {
    valid: issues.length === 0,
    counts,
    issues,
  };
}

export function toggleDeckIsland(
  deck: PlayerDeckConfig,
  islandIndex: IslandSlotIndex
): { nextDeck: PlayerDeckConfig; changed: boolean; reason?: 'limit_reached' } {
  const exists = deck.selectedIslands.includes(islandIndex);
  if (exists) {
    return {
      nextDeck: {
        ...clonePlayerDeck(deck),
        selectedIslands: deck.selectedIslands.filter((id) => id !== islandIndex),
      },
      changed: true,
    };
  }
  if (deck.selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT) {
    return { nextDeck: deck, changed: false, reason: 'limit_reached' };
  }
  const nextIslands = [...deck.selectedIslands, islandIndex].sort((a, b) => a - b);
  return {
    nextDeck: {
      ...clonePlayerDeck(deck),
      selectedIslands: nextIslands,
    },
    changed: true,
  };
}

export function countCopiesInList(list: readonly string[], cardId: string): number {
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === cardId) count++;
  }
  return count;
}

export function addCardToDeck(
  deck: PlayerDeckConfig,
  category: DeckCardCategory,
  cardId: string
): {
  nextDeck: PlayerDeckConfig;
  added: boolean;
  reason?: 'invalid_card' | 'category_full' | 'copy_limit_reached';
} {
  const next = clonePlayerDeck(deck);

  if (category === 'mythical') {
    if (!isDeckMythicId(cardId)) {
      return { nextDeck: deck, added: false, reason: 'invalid_card' };
    }
    if (next.mythicalIds.length >= DECK_QUOTAS.mythical) {
      return { nextDeck: deck, added: false, reason: 'category_full' };
    }
    if (countCopiesInList(next.mythicalIds, cardId) >= DECK_MAX_MYTHICAL_COPIES) {
      return { nextDeck: deck, added: false, reason: 'copy_limit_reached' };
    }
    next.mythicalIds.push(cardId);
    return { nextDeck: next, added: true };
  }

  if (category === 'unit') {
    if (!isDeckUnitCardId(cardId)) {
      return { nextDeck: deck, added: false, reason: 'invalid_card' };
    }
    if (next.unitIds.length >= DECK_QUOTAS.unit) {
      return { nextDeck: deck, added: false, reason: 'category_full' };
    }
    if (countCopiesInList(next.unitIds, cardId) >= DECK_MAX_CARD_COPIES) {
      return { nextDeck: deck, added: false, reason: 'copy_limit_reached' };
    }
    next.unitIds.push(cardId);
    return { nextDeck: next, added: true };
  }

  if (category === 'maker') {
    if (!isDeckMakerCardId(cardId)) {
      return { nextDeck: deck, added: false, reason: 'invalid_card' };
    }
    if (next.makerIds.length >= DECK_QUOTAS.maker) {
      return { nextDeck: deck, added: false, reason: 'category_full' };
    }
    if (countCopiesInList(next.makerIds, cardId) >= DECK_MAX_CARD_COPIES) {
      return { nextDeck: deck, added: false, reason: 'copy_limit_reached' };
    }
    next.makerIds.push(cardId);
    return { nextDeck: next, added: true };
  }

  if (category === 'tool') {
    if (!TOOL_CARD_BY_ID.has(cardId)) {
      return { nextDeck: deck, added: false, reason: 'invalid_card' };
    }
    if (next.toolIds.length >= DECK_QUOTAS.tool) {
      return { nextDeck: deck, added: false, reason: 'category_full' };
    }
    if (countCopiesInList(next.toolIds, cardId) >= DECK_MAX_CARD_COPIES) {
      return { nextDeck: deck, added: false, reason: 'copy_limit_reached' };
    }
    next.toolIds.push(cardId as ToolCardId);
    return { nextDeck: next, added: true };
  }

  if (!FOOD_CARD_BY_ID.has(cardId)) {
    return { nextDeck: deck, added: false, reason: 'invalid_card' };
  }
  if (next.foodIds.length >= DECK_QUOTAS.food) {
    return { nextDeck: deck, added: false, reason: 'category_full' };
  }
  if (countCopiesInList(next.foodIds, cardId) >= DECK_MAX_CARD_COPIES) {
    return { nextDeck: deck, added: false, reason: 'copy_limit_reached' };
  }
  next.foodIds.push(cardId as FoodCardId);
  return { nextDeck: next, added: true };
}

export function removeCardFromDeck(
  deck: PlayerDeckConfig,
  category: DeckCardCategory,
  cardId: string
): { nextDeck: PlayerDeckConfig; removed: boolean } {
  const next = clonePlayerDeck(deck);

  const targetList: string[] =
    category === 'unit'
      ? next.unitIds
      : category === 'mythical'
        ? next.mythicalIds
        : category === 'maker'
          ? next.makerIds
          : category === 'tool'
            ? next.toolIds
            : next.foodIds;

  const idx = targetList.lastIndexOf(cardId);
  if (idx === -1) {
    return { nextDeck: deck, removed: false };
  }
  targetList.splice(idx, 1);
  return { nextDeck: next, removed: true };
}

export function autoFillPlayerDeck(deck: PlayerDeckConfig): PlayerDeckConfig {
  let next = clonePlayerDeck(deck);

  for (const theme of WEST_ISLAND_THEMES) {
    if (next.selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT) break;
    if (!next.selectedIslands.includes(theme.index)) {
      next.selectedIslands.push(theme.index);
    }
  }
  next.selectedIslands.sort((a, b) => a - b);

  const fillCategory = (
    category: DeckCardCategory,
    candidates: readonly string[],
    targetQuota: number,
    currentCount: () => number,
    allowSecondPass = true
  ) => {
    for (const id of candidates) {
      if (currentCount() >= targetQuota) break;
      const res = addCardToDeck(next, category, id);
      if (res.added) next = res.nextDeck;
    }
    if (allowSecondPass) {
      for (const id of candidates) {
        if (currentCount() >= targetQuota) break;
        const res = addCardToDeck(next, category, id);
        if (res.added) next = res.nextDeck;
      }
    }
  };

  fillCategory(
    'unit',
    [...DEFAULT_PLAYER_DECK.unitIds, ...DECK_ELIGIBLE_UNITS.map((u) => u.id)],
    DECK_QUOTAS.unit,
    () => next.unitIds.length
  );
  fillCategory(
    'mythical',
    [...DEFAULT_PLAYER_DECK.mythicalIds, ...MYTHIC_HERO_DEFINITIONS.map((m) => m.id)],
    DECK_QUOTAS.mythical,
    () => next.mythicalIds.length,
    false
  );
  fillCategory(
    'maker',
    [...DEFAULT_PLAYER_DECK.makerIds, ...DECK_MAKER_UNITS.map((m) => m.id)],
    DECK_QUOTAS.maker,
    () => next.makerIds.length
  );
  fillCategory(
    'tool',
    [...DEFAULT_PLAYER_DECK.toolIds, ...TOOL_CARDS.map((t) => t.id)],
    DECK_QUOTAS.tool,
    () => next.toolIds.length
  );
  fillCategory(
    'food',
    [...DEFAULT_PLAYER_DECK.foodIds, ...FOOD_CARDS.map((f) => f.id)],
    DECK_QUOTAS.food,
    () => next.foodIds.length
  );

  return next;
}

export function loadPlayerDeck(): PlayerDeckConfig {
  if (typeof window === 'undefined') {
    return clonePlayerDeck(DEFAULT_PLAYER_DECK);
  }
  try {
    const raw = window.localStorage.getItem(DECK_STORAGE_KEY);
    if (!raw) return clonePlayerDeck(DEFAULT_PLAYER_DECK);
    return normalizePlayerDeck(JSON.parse(raw));
  } catch {
    return clonePlayerDeck(DEFAULT_PLAYER_DECK);
  }
}

export function savePlayerDeck(deck: PlayerDeckConfig): PlayerDeckConfig {
  const normalized = normalizePlayerDeck(deck);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }
  return normalized;
}

export function clearPlayerDeckStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DECK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface BattleDeckSetup {
  battleDeck: UnitId[];
  allUnitIds: UnitId[];
  mythicalIds: MythicHeroId[];
  selectedIslands: IslandSlotIndex[];
  toolIds: ToolCardId[];
  foodIds: FoodCardId[];
}

export function deriveBattleSetupFromPlayerDeck(deck: PlayerDeckConfig): BattleDeckSetup {
  const islands =
    deck.selectedIslands.length === DECK_ISLAND_REQUIRED_COUNT
      ? [...deck.selectedIslands]
      : [...DEFAULT_PLAYER_DECK.selectedIslands];

  const seen = new Set<UnitId>();
  const battleDeck: UnitId[] = [];
  const pushUnique = (id: UnitId) => {
    if (battleDeck.length >= BATTLE_DECK_SLOT_COUNT) return;
    if (seen.has(id)) return;
    seen.add(id);
    battleDeck.push(id);
  };

  // Seed up to 2 Makers first so island economy & construction work smoothly alongside units
  for (let i = 0; i < Math.min(2, deck.makerIds.length); i++) {
    pushUnique(deck.makerIds[i]);
  }
  for (const unitId of deck.unitIds) {
    pushUnique(unitId);
  }
  for (const makerId of deck.makerIds) {
    pushUnique(makerId);
  }
  for (const fallback of [...DEFAULT_PLAYER_DECK.makerIds, ...DEFAULT_PLAYER_DECK.unitIds]) {
    pushUnique(fallback);
  }

  const allUnitIds: UnitId[] = [
    ...(deck.unitIds.length > 0 ? deck.unitIds : DEFAULT_PLAYER_DECK.unitIds),
    ...(deck.makerIds.length > 0 ? deck.makerIds : DEFAULT_PLAYER_DECK.makerIds),
  ];

  return {
    battleDeck,
    allUnitIds,
    mythicalIds: [...deck.mythicalIds],
    selectedIslands: islands,
    toolIds: deck.toolIds.length > 0 ? [...deck.toolIds] : [...DEFAULT_PLAYER_DECK.toolIds],
    foodIds: deck.foodIds.length > 0 ? [...deck.foodIds] : [...DEFAULT_PLAYER_DECK.foodIds],
  };
}

export function derivePhygitalCardPoolFromPlayerDeck(
  deck: PlayerDeckConfig
): PhygitalCardPoolEntry[] {
  const filled =
    getDeckCounts(deck).totalCards === DECK_TOTAL_CARDS
      ? clonePlayerDeck(deck)
      : autoFillPlayerDeck(deck);
  return buildCanonicalDeckEntries(filled).slice(0, DECK_TOTAL_CARDS);
}
