import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import {
  BoardCoordinateSystem,
  CalibrationSessionManager,
  clearCalibrationSession,
  DEFAULT_PHYSICAL_BOARD_CONFIG,
  extractCameraCalibrationMeta,
  findPlacementSlotAtBoardNorm,
  listVideoInputDevices,
  requestSafeCameraStream,
  sampleVideoFrameHealth,
  stopMediaStreamTracks,
  type BoardCalibrationData,
  type BoardCalibrationStatus,
  type CalibrationProgress,
  type CameraResolutionPreset,
  type PhysicalBoardConfig,
} from '../../game/ar';
import { drawArucoCalibrationOverlay } from '../../game/ar/arucoOverlayRenderer';
import {
  scanVideoFrameForAllAruco,
  scanVideoFrameForArucoZone,
  scanVideoFrameForCardArucoMarkers,
  type ArucoDetectionMode,
  type DetectedArucoMarker,
  type DetectedCardArucoMarker,
  type HomographyMatrix3x3,
  type Point2D,
} from '../../game/arucoDetector';
import { describeCameraError, isMediaStreamLive } from '../../game/cameraStream';
import type { BattleTurnPhase } from '../../game/laneBattle';
import {
  analyzeVideoFrameForCards,
  loadPhysicalCardTemplates,
  MultiCardNumberTracker,
  type CardSlotScannerState,
  type PhysicalCardTemplate,
  type TrackedVisibleCard,
} from '../../game/phygitalCardScanner';
import { resolveRenderQuality } from '../../game/qualityProfile';
import type { GameSettings } from '../../game/types';

export const PHYGITAL_STAGE_WIDTH = 1200;
export const PHYGITAL_STAGE_HEIGHT = 928;

export interface PhygitalNoticeState {
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface UsePhygitalCameraSessionOptions {
  isPhygital: boolean;
  playModeRef: MutableRefObject<'digital' | 'phygital'>;
  initialCameraStream: MediaStream | null;
  initialCameraDeviceId?: string;
  settings: GameSettings;
  settingsRef: MutableRefObject<GameSettings>;
  onBackRef: MutableRefObject<() => void>;
  rootElRef: MutableRefObject<HTMLDivElement | null>;
  battlePhaseRef: MutableRefObject<BattleTurnPhase>;
  occupiedArSlotKeysRef: MutableRefObject<Set<string>>;
  scanPhysicalCodeRef: MutableRefObject<((code: string) => boolean) | null>;
  autoPlacePhysicalCardInSlotRef: MutableRefObject<
    ((code: string, boardNorm: Point2D) => 'placed' | 'already_deployed' | 'blocked' | 'outside') | null
  >;
  wakePhygitalRenderRef: MutableRefObject<(() => void) | null>;
  setPhygitalNotice: Dispatch<SetStateAction<PhygitalNoticeState | null>>;
  setMouseGrabbingCardCode: Dispatch<SetStateAction<string | null>>;
  setDragTargetUi: Dispatch<
    SetStateAction<{
      dropTargetLabel: string | null;
      dropTargetValid: boolean;
    }>
  >;
}

export function usePhygitalCameraSession({
  isPhygital,
  playModeRef,
  initialCameraStream,
  initialCameraDeviceId,
  settings,
  settingsRef,
  onBackRef,
  rootElRef,
  battlePhaseRef,
  occupiedArSlotKeysRef,
  scanPhysicalCodeRef,
  autoPlacePhysicalCardInSlotRef,
  wakePhygitalRenderRef,
  setPhygitalNotice,
  setMouseGrabbingCardCode,
  setDragTargetUi,
}: UsePhygitalCameraSessionOptions) {
  const [phygitalCamMenuOpen, setPhygitalCamMenuOpen] = useState(false);
  const [phygitalMarkersOpen, setPhygitalMarkersOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    initialCameraDeviceId ?? settings.preferredCameraId ?? ''
  );
  const [resolutionPreset, setResolutionPreset] = useState<CameraResolutionPreset>('native');
  const [canvasMirror, setCanvasMirror] = useState(false);
  const [greenSignalDetected, setGreenSignalDetected] = useState(false);
  const [videoDimsLabel, setVideoDimsLabel] = useState<string | null>(null);
  const [arucoZoneMode, setArucoZoneMode] = useState<ArucoDetectionMode>('four_corner');
  const [arucoZoneActive, setArucoZoneActive] = useState(false);
  const [arucoHadLockedOnce, setArucoHadLockedOnce] = useState(false);
  const [arucoDetectedIds, setArucoDetectedIds] = useState<readonly (0 | 1 | 2 | 3)[]>([]);
  const [boardConfig, setBoardConfig] = useState<PhysicalBoardConfig>(
    DEFAULT_PHYSICAL_BOARD_CONFIG
  );
  const [calibrationStatus, setCalibrationStatus] =
    useState<BoardCalibrationStatus>('uncalibrated');
  const [calibrationProgress, setCalibrationProgress] = useState<CalibrationProgress>(() =>
    new CalibrationSessionManager({ boardConfig: DEFAULT_PHYSICAL_BOARD_CONFIG }).getProgress(
      'four_corner'
    )
  );
  const [movementWarning, setMovementWarning] = useState<string | null>(null);
  const [phygitalStageCssTransform, setPhygitalStageCssTransform] = useState<string>(
    'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)'
  );
  const [slotScanState, setSlotScanState] = useState<CardSlotScannerState>('empty');
  const [slotStatusMessage, setSlotStatusMessage] = useState<string | null>(null);
  const [trackedVisibleCodes, setTrackedVisibleCodes] = useState<string[]>([]);

  const phygitalVideoRef = useRef<HTMLVideoElement | null>(null);
  const phygitalMirrorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arucoOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cardTemplatesRef = useRef<PhysicalCardTemplate[]>([]);
  const multiCardTrackerRef = useRef<MultiCardNumberTracker>(
    new MultiCardNumberTracker({
      requiredMatchFrames: 2,
      requiredRemovalFrames: 5,
      candidateMissTolerance: 1,
    })
  );
  const trackedVisibleCardsRef = useRef<TrackedVisibleCard[]>([]);
  const detectedCardArucoMarkersRef = useRef<DetectedCardArucoMarker[]>([]);
  const autoDeployedPlacedCodesRef = useRef<Set<string>>(new Set());
  const autoDeployBlockedRetryAtRef = useRef<Map<string, number>>(new Map());
  const hoveredArSlotIdRef = useRef<string | null>(null);
  const calibrationManagerRef = useRef<CalibrationSessionManager>(
    new CalibrationSessionManager({ boardConfig: DEFAULT_PHYSICAL_BOARD_CONFIG })
  );
  const boardCoordinateSystemRef = useRef<BoardCoordinateSystem | null>(null);
  const arucoZoneActiveRef = useRef(false);
  const arucoZoneModeRef = useRef<ArucoDetectionMode>('four_corner');
  const selectedDeviceIdRef = useRef(selectedDeviceId);
  const phygitalInvHomographyRef = useRef<HomographyMatrix3x3 | null>(null);
  const phygitalFwdHomographyRef = useRef<HomographyMatrix3x3 | null>(null);
  const manualOverrideQuadRef = useRef<{
    quad: [Point2D, Point2D, Point2D, Point2D];
    detectedIds: readonly (0 | 1 | 2 | 3)[];
  } | null>(null);
  const applyCalibrationLockRef = useRef<((calibration: BoardCalibrationData) => void) | null>(null);
  const recalibrateBoardRef = useRef<(() => void) | null>(null);

  arucoZoneActiveRef.current = arucoZoneActive;
  arucoZoneModeRef.current = arucoZoneMode;
  selectedDeviceIdRef.current = selectedDeviceId;

  const applyBoardCoordinateTransform = useCallback((coords: BoardCoordinateSystem | null) => {
    if (!coords) {
      phygitalFwdHomographyRef.current = null;
      phygitalInvHomographyRef.current = null;
      return;
    }
    const rootRect = rootElRef.current?.getBoundingClientRect();
    const vpW = Math.max(1, rootRect?.width || window.innerWidth);
    const vpH = Math.max(1, rootRect?.height || window.innerHeight);
    const vid = phygitalVideoRef.current;
    const vidW = vid && vid.videoWidth > 0 ? vid.videoWidth : coords.calibration.cameraMeta.videoWidth;
    const vidH = vid && vid.videoHeight > 0 ? vid.videoHeight : coords.calibration.cameraMeta.videoHeight;
    const fitMode =
      manualOverrideQuadRef.current && (!vid || vid.videoWidth === 0) ? 'cover' : 'contain';

    const transform = coords.computeViewportTransform(vpW, vpH, vidW, vidH, fitMode);
    if (!transform) return;
    phygitalFwdHomographyRef.current = transform.stageToViewport;
    phygitalInvHomographyRef.current = transform.viewportToStage;
    setPhygitalStageCssTransform(transform.cssTransform);
  }, [rootElRef]);

  const applyCalibrationLock = useCallback(
    (calibration: BoardCalibrationData) => {
      const coords = BoardCoordinateSystem.fromCalibration(
        calibration,
        PHYGITAL_STAGE_WIDTH,
        PHYGITAL_STAGE_HEIGHT
      );
      if (!coords) return;
      boardCoordinateSystemRef.current = coords;
      applyBoardCoordinateTransform(coords);
      setArucoDetectedIds(calibration.detectedIds);
      setCalibrationStatus('calibrated');
      setCalibrationProgress(calibrationManagerRef.current.getProgress(arucoZoneModeRef.current));
      setMovementWarning(null);
      setArucoZoneActive(true);
      setArucoHadLockedOnce(true);
      wakePhygitalRenderRef.current?.();
    },
    [applyBoardCoordinateTransform, wakePhygitalRenderRef]
  );
  applyCalibrationLockRef.current = applyCalibrationLock;

  const recalibrateBoard = useCallback(() => {
    calibrationManagerRef.current.recalibrate(true);
    boardCoordinateSystemRef.current = null;
    manualOverrideQuadRef.current = null;
    phygitalFwdHomographyRef.current = null;
    phygitalInvHomographyRef.current = null;
    setCalibrationStatus('uncalibrated');
    setCalibrationProgress(calibrationManagerRef.current.getProgress(arucoZoneModeRef.current));
    setMovementWarning(null);
    setArucoDetectedIds([]);
    setArucoZoneActive(false);
    setPhygitalCamMenuOpen(false);
    setPhygitalMarkersOpen(false);
    const overlay = arucoOverlayCanvasRef.current;
    if (overlay) {
      const ctx = overlay.getContext('2d');
      ctx?.clearRect(0, 0, overlay.width, overlay.height);
    }
  }, []);
  recalibrateBoardRef.current = recalibrateBoard;

  const handleExitArSession = useCallback(() => {
    if (playModeRef.current === 'phygital') {
      calibrationManagerRef.current.recalibrate(true);
      clearCalibrationSession();
    }
    onBackRef.current();
  }, [onBackRef, playModeRef]);
  const handleExitArSessionRef = useRef(handleExitArSession);
  handleExitArSessionRef.current = handleExitArSession;

  const handleChangeArucoMode = useCallback((nextMode: ArucoDetectionMode) => {
    setArucoZoneMode(nextMode);
    if (!calibrationManagerRef.current.isCalibrated()) {
      calibrationManagerRef.current.recalibrate(false);
      setCalibrationStatus('uncalibrated');
      setCalibrationProgress(calibrationManagerRef.current.getProgress(nextMode));
    }
  }, []);

  const handleUpdateBoardConfig = useCallback((nextConfig: PhysicalBoardConfig) => {
    setBoardConfig(nextConfig);
    calibrationManagerRef.current.setBoardConfig(nextConfig);
  }, []);

  const stopPhygitalCamera = useCallback(() => {
    stopMediaStreamTracks(cameraStreamRef.current);
    cameraStreamRef.current = null;
    if (phygitalVideoRef.current) {
      phygitalVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setGreenSignalDetected(false);
    setVideoDimsLabel(null);
    multiCardTrackerRef.current.reset();
    trackedVisibleCardsRef.current = [];
    detectedCardArucoMarkersRef.current = [];
    setTrackedVisibleCodes([]);
    setSlotScanState('empty');
    setSlotStatusMessage(null);
    setMouseGrabbingCardCode(null);
    setDragTargetUi({
      dropTargetLabel: null,
      dropTargetValid: false,
    });
    recalibrateBoard();
  }, [recalibrateBoard, setDragTargetUi, setMouseGrabbingCardCode]);

  const startPhygitalCamera = useCallback(
    async (overrideDeviceId?: string, overridePreset?: CameraResolutionPreset) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError('Camera API unavailable in this browser.');
        return;
      }

      const prevStream = cameraStreamRef.current;
      cameraStreamRef.current = null;
      if (phygitalVideoRef.current) {
        phygitalVideoRef.current.srcObject = null;
      }
      setCameraBusy(true);
      setCameraError(null);
      setGreenSignalDetected(false);
      multiCardTrackerRef.current.reset();
      trackedVisibleCardsRef.current = [];
      detectedCardArucoMarkersRef.current = [];
      setTrackedVisibleCodes([]);
      setSlotScanState('empty');
      setSlotStatusMessage(null);

      try {
        const targetDevice =
          overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;
        const targetPreset = overridePreset ?? resolutionPreset;
        const { stream, activeDeviceId } = await requestSafeCameraStream({
          deviceId: targetDevice || undefined,
          preset: targetPreset,
          previousStream: prevStream,
        });

        cameraStreamRef.current = stream;
        if (activeDeviceId) {
          setSelectedDeviceId(activeDeviceId);
        }
        setCameraActive(true);
        setStreamVersion((v) => v + 1);

        const devices = await listVideoInputDevices();
        setCameraDevices(devices);
      } catch (err) {
        const { message } = describeCameraError(err);
        setCameraError(message);
        setCameraActive(false);
      } finally {
        setCameraBusy(false);
      }
    },
    [resolutionPreset, selectedDeviceId]
  );

  // Phygital setup: preload card templates, enumerate cameras, and adopt pre-acquired stream (or start camera)
  useEffect(() => {
    if (!isPhygital) return;
    let active = true;
    void loadPhysicalCardTemplates().then((list) => {
      if (active) cardTemplatesRef.current = list;
    });
    void listVideoInputDevices().then((devices) => {
      if (active && devices.length > 0) setCameraDevices(devices);
    });
    const onDeviceChange = () => {
      void listVideoInputDevices().then((devices) => {
        if (active) setCameraDevices(devices);
      });
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    if (isMediaStreamLive(initialCameraStream)) {
      cameraStreamRef.current = initialCameraStream;
      const trackDeviceId = initialCameraStream.getVideoTracks()[0]?.getSettings().deviceId;
      const resolvedDeviceId = initialCameraDeviceId ?? trackDeviceId;
      if (resolvedDeviceId) {
        setSelectedDeviceId(resolvedDeviceId);
      }
      setCameraError(null);
      setCameraActive(true);
      setStreamVersion((v) => v + 1);
    } else {
      void startPhygitalCamera();
    }

    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      stopMediaStreamTracks(cameraStreamRef.current);
      cameraStreamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPhygital]);

  // Keep projected calibrated board quad synced when browser resizes
  useEffect(() => {
    if (!isPhygital) return;
    const onWinResize = () => {
      if (boardCoordinateSystemRef.current) {
        applyBoardCoordinateTransform(boardCoordinateSystemRef.current);
      }
    };
    window.addEventListener('resize', onWinResize);
    return () => window.removeEventListener('resize', onWinResize);
  }, [isPhygital, applyBoardCoordinateTransform]);

  // Wake renderer & close secondary popovers when calibration lock toggles
  useEffect(() => {
    if (!isPhygital) return;
    if (arucoZoneActive) {
      wakePhygitalRenderRef.current?.();
    } else {
      setPhygitalCamMenuOpen(false);
      setPhygitalMarkersOpen(false);
    }
  }, [isPhygital, arucoZoneActive, wakePhygitalRenderRef]);

  // Continuous Canvas Fix video mirror loop
  useEffect(() => {
    if (!isPhygital || !cameraActive || !canvasMirror) return;
    let rafId = 0;
    const drawFrame = () => {
      const vid = phygitalVideoRef.current;
      const canvas = phygitalMirrorCanvasRef.current;
      if (vid && canvas && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        }
      }
      rafId = window.requestAnimationFrame(drawFrame);
    };
    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPhygital, cameraActive, canvasMirror, streamVersion]);

  // One-time ArUco board calibration + persistent gameplay card scanning & drift check
  useEffect(() => {
    if (!isPhygital || !cameraActive) return;
    const videoEl = phygitalVideoRef.current;
    if (!videoEl || !cameraStreamRef.current) return;

    videoEl.srcObject = cameraStreamRef.current;
    void videoEl.play().catch(() => {
      // Autoplay handled by muted playsInline
    });

    const drawArucoOverlay = (
      markers: DetectedArucoMarker[],
      zoneQuadNormalized: readonly [Point2D, Point2D, Point2D, Point2D] | null,
      locked: boolean
    ) => {
      const canvas = arucoOverlayCanvasRef.current;
      if (!canvas) return;
      const rootRect = rootElRef.current?.getBoundingClientRect();
      const viewportW = Math.max(1, Math.round(rootRect?.width || window.innerWidth));
      const viewportH = Math.max(1, Math.round(rootRect?.height || window.innerHeight));
      drawArucoCalibrationOverlay({
        canvas,
        videoEl,
        viewportW,
        viewportH,
        markers,
        cardMarkers: detectedCardArucoMarkersRef.current,
        zoneQuadNormalized,
        locked,
        isPlayerPrep: battlePhaseRef.current === 'player_prep',
        boardCoords: boardCoordinateSystemRef.current,
        occupiedArSlotKeys: occupiedArSlotKeysRef.current,
        hoveredArSlotId: hoveredArSlotIdRef.current,
        trackedVisibleCards: trackedVisibleCardsRef.current,
      });
    };

    let tickCount = 0;
    let greenStreak = 0;
    let checkedSessionRestore = false;
    let lastUiSlotState: CardSlotScannerState = 'empty';
    let lastUiSlotMessage: string | null = null;
    let lastTrackedCodesKey = '';
    let lastDrawnTrackedCount = 0;

    const runCalibratedCardSlotScan = (
      vid: HTMLVideoElement,
      arMaxDim = resolveRenderQuality(settingsRef.current.qualityPreset).arScanMaxDim
    ) => {
      if (!arucoZoneActiveRef.current) return;

      if (battlePhaseRef.current !== 'player_prep') {
        autoDeployedPlacedCodesRef.current.clear();
        autoDeployBlockedRetryAtRef.current.clear();
        hoveredArSlotIdRef.current = null;
        detectedCardArucoMarkersRef.current = [];
        if (
          trackedVisibleCardsRef.current.length > 0 ||
          lastDrawnTrackedCount > 0 ||
          lastTrackedCodesKey !== ''
        ) {
          multiCardTrackerRef.current.reset();
          trackedVisibleCardsRef.current = [];
          lastTrackedCodesKey = '';
          lastDrawnTrackedCount = 0;
          lastUiSlotState = 'empty';
          lastUiSlotMessage = null;
          setTrackedVisibleCodes([]);
          setSlotScanState('empty');
          setSlotStatusMessage(null);
          const cal = calibrationManagerRef.current.getCalibration();
          if (cal) {
            drawArucoOverlay([], cal.boardQuadNormalized, true);
          }
        }
        return;
      }

      const cardArucoMarkers = scanVideoFrameForCardArucoMarkers(vid, arMaxDim);
      detectedCardArucoMarkersRef.current = cardArucoMarkers;

      const frameScan =
        cardTemplatesRef.current.length > 0
          ? analyzeVideoFrameForCards(vid, cardTemplatesRef.current)
          : { detections: [], candidateCount: cardArucoMarkers.length, uncertainCount: 0 };

      const combinedDetections = [...frameScan.detections];
      const seenCodes = new Set(combinedDetections.map((d) => d.code));
      for (const marker of cardArucoMarkers) {
        if (seenCodes.has(marker.code)) continue;
        seenCodes.add(marker.code);
        combinedDetections.push({
          code: marker.code,
          quadNorm: marker.corners,
          centerNorm: marker.center,
          confidence: Math.max(0.86, marker.confidence),
          margin: 0.35,
        });
      }

      const step = multiCardTrackerRef.current.pushFrame(
        combinedDetections,
        performance.now(),
        frameScan.uncertainCount
      );
      trackedVisibleCardsRef.current = step.trackedCards;

      for (const removedCode of step.removedCodesThisFrame) {
        autoDeployedPlacedCodesRef.current.delete(removedCode);
        autoDeployBlockedRetryAtRef.current.delete(removedCode);
      }

      const trackedCodes = step.trackedCards.map((c) => c.code);
      const codesKey = trackedCodes.join(',');
      if (codesKey !== lastTrackedCodesKey) {
        lastTrackedCodesKey = codesKey;
        setTrackedVisibleCodes(trackedCodes);
      }

      for (const code of step.newlyRecognizedCodes) {
        scanPhysicalCodeRef.current?.(code);
      }

      let nextHoverSlotId: string | null = null;
      const activeCoords = boardCoordinateSystemRef.current;
      if (activeCoords) {
        const cfg = activeCoords.calibration.boardConfig;
        const nowScanMs = performance.now();
        for (const card of step.trackedCards) {
          const boardNorm = activeCoords.cameraNormToBoardNorm(card.centerNorm);
          if (!boardNorm) continue;
          const hoverHit = findPlacementSlotAtBoardNorm(boardNorm, cfg);
          if (hoverHit) {
            nextHoverSlotId = hoverHit.slot.id;
          }
          const retryAt = autoDeployBlockedRetryAtRef.current.get(card.code) ?? 0;
          if (!autoDeployedPlacedCodesRef.current.has(card.code) && nowScanMs >= retryAt) {
            const placeStatus = autoPlacePhysicalCardInSlotRef.current?.(card.code, boardNorm);
            if (placeStatus === 'placed' || placeStatus === 'already_deployed') {
              autoDeployedPlacedCodesRef.current.add(card.code);
              autoDeployBlockedRetryAtRef.current.delete(card.code);
            } else if (placeStatus === 'blocked') {
              autoDeployBlockedRetryAtRef.current.set(card.code, nowScanMs + 1500);
            }
          }
        }
      }
      const hoverChanged = hoveredArSlotIdRef.current !== nextHoverSlotId;
      hoveredArSlotIdRef.current = nextHoverSlotId;

      let nextState: CardSlotScannerState = 'empty';
      let nextMsg: string | null = null;
      if (step.trackedCards.length > 0) {
        nextState = 'locked';
        nextMsg = `Tracking ${trackedCodes.map((c) => `#${c}`).join(', ')} inside placement zone`;
      } else if (step.hasUncertainCandidates) {
        nextState = 'uncertain';
        nextMsg = 'Uncertain card — align printed 1"×1.5" card inside placement slot.';
      } else if (frameScan.candidateCount > 0) {
        nextState = 'detecting';
        nextMsg = 'Reading card number...';
      }

      if (nextState !== lastUiSlotState || nextMsg !== lastUiSlotMessage) {
        lastUiSlotState = nextState;
        lastUiSlotMessage = nextMsg;
        setSlotScanState(nextState);
        setSlotStatusMessage(nextMsg);
      }

      if (
        step.trackedCards.length > 0 ||
        lastDrawnTrackedCount > 0 ||
        hoverChanged ||
        arucoOverlayCanvasRef.current !== null
      ) {
        lastDrawnTrackedCount = step.trackedCards.length;
        const cal = calibrationManagerRef.current.getCalibration();
        if (cal) {
          drawArucoOverlay([], cal.boardQuadNormalized, true);
        }
      }

      if (step.hasUncertainCandidates && nextMsg) {
        setPhygitalNotice({
          message: nextMsg,
          kind: 'error',
        });
      }
    };

    const timer = window.setInterval(() => {
      const vid = phygitalVideoRef.current;
      if (!vid) return;
      tickCount++;
      const now = performance.now();
      const arMaxDim = resolveRenderQuality(settingsRef.current.qualityPreset).arScanMaxDim;

      if (manualOverrideQuadRef.current) {
        if (boardCoordinateSystemRef.current) {
          applyBoardCoordinateTransform(boardCoordinateSystemRef.current);
        }
        if (tickCount % 2 === 0) {
          runCalibratedCardSlotScan(vid, arMaxDim);
        }
        return;
      }

      if (tickCount % 2 === 0) {
        const health = sampleVideoFrameHealth(vid);
        if (health) {
          setVideoDimsLabel(`${health.width}×${health.height}`);
          if (health.isUniformGreen) {
            greenStreak += 1;
            if (greenStreak >= 4) setGreenSignalDetected(true);
          } else {
            greenStreak = 0;
            setGreenSignalDetected(false);
          }
        }
      }

      const manager = calibrationManagerRef.current;

      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        const cameraMeta = extractCameraCalibrationMeta(vid, selectedDeviceIdRef.current);

        if (!checkedSessionRestore && !manager.isCalibrated()) {
          checkedSessionRestore = true;
          const restored = manager.restoreFromSession(cameraMeta);
          if (restored) {
            applyCalibrationLock(restored);
            drawArucoOverlay([], restored.boardQuadNormalized, true);
            return;
          }
        }

        if (!manager.isCalibrated()) {
          const scanRes = scanVideoFrameForAllAruco(vid, arucoZoneModeRef.current, arMaxDim);
          detectedCardArucoMarkersRef.current = scanRes.cardMarkers;
          const result = manager.pushCalibrationScan(
            scanRes,
            cameraMeta,
            arucoZoneModeRef.current,
            now
          );
          setArucoDetectedIds(result.progress.detectedIds);
          setCalibrationStatus(result.progress.status);
          setCalibrationProgress(result.progress);

          if (result.lockedNow && result.calibration) {
            applyCalibrationLock(result.calibration);
            drawArucoOverlay([], result.calibration.boardQuadNormalized, true);
          } else {
            drawArucoOverlay(scanRes.markers, scanRes.zone?.quad ?? null, false);
          }
          return;
        }

        if (tickCount % 8 === 0) {
          const passiveDim = Math.min(480, arMaxDim);
          const passiveScan = scanVideoFrameForArucoZone(vid, arucoZoneModeRef.current, passiveDim);
          const movement = manager.checkForMovement(passiveScan, cameraMeta);
          if (movement.moved && movement.reason) {
            setCalibrationStatus('recalibration_suggested');
            setMovementWarning(movement.reason);
          }
        }
      }

      if (tickCount % 2 === 0) {
        runCalibratedCardSlotScan(vid, arMaxDim);
      }
    }, 95);

    return () => window.clearInterval(timer);
  }, [
    isPhygital,
    cameraActive,
    streamVersion,
    applyBoardCoordinateTransform,
    applyCalibrationLock,
    autoPlacePhysicalCardInSlotRef,
    battlePhaseRef,
    occupiedArSlotKeysRef,
    rootElRef,
    scanPhysicalCodeRef,
    setPhygitalNotice,
    settingsRef,
  ]);

  return {
    phygitalCamMenuOpen,
    setPhygitalCamMenuOpen,
    phygitalMarkersOpen,
    setPhygitalMarkersOpen,
    cameraActive,
    cameraBusy,
    cameraError,
    cameraDevices,
    selectedDeviceId,
    setSelectedDeviceId,
    resolutionPreset,
    setResolutionPreset,
    canvasMirror,
    setCanvasMirror,
    greenSignalDetected,
    videoDimsLabel,
    arucoZoneMode,
    setArucoZoneMode,
    arucoZoneActive,
    arucoHadLockedOnce,
    arucoDetectedIds,
    boardConfig,
    calibrationStatus,
    setCalibrationStatus,
    calibrationProgress,
    movementWarning,
    setMovementWarning,
    phygitalStageCssTransform,
    slotScanState,
    slotStatusMessage,
    trackedVisibleCodes,
    phygitalVideoRef,
    phygitalMirrorCanvasRef,
    arucoOverlayCanvasRef,
    trackedVisibleCardsRef,
    detectedCardArucoMarkersRef,
    calibrationManagerRef,
    arucoZoneActiveRef,
    arucoZoneModeRef,
    selectedDeviceIdRef,
    phygitalInvHomographyRef,
    manualOverrideQuadRef,
    applyCalibrationLockRef,
    recalibrateBoardRef,
    handleExitArSessionRef,
    handleExitArSession,
    recalibrateBoard,
    handleChangeArucoMode,
    handleUpdateBoardConfig,
    stopPhygitalCamera,
    startPhygitalCamera,
  };
}
