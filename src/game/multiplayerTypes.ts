import type { PlayableUnitId } from './mythicHeroes';
import type { EquipmentCardId } from './equipment';
import type { LaneIndex } from './lanes';
import type { RoguelikeBuffId } from './roguelikeBuffs';
import type { PlayMode } from './types';
import type { SquadFormationId } from './laneBattle';

export type { PlayMode };

export type MultiplayerRole = 'host' | 'guest';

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
}

export interface MultiplayerPrepPayload {
  round: number;
  senderUid: string;
  formation: SquadFormationId;
  units: RemoteUnitSnapshot[];
  activeBuffs: RoguelikeBuffId[];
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
      type: 'prep:submit';
      roomId: string;
      uid: string;
      payload: MultiplayerPrepPayload;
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
  | {
      type: 'room:state';
      room: MultiplayerRoomState;
    }
  | {
      type: 'prep:opponent';
      payload: MultiplayerPrepPayload;
    }
  | {
      type: 'match:clash_start';
      roomId: string;
      round: number;
      firstAttackerUid: string;
      preps: Record<string, MultiplayerPrepPayload>;
    }
  | {
      type: 'match:ended';
      roomId: string;
      winnerUid: string;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
    };
