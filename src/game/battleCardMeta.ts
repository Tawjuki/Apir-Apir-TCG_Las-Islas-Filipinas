import type { DropZoneSlotCategory } from './cardDropZone3d';
import {
  getEquipmentDefinition,
  isEquipmentCardId,
  type BattleCardId,
  type EquipmentCardId,
} from './equipment';
import type {
  EquipItemFailureReason,
  PhygitalScanFailureReason,
} from './laneBattle';
import {
  getPlayableUnitMeta,
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
} from './mythicHeroes';
import { CLASS_BADGE_ICONS, UI_ICONS } from './uiIcons';
import { getUnitDefinition, type UnitId } from './units';
import {
  getUnitTacticalProfile,
  type SelectablePlayUnitId,
} from './unitTacticalCodex';

export interface ResolvedDigitalCardMeta {
  id: BattleCardId;
  name: string;
  subtitle: string;
  categoryLabel: string;
  subCategoryLabel: string;
  accentHex: string;
  isEquipment: boolean;
  stats: readonly { label: string; value: string }[];
  abilityName: string;
  abilitySummary: string;
}

export type CardPreviewTargetMeta =
  | { kind: 'unit'; id: UnitId; title: string; subtitle: string }
  | { kind: 'mythic'; id: MythicHeroId; title: string; subtitle: string }
  | {
      kind: 'equipment';
      id: EquipmentCardId;
      title: string;
      subtitle: string;
      effectLine: string;
      compatibilityLabel: string;
    };

export interface CardTileMeta {
  name: string;
  cost: number;
  icon: string;
}

export function toCssHex(numHex: number): string {
  return `#${numHex.toString(16).padStart(6, '0')}`;
}

const ARUCO_CATEGORY_ACCENT_HEX: Readonly<Record<string, number>> = {
  frontiers: 0x3cc896,
  weavers: 0x6ba7ff,
  fables: 0xd98aff,
  makers: 0x52d681,
  mythic: 0xffb347,
  tool: 0xf4c45a,
  food: 0xff8a65,
};

export interface ArucoCardBadgeMeta {
  name: string;
  categoryLabel: string;
  accentHex: number;
}

export function resolveArucoCardBadgeMeta(
  cardId: BattleCardId,
  poolCategory?: string
): ArucoCardBadgeMeta {
  if (isEquipmentCardId(cardId)) {
    const def = getEquipmentDefinition(cardId);
    return {
      name: def.name,
      categoryLabel: def.category === 'tool' ? 'Tool' : 'Food',
      accentHex: def.accentColorHex,
    };
  }
  const meta = getPlayableUnitMeta(cardId);
  return {
    name: meta.name,
    categoryLabel:
      meta.isMythic
        ? 'Mythic'
        : meta.isMaker
          ? 'Maker'
          : meta.unitClass.charAt(0).toUpperCase() + meta.unitClass.slice(1),
    accentHex:
      ARUCO_CATEGORY_ACCENT_HEX[meta.cardClassKey] ??
      ARUCO_CATEGORY_ACCENT_HEX[poolCategory ?? ''] ??
      0x8beec8,
  };
}

export function getBattleCardDisplayName(cardId: BattleCardId): string {
  if (isEquipmentCardId(cardId)) {
    return getEquipmentDefinition(cardId).name;
  }
  return getPlayableUnitMeta(cardId).name;
}

export function getCardDropZoneCategory(
  cardId: BattleCardId | null
): DropZoneSlotCategory | null {
  if (!cardId) return null;
  if (isEquipmentCardId(cardId)) return 'tool_food';
  const meta = getPlayableUnitMeta(cardId);
  return meta.isMythic ? 'mythical' : meta.isMaker ? 'maker' : 'unit';
}

export function getCardPreviewMeta(cardId: BattleCardId): CardPreviewTargetMeta {
  if (isEquipmentCardId(cardId)) {
    const eq = getEquipmentDefinition(cardId);
    return {
      kind: 'equipment',
      id: eq.id,
      title: eq.name,
      subtitle: `${eq.subtitle} · ${eq.cost} Pearls`,
      effectLine: eq.effectLine,
      compatibilityLabel: eq.compatibilityLabel,
    };
  }
  const mythicDef = MYTHIC_HERO_DEFINITIONS.find((m) => m.id === cardId);
  if (mythicDef) {
    return {
      kind: 'mythic',
      id: mythicDef.id,
      title: mythicDef.name,
      subtitle: mythicDef.title,
    };
  }
  const unitDef = getUnitDefinition(cardId as UnitId);
  const profile = getUnitTacticalProfile(unitDef.id, 'allies');
  return {
    kind: 'unit',
    id: unitDef.id,
    title: profile.building ? `${unitDef.name} & ${profile.building.name}` : unitDef.name,
    subtitle: profile.building
      ? `${profile.building.passiveName} · ${profile.building.targeting}`
      : unitDef.subtitle,
  };
}

export function getCardTileMeta(cardId: BattleCardId): CardTileMeta {
  if (isEquipmentCardId(cardId)) {
    const eq = getEquipmentDefinition(cardId);
    return {
      name: eq.name,
      cost: eq.cost,
      icon: eq.category === 'tool' ? UI_ICONS.settings : UI_ICONS.canteen,
    };
  }
  const mythicDef = MYTHIC_HERO_DEFINITIONS.find((m) => m.id === cardId);
  if (mythicDef) {
    const profile = getUnitTacticalProfile(mythicDef.id, 'allies');
    return { name: mythicDef.name, cost: profile.stats.cost, icon: UI_ICONS.tarotRare };
  }
  const unitDef = getUnitDefinition(cardId as UnitId);
  const profile = getUnitTacticalProfile(unitDef.id, 'allies');
  const icon = CLASS_BADGE_ICONS[unitDef.unitClass];
  return { name: unitDef.name, cost: profile.stats.cost, icon };
}

export function resolveRealDigitalCardMeta(
  cardId: BattleCardId
): ResolvedDigitalCardMeta {
  if (isEquipmentCardId(cardId)) {
    const eq = getEquipmentDefinition(cardId as EquipmentCardId);
    return {
      id: cardId,
      name: eq.name,
      subtitle: eq.subtitle,
      categoryLabel: eq.category === 'food' ? 'Food' : 'Tool',
      subCategoryLabel: eq.compatibilityLabel,
      accentHex: eq.accentHex,
      isEquipment: true,
      stats: [
        { label: 'Type', value: eq.category === 'food' ? 'Food' : 'Tool' },
        { label: 'Tier', value: eq.rarity },
        { label: 'Fit', value: eq.compatibilityLabel },
      ],
      abilityName: eq.tag,
      abilitySummary: eq.effectLine,
    };
  }

  const profile = getUnitTacticalProfile(cardId as SelectablePlayUnitId);
  const categoryLabel =
    profile.kind === 'mythic' ? 'Mythical' : profile.isNoncombatant ? 'Maker' : 'Unit';
  const primaryAbility =
    profile.abilities.find((a) => a.kind === 'Mythic' || a.kind === 'Active') ??
    profile.abilities[0];

  return {
    id: cardId,
    name: profile.name,
    subtitle: profile.subtitle,
    categoryLabel,
    subCategoryLabel: `${profile.classLabel} · ${profile.roleTag}`,
    accentHex: toCssHex(profile.accentHex),
    isEquipment: false,
    stats: [
      { label: 'HP', value: String(profile.stats.hp) },
      { label: 'ATK', value: String(profile.stats.attack) },
      { label: 'DEF', value: String(profile.stats.defense) },
      { label: 'SPD', value: profile.stats.speed.toFixed(1) },
    ],
    abilityName: profile.building
      ? `${profile.building.name} · ${profile.building.passiveName}`
      : (primaryAbility?.name ?? profile.weapon),
    abilitySummary: profile.building
      ? profile.building.primaryFunction
      : (primaryAbility?.summary ?? profile.subtitle),
  };
}

export function describePhygitalScanFailure(
  reason?: PhygitalScanFailureReason | string,
  code?: string
): string {
  switch (reason) {
    case 'not_phygital_mode':
      return 'Phygital only';
    case 'not_player_prep':
      return 'Prep phase only';
    case 'buff_pending':
      return 'Pick buff first';
    case 'invalid_code':
      return 'Invalid card';
    case 'not_in_drawn_hand':
      return `#${code ?? '???'} not in hand`;
    case 'insufficient_pearls':
      return `Need Pesos (#${code ?? '???'})`;
    case 'unit_cap_reached':
      return 'Squad full';
    case 'type_cap_reached':
      return 'Class cap reached';
    case 'already_deployed':
      return 'Already deployed';
    case 'mythic_cap_reached':
      return 'Mythic limit reached';
    case 'no_compatible_unit':
      return 'No eligible unit';
    default:
      return 'Unavailable';
  }
}

export function describeDeployBlockerText(blockerReason?: string): string | null {
  switch (blockerReason) {
    case 'insufficient_pearls':
      return null;
    case 'unit_cap_reached':
      return 'Squad full — max 4 combat units on the board';
    case 'type_cap_reached':
      return 'Class limit reached — max 2 per class (Frontiers, Weavers, Fables)';
    case 'already_deployed':
      return 'That Mythical is already deployed on the field';
    case 'mythic_cap_reached':
      return 'Mythical limit reached — max 3 Mythicals can be deployed';
    case 'section_full':
      return 'That card slot is already full';
    case 'already_equipped':
      return 'Target unit already holds an equipment card';
    case 'ranged_required':
      return 'Pana and Kalawit only benefit ranged units';
    case 'healer_required':
      return 'Tungkod only benefits units capable of healing allies';
    case 'no_compatible_unit':
      return 'No eligible Allied unit or open White Food/Tool slot available';
    case 'unit_not_found':
      return 'Select an eligible Allied unit to equip';
    case 'not_player_prep':
      return 'Deployments are only allowed during Preparation Phase';
    case 'buff_pending':
      return 'Pick a sanctuary blessing before deploying cards';
    case 'finished':
      return 'Battle has already finished';
    default:
      return null;
  }
}

export function describeEquipFailureHint(reason?: EquipItemFailureReason | string): string | null {
  switch (reason) {
    case 'insufficient_pearls':
      return 'Not enough Pesos for that Food or Tool card';
    case 'section_full':
      return 'That Food & Tool slot already holds an equipment card';
    case 'already_equipped':
      return 'Each unit can hold only one Food or Tool card';
    case 'ranged_required':
      return 'Pana and Kalawit only benefit ranged units';
    case 'healer_required':
      return 'Tungkod only benefits units capable of healing allies';
    case 'unit_not_found':
      return 'Click an eligible Ally unit on the island to equip';
    default:
      return null;
  }
}

export function describeSlotOrDeployFailureHint(
  context: 'slot' | 'maker_slot' | 'board' | 'mythic',
  reason?: string
): string | null {
  if (!reason) return null;
  if (reason === 'insufficient_pearls') {
    if (context === 'board') return 'Not enough Pesos to deploy that unit';
    if (context === 'mythic') return 'Not enough Pesos to deploy Mythical';
    return 'Not enough Pesos to place that card';
  }
  if (reason === 'already_deployed') {
    return context === 'mythic'
      ? 'That Mythical is already on the field'
      : 'That Mythical is already deployed on the field';
  }
  if (reason === 'mythic_cap_reached') {
    return 'Mythical limit reached — max 3 Mythicals can be deployed';
  }
  if (reason === 'unit_cap_reached') {
    return 'Squad full — max 4 combat units can be deployed';
  }
  if (reason === 'type_cap_reached') {
    return 'Type limit reached — max 2 per class (Frontiers, Weavers, Fables)';
  }
  if (reason === 'section_full') {
    return context === 'maker_slot'
      ? 'That Maker slot is already full'
      : 'That card section is already full';
  }
  return null;
}
