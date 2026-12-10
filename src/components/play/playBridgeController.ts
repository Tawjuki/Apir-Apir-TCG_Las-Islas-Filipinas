import type { MutableRefObject } from 'react';
import {
  extractCameraCalibrationMeta,
  type BoardCalibrationData,
  type CalibrationSessionManager,
} from '../../game/ar';
import type { ArucoDetectionMode, Point2D } from '../../game/arucoDetector';
import type { BattleCardId } from '../../game/equipment';
import {
  evaluateDigitalCardConfirmation,
  evaluatePhygitalPickupConfirmation,
  type LaneBattleState,
} from '../../game/laneBattle';
import type { MythicHeroId } from '../../game/mythicHeroes';
import type { TrackedVisibleCard } from '../../game/phygitalCardScanner';

export type PendingDeployTarget =
  | { kind: 'digital_map'; handIdx: number; worldX?: number; worldZ?: number }
  | { kind: 'digital_slot'; handIdx: number; sectionIndex: number; slotIndex?: number }
  | { kind: 'digital_equip'; handIdx: number; targetUnitUid: string }
  | { kind: 'digital_mythic'; mythicId: MythicHeroId }
  | { kind: 'phygital_map'; code: string; worldX?: number; worldZ?: number }
  | { kind: 'phygital_slot'; code: string; sectionIndex: number; slotIndex: number }
  | { kind: 'phygital_equip'; code: string; targetUnitUid: string };

export interface RegisterPhygitalBridgeOptions {
  stageWidth: number;
  stageHeight: number;
  getBattleState: () => LaneBattleState;
  phygitalVideoRef: MutableRefObject<HTMLVideoElement | null>;
  selectedDeviceIdRef: MutableRefObject<string>;
  manualOverrideQuadRef: MutableRefObject<{
    quad: [Point2D, Point2D, Point2D, Point2D];
    detectedIds: readonly (0 | 1 | 2 | 3)[];
  } | null>;
  calibrationManagerRef: MutableRefObject<CalibrationSessionManager>;
  arucoZoneModeRef: MutableRefObject<ArucoDetectionMode>;
  arucoZoneActiveRef: MutableRefObject<boolean>;
  applyCalibrationLockRef: MutableRefObject<((calibration: BoardCalibrationData) => void) | null>;
  recalibrateBoardRef: MutableRefObject<(() => void) | null>;
  scanPhysicalCodeRef: MutableRefObject<((code: string) => boolean) | null>;
  triggerPendingArRef: MutableRefObject<((code?: string) => boolean) | null>;
  confirmPendingDeployRef: MutableRefObject<(() => boolean) | null>;
  cancelPendingDeployRef: MutableRefObject<(() => void) | null>;
  pendingDeployTargetRef: MutableRefObject<PendingDeployTarget | null>;
  trackedVisibleCardsRef: MutableRefObject<TrackedVisibleCard[]>;
}

/**
 * Registers the external Phygital CV bridge (`window.apirPhygitalBridge`) and
 * custom DOM events, returning a cleanup disposer.
 */
export function registerPhygitalWindowBridge(
  opts: RegisterPhygitalBridgeOptions
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const setBridgeArucoZone = (
    quadNormalized: readonly [Point2D, Point2D, Point2D, Point2D],
    detectedIds: readonly (0 | 1 | 2 | 3)[] = [0, 1, 2, 3]
  ) => {
    const copyQuad: [Point2D, Point2D, Point2D, Point2D] = [
      { x: quadNormalized[0].x, y: quadNormalized[0].y },
      { x: quadNormalized[1].x, y: quadNormalized[1].y },
      { x: quadNormalized[2].x, y: quadNormalized[2].y },
      { x: quadNormalized[3].x, y: quadNormalized[3].y },
    ];
    opts.manualOverrideQuadRef.current = { quad: copyQuad, detectedIds };
    const cameraMeta = extractCameraCalibrationMeta(
      opts.phygitalVideoRef.current,
      opts.selectedDeviceIdRef.current,
      opts.stageWidth,
      opts.stageHeight
    );
    const lockedData = opts.calibrationManagerRef.current.setManualCalibration(
      copyQuad,
      detectedIds,
      cameraMeta
    );
    opts.applyCalibrationLockRef.current?.(lockedData);
  };

  const clearBridgeArucoZone = () => {
    opts.recalibrateBoardRef.current?.();
  };

  const onExternalScanEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<{ code?: string }>).detail;
    if (detail?.code) {
      opts.scanPhysicalCodeRef.current?.(detail.code);
    }
  };

  const onExternalArucoEvent = (ev: Event) => {
    const detail = (
      ev as CustomEvent<{
        quad?: readonly [Point2D, Point2D, Point2D, Point2D] | null;
        detectedIds?: readonly (0 | 1 | 2 | 3)[];
      }>
    ).detail;
    if (detail?.quad) {
      setBridgeArucoZone(detail.quad, detail.detectedIds);
    } else {
      clearBridgeArucoZone();
    }
  };

  window.apirPhygitalBridge = {
    scanCard: (code: string) => opts.scanPhysicalCodeRef.current?.(code) ?? false,
    triggerArEffect: (code?: string) => opts.triggerPendingArRef.current?.(code) ?? false,
    confirmPendingDeploy: () => opts.confirmPendingDeployRef.current?.() ?? false,
    cancelPendingDeploy: () => opts.cancelPendingDeployRef.current?.(),
    setArucoZone: setBridgeArucoZone,
    clearArucoZone: clearBridgeArucoZone,
    recalibrate: clearBridgeArucoZone,
    getCalibrationState: () => {
      const cal = opts.calibrationManagerRef.current.getCalibration();
      return {
        status: opts.calibrationManagerRef.current.getStatus(),
        boardConfig: opts.calibrationManagerRef.current.getBoardConfig(),
        calibratedQuadNormalized: cal?.boardQuadNormalized ?? null,
        movementWarningReason:
          opts.calibrationManagerRef.current.getProgress(opts.arucoZoneModeRef.current)
            .movementWarningReason,
      };
    },
    getState: () => {
      const battleState = opts.getBattleState();
      const t = opts.pendingDeployTargetRef.current;
      let pendingConfirmation: {
        cardId: BattleCardId;
        cardCode?: string;
        cost: number;
        affordable: boolean;
        canConfirmDeploy: boolean;
      } | null = null;
      if (t) {
        if (
          t.kind === 'phygital_map' ||
          t.kind === 'phygital_slot' ||
          t.kind === 'phygital_equip'
        ) {
          const p = evaluatePhygitalPickupConfirmation(battleState, t.code);
          if (p) {
            pendingConfirmation = {
              cardId: p.cardId,
              cardCode: p.cardCode,
              cost: p.cost,
              affordable: p.affordable,
              canConfirmDeploy: p.canConfirmDeploy,
            };
          }
        } else if (t.kind === 'digital_mythic') {
          const p = evaluateDigitalCardConfirmation(battleState, t.mythicId);
          pendingConfirmation = {
            cardId: p.cardId,
            cardCode: p.cardCode,
            cost: p.cost,
            affordable: p.affordable,
            canConfirmDeploy: p.canConfirmDeploy,
          };
        } else {
          const cid = battleState.hand[t.handIdx];
          if (cid) {
            const p = evaluateDigitalCardConfirmation(
              battleState,
              cid,
              battleState.handCardCodes[t.handIdx] ?? undefined
            );
            pendingConfirmation = {
              cardId: p.cardId,
              cardCode: p.cardCode,
              cost: p.cost,
              affordable: p.affordable,
              canConfirmDeploy: p.canConfirmDeploy,
            };
          }
        }
      }
      return {
        phase: battleState.phase,
        viewportStage:
          battleState.phase === 'player_prep' && battleState.outcome === 'ongoing'
            ? 'ar_prep'
            : 'digital_battle',
        pearls: battleState.pearls,
        handCodes: battleState.phygitalHand.map((slot) => slot?.code ?? null),
        activePickupCode: battleState.activeScanPickup?.code ?? null,
        stagedCodes: battleState.stagedScanPickups.map((p) => p.code),
        trackedVisibleCodes: opts.trackedVisibleCardsRef.current.map((c) => c.code),
        pendingConfirmation,
        arucoLocked: opts.arucoZoneActiveRef.current,
        arucoDetectedIds: opts.calibrationManagerRef.current.getCalibration()?.detectedIds
          ? [...opts.calibrationManagerRef.current.getCalibration()!.detectedIds]
          : undefined,
        calibrationStatus: opts.calibrationManagerRef.current.getStatus(),
      };
    },
  };

  window.addEventListener('apir:phygital-scan', onExternalScanEvent);
  window.addEventListener('apir:phygital-aruco', onExternalArucoEvent);

  return () => {
    if (window.apirPhygitalBridge) {
      delete window.apirPhygitalBridge;
    }
    window.removeEventListener('apir:phygital-scan', onExternalScanEvent);
    window.removeEventListener('apir:phygital-aruco', onExternalArucoEvent);
  };
}
