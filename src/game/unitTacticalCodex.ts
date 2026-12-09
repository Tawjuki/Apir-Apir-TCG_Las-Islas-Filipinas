import { MYTHIC_HERO_DEFINITIONS, type MythicHeroId } from './mythicHeroes';
import { UNIT_SKILL_SPECS } from './skills';
import {
  BUILDING_DEFINITIONS,
  BUILDING_SKILL_SPECS,
  type BuildingId,
  type BuildingPassiveTargeting,
} from './voxelBuildings';
import {
  UNIT_ATTACK_PATTERNS,
  UNIT_CLASSES,
  UNIT_DEFINITIONS,
  type AttackStyle,
  type UnitClassId,
  type UnitFaction,
  type UnitId,
} from './units';

export type SelectablePlayUnitId = 'mandirigma' | UnitId | MythicHeroId;

export interface UnitAbilityDescriptor {
  readonly name: string;
  readonly kind: 'Passive' | 'Primary' | 'Active' | 'Mythic';
  readonly cooldownSec: number | null;
  readonly summary: string;
}

export interface UnitTacticalStats {
  readonly hp: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly range: string;
  readonly cadenceSec: number;
  readonly cost: number;
}

export interface MakerBuildingCodexInfo {
  readonly id: BuildingId;
  readonly name: string;
  readonly subtitle: string;
  readonly accentHex: number;
  readonly passiveName: string;
  readonly targeting: BuildingPassiveTargeting;
  readonly primaryFunction: string;
  readonly productionSummary: string;
  readonly passiveSummary: string;
}

export interface UnitTacticalProfile {
  readonly id: SelectablePlayUnitId;
  readonly kind: 'unit' | 'mythic';
  readonly unitClass?: UnitClassId;
  readonly isNoncombatant?: boolean;
  readonly building?: MakerBuildingCodexInfo;
  readonly attackStyle: AttackStyle;
  readonly name: string;
  readonly subtitle: string;
  readonly classLabel: string;
  readonly roleTag: string;
  readonly faction: UnitFaction;
  readonly accentHex: number;
  readonly stats: UnitTacticalStats;
  readonly weapon: string;
  readonly abilities: readonly UnitAbilityDescriptor[];
  readonly lore: string;
}

interface UnitSpecOverride {
  readonly roleTag: string;
  readonly stats: UnitTacticalStats;
  readonly passive: Omit<UnitAbilityDescriptor, 'kind'>;
  readonly signature: Omit<UnitAbilityDescriptor, 'kind'>;
  readonly lore: string;
}

const MANDIRIGMA_PROFILE: UnitTacticalProfile = {
  id: 'mandirigma',
  kind: 'unit',
  unitClass: 'frontiers',
  attackStyle: 'melee',
  name: 'Mandirigma',
  subtitle: 'Pintados Vanguard Spearman',
  classLabel: 'Frontiers',
  roleTag: 'Lane Sentinel',
  faction: 'allies',
  accentHex: UNIT_CLASSES.frontiers.trimColorHex,
  stats: {
    hp: 440,
    attack: 48,
    defense: 30,
    speed: 6.2,
    range: '1.8u Reach',
    cadenceSec: 1.15,
    cost: 115,
  },
  weapon: 'Sibat Leaf-Spear & Kalasag Shield',
  abilities: [
    {
      name: 'Kalasag Guard',
      kind: 'Passive',
      cooldownSec: null,
      summary: 'Reduces incoming frontal ranged and lane-breaker damage by 25% while advancing.',
    },
    {
      name: 'Sibat Vanguard Thrust',
      kind: 'Primary',
      cooldownSec: null,
      summary: 'Delivers crisp steel-tipped spear lunges that pierce light armor along the bridge lane.',
    },
    {
      name: 'Pintados War Cry',
      kind: 'Active',
      cooldownSec: 12,
      summary: 'Rallies nearby West island allies with +15% movement and attack cadence for 4s.',
    },
  ],
  lore:
    'Sworn guardians of the river crossings, Pintados spearmen bear ancestral ink marks earned across island raids. Armed with lacquered kalasag hardwood and forged sibat iron, they hold the bridgeheads against Systema incursions.',
};

const MYTHIC_TACTICAL_DATA: Record<MythicHeroId, Omit<UnitTacticalProfile, 'id' | 'kind' | 'attackStyle' | 'name' | 'subtitle' | 'accentHex' | 'faction'>> = {
  bakunawa: {
    classLabel: 'Mythic Hero',
    roleTag: 'Tank / Protector',
    stats: {
      hp: 300,
      attack: 22,
      defense: 18,
      speed: 3.2,
      range: '2.4u Claws',
      cadenceSec: 1.33,
      cost: 180,
    },
    weapon: 'Abyssal Fangs & Eclipse Scales',
    abilities: [
      {
        name: 'Puso ng Eklipse',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Generates 1 Eclipse Counter (max 5) per damaging enemy attack; negated hits grant 0 counters and counters persist until consumed.',
      },
      {
        name: 'Abyssal Maw Strike',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Melee fangs and claws that strike frontline enemies at 0.75 atk/s.',
      },
      {
        name: 'Kaliskis ng Dilim',
        kind: 'Mythic',
        cooldownSec: null,
        summary: 'Manual active (no range limit, requires >= 1 Eclipse Counter): consumes all counters to grant 1 Eclipse Shield per counter (max 5, 8s), each negating 1 incoming damaging attack.',
      },
    ],
    lore:
      'Born in the sunless trenches between the islands, the great sea-serpent rises whenever moons align above the western temple. Six celestial moons have already fallen to its hunger; only brass gongs and sunlit drums keep the seventh safe.',
  },
  lalahon: {
    classLabel: 'Mythic Hero',
    roleTag: 'Damage Dealer / Area Control',
    stats: {
      hp: 250,
      attack: 25,
      defense: 12,
      speed: 3.5,
      range: '23u Ember',
      cadenceSec: 1.18,
      cost: 175,
    },
    weapon: 'Canlaon Magma Crown & Ash Locusts',
    abilities: [
      {
        name: 'Tibok ng Bulkan',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Advances 1 Heat Stage every 15s (Stage 1 to 4, unremovable by debuffs): Stage 2 +10% Basic DMG; Stage 3 +20% Basic DMG & 5% ATK retaliation; Stage 4 +30% Basic DMG & +10% ATK Speed.',
      },
      {
        name: 'Volcanic Ember Bolt',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Launches superheated magma embers from range at 0.85 atk/s.',
      },
      {
        name: 'Pagsilab ng Kaldera',
        kind: 'Mythic',
        cooldownSec: 16,
        summary: 'Manual active around self (6-vox radius): deals 100% ATK and grants a 20% Max HP shield for 5s. At Stage 4, expands to 10 vox for 200% ATK, applies 4s Burn (5% ATK/sec), and resets to Stage 1.',
      },
    ],
    lore:
      'Enthroned within the smoking caldera of Negros, Lalahon answers neglected harvests with swarms of ember-winged locusts and rivers of stone. Those who honor her hearthfires gain iron forged hotter than mortal bellows can bear.',
  },
  mayari: {
    classLabel: 'Mythic Hero',
    roleTag: 'Support / Protection',
    stats: {
      hp: 240,
      attack: 17,
      defense: 14,
      speed: 3.8,
      range: '23u Crescent',
      cadenceSec: 1.11,
      cost: 170,
    },
    weapon: 'Silver Crescent Scepter',
    abilities: [
      {
        name: 'Biyaya ng Buwan',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Every 20s, grants Lunar Blessing to the lowest HP% living ally (30s unit ICD), preventing 1 fatal instance of damage so the ally remains at 1 HP.',
      },
      {
        name: 'Crescent Moonbeam',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Projects radiant silver lunar crescents at ranged enemies at 0.90 atk/s.',
      },
      {
        name: 'Liwanag ng Kabilugan',
        kind: 'Mythic',
        cooldownSec: 16,
        summary: 'Manual active targeting 1 ally and 1 enemy within 20 vox: heals ally 20% Max HP, grants a 15% Max HP Lunar Shield (5s), and cleanses 1 debuff; slows enemy Move Speed 40% and locks its target for 3s.',
      },
    ],
    lore:
      'Daughter of Bathala and sovereign of the night sky, Mayari walks the island tides with gentle precision and unyielding poise. Her single luminous eye pierces corrupted Systema illusions before they cross the river.',
  },
  sidapa: {
    classLabel: 'Mythic Hero',
    roleTag: 'Debuffer / Damage Dealer',
    stats: {
      hp: 230,
      attack: 21,
      defense: 12,
      speed: 3.6,
      range: '23u Tally',
      cadenceSec: 1.11,
      cost: 170,
    },
    weapon: 'Lifespan Branch & Tally Blade',
    abilities: [
      {
        name: 'Tanda ng Kamatayan',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Ranged basic hits apply 1 Death Mark (max 4). At 4 stacks, target becomes Marked for Death for 4s (+15% damage taken from all allies, -25% healing received), then all marks clear.',
      },
      {
        name: 'Lifespan Tally Bolt',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Strikes distant foes with spirit-carved tally bolts at 0.90 atk/s.',
      },
      {
        name: 'Takdang Kapalaran',
        kind: 'Mythic',
        cooldownSec: 16,
        summary: 'Manual active targeting 1 enemy within 20 vox for 4s: deals 5% target Max HP per second (20% total) and reduces Attack Speed and Movement Speed by 20%.',
      },
    ],
    lore:
      'High atop Mount Madia-as grows the towering bamboo and ironwood tree where Sidapa carves every mortal span. Neither malice nor mercy stays his blade when a thread reaches its carved measure.',
  },
  minokawa: {
    classLabel: 'Mythic Hero',
    roleTag: 'Damage Dealer / Disruptor',
    stats: {
      hp: 270,
      attack: 24,
      defense: 13,
      speed: 4.5,
      range: '2.4u Talons',
      cadenceSec: 1.0,
      cost: 175,
    },
    weapon: 'Sword-Steel Wings & Eclipse Talons',
    abilities: [
      {
        name: 'Anino ng Paglamon',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Deals +10% basic attack damage to enemies below 50% HP. Non-DoT eliminations grant +10% Attack Speed for 4s (refreshes, non-stacking).',
      },
      {
        name: 'Eclipse Talon Slash',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Tears into adjacent foes with razor-silver eclipse talons at 1.00 atk/s.',
      },
      {
        name: 'Paglamon ng Buwan',
        kind: 'Mythic',
        cooldownSec: 12,
        summary: 'Manual active in a chosen direction (up to 12 vox, 4-vox width, stopped by obstacles): deals 150% ATK once per enemy hit and pushes enemies backward by 2 vox.',
      },
    ],
    lore:
      'Forged like living silver beyond the eastern horizon, the giant Bagobo sky-bird carries wings sharp enough to cleave thunderheads. Whenever it perches near the sun-temple, warriors polish shields to mirror its gaze.',
  },
  arimaonga: {
    classLabel: 'Mythic Hero',
    roleTag: 'Damage Dealer / Chaser',
    stats: {
      hp: 290,
      attack: 22,
      defense: 16,
      speed: 4.2,
      range: '2.4u Claws',
      cadenceSec: 1.11,
      cost: 180,
    },
    weapon: 'Eclipse Mane & Lion Claws',
    abilities: [
      {
        name: 'Lakas ng Leon',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Gains +10% Movement Speed when chasing outside basic attack range. Every 3 consecutive basic hits against the same enemy empowers the next basic attack for +30% additional damage.',
      },
      {
        name: 'Solar Lion Maul',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Mauls frontline enemies with blazing golden lion claws at 0.90 atk/s.',
      },
      {
        name: 'Dagundong ng Hari',
        kind: 'Mythic',
        cooldownSec: 14,
        summary: 'Manual active around Arimaonga (8-vox radius) for 3s: reduces enemy Attack Speed by 25% and Movement Speed by 20%.',
      },
    ],
    lore:
      'Proclaimed in Maranao lore as the celestial lion that stalks the eclipse path, Arimaonga strides into battle wrapped in burning gold. Its thunderous voice wakes dormant warriors along every fortified riverbank.',
  },
  sarimanok: {
    classLabel: 'Mythic Hero',
    roleTag: 'Support / Damage Dealer',
    stats: {
      hp: 230,
      attack: 18,
      defense: 11,
      speed: 4.5,
      range: '23u Plumes',
      cadenceSec: 1.0,
      cost: 165,
    },
    weapon: 'Prismatic Plumes & Golden Catch',
    abilities: [
      {
        name: 'Swerte ng Sarimanok',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Generates 1 Fortune every 15s (max 2). On basic attack hit, spends 1 Fortune to restore 10% Max HP to the lowest HP% living ally within 10 vox.',
      },
      {
        name: 'Prismatic Feather Volley',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Fires shimmering enchanted plumes across the battlefield at 1.00 atk/s.',
      },
      {
        name: 'Sayaw ng Makulay na Pakpak',
        kind: 'Mythic',
        cooldownSec: 16,
        summary: 'Manual active at a location within 18 vox (6-vox radius): deals 100% Sarimanok ATK to enemies and grants allies +15% Attack Speed and +10% Movement Speed for 4s.',
      },
    ],
    lore:
      'Crowned in carved okir scrollwork and carrying a gleaming fish of prosperity in its beak, Sarimanok bridges mortal artistry and royal myth. Wherever its rainbow tail unfurls, harvests double and banners stand unbroken.',
  },
  apolaki: {
    classLabel: 'Mythic Hero',
    roleTag: 'Damage Dealer / Burst',
    stats: {
      hp: 280,
      attack: 25,
      defense: 15,
      speed: 4.0,
      range: '2.4u Spear',
      cadenceSec: 1.18,
      cost: 185,
    },
    weapon: 'Solar Kampilan & Sun Spear',
    abilities: [
      {
        name: 'Dugo ng Araw',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Each basic hit grants 1 Solar Charge (max 5; +3% basic DMG/charge; expires 5s without hitting). At 5 charges, next basic consumes all charges for +50% additional damage.',
      },
      {
        name: 'Sun Spear Thrust',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Strikes frontline enemies with radiant solar spear blows at 0.85 atk/s.',
      },
      {
        name: 'Sibat ng Araw',
        kind: 'Mythic',
        cooldownSec: 14,
        summary: 'Manual active targeting 1 enemy within 10 vox for 200% ATK (+5% ATK per consumed Solar Charge), while enemies within 3 vox take 50% of the base skill damage.',
      },
    ],
    lore:
      'Lord of noon sunlight and patron of every Pangasinan and Tagalog champion, Apolaki descends where courage thins. His bronze armor shines like molten brass, turning back darkness across all four island bridges.',
  },
  lakapati: {
    classLabel: 'Mythic Hero',
    roleTag: 'Support / Healer',
    stats: {
      hp: 250,
      attack: 16,
      defense: 13,
      speed: 3.5,
      range: '23u Scepter',
      cadenceSec: 1.18,
      cost: 165,
    },
    weapon: 'Verdant Harvest Scepter',
    abilities: [
      {
        name: 'Biyaya ng Ani',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Generates 1 Harvest Charge every 10s (max 3). When a living ally within 12 vox falls below 50% HP, spends 1 charge to heal the lowest HP% eligible ally (nearest tiebreak) for 15% Max HP.',
      },
      {
        name: 'Verdant Grain Bolt',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Sends golden grain motes toward distant foes at 0.85 atk/s.',
      },
      {
        name: 'Luntiang Pagpapala',
        kind: 'Mythic',
        cooldownSec: 16,
        summary: 'Manual active around Lakapati (8-vox radius): immediately restores 20% Max HP to all living allies in range and grants +10% Movement Speed for 4s.',
      },
    ],
    lore:
      'Revered by planters before the first monsoon seed is sown, Lakapati tends soil, grain, and living waters alike. Even on scorched battlefields, green shoots spring wherever her golden grain-staff touches earth.',
  },
  bacobaco: {
    classLabel: 'Mythic Hero',
    roleTag: 'Tank / Area Control',
    stats: {
      hp: 320,
      attack: 20,
      defense: 22,
      speed: 3.0,
      range: '2.5u Slam',
      cadenceSec: 1.43,
      cost: 190,
    },
    weapon: 'Basalt Sea-Shell & Magma Vents',
    abilities: [
      {
        name: 'Tibay ng Sinaunang Nilalang',
        kind: 'Passive',
        cooldownSec: null,
        summary: 'Each non-DoT enemy attack hitting Bacobaco grants 1 Resilience Stack (max 5; -2% incoming damage per stack, up to 10% reduction) for 5s, refreshing on hit.',
      },
      {
        name: 'Basalt Shell Slam',
        kind: 'Primary',
        cooldownSec: null,
        summary: 'Crushes adjacent enemies with ancient volcanic stone weight at 0.70 atk/s.',
      },
      {
        name: 'Pagyanig ng Kalaliman',
        kind: 'Mythic',
        cooldownSec: 14,
        summary: 'Manual active around self (7-vox radius): deals 120% ATK to enemies, pushes them away by 2 vox, and slows Movement Speed by 30% for 2s.',
      },
    ],
    lore:
      'Ancient as the Zambales reefs and stubborn as bedrock, Bacobaco slumbers beneath coastal volcanoes until foreign iron threatens the shore. Its shell bears coral gardens and glowing basalt vents forged over centuries.',
  },
};

const UNIT_CODEX_OVERRIDES: Record<UnitId, UnitSpecOverride> = {
  // MAKERS (Noncombatants — construct one signature building with one passive skill)
  magsasaka: {
    roleTag: 'Farmhouse Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 65 },
    passive: {
      name: BUILDING_SKILL_SPECS.farmhouse.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.farmhouse.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Seasoned across Luzon rice terraces, the Magsasaka erects a Bahay Kubo Farmhouse in the back lane to harvest meals that empower frontline allies on the same island.',
  },
  panday: {
    roleTag: 'Forge Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 90 },
    passive: {
      name: BUILDING_SKILL_SPECS.forge.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.forge.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'At coal-fired bamboo bellows, Panday smiths raise stone blast-furnace Forges that craft Piercing, Cleaving, and Heavy arms for allied Frontiers on their island.',
  },
  mangingisda: {
    roleTag: 'Fishing Dock Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 75 },
    passive: {
      name: BUILDING_SKILL_SPECS.fishing_dock.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.fishing_dock.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'With woven salakot and timber traps, coastal fishers establish Fishing Docks that haul fresh catch and prepare restorative seafood feasts for wounded allies.',
  },
  tindera: {
    roleTag: 'Sari-Sari Store Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 60 },
    passive: {
      name: BUILDING_SKILL_SPECS.sari_sari_store.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.sari_sari_store.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Keeper of corner tindahan shelves stocked for every crisis, the Tindera builds a Sari-Sari Store that dispatches emergency healing supplies whenever an ally falls below 40% HP.',
  },
  maglalako: {
    roleTag: 'Vendor Stall Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 70 },
    passive: {
      name: BUILDING_SKILL_SPECS.vendor_stall.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.vendor_stall.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Setting up covered kariton awnings stocked with rare trinkets, the Maglalako constructs a Vendor Stall that distributes rotating charms tailored to each ally in need.',
  },
  mason: {
    roleTag: 'Watchtower Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 95 },
    passive: {
      name: BUILDING_SKILL_SPECS.watchtower.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.watchtower.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Master of basalt masonry and elevated vantage points, the Mason raises towering Watchtowers that extend the attack range of every ranged ally stationed on the island.',
  },
  karpintero: {
    roleTag: 'Lumber Mill Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 85 },
    passive: {
      name: BUILDING_SKILL_SPECS.lumber_mill.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.lumber_mill.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Carrying seasoned apitong planks and a circular steel saw, the Karpintero operates a Lumber Mill that permanently fortifies key defenders with timber reinforcements.',
  },
  duwende: {
    roleTag: 'Underground Den Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 75 },
    passive: {
      name: BUILDING_SKILL_SPECS.underground_den.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.underground_den.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Mischievous earth-folk who dig crystal-lit Underground Dens beneath the back lane, summoning independent Duwende Guards to patrol and defend their island.',
  },
  nuno_sa_punso: {
    roleTag: 'Punso Shrine Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 105 },
    passive: {
      name: BUILDING_SKILL_SPECS.punso_shrine.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.punso_shrine.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Ancient guardian of mossy earthen mounds who consecrates a Punso Shrine, sheltering every ally on the island with spirit wards and periodic affliction cleansing.',
  },
  sarangay: {
    roleTag: 'Mining Camp Builder · Noncombatant',
    stats: { hp: 0, attack: 0, defense: 0, speed: 0, range: 'Noncombatant', cadenceSec: 0, cost: 180 },
    passive: {
      name: BUILDING_SKILL_SPECS.mining_camp.passiveName,
      cooldownSec: null,
      summary: BUILDING_SKILL_SPECS.mining_camp.passiveSummary,
    },
    signature: { name: 'None', cooldownSec: null, summary: 'Buildings carry one passive skill only.' },
    lore:
      'Horned quarry warden who drives iron rails into deep mineral veins, smelting Mining Camp alloys that harden a frontline Frontier for the remainder of the battle.',
  },

  // FRONTIERS
  pulis: {
    roleTag: 'Sidearm Enforcer',
    stats: { hp: 105, attack: 11, defense: 10, speed: 4.2, range: '15u Pistol', cadenceSec: 0.83, cost: 95 },
    passive: {
      name: 'Perimeter Discipline',
      cooldownSec: null,
      summary: 'Gains +10 defense when firing behind at least two allied Frontier vanguard units.',
    },
    signature: {
      name: 'Double-Tap Suppression',
      cooldownSec: 8,
      summary: 'Snaps two rapid service-pistol rounds that pierce light armor and interrupt enemy casts.',
    },
    lore:
      'Trained to secure busy island checkpoints under storm pressure, Pulis officers anchor bridgeheads with disciplined sidearm sightlines and brisk double-tap fire.',
  },
  sundalo: {
    roleTag: 'Marksman Infantry',
    stats: { hp: 125, attack: 14, defense: 11, speed: 3.5, range: '20u Rifle', cadenceSec: 1.25, cost: 120 },
    passive: {
      name: 'Zeroed Optics',
      cooldownSec: null,
      summary: 'Consecutive bursts against the same target deal +10% stacking armor-piercing damage.',
    },
    signature: {
      name: 'Suppressive 3-Burst',
      cooldownSec: 9,
      summary: 'Fires three high-velocity rounds that slow advancing enemy bruisers by 25%.',
    },
    lore:
      'Archipelago infantry squads rely on disciplined three-round volleys to thin approaching Systema constructs long before they reach the stone piers.',
  },
  arnisador: {
    roleTag: 'Rapid Blade Duelist',
    stats: { hp: 115, attack: 12, defense: 10, speed: 4.8, range: '1.6u Melee', cadenceSec: 0.71, cost: 110 },
    passive: {
      name: 'Sinawali Parrying',
      cooldownSec: null,
      summary: 'Every fourth stick strike automatically deflects the next incoming melee blow.',
    },
    signature: {
      name: 'Quad-Beat X-Weave',
      cooldownSec: 8,
      summary: 'Unleashes four lightning yantok strikes that shred light units in 0.9s.',
    },
    lore:
      'Practitioners of ancestral Filipino stick-fighting flow between defense and counterstrike faster than the eye can track twin rattan blurs.',
  },
  bumbero: {
    roleTag: 'Hydro-Jet Suppressor',
    stats: { hp: 145, attack: 10, defense: 14, speed: 3.6, range: '10u Jet', cadenceSec: 1.11, cost: 125 },
    passive: {
      name: 'Fireproof Turnout',
      cooldownSec: null,
      summary: 'Takes 40% less burn, lava, and thermal explosive damage while hosing the lane.',
    },
    signature: {
      name: 'High-Pressure Hydro-Jet',
      cooldownSec: 10,
      summary: 'Blasts a sweeping pressurized water stream that strips 40% armor and pushes back foes.',
    },
    lore:
      'Clad in reflective turnout gear with a pressurized SCBA tank and brass nozzle, Bumbero specialists douse advancing flames and push back Systema lines from range.',
  },
  tanod: {
    roleTag: 'Strobe Watchman',
    stats: { hp: 175, attack: 9, defense: 18, speed: 3.2, range: '13u Beam', cadenceSec: 1.25, cost: 80 },
    passive: {
      name: 'Barangay Watch',
      cooldownSec: null,
      summary: 'Reveals stealthy Fables and cloaked ambushers across his patrol lane strobe beam.',
    },
    signature: {
      name: 'Strobe Flare Beam',
      cooldownSec: 9,
      summary: 'Fires high-lumen patrol beam bursts that dazzle frontal attackers for 1.5s from standoff.',
    },
    lore:
      'First to spot shadows slipping across barrio rooftops, Barangay Tanods sweep bridge lanes with piercing high-lumen brass flashlights.',
  },
  manggugubat: {
    roleTag: 'Shielded Swordsman',
    stats: { hp: 140, attack: 13, defense: 15, speed: 4.0, range: '1.7u Melee', cadenceSec: 1.0, cost: 120 },
    passive: {
      name: 'Kampilan Poise',
      cooldownSec: null,
      summary: 'Gains +20% cleave width and blocks 25% projectile damage behind his painted kalasag.',
    },
    signature: {
      name: 'Shield-Check & Rising Arc',
      cooldownSec: 9,
      summary: 'Staggers targets with a shield slam, then carves upward for guaranteed critical damage.',
    },
    lore:
      'Heirs to pre-colonial sea-raiders who carved kingdoms across Luzon and Visayas, bearing long notched kampilan blades feared across the strait.',
  },
  tikbalang: {
    roleTag: 'Feral Flanker',
    stats: { hp: 95, attack: 13, defense: 9, speed: 5.8, range: '1.9u Leap', cadenceSec: 0.91, cost: 145 },
    passive: {
      name: 'Labyrinth Stride',
      cooldownSec: null,
      summary: 'Springs cleanly across rough terrain and gains bonus burst speed after every kill.',
    },
    signature: {
      name: 'Rearing Hoof & Claw Rend',
      cooldownSec: 10,
      summary: 'Leaps forward off digitigrade legs to disrupt enemy backline casters.',
    },
    lore:
      'Towering horse-headed tricksters of mountain bamboo thickets, whose golden-mane hairs bind them into fierce, uncanny vanguard chargers.',
  },
  kapre: {
    roleTag: 'Towering Lane Tank',
    stats: { hp: 180, attack: 16, defense: 22, speed: 2.8, range: '2.5u Sweep', cadenceSec: 1.54, cost: 195 },
    passive: {
      name: 'Acacia Smoke Veil',
      cooldownSec: null,
      summary: 'Thick tobacco haze reduces incoming long-range damage against nearby allies by 15%.',
    },
    signature: {
      name: 'Ironwood Home-Run',
      cooldownSec: 13,
      summary: 'Swings a massive tree trunk in a wide 180-degree arc, hurling light attackers backward.',
    },
    lore:
      'Resting among high balete and acacia boughs with an ever-glowing rolled leaf cigar, the Kapre rises calmly to bat aside entire platoons.',
  },
  bungisngis: {
    roleTag: 'Berserker Juggernaut',
    stats: { hp: 165, attack: 15, defense: 19, speed: 3.1, range: '2.3u Slam', cadenceSec: 1.33, cost: 190 },
    passive: {
      name: 'Thunderous Guffaw',
      cooldownSec: null,
      summary: 'Every third boulder-mace hit shakes the lane, lowering nearby enemy attack by 15%.',
    },
    signature: {
      name: 'Boulder Pulverize',
      cooldownSec: 12,
      summary: 'Crashes its jagged stone mace overhead for massive area splash damage.',
    },
    lore:
      'One-eyed giants of northern forests whose booming laughter echoes leagues ahead of their stone-headed maces—jovial toward allies, catastrophic to walls.',
  },
  siyokoy: {
    roleTag: 'Amphibious Trident Lancer',
    stats: { hp: 135, attack: 12, defense: 14, speed: 4.3, range: '2.4u Trident', cadenceSec: 1.0, cost: 150 },
    passive: {
      name: 'Riverborn Surge',
      cooldownSec: null,
      summary: 'Regenerates health and moves 25% faster while fighting along wet riverbanks and bridges.',
    },
    signature: {
      name: 'Hydro-Coil Twin Skewer',
      cooldownSec: 10,
      summary: 'Coils backward on scaled limbs to pierce two lined-up enemies with coral prongs.',
    },
    lore:
      'Armored in sea-green scales and gill fins, Siyokoy raiders emerge beneath churning bridge pilings to impale careless crossings.',
  },

  // WEAVERS
  doktor: {
    roleTag: 'Field Surgeon',
    stats: { hp: 90, attack: 8, defense: 8, speed: 3.8, range: '10u Triage', cadenceSec: 1.11, cost: 95 },
    passive: {
      name: 'Triage Priority',
      cooldownSec: null,
      summary: 'Automatically directs restorative pulses toward the lowest-HP ally within range.',
    },
    signature: {
      name: 'Emergency Resuscitation',
      cooldownSec: 11,
      summary: 'Restores 160 HP and removes poison/bleed effects from a wounded vanguard.',
    },
    lore:
      'Equipped with crisp coats, stethoscopes, and surgical poise, island field doctors keep bruised Frontiers standing through relentless multi-lane sieges.',
  },
  guro: {
    roleTag: 'Tactical Preceptor',
    stats: { hp: 100, attack: 9, defense: 8, speed: 4.0, range: '13u Decree', cadenceSec: 1.0, cost: 90 },
    passive: {
      name: 'Lesson of Discipline',
      cooldownSec: null,
      summary: 'Nearby allied Makers and Frontiers gain +12% experience and cooldown recovery.',
    },
    signature: {
      name: 'Stern Decree',
      cooldownSec: 10,
      summary: 'Snaps a chalkboard pointer command that exposes enemy armor weak spots (+20% damage taken).',
    },
    lore:
      'Respected in every town plaza, Guro mentors turn raw militia recruits into coordinated lane formations with steady voice and sharp insight.',
  },
  abogado: {
    roleTag: 'Arbitration Tactician',
    stats: { hp: 95, attack: 10, defense: 9, speed: 3.8, range: '13u Decree', cadenceSec: 1.05, cost: 105 },
    passive: {
      name: 'Binding Precedent',
      cooldownSec: null,
      summary: 'Reduces duration of incoming crowd-control debuffs on nearby allies by 30%.',
    },
    signature: {
      name: 'Overruled Objection',
      cooldownSec: 12,
      summary: 'Slams an arbitration decree that silences an enemy spellcaster or buff aura for 2.5s.',
    },
    lore:
      'Carrying heavy leather briefs through civic halls and contested treaties alike, Abogados dismantle corrupted Systema edicts on the spot.',
  },
  albularyo: {
    roleTag: 'Herbal Smoke Healer',
    stats: { hp: 105, attack: 8, defense: 9, speed: 3.7, range: '10u Fumigation', cadenceSec: 1.11, cost: 100 },
    passive: {
      name: 'Tawas Cleansing',
      cooldownSec: null,
      summary: 'Herbal ash clouds gradually strip enemy curses and hexes from friendly formations.',
    },
    signature: {
      name: 'Incense Fumigation Wave',
      cooldownSec: 11,
      summary: 'Fans warm medicinal smoke that heals allies while choking nearby beasts.',
    },
    lore:
      'Steeping crushed herbs, roots, and glowing embers inside cracked clay vessels, rural Albularyos mend wounds that steel and cold iron leave behind.',
  },
  pari: {
    roleTag: 'Sanctuary Cleric',
    stats: { hp: 120, attack: 8, defense: 12, speed: 3.4, range: '13u Blessing', cadenceSec: 1.25, cost: 110 },
    passive: {
      name: 'Bell-Tower Vigil',
      cooldownSec: null,
      summary: 'Grants nearby allies +15% resistance to Fable fear and Systema shadow hexes.',
    },
    signature: {
      name: 'Cross Benediction',
      cooldownSec: 12,
      summary: 'Traces luminous blessings that shield an ally for 140 damage and push back undead.',
    },
    lore:
      'Standing calmly beside sunlit stone chapels, parish priests raise gilded scripture against creeping night terrors along the eastern river.',
  },
  mangkukulam: {
    roleTag: 'Cursed Hexweaver',
    stats: { hp: 85, attack: 12, defense: 7, speed: 3.8, range: '15u Hex', cadenceSec: 1.11, cost: 130 },
    passive: {
      name: 'Sympathetic Bind',
      cooldownSec: null,
      summary: '20% of damage dealt to a hexed enemy echoes onto their nearest ally.',
    },
    signature: {
      name: 'Triple Needle Effigy',
      cooldownSec: 11,
      summary: 'Pierces a bound doll three times, applying heavy armor shred and damage-over-time.',
    },
    lore:
      'Whispering violet bindings over woven cloth dolls and bone needles, Mangkukulam casters cripple towering brutes without ever entering sword reach.',
  },
  mambabarang: {
    roleTag: 'Swarm Conjurer',
    stats: { hp: 90, attack: 11, defense: 8, speed: 3.7, range: '15u Swarm', cadenceSec: 1.18, cost: 135 },
    passive: {
      name: 'Humming Bamboo',
      cooldownSec: null,
      summary: 'Rattling beetles constantly slow attackers within 3u with stinging distractions.',
    },
    signature: {
      name: 'Canister Swarm Unleash',
      cooldownSec: 12,
      summary: 'Uncaps a sealed tube of emerald beetles that chew through enemy armor over 4s.',
    },
    lore:
      'Keepers of sealed bamboo flasks brimming with iridescent beetles, Mambabarang duelists turn quiet river glades into buzzing clouds of dread.',
  },
  diwata: {
    roleTag: 'Radiant Sky Sovereign',
    stats: { hp: 110, attack: 9, defense: 10, speed: 4.0, range: '13u Arcane', cadenceSec: 1.18, cost: 160 },
    passive: {
      name: 'Luminous Wings',
      cooldownSec: null,
      summary: 'Hovers above ground snares and bathes nearby defenders in +12% spell resistance.',
    },
    signature: {
      name: 'Lotus Petal Bloom',
      cooldownSec: 12,
      summary: 'Pulses its floating lotus orb to simultaneously heal allies and scorch dark spirits.',
    },
    lore:
      'Sovereign guardians of untouched mountain springs and mossy balete groves, whose shimmering butterfly wings herald renewal across the archipelago.',
  },
  engkanto: {
    roleTag: 'Arcane Spear Caster',
    stats: { hp: 85, attack: 10, defense: 7, speed: 4.4, range: '15u Lance', cadenceSec: 1.0, cost: 155 },
    passive: {
      name: 'Prismatic Glamour',
      cooldownSec: null,
      summary: 'First strike against an Engkanto suffers a 30% miss chance through shimmering illusions.',
    },
    signature: {
      name: 'Emerald Arcane Lance',
      cooldownSec: 9,
      summary: 'Channels crystal halberd energy to fire piercing emerald arcane lances down the lane.',
    },
    lore:
      'Aristocratic forest immortals draped in woven mist and azure crystal, projecting razor-sharp emerald lances from their halberd tips with cold precision.',
  },
  tamawo: {
    roleTag: 'Thorn-Vine Caster',
    stats: { hp: 90, attack: 11, defense: 8, speed: 4.5, range: '15u Thorn', cadenceSec: 1.0, cost: 150 },
    passive: {
      name: 'Rooted Bark',
      cooldownSec: null,
      summary: 'Immune to knockback while casting on grass lanes and regenerates slowly out of combat.',
    },
    signature: {
      name: 'Thorn-Vine & Spore Volley',
      cooldownSec: 12,
      summary: 'Sweeps emerald sap gauntlets to hurl rooting thorn bolts and forest spores across range.',
    },
    lore:
      'Woven of ancient Visayan moss, living bark, and glowing emerald sap, Tamawo spirits unleash razor thorns and luminous grove spores from behind the vanguard.',
  },

  // FABLES
  tsuper: {
    roleTag: 'Streetwise Wrench Tosser',
    stats: { hp: 120, attack: 8, defense: 10, speed: 4.5, range: '10u Wrench', cadenceSec: 1.25, cost: 100 },
    passive: {
      name: 'Overdrive Shift',
      cooldownSec: null,
      summary: 'Gains +18% attack speed and movement speed after crossing half-lane.',
    },
    signature: {
      name: 'Lug-Nut & Wrench Hurl',
      cooldownSec: 9,
      summary: 'Whips heavy chrome wrenches and brass lug-nuts that stagger advancing frontliners.',
    },
    lore:
      'A veteran king-of-the-road jeepney driver with a shoulder towel and heavy tool kit, lobbing spare chrome wrenches and brass lug-nuts straight through roadblocks.',
  },
  musikero: {
    roleTag: 'Sonic Harana Bard',
    stats: { hp: 90, attack: 9, defense: 8, speed: 4.0, range: '13u Chord', cadenceSec: 1.0, cost: 110 },
    passive: {
      name: 'Rhythmic Cadence',
      cooldownSec: null,
      summary: 'Acoustic chords lift allied movement and attack speed by +10% in a wide aura.',
    },
    signature: {
      name: 'Harana Power-Chord',
      cooldownSec: 10,
      summary: 'Strums an explosive resonant chord wave knocking back circling swarm units.',
    },
    lore:
      'From moonlit plaza serenades to tense island sieges, the Musikero strums warm narra-wood chords that steady shaking hands and rattle hollow armor.',
  },
  tiyanak: {
    roleTag: 'Ambush Striker',
    stats: { hp: 85, attack: 13, defense: 6, speed: 5.0, range: '1.2u Pounce', cadenceSec: 0.83, cost: 85 },
    passive: {
      name: 'Deceptive Wail',
      cooldownSec: null,
      summary: 'Deals +35% bonus ambush damage on its opening pounce against isolated enemies.',
    },
    signature: {
      name: 'Three-Hit Claw Frenzy',
      cooldownSec: 8,
      summary: 'Rips three rapid ankle slashes applying bleeding damage over 3s.',
    },
    lore:
      'Luring travelers off moonlit bamboo paths with faint cries before springing low from undergrowth in a flurry of razor claws.',
  },
  sigbin: {
    roleTag: 'Shadow Skirmisher',
    stats: { hp: 80, attack: 14, defense: 7, speed: 5.8, range: '1.7u Pounce', cadenceSec: 0.91, cost: 125 },
    passive: {
      name: 'Backward Gaze',
      cooldownSec: null,
      summary: 'Ember-tipped tail warns against flankers, boosting rear evasion by 25%.',
    },
    signature: {
      name: 'Ember Tail Lash',
      cooldownSec: 9,
      summary: 'Coils backward and snaps a scorching shadow-tail whip across nearby attackers.',
    },
    lore:
      'Prowling dusk courtyards on backwards-bent hind legs, Sigbin beasts harvest shadows and unleash scorching ember lashes when cornered.',
  },
  santelmo: {
    roleTag: 'Pyro-Spirit Blaster',
    stats: { hp: 85, attack: 12, defense: 7, speed: 4.2, range: '18u Fireball', cadenceSec: 1.11, cost: 140 },
    passive: {
      name: 'Living Cinder',
      cooldownSec: null,
      summary: 'Hovering flame aura melts incoming projectiles slightly and scorches melee attackers.',
    },
    signature: {
      name: 'Twin Inferno Vortex',
      cooldownSec: 10,
      summary: 'Hurls twin alternating fireballs into a swirling crimson burst across tight clusters.',
    },
    lore:
      'Born where marsh lightning kisses river mist, Santelmo flames dance merrily ahead of lost travelers—bright enough to turn night into a crackling inferno.',
  },
  tigmamanukan: {
    roleTag: 'Omen Sky-Scout',
    stats: { hp: 95, attack: 9, defense: 8, speed: 4.5, range: '20u Feather', cadenceSec: 1.0, cost: 125 },
    passive: {
      name: 'Auspicious Flight',
      cooldownSec: null,
      summary: 'Reveals incoming lane deployments early and grants allied scouts +15% vision.',
    },
    signature: {
      name: 'Omen-Feather Volley',
      cooldownSec: 9,
      summary: 'Snaps cobalt wings mid-hover to loose three razor omen feathers across priority targets.',
    },
    lore:
      'Bathala’s cobalt and ivory messenger bird; crossing its path blesses expeditions with clear skies and razor omen feathers launched cleanly from aloft.',
  },
  manananggal: {
    roleTag: 'Aerial Terror',
    stats: { hp: 115, attack: 13, defense: 10, speed: 4.8, range: '2.6u Swoop', cadenceSec: 1.11, cost: 155 },
    passive: {
      name: 'Severed Flight',
      cooldownSec: null,
      summary: 'Ignores ground barricades and deals +25% bonus damage against low-health targets.',
    },
    signature: {
      name: 'Bat-Wing Shockwave',
      cooldownSec: 10,
      summary: 'Claps giant leathery wings to knock back defenders before diving with twin talons.',
    },
    lore:
      'Soaring above palm canopies once dusk falls, the wing-borne Manananggal strikes exposed backlines before vanishing ahead of first dawn light.',
  },
  aswang: {
    roleTag: 'Apex Ambush Hunter',
    stats: { hp: 100, attack: 15, defense: 9, speed: 4.7, range: '1.9u Rend', cadenceSec: 1.0, cost: 165 },
    passive: {
      name: 'Crimson Cloak Shroud',
      cooldownSec: null,
      summary: 'Recovers 12% max HP upon defeating an enemy vanguard and conceals movement speed surges.',
    },
    signature: {
      name: 'Shroud Feint & Talon Rend',
      cooldownSec: 10,
      summary: 'Veils its silhouette in crimson cloth before bursting into staggered talon and tail strikes.',
    },
    lore:
      'Shapeshifting predator of quiet provincial roads, cloaked in deep crimson and guided by keen crimson eyes toward isolated prey.',
  },
  berberoka: {
    roleTag: 'Swamp Tide Colossus',
    stats: { hp: 135, attack: 11, defense: 16, speed: 3.5, range: '2.8u Tide Slam', cadenceSec: 1.25, cost: 215 },
    passive: {
      name: 'Flooded Belly',
      cooldownSec: null,
      summary: 'Reduces physical damage taken by 20% while exhaling mist across nearby river tiles.',
    },
    signature: {
      name: 'Swamp-Tide Inhale & Slam',
      cooldownSec: 13,
      summary: 'Draws enemies inward with a massive tidal inhale, then crushes them with boulder fists.',
    },
    lore:
      'Colossal marsh-dweller of northern swamps that gulps down entire creeks to trap unwary fishers before spitting floodwaters back over the reeds.',
  },
  batibat: {
    roleTag: 'Nightmare Balete Titan',
    stats: { hp: 145, attack: 12, defense: 18, speed: 3.0, range: '2.8u Crush', cadenceSec: 1.43, cost: 230 },
    passive: {
      name: 'Balete Dread Aura',
      cooldownSec: null,
      summary: 'Enemies within 4u suffer a -18% attack cadence curse under the suffocating gloom.',
    },
    signature: {
      name: 'Full-Weight Nightmare Crush',
      cooldownSec: 14,
      summary: 'Drums towering bark-scarred fists before dropping a seismic nightmare slam.',
    },
    lore:
      'Awakened when sacred balete timber is felled without pardon, the towering Batibat crushes sleepers and fortified lanes beneath ancient amber-fissured bulk.',
  },
};

const ALL_PROFILES: Map<SelectablePlayUnitId, UnitTacticalProfile> = new Map();

ALL_PROFILES.set('mandirigma', MANDIRIGMA_PROFILE);

for (const mythic of MYTHIC_HERO_DEFINITIONS) {
  const mData = MYTHIC_TACTICAL_DATA[mythic.id];
  const numericRange = parseFloat(mData.stats.range) || 0;
  ALL_PROFILES.set(mythic.id, {
    id: mythic.id,
    kind: 'mythic',
    attackStyle: numericRange >= 4.4 ? 'range' : 'melee',
    name: mythic.name,
    subtitle: mythic.title,
    classLabel: mData.classLabel,
    roleTag: mData.roleTag,
    faction: 'allies',
    accentHex: mythic.accentHex,
    stats: mData.stats,
    weapon: mData.weapon,
    abilities: mData.abilities,
    lore: mData.lore,
  });
}

const BUILDING_BY_MAKER_ID = new Map(
  BUILDING_DEFINITIONS.map((b) => [b.makerUnitId, b])
);

for (const def of UNIT_DEFINITIONS) {
  const override = UNIT_CODEX_OVERRIDES[def.id];
  const pattern = UNIT_ATTACK_PATTERNS[def.id];
  const classInfo = UNIT_CLASSES[def.unitClass];
  const skillSpec = UNIT_SKILL_SPECS[def.id];
  const buildingDef = BUILDING_BY_MAKER_ID.get(def.id);
  const buildingSkill = buildingDef ? BUILDING_SKILL_SPECS[buildingDef.id] : undefined;

  if (def.unitClass === 'makers' && buildingDef && buildingSkill) {
    ALL_PROFILES.set(def.id, {
      id: def.id,
      kind: 'unit',
      unitClass: def.unitClass,
      isNoncombatant: true,
      building: {
        id: buildingDef.id,
        name: buildingDef.name,
        subtitle: buildingDef.subtitle,
        accentHex: buildingDef.accentHex,
        passiveName: buildingSkill.passiveName,
        targeting: buildingSkill.targeting,
        primaryFunction: buildingSkill.primaryFunction,
        productionSummary: buildingSkill.productionSummary,
        passiveSummary: buildingSkill.passiveSummary,
      },
      attackStyle: pattern.attackStyle,
      name: def.name,
      subtitle: def.subtitle,
      classLabel: classInfo.name,
      roleTag: override.roleTag,
      faction: 'allies',
      accentHex: classInfo.trimColorHex,
      stats: override.stats,
      weapon: `Constructs ${buildingDef.name}`,
      abilities: [
        {
          name: buildingSkill.passiveName,
          kind: 'Passive',
          cooldownSec: null,
          summary: buildingSkill.passiveSummary,
        },
      ],
      lore: override.lore,
    });
    continue;
  }

  const passiveAbility: UnitAbilityDescriptor = skillSpec
    ? {
        name: skillSpec.passiveName,
        kind: 'Passive',
        cooldownSec: null,
        summary: skillSpec.passiveSummary,
      }
    : { ...override.passive, kind: 'Passive' };

  const activeAbility: UnitAbilityDescriptor = skillSpec
    ? {
        name: skillSpec.activeName,
        kind: 'Active',
        cooldownSec: skillSpec.cooldownSec,
        summary: skillSpec.activeSummary,
      }
    : { ...override.signature, kind: 'Active' };

  ALL_PROFILES.set(def.id, {
    id: def.id,
    kind: 'unit',
    unitClass: def.unitClass,
    attackStyle: pattern.attackStyle,
    name: def.name,
    subtitle: def.subtitle,
    classLabel: classInfo.name,
    roleTag: override.roleTag,
    faction: 'allies',
    accentHex: classInfo.trimColorHex,
    stats: override.stats,
    weapon: pattern.weapon,
    abilities: [
      passiveAbility,
      {
        name: pattern.patternName,
        kind: 'Primary',
        cooldownSec: null,
        summary: pattern.description,
      },
      activeAbility,
    ],
    lore: override.lore,
  });
}

export const ALL_SELECTABLE_PLAY_UNIT_IDS: readonly SelectablePlayUnitId[] = [
  'mandirigma',
  ...UNIT_DEFINITIONS.map((u) => u.id),
  ...MYTHIC_HERO_DEFINITIONS.map((m) => m.id),
];

export function getUnitTacticalProfile(
  id: SelectablePlayUnitId,
  faction: UnitFaction = 'allies'
): UnitTacticalProfile {
  const base = ALL_PROFILES.get(id) ?? MANDIRIGMA_PROFILE;
  if (faction !== 'systema' || base.kind === 'mythic' || base.id === 'mandirigma') {
    return base;
  }
  return {
    ...base,
    faction: 'systema',
    subtitle: `Systema Echo · ${base.subtitle}`,
    accentHex: 0xc91a32,
    lore: `${base.lore} Rendered as a translucent red-edged Systema simulation deployed from the eastern storm rift.`,
  };
}

export function getSelectablePlayUnitsByClass(
  category: 'all' | UnitClassId | 'mythics'
): readonly UnitTacticalProfile[] {
  if (category === 'mythics') {
    return MYTHIC_HERO_DEFINITIONS.map((m) => getUnitTacticalProfile(m.id));
  }
  if (category === 'all') {
    return ALL_SELECTABLE_PLAY_UNIT_IDS.map((id) => getUnitTacticalProfile(id));
  }
  const classUnits = UNIT_DEFINITIONS.filter((u) => u.unitClass === category).map((u) =>
    getUnitTacticalProfile(u.id)
  );
  if (category === 'frontiers') {
    return [MANDIRIGMA_PROFILE, ...classUnits];
  }
  return classUnits;
}
