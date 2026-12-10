import {
  KEEP_MAX_HP,
  MAX_PEARLS,
  PLAYER_PREP_DURATION_SEC,
  ROUND_CARD_BOX_GRANT,
  createUnitEntity,
  enterBattlePhase,
  equipItemOnUnit,
  getBattleLaneGroundY,
  getTotalBuiltSlotCount,
  getTurnPearlGrant,
  grantRoundCardsToBox,
  recomputeUnitStatsWithEquipment,
  replenishPhygitalHand,
  resetUnitToStartingPosition,
  spawnFrontierMiniaturesForLeader,
  syncLeaderMiniaturesAnchor,
  type LaneBattleState,
  type LaneBattleStepEvents,
  type LaneUnitEntity,
} from './laneBattle';
import { completeBuildingInSlot } from './lanes';
import {
  computeBuffModifiers,
  type RoguelikeBuffId,
} from './roguelikeBuffs';
import {
  createEmptyBattlefieldEffects,
  createInitialUnitCombatState,
  isNoncombatantMaker,
} from './skills';
import type { UnitFaction, UnitId } from './units';
import { getPlayableUnitMeta } from './mythicHeroes';
import type {
  MultiplayerBattleFrame,
  MultiplayerPrepPayload,
  MultiplayerRole,
  RemoteBuildingSnapshot,
  SyncedBattleUnitState,
  SyncedBuildingState,
} from './multiplayerTypes';

export interface ServerUnitTargetPose {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface ServerFrameApplyResult {
  roundCardsGranted: number;
  removedUnitIds: string[];
  completedBuildings: SyncedBuildingState[];
  transitionedToPrep: boolean;
}

const HEALER_SUPPORT_UNITS = new Set<UnitId>(['doktor', 'albularyo', 'pari', 'diwata']);

/**
 * Serializes local allied non-miniature combat units, formation, island, buffs, and buildings for multiplayer sync.
 */
export function serializeLocalPlayerPrep(
  state: LaneBattleState,
  localUid: string
): MultiplayerPrepPayload {
  const units = [];
  for (const unit of state.units) {
    if (
      unit.faction !== 'allies' ||
      unit.hp <= 0 ||
      unit.combat.isMiniature ||
      unit.combat.isDuwendeGuard ||
      unit.combat.isSeveredUpperBody
    ) {
      continue;
    }
    units.push({
      uid: unit.uid,
      unitId: unit.unitId,
      laneIndex: unit.laneIndex,
      offsetFromCenterX: Math.abs(unit.startX),
      z: unit.startZ,
      equippedItemId: unit.equippedItemId,
      hp: unit.hp,
      maxHp: unit.maxHp,
    });
  }

  const activeBuffs: RoguelikeBuffId[] = [];
  for (const [buffId, count] of Object.entries(state.activeBuffs) as Array<
    [RoguelikeBuffId, number | undefined]
  >) {
    if (typeof count === 'number' && count > 0) {
      const stacks = Math.min(8, Math.floor(count));
      for (let i = 0; i < stacks; i++) {
        activeBuffs.push(buffId);
      }
    }
  }

  const buildings: RemoteBuildingSnapshot[] = [];
  for (const lane of state.lanes) {
    for (const slot of lane.buildingSlots) {
      if (slot.status === 'occupied' && !slot.isDestroyed && slot.buildingKind) {
        buildings.push({
          laneIndex: lane.laneIndex as RemoteBuildingSnapshot['laneIndex'],
          slotId: slot.id,
          buildingId: slot.buildingKind as RemoteBuildingSnapshot['buildingId'],
        });
      }
    }
  }

  return {
    round: state.round,
    senderUid: localUid,
    formation: state.activeFormation,
    activeWestIsland: state.activeWestIsland,
    units,
    activeBuffs,
    buildings,
    westKeepMaxHp: state.westKeepMaxHp,
  };
}

export function applyBuffIdsToFaction(
  state: LaneBattleState,
  faction: UnitFaction,
  buffIds: readonly RoguelikeBuffId[] | undefined
): void {
  const counts: Partial<Record<RoguelikeBuffId, number>> = {};
  if (Array.isArray(buffIds)) {
    for (const id of buffIds as readonly RoguelikeBuffId[]) {
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }
  const mods = computeBuffModifiers(counts);
  const aegisStacks = Math.max(0, counts.temple_aegis ?? 0);
  const nextMaxKeep = KEEP_MAX_HP + aegisStacks * 120;

  if (faction === 'allies') {
    state.activeBuffs = counts;
    state.buffModifiers = mods;
    state.westKeepMaxHp = nextMaxKeep;
    state.westKeepHp = Math.min(state.westKeepMaxHp, Math.max(state.westKeepHp, nextMaxKeep));
  } else {
    state.enemyActiveBuffs = counts;
    state.enemyBuffModifiers = mods;
    state.eastKeepMaxHp = nextMaxKeep;
    state.eastKeepHp = Math.min(state.eastKeepMaxHp, Math.max(state.eastKeepHp, nextMaxKeep));
  }
}

function applyBuildingsToLanes(
  lanes: LaneBattleState['lanes'] | undefined,
  buildings: readonly RemoteBuildingSnapshot[] | undefined
): void {
  if (!lanes || !Array.isArray(buildings)) return;
  for (const b of buildings) {
    const lane = lanes[b.laneIndex] ?? lanes[0];
    const slot = lane?.buildingSlots[0];
    if (slot && slot.status !== 'occupied') {
      completeBuildingInSlot(slot, `${b.buildingId}-${slot.id}`, b.buildingId);
    }
  }
}

/**
 * Reconciles a player's submitted prep army onto the canonical LaneBattleState.
 * Host maps onto 'allies' (West, x < 0); Guest maps onto 'systema' (East, x > 0).
 */
export function applyFactionPrepToState(
  state: LaneBattleState,
  faction: UnitFaction,
  payload: MultiplayerPrepPayload | undefined,
  clientUidByServerUid: Map<string, string>
): LaneUnitEntity[] {
  const isAllies = faction === 'allies';
  const prevMainSurvivors = new Map<string, LaneUnitEntity>();
  const prevMiniSurvivorsByLeader = new Map<string, LaneUnitEntity[]>();
  const keptDuwendeGuards: LaneUnitEntity[] = [];

  for (const u of state.units) {
    if (u.faction !== faction || u.hp <= 0) continue;
    if (u.combat.isDuwendeGuard) {
      keptDuwendeGuards.push(u);
      continue;
    }
    if (!u.combat.isMiniature && !u.combat.isSeveredUpperBody) {
      const sourceUid = clientUidByServerUid.get(u.uid) ?? u.uid;
      prevMainSurvivors.set(sourceUid, u);
    }
  }
  for (const m of state.miniatures) {
    if (m.faction !== faction || m.hp <= 0 || m.combat.isSeveredUpperBody) continue;
    if (m.combat.leaderUid) {
      const list = prevMiniSurvivorsByLeader.get(m.combat.leaderUid) ?? [];
      list.push(m);
      prevMiniSurvivorsByLeader.set(m.combat.leaderUid, list);
    }
  }

  // Strip previous entities for this faction (we'll re-add reconciled survivors + new deployments)
  state.units = state.units.filter((u) => u.faction !== faction);
  state.miniatures = state.miniatures.filter((m) => m.faction !== faction);
  for (const g of keptDuwendeGuards) {
    resetUnitToStartingPosition(g);
    state.units.push(g);
  }

  if (!payload) return [];

  if (payload.activeWestIsland !== undefined) {
    if (isAllies) {
      state.activeWestIsland = payload.activeWestIsland;
    } else {
      state.activeEastIsland = payload.activeWestIsland;
    }
  }

  applyBuffIdsToFaction(state, faction, payload.activeBuffs);
  const factionLanes = isAllies ? state.lanes : state.eastLanes;
  applyBuildingsToLanes(factionLanes, payload.buildings);

  const mods = isAllies ? state.buffModifiers : state.enemyBuffModifiers;
  const spawned: LaneUnitEntity[] = [];

  for (const remote of payload.units) {
    const absX = Math.max(20, Math.min(72, remote.offsetFromCenterX || 44));
    const x = isAllies ? -absX : absX;
    const z = Math.max(-24, Math.min(24, Number.isFinite(remote.z) ? remote.z : 0));
    const heading = isAllies ? Math.PI / 2 : -Math.PI / 2;

    const survivor = prevMainSurvivors.get(remote.uid);
    if (survivor && survivor.unitId === remote.unitId) {
      resetUnitToStartingPosition(survivor);
      survivor.laneIndex = remote.laneIndex;
      survivor.startLaneIndex = remote.laneIndex;
      survivor.startX = x;
      survivor.startZ = z;
      survivor.startY = getBattleLaneGroundY(x, z);
      survivor.x = survivor.startX;
      survivor.y = survivor.startY;
      survivor.z = survivor.startZ;
      survivor.heading = heading;
      survivor.startHeading = heading;
      survivor.animState = 'walk';
      if (remote.equippedItemId && survivor.equippedItemId !== remote.equippedItemId) {
        equipItemOnUnit(state, remote.equippedItemId, survivor);
      } else {
        recomputeUnitStatsWithEquipment(survivor, mods, false);
      }
      if (survivor.targetBuildingSlotId) {
        const lane = factionLanes?.[survivor.laneIndex] ?? factionLanes?.[0];
        const slot = lane?.buildingSlots.find((s) => s.id === survivor.targetBuildingSlotId);
        if (!slot || slot.status === 'occupied') {
          survivor.targetBuildingSlotId = null;
          survivor.pendingBuildingId = null;
          survivor.isBuilding = false;
        }
      }
      state.units.push(survivor);
      const minis = prevMiniSurvivorsByLeader.get(survivor.uid) ?? [];
      for (const m of minis) {
        resetUnitToStartingPosition(m);
        recomputeUnitStatsWithEquipment(m, mods, false);
        state.miniatures.push(m);
      }
      syncLeaderMiniaturesAnchor(state, survivor);
      continue;
    }

    const entity = createUnitEntity(state, remote.unitId, faction, remote.laneIndex, x, z);
    clientUidByServerUid.set(entity.uid, remote.uid);
    if (remote.equippedItemId) {
      equipItemOnUnit(state, remote.equippedItemId, entity);
    }
    state.units.push(entity);
    spawned.push(entity);
    const minis = spawnFrontierMiniaturesForLeader(state, entity);
    spawned.push(...minis);
  }

  return spawned;
}

/**
 * Applies remote opponent's mirrored army onto East Island ('systema' opposing faction)
 * idempotently and starts the synchronized battle clash phase.
 */
export function applyOpponentMultiplayerPrepAndStartBattle(
  state: LaneBattleState,
  opponentPayload: MultiplayerPrepPayload | undefined,
  firstAttackerUid: string,
  localUid: string,
  rng: () => number = Math.random,
  clientUidByServerUid: Map<string, string> = new Map()
): LaneUnitEntity[] {
  const spawned = applyFactionPrepToState(state, 'systema', opponentPayload, clientUidByServerUid);

  const winnerFaction = firstAttackerUid === localUid ? 'allies' : 'systema';
  if (state.firstAttacker === null) {
    state.firstAttacker = winnerFaction;
  }
  state.activeAttacker = winnerFaction;
  state.nextPrepSide = 'allies';

  const startGuards = enterBattlePhase(state, rng);
  if (startGuards.length > 0) {
    spawned.push(...startGuards);
  }
  return spawned;
}

function toSyncedUnit(
  u: LaneUnitEntity,
  mirrorForGuest: boolean,
  clientUidByServerUid: Map<string, string>
): SyncedBattleUnitState {
  const faction: UnitFaction = mirrorForGuest
    ? u.faction === 'allies'
      ? 'systema'
      : 'allies'
    : u.faction;
  return {
    uid: u.uid,
    sourceClientUid: clientUidByServerUid.get(u.uid),
    unitId: u.unitId,
    faction,
    unitClass: u.unitClass,
    laneIndex: u.laneIndex,
    x: mirrorForGuest ? -u.x : u.x,
    y: u.y,
    z: u.z,
    heading: mirrorForGuest ? -u.heading : u.heading,
    startX: mirrorForGuest ? -u.startX : u.startX,
    startZ: u.startZ,
    hp: u.hp,
    maxHp: u.maxHp,
    shieldHp: u.combat.statuses.shieldHp,
    animState: u.animState,
    defeatTimer: u.defeatTimer,
    equippedItemId: u.equippedItemId,
    renderScale: u.combat.renderScale,
    isMiniature: u.combat.isMiniature,
    isSeveredUpperBody: u.combat.isSeveredUpperBody,
    isDuwendeGuard: u.combat.isDuwendeGuard,
    activeCooldown: Number(u.combat.activeCooldown.toFixed(2)),
    eclipseCounters: u.combat.eclipseCounters,
    eclipseShieldStacks: u.combat.statuses.eclipseShieldStacks,
    heatStage: u.combat.heatStage,
    solarCharges: u.combat.solarCharges,
    harvestCharges: u.combat.harvestCharges,
    fortuneCharges: u.combat.fortuneCharges,
  };
}

function collectSyncedBuildings(
  state: LaneBattleState,
  mirrorForGuest: boolean
): SyncedBuildingState[] {
  const list: SyncedBuildingState[] = [];
  const pushLanes = (lanes: LaneBattleState['lanes'] | undefined, rawFaction: UnitFaction) => {
    if (!lanes) return;
    const faction: UnitFaction = mirrorForGuest
      ? rawFaction === 'allies'
        ? 'systema'
        : 'allies'
      : rawFaction;
    for (const lane of lanes) {
      for (const slot of lane.buildingSlots) {
        if (slot.status === 'occupied' && slot.buildingKind) {
          list.push({
            slotId: slot.id,
            laneIndex: lane.laneIndex as SyncedBuildingState['laneIndex'],
            faction,
            buildingId: slot.buildingKind as SyncedBuildingState['buildingId'],
            isDestroyed: Boolean(slot.isDestroyed),
          });
        }
      }
    }
  };
  pushLanes(state.lanes, 'allies');
  pushLanes(state.eastLanes, 'systema');
  return list;
}

/**
 * Serializes the authoritative server LaneBattleState for a specific recipient ('host' or 'guest'),
 * automatically mirroring X coordinates, factions, HP pips, and outcomes for the guest.
 */
export function buildPerspectiveBattleFrame(
  state: LaneBattleState,
  roomId: string,
  seq: number,
  recipientRole: MultiplayerRole,
  stepEvents: Pick<LaneBattleStepEvents, 'sparks' | 'projectiles' | 'completedBuildings'>,
  clientUidByServerUid: Map<string, string>
): MultiplayerBattleFrame {
  const mirror = recipientRole === 'guest';
  const flipFaction = (f: UnitFaction | null): UnitFaction | null => {
    if (!f) return null;
    if (!mirror) return f;
    return f === 'allies' ? 'systema' : 'allies';
  };
  const outcome: MultiplayerBattleFrame['outcome'] = !mirror
    ? state.outcome
    : state.outcome === 'victory'
      ? 'defeat'
      : state.outcome === 'defeat'
        ? 'victory'
        : 'ongoing';

  const units: SyncedBattleUnitState[] = [];
  for (const u of state.units) {
    units.push(toSyncedUnit(u, mirror, clientUidByServerUid));
  }
  for (const m of state.miniatures) {
    units.push(toSyncedUnit(m, mirror, clientUidByServerUid));
  }

  const sparks = stepEvents.sparks.map((sp) => ({
    ...sp,
    x: mirror ? -sp.x : sp.x,
  }));
  const projectiles = stepEvents.projectiles.map((p) => ({
    ...p,
    fromX: mirror ? -p.fromX : p.fromX,
    toX: mirror ? -p.toX : p.toX,
  }));
  const completedBuildings: SyncedBuildingState[] = stepEvents.completedBuildings.map((b) => {
    const rawFaction: UnitFaction = b.slotId.startsWith('east-') ? 'systema' : 'allies';
    const faction: UnitFaction = mirror
      ? rawFaction === 'allies'
        ? 'systema'
        : 'allies'
      : rawFaction;
    return {
      slotId: b.slotId,
      laneIndex: b.laneIndex,
      faction,
      buildingId: b.buildingId,
      isDestroyed: false,
    };
  });

  return {
    roomId,
    round: state.round,
    seq,
    phase: state.phase,
    outcome,
    playerHp: mirror ? state.enemyHp : state.playerHp,
    enemyHp: mirror ? state.playerHp : state.enemyHp,
    westKeepHp: mirror ? state.eastKeepHp : state.westKeepHp,
    westKeepMaxHp: mirror ? state.eastKeepMaxHp : state.westKeepMaxHp,
    eastKeepHp: mirror ? state.westKeepHp : state.eastKeepHp,
    eastKeepMaxHp: mirror ? state.westKeepMaxHp : state.eastKeepMaxHp,
    firstAttackerFaction: flipFaction(state.firstAttacker),
    activeAttackerFaction: flipFaction(state.activeAttacker),
    battleRoundElapsed: state.battleRoundElapsed,
    units,
    buildings: collectSyncedBuildings(state, mirror),
    completedBuildings,
    sparks,
    projectiles,
  };
}

function createPlaceholderClientEntity(
  snap: SyncedBattleUnitState
): LaneUnitEntity {
  const meta = getPlayableUnitMeta(snap.unitId);
  const combat = createInitialUnitCombatState(10, {
    isMiniature: snap.isMiniature,
    renderScale: snap.renderScale,
    isSeveredUpperBody: snap.isSeveredUpperBody,
    isDuwendeGuard: snap.isDuwendeGuard,
  });
  combat.activeCooldown = snap.activeCooldown;
  combat.eclipseCounters = snap.eclipseCounters;
  combat.statuses.eclipseShieldStacks = snap.eclipseShieldStacks;
  combat.statuses.shieldHp = snap.shieldHp;
  combat.heatStage = snap.heatStage;
  combat.solarCharges = snap.solarCharges;
  combat.harvestCharges = snap.harvestCharges;
  combat.fortuneCharges = snap.fortuneCharges;

  return {
    uid: snap.uid,
    unitId: snap.unitId,
    faction: snap.faction,
    unitClass: snap.unitClass ?? meta.cardClassKey,
    laneIndex: snap.laneIndex,
    laneOffsetZ: 0,
    x: snap.x,
    y: snap.y,
    z: snap.z,
    heading: snap.heading,
    startX: snap.startX,
    startY: snap.y,
    startZ: snap.startZ,
    startHeading: snap.heading,
    startLaneIndex: snap.laneIndex,
    hp: snap.hp,
    maxHp: snap.maxHp,
    attack: 10,
    defense: 0,
    speed: 5,
    attackRange: 2,
    cadenceSec: 1,
    cost: 0,
    animState: snap.animState,
    attackCooldown: 0,
    defeatTimer: snap.defeatTimer,
    buildTimer: 0,
    isBuilding: false,
    targetBuildingSlotId: null,
    pendingBuildingId: null,
    isHealer: !meta.isMythic && HEALER_SUPPORT_UNITS.has(snap.unitId as UnitId),
    equippedItemId: snap.equippedItemId,
    originalBaseMaxHp: snap.maxHp,
    originalBaseAttack: 10,
    originalBaseSpeed: 5,
    originalBaseRange: 2,
    originalBaseCadenceSec: 1,
    combat,
  };
}

function syncUnitFieldsFromServer(
  target: LaneUnitEntity,
  snap: SyncedBattleUnitState,
  targetPoses?: Map<string, ServerUnitTargetPose>
): void {
  target.hp = snap.hp;
  target.maxHp = snap.maxHp;
  target.animState = snap.animState;
  target.defeatTimer = snap.defeatTimer;
  target.equippedItemId = snap.equippedItemId;
  target.laneIndex = snap.laneIndex;
  target.combat.activeCooldown = snap.activeCooldown;
  target.combat.eclipseCounters = snap.eclipseCounters;
  target.combat.statuses.eclipseShieldStacks = snap.eclipseShieldStacks;
  target.combat.statuses.shieldHp = snap.shieldHp;
  target.combat.heatStage = snap.heatStage;
  target.combat.solarCharges = snap.solarCharges;
  target.combat.harvestCharges = snap.harvestCharges;
  target.combat.fortuneCharges = snap.fortuneCharges;

  if (targetPoses) {
    targetPoses.set(target.uid, {
      x: snap.x,
      y: snap.y,
      z: snap.z,
      heading: snap.heading,
    });
  } else {
    target.x = snap.x;
    target.y = snap.y;
    target.z = snap.z;
    target.heading = snap.heading;
  }
}

/**
 * Reconciles the local client LaneBattleState with an authoritative server MultiplayerBattleFrame.
 */
export function applyServerBattleFrameToClientState(
  state: LaneBattleState,
  frame: MultiplayerBattleFrame,
  targetPoses?: Map<string, ServerUnitTargetPose>,
  rng: () => number = Math.random
): ServerFrameApplyResult {
  const prevPhase = state.phase;
  const prevRound = state.round;
  const removedUnitIds: string[] = [];
  const completedBuildings: SyncedBuildingState[] = [];

  state.playerHp = frame.playerHp;
  state.enemyHp = frame.enemyHp;
  state.westKeepHp = frame.westKeepHp;
  state.westKeepMaxHp = frame.westKeepMaxHp;
  state.eastKeepHp = frame.eastKeepHp;
  state.eastKeepMaxHp = frame.eastKeepMaxHp;
  state.outcome = frame.outcome;
  state.firstAttacker = frame.firstAttackerFaction;
  state.activeAttacker = frame.activeAttackerFaction;
  state.battleRoundElapsed = frame.battleRoundElapsed;

  // Sync built island structures for both local (west) and opponent (east)
  for (const b of frame.buildings) {
    const isLocalBuilding = b.faction === 'allies';
    const targetLanes = isLocalBuilding ? state.lanes : state.eastLanes;
    const lane = targetLanes?.[b.laneIndex] ?? targetLanes?.[0];
    const slot = lane?.buildingSlots[0];
    if (slot) {
      const wasOccupied = slot.status === 'occupied' && slot.buildingKind === b.buildingId;
      if (!wasOccupied) {
        completeBuildingInSlot(slot, `${b.buildingId}-${slot.id}`, b.buildingId);
        completedBuildings.push({ ...b, slotId: slot.id });
      }
      slot.isDestroyed = b.isDestroyed;
      slot.buildingVisibleOnMap = !b.isDestroyed;
    }
  }

  // Round transition back to Preparation Phase
  if (frame.phase === 'player_prep' && (prevPhase !== 'player_prep' || frame.round > prevRound)) {
    const survivingAlliesByClientUid = new Map<string, SyncedBattleUnitState>();
    for (const u of frame.units) {
      if (u.faction === 'allies' && !u.isMiniature && !u.isDuwendeGuard && !u.isSeveredUpperBody) {
        survivingAlliesByClientUid.set(u.sourceClientUid ?? u.uid, u);
      }
    }

    const keptAllies: LaneUnitEntity[] = [];
    const deadAllyUids = new Set<string>();
    for (const localUnit of state.units) {
      if (localUnit.faction !== 'allies') {
        removedUnitIds.push(localUnit.uid);
        continue;
      }
      const match = survivingAlliesByClientUid.get(localUnit.uid);
      if (match && match.hp > 0) {
        resetUnitToStartingPosition(localUnit);
        localUnit.hp = Math.min(localUnit.maxHp, match.hp);
        keptAllies.push(localUnit);
      } else {
        deadAllyUids.add(localUnit.uid);
        removedUnitIds.push(localUnit.uid);
      }
    }
    state.units = keptAllies;

    for (const m of state.miniatures) {
      if (m.faction !== 'allies' || !m.combat.leaderUid || deadAllyUids.has(m.combat.leaderUid)) {
        removedUnitIds.push(m.uid);
      }
    }
    state.miniatures = state.miniatures.filter(
      (m) => m.faction === 'allies' && m.combat.leaderUid && !deadAllyUids.has(m.combat.leaderUid)
    );
    for (const m of state.miniatures) {
      resetUnitToStartingPosition(m);
    }

    for (const tSlot of state.toolFoodSlots) {
      if (tSlot.attachedToUnitUid && deadAllyUids.has(tSlot.attachedToUnitUid)) {
        tSlot.uid = null;
        tSlot.unitId = null;
        tSlot.costPaid = 0;
        tSlot.deployed = false;
        tSlot.attachedToUnitUid = null;
      }
    }

    targetPoses?.clear();
    state.effects = createEmptyBattlefieldEffects();
    state.siegeEndTimer = null;
    state.battleRoundElapsed = 0;
    state.round = frame.round;
    state.playerPrepCount = Math.max(state.playerPrepCount + 1, frame.round);
    state.phase = 'player_prep';
    state.prepTimer = PLAYER_PREP_DURATION_SEC;
    const builtCount = getTotalBuiltSlotCount(state);
    state.pearls = Math.min(MAX_PEARLS, state.pearls + getTurnPearlGrant(state, builtCount));
    const roundCardsGranted =
      state.playMode === 'phygital'
        ? replenishPhygitalHand(state, rng)
        : grantRoundCardsToBox(state, ROUND_CARD_BOX_GRANT);

    return {
      roundCardsGranted,
      removedUnitIds,
      completedBuildings,
      transitionedToPrep: true,
    };
  }

  state.phase = frame.phase;

  // During battle / finished, reconcile all units & miniatures cleanly with server snapshot
  const existingMainByUid = new Map<string, LaneUnitEntity>();
  const existingMinisByUid = new Map<string, LaneUnitEntity>();
  for (const u of state.units) {
    existingMainByUid.set(u.uid, u);
  }
  for (const m of state.miniatures) {
    existingMinisByUid.set(m.uid, m);
  }

  const nextUnits: LaneUnitEntity[] = [];
  const nextMinis: LaneUnitEntity[] = [];
  const nextUidSet = new Set<string>();

  for (const snap of frame.units) {
    nextUidSet.add(snap.uid);
    if (snap.isMiniature) {
      let existing = existingMinisByUid.get(snap.uid);
      if (!existing) {
        existing = createPlaceholderClientEntity(snap);
      }
      syncUnitFieldsFromServer(existing, snap, existingMinisByUid.has(snap.uid) ? targetPoses : undefined);
      nextMinis.push(existing);
    } else {
      let existing = existingMainByUid.get(snap.uid);
      if (!existing) {
        existing = createPlaceholderClientEntity(snap);
      }
      syncUnitFieldsFromServer(existing, snap, existingMainByUid.has(snap.uid) ? targetPoses : undefined);
      nextUnits.push(existing);
    }
  }

  for (const u of state.units) {
    if (!nextUidSet.has(u.uid)) {
      removedUnitIds.push(u.uid);
      targetPoses?.delete(u.uid);
    }
  }
  for (const m of state.miniatures) {
    if (!nextUidSet.has(m.uid)) {
      removedUnitIds.push(m.uid);
      targetPoses?.delete(m.uid);
    }
  }

  state.units = nextUnits;
  state.miniatures = nextMinis;

  return {
    roundCardsGranted: 0,
    removedUnitIds,
    completedBuildings,
    transitionedToPrep: false,
  };
}
