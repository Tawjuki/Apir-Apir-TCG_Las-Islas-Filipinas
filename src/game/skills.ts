import {
  createEmptyBuildingPassiveRuntime,
  type BattleLane,
  type ForgeWeaponProperty,
  type LaneBuildingSlot,
  type LaneIndex,
  type VendorCharmId,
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
  isMythicHeroId,
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
  type PlayableCardClassKey,
  type PlayableUnitId,
} from './mythicHeroes';
import {
  isUnitHealerCapable,
  isUnitRangedCapable,
  type EquipmentCardId,
} from './equipment';
import {
  BRIDGE_HALF_SPAN_X,
  BRIDGE_HALF_WIDTH_Z,
  BRIDGE_LANE_CENTERS_Z,
  ISLAND_EAST_CENTER_X,
  ISLAND_WEST_CENTER_X,
  PLAYER_DEPLOYMENT_ZONE,
  getRiverCenterX,
  isIslandTile,
  type IslandSlotIndex,
} from './voxelWorld';

export type BattleTerrainType = 'normal' | 'forest' | 'beachside' | 'water';

export interface SkillUnitCodexSpec {
  readonly passiveName: string;
  readonly passiveSummary: string;
  readonly activeName: string;
  readonly cooldownSec: number;
  readonly activeSummary: string;
  readonly rangeVox: number;
  readonly castTimeSec: number;
}

export const UNIT_SKILL_SPECS: Partial<Record<UnitId, SkillUnitCodexSpec>> = {
  // ======================== FRONTIERS (10) ========================
  pulis: {
    passiveName: 'Law Enforcement',
    passiveSummary: 'Pulis and its miniatures deal 10% additional basic and skill damage to enemies currently attacking an allied unit.',
    activeName: 'Coordinated Suppression',
    cooldownSec: 8,
    activeSummary: 'Marks current target (preferring one attacking an ally) within 20 vox. Miniatures within 24 vox prioritize it for up to 2s and fire 1 shot (25% own ATK, 0.5s intervals); 2+ hits slow attack speed by 15% for 2s.',
    rangeVox: 20,
    castTimeSec: 0,
  },
  sundalo: {
    passiveName: 'Military Training',
    passiveSummary: 'Sundalo and its miniatures gain 8% basic attack damage while at least one other allied Frontier is within 6 vox (non-stacking).',
    activeName: 'Tactical Barrage',
    cooldownSec: 14,
    activeSummary: 'Bombards a 4 vox area around a target cluster within 24 vox with 3 impacts over 1.5s (60% Base ATK each); 2+ hits slow movement by 15% for 2s while miniatures within 24 vox prioritize foes inside.',
    rangeVox: 24,
    castTimeSec: 0,
  },
  arnisador: {
    passiveName: 'Defensive Footwork',
    passiveSummary: 'Arnisador and its miniatures have a 10% chance to evade incoming melee basic attacks (1s internal cooldown per unit).',
    activeName: 'Rapid Strikes',
    cooldownSec: 8,
    activeSummary: 'Performs 3 consecutive strikes at 0.3s intervals (60% Base ATK each) within 2 vox; miniatures within 12 vox converge on the target and perform one extra strike for 30% of their own ATK.',
    rangeVox: 2,
    castTimeSec: 0,
  },
  bumbero: {
    passiveName: 'Fireproof Gear',
    passiveSummary: 'Bumbero and its miniatures receive 20% less incoming fire damage.',
    activeName: 'High-Pressure Spray',
    cooldownSec: 10,
    activeSummary: 'Blasts a 4x10 vox frontal water spray dealing 80% Base ATK and pushing enemies back 2 vox; miniatures within 16 vox prioritize hit foes and deal +20% of their own ATK on their next hit.',
    rangeVox: 12,
    castTimeSec: 0,
  },
  tanod: {
    passiveName: 'Community Protector',
    passiveSummary: 'Tanod and its miniatures receive 10% less damage while within 5 vox of any allied main unit (non-stacking).',
    activeName: 'Hold the Line!',
    cooldownSec: 10,
    activeSummary: 'Taunts enemies within 6 vox for 2s; miniatures within 12 vox form a defensive perimeter around Tanod with 25% damage reduction for 2s while attacking foes in range.',
    rangeVox: 6,
    castTimeSec: 0,
  },
  manggugubat: {
    passiveName: 'Forest Survival',
    passiveSummary: 'Manggugubat and its miniatures receive 10% less incoming damage while standing on Forest terrain.',
    activeName: 'Wild Cleave',
    cooldownSec: 8,
    activeSummary: 'Cleaves a 120° frontal arc (3 vox) for 120% Base ATK; miniatures within 12 vox strike the nearest enemy in the arc for 35% own ATK, and foes hit by both lose 15% movement speed for 2s.',
    rangeVox: 3,
    castTimeSec: 0,
  },
  tikbalang: {
    passiveName: 'Unnatural Speed',
    passiveSummary: 'Tikbalang and its miniatures gain 15% movement speed while pursuing an enemy outside their basic attack range.',
    activeName: 'Phantom Charge',
    cooldownSec: 10,
    activeSummary: 'Charges up to 12 vox at 12 vox/s toward its target; miniatures within 16 vox follow the charge path, dealing 35% own ATK on collision (once per foe) and pushing enemies back 1 vox.',
    rangeVox: 12,
    castTimeSec: 0,
  },
  kapre: {
    passiveName: 'Mountainous Stature',
    passiveSummary: 'Kapre and its miniatures receive 10% less damage from ranged basic attacks.',
    activeName: 'Smoke of the Giant',
    cooldownSec: 12,
    activeSummary: 'Releases a 6 vox smoke cloud around its target (8 vox range) for 3s reducing enemy vision and attack range by 20%; miniatures within 16 vox prioritize and deal +10% damage to foes inside.',
    rangeVox: 8,
    castTimeSec: 0,
  },
  bungisngis: {
    passiveName: 'Unstoppable Strength',
    passiveSummary: 'Bungisngis and its miniatures deal 10% additional basic and skill damage against enemies with active shields.',
    activeName: 'Crushing Laughter',
    cooldownSec: 14,
    activeSummary: 'Stuns non-immune enemies within 6 vox for 1s; miniatures within 12 vox immediately prioritize the nearest stunned enemy and deal +40% additional damage on their first hit.',
    rangeVox: 6,
    castTimeSec: 0,
  },
  siyokoy: {
    passiveName: 'Aquatic Adaptation',
    passiveSummary: 'Siyokoy and its miniatures gain 10% movement speed while standing on Beachside or Water terrain.',
    activeName: 'Tidal Surge',
    cooldownSec: 12,
    activeSummary: 'Unleashes a 6x20 vox tidal wave at 12 vox/s dealing 120% Base ATK and -25% movement speed for 2s; miniatures within 16 vox prioritize hit foes and deal +25% damage on their first hit.',
    rangeVox: 16,
    castTimeSec: 0,
  },

  // ======================== WEAVERS (10) ========================
  doktor: {
    passiveName: 'Medical Expertise',
    passiveSummary: 'Doktor and allied units within 10 vox receive 5% increased healing (non-stacking).',
    activeName: 'Emergency Treatment',
    cooldownSec: 12,
    activeSummary: 'After a 0.75s cast, heals the lowest HP% injured ally within 24 vox (closest tiebreak) for 25% of their Max HP.',
    rangeVox: 24,
    castTimeSec: 0.75,
  },
  guro: {
    passiveName: 'Discipline',
    passiveSummary: 'Allied units within 10 vox have non-CC negative status effect durations reduced by 10% (non-stacking).',
    activeName: 'Inspiring Lesson',
    cooldownSec: 10,
    activeSummary: 'Inspires allies within 10 vox for 4s, granting +15% basic attack speed (non-stacking).',
    rangeVox: 10,
    castTimeSec: 0,
  },
  abogado: {
    passiveName: 'Legal Defense',
    passiveSummary: 'Abogado and allied units within 8 vox have incoming silence durations reduced by 25% (non-stacking).',
    activeName: 'Objection!',
    cooldownSec: 14,
    activeSummary: 'Interrupts its current enemy target within 20 vox and silences them for 1.5s unless silence-immune.',
    rangeVox: 20,
    castTimeSec: 0,
  },
  albularyo: {
    passiveName: 'Traditional Medicine',
    passiveSummary: 'Every 5s, Albularyo restores 1% of its Max HP and allied units within 8 vox restore 0.5% of their Max HP (non-stacking).',
    activeName: 'Herbal Remedy',
    cooldownSec: 10,
    activeSummary: 'Selects the ally within 20 vox with the most removable debuffs (lowest HP% tiebreak), restores 10% Max HP, and removes 1 removable negative status effect.',
    rangeVox: 20,
    castTimeSec: 0,
  },
  pari: {
    passiveName: 'Blessed Presence',
    passiveSummary: 'Pari and allied units within 10 vox take 5% less incoming damage (non-stacking).',
    activeName: 'Divine Protection',
    cooldownSec: 14,
    activeSummary: 'Grants a 4s shield to the lowest HP% endangered ally within 20 vox absorbing 20% of their Max HP (stronger shield takes priority).',
    rangeVox: 20,
    castTimeSec: 0,
  },
  mangkukulam: {
    passiveName: 'Dark Affinity',
    passiveSummary: 'Mangkukulam deals 10% additional basic and skill damage to enemies affected by any negative status effect.',
    activeName: 'Hex of Weakness',
    cooldownSec: 10,
    activeSummary: 'Curses its current enemy target within 22 vox for 3s, reducing their basic attack and skill damage by 25% (non-stacking).',
    rangeVox: 22,
    castTimeSec: 0,
  },
  mambabarang: {
    passiveName: 'Lingering Curse',
    passiveSummary: 'Enemies affected by Mambabarang negative status effects receive 10% less healing (non-stacking).',
    activeName: 'Infestation',
    cooldownSec: 12,
    activeSummary: 'Infects its current enemy target within 20 vox for 4s, dealing 3% of the target Max HP each second (12% total max; ends on death).',
    rangeVox: 20,
    castTimeSec: 0,
  },
  diwata: {
    passiveName: "Nature's Blessing",
    passiveSummary: 'Allied units within 10 vox gain 5% movement speed (non-stacking).',
    activeName: "Nature's Embrace",
    cooldownSec: 16,
    activeSummary: 'Releases restorative energy within 8 vox, healing all nearby allies (including Diwata) for 12% of their Max HP.',
    rangeVox: 8,
    castTimeSec: 0,
  },
  engkanto: {
    passiveName: 'Mystical Presence',
    passiveSummary: 'Engkanto has a 10% chance to evade incoming ranged basic attacks (1s internal cooldown).',
    activeName: 'Enchanted Veil',
    cooldownSec: 18,
    activeSummary: 'Veils the lowest HP% other ally within 18 vox for 2s, making them untargetable by single-target attacks while unable to attack or cast skills (DoTs and AoE still hit).',
    rangeVox: 18,
    castTimeSec: 0,
  },
  tamawo: {
    passiveName: 'Hidden Nature',
    passiveSummary: 'When Tamawo falls below 40% HP, it gains 15% evasion for 3s (25s internal cooldown; does not evade area or guaranteed-hit attacks).',
    activeName: 'Illusionary Confusion',
    cooldownSec: 12,
    activeSummary: 'Confuses its current enemy target within 20 vox for 3s, reducing their basic attack accuracy by 40%.',
    rangeVox: 20,
    castTimeSec: 0,
  },

  // ======================== FABLES (10) ========================
  tsuper: {
    passiveName: 'Public Transport',
    passiveSummary: 'After disembarking from transport, allies gain 10% movement speed for 3s (non-stacking).',
    activeName: 'Full Speed Ahead!',
    cooldownSec: 16,
    activeSummary: 'Picks up to 2 lowest HP% movable allies within 8 vox and transports them up to 16 vox backward at 8 vox/s toward safety (passengers cannot attack or cast while carried).',
    rangeVox: 8,
    castTimeSec: 0,
  },
  musikero: {
    passiveName: 'Rhythmic Inspiration',
    passiveSummary: 'Allied units within 8 vox gain 5% attack speed (non-stacking).',
    activeName: 'Battle Symphony',
    cooldownSec: 12,
    activeSummary: 'Plays a 4s melody across 12 vox granting nearby allies +15% attack speed and +10% movement speed (non-stacking).',
    rangeVox: 12,
    castTimeSec: 0,
  },
  tiyanak: {
    passiveName: 'Deceptive Appearance',
    passiveSummary: 'Tiyanak deals 15% additional basic attack damage to enemies below 30% HP.',
    activeName: 'Bloodcurdling Cry',
    cooldownSec: 12,
    activeSummary: 'Releases a terrifying cry that silences non-immune enemies within 6 vox for 1.5s.',
    rangeVox: 6,
    castTimeSec: 0,
  },
  sigbin: {
    passiveName: 'Night Stalker',
    passiveSummary: 'Sigbin gains 10% movement speed while outside enemy vision; ends immediately when detected.',
    activeName: 'Shadow Pounce',
    cooldownSec: 10,
    activeSummary: 'Leaps up to 12 vox to its current target (blocked by solid obstacles), dealing 150% Base ATK and reducing movement speed by 30% for 2s.',
    rangeVox: 12,
    castTimeSec: 0,
  },
  santelmo: {
    passiveName: 'Ethereal Flame',
    passiveSummary: "Santelmo's burn effects reduce enemy movement speed by 10% while active (non-stacking).",
    activeName: 'Flaming Orb',
    cooldownSec: 12,
    activeSummary: 'Launches a 12 vox/s orb within 20 vox exploding in a 4 vox radius for 120% Base ATK fire damage and a 3s burn (5% Base ATK/sec, refreshes without stacking).',
    rangeVox: 20,
    castTimeSec: 0,
  },
  tigmamanukan: {
    passiveName: 'Forewarning',
    passiveSummary: 'Reveals concealed enemies within 10 vox while unobstructed by walls or detection-blocking terrain.',
    activeName: 'Omen of Fate',
    cooldownSec: 14,
    activeSummary: 'Marks its current enemy target within 20 vox for 4s, causing it to take +10% damage from all allied sources and revealing it even if concealed.',
    rangeVox: 20,
    castTimeSec: 0,
  },
  manananggal: {
    passiveName: 'Predatory Regeneration',
    passiveSummary: 'When Manananggal eliminates an enemy, it restores 3% of its Max HP (1s internal cooldown; self-only).',
    activeName: 'Severed Form',
    cooldownSec: 18,
    activeSummary: 'Splits upper and lower bodies for 4s (max 12 vox separation). The flying upper body attacks independently for 100% Base ATK while the stationary lower body stays vulnerable.',
    rangeVox: 12,
    castTimeSec: 0,
  },
  aswang: {
    passiveName: 'Blood Hunger',
    passiveSummary: 'Aswang deals 10% additional basic attack damage to enemies below 50% HP.',
    activeName: "Predator's Feast",
    cooldownSec: 12,
    activeSummary: 'Lunges its target within 2 vox for 150% Base ATK and heals 30% of the damage dealt (canceled if target dies first).',
    rangeVox: 2,
    castTimeSec: 0,
  },
  berberoka: {
    passiveName: 'Aquatic Ambush',
    passiveSummary: 'Berberoka deals 10% additional basic attack damage to enemies affected by movement-reducing effects.',
    activeName: 'Drowning Trap',
    cooldownSec: 16,
    activeSummary: 'Creates a 4 vox water trap at target location (12 vox range) for 6s; grounded enemies entering are pulled 2 vox inward once and slowed by 30% for 2s.',
    rangeVox: 12,
    castTimeSec: 0,
  },
  batibat: {
    passiveName: 'Sleep Paralysis',
    passiveSummary: 'Enemies hitting Batibat with a melee basic attack suffer 10% reduced attack speed for 2s (2s internal cooldown per enemy).',
    activeName: 'Nightmare Slumber',
    cooldownSec: 16,
    activeSummary: 'After a 0.5s cast, puts a non-immune, non-incapacitated target within 6 vox to sleep for 3s (direct damage wakes; DoTs do not wake).',
    rangeVox: 6,
    castTimeSec: 0.5,
  },
};

export interface TimedModifier {
  id: string;
  pct: number;
  timer: number;
  seq?: number;
}

export interface UnitStatusEffects {
  stunTimer: number;
  sleepTimer: number;
  silenceTimer: number;
  tauntTimer: number;
  tauntTargetUid: string | null;
  weaknessTimer: number;
  confusionTimer: number;
  veilTimer: number;
  omenMarkTimer: number;
  omenMarkFaction: UnitFaction | null;
  shieldHp: number;
  shieldTimer: number;
  burnTimer: number;
  burnTicksLeft: number;
  burnTickTimer: number;
  burnDps: number;
  burnSourceFaction: UnitFaction | null;
  burnSlowActive: boolean;
  infestationTimer: number;
  infestationTicksLeft: number;
  infestationTickTimer: number;
  infestationSourceFaction: UnitFaction | null;
  mambabarangDebuffActive: boolean;
  tanodPerimeterTimer: number;
  inspiringLessonTimer: number;
  battleSymphonyTimer: number;
  publicTransportTimer: number;
  farmMealTimer: number;
  seafoodFeastTimer: number;
  seafoodFeastTicksLeft: number;
  seafoodFeastTickTimer: number;
  vendorCharm: VendorCharmId | null;
  vendorCharmTimer: number;
  eclipseShieldStacks: number;
  eclipseShieldTimer: number;
  lunarBlessingActive: boolean;
  lunarBlessingIcd: number;
  targetLockTimer: number;
  lockedTargetUid: string | null;
  deathMarks: number;
  markedForDeathTimer: number;
  markedForDeathFaction: UnitFaction | null;
  fatedDestinyTimer: number;
  fatedDestinyTicksLeft: number;
  fatedDestinyTickTimer: number;
  fatedDestinySourceFaction: UnitFaction | null;
  minokawaFrenzyTimer: number;
  sarimanokDanceTimer: number;
  lakapatiSpeedTimer: number;
  resilienceStacks: number;
  resilienceTimer: number;
  statusOrderSeq: number;
  statusAppliedAt: Record<string, number>;
  moveSlows: TimedModifier[];
  atkSlows: TimedModifier[];
}

export interface FrontierMiniatureCoordination {
  mode: UnitId | null;
  timer: number;
  activationId: number;
  targetUid: string | null;
  areaX: number;
  areaZ: number;
  areaRadius: number;
  shotsLeft: number;
  shotIntervalTimer: number;
  extraAttackPending: boolean;
  bonusDamageAvailable: boolean;
  affectedEnemyUids: string[];
  hitBonusConsumedUids: string[];
  chargeTargetX: number;
  chargeTargetZ: number;
  chargeDirX: number;
  chargeDirZ: number;
  chargeSpeed: number;
  chargeRemainingDist: number;
  chargeHitUids: string[];
}

export interface UnitChargeState {
  dirX: number;
  dirZ: number;
  speed: number;
  remainingDist: number;
}

export interface UnitCombatState {
  baseAttack: number;
  isMiniature: boolean;
  leaderUid: string | null;
  renderScale: number;
  miniaturesInitialized: boolean;
  isSeveredUpperBody: boolean;
  lowerBodyUid: string | null;
  upperBodyUid: string | null;
  isDuwendeGuard: boolean;
  guardHomeX: number;
  guardHomeZ: number;
  guardDetectionRange: number;
  forgeWeapon: ForgeWeaponProperty | null;
  lumberReinforced: boolean;
  lumberMaxHpBonus: number;
  alloyReinforced: boolean;
  sariSariIcd: number;
  vulnerableToGroundTraps: boolean;
  stunImmune: boolean;
  silenceImmune: boolean;
  sleepImmune: boolean;
  tauntImmune: boolean;
  moveSlowImmune: boolean;
  atkSlowImmune: boolean;
  displacementImmune: boolean;
  inEngage: boolean;
  engageDelayRemaining: number;
  activeCooldown: number;
  castRemaining: number;
  castSkillId: PlayableUnitId | null;
  castTargetUid: string | null;
  currentTargetUid: string | null;
  lastAttackTargetUid: string | null;
  lastAttackTargetFaction: UnitFaction | null;
  lastAttackAge: number;
  defensiveFootworkIcd: number;
  mysticalPresenceIcd: number;
  hiddenNatureIcd: number;
  hiddenNatureTimer: number;
  traditionalMedicineTimer: number;
  predatoryRegenIcd: number;
  sleepParalysisIcdByAttacker: Record<string, number>;
  eclipseCounters: number;
  heatStage: number;
  heatStageTimer: number;
  lunarBlessingTimer: number;
  arimaongaConsecutiveTargetUid: string | null;
  arimaongaConsecutiveHits: number;
  fortuneCharges: number;
  fortuneTimer: number;
  solarCharges: number;
  solarDecayTimer: number;
  harvestCharges: number;
  harvestTimer: number;
  arnisadorStrikesLeft: number;
  arnisadorStrikeTimer: number;
  arnisadorTargetUid: string | null;
  chargeState: UnitChargeState | null;
  severedState: { remaining: number; maxSep: number } | null;
  transportCarrier: { passengerUids: string[]; destX: number; destZ: number; speed: number } | null;
  transportedByUid: string | null;
  frontierCoord: FrontierMiniatureCoordination;
  statuses: UnitStatusEffects;
}

export interface BattleObstacle {
  x: number;
  z: number;
  radius: number;
  blocksSight?: boolean;
  blocksMovement?: boolean;
}

export interface PulisCoordinationState {
  activationId: number;
  leaderUid: string;
  faction: UnitFaction;
  targetUid: string;
  timer: number;
  hitsReceived: number;
}

export interface SundaloBarrageZone {
  activationId: number;
  leaderUid: string;
  faction: UnitFaction;
  x: number;
  z: number;
  radius: number;
  baseDamage: number;
  impactsLeft: number;
  impactTimer: number;
  hitCounts: Record<string, number>;
}

export interface SmokeCloudZone {
  leaderUid: string;
  faction: UnitFaction;
  x: number;
  z: number;
  radius: number;
  timer: number;
}

export interface TidalWaveEffect {
  activationId: number;
  leaderUid: string;
  faction: UnitFaction;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  width: number;
  maxLength: number;
  traveled: number;
  speed: number;
  damage: number;
  hitUids: string[];
}

export interface FlamingOrbEffect {
  sourceUid: string;
  faction: UnitFaction;
  x: number;
  z: number;
  targetUid: string | null;
  targetX: number;
  targetZ: number;
  speed: number;
  explosionRadius: number;
  impactDamage: number;
  burnDamagePerTick: number;
}

export interface DrowningTrapZone {
  sourceUid: string;
  faction: UnitFaction;
  x: number;
  z: number;
  radius: number;
  timer: number;
  slowDuration: number;
  pulledUids: string[];
}

export interface BattlefieldEffectsState {
  nextActivationSeq: number;
  pulisCoordinations: PulisCoordinationState[];
  sundaloBarrages: SundaloBarrageZone[];
  smokeClouds: SmokeCloudZone[];
  tidalWaves: TidalWaveEffect[];
  flamingOrbs: FlamingOrbEffect[];
  drowningTraps: DrowningTrapZone[];
}

export interface SkillBattleUnit {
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
  pendingBuildingId: string | null;
  isHealer: boolean;
  equippedItemId?: EquipmentCardId | null;
  originalBaseMaxHp?: number;
  originalBaseAttack?: number;
  originalBaseSpeed?: number;
  originalBaseRange?: number;
  originalBaseCadenceSec?: number;
  combat: UnitCombatState;
}

export interface SkillSparkEvent {
  x: number;
  y: number;
  z: number;
  color: number;
  kind: 'strike' | 'heal' | 'build' | 'keep';
}

export interface SkillProjectileEvent {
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

export interface SkillStepEvents<TUnit extends SkillBattleUnit = SkillBattleUnit> {
  spawnedUnits: TUnit[];
  removedUnitIds: string[];
  sparks: SkillSparkEvent[];
  projectiles: SkillProjectileEvent[];
}

export interface SkillBattleContext<
  TUnit extends SkillBattleUnit = SkillBattleUnit,
  TState = {
    lanes: BattleLane[];
    eastLanes?: BattleLane[];
    activeWestIsland: IslandSlotIndex;
    activeEastIsland: IslandSlotIndex;
    units: TUnit[];
    miniatures: TUnit[];
    nextEntitySeq: number;
    buffModifiers: { healMultiplier: number };
    enemyBuffModifiers: { healMultiplier: number };
    effects: BattlefieldEffectsState;
    obstacles?: BattleObstacle[];
    terrainOverride?: (x: number, z: number) => BattleTerrainType;
  }
> {
  state: TState;
  events: SkillStepEvents<TUnit>;
  rng: () => number;
  constrainPosition: (unit: TUnit, prevX: number, prevZ: number) => void;
  getGroundY: (x: number, z: number) => number;
  createSeveredUpperBody: (leader: TUnit) => TUnit;
  createDuwendeGuard?: (slot: LaneBuildingSlot, spawnX: number, spawnZ: number) => TUnit;
}

export function isNoncombatantMaker(
  unit: Pick<SkillBattleUnit, 'unitClass' | 'combat'>
): boolean {
  return unit.unitClass === 'makers' && !unit.combat.isDuwendeGuard;
}

export function hasStandingIslandBuilding(
  state: { lanes?: readonly BattleLane[]; eastLanes?: readonly BattleLane[] } | undefined,
  buildingKind: string,
  faction: UnitFaction = 'allies'
): boolean {
  const lanes = faction === 'allies' ? state?.lanes : state?.eastLanes;
  if (!lanes) return false;
  for (let i = 0; i < lanes.length; i++) {
    const slots = lanes[i].buildingSlots;
    for (let j = 0; j < slots.length; j++) {
      const slot = slots[j];
      if (slot.status === 'occupied' && !slot.isDestroyed && slot.buildingKind === buildingKind) {
        return true;
      }
    }
  }
  return false;
}

export function recordStatusApplied(statuses: UnitStatusEffects, key: string): void {
  if (!statuses.statusAppliedAt[key]) {
    statuses.statusAppliedAt[key] = ++statuses.statusOrderSeq;
  }
}

export function createEmptyStatuses(): UnitStatusEffects {
  return {
    stunTimer: 0,
    sleepTimer: 0,
    silenceTimer: 0,
    tauntTimer: 0,
    tauntTargetUid: null,
    weaknessTimer: 0,
    confusionTimer: 0,
    veilTimer: 0,
    omenMarkTimer: 0,
    omenMarkFaction: null,
    shieldHp: 0,
    shieldTimer: 0,
    burnTimer: 0,
    burnTicksLeft: 0,
    burnTickTimer: 0,
    burnDps: 0,
    burnSourceFaction: null,
    burnSlowActive: false,
    infestationTimer: 0,
    infestationTicksLeft: 0,
    infestationTickTimer: 0,
    infestationSourceFaction: null,
    mambabarangDebuffActive: false,
    tanodPerimeterTimer: 0,
    inspiringLessonTimer: 0,
    battleSymphonyTimer: 0,
    publicTransportTimer: 0,
    farmMealTimer: 0,
    seafoodFeastTimer: 0,
    seafoodFeastTicksLeft: 0,
    seafoodFeastTickTimer: 0,
    vendorCharm: null,
    vendorCharmTimer: 0,
    eclipseShieldStacks: 0,
    eclipseShieldTimer: 0,
    lunarBlessingActive: false,
    lunarBlessingIcd: 0,
    targetLockTimer: 0,
    lockedTargetUid: null,
    deathMarks: 0,
    markedForDeathTimer: 0,
    markedForDeathFaction: null,
    fatedDestinyTimer: 0,
    fatedDestinyTicksLeft: 0,
    fatedDestinyTickTimer: 0,
    fatedDestinySourceFaction: null,
    minokawaFrenzyTimer: 0,
    sarimanokDanceTimer: 0,
    lakapatiSpeedTimer: 0,
    resilienceStacks: 0,
    resilienceTimer: 0,
    statusOrderSeq: 0,
    statusAppliedAt: {},
    moveSlows: [],
    atkSlows: [],
  };
}

export function createEmptyFrontierCoord(): FrontierMiniatureCoordination {
  return {
    mode: null,
    timer: 0,
    activationId: 0,
    targetUid: null,
    areaX: 0,
    areaZ: 0,
    areaRadius: 0,
    shotsLeft: 0,
    shotIntervalTimer: 0,
    extraAttackPending: false,
    bonusDamageAvailable: false,
    affectedEnemyUids: [],
    hitBonusConsumedUids: [],
    chargeTargetX: 0,
    chargeTargetZ: 0,
    chargeDirX: 0,
    chargeDirZ: 0,
    chargeSpeed: 0,
    chargeRemainingDist: 0,
    chargeHitUids: [],
  };
}

export function createInitialUnitCombatState(
  baseAttack: number,
  options?: {
    isMiniature?: boolean;
    leaderUid?: string | null;
    renderScale?: number;
    isSeveredUpperBody?: boolean;
    lowerBodyUid?: string | null;
    isDuwendeGuard?: boolean;
    guardHomeX?: number;
    guardHomeZ?: number;
    guardDetectionRange?: number;
  }
): UnitCombatState {
  return {
    baseAttack,
    isMiniature: options?.isMiniature ?? false,
    leaderUid: options?.leaderUid ?? null,
    renderScale: options?.renderScale ?? 1,
    miniaturesInitialized: false,
    isSeveredUpperBody: options?.isSeveredUpperBody ?? false,
    lowerBodyUid: options?.lowerBodyUid ?? null,
    upperBodyUid: null,
    isDuwendeGuard: options?.isDuwendeGuard ?? false,
    guardHomeX: options?.guardHomeX ?? -72,
    guardHomeZ: options?.guardHomeZ ?? 0,
    guardDetectionRange: options?.guardDetectionRange ?? 10,
    forgeWeapon: null,
    lumberReinforced: false,
    lumberMaxHpBonus: 0,
    alloyReinforced: false,
    sariSariIcd: 0,
    vulnerableToGroundTraps: false,
    stunImmune: false,
    silenceImmune: false,
    sleepImmune: false,
    tauntImmune: false,
    moveSlowImmune: false,
    atkSlowImmune: false,
    displacementImmune: false,
    inEngage: false,
    engageDelayRemaining: 0,
    activeCooldown: 0,
    castRemaining: 0,
    castSkillId: null,
    castTargetUid: null,
    currentTargetUid: null,
    lastAttackTargetUid: null,
    lastAttackTargetFaction: null,
    lastAttackAge: 999,
    defensiveFootworkIcd: 0,
    mysticalPresenceIcd: 0,
    hiddenNatureIcd: 0,
    hiddenNatureTimer: 0,
    traditionalMedicineTimer: 5.0,
    predatoryRegenIcd: 0,
    sleepParalysisIcdByAttacker: {},
    eclipseCounters: 0,
    heatStage: 1,
    heatStageTimer: 15.0,
    lunarBlessingTimer: 20.0,
    arimaongaConsecutiveTargetUid: null,
    arimaongaConsecutiveHits: 0,
    fortuneCharges: 0,
    fortuneTimer: 15.0,
    solarCharges: 0,
    solarDecayTimer: 0,
    harvestCharges: 0,
    harvestTimer: 10.0,
    arnisadorStrikesLeft: 0,
    arnisadorStrikeTimer: 0,
    arnisadorTargetUid: null,
    chargeState: null,
    severedState: null,
    transportCarrier: null,
    transportedByUid: null,
    frontierCoord: createEmptyFrontierCoord(),
    statuses: createEmptyStatuses(),
  };
}

export function createEmptyBattlefieldEffects(): BattlefieldEffectsState {
  return {
    nextActivationSeq: 1,
    pulisCoordinations: [],
    sundaloBarrages: [],
    smokeClouds: [],
    tidalWaves: [],
    flamingOrbs: [],
    drowningTraps: [],
  };
}

export function resetCombatStateForNewRound(unit: SkillBattleUnit): void {
  const c = unit.combat;
  if (c.lumberMaxHpBonus > 0) {
    unit.maxHp = Math.max(1, Number((unit.maxHp - c.lumberMaxHpBonus).toFixed(2)));
    unit.hp = Math.min(unit.maxHp, unit.hp);
  }
  c.forgeWeapon = null;
  c.lumberReinforced = false;
  c.lumberMaxHpBonus = 0;
  c.alloyReinforced = false;
  c.sariSariIcd = 0;
  c.inEngage = false;
  c.engageDelayRemaining = 0;
  c.activeCooldown = 0;
  c.castRemaining = 0;
  c.castSkillId = null;
  c.castTargetUid = null;
  c.currentTargetUid = null;
  c.lastAttackTargetUid = null;
  c.lastAttackTargetFaction = null;
  c.lastAttackAge = 999;
  c.defensiveFootworkIcd = 0;
  c.mysticalPresenceIcd = 0;
  c.hiddenNatureIcd = 0;
  c.hiddenNatureTimer = 0;
  c.traditionalMedicineTimer = 5.0;
  c.predatoryRegenIcd = 0;
  c.sleepParalysisIcdByAttacker = {};
  c.eclipseCounters = 0;
  c.heatStage = 1;
  c.heatStageTimer = 15.0;
  c.lunarBlessingTimer = 20.0;
  c.arimaongaConsecutiveTargetUid = null;
  c.arimaongaConsecutiveHits = 0;
  c.fortuneCharges = 0;
  c.fortuneTimer = 15.0;
  c.solarCharges = 0;
  c.solarDecayTimer = 0;
  c.harvestCharges = 0;
  c.harvestTimer = 10.0;
  c.arnisadorStrikesLeft = 0;
  c.arnisadorStrikeTimer = 0;
  c.arnisadorTargetUid = null;
  c.chargeState = null;
  c.severedState = null;
  c.upperBodyUid = null;
  c.transportCarrier = null;
  c.transportedByUid = null;
  c.frontierCoord = createEmptyFrontierCoord();
  c.statuses = createEmptyStatuses();
}

export function isFlyingUnit(unit: Pick<SkillBattleUnit, 'unitId' | 'combat'>): boolean {
  if (unit.combat.isDuwendeGuard) return false;
  if (unit.combat.isSeveredUpperBody) return true;
  if (isMythicHeroId(unit.unitId)) return false;
  return getUnitDefinition(unit.unitId).rigArchetype === 'hover';
}

export function isUnitMovementImpaired(unit: SkillBattleUnit): boolean {
  const s = unit.combat.statuses;
  return s.moveSlows.length > 0 || s.burnSlowActive || s.stunTimer > 0 || s.sleepTimer > 0;
}

export function isUnitIncapacitated(unit: SkillBattleUnit): boolean {
  const s = unit.combat.statuses;
  return (
    s.stunTimer > 0 ||
    s.sleepTimer > 0 ||
    s.veilTimer > 0 ||
    unit.combat.transportedByUid !== null ||
    unit.combat.severedState !== null
  );
}

export function getBattleTerrainAt(
  state: {
    activeWestIsland: IslandSlotIndex;
    activeEastIsland: IslandSlotIndex;
    terrainOverride?: (x: number, z: number) => BattleTerrainType;
  },
  x: number,
  z: number
): BattleTerrainType {
  if (state.terrainOverride) {
    return state.terrainOverride(x, z);
  }
  const onBridge =
    Math.abs(x) <= BRIDGE_HALF_SPAN_X + 0.9 &&
    BRIDGE_LANE_CENTERS_Z.some((bz) => Math.abs(z - bz) <= BRIDGE_HALF_WIDTH_Z + 0.1);
  if (!isIslandTile(Math.round(x), Math.round(z)) && !onBridge) {
    return 'water';
  }
  const rx = x - getRiverCenterX(z);
  const onWest = x < -BRIDGE_HALF_SPAN_X;
  const onEast = x > BRIDGE_HALF_SPAN_X;
  const islandCenterX = onWest ? ISLAND_WEST_CENTER_X : ISLAND_EAST_CENTER_X;
  const radialDist = Math.hypot(x - islandCenterX, z);

  // Coastal rim or Coral Abyss island provides Beachside / Water terrain
  if (
    (onWest && state.activeWestIsland === 2) ||
    (onEast && state.activeEastIsland === 2)
  ) {
    if (radialDist > 26 || Math.abs(z) > 14) return 'water';
    return 'beachside';
  }
  if (Math.abs(rx) <= BRIDGE_HALF_SPAN_X + 6.5 || radialDist >= 32) {
    return 'beachside';
  }

  // Homestead (Island 1) or wooded outer island clearings count as Forest terrain
  if (
    (onWest && state.activeWestIsland === 1) ||
    (onEast && state.activeEastIsland === 1) ||
    Math.abs(z) >= 12
  ) {
    return 'forest';
  }

  return 'normal';
}

function segmentIntersectsCircle(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  r: number
): boolean {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = cx - ax;
  const wz = cz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const px = ax + vx * t;
  const pz = az + vz * t;
  const dx = cx - px;
  const dz = cz - pz;
  return dx * dx + dz * dz <= r * r;
}

export function isPathBlockedByObstacle(
  state: { obstacles?: BattleObstacle[] },
  ax: number,
  az: number,
  bx: number,
  bz: number,
  kind: 'movement' | 'sight'
): boolean {
  if (!state.obstacles || state.obstacles.length === 0) return false;
  for (let i = 0; i < state.obstacles.length; i++) {
    const obs = state.obstacles[i];
    if (kind === 'sight' && obs.blocksSight === false) continue;
    if (kind === 'movement' && obs.blocksMovement === false) continue;
    if (segmentIntersectsCircle(ax, az, bx, bz, obs.x, obs.z, obs.radius)) {
      return true;
    }
  }
  return false;
}

function isInsideSmoke(effects: BattlefieldEffectsState, unit: SkillBattleUnit): boolean {
  for (let i = 0; i < effects.smokeClouds.length; i++) {
    const cloud = effects.smokeClouds[i];
    if (cloud.timer <= 0 || cloud.faction === unit.faction) continue;
    if (Math.hypot(unit.x - cloud.x, unit.z - cloud.z) <= cloud.radius) {
      return true;
    }
  }
  return false;
}

export function getEffectiveVisionRange(
  effects: BattlefieldEffectsState,
  unit: SkillBattleUnit
): number {
  const baseVision = 14;
  return isInsideSmoke(effects, unit) ? baseVision * 0.8 : baseVision;
}

export function getEffectiveAttackRange(
  effects: BattlefieldEffectsState,
  unit: SkillBattleUnit,
  state?: { lanes?: readonly BattleLane[]; eastLanes?: readonly BattleLane[] }
): number {
  let range = unit.attackRange;
  // Tool Equipment: Pana (+15% Attack Range) & Kalawit (+10% Attack Range) — Ranged units only (original base stat)
  if (unit.equippedItemId && isUnitRangedCapable(unit.unitId)) {
    const origRange = unit.originalBaseRange ?? unit.attackRange;
    if (unit.equippedItemId === 'pana') {
      range += origRange * 0.15;
    } else if (unit.equippedItemId === 'kalawit') {
      range += origRange * 0.1;
    }
  }
  // Mason Watchtower - Elevated Command: +20% Attack Range for allied ranged units on same island
  if (
    !isNoncombatantMaker(unit) &&
    getPlayableAttackPattern(unit.unitId).attackStyle === 'range' &&
    hasStandingIslandBuilding(state, 'watchtower', unit.faction)
  ) {
    range *= 1.2;
  }
  return isInsideSmoke(effects, unit) ? range * 0.8 : range;
}

export function isUnitDetectedByEnemyFaction(
  state: { effects: BattlefieldEffectsState; obstacles?: BattleObstacle[] },
  unit: SkillBattleUnit,
  enemies: readonly SkillBattleUnit[]
): boolean {
  if (unit.combat.statuses.omenMarkTimer > 0 && unit.combat.statuses.omenMarkFaction !== unit.faction) {
    return true;
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0 || e.faction === unit.faction || isNoncombatantMaker(e)) continue;
    const dist = Math.hypot(e.x - unit.x, e.z - unit.z);
    // Tigmamanukan Forewarning reveals concealed enemies within 10 vox if unobstructed
    if (e.unitId === 'tigmamanukan' && !e.combat.isMiniature && dist <= 10) {
      if (!isPathBlockedByObstacle(state, e.x, e.z, unit.x, unit.z, 'sight')) {
        return true;
      }
    }
    const vis = getEffectiveVisionRange(state.effects, e);
    if (dist <= vis && !isPathBlockedByObstacle(state, e.x, e.z, unit.x, unit.z, 'sight')) {
      return true;
    }
  }
  return false;
}

export function countRemovableNegativeEffects(unit: SkillBattleUnit): number {
  const s = unit.combat.statuses;
  let count = 0;
  if (s.stunTimer > 0) count++;
  if (s.sleepTimer > 0) count++;
  if (s.silenceTimer > 0) count++;
  if (s.tauntTimer > 0) count++;
  if (s.weaknessTimer > 0) count++;
  if (s.confusionTimer > 0) count++;
  if (s.burnTimer > 0) count++;
  if (s.infestationTimer > 0) count++;
  if (s.omenMarkTimer > 0) count++;
  if (s.fatedDestinyTimer > 0) count++;
  if (s.targetLockTimer > 0) count++;
  count += s.moveSlows.length;
  count += s.atkSlows.length;
  return count;
}

export function removeOneNegativeStatus(unit: SkillBattleUnit): boolean {
  const s = unit.combat.statuses;
  if (s.stunTimer > 0) { s.stunTimer = 0; return true; }
  if (s.sleepTimer > 0) { s.sleepTimer = 0; return true; }
  if (s.silenceTimer > 0) { s.silenceTimer = 0; delete s.statusAppliedAt.silence; return true; }
  if (s.tauntTimer > 0) { s.tauntTimer = 0; s.tauntTargetUid = null; delete s.statusAppliedAt.taunt; return true; }
  if (s.weaknessTimer > 0) { s.weaknessTimer = 0; delete s.statusAppliedAt.weakness; return true; }
  if (s.confusionTimer > 0) { s.confusionTimer = 0; delete s.statusAppliedAt.confusion; return true; }
  if (s.infestationTimer > 0) {
    s.infestationTimer = 0;
    s.infestationTicksLeft = 0;
    s.mambabarangDebuffActive = false;
    delete s.statusAppliedAt.infestation;
    return true;
  }
  if (s.burnTimer > 0) {
    s.burnTimer = 0;
    s.burnTicksLeft = 0;
    s.burnSlowActive = false;
    delete s.statusAppliedAt.burn;
    return true;
  }
  if (s.fatedDestinyTimer > 0) {
    s.fatedDestinyTimer = 0;
    s.fatedDestinyTicksLeft = 0;
    s.fatedDestinySourceFaction = null;
    delete s.statusAppliedAt.fatedDestiny;
    return true;
  }
  if (s.targetLockTimer > 0) {
    s.targetLockTimer = 0;
    s.lockedTargetUid = null;
    delete s.statusAppliedAt.targetLock;
    return true;
  }
  if (s.omenMarkTimer > 0) { s.omenMarkTimer = 0; s.omenMarkFaction = null; delete s.statusAppliedAt.omenMark; return true; }
  if (s.moveSlows.length > 0) { s.moveSlows.shift(); return true; }
  if (s.atkSlows.length > 0) { s.atkSlows.shift(); return true; }
  return false;
}

/**
 * Punso Shrine Ancestral Sanctuary: removes 1 oldest removable negative status effect first,
 * explicitly excluding hard crowd-control effects (Stun and Sleep).
 */
export function removeOldestCleanableNegativeStatus(unit: SkillBattleUnit): boolean {
  const s = unit.combat.statuses;
  type CleanCandidate = { seq: number; clear: () => void };
  const candidates: CleanCandidate[] = [];

  if (s.silenceTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.silence ?? 0,
      clear: () => { s.silenceTimer = 0; delete s.statusAppliedAt.silence; },
    });
  }
  if (s.tauntTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.taunt ?? 0,
      clear: () => { s.tauntTimer = 0; s.tauntTargetUid = null; delete s.statusAppliedAt.taunt; },
    });
  }
  if (s.weaknessTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.weakness ?? 0,
      clear: () => { s.weaknessTimer = 0; delete s.statusAppliedAt.weakness; },
    });
  }
  if (s.confusionTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.confusion ?? 0,
      clear: () => { s.confusionTimer = 0; delete s.statusAppliedAt.confusion; },
    });
  }
  if (s.infestationTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.infestation ?? 0,
      clear: () => {
        s.infestationTimer = 0;
        s.infestationTicksLeft = 0;
        s.mambabarangDebuffActive = false;
        delete s.statusAppliedAt.infestation;
      },
    });
  }
  if (s.burnTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.burn ?? 0,
      clear: () => {
        s.burnTimer = 0;
        s.burnTicksLeft = 0;
        s.burnSlowActive = false;
        delete s.statusAppliedAt.burn;
      },
    });
  }
  if (s.fatedDestinyTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.fatedDestiny ?? 0,
      clear: () => {
        s.fatedDestinyTimer = 0;
        s.fatedDestinyTicksLeft = 0;
        s.fatedDestinySourceFaction = null;
        delete s.statusAppliedAt.fatedDestiny;
      },
    });
  }
  if (s.targetLockTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.targetLock ?? 0,
      clear: () => {
        s.targetLockTimer = 0;
        s.lockedTargetUid = null;
        delete s.statusAppliedAt.targetLock;
      },
    });
  }
  if (s.omenMarkTimer > 0) {
    candidates.push({
      seq: s.statusAppliedAt.omenMark ?? 0,
      clear: () => { s.omenMarkTimer = 0; s.omenMarkFaction = null; delete s.statusAppliedAt.omenMark; },
    });
  }
  for (let i = 0; i < s.moveSlows.length; i++) {
    const mod = s.moveSlows[i];
    candidates.push({
      seq: mod.seq ?? 0,
      clear: () => {
        const idx = s.moveSlows.indexOf(mod);
        if (idx >= 0) s.moveSlows.splice(idx, 1);
      },
    });
  }
  for (let i = 0; i < s.atkSlows.length; i++) {
    const mod = s.atkSlows[i];
    candidates.push({
      seq: mod.seq ?? 0,
      clear: () => {
        const idx = s.atkSlows.indexOf(mod);
        if (idx >= 0) s.atkSlows.splice(idx, 1);
      },
    });
  }

  if (candidates.length === 0) return false;
  candidates.sort((a, b) => a.seq - b.seq);
  candidates[0].clear();
  return true;
}

export function hasAnyNegativeStatus(unit: SkillBattleUnit): boolean {
  return countRemovableNegativeEffects(unit) > 0 || unit.combat.statuses.mambabarangDebuffActive || unit.combat.statuses.markedForDeathTimer > 0;
}

function hasAlliedAuraWithin(
  allies: readonly SkillBattleUnit[],
  target: SkillBattleUnit,
  unitId: UnitId,
  radiusVox: number
): boolean {
  const rSq = radiusVox * radiusVox;
  for (let i = 0; i < allies.length; i++) {
    const a = allies[i];
    if (a.hp <= 0 || a.faction !== target.faction || a.unitId !== unitId || a.combat.isMiniature) continue;
    const dx = a.x - target.x;
    const dz = a.z - target.z;
    if (dx * dx + dz * dz <= rSq) return true;
  }
  return false;
}

export function computeModifiedStatusDuration(
  baseDuration: number,
  target: SkillBattleUnit,
  alliesOfTarget: readonly SkillBattleUnit[],
  options: {
    isHardCc: boolean;
    isSilence?: boolean;
    isCrowdControl?: boolean;
    state?: { lanes?: readonly BattleLane[]; eastLanes?: readonly BattleLane[] };
  }
): number {
  let mult = 1.0;
  // Guro Discipline: non-CC negative status durations reduced 10% within 10 vox (non-stacking)
  if (!options.isHardCc && hasAlliedAuraWithin(alliesOfTarget, target, 'guro', 10)) {
    mult *= 0.9;
  }
  // Abogado Legal Defense: incoming silence duration reduced 25% within 8 vox (non-stacking)
  if (options.isSilence && hasAlliedAuraWithin(alliesOfTarget, target, 'abogado', 8)) {
    mult *= 0.75;
  }
  // Punso Shrine Ancestral Sanctuary: -15% negative status effect duration for allies on same island
  if (!isNoncombatantMaker(target) && hasStandingIslandBuilding(options.state, 'punso_shrine', target.faction)) {
    mult *= 0.85;
  }
  // Sarangay Mining Camp Alloy: -10% crowd-control duration
  if ((options.isHardCc || options.isCrowdControl) && target.combat.alloyReinforced) {
    mult *= 0.9;
  }
  // Halo-Halo Food Equipment: -20% Negative Status Duration
  if (target.equippedItemId === 'halo_halo') {
    mult *= 0.8;
  }
  return Math.max(0.05, Number((baseDuration * mult).toFixed(4)));
}

function applyMoveSlow(
  target: SkillBattleUnit,
  alliesOfTarget: readonly SkillBattleUnit[],
  id: string,
  pct: number,
  baseDuration: number,
  state?: { lanes?: readonly BattleLane[] }
): void {
  if (target.combat.moveSlowImmune) return;
  const dur = computeModifiedStatusDuration(baseDuration, target, alliesOfTarget, { isHardCc: false, state });
  const existing = target.combat.statuses.moveSlows.find((m) => m.id === id);
  if (existing) {
    existing.pct = Math.max(existing.pct, pct);
    existing.timer = Math.max(existing.timer, dur);
  } else {
    target.combat.statuses.moveSlows.push({
      id,
      pct,
      timer: dur,
      seq: ++target.combat.statuses.statusOrderSeq,
    });
  }
}

function applyAtkSlow(
  target: SkillBattleUnit,
  alliesOfTarget: readonly SkillBattleUnit[],
  id: string,
  pct: number,
  baseDuration: number,
  state?: { lanes?: readonly BattleLane[] }
): void {
  if (target.combat.atkSlowImmune) return;
  const dur = computeModifiedStatusDuration(baseDuration, target, alliesOfTarget, { isHardCc: false, state });
  const existing = target.combat.statuses.atkSlows.find((m) => m.id === id);
  if (existing) {
    existing.pct = Math.max(existing.pct, pct);
    existing.timer = Math.max(existing.timer, dur);
  } else {
    target.combat.statuses.atkSlows.push({
      id,
      pct,
      timer: dur,
      seq: ++target.combat.statuses.statusOrderSeq,
    });
  }
}

export function getEffectiveAttackDamageMultiplier(unit: SkillBattleUnit): number {
  const s = unit.combat.statuses;
  let mod = 1.0;
  if (s.farmMealTimer > 0) mod += 0.2;
  if (s.vendorCharm === 'warriors_charm' && s.vendorCharmTimer > 0) mod += 0.2;
  return mod;
}

export function getEffectiveMoveSpeed(
  state: { effects: BattlefieldEffectsState; activeWestIsland: IslandSlotIndex; activeEastIsland: IslandSlotIndex; terrainOverride?: (x: number, z: number) => BattleTerrainType },
  unit: SkillBattleUnit,
  allies: readonly SkillBattleUnit[],
  enemies: readonly SkillBattleUnit[],
  isPursuingOutsideRange: boolean
): number {
  const s = unit.combat.statuses;
  if (s.stunTimer > 0 || s.sleepTimer > 0 || unit.combat.severedState !== null || unit.combat.transportedByUid !== null) {
    return 0;
  }

  let bonusPct = 0;
  // Diwata Nature's Blessing: +5% move speed within 10 vox (non-stacking)
  if (hasAlliedAuraWithin(allies, unit, 'diwata', 10)) {
    bonusPct += 0.05;
  }
  // Musikero Battle Symphony: +10% move speed (non-stacking)
  if (s.battleSymphonyTimer > 0) {
    bonusPct += 0.1;
  }
  // Tsuper Public Transport: +10% move speed for 3s after disembark (non-stacking)
  if (s.publicTransportTimer > 0) {
    bonusPct += 0.1;
  }
  // Magsasaka Farmhouse Bountiful Harvest: +15% move speed for 8s
  if (s.farmMealTimer > 0) {
    bonusPct += 0.15;
  }
  // Maglalako Vendor Stall Traveler's Charm: +25% move speed for 6s
  if (s.vendorCharm === 'travelers_charm' && s.vendorCharmTimer > 0) {
    bonusPct += 0.25;
  }
  // Karpintero Lumber Mill Wooden Reinforcement: +10% move speed for remainder of battle
  if (unit.combat.lumberReinforced) {
    bonusPct += 0.1;
  }
  // Sarimanok Dance of Colorful Wings: +10% move speed
  if (s.sarimanokDanceTimer > 0) {
    bonusPct += 0.1;
  }
  // Lakapati Verdant Blessing: +10% move speed
  if (s.lakapatiSpeedTimer > 0) {
    bonusPct += 0.1;
  }
  // Arimaonga Strength of the Lion: +10% move speed while pursuing outside basic attack range
  if (unit.unitId === 'arimaonga' && isPursuingOutsideRange) {
    bonusPct += 0.1;
  }
  // Tikbalang Unnatural Speed: +15% move speed while pursuing outside attack range
  if (unit.unitId === 'tikbalang' && isPursuingOutsideRange) {
    bonusPct += 0.15;
  }
  // Siyokoy Aquatic Adaptation: +10% move speed on Beachside or Water terrain
  if (unit.unitId === 'siyokoy') {
    const terrain = getBattleTerrainAt(state, unit.x, unit.z);
    if (terrain === 'beachside' || terrain === 'water') {
      bonusPct += 0.1;
    }
  }
  // Sigbin Night Stalker: +10% move speed while outside enemy vision
  if (unit.unitId === 'sigbin' && !unit.combat.isMiniature) {
    if (!isUnitDetectedByEnemyFaction(state, unit, enemies)) {
      bonusPct += 0.1;
    }
  }

  let slowPct = 0;
  for (let i = 0; i < s.moveSlows.length; i++) {
    slowPct = Math.max(slowPct, s.moveSlows[i].pct);
  }
  if (s.burnSlowActive && s.burnTimer > 0) {
    slowPct = Math.max(slowPct, 0.1);
  }

  let equipMovePct = 0;
  if (unit.equippedItemId === 'banana_cue') equipMovePct += 0.1;
  else if (unit.equippedItemId === 'bibingka') equipMovePct += 0.05;
  const equipMoveFlat = (unit.originalBaseSpeed ?? unit.speed) * equipMovePct;

  return Math.max(
    0.4,
    (unit.speed * (1 + bonusPct) + equipMoveFlat) * Math.max(0.2, 1 - slowPct)
  );
}

export function getEffectiveAttackCadence(
  unit: SkillBattleUnit,
  allies: readonly SkillBattleUnit[]
): number {
  const s = unit.combat.statuses;
  let spdBonus = 0;
  if (s.inspiringLessonTimer > 0) spdBonus += 0.15;
  if (s.battleSymphonyTimer > 0) spdBonus += 0.15;
  if (s.sarimanokDanceTimer > 0) spdBonus += 0.15;
  if (s.minokawaFrenzyTimer > 0) spdBonus += 0.1;
  if (unit.unitId === 'lalahon' && unit.combat.heatStage >= 4) spdBonus += 0.1;
  if (s.vendorCharm === 'hunters_charm' && s.vendorCharmTimer > 0) spdBonus += 0.15;
  if (hasAlliedAuraWithin(allies, unit, 'musikero', 8)) spdBonus += 0.05;

  let equipAtkSpdPct = 0;
  if (unit.equippedItemId === 'taho') equipAtkSpdPct += 0.1;
  else if (unit.equippedItemId === 'salapang') equipAtkSpdPct += 0.1;
  if (equipAtkSpdPct > 0) {
    const origCadence = Math.max(0.25, unit.originalBaseCadenceSec ?? unit.cadenceSec);
    spdBonus += equipAtkSpdPct * (unit.cadenceSec / origCadence);
  }

  let spdSlow = 0;
  for (let i = 0; i < s.atkSlows.length; i++) {
    spdSlow = Math.max(spdSlow, s.atkSlows[i].pct);
  }

  const rateMult = Math.max(0.35, (1 + spdBonus) * (1 - spdSlow));
  return Math.max(0.25, unit.cadenceSec / rateMult);
}

export function applyHealingToUnit<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  healerFaction: UnitFaction,
  target: TUnit,
  rawHealAmount: number,
  alliesOfTarget: readonly TUnit[],
  healerUnit?: SkillBattleUnit | null
): number {
  if (target.hp <= 0 || rawHealAmount <= 0) return 0;
  const buffHealMult =
    healerFaction === 'allies'
      ? ctx.state.buffModifiers.healMultiplier
      : ctx.state.enemyBuffModifiers.healMultiplier;

  let mod = 1.0;
  // Doktor Medical Expertise: +5% increased healing within 10 vox (non-stacking)
  if (hasAlliedAuraWithin(alliesOfTarget, target, 'doktor', 10)) {
    mod += 0.05;
  }
  // Food Equipment healing received: Sinigang (+10%), Puto (+5%)
  if (target.equippedItemId === 'sinigang') {
    mod += 0.1;
  } else if (target.equippedItemId === 'puto') {
    mod += 0.05;
  }
  // Mambabarang Lingering Curse: -10% healing while Mambabarang debuff active
  if (target.combat.statuses.mambabarangDebuffActive || target.combat.statuses.infestationTimer > 0) {
    mod -= 0.1;
  }
  // Sidapa Mark of Death: -25% healing received while Marked for Death
  if (target.combat.statuses.markedForDeathTimer > 0) {
    mod -= 0.25;
  }

  // Tool Equipment: Tungkod (+10% Healing Effectiveness, healer-capable units only)
  const healerEquipMult =
    healerUnit &&
    healerUnit.equippedItemId === 'tungkod' &&
    isUnitHealerCapable(healerUnit.unitId)
      ? 1.1
      : 1.0;

  const finalHeal = Math.max(
    0.1,
    Number((rawHealAmount * buffHealMult * healerEquipMult * Math.max(0.1, mod)).toFixed(2))
  );
  const prevHp = target.hp;
  target.hp = Math.min(target.maxHp, Number((target.hp + finalHeal).toFixed(2)));
  return Number((target.hp - prevHp).toFixed(2));
}

export interface DamageRequest<TUnit extends SkillBattleUnit> {
  attacker: TUnit;
  target: TUnit;
  rawDamage: number;
  isBasicAttack: boolean;
  isSkillDamage: boolean;
  isDoT?: boolean;
  isFireDamage?: boolean;
  isAreaDamage?: boolean;
  isGuaranteedHit?: boolean;
  bypassDefense?: boolean;
  bypassShields?: boolean;
  isRetaliation?: boolean;
  isCleaveSecondary?: boolean;
}

export interface DamageResult {
  hit: boolean;
  evaded: boolean;
  missed: boolean;
  damageDealt: number;
  absorbedByShield: number;
  killed: boolean;
}

export function applyDamageToUnit<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  req: DamageRequest<TUnit>,
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): DamageResult {
  const { attacker, target } = req;
  if (target.hp <= 0) {
    return { hit: false, evaded: false, missed: false, damageDealt: 0, absorbedByShield: 0, killed: false };
  }

  const targetAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
  const attackerAllies = attacker.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
  const targetPattern = getPlayableAttackPattern(target.unitId);
  const attackerPattern = getPlayableAttackPattern(attacker.unitId);

  // Accuracy & Evasion checks (Basic attacks only, unless guaranteed)
  if (req.isBasicAttack && !req.isGuaranteedHit && !req.isDoT) {
    if (attacker.combat.statuses.confusionTimer > 0) {
      if (ctx.rng() > 0.6) {
        return { hit: false, evaded: false, missed: true, damageDealt: 0, absorbedByShield: 0, killed: false };
      }
    }
    // Arnisador Defensive Footwork: 10% evade melee basic attacks (1s ICD)
    if (
      target.unitId === 'arnisador' &&
      attackerPattern.attackStyle === 'melee' &&
      target.combat.defensiveFootworkIcd <= 0
    ) {
      if (ctx.rng() < 0.1) {
        target.combat.defensiveFootworkIcd = 1.0;
        return { hit: false, evaded: true, missed: false, damageDealt: 0, absorbedByShield: 0, killed: false };
      }
    }
    // Engkanto Mystical Presence: 10% evade ranged basic attacks (1s ICD)
    if (
      target.unitId === 'engkanto' &&
      !target.combat.isMiniature &&
      attackerPattern.attackStyle === 'range' &&
      target.combat.mysticalPresenceIcd <= 0
    ) {
      if (ctx.rng() < 0.1) {
        target.combat.mysticalPresenceIcd = 1.0;
        return { hit: false, evaded: true, missed: false, damageDealt: 0, absorbedByShield: 0, killed: false };
      }
    }
    // Tamawo Hidden Nature: +15% evasion while buff active (<40% HP for 3s, not area/guaranteed)
    if (
      target.unitId === 'tamawo' &&
      !req.isAreaDamage &&
      target.combat.hiddenNatureTimer > 0
    ) {
      if (ctx.rng() < 0.15) {
        return { hit: false, evaded: true, missed: false, damageDealt: 0, absorbedByShield: 0, killed: false };
      }
    }
  }

  let dmg = req.rawDamage;

  if (!req.isDoT) {
    let atkMod = getEffectiveAttackDamageMultiplier(attacker);
    // Mangkukulam Hex of Weakness: -25% basic & skill damage
    if (attacker.combat.statuses.weaknessTimer > 0) {
      atkMod -= 0.25;
    }
    // Pulis Law Enforcement: +10% basic & skill damage vs enemy currently attacking an allied unit
    if (
      attacker.unitId === 'pulis' &&
      (target.combat.lastAttackTargetFaction === attacker.faction && target.combat.lastAttackAge <= 2.5 ||
        (target.combat.currentTargetUid !== null &&
          attackerAllies.some((a) => a.uid === target.combat.currentTargetUid && a.hp > 0)))
    ) {
      atkMod += 0.1;
    }
    // Sundalo Military Training: +8% basic attack damage if >=1 other allied Frontier main unit within 6 vox
    if (req.isBasicAttack && attacker.unitId === 'sundalo') {
      const hasOtherFrontier = attackerAllies.some(
        (a) =>
          a.hp > 0 &&
          !a.combat.isMiniature &&
          a.unitClass === 'frontiers' &&
          a.uid !== (attacker.combat.leaderUid ?? attacker.uid) &&
          Math.hypot(a.x - attacker.x, a.z - attacker.z) <= 6
      );
      if (hasOtherFrontier) {
        atkMod += 0.08;
      }
    }
    // Bungisngis Unstoppable Strength: +10% basic & skill damage vs shielded targets
    if (
      attacker.unitId === 'bungisngis' &&
      target.combat.statuses.shieldHp > 0 &&
      target.combat.statuses.shieldTimer > 0
    ) {
      atkMod += 0.1;
    }
    // Mangkukulam Dark Affinity: +10% basic & skill damage vs debuffed enemies
    if (attacker.unitId === 'mangkukulam' && !attacker.combat.isMiniature && hasAnyNegativeStatus(target)) {
      atkMod += 0.1;
    }
    // Tiyanak Deceptive Appearance: +15% basic attack damage vs <30% HP enemies
    if (req.isBasicAttack && attacker.unitId === 'tiyanak' && target.hp < target.maxHp * 0.3) {
      atkMod += 0.15;
    }
    // Aswang Blood Hunger: +10% basic attack damage vs <50% HP enemies
    if (req.isBasicAttack && attacker.unitId === 'aswang' && target.hp < target.maxHp * 0.5) {
      atkMod += 0.1;
    }
    // Berberoka Aquatic Ambush: +10% basic attack damage vs movement-impaired enemies
    if (req.isBasicAttack && attacker.unitId === 'berberoka' && isUnitMovementImpaired(target)) {
      atkMod += 0.1;
    }
    // Tigmamanukan Omen of Fate mark on target: +10% damage from all enemies of marked target
    if (
      target.combat.statuses.omenMarkTimer > 0 &&
      target.combat.statuses.omenMarkFaction === attacker.faction
    ) {
      atkMod += 0.1;
    }
    // Sidapa Mark of Death: +15% increased damage from all allied units
    if (
      target.combat.statuses.markedForDeathTimer > 0 &&
      target.combat.statuses.markedForDeathFaction === attacker.faction
    ) {
      atkMod += 0.15;
    }
    // Lalahon Tibok ng Bulkan Heat Stage basic attack bonus (+10% / +20% / +30%)
    if (req.isBasicAttack && attacker.unitId === 'lalahon') {
      if (attacker.combat.heatStage === 2) atkMod += 0.1;
      else if (attacker.combat.heatStage === 3) atkMod += 0.2;
      else if (attacker.combat.heatStage >= 4) atkMod += 0.3;
    }
    // Minokawa Shadow of Consumption: +10% basic attack damage vs <50% HP enemies
    if (req.isBasicAttack && attacker.unitId === 'minokawa' && target.hp < target.maxHp * 0.5) {
      atkMod += 0.1;
    }
    // Arimaonga Strength of the Lion: 4th consecutive basic attack on same enemy deals +30% additional damage
    let consumedArimaongaEnhanced = false;
    if (
      req.isBasicAttack &&
      attacker.unitId === 'arimaonga' &&
      attacker.combat.arimaongaConsecutiveTargetUid === target.uid &&
      attacker.combat.arimaongaConsecutiveHits >= 3
    ) {
      atkMod += 0.3;
      attacker.combat.arimaongaConsecutiveHits = 0;
      consumedArimaongaEnhanced = true;
    }
    // Apolaki Blood of the Sun: +3% basic attack damage per Solar Charge, or +50% on 5 charges (consumes all)
    let consumedApolakiEnhanced = false;
    if (req.isBasicAttack && attacker.unitId === 'apolaki' && attacker.combat.solarCharges > 0) {
      if (attacker.combat.solarCharges >= 5) {
        atkMod += 0.5;
        attacker.combat.solarCharges = 0;
        attacker.combat.solarDecayTimer = 0;
        consumedApolakiEnhanced = true;
      } else {
        atkMod += attacker.combat.solarCharges * 0.03;
      }
    }
    (req as { _consumedArimaongaEnhanced?: boolean; _consumedApolakiEnhanced?: boolean })._consumedArimaongaEnhanced =
      consumedArimaongaEnhanced;
    (req as { _consumedArimaongaEnhanced?: boolean; _consumedApolakiEnhanced?: boolean })._consumedApolakiEnhanced =
      consumedApolakiEnhanced;

    // Frontier Miniature Coordination bonuses
    if (attacker.combat.isMiniature && attacker.combat.frontierCoord.timer > 0) {
      const fc = attacker.combat.frontierCoord;
      if (
        fc.mode === 'bumbero' &&
        fc.bonusDamageAvailable &&
        fc.affectedEnemyUids.includes(target.uid) &&
        !fc.hitBonusConsumedUids.includes(target.uid)
      ) {
        // Deals +20% of own ATK once per activation
        dmg += attacker.attack * 0.2;
        fc.bonusDamageAvailable = false;
        fc.hitBonusConsumedUids.push(target.uid);
      } else if (
        fc.mode === 'kapre' &&
        ctx.state.effects.smokeClouds.some(
          (sc) => sc.timer > 0 && sc.faction === attacker.faction && Math.hypot(target.x - sc.x, target.z - sc.z) <= sc.radius
        )
      ) {
        atkMod += 0.1;
      } else if (
        fc.mode === 'bungisngis' &&
        fc.bonusDamageAvailable &&
        target.combat.statuses.stunTimer > 0
      ) {
        atkMod += 0.4;
        fc.bonusDamageAvailable = false;
      } else if (
        fc.mode === 'siyokoy' &&
        fc.affectedEnemyUids.includes(target.uid) &&
        !fc.hitBonusConsumedUids.includes(target.uid)
      ) {
        atkMod += 0.25;
        fc.hitBonusConsumedUids.push(target.uid);
      }
    }

    // Tool Equipment offensive modifiers
    if (attacker.equippedItemId === 'itak' && req.isBasicAttack) {
      atkMod += 0.15;
    } else if (attacker.equippedItemId === 'sibat' && req.isBasicAttack) {
      atkMod += 0.1;
    } else if (attacker.equippedItemId === 'kampilan' && target.hp > target.maxHp * 0.75) {
      atkMod += 0.1;
    } else if (attacker.equippedItemId === 'lambat' && isUnitMovementImpaired(target)) {
      atkMod += 0.15;
    }

    dmg *= Math.max(0.1, atkMod);
  }

  // Target Damage Reductions
  let defReduction = 1.0;
  // Bumbero Fireproof Gear: -20% fire damage
  if (target.unitId === 'bumbero' && req.isFireDamage) {
    defReduction *= 0.8;
  }
  // Tanod Community Protector: -10% damage taken within 5 vox of any allied main unit
  if (target.unitId === 'tanod') {
    const nearAlliedMain = targetAllies.some(
      (a) => a.hp > 0 && !a.combat.isMiniature && a.uid !== target.uid && Math.hypot(a.x - target.x, a.z - target.z) <= 5
    );
    if (nearAlliedMain) defReduction *= 0.9;
  }
  // Tanod Hold the Line!: miniatures receive -25% damage
  if (target.combat.isMiniature && target.combat.statuses.tanodPerimeterTimer > 0) {
    defReduction *= 0.75;
  }
  // Manggugubat Forest Survival: -10% damage on Forest terrain
  if (target.unitId === 'manggugubat' && getBattleTerrainAt(ctx.state, target.x, target.z) === 'forest') {
    defReduction *= 0.9;
  }
  // Kapre Mountainous Stature: -10% damage from ranged basic attacks
  if (target.unitId === 'kapre' && req.isBasicAttack && attackerPattern.attackStyle === 'range') {
    defReduction *= 0.9;
  }
  // Pari Blessed Presence: -5% incoming damage within 10 vox (non-stacking)
  if (hasAlliedAuraWithin(targetAllies, target, 'pari', 10)) {
    defReduction *= 0.95;
  }
  // Maglalako Vendor Stall Guardian's Charm: +20% damage reduction for 6s
  if (target.combat.statuses.vendorCharm === 'guardians_charm' && target.combat.statuses.vendorCharmTimer > 0) {
    defReduction *= 0.8;
  }
  // Nuno sa Punso Punso Shrine Ancestral Sanctuary: -10% incoming damage while Shrine stands
  if (!isNoncombatantMaker(target) && hasStandingIslandBuilding(ctx.state, 'punso_shrine', target.faction)) {
    defReduction *= 0.9;
  }
  // Sarangay Mining Camp Alloy: -20% reduced damage from basic attacks
  if (req.isBasicAttack && target.combat.alloyReinforced) {
    defReduction *= 0.8;
  }
  // Bacobaco Endurance of the Ancient Beast: up to 5 Resilience stacks (-2% incoming damage each, max 10%)
  if (
    target.unitId === 'bacobaco' &&
    target.combat.statuses.resilienceTimer > 0 &&
    target.combat.statuses.resilienceStacks > 0
  ) {
    defReduction *= 1 - Math.min(5, target.combat.statuses.resilienceStacks) * 0.02;
  }

  // Food & Tool Equipment incoming damage reductions
  if (target.equippedItemId === 'lechon') {
    defReduction *= 0.9;
  } else if (target.equippedItemId === 'kalasag') {
    defReduction *= 0.9;
  } else if (
    target.equippedItemId === 'salakot' &&
    !req.isDoT &&
    attackerPattern.attackStyle === 'range'
  ) {
    defReduction *= 0.85;
  }

  const defenseFactor = req.bypassDefense ? 1.0 : 100 / (100 + target.defense);
  let totalMitigationFactor = defReduction * defenseFactor;
  // Panday Forge Piercing Weapon: basic attacks ignore 10% of the target's damage reduction
  if (req.isBasicAttack && attacker.combat.forgeWeapon === 'piercing') {
    const totalReduction = Math.max(0, 1 - totalMitigationFactor);
    totalMitigationFactor = 1 - totalReduction * 0.9;
  }

  const rawFinal = dmg * totalMitigationFactor;
  const finalDamage = Math.max(req.isDoT ? 0.1 : 0.25, Number(rawFinal.toFixed(2)));

  // Eclipse Shield negates 1 incoming non-DoT damaging attack (bypassed by effects explicitly bypassing shields)
  if (
    !req.isDoT &&
    !req.bypassShields &&
    target.combat.statuses.eclipseShieldStacks > 0 &&
    target.combat.statuses.eclipseShieldTimer > 0
  ) {
    target.combat.statuses.eclipseShieldStacks = Math.max(0, target.combat.statuses.eclipseShieldStacks - 1);
    if (target.combat.statuses.eclipseShieldStacks <= 0) {
      target.combat.statuses.eclipseShieldTimer = 0;
    }
    emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x52dcff, 'build');
    return {
      hit: true,
      evaded: false,
      missed: false,
      damageDealt: 0,
      absorbedByShield: finalDamage,
      killed: false,
    };
  }

  // Shield absorption (Pari Divine Protection / Lalahon / Mayari Lunar Shield)
  let remaining = finalDamage;
  let absorbedByShield = 0;
  if (!req.bypassShields && target.combat.statuses.shieldHp > 0 && target.combat.statuses.shieldTimer > 0) {
    absorbedByShield = Math.min(target.combat.statuses.shieldHp, remaining);
    target.combat.statuses.shieldHp = Number(
      Math.max(0, target.combat.statuses.shieldHp - absorbedByShield).toFixed(2)
    );
    remaining = Number(Math.max(0, remaining - absorbedByShield).toFixed(2));
    if (target.combat.statuses.shieldHp <= 0) {
      target.combat.statuses.shieldHp = 0;
      target.combat.statuses.shieldTimer = 0;
    }
  }

  const prevHp = target.hp;
  target.hp = Math.max(0, Number((target.hp - remaining).toFixed(2)));

  // Mayari Lunar Blessing: prevents one fatal instance of damage, keeping protected ally at 1 HP
  if (target.hp <= 0 && prevHp > 0 && target.combat.statuses.lunarBlessingActive) {
    target.combat.statuses.lunarBlessingActive = false;
    target.hp = 1;
    emitSkillSpark(ctx, target.x, target.y + 2.1, target.z, 0x9de6ff, 'heal');
  }

  // Direct damage immediately wakes sleeping units; DoTs do NOT wake
  if (!req.isDoT && target.combat.statuses.sleepTimer > 0) {
    target.combat.statuses.sleepTimer = 0;
  }

  // Panday Forge Heavy Weapon: 10% chance to stagger target for 0.5s on basic attack
  if (
    req.isBasicAttack &&
    !req.isDoT &&
    attacker.combat.forgeWeapon === 'heavy' &&
    target.hp > 0 &&
    !target.combat.stunImmune &&
    ctx.rng() < 0.1
  ) {
    const staggerDur = computeModifiedStatusDuration(0.5, target, targetAllies, {
      isHardCc: true,
      isCrowdControl: true,
      state: ctx.state,
    });
    target.combat.statuses.stunTimer = Math.max(target.combat.statuses.stunTimer, staggerDur);
    target.combat.castRemaining = 0;
  }

  // Panday Forge Cleaving Weapon: basic attacks deal 30% damage to other enemies within 2 vox
  if (
    req.isBasicAttack &&
    !req.isDoT &&
    !req.isCleaveSecondary &&
    attacker.combat.forgeWeapon === 'cleaving'
  ) {
    const targetSideEnemies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
    for (let i = 0; i < targetSideEnemies.length; i++) {
      const other = targetSideEnemies[i];
      if (other.uid === target.uid || other.hp <= 0 || isNoncombatantMaker(other)) continue;
      if (Math.hypot(other.x - target.x, other.z - target.z) <= 2.0) {
        applyDamageToUnit(
          ctx,
          {
            attacker,
            target: other,
            rawDamage: dmg * 0.3,
            isBasicAttack: false,
            isSkillDamage: false,
            isAreaDamage: true,
            isCleaveSecondary: true,
          },
          allUnitsByFaction
        );
      }
    }
  }

  // Tamawo Hidden Nature trigger when falling below 40% HP (25s ICD)
  if (
    target.unitId === 'tamawo' &&
    !target.combat.isMiniature &&
    target.hp > 0 &&
    target.hp < target.maxHp * 0.4 &&
    target.combat.hiddenNatureIcd <= 0
  ) {
    target.combat.hiddenNatureTimer = 3.0;
    target.combat.hiddenNatureIcd = 25.0;
  }

  // Batibat Sleep Paralysis: melee basic attackers suffer -10% atk speed for 2s (2s ICD per attacker)
  if (
    target.unitId === 'batibat' &&
    !target.combat.isMiniature &&
    req.isBasicAttack &&
    attackerPattern.attackStyle === 'melee'
  ) {
    const icd = target.combat.sleepParalysisIcdByAttacker[attacker.uid] ?? 0;
    if (icd <= 0) {
      target.combat.sleepParalysisIcdByAttacker[attacker.uid] = 2.0;
      applyAtkSlow(attacker, attackerAllies, 'sleep_paralysis', 0.1, 2.0, ctx.state);
    }
  }

  // Bakunawa Heart of the Eclipse: gain 1 Eclipse Counter (max 5) per non-DoT damaging enemy attack (shield-negated = 0)
  if (
    target.unitId === 'bakunawa' &&
    !req.isDoT &&
    !req.isRetaliation &&
    attacker.faction !== target.faction &&
    remaining > 0 &&
    target.hp > 0
  ) {
    target.combat.eclipseCounters = Math.min(5, target.combat.eclipseCounters + 1);
  }

  // Bacobaco Endurance of the Ancient Beast: gain 1 Resilience Stack (max 5, 5s duration) on non-DoT attack hit
  if (
    target.unitId === 'bacobaco' &&
    !req.isDoT &&
    !req.isRetaliation &&
    attacker.faction !== target.faction &&
    remaining > 0 &&
    target.hp > 0
  ) {
    target.combat.statuses.resilienceStacks = Math.min(5, target.combat.statuses.resilienceStacks + 1);
    target.combat.statuses.resilienceTimer = 5.0;
  }

  // Lalahon Tibok ng Bulkan Stage 3: attackers damaging Lalahon take 5% Lalahon ATK retaliation damage
  if (
    target.unitId === 'lalahon' &&
    target.combat.heatStage === 3 &&
    !req.isDoT &&
    !req.isRetaliation &&
    attacker.faction !== target.faction &&
    attacker.uid !== target.uid &&
    remaining > 0 &&
    attacker.hp > 0
  ) {
    applyDamageToUnit(
      ctx,
      {
        attacker: target,
        target: attacker,
        rawDamage: target.attack * 0.05,
        isBasicAttack: false,
        isSkillDamage: true,
        isFireDamage: true,
        isRetaliation: true,
      },
      allUnitsByFaction
    );
  }

  // Lakapati Blessing of the Harvest: reactive emergency heal if non-Maker ally falls below 50% HP within 12 vox
  if (target.hp > 0 && !isNoncombatantMaker(target) && !target.combat.isSeveredUpperBody && target.hp < target.maxHp * 0.5) {
    triggerLakapatiReactiveHarvest(ctx, targetAllies);
  }

  // On-hit tracking for Mythic basic attack passives (unless already consumed enhanced strike)
  if (req.isBasicAttack && !req.isDoT) {
    const flags = req as { _consumedArimaongaEnhanced?: boolean; _consumedApolakiEnhanced?: boolean };
    if (attacker.unitId === 'arimaonga') {
      if (flags._consumedArimaongaEnhanced) {
        attacker.combat.arimaongaConsecutiveTargetUid = target.uid;
        attacker.combat.arimaongaConsecutiveHits = 0;
      } else if (attacker.combat.arimaongaConsecutiveTargetUid === target.uid) {
        attacker.combat.arimaongaConsecutiveHits = Math.min(3, attacker.combat.arimaongaConsecutiveHits + 1);
      } else {
        attacker.combat.arimaongaConsecutiveTargetUid = target.uid;
        attacker.combat.arimaongaConsecutiveHits = 1;
      }
    }
    if (attacker.unitId === 'apolaki') {
      if (!flags._consumedApolakiEnhanced) {
        attacker.combat.solarCharges = Math.min(5, attacker.combat.solarCharges + 1);
        attacker.combat.solarDecayTimer = 5.0;
      }
    }
  }

  const killed = prevHp > 0 && target.hp <= 0;
  if (killed) {
    // Minokawa Shadow of Consumption: eliminating an enemy (non-DoT) grants +10% Attack Speed for 4s (refreshes, non-stacking)
    if (!req.isDoT && attacker.unitId === 'minokawa' && attacker.hp > 0) {
      attacker.combat.statuses.minokawaFrenzyTimer = 4.0;
      emitSkillSpark(ctx, attacker.x, attacker.y + 2.0, attacker.z, 0xff5a2a, 'build');
    }
    // Sidapa Fated Destiny ends immediately upon elimination
    target.combat.statuses.fatedDestinyTimer = 0;
    target.combat.statuses.fatedDestinyTicksLeft = 0;

    // Manananggal Predatory Regeneration: restores 3% Max HP on kill (1s ICD)
    const ownerManananggal =
      attacker.unitId === 'manananggal' && attacker.combat.isSeveredUpperBody && attacker.combat.lowerBodyUid
        ? attackerAllies.find((a) => a.uid === attacker.combat.lowerBodyUid && a.hp > 0)
        : attacker.unitId === 'manananggal' && !attacker.combat.isMiniature
          ? attacker
          : undefined;
    if (ownerManananggal && ownerManananggal.hp > 0 && ownerManananggal.combat.predatoryRegenIcd <= 0) {
      ownerManananggal.combat.predatoryRegenIcd = 1.0;
      applyHealingToUnit(ctx, ownerManananggal.faction, ownerManananggal, ownerManananggal.maxHp * 0.03, attackerAllies);
    }
    // If Manananggal lower body dies, severed upper body is also eliminated
    if (target.combat.upperBodyUid) {
      const upper = allUnitsByFaction[target.faction].find((u) => u.uid === target.combat.upperBodyUid);
      if (upper && upper.hp > 0) {
        upper.hp = 0;
      }
      target.combat.severedState = null;
    }
  }

  void targetPattern;
  return {
    hit: true,
    evaded: false,
    missed: false,
    damageDealt: remaining,
    absorbedByShield,
    killed,
  };
}

function getAllMiniaturesForLeader<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  leader: TUnit,
  maxRadius: number
): TUnit[] {
  const rSq = maxRadius * maxRadius;
  const out: TUnit[] = [];
  for (let i = 0; i < ctx.state.miniatures.length; i++) {
    const m = ctx.state.miniatures[i];
    if (m.hp <= 0 || m.combat.leaderUid !== leader.uid) continue;
    const dx = m.x - leader.x;
    const dz = m.z - leader.z;
    if (dx * dx + dz * dz <= rSq) {
      out.push(m);
    }
  }
  return out;
}

function emitSkillProjectile<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  from: SkillBattleUnit,
  toX: number,
  toY: number,
  toZ: number,
  overrideColor?: number,
  overrideKind?: ProjectileKind,
  scaleMult = 1
): void {
  const pattern = getPlayableAttackPattern(from.unitId);
  const spec = pattern.projectile;
  const fromHeight = isMythicHeroId(from.unitId)
    ? 2.2
    : getUnitDefinition(from.unitId).targetHeight;
  const dx = toX - from.x;
  const dz = toZ - from.z;
  const len = Math.hypot(dx, dz) || 1;
  ctx.events.projectiles.push({
    fromX: from.x + (dx / len) * 0.45,
    fromY: from.y + Math.max(0.85, fromHeight * 0.62 * from.combat.renderScale),
    fromZ: from.z + (dz / len) * 0.45,
    toX,
    toY,
    toZ,
    color: overrideColor ?? spec?.colorHex ?? 0xf0c86e,
    kind: overrideKind ?? spec?.kind ?? 'orb',
    arcHeight: spec?.arcHeight ?? 0.45,
    durationSec: spec?.durationSec ?? 0.24,
    scale: (spec?.scale ?? 1) * scaleMult * from.combat.renderScale,
  });
}

function emitSkillSpark<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  x: number,
  y: number,
  z: number,
  color: number,
  kind: 'strike' | 'heal' | 'build' | 'keep' = 'strike'
): void {
  ctx.events.sparks.push({ x, y, z, color, kind });
}

function pushEntityAway<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  target: TUnit,
  dirX: number,
  dirZ: number,
  distance: number
): void {
  if (target.combat.displacementImmune) return;
  const len = Math.hypot(dirX, dirZ) || 1;
  const prevX = target.x;
  const prevZ = target.z;
  const nextX = target.x + (dirX / len) * distance;
  const nextZ = target.z + (dirZ / len) * distance;
  if (isPathBlockedByObstacle(ctx.state, prevX, prevZ, nextX, nextZ, 'movement')) {
    return;
  }
  target.x = nextX;
  target.z = nextZ;
  ctx.constrainPosition(target, prevX, prevZ);
}

function findPrimaryEnemyTarget<TUnit extends SkillBattleUnit>(
  unit: TUnit,
  enemies: readonly TUnit[],
  maxRange: number
): TUnit | null {
  const curUid = unit.combat.currentTargetUid;
  if (curUid) {
    const cur = enemies.find((e) => e.uid === curUid && e.hp > 0 && e.combat.statuses.veilTimer <= 0);
    if (cur && Math.hypot(cur.x - unit.x, cur.z - unit.z) <= maxRange) {
      return cur;
    }
  }
  let best: TUnit | null = null;
  let bestDist = maxRange + 1e-6;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0 || e.combat.statuses.veilTimer > 0) continue;
    const d = Math.hypot(e.x - unit.x, e.z - unit.z);
    if (d <= bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

/**
 * Evaluates and activates a unit's Active Skill if valid conditions & priority targets exist.
 * Returns true if the skill activated or began casting (consuming cooldown).
 * If conditions are invalid, returns false without consuming cooldown (no-wasting rule).
 */
export function tryActivateUnitSkill<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  unit: TUnit,
  allies: TUnit[],
  enemies: TUnit[],
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): boolean {
  if (isMythicHeroId(unit.unitId)) return false;
  const spec = UNIT_SKILL_SPECS[unit.unitId];
  if (!spec) return false;
  if (unit.combat.isMiniature || unit.combat.isSeveredUpperBody) return false;
  if (unit.combat.statuses.silenceTimer > 0 || isUnitIncapacitated(unit)) return false;

  const baseAtk = unit.combat.baseAttack;
  const enemiesValid = enemies.filter((e) => e.hp > 0 && e.combat.statuses.veilTimer <= 0);

  switch (unit.unitId) {
    case 'pulis': {
      // Priority: enemy within 20 vox currently attacking an ally, else current target within 20 vox
      const inRange = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 20);
      if (inRange.length === 0) return false;
      const threatening = inRange.filter(
        (e) =>
          (e.combat.lastAttackTargetFaction === unit.faction && e.combat.lastAttackAge <= 2.5) ||
          (e.combat.currentTargetUid !== null &&
            allies.some((a) => a.uid === e.combat.currentTargetUid && a.hp > 0))
      );
      const chosen =
        (threatening.find((e) => e.uid === unit.combat.currentTargetUid) ?? threatening[0]) ??
        (inRange.find((e) => e.uid === unit.combat.currentTargetUid) ?? inRange[0]);
      if (!chosen) return false;

      const activationId = ctx.state.effects.nextActivationSeq++;
      ctx.state.effects.pulisCoordinations.push({
        activationId,
        leaderUid: unit.uid,
        faction: unit.faction,
        targetUid: chosen.uid,
        timer: 2.0,
        hitsReceived: 0,
      });

      const minis = getAllMiniaturesForLeader(ctx, unit, 24);
      for (let i = 0; i < minis.length; i++) {
        const fc = minis[i].combat.frontierCoord;
        fc.mode = 'pulis';
        fc.timer = 2.0;
        fc.activationId = activationId;
        fc.targetUid = chosen.uid;
        fc.shotsLeft = 1;
        fc.shotIntervalTimer = i * 0.5;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(chosen.x - unit.x, chosen.z - unit.z);
      emitSkillSpark(ctx, chosen.x, chosen.y + 2.2, chosen.z, 0x3da8ff, 'strike');
      return true;
    }

    case 'sundalo': {
      const inRange = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 24);
      if (inRange.length === 0) return false;
      // Pick enemy whose 4-vox radius covers the most enemies (cluster priority)
      let bestCenter = inRange[0];
      let bestCount = -1;
      let bestDist = Infinity;
      for (let i = 0; i < inRange.length; i++) {
        const cand = inRange[i];
        let count = 0;
        for (let j = 0; j < enemiesValid.length; j++) {
          if (Math.hypot(enemiesValid[j].x - cand.x, enemiesValid[j].z - cand.z) <= 4) count++;
        }
        const d = Math.hypot(cand.x - unit.x, cand.z - unit.z);
        if (count > bestCount || (count === bestCount && d < bestDist)) {
          bestCount = count;
          bestCenter = cand;
          bestDist = d;
        }
      }

      const activationId = ctx.state.effects.nextActivationSeq++;
      ctx.state.effects.sundaloBarrages.push({
        activationId,
        leaderUid: unit.uid,
        faction: unit.faction,
        x: bestCenter.x,
        z: bestCenter.z,
        radius: 4,
        baseDamage: baseAtk * 0.6,
        impactsLeft: 3,
        impactTimer: 0, // First impact immediately, then at 0.75s, 1.5s
        hitCounts: {},
      });

      const minis = getAllMiniaturesForLeader(ctx, unit, 24);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'sundalo';
        fc.timer = 1.6;
        fc.activationId = activationId;
        fc.areaX = bestCenter.x;
        fc.areaZ = bestCenter.z;
        fc.areaRadius = 4;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(bestCenter.x - unit.x, bestCenter.z - unit.z);
      emitSkillProjectile(ctx, unit, bestCenter.x, bestCenter.y + 1.2, bestCenter.z, 0xf0a848, 'bullet', 1.35);
      return true;
    }

    case 'arnisador': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 2);
      if (!target) return false;
      unit.combat.arnisadorStrikesLeft = 3;
      unit.combat.arnisadorStrikeTimer = 0; // Immediate first hit, then 0.3s, 0.6s
      unit.combat.arnisadorTargetUid = target.uid;

      const minis = getAllMiniaturesForLeader(ctx, unit, 12);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'arnisador';
        fc.timer = 2.0;
        fc.targetUid = target.uid;
        fc.extraAttackPending = true;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      return true;
    }

    case 'bumbero': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 10);
      if (!target) return false;
      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const len = Math.hypot(dx, dz) || 1;
      const fwdX = dx / len;
      const fwdZ = dz / len;
      const perpX = -fwdZ;
      const perpZ = fwdX;

      const hitUids: string[] = [];
      for (const e of enemiesValid) {
        const ex = e.x - unit.x;
        const ez = e.z - unit.z;
        const along = ex * fwdX + ez * fwdZ;
        const lateral = Math.abs(ex * perpX + ez * perpZ);
        if (along >= -0.2 && along <= 10 && lateral <= 2.0) {
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: baseAtk * 0.8,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          pushEntityAway(ctx, e, fwdX, fwdZ, 2.0);
          hitUids.push(e.uid);
          emitSkillSpark(ctx, e.x, e.y + 1.5, e.z, 0x4cc9ff, 'strike');
        }
      }
      if (hitUids.length === 0) return false;

      const minis = getAllMiniaturesForLeader(ctx, unit, 16);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'bumbero';
        fc.timer = 3.5;
        fc.bonusDamageAvailable = true;
        fc.affectedEnemyUids = [...hitUids];
        fc.hitBonusConsumedUids = [];
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(fwdX, fwdZ);
      emitSkillProjectile(ctx, unit, unit.x + fwdX * 9.5, unit.y + 1.3, unit.z + fwdZ * 9.5, 0x3ec8ff, 'water', 1.7);
      return true;
    }

    case 'tanod': {
      const inRadius = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 6);
      if (inRadius.length === 0) return false;
      let appliedAny = false;
      for (const e of inRadius) {
        if (!e.combat.tauntImmune) {
          const eAllies = e.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
          const dur = computeModifiedStatusDuration(2.0, e, eAllies, {
            isHardCc: false,
            isCrowdControl: true,
            state: ctx.state,
          });
          e.combat.statuses.tauntTimer = dur;
          e.combat.statuses.tauntTargetUid = unit.uid;
          recordStatusApplied(e.combat.statuses, 'taunt');
          appliedAny = true;
        }
      }
      if (!appliedAny) return false;

      const minis = getAllMiniaturesForLeader(ctx, unit, 12);
      for (let i = 0; i < minis.length; i++) {
        const m = minis[i];
        const fc = m.combat.frontierCoord;
        fc.mode = 'tanod';
        fc.timer = 2.0;
        const angle = (i / Math.max(1, minis.length)) * Math.PI * 2 + 0.5;
        fc.areaX = Math.cos(angle) * 2.2;
        fc.areaZ = Math.sin(angle) * 2.2;
        m.combat.statuses.tanodPerimeterTimer = 2.0;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.0, unit.z, 0x6dd0ff, 'build');
      return true;
    }

    case 'manggugubat': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 3);
      if (!target) return false;
      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const len = Math.hypot(dx, dz) || 1;
      const fwdX = dx / len;
      const fwdZ = dz / len;
      const arcCosThreshold = Math.cos(Math.PI / 3); // 120 deg arc => +-60 deg

      const hitByLeader = new Set<string>();
      const inArcEnemies: TUnit[] = [];
      for (const e of enemiesValid) {
        const ex = e.x - unit.x;
        const ez = e.z - unit.z;
        const d = Math.hypot(ex, ez);
        if (d > 3.0) continue;
        const dot = d > 1e-4 ? (ex * fwdX + ez * fwdZ) / d : 1;
        if (dot >= arcCosThreshold) {
          inArcEnemies.push(e);
          const res = applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: baseAtk * 1.2,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          if (res.hit) {
            hitByLeader.add(e.uid);
            emitSkillSpark(ctx, e.x, e.y + 1.5, e.z, 0xf0c86e, 'strike');
          }
        }
      }
      if (inArcEnemies.length === 0) return false;

      const hitByMini = new Set<string>();
      const minis = getAllMiniaturesForLeader(ctx, unit, 12);
      for (const m of minis) {
        let nearest: TUnit | null = null;
        let bestD = Infinity;
        for (const e of inArcEnemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - m.x, e.z - m.z);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          m.heading = Math.atan2(nearest.x - m.x, nearest.z - m.z);
          m.animState = 'attack';
          // Converge toward nearest enemy in arc and perform 35% own ATK strike
          if (bestD > m.attackRange) {
            const step = Math.min(bestD - m.attackRange * 0.85, 3.0);
            const prevX = m.x;
            const prevZ = m.z;
            m.x += ((nearest.x - m.x) / bestD) * step;
            m.z += ((nearest.z - m.z) / bestD) * step;
            ctx.constrainPosition(m, prevX, prevZ);
          }
          const res = applyDamageToUnit(
            ctx,
            {
              attacker: m,
              target: nearest,
              rawDamage: m.attack * 0.35,
              isBasicAttack: false,
              isSkillDamage: true,
            },
            allUnitsByFaction
          );
          if (res.hit) {
            hitByMini.add(nearest.uid);
          }
        }
      }

      // Enemies hit by both Manggugubat and at least one miniature suffer -15% move speed for 2s
      for (const e of inArcEnemies) {
        if (e.hp > 0 && hitByLeader.has(e.uid) && hitByMini.has(e.uid)) {
          const eAllies = e.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
          applyMoveSlow(e, eAllies, 'wild_cleave', 0.15, 2.0, ctx.state);
        }
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(fwdX, fwdZ);
      return true;
    }

    case 'tikbalang': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 12);
      if (!target) return false;
      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) return false;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const chargeDist = Math.min(12, dist);
      if (isPathBlockedByObstacle(ctx.state, unit.x, unit.z, unit.x + dirX * chargeDist, unit.z + dirZ * chargeDist, 'movement')) {
        return false;
      }

      unit.combat.chargeState = {
        dirX,
        dirZ,
        speed: 12,
        remainingDist: chargeDist,
      };

      const minis = getAllMiniaturesForLeader(ctx, unit, 16);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'tikbalang';
        fc.timer = 1.4;
        fc.chargeDirX = dirX;
        fc.chargeDirZ = dirZ;
        fc.chargeSpeed = 12;
        fc.chargeRemainingDist = chargeDist;
        fc.chargeTargetX = unit.x + dirX * chargeDist;
        fc.chargeTargetZ = unit.z + dirZ * chargeDist;
        fc.chargeHitUids = [];
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'walk';
      unit.heading = Math.atan2(dirX, dirZ);
      return true;
    }

    case 'kapre': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 8);
      if (!target) return false;
      ctx.state.effects.smokeClouds.push({
        leaderUid: unit.uid,
        faction: unit.faction,
        x: target.x,
        z: target.z,
        radius: 6,
        timer: 3.0,
      });

      const minis = getAllMiniaturesForLeader(ctx, unit, 16);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'kapre';
        fc.timer = 3.0;
        fc.areaX = target.x;
        fc.areaZ = target.z;
        fc.areaRadius = 6;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x9aa3ad, 'build');
      return true;
    }

    case 'bungisngis': {
      const inRadius = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 6);
      const stunnable = inRadius.filter((e) => !e.combat.stunImmune && e.combat.statuses.stunTimer <= 0);
      if (stunnable.length === 0) return false;

      for (const e of stunnable) {
        const eAllies = e.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
        e.combat.statuses.stunTimer = computeModifiedStatusDuration(1.0, e, eAllies, {
          isHardCc: true,
          isCrowdControl: true,
          state: ctx.state,
        }); // hard CC (Discipline does not reduce stun; Punso/Alloy do)
        e.combat.castRemaining = 0;
        emitSkillSpark(ctx, e.x, e.y + 2.0, e.z, 0xffc857, 'strike');
      }

      const minis = getAllMiniaturesForLeader(ctx, unit, 12);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'bungisngis';
        fc.timer = 2.0;
        fc.bonusDamageAvailable = true;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      return true;
    }

    case 'siyokoy': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 16);
      if (!target) return false;
      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const len = Math.hypot(dx, dz) || 1;
      const dirX = dx / len;
      const dirZ = dz / len;
      const activationId = ctx.state.effects.nextActivationSeq++;
      ctx.state.effects.tidalWaves.push({
        activationId,
        leaderUid: unit.uid,
        faction: unit.faction,
        x: unit.x,
        z: unit.z,
        dirX,
        dirZ,
        width: 6,
        maxLength: 20,
        traveled: 0,
        speed: 12,
        damage: baseAtk * 1.2,
        hitUids: [],
      });

      const minis = getAllMiniaturesForLeader(ctx, unit, 16);
      for (const m of minis) {
        const fc = m.combat.frontierCoord;
        fc.mode = 'siyokoy';
        fc.timer = 3.0;
        fc.activationId = activationId;
        fc.affectedEnemyUids = [];
        fc.hitBonusConsumedUids = [];
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(dirX, dirZ);
      emitSkillProjectile(ctx, unit, unit.x + dirX * 8, unit.y + 1.0, unit.z + dirZ * 8, 0x3fd6c6, 'water', 1.8);
      return true;
    }

    // ======================== WEAVERS (10) ========================
    case 'doktor': {
      const injured = allies
        .filter((a) => a.hp > 0 && a.hp < a.maxHp && Math.hypot(a.x - unit.x, a.z - unit.z) <= 24)
        .sort((a, b) => {
          const ratioDiff = a.hp / a.maxHp - b.hp / b.maxHp;
          if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
          return Math.hypot(a.x - unit.x, a.z - unit.z) - Math.hypot(b.x - unit.x, b.z - unit.z);
        });
      const target = injured[0];
      if (!target) return false;
      unit.combat.castRemaining = 0.75;
      unit.combat.castSkillId = 'doktor';
      unit.combat.castTargetUid = target.uid;
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      return true;
    }

    case 'guro': {
      const nearby = allies.filter((a) => a.hp > 0 && Math.hypot(a.x - unit.x, a.z - unit.z) <= 10);
      if (nearby.length === 0) return false;
      for (const a of nearby) {
        a.combat.statuses.inspiringLessonTimer = 4.0;
      }
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.1, unit.z, 0xf7d674, 'build');
      return true;
    }

    case 'abogado': {
      const candidates = enemiesValid.filter(
        (e) =>
          !e.combat.silenceImmune &&
          e.combat.statuses.silenceTimer <= 0 &&
          Math.hypot(e.x - unit.x, e.z - unit.z) <= 20
      );
      if (candidates.length === 0) return false;
      // Prefer casting enemies first, then current target
      candidates.sort((a, b) => {
        const aCast = a.combat.castRemaining > 0 ? 1 : 0;
        const bCast = b.combat.castRemaining > 0 ? 1 : 0;
        if (aCast !== bCast) return bCast - aCast;
        if (a.uid === unit.combat.currentTargetUid) return -1;
        if (b.uid === unit.combat.currentTargetUid) return 1;
        return Math.hypot(a.x - unit.x, a.z - unit.z) - Math.hypot(b.x - unit.x, b.z - unit.z);
      });
      const target = candidates[0];
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      const silDur = computeModifiedStatusDuration(1.5, target, tAllies, {
        isHardCc: false,
        isSilence: true,
        isCrowdControl: true,
        state: ctx.state,
      });
      target.combat.castRemaining = 0;
      target.combat.castTargetUid = null;
      target.combat.statuses.silenceTimer = Math.max(target.combat.statuses.silenceTimer, silDur);
      recordStatusApplied(target.combat.statuses, 'silence');

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.5, target.z, 0xffe066, 'beam');
      emitSkillSpark(ctx, target.x, target.y + 2.1, target.z, 0xffe066, 'strike');
      return true;
    }

    case 'albularyo': {
      const eligible = allies
        .filter((a) => {
          if (a.hp <= 0 || Math.hypot(a.x - unit.x, a.z - unit.z) > 20) return false;
          return countRemovableNegativeEffects(a) > 0 || a.hp < a.maxHp;
        })
        .sort((a, b) => {
          const debDiff = countRemovableNegativeEffects(b) - countRemovableNegativeEffects(a);
          if (debDiff !== 0) return debDiff;
          return a.hp / a.maxHp - b.hp / b.maxHp;
        });
      const target = eligible[0];
      if (!target) return false;
      applyHealingToUnit(ctx, unit.faction, target, target.maxHp * 0.1, allies, unit);
      removeOneNegativeStatus(target);

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.3, target.z, 0x52e59f, 'heal');
      emitSkillSpark(ctx, target.x, target.y + 1.9, target.z, 0x52e59f, 'heal');
      return true;
    }

    case 'pari': {
      // Endangered / injured ally within 20 vox (lowest HP%, or threatened by an enemy)
      const inRange = allies.filter((a) => a.hp > 0 && Math.hypot(a.x - unit.x, a.z - unit.z) <= 20);
      const threatenedIds = new Set<string>();
      for (const e of enemiesValid) {
        if (e.combat.currentTargetUid) threatenedIds.add(e.combat.currentTargetUid);
      }
      const endangered = inRange
        .filter((a) => a.hp < a.maxHp || threatenedIds.has(a.uid))
        .sort((a, b) => {
          const ratioDiff = a.hp / a.maxHp - b.hp / b.maxHp;
          if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
          return (threatenedIds.has(b.uid) ? 1 : 0) - (threatenedIds.has(a.uid) ? 1 : 0);
        });
      const target = endangered[0];
      if (!target) return false;

      const newShield = Math.round(target.maxHp * 0.2);
      // Do not stack; stronger shield takes priority
      if (newShield >= target.combat.statuses.shieldHp) {
        target.combat.statuses.shieldHp = newShield;
        target.combat.statuses.shieldTimer = 4.0;
      }

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillSpark(ctx, target.x, target.y + 2.0, target.z, 0xfff099, 'heal');
      return true;
    }

    case 'mangkukulam': {
      const candidates = enemiesValid.filter(
        (e) => e.combat.statuses.weaknessTimer <= 0 && Math.hypot(e.x - unit.x, e.z - unit.z) <= 22
      );
      if (candidates.length === 0) return false;
      const target =
        candidates.find((e) => e.uid === unit.combat.currentTargetUid) ??
        candidates[0];
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      const dur = computeModifiedStatusDuration(3.0, target, tAllies, { isHardCc: false, state: ctx.state });
      target.combat.statuses.weaknessTimer = dur;
      recordStatusApplied(target.combat.statuses, 'weakness');

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.4, target.z, 0xc95bff, 'orb');
      emitSkillSpark(ctx, target.x, target.y + 1.9, target.z, 0xc95bff, 'strike');
      return true;
    }

    case 'mambabarang': {
      const candidates = enemiesValid.filter(
        (e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 20
      );
      if (candidates.length === 0) return false;
      candidates.sort((a, b) => {
        const aInf = a.combat.statuses.infestationTimer > 0 ? 1 : 0;
        const bInf = b.combat.statuses.infestationTimer > 0 ? 1 : 0;
        if (aInf !== bInf) return aInf - bInf;
        if (a.uid === unit.combat.currentTargetUid) return -1;
        if (b.uid === unit.combat.currentTargetUid) return 1;
        return 0;
      });
      const target = candidates[0];
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      const dur = computeModifiedStatusDuration(4.0, target, tAllies, { isHardCc: false, state: ctx.state });
      const ticks = Math.max(1, Math.min(4, Math.round(dur)));
      target.combat.statuses.infestationTimer = dur;
      target.combat.statuses.infestationTicksLeft = ticks;
      target.combat.statuses.infestationTickTimer = 1.0;
      target.combat.statuses.infestationSourceFaction = unit.faction;
      target.combat.statuses.mambabarangDebuffActive = true;
      recordStatusApplied(target.combat.statuses, 'infestation');

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.4, target.z, 0x45e070, 'orb');
      return true;
    }

    case 'diwata': {
      const inRadius = allies.filter((a) => a.hp > 0 && Math.hypot(a.x - unit.x, a.z - unit.z) <= 8);
      if (!inRadius.some((a) => a.hp < a.maxHp)) return false;
      for (const a of inRadius) {
        applyHealingToUnit(ctx, unit.faction, a, a.maxHp * 0.12, allies, unit);
        emitSkillSpark(ctx, a.x, a.y + 1.9, a.z, 0x7effc6, 'heal');
      }
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      return true;
    }

    case 'engkanto': {
      const threatenedIds = new Set<string>();
      for (const e of enemiesValid) {
        if (e.combat.currentTargetUid) threatenedIds.add(e.combat.currentTargetUid);
      }
      const candidates = allies
        .filter(
          (a) =>
            a.hp > 0 &&
            a.uid !== unit.uid &&
            a.combat.statuses.veilTimer <= 0 &&
            Math.hypot(a.x - unit.x, a.z - unit.z) <= 18 &&
            (a.hp < a.maxHp || threatenedIds.has(a.uid))
        )
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      const target = candidates[0];
      if (!target) return false;
      target.combat.statuses.veilTimer = 2.0;
      target.combat.castRemaining = 0;

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x6ef0ff, 'heal');
      return true;
    }

    case 'tamawo': {
      const candidates = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 20);
      if (candidates.length === 0) return false;
      const nonConfused = candidates.filter((e) => e.combat.statuses.confusionTimer <= 0 && !isUnitIncapacitated(e));
      const pool = nonConfused.length > 0 ? nonConfused : candidates;
      const target = pool.find((e) => e.uid === unit.combat.currentTargetUid) ?? pool[0];
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      const dur = computeModifiedStatusDuration(3.0, target, tAllies, { isHardCc: false, state: ctx.state });
      target.combat.statuses.confusionTimer = dur;
      recordStatusApplied(target.combat.statuses, 'confusion');

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.4, target.z, 0x70f5a8, 'orb');
      return true;
    }

    // ======================== FABLES (10) ========================
    case 'tsuper': {
      const threatenedIds = new Set<string>();
      for (const e of enemiesValid) {
        if (e.combat.currentTargetUid) threatenedIds.add(e.combat.currentTargetUid);
      }
      const candidates = allies
        .filter(
          (a) =>
            a.hp > 0 &&
            a.uid !== unit.uid &&
            !isNoncombatantMaker(a) &&
            !a.combat.isSeveredUpperBody &&
            a.combat.severedState === null &&
            a.combat.transportedByUid === null &&
            a.combat.statuses.stunTimer <= 0 &&
            a.combat.statuses.sleepTimer <= 0 &&
            Math.hypot(a.x - unit.x, a.z - unit.z) <= 8 &&
            (a.hp < a.maxHp * 0.9 || threatenedIds.has(a.uid))
        )
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, 2);
      if (candidates.length === 0) return false;

      // Retreat 16 vox toward friendly Keep side (West for allies, East for systema)
      const safeDirX = unit.faction === 'allies' ? -1 : 1;
      const rawDestX = unit.x + safeDirX * 16;
      const clampedDestX =
        unit.faction === 'allies'
          ? Math.max(PLAYER_DEPLOYMENT_ZONE.minX + 2, rawDestX)
          : Math.min(72, rawDestX);
      const passengerUids = candidates.map((c) => c.uid);
      for (const p of candidates) {
        p.combat.transportedByUid = unit.uid;
        p.combat.castRemaining = 0;
        p.x = unit.x;
        p.z = unit.z;
      }
      unit.combat.transportCarrier = {
        passengerUids,
        destX: clampedDestX,
        destZ: unit.z,
        speed: 8,
      };

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'walk';
      unit.heading = Math.atan2(safeDirX, 0);
      emitSkillSpark(ctx, unit.x, unit.y + 1.8, unit.z, 0xffd25a, 'build');
      return true;
    }

    case 'musikero': {
      const nearby = allies.filter((a) => a.hp > 0 && Math.hypot(a.x - unit.x, a.z - unit.z) <= 12);
      if (nearby.length === 0) return false;
      for (const a of nearby) {
        a.combat.statuses.battleSymphonyTimer = 4.0;
      }
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.0, unit.z, 0xf2b950, 'heal');
      return true;
    }

    case 'tiyanak': {
      const candidates = enemiesValid.filter(
        (e) =>
          !e.combat.silenceImmune &&
          e.combat.statuses.silenceTimer <= 0 &&
          Math.hypot(e.x - unit.x, e.z - unit.z) <= 6
      );
      if (candidates.length === 0) return false;
      for (const e of candidates) {
        const eAllies = e.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
        const dur = computeModifiedStatusDuration(1.5, e, eAllies, {
          isHardCc: false,
          isSilence: true,
          isCrowdControl: true,
          state: ctx.state,
        });
        e.combat.statuses.silenceTimer = Math.max(e.combat.statuses.silenceTimer, dur);
        recordStatusApplied(e.combat.statuses, 'silence');
        e.combat.castRemaining = 0;
        emitSkillSpark(ctx, e.x, e.y + 1.8, e.z, 0xd855ff, 'strike');
      }
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      return true;
    }

    case 'sigbin': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 12);
      if (!target) return false;
      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 1e-4 ? dx / dist : 1;
      const dirZ = dist > 1e-4 ? dz / dist : 0;
      const leapDist = Math.min(12, Math.max(0, dist - 0.8));
      const destX = unit.x + dirX * leapDist;
      const destZ = unit.z + dirZ * leapDist;
      if (isPathBlockedByObstacle(ctx.state, unit.x, unit.z, destX, destZ, 'movement')) {
        return false;
      }
      const prevX = unit.x;
      const prevZ = unit.z;
      unit.x = destX;
      unit.z = destZ;
      ctx.constrainPosition(unit, prevX, prevZ);

      applyDamageToUnit(
        ctx,
        {
          attacker: unit,
          target,
          rawDamage: baseAtk * 1.5,
          isBasicAttack: false,
          isSkillDamage: true,
        },
        allUnitsByFaction
      );
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      applyMoveSlow(target, tAllies, 'shadow_pounce', 0.3, 2.0, ctx.state);

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(dirX, dirZ);
      emitSkillSpark(ctx, target.x, target.y + 1.7, target.z, 0xc75bff, 'strike');
      return true;
    }

    case 'santelmo': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 20);
      if (!target) return false;
      ctx.state.effects.flamingOrbs.push({
        sourceUid: unit.uid,
        faction: unit.faction,
        x: unit.x,
        z: unit.z,
        targetUid: target.uid,
        targetX: target.x,
        targetZ: target.z,
        speed: 12,
        explosionRadius: 4,
        impactDamage: baseAtk * 1.2,
        burnDamagePerTick: baseAtk * 0.05,
      });

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.4, target.z, 0xff6224, 'orb', 1.4);
      return true;
    }

    case 'tigmamanukan': {
      const candidates = enemiesValid.filter((e) => Math.hypot(e.x - unit.x, e.z - unit.z) <= 20);
      if (candidates.length === 0) return false;
      const unmarked = candidates.filter((e) => e.combat.statuses.omenMarkTimer <= 0);
      const pool = unmarked.length > 0 ? unmarked : candidates;
      const target = pool.find((e) => e.uid === unit.combat.currentTargetUid) ?? pool[0];
      const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
      const dur = computeModifiedStatusDuration(4.0, target, tAllies, { isHardCc: false, state: ctx.state });
      target.combat.statuses.omenMarkTimer = dur;
      target.combat.statuses.omenMarkFaction = unit.faction;
      recordStatusApplied(target.combat.statuses, 'omenMark');

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillProjectile(ctx, unit, target.x, target.y + 1.8, target.z, 0x4cc9ff, 'feather');
      emitSkillSpark(ctx, target.x, target.y + 2.1, target.z, 0x4cc9ff, 'strike');
      return true;
    }

    case 'manananggal': {
      if (unit.combat.severedState !== null || unit.combat.upperBodyUid !== null) return false;
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 12);
      if (!target) return false;

      const upper = ctx.createSeveredUpperBody(unit);
      unit.combat.severedState = { remaining: 4.0, maxSep: 12 };
      unit.combat.upperBodyUid = upper.uid;
      unit.combat.castRemaining = 0;
      ctx.state.miniatures.push(upper);
      ctx.events.spawnedUnits.push(upper);

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'idle';
      emitSkillSpark(ctx, unit.x, unit.y + 1.8, unit.z, 0xff4560, 'strike');
      return true;
    }

    case 'aswang': {
      const target = findPrimaryEnemyTarget(unit, enemiesValid, 2);
      if (!target || target.hp <= 0) return false;
      const res = applyDamageToUnit(
        ctx,
        {
          attacker: unit,
          target,
          rawDamage: baseAtk * 1.5,
          isBasicAttack: false,
          isSkillDamage: true,
        },
        allUnitsByFaction
      );
      if (res.hit && res.damageDealt > 0) {
        applyHealingToUnit(ctx, unit.faction, unit, res.damageDealt * 0.3, allies);
        emitSkillSpark(ctx, unit.x, unit.y + 1.8, unit.z, 0x45e0a8, 'heal');
      }
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillSpark(ctx, target.x, target.y + 1.5, target.z, 0xff3b52, 'strike');
      return true;
    }

    case 'berberoka': {
      const grounded = enemiesValid.filter(
        (e) =>
          Math.hypot(e.x - unit.x, e.z - unit.z) <= 12 &&
          (!isFlyingUnit(e) || e.combat.vulnerableToGroundTraps)
      );
      if (grounded.length === 0) return false;
      const target = grounded.find((e) => e.uid === unit.combat.currentTargetUid) ?? grounded[0];
      ctx.state.effects.drowningTraps.push({
        sourceUid: unit.uid,
        faction: unit.faction,
        x: target.x,
        z: target.z,
        radius: 4,
        timer: 6.0,
        slowDuration: 2.0,
        pulledUids: [],
      });

      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      emitSkillSpark(ctx, target.x, target.y + 0.8, target.z, 0x3ad6ff, 'build');
      return true;
    }

    case 'batibat': {
      const candidates = enemiesValid.filter(
        (e) =>
          !e.combat.sleepImmune &&
          !isUnitIncapacitated(e) &&
          Math.hypot(e.x - unit.x, e.z - unit.z) <= 6
      );
      if (candidates.length === 0) return false;
      const target = candidates.find((e) => e.uid === unit.combat.currentTargetUid) ?? candidates[0];
      unit.combat.castRemaining = 0.5;
      unit.combat.castSkillId = 'batibat';
      unit.combat.castTargetUid = target.uid;
      unit.combat.activeCooldown = spec.cooldownSec;
      unit.animState = 'attack';
      unit.heading = Math.atan2(target.x - unit.x, target.z - unit.z);
      return true;
    }

    default:
      return false;
  }
}

export interface MythicSkillTargetOptions {
  allyTargetUid?: string;
  enemyTargetUid?: string;
  pointX?: number;
  pointZ?: number;
  dirX?: number;
  dirZ?: number;
}

export interface MythicSkillActivationResult {
  activated: boolean;
  reason?: string;
}

const MYTHIC_ACTIVE_COOLDOWNS: Record<MythicHeroId, number> = {
  bakunawa: 0,
  lalahon: 16,
  mayari: 16,
  sidapa: 16,
  minokawa: 12,
  arimaonga: 14,
  sarimanok: 16,
  apolaki: 14,
  lakapati: 16,
  bacobaco: 14,
};

function triggerLakapatiReactiveHarvest<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  allies: readonly TUnit[]
): void {
  const lakapatis = allies.filter(
    (u) => u.hp > 0 && u.unitId === 'lakapati' && !u.combat.isMiniature && u.combat.harvestCharges > 0
  );
  if (lakapatis.length === 0) return;

  for (const lakapati of lakapatis) {
    while (lakapati.combat.harvestCharges > 0) {
      const eligible = allies
        .filter(
          (a) =>
            a.hp > 0 &&
            !isNoncombatantMaker(a) &&
            !a.combat.isSeveredUpperBody &&
            a.hp < a.maxHp * 0.5 &&
            Math.hypot(a.x - lakapati.x, a.z - lakapati.z) <= 12
        )
        .sort((a, b) => {
          const ratioDiff = a.hp / a.maxHp - b.hp / b.maxHp;
          if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
          return Math.hypot(a.x - lakapati.x, a.z - lakapati.z) - Math.hypot(b.x - lakapati.x, b.z - lakapati.z);
        });
      const target = eligible[0];
      if (!target) break;
      lakapati.combat.harvestCharges--;
      applyHealingToUnit(ctx, lakapati.faction, target, target.maxHp * 0.15, allies, lakapati);
      emitSkillProjectile(ctx, lakapati, target.x, target.y + 1.3, target.z, 0x86ffb8, 'heal');
      emitSkillSpark(ctx, target.x, target.y + 1.9, target.z, 0x86ffb8, 'heal');
    }
  }
}

export function handleMythicBasicAttackHit<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  attacker: TUnit,
  target: TUnit,
  dmgResult: DamageResult,
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): void {
  if (!dmgResult.hit || attacker.hp <= 0) return;
  const attackerAllies = allUnitsByFaction[attacker.faction];

  // Sidapa Mark of Death: successful ranged basic attacks add 1 Death Mark (max 4 -> Marked for Death 4s)
  if (attacker.unitId === 'sidapa' && target.hp > 0) {
    const ts = target.combat.statuses;
    if (ts.markedForDeathTimer <= 0) {
      ts.deathMarks = Math.min(4, ts.deathMarks + 1);
      if (ts.deathMarks >= 4) {
        ts.markedForDeathTimer = 4.0;
        ts.markedForDeathFaction = attacker.faction;
        recordStatusApplied(ts, 'markedForDeath');
        emitSkillSpark(ctx, target.x, target.y + 2.1, target.z, 0x3ef2be, 'strike');
      }
    }
  }

  // Sarimanok Swerte ng Sarimanok: spend 1 stored Fortune on basic attack hit to heal lowest HP% ally within 10 vox (10% Max HP)
  if (attacker.unitId === 'sarimanok' && attacker.combat.fortuneCharges >= 1) {
    const eligible = attackerAllies
      .filter(
        (a) =>
          a.hp > 0 &&
          !isNoncombatantMaker(a) &&
          !a.combat.isSeveredUpperBody &&
          a.hp < a.maxHp &&
          Math.hypot(a.x - attacker.x, a.z - attacker.z) <= 10
      )
      .sort((a, b) => {
        const ratioDiff = a.hp / a.maxHp - b.hp / b.maxHp;
        if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
        return Math.hypot(a.x - attacker.x, a.z - attacker.z) - Math.hypot(b.x - attacker.x, b.z - attacker.z);
      });
    const injured = eligible[0];
    if (injured) {
      attacker.combat.fortuneCharges--;
      applyHealingToUnit(ctx, attacker.faction, injured, injured.maxHp * 0.1, attackerAllies, attacker);
      emitSkillProjectile(ctx, attacker, injured.x, injured.y + 1.4, injured.z, 0xffd24c, 'heal');
      emitSkillSpark(ctx, injured.x, injured.y + 2.0, injured.z, 0xffd24c, 'heal');
    }
  }
}

export function activateMythicActiveSkill<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  unit: TUnit,
  targetOpts: MythicSkillTargetOptions = {},
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): MythicSkillActivationResult {
  if (!isMythicHeroId(unit.unitId)) {
    return { activated: false, reason: 'Not a Mythical hero.' };
  }
  if (unit.hp <= 0) {
    return { activated: false, reason: 'Mythical hero is defeated.' };
  }
  if (unit.combat.statuses.silenceTimer > 0 || isUnitIncapacitated(unit)) {
    return { activated: false, reason: 'Mythical hero cannot cast while controlled or silenced.' };
  }
  if (unit.combat.activeCooldown > 0) {
    return { activated: false, reason: 'Skill is still on cooldown.' };
  }

  const allies = allUnitsByFaction[unit.faction];
  const enemies = unit.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;
  const aliveAllies = allies.filter((a) => a.hp > 0 && !isNoncombatantMaker(a) && !a.combat.isSeveredUpperBody);
  const aliveEnemies = enemies.filter((e) => e.hp > 0 && !isNoncombatantMaker(e));
  const def = MYTHIC_HERO_DEFINITIONS.find((d) => d.id === unit.unitId);
  const accent = def?.accentHex ?? 0xffd24c;
  const cd = MYTHIC_ACTIVE_COOLDOWNS[unit.unitId];

  switch (unit.unitId) {
    case 'bakunawa': {
      if (unit.combat.eclipseCounters < 1) {
        return { activated: false, reason: 'Requires at least 1 Eclipse Counter.' };
      }
      const ally =
        (targetOpts.allyTargetUid
          ? aliveAllies.find((a) => a.uid === targetOpts.allyTargetUid)
          : undefined) ?? unit;
      if (!ally || ally.hp <= 0) {
        return { activated: false, reason: 'Select a living allied unit.' };
      }
      const consumed = unit.combat.eclipseCounters;
      unit.combat.eclipseCounters = 0;
      ally.combat.statuses.eclipseShieldStacks = Math.min(5, ally.combat.statuses.eclipseShieldStacks + consumed);
      ally.combat.statuses.eclipseShieldTimer = 8.0;
      unit.animState = 'attack';
      unit.heading = Math.atan2(ally.x - unit.x, ally.z - unit.z) || unit.heading;
      emitSkillSpark(ctx, ally.x, ally.y + 2.0, ally.z, accent, 'build');
      return { activated: true };
    }

    case 'lalahon': {
      const stage = unit.combat.heatStage;
      const isEnhanced = stage >= 4;
      const radius = isEnhanced ? 10 : 6;
      const dmgMult = isEnhanced ? 2.0 : 1.0;

      for (const e of aliveEnemies) {
        if (Math.hypot(e.x - unit.x, e.z - unit.z) <= radius) {
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: unit.attack * dmgMult,
              isBasicAttack: false,
              isSkillDamage: true,
              isFireDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          if (isEnhanced && e.hp > 0) {
            const eAllies = allUnitsByFaction[e.faction];
            const burnDur = computeModifiedStatusDuration(4.0, e, eAllies, { isHardCc: false, state: ctx.state });
            e.combat.statuses.burnTimer = burnDur;
            e.combat.statuses.burnTicksLeft = Math.max(1, Math.min(4, Math.round(burnDur)));
            e.combat.statuses.burnTickTimer = 1.0;
            e.combat.statuses.burnDps = unit.attack * 0.05;
            e.combat.statuses.burnSourceFaction = unit.faction;
            recordStatusApplied(e.combat.statuses, 'burn');
          }
          emitSkillSpark(ctx, e.x, e.y + 1.6, e.z, accent, 'strike');
        }
      }

      const shieldAmt = Number((unit.maxHp * 0.2).toFixed(2));
      if (shieldAmt >= unit.combat.statuses.shieldHp || unit.combat.statuses.shieldTimer <= 0) {
        unit.combat.statuses.shieldHp = shieldAmt;
        unit.combat.statuses.shieldTimer = 5.0;
      }

      if (isEnhanced) {
        unit.combat.heatStage = 1;
        unit.combat.heatStageTimer = 15.0;
      }

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.0, unit.z, accent, 'strike');
      return { activated: true };
    }

    case 'mayari': {
      const ally = targetOpts.allyTargetUid
        ? aliveAllies.find((a) => a.uid === targetOpts.allyTargetUid)
        : undefined;
      const enemy = targetOpts.enemyTargetUid
        ? aliveEnemies.find((e) => e.uid === targetOpts.enemyTargetUid)
        : undefined;

      if (!ally || Math.hypot(ally.x - unit.x, ally.z - unit.z) > 20) {
        return { activated: false, reason: 'Select a living ally within 20 vox.' };
      }
      if (!enemy || Math.hypot(enemy.x - unit.x, enemy.z - unit.z) > 20) {
        return { activated: false, reason: 'Select a living enemy within 20 vox.' };
      }

      applyHealingToUnit(ctx, unit.faction, ally, ally.maxHp * 0.2, allies, unit);
      const lunarShield = Number((ally.maxHp * 0.15).toFixed(2));
      if (lunarShield >= ally.combat.statuses.shieldHp || ally.combat.statuses.shieldTimer <= 0) {
        ally.combat.statuses.shieldHp = lunarShield;
        ally.combat.statuses.shieldTimer = 5.0;
      }
      removeOneNegativeStatus(ally);

      const eAllies = allUnitsByFaction[enemy.faction];
      applyMoveSlow(enemy, eAllies, 'mayari_full_moon', 0.4, 3.0, ctx.state);
      const lockDur = computeModifiedStatusDuration(3.0, enemy, eAllies, {
        isHardCc: false,
        isCrowdControl: true,
        state: ctx.state,
      });
      enemy.combat.statuses.targetLockTimer = lockDur;
      enemy.combat.statuses.lockedTargetUid = enemy.combat.currentTargetUid;
      recordStatusApplied(enemy.combat.statuses, 'targetLock');

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      unit.heading = Math.atan2(enemy.x - unit.x, enemy.z - unit.z);
      emitSkillProjectile(ctx, unit, ally.x, ally.y + 1.4, ally.z, accent, 'heal');
      emitSkillProjectile(ctx, unit, enemy.x, enemy.y + 1.4, enemy.z, accent, 'beam');
      emitSkillSpark(ctx, ally.x, ally.y + 1.9, ally.z, accent, 'heal');
      emitSkillSpark(ctx, enemy.x, enemy.y + 1.9, enemy.z, accent, 'strike');
      return { activated: true };
    }

    case 'sidapa': {
      const enemy = targetOpts.enemyTargetUid
        ? aliveEnemies.find((e) => e.uid === targetOpts.enemyTargetUid)
        : undefined;
      if (!enemy || Math.hypot(enemy.x - unit.x, enemy.z - unit.z) > 20) {
        return { activated: false, reason: 'Select a living enemy within 20 vox.' };
      }

      const eAllies = allUnitsByFaction[enemy.faction];
      const dur = computeModifiedStatusDuration(4.0, enemy, eAllies, { isHardCc: false, state: ctx.state });
      const ticks = Math.max(1, Math.min(4, Math.round(dur)));
      enemy.combat.statuses.fatedDestinyTimer = dur;
      enemy.combat.statuses.fatedDestinyTicksLeft = ticks;
      enemy.combat.statuses.fatedDestinyTickTimer = 1.0;
      enemy.combat.statuses.fatedDestinySourceFaction = unit.faction;
      recordStatusApplied(enemy.combat.statuses, 'fatedDestiny');
      applyAtkSlow(enemy, eAllies, 'fated_destiny', 0.2, 4.0, ctx.state);
      applyMoveSlow(enemy, eAllies, 'fated_destiny', 0.2, 4.0, ctx.state);

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      unit.heading = Math.atan2(enemy.x - unit.x, enemy.z - unit.z);
      emitSkillProjectile(ctx, unit, enemy.x, enemy.y + 1.4, enemy.z, accent, 'orb');
      emitSkillSpark(ctx, enemy.x, enemy.y + 2.0, enemy.z, accent, 'strike');
      return { activated: true };
    }

    case 'minokawa': {
      let rawDirX = targetOpts.dirX ?? 0;
      let rawDirZ = targetOpts.dirZ ?? 0;
      if (rawDirX === 0 && rawDirZ === 0 && targetOpts.pointX !== undefined && targetOpts.pointZ !== undefined) {
        rawDirX = targetOpts.pointX - unit.x;
        rawDirZ = targetOpts.pointZ - unit.z;
      }
      const len = Math.hypot(rawDirX, rawDirZ);
      if (len < 1e-4) {
        rawDirX = Math.sin(unit.heading);
        rawDirZ = Math.cos(unit.heading);
      }
      const normLen = Math.hypot(rawDirX, rawDirZ) || 1;
      const fwdX = rawDirX / normLen;
      const fwdZ = rawDirZ / normLen;
      const perpX = -fwdZ;
      const perpZ = fwdX;

      const startX = unit.x;
      const startZ = unit.z;
      let traveled = 0;
      const stepSize = 0.5;
      while (traveled + stepSize <= 12 + 1e-6) {
        const nextX = startX + fwdX * (traveled + stepSize);
        const nextZ = startZ + fwdZ * (traveled + stepSize);
        if (isPathBlockedByObstacle(ctx.state, startX + fwdX * traveled, startZ + fwdZ * traveled, nextX, nextZ, 'movement')) {
          break;
        }
        traveled += stepSize;
      }

      const prevX = unit.x;
      const prevZ = unit.z;
      unit.x = startX + fwdX * traveled;
      unit.z = startZ + fwdZ * traveled;
      ctx.constrainPosition(unit, prevX, prevZ);

      const hitSet = new Set<string>();
      for (const e of aliveEnemies) {
        if (hitSet.has(e.uid)) continue;
        const ex = e.x - startX;
        const ez = e.z - startZ;
        const along = ex * fwdX + ez * fwdZ;
        const lateral = Math.abs(ex * perpX + ez * perpZ);
        if (along >= -0.5 && along <= traveled + 0.5 && lateral <= 2.0) {
          hitSet.add(e.uid);
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: unit.attack * 1.5,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          if (e.hp > 0) {
            pushEntityAway(ctx, e, fwdX, fwdZ, 2.0);
          }
          emitSkillSpark(ctx, e.x, e.y + 1.5, e.z, accent, 'strike');
        }
      }

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      unit.heading = Math.atan2(fwdX, fwdZ);
      emitSkillSpark(ctx, unit.x, unit.y + 1.6, unit.z, accent, 'strike');
      return { activated: true };
    }

    case 'arimaonga': {
      for (const e of aliveEnemies) {
        if (Math.hypot(e.x - unit.x, e.z - unit.z) <= 8) {
          const eAllies = allUnitsByFaction[e.faction];
          applyAtkSlow(e, eAllies, 'arimaonga_roar', 0.25, 3.0, ctx.state);
          applyMoveSlow(e, eAllies, 'arimaonga_roar', 0.2, 3.0, ctx.state);
          emitSkillSpark(ctx, e.x, e.y + 1.8, e.z, accent, 'strike');
        }
      }
      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.0, unit.z, accent, 'strike');
      return { activated: true };
    }

    case 'sarimanok': {
      const targetX = targetOpts.pointX ?? unit.x;
      const targetZ = targetOpts.pointZ ?? unit.z;
      if (Math.hypot(targetX - unit.x, targetZ - unit.z) > 18 + 1e-4) {
        return { activated: false, reason: 'Target location must be within 18 vox.' };
      }

      for (const e of aliveEnemies) {
        if (Math.hypot(e.x - targetX, e.z - targetZ) <= 6) {
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: unit.attack * 1.0,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          emitSkillSpark(ctx, e.x, e.y + 1.6, e.z, accent, 'strike');
        }
      }

      for (const a of aliveAllies) {
        if (Math.hypot(a.x - targetX, a.z - targetZ) <= 6) {
          a.combat.statuses.sarimanokDanceTimer = 4.0;
          emitSkillSpark(ctx, a.x, a.y + 1.8, a.z, accent, 'heal');
        }
      }

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      unit.heading = Math.atan2(targetX - unit.x, targetZ - unit.z) || unit.heading;
      emitSkillProjectile(ctx, unit, targetX, ctx.getGroundY(targetX, targetZ) + 1.0, targetZ, accent, 'feather', 1.4);
      return { activated: true };
    }

    case 'apolaki': {
      const enemy = targetOpts.enemyTargetUid
        ? aliveEnemies.find((e) => e.uid === targetOpts.enemyTargetUid)
        : undefined;
      if (!enemy || Math.hypot(enemy.x - unit.x, enemy.z - unit.z) > 10) {
        return { activated: false, reason: 'Select a living enemy within 10 vox.' };
      }

      const consumedCharges = unit.combat.solarCharges;
      unit.combat.solarCharges = 0;
      unit.combat.solarDecayTimer = 0;

      const primaryX = enemy.x;
      const primaryZ = enemy.z;
      const primaryDamage = unit.attack * (2.0 + 0.05 * consumedCharges);
      const splashDamage = unit.attack * 1.0;

      applyDamageToUnit(
        ctx,
        {
          attacker: unit,
          target: enemy,
          rawDamage: primaryDamage,
          isBasicAttack: false,
          isSkillDamage: true,
          isFireDamage: true,
        },
        allUnitsByFaction
      );
      emitSkillSpark(ctx, primaryX, enemy.y + 1.7, primaryZ, accent, 'strike');

      for (const other of aliveEnemies) {
        if (other.uid === enemy.uid || other.hp <= 0) continue;
        if (Math.hypot(other.x - primaryX, other.z - primaryZ) <= 3) {
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: other,
              rawDamage: splashDamage,
              isBasicAttack: false,
              isSkillDamage: true,
              isFireDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          emitSkillSpark(ctx, other.x, other.y + 1.5, other.z, accent, 'strike');
        }
      }

      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      unit.heading = Math.atan2(primaryX - unit.x, primaryZ - unit.z);
      return { activated: true };
    }

    case 'lakapati': {
      for (const a of aliveAllies) {
        if (Math.hypot(a.x - unit.x, a.z - unit.z) <= 8) {
          applyHealingToUnit(ctx, unit.faction, a, a.maxHp * 0.2, allies, unit);
          a.combat.statuses.lakapatiSpeedTimer = 4.0;
          emitSkillSpark(ctx, a.x, a.y + 1.9, a.z, accent, 'heal');
        }
      }
      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 2.1, unit.z, accent, 'heal');
      return { activated: true };
    }

    case 'bacobaco': {
      for (const e of aliveEnemies) {
        const dx = e.x - unit.x;
        const dz = e.z - unit.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 7) {
          applyDamageToUnit(
            ctx,
            {
              attacker: unit,
              target: e,
              rawDamage: unit.attack * 1.2,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
          if (e.hp > 0) {
            const pX = dist > 1e-4 ? dx / dist : unit.faction === 'allies' ? 1 : -1;
            const pZ = dist > 1e-4 ? dz / dist : 0;
            pushEntityAway(ctx, e, pX, pZ, 2.0);
            const eAllies = allUnitsByFaction[e.faction];
            applyMoveSlow(e, eAllies, 'bacobaco_tremor', 0.3, 2.0, ctx.state);
          }
          emitSkillSpark(ctx, e.x, e.y + 1.5, e.z, accent, 'strike');
        }
      }
      unit.combat.activeCooldown = cd;
      unit.animState = 'attack';
      emitSkillSpark(ctx, unit.x, unit.y + 1.6, unit.z, accent, 'strike');
      return { activated: true };
    }

    default:
      return { activated: false, reason: 'Unsupported Mythical skill.' };
  }
}

export function stepBattlefieldSkillsAndStatuses<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  dt: number,
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): void {
  const allCombatants: TUnit[] = [...allUnitsByFaction.allies, ...allUnitsByFaction.systema];
  const byUid = new Map<string, TUnit>(allCombatants.map((u) => [u.uid, u]));
  const effects = ctx.state.effects;

  // 1. Tick per-unit statuses, cooldowns, DoTs, passives, and multi-stage actions
  for (let i = 0; i < allCombatants.length; i++) {
    const unit = allCombatants[i];
    if (unit.hp <= 0) continue;
    const c = unit.combat;
    const s = c.statuses;
    const unitAllies = allUnitsByFaction[unit.faction];
    const unitEnemies = unit.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;

    c.activeCooldown = Math.max(0, c.activeCooldown - dt);
    c.defensiveFootworkIcd = Math.max(0, c.defensiveFootworkIcd - dt);
    c.mysticalPresenceIcd = Math.max(0, c.mysticalPresenceIcd - dt);
    c.hiddenNatureIcd = Math.max(0, c.hiddenNatureIcd - dt);
    c.hiddenNatureTimer = Math.max(0, c.hiddenNatureTimer - dt);
    c.predatoryRegenIcd = Math.max(0, c.predatoryRegenIcd - dt);
    c.sariSariIcd = Math.max(0, c.sariSariIcd - dt);
    c.lastAttackAge += dt;

    for (const key of Object.keys(c.sleepParalysisIcdByAttacker)) {
      const next = c.sleepParalysisIcdByAttacker[key] - dt;
      if (next <= 0) delete c.sleepParalysisIcdByAttacker[key];
      else c.sleepParalysisIcdByAttacker[key] = next;
    }

    s.stunTimer = Math.max(0, s.stunTimer - dt);
    s.sleepTimer = Math.max(0, s.sleepTimer - dt);
    s.silenceTimer = Math.max(0, s.silenceTimer - dt);
    if (s.silenceTimer <= 0) delete s.statusAppliedAt.silence;
    s.tauntTimer = Math.max(0, s.tauntTimer - dt);
    if (s.tauntTimer <= 0) {
      s.tauntTargetUid = null;
      delete s.statusAppliedAt.taunt;
    }
    s.weaknessTimer = Math.max(0, s.weaknessTimer - dt);
    if (s.weaknessTimer <= 0) delete s.statusAppliedAt.weakness;
    s.confusionTimer = Math.max(0, s.confusionTimer - dt);
    if (s.confusionTimer <= 0) delete s.statusAppliedAt.confusion;
    s.veilTimer = Math.max(0, s.veilTimer - dt);
    s.omenMarkTimer = Math.max(0, s.omenMarkTimer - dt);
    if (s.omenMarkTimer <= 0) {
      s.omenMarkFaction = null;
      delete s.statusAppliedAt.omenMark;
    }
    s.tanodPerimeterTimer = Math.max(0, s.tanodPerimeterTimer - dt);
    s.inspiringLessonTimer = Math.max(0, s.inspiringLessonTimer - dt);
    s.battleSymphonyTimer = Math.max(0, s.battleSymphonyTimer - dt);
    s.publicTransportTimer = Math.max(0, s.publicTransportTimer - dt);
    s.farmMealTimer = Math.max(0, s.farmMealTimer - dt);
    if (s.vendorCharmTimer > 0) {
      s.vendorCharmTimer = Math.max(0, s.vendorCharmTimer - dt);
      if (s.vendorCharmTimer <= 0) s.vendorCharm = null;
    }

    if (s.eclipseShieldTimer > 0) {
      s.eclipseShieldTimer = Math.max(0, s.eclipseShieldTimer - dt);
      if (s.eclipseShieldTimer <= 0) {
        s.eclipseShieldTimer = 0;
        s.eclipseShieldStacks = 0;
      }
    }
    if (s.lunarBlessingIcd > 0) {
      s.lunarBlessingIcd = Math.max(0, s.lunarBlessingIcd - dt);
    }
    if (s.targetLockTimer > 0) {
      s.targetLockTimer = Math.max(0, s.targetLockTimer - dt);
      if (s.targetLockTimer <= 0) {
        s.targetLockTimer = 0;
        s.lockedTargetUid = null;
        delete s.statusAppliedAt.targetLock;
      }
    }
    if (s.markedForDeathTimer > 0) {
      s.markedForDeathTimer = Math.max(0, s.markedForDeathTimer - dt);
      if (s.markedForDeathTimer <= 0) {
        s.markedForDeathTimer = 0;
        s.deathMarks = 0;
        s.markedForDeathFaction = null;
      }
    }
    s.minokawaFrenzyTimer = Math.max(0, s.minokawaFrenzyTimer - dt);
    s.sarimanokDanceTimer = Math.max(0, s.sarimanokDanceTimer - dt);
    s.lakapatiSpeedTimer = Math.max(0, s.lakapatiSpeedTimer - dt);
    if (s.resilienceTimer > 0) {
      s.resilienceTimer = Math.max(0, s.resilienceTimer - dt);
      if (s.resilienceTimer <= 0) {
        s.resilienceTimer = 0;
        s.resilienceStacks = 0;
      }
    }

    if (s.shieldTimer > 0) {
      s.shieldTimer = Math.max(0, s.shieldTimer - dt);
      if (s.shieldTimer <= 0) s.shieldHp = 0;
    }

    // Mangingisda Fishing Dock Seafood Feast HoT (20% Max HP over 3s)
    if (s.seafoodFeastTimer > 0 && unit.hp > 0) {
      s.seafoodFeastTimer = Math.max(0, s.seafoodFeastTimer - dt);
      s.seafoodFeastTickTimer -= dt;
      while (s.seafoodFeastTicksLeft > 0 && s.seafoodFeastTickTimer <= 1e-5 && unit.hp > 0) {
        s.seafoodFeastTickTimer += 1.0;
        s.seafoodFeastTicksLeft--;
        applyHealingToUnit(ctx, unit.faction, unit, (unit.maxHp * 0.2) / 3, unitAllies);
      }
    }

    for (let k = s.moveSlows.length - 1; k >= 0; k--) {
      s.moveSlows[k].timer -= dt;
      if (s.moveSlows[k].timer <= 0) s.moveSlows.splice(k, 1);
    }
    for (let k = s.atkSlows.length - 1; k >= 0; k--) {
      s.atkSlows[k].timer -= dt;
      if (s.atkSlows[k].timer <= 0) s.atkSlows.splice(k, 1);
    }

    // Santelmo / Lalahon Burn DoT ticks (5% Base ATK / sec, fire damage, does NOT wake sleep)
    if (s.burnTimer > 0) {
      s.burnTimer = Math.max(0, s.burnTimer - dt);
      s.burnTickTimer -= dt;
      while (s.burnTicksLeft > 0 && s.burnTickTimer <= 1e-5 && unit.hp > 0) {
        s.burnTickTimer += 1.0;
        s.burnTicksLeft--;
        applyDamageToUnit(
          ctx,
          {
            attacker: unit,
            target: unit,
            rawDamage: s.burnDps,
            isBasicAttack: false,
            isSkillDamage: false,
            isDoT: true,
            isFireDamage: true,
            bypassDefense: true,
          },
          allUnitsByFaction
        );
      }
      if (s.burnTimer <= 0 && s.burnTicksLeft <= 0) {
        s.burnSlowActive = false;
        delete s.statusAppliedAt.burn;
      }
    }

    // Mambabarang Infestation DoT ticks (3% target Max HP / sec, max 4 ticks = 12%, ends on death)
    if (s.infestationTimer > 0 && unit.hp > 0) {
      s.infestationTimer = Math.max(0, s.infestationTimer - dt);
      s.infestationTickTimer -= dt;
      while (s.infestationTicksLeft > 0 && s.infestationTickTimer <= 1e-5 && unit.hp > 0) {
        s.infestationTickTimer += 1.0;
        s.infestationTicksLeft--;
        applyDamageToUnit(
          ctx,
          {
            attacker: unit,
            target: unit,
            rawDamage: unit.maxHp * 0.03,
            isBasicAttack: false,
            isSkillDamage: false,
            isDoT: true,
            bypassDefense: true,
          },
          allUnitsByFaction
        );
      }
      if (s.infestationTimer <= 0 && s.infestationTicksLeft <= 0) {
        s.mambabarangDebuffActive = false;
        delete s.statusAppliedAt.infestation;
      }
    }

    // Sidapa Fated Destiny DoT ticks (5% target Max HP / sec, remains subject to damage reduction, ends on death)
    if (s.fatedDestinyTimer > 0 && unit.hp > 0) {
      s.fatedDestinyTimer = Math.max(0, s.fatedDestinyTimer - dt);
      s.fatedDestinyTickTimer -= dt;
      while (s.fatedDestinyTicksLeft > 0 && s.fatedDestinyTickTimer <= 1e-5 && unit.hp > 0) {
        s.fatedDestinyTickTimer += 1.0;
        s.fatedDestinyTicksLeft--;
        applyDamageToUnit(
          ctx,
          {
            attacker: unit,
            target: unit,
            rawDamage: unit.maxHp * 0.05,
            isBasicAttack: false,
            isSkillDamage: false,
            isDoT: true,
            bypassDefense: false,
          },
          allUnitsByFaction
        );
      }
      if (s.fatedDestinyTimer <= 0 && s.fatedDestinyTicksLeft <= 0) {
        s.fatedDestinySourceFaction = null;
        delete s.statusAppliedAt.fatedDestiny;
      }
    }

    // Mythic Hero Automatic Passives
    if (unit.unitId === 'lalahon' && !c.isMiniature && c.heatStage < 4) {
      c.heatStageTimer -= dt;
      while (c.heatStage < 4 && c.heatStageTimer <= 0) {
        c.heatStageTimer += 15.0;
        c.heatStage++;
      }
    }
    if (unit.unitId === 'mayari' && !c.isMiniature) {
      c.lunarBlessingTimer -= dt;
      if (c.lunarBlessingTimer <= 0) {
        c.lunarBlessingTimer += 20.0;
        const eligible = unitAllies
          .filter(
            (a) =>
              a.hp > 0 &&
              !isNoncombatantMaker(a) &&
              !a.combat.isSeveredUpperBody &&
              !a.combat.statuses.lunarBlessingActive &&
              a.combat.statuses.lunarBlessingIcd <= 0
          )
          .sort((a, b) => {
            const ratioDiff = a.hp / a.maxHp - b.hp / b.maxHp;
            if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
            return Math.hypot(a.x - unit.x, a.z - unit.z) - Math.hypot(b.x - unit.x, b.z - unit.z);
          });
        const chosen = eligible[0];
        if (chosen) {
          chosen.combat.statuses.lunarBlessingActive = true;
          chosen.combat.statuses.lunarBlessingIcd = 30.0;
          emitSkillSpark(ctx, chosen.x, chosen.y + 2.0, chosen.z, 0x9de6ff, 'heal');
        }
      }
    }
    if (unit.unitId === 'sarimanok' && !c.isMiniature && c.fortuneCharges < 2) {
      c.fortuneTimer -= dt;
      while (c.fortuneCharges < 2 && c.fortuneTimer <= 0) {
        c.fortuneTimer += 15.0;
        c.fortuneCharges++;
      }
    }
    if (unit.unitId === 'apolaki' && !c.isMiniature && c.solarCharges > 0) {
      c.solarDecayTimer -= dt;
      if (c.solarDecayTimer <= 0) {
        c.solarDecayTimer = 0;
        c.solarCharges = 0;
      }
    }
    if (unit.unitId === 'lakapati' && !c.isMiniature) {
      if (c.harvestCharges < 3) {
        c.harvestTimer -= dt;
        while (c.harvestCharges < 3 && c.harvestTimer <= 0) {
          c.harvestTimer += 10.0;
          c.harvestCharges++;
        }
      }
      if (c.harvestCharges > 0) {
        triggerLakapatiReactiveHarvest(ctx, unitAllies);
      }
    }
    if (unit.unitId === 'arimaonga' && !c.isMiniature && c.arimaongaConsecutiveHits > 0) {
      if (!c.currentTargetUid || c.currentTargetUid !== c.arimaongaConsecutiveTargetUid) {
        c.arimaongaConsecutiveHits = 0;
        c.arimaongaConsecutiveTargetUid = c.currentTargetUid;
      }
    }

    // Albularyo Traditional Medicine (every 5s: 1% self Max HP, 0.5% to allies within 8 vox, non-stacking)
    if (unit.unitId === 'albularyo' && !c.isMiniature) {
      c.traditionalMedicineTimer -= dt;
      if (c.traditionalMedicineTimer <= 0) {
        c.traditionalMedicineTimer += 5.0;
        for (const a of unitAllies) {
          if (a.hp <= 0) continue;
          if (a.uid === unit.uid) {
            applyHealingToUnit(ctx, unit.faction, a, a.maxHp * 0.01, unitAllies, unit);
          } else if (Math.hypot(a.x - unit.x, a.z - unit.z) <= 8) {
            // Non-stacking check: only first living Albularyo within 8 vox heals this ally per pulse
            const firstAlbularyoIn8 = unitAllies.find(
              (other) =>
                other.hp > 0 &&
                other.unitId === 'albularyo' &&
                !other.combat.isMiniature &&
                Math.hypot(other.x - a.x, other.z - a.z) <= 8
            );
            if (firstAlbularyoIn8?.uid === unit.uid) {
              applyHealingToUnit(ctx, unit.faction, a, a.maxHp * 0.005, unitAllies, unit);
            }
          }
        }
      }
    }

    // Complete in-progress Skill Casts (Doktor 0.75s, Batibat 0.5s)
    if (c.castRemaining > 0) {
      if (s.stunTimer > 0 || s.sleepTimer > 0 || s.silenceTimer > 0 || s.veilTimer > 0) {
        c.castRemaining = 0;
        c.castSkillId = null;
        c.castTargetUid = null;
      } else {
        c.castRemaining -= dt;
        if (c.castRemaining <= 0) {
          c.castRemaining = 0;
          const target = c.castTargetUid ? byUid.get(c.castTargetUid) : undefined;
          if (c.castSkillId === 'doktor' && target && target.hp > 0) {
            applyHealingToUnit(ctx, unit.faction, target, target.maxHp * 0.25, unitAllies, unit);
            emitSkillProjectile(ctx, unit, target.x, target.y + 1.3, target.z, 0x45e0a8, 'heal');
            emitSkillSpark(ctx, target.x, target.y + 2.0, target.z, 0x45e0a8, 'heal');
          } else if (c.castSkillId === 'batibat' && target && target.hp > 0 && !target.combat.sleepImmune) {
            const tAllies = target.faction === 'allies' ? allUnitsByFaction.allies : allUnitsByFaction.systema;
            target.combat.statuses.sleepTimer = computeModifiedStatusDuration(3.0, target, tAllies, {
              isHardCc: true,
              isCrowdControl: true,
              state: ctx.state,
            }); // hard CC
            target.combat.castRemaining = 0;
            emitSkillSpark(ctx, target.x, target.y + 2.0, target.z, 0xaa66ff, 'strike');
          }
          c.castSkillId = null;
          c.castTargetUid = null;
        }
      }
    }

    // Arnisador Rapid Strikes multi-hit resolution (3 strikes at 0.3s intervals, 60% Base ATK)
    if (c.arnisadorStrikesLeft > 0) {
      if (isUnitIncapacitated(unit)) {
        c.arnisadorStrikesLeft = 0;
      } else {
        c.arnisadorStrikeTimer -= dt;
        if (c.arnisadorStrikeTimer <= 0) {
          const tgt = c.arnisadorTargetUid ? byUid.get(c.arnisadorTargetUid) : undefined;
          if (tgt && tgt.hp > 0 && Math.hypot(tgt.x - unit.x, tgt.z - unit.z) <= 2.5) {
            applyDamageToUnit(
              ctx,
              {
                attacker: unit,
                target: tgt,
                rawDamage: c.baseAttack * 0.6,
                isBasicAttack: false,
                isSkillDamage: true,
              },
              allUnitsByFaction
            );
            emitSkillSpark(ctx, tgt.x, tgt.y + 1.5, tgt.z, 0xf0c86e, 'strike');
            c.arnisadorStrikesLeft--;
            c.arnisadorStrikeTimer = 0.3;
          } else {
            c.arnisadorStrikesLeft = 0;
          }
        }
      }
    }

    // Tikbalang Leader Charge movement
    if (c.chargeState) {
      if (isUnitIncapacitated(unit)) {
        c.chargeState = null;
      } else {
        const step = Math.min(c.chargeState.remainingDist, c.chargeState.speed * dt);
        const prevX = unit.x;
        const prevZ = unit.z;
        const nx = unit.x + c.chargeState.dirX * step;
        const nz = unit.z + c.chargeState.dirZ * step;
        if (isPathBlockedByObstacle(ctx.state, prevX, prevZ, nx, nz, 'movement')) {
          c.chargeState = null;
        } else {
          unit.x = nx;
          unit.z = nz;
          ctx.constrainPosition(unit, prevX, prevZ);
          c.chargeState.remainingDist -= step;
          if (c.chargeState.remainingDist <= 0.02) {
            c.chargeState = null;
          }
        }
      }
    }

    // Tsuper Transport Carrier movement
    if (c.transportCarrier) {
      const tc = c.transportCarrier;
      const dx = tc.destX - unit.x;
      const dz = tc.destZ - unit.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.25 || isUnitIncapacitated(unit)) {
        for (const pUid of tc.passengerUids) {
          const pass = byUid.get(pUid);
          if (pass && pass.hp > 0) {
            pass.combat.transportedByUid = null;
            pass.combat.statuses.publicTransportTimer = 3.0;
          }
        }
        c.transportCarrier = null;
      } else {
        const step = Math.min(dist, tc.speed * dt);
        const prevX = unit.x;
        const prevZ = unit.z;
        unit.x += (dx / dist) * step;
        unit.z += (dz / dist) * step;
        ctx.constrainPosition(unit, prevX, prevZ);
        unit.animState = 'walk';
        unit.heading = Math.atan2(dx, dz);
        for (let idx = 0; idx < tc.passengerUids.length; idx++) {
          const pass = byUid.get(tc.passengerUids[idx]);
          if (pass && pass.hp > 0) {
            pass.x = unit.x + (idx === 0 ? -0.8 : 0.8);
            pass.z = unit.z + (idx === 0 ? -0.8 : 0.8);
            pass.y = ctx.getGroundY(pass.x, pass.z);
          }
        }
      }
    }

    // Manananggal Severed Form timer & return tether
    if (c.severedState && c.upperBodyUid) {
      const upper = byUid.get(c.upperBodyUid);
      c.severedState.remaining -= dt;
      if (!upper || upper.hp <= 0 || c.severedState.remaining <= 0) {
        if (upper) {
          upper.x = unit.x;
          upper.z = unit.z;
          upper.y = unit.y;
          upper.hp = 0;
          ctx.events.removedUnitIds.push(upper.uid);
        }
        c.severedState = null;
        c.upperBodyUid = null;
        emitSkillSpark(ctx, unit.x, unit.y + 1.8, unit.z, 0xff4560, 'build');
      } else {
        const sep = Math.hypot(upper.x - unit.x, upper.z - unit.z);
        if (sep > c.severedState.maxSep) {
          const rx = upper.x - unit.x;
          const rz = upper.z - unit.z;
          upper.x = unit.x + (rx / sep) * c.severedState.maxSep;
          upper.z = unit.z + (rz / sep) * c.severedState.maxSep;
        }
      }
    }

    // Frontier Miniature Coordination tick & Pulis shots / Tikbalang charge collisions
    if (c.isMiniature && c.frontierCoord.timer > 0) {
      const fc = c.frontierCoord;
      fc.timer = Math.max(0, fc.timer - dt);
      if (fc.mode === 'pulis' && fc.shotsLeft > 0 && fc.targetUid) {
        const tgt = byUid.get(fc.targetUid);
        if (!tgt || tgt.hp <= 0) {
          fc.timer = 0;
          fc.shotsLeft = 0;
        } else {
          fc.shotIntervalTimer -= dt;
          if (fc.shotIntervalTimer <= 0) {
            fc.shotsLeft--;
            unit.heading = Math.atan2(tgt.x - unit.x, tgt.z - unit.z);
            unit.animState = 'attack';
            const res = applyDamageToUnit(
              ctx,
              {
                attacker: unit,
                target: tgt,
                rawDamage: unit.attack * 0.25,
                isBasicAttack: false,
                isSkillDamage: true,
              },
              allUnitsByFaction
            );
            emitSkillProjectile(ctx, unit, tgt.x, tgt.y + 1.4, tgt.z, 0x3da8ff, 'bullet');
            if (res.hit) {
              const coord = effects.pulisCoordinations.find((p) => p.activationId === fc.activationId);
              if (coord) {
                coord.hitsReceived++;
                if (coord.hitsReceived === 2 && tgt.hp > 0) {
                  applyAtkSlow(tgt, allUnitsByFaction[tgt.faction], 'coordinated_suppression', 0.15, 2.0, ctx.state);
                }
              }
            }
          }
        }
      } else if (fc.mode === 'tikbalang' && fc.chargeRemainingDist > 0) {
        const step = Math.min(fc.chargeRemainingDist, fc.chargeSpeed * dt);
        const prevX = unit.x;
        const prevZ = unit.z;
        const nx = unit.x + fc.chargeDirX * step;
        const nz = unit.z + fc.chargeDirZ * step;
        if (isPathBlockedByObstacle(ctx.state, prevX, prevZ, nx, nz, 'movement')) {
          fc.chargeRemainingDist = 0;
          fc.timer = 0;
        } else {
          unit.x = nx;
          unit.z = nz;
          ctx.constrainPosition(unit, prevX, prevZ);
          unit.animState = 'walk';
          fc.chargeRemainingDist -= step;
          for (const e of unitEnemies) {
            if (e.hp <= 0 || fc.chargeHitUids.includes(e.uid)) continue;
            if (Math.hypot(e.x - unit.x, e.z - unit.z) <= 1.7) {
              fc.chargeHitUids.push(e.uid);
              applyDamageToUnit(
                ctx,
                {
                  attacker: unit,
                  target: e,
                  rawDamage: unit.attack * 0.35,
                  isBasicAttack: false,
                  isSkillDamage: true,
                },
                allUnitsByFaction
              );
              pushEntityAway(ctx, e, fc.chargeDirX, fc.chargeDirZ, 1.0);
            }
          }
        }
      }
      if (fc.timer <= 0) {
        c.frontierCoord = createEmptyFrontierCoord();
      }
    }

    // Engage Detection + 2-second Initial Delay + Automatic Skill Activation (NEVER auto-cast Mythicals)
    if (
      !c.isMiniature &&
      !c.isSeveredUpperBody &&
      !isNoncombatantMaker(unit) &&
      !c.isDuwendeGuard &&
      !isMythicHeroId(unit.unitId)
    ) {
      const engageEnterRange = 24;
      const engageKeepRange = 26;
      const threshold = c.inEngage ? engageKeepRange : engageEnterRange;
      const hasEnemyNear = unitEnemies.some(
        (e) => e.hp > 0 && Math.hypot(e.x - unit.x, e.z - unit.z) <= threshold
      );
      if (hasEnemyNear) {
        if (!c.inEngage) {
          c.inEngage = true;
          c.engageDelayRemaining = 2.0; // Mandatory 2s delay ONLY on new engage
        }
        if (c.engageDelayRemaining > 0) {
          c.engageDelayRemaining = Math.max(0, c.engageDelayRemaining - dt);
        }
        if (
          c.engageDelayRemaining <= 0 &&
          c.activeCooldown <= 0 &&
          c.castRemaining <= 0 &&
          !isUnitIncapacitated(unit) &&
          s.silenceTimer <= 0
        ) {
          tryActivateUnitSkill(ctx, unit, unitAllies, unitEnemies, allUnitsByFaction);
        }
      } else {
        c.inEngage = false;
        c.engageDelayRemaining = 0;
      }
    }
  }

  // 2. Step Battlefield Zones & Projectiles
  for (let i = effects.pulisCoordinations.length - 1; i >= 0; i--) {
    const pc = effects.pulisCoordinations[i];
    pc.timer -= dt;
    const tgt = byUid.get(pc.targetUid);
    if (pc.timer <= 0 || !tgt || tgt.hp <= 0) {
      effects.pulisCoordinations.splice(i, 1);
    }
  }

  for (let i = effects.smokeClouds.length - 1; i >= 0; i--) {
    effects.smokeClouds[i].timer -= dt;
    if (effects.smokeClouds[i].timer <= 0) {
      effects.smokeClouds.splice(i, 1);
    }
  }

  for (let i = effects.sundaloBarrages.length - 1; i >= 0; i--) {
    const b = effects.sundaloBarrages[i];
    b.impactTimer -= dt;
    while (b.impactsLeft > 0 && b.impactTimer <= 0) {
      b.impactsLeft--;
      b.impactTimer += 0.75; // 3 impacts at 0.0s, 0.75s, 1.5s
      const leader = byUid.get(b.leaderUid);
      const enemies = b.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - b.x, e.z - b.z) <= b.radius) {
          if (leader) {
            applyDamageToUnit(
              ctx,
              {
                attacker: leader,
                target: e,
                rawDamage: b.baseDamage,
                isBasicAttack: false,
                isSkillDamage: true,
                isAreaDamage: true,
              },
              allUnitsByFaction
            );
          }
          b.hitCounts[e.uid] = (b.hitCounts[e.uid] ?? 0) + 1;
          if (b.hitCounts[e.uid] === 2 && e.hp > 0) {
            applyMoveSlow(e, allUnitsByFaction[e.faction], 'tactical_barrage', 0.15, 2.0, ctx.state);
          }
        }
      }
      emitSkillSpark(ctx, b.x, ctx.getGroundY(b.x, b.z) + 1.4, b.z, 0xff9e3b, 'strike');
    }
    if (b.impactsLeft <= 0) {
      effects.sundaloBarrages.splice(i, 1);
    }
  }

  for (let i = effects.tidalWaves.length - 1; i >= 0; i--) {
    const w = effects.tidalWaves[i];
    const step = Math.min(w.maxLength - w.traveled, w.speed * dt);
    w.x += w.dirX * step;
    w.z += w.dirZ * step;
    w.traveled += step;
    const leader = byUid.get(w.leaderUid);
    const enemies = w.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;
    const halfW = w.width * 0.5;
    for (const e of enemies) {
      if (e.hp <= 0 || w.hitUids.includes(e.uid)) continue;
      const dist = Math.hypot(e.x - w.x, e.z - w.z);
      if (dist <= halfW) {
        w.hitUids.push(e.uid);
        if (leader) {
          applyDamageToUnit(
            ctx,
            {
              attacker: leader,
              target: e,
              rawDamage: w.damage,
              isBasicAttack: false,
              isSkillDamage: true,
              isAreaDamage: true,
            },
            allUnitsByFaction
          );
        }
        if (e.hp > 0) {
          applyMoveSlow(e, allUnitsByFaction[e.faction], 'tidal_surge', 0.25, 2.0, ctx.state);
          // Notify Siyokoy miniatures within 16 vox of hit enemy
          for (const m of ctx.state.miniatures) {
            if (
              m.hp > 0 &&
              m.combat.frontierCoord.mode === 'siyokoy' &&
              m.combat.frontierCoord.activationId === w.activationId &&
              !m.combat.frontierCoord.affectedEnemyUids.includes(e.uid)
            ) {
              m.combat.frontierCoord.affectedEnemyUids.push(e.uid);
            }
          }
        }
        emitSkillSpark(ctx, e.x, e.y + 1.5, e.z, 0x3fd6c6, 'strike');
      }
    }
    if (w.traveled >= w.maxLength) {
      effects.tidalWaves.splice(i, 1);
    }
  }

  for (let i = effects.flamingOrbs.length - 1; i >= 0; i--) {
    const orb = effects.flamingOrbs[i];
    const tgt = orb.targetUid ? byUid.get(orb.targetUid) : undefined;
    if (tgt && tgt.hp > 0) {
      orb.targetX = tgt.x;
      orb.targetZ = tgt.z;
    }
    const dx = orb.targetX - orb.x;
    const dz = orb.targetZ - orb.z;
    const dist = Math.hypot(dx, dz);
    const step = orb.speed * dt;
    if (dist <= Math.max(0.5, step)) {
      const source = byUid.get(orb.sourceUid);
      const enemies = orb.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - orb.targetX, e.z - orb.targetZ) <= orb.explosionRadius) {
          if (source) {
            applyDamageToUnit(
              ctx,
              {
                attacker: source,
                target: e,
                rawDamage: orb.impactDamage,
                isBasicAttack: false,
                isSkillDamage: true,
                isFireDamage: true,
                isAreaDamage: true,
              },
              allUnitsByFaction
            );
          }
          if (e.hp > 0) {
            const eAllies = allUnitsByFaction[e.faction];
            const burnDur = computeModifiedStatusDuration(3.0, e, eAllies, { isHardCc: false, state: ctx.state });
            e.combat.statuses.burnTimer = burnDur; // Refreshes without stacking
            e.combat.statuses.burnTicksLeft = Math.max(1, Math.min(3, Math.round(burnDur)));
            e.combat.statuses.burnTickTimer = 1.0;
            e.combat.statuses.burnDps = orb.burnDamagePerTick;
            e.combat.statuses.burnSourceFaction = orb.faction;
            e.combat.statuses.burnSlowActive = true; // Santelmo Ethereal Flame: -10% move speed while burning
            recordStatusApplied(e.combat.statuses, 'burn');
          }
        }
      }
      emitSkillSpark(ctx, orb.targetX, ctx.getGroundY(orb.targetX, orb.targetZ) + 1.5, orb.targetZ, 0xff5a1f, 'strike');
      effects.flamingOrbs.splice(i, 1);
    } else {
      orb.x += (dx / dist) * step;
      orb.z += (dz / dist) * step;
    }
  }

  for (let i = effects.drowningTraps.length - 1; i >= 0; i--) {
    const trap = effects.drowningTraps[i];
    trap.timer -= dt;
    const enemies = trap.faction === 'allies' ? allUnitsByFaction.systema : allUnitsByFaction.allies;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (isFlyingUnit(e) && !e.combat.vulnerableToGroundTraps) continue;
      const dx = trap.x - e.x;
      const dz = trap.z - e.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= trap.radius && !trap.pulledUids.includes(e.uid)) {
        trap.pulledUids.push(e.uid);
        if (dist > 0.25) {
          pushEntityAway(ctx, e, dx / dist, dz / dist, Math.min(2.0, dist));
        }
        applyMoveSlow(e, allUnitsByFaction[e.faction], 'drowning_trap', 0.3, trap.slowDuration, ctx.state);
        emitSkillSpark(ctx, e.x, e.y + 1.1, e.z, 0x3ad6ff, 'strike');
      }
    }
    if (trap.timer <= 0) {
      effects.drowningTraps.splice(i, 1);
    }
  }

  // 3. Step Island-Scoped Maker Building Passives
  stepMakerBuildingPassives(ctx, dt, allUnitsByFaction);
}

const FORGE_WEAPON_PROPERTIES: readonly ForgeWeaponProperty[] = ['piercing', 'cleaving', 'heavy'];
const VENDOR_CHARM_POOL: readonly VendorCharmId[] = [
  'warriors_charm',
  'guardians_charm',
  'travelers_charm',
  'hunters_charm',
];
export const DUWENDE_GUARD_MAX_ALIVE = 4;

function getEligibleIslandAllies<TUnit extends SkillBattleUnit>(
  allies: readonly TUnit[],
  faction: UnitFaction
): TUnit[] {
  return allies.filter(
    (u) =>
      u.faction === faction &&
      u.hp > 0 &&
      !isNoncombatantMaker(u) &&
      !u.combat.isMiniature &&
      !u.combat.isSeveredUpperBody
  );
}

function spawnGuardFromDen<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  slot: LaneBuildingSlot,
  aliveGuardCount: number,
  allUnitsByFaction?: { allies: TUnit[]; systema: TUnit[] },
  faction: UnitFaction = 'allies'
): TUnit | null {
  if (!ctx.createDuwendeGuard || slot.isDestroyed || aliveGuardCount >= DUWENDE_GUARD_MAX_ALIVE) {
    return null;
  }
  const offsetIdx = aliveGuardCount;
  const dirSign = faction === 'allies' ? 1 : -1;
  const spawnX = Number((slot.center.x + dirSign * (2.4 + (offsetIdx % 2) * 1.1)).toFixed(2));
  const spawnZ = Number((slot.center.z + (offsetIdx - 1.5) * 1.4).toFixed(2));
  const guard = ctx.createDuwendeGuard(slot, spawnX, spawnZ);
  ctx.state.units.push(guard);
  ctx.events.spawnedUnits.push(guard);
  if (allUnitsByFaction && !allUnitsByFaction[faction].includes(guard)) {
    allUnitsByFaction[faction].push(guard);
  }
  emitSkillSpark(ctx, guard.x, guard.y + 1.4, guard.z, 0x8ef5a8, 'build');
  return guard;
}

function spawnDenGuardsForLanes<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  lanes: readonly BattleLane[],
  faction: UnitFaction,
  allUnitsByFaction?: { allies: TUnit[]; systema: TUnit[] }
): void {
  let aliveGuards = ctx.state.units.filter(
    (u) => u.faction === faction && u.hp > 0 && u.combat.isDuwendeGuard
  ).length;
  for (let l = 0; l < lanes.length; l++) {
    const slots = lanes[l].buildingSlots;
    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const slot = slots[sIdx];
      if (slot.status !== 'occupied' || slot.isDestroyed || slot.buildingKind !== 'underground_den') {
        continue;
      }
      const rt = slot.passiveRuntime ?? (slot.passiveRuntime = createEmptyBuildingPassiveRuntime());
      if (!rt.denStartSpawnDone) {
        rt.denStartSpawnDone = true;
        const g = spawnGuardFromDen(ctx, slot, aliveGuards, allUnitsByFaction, faction);
        if (g) aliveGuards++;
      }
    }
  }
}

export function spawnDenStartGuardsIfNeeded<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  allUnitsByFaction?: { allies: TUnit[]; systema: TUnit[] }
): void {
  if (!ctx.createDuwendeGuard) return;
  if (ctx.state.lanes) {
    spawnDenGuardsForLanes(ctx, ctx.state.lanes, 'allies', allUnitsByFaction);
  }
  if (ctx.state.eastLanes) {
    spawnDenGuardsForLanes(ctx, ctx.state.eastLanes, 'systema', allUnitsByFaction);
  }
}

function stepMakerBuildingPassivesForFaction<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  dt: number,
  lanes: readonly BattleLane[],
  faction: UnitFaction,
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): void {
  const factionUnits = allUnitsByFaction[faction];
  const eligibleBase = getEligibleIslandAllies(factionUnits, faction);

  for (let l = 0; l < lanes.length; l++) {
    const slots = lanes[l].buildingSlots;
    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const slot = slots[sIdx];
      if (slot.status !== 'occupied' || !slot.buildingKind) continue;
      const rt = slot.passiveRuntime ?? (slot.passiveRuntime = createEmptyBuildingPassiveRuntime());

      switch (slot.buildingKind) {
        case 'farmhouse': {
          // 1 Food / 10s (max 4 Food), 2 Food -> 1 Meal (max 2 stored Meals)
          while (rt.resourceCount >= 2 && rt.storedCount < 2) {
            rt.resourceCount -= 2;
            rt.storedCount++;
          }
          if (!slot.isDestroyed && (rt.resourceCount < 4 || rt.storedCount < 2)) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 10 && (rt.resourceCount < 4 || rt.storedCount < 2)) {
              rt.prodTimer -= 10;
              if (rt.resourceCount < 4) rt.resourceCount++;
              while (rt.resourceCount >= 2 && rt.storedCount < 2) {
                rt.resourceCount -= 2;
                rt.storedCount++;
              }
            }
          }
          while (rt.storedCount > 0) {
            const candidates = eligibleBase
              .filter((u) => u.combat.statuses.farmMealTimer <= 0)
              .sort((a, b) => b.attack - a.attack);
            const target = candidates[0];
            if (!target) break;
            target.combat.statuses.farmMealTimer = 8.0;
            rt.storedCount--;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0xf2c94c, 'build');
          }
          break;
        }

        case 'forge': {
          // 1 random Weapon / 20s (max 2 stored Weapons), highest ATK Frontier without a weapon
          if (!slot.isDestroyed && rt.storedForgeWeapons.length < 2) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 20 && rt.storedForgeWeapons.length < 2) {
              rt.prodTimer -= 20;
              const raw = ctx.rng();
              const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
              const prop = FORGE_WEAPON_PROPERTIES[Math.floor(safe * FORGE_WEAPON_PROPERTIES.length)];
              rt.storedForgeWeapons.push(prop);
            }
          }
          while (rt.storedForgeWeapons.length > 0) {
            const frontiers = eligibleBase
              .filter((u) => u.unitClass === 'frontiers' && u.combat.forgeWeapon === null)
              .sort((a, b) => b.attack - a.attack);
            const target = frontiers[0];
            if (!target) break;
            target.combat.forgeWeapon = rt.storedForgeWeapons.shift()!;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0xff9f43, 'build');
          }
          break;
        }

        case 'fishing_dock': {
          // 1 Fish / 12s (max 4 Fish), 2 Fish -> 1 Seafood Feast
          while (rt.resourceCount >= 2 && rt.storedCount < 2) {
            rt.resourceCount -= 2;
            rt.storedCount++;
          }
          if (!slot.isDestroyed && (rt.resourceCount < 4 || rt.storedCount < 2)) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 12 && (rt.resourceCount < 4 || rt.storedCount < 2)) {
              rt.prodTimer -= 12;
              if (rt.resourceCount < 4) rt.resourceCount++;
              while (rt.resourceCount >= 2 && rt.storedCount < 2) {
                rt.resourceCount -= 2;
                rt.storedCount++;
              }
            }
          }
          while (rt.storedCount > 0) {
            const injured = eligibleBase
              .filter((u) => u.hp < u.maxHp && u.combat.statuses.seafoodFeastTimer <= 0)
              .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
            const target = injured[0];
            if (!target) break;
            target.combat.statuses.seafoodFeastTimer = 3.0;
            target.combat.statuses.seafoodFeastTicksLeft = 3;
            target.combat.statuses.seafoodFeastTickTimer = 1.0;
            rt.storedCount--;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x45e0a8, 'heal');
          }
          break;
        }

        case 'sari_sari_store': {
          // 1 Supply / 15s (max 3 Supplies); triggers when eligible ally < 40% HP (20s unit ICD)
          if (!slot.isDestroyed && rt.storedCount < 3) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 15 && rt.storedCount < 3) {
              rt.prodTimer -= 15;
              rt.storedCount++;
            }
          }
          while (rt.storedCount > 0) {
            const critical = eligibleBase
              .filter((u) => u.hp < u.maxHp * 0.4 && u.combat.sariSariIcd <= 0)
              .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
            const target = critical[0];
            if (!target) break;
            applyHealingToUnit(ctx, faction, target, target.maxHp * 0.15, factionUnits);
            target.combat.sariSariIcd = 20.0;
            rt.storedCount--;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x52e59f, 'heal');
          }
          break;
        }

        case 'vendor_stall': {
          // 1 random Special Item / 20s (max 2 stored Items), 6s duration, 1 active item per unit
          if (!slot.isDestroyed && rt.storedVendorItems.length < 2) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 20 && rt.storedVendorItems.length < 2) {
              rt.prodTimer -= 20;
              const raw = ctx.rng();
              const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
              const charm = VENDOR_CHARM_POOL[Math.floor(safe * VENDOR_CHARM_POOL.length)];
              rt.storedVendorItems.push(charm);
            }
          }
          while (rt.storedVendorItems.length > 0) {
            const avail = eligibleBase.filter((u) => u.combat.statuses.vendorCharmTimer <= 0);
            if (avail.length === 0) break;
            const charm = rt.storedVendorItems[0];
            avail.sort((a, b) => {
              if (charm === 'warriors_charm') return b.attack - a.attack;
              if (charm === 'guardians_charm') return a.hp / a.maxHp - b.hp / b.maxHp;
              if (charm === 'travelers_charm') return a.speed - b.speed;
              return b.cadenceSec - a.cadenceSec; // Lowest ATK Speed = longest cadenceSec
            });
            const target = avail[0];
            if (!target) break;
            target.combat.statuses.vendorCharm = charm;
            target.combat.statuses.vendorCharmTimer = 6.0;
            rt.storedVendorItems.shift();
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0xe8a848, 'build');
          }
          break;
        }

        case 'lumber_mill': {
          // 1 Timber / 12s (max 6 Timber), 3 Timber -> 1 Wooden Reinforcement (max 2 stored)
          while (rt.resourceCount >= 3 && rt.storedCount < 2) {
            rt.resourceCount -= 3;
            rt.storedCount++;
          }
          if (!slot.isDestroyed && (rt.resourceCount < 6 || rt.storedCount < 2)) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 12 && (rt.resourceCount < 6 || rt.storedCount < 2)) {
              rt.prodTimer -= 12;
              if (rt.resourceCount < 6) rt.resourceCount++;
              while (rt.resourceCount >= 3 && rt.storedCount < 2) {
                rt.resourceCount -= 3;
                rt.storedCount++;
              }
            }
          }
          while (rt.storedCount > 0) {
            const candidates = eligibleBase
              .filter((u) => !u.combat.lumberReinforced)
              .sort((a, b) => b.maxHp - a.maxHp);
            const target = candidates[0];
            if (!target) break;
            const hpBonus = Number((target.maxHp * 0.15).toFixed(2));
            target.combat.lumberReinforced = true;
            target.combat.lumberMaxHpBonus = hpBonus;
            target.maxHp = Number((target.maxHp + hpBonus).toFixed(2));
            target.hp = Number((target.hp + hpBonus).toFixed(2));
            rt.storedCount--;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0xd4a359, 'build');
          }
          break;
        }

        case 'underground_den': {
          if (slot.isDestroyed) break;
          let aliveGuards = ctx.state.units.filter(
            (u) => u.faction === faction && u.hp > 0 && u.combat.isDuwendeGuard
          ).length;
          if (!rt.denStartSpawnDone) {
            rt.denStartSpawnDone = true;
            if (spawnGuardFromDen(ctx, slot, aliveGuards, allUnitsByFaction, faction)) {
              aliveGuards++;
            }
          }
          if (aliveGuards < DUWENDE_GUARD_MAX_ALIVE) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 15 && aliveGuards < DUWENDE_GUARD_MAX_ALIVE) {
              rt.prodTimer -= 15;
              if (spawnGuardFromDen(ctx, slot, aliveGuards, allUnitsByFaction, faction)) {
                aliveGuards++;
              }
            }
          }
          break;
        }

        case 'punso_shrine': {
          // Every 20s cleanse 1 oldest removable negative status effect (excluding Stun & Sleep)
          if (slot.isDestroyed) break;
          rt.prodTimer += dt;
          if (rt.prodTimer >= 20) {
            rt.prodTimer -= 20;
            for (let idx = 0; idx < eligibleBase.length; idx++) {
              const target = eligibleBase[idx];
              if (removeOldestCleanableNegativeStatus(target)) {
                emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x9df5cf, 'heal');
              }
            }
          }
          break;
        }

        case 'mining_camp': {
          // 1 Ore / 12s (max 6 Ore), 3 Ore -> 1 Alloy (max 2 stored), highest Max HP Frontier (tie lowest HP%)
          while (rt.resourceCount >= 3 && rt.storedCount < 2) {
            rt.resourceCount -= 3;
            rt.storedCount++;
          }
          if (!slot.isDestroyed && (rt.resourceCount < 6 || rt.storedCount < 2)) {
            rt.prodTimer += dt;
            while (rt.prodTimer >= 12 && (rt.resourceCount < 6 || rt.storedCount < 2)) {
              rt.prodTimer -= 12;
              if (rt.resourceCount < 6) rt.resourceCount++;
              while (rt.resourceCount >= 3 && rt.storedCount < 2) {
                rt.resourceCount -= 3;
                rt.storedCount++;
              }
            }
          }
          while (rt.storedCount > 0) {
            const frontiers = eligibleBase
              .filter((u) => u.unitClass === 'frontiers' && !u.combat.alloyReinforced)
              .sort((a, b) => {
                if (Math.abs(b.maxHp - a.maxHp) > 1e-4) return b.maxHp - a.maxHp;
                return a.hp / a.maxHp - b.hp / b.maxHp;
              });
            const target = frontiers[0];
            if (!target) break;
            target.combat.alloyReinforced = true;
            rt.storedCount--;
            emitSkillSpark(ctx, target.x, target.y + 1.8, target.z, 0x8ad6ff, 'build');
          }
          break;
        }

        case 'watchtower':
        default:
          break;
      }
    }
  }
}

export function stepMakerBuildingPassives<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  dt: number,
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): void {
  if (ctx.state.lanes) {
    stepMakerBuildingPassivesForFaction(ctx, dt, ctx.state.lanes, 'allies', allUnitsByFaction);
  }
  if (ctx.state.eastLanes) {
    stepMakerBuildingPassivesForFaction(ctx, dt, ctx.state.eastLanes, 'systema', allUnitsByFaction);
  }
}

/**
 * Computes miniature coordination movement & targeting overrides for a unit step.
 */
export function selectTargetWithSkillPriorities<TUnit extends SkillBattleUnit>(
  ctx: SkillBattleContext<TUnit>,
  unit: TUnit,
  enemies: readonly TUnit[],
  allUnitsByFaction: { allies: TUnit[]; systema: TUnit[] }
): { target: TUnit | null; moveOverride: { x: number; z: number } | null } {
  const c = unit.combat;
  const byUid = new Map<string, TUnit>(
    [...allUnitsByFaction.allies, ...allUnitsByFaction.systema].map((u) => [u.uid, u])
  );

  // Filter valid targets: alive, non-Maker, not Enchanted Veil untargetable, not concealed Sigbin unless detected
  const isTargetable = (e: TUnit): boolean => {
    if (e.hp <= 0 || isNoncombatantMaker(e)) return false;
    if (e.combat.statuses.veilTimer > 0) return false;
    if (e.unitId === 'sigbin' && !e.combat.isMiniature) {
      // Allow attacking Sigbin if already within attackRange or detected by enemy faction
      const d = Math.hypot(e.x - unit.x, e.z - unit.z);
      if (d > unit.attackRange + 0.5 && !isUnitDetectedByEnemyFaction(ctx.state, e, allUnitsByFaction[unit.faction])) {
        return false;
      }
    }
    return true;
  };

  // Mayari Light of the Full Moon Target Lock override
  if (c.statuses.targetLockTimer > 0 && c.statuses.lockedTargetUid) {
    const locked = byUid.get(c.statuses.lockedTargetUid);
    if (locked && isTargetable(locked)) {
      return { target: locked, moveOverride: null };
    }
  }

  // Taunt override (Tanod Hold the Line)
  if (c.statuses.tauntTimer > 0 && c.statuses.tauntTargetUid) {
    const taunter = byUid.get(c.statuses.tauntTargetUid);
    if (taunter && isTargetable(taunter)) {
      return { target: taunter, moveOverride: null };
    }
  }

  // Severed Manananggal upper body: closest enemy within 12 vox of lower body (or detection)
  if (c.isSeveredUpperBody && c.lowerBodyUid) {
    const lower = byUid.get(c.lowerBodyUid);
    if (!lower || lower.hp <= 0) {
      return { target: null, moveOverride: null };
    }
    let best: TUnit | null = null;
    let bestD = Infinity;
    for (const e of enemies) {
      if (!isTargetable(e)) continue;
      if (Math.hypot(e.x - lower.x, e.z - lower.z) > 13.5) continue;
      const d = Math.hypot(e.x - unit.x, e.z - unit.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return { target: best, moveOverride: best ? null : { x: lower.x, z: lower.z } };
  }

  // Frontier miniature temporary skill coordination
  if (c.isMiniature && c.frontierCoord.timer > 0) {
    const fc = c.frontierCoord;
    if (fc.mode === 'pulis' && fc.targetUid) {
      const marked = byUid.get(fc.targetUid);
      if (marked && isTargetable(marked)) {
        return { target: marked, moveOverride: null };
      }
      fc.timer = 0;
    } else if (fc.mode === 'sundalo') {
      let best: TUnit | null = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (!isTargetable(e)) continue;
        if (Math.hypot(e.x - fc.areaX, e.z - fc.areaZ) <= fc.areaRadius + 0.5) {
          const d = Math.hypot(e.x - unit.x, e.z - unit.z);
          if (d < bestD) { bestD = d; best = e; }
        }
      }
      if (best) return { target: best, moveOverride: null };
    } else if (fc.mode === 'arnisador' && fc.targetUid) {
      const tgt = byUid.get(fc.targetUid);
      if (tgt && isTargetable(tgt)) {
        return { target: tgt, moveOverride: null };
      }
      fc.timer = 0;
    } else if (fc.mode === 'bumbero' || fc.mode === 'siyokoy') {
      let best: TUnit | null = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (!isTargetable(e) || !fc.affectedEnemyUids.includes(e.uid)) continue;
        const d = Math.hypot(e.x - unit.x, e.z - unit.z);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) return { target: best, moveOverride: null };
    } else if (fc.mode === 'tanod' && c.leaderUid) {
      const leader = byUid.get(c.leaderUid);
      if (leader && leader.hp > 0) {
        // Attack closest enemy in attack range while moving to form defensive perimeter around Tanod
        let inAtkRange: TUnit | null = null;
        let bestD = unit.attackRange;
        for (const e of enemies) {
          if (!isTargetable(e)) continue;
          const d = Math.hypot(e.x - unit.x, e.z - unit.z);
          if (d <= bestD) { bestD = d; inAtkRange = e; }
        }
        return {
          target: inAtkRange,
          moveOverride: inAtkRange ? null : { x: leader.x + fc.areaX, z: leader.z + fc.areaZ },
        };
      }
    } else if (fc.mode === 'kapre') {
      let best: TUnit | null = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (!isTargetable(e)) continue;
        if (Math.hypot(e.x - fc.areaX, e.z - fc.areaZ) <= fc.areaRadius) {
          const d = Math.hypot(e.x - unit.x, e.z - unit.z);
          if (d < bestD) { bestD = d; best = e; }
        }
      }
      if (best) return { target: best, moveOverride: null };
    } else if (fc.mode === 'bungisngis') {
      let best: TUnit | null = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (!isTargetable(e) || e.combat.statuses.stunTimer <= 0) continue;
        const d = Math.hypot(e.x - unit.x, e.z - unit.z);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) return { target: best, moveOverride: null };
    }
  }

  // Default closest valid enemy
  let closestEnemy: TUnit | null = null;
  let closestDistSq = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const other = enemies[i];
    if (!isTargetable(other)) continue;
    const dxE = other.x - unit.x;
    const dzE = other.z - unit.z;
    const distSq = dxE * dxE + dzE * dzE;
    if (!c.isMiniature && other.laneIndex !== unit.laneIndex && distSq > 42.25) continue;
    if (distSq < closestDistSq) {
      closestDistSq = distSq;
      closestEnemy = other;
    }
  }

  return { target: closestEnemy, moveOverride: null };
}
