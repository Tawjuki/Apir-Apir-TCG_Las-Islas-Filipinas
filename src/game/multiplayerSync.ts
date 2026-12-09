import {
  createUnitEntity,
  enterBattlePhase,
  spawnFrontierMiniaturesForLeader,
  type LaneBattleState,
  type LaneUnitEntity,
} from './laneBattle';
import type { RoguelikeBuffId } from './roguelikeBuffs';
import type {
  MultiplayerPrepPayload,
  RemoteUnitSnapshot,
} from './multiplayerTypes';

/**
 * Serializes local allied non-miniature combat units and formation for multiplayer sync.
 */
export function serializeLocalPlayerPrep(
  state: LaneBattleState,
  localUid: string
): MultiplayerPrepPayload {
  const units: RemoteUnitSnapshot[] = [];
  for (const unit of state.units) {
    if (unit.faction !== 'allies' || unit.hp <= 0 || unit.combat.isMiniature) {
      continue;
    }
    units.push({
      uid: unit.uid,
      unitId: unit.unitId,
      laneIndex: unit.laneIndex,
      offsetFromCenterX: Math.abs(unit.startX),
      z: unit.startZ,
      equippedItemId: unit.equippedItemId,
    });
  }

  const activeBuffs = (Object.entries(state.activeBuffs) as Array<[RoguelikeBuffId, number | undefined]>)
    .filter(([, count]) => typeof count === 'number' && count > 0)
    .map(([buffId]) => buffId);

  return {
    round: state.round,
    senderUid: localUid,
    formation: state.activeFormation,
    units,
    activeBuffs,
  };
}

/**
 * Applies remote opponent's mirrored army onto East Island ('systema' opposing faction)
 * idempotently and starts the synchronized battle clash phase.
 */
export function applyOpponentMultiplayerPrepAndStartBattle(
  state: LaneBattleState,
  opponentPayload: MultiplayerPrepPayload | undefined,
  firstAttackerUid: string,
  localUid: string
): LaneUnitEntity[] {
  // Remove previous opponent entities cleanly before applying authoritative round army
  state.units = state.units.filter((u) => u.faction === 'allies');
  state.miniatures = state.miniatures.filter((m) => m.faction === 'allies');

  const spawned: LaneUnitEntity[] = [];
  if (opponentPayload) {
    for (const remote of opponentPayload.units) {
      const mirroredX = Math.max(20, Math.min(72, remote.offsetFromCenterX || 44));
      const enemy = createUnitEntity(
        state,
        remote.unitId,
        'systema',
        remote.laneIndex,
        mirroredX,
        remote.z
      );
      if (remote.equippedItemId) {
        enemy.equippedItemId = remote.equippedItemId;
      }
      state.units.push(enemy);
      spawned.push(enemy);
      const minis = spawnFrontierMiniaturesForLeader(state, enemy);
      spawned.push(...minis);
    }
  }

  const winnerFaction = firstAttackerUid === localUid ? 'allies' : 'systema';
  if (state.firstAttacker === null) {
    state.firstAttacker = winnerFaction;
  }
  state.activeAttacker = winnerFaction;
  state.nextPrepSide = 'allies';

  const startGuards = enterBattlePhase(state);
  if (startGuards.length > 0) {
    spawned.push(...startGuards);
  }
  return spawned;
}
