import type { MutableRefObject } from 'react';
import {
  activateMythicSkill,
  type LaneBattleState,
  type LaneBattleStepEvents,
} from '../../game/laneBattle';
import { sharedMultiplayerClient } from '../../game/multiplayerClient';
import {
  applyOpponentMultiplayerPrepAndStartBattle,
  applyServerBattleFrameToClientState,
  buildPerspectiveBattleFrame,
  serializeLocalPlayerPrep,
} from '../../game/multiplayerSync';
import type { MultiplayerSessionConfig } from '../../game/multiplayerTypes';

export interface PlayMultiplayerControllerOptions {
  multiplayerSessionRef: MutableRefObject<MultiplayerSessionConfig | null>;
  getBattleState: () => LaneBattleState;
  multiplayerRng: () => number;
  isCancelled: () => boolean;
  onEmitMythicVfx: (
    sparks: ReturnType<typeof activateMythicSkill>['sparks'],
    projectiles: ReturnType<typeof activateMythicSkill>['projectiles']
  ) => void;
  onSyncHud: (force?: boolean) => void;
  onRequestRender: () => void;
}

/**
 * Encapsulates 1v1 online multiplayer WebSocket synchronization, perspective
 * frame broadcasting, and remote mythic skill execution for PlayView.
 */
export function createPlayMultiplayerController(opts: PlayMultiplayerControllerOptions) {
  const mpClientUidByServerUid = new Map<string, string>();
  let mpFrameSequence = 0;
  let lastMpFrameAt = 0;
  let lastMpFramePhase = '';
  let lastSubmittedMpRound = 0;

  let cleanupListener = () => {};

  const initialSession = opts.multiplayerSessionRef.current;
  if (initialSession) {
    sharedMultiplayerClient.setSessionContext(initialSession.roomId, initialSession.localUid);
    sharedMultiplayerClient.setListeners({
      onClashStart: (msg) => {
        const battleState = opts.getBattleState();
        if (opts.isCancelled() || msg.roomId !== initialSession.roomId) return;
        if (battleState.phase !== 'ai_prep' && battleState.phase !== 'player_prep') return;
        const opponentPayload = msg.preps[initialSession.opponentUid];
        applyOpponentMultiplayerPrepAndStartBattle(
          battleState,
          opponentPayload,
          msg.firstAttackerUid,
          initialSession.localUid,
          opts.multiplayerRng,
          mpClientUidByServerUid
        );
        opts.onSyncHud(true);
        opts.onRequestRender();
      },
      onBattleFrame: (frame) => {
        const battleState = opts.getBattleState();
        if (
          opts.isCancelled() ||
          initialSession.role !== 'guest' ||
          frame.roomId !== initialSession.roomId
        ) {
          return;
        }
        if (
          frame.phase === 'player_prep' &&
          battleState.phase !== 'battle' &&
          frame.round <= battleState.round
        ) {
          return;
        }
        applyServerBattleFrameToClientState(battleState, frame, undefined, opts.multiplayerRng);
        opts.onSyncHud(true);
        opts.onRequestRender();
      },
      onBattleSkill: (msg) => {
        const battleState = opts.getBattleState();
        if (
          opts.isCancelled() ||
          initialSession.role !== 'host' ||
          msg.roomId !== initialSession.roomId ||
          msg.round !== battleState.round
        ) {
          return;
        }
        const resolveClientUid = (clientUid: string | undefined) => {
          if (!clientUid) return undefined;
          for (const [serverUid, sourceUid] of mpClientUidByServerUid) {
            if (sourceUid === clientUid) return serverUid;
          }
          return undefined;
        };
        const serverMythicUid = resolveClientUid(msg.mythicUid);
        const serverAllyTargetUid = resolveClientUid(msg.allyTargetUid);
        if (!serverMythicUid || (msg.allyTargetUid && !serverAllyTargetUid)) return;
        const result = activateMythicSkill(
          battleState,
          serverMythicUid,
          {
            allyTargetUid: serverAllyTargetUid,
            enemyTargetUid: msg.enemyTargetUid,
            pointX: msg.pointX === undefined ? undefined : -msg.pointX,
            pointZ: msg.pointZ,
          },
          opts.multiplayerRng,
          'systema'
        );
        if (result.ok) {
          opts.onEmitMythicVfx(result.sparks, result.projectiles);
          opts.onSyncHud(true);
          opts.onRequestRender();
        }
      },
    });
    sharedMultiplayerClient.connect();
    cleanupListener = () => {
      sharedMultiplayerClient.setListeners({});
    };
  }

  const requestMythicSkill = (
    mythicUid: string,
    targetOpts: Parameters<typeof activateMythicSkill>[2] = {}
  ): ReturnType<typeof activateMythicSkill> => {
    const battleState = opts.getBattleState();
    const mpSession = opts.multiplayerSessionRef.current;
    if (mpSession?.role === 'guest') {
      sharedMultiplayerClient.send({
        type: 'battle:mythic_skill',
        roomId: mpSession.roomId,
        uid: mpSession.localUid,
        round: battleState.round,
        mythicUid,
        ...targetOpts,
      });
      return { ok: true, sparks: [], projectiles: [] };
    }
    return activateMythicSkill(battleState, mythicUid, targetOpts, opts.multiplayerRng);
  };

  const maybeBroadcastHostFrame = (battleEvents: LaneBattleStepEvents) => {
    const battleState = opts.getBattleState();
    const mpSession = opts.multiplayerSessionRef.current;
    if (
      !battleState.isMultiplayer ||
      mpSession?.role !== 'host' ||
      (battleState.phase !== 'battle' &&
        battleState.phase !== 'player_prep' &&
        battleState.phase !== 'finished')
    ) {
      return;
    }
    const now = performance.now();
    if (battleState.phase === lastMpFramePhase && now - lastMpFrameAt < 120) {
      return;
    }
    lastMpFrameAt = now;
    lastMpFramePhase = battleState.phase;
    const events = {
      sparks: battleEvents.sparks,
      projectiles: battleEvents.projectiles,
      completedBuildings: battleEvents.completedBuildings,
    };
    sharedMultiplayerClient.send({
      type: 'battle:frame',
      roomId: mpSession.roomId,
      uid: mpSession.localUid,
      frame: buildPerspectiveBattleFrame(
        battleState,
        mpSession.roomId,
        ++mpFrameSequence,
        'host',
        events,
        mpClientUidByServerUid
      ),
      guestFrame: buildPerspectiveBattleFrame(
        battleState,
        mpSession.roomId,
        mpFrameSequence,
        'guest',
        events,
        mpClientUidByServerUid
      ),
    });
  };

  const submitLocalPrepIfNeeded = () => {
    const battleState = opts.getBattleState();
    const mpSession = opts.multiplayerSessionRef.current;
    if (
      battleState.isMultiplayer &&
      battleState.phase === 'ai_prep' &&
      mpSession &&
      lastSubmittedMpRound !== battleState.round
    ) {
      lastSubmittedMpRound = battleState.round;
      sharedMultiplayerClient.send({
        type: 'prep:submit',
        roomId: mpSession.roomId,
        uid: mpSession.localUid,
        payload: serializeLocalPlayerPrep(battleState, mpSession.localUid),
      });
    }
  };

  return {
    requestMythicSkill,
    maybeBroadcastHostFrame,
    submitLocalPrepIfNeeded,
    dispose: cleanupListener,
  };
}
