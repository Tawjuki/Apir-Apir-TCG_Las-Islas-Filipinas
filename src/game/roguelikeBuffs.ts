export type RoguelikeBuffId =
  | 'bathala_fury'
  | 'ironwood_bulwark'
  | 'monsoon_stride'
  | 'tidal_harvest'
  | 'artisan_swiftness'
  | 'temple_aegis'
  | 'skypiercer_reach'
  | 'tactical_discount'
  | 'babaylan_blessing'
  | 'lightning_cadence';

export type RoguelikeBuffCategory =
  | 'Offense'
  | 'Defense'
  | 'Mobility'
  | 'Economy'
  | 'Utility'
  | 'Sanctuary'
  | 'Support';

export interface RoguelikeBuffDefinition {
  id: RoguelikeBuffId;
  name: string;
  category: RoguelikeBuffCategory;
  effectLine: string;
  description: string;
  accentHex: string;
}

export interface ComputedBuffModifiers {
  attackMultiplier: number;
  maxHpMultiplier: number;
  defenseBonus: number;
  speedMultiplier: number;
  cadenceMultiplier: number;
  attackRangeBonus: number;
  healMultiplier: number;
  pearlRateBonus: number;
  buildingPearlBonusExtra: number;
  buildSpeedMultiplier: number;
  costMultiplier: number;
  guardianDamageBonus: number;
  guardianCooldownMultiplier: number;
}

export const ROGUELIKE_BUFFS: readonly RoguelikeBuffDefinition[] = [
  {
    id: 'bathala_fury',
    name: "Bathala's Fury",
    category: 'Offense',
    effectLine: '+22% Ally Attack',
    description: 'Empowers every current and newly deployed allied unit with stronger strikes.',
    accentHex: '#F0C86E',
  },
  {
    id: 'ironwood_bulwark',
    name: 'Ironwood Bulwark',
    category: 'Defense',
    effectLine: '+25% Max HP · +12 Armor',
    description: 'Hardens all current and future allies and grants immediate bonus health.',
    accentHex: '#6DD0FF',
  },
  {
    id: 'monsoon_stride',
    name: 'Monsoon Stride',
    category: 'Mobility',
    effectLine: '+20% Move Speed · +15% Attack Speed',
    description: 'Allied forces advance across bridges faster and strike more rapidly.',
    accentHex: '#6DC7A4',
  },
  {
    id: 'tidal_harvest',
    name: 'Tidal Pearl Harvest',
    category: 'Economy',
    effectLine: '+120 Pearls Now · +64 Pearls/Turn',
    description: 'Surges Pearl reserves immediately and boosts Pearl income every preparation turn.',
    accentHex: '#F0C86E',
  },
  {
    id: 'artisan_swiftness',
    name: "Artisan's Swift Hands",
    category: 'Utility',
    effectLine: '+45% Build Speed · +30 Pearls/Turn per Building',
    description: 'Makers raise lane structures faster and generate extra Pearls each prep turn.',
    accentHex: '#6DC7A4',
  },
  {
    id: 'temple_aegis',
    name: 'Sun-Temple Aegis',
    category: 'Sanctuary',
    effectLine: '+500 Sanctuary HP · +85 Guardian Bolt',
    description: 'Reinforces the West Sanctuary walls and empowers its defensive lightning.',
    accentHex: '#6DD0FF',
  },
  {
    id: 'skypiercer_reach',
    name: 'Sky-Piercer Reach',
    category: 'Offense',
    effectLine: '+1.4 Attack Range · +12% Ally Attack',
    description: 'Extends weapon reach and empowers all allied units to engage foes earlier.',
    accentHex: '#F07D75',
  },
  {
    id: 'tactical_discount',
    name: 'Tactical Recruitment',
    category: 'Economy',
    effectLine: '-18% Card Pearl Cost · +75 Pearls Now',
    description: 'Reduces deployment costs across your entire deck and adds instant Pearls.',
    accentHex: '#F0C86E',
  },
  {
    id: 'babaylan_blessing',
    name: 'Babaylan Blessing',
    category: 'Support',
    effectLine: '+45% Weaver Healing · Heal Allies 35%',
    description: 'Mends all wounded allies on the field and amplifies future Weaver restoration.',
    accentHex: '#B58DF0',
  },
  {
    id: 'lightning_cadence',
    name: 'Lightning Cadence',
    category: 'Offense',
    effectLine: '+25% Attack Speed · +30% Guardian Rate',
    description: 'Accelerates ally attack cadence and speeds up West Sanctuary defensive bolts.',
    accentHex: '#F07D75',
  },
];

const BUFF_BY_ID = new Map<RoguelikeBuffId, RoguelikeBuffDefinition>(
  ROGUELIKE_BUFFS.map((b) => [b.id, b])
);

export function getRoguelikeBuffDefinition(id: RoguelikeBuffId): RoguelikeBuffDefinition {
  const def = BUFF_BY_ID.get(id);
  if (!def) {
    throw new Error(`Unknown roguelike buff id: ${id}`);
  }
  return def;
}

export function createDefaultBuffModifiers(): ComputedBuffModifiers {
  return {
    attackMultiplier: 1,
    maxHpMultiplier: 1,
    defenseBonus: 0,
    speedMultiplier: 1,
    cadenceMultiplier: 1,
    attackRangeBonus: 0,
    healMultiplier: 1,
    pearlRateBonus: 0,
    buildingPearlBonusExtra: 0,
    buildSpeedMultiplier: 1,
    costMultiplier: 1,
    guardianDamageBonus: 0,
    guardianCooldownMultiplier: 1,
  };
}

export function computeBuffModifiers(
  activeBuffs: Partial<Record<RoguelikeBuffId, number>>
): ComputedBuffModifiers {
  const mods = createDefaultBuffModifiers();

  const stacks = (id: RoguelikeBuffId) => Math.max(0, activeBuffs[id] ?? 0);

  const fury = stacks('bathala_fury');
  const bulwark = stacks('ironwood_bulwark');
  const stride = stacks('monsoon_stride');
  const harvest = stacks('tidal_harvest');
  const artisan = stacks('artisan_swiftness');
  const aegis = stacks('temple_aegis');
  const reach = stacks('skypiercer_reach');
  const discount = stacks('tactical_discount');
  const babaylan = stacks('babaylan_blessing');
  const cadence = stacks('lightning_cadence');

  mods.attackMultiplier = 1 + fury * 0.22 + reach * 0.12;
  mods.maxHpMultiplier = 1 + bulwark * 0.25;
  mods.defenseBonus = bulwark * 12;
  mods.speedMultiplier = 1 + stride * 0.2;
  mods.cadenceMultiplier = Math.max(0.4, Math.pow(0.87, stride) * Math.pow(0.8, cadence));
  mods.attackRangeBonus = reach * 1.4;
  mods.healMultiplier = 1 + babaylan * 0.45;
  mods.pearlRateBonus = harvest * 8;
  mods.buildingPearlBonusExtra = artisan * 3;
  mods.buildSpeedMultiplier = 1 + artisan * 0.45;
  mods.costMultiplier = Math.max(0.45, Math.pow(0.82, discount));
  mods.guardianDamageBonus = aegis * 85;
  mods.guardianCooldownMultiplier = Math.max(0.45, Math.pow(0.77, cadence));

  return mods;
}

export function rollThreeRoguelikeBuffChoices(rng: () => number = Math.random): RoguelikeBuffId[] {
  const pool = ROGUELIKE_BUFFS.map((b) => b.id);
  for (let i = 0; i < 3 && i < pool.length; i++) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
    const j = i + Math.floor(clamped * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3);
}

const ENEMY_ELIGIBLE_BUFFS: readonly RoguelikeBuffId[] = [
  'bathala_fury',
  'ironwood_bulwark',
  'monsoon_stride',
  'skypiercer_reach',
  'lightning_cadence',
  'babaylan_blessing',
];

export function rollEnemyRoguelikeBuff(rng: () => number = Math.random): RoguelikeBuffId {
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return ENEMY_ELIGIBLE_BUFFS[Math.floor(clamped * ENEMY_ELIGIBLE_BUFFS.length)];
}
