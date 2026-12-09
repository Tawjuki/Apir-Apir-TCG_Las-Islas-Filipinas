import type { PlayableCardClassKey, PlayableUnitId } from './mythicHeroes';
import type { EquipmentCardId } from './equipment';
import type { LaneIndex } from './lanes';
import type { RoguelikeBuffId } from './roguelikeBuffs';
import type { PlayMode } from './types';
import type { UnitAnimationState, UnitFaction } from './units';
import type { BuildingId } from './voxelBuildings';
import type { IslandSlotIndex } from './voxelWorld';
import type {
  BattleProjectileEvent,
  BattleSparkEvent,
  BattleTurnPhase,
  SquadFormationId,
} from './laneBattle';

export type { PlayMode };

export type MultiplayerRole = 'host' | 'guest';
export type MultiplayerMatchEndReason = 'keep_destroyed' | 'forfeit' | 'disconnect_timeout';

export interface MultiplayerPlayerSlot {
  uid: string;
  displayName: string;
  photoURL: string;
  role: MultiplayerRole;
  ready: boolean;
  connected: boolean;
}

export interface RemoteUnitSnapshot {
  uid: string;
  unitId: PlayableUnitId;
  laneIndex: LaneIndex;
  offsetFromCenterX: number;
  z: number;
  equippedItemId: EquipmentCardId | null;
  hp?: number;
  maxHp?: number;
}

export interface RemoteBuildingSnapshot {
  laneIndex: LaneIndex;
  slotId: string;
  buildingId: BuildingId;
}

export interface MultiplayerPrepPayload {
  round: number;
  senderUid: string;
  formation: SquadFormationId;
  activeWestIsland?: IslandSlotIndex;
  units: RemoteUnitSnapshot[];
  activeBuffs: RoguelikeBuffId[];
  buildings?: RemoteBuildingSnapshot[];
  westKeepMaxHp?: number;
}

export interface SyncedBattleUnitState {
  uid: string;
  sourceClientUid?: string;
  unitId: PlayableUnitId;
  faction: UnitFaction;
  unitClass: PlayableCardClassKey;
  laneIndex: LaneIndex;
  x: number;
  y: number;
  z: number;
  heading: number;
  startX: number;
  startZ: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  animState: UnitAnimationState;
  defeatTimer: number;
  equippedItemId: EquipmentCardId | null;
  renderScale: number;
  isMiniature: boolean;
  isSeveredUpperBody: boolean;
  isDuwendeGuard: boolean;
  activeCooldown: number;
  eclipseCounters: number;
  eclipseShieldStacks: number;
  heatStage: number;
  solarCharges: number;
  harvestCharges: number;
  fortuneCharges: number;
}

export interface SyncedBuildingState {
  slotId: string;
  laneIndex: LaneIndex;
  faction: UnitFaction;
  buildingId: BuildingId;
  isDestroyed: boolean;
}

export interface MultiplayerBattleFrame {
  roomId: string;
  round: number;
  seq: number;
  phase: BattleTurnPhase;
  outcome: 'ongoing' | 'victory' | 'defeat';
  playerHp: number;
  enemyHp: number;
  westKeepHp: number;
  westKeepMaxHp: number;
  eastKeepHp: number;
  eastKeepMaxHp: number;
  firstAttackerFaction: UnitFaction | null;
  activeAttackerFaction: UnitFaction | null;
  battleRoundElapsed: number;
  units: SyncedBattleUnitState[];
  buildings: SyncedBuildingState[];
  completedBuildings: SyncedBuildingState[];
  sparks: BattleSparkEvent[];
  projectiles: BattleProjectileEvent[];
}

export interface MultiplayerRoomState {
  roomId: string;
  mode: PlayMode;
  status: 'waiting' | 'active' | 'finished';
  round: number;
  seed: number;
  players: MultiplayerPlayerSlot[];
  prepSubmittedUids: string[];
  winnerUid: string | null;
  endReason?: MultiplayerMatchEndReason | null;
  rematchUids?: string[];
  prepDeadlineAt?: number | null;
  disconnectDeadlineAt?: number | null;
}

export interface MultiplayerSessionConfig {
  roomId: string;
  role: MultiplayerRole;
  localUid: string;
  opponentUid: string;
  opponentName: string;
  opponentPhotoUrl: string;
  mode: PlayMode;
  seed: number;
}

export type WsClientMessage =
  | {
      type: 'room:create';
      uid: string;
      displayName: string;
      photoURL: string;
      mode: PlayMode;
      roomId?: string;
    }
  | {
      type: 'room:join';
      roomId: string;
      uid: string;
      displayName: string;
      photoURL: string;
    }
  | {
      type: 'room:leave';
      roomId: string;
      uid: string;
    }
  | {
      type: 'room:ready';
      roomId: string;
      uid: string;
      ready: boolean;
    }
  | {
      type: 'room:sync_request';
      roomId: string;
      uid: string;
    }
  | {
      type: 'room:rematch';
      roomId: string;
      uid: string;
    }
  | {
      type: 'prep:submit';
      roomId: string;
      uid: string;
      payload: MultiplayerPrepPayload;
    }
  | {
      type: 'battle:frame';
      roomId: string;
      uid: string;
      frame: MultiplayerBattleFrame;
      guestFrame: MultiplayerBattleFrame;
    }
  | {
      type: 'battle:mythic_skill';
      roomId: string;
      uid: string;
      round: number;
      mythicUid: string;
      allyTargetUid?: string;
      enemyTargetUid?: string;
      pointX?: number;
      pointZ?: number;
    }
  | {
      type: 'match:forfeit';
      roomId: string;
      uid: string;
    }
  | {
      type: 'match:finish';
      roomId: string;
      uid: string;
      winnerUid: string;
    }
  | {
      type: 'ping';
    };

export type WsServerMessage =
  | { type: 'auth:ok' }
  | {
      type: 'room:state';
      room: MultiplayerRoomState;
    }
  | {
      type: 'prep:opponent';
      roomId: string;
      round: number;
      submittedUid: string;
      payload?: MultiplayerPrepPayload;
    }
  | {
      type: 'match:clash_start';
      roomId: string;
      round: number;
      firstAttackerUid: string;
      preps: Record<string, MultiplayerPrepPayload>;
      frame?: MultiplayerBattleFrame;
    }
  | {
      type: 'match:battle_frame';
      frame: MultiplayerBattleFrame;
    }
  | {
      type: 'match:mythic_skill';
      roomId: string;
      senderUid: string;
      round: number;
      mythicUid: string;
      allyTargetUid?: string;
      enemyTargetUid?: string;
      pointX?: number;
      pointZ?: number;
    }
  | {
      type: 'match:ended';
      roomId: string;
      winnerUid: string;
      reason?: MultiplayerMatchEndReason;
    }
  | {
      type: 'match:rematch_started';
      room: MultiplayerRoomState;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
    };
