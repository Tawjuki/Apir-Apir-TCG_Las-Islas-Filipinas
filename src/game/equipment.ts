import {
  getPlayableAttackPattern,
  getPlayableUnitMeta,
  type PlayableUnitId,
} from './mythicHeroes';
import type { ItemRarity } from './types';

export type FoodCardId =
  | 'banana_cue'
  | 'nilagang_itlog'
  | 'pandesal'
  | 'chicken_adobo'
  | 'halo_halo'
  | 'sinigang'
  | 'lechon'
  | 'taho'
  | 'puto'
  | 'bibingka';

export type ToolCardId =
  | 'itak'
  | 'kalasag'
  | 'pana'
  | 'salakot'
  | 'salapang'
  | 'sibat'
  | 'kampilan'
  | 'lambat'
  | 'tungkod'
  | 'kalawit';

export type EquipmentCardId = FoodCardId | ToolCardId;
export type BattleCardId = PlayableUnitId | EquipmentCardId;
export type EquipmentCategory = 'food' | 'tool';
export type EquipmentCompatibility = 'any' | 'ranged' | 'healer';

export interface EquipmentStatModifiers {
  readonly moveSpeedPct?: number;
  readonly maxHpPct?: number;
  readonly immediateHealMaxHpPct?: number;
  readonly attackPct?: number;
  readonly negativeStatusDurationReductionPct?: number;
  readonly healingReceivedPct?: number;
  readonly damageReductionPct?: number;
  readonly attackSpeedPct?: number;
  readonly basicAttackDamagePct?: number;
  readonly incomingDamageReductionPct?: number;
  readonly incomingRangedDamageReductionPct?: number;
  readonly attackRangePct?: number;
  readonly bonusDamageVsHighHpPct?: number;
  readonly bonusDamageVsHighHpThreshold?: number;
  readonly bonusDamageVsMovementImpairedPct?: number;
  readonly healingEffectivenessPct?: number;
}

export interface EquipmentDefinition {
  readonly id: EquipmentCardId;
  readonly category: EquipmentCategory;
  readonly name: string;
  readonly subtitle: string;
  readonly cost: number;
  readonly rarity: ItemRarity;
  readonly tag: string;
  readonly effectLine: string;
  readonly summary: string;
  readonly accentHex: string;
  readonly accentColorHex: number;
  readonly compatibility: EquipmentCompatibility;
  readonly compatibilityLabel: string;
  readonly modifiers: EquipmentStatModifiers;
}

export const FOOD_CARD_IDS: readonly FoodCardId[] = [
  'banana_cue',
  'nilagang_itlog',
  'pandesal',
  'chicken_adobo',
  'halo_halo',
  'sinigang',
  'lechon',
  'taho',
  'puto',
  'bibingka',
];

export const TOOL_CARD_IDS: readonly ToolCardId[] = [
  'itak',
  'kalasag',
  'pana',
  'salakot',
  'salapang',
  'sibat',
  'kampilan',
  'lambat',
  'tungkod',
  'kalawit',
];

export const ALL_EQUIPMENT_IDS: readonly EquipmentCardId[] = [
  ...FOOD_CARD_IDS,
  ...TOOL_CARD_IDS,
];

/**
 * Units capable of healing other allied units (self-only lifesteal units such as
 * Aswang or Manananggal do not qualify for Tungkod).
 */
export const HEALER_OTHER_UNITS: ReadonlySet<PlayableUnitId> = new Set<PlayableUnitId>([
  'doktor',
  'albularyo',
  'pari',
  'diwata',
  'lakapati',
  'mayari',
  'sarimanok',
]);

export const FOOD_EQUIPMENT_DEFINITIONS: readonly EquipmentDefinition[] = [
  {
    id: 'banana_cue',
    category: 'food',
    name: 'Banana Cue',
    subtitle: 'Caramelized Saba Skewer',
    cost: 45,
    rarity: 'Common',
    tag: 'Mobility',
    effectLine: '+10% Movement Speed',
    summary: 'Provides quick energy, allowing the unit to move faster.',
    accentHex: '#E8A845',
    accentColorHex: 0xe8a845,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { moveSpeedPct: 0.1 },
  },
  {
    id: 'nilagang_itlog',
    category: 'food',
    name: 'Nilagang Itlog',
    subtitle: 'Hearty Boiled Egg',
    cost: 45,
    rarity: 'Common',
    tag: 'Vitality',
    effectLine: '+10% Maximum HP',
    summary: "Improves the unit's endurance through nourishment.",
    accentHex: '#F2C95A',
    accentColorHex: 0xf2c95a,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { maxHpPct: 0.1 },
  },
  {
    id: 'pandesal',
    category: 'food',
    name: 'Pandesal',
    subtitle: 'Warm Dawn Bread Rolls',
    cost: 40,
    rarity: 'Common',
    tag: 'Restore',
    effectLine: 'Immediately restores 15% Maximum HP upon equipping',
    summary: "Restores some of the unit's health when consumed.",
    accentHex: '#DDA266',
    accentColorHex: 0xdda266,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { immediateHealMaxHpPct: 0.15 },
  },
  {
    id: 'chicken_adobo',
    category: 'food',
    name: 'Chicken Adobo',
    subtitle: 'Soy & Garlic Braise',
    cost: 55,
    rarity: 'Common',
    tag: 'Offense',
    effectLine: '+10% ATK',
    summary: "Provides a filling meal that strengthens the unit's attacks.",
    accentHex: '#C97B48',
    accentColorHex: 0xc97b48,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { attackPct: 0.1 },
  },
  {
    id: 'halo_halo',
    category: 'food',
    name: 'Halo-Halo',
    subtitle: 'Layered Shaved-Ice Dessert',
    cost: 55,
    rarity: 'Rare',
    tag: 'Cleanse',
    effectLine: '-20% Negative Status Duration',
    summary: 'Helps the unit recover from harmful effects more quickly.',
    accentHex: '#C47BFF',
    accentColorHex: 0xc47bff,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { negativeStatusDurationReductionPct: 0.2 },
  },
  {
    id: 'sinigang',
    category: 'food',
    name: 'Sinigang',
    subtitle: 'Steaming Tamarind Broth',
    cost: 50,
    rarity: 'Common',
    tag: 'Recovery',
    effectLine: '+10% Healing Received',
    summary: 'Improves the effectiveness of healing received by the unit.',
    accentHex: '#7BC86C',
    accentColorHex: 0x7bc86c,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { healingReceivedPct: 0.1 },
  },
  {
    id: 'lechon',
    category: 'food',
    name: 'Lechon',
    subtitle: 'Crisp Golden Roast Feast',
    cost: 65,
    rarity: 'Rare',
    tag: 'Resilience',
    effectLine: '+10% Damage Reduction',
    summary: "Provides a hearty meal that improves the unit's resilience.",
    accentHex: '#E07542',
    accentColorHex: 0xe07542,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { damageReductionPct: 0.1 },
  },
  {
    id: 'taho',
    category: 'food',
    name: 'Taho',
    subtitle: 'Warm Arnibal & Sago Cup',
    cost: 55,
    rarity: 'Common',
    tag: 'Tempo',
    effectLine: '+10% ATK Speed',
    summary: 'Provides energy that allows the unit to attack more frequently.',
    accentHex: '#E8B878',
    accentColorHex: 0xe8b878,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { attackSpeedPct: 0.1 },
  },
  {
    id: 'puto',
    category: 'food',
    name: 'Puto',
    subtitle: 'Steamed Cheese Rice Cakes',
    cost: 50,
    rarity: 'Common',
    tag: 'Sustenance',
    effectLine: '+5% Maximum HP and +5% Healing Received',
    summary: 'Provides additional nourishment and improves recovery.',
    accentHex: '#F3DF8E',
    accentColorHex: 0xf3df8e,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { maxHpPct: 0.05, healingReceivedPct: 0.05 },
  },
  {
    id: 'bibingka',
    category: 'food',
    name: 'Bibingka',
    subtitle: 'Clay-Oven Banana Leaf Cake',
    cost: 55,
    rarity: 'Common',
    tag: 'Balanced',
    effectLine: '+5% ATK and +5% Movement Speed',
    summary: 'Provides balanced nourishment that improves offense and mobility.',
    accentHex: '#E8B04A',
    accentColorHex: 0xe8b04a,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { attackPct: 0.05, moveSpeedPct: 0.05 },
  },
];

export const TOOL_EQUIPMENT_DEFINITIONS: readonly EquipmentDefinition[] = [
  {
    id: 'itak',
    category: 'tool',
    name: 'Itak',
    subtitle: 'Traditional Utility Bolo',
    cost: 65,
    rarity: 'Rare',
    tag: 'Melee & Basic',
    effectLine: '+15% Basic Attack Damage',
    summary: "A traditional blade that improves the unit's offensive capabilities.",
    accentHex: '#7BC4E2',
    accentColorHex: 0x7bc4e2,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { basicAttackDamagePct: 0.15 },
  },
  {
    id: 'kalasag',
    category: 'tool',
    name: 'Kalasag',
    subtitle: 'Carved Hardwood Shield',
    cost: 65,
    rarity: 'Rare',
    tag: 'Bulwark',
    effectLine: '-10% Incoming Damage',
    summary: 'A protective shield that helps the unit withstand attacks.',
    accentHex: '#D4A853',
    accentColorHex: 0xd4a853,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { incomingDamageReductionPct: 0.1 },
  },
  {
    id: 'pana',
    category: 'tool',
    name: 'Pana',
    subtitle: 'Curved Hardwood Bow',
    cost: 65,
    rarity: 'Rare',
    tag: 'Ranged Reach',
    effectLine: '+15% Attack Range',
    summary: 'Allows ranged units to attack enemies from farther away.',
    accentHex: '#5CC9FF',
    accentColorHex: 0x5cc9ff,
    compatibility: 'ranged',
    compatibilityLabel: 'Ranged Units Only',
    modifiers: { attackRangePct: 0.15 },
  },
  {
    id: 'salakot',
    category: 'tool',
    name: 'Salakot',
    subtitle: 'Woven Conical Headgear',
    cost: 55,
    rarity: 'Common',
    tag: 'Anti-Ranged',
    effectLine: '-15% Incoming Ranged Attack Damage',
    summary: 'Protective headgear that helps defend against ranged attacks.',
    accentHex: '#E4BA66',
    accentColorHex: 0xe4ba66,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { incomingRangedDamageReductionPct: 0.15 },
  },
  {
    id: 'salapang',
    category: 'tool',
    name: 'Salapang',
    subtitle: 'Three-Pronged Harpoon',
    cost: 55,
    rarity: 'Common',
    tag: 'Attack Speed',
    effectLine: '+10% ATK Speed',
    summary: 'A specialized weapon that allows the unit to attack more frequently.',
    accentHex: '#5CE0D6',
    accentColorHex: 0x5ce0d6,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { attackSpeedPct: 0.1 },
  },
  {
    id: 'sibat',
    category: 'tool',
    name: 'Sibat',
    subtitle: 'Leaf-Tipped War Spear',
    cost: 50,
    rarity: 'Common',
    tag: 'Basic Attack',
    effectLine: '+10% Basic Attack Damage',
    summary: "A spear that improves the unit's attacking power.",
    accentHex: '#92B8D9',
    accentColorHex: 0x92b8d9,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { basicAttackDamagePct: 0.1 },
  },
  {
    id: 'kampilan',
    category: 'tool',
    name: 'Kampilan',
    subtitle: 'Split-Tip Broadsword',
    cost: 60,
    rarity: 'Rare',
    tag: 'Opener',
    effectLine: '+10% Damage Against Enemies Above 75% HP',
    summary: 'A traditional blade suited for dealing stronger opening attacks.',
    accentHex: '#E07A48',
    accentColorHex: 0xe07a48,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: {
      bonusDamageVsHighHpPct: 0.1,
      bonusDamageVsHighHpThreshold: 0.75,
    },
  },
  {
    id: 'lambat',
    category: 'tool',
    name: 'Lambat',
    subtitle: 'Weighted Knotted Net',
    cost: 60,
    rarity: 'Rare',
    tag: 'Opportunist',
    effectLine: '+15% Damage Against Movement-Impaired Enemies',
    summary: 'A net that helps the unit take advantage of slowed or immobilized enemies.',
    accentHex: '#6DC7A4',
    accentColorHex: 0x6dc7a4,
    compatibility: 'any',
    compatibilityLabel: 'Any Unit',
    modifiers: { bonusDamageVsMovementImpairedPct: 0.15 },
  },
  {
    id: 'tungkod',
    category: 'tool',
    name: 'Tungkod',
    subtitle: 'Chiseled Healing Staff',
    cost: 60,
    rarity: 'Rare',
    tag: 'Healer Aid',
    effectLine: '+10% Healing Effectiveness',
    summary: "Improves the healing provided by the equipped unit's skills.",
    accentHex: '#6EE8B8',
    accentColorHex: 0x6ee8b8,
    compatibility: 'healer',
    compatibilityLabel: 'Healer Units Only',
    modifiers: { healingEffectivenessPct: 0.1 },
  },
  {
    id: 'kalawit',
    category: 'tool',
    name: 'Kalawit',
    subtitle: 'Curved Grappling Hook',
    cost: 55,
    rarity: 'Common',
    tag: 'Reach',
    effectLine: '+10% Attack Range',
    summary: "A hooked tool that improves the unit's reach when attacking.",
    accentHex: '#93B0C8',
    accentColorHex: 0x93b0c8,
    compatibility: 'ranged',
    compatibilityLabel: 'Ranged Units Only',
    modifiers: { attackRangePct: 0.1 },
  },
];

export const ALL_EQUIPMENT_DEFINITIONS: readonly EquipmentDefinition[] = [
  ...FOOD_EQUIPMENT_DEFINITIONS,
  ...TOOL_EQUIPMENT_DEFINITIONS,
];

const EQUIPMENT_BY_ID = new Map<EquipmentCardId, EquipmentDefinition>(
  ALL_EQUIPMENT_DEFINITIONS.map((def) => [def.id, def])
);

const EQUIPMENT_ID_SET = new Set<string>(ALL_EQUIPMENT_IDS);
const FOOD_ID_SET = new Set<string>(FOOD_CARD_IDS);
const TOOL_ID_SET = new Set<string>(TOOL_CARD_IDS);

export function isEquipmentCardId(id: string): id is EquipmentCardId {
  return EQUIPMENT_ID_SET.has(id);
}

export function isFoodCardId(id: string): id is FoodCardId {
  return FOOD_ID_SET.has(id);
}

export function isToolCardId(id: string): id is ToolCardId {
  return TOOL_ID_SET.has(id);
}

export function getEquipmentDefinition(id: EquipmentCardId): EquipmentDefinition {
  const def = EQUIPMENT_BY_ID.get(id);
  if (!def) {
    throw new Error(`Unknown equipment card ID: ${String(id)}`);
  }
  return def;
}

export function tryGetEquipmentDefinition(id: string): EquipmentDefinition | undefined {
  return EQUIPMENT_BY_ID.get(id as EquipmentCardId);
}

export function isUnitRangedCapable(unitId: PlayableUnitId): boolean {
  return getPlayableAttackPattern(unitId).attackStyle === 'range';
}

export function isUnitHealerCapable(unitId: PlayableUnitId): boolean {
  return HEALER_OTHER_UNITS.has(unitId);
}

export interface EquipmentCompatibilityCheck {
  compatible: boolean;
  reason?: 'ranged_required' | 'healer_required';
}

export function checkUnitEquipmentCompatibility(
  unitId: PlayableUnitId,
  itemId: EquipmentCardId
): EquipmentCompatibilityCheck {
  const def = getEquipmentDefinition(itemId);
  if (def.compatibility === 'ranged' && !isUnitRangedCapable(unitId)) {
    return { compatible: false, reason: 'ranged_required' };
  }
  if (def.compatibility === 'healer' && !isUnitHealerCapable(unitId)) {
    return { compatible: false, reason: 'healer_required' };
  }
  return { compatible: true };
}

export function getEquipmentStatSummaryLabel(
  unitId: PlayableUnitId,
  itemId: EquipmentCardId
): string {
  const def = getEquipmentDefinition(itemId);
  const compat = checkUnitEquipmentCompatibility(unitId, itemId);
  if (!compat.compatible) {
    const meta = getPlayableUnitMeta(unitId);
    return `${def.name} (${meta.name}: ${def.compatibilityLabel})`;
  }
  return `${def.name} — ${def.effectLine}`;
}
