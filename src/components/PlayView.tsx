import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AlertTriangle, ArrowLeft, CameraOff, RefreshCw, X } from 'lucide-react';
import { playClickSfx, playPurchaseSfx } from '../game/audio';
import type { GameSettings, PlayMode } from '../game/types';
import { UI_ICONS } from '../game/uiIcons';
import {
  DEPLOYMENT_GROUND_Y,
  PLAYER_DEPLOYMENT_ZONE,
  PLAYER_ISLAND_COUNT,
  WEST_ISLAND_THEMES,
  generateSideIslandVoxelWorld,
  type IslandSlotIndex,
} from '../game/voxelWorld';
import { createFloatingIslandMonuments } from '../game/islandMonuments';
import {
  clearBuildingSlot,
  createBattleLanes,
  getLaneAtPosition,
  type LaneIndex,
} from '../game/lanes';
import { createVoxelBuilding, type BuildingId, type VoxelBuildingVisual } from '../game/voxelBuildings';
import {
  createUnitModel,
  supportsFullCombatAnimations,
  type UnitAnimationState,
  type UnitFaction,
  type UnitId,
  type UnitLodLevel,
  type UnitVisual,
} from '../game/units';
import {
  createCardDropZone3D,
  DROP_ZONE_UNIT_STAND_Y,
  type DropZoneSlotCategory,
} from '../game/cardDropZone3d';
import { createCardRack3D } from '../game/cardRack3d';
import { createCardBox3D, createCardPickFlightPool } from '../game/cardBox3d';
import { createShopCabinet3D } from '../game/shopCabinet3d';
import {
  createPlayerHandModel,
  evaluateCursorHandPose,
  type CursorHandMode,
} from '../game/voxelPlayerHand';
import {
  activateMythicSkill,
  applyHandEquipmentToUnit,
  applyStagedScanPickupEquipmentToUnit,
  BASE_TURN_PEARL_GRANT,
  cancelStagedScanPickup,
  createEmptyDropZoneSlots,
  createEmptyMakerSlots,
  createEmptyToolFoodSlots,
  createLaneBattleState,
  createSeededRng,
  DEFAULT_SQUAD_FORMATION,
  deployDropZoneSlotUnit,
  deployHandCardDirectToMap,
  deployMythicHero,
  deployStagedScanPickupToMap,
  drawCardFromBox,
  DROP_ZONE_TOTAL_SLOTS,
  evaluateDigitalCardConfirmation,
  evaluatePhygitalPickupConfirmation,
  finishPlayerPrep,
  getBattleLaneGroundY,
  getDropZoneSlot,
  getEffectiveUnitCost,
  getLaneBattleHudSnapshot,
  KEEP_MAX_HP,
  MAX_CARD_BOX_SIZE,
  MAX_PEARLS,
  placeMakerCardInSlot,
  placePhygitalPickupInSlot,
  PLAYER_MAX_HP,
  PLAYER_PREP_DURATION_SEC,
  previewFormationSpawnPads,
  putCardInSlotAndSpawnToMap,
  putEquipmentCardInToolFoodSlot,
  repositionPlayerUnitInZone,
  ROUND_CARD_BOX_GRANT,
  scanPhysicalCardCode,
  selectStagedScanPickup,
  setSquadFormation,
  SHOP_SLOT_COUNT,
  STARTING_PEARLS,
  stepLaneBattle,
  switchPlayerIsland,
  type CardDeployConfirmationPreview,
  type CardDropZoneSlot,
  type DeployedMythicHudState,
  type EquipItemFailureReason,
  type LaneBattleHudSnapshot,
  type LaneUnitEntity,
  type PhygitalScanFailureReason,
  type SquadFormationId,
} from '../game/laneBattle';
import {
  analyzeVideoFrameForCards,
  loadPhysicalCardTemplates,
  MultiCardNumberTracker,
  type CardSlotScannerState,
  type PhysicalCardTemplate,
  type TrackedVisibleCard,
} from '../game/phygitalCardScanner';
import {
  applyHomography,
  mapVideoNormalizedQuadToViewportPx,
  scanVideoFrameForAllAruco,
  scanVideoFrameForArucoZone,
  scanVideoFrameForCardArucoMarkers,
  type ArucoDetectionMode,
  type DetectedArucoMarker,
  type DetectedCardArucoMarker,
  type HomographyMatrix3x3,
  type Point2D,
} from '../game/arucoDetector';
import {
  BoardCoordinateSystem,
  CalibrationSessionManager,
  buildArPlacementZoneLayout,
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
} from '../game/ar';
import { describeCameraError, isMediaStreamLive } from '../game/cameraStream';
import {
  ALL_EQUIPMENT_IDS,
  checkUnitEquipmentCompatibility,
  getEquipmentDefinition,
  isEquipmentCardId,
  type BattleCardId,
  type EquipmentCardId,
} from '../game/equipment';
import { createEquipmentModel, type EquipmentVisual } from '../game/voxelEquipment';
import { createVoxelHealthBarPool } from '../game/voxelHealthBar';
import {
  createMythicUnitVisualAdapter,
  getPlayableUnitMeta,
  isMythicHeroId,
  type MythicHeroId,
  type PlayableUnitId,
} from '../game/mythicHeroes';
import {
  BATTLE_BOARD_YAW,
  BATTLE_BUILDING_CAM_POS,
  BATTLE_BUILDING_LOOK_AT,
  BATTLE_WEST_ISLAND_CENTER_X,
  BOARD_TURN_DURATION,
  BRIDGE_REVEAL_DELAY,
  BRIDGE_REVEAL_DURATION,
  CAMERA_FOV,
  CARD_TRAY_Z_OFFSET,
  CLOUD_TRANSITION_CLOSE_SEC,
  CLOUD_TRANSITION_HOLD_SEC,
  DEFAULT_CAMERA_Y,
  DEFAULT_CAMERA_Z,
  EAST_SKY_FALL_DELAY,
  EAST_SKY_FALL_DURATION,
  EAST_SKY_FALL_START_Y,
  PREP_BOARD_YAW,
  PREP_DECK_CAM_POS,
  PREP_DECK_LOOK_AT,
  PREP_DEFAULT_CAMERA_Y,
  PREP_DEFAULT_CAMERA_Z,
  PREP_PITCH_RATIO,
  PREP_WEST_ISLAND_CENTER_X,
  PREP_WEST_ISLAND_LIFT_Y,
  PREP_WEST_ISLAND_SCALE,
  TABLE_PITCH_RATIO,
  TAN_HALF_FOV,
  clampPlayCameraState,
  createAnimatedSkyBridgeBundle,
  createFiveFaceBoxGeometry,
  createIslandDeploymentZone,
  createIslandWorldBundle,
  createSparkAndProjectilePools,
  detectSoftwareGl,
  evaluateCloudTransition,
  evaluateSkyFallOffsetY,
  isBattlePostRotationCameraActive,
  mapBoardToWestIslandLogicalXZ,
  mapWestIslandLogicalToBoard,
  type IslandMeshBundle,
} from '../game/playSceneHelpers';
import {
  DECK_ELIGIBLE_UNITS,
  deriveBattleSetupFromPlayerDeck,
  derivePhygitalCardPoolFromPlayerDeck,
  loadPlayerDeck,
  type PlayerDeckConfig,
} from '../game/deck';
import {
  getUnitTacticalProfile,
  type SelectablePlayUnitId,
} from '../game/unitTacticalCodex';
import { createUnitPortraitStudio, type UnitPortraitStudio } from '../game/unitPortraits';
import { BOARD_CORNER_MARKERS } from '../game/aruco';
import { ArucoSvgGraphic } from './ArucoMarkersView';
import { PlayLoadingScreen } from './PlayLoadingScreen';
import {
  BattleCloudTransition,
  type BattleCloudTransitionHandle,
} from './play/BattleCloudTransition';
import { ArucoMarkersDialog, PhygitalArGate } from './play/PhygitalArGate';
import { ArucoCardMeshOverlay } from './play/ArucoCardMeshOverlay';
import { DeployConfirmModal } from './play/DeployConfirmModal';
import {
  PhygitalCardStagingDock,
  PhygitalFloatingDragCard,
} from './play/PhygitalCardStagingDock';
import {
  CraftingHpPips,
  PhygitalPrepBottomBar,
  PlayBattleHud,
  type ArmedMythicTargetStep,
} from './play/PlayBattleHud';
import {
  MatchOutcomeModal,
  PrepHeadTiltControls,
  UnitInspectControlsBar,
  type PrepCameraView,
} from './play/PlayOverlayBars';
import { resolveRenderQuality, resolveRenderQualityProfile } from '../game/qualityProfile';
import { sharedMultiplayerClient } from '../game/multiplayerClient';
import {
  applyServerBattleFrameToClientState,
  buildPerspectiveBattleFrame,
  applyOpponentMultiplayerPrepAndStartBattle,
  serializeLocalPlayerPrep,
} from '../game/multiplayerSync';
import type { MultiplayerSessionConfig } from '../game/multiplayerTypes';

interface PlayViewProps {
  playMode?: PlayMode;
  settings: GameSettings;
  playerDeck?: PlayerDeckConfig;
  initialCameraStream?: MediaStream | null;
  initialCameraDeviceId?: string;
  multiplayerSession?: MultiplayerSessionConfig | null;
  onBack: () => void;
}

const _warriorPos = new THREE.Vector3();
const _topCamPos = new THREE.Vector3();
const _sideCamPos = new THREE.Vector3();
const _topLookAt = new THREE.Vector3();
const _sideLookAt = new THREE.Vector3();
const _blendLookAt = new THREE.Vector3();
const _topUp = new THREE.Vector3(0, 1, 0);
const _flatUp = new THREE.Vector3(0, 0, -1);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _blendUp = new THREE.Vector3();
const PHYGITAL_DECK_LOOK_AT = new THREE.Vector3(0, -20.6, 185.75);
const _phygitalDeckCamPos = new THREE.Vector3(0, 128, 185.75);

const PHYGITAL_STAGE_WIDTH = 1200;
const PHYGITAL_STAGE_HEIGHT = 928;

type PendingDeployTarget =
  | { kind: 'digital_map'; handIdx: number; worldX?: number; worldZ?: number }
  | { kind: 'digital_slot'; handIdx: number; sectionIndex: number; slotIndex?: number }
  | { kind: 'digital_equip'; handIdx: number; targetUnitUid: string }
  | { kind: 'digital_mythic'; mythicId: MythicHeroId }
  | { kind: 'phygital_map'; code: string; worldX?: number; worldZ?: number }
  | { kind: 'phygital_slot'; code: string; sectionIndex: number; slotIndex: number }
  | { kind: 'phygital_equip'; code: string; targetUnitUid: string };

interface PendingDeployUiState extends CardDeployConfirmationPreview {
  targetLabel: string;
  blockerText: string | null;
}

function getPhygitalSlotAreaCamY(viewW: number, viewH: number): number {
  const aspect = Math.max(0.5, viewW / Math.max(1, viewH));
  const distZ = (85.5 / 0.88) / (2 * TAN_HALF_FOV);
  const distX = (111.0 / 0.88) / (2 * TAN_HALF_FOV * aspect);
  return -20.7 + Math.max(distZ, distX);
}
const _pointerNdc = new THREE.Vector2();
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _unitSphere = new THREE.Sphere();
const _unitWorldPos = new THREE.Vector3();
const _hbWorldTmp = new THREE.Vector3();

function getBattleCardDisplayName(cardId: BattleCardId): string {
  if (isEquipmentCardId(cardId)) {
    return getEquipmentDefinition(cardId).name;
  }
  return getPlayableUnitMeta(cardId).name;
}

export const PlayView: React.FC<PlayViewProps> = ({
  playMode = 'digital',
  settings,
  playerDeck,
  initialCameraStream = null,
  initialCameraDeviceId,
  multiplayerSession = null,
  onBack,
}) => {
  const isPhygital = playMode === 'phygital';
  const playModeRef = useRef<PlayMode>(playMode);
  playModeRef.current = playMode;
  const multiplayerSessionRef = useRef<MultiplayerSessionConfig | null>(multiplayerSession);
  multiplayerSessionRef.current = multiplayerSession;

  const resolvedPlayerDeck = useMemo(
    () => playerDeck ?? loadPlayerDeck(),
    [playerDeck]
  );
  const initialDeckSetup = useMemo(
    () => deriveBattleSetupFromPlayerDeck(resolvedPlayerDeck),
    [resolvedPlayerDeck]
  );
  const initialPhygitalDeckCards = useMemo(
    () => derivePhygitalCardPoolFromPlayerDeck(resolvedPlayerDeck),
    [resolvedPlayerDeck]
  );
  const initialDeckSetupRef = useRef(initialDeckSetup);
  initialDeckSetupRef.current = initialDeckSetup;
  const initialPhygitalDeckCardsRef = useRef(initialPhygitalDeckCards);
  initialPhygitalDeckCardsRef.current = initialPhygitalDeckCards;

  const rootElRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cloudTransitionRef = useRef<BattleCloudTransitionHandle | null>(null);
  const settingsRef = useRef(settings);
  const onBackRef = useRef(onBack);
  const exitInspectRef = useRef<(() => void) | null>(null);
  const toggleEyesRef = useRef<(() => void) | null>(null);
  const setInspectAngleRef = useRef<((preset: 'front' | 'side' | 'back') => void) | null>(null);
  const setInspectAnimRef = useRef<((anim: UnitAnimationState | 'live') => void) | null>(null);
  const finishPlayerPrepRef = useRef<(() => void) | null>(null);
  const resetBattleRef = useRef<(() => void) | null>(null);
  const switchIslandRef = useRef<((index: IslandSlotIndex) => void) | null>(null);
  const setSquadFormationRef = useRef<((formation: SquadFormationId) => void) | null>(null);
  const startCardDragRef = useRef<((handIndex: number, clientX: number, clientY: number) => void) | null>(null);
  const selectCardForSlotRef = useRef<((handIndex: number) => void) | null>(null);
  const setPrepCameraViewRef = useRef<((view: PrepCameraView) => void) | null>(null);
  const deployMythicRef = useRef<((mythicId: MythicHeroId) => void) | null>(null);
  const triggerMythicSkillRef = useRef<((mythic: DeployedMythicHudState) => void) | null>(null);
  const syncDropZoneTexturesRef = useRef<(() => void) | null>(null);
  const scanPhysicalCodeRef = useRef<((code: string) => boolean) | null>(null);
  const autoPlacePhysicalCardInSlotRef = useRef<
    ((code: string, boardNorm: Point2D) => 'placed' | 'already_deployed' | 'blocked' | 'outside') | null
  >(null);
  const occupiedArSlotKeysRef = useRef<Set<string>>(new Set());
  const autoDeployedPlacedCodesRef = useRef<Set<string>>(new Set());
  const autoDeployBlockedRetryAtRef = useRef<Map<string, number>>(new Map());
  const hoveredArSlotIdRef = useRef<string | null>(null);
  const selectStagedPickupRef = useRef<((code: string) => boolean) | null>(null);
  const cancelStagedPickupRef = useRef<((code?: string) => void) | null>(null);
  const deployStagedPickupRef = useRef<((worldX?: number, worldZ?: number, code?: string) => boolean) | null>(null);
  const pendingDeployTargetRef = useRef<PendingDeployTarget | null>(null);
  const confirmPendingDeployRef = useRef<(() => boolean) | null>(null);
  const cancelPendingDeployRef = useRef<(() => void) | null>(null);
  const triggerPendingArRef = useRef<((code?: string) => boolean) | null>(null);
  const portraitUrlsRef = useRef<Partial<Record<BattleCardId, string>>>({});

  const [assetsReady, setAssetsReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStage, setLoadStage] = useState('Preparing Sanctuary...');
  const [loadDetail, setLoadDetail] = useState<string | undefined>(undefined);
  const [webglLost, setWebglLost] = useState(false);
  const [inspectingCharacter, setInspectingCharacter] = useState(false);
  const [inspectedName, setInspectedName] = useState<string | null>(null);
  const [inspectedEquippedLabel, setInspectedEquippedLabel] = useState<string | null>(null);
  const [eyesClosed, setEyesClosed] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState<SelectablePlayUnitId>('magsasaka');
  const [selectedFaction, setSelectedFaction] = useState<UnitFaction>('allies');
  const [inspectAnimState, setInspectAnimState] = useState<UnitAnimationState | 'live'>('live');
  const [selectedHandIndex, setSelectedHandIndex] = useState<number | null>(null);
  const [pickedDropSlot, setPickedDropSlot] = useState<{ sectionIndex: number; slotIndex: number } | null>(null);
  const [draggingHandCard, setDraggingHandCard] = useState<{ handIndex: number; unitId: BattleCardId; x: number; y: number } | null>(null);
  const [dropZoneStatusHint, setDropZoneStatusHint] = useState<string | null>(null);
  const [phygitalNotice, setPhygitalNotice] = useState<{
    message: string;
    kind: 'info' | 'success' | 'error';
  } | null>(null);
  const [prepCameraView, setPrepCameraView] = useState<PrepCameraView>('board');
  const [phygitalCamMenuOpen, setPhygitalCamMenuOpen] = useState(false);
  const [phygitalMarkersOpen, setPhygitalMarkersOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [battlePaused, setBattlePaused] = useState(false);
  const [armedMythicSkill, setArmedMythicSkill] = useState<ArmedMythicTargetStep | null>(null);
  const [pendingDeployUi, setPendingDeployUi] = useState<PendingDeployUiState | null>(null);
  const [arPreviewActive, setArPreviewActive] = useState(false);

  // Phygital camera + ArUco screen-zone gating state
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
  const [, setPortraitRevision] = useState(0);
  const [slotScanState, setSlotScanState] = useState<CardSlotScannerState>('empty');
  const [slotStatusMessage, setSlotStatusMessage] = useState<string | null>(null);
  const [trackedVisibleCodes, setTrackedVisibleCodes] = useState<string[]>([]);
  const [mouseGrabbingCardCode, setMouseGrabbingCardCode] = useState<string | null>(null);
  const [dragTargetUi, setDragTargetUi] = useState<{
    dropTargetLabel: string | null;
    dropTargetValid: boolean;
  }>({
    dropTargetLabel: null,
    dropTargetValid: false,
  });

  const phygitalVideoRef = useRef<HTMLVideoElement | null>(null);
  const phygitalMirrorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arucoOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const floatingDragCardElRef = useRef<HTMLDivElement | null>(null);
  const latestDragPosRef = useRef<Point2D>({ x: -9999, y: -9999 });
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
  const evaluateStageDragHoverRef = useRef<
    ((clientX: number, clientY: number) => { valid: boolean; label: string }) | null
  >(null);
  const commitStageDragDropRef = useRef<
    ((clientX: number, clientY: number) => boolean) | null
  >(null);
  const calibrationManagerRef = useRef<CalibrationSessionManager>(
    new CalibrationSessionManager({ boardConfig: DEFAULT_PHYSICAL_BOARD_CONFIG })
  );
  const boardCoordinateSystemRef = useRef<BoardCoordinateSystem | null>(null);
  const arucoZoneActiveRef = useRef(false);
  const assetsReadyRef = useRef(false);
  const arucoZoneModeRef = useRef<ArucoDetectionMode>('four_corner');
  const selectedDeviceIdRef = useRef(selectedDeviceId);
  const phygitalInvHomographyRef = useRef<HomographyMatrix3x3 | null>(null);
  const phygitalFwdHomographyRef = useRef<HomographyMatrix3x3 | null>(null);
  const manualOverrideQuadRef = useRef<{
    quad: [Point2D, Point2D, Point2D, Point2D];
    detectedIds: readonly (0 | 1 | 2 | 3)[];
  } | null>(null);
  const wakePhygitalRenderRef = useRef<(() => void) | null>(null);
  const applyCalibrationLockRef = useRef<((calibration: BoardCalibrationData) => void) | null>(null);
  const recalibrateBoardRef = useRef<(() => void) | null>(null);

  arucoZoneActiveRef.current = arucoZoneActive;
  assetsReadyRef.current = assetsReady;
  arucoZoneModeRef.current = arucoZoneMode;
  selectedDeviceIdRef.current = selectedDeviceId;
  const [battleHud, setBattleHud] = useState<LaneBattleHudSnapshot>(() => ({
    playMode,
    pearls: STARTING_PEARLS,
    maxPearls: MAX_PEARLS,
    turnPearlGrant: BASE_TURN_PEARL_GRANT,
    westKeepHp: KEEP_MAX_HP,
    westKeepMaxHp: KEEP_MAX_HP,
    eastKeepHp: KEEP_MAX_HP,
    eastKeepMaxHp: KEEP_MAX_HP,
    playerHp: PLAYER_MAX_HP,
    playerMaxHp: PLAYER_MAX_HP,
    enemyHp: PLAYER_MAX_HP,
    enemyMaxHp: PLAYER_MAX_HP,
    round: 1,
    phase: 'player_prep',
    prepSecLeft: PLAYER_PREP_DURATION_SEC,
    firstAttacker: null,
    activeAttacker: null,
    nextPrepSide: null,
    pendingBuffChoices: null,
    buffDraftSecLeft: 0,
    shopAvailable: true,
    shopSlotCount: SHOP_SLOT_COUNT,
    activeBuffs: [],
    enemyActiveBuffs: [],
    lastEnemyBuff: null,
    costMultiplier: 1,
    outcome: 'ongoing',
    hand: initialDeckSetup.battleDeck.slice(0, 5),
    handCardCodes: initialDeckSetup.battleDeck
      .slice(0, 5)
      .map((_, idx) => String(idx + 1).padStart(3, '0')),
    nextCard: initialDeckSetup.battleDeck[5] ?? null,
    cardBox: initialDeckSetup.battleDeck.slice(5, 5 + MAX_CARD_BOX_SIZE),
    cardBoxCount: Math.min(MAX_CARD_BOX_SIZE, Math.max(0, initialDeckSetup.battleDeck.length - 5)),
    roundCardGrant: ROUND_CARD_BOX_GRANT,
    emptyHandSlots: 0,
    deck: initialDeckSetup.battleDeck,
    dropZoneSlots: createEmptyDropZoneSlots(),
    makerSlots: createEmptyMakerSlots(),
    toolFoodSlots: createEmptyToolFoodSlots(),
    builtCount: 0,
    alliesAlive: 0,
    enemiesAlive: 0,
    activeWestIsland: initialDeckSetup.selectedIslands[0] ?? 0,
    activeEastIsland: 0,
    nextSpawnPointIndex: 0,
    activeFormation: DEFAULT_SQUAD_FORMATION,
    westIslands: initialDeckSetup.selectedIslands.map((islIdx) => {
      const theme = WEST_ISLAND_THEMES[islIdx] ?? WEST_ISLAND_THEMES[0];
      return {
        index: theme.index,
        name: theme.name,
        subtitle: theme.subtitle,
        accentHex: theme.accentHex,
        unitCount: 0,
        hasBuilding: false,
        buildingId: null,
        buildingInProgress: false,
      };
    }),
    mythicalReserve: [...initialDeckSetup.mythicalIds],
    deployedMythics: [],
    battleUnitProfiles: [],
    phygitalHand: isPhygital
      ? initialPhygitalDeckCards.slice(0, 5).map((entry, idx) => ({
          code: String(idx + 1).padStart(3, '0'),
          cardId: entry.cardId,
          category: entry.category,
        }))
      : [null, null, null, null, null],
    phygitalDrawCount: isPhygital ? Math.max(0, initialPhygitalDeckCards.length - 5) : 0,
    phygitalDiscardCount: 0,
    activeScanPickup: null,
    stagedScanPickups: [],
    isMultiplayer: Boolean(multiplayerSession),
  }));

  const selectedHandIndexRef = useRef<number | null>(selectedHandIndex);
  const pickedDropSlotRef = useRef<{ sectionIndex: number; slotIndex: number } | null>(pickedDropSlot);
  const prepCameraViewRef = useRef<PrepCameraView>(prepCameraView);
  const shopOpenRef = useRef(shopOpen);
  const battlePausedRef = useRef(battlePaused);
  const pendingBuffChoicesRef = useRef(battleHud.pendingBuffChoices);
  const battlePhaseRef = useRef(battleHud.phase);
  const activeWestIslandRef = useRef<IslandSlotIndex>(battleHud.activeWestIsland);
  const westIslandOrderRef = useRef<readonly IslandSlotIndex[]>(initialDeckSetup.selectedIslands);
  const armedMythicSkillRef = useRef<ArmedMythicTargetStep | null>(armedMythicSkill);
  const hintTimerRef = useRef<number | null>(null);
  selectedHandIndexRef.current = selectedHandIndex;
  pickedDropSlotRef.current = pickedDropSlot;
  prepCameraViewRef.current = prepCameraView;
  shopOpenRef.current = shopOpen;
  battlePausedRef.current = battlePaused;
  pendingBuffChoicesRef.current = battleHud.pendingBuffChoices;
  battlePhaseRef.current = battleHud.phase;
  activeWestIslandRef.current = battleHud.activeWestIsland;
  westIslandOrderRef.current = battleHud.westIslands.map((w) => w.index);
  armedMythicSkillRef.current = armedMythicSkill;

  useEffect(() => {
    if (
      battleHud.phase !== 'player_prep' ||
      battleHud.pendingBuffChoices !== null ||
      battleHud.outcome !== 'ongoing'
    ) {
      setShopOpen(false);
    }
    if (battleHud.phase !== 'battle' || battleHud.outcome !== 'ongoing') {
      setArmedMythicSkill(null);
    }
  }, [battleHud.phase, battleHud.pendingBuffChoices, battleHud.outcome]);

  const flashDropZoneHint = useCallback((msg: string) => {
    setDropZoneStatusHint(msg);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setDropZoneStatusHint(null);
    }, 2400);
  }, []);
  const flashDropZoneHintRef = useRef(flashDropZoneHint);
  flashDropZoneHintRef.current = flashDropZoneHint;

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  const portraitStudioRef = useRef<UnitPortraitStudio | null>(null);
  useEffect(() => {
    const studio = portraitStudioRef.current;
    if (!studio || !assetsReady) return;

    const needed = new Set<BattleCardId>();
    for (const id of battleHud.hand) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.cardBox) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.deck) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.mythicalReserve) {
      if (id) needed.add(id);
    }
    for (const m of battleHud.deployedMythics) {
      needed.add(m.unitId);
    }
    for (const p of battleHud.battleUnitProfiles) {
      needed.add(p.unitId);
    }
    for (const s of battleHud.dropZoneSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    for (const s of battleHud.makerSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    for (const s of battleHud.toolFoodSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    if (battleHud.activeScanPickup?.cardId) {
      needed.add(battleHud.activeScanPickup.cardId);
    }
    for (const staged of battleHud.stagedScanPickups) {
      needed.add(staged.cardId);
    }
    if (battleHud.nextCard) needed.add(battleHud.nextCard);
    let changed = false;
    for (const cardId of needed) {
      if (portraitUrlsRef.current[cardId]) continue;
      const url = studio.renderUnitPortrait(cardId);
      if (url) {
        portraitUrlsRef.current[cardId] = url;
        changed = true;
      }
    }
    if (changed) {
      syncDropZoneTexturesRef.current?.();
      setPortraitRevision((r) => r + 1);
    }
  }, [
    assetsReady,
    battleHud.hand,
    battleHud.nextCard,
    battleHud.cardBox,
    battleHud.deck,
    battleHud.mythicalReserve,
    battleHud.deployedMythics,
    battleHud.battleUnitProfiles,
    battleHud.dropZoneSlots,
    battleHud.makerSlots,
    battleHud.toolFoodSlots,
    battleHud.activeScanPickup?.cardId,
    battleHud.stagedScanPickups,
  ]);

  useEffect(() => {
    return () => {
      portraitStudioRef.current?.dispose();
      portraitStudioRef.current = null;
    };
  }, []);

  const applyBoardCoordinateTransform = useCallback(
    (coords: BoardCoordinateSystem | null) => {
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
    },
    []
  );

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
    [applyBoardCoordinateTransform]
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
  }, []);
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
  }, [recalibrateBoard]);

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
      // Fallback for direct URL autostart or entry without a live pre-acquired stream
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

  // Keep projected calibrated board quad synced when browser resizes (without needing markers)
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

  // Wake renderer & reset frame timer whenever ArUco zone becomes visible again
  useEffect(() => {
    if (!isPhygital) return;
    if (arucoZoneActive) {
      wakePhygitalRenderRef.current?.();
    } else {
      setPhygitalCamMenuOpen(false);
      setPhygitalMarkersOpen(false);
    }
  }, [isPhygital, arucoZoneActive]);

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

  // One-time ArUco board calibration + persistent gameplay card scanning & optional drift check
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
      const vpW = Math.max(1, Math.round(rootRect?.width || window.innerWidth));
      const vpH = Math.max(1, Math.round(rootRect?.height || window.innerHeight));
      if (canvas.width !== vpW || canvas.height !== vpH) {
        canvas.width = vpW;
        canvas.height = vpH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, vpW, vpH);

      const vidW = videoEl.videoWidth > 0 ? videoEl.videoWidth : vpW;
      const vidH = videoEl.videoHeight > 0 ? videoEl.videoHeight : vpH;

      if (!locked) {
        // Draw per-marker outlines & ID tags ONLY during initial calibration
        for (const m of markers) {
          const pts = mapVideoNormalizedQuadToViewportPx(m.corners, vidW, vidH, vpW, vpH, 'contain');
          ctx.strokeStyle = '#3CC896';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.lineTo(pts[2].x, pts[2].y);
          ctx.lineTo(pts[3].x, pts[3].y);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = 'rgba(11, 14, 19, 0.86)';
          ctx.fillRect(pts[0].x - 2, pts[0].y - 22, 46, 18);
          ctx.fillStyle = '#8BEEC8';
          ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(`ID ${m.markerId}`, pts[0].x + 4, pts[0].y - 9);
        }

        for (const cm of detectedCardArucoMarkersRef.current) {
          const pts = mapVideoNormalizedQuadToViewportPx(cm.corners, vidW, vidH, vpW, vpH, 'contain');
          ctx.strokeStyle = '#F0C86E';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.lineTo(pts[2].x, pts[2].y);
          ctx.lineTo(pts[3].x, pts[3].y);
          ctx.closePath();
          ctx.stroke();
        }
      }

      if (zoneQuadNormalized) {
        const zonePx = mapVideoNormalizedQuadToViewportPx(
          zoneQuadNormalized,
          vidW,
          vidH,
          vpW,
          vpH,
          'contain'
        );
        ctx.strokeStyle = locked ? 'rgba(229, 184, 92, 0.42)' : 'rgba(229, 184, 92, 0.58)';
        ctx.lineWidth = locked ? 1.5 : 2;
        ctx.beginPath();
        ctx.moveTo(zonePx[0].x, zonePx[0].y);
        ctx.lineTo(zonePx[1].x, zonePx[1].y);
        ctx.lineTo(zonePx[2].x, zonePx[2].y);
        ctx.lineTo(zonePx[3].x, zonePx[3].y);
        ctx.closePath();
        ctx.stroke();
      }

      // Draw 3-zone 1.0"x1.5" physical card placement area inside calibrated ArUco board during Prep
      const boardCoords = boardCoordinateSystemRef.current;
      if (locked && battlePhaseRef.current === 'player_prep' && boardCoords) {
        const layout = buildArPlacementZoneLayout(boardCoords.calibration.boardConfig);
        for (const zone of layout.zones) {
          const camPts: Point2D[] = [];
          let validZone = true;
          for (const bn of zone.cornersBoardNorm) {
            const cp = boardCoords.boardNormToCameraNorm(bn);
            if (!cp) {
              validZone = false;
              break;
            }
            camPts.push(cp);
          }
          if (!validZone || camPts.length !== 4) continue;
          const pxPts = mapVideoNormalizedQuadToViewportPx(
            [camPts[0], camPts[1], camPts[2], camPts[3]],
            vidW,
            vidH,
            vpW,
            vpH,
            'contain'
          );
          ctx.save();
          ctx.strokeStyle = 'rgba(240, 200, 110, 0.62)';
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          ctx.moveTo(pxPts[0].x, pxPts[0].y);
          ctx.lineTo(pxPts[1].x, pxPts[1].y);
          ctx.lineTo(pxPts[2].x, pxPts[2].y);
          ctx.lineTo(pxPts[3].x, pxPts[3].y);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = 'rgba(11, 14, 19, 0.78)';
          ctx.fillRect(pxPts[0].x + 2, pxPts[0].y + 2, 48, 15);
          ctx.fillStyle = '#F0C86E';
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(zone.label, pxPts[0].x + 6, pxPts[0].y + 13);
          ctx.restore();
        }

        for (const slot of layout.slots) {
          const camPts: Point2D[] = [];
          let validSlot = true;
          for (const bn of slot.cornersBoardNorm) {
            const cp = boardCoords.boardNormToCameraNorm(bn);
            if (!cp) {
              validSlot = false;
              break;
            }
            camPts.push(cp);
          }
          if (!validSlot || camPts.length !== 4) continue;
          const pxPts = mapVideoNormalizedQuadToViewportPx(
            [camPts[0], camPts[1], camPts[2], camPts[3]],
            vidW,
            vidH,
            vpW,
            vpH,
            'contain'
          );
          const isOccupied = occupiedArSlotKeysRef.current.has(
            `${slot.sectionIndex}:${slot.slotIndex}`
          );
          const isHovered = hoveredArSlotIdRef.current === slot.id;
          const strokeColor =
            slot.category === 'mythical'
              ? '#E87D38'
              : slot.category === 'maker'
                ? '#42C985'
                : '#F0C86E';

          ctx.save();
          if (isOccupied) {
            ctx.fillStyle = 'rgba(66, 201, 133, 0.22)';
          } else if (isHovered) {
            ctx.fillStyle = 'rgba(240, 200, 110, 0.26)';
          } else {
            ctx.fillStyle = 'rgba(9, 13, 20, 0.18)';
          }
          ctx.beginPath();
          ctx.moveTo(pxPts[0].x, pxPts[0].y);
          ctx.lineTo(pxPts[1].x, pxPts[1].y);
          ctx.lineTo(pxPts[2].x, pxPts[2].y);
          ctx.lineTo(pxPts[3].x, pxPts[3].y);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = isHovered ? 2.6 : 1.5;
          if (!isOccupied && !isHovered) {
            ctx.setLineDash([4, 3]);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          const cx = (pxPts[0].x + pxPts[2].x) * 0.5;
          const cy = (pxPts[0].y + pxPts[2].y) * 0.5;
          ctx.fillStyle = isOccupied ? '#9FF7B8' : strokeColor;
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isOccupied ? `${slot.label} ✓` : slot.label, cx, cy);
          ctx.restore();
        }
      }

      // Draw live detected physical card outlines & card numbers (#001, #002...) anywhere in camera view during Prep
      if (
        locked &&
        battlePhaseRef.current === 'player_prep' &&
        trackedVisibleCardsRef.current.length > 0
      ) {
        for (const card of trackedVisibleCardsRef.current) {
          const cardPx = mapVideoNormalizedQuadToViewportPx(
            card.quadNorm,
            vidW,
            vidH,
            vpW,
            vpH,
            'contain'
          );
          ctx.save();
          ctx.strokeStyle = 'rgba(109, 199, 164, 0.9)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cardPx[0].x, cardPx[0].y);
          ctx.lineTo(cardPx[1].x, cardPx[1].y);
          ctx.lineTo(cardPx[2].x, cardPx[2].y);
          ctx.lineTo(cardPx[3].x, cardPx[3].y);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = 'rgba(9, 13, 20, 0.84)';
          ctx.fillRect(cardPx[0].x, cardPx[0].y - 20, 84, 18);
          ctx.fillStyle = '#8BEEC8';
          ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(`CARD #${card.code}`, cardPx[0].x + 5, cardPx[0].y - 7);
          ctx.restore();
        }
      }
    };

    let tickCount = 0;
    let greenStreak = 0;
    let checkedSessionRestore = false;
    let lastUiSlotState: CardSlotScannerState = 'empty';
    let lastUiSlotMessage: string | null = null;
    let lastTrackedCodesKey = '';
    let lastDrawnTrackedCount = 0;

    const runCalibratedCardSlotScan = (vid: HTMLVideoElement) => {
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

      const arMaxDim = resolveRenderQuality(settingsRef.current.qualityPreset).arScanMaxDim;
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

      // Auto-deploy 1 card whenever a detected physical card rests in a compatible 1.0"x1.5" placement slot inside the ArUco zone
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

      // If an external CV bridge pinned a manual ArUco quad, keep card scanning active without overriding it
      if (manualOverrideQuadRef.current) {
        if (boardCoordinateSystemRef.current) {
          applyBoardCoordinateTransform(boardCoordinateSystemRef.current);
        }
        if (tickCount % 2 === 0) {
          runCalibratedCardSlotScan(vid);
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

      // Wait until video has valid dimensions before attempting session restore or calibration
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
          // PHASE 1: One-time Board Calibration (also scan card ArUco markers 0..29 for live 3D character overlay)
          const arMaxDim = resolveRenderQuality(settingsRef.current.qualityPreset).arScanMaxDim;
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

        // PHASE 2: Persistent Calibrated Gameplay
        // Never hide, reset, or recalculate the calibrated board when markers are covered!
        // Keep a subtle board outline synced & perform lightweight passive movement checks.
        if (tickCount % 8 === 0) {
          const passiveDim = Math.min(480, resolveRenderQuality(settingsRef.current.qualityPreset).arScanMaxDim);
          const passiveScan = scanVideoFrameForArucoZone(vid, arucoZoneModeRef.current, passiveDim);
          const movement = manager.checkForMovement(passiveScan, cameraMeta);
          if (movement.moved && movement.reason) {
            setCalibrationStatus('recalibration_suggested');
            setMovementWarning(movement.reason);
          }
        }
      }

      // Continuous full-frame scan for physical cards (001–030) anywhere in view during Preparation Phase
      if (tickCount % 2 === 0) {
        runCalibratedCardSlotScan(vid);
      }
    }, 95);

    return () => window.clearInterval(timer);
  }, [isPhygital, cameraActive, streamVersion, applyBoardCoordinateTransform, applyCalibrationLock]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let cleanupMain: (() => void) | null = null;
    const earlyCleanups: Array<() => void> = [];
    const runEarlyCleanups = () => {
      for (let i = earlyCleanups.length - 1; i >= 0; i--) {
        try {
          earlyCleanups[i]();
        } catch {
          // Ignore partial teardown errors
        }
      }
      earlyCleanups.length = 0;
    };
    const yieldFrame = (): Promise<void> =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
    const reportProgress = (pct: number, stage: string, detail?: string) => {
      if (cancelled) return;
      setLoadProgress(pct);
      setLoadStage(stage);
      setLoadDetail(detail);
    };

    void (async () => {
      setAssetsReady(false);
      reportProgress(6, 'Initializing 3D Sanctuary Renderer...', 'Allocating WebGL context');
      const softwareGl = detectSoftwareGl();
      const qualityProfile = resolveRenderQualityProfile(
        settingsRef.current.qualityPreset,
        softwareGl
      );
      const isLowQuality = qualityProfile.isLow;

      const isPhygitalScene = playModeRef.current === 'phygital';
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: qualityProfile.antialias,
          powerPreference: 'high-performance',
          alpha: isPhygitalScene,
        });
      } catch {
        if (!cancelled) {
          setWebglLost(true);
          setAssetsReady(true);
        }
        return;
      }
      earlyCleanups.push(() => renderer.dispose());

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(qualityProfile.getPixelRatio(window.devicePixelRatio));
    renderer.shadowMap.enabled = qualityProfile.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    let viewWidth = container.clientWidth || (isPhygitalScene ? PHYGITAL_STAGE_WIDTH : window.innerWidth);
    let viewHeight = container.clientHeight || (isPhygitalScene ? PHYGITAL_STAGE_HEIGHT : window.innerHeight);
    renderer.setSize(viewWidth, viewHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    if (isPhygitalScene) {
      renderer.setClearColor(0x000000, 0);
    }
    container.appendChild(renderer.domElement);
    earlyCleanups.push(() => {
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    });

    const digitalBgColor = new THREE.Color(0x1b130f);
    const digitalFog = new THREE.FogExp2(0x1b130f, 0.00052);
    const scene = new THREE.Scene();
    scene.background = isPhygitalScene ? null : digitalBgColor;
    scene.fog = isPhygitalScene ? null : digitalFog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();
    earlyCleanups.push(() => envTexture.dispose());

    reportProgress(14, 'Sculpting Sanctuary Lighting & Camera...', 'Preparing environment reflections');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }

    // Pitched tabletop camera framing the holographic board; starts on overhead AR slot area in Phygital Prep
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, viewWidth / viewHeight, 0.3, 1850);
    camera.up.copy(_topUp);
    scene.add(camera);

    let targetCamX = 0;
    let targetCamZ = PREP_DEFAULT_CAMERA_Z;
    let targetCamY = PREP_DEFAULT_CAMERA_Y;
    let currentCamX = 0;
    let currentCamZ = PREP_DEFAULT_CAMERA_Z;
    let currentCamY = PREP_DEFAULT_CAMERA_Y;
    let prepHeadTiltBlend = 0;

    // Character follow & side/front/back orbit camera state
    const raycaster = new THREE.Raycaster();
    type InspectTarget = 'field';
    let isInspecting = false;
    let inspectBlend = 0;
    let targetOrbitYaw = 0;
    let currentOrbitYaw = 0;
    let targetOrbitPitch = 0.14;
    let currentOrbitPitch = 0.14;
    let targetOrbitDistance = 7.4;
    let currentOrbitDistance = 7.4;

    function applyCameraPose(x: number, y: number, z: number, pitchRatio: number) {
      camera.up.copy(_topUp);
      camera.position.set(x, y, z + y * pitchRatio);
      camera.lookAt(x, DEPLOYMENT_GROUND_Y, z);
    }

    function applyFlatPhygitalCameraPose(x: number, y: number, z: number) {
      camera.up.copy(_flatUp);
      camera.position.set(x, y, z);
      camera.lookAt(x, DEPLOYMENT_GROUND_Y, z);
    }

    if (isPhygitalScene) {
      targetCamX = 0;
      targetCamZ = 185.75;
      targetCamY = getPhygitalSlotAreaCamY(viewWidth, viewHeight);
      currentCamX = 0;
      currentCamZ = 185.75;
      currentCamY = targetCamY;
      applyFlatPhygitalCameraPose(currentCamX, currentCamY, currentCamZ);
    } else {
      [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(
        targetCamX,
        targetCamY,
        targetCamZ,
        true
      );
      currentCamX = targetCamX;
      currentCamY = targetCamY;
      currentCamZ = targetCamZ;
      applyCameraPose(currentCamX, currentCamY, currentCamZ, PREP_PITCH_RATIO);
    }

    // Lighting: warm lantern-lit sanctuary ceiling key + cool architectural stone rim + sky-well underglow
    const hemi = new THREE.HemisphereLight(0xffe7c2, 0x3b2416, 1.05);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xffebcc, 2.2);
    sunLight.position.set(-72, 195, 110);
    sunLight.target.position.set(0, -17, 30);
    scene.add(sunLight.target);
    sunLight.castShadow = qualityProfile.shadowsEnabled;
    if (qualityProfile.shadowsEnabled && qualityProfile.shadowMapSize > 0) {
      sunLight.shadow.mapSize.width = qualityProfile.shadowMapSize;
      sunLight.shadow.mapSize.height = qualityProfile.shadowMapSize;
    }
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 520;
    const d = 215;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xb9d8f5, 0.55);
    rimLight.position.set(115, 75, -95);
    scene.add(rimLight);

    const holoUnderGlow = new THREE.PointLight(0xffdc88, 1.7, 160, 0.55);
    holoUnderGlow.position.set(0, -10.5, 0);
    scene.add(holoUnderGlow);

    // Build 4 independent biome meshes for West Sanctuary, 4 for East Systema, plus the shared Central Sky Bridge
    const boxGeo = createFiveFaceBoxGeometry();
    const fullBoxGeo = new THREE.BoxGeometry(1, 1, 1);

    const swayUniforms = { uTime: { value: 0 } };
    const swayMat = new THREE.MeshStandardMaterial({
      roughness: 0.88,
      metalness: 0.04,
    });
    swayMat.customProgramCacheKey = () => 'island-sway-v1';
    swayMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = swayUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 sInstPos = instanceMatrix[3].xyz;
            float gust = sin(uTime * 1.5 + sInstPos.x * 0.085 + sInstPos.z * 0.07) * 0.15;
            float crossZ = cos(uTime * 1.2 + sInstPos.z * 0.11) * 0.10;
            transformed.x += gust / max(length(instanceMatrix[0].xyz), 0.001);
            transformed.z += crossZ / max(length(instanceMatrix[2].xyz), 0.001);
          #endif`
        );
    };
    const accentMat = new THREE.MeshStandardMaterial({
      roughness: 0.3,
      metalness: 0.68,
    });
    const warmEmissiveMat = new THREE.MeshStandardMaterial({
      roughness: 0.25,
      metalness: 0.1,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 1.5,
    });
    const jadeEmissiveMat = new THREE.MeshBasicMaterial({
      toneMapped: false,
    });
    const systemaRedEmissiveMat = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0.14,
      emissive: new THREE.Color(0xff1e38),
      emissiveIntensity: 1.85,
    });
    const systemaWhiteEmissiveMat = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0.14,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.4,
    });

    const islandBundleMats = {
      swayMat,
      accentMat,
      warmEmissiveMat,
      jadeEmissiveMat,
      systemaRedEmissiveMat,
      systemaWhiteEmissiveMat,
    };

    const maxAniso = qualityProfile.getMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

    // Turntable pivot rotating the 0.5m x 0.5m board assembly over the stationary 1.5m x 1.5m walnut table
    const boardPivot = new THREE.Group();
    boardPivot.rotation.y = PREP_BOARD_YAW;
    scene.add(boardPivot);

    // Separate stationary pivot for the Card Drop Zone so it stays fixed on the player's side when the board turns
    const cardTrayPivot = new THREE.Group();
    cardTrayPivot.position.set(0, 0, CARD_TRAY_Z_OFFSET);
    cardTrayPivot.rotation.y = PREP_BOARD_YAW;
    scene.add(cardTrayPivot);
    cardTrayPivot.updateMatrixWorld(true);

    const WEST_ISLAND_CENTER_X = BATTLE_WEST_ISLAND_CENTER_X;
    const westTeleportPivot = new THREE.Group();
    westTeleportPivot.position.set(
      PREP_WEST_ISLAND_CENTER_X,
      DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y,
      0
    );
    westTeleportPivot.scale.setScalar(PREP_WEST_ISLAND_SCALE);
    boardPivot.add(westTeleportPivot);

    const westIslandHolder = new THREE.Group();
    westIslandHolder.position.set(-WEST_ISLAND_CENTER_X, -DEPLOYMENT_GROUND_Y, 0);
    westTeleportPivot.add(westIslandHolder);

    const eastIslandHolder = new THREE.Group();
    eastIslandHolder.visible = false;
    eastIslandHolder.position.y = EAST_SKY_FALL_START_Y;
    boardPivot.add(eastIslandHolder);

    const westIslandBundles: Array<IslandMeshBundle | null> = new Array(PLAYER_ISLAND_COUNT).fill(
      null
    );
    const eastIslandBundles: Array<IslandMeshBundle | null> = new Array(PLAYER_ISLAND_COUNT).fill(
      null
    );

    const ensureWestIslandBundle = (slotIdx: IslandSlotIndex): IslandMeshBundle => {
      let bundle = westIslandBundles[slotIdx];
      if (!bundle) {
        bundle = createIslandWorldBundle(
          generateSideIslandVoxelWorld('west', slotIdx),
          true,
          boxGeo,
          islandBundleMats,
          isLowQuality
        );
        bundle.group.visible = false;
        westIslandHolder.add(bundle.group);
        westIslandBundles[slotIdx] = bundle;
      }
      return bundle;
    };

    const ensureEastIslandBundle = (slotIdx: IslandSlotIndex): IslandMeshBundle => {
      let bundle = eastIslandBundles[slotIdx];
      if (!bundle) {
        bundle = createIslandWorldBundle(
          generateSideIslandVoxelWorld('east', slotIdx),
          true,
          boxGeo,
          islandBundleMats,
          isLowQuality
        );
        bundle.group.visible = false;
        eastIslandHolder.add(bundle.group);
        eastIslandBundles[slotIdx] = bundle;
      }
      return bundle;
    };

    earlyCleanups.push(() => {
      boxGeo.dispose();
      fullBoxGeo.dispose();
      swayMat.dispose();
      accentMat.dispose();
      warmEmissiveMat.dispose();
      jadeEmissiveMat.dispose();
      systemaRedEmissiveMat.dispose();
      systemaWhiteEmissiveMat.dispose();
    });

    const initialWestIsland = initialDeckSetupRef.current.selectedIslands[0] ?? 0;
    reportProgress(20, 'Sculpting Western Voxel Island...', 'Generating terrain and sanctuary groves');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }
    const initWestBundle = ensureWestIslandBundle(initialWestIsland);
    initWestBundle.group.visible = true;
    earlyCleanups.push(() => {
      for (const b of westIslandBundles) b?.dispose();
    });

    reportProgress(28, 'Raising Systema Eastern Bastion...', 'Generating enemy citadel');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }
    const initEastBundle = ensureEastIslandBundle(0);
    initEastBundle.group.visible = true;
    earlyCleanups.push(() => {
      for (const b of eastIslandBundles) b?.dispose();
    });

    reportProgress(34, 'Forging Central Sky Bridge...', 'Connecting island battlements');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }
    const bridgeBundle = createAnimatedSkyBridgeBundle(
      generateSideIslandVoxelWorld('bridge', 0),
      boxGeo,
      islandBundleMats,
      isLowQuality
    );
    bridgeBundle.setRevealProgress(0);
    bridgeBundle.group.visible = false;
    boardPivot.add(bridgeBundle.group);
    earlyCleanups.push(() => bridgeBundle.dispose());

    if (!portraitStudioRef.current) {
      portraitStudioRef.current = createUnitPortraitStudio(settingsRef.current.qualityPreset);
    }
    const portraitStudio = portraitStudioRef.current;
    if (portraitStudio) {
      const preloadIds: BattleCardId[] = [];
      const seenPreload = new Set<string>();
      const pushPreload = (id: BattleCardId) => {
        if (!seenPreload.has(id)) {
          seenPreload.add(id);
          preloadIds.push(id);
        }
      };
      for (const id of initialDeckSetupRef.current.battleDeck) pushPreload(id);
      for (const id of initialDeckSetupRef.current.mythicalIds) pushPreload(id);
      for (const id of initialDeckSetupRef.current.toolIds) pushPreload(id);
      for (const id of initialDeckSetupRef.current.foodIds) pushPreload(id);
      for (const id of ALL_EQUIPMENT_IDS) pushPreload(id);
      for (const u of DECK_ELIGIBLE_UNITS) pushPreload(u.id);

      const batchSize = qualityProfile.batchBuildSize;
      for (let i = 0; i < preloadIds.length; i += batchSize) {
        if (cancelled) {
          runEarlyCleanups();
          return;
        }
        const batchEnd = Math.min(preloadIds.length, i + batchSize);
        for (let j = i; j < batchEnd; j++) {
          const cid = preloadIds[j];
          if (!portraitUrlsRef.current[cid]) {
            const url = portraitStudio.renderUnitPortrait(cid);
            if (url) portraitUrlsRef.current[cid] = url;
          }
        }
        const pct = 38 + Math.round((batchEnd / Math.max(1, preloadIds.length)) * 38);
        reportProgress(
          pct,
          'Painting 3D Voxel Card Portraits...',
          `${batchEnd} / ${preloadIds.length} models ready`
        );
        await yieldFrame();
      }
      if (cancelled) {
        runEarlyCleanups();
        return;
      }
    }

    // Teleportation VFX assembly tracks centered/scaled West Island during Prep or West dock during Battle
    const teleportFxGroup = new THREE.Group();
    teleportFxGroup.position.set(
      PREP_WEST_ISLAND_CENTER_X,
      DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y,
      0
    );
    teleportFxGroup.scale.setScalar(PREP_WEST_ISLAND_SCALE);
    teleportFxGroup.visible = false;
    boardPivot.add(teleportFxGroup);

    const teleportOuterGeo = new THREE.CylinderGeometry(39.5, 39.5, 44, 32, 1, true);
    const teleportOuterMat = new THREE.MeshBasicMaterial({
      color: 0x6dd0ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const teleportOuterMesh = new THREE.Mesh(teleportOuterGeo, teleportOuterMat);
    teleportOuterMesh.position.y = 14;
    teleportOuterMesh.renderOrder = 7;
    teleportFxGroup.add(teleportOuterMesh);

    const teleportCoreGeo = new THREE.CylinderGeometry(14, 7, 58, 20, 1, true);
    const teleportCoreMat = new THREE.MeshBasicMaterial({
      color: 0xf4fcff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const teleportCoreMesh = new THREE.Mesh(teleportCoreGeo, teleportCoreMat);
    teleportCoreMesh.position.y = 20;
    teleportCoreMesh.renderOrder = 7;
    teleportFxGroup.add(teleportCoreMesh);

    const teleportRingGeo = new THREE.RingGeometry(34, 41.5, 40);
    teleportRingGeo.rotateX(-Math.PI / 2);
    const teleportRingMat = new THREE.MeshBasicMaterial({
      color: 0xf0c86e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const teleportRingMesh = new THREE.Mesh(teleportRingGeo, teleportRingMat);
    teleportRingMesh.renderOrder = 7;
    teleportFxGroup.add(teleportRingMesh);

    // Stationary walnut table + mechanical rotator base, and rotating board sky/sea/clouds assembly
    const islandMonuments = createFloatingIslandMonuments(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    islandMonuments.tableGroup.visible = !isPhygitalScene;
    islandMonuments.boardGroup.visible = !isPhygitalScene;
    westTeleportPivot.visible = !isPhygitalScene;
    scene.add(islandMonuments.tableGroup);
    boardPivot.add(islandMonuments.boardGroup);

    const phygitalTableDisposables: Array<{ dispose: () => void }> = [];

    // 3 Vertical Minimal Outlined Deployment Zones + Enlarged Floating Card Rack + Lidless 10-Card Supply Box (Shop hidden for now)
    const cardDropZone = createCardDropZone3D(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    cardDropZone.group.visible = true;
    cardTrayPivot.add(cardDropZone.group);
    const cardRack = createCardRack3D(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    cardRack.group.visible = !isPhygitalScene;
    cardTrayPivot.add(cardRack.group);
    const cardBox = createCardBox3D(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    cardBox.group.visible = !isPhygitalScene;
    cardTrayPivot.add(cardBox.group);
    const shopCabinet = createShopCabinet3D(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    shopCabinet.group.visible = false;
    cardTrayPivot.add(shopCabinet.group);
    const cardPickFlights = createCardPickFlightPool(!isLowQuality, qualityProfile.shadowsEnabled, maxAniso);
    cardTrayPivot.add(cardPickFlights.group);
    cardTrayPivot.visible = true;
    cardTrayPivot.updateMatrixWorld(true);

    // Unified West Island translucent tactical deployment zone overlay
    const playerZoneOverlay = createIslandDeploymentZone(PLAYER_DEPLOYMENT_ZONE);
    westIslandHolder.add(playerZoneOverlay.group);

    // Live ground spawn & placement rings following deployed characters and upcoming balanced formation slots
    const spawnPadGroup = new THREE.Group();
    const spawnPadRingGeo = new THREE.RingGeometry(1.7, 2.35, 24);
    spawnPadRingGeo.rotateX(-Math.PI / 2);
    const spawnPadCoreGeo = new THREE.CircleGeometry(1.35, 20);
    spawnPadCoreGeo.rotateX(-Math.PI / 2);
    const MAX_SPAWN_PADS = DROP_ZONE_TOTAL_SLOTS + 1;
    const spawnPadVisuals: Array<{
      padGroup: THREE.Group;
      ringMat: THREE.MeshBasicMaterial;
      coreMat: THREE.MeshBasicMaterial;
      ringMesh: THREE.Mesh;
      coreMesh: THREE.Mesh;
    }> = [];
    for (let idx = 0; idx < MAX_SPAWN_PADS; idx++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf0c86e,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x6dd0ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const padGroup = new THREE.Group();
      padGroup.visible = false;
      const ringMesh = new THREE.Mesh(spawnPadRingGeo, ringMat);
      ringMesh.position.y = 0.01;
      ringMesh.renderOrder = 3;
      const coreMesh = new THREE.Mesh(spawnPadCoreGeo, coreMat);
      coreMesh.renderOrder = 2;
      padGroup.add(coreMesh, ringMesh);
      spawnPadGroup.add(padGroup);
      spawnPadVisuals.push({ padGroup, ringMat, coreMat, ringMesh, coreMesh });
    }
    westIslandHolder.add(spawnPadGroup);

    // West Island single dedicated building slot at (-72, 0) with no flags on deployment zone
    const initialLanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);

    // Deployment placement beacon pad under cursor when a unit card/model is ready to place
    const laneHoverGeo = new THREE.PlaneGeometry(9.8, 9.8);
    laneHoverGeo.rotateX(-Math.PI / 2);
    const laneHoverMat = new THREE.MeshBasicMaterial({
      color: 0xf0c86e,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const laneHoverMesh = new THREE.Mesh(laneHoverGeo, laneHoverMat);
    laneHoverMesh.visible = false;
    laneHoverMesh.renderOrder = 3;
    westIslandHolder.add(laneHoverMesh);

    // Pulsing cyan holographic ring for AR preview effect (allowed even when Pesos are insufficient)
    const arPreviewRingGeo = new THREE.RingGeometry(1.9, 2.75, 28);
    arPreviewRingGeo.rotateX(-Math.PI / 2);
    const arPreviewRingMat = new THREE.MeshBasicMaterial({
      color: 0x4de0dc,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const arPreviewRingMesh = new THREE.Mesh(arPreviewRingGeo, arPreviewRingMat);
    arPreviewRingMesh.visible = false;
    arPreviewRingMesh.renderOrder = 4;
    westIslandHolder.add(arPreviewRingMesh);

    reportProgress(82, 'Assembling Tabletop Card Zones & Squads...', 'Preparing card slots and voxel health bars');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }

    // Live Battle simulation + pooled 3D UnitVisual & Maker Building visuals across selected islands
    let battleState = createLaneBattleState(
      initialLanes,
      initialDeckSetupRef.current.battleDeck,
      {
        playMode: playModeRef.current,
        isMultiplayer: Boolean(multiplayerSessionRef.current),
        selectedIslands: initialDeckSetupRef.current.selectedIslands,
        extraUnitIds: initialDeckSetupRef.current.allUnitIds,
        mythicalIds: initialDeckSetupRef.current.mythicalIds,
        toolIds: initialDeckSetupRef.current.toolIds,
        foodIds: initialDeckSetupRef.current.foodIds,
        phygitalDeckCards: initialPhygitalDeckCardsRef.current,
      }
    );
    const multiplayerRng = multiplayerSessionRef.current
      ? createSeededRng(multiplayerSessionRef.current.seed)
      : Math.random;
    const mpClientUidByServerUid = new Map<string, string>();
    let mpFrameSequence = 0;
    let lastMpFrameAt = 0;
    let lastMpFramePhase = '';

    const requestMythicSkill = (
      mythicUid: string,
      targetOpts: Parameters<typeof activateMythicSkill>[2] = {}
    ): ReturnType<typeof activateMythicSkill> => {
      const mpSession = multiplayerSessionRef.current;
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
      return activateMythicSkill(battleState, mythicUid, targetOpts, multiplayerRng);
    };

    // Subscribe to WebSocket clash synchronization when playing an online 1v1 multiplayer match
    let lastSubmittedMpRound = 0;
    if (multiplayerSessionRef.current) {
      const mpSession = multiplayerSessionRef.current;
      sharedMultiplayerClient.setSessionContext(mpSession.roomId, mpSession.localUid);
      sharedMultiplayerClient.setListeners({
        onClashStart: (msg) => {
          if (cancelled || msg.roomId !== mpSession.roomId) return;
          if (battleState.phase !== 'ai_prep' && battleState.phase !== 'player_prep') return;
          const opponentPayload = msg.preps[mpSession.opponentUid];
          applyOpponentMultiplayerPrepAndStartBattle(
            battleState,
            opponentPayload,
            msg.firstAttackerUid,
            mpSession.localUid,
            multiplayerRng,
            mpClientUidByServerUid
          );
          syncBattleHudState(true);
          requestRender();
        },
        onBattleFrame: (frame) => {
          if (cancelled || mpSession.role !== 'guest' || frame.roomId !== mpSession.roomId) return;
          if (frame.phase === 'player_prep' && battleState.phase !== 'battle' && frame.round <= battleState.round) return;
          applyServerBattleFrameToClientState(battleState, frame, undefined, multiplayerRng);
          syncBattleHudState(true);
          requestRender();
        },
        onBattleSkill: (msg) => {
          if (cancelled || mpSession.role !== 'host' || msg.roomId !== mpSession.roomId || msg.round !== battleState.round) return;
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
            multiplayerRng,
            'systema'
          );
          if (result.ok) {
            emitMythicSkillVfx(result.sparks, result.projectiles);
            syncBattleHudState(true);
            requestRender();
          }
        },
      });
      sharedMultiplayerClient.connect();
      earlyCleanups.push(() => {
        sharedMultiplayerClient.setListeners({});
      });
    }
    const getCardDropZoneCategory = (cardId: BattleCardId | null): DropZoneSlotCategory | null => {
      if (!cardId) return null;
      if (isEquipmentCardId(cardId)) return 'tool_food';
      const meta = getPlayableUnitMeta(cardId);
      return meta.isMythic ? 'mythical' : meta.isMaker ? 'maker' : 'unit';
    };
    const battleUnitVisuals = new Map<string, UnitVisual>();
    const dropZoneVisuals = new Map<string, UnitVisual>();
    const toolFoodDropVisuals = new Map<string, EquipmentVisual>();
    const battleBuildingVisuals = new Map<string, VoxelBuildingVisual>();
    const voxelHealthBars = createVoxelHealthBarPool(scene, 24);
    const MAX_POOLED_UNIT_VISUALS = 144;
    const pooledUnitVisuals = new Map<string, UnitVisual[]>();
    let totalPooledUnits = 0;

    const findBattleUnitEntity = (uid: string | null | undefined): LaneUnitEntity | undefined => {
      if (!uid) return undefined;
      return (
        battleState.units.find((u) => u.uid === uid) ??
        battleState.miniatures.find((m) => m.uid === uid)
      );
    };

    interface VisibleUnitEntry {
      unit: LaneUnitEntity;
      visual: UnitVisual;
      score: number;
    }
    const visibleUnitEntries: VisibleUnitEntry[] = [];
    const visibleEntryPool: VisibleUnitEntry[] = [];
    const inspectHitMeshes: THREE.Object3D[] = [];
    const inspectUidByHitMesh = new Map<THREE.Object3D, string>();
    const activeUnitUidSet = new Set<string>();
    const unitSmoothedYaw = new Map<string, number>();
    const unitLastLogicalX = new Map<string, number>();
    const unitLastLogicalZ = new Map<string, number>();
    let lastEmissiveUpdateAt = -1;
    let lastBuildingAnimUpdateAt = -1;
    let buildingsTransformDirty = true;

    const resolveUnitDisplayYaw = (
      uid: string,
      targetHeading: number,
      lx: number,
      lz: number,
      dt: number,
      forceSnap = false
    ): number => {
      const prevYaw = unitSmoothedYaw.get(uid);
      const prevX = unitLastLogicalX.get(uid);
      const prevZ = unitLastLogicalZ.get(uid);
      unitLastLogicalX.set(uid, lx);
      unitLastLogicalZ.set(uid, lz);
      const jumpedFar =
        prevX !== undefined &&
        prevZ !== undefined &&
        (lx - prevX) * (lx - prevX) + (lz - prevZ) * (lz - prevZ) > 100;
      if (
        prevYaw === undefined ||
        forceSnap ||
        jumpedFar ||
        softwareGl ||
        settingsRef.current.reducedMotion
      ) {
        unitSmoothedYaw.set(uid, targetHeading);
        return targetHeading;
      }
      const diff = Math.atan2(Math.sin(targetHeading - prevYaw), Math.cos(targetHeading - prevYaw));
      const yawAlpha = dt > 0 ? 1 - Math.exp(-16 * dt) : 1;
      const nextYaw = Math.abs(diff) < 0.003 ? targetHeading : prevYaw + diff * yawAlpha;
      unitSmoothedYaw.set(uid, nextYaw);
      return nextYaw;
    };

    const acquireUnitVisual = (
      unitId: PlayableUnitId,
      faction: UnitFaction,
      x: number,
      y: number,
      z: number,
      heading: number,
      animState: UnitAnimationState,
      parentGroup: THREE.Group | THREE.Scene = boardPivot
    ): UnitVisual => {
      const poolKey = `${unitId}:${faction}`;
      const bucket = pooledUnitVisuals.get(poolKey);
      let visual: UnitVisual;
      if (bucket && bucket.length > 0) {
        visual = bucket.pop()!;
        totalPooledUnits = Math.max(0, totalPooledUnits - 1);
        visual.resetForPool?.({
          position: { x, y, z },
          heading,
          castShadow: qualityProfile.shadowsEnabled,
        });
      } else {
        visual = isMythicHeroId(unitId)
          ? createMythicUnitVisualAdapter(unitId, {
              position: { x, y, z },
              heading,
              castShadow: qualityProfile.shadowsEnabled,
              maxAnisotropy: maxAniso,
              faction,
            })
          : createUnitModel(unitId, {
              position: { x, y, z },
              heading,
              castShadow: qualityProfile.shadowsEnabled,
              maxAnisotropy: maxAniso,
              faction,
            });
      }
      visual.setAnimationState(animState, true);
      visual.group.scale.set(1, 1, 1);
      parentGroup.add(visual.group);
      return visual;
    };

    const releaseUnitVisual = (visual: UnitVisual) => {
      visual.group.parent?.remove(visual.group);
      if (!visual.resetForPool) {
        visual.dispose();
        return;
      }
      if (totalPooledUnits >= MAX_POOLED_UNIT_VISUALS) {
        let largestBucket: UnitVisual[] | null = null;
        for (const candidate of pooledUnitVisuals.values()) {
          if (candidate.length > (largestBucket?.length ?? 0)) {
            largestBucket = candidate;
          }
        }
        const evicted = largestBucket?.shift();
        if (evicted) {
          totalPooledUnits = Math.max(0, totalPooledUnits - 1);
          evicted.dispose();
        }
      }
      const poolKey = `${visual.id}:${visual.faction}`;
      let bucket = pooledUnitVisuals.get(poolKey);
      if (!bucket) {
        bucket = [];
        pooledUnitVisuals.set(poolKey, bucket);
      }
      bucket.push(visual);
      totalPooledUnits++;
    };

    let displayedWestIsland: IslandSlotIndex = battleState.activeWestIsland;
    let teleportTargetWestIsland: IslandSlotIndex = battleState.activeWestIsland;
    let westTeleportStage: 'idle' | 'out' | 'in' = 'idle';
    let westTeleportElapsed = 0;
    const TELEPORT_OUT_DUR = 0.22;
    const TELEPORT_IN_DUR = 0.26;

    let eastSwapElapsed = 1;
    let lastShownEastIsland = battleState.activeEastIsland;
    const EAST_SWAP_DURATION = 0.36;

    let westCurCenterX = PREP_WEST_ISLAND_CENTER_X;
    let westCurScale = PREP_WEST_ISLAND_SCALE;
    let westCurLiftBaseY = PREP_WEST_ISLAND_LIFT_Y;
    let westSX = 1;
    let westSY = 1;
    let westTwistY = 0;
    let westLiftY = 0;
    let eastCurFallY = EAST_SKY_FALL_START_Y;
    let battleStagingElapsed = 0;
    let bridgeSparkAccum = 0;
    let eastImpactSparked = false;
    let prevStagingIsPrep = true;
    let prevIsArPrepNow = isPhygitalScene;
    let lastWestBuildingKey = '';
    const _westBoardTmp = new THREE.Vector3();
    const _westLogicalTmp = { x: 0, z: 0 };

    const getActiveWestTransform = () => ({
      centerX: westCurCenterX,
      scaleXZ: westCurScale * westSX,
      scaleY: westCurScale * westSY,
      liftY: westCurLiftBaseY + westLiftY,
      twistY: westTwistY,
    });

    const isWestTransformNonIdentity = () => {
      const t = getActiveWestTransform();
      return (
        Math.abs(t.centerX - WEST_ISLAND_CENTER_X) > 1e-4 ||
        Math.abs(t.scaleXZ - 1) > 1e-4 ||
        Math.abs(t.scaleY - 1) > 1e-4 ||
        Math.abs(t.liftY) > 1e-4 ||
        Math.abs(t.twistY) > 1e-4
      );
    };

    const mapWestBoardCoords = (lx: number, ly: number, lz: number, out = _westBoardTmp) =>
      mapWestIslandLogicalToBoard(lx, ly, lz, getActiveWestTransform(), out);

    const syncDisplayedIslandMeshes = () => {
      ensureWestIslandBundle(displayedWestIsland);
      ensureEastIslandBundle(battleState.activeEastIsland);
      for (let i = 0; i < PLAYER_ISLAND_COUNT; i++) {
        const w = westIslandBundles[i];
        if (w) w.group.visible = i === displayedWestIsland;
        const e = eastIslandBundles[i];
        if (e) e.group.visible = i === battleState.activeEastIsland;
      }
      if (lastShownEastIsland !== battleState.activeEastIsland) {
        lastShownEastIsland = battleState.activeEastIsland;
        eastSwapElapsed = 0;
      }
    };

    const syncActiveIslandEntities = () => {
      activeUnitUidSet.clear();
      for (let i = 0; i < battleState.units.length; i++) {
        activeUnitUidSet.add(battleState.units[i].uid);
      }
      for (let i = 0; i < battleState.miniatures.length; i++) {
        activeUnitUidSet.add(battleState.miniatures[i].uid);
      }
      for (const [uid, visual] of battleUnitVisuals.entries()) {
        if (!activeUnitUidSet.has(uid)) {
          releaseUnitVisual(visual);
          battleUnitVisuals.delete(uid);
          unitSmoothedYaw.delete(uid);
          unitLastLogicalX.delete(uid);
          unitLastLogicalZ.delete(uid);
        }
      }
      const ensureVisualForEntity = (unit: LaneUnitEntity) => {
        if (battleUnitVisuals.has(unit.uid)) return;
        const visual = acquireUnitVisual(
          unit.unitId,
          unit.faction,
          unit.x,
          unit.y,
          unit.z,
          unit.heading,
          unit.animState
        );
        visual.group.scale.setScalar(unit.combat.renderScale);
        unitSmoothedYaw.set(unit.uid, unit.heading);
        unitLastLogicalX.set(unit.uid, unit.x);
        unitLastLogicalZ.set(unit.uid, unit.z);
        battleUnitVisuals.set(unit.uid, visual);
      };
      for (let i = 0; i < battleState.units.length; i++) {
        ensureVisualForEntity(battleState.units[i]);
      }
      for (let i = 0; i < battleState.miniatures.length; i++) {
        ensureVisualForEntity(battleState.miniatures[i]);
      }

      for (const bVisual of battleBuildingVisuals.values()) {
        boardPivot.remove(bVisual.group);
        bVisual.dispose();
      }
      battleBuildingVisuals.clear();
      for (const lane of battleState.lanes) {
        for (const slot of lane.buildingSlots) {
          if (slot.status === 'occupied' && slot.buildingKind) {
            const bVisual = createVoxelBuilding(slot.buildingKind as BuildingId, {
              position: { x: slot.center.x, y: slot.center.y, z: slot.center.z },
              castShadow: qualityProfile.shadowsEnabled,
              maxAnisotropy: maxAniso,
            });
            bVisual.group.scale.set(1, 1, 1);
            boardPivot.add(bVisual.group);
            battleBuildingVisuals.set(slot.id, bVisual);
          }
        }
      }
      buildingsTransformDirty = true;
    };

    const DROP_ZONE_MODEL_HEADING = -Math.PI * 0.78;
    const DROP_ZONE_WORLD_HEADING = PREP_BOARD_YAW + DROP_ZONE_MODEL_HEADING;
    const DROP_ZONE_MODEL_SCALE = 1.95;
    const activeDropUidSet = new Set<string>();
    const _dzSlotWorldTmp = new THREE.Vector3();
    const _dzCarryWorldTmp = new THREE.Vector3();
    const _grabNdcTmp = new THREE.Vector3();
    let hoveredDropZoneSlot: { sectionIndex: number; slotIndex: number } | null = null;
    let hoveredRackCardIndex: number | null = null;
    let pendingRackCardIndex: number | null = null;
    let hoveredCardBox = false;
    let pendingCardBoxClick = false;
    let hoveredShopCabinet = false;
    let hoveredShopSlotIndex: number | null = null;
    let pendingShopCabinetClick: { slotIndex: number | null } | null = null;
    const _cardBoxAnchorTmp = new THREE.Vector3();
    const _pickStartPosTmp = new THREE.Vector3();
    const _pickStartQuatTmp = new THREE.Quaternion();
    const _pickEndPosTmp = new THREE.Vector3();
    const _pickEndQuatTmp = new THREE.Quaternion();
    const flyingHandIndices = new Set<number>();
    const hiddenRackIndexBuf: number[] = [];
    let pickHandSweep: {
      fromNdcX: number;
      fromNdcY: number;
      toNdcX: number;
      toNdcY: number;
      elapsed: number;
      duration: number;
    } | null = null;
    let draggingHandIndex: number | null = null;
    let pendingDragDropSlot: { sectionIndex: number; slotIndex: number } | null = null;
    let activeDragDropSlot: { sectionIndex: number; slotIndex: number } | null = null;
    let dragBoardLocalPos: { x: number; z: number; overDeployment: boolean } | null = null;
    let pickedHoverBoardLocal: { x: number; z: number; overDeployment: boolean } | null = null;
    let pendingMapDragUnitUid: string | null = null;
    let draggingMapUnitUid: string | null = null;
    let draggingMapUnitPos: { x: number; z: number } | null = null;
    let pointerNdcX = 0.34;
    let pointerNdcY = -0.14;
    let pointerInsideCanvas = true;

    const computePointerNdc = (
      clientX: number,
      clientY: number,
      out: THREE.Vector2 = _pointerNdc
    ): boolean => {
      const isArPrepStage =
        isPhygitalScene &&
        battleState.phase === 'player_prep' &&
        battleState.outcome === 'ongoing';
      if (isArPrepStage && phygitalInvHomographyRef.current) {
        const rootRect = rootElRef.current?.getBoundingClientRect();
        const localX = clientX - (rootRect?.left ?? 0);
        const localY = clientY - (rootRect?.top ?? 0);
        const stagePt = applyHomography(phygitalInvHomographyRef.current, {
          x: localX,
          y: localY,
        });
        if (!stagePt) return false;
        out.x = (stagePt.x / PHYGITAL_STAGE_WIDTH) * 2 - 1;
        out.y = -(stagePt.y / PHYGITAL_STAGE_HEIGHT) * 2 + 1;
        return true;
      }
      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      out.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      out.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const updateCanvasPointerNdc = (clientX: number, clientY: number) => {
      if (computePointerNdc(clientX, clientY, _pointerNdc)) {
        pointerNdcX = THREE.MathUtils.clamp(_pointerNdc.x, -0.98, 0.98);
        pointerNdcY = THREE.MathUtils.clamp(_pointerNdc.y, -0.98, 0.98);
      }
    };

    // Right Floating Cursor Hand (no arm) acting as the live mouse cursor over Board, Card Slots, and Rune Rack
    const playerHand = createPlayerHandModel({
      castShadow: false,
      maxAnisotropy: maxAniso,
      initialPose: 'hover',
      showSampleCard: false,
      fpsArm: true,
    });
    const initFpsPose = evaluateCursorHandPose({
      aspect: camera.aspect,
      fovDeg: CAMERA_FOV,
      targetNdcX: pointerNdcX,
      targetNdcY: pointerNdcY,
      mode: 'idle_cursor',
      elapsed: 0,
    });
    playerHand.group.position.set(...initFpsPose.position);
    playerHand.group.rotation.set(...initFpsPose.rotation, 'YXZ');
    playerHand.group.scale.setScalar(initFpsPose.scale);
    playerHand.group.visible = false;
    camera.add(playerHand.group);

    let handLastPoseAttr = 'hidden';
    let lastRightVisAttr = 'false';
    let lastRightModeAttr = 'hidden';
    let lastCardRackSyncKey = '';
    let lastRightHeldSyncKey = '';
    let rightClickTilt = 0;
    let rightCommitKind: 'card' | 'chess' = 'chess';
    let rightCommitNdcX = 0.25;
    let rightCommitNdcY = -0.15;
    let rightHandInitialized = false;
    let handModeBlendTimer = 0;
    let rightHandDampX = initFpsPose.position[0];
    let rightHandDampY = initFpsPose.position[1];
    let rightHandDampZ = initFpsPose.position[2];
    let rightHandDampRotX = initFpsPose.rotation[0];
    let rightHandDampRotY = initFpsPose.rotation[1];
    let rightHandDampRotZ = initFpsPose.rotation[2];
    let rightHandDampScale = initFpsPose.scale;
    let grabHoldElapsed = 0;
    let unitDropSettling: {
      uid: string;
      startY: number;
      elapsed: number;
      duration: number;
    } | null = null;
    const unitFormationGlides = new Map<
      string,
      {
        fromX: number;
        fromZ: number;
        toX: number;
        toZ: number;
        elapsed: number;
        duration: number;
      }
    >();

    const setRightCommitTarget = (
      kind: 'card' | 'chess',
      localX: number,
      localY: number,
      localZ: number,
      parentPivot: THREE.Object3D
    ) => {
      rightCommitKind = kind;
      camera.updateMatrixWorld();
      parentPivot.updateMatrixWorld();
      _grabNdcTmp.set(localX, localY, localZ).applyMatrix4(parentPivot.matrixWorld).project(camera);
      rightCommitNdcX = Number.isFinite(_grabNdcTmp.x)
        ? THREE.MathUtils.clamp(_grabNdcTmp.x, -0.85, 0.85)
        : 0.2;
      rightCommitNdcY = Number.isFinite(_grabNdcTmp.y)
        ? THREE.MathUtils.clamp(_grabNdcTmp.y, -0.75, 0.75)
        : -0.15;
    };

    const computeSlotAnchorNdc = (sectionIndex: number, slotIndex: number): [number, number] => {
      const anchor = cardDropZone.getSlotAnchor(sectionIndex, slotIndex);
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);
      _grabNdcTmp
        .set(anchor.localX, anchor.localY + 0.6, anchor.localZ)
        .applyMatrix4(cardTrayPivot.matrixWorld)
        .project(camera);
      const nx = Number.isFinite(_grabNdcTmp.x) ? THREE.MathUtils.clamp(_grabNdcTmp.x, -0.82, 0.82) : -0.1;
      const ny = Number.isFinite(_grabNdcTmp.y) ? THREE.MathUtils.clamp(_grabNdcTmp.y, -0.78, 0.78) : -0.05;
      return [nx, ny];
    };

    const syncCardRackHand = (force = false) => {
      const heldIdx =
        draggingHandIndex !== null ? draggingHandIndex : selectedHandIndexRef.current;
      hiddenRackIndexBuf.length = 0;
      if (heldIdx !== null) {
        hiddenRackIndexBuf.push(heldIdx);
      }
      if (flyingHandIndices.size > 0) {
        for (const fi of flyingHandIndices) {
          if (fi !== heldIdx) hiddenRackIndexBuf.push(fi);
        }
      }
      const isHoveredHidden =
        hoveredRackCardIndex !== null && hiddenRackIndexBuf.includes(hoveredRackCardIndex);
      const highlightIdx =
        hoveredRackCardIndex !== null && !isHoveredHidden ? hoveredRackCardIndex : null;
      const flyingKey =
        flyingHandIndices.size > 0
          ? Array.from(flyingHandIndices).sort((a, b) => a - b).join('.')
          : '';
      const codeKey = battleState.handCardCodes.map((c) => c ?? '').join(',');
      const key = `${battleState.hand.map((c) => c ?? '').join(',')}|c:${codeKey}|h:${highlightIdx ?? -1}|x:${heldIdx ?? -1}|f:${flyingKey}|${Object.keys(portraitUrlsRef.current).length}`;
      if (!force && key === lastCardRackSyncKey) return;
      lastCardRackSyncKey = key;
      cardRack.syncHand(
        battleState.hand,
        portraitUrlsRef.current,
        highlightIdx,
        hiddenRackIndexBuf.length > 0 ? hiddenRackIndexBuf : null,
        battleState.handCardCodes
      );
    };

    const activeToolFoodDropUidSet = new Set<string>();
    let arPreviewState: {
      cardId: BattleCardId;
      cardCode?: string;
      unitVisual: UnitVisual | null;
      equipmentVisual: EquipmentVisual | null;
      logicalX: number;
      logicalZ: number;
      elapsed: number;
      duration: number;
    } | null = null;

    const clearArPreviewEffect = (keepUiFlag = false) => {
      if (arPreviewState) {
        if (arPreviewState.unitVisual) {
          releaseUnitVisual(arPreviewState.unitVisual);
          arPreviewState.unitVisual = null;
        }
        if (arPreviewState.equipmentVisual) {
          arPreviewState.equipmentVisual.group.parent?.remove(arPreviewState.equipmentVisual.group);
          arPreviewState.equipmentVisual.dispose();
          arPreviewState.equipmentVisual = null;
        }
        arPreviewState = null;
      }
      arPreviewRingMesh.visible = false;
      if (!keepUiFlag) {
        setArPreviewActive(false);
      }
    };

    const syncDropZoneEntities = () => {
      // Card Drop Zone starts empty; cards appear only after player places them into slots
      cardDropZone.syncSlots(
        [...battleState.dropZoneSlots, ...battleState.makerSlots, ...battleState.toolFoodSlots],
        portraitUrlsRef.current,
        { keepDeployedActive: isPhygitalScene }
      );
      cardBox.syncBox(battleState.cardBox, portraitUrlsRef.current);
      syncCardRackHand(true);
      cardTrayPivot.updateMatrixWorld(true);
      const showArPrepSlotModel = isPhygitalScene && battleState.phase === 'player_prep';
      const syncSlotModelList = (slotList: readonly CardDropZoneSlot[]) => {
        for (let i = 0; i < slotList.length; i++) {
          const slot = slotList[i];
          const shouldDisplay = showArPrepSlotModel || !slot.deployed;
          if (slot.uid && slot.unitId && shouldDisplay && !isEquipmentCardId(slot.unitId)) {
            activeDropUidSet.add(slot.uid);
          }
        }
      };
      activeDropUidSet.clear();
      syncSlotModelList(battleState.dropZoneSlots);
      syncSlotModelList(battleState.makerSlots);

      for (const [uid, visual] of dropZoneVisuals.entries()) {
        if (!activeDropUidSet.has(uid)) {
          releaseUnitVisual(visual);
          dropZoneVisuals.delete(uid);
        }
      }

      const ensureSlotModel = (slotList: readonly CardDropZoneSlot[]) => {
        for (let i = 0; i < slotList.length; i++) {
          const slot = slotList[i];
          const shouldDisplay = showArPrepSlotModel || !slot.deployed;
          if (
            slot.uid &&
            slot.unitId &&
            shouldDisplay &&
            !isEquipmentCardId(slot.unitId) &&
            !dropZoneVisuals.has(slot.uid)
          ) {
            const anchor = cardDropZone.getSlotAnchor(slot.sectionIndex, slot.slotIndex);
            _dzSlotWorldTmp.set(anchor.localX, anchor.localY, anchor.localZ);
            cardTrayPivot.localToWorld(_dzSlotWorldTmp);
            const visual = acquireUnitVisual(
              slot.unitId,
              'allies',
              _dzSlotWorldTmp.x,
              _dzSlotWorldTmp.y,
              _dzSlotWorldTmp.z,
              DROP_ZONE_WORLD_HEADING,
              'idle',
              scene
            );
            visual.group.scale.setScalar(DROP_ZONE_MODEL_SCALE);
            dropZoneVisuals.set(slot.uid, visual);
          }
        }
      };
      ensureSlotModel(battleState.dropZoneSlots);
      ensureSlotModel(battleState.makerSlots);

      activeToolFoodDropUidSet.clear();
      for (let i = 0; i < battleState.toolFoodSlots.length; i++) {
        const tSlot = battleState.toolFoodSlots[i];
        const shouldDisplay = showArPrepSlotModel || !tSlot.deployed;
        if (tSlot.uid && tSlot.unitId && shouldDisplay && isEquipmentCardId(tSlot.unitId)) {
          activeToolFoodDropUidSet.add(tSlot.uid);
        }
      }
      for (const [uid, eqVisual] of toolFoodDropVisuals.entries()) {
        if (!activeToolFoodDropUidSet.has(uid)) {
          eqVisual.group.parent?.remove(eqVisual.group);
          eqVisual.dispose();
          toolFoodDropVisuals.delete(uid);
        }
      }
      for (let i = 0; i < battleState.toolFoodSlots.length; i++) {
        const tSlot = battleState.toolFoodSlots[i];
        const shouldDisplay = showArPrepSlotModel || !tSlot.deployed;
        if (
          tSlot.uid &&
          tSlot.unitId &&
          shouldDisplay &&
          isEquipmentCardId(tSlot.unitId) &&
          !toolFoodDropVisuals.has(tSlot.uid)
        ) {
          const anchor = cardDropZone.getSlotAnchor(tSlot.sectionIndex, tSlot.slotIndex);
          _dzSlotWorldTmp.set(anchor.localX, anchor.localY + 0.48, anchor.localZ);
          cardTrayPivot.localToWorld(_dzSlotWorldTmp);
          const eqVisual = createEquipmentModel(tSlot.unitId, {
            position: { x: _dzSlotWorldTmp.x, y: _dzSlotWorldTmp.y, z: _dzSlotWorldTmp.z },
            heading: DROP_ZONE_WORLD_HEADING,
            castShadow: qualityProfile.shadowsEnabled,
            maxAnisotropy: maxAniso,
            scale: 1.55,
            rotateSlowly: true,
            qualityTier: qualityProfile.equipmentQuality,
          });
          scene.add(eqVisual.group);
          toolFoodDropVisuals.set(tSlot.uid, eqVisual);
        }
      }
      const nextOcc = new Set<string>();
      for (const s of battleState.dropZoneSlots) {
        if (s.unitId) nextOcc.add(`${s.sectionIndex}:${s.slotIndex}`);
      }
      for (const s of battleState.makerSlots) {
        if (s.unitId) nextOcc.add(`${s.sectionIndex}:${s.slotIndex}`);
      }
      for (const s of battleState.toolFoodSlots) {
        if (s.unitId) nextOcc.add(`${s.sectionIndex}:${s.slotIndex}`);
      }
      occupiedArSlotKeysRef.current = nextOcc;
    };
    syncDropZoneTexturesRef.current = syncDropZoneEntities;
    syncDropZoneEntities();

    const completeWestTeleportImmediately = () => {
      if (westTeleportStage === 'idle' && displayedWestIsland === battleState.activeWestIsland) {
        return;
      }
      displayedWestIsland = battleState.activeWestIsland;
      teleportTargetWestIsland = battleState.activeWestIsland;
      westTeleportStage = 'idle';
      westTeleportElapsed = 0;
      westSX = 1;
      westSY = 1;
      westTwistY = 0;
      westLiftY = 0;
      westTeleportPivot.position.set(westCurCenterX, DEPLOYMENT_GROUND_Y + westCurLiftBaseY, 0);
      westTeleportPivot.rotation.y = 0;
      westTeleportPivot.scale.setScalar(westCurScale);
      teleportFxGroup.position.set(westCurCenterX, DEPLOYMENT_GROUND_Y + westCurLiftBaseY, 0);
      teleportFxGroup.scale.setScalar(westCurScale);
      teleportFxGroup.visible = false;
      syncDisplayedIslandMeshes();
      syncActiveIslandEntities();
      const repositionWestEntityVisual = (unit: LaneUnitEntity) => {
        if (unit.faction !== 'allies') return;
        const visual = battleUnitVisuals.get(unit.uid);
        if (visual) {
          mapWestBoardCoords(unit.x, unit.y, unit.z, _westBoardTmp);
          visual.group.scale.setScalar(westCurScale * unit.combat.renderScale);
          visual.group.position.copy(_westBoardTmp);
          visual.group.rotation.y = unit.heading;
        }
      };
      for (const unit of battleState.units) {
        repositionWestEntityVisual(unit);
      }
      for (const mini of battleState.miniatures) {
        repositionWestEntityVisual(mini);
      }
      for (const lane of battleState.lanes) {
        for (const slot of lane.buildingSlots) {
          const bVisual = battleBuildingVisuals.get(slot.id);
          if (bVisual) {
            mapWestBoardCoords(slot.center.x, slot.center.y, slot.center.z, _westBoardTmp);
            bVisual.group.scale.setScalar(westCurScale);
            bVisual.group.position.copy(_westBoardTmp);
            bVisual.group.rotation.y = 0;
          }
        }
      }
      buildingsTransformDirty = true;
    };

    const vfxPools = createSparkAndProjectilePools(fullBoxGeo, boardPivot);

    let currentBoardYaw = PREP_BOARD_YAW;
    let boardYawFrom = PREP_BOARD_YAW;
    let boardYawTo = PREP_BOARD_YAW;
    let boardTurnElapsed = BOARD_TURN_DURATION;
    let lastTurnPhase = battleState.phase;
    let battleBuildingCamRendered = false;
    let prevWantBattleBuildingCam = false;
    let cloudTransActive = false;
    let cloudTransElapsed = 0;
    let cloudTransTargetBattle = false;
    const setBoardYawTarget = (nextYaw: number) => {
      if (Math.abs(nextYaw - boardYawTo) < 1e-4) return;
      boardYawFrom = currentBoardYaw;
      boardYawTo = nextYaw;
      boardTurnElapsed = 0;
    };

    let lastHudSyncAt = 0;
    let lastHudStateSig = '';
    const computeQuickHudSig = () => {
      let aAlive = 0;
      let eAlive = 0;
      let equipCount = 0;
      for (let i = 0; i < battleState.units.length; i++) {
        const u = battleState.units[i];
        if (u.hp > 0) {
          if (u.faction === 'allies') aAlive++;
          else eAlive++;
          if (u.equippedItemId) equipCount++;
        }
      }
      const tfSig = battleState.toolFoodSlots.map((s) => s.unitId ?? '').join('.');
      return `${battleState.phase}|${battleState.outcome}|${battleState.round}|${Math.ceil(battleState.prepTimer)}|${battleState.pendingBuffChoices ? Math.ceil(battleState.buffDraftTimer) : -1}|${Math.floor(battleState.pearls)}|${battleState.playerHp}:${battleState.enemyHp}|${Math.round(battleState.westKeepHp)}|${Math.round(battleState.eastKeepHp)}|${aAlive}:${eAlive}|eq:${equipCount}|tf:${tfSig}|${battleState.cardBox.length}|${battleState.hand.join(',')}|${battleState.activeWestIsland}|${battleState.activeEastIsland}|${battleState.activeFormation}`;
    };
    const syncBattleHudState = (force = false) => {
      const now = performance.now();
      if (!force && now - lastHudSyncAt < 110) return;
      const sig = computeQuickHudSig();
      if (!force && sig === lastHudStateSig) return;
      lastHudSyncAt = now;
      lastHudStateSig = sig;
      setBattleHud(getLaneBattleHudSnapshot(battleState));
    };
    syncBattleHudState(true);

    reportProgress(94, 'Compiling Sanctuary Shaders...', 'Warming 3D materials and lighting');
    await yieldFrame();
    if (cancelled) {
      runEarlyCleanups();
      return;
    }

    if (qualityProfile.enableShaderPrewarm) {
      renderer.compile(scene, camera);
    }

    // Continuous smooth animation + 4-direction pan, scroll zoom, and strict map-border clamping
    let isMounted = true;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let renderSeq = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    const keysDown = new Set<string>();
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerY = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!isMounted) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          if (renderDirty) {
            cb();
          } else {
            frameId = window.setTimeout(cb, 24);
          }
        }
      };
      frameId = window.setTimeout(poll, 4);
    }

    const spawnTeleportBurst = (colorHex: number, outward: boolean) => {
      vfxPools.spawnTeleportBurst(
        westCurCenterX,
        colorHex,
        outward,
        westCurScale,
        DEPLOYMENT_GROUND_Y + westCurLiftBaseY
      );
    };

    function updateWorldAnimations(elapsed: number, dt: number, battleSimDt: number = dt) {
      const isArPrepNow =
        isPhygitalScene &&
        battleState.phase === 'player_prep' &&
        battleState.outcome === 'ongoing';
      if (prevIsArPrepNow !== isArPrepNow) {
        prevIsArPrepNow = isArPrepNow;
        if (isArPrepNow) {
          renderer.setClearColor(0x000000, 0);
          scene.background = null;
          scene.fog = null;
          if (isInspecting) exitInspectMode();
          currentCamX = 0;
          currentCamZ = 185.75;
          currentCamY = getPhygitalSlotAreaCamY(viewWidth, viewHeight);
          targetCamX = currentCamX;
          targetCamY = currentCamY;
          targetCamZ = currentCamZ;
        } else {
          renderer.setClearColor(0x1b130f, 1);
          scene.background = digitalBgColor;
          scene.fog = digitalFog;
          westCurCenterX = BATTLE_WEST_ISLAND_CENTER_X;
          westCurScale = 1;
          westCurLiftBaseY = 0;
          currentCamX = 0;
          currentCamY = DEFAULT_CAMERA_Y;
          currentCamZ = DEFAULT_CAMERA_Z;
          targetCamX = 0;
          targetCamY = DEFAULT_CAMERA_Y;
          targetCamZ = DEFAULT_CAMERA_Z;
          syncDisplayedIslandMeshes();
          syncActiveIslandEntities();
        }
      }

      // 1. GPU-driven wind sway on island foliage & hanging sky vines
      swayUniforms.uTime.value = elapsed;

      // 4. Warm flickering torches (West/Bridges) + pulsing Jade & Systema red/white emissives
      warmEmissiveMat.emissiveIntensity = 1.38 + Math.sin(elapsed * 6.8) * 0.22;
      jadeEmissiveMat.color.setScalar(0.96 + 0.16 * Math.sin(elapsed * 4.5));
      systemaRedEmissiveMat.emissiveIntensity = 1.55 + 0.45 * Math.sin(elapsed * 5.2);
      systemaWhiteEmissiveMat.emissiveIntensity = 1.25 + 0.3 * Math.cos(elapsed * 4.4);

      const emissiveInterval = settingsRef.current.reducedMotion
        ? Infinity
        : isLowQuality || battleState.units.length + battleState.miniatures.length > 20
          ? 0.05
          : 0;
      if (lastEmissiveUpdateAt < 0 || elapsed - lastEmissiveUpdateAt >= emissiveInterval) {
        lastEmissiveUpdateAt = elapsed;
        westIslandBundles[displayedWestIsland]?.updateEmissives(elapsed);
        eastIslandBundles[battleState.activeEastIsland]?.updateEmissives(elapsed);
        bridgeBundle.updateEmissives(elapsed);
      }

      // 4a. Prep <-> Battle island staging: center & scale up Player Island in Prep,
      // then scale down back to West dock and drop Enemy Island from the sky for Battle
      const isPrepSingleIsland = battleState.phase === 'player_prep';
      const immediateStaging = softwareGl || settingsRef.current.reducedMotion;
      if (prevStagingIsPrep !== isPrepSingleIsland) {
        prevStagingIsPrep = isPrepSingleIsland;
        battleStagingElapsed = 0;
        bridgeSparkAccum = 0;
        eastImpactSparked = false;
      } else if (!isPrepSingleIsland) {
        battleStagingElapsed += battleSimDt;
      }

      const targetWestCenterX = isPrepSingleIsland
        ? PREP_WEST_ISLAND_CENTER_X
        : BATTLE_WEST_ISLAND_CENTER_X;
      const targetWestScale = isPrepSingleIsland ? PREP_WEST_ISLAND_SCALE : 1;
      const targetWestLiftBaseY = isPrepSingleIsland ? PREP_WEST_ISLAND_LIFT_Y : 0;

      if (immediateStaging) {
        westCurCenterX = targetWestCenterX;
        westCurScale = targetWestScale;
        westCurLiftBaseY = targetWestLiftBaseY;
      } else {
        const lambda = isPrepSingleIsland ? 6.5 : 5.6;
        westCurCenterX = THREE.MathUtils.damp(westCurCenterX, targetWestCenterX, lambda, dt);
        westCurScale = THREE.MathUtils.damp(westCurScale, targetWestScale, lambda, dt);
        westCurLiftBaseY = THREE.MathUtils.damp(westCurLiftBaseY, targetWestLiftBaseY, lambda, dt);
        if (Math.abs(westCurCenterX - targetWestCenterX) < 0.02) westCurCenterX = targetWestCenterX;
        if (Math.abs(westCurScale - targetWestScale) < 0.002) westCurScale = targetWestScale;
        if (Math.abs(westCurLiftBaseY - targetWestLiftBaseY) < 0.01) {
          westCurLiftBaseY = targetWestLiftBaseY;
        }
      }

      // 4b. West Island Two-Stage Teleport Animation (previous vanishes -> next teleports in)
      westSX = 1;
      westSY = 1;
      westTwistY = 0;
      westLiftY = 0;
      let westTeleportActive = false;

      if (westTeleportStage !== 'idle') {
        westTeleportActive = true;
        buildingsTransformDirty = true;
        westTeleportElapsed += softwareGl ? 1 : dt;

        if (westTeleportStage === 'out') {
          const rawP = Math.min(1, westTeleportElapsed / TELEPORT_OUT_DUR);
          const easeOut = rawP * rawP;
          westSX = Math.max(0.03, 1 - easeOut * 0.96);
          westSY = 1 + easeOut * 0.55;
          westTwistY = easeOut * 0.36;
          westLiftY = easeOut * 2.4;

          teleportFxGroup.visible = true;
          teleportOuterMat.opacity = Math.sin(rawP * Math.PI * 0.5) * 0.28;
          teleportOuterMesh.scale.set(
            0.25 + 0.75 * (1 - easeOut * 0.65),
            1,
            0.25 + 0.75 * (1 - easeOut * 0.65)
          );
          teleportCoreMat.opacity = rawP * 0.72;
          teleportCoreMesh.scale.set(0.5 + rawP * 0.8, 1, 0.5 + rawP * 0.8);
          teleportRingMat.opacity = (1 - rawP * 0.25) * 0.68;
          teleportRingMesh.position.y = -2 + rawP * 14;
          teleportRingMesh.scale.setScalar(1 - rawP * 0.65);

          if (rawP >= 1) {
            displayedWestIsland = teleportTargetWestIsland;
            syncDisplayedIslandMeshes();
            syncActiveIslandEntities();
            const nextAccent = parseInt(
              WEST_ISLAND_THEMES[displayedWestIsland].accentHex.replace('#', ''),
              16
            );
            teleportOuterMat.color.setHex(Number.isFinite(nextAccent) ? nextAccent : 0x6dd0ff);
            spawnTeleportBurst(Number.isFinite(nextAccent) ? nextAccent : 0x6dd0ff, true);
            westTeleportStage = 'in';
            westTeleportElapsed = 0;
          }
        }

        if (westTeleportStage === 'in') {
          const rawP = Math.min(1, westTeleportElapsed / TELEPORT_IN_DUR);
          const easeIn = 1 - Math.pow(1 - rawP, 3);
          westSX = 0.04 + easeIn * 0.96;
          westSY = 1.48 - easeIn * 0.48;
          westTwistY = -0.32 * (1 - easeIn);
          westLiftY = 2.1 * (1 - easeIn);

          teleportFxGroup.visible = true;
          teleportOuterMat.opacity = (1 - rawP) * 0.28;
          teleportOuterMesh.scale.set(0.45 + easeIn * 0.6, 1, 0.45 + easeIn * 0.6);
          teleportCoreMat.opacity = Math.pow(1 - rawP, 1.5) * 0.72;
          teleportCoreMesh.scale.set(1.2 - rawP * 0.6, 1, 1.2 - rawP * 0.6);
          teleportRingMat.opacity = (1 - rawP) * 0.7;
          teleportRingMesh.position.y = 10 - easeIn * 12;
          teleportRingMesh.scale.setScalar(0.35 + easeIn * 0.72);

          if (rawP >= 1) {
            westTeleportStage = 'idle';
            westTeleportActive = false;
            westSX = 1;
            westSY = 1;
            westTwistY = 0;
            westLiftY = 0;
            teleportFxGroup.visible = false;
          }
        }
      } else {
        teleportFxGroup.visible = false;
      }

      const westTotalSX = westCurScale * westSX;
      const westTotalSY = westCurScale * westSY;
      const westTotalLiftY = westCurLiftBaseY + westLiftY;
      westTeleportPivot.position.set(westCurCenterX, DEPLOYMENT_GROUND_Y + westTotalLiftY, 0);
      westTeleportPivot.rotation.y = westTwistY;
      westTeleportPivot.scale.set(westTotalSX, westTotalSY, westTotalSX);

      teleportFxGroup.position.set(westCurCenterX, DEPLOYMENT_GROUND_Y + westCurLiftBaseY, 0);
      teleportFxGroup.scale.setScalar(westCurScale);

      const westTransformKey = `${westCurCenterX.toFixed(3)},${westTotalSX.toFixed(3)},${westTotalSY.toFixed(3)},${westTotalLiftY.toFixed(3)},${westTwistY.toFixed(3)}`;
      if (westTransformKey !== lastWestBuildingKey) {
        lastWestBuildingKey = westTransformKey;
        buildingsTransformDirty = true;
      }

      if (eastSwapElapsed < EAST_SWAP_DURATION) {
        eastSwapElapsed = Math.min(EAST_SWAP_DURATION, eastSwapElapsed + dt);
      }
      const eastT = eastSwapElapsed / EAST_SWAP_DURATION;
      const eastEase = 1 - Math.pow(1 - eastT, 3);
      const eastLiftY = eastT < 1 ? -1.15 * (1 - eastEase) : 0;

      let showEastIsland = false;
      let showBridge = false;
      if (!isPrepSingleIsland) {
        if (immediateStaging) {
          eastCurFallY = 0;
          showEastIsland = true;
          showBridge = true;
          bridgeBundle.setRevealProgress(1);
          bridgeBundle.group.position.y = 0;
        } else {
          const dropProg = THREE.MathUtils.clamp(
            (battleStagingElapsed - EAST_SKY_FALL_DELAY) / EAST_SKY_FALL_DURATION,
            0,
            1
          );
          showEastIsland = dropProg > 0;
          eastCurFallY = evaluateSkyFallOffsetY(dropProg, EAST_SKY_FALL_START_Y);
          if (dropProg >= 0.96 && !eastImpactSparked) {
            eastImpactSparked = true;
            for (let k = 0; k < 18; k++) {
              const ang = (k / 18) * Math.PI * 2;
              const radius = 34 + (k % 3) * 4;
              vfxPools.pushSpark({
                x: 48 + Math.cos(ang) * radius,
                y: DEPLOYMENT_GROUND_Y + 0.4 + (k % 3) * 0.45,
                z: Math.sin(ang) * radius,
                vy: 2.8 + (k % 4) * 0.7,
                life: 0.56,
                maxLife: 0.56,
                color: k % 2 === 0 ? 0xf0c86e : 0xff5a4f,
                size: 0.62,
              });
            }
          }
          const bridgeTimeProg = THREE.MathUtils.clamp(
            (battleStagingElapsed - BRIDGE_REVEAL_DELAY) / BRIDGE_REVEAL_DURATION,
            0,
            1
          );
          const westClearGate = THREE.MathUtils.clamp((-24 - westCurCenterX) / 14, 0, 1);
          const bridgeReveal = Math.min(bridgeTimeProg, westClearGate);
          showBridge = bridgeReveal > 0.005;
          if (showBridge) {
            bridgeBundle.setRevealProgress(bridgeReveal);
            if (bridgeReveal < 0.995) {
              bridgeSparkAccum += dt;
              if (bridgeSparkAccum >= 0.055) {
                bridgeSparkAccum = 0;
                const frontX = -9.5 + bridgeReveal * 19.0;
                for (const sideSign of [-1, 1]) {
                  vfxPools.pushSpark({
                    x: frontX,
                    y: DEPLOYMENT_GROUND_Y + 0.85,
                    z: sideSign * 3.8,
                    vy: 2.8,
                    life: 0.42,
                    maxLife: 0.42,
                    color: sideSign < 0 ? 0xf0c86e : 0x6dd0ff,
                    size: 0.46,
                  });
                }
              }
            }
          } else {
            bridgeBundle.setRevealProgress(0);
          }
          bridgeBundle.group.position.y = 0;
        }
      } else {
        eastCurFallY = EAST_SKY_FALL_START_Y;
        bridgeSparkAccum = 0;
        bridgeBundle.setRevealProgress(0);
        bridgeBundle.group.position.y = 0;
      }

      eastIslandHolder.position.y = eastCurFallY + eastLiftY;
      islandMonuments.tableGroup.visible = !isArPrepNow;
      islandMonuments.boardGroup.visible = !isArPrepNow;
      westTeleportPivot.visible = !isArPrepNow;
      eastIslandHolder.visible = !isArPrepNow && showEastIsland;
      bridgeBundle.group.visible = !isArPrepNow && showBridge;
      islandMonuments.setPrepSingleIslandMode(isPrepSingleIsland);

      islandMonuments.update(elapsed);
      cardRack.update(
        elapsed,
        battleState.phase === 'player_prep' ? hoveredRackCardIndex : null,
        battleState.phase === 'player_prep' ? selectedHandIndexRef.current : null,
        dt
      );
      const canDrawFromBox =
        battleState.phase === 'player_prep' &&
        battleState.pendingBuffChoices === null &&
        battleState.cardBox.length > 0 &&
        battleState.hand.some((c) => c === null);
      cardBox.update(
        elapsed,
        battleState.phase === 'player_prep' && hoveredCardBox,
        canDrawFromBox,
        dt
      );
      shopCabinet.update(
        elapsed,
        battleState.phase === 'player_prep' && hoveredShopCabinet,
        battleState.phase === 'player_prep' ? hoveredShopSlotIndex : null,
        dt
      );
      if (cardPickFlights.hasActiveFlights()) {
        cardPickFlights.update(dt, (landedHandIndex, endPosLocal) => {
          flyingHandIndices.delete(landedHandIndex);
          syncCardRackHand(true);
          cardTrayPivot.updateMatrixWorld(true);
          boardPivot.updateMatrixWorld(true);
          vfxPools.spawnTrayBurst(
            endPosLocal.x,
            endPosLocal.y + 1.2,
            endPosLocal.z,
            cardTrayPivot,
            boardPivot,
            5,
            (k) => (k % 2 === 0 ? 0xf0c86e : 0x4de0dc),
            { spreadX: 1.1, spreadZ: 1.0, life: 0.38, size: 0.42, vy: (k) => 2.3 + (k % 3) * 0.5 }
          );
          requestRender();
        });
      }
      if (battleState.phase !== 'player_prep' && (flyingHandIndices.size > 0 || pickHandSweep !== null)) {
        flyingHandIndices.clear();
        cardPickFlights.clear();
        pickHandSweep = null;
        syncCardRackHand(true);
      }
      playerZoneOverlay.update(elapsed);
      const activeHeldIdx =
        draggingHandIndex !== null ? draggingHandIndex : selectedHandIndexRef.current;
      const activeHeldUnitId =
        activeHeldIdx !== null ? (battleState.hand[activeHeldIdx] ?? null) : null;
      const activePhygitalCategory: DropZoneSlotCategory | null =
        isPhygitalScene && battleState.activeScanPickup
          ? battleState.activeScanPickup.category === 'tool' ||
            battleState.activeScanPickup.category === 'food'
            ? 'tool_food'
            : battleState.activeScanPickup.category
          : null;
      cardDropZone.setHighlightState({
        acceptingCardDrop:
          battleState.phase === 'player_prep' &&
          battleState.pendingBuffChoices === null &&
          (activeHeldIdx !== null || activePhygitalCategory !== null),
        alwaysShowSlotOutlines: isArPrepNow,
        activeCardCategory: activePhygitalCategory ?? getCardDropZoneCategory(activeHeldUnitId),
        hoveredSlot: battleState.phase === 'player_prep' ? hoveredDropZoneSlot : null,
        pickedSlot:
          battleState.phase === 'player_prep'
            ? (activeDragDropSlot ?? pickedDropSlotRef.current)
            : null,
        elapsed,
        dt,
      });

      if (laneHoverMesh.visible) {
        laneHoverMat.opacity = 0.32 + 0.1 * Math.sin(elapsed * 5.0);
      }

      const prevOutcome = battleState.outcome;
      const battleEvents = stepLaneBattle(
        battleState,
        Math.min(battleSimDt, 0.05),
        battlePausedRef.current,
        multiplayerRng
      );
      if (battleSimDt > 0.05) {
        let remSim = battleSimDt - 0.05;
        while (remSim > 1e-6) {
          const slice = Math.min(remSim, 0.05);
          remSim -= slice;
          const ev = stepLaneBattle(battleState, slice, battlePausedRef.current, multiplayerRng);
          if (ev.spawnedUnits.length) battleEvents.spawnedUnits.push(...ev.spawnedUnits);
          if (ev.removedUnitIds.length) battleEvents.removedUnitIds.push(...ev.removedUnitIds);
          if (ev.completedBuildings.length) battleEvents.completedBuildings.push(...ev.completedBuildings);
          if (ev.sparks.length) battleEvents.sparks.push(...ev.sparks);
          if (ev.projectiles.length) battleEvents.projectiles.push(...ev.projectiles);
          battleEvents.buffDraftTriggered = battleEvents.buffDraftTriggered || ev.buffDraftTriggered;
          battleEvents.buffDraftAutoSelected =
            ev.buffDraftAutoSelected ?? battleEvents.buffDraftAutoSelected;
          battleEvents.shopOpened = battleEvents.shopOpened || ev.shopOpened;
          battleEvents.phaseChanged = battleEvents.phaseChanged || ev.phaseChanged;
          battleEvents.roundCardsGranted += ev.roundCardsGranted;
        }
      }
      if (
        battleState.isMultiplayer &&
        multiplayerSessionRef.current?.role === 'host' &&
        (battleState.phase === 'battle' || battleState.phase === 'player_prep' || battleState.phase === 'finished')
      ) {
        const now = performance.now();
        if (battleState.phase !== lastMpFramePhase || now - lastMpFrameAt >= 120) {
          lastMpFrameAt = now;
          lastMpFramePhase = battleState.phase;
        const mpSession = multiplayerSessionRef.current;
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
        }
      }
      if (battleEvents.roundCardsGranted > 0) {
        if (isPhygitalScene) {
          flashDropZoneHintRef.current(
            `+${battleEvents.roundCardsGranted} Card${battleEvents.roundCardsGranted === 1 ? '' : 's'} drawn for Round ${battleState.round}`
          );
        } else {
          cardBox.syncBox(battleState.cardBox, portraitUrlsRef.current);
          cardBox.triggerRoundGrantAnimation();
          cardTrayPivot.updateMatrixWorld(true);
          boardPivot.updateMatrixWorld(true);
          cardBox.getAnchorLocal(_cardBoxAnchorTmp);
          vfxPools.spawnTrayBurst(
            _cardBoxAnchorTmp.x,
            _cardBoxAnchorTmp.y,
            _cardBoxAnchorTmp.z,
            cardTrayPivot,
            boardPivot,
            6,
            0x4de0dc,
            { stepY: 0.3, life: 0.5, size: 0.5 }
          );
          flashDropZoneHintRef.current(
            `+${battleEvents.roundCardsGranted} Cards delivered to Card Box for Round ${battleState.round}`
          );
        }
      }
      if (battleState.phase !== 'player_prep' && westTeleportStage !== 'idle') {
        completeWestTeleportImmediately();
      } else {
        syncDisplayedIslandMeshes();
      }

      for (let i = 0; i < battleEvents.spawnedUnits.length; i++) {
        const spawned = battleEvents.spawnedUnits[i];
        if (battleUnitVisuals.has(spawned.uid)) continue;
        const visual = acquireUnitVisual(
          spawned.unitId,
          spawned.faction,
          spawned.x,
          spawned.y,
          spawned.z,
          spawned.heading,
          spawned.animState
        );
        visual.group.scale.setScalar(spawned.combat.renderScale);
        unitSmoothedYaw.set(spawned.uid, spawned.heading);
        unitLastLogicalX.set(spawned.uid, spawned.x);
        unitLastLogicalZ.set(spawned.uid, spawned.z);
        battleUnitVisuals.set(spawned.uid, visual);
      }

      for (const built of battleEvents.completedBuildings) {
        const lane = battleState.lanes[built.laneIndex];
        const slot = lane?.buildingSlots.find((s) => s.id === built.slotId);
        if (slot && !battleBuildingVisuals.has(slot.id)) {
          const bVisual = createVoxelBuilding(built.buildingId, {
            position: { x: slot.center.x, y: slot.center.y, z: slot.center.z },
            castShadow: qualityProfile.shadowsEnabled,
            maxAnisotropy: maxAniso,
          });
          boardPivot.add(bVisual.group);
          battleBuildingVisuals.set(slot.id, bVisual);
          buildingsTransformDirty = true;
        }
      }

      const westTransformNonId = isWestTransformNonIdentity();
      for (const sp of battleEvents.sparks) {
        let spX = sp.x;
        let spY = sp.y;
        let spZ = sp.z;
        if (westTransformNonId && sp.x <= 8) {
          mapWestBoardCoords(sp.x, sp.y, sp.z, _westBoardTmp);
          spX = _westBoardTmp.x;
          spY = _westBoardTmp.y;
          spZ = _westBoardTmp.z;
        }
        vfxPools.spawnBoardBurst(spX, spY, spZ, 3, sp.color, {
          spreadXZ: 0.55,
          stepY: 0.18,
          vy: (k) => 2.2 + k * 0.9,
          life: 0.42,
          size: (sp.kind === 'keep' || sp.kind === 'build' ? 0.48 : 0.34) * (sp.x <= 8 ? westCurScale : 1),
        });
      }

      for (const proj of battleEvents.projectiles) {
        vfxPools.pushProjectile({
          fromX: proj.fromX,
          fromY: proj.fromY,
          fromZ: proj.fromZ,
          toX: proj.toX,
          toY: proj.toY,
          toZ: proj.toZ,
          age: 0,
          durationSec: Math.max(0.08, proj.durationSec),
          arcHeight: proj.arcHeight,
          color: proj.color,
          kind: proj.kind,
          scale: proj.scale,
        });
      }

      for (let i = 0; i < battleEvents.removedUnitIds.length; i++) {
        const removedUid = battleEvents.removedUnitIds[i];
        const visual = battleUnitVisuals.get(removedUid);
        if (visual) {
          releaseUnitVisual(visual);
          battleUnitVisuals.delete(removedUid);
        }
        unitSmoothedYaw.delete(removedUid);
        unitLastLogicalX.delete(removedUid);
        unitLastLogicalZ.delete(removedUid);
        if (isInspecting && inspectUnitUid === removedUid) {
          exitInspectMode();
        }
      }

      const cosTwist = Math.cos(westTwistY);
      const sinTwist = Math.sin(westTwistY);
      const mainUnitsCount = battleState.units.length;
      const totalUnits = mainUnitsCount + battleState.miniatures.length;
      const useCrowdLod = totalUnits > qualityProfile.crowdLodThreshold;

      if (totalUnits > 0) {
        boardPivot.updateMatrix();
        boardPivot.matrixWorld.copy(boardPivot.matrix);
        camera.updateMatrixWorld();
        _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        _frustum.setFromProjectionMatrix(_projScreenMatrix);
      }

      const camFocusX = isInspecting
        ? _warriorPos.x
        : battleBuildingCamRendered
          ? BATTLE_BUILDING_LOOK_AT.x
          : currentCamX;
      const camFocusZ = isInspecting
        ? _warriorPos.z
        : battleBuildingCamRendered
          ? BATTLE_BUILDING_LOOK_AT.z
          : currentCamZ;
      visibleUnitEntries.length = 0;

      if (unitDropSettling) {
        unitDropSettling.elapsed += dt;
        if (unitDropSettling.elapsed >= unitDropSettling.duration) {
          unitDropSettling = null;
        }
      }

      if (unitFormationGlides.size > 0) {
        for (const [gUid, g] of unitFormationGlides.entries()) {
          g.elapsed += dt;
          if (g.elapsed >= g.duration) {
            unitFormationGlides.delete(gUid);
          }
        }
      }

      voxelHealthBars.beginFrame();

      for (let i = 0; i < totalUnits; i++) {
        const unit =
          i < mainUnitsCount
            ? battleState.units[i]
            : battleState.miniatures[i - mainUnitsCount];
        let visual = battleUnitVisuals.get(unit.uid);
        if (!visual && (unit.hp > 0 || unit.defeatTimer > 0)) {
          visual = acquireUnitVisual(
            unit.unitId,
            unit.faction,
            unit.x,
            unit.y,
            unit.z,
            unit.heading,
            unit.animState
          );
          visual.group.scale.setScalar(unit.combat.renderScale);
          unitSmoothedYaw.set(unit.uid, unit.heading);
          unitLastLogicalX.set(unit.uid, unit.x);
          unitLastLogicalZ.set(unit.uid, unit.z);
          battleUnitVisuals.set(unit.uid, visual);
        }
        if (!visual) continue;
        if (isArPrepNow) {
          visual.group.visible = false;
          continue;
        }
        if (isPrepSingleIsland && (unit.x > 8 || unit.faction === 'systema')) {
          visual.group.visible = false;
          continue;
        }
        if (!isPrepSingleIsland && unit.x > 8 && !showEastIsland) {
          visual.group.visible = false;
          continue;
        }
        visual.group.visible = true;
        const isMapDragged = draggingMapUnitUid === unit.uid && draggingMapUnitPos !== null;
        const isSettlingDrop =
          unitDropSettling !== null && unitDropSettling.uid === unit.uid;
        const formationGlide = unitFormationGlides.get(unit.uid) ?? null;

        let lx = unit.x;
        let ly = unit.y;
        let lz = unit.z;
        let localScale = 1;

        if (isMapDragged && draggingMapUnitPos) {
          lx = draggingMapUnitPos.x;
          ly = DEPLOYMENT_GROUND_Y + 2.45 + Math.sin(elapsed * 4.8) * 0.22;
          lz = draggingMapUnitPos.z;
          localScale = 1.12;
        } else if (isSettlingDrop && unitDropSettling) {
          const settleT = Math.min(1, unitDropSettling.elapsed / unitDropSettling.duration);
          const settleEase = 1 - Math.pow(1 - settleT, 3);
          ly = unitDropSettling.startY + (unit.y - unitDropSettling.startY) * settleEase;
          localScale = 1.12 - 0.12 * settleEase;
        } else if (formationGlide) {
          const gt = Math.min(1, formationGlide.elapsed / formationGlide.duration);
          const ge = gt * gt * gt * (gt * (gt * 6 - 15) + 10);
          lx = formationGlide.fromX + (formationGlide.toX - formationGlide.fromX) * ge;
          lz = formationGlide.fromZ + (formationGlide.toZ - formationGlide.fromZ) * ge;
          ly = unit.y + Math.sin(ge * Math.PI) * 0.85;
        } else if (unit.x > 8) {
          ly = unit.y + eastCurFallY + eastLiftY;
        }

        const displayYaw = resolveUnitDisplayYaw(
          unit.uid,
          unit.heading,
          lx,
          lz,
          dt,
          isMapDragged || battleEvents.phaseChanged
        );
        const unitRenderScale = unit.combat.renderScale;
        if (westTransformNonId && lx <= 8) {
          visual.group.position.set(
            westCurCenterX +
              ((lx - WEST_ISLAND_CENTER_X) * cosTwist + lz * sinTwist) * westTotalSX,
            DEPLOYMENT_GROUND_Y + westTotalLiftY + (ly - DEPLOYMENT_GROUND_Y) * westTotalSY,
            (-(lx - WEST_ISLAND_CENTER_X) * sinTwist + lz * cosTwist) * westTotalSX
          );
          visual.group.rotation.y = displayYaw + westTwistY;
          visual.group.scale.set(
            localScale * unitRenderScale * westTotalSX,
            localScale * unitRenderScale * westTotalSY,
            localScale * unitRenderScale * westTotalSX
          );
        } else {
          visual.group.position.set(lx, ly, lz);
          visual.group.rotation.y = displayYaw;
          visual.group.scale.setScalar(localScale * unitRenderScale);
        }

        const isInspected = isInspecting && inspectUnitUid === unit.uid;
        _unitWorldPos
          .set(
            visual.group.position.x,
            visual.group.position.y + visual.heightWorldUnits * 0.5 * unitRenderScale * westTotalSY,
            visual.group.position.z
          )
          .applyMatrix4(boardPivot.matrixWorld);
        _unitSphere.center.copy(_unitWorldPos);
        _unitSphere.radius = Math.max(3.6, visual.heightWorldUnits * 1.5 * unitRenderScale * westTotalSX);

        const inView = isInspected || isMapDragged || westTeleportActive || _frustum.intersectsSphere(_unitSphere);
        const animToPlay =
          isInspected && manualInspectAnim !== null ? manualInspectAnim : unit.animState;

        if (
          inView &&
          visual.group.visible &&
          unit.hp > 0 &&
          unit.defeatTimer === 0 &&
          !westTeleportActive &&
          (!getPlayableUnitMeta(unit.unitId).isMaker || unit.combat.isDuwendeGuard)
        ) {
          const effScaleY = visual.group.scale.y;
          _hbWorldTmp
            .set(
              visual.group.position.x,
              visual.group.position.y + (visual.heightWorldUnits + 0.72) * effScaleY,
              visual.group.position.z
            )
            .applyMatrix4(boardPivot.matrixWorld);
          voxelHealthBars.syncUnitBar({
            uid: unit.uid,
            worldX: _hbWorldTmp.x,
            worldY: _hbWorldTmp.y,
            worldZ: _hbWorldTmp.z,
            hp: unit.hp,
            maxHp: unit.maxHp,
            shieldHp: unit.combat.statuses.shieldHp,
            faction: unit.faction,
            hasEquipment: unit.equippedItemId !== null,
            cameraQuat: camera.quaternion,
            scale: THREE.MathUtils.clamp(effScaleY * 0.92, 0.85, 1.85),
          });
        }

        if (!inView) {
          visual.setDetailLevel?.('culled');
          visual.setCastShadow?.(false);
          visual.update(dt, elapsed, animToPlay);
          continue;
        }

        if (!useCrowdLod || isInspected || isMapDragged) {
          visual.setDetailLevel?.('high');
          visual.setCastShadow?.(qualityProfile.shadowsEnabled);
          visual.update(dt, elapsed, animToPlay);
        } else {
          const dx = _unitWorldPos.x - camFocusX;
          const dz = _unitWorldPos.z - camFocusZ;
          const distSq = dx * dx + dz * dz;
          const priorityFactor = isInspected
            ? 0
            : unit.animState === 'attack' || unit.animState === 'defeat'
              ? 0.55
              : 1;
          const idx = visibleUnitEntries.length;
          let entry = visibleEntryPool[idx];
          if (!entry) {
            entry = { unit, visual, score: distSq * priorityFactor };
            visibleEntryPool[idx] = entry;
          } else {
            entry.unit = unit;
            entry.visual = visual;
            entry.score = distSq * priorityFactor;
          }
          visibleUnitEntries.push(entry);
        }
      }

      voxelHealthBars.endFrame();

      if (useCrowdLod && visibleUnitEntries.length > 0) {
        visibleUnitEntries.sort((a, b) => a.score - b.score);
        const highBudget = qualityProfile.getHighLodBudget(totalUnits);
        const medBudget = qualityProfile.getMedLodBudget(totalUnits);
        const shadowBudget = qualityProfile.getShadowBudget(totalUnits);

        for (let i = 0; i < visibleUnitEntries.length; i++) {
          const { unit, visual } = visibleUnitEntries[i];
          const lod: UnitLodLevel = i < highBudget ? 'high' : i < medBudget ? 'medium' : 'low';
          visual.setDetailLevel?.(lod);
          visual.setCastShadow?.(qualityProfile.shadowsEnabled && i < shadowBudget);
          const animToPlay =
            isInspecting && inspectUnitUid === unit.uid && manualInspectAnim !== null
              ? manualInspectAnim
              : unit.animState;
          visual.update(dt, elapsed, animToPlay);
        }
      }

      // Sync ground spawn & placement rings in logical West-island coordinates (child of westIslandHolder)
      // so rings scale & move with the island while following each character's live logical position
      const showSpawnPads = !isArPrepNow && isPrepSingleIsland && !westTeleportActive;
      spawnPadGroup.visible = showSpawnPads;
      if (showSpawnPads) {
        let padIdx = 0;
        for (let i = 0; i < mainUnitsCount && padIdx < spawnPadVisuals.length; i++) {
          const u = battleState.units[i];
          if (u.faction !== 'allies' || u.hp <= 0 || u.x > 8) continue;
          const glide = unitFormationGlides.get(u.uid);
          let px = u.x;
          let pz = u.z;
          if (draggingMapUnitUid === u.uid && draggingMapUnitPos) {
            px = draggingMapUnitPos.x;
            pz = draggingMapUnitPos.z;
          } else if (glide) {
            const gt = Math.min(1, glide.elapsed / glide.duration);
            const ge = gt * gt * gt * (gt * (gt * 6 - 15) + 10);
            px = glide.fromX + (glide.toX - glide.fromX) * ge;
            pz = glide.fromZ + (glide.toZ - glide.fromZ) * ge;
          }
          const isBeingDragged = draggingMapUnitUid === u.uid;
          const spv = spawnPadVisuals[padIdx];
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.8 + padIdx * 0.9);
          spv.padGroup.visible = true;
          spv.padGroup.position.set(px, DEPLOYMENT_GROUND_Y + 0.15, pz);
          spv.ringMat.color.setHex(isBeingDragged ? 0xffdf78 : 0xf0c86e);
          spv.ringMat.opacity = isBeingDragged ? 0.92 : 0.62 + pulse * 0.16;
          spv.coreMat.color.setHex(isBeingDragged ? 0xffdf78 : 0xf0c86e);
          spv.coreMat.opacity = isBeingDragged ? 0.34 : 0.16 + pulse * 0.08;
          const sc = isBeingDragged ? 1.15 : 0.95 + pulse * 0.05;
          spv.ringMesh.scale.setScalar(sc);
          spv.coreMesh.scale.setScalar(sc);
          padIdx++;
        }

        const holdingCardToDeploy =
          battleState.pendingBuffChoices === null &&
          (draggingHandIndex !== null || selectedHandIndexRef.current !== null);
        const previewPads = previewFormationSpawnPads(battleState, holdingCardToDeploy);
        for (let i = 0; i < previewPads.length && padIdx < spawnPadVisuals.length; i++) {
          const preview = previewPads[i];
          const spv = spawnPadVisuals[padIdx];
          const isNext = preview.isNextSpawn;
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.8 + padIdx * 0.9);
          spv.padGroup.visible = true;
          spv.padGroup.position.set(preview.x, DEPLOYMENT_GROUND_Y + 0.15, preview.z);
          spv.ringMat.color.setHex(isNext ? 0xffdf78 : 0x6dd0ff);
          spv.ringMat.opacity = isNext ? 0.72 + pulse * 0.22 : 0.4 + pulse * 0.14;
          spv.coreMat.color.setHex(isNext ? 0xf0c86e : 0x6dd0ff);
          spv.coreMat.opacity = isNext ? 0.24 + pulse * 0.12 : 0.09 + pulse * 0.05;
          const sc = isNext ? 1.05 + pulse * 0.08 : 0.9;
          spv.ringMesh.scale.setScalar(sc);
          spv.coreMesh.scale.setScalar(sc);
          padIdx++;
        }

        for (; padIdx < spawnPadVisuals.length; padIdx++) {
          spawnPadVisuals[padIdx].padGroup.visible = false;
        }
      }

      // Position & animate 3D models standing above dropped cards in the stationary Card Drop Zone
      if (dropZoneVisuals.size > 0) {
        cardTrayPivot.updateMatrixWorld();
      }
      const updateSlotVisualList = (slotList: readonly CardDropZoneSlot[]) => {
        const showArPrepSlotModel = isPhygitalScene && battleState.phase === 'player_prep';
        for (let i = 0; i < slotList.length; i++) {
          const slot = slotList[i];
          if (!slot.uid || !slot.unitId || (!showArPrepSlotModel && slot.deployed)) continue;
          const visual = dropZoneVisuals.get(slot.uid);
          if (!visual) continue;
          const anchor = cardDropZone.getSlotAnchor(slot.sectionIndex, slot.slotIndex);
          _dzSlotWorldTmp.set(anchor.localX, anchor.localY, anchor.localZ);
          cardTrayPivot.localToWorld(_dzSlotWorldTmp);
          const isDragged =
            !slot.deployed &&
            activeDragDropSlot !== null &&
            activeDragDropSlot.sectionIndex === slot.sectionIndex &&
            activeDragDropSlot.slotIndex === slot.slotIndex &&
            dragBoardLocalPos !== null;
          const isPicked =
            !slot.deployed &&
            pickedDropSlotRef.current !== null &&
            pickedDropSlotRef.current.sectionIndex === slot.sectionIndex &&
            pickedDropSlotRef.current.slotIndex === slot.slotIndex;
          const carryPos = isDragged
            ? dragBoardLocalPos
            : isPicked && pickedHoverBoardLocal
              ? pickedHoverBoardLocal
              : null;

          if (carryPos) {
            if (carryPos.overDeployment) {
              mapWestBoardCoords(
                carryPos.x,
                DEPLOYMENT_GROUND_Y + 4.8,
                carryPos.z,
                _dzCarryWorldTmp
              );
              boardPivot.localToWorld(_dzCarryWorldTmp);
              visual.group.position.copy(_dzCarryWorldTmp);
              visual.group.rotation.y = currentBoardYaw + Math.PI / 2;
              visual.group.scale.setScalar(1.55 * westCurScale);
            } else {
              _dzCarryWorldTmp.set(carryPos.x, DROP_ZONE_UNIT_STAND_Y + 6.4, carryPos.z);
              cardTrayPivot.localToWorld(_dzCarryWorldTmp);
              visual.group.position.copy(_dzCarryWorldTmp);
              visual.group.rotation.y = DROP_ZONE_WORLD_HEADING;
              visual.group.scale.setScalar(DROP_ZONE_MODEL_SCALE);
            }
          } else if (isPicked) {
            visual.group.position.set(
              _dzSlotWorldTmp.x,
              _dzSlotWorldTmp.y + 2.5 + Math.sin(elapsed * 4.5) * 0.35,
              _dzSlotWorldTmp.z
            );
            visual.group.rotation.y = DROP_ZONE_WORLD_HEADING + Math.sin(elapsed * 2.2) * 0.2;
            visual.group.scale.setScalar(DROP_ZONE_MODEL_SCALE * 1.08);
          } else {
            visual.group.position.copy(_dzSlotWorldTmp);
            visual.group.rotation.y = DROP_ZONE_WORLD_HEADING;
            visual.group.scale.setScalar(DROP_ZONE_MODEL_SCALE);
          }
          visual.setDetailLevel?.('high');
          visual.setCastShadow?.(qualityProfile.shadowsEnabled);
          visual.update(dt, elapsed, 'idle');
        }
      };
      updateSlotVisualList(battleState.dropZoneSlots);
      updateSlotVisualList(battleState.makerSlots);

      for (const eqVisual of toolFoodDropVisuals.values()) {
        eqVisual.update(dt, elapsed);
      }

      if (arPreviewState) {
        arPreviewState.elapsed += dt;
        if (
          battleState.phase !== 'player_prep' ||
          battleState.outcome !== 'ongoing' ||
          arPreviewState.elapsed >= arPreviewState.duration
        ) {
          clearArPreviewEffect();
        } else {
          const hoverBob = Math.sin(elapsed * 4.2) * 0.35;
          const ly =
            getBattleLaneGroundY(arPreviewState.logicalX, arPreviewState.logicalZ) + 0.95 + hoverBob;
          mapWestBoardCoords(
            arPreviewState.logicalX,
            ly,
            arPreviewState.logicalZ,
            _westBoardTmp
          );
          const ringPulse = 1 + Math.sin(elapsed * 5.4) * 0.1;
          arPreviewRingMesh.visible = showSpawnPads;
          arPreviewRingMesh.position.set(
            arPreviewState.logicalX,
            DEPLOYMENT_GROUND_Y + 0.18,
            arPreviewState.logicalZ
          );
          arPreviewRingMesh.scale.setScalar(ringPulse);
          arPreviewRingMat.opacity = 0.62 + 0.24 * Math.sin(elapsed * 6.0);
          if (arPreviewState.unitVisual) {
            arPreviewState.unitVisual.group.visible = !westTeleportActive;
            arPreviewState.unitVisual.group.position.copy(_westBoardTmp);
            arPreviewState.unitVisual.group.rotation.y =
              Math.PI / 2 + arPreviewState.elapsed * 1.15;
            const scaleBase = isMythicHeroId(arPreviewState.cardId) ? 1.35 : 1.05;
            arPreviewState.unitVisual.group.scale.set(
              scaleBase * westTotalSX,
              scaleBase * westTotalSY,
              scaleBase * westTotalSX
            );
            arPreviewState.unitVisual.setDetailLevel?.('high');
            arPreviewState.unitVisual.setCastShadow?.(false);
            arPreviewState.unitVisual.update(dt, elapsed, 'idle');
          }
          if (arPreviewState.equipmentVisual) {
            arPreviewState.equipmentVisual.group.visible = !westTeleportActive;
            arPreviewState.equipmentVisual.group.position.set(
              _westBoardTmp.x,
              _westBoardTmp.y + 0.65 * westTotalSY,
              _westBoardTmp.z
            );
            arPreviewState.equipmentVisual.update(dt, elapsed);
          }
        }
      }

      // Action-only right hand controller during player_prep + 3D Floating Board Container sync
      const isPrepFpsActive =
        !isInspecting &&
        battleState.phase === 'player_prep' &&
        battleState.pendingBuffChoices === null &&
        battleState.outcome === 'ongoing';

      if (!isPrepFpsActive && domEl.style.cursor !== '' && !isInspecting) {
        domEl.style.cursor = '';
      }

      if (isPrepFpsActive) {
        syncCardRackHand();
      }

      if (rightClickTilt > 0) {
        rightClickTilt = Math.max(0, rightClickTilt - dt * 5.2);
      }

      const isGrabbingMapUnit =
        isPrepFpsActive && draggingMapUnitUid !== null && draggingMapUnitPos !== null;
      const activeDropCarrySlot = activeDragDropSlot ?? pickedDropSlotRef.current;
      const isGrabbingDropSlotUnit = isPrepFpsActive && activeDropCarrySlot !== null;
      const isActivelyGrabbingCharacter = isGrabbingMapUnit || isGrabbingDropSlotUnit;

      const heldHandIdx =
        draggingHandIndex !== null ? draggingHandIndex : selectedHandIndexRef.current;
      const stagedPhygitalCardId =
        isPrepFpsActive && battleState.playMode === 'phygital'
          ? battleState.activeScanPickup?.cardId ?? null
          : null;
      const heldCardUnitId =
        stagedPhygitalCardId ??
        (isPrepFpsActive && heldHandIdx !== null ? battleState.hand[heldHandIdx] ?? null : null);

      let cursorMode: CursorHandMode | null = null;
      let cursorTargetX = pointerNdcX;
      let cursorTargetY = pointerNdcY;
      let cursorGrabProg = 1;
      let cursorPutProg = 1;

      if (isActivelyGrabbingCharacter) {
        grabHoldElapsed += dt;
        camera.updateMatrixWorld();
        cursorMode = 'grab_carry';
        cursorGrabProg = Math.min(1, grabHoldElapsed / 0.22);
        if (isGrabbingMapUnit && draggingMapUnitPos) {
          boardPivot.updateMatrixWorld();
          mapWestBoardCoords(
            draggingMapUnitPos.x,
            DEPLOYMENT_GROUND_Y + 4.4,
            draggingMapUnitPos.z,
            _grabNdcTmp
          );
          _grabNdcTmp.applyMatrix4(boardPivot.matrixWorld).project(camera);
          if (Number.isFinite(_grabNdcTmp.x) && Number.isFinite(_grabNdcTmp.y)) {
            cursorTargetX = THREE.MathUtils.clamp(_grabNdcTmp.x, -0.88, 0.88);
            cursorTargetY = THREE.MathUtils.clamp(_grabNdcTmp.y, -0.82, 0.82);
          }
        } else if (activeDropCarrySlot) {
          const carryPos = activeDragDropSlot ? dragBoardLocalPos : pickedHoverBoardLocal;
          if (carryPos) {
            if (carryPos.overDeployment) {
              boardPivot.updateMatrixWorld();
              mapWestBoardCoords(
                carryPos.x,
                DEPLOYMENT_GROUND_Y + 6.5,
                carryPos.z,
                _grabNdcTmp
              );
              _grabNdcTmp.applyMatrix4(boardPivot.matrixWorld).project(camera);
            } else {
              cardTrayPivot.updateMatrixWorld(true);
              _grabNdcTmp
                .set(carryPos.x, DROP_ZONE_UNIT_STAND_Y + 8.0, carryPos.z)
                .applyMatrix4(cardTrayPivot.matrixWorld)
                .project(camera);
            }
          } else {
            const anchor = cardDropZone.getSlotAnchor(
              activeDropCarrySlot.sectionIndex,
              activeDropCarrySlot.slotIndex
            );
            cardTrayPivot.updateMatrixWorld(true);
            _grabNdcTmp
              .set(anchor.localX, anchor.localY + 4.2, anchor.localZ)
              .applyMatrix4(cardTrayPivot.matrixWorld)
              .project(camera);
          }
          if (Number.isFinite(_grabNdcTmp.x) && Number.isFinite(_grabNdcTmp.y)) {
            cursorTargetX = THREE.MathUtils.clamp(_grabNdcTmp.x, -0.88, 0.88);
            cursorTargetY = THREE.MathUtils.clamp(_grabNdcTmp.y, -0.82, 0.82);
          }
        }
      } else if (isPrepFpsActive && playerHand.isSwinging() && rightCommitKind === 'card') {
        grabHoldElapsed = 0;
        cursorMode = 'card_place';
        cursorTargetX = rightCommitNdcX;
        cursorTargetY = rightCommitNdcY;
        cursorPutProg = playerHand.getSwingProgress();
      } else if (heldCardUnitId) {
        grabHoldElapsed = 0;
        const heldSyncKey = `${heldCardUnitId}|${Object.keys(portraitUrlsRef.current).length}`;
        if (lastRightHeldSyncKey !== heldSyncKey) {
          lastRightHeldSyncKey = heldSyncKey;
          playerHand.setHeldCardUnit(heldCardUnitId, portraitUrlsRef.current);
        }
        cursorMode = 'hold_card';
        cursorTargetX = pointerNdcX;
        cursorTargetY = pointerNdcY;
      } else if (isPrepFpsActive && playerHand.isSwinging() && rightCommitKind === 'chess') {
        grabHoldElapsed = 0;
        cursorMode = 'grab_release';
        cursorTargetX = pointerInsideCanvas ? pointerNdcX : rightCommitNdcX;
        cursorTargetY = pointerInsideCanvas ? pointerNdcY : rightCommitNdcY;
        cursorPutProg = playerHand.getSwingProgress();
      } else {
        grabHoldElapsed = 0;
      }

      if (pickHandSweep) {
        pickHandSweep.elapsed += dt;
        const rawSweep = Math.min(1, pickHandSweep.elapsed / Math.max(0.05, pickHandSweep.duration));
        const smoothSweep = rawSweep * rawSweep * (3 - 2 * rawSweep);
        rightCommitNdcX = THREE.MathUtils.lerp(
          pickHandSweep.fromNdcX,
          pickHandSweep.toNdcX,
          smoothSweep
        );
        rightCommitNdcY = THREE.MathUtils.lerp(
          pickHandSweep.fromNdcY,
          pickHandSweep.toNdcY,
          smoothSweep
        );
        if (rawSweep >= 1) {
          pickHandSweep = null;
        }
      }

      if (cursorMode !== null) {
        const suppressHeldSampleForBoxPick =
          cursorMode === 'card_place' && (pickHandSweep !== null || cardPickFlights.hasActiveFlights());
        playerHand.setSampleCardVisible(
          cursorMode === 'hold_card' ||
            (cursorMode === 'card_place' && cursorPutProg < 0.68 && !suppressHeldSampleForBoxPick)
        );
        const cursorPose = evaluateCursorHandPose({
          aspect: camera.aspect,
          fovDeg: CAMERA_FOV,
          targetNdcX: cursorTargetX,
          targetNdcY: cursorTargetY,
          mode: cursorMode,
          elapsed,
          clickTilt: rightClickTilt,
          grabProgress: cursorGrabProg,
          putProgress: cursorPutProg,
        });
        if (rightHandInitialized && lastRightModeAttr !== cursorMode) {
          handModeBlendTimer = 0.085;
        } else if (handModeBlendTimer > 0) {
          handModeBlendTimer = Math.max(0, handModeBlendTimer - dt);
        }

        if (!rightHandInitialized || softwareGl || settingsRef.current.reducedMotion) {
          rightHandDampX = cursorPose.position[0];
          rightHandDampY = cursorPose.position[1];
          rightHandDampZ = cursorPose.position[2];
          rightHandDampRotX = cursorPose.rotation[0];
          rightHandDampRotY = cursorPose.rotation[1];
          rightHandDampRotZ = cursorPose.rotation[2];
          rightHandDampScale = cursorPose.scale;
          if (!rightHandInitialized) {
            playerHand.setPose(cursorPose.pose, true);
          }
          handModeBlendTimer = 0;
          rightHandInitialized = true;
        } else {
          const handDt = Math.min(0.05, dt);
          const directPointerTrack = handModeBlendTimer <= 0 && cursorMode === 'hold_card';
          if (directPointerTrack) {
            rightHandDampX = cursorPose.position[0];
            rightHandDampY = cursorPose.position[1];
          } else {
            rightHandDampX = THREE.MathUtils.damp(rightHandDampX, cursorPose.position[0], 42, handDt);
            rightHandDampY = THREE.MathUtils.damp(rightHandDampY, cursorPose.position[1], 42, handDt);
          }
          const rotLambda = handModeBlendTimer > 0 ? 18 : 28;
          rightHandDampZ = THREE.MathUtils.damp(rightHandDampZ, cursorPose.position[2], 26, handDt);
          rightHandDampRotX = THREE.MathUtils.damp(rightHandDampRotX, cursorPose.rotation[0], rotLambda, handDt);
          rightHandDampRotY = THREE.MathUtils.damp(rightHandDampRotY, cursorPose.rotation[1], rotLambda, handDt);
          rightHandDampRotZ = THREE.MathUtils.damp(rightHandDampRotZ, cursorPose.rotation[2], rotLambda, handDt);
          rightHandDampScale = THREE.MathUtils.damp(rightHandDampScale, cursorPose.scale, 24, handDt);
        }
        playerHand.group.position.set(rightHandDampX, rightHandDampY, rightHandDampZ);
        playerHand.group.rotation.set(rightHandDampRotX, rightHandDampRotY, rightHandDampRotZ, 'YXZ');
        playerHand.group.scale.setScalar(rightHandDampScale);
        playerHand.update(dt, elapsed, cursorPose.pose);
        playerHand.group.visible = true;

        if (lastRightVisAttr !== 'true') {
          lastRightVisAttr = 'true';
          rootElRef.current?.setAttribute('data-right-hand-visible', 'true');
        }
        if (lastRightModeAttr !== cursorMode) {
          lastRightModeAttr = cursorMode;
          rootElRef.current?.setAttribute('data-right-hand-mode', cursorMode);
        }
        if (handLastPoseAttr !== cursorPose.pose) {
          handLastPoseAttr = cursorPose.pose;
          rootElRef.current?.setAttribute('data-player-hand-pose', cursorPose.pose);
        }
      } else {
        rightHandInitialized = false;
        handModeBlendTimer = 0;
        playerHand.setSampleCardVisible(false);
        playerHand.group.visible = false;
        if (lastRightVisAttr !== 'false') {
          lastRightVisAttr = 'false';
          rootElRef.current?.setAttribute('data-right-hand-visible', 'false');
        }
        if (lastRightModeAttr !== 'hidden') {
          lastRightModeAttr = 'hidden';
          rootElRef.current?.setAttribute('data-right-hand-mode', 'hidden');
        }
        if (handLastPoseAttr !== 'hidden') {
          handLastPoseAttr = 'hidden';
          rootElRef.current?.setAttribute('data-player-hand-pose', 'hidden');
        }
      }

      const buildingAnimInterval = settingsRef.current.reducedMotion
        ? Infinity
        : isLowQuality || totalUnits > 24
          ? 0.05
          : 0;
      const shouldUpdateBuildingAnim =
        lastBuildingAnimUpdateAt < 0 || elapsed - lastBuildingAnimUpdateAt >= buildingAnimInterval;
      if (shouldUpdateBuildingAnim) {
        lastBuildingAnimUpdateAt = elapsed;
      }

      if (battleBuildingVisuals.size > 0 && (westTeleportActive || buildingsTransformDirty || shouldUpdateBuildingAnim)) {
        for (const [slotId, bVisual] of battleBuildingVisuals.entries()) {
          bVisual.group.visible = !isArPrepNow;
          if (westTeleportActive || buildingsTransformDirty) {
            let slotX = -72;
            let slotY = DEPLOYMENT_GROUND_Y;
            let slotZ = 0;
            for (const lane of battleState.lanes) {
              const found = lane.buildingSlots.find((s) => s.id === slotId);
              if (found) {
                slotX = found.center.x;
                slotY = found.center.y;
                slotZ = found.center.z;
                break;
              }
            }
            const rx = slotX - WEST_ISLAND_CENTER_X;
            const ry = slotY - DEPLOYMENT_GROUND_Y;
            const rz = slotZ;
            bVisual.group.position.set(
              westCurCenterX + (rx * cosTwist + rz * sinTwist) * westTotalSX,
              DEPLOYMENT_GROUND_Y + westTotalLiftY + ry * westTotalSY,
              (-rx * sinTwist + rz * cosTwist) * westTotalSX
            );
            bVisual.group.rotation.y = westTwistY;
            bVisual.group.scale.set(westTotalSX, westTotalSY, westTotalSX);
          }
          if (shouldUpdateBuildingAnim) {
            bVisual.update(elapsed, !settingsRef.current.reducedMotion);
          }
        }
        buildingsTransformDirty = false;
      }

      vfxPools.update(softwareGl ? battleSimDt : dt, elapsed);

      if (battleState.phase !== 'player_prep') {
        if (selectedHandIndexRef.current !== null) {
          setSelectedHandIndex(null);
        }
        if (pickedDropSlotRef.current !== null) {
          setPickedDropSlot(null);
        }
        if (pendingDeployTargetRef.current !== null) {
          pendingDeployTargetRef.current = null;
          setPendingDeployUi(null);
        }
        draggingHandIndex = null;
        pendingDragDropSlot = null;
        activeDragDropSlot = null;
        dragBoardLocalPos = null;
        pickedHoverBoardLocal = null;
        hoveredDropZoneSlot = null;
        laneHoverMesh.visible = false;
      }

      if (battleEvents.buffDraftAutoSelected) {
        playPurchaseSfx(settingsRef.current);
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pendingDeployTargetRef.current = null;
        setPendingDeployUi(null);
        clearArPreviewEffect();
        laneHoverMesh.visible = false;
      }

      if (battleState.phase !== lastTurnPhase) {
        lastTurnPhase = battleState.phase;
        if (battleState.phase === 'player_prep') {
          setBoardYawTarget(PREP_BOARD_YAW);
          setPrepCameraView('board');
          prepCameraViewRef.current = 'board';
          targetCamX = 0;
          targetCamY = isPhygitalScene
            ? getPhygitalSlotAreaCamY(viewWidth, viewHeight)
            : PREP_DEFAULT_CAMERA_Y;
          targetCamZ = isPhygitalScene ? 185.75 : PREP_DEFAULT_CAMERA_Z;
          syncDropZoneEntities();
        } else if (battleState.phase === 'battle' || battleState.phase === 'finished') {
          setBoardYawTarget(BATTLE_BOARD_YAW);
          setPrepCameraView('board');
          prepCameraViewRef.current = 'board';
          targetCamX = 0;
          targetCamY = DEFAULT_CAMERA_Y;
          targetCamZ = DEFAULT_CAMERA_Z;
          syncDropZoneEntities();
        } else {
          setPrepCameraView('board');
          prepCameraViewRef.current = 'board';
          targetCamX = 0;
          targetCamY = DEFAULT_CAMERA_Y;
          targetCamZ = DEFAULT_CAMERA_Z;
          syncDropZoneEntities();
          if (
            battleState.isMultiplayer &&
            battleState.phase === 'ai_prep' &&
            multiplayerSessionRef.current &&
            lastSubmittedMpRound !== battleState.round
          ) {
            lastSubmittedMpRound = battleState.round;
            const mpSession = multiplayerSessionRef.current;
            sharedMultiplayerClient.send({
              type: 'prep:submit',
              roomId: mpSession.roomId,
              uid: mpSession.localUid,
              payload: serializeLocalPlayerPrep(battleState, mpSession.localUid),
            });
          }
        }
      }

      const hasEvent =
        battleEvents.spawnedUnits.length > 0 ||
        battleEvents.completedBuildings.length > 0 ||
        battleEvents.removedUnitIds.length > 0 ||
        battleEvents.buffDraftTriggered ||
        Boolean(battleEvents.buffDraftAutoSelected) ||
        battleEvents.phaseChanged ||
        prevOutcome !== battleState.outcome;
      syncBattleHudState(hasEvent);
    }

    function stepFrame(now: number) {
      const phygitalGatePaused =
        isPhygitalScene && assetsReadyRef.current && !arucoZoneActiveRef.current;
      const rawDt = phygitalGatePaused ? 0 : Math.max(0, (now - lastTime) / 1000);
      const dt = Math.min(rawDt, 0.05);
      const battleSimDt = phygitalGatePaused ? 0 : softwareGl ? Math.min(rawDt, 0.5) : dt;
      const camDt = Math.min(rawDt, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // Advance world & battle simulation first so inspect camera tracks units cleanly
      updateWorldAnimations(elapsed, dt, battleSimDt);

      // Smoothly drive the mechanical turntable rotator below the board with a silky C2 quintic turn
      if (currentBoardYaw !== boardYawTo) {
        boardTurnElapsed = Math.min(
          BOARD_TURN_DURATION,
          boardTurnElapsed + (softwareGl ? BOARD_TURN_DURATION : camDt)
        );
        const rawT = boardTurnElapsed / BOARD_TURN_DURATION;
        const easedT = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
        currentBoardYaw = boardYawFrom + (boardYawTo - boardYawFrom) * easedT;
        if (rawT >= 1) {
          currentBoardYaw = boardYawTo;
        }
      }
      boardPivot.rotation.y = currentBoardYaw;
      if (inspectBlend > 0.001) {
        boardPivot.updateMatrixWorld();
      } else {
        boardPivot.updateMatrix();
        boardPivot.matrixWorld.copy(boardPivot.matrix);
      }

      const isArPrepCam =
        isPhygitalScene &&
        battleState.phase === 'player_prep' &&
        battleState.outcome === 'ongoing';
      const isPrepPhaseCam = battleState.phase === 'player_prep';
      const wantBattleBuildingCam =
        !isArPrepCam &&
        isBattlePostRotationCameraActive(
          battleState.phase,
          currentBoardYaw,
          boardYawTo,
          boardTurnElapsed
        );
      const instantCloudSwitch = softwareGl || settingsRef.current.reducedMotion;
      if (wantBattleBuildingCam !== prevWantBattleBuildingCam) {
        prevWantBattleBuildingCam = wantBattleBuildingCam;
        if (instantCloudSwitch) {
          cloudTransActive = false;
          cloudTransElapsed = 0;
          battleBuildingCamRendered = wantBattleBuildingCam;
          cloudTransitionRef.current?.setCover(0);
        } else if (cloudTransActive) {
          cloudTransTargetBattle = wantBattleBuildingCam;
          if (cloudTransElapsed >= CLOUD_TRANSITION_CLOSE_SEC + CLOUD_TRANSITION_HOLD_SEC) {
            const curSample = evaluateCloudTransition(cloudTransElapsed);
            cloudTransElapsed = Math.max(
              0,
              Math.min(CLOUD_TRANSITION_CLOSE_SEC, curSample.cover * CLOUD_TRANSITION_CLOSE_SEC)
            );
          }
        } else {
          cloudTransActive = true;
          cloudTransElapsed = 0;
          cloudTransTargetBattle = wantBattleBuildingCam;
        }
      }

      if (cloudTransActive) {
        cloudTransElapsed += camDt;
        const sample = evaluateCloudTransition(cloudTransElapsed);
        cloudTransitionRef.current?.setCover(sample.cover);
        if (sample.shouldSwitchCamera) {
          battleBuildingCamRendered = cloudTransTargetBattle;
        }
        if (sample.finished) {
          cloudTransActive = false;
          cloudTransElapsed = 0;
          cloudTransitionRef.current?.setCover(0);
        }
      } else {
        battleBuildingCamRendered = wantBattleBuildingCam;
        cloudTransitionRef.current?.setCover(0);
      }

      const isBattleBuildingCam = battleBuildingCamRendered;
      const desiredNear = isPrepPhaseCam || isBattleBuildingCam || isInspecting ? 0.25 : 1.0;
      const desiredFar = isInspecting ? 750 : 1850;
      if (camera.near !== desiredNear || camera.far !== desiredFar) {
        camera.near = desiredNear;
        camera.far = desiredFar;
        camera.updateProjectionMatrix();
      }
      const pitchRatio = isPrepPhaseCam ? PREP_PITCH_RATIO : TABLE_PITCH_RATIO;

      if (isInspecting) {
        if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) targetOrbitYaw += 2.2 * dt;
        if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) targetOrbitYaw -= 2.2 * dt;
        if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) {
          targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch + 1.2 * dt, 0.04, 1.15);
        }
        if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) {
          targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch - 1.2 * dt, 0.04, 1.15);
        }
      } else if (isArPrepCam) {
        targetCamX = 0;
        targetCamY = getPhygitalSlotAreaCamY(viewWidth, viewHeight);
        targetCamZ = 185.75;
      } else {
        targetCamX = 0;
        targetCamY = isPrepPhaseCam ? PREP_DEFAULT_CAMERA_Y : DEFAULT_CAMERA_Y;
        targetCamZ = isPrepPhaseCam ? PREP_DEFAULT_CAMERA_Z : DEFAULT_CAMERA_Z;
      }

      if (!isArPrepCam || isInspecting) {
        [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(
          targetCamX,
          targetCamY,
          targetCamZ,
          isPrepPhaseCam
        );
      }

      const targetTiltBlend =
        !isArPrepCam && isPrepPhaseCam && prepCameraViewRef.current === 'deck' ? 1 : 0;
      if (softwareGl) {
        currentCamX = targetCamX;
        currentCamY = targetCamY;
        currentCamZ = targetCamZ;
        prepHeadTiltBlend = targetTiltBlend;
      } else {
        const alpha = 1 - Math.exp(-12 * camDt);
        currentCamX += (targetCamX - currentCamX) * alpha;
        currentCamY += (targetCamY - currentCamY) * alpha;
        currentCamZ += (targetCamZ - currentCamZ) * alpha;
        prepHeadTiltBlend = THREE.MathUtils.damp(prepHeadTiltBlend, targetTiltBlend, 10, camDt);
        if (Math.abs(prepHeadTiltBlend - targetTiltBlend) < 0.002) {
          prepHeadTiltBlend = targetTiltBlend;
        }

        if (
          Math.abs(targetCamX - currentCamX) <= 0.05 &&
          Math.abs(targetCamY - currentCamY) <= 0.05 &&
          Math.abs(targetCamZ - currentCamZ) <= 0.05
        ) {
          currentCamX = targetCamX;
          currentCamY = targetCamY;
          currentCamZ = targetCamZ;
        }
      }

      if (!isArPrepCam || isInspecting) {
        [currentCamX, currentCamY, currentCamZ] = clampPlayCameraState(
          currentCamX,
          currentCamY,
          currentCamZ,
          isPrepPhaseCam
        );
      }

      const targetBlend = isInspecting ? 1 : 0;
      if (softwareGl) {
        inspectBlend = targetBlend;
        currentOrbitYaw = targetOrbitYaw;
        currentOrbitPitch = targetOrbitPitch;
        currentOrbitDistance = targetOrbitDistance;
      } else {
        inspectBlend = THREE.MathUtils.damp(inspectBlend, targetBlend, 10, camDt);
        if (Math.abs(inspectBlend - targetBlend) < 0.002) {
          inspectBlend = targetBlend;
        }
      }

      if (inspectBlend <= 0.001) {
        if (isBattleBuildingCam) {
          camera.up.copy(_worldUp);
          camera.position.copy(BATTLE_BUILDING_CAM_POS);
          camera.lookAt(BATTLE_BUILDING_LOOK_AT);
        } else if (isArPrepCam || prepHeadTiltBlend <= 0.001) {
          if (isArPrepCam) {
            applyFlatPhygitalCameraPose(currentCamX, currentCamY, currentCamZ);
          } else {
            applyCameraPose(currentCamX, currentCamY, currentCamZ, pitchRatio);
          }
        } else {
          const smoothTilt = prepHeadTiltBlend * prepHeadTiltBlend * (3 - 2 * prepHeadTiltBlend);
          _topCamPos.set(currentCamX, currentCamY, currentCamZ + currentCamY * pitchRatio);
          _topLookAt.set(currentCamX, DEPLOYMENT_GROUND_Y, currentCamZ);
          camera.up.copy(_topUp);
          camera.position.lerpVectors(_topCamPos, PREP_DECK_CAM_POS, smoothTilt);
          _blendLookAt.lerpVectors(_topLookAt, PREP_DECK_LOOK_AT, smoothTilt);
          camera.lookAt(_blendLookAt);
        }
      } else {
        if (!softwareGl) {
          currentOrbitYaw = THREE.MathUtils.damp(currentOrbitYaw, targetOrbitYaw, 14, camDt);
          currentOrbitPitch = THREE.MathUtils.damp(currentOrbitPitch, targetOrbitPitch, 14, camDt);
          currentOrbitDistance = THREE.MathUtils.damp(currentOrbitDistance, targetOrbitDistance, 14, camDt);
        }

        const inspectedVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
        if (!inspectedVisual) {
          exitInspectMode();
        } else {
          inspectedVisual.setDetailLevel?.('high');
          boardPivot.updateMatrixWorld(true);
          const centerY = inspectedVisual.heightWorldUnits * 0.5;
          inspectedVisual.group.getWorldPosition(_warriorPos);
          const cosPitch = Math.cos(currentOrbitPitch);
          _sideCamPos.set(
            _warriorPos.x + Math.sin(currentOrbitYaw) * cosPitch * currentOrbitDistance,
            _warriorPos.y + centerY + Math.sin(currentOrbitPitch) * currentOrbitDistance,
            _warriorPos.z + Math.cos(currentOrbitYaw) * cosPitch * currentOrbitDistance
          );
          _sideLookAt.set(_warriorPos.x, _warriorPos.y + centerY, _warriorPos.z);

          if (inspectBlend >= 0.999) {
            camera.up.copy(_worldUp);
            camera.position.copy(_sideCamPos);
            camera.lookAt(_sideLookAt);
          } else {
            const smoothT = inspectBlend * inspectBlend * (3 - 2 * inspectBlend);
            if (isBattleBuildingCam) {
              _topCamPos.copy(BATTLE_BUILDING_CAM_POS);
              _topLookAt.copy(BATTLE_BUILDING_LOOK_AT);
              _blendUp.copy(_worldUp);
            } else if (isArPrepCam) {
              _topCamPos.set(currentCamX, currentCamY, currentCamZ);
              _topLookAt.set(currentCamX, DEPLOYMENT_GROUND_Y, currentCamZ);
              _blendUp.lerpVectors(_flatUp, _worldUp, smoothT).normalize();
            } else {
              _topCamPos.set(currentCamX, currentCamY, currentCamZ + currentCamY * pitchRatio);
              _topLookAt.set(currentCamX, DEPLOYMENT_GROUND_Y, currentCamZ);
              _blendUp.lerpVectors(_topUp, _worldUp, smoothT).normalize();
            }
            camera.position.lerpVectors(_topCamPos, _sideCamPos, smoothT);
            _blendLookAt.lerpVectors(_topLookAt, _sideLookAt, smoothT);
            camera.up.copy(_blendUp);
            camera.lookAt(_blendLookAt);
          }
        }
      }
      camera.updateMatrixWorld();
      voxelHealthBars.updateBillboards(camera.quaternion);
    }

    function requestRender() {
      if (!isMounted) {
        return;
      }
      renderDirty = true;
      if (renderBusy) {
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (!isMounted) return;
        renderDirty = false;
        const gateHidden = isPhygitalScene && assetsReadyRef.current && !arucoZoneActiveRef.current;
        if (gateHidden) {
          lastTime = now;
          renderBusy = false;
          return;
        }
        stepFrame(now);
        renderer.render(scene, camera);
        renderSeq++;
        rootElRef.current?.setAttribute('data-render-seq', String(renderSeq));
        const done = () => {
          renderBusy = false;
          if (isMounted) {
            if (isPhygitalScene && assetsReadyRef.current && !arucoZoneActiveRef.current) {
              return;
            }
            requestRender();
          }
        };
        if (softwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }
    wakePhygitalRenderRef.current = () => {
      if (!isMounted) return;
      lastTime = performance.now();
      requestRender();
    };

    const domEl = renderer.domElement;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let maxPointerDrag = 0;
    let hitTargetOnDown: { target: InspectTarget; uid?: string } | null = null;
    let lastHoverCheck = 0;
    let inspectUnitUid: string | null = null;
    let manualInspectAnim: UnitAnimationState | null = null;
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DEPLOYMENT_GROUND_Y);
    const _planeHit = new THREE.Vector3();

    const raycastGroundRaw = (clientX: number, clientY: number): THREE.Vector3 | null => {
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) return null;
      camera.updateMatrixWorld();
      boardPivot.updateMatrixWorld();
      groundPlane.constant = -(DEPLOYMENT_GROUND_Y + westCurLiftBaseY + westLiftY);
      raycaster.setFromCamera(_pointerNdc, camera);
      if (!raycaster.ray.intersectPlane(groundPlane, _planeHit)) return null;
      return boardPivot.worldToLocal(_planeHit);
    };

    const raycastGround = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const hit = raycastGroundRaw(clientX, clientY);
      if (!hit) return null;
      if (isWestTransformNonIdentity()) {
        mapBoardToWestIslandLogicalXZ(hit.x, hit.z, getActiveWestTransform(), _westLogicalTmp);
        hit.x = _westLogicalTmp.x;
        hit.z = _westLogicalTmp.z;
        hit.y = DEPLOYMENT_GROUND_Y;
      }
      return hit;
    };

    const trayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DROP_ZONE_UNIT_STAND_Y);
    const _trayPlaneHit = new THREE.Vector3();

    const raycastTrayPlane = (clientX: number, clientY: number): THREE.Vector3 | null => {
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) return null;
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);
      raycaster.setFromCamera(_pointerNdc, camera);
      if (!raycaster.ray.intersectPlane(trayPlane, _trayPlaneHit)) return null;
      return cardTrayPivot.worldToLocal(_trayPlaneHit);
    };

    const raycastDropZoneSlot = (
      clientX: number,
      clientY: number
    ): { sectionIndex: number; slotIndex: number } | null => {
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) return null;
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);

      const heldIdx =
        draggingHandIndex !== null ? draggingHandIndex : selectedHandIndexRef.current;
      const phygitalCategory: DropZoneSlotCategory | null =
        isPhygitalScene && battleState.activeScanPickup
          ? battleState.activeScanPickup.category === 'tool' ||
            battleState.activeScanPickup.category === 'food'
            ? 'tool_food'
            : battleState.activeScanPickup.category
          : null;
      const acceptingDrop =
        battleState.phase === 'player_prep' &&
        battleState.pendingBuffChoices === null &&
        (heldIdx !== null || phygitalCategory !== null);
      const heldCategory: DropZoneSlotCategory | null =
        phygitalCategory ??
        (heldIdx !== null ? getCardDropZoneCategory(battleState.hand[heldIdx] ?? null) : null);

      const dropVisualMap = new Map<THREE.Object3D, { sectionIndex: number; slotIndex: number }>();
      const targets: THREE.Object3D[] = [];

      if (acceptingDrop && heldCategory) {
        for (let i = 0; i < cardDropZone.slotHitMeshes.length; i++) {
          const hitMesh = cardDropZone.slotHitMeshes[i];
          const info = cardDropZone.getSlotHitInfo(hitMesh);
          if (!info) continue;
          if (heldCategory === 'unit' && info.sectionIndex < 3) {
            const slot = getDropZoneSlot(battleState, info.sectionIndex, info.slotIndex);
            if (slot && !slot.unitId) targets.push(hitMesh);
          } else if (heldCategory === 'maker' && info.sectionIndex === 4) {
            const slot = battleState.makerSlots[info.slotIndex];
            if (slot && !slot.unitId) targets.push(hitMesh);
          } else if (heldCategory === 'mythical' && info.sectionIndex === 3) {
            const slot = getDropZoneSlot(battleState, info.sectionIndex, info.slotIndex);
            if (slot && !slot.unitId) targets.push(hitMesh);
          } else if (heldCategory === 'tool_food') {
            if (info.sectionIndex >= 5 && info.sectionIndex <= 7) {
              const tSlot = battleState.toolFoodSlots.find(
                (s) => s.sectionIndex === info.sectionIndex && s.slotIndex === info.slotIndex
              );
              if (tSlot && !tSlot.unitId) targets.push(hitMesh);
            } else if (info.sectionIndex < 3) {
              const unitSlot = getDropZoneSlot(battleState, info.sectionIndex, info.slotIndex);
              const pairedTool = battleState.toolFoodSlots.find(
                (s) => s.sectionIndex === 5 + info.sectionIndex && s.slotIndex === info.slotIndex
              );
              if (unitSlot && unitSlot.unitId && pairedTool && !pairedTool.unitId) {
                targets.push(hitMesh);
              }
            }
          }
        }
      } else {
        for (let i = 0; i < battleState.dropZoneSlots.length; i++) {
          const slot = battleState.dropZoneSlots[i];
          if (!slot.uid || slot.deployed) continue;
          const visual = dropZoneVisuals.get(slot.uid);
          if (!visual) continue;
          visual.group.updateMatrix();
          visual.group.matrixWorld.copy(visual.group.matrix);
          visual.hitMesh.updateMatrix();
          visual.hitMesh.matrixWorld.multiplyMatrices(visual.group.matrixWorld, visual.hitMesh.matrix);
          targets.push(visual.hitMesh);
          dropVisualMap.set(visual.hitMesh, {
            sectionIndex: slot.sectionIndex,
            slotIndex: slot.slotIndex,
          });
        }
      }

      if (targets.length === 0) return null;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      for (let i = 0; i < hits.length; i++) {
        const obj = hits[i].object;
        const fromModel = dropVisualMap.get(obj);
        if (fromModel) return fromModel;
        const fromSlot = cardDropZone.getSlotHitInfo(obj);
        if (fromSlot) return fromSlot;
      }
      return null;
    };

    const raycastCardRackCard = (clientX: number, clientY: number): number | null => {
      if (
        !cardRack.group.visible ||
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return null;
      }
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) return null;
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);
      const visibleMeshes = cardRack.cardHitMeshes.filter((m) => m.visible);
      if (visibleMeshes.length === 0) return null;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(visibleMeshes, false);
      if (hits.length === 0) return null;
      return cardRack.getCardHitIndex(hits[0].object);
    };

    const raycastCardBox = (clientX: number, clientY: number): boolean => {
      if (
        !cardBox.group.visible ||
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) return false;
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObject(cardBox.hitMesh, false);
      return hits.length > 0;
    };

    const raycastShopCabinet = (
      clientX: number,
      clientY: number
    ): { hitCabinet: boolean; slotIndex: number | null } => {
      if (
        !shopCabinet.group.visible ||
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return { hitCabinet: false, slotIndex: null };
      }
      if (!computePointerNdc(clientX, clientY, _pointerNdc)) {
        return { hitCabinet: false, slotIndex: null };
      }
      camera.updateMatrixWorld();
      cardTrayPivot.updateMatrixWorld(true);
      raycaster.setFromCamera(_pointerNdc, camera);
      const slotHits = raycaster.intersectObjects(shopCabinet.slotHitMeshes, false);
      if (slotHits.length > 0) {
        return {
          hitCabinet: true,
          slotIndex: shopCabinet.getSlotHitIndex(slotHits[0].object),
        };
      }
      const boxHits = raycaster.intersectObject(shopCabinet.hitMesh, false);
      return { hitCabinet: boxHits.length > 0, slotIndex: null };
    };

    const raycastInspectable = (
      clientX: number,
      clientY: number
    ): { target: InspectTarget; uid: string } | null => {
      if (battleUnitVisuals.size === 0 || !computePointerNdc(clientX, clientY, _pointerNdc)) {
        return null;
      }
      camera.updateMatrixWorld();
      boardPivot.updateMatrix();
      boardPivot.matrixWorld.copy(boardPivot.matrix);
      inspectHitMeshes.length = 0;
      inspectUidByHitMesh.clear();
      for (const [uid, visual] of battleUnitVisuals.entries()) {
        if (!visual.group.visible) continue;
        visual.group.updateMatrix();
        visual.group.matrixWorld.multiplyMatrices(boardPivot.matrixWorld, visual.group.matrix);
        visual.hitMesh.updateMatrix();
        visual.hitMesh.matrixWorld.multiplyMatrices(visual.group.matrixWorld, visual.hitMesh.matrix);
        inspectHitMeshes.push(visual.hitMesh);
        inspectUidByHitMesh.set(visual.hitMesh, uid);
      }
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(inspectHitMeshes, false);
      if (hits.length === 0) return null;
      const uid = inspectUidByHitMesh.get(hits[0].object);
      return uid ? { target: 'field', uid } : null;
    };

    let manualEyesClosed = false;

    const enterInspectMode = (_target: InspectTarget, unitUid?: string) => {
      const unitEntity = findBattleUnitEntity(unitUid);
      const unitVisual = unitUid ? battleUnitVisuals.get(unitUid) : undefined;
      if (!unitEntity || !unitVisual) return;

      isInspecting = true;
      inspectUnitUid = unitUid!;
      manualEyesClosed = false;
      laneHoverMesh.visible = false;
      pendingMapDragUnitUid = null;
      draggingMapUnitUid = null;
      draggingMapUnitPos = null;
      unitVisual.setDetailLevel?.('high');
      unitVisual.setForceEyesClosed(false);
      unitVisual.update(0, 0, unitEntity.animState);
      setEyesClosed(false);

      setSelectedUnitId(unitEntity.unitId);
      setSelectedFaction(unitEntity.faction);
      manualInspectAnim = null;
      setInspectAnimState('live');
      setInspectedName(unitVisual.name);
      setInspectedEquippedLabel(
        unitEntity.equippedItemId
          ? `${getEquipmentDefinition(unitEntity.equippedItemId).name} · ${getEquipmentDefinition(unitEntity.equippedItemId).effectLine}`
          : null
      );

      setInspectingCharacter(true);

      boardPivot.updateMatrixWorld(true);
      const sideYaw = unitVisual.getHeading() + boardPivot.rotation.y + Math.PI / 2;
      targetOrbitYaw = sideYaw;
      currentOrbitYaw = sideYaw;
      targetOrbitPitch = 0.14;
      currentOrbitPitch = 0.14;
      const defaultDist = Math.max(6.4, unitVisual.heightWorldUnits * 2.15);
      targetOrbitDistance = defaultDist;
      currentOrbitDistance = defaultDist;
      unitVisual.group.getWorldPosition(_warriorPos);
      [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(_warriorPos.x, 90, _warriorPos.z, false);
      domEl.style.cursor = 'grab';
    };

    const exitInspectMode = () => {
      if (!isInspecting) return;
      const prevVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
      isInspecting = false;
      inspectUnitUid = null;
      manualInspectAnim = null;
      manualEyesClosed = false;
      prevVisual?.setForceEyesClosed(false);
      setEyesClosed(false);
      setInspectingCharacter(false);
      setInspectAnimState('live');
      setInspectedName(null);
      setInspectedEquippedLabel(null);
      const isPrep = battleState.phase === 'player_prep';
      if (isPhygitalScene && isPrep && battleState.outcome === 'ongoing') {
        targetCamX = 0;
        targetCamY = getPhygitalSlotAreaCamY(viewWidth, viewHeight);
        targetCamZ = 185.75;
      } else {
        const returnY = isPrep ? PREP_DEFAULT_CAMERA_Y : DEFAULT_CAMERA_Y;
        const returnZ = isPrep ? PREP_DEFAULT_CAMERA_Z : DEFAULT_CAMERA_Z;
        [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(
          0,
          returnY,
          returnZ,
          isPrep
        );
      }
      domEl.style.cursor = '';
    };

    exitInspectRef.current = exitInspectMode;
    toggleEyesRef.current = () => {
      const activeVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
      if (!activeVisual) return;
      manualEyesClosed = !manualEyesClosed;
      activeVisual.setForceEyesClosed(manualEyesClosed);
      setEyesClosed(manualEyesClosed);
      requestRender();
    };
    setInspectAngleRef.current = (preset: 'front' | 'side' | 'back') => {
      if (!isInspecting) return;
      const activeVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
      if (!activeVisual) return;
      const baseHeading = activeVisual.getHeading() + boardPivot.rotation.y;
      const desired =
        preset === 'front'
          ? baseHeading
          : preset === 'back'
            ? baseHeading + Math.PI
            : baseHeading + Math.PI / 2;
      let diff = desired - targetOrbitYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      targetOrbitYaw += diff;
      targetOrbitPitch = 0.14;
      requestRender();
    };

    setInspectAnimRef.current = (anim: UnitAnimationState | 'live') => {
      if (anim === 'live' || manualInspectAnim === anim) {
        manualInspectAnim = null;
        setInspectAnimState('live');
        const entity = findBattleUnitEntity(inspectUnitUid);
        const activeVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
        if (activeVisual && entity) {
          activeVisual.setAnimationState(entity.animState, true);
        }
      } else {
        manualInspectAnim = anim;
        setInspectAnimState(anim);
        const activeVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
        if (activeVisual) {
          activeVisual.setAnimationState(anim, true);
        }
      }
      requestRender();
    };

    const performDrawCardFromBox = (): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      cardBox.getTopCardTransformLocal(_pickStartPosTmp, _pickStartQuatTmp);
      const res = drawCardFromBox(battleState);
      if (res.ok && res.unitId && res.handIndex !== undefined) {
        flyingHandIndices.add(res.handIndex);
        cardBox.syncBox(battleState.cardBox, portraitUrlsRef.current);
        cardBox.triggerPickAnimation();
        syncCardRackHand(true);
        cardTrayPivot.updateMatrixWorld(true);
        boardPivot.updateMatrixWorld(true);
        camera.updateMatrixWorld();
        cardRack.getCardRestTransformLocal(res.handIndex, _pickEndPosTmp, _pickEndQuatTmp);
        const flightDuration =
          softwareGl || settingsRef.current.reducedMotion ? 0.12 : 0.44;
        cardPickFlights.launch(
          res.unitId,
          res.handIndex,
          _pickStartPosTmp,
          _pickStartQuatTmp,
          _pickEndPosTmp,
          _pickEndQuatTmp,
          portraitUrlsRef.current,
          flightDuration
        );
        _grabNdcTmp.copy(_pickStartPosTmp).applyMatrix4(cardTrayPivot.matrixWorld).project(camera);
        const fromNdcX = Number.isFinite(_grabNdcTmp.x)
          ? THREE.MathUtils.clamp(_grabNdcTmp.x, -0.85, 0.85)
          : 0.28;
        const fromNdcY = Number.isFinite(_grabNdcTmp.y)
          ? THREE.MathUtils.clamp(_grabNdcTmp.y, -0.75, 0.75)
          : -0.18;
        _grabNdcTmp.copy(_pickEndPosTmp).applyMatrix4(cardTrayPivot.matrixWorld).project(camera);
        const toNdcX = Number.isFinite(_grabNdcTmp.x)
          ? THREE.MathUtils.clamp(_grabNdcTmp.x, -0.85, 0.85)
          : 0.0;
        const toNdcY = Number.isFinite(_grabNdcTmp.y)
          ? THREE.MathUtils.clamp(_grabNdcTmp.y, -0.75, 0.75)
          : -0.22;
        rightCommitKind = 'card';
        rightCommitNdcX = fromNdcX;
        rightCommitNdcY = fromNdcY;
        pickHandSweep = {
          fromNdcX,
          fromNdcY,
          toNdcX,
          toNdcY,
          elapsed: 0,
          duration: flightDuration,
        };
        lastRightHeldSyncKey = `${res.unitId}|${Object.keys(portraitUrlsRef.current).length}`;
        playerHand.setHeldCardUnit(res.unitId, portraitUrlsRef.current);
        playerHand.triggerSwing(true, { kind: 'card' });
        vfxPools.spawnTrayBurst(
          _pickStartPosTmp.x,
          _pickStartPosTmp.y + 1.5,
          _pickStartPosTmp.z,
          cardTrayPivot,
          boardPivot,
          6,
          (k) => (k % 2 === 0 ? 0x4de0dc : 0xf0c86e)
        );
        playClickSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      playClickSfx(settingsRef.current);
      if (res.reason === 'hand_full') {
        flashDropZoneHintRef.current('Hand is full (5/5) — place a card before drawing');
      } else if (res.reason === 'box_empty') {
        flashDropZoneHintRef.current('Card Box is empty — new cards arrive next round');
      }
      return false;
    };

    const performDeployDropZoneUnit = (
      sectionIndex: number,
      slotIndex: number,
      laneIndex: LaneIndex,
      worldX: number,
      worldZ: number
    ): boolean => {
      completeWestTeleportImmediately();
      const res = deployDropZoneSlotUnit(
        battleState,
        sectionIndex,
        slotIndex,
        laneIndex,
        worldX,
        worldZ
      );
      if (res.ok && res.spawned) {
        const s = res.spawned;
        syncDropZoneEntities();
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        battleUnitVisuals.set(s.uid, visual);
        if (res.spawnedMiniatures) {
          for (const m of res.spawnedMiniatures) {
            if (battleUnitVisuals.has(m.uid)) continue;
            mapWestBoardCoords(m.x, m.y, m.z, _westBoardTmp);
            const mVis = acquireUnitVisual(
              m.unitId,
              m.faction,
              _westBoardTmp.x,
              _westBoardTmp.y,
              _westBoardTmp.z,
              m.heading,
              m.animState
            );
            mVis.group.scale.setScalar(westCurScale * m.combat.renderScale);
            battleUnitVisuals.set(m.uid, mVis);
          }
        }
        setRightCommitTarget(
          'chess',
          _westBoardTmp.x,
          _westBoardTmp.y + 2.2 * westCurScale,
          _westBoardTmp.z,
          boardPivot
        );
        playerHand.triggerSwing(false, { kind: 'chess', fromGrab: true });
        unitDropSettling = {
          uid: s.uid,
          startY: DEPLOYMENT_GROUND_Y + 4.2,
          elapsed: 0,
          duration: 0.28,
        };
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.2 * westCurScale,
          _westBoardTmp.z,
          5,
          0x6dd0ff,
          {
            spreadXZ: 0.6 * westCurScale,
            stepY: 0.15 * westCurScale,
            vy: 2.5,
            size: 0.45 * westCurScale,
          }
        );
        playClickSfx(settingsRef.current);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      if (res.reason === 'unit_cap_reached') {
        flashDropZoneHintRef.current('Squad full — max 4 combat units can be deployed');
      } else if (res.reason === 'type_cap_reached') {
        flashDropZoneHintRef.current('Type limit reached — max 2 per class (Frontiers, Weavers, Fables)');
      }
      return false;
    };

    const showEquipFailureHint = (reason?: EquipItemFailureReason) => {
      if (reason === 'insufficient_pearls') {
        flashDropZoneHintRef.current('Not enough Pesos for that Food or Tool card');
      } else if (reason === 'section_full') {
        flashDropZoneHintRef.current('That Food & Tool slot already holds an equipment card');
      } else if (reason === 'already_equipped') {
        flashDropZoneHintRef.current('Each unit can hold only one Food or Tool card');
      } else if (reason === 'ranged_required') {
        flashDropZoneHintRef.current('Pana and Kalawit only benefit ranged units');
      } else if (reason === 'healer_required') {
        flashDropZoneHintRef.current('Tungkod only benefits units capable of healing allies');
      } else if (reason === 'unit_not_found') {
        flashDropZoneHintRef.current('Click an eligible Ally unit on the island to equip');
      }
    };

    const findAllyTargetNearPointer = (clientX: number, clientY: number): LaneUnitEntity | null => {
      const hit = raycastInspectable(clientX, clientY);
      if (hit) {
        const direct = findBattleUnitEntity(hit.uid);
        if (
          direct &&
          direct.faction === 'allies' &&
          direct.hp > 0 &&
          !direct.combat.isMiniature &&
          !direct.combat.isDuwendeGuard &&
          !direct.combat.isSeveredUpperBody
        ) {
          return direct;
        }
      }
      const ptGround = raycastGround(clientX, clientY);
      if (!ptGround) return null;
      let best: LaneUnitEntity | null = null;
      let bestDistSq = 3.2 * 3.2;
      for (let i = 0; i < battleState.units.length; i++) {
        const u = battleState.units[i];
        if (
          u.faction !== 'allies' ||
          u.hp <= 0 ||
          u.combat.isMiniature ||
          u.combat.isDuwendeGuard ||
          u.combat.isSeveredUpperBody
        ) {
          continue;
        }
        const dSq = (u.x - ptGround.x) * (u.x - ptGround.x) + (u.z - ptGround.z) * (u.z - ptGround.z);
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          best = u;
        }
      }
      return best;
    };

    const executeAttachEquipmentToUnit = (handIdx: number, targetUnitUid: string): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      completeWestTeleportImmediately();
      const res = applyHandEquipmentToUnit(battleState, handIdx, targetUnitUid);
      if (res.ok && res.itemId && res.targetUnit) {
        const eqDef = getEquipmentDefinition(res.itemId);
        selectedHandIndexRef.current = null;
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        rightClickTilt = 0;
        syncDropZoneEntities();
        mapWestBoardCoords(res.targetUnit.x, res.targetUnit.y, res.targetUnit.z, _westBoardTmp);
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.5 * westCurScale,
          _westBoardTmp.z,
          6,
          eqDef.accentColorHex,
          {
            spreadXZ: 0.7 * westCurScale,
            stepY: 0.2 * westCurScale,
            vy: 2.7,
            size: 0.45 * westCurScale,
          }
        );
        if (res.slot) {
          const anchor = cardDropZone.getSlotAnchor(res.slot.sectionIndex, res.slot.slotIndex);
          cardTrayPivot.updateMatrixWorld(true);
          boardPivot.updateMatrixWorld(true);
          vfxPools.spawnTrayBurst(
            anchor.localX,
            anchor.localY + 0.8,
            anchor.localZ,
            cardTrayPivot,
            boardPivot,
            5,
            eqDef.accentColorHex,
            { size: 0.44 }
          );
        }
        flashDropZoneHintRef.current(
          res.healRestored && res.healRestored > 0
            ? `${eqDef.name} equipped! Restored ${Math.round(res.healRestored)} HP`
            : `${eqDef.name} equipped (${eqDef.effectLine})`
        );
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      showEquipFailureHint(res.reason);
      return false;
    };

    const performPutEquipmentInToolFoodSlot = (
      handIdx: number,
      toolSectionIndex: number,
      slotIndex?: number
    ): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      const placedCardId = battleState.hand[handIdx] ?? null;
      if (!placedCardId || !isEquipmentCardId(placedCardId)) return false;

      const colIdx = toolSectionIndex - 5;
      const targetIsland = colIdx >= 0 && colIdx < 3 ? westIslandOrderRef.current[colIdx] : undefined;
      if (targetIsland !== undefined && battleState.activeWestIsland !== targetIsland) {
        switchIslandRef.current?.(targetIsland);
      }
      completeWestTeleportImmediately();

      const res = putEquipmentCardInToolFoodSlot(battleState, handIdx, toolSectionIndex, slotIndex);
      if (res.ok && res.itemId && res.slot) {
        const eqDef = getEquipmentDefinition(res.itemId);
        selectedHandIndexRef.current = null;
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        rightClickTilt = 0;
        syncDropZoneEntities();
        const [slotNdcX, slotNdcY] = computeSlotAnchorNdc(res.slot.sectionIndex, res.slot.slotIndex);
        rightCommitKind = 'card';
        rightCommitNdcX = slotNdcX;
        rightCommitNdcY = slotNdcY;
        lastRightHeldSyncKey = `${placedCardId}|${Object.keys(portraitUrlsRef.current).length}`;
        playerHand.setHeldCardUnit(placedCardId, portraitUrlsRef.current);
        playerHand.triggerSwing(true, { kind: 'card' });
        cardTrayPivot.updateMatrixWorld(true);
        boardPivot.updateMatrixWorld(true);
        const anchor = cardDropZone.getSlotAnchor(res.slot.sectionIndex, res.slot.slotIndex);
        vfxPools.spawnTrayBurst(
          anchor.localX,
          anchor.localY + 0.8,
          anchor.localZ,
          cardTrayPivot,
          boardPivot,
          5,
          eqDef.accentColorHex,
          { size: 0.46 }
        );
        if (res.targetUnit) {
          mapWestBoardCoords(res.targetUnit.x, res.targetUnit.y, res.targetUnit.z, _westBoardTmp);
          vfxPools.spawnBoardBurst(
            _westBoardTmp.x,
            _westBoardTmp.y + 1.5 * westCurScale,
            _westBoardTmp.z,
            6,
            eqDef.accentColorHex,
            {
              spreadXZ: 0.7 * westCurScale,
              stepY: 0.2 * westCurScale,
              vy: 2.7,
              size: 0.45 * westCurScale,
            }
          );
          flashDropZoneHintRef.current(`${eqDef.name} attached to unit (${eqDef.effectLine})`);
        } else {
          flashDropZoneHintRef.current(`${eqDef.name} staged in Food/Tool slot`);
        }
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      showEquipFailureHint(res.reason);
      return false;
    };

    const executePutCardInSlot = (
      handIdx: number,
      sectionIndex: number,
      slotIndex?: number
    ): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      const placedUnitId = battleState.hand[handIdx] ?? null;
      const cardCategory = getCardDropZoneCategory(placedUnitId);
      if (!placedUnitId || !cardCategory) return false;
      if (cardCategory === 'tool_food') {
        const mappedSection = sectionIndex >= 5 ? sectionIndex : sectionIndex < 3 ? sectionIndex + 5 : -1;
        if (mappedSection < 5 || mappedSection > 7) return false;
        return performPutEquipmentInToolFoodSlot(handIdx, mappedSection, slotIndex);
      }
      if (isEquipmentCardId(placedUnitId)) return false;
      if (sectionIndex === 4 && cardCategory !== 'maker') return false;
      if (sectionIndex < 3 && cardCategory !== 'unit') return false;
      if (sectionIndex === 3 && cardCategory !== 'mythical') return false;
      if (sectionIndex >= 5) return false;

      const colIdx =
        sectionIndex < 3
          ? sectionIndex
          : sectionIndex >= 5
            ? sectionIndex - 5
            : slotIndex !== undefined && slotIndex < 3
              ? slotIndex
              : null;
      const targetIsland =
        colIdx !== null ? westIslandOrderRef.current[colIdx] : undefined;
      if (targetIsland !== undefined && battleState.activeWestIsland !== targetIsland) {
        switchIslandRef.current?.(targetIsland);
      }
      completeWestTeleportImmediately();

      if (sectionIndex === 4) {
        const colSlotIdx = slotIndex ?? colIdx ?? 0;
        const res = placeMakerCardInSlot(battleState, handIdx, colSlotIdx);
        if (res.ok && res.spawned) {
          const s = res.spawned;
          mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
          const visual = acquireUnitVisual(
            s.unitId,
            s.faction,
            _westBoardTmp.x,
            _westBoardTmp.y,
            _westBoardTmp.z,
            s.heading,
            s.animState
          );
          visual.group.scale.setScalar(westCurScale);
          battleUnitVisuals.set(s.uid, visual);
          selectedHandIndexRef.current = null;
          setSelectedHandIndex(null);
          setPickedDropSlot(null);
          pickedHoverBoardLocal = null;
          laneHoverMesh.visible = false;
          rightClickTilt = 0;
          syncDropZoneEntities();
          const [slotNdcX, slotNdcY] = computeSlotAnchorNdc(4, colSlotIdx);
          rightCommitKind = 'card';
          rightCommitNdcX = slotNdcX;
          rightCommitNdcY = slotNdcY;
          lastRightHeldSyncKey = `${placedUnitId}|${Object.keys(portraitUrlsRef.current).length}`;
          playerHand.setHeldCardUnit(placedUnitId, portraitUrlsRef.current);
          playerHand.triggerSwing(true, { kind: 'card' });
          cardTrayPivot.updateMatrixWorld(true);
          boardPivot.updateMatrixWorld(true);
          const anchor = cardDropZone.getSlotAnchor(4, colSlotIdx);
          vfxPools.spawnTrayBurst(
            anchor.localX,
            anchor.localY + 0.8,
            anchor.localZ,
            cardTrayPivot,
            boardPivot,
            5,
            0x42c985,
            { size: 0.46 }
          );
          vfxPools.spawnBoardBurst(
            _westBoardTmp.x,
            _westBoardTmp.y + 1.2 * westCurScale,
            _westBoardTmp.z,
            5,
            0x6dc7a4,
            {
              spreadXZ: 0.65 * westCurScale,
              stepY: 0.18 * westCurScale,
              vy: 2.6,
              size: 0.46 * westCurScale,
            }
          );
          playPurchaseSfx(settingsRef.current);
          syncBattleHudState(true);
          requestRender();
          return true;
        }
        if (res.reason === 'insufficient_pearls') {
          flashDropZoneHintRef.current('Not enough Pesos to place that card');
        } else if (res.reason === 'section_full') {
          flashDropZoneHintRef.current('That Maker slot is already full');
        }
        return false;
      }

      const res = putCardInSlotAndSpawnToMap(battleState, handIdx, sectionIndex, slotIndex);
      if (res.ok && res.spawned && res.slot) {
        const s = res.spawned;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        battleUnitVisuals.set(s.uid, visual);
        if (res.spawnedMiniatures) {
          for (const m of res.spawnedMiniatures) {
            if (battleUnitVisuals.has(m.uid)) continue;
            mapWestBoardCoords(m.x, m.y, m.z, _westBoardTmp);
            const mVis = acquireUnitVisual(
              m.unitId,
              m.faction,
              _westBoardTmp.x,
              _westBoardTmp.y,
              _westBoardTmp.z,
              m.heading,
              m.animState
            );
            mVis.group.scale.setScalar(westCurScale * m.combat.renderScale);
            battleUnitVisuals.set(m.uid, mVis);
          }
        }
        if (res.moved && res.moved.length > 0) {
          const dur = settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.26;
          for (const rec of res.moved) {
            unitFormationGlides.set(rec.uid, {
              fromX: rec.fromX,
              fromZ: rec.fromZ,
              toX: rec.toX,
              toZ: rec.toZ,
              elapsed: 0,
              duration: dur,
            });
          }
        }
        selectedHandIndexRef.current = null;
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        rightClickTilt = 0;
        syncDropZoneEntities();
        const [slotNdcX, slotNdcY] = computeSlotAnchorNdc(
          res.slot.sectionIndex,
          res.slot.slotIndex
        );
        rightCommitKind = 'card';
        rightCommitNdcX = slotNdcX;
        rightCommitNdcY = slotNdcY;
        lastRightHeldSyncKey = `${placedUnitId}|${Object.keys(portraitUrlsRef.current).length}`;
        playerHand.setHeldCardUnit(placedUnitId, portraitUrlsRef.current);
        playerHand.triggerSwing(true, { kind: 'card' });
        cardTrayPivot.updateMatrixWorld(true);
        boardPivot.updateMatrixWorld(true);
        const anchor = cardDropZone.getSlotAnchor(res.slot.sectionIndex, res.slot.slotIndex);
        vfxPools.spawnTrayBurst(
          anchor.localX,
          anchor.localY + 0.8,
          anchor.localZ,
          cardTrayPivot,
          boardPivot,
          5,
          0xf0c86e,
          { size: 0.46 }
        );
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.2 * westCurScale,
          _westBoardTmp.z,
          5,
          0x6dc7a4,
          {
            spreadXZ: 0.65 * westCurScale,
            stepY: 0.18 * westCurScale,
            vy: 2.6,
            size: 0.46 * westCurScale,
          }
        );
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      if (res.reason === 'insufficient_pearls') {
        flashDropZoneHintRef.current('Not enough Pesos to place that card');
      } else if (res.reason === 'already_deployed') {
        flashDropZoneHintRef.current('That Mythical is already deployed on the field');
      } else if (res.reason === 'mythic_cap_reached') {
        flashDropZoneHintRef.current('Mythical limit reached — max 3 Mythicals can be deployed');
      } else if (res.reason === 'unit_cap_reached') {
        flashDropZoneHintRef.current('Squad full — max 4 combat units can be deployed');
      } else if (res.reason === 'type_cap_reached') {
        flashDropZoneHintRef.current('Type limit reached — max 2 per class (Frontiers, Weavers, Fables)');
      } else if (res.reason === 'section_full') {
        flashDropZoneHintRef.current('That card section is already full');
      }
      return false;
    };

    const performRepositionMapUnit = (
      unitUid: string,
      worldX: number,
      worldZ: number
    ): boolean => {
      const res = repositionPlayerUnitInZone(battleState, unitUid, worldX, worldZ);
      if (!res.ok || !res.unit) return false;
      const u = res.unit;
      mapWestBoardCoords(u.x, u.y, u.z, _westBoardTmp);
      const visual = battleUnitVisuals.get(u.uid);
      if (visual) {
        visual.group.position.copy(_westBoardTmp);
        visual.group.scale.setScalar(westCurScale);
      }
      setRightCommitTarget(
        'chess',
        _westBoardTmp.x,
        _westBoardTmp.y + 2.2 * westCurScale,
        _westBoardTmp.z,
        boardPivot
      );
      playerHand.triggerSwing(false, { kind: 'chess', fromGrab: true });
      unitDropSettling = {
        uid: u.uid,
        startY: DEPLOYMENT_GROUND_Y + 2.45,
        elapsed: 0,
        duration: 0.28,
      };
      vfxPools.spawnBoardBurst(
        _westBoardTmp.x,
        _westBoardTmp.y + 0.9 * westCurScale,
        _westBoardTmp.z,
        5,
        0x6dd0ff,
        {
          spreadXZ: 0.55 * westCurScale,
          vy: 2.4,
          life: 0.38,
          size: 0.42 * westCurScale,
        }
      );
      playClickSfx(settingsRef.current);
      requestRender();
      return true;
    };

    const executeDirectCardTapDeploy = (
      handIdx: number,
      worldX?: number,
      worldZ?: number
    ): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      const tapUnitId = battleState.hand[handIdx] ?? null;
      if (tapUnitId && isEquipmentCardId(tapUnitId)) {
        flashDropZoneHintRef.current(
          'Click an Allied Unit on the island or a White Food/Tool Slot to equip'
        );
        return false;
      }
      if (
        tapUnitId &&
        getPlayableUnitMeta(tapUnitId).isMaker &&
        (worldX === undefined || worldZ === undefined)
      ) {
        const activeColIdx = westIslandOrderRef.current.indexOf(battleState.activeWestIsland);
        return executePutCardInSlot(handIdx, 4, activeColIdx >= 0 ? activeColIdx : 0);
      }
      completeWestTeleportImmediately();
      const res = deployHandCardDirectToMap(battleState, handIdx, worldX, worldZ);
      if (res.ok && res.spawned) {
        const s = res.spawned;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        battleUnitVisuals.set(s.uid, visual);
        if (res.spawnedMiniatures) {
          for (const m of res.spawnedMiniatures) {
            if (battleUnitVisuals.has(m.uid)) continue;
            mapWestBoardCoords(m.x, m.y, m.z, _westBoardTmp);
            const mVis = acquireUnitVisual(
              m.unitId,
              m.faction,
              _westBoardTmp.x,
              _westBoardTmp.y,
              _westBoardTmp.z,
              m.heading,
              m.animState
            );
            mVis.group.scale.setScalar(westCurScale * m.combat.renderScale);
            battleUnitVisuals.set(m.uid, mVis);
          }
        }
        if (res.moved && res.moved.length > 0) {
          const dur = settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.26;
          for (const rec of res.moved) {
            unitFormationGlides.set(rec.uid, {
              fromX: rec.fromX,
              fromZ: rec.fromZ,
              toX: rec.toX,
              toZ: rec.toZ,
              elapsed: 0,
              duration: dur,
            });
          }
        }
        selectedHandIndexRef.current = null;
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        syncDropZoneEntities();
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.2 * westCurScale,
          _westBoardTmp.z,
          6,
          0xf0c86e,
          {
            spreadXZ: 0.65 * westCurScale,
            stepY: 0.18 * westCurScale,
            vy: 2.7,
            size: 0.48 * westCurScale,
          }
        );
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      if (res.reason === 'insufficient_pearls') {
        flashDropZoneHintRef.current('Not enough Pesos to deploy that unit');
      } else if (res.reason === 'already_deployed') {
        flashDropZoneHintRef.current('That Mythical is already deployed on the field');
      } else if (res.reason === 'mythic_cap_reached') {
        flashDropZoneHintRef.current('Mythical limit reached — max 3 Mythicals can be deployed');
      } else if (res.reason === 'unit_cap_reached') {
        flashDropZoneHintRef.current('Squad full — max 4 combat units can be deployed');
      } else if (res.reason === 'type_cap_reached') {
        flashDropZoneHintRef.current('Type limit reached — max 2 per class (Frontiers, Weavers, Fables)');
      }
      return false;
    };
    selectCardForSlotRef.current = (handIdx: number) => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return;
      }
      const unitId = battleState.hand[handIdx];
      if (!unitId) return;
      const togglingSame = selectedHandIndexRef.current === handIdx;
      const nextIdx = togglingSame ? null : handIdx;
      setSelectedHandIndex(nextIdx);
      selectedHandIndexRef.current = nextIdx;
      setPickedDropSlot(null);
      pickedHoverBoardLocal = null;
      laneHoverMesh.visible = false;
      if (nextIdx !== null) {
        lastRightHeldSyncKey = `${unitId}|${Object.keys(portraitUrlsRef.current).length}`;
        playerHand.setHeldCardUnit(unitId, portraitUrlsRef.current);
        if (lastRightVisAttr !== 'true') {
          playerHand.setPose('pinch_card', true);
        }
        rightClickTilt = 0.3;
      } else {
        rightClickTilt = 0;
      }
      syncCardRackHand(true);
      playClickSfx(settingsRef.current);
      requestRender();
    };
    setPrepCameraViewRef.current = (nextView: PrepCameraView) => {
      if (battleState.phase !== 'player_prep' || battleState.pendingBuffChoices !== null) {
        return;
      }
      prepCameraViewRef.current = nextView;
      setPrepCameraView(nextView);
      hoveredRackCardIndex = null;
      hoveredCardBox = false;
      hoveredShopCabinet = false;
      hoveredShopSlotIndex = null;
      if (softwareGl) {
        prepHeadTiltBlend = nextView === 'deck' ? 1 : 0;
      }
      syncCardRackHand(true);
      requestRender();
    };

    startCardDragRef.current = (handIdx: number, startX: number, startY: number) => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return;
      }
      const unitId = battleState.hand[handIdx];
      if (!unitId) return;
      draggingHandIndex = handIdx;
      pickedHoverBoardLocal = null;
      setSelectedHandIndex(handIdx);
      selectedHandIndexRef.current = handIdx;
      setPickedDropSlot(null);
      lastRightHeldSyncKey = `${unitId}|${Object.keys(portraitUrlsRef.current).length}`;
      playerHand.setHeldCardUnit(unitId, portraitUrlsRef.current);
      if (lastRightVisAttr !== 'true') {
        playerHand.setPose('pinch_card', true);
      }
      rightClickTilt = 0.25;
      syncCardRackHand(true);
      const updateDigitalDragPreview = (clientX: number, clientY: number) => {
        hoveredDropZoneSlot = raycastDropZoneSlot(clientX, clientY);
        if (!hoveredDropZoneSlot && !isEquipmentCardId(unitId)) {
          const groundPt = raycastGround(clientX, clientY);
          const lane = groundPt ? getLaneAtPosition(battleState.lanes, groundPt.x, groundPt.z) : null;
          if (lane && groundPt) {
            laneHoverMesh.visible = true;
            laneHoverMesh.position.set(
              THREE.MathUtils.clamp(groundPt.x, PLAYER_DEPLOYMENT_ZONE.minX + 2, PLAYER_DEPLOYMENT_ZONE.maxX - 1.5),
              DEPLOYMENT_GROUND_Y + 0.16,
              THREE.MathUtils.clamp(groundPt.z, PLAYER_DEPLOYMENT_ZONE.minZ + 2, PLAYER_DEPLOYMENT_ZONE.maxZ - 2)
            );
          } else {
            laneHoverMesh.visible = false;
          }
        } else {
          laneHoverMesh.visible = false;
        }
      };

      setDraggingHandCard({ handIndex: handIdx, unitId, x: startX, y: startY });
      updateDigitalDragPreview(startX, startY);
      requestRender();

      const onWinDragMove = (ev: PointerEvent) => {
        pointerInsideCanvas = true;
        updateCanvasPointerNdc(ev.clientX, ev.clientY);
        setDraggingHandCard((prev) =>
          prev ? { ...prev, x: ev.clientX, y: ev.clientY } : null
        );
        updateDigitalDragPreview(ev.clientX, ev.clientY);
        requestRender();
      };

      const onWinDragUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onWinDragMove);
        window.removeEventListener('pointerup', onWinDragUp);
        window.removeEventListener('pointercancel', onWinDragUp);
        updateCanvasPointerNdc(ev.clientX, ev.clientY);
        const dropHit = raycastDropZoneSlot(ev.clientX, ev.clientY);
        const activeHandIdx = draggingHandIndex;
        const draggedCardId = activeHandIdx !== null ? (battleState.hand[activeHandIdx] ?? null) : null;
        draggingHandIndex = null;
        hoveredDropZoneSlot = null;
        laneHoverMesh.visible = false;
        setDraggingHandCard(null);
        if (activeHandIdx !== null && dropHit) {
          performPutCardInSlot(activeHandIdx, dropHit.sectionIndex, dropHit.slotIndex);
        } else if (activeHandIdx !== null && draggedCardId && isEquipmentCardId(draggedCardId)) {
          const allyTarget = findAllyTargetNearPointer(ev.clientX, ev.clientY);
          if (allyTarget) {
            performAttachEquipmentToUnit(activeHandIdx, allyTarget.uid);
          } else {
            flashDropZoneHintRef.current(
              'Drop onto an Allied Unit on the island or an open White Food/Tool Slot'
            );
            syncCardRackHand(true);
            requestRender();
          }
        } else {
          const groundPt = raycastGround(ev.clientX, ev.clientY);
          const lane = groundPt ? getLaneAtPosition(battleState.lanes, groundPt.x, groundPt.z) : null;
          if (lane && groundPt && activeHandIdx !== null) {
            performDirectCardTapDeploy(activeHandIdx, groundPt.x, groundPt.z);
          } else {
            syncCardRackHand(true);
            requestRender();
          }
        }
      };

      window.addEventListener('pointermove', onWinDragMove);
      window.addEventListener('pointerup', onWinDragUp);
      window.addEventListener('pointercancel', onWinDragUp);
    };

    finishPlayerPrepRef.current = () => {
      completeWestTeleportImmediately();
      pendingDeployTargetRef.current = null;
      setPendingDeployUi(null);
      clearArPreviewEffect();
      const res = finishPlayerPrep(battleState);
      if (!res.ok) return;
      setSelectedHandIndex(null);
      setPickedDropSlot(null);
      laneHoverMesh.visible = false;
      syncBattleHudState(true);
      requestRender();
    };

    switchIslandRef.current = (nextIndex: IslandSlotIndex) => {
      if (isInspecting) exitInspectMode();
      unitFormationGlides.clear();
      const prevVisualIsland = displayedWestIsland;
      const res = switchPlayerIsland(battleState, nextIndex);
      if (!res.ok) return;
      if (res.changed) {
        teleportTargetWestIsland = nextIndex;
        if (softwareGl || settingsRef.current.reducedMotion) {
          completeWestTeleportImmediately();
          const themeAccent = parseInt(
            WEST_ISLAND_THEMES[nextIndex].accentHex.replace('#', ''),
            16
          );
          spawnTeleportBurst(Number.isFinite(themeAccent) ? themeAccent : 0x6dd0ff, true);
        } else if (westTeleportStage === 'out') {
          // Already mid-vanish: redirect destination seamlessly
          teleportTargetWestIsland = nextIndex;
        } else {
          // Begin vanish phase showing the previous island shrinking into the teleport beam
          const prevAccent = parseInt(
            WEST_ISLAND_THEMES[prevVisualIsland].accentHex.replace('#', ''),
            16
          );
          teleportOuterMat.color.setHex(Number.isFinite(prevAccent) ? prevAccent : 0x6dd0ff);
          spawnTeleportBurst(Number.isFinite(prevAccent) ? prevAccent : 0x6dd0ff, false);
          westTeleportStage = 'out';
          westTeleportElapsed = 0;
        }
      }
      syncBattleHudState(true);
      requestRender();
    };

    setSquadFormationRef.current = (formation: SquadFormationId) => {
      if (isInspecting) exitInspectMode();
      completeWestTeleportImmediately();
      const res = setSquadFormation(battleState, formation);
      if (!res.ok) return;
      unitFormationGlides.clear();
      for (const rec of res.moved) {
        unitFormationGlides.set(rec.uid, {
          fromX: rec.fromX,
          fromZ: rec.fromZ,
          toX: rec.toX,
          toZ: rec.toZ,
          elapsed: 0,
          duration: settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.28,
        });
        for (let k = 0; k < 3; k++) {
          const boardSpark = mapWestBoardCoords(
            rec.toX + (k - 1) * 0.45,
            DEPLOYMENT_GROUND_Y + 0.9 + k * 0.14,
            rec.toZ
          );
          vfxPools.pushSpark({
            x: boardSpark.x,
            y: boardSpark.y,
            z: boardSpark.z,
            vy: 2.2,
            life: 0.34,
            maxLife: 0.34,
            color: 0xd4a853,
            size: 0.36 * westCurScale,
          });
        }
      }
      syncBattleHudState(true);
      requestRender();
    };

    const emitMythicSkillVfx = (
      sparks: ReturnType<typeof activateMythicSkill>['sparks'],
      projectiles: ReturnType<typeof activateMythicSkill>['projectiles']
    ) => {
      const westTransformNonId = isWestTransformNonIdentity();
      for (const sp of sparks) {
        let spX = sp.x;
        let spY = sp.y;
        let spZ = sp.z;
        if (westTransformNonId && sp.x <= 8) {
          mapWestBoardCoords(sp.x, sp.y, sp.z, _westBoardTmp);
          spX = _westBoardTmp.x;
          spY = _westBoardTmp.y;
          spZ = _westBoardTmp.z;
        }
        vfxPools.spawnBoardBurst(spX, spY, spZ, 4, sp.color, {
          spreadXZ: 0.6,
          stepY: 0.2,
          vy: (k) => 2.3 + k * 0.9,
          life: 0.45,
          size: 0.42 * (sp.x <= 8 ? westCurScale : 1),
        });
      }
      for (const proj of projectiles) {
        vfxPools.pushProjectile({
          fromX: proj.fromX,
          fromY: proj.fromY,
          fromZ: proj.fromZ,
          toX: proj.toX,
          toY: proj.toY,
          toZ: proj.toZ,
          age: 0,
          durationSec: Math.max(0.08, proj.durationSec),
          arcHeight: proj.arcHeight,
          color: proj.color,
          kind: proj.kind,
          scale: proj.scale,
        });
      }
    };

    const executeDeployMythicHero = (mythicId: MythicHeroId): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null ||
        battleState.outcome !== 'ongoing'
      ) {
        return false;
      }
      completeWestTeleportImmediately();
      const res = deployMythicHero(battleState, mythicId);
      if (res.ok && res.spawned) {
        const s = res.spawned;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        unitSmoothedYaw.set(s.uid, s.heading);
        unitLastLogicalX.set(s.uid, s.x);
        unitLastLogicalZ.set(s.uid, s.z);
        battleUnitVisuals.set(s.uid, visual);
        if (res.moved && res.moved.length > 0) {
          const dur = settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.26;
          for (const rec of res.moved) {
            unitFormationGlides.set(rec.uid, {
              fromX: rec.fromX,
              fromZ: rec.fromZ,
              toX: rec.toX,
              toZ: rec.toZ,
              elapsed: 0,
              duration: dur,
            });
          }
        }
        selectedHandIndexRef.current = null;
        setSelectedHandIndex(null);
        setPickedDropSlot(null);
        pickedHoverBoardLocal = null;
        laneHoverMesh.visible = false;
        syncDropZoneEntities();
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.4 * westCurScale,
          _westBoardTmp.z,
          8,
          0xf0c86e,
          {
            spreadXZ: 0.75 * westCurScale,
            stepY: 0.22 * westCurScale,
            vy: 3.0,
            size: 0.52 * westCurScale,
          }
        );
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      if (res.reason === 'insufficient_pearls') {
        flashDropZoneHintRef.current('Not enough Pesos to deploy Mythical');
      } else if (res.reason === 'mythic_cap_reached') {
        flashDropZoneHintRef.current('Mythical limit reached — max 3 Mythicals can be deployed');
      } else if (res.reason === 'already_deployed') {
        flashDropZoneHintRef.current('That Mythical is already on the field');
      }
      return false;
    };

    triggerMythicSkillRef.current = (mythic: DeployedMythicHudState) => {
      if (
        isInspecting ||
        battleState.phase !== 'battle' ||
        battleState.outcome !== 'ongoing'
      ) {
        return;
      }
      const profile = getUnitTacticalProfile(mythic.unitId, 'allies');
      const skillName = profile.abilities[2]?.name ?? mythic.name;

      // Instant self-cast Mythical Active Skills
      if (
        mythic.unitId === 'lalahon' ||
        mythic.unitId === 'arimaonga' ||
        mythic.unitId === 'lakapati' ||
        mythic.unitId === 'bacobaco'
      ) {
        setArmedMythicSkill(null);
        armedMythicSkillRef.current = null;
        const res = requestMythicSkill(mythic.uid, {});
        if (res.ok) {
          emitMythicSkillVfx(res.sparks, res.projectiles);
          playPurchaseSfx(settingsRef.current);
          syncBattleHudState(true);
          requestRender();
        } else if (res.reason) {
          flashDropZoneHintRef.current(res.reason);
        }
        return;
      }

      if (!mythic.canActivate) return;

      let nextStep: ArmedMythicTargetStep;
      if (mythic.unitId === 'bakunawa') {
        nextStep = {
          kind: 'ally_unit',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_ally',
        };
      } else if (mythic.unitId === 'mayari') {
        nextStep = {
          kind: 'ally_then_enemy',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_ally',
        };
      } else if (mythic.unitId === 'sidapa') {
        nextStep = {
          kind: 'enemy_unit',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_enemy',
          maxRangeVox: 20,
        };
      } else if (mythic.unitId === 'apolaki') {
        nextStep = {
          kind: 'enemy_unit',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_enemy',
          maxRangeVox: 10,
        };
      } else if (mythic.unitId === 'sarimanok') {
        nextStep = {
          kind: 'ground_point',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_point',
          maxRangeVox: 18,
        };
      } else {
        nextStep = {
          kind: 'ground_direction',
          mythicUid: mythic.uid,
          mythicId: mythic.unitId,
          mythicName: mythic.name,
          skillName,
          step: 'pick_direction',
        };
      }
      setArmedMythicSkill(nextStep);
      armedMythicSkillRef.current = nextStep;
      requestRender();
    };

    resetBattleRef.current = () => {
      if (isInspecting) exitInspectMode();
      pendingDeployTargetRef.current = null;
      setPendingDeployUi(null);
      clearArPreviewEffect();
      setArmedMythicSkill(null);
      armedMythicSkillRef.current = null;
      for (const visual of battleUnitVisuals.values()) {
        releaseUnitVisual(visual);
      }
      battleUnitVisuals.clear();
      for (const visual of dropZoneVisuals.values()) {
        releaseUnitVisual(visual);
      }
      dropZoneVisuals.clear();
      for (const eqVisual of toolFoodDropVisuals.values()) {
        eqVisual.group.parent?.remove(eqVisual.group);
        eqVisual.dispose();
      }
      toolFoodDropVisuals.clear();
      for (const bVisual of battleBuildingVisuals.values()) {
        boardPivot.remove(bVisual.group);
        bVisual.dispose();
      }
      battleBuildingVisuals.clear();
      for (const island of battleState.westIslands) {
        for (const lane of island.lanes) {
          for (const slot of lane.buildingSlots) {
            clearBuildingSlot(slot);
          }
        }
      }
      vfxPools.clear();
      unitFormationGlides.clear();
      flyingHandIndices.clear();
      cardPickFlights.clear();
      pickHandSweep = null;
      const savedDeck = [...battleState.deck];
      const savedIslands = battleState.westIslands.map((isl) => isl.index);
      const savedMythicals = [...initialDeckSetupRef.current.mythicalIds];
      const savedTools = [...initialDeckSetupRef.current.toolIds];
      const savedFoods = [...initialDeckSetupRef.current.foodIds];
      const latestDeck = loadPlayerDeck();
      const latestPhygitalDeckCards = derivePhygitalCardPoolFromPlayerDeck(latestDeck);
      initialPhygitalDeckCardsRef.current = latestPhygitalDeckCards;
      battleState = createLaneBattleState(
        createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
        savedDeck,
        {
          selectedIslands: savedIslands,
          extraUnitIds: [...initialDeckSetupRef.current.allUnitIds],
          mythicalIds: savedMythicals,
          toolIds: savedTools,
          foodIds: savedFoods,
          playMode: playModeRef.current,
          phygitalDeckCards: latestPhygitalDeckCards,
        }
      );
      setPhygitalNotice(null);
      syncDropZoneEntities();
      displayedWestIsland = battleState.activeWestIsland;
      teleportTargetWestIsland = battleState.activeWestIsland;
      westTeleportStage = 'idle';
      westTeleportElapsed = 0;
      westCurCenterX = PREP_WEST_ISLAND_CENTER_X;
      westCurScale = PREP_WEST_ISLAND_SCALE;
      westCurLiftBaseY = PREP_WEST_ISLAND_LIFT_Y;
      westSX = 1;
      westSY = 1;
      westTwistY = 0;
      westLiftY = 0;
      eastCurFallY = EAST_SKY_FALL_START_Y;
      battleStagingElapsed = 0;
      bridgeSparkAccum = 0;
      eastImpactSparked = false;
      prevStagingIsPrep = true;
      lastWestBuildingKey = '';
      westTeleportPivot.position.set(
        PREP_WEST_ISLAND_CENTER_X,
        DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y,
        0
      );
      westTeleportPivot.rotation.y = 0;
      westTeleportPivot.scale.setScalar(PREP_WEST_ISLAND_SCALE);
      teleportFxGroup.position.set(
        PREP_WEST_ISLAND_CENTER_X,
        DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y,
        0
      );
      teleportFxGroup.scale.setScalar(PREP_WEST_ISLAND_SCALE);
      teleportFxGroup.visible = false;
      eastIslandHolder.visible = false;
      eastIslandHolder.position.y = EAST_SKY_FALL_START_Y;
      bridgeBundle.setRevealProgress(0);
      bridgeBundle.group.visible = false;
      bridgeBundle.group.position.y = 0;
      syncDisplayedIslandMeshes();
      lastTurnPhase = battleState.phase;
      battleBuildingCamRendered = false;
      prevWantBattleBuildingCam = false;
      cloudTransActive = false;
      cloudTransElapsed = 0;
      cloudTransTargetBattle = false;
      cloudTransitionRef.current?.setCover(0);
      setBoardYawTarget(PREP_BOARD_YAW);
      setPrepCameraView('board');
      prepCameraViewRef.current = 'board';
      prepHeadTiltBlend = 0;
      setShopOpen(false);
      if (isPhygitalScene) {
        targetCamX = 0;
        targetCamY = getPhygitalSlotAreaCamY(viewWidth, viewHeight);
        targetCamZ = 185.75;
      } else {
        [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(
          0,
          PREP_DEFAULT_CAMERA_Y,
          PREP_DEFAULT_CAMERA_Z,
          true
        );
      }
      setSelectedHandIndex(null);
      setPickedDropSlot(null);
      pendingDragDropSlot = null;
      activeDragDropSlot = null;
      dragBoardLocalPos = null;
      pickedHoverBoardLocal = null;
      hoveredDropZoneSlot = null;
      setBattlePaused(false);
      syncBattleHudState(true);
      requestRender();
    };

    const describeScanFailure = (reason?: PhygitalScanFailureReason, code?: string): string => {
      switch (reason) {
        case 'not_phygital_mode':
          return 'Phygital only';
        case 'not_player_prep':
          return 'Prep phase only';
        case 'buff_pending':
          return 'Pick buff first';
        case 'invalid_code':
          return 'Invalid card';
        case 'not_in_drawn_hand':
          return `#${code ?? '???'} not in hand`;
        case 'insufficient_pearls':
          return `Need Pesos (#${code ?? '???'})`;
        case 'unit_cap_reached':
          return 'Squad full';
        case 'type_cap_reached':
          return 'Class cap reached';
        case 'already_deployed':
          return 'Already deployed';
        case 'mythic_cap_reached':
          return 'Mythic limit reached';
        case 'no_compatible_unit':
          return 'No eligible unit';
        default:
          return 'Unavailable';
      }
    };

    const describeDeployBlockerText = (blockerReason?: string): string | null => {
      switch (blockerReason) {
        case 'insufficient_pearls':
          return null;
        case 'unit_cap_reached':
          return 'Squad full — max 4 combat units on the board';
        case 'type_cap_reached':
          return 'Class limit reached — max 2 per class (Frontiers, Weavers, Fables)';
        case 'already_deployed':
          return 'That Mythical is already deployed on the field';
        case 'mythic_cap_reached':
          return 'Mythical limit reached — max 3 Mythicals can be deployed';
        case 'section_full':
          return 'That card slot is already full';
        case 'already_equipped':
          return 'Target unit already holds an equipment card';
        case 'ranged_required':
          return 'Pana and Kalawit only benefit ranged units';
        case 'healer_required':
          return 'Tungkod only benefits units capable of healing allies';
        case 'no_compatible_unit':
          return 'No eligible Allied unit or open White Food/Tool slot available';
        case 'unit_not_found':
          return 'Select an eligible Allied unit to equip';
        case 'not_player_prep':
          return 'Deployments are only allowed during Preparation Phase';
        case 'buff_pending':
          return 'Pick a sanctuary blessing before deploying cards';
        case 'finished':
          return 'Battle has already finished';
        default:
          return null;
      }
    };

    const triggerArPreviewEffect = (
      cardId: BattleCardId,
      cardCode?: string,
      worldX?: number,
      worldZ?: number
    ): boolean => {
      if (isInspecting || battleState.outcome !== 'ongoing') {
        return false;
      }
      completeWestTeleportImmediately();
      clearArPreviewEffect(true);

      const fallbackX = (PLAYER_DEPLOYMENT_ZONE.minX + PLAYER_DEPLOYMENT_ZONE.maxX) * 0.5;
      const lx = THREE.MathUtils.clamp(
        worldX ?? fallbackX,
        PLAYER_DEPLOYMENT_ZONE.minX + 2.5,
        PLAYER_DEPLOYMENT_ZONE.maxX - 2.0
      );
      const lz = THREE.MathUtils.clamp(
        worldZ ?? 0,
        PLAYER_DEPLOYMENT_ZONE.minZ + 2.5,
        PLAYER_DEPLOYMENT_ZONE.maxZ - 2.5
      );
      const groundY = getBattleLaneGroundY(lx, lz);
      mapWestBoardCoords(lx, groundY + 0.9 * westCurScale, lz, _westBoardTmp);

      let unitVisual: UnitVisual | null = null;
      let equipmentVisual: EquipmentVisual | null = null;
      if (isEquipmentCardId(cardId)) {
        equipmentVisual = createEquipmentModel(cardId, {
          position: {
            x: _westBoardTmp.x,
            y: _westBoardTmp.y + 0.7 * westCurScale,
            z: _westBoardTmp.z,
          },
          heading: Math.PI / 2,
          castShadow: false,
          maxAnisotropy: maxAniso,
          scale: 1.85 * westCurScale,
          rotateSlowly: true,
          qualityTier: qualityProfile.equipmentQuality,
        });
        boardPivot.add(equipmentVisual.group);
      } else {
        unitVisual = acquireUnitVisual(
          cardId,
          'allies',
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          Math.PI / 2,
          'idle'
        );
        unitVisual.group.scale.setScalar(
          westCurScale * (isMythicHeroId(cardId) ? 1.35 : 1.05)
        );
      }

      arPreviewState = {
        cardId,
        cardCode,
        unitVisual,
        equipmentVisual,
        logicalX: lx,
        logicalZ: lz,
        elapsed: 0,
        duration: 8.0,
      };

      arPreviewRingMesh.visible = true;
      arPreviewRingMesh.position.set(lx, DEPLOYMENT_GROUND_Y + 0.18, lz);
      arPreviewRingMesh.scale.setScalar(1);

      vfxPools.spawnBoardBurst(
        _westBoardTmp.x,
        _westBoardTmp.y + 1.1 * westCurScale,
        _westBoardTmp.z,
        7,
        0x4de0dc,
        {
          spreadXZ: 0.78 * westCurScale,
          stepY: 0.25 * westCurScale,
          vy: 2.9,
          life: 0.55,
          size: 0.52 * westCurScale,
        }
      );
      playClickSfx(settingsRef.current);
      setArPreviewActive(true);
      requestRender();
      return true;
    };

    const requestDeployConfirmation = (target: PendingDeployTarget): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null ||
        battleState.outcome !== 'ongoing'
      ) {
        return false;
      }

      let resolvedTarget: PendingDeployTarget = target;
      let preview: CardDeployConfirmationPreview | null = null;
      let targetLabel = 'West Island Deployment Zone';
      let previewWorldX: number | undefined;
      let previewWorldZ: number | undefined;

      if (resolvedTarget.kind === 'digital_map') {
        const cardId = battleState.hand[resolvedTarget.handIdx] ?? null;
        if (!cardId) return false;
        if (isEquipmentCardId(cardId)) {
          flashDropZoneHintRef.current(
            'Click an Allied Unit on the island or a White Food/Tool Slot to equip'
          );
          return false;
        }
        if (getPlayableUnitMeta(cardId).isMaker) {
          const activeColIdx = westIslandOrderRef.current.indexOf(battleState.activeWestIsland);
          resolvedTarget = {
            kind: 'digital_slot',
            handIdx: resolvedTarget.handIdx,
            sectionIndex: 4,
            slotIndex: activeColIdx >= 0 ? activeColIdx : 0,
          };
        }
      }

      if (resolvedTarget.kind === 'digital_map') {
        const cardId = battleState.hand[resolvedTarget.handIdx] ?? null;
        if (!cardId) return false;
        const cardCode = battleState.handCardCodes[resolvedTarget.handIdx] ?? undefined;
        preview = evaluateDigitalCardConfirmation(battleState, cardId, cardCode);
        targetLabel = 'West Island Board';
        previewWorldX = resolvedTarget.worldX;
        previewWorldZ = resolvedTarget.worldZ;
      } else if (resolvedTarget.kind === 'digital_slot') {
        const cardId = battleState.hand[resolvedTarget.handIdx] ?? null;
        if (!cardId) return false;
        const cardCode = battleState.handCardCodes[resolvedTarget.handIdx] ?? undefined;
        const cardCat = getCardDropZoneCategory(cardId);
        if (!cardCat) return false;
        const targetSlotIdx = resolvedTarget.slotIndex;
        let sec = resolvedTarget.sectionIndex;
        if (cardCat === 'tool_food') {
          sec = sec >= 5 ? sec : sec < 3 ? sec + 5 : -1;
          if (sec < 5 || sec > 7) return false;
          resolvedTarget = { ...resolvedTarget, sectionIndex: sec };
        } else if (
          (sec === 4 && cardCat !== 'maker') ||
          (sec < 3 && cardCat !== 'unit') ||
          (sec === 3 && cardCat !== 'mythical') ||
          sec >= 5
        ) {
          return false;
        }
        preview = evaluateDigitalCardConfirmation(battleState, cardId, cardCode);
        if (sec === 4) {
          const colIdx = westIslandOrderRef.current.indexOf(battleState.activeWestIsland);
          const colSlot = targetSlotIdx ?? (colIdx >= 0 ? colIdx : 0);
          const makerOccupied = battleState.makerSlots.some(
            (s) => s.slotIndex === colSlot && s.unitId !== null
          );
          if (makerOccupied && preview.affordable) {
            preview = {
              ...preview,
              canConfirmDeploy: false,
              blockerReason: 'section_full',
            };
          } else if (preview.blockerReason === 'unit_cap_reached' || preview.blockerReason === 'type_cap_reached') {
            preview = {
              ...preview,
              canConfirmDeploy: true,
              blockerReason: undefined,
            };
          }
          targetLabel = 'Green Maker Slot';
        } else if (sec >= 5) {
          const slotPool = battleState.toolFoodSlots.filter((s) => s.sectionIndex === sec);
          const slotFull =
            targetSlotIdx !== undefined
              ? slotPool.some((s) => s.slotIndex === targetSlotIdx && s.unitId !== null)
              : slotPool.every((s) => s.unitId !== null);
          if (slotFull && preview.affordable) {
            preview = {
              ...preview,
              canConfirmDeploy: false,
              blockerReason: 'section_full',
            };
          }
          targetLabel = 'White Food & Tool Slot';
        } else {
          const slotFull =
            targetSlotIdx !== undefined
              ? getDropZoneSlot(battleState, sec, targetSlotIdx)?.unitId !== null
              : battleState.dropZoneSlots.filter((s) => s.sectionIndex === sec).every((s) => s.unitId !== null);
          if (slotFull && preview.affordable) {
            preview = {
              ...preview,
              canConfirmDeploy: false,
              blockerReason: 'section_full',
            };
          }
          targetLabel = sec === 3 ? 'Gold Mythical Slot' : 'Black Unit Slot';
        }
      } else if (resolvedTarget.kind === 'digital_equip') {
        const cardId = battleState.hand[resolvedTarget.handIdx] ?? null;
        if (!cardId || !isEquipmentCardId(cardId)) return false;
        const cardCode = battleState.handCardCodes[resolvedTarget.handIdx] ?? undefined;
        const targetUnit = findBattleUnitEntity(resolvedTarget.targetUnitUid);
        preview = evaluateDigitalCardConfirmation(battleState, cardId, cardCode);
        if (!targetUnit) {
          preview = { ...preview, canConfirmDeploy: false, blockerReason: 'unit_not_found' };
          targetLabel = 'Allied Unit';
        } else {
          targetLabel = `Equip on ${getBattleCardDisplayName(targetUnit.unitId)}`;
          previewWorldX = targetUnit.x;
          previewWorldZ = targetUnit.z;
          if (preview.affordable) {
            if (targetUnit.equippedItemId !== null) {
              preview = { ...preview, canConfirmDeploy: false, blockerReason: 'already_equipped' };
            } else {
              const compat = checkUnitEquipmentCompatibility(targetUnit.unitId, cardId);
              if (!compat.compatible) {
                preview = {
                  ...preview,
                  canConfirmDeploy: false,
                  blockerReason: compat.reason ?? 'unit_not_found',
                };
              }
            }
          }
        }
      } else if (resolvedTarget.kind === 'digital_mythic') {
        preview = evaluateDigitalCardConfirmation(battleState, resolvedTarget.mythicId);
        targetLabel = 'Mythical Reserve Deploy';
      } else {
        selectStagedScanPickup(battleState, resolvedTarget.code);
        preview = evaluatePhygitalPickupConfirmation(battleState, resolvedTarget.code);
        if (!preview) return false;
        if (resolvedTarget.kind === 'phygital_map') {
          targetLabel = 'West Island Board (AR)';
          previewWorldX = resolvedTarget.worldX;
          previewWorldZ = resolvedTarget.worldZ;
        } else if (resolvedTarget.kind === 'phygital_slot') {
          targetLabel =
            resolvedTarget.sectionIndex >= 5
              ? 'White Food & Tool Slot'
              : resolvedTarget.sectionIndex === 4
                ? 'Green Maker Slot'
                : resolvedTarget.sectionIndex === 3
                  ? 'Gold Mythical Slot'
                  : 'Black Unit Slot';
        } else if (resolvedTarget.kind === 'phygital_equip') {
          const targetUnit = findBattleUnitEntity(resolvedTarget.targetUnitUid);
          if (!targetUnit) {
            preview = { ...preview, canConfirmDeploy: false, blockerReason: 'unit_not_found' };
            targetLabel = 'Allied Unit';
          } else {
            targetLabel = `Equip on ${getBattleCardDisplayName(targetUnit.unitId)}`;
            previewWorldX = targetUnit.x;
            previewWorldZ = targetUnit.z;
            if (preview.affordable && isEquipmentCardId(preview.cardId)) {
              if (targetUnit.equippedItemId !== null) {
                preview = { ...preview, canConfirmDeploy: false, blockerReason: 'already_equipped' };
              } else {
                const compat = checkUnitEquipmentCompatibility(targetUnit.unitId, preview.cardId);
                if (!compat.compatible) {
                  preview = {
                    ...preview,
                    canConfirmDeploy: false,
                    blockerReason: compat.reason ?? 'unit_not_found',
                  };
                }
              }
            }
          }
        }
      }

      if (!preview) return false;

      pendingDeployTargetRef.current = resolvedTarget;
      setPendingDeployUi({
        ...preview,
        targetLabel,
        blockerText: describeDeployBlockerText(preview.blockerReason),
      });
      triggerArPreviewEffect(preview.cardId, preview.cardCode, previewWorldX, previewWorldZ);
      syncBattleHudState(true);
      requestRender();
      return true;
    };

    const performAttachEquipmentToUnit = (handIdx: number, targetUnitUid: string): boolean =>
      requestDeployConfirmation({ kind: 'digital_equip', handIdx, targetUnitUid });

    const performPutCardInSlot = (
      handIdx: number,
      sectionIndex: number,
      slotIndex?: number
    ): boolean =>
      requestDeployConfirmation({ kind: 'digital_slot', handIdx, sectionIndex, slotIndex });

    const performDirectCardTapDeploy = (
      handIdx: number,
      worldX?: number,
      worldZ?: number
    ): boolean =>
      requestDeployConfirmation({ kind: 'digital_map', handIdx, worldX, worldZ });

    deployMythicRef.current = (mythicId: MythicHeroId) => {
      requestDeployConfirmation({ kind: 'digital_mythic', mythicId });
    };

    scanPhysicalCodeRef.current = (rawCode: string): boolean => {
      if (isInspecting) return false;
      const res = scanPhysicalCardCode(battleState, rawCode);
      if (!res.ok || !res.pickup) {
        setPhygitalNotice({
          message: describeScanFailure(res.reason, res.code),
          kind: 'error',
        });
        return false;
      }
      const cardName = getBattleCardDisplayName(res.pickup.cardId);
      const cost = res.cost ?? getEffectiveUnitCost(battleState, res.pickup.cardId);
      const shortfall = Math.max(0, cost - Math.floor(battleState.pearls));
      setSelectedHandIndex(null);
      selectedHandIndexRef.current = null;
      setPickedDropSlot(null);
      pickedHoverBoardLocal = null;
      rightClickTilt = 0;
      triggerArPreviewEffect(res.pickup.cardId, res.pickup.code);
      setPhygitalNotice({
        message:
          res.affordable === false
            ? `Staged #${res.pickup.code} ${cardName} (${cost} Pesos — need ${shortfall} more Pesos; AR Effect active)`
            : `Staged #${res.pickup.code} ${cardName} (${cost} Pesos) — drag & drop or Deploy to confirm`,
        kind: res.affordable === false ? 'info' : 'success',
      });
      syncBattleHudState(true);
      requestRender();
      return true;
    };

    selectStagedPickupRef.current = (code: string): boolean => {
      const selected = selectStagedScanPickup(battleState, code);
      if (!selected) return false;
      syncBattleHudState(true);
      requestRender();
      return true;
    };

    cancelStagedPickupRef.current = (code?: string) => {
      const targetCode = code ?? battleState.activeScanPickup?.code;
      if (
        pendingDeployTargetRef.current &&
        pendingDeployTargetRef.current.kind.startsWith('phygital_') &&
        (!targetCode || (pendingDeployTargetRef.current as { code: string }).code === targetCode)
      ) {
        pendingDeployTargetRef.current = null;
        setPendingDeployUi(null);
        clearArPreviewEffect();
      }
      if (!cancelStagedScanPickup(battleState, code)) return;
      laneHoverMesh.visible = false;
      domEl.style.cursor = '';
      rightClickTilt = 0;
      if (battleState.stagedScanPickups.length === 0) {
        setPhygitalNotice(null);
        clearArPreviewEffect();
      }
      syncBattleHudState(true);
      requestRender();
    };

    const executeAttachStagedEquipment = (targetUnitUid: string): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      completeWestTeleportImmediately();
      const res = applyStagedScanPickupEquipmentToUnit(battleState, targetUnitUid);
      if (res.ok && res.itemId && res.targetUnit) {
        const eqDef = getEquipmentDefinition(res.itemId);
        laneHoverMesh.visible = false;
        domEl.style.cursor = '';
        rightClickTilt = 0;
        mapWestBoardCoords(res.targetUnit.x, res.targetUnit.y, res.targetUnit.z, _westBoardTmp);
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.5 * westCurScale,
          _westBoardTmp.z,
          6,
          eqDef.accentColorHex,
          {
            spreadXZ: 0.7 * westCurScale,
            stepY: 0.2 * westCurScale,
            vy: 2.7,
            size: 0.45 * westCurScale,
          }
        );
        const infoText =
          res.healRestored && res.healRestored > 0
            ? `${eqDef.name} equipped! Restored ${Math.round(res.healRestored)} HP`
            : `${eqDef.name} equipped (${eqDef.effectLine})`;
        setPhygitalNotice({ message: infoText, kind: 'success' });
        playPurchaseSfx(settingsRef.current);
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      showEquipFailureHint(res.reason === 'no_staged_pickup' ? undefined : res.reason);
      return false;
    };

    const executePutPhygitalPickupInSlot = (sectionIndex: number, slotIndex: number): boolean => {
      if (
        isInspecting ||
        battleState.playMode !== 'phygital' ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      const pickup = battleState.activeScanPickup;
      if (!pickup) return false;

      const colIdx =
        sectionIndex < 3
          ? sectionIndex
          : sectionIndex >= 5
            ? sectionIndex - 5
            : slotIndex < 3
              ? slotIndex
              : null;
      const targetIsland = colIdx !== null ? westIslandOrderRef.current[colIdx] : undefined;
      if (targetIsland !== undefined && battleState.activeWestIsland !== targetIsland) {
        switchIslandRef.current?.(targetIsland);
      }
      completeWestTeleportImmediately();

      const res = placePhygitalPickupInSlot(battleState, sectionIndex, slotIndex);
      if (!res.ok || !res.slot) {
        if (pickup.category === 'tool' || pickup.category === 'food') {
          showEquipFailureHint(
            res.reason as EquipItemFailureReason | undefined
          );
        } else if (res.reason === 'section_full') {
          setPhygitalNotice({
            message: 'That card slot is already full — pick an open slot or deploy onto Board.',
            kind: 'error',
          });
        } else {
          setPhygitalNotice({
            message: describeScanFailure(res.reason as PhygitalScanFailureReason | undefined, pickup.code),
            kind: 'error',
          });
        }
        return false;
      }

      if (res.spawned) {
        const s = res.spawned;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        unitSmoothedYaw.set(s.uid, s.heading);
        unitLastLogicalX.set(s.uid, s.x);
        unitLastLogicalZ.set(s.uid, s.z);
        battleUnitVisuals.set(s.uid, visual);
      }
      if (res.spawnedMiniatures) {
        for (const m of res.spawnedMiniatures) {
          if (battleUnitVisuals.has(m.uid)) continue;
          mapWestBoardCoords(m.x, m.y, m.z, _westBoardTmp);
          const mVis = acquireUnitVisual(
            m.unitId,
            m.faction,
            _westBoardTmp.x,
            _westBoardTmp.y,
            _westBoardTmp.z,
            m.heading,
            m.animState
          );
          mVis.group.scale.setScalar(westCurScale * m.combat.renderScale);
          battleUnitVisuals.set(m.uid, mVis);
        }
      }
      if (res.moved && res.moved.length > 0) {
        const dur = settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.26;
        for (const rec of res.moved) {
          unitFormationGlides.set(rec.uid, {
            fromX: rec.fromX,
            fromZ: rec.fromZ,
            toX: rec.toX,
            toZ: rec.toZ,
            elapsed: 0,
            duration: dur,
          });
        }
      }

      laneHoverMesh.visible = false;
      hoveredDropZoneSlot = null;
      domEl.style.cursor = '';
      rightClickTilt = 0;
      syncDropZoneEntities();

      const [slotNdcX, slotNdcY] = computeSlotAnchorNdc(
        res.slot.sectionIndex,
        res.slot.slotIndex
      );
      rightCommitKind = 'card';
      rightCommitNdcX = slotNdcX;
      rightCommitNdcY = slotNdcY;
      lastRightHeldSyncKey = `${pickup.cardId}|${Object.keys(portraitUrlsRef.current).length}`;
      playerHand.setHeldCardUnit(pickup.cardId, portraitUrlsRef.current);
      playerHand.triggerSwing(true, { kind: 'card' });

      cardTrayPivot.updateMatrixWorld(true);
      boardPivot.updateMatrixWorld(true);
      const anchor = cardDropZone.getSlotAnchor(res.slot.sectionIndex, res.slot.slotIndex);
      const burstColor =
        pickup.category === 'maker'
          ? 0x42c985
          : pickup.category === 'tool' || pickup.category === 'food'
            ? getEquipmentDefinition(pickup.cardId as EquipmentCardId).accentColorHex
            : 0xf0c86e;
      vfxPools.spawnTrayBurst(
        anchor.localX,
        anchor.localY + 0.8,
        anchor.localZ,
        cardTrayPivot,
        boardPivot,
        5,
        burstColor,
        { size: 0.46 }
      );
      if (res.spawned || res.targetUnit) {
        const refUnit = res.spawned ?? res.targetUnit!;
        mapWestBoardCoords(refUnit.x, refUnit.y, refUnit.z, _westBoardTmp);
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.3 * westCurScale,
          _westBoardTmp.z,
          5,
          burstColor,
          {
            spreadXZ: 0.65 * westCurScale,
            stepY: 0.18 * westCurScale,
            vy: 2.6,
            size: 0.46 * westCurScale,
          }
        );
      }

      playPurchaseSfx(settingsRef.current);
      if (pickup.category === 'tool' || pickup.category === 'food') {
        const eqDef = getEquipmentDefinition(pickup.cardId as EquipmentCardId);
        setPhygitalNotice({
          message: res.targetUnit
            ? `${eqDef.name} attached via Slot (${eqDef.effectLine})!`
            : `${eqDef.name} staged in White Food/Tool Slot!`,
          kind: 'success',
        });
      } else {
        setPhygitalNotice({
          message: `Placed #${pickup.code} (${getBattleCardDisplayName(pickup.cardId)}) in Slot!`,
          kind: 'success',
        });
      }
      syncBattleHudState(true);
      requestRender();
      return true;
    };

    autoPlacePhysicalCardInSlotRef.current = (
      rawCode: string,
      boardNorm: Point2D
    ): 'placed' | 'already_deployed' | 'blocked' | 'outside' => {
      if (
        isInspecting ||
        battleState.playMode !== 'phygital' ||
        battleState.phase !== 'player_prep' ||
        battleState.outcome !== 'ongoing' ||
        battleState.pendingBuffChoices !== null
      ) {
        return 'outside';
      }

      const handIdx = battleState.phygitalHand.findIndex((s) => s?.code === rawCode);
      if (handIdx === -1) {
        return 'already_deployed';
      }
      const handSlot = battleState.phygitalHand[handIdx];
      if (!handSlot) return 'already_deployed';

      const cfg = calibrationManagerRef.current.getBoardConfig();
      const hit = findPlacementSlotAtBoardNorm(boardNorm, cfg, handSlot.category);
      if (!hit) {
        return 'outside';
      }

      if (!battleState.stagedScanPickups.some((p) => p.code === rawCode)) {
        const scanRes = scanPhysicalCardCode(battleState, rawCode);
        if (!scanRes.ok) {
          return 'blocked';
        }
      }
      selectStagedScanPickup(battleState, rawCode);
      const placed = executePutPhygitalPickupInSlot(
        hit.targetSectionIndex,
        hit.targetSlotIndex
      );
      return placed ? 'placed' : 'blocked';
    };

    const executeDeployStagedPickup = (worldX?: number, worldZ?: number, code?: string): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      if (code) {
        selectStagedScanPickup(battleState, code);
      }
      const pickup = battleState.activeScanPickup;
      if (!pickup) return false;
      if (pickup.category === 'tool' || pickup.category === 'food') {
        setPhygitalNotice({
          message: 'Click an Allied Unit on the West Island to attach that equipment card.',
          kind: 'info',
        });
        return false;
      }
      completeWestTeleportImmediately();
      const res = deployStagedScanPickupToMap(battleState, worldX, worldZ);
      if (res.ok && res.spawned) {
        const s = res.spawned;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        const visual = acquireUnitVisual(
          s.unitId,
          s.faction,
          _westBoardTmp.x,
          _westBoardTmp.y,
          _westBoardTmp.z,
          s.heading,
          s.animState
        );
        visual.group.scale.setScalar(westCurScale * s.combat.renderScale);
        unitSmoothedYaw.set(s.uid, s.heading);
        unitLastLogicalX.set(s.uid, s.x);
        unitLastLogicalZ.set(s.uid, s.z);
        battleUnitVisuals.set(s.uid, visual);
        if (res.spawnedMiniatures) {
          for (const m of res.spawnedMiniatures) {
            if (battleUnitVisuals.has(m.uid)) continue;
            mapWestBoardCoords(m.x, m.y, m.z, _westBoardTmp);
            const mVis = acquireUnitVisual(
              m.unitId,
              m.faction,
              _westBoardTmp.x,
              _westBoardTmp.y,
              _westBoardTmp.z,
              m.heading,
              m.animState
            );
            mVis.group.scale.setScalar(westCurScale * m.combat.renderScale);
            battleUnitVisuals.set(m.uid, mVis);
          }
        }
        if (res.moved && res.moved.length > 0) {
          const dur = settingsRef.current.reducedMotion || softwareGl ? 0.01 : 0.26;
          for (const rec of res.moved) {
            unitFormationGlides.set(rec.uid, {
              fromX: rec.fromX,
              fromZ: rec.fromZ,
              toX: rec.toX,
              toZ: rec.toZ,
              elapsed: 0,
              duration: dur,
            });
          }
        }
        laneHoverMesh.visible = false;
        domEl.style.cursor = '';
        rightClickTilt = 0;
        mapWestBoardCoords(s.x, s.y, s.z, _westBoardTmp);
        setRightCommitTarget(
          'chess',
          _westBoardTmp.x,
          _westBoardTmp.y + 1.5 * westCurScale,
          _westBoardTmp.z,
          boardPivot
        );
        playerHand.triggerSwing(true, { kind: 'card' });
        vfxPools.spawnBoardBurst(
          _westBoardTmp.x,
          _westBoardTmp.y + 1.3 * westCurScale,
          _westBoardTmp.z,
          6,
          0xf0c86e,
          {
            spreadXZ: 0.65 * westCurScale,
            stepY: 0.2 * westCurScale,
            vy: 2.8,
            size: 0.48 * westCurScale,
          }
        );
        playPurchaseSfx(settingsRef.current);
        setPhygitalNotice({
          message: `Deployed #${pickup.code} (${getBattleCardDisplayName(pickup.cardId)})!`,
          kind: 'success',
        });
        syncBattleHudState(true);
        requestRender();
        return true;
      }
      setPhygitalNotice({
        message: describeScanFailure(res.reason as PhygitalScanFailureReason | undefined, pickup.code),
        kind: 'error',
      });
      return false;
    };

    const performAttachStagedEquipment = (targetUnitUid: string): boolean => {
      const code = battleState.activeScanPickup?.code;
      if (!code) return false;
      return requestDeployConfirmation({ kind: 'phygital_equip', code, targetUnitUid });
    };

    const performPutPhygitalPickupInSlot = (sectionIndex: number, slotIndex: number): boolean => {
      const code = battleState.activeScanPickup?.code;
      if (!code) return false;
      return requestDeployConfirmation({ kind: 'phygital_slot', code, sectionIndex, slotIndex });
    };

    deployStagedPickupRef.current = (worldX?: number, worldZ?: number, code?: string): boolean => {
      if (
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        return false;
      }
      const targetCode = code ?? battleState.activeScanPickup?.code;
      if (!targetCode) return false;
      const pickup =
        battleState.stagedScanPickups.find((p) => p.code === targetCode) ??
        battleState.activeScanPickup;
      if (!pickup) return false;
      if (pickup.category === 'tool' || pickup.category === 'food') {
        selectStagedScanPickup(battleState, pickup.code);
        triggerArPreviewEffect(pickup.cardId, pickup.code, worldX, worldZ);
        setPhygitalNotice({
          message:
            'Click an Allied Unit on the West Island or an open White Slot to attach that equipment card.',
          kind: 'info',
        });
        syncBattleHudState(true);
        return false;
      }
      return requestDeployConfirmation({
        kind: 'phygital_map',
        code: pickup.code,
        worldX,
        worldZ,
      });
    };

    confirmPendingDeployRef.current = (): boolean => {
      const target = pendingDeployTargetRef.current;
      if (!target) return false;
      pendingDeployTargetRef.current = null;
      setPendingDeployUi(null);
      clearArPreviewEffect();

      let deployed = false;
      if (target.kind === 'digital_map') {
        deployed = executeDirectCardTapDeploy(target.handIdx, target.worldX, target.worldZ);
      } else if (target.kind === 'digital_slot') {
        deployed = executePutCardInSlot(target.handIdx, target.sectionIndex, target.slotIndex);
      } else if (target.kind === 'digital_equip') {
        deployed = executeAttachEquipmentToUnit(target.handIdx, target.targetUnitUid);
      } else if (target.kind === 'digital_mythic') {
        deployed = executeDeployMythicHero(target.mythicId);
      } else if (target.kind === 'phygital_map') {
        deployed = executeDeployStagedPickup(target.worldX, target.worldZ, target.code);
      } else if (target.kind === 'phygital_slot') {
        selectStagedScanPickup(battleState, target.code);
        deployed = executePutPhygitalPickupInSlot(target.sectionIndex, target.slotIndex);
      } else if (target.kind === 'phygital_equip') {
        selectStagedScanPickup(battleState, target.code);
        deployed = executeAttachStagedEquipment(target.targetUnitUid);
      }
      syncBattleHudState(true);
      requestRender();
      return deployed;
    };

    cancelPendingDeployRef.current = () => {
      pendingDeployTargetRef.current = null;
      setPendingDeployUi(null);
      clearArPreviewEffect();
      syncBattleHudState(true);
      requestRender();
    };

    triggerPendingArRef.current = (code?: string): boolean => {
      if (code) {
        const pickup =
          battleState.stagedScanPickups.find((p) => p.code === code) ??
          battleState.activeScanPickup;
        if (pickup) {
          selectStagedScanPickup(battleState, pickup.code);
          const cost = getEffectiveUnitCost(battleState, pickup.cardId);
          const affordable = battleState.pearls >= cost;
          const cardName = getBattleCardDisplayName(pickup.cardId);
          setPhygitalNotice({
            message: affordable
              ? `AR Preview active for #${pickup.code} ${cardName} (${cost} Pesos)`
              : `AR Preview active for #${pickup.code} ${cardName} (${cost} Pesos — insufficient Pesos to deploy)`,
            kind: 'info',
          });
          syncBattleHudState(true);
          return triggerArPreviewEffect(pickup.cardId, pickup.code);
        }
      }
      const target = pendingDeployTargetRef.current;
      if (target) {
        if (
          target.kind === 'phygital_map' ||
          target.kind === 'phygital_slot' ||
          target.kind === 'phygital_equip'
        ) {
          const p = evaluatePhygitalPickupConfirmation(battleState, target.code);
          if (p) {
            return triggerArPreviewEffect(
              p.cardId,
              p.cardCode,
              target.kind === 'phygital_map' ? target.worldX : undefined,
              target.kind === 'phygital_map' ? target.worldZ : undefined
            );
          }
        } else if (target.kind === 'digital_mythic') {
          return triggerArPreviewEffect(target.mythicId);
        } else {
          const cid = battleState.hand[target.handIdx];
          if (cid) {
            return triggerArPreviewEffect(cid, battleState.handCardCodes[target.handIdx] ?? undefined);
          }
        }
      }
      if (battleState.activeScanPickup) {
        return triggerArPreviewEffect(
          battleState.activeScanPickup.cardId,
          battleState.activeScanPickup.code
        );
      }
      return false;
    };

    type StagedDropEvaluation =
      | { valid: true; kind: 'slot'; dzHit: { sectionIndex: number; slotIndex: number }; label: string }
      | { valid: true; kind: 'ally'; allyUid: string; label: string }
      | { valid: true; kind: 'board'; worldX: number; worldZ: number; label: string }
      | { valid: false; kind: 'none'; label: string };

    const evaluateDropTargetAtClientPos = (
      clientX: number,
      clientY: number
    ): StagedDropEvaluation => {
      const staged = battleState.activeScanPickup;
      if (
        !staged ||
        isInspecting ||
        battleState.phase !== 'player_prep' ||
        battleState.pendingBuffChoices !== null
      ) {
        hoveredDropZoneSlot = null;
        laneHoverMesh.visible = false;
        return { valid: false, kind: 'none', label: 'Available during Prep only' };
      }

      const dzHit = raycastDropZoneSlot(clientX, clientY);
      if (dzHit) {
        hoveredDropZoneSlot = dzHit;
        laneHoverMesh.visible = false;
        return {
          valid: true,
          kind: 'slot',
          dzHit,
          label: 'Release to Place in 3D Slot',
        };
      }
      hoveredDropZoneSlot = null;

      if (staged.category === 'tool' || staged.category === 'food') {
        laneHoverMesh.visible = false;
        const allyTarget = findAllyTargetNearPointer(clientX, clientY);
        if (allyTarget) {
          return {
            valid: true,
            kind: 'ally',
            allyUid: allyTarget.uid,
            label: `Release to Equip ${getBattleCardDisplayName(allyTarget.unitId)}`,
          };
        }
        return {
          valid: false,
          kind: 'none',
          label: 'Move over Allied Unit or White Slot',
        };
      }

      const pt = raycastGround(clientX, clientY);
      const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
      if (lane && pt) {
        laneHoverMesh.visible = true;
        laneHoverMesh.position.set(
          THREE.MathUtils.clamp(pt.x, PLAYER_DEPLOYMENT_ZONE.minX + 2, PLAYER_DEPLOYMENT_ZONE.maxX - 1.5),
          DEPLOYMENT_GROUND_Y + 0.16,
          THREE.MathUtils.clamp(pt.z, PLAYER_DEPLOYMENT_ZONE.minZ + 2, PLAYER_DEPLOYMENT_ZONE.maxZ - 2)
        );
        return {
          valid: true,
          kind: 'board',
          worldX: pt.x,
          worldZ: pt.z,
          label: 'Release to Deploy on West Island',
        };
      }

      laneHoverMesh.visible = false;
      return {
        valid: false,
        kind: 'none',
        label: 'Drag onto West Island or 3D Card Slot',
      };
    };

    const commitStagedPickupAtClientPos = (clientX: number, clientY: number): boolean => {
      const target = evaluateDropTargetAtClientPos(clientX, clientY);
      hoveredDropZoneSlot = null;
      laneHoverMesh.visible = false;

      if (target.kind === 'slot') {
        return performPutPhygitalPickupInSlot(target.dzHit.sectionIndex, target.dzHit.slotIndex);
      }
      if (target.kind === 'ally') {
        return performAttachStagedEquipment(target.allyUid);
      }
      if (target.kind === 'board') {
        return deployStagedPickupRef.current?.(target.worldX, target.worldZ) ?? false;
      }

      setPhygitalNotice({
        message: 'Invalid drop zone — card returned to Staging Area.',
        kind: 'info',
      });
      requestRender();
      return false;
    };

    evaluateStageDragHoverRef.current = (clientX: number, clientY: number) => {
      updateCanvasPointerNdc(clientX, clientY);
      const res = evaluateDropTargetAtClientPos(clientX, clientY);
      requestRender();
      return { valid: res.valid, label: res.label };
    };
    commitStageDragDropRef.current = commitStagedPickupAtClientPos;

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
      manualOverrideQuadRef.current = { quad: copyQuad, detectedIds };
      const cameraMeta = extractCameraCalibrationMeta(
        phygitalVideoRef.current,
        selectedDeviceIdRef.current,
        PHYGITAL_STAGE_WIDTH,
        PHYGITAL_STAGE_HEIGHT
      );
      const lockedData = calibrationManagerRef.current.setManualCalibration(
        copyQuad,
        detectedIds,
        cameraMeta
      );
      applyCalibrationLockRef.current?.(lockedData);
    };

    const clearBridgeArucoZone = () => {
      recalibrateBoardRef.current?.();
    };

    const onExternalScanEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ code?: string }>).detail;
      if (detail?.code) {
        scanPhysicalCodeRef.current?.(detail.code);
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
    if (isPhygitalScene && typeof window !== 'undefined') {
      window.apirPhygitalBridge = {
        scanCard: (code: string) => scanPhysicalCodeRef.current?.(code) ?? false,
        triggerArEffect: (code?: string) => triggerPendingArRef.current?.(code) ?? false,
        confirmPendingDeploy: () => confirmPendingDeployRef.current?.() ?? false,
        cancelPendingDeploy: () => cancelPendingDeployRef.current?.(),
        setArucoZone: setBridgeArucoZone,
        clearArucoZone: clearBridgeArucoZone,
        recalibrate: clearBridgeArucoZone,
        getCalibrationState: () => {
          const cal = calibrationManagerRef.current.getCalibration();
          return {
            status: calibrationManagerRef.current.getStatus(),
            boardConfig: calibrationManagerRef.current.getBoardConfig(),
            calibratedQuadNormalized: cal?.boardQuadNormalized ?? null,
            movementWarningReason:
              calibrationManagerRef.current.getProgress(arucoZoneModeRef.current)
                .movementWarningReason,
          };
        },
        getState: () => {
          const t = pendingDeployTargetRef.current;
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
              isPhygitalScene &&
              battleState.phase === 'player_prep' &&
              battleState.outcome === 'ongoing'
                ? 'ar_prep'
                : 'digital_battle',
            pearls: battleState.pearls,
            handCodes: battleState.phygitalHand.map((slot) => slot?.code ?? null),
            activePickupCode: battleState.activeScanPickup?.code ?? null,
            stagedCodes: battleState.stagedScanPickups.map((p) => p.code),
            trackedVisibleCodes: trackedVisibleCardsRef.current.map((c) => c.code),
            pendingConfirmation,
            arucoLocked: arucoZoneActiveRef.current,
            arucoDetectedIds:
              calibrationManagerRef.current.getCalibration()?.detectedIds
                ? [...calibrationManagerRef.current.getCalibration()!.detectedIds]
                : undefined,
            calibrationStatus: calibrationManagerRef.current.getStatus(),
          };
        },
      };
      window.addEventListener('apir:phygital-scan', onExternalScanEvent);
      window.addEventListener('apir:phygital-aruco', onExternalArucoEvent);
    }

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerId !== null) return;
      if (e.button === 2) {
        if (battleState.activeScanPickup !== null) {
          cancelStagedPickupRef.current?.();
          return;
        }
        if (armedMythicSkillRef.current !== null) {
          setArmedMythicSkill(null);
          armedMythicSkillRef.current = null;
          requestRender();
          return;
        }
        if (selectedHandIndexRef.current !== null || pickedDropSlotRef.current !== null) {
          setSelectedHandIndex(null);
          selectedHandIndexRef.current = null;
          setPickedDropSlot(null);
          laneHoverMesh.visible = false;
          rightClickTilt = 0;
          syncCardRackHand(true);
          requestRender();
          return;
        }
      }
      activePointerId = e.pointerId;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      maxPointerDrag = 0;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      pendingRackCardIndex = null;
      pendingCardBoxClick = false;
      pendingShopCabinetClick = null;
      pendingDragDropSlot = null;
      activeDragDropSlot = null;
      dragBoardLocalPos = null;
      pendingMapDragUnitUid = null;
      draggingMapUnitUid = null;
      draggingMapUnitPos = null;
      hitTargetOnDown = null;

      pointerInsideCanvas = true;
      updateCanvasPointerNdc(e.clientX, e.clientY);
      if (
        e.button === 0 &&
        !isInspecting &&
        battleState.phase === 'player_prep' &&
        battleState.pendingBuffChoices === null
      ) {
        rightClickTilt = Math.max(rightClickTilt, 0.24);
        if (!isPhygitalScene && battleState.activeScanPickup === null) {
          const rackIdx = raycastCardRackCard(e.clientX, e.clientY);
          if (rackIdx !== null && rackIdx < battleState.hand.length) {
            pendingRackCardIndex = rackIdx;
            domEl.style.cursor = 'grabbing';
            domEl.setPointerCapture(e.pointerId);
            return;
          }
          if (raycastCardBox(e.clientX, e.clientY)) {
            pendingCardBoxClick = true;
            domEl.style.cursor = 'pointer';
            domEl.setPointerCapture(e.pointerId);
            return;
          }
          const shopHit = raycastShopCabinet(e.clientX, e.clientY);
          if (shopHit.hitCabinet) {
            pendingShopCabinetClick = { slotIndex: shopHit.slotIndex };
            domEl.style.cursor = 'pointer';
            domEl.setPointerCapture(e.pointerId);
            return;
          }

          if (selectedHandIndexRef.current === null) {
            const dzHit = raycastDropZoneSlot(e.clientX, e.clientY);
            const dzSlot = dzHit
              ? getDropZoneSlot(battleState, dzHit.sectionIndex, dzHit.slotIndex)
              : null;
            if (dzHit && dzSlot && dzSlot.unitId && dzSlot.uid && !dzSlot.deployed) {
              pendingDragDropSlot = {
                sectionIndex: dzHit.sectionIndex,
                slotIndex: dzHit.slotIndex,
              };
              domEl.style.cursor = 'grabbing';
            }
          }
        }
      }

      if (
        pendingDragDropSlot === null &&
        selectedHandIndexRef.current === null &&
        pickedDropSlotRef.current === null
      ) {
        hitTargetOnDown = raycastInspectable(e.clientX, e.clientY);
        if (
          e.button === 0 &&
          !isInspecting &&
          battleState.phase === 'player_prep' &&
          battleState.pendingBuffChoices === null
        ) {
          let hitUnit = hitTargetOnDown?.uid
            ? battleState.units.find(
                (u) => u.uid === hitTargetOnDown!.uid && u.faction === 'allies' && u.hp > 0
              )
            : undefined;
          if (!hitUnit) {
            const ptGround = raycastGround(e.clientX, e.clientY);
            if (ptGround) {
              let bestDistSq = 2.6 * 2.6;
              for (let i = 0; i < battleState.units.length; i++) {
                const u = battleState.units[i];
                if (u.faction !== 'allies' || u.hp <= 0) continue;
                const dSq = (u.x - ptGround.x) * (u.x - ptGround.x) + (u.z - ptGround.z) * (u.z - ptGround.z);
                if (dSq <= bestDistSq) {
                  bestDistSq = dSq;
                  hitUnit = u;
                }
              }
              if (hitUnit) {
                hitTargetOnDown = { target: 'field', uid: hitUnit.uid };
              }
            }
          }
          if (hitUnit) {
            pendingMapDragUnitUid = hitUnit.uid;
            domEl.style.cursor = 'grabbing';
          }
        }
      }
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerInsideCanvas = true;
      updateCanvasPointerNdc(e.clientX, e.clientY);
      const isPrepInteractive =
        !isInspecting &&
        battleState.phase === 'player_prep' &&
        battleState.pendingBuffChoices === null &&
        battleState.outcome === 'ongoing';

      if (activePointerId !== e.pointerId) {
        if (activePointerId === null) {
          if (isPrepInteractive && !isPhygitalScene) {
            const rackIdx = raycastCardRackCard(e.clientX, e.clientY);
            if (hoveredRackCardIndex !== rackIdx) {
              hoveredRackCardIndex = rackIdx;
              syncCardRackHand();
            }
            hoveredCardBox = rackIdx === null && raycastCardBox(e.clientX, e.clientY);
            if (rackIdx === null && !hoveredCardBox) {
              const shopHit = raycastShopCabinet(e.clientX, e.clientY);
              hoveredShopCabinet = shopHit.hitCabinet;
              hoveredShopSlotIndex = shopHit.slotIndex;
            } else {
              hoveredShopCabinet = false;
              hoveredShopSlotIndex = null;
            }
          } else {
            if (hoveredRackCardIndex !== null) {
              hoveredRackCardIndex = null;
              syncCardRackHand();
            }
            hoveredCardBox = false;
            hoveredShopCabinet = false;
            hoveredShopSlotIndex = null;
          }

          if (
            !isInspecting &&
            isPhygitalScene &&
            battleState.activeScanPickup !== null &&
            battleState.phase === 'player_prep' &&
            battleState.pendingBuffChoices === null
          ) {
            const dzHit = raycastDropZoneSlot(e.clientX, e.clientY);
            hoveredDropZoneSlot = dzHit;
            if (dzHit) {
              laneHoverMesh.visible = false;
              domEl.style.cursor = 'pointer';
              return;
            }
            const pickup = battleState.activeScanPickup;
            if (pickup.category === 'tool' || pickup.category === 'food') {
              laneHoverMesh.visible = false;
              const allyTarget = findAllyTargetNearPointer(e.clientX, e.clientY);
              domEl.style.cursor = allyTarget ? 'pointer' : '';
              return;
            }
            const pt = raycastGround(e.clientX, e.clientY);
            const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
            if (lane && pt) {
              laneHoverMesh.visible = true;
              laneHoverMesh.position.set(
                THREE.MathUtils.clamp(pt.x, PLAYER_DEPLOYMENT_ZONE.minX + 2, PLAYER_DEPLOYMENT_ZONE.maxX - 1.5),
                DEPLOYMENT_GROUND_Y + 0.16,
                THREE.MathUtils.clamp(pt.z, PLAYER_DEPLOYMENT_ZONE.minZ + 2, PLAYER_DEPLOYMENT_ZONE.maxZ - 2)
              );
              domEl.style.cursor = 'pointer';
            } else {
              laneHoverMesh.visible = false;
              domEl.style.cursor = '';
            }
            return;
          }

          if (
            !isInspecting &&
            pickedDropSlotRef.current !== null &&
            battleState.phase === 'player_prep' &&
            battleState.pendingBuffChoices === null
          ) {
            const pt = raycastGround(e.clientX, e.clientY);
            const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
            if (lane && pt) {
              laneHoverMesh.visible = true;
              const hx = THREE.MathUtils.clamp(
                pt.x,
                PLAYER_DEPLOYMENT_ZONE.minX + 3.6,
                PLAYER_DEPLOYMENT_ZONE.maxX - 3.6
              );
              const hz = THREE.MathUtils.clamp(
                pt.z,
                PLAYER_DEPLOYMENT_ZONE.minZ + 3.6,
                PLAYER_DEPLOYMENT_ZONE.maxZ - 3.6
              );
              laneHoverMesh.position.set(hx, DEPLOYMENT_GROUND_Y + 0.16, hz);
              pickedHoverBoardLocal = { x: hx, z: hz, overDeployment: true };
              domEl.style.cursor = 'grabbing';
            } else {
              laneHoverMesh.visible = false;
              const ptBoard = raycastGroundRaw(e.clientX, e.clientY);
              if (ptBoard && ptBoard.x >= -114.2 && ptBoard.x <= 120 && Math.abs(ptBoard.z) <= 122) {
                pickedHoverBoardLocal = { x: ptBoard.x, z: ptBoard.z, overDeployment: false };
              } else {
                const ptTray = raycastTrayPlane(e.clientX, e.clientY);
                if (ptTray && ptTray.x >= -198 && ptTray.x <= -88 && Math.abs(ptTray.z) <= 165) {
                  pickedHoverBoardLocal = { x: ptTray.x, z: ptTray.z, overDeployment: false };
                } else {
                  pickedHoverBoardLocal = null;
                }
              }
            }
          }

          const now = performance.now();
          if (now - lastHoverCheck > 45) {
            lastHoverCheck = now;
            if (
              !isInspecting &&
              selectedHandIndexRef.current !== null &&
              battleState.phase === 'player_prep' &&
              battleState.pendingBuffChoices === null
            ) {
              pickedHoverBoardLocal = null;
              const dzHit = raycastDropZoneSlot(e.clientX, e.clientY);
              hoveredDropZoneSlot = dzHit;
              const selCardId = battleState.hand[selectedHandIndexRef.current] ?? null;
              if (dzHit) {
                laneHoverMesh.visible = false;
                domEl.style.cursor = 'pointer';
              } else if (selCardId && !isEquipmentCardId(selCardId)) {
                const pt = raycastGround(e.clientX, e.clientY);
                const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
                if (lane && pt) {
                  laneHoverMesh.visible = true;
                  laneHoverMesh.position.set(
                    THREE.MathUtils.clamp(pt.x, PLAYER_DEPLOYMENT_ZONE.minX + 2, PLAYER_DEPLOYMENT_ZONE.maxX - 1.5),
                    DEPLOYMENT_GROUND_Y + 0.16,
                    THREE.MathUtils.clamp(pt.z, PLAYER_DEPLOYMENT_ZONE.minZ + 2, PLAYER_DEPLOYMENT_ZONE.maxZ - 2)
                  );
                  domEl.style.cursor = 'pointer';
                } else {
                  laneHoverMesh.visible = false;
                  domEl.style.cursor = hoveredRackCardIndex !== null ? 'grab' : '';
                }
              } else {
                laneHoverMesh.visible = false;
                domEl.style.cursor = hoveredRackCardIndex !== null ? 'grab' : '';
              }
            } else if (
              !isInspecting &&
              pickedDropSlotRef.current !== null &&
              battleState.phase === 'player_prep' &&
              battleState.pendingBuffChoices === null
            ) {
              hoveredDropZoneSlot = raycastDropZoneSlot(e.clientX, e.clientY);
              if (!pickedHoverBoardLocal?.overDeployment) {
                domEl.style.cursor = hoveredDropZoneSlot ? 'grabbing' : 'pointer';
              }
            } else {
              laneHoverMesh.visible = false;
              pickedHoverBoardLocal = null;
              if (hoveredRackCardIndex !== null) {
                domEl.style.cursor = 'grab';
                return;
              }
              if (hoveredCardBox) {
                domEl.style.cursor = 'pointer';
                return;
              }
              if (hoveredShopCabinet) {
                domEl.style.cursor = 'pointer';
                return;
              }
              hoveredDropZoneSlot = !isInspecting ? raycastDropZoneSlot(e.clientX, e.clientY) : null;
              const dzSlot = hoveredDropZoneSlot
                ? getDropZoneSlot(
                    battleState,
                    hoveredDropZoneSlot.sectionIndex,
                    hoveredDropZoneSlot.slotIndex
                  )
                : null;
              if (!isInspecting && dzSlot && dzSlot.unitId && dzSlot.uid && !dzSlot.deployed) {
                domEl.style.cursor = 'grab';
                return;
              }

              const hit = raycastInspectable(e.clientX, e.clientY);
              if (!isInspecting) {
                let ent = findBattleUnitEntity(hit?.uid);
                if (!ent && battleState.phase === 'player_prep' && battleState.pendingBuffChoices === null) {
                  const ptGround = raycastGround(e.clientX, e.clientY);
                  if (ptGround) {
                    let bestDistSq = 2.6 * 2.6;
                    for (let i = 0; i < battleState.units.length; i++) {
                      const u = battleState.units[i];
                      if (u.faction !== 'allies' || u.hp <= 0) continue;
                      const dSq = (u.x - ptGround.x) * (u.x - ptGround.x) + (u.z - ptGround.z) * (u.z - ptGround.z);
                      if (dSq <= bestDistSq) {
                        bestDistSq = dSq;
                        ent = u;
                      }
                    }
                  }
                }
                const canGrabAlly =
                  Boolean(ent) &&
                  !ent!.combat.isMiniature &&
                  ent!.faction === 'allies' &&
                  battleState.phase === 'player_prep' &&
                  battleState.pendingBuffChoices === null;
                domEl.style.cursor = canGrabAlly ? 'grab' : ent ? 'pointer' : '';
              }
            }
          }
        }
        return;
      }

      maxPointerDrag = Math.max(
        maxPointerDrag,
        Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY)
      );
      const dxPx = e.clientX - lastPointerX;
      const dyPx = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      if (pendingRackCardIndex !== null) {
        if (maxPointerDrag >= 8) {
          const dragIdx = pendingRackCardIndex;
          pendingRackCardIndex = null;
          if (domEl.hasPointerCapture(e.pointerId)) {
            domEl.releasePointerCapture(e.pointerId);
          }
          activePointerId = null;
          domEl.style.cursor = 'grabbing';
          startCardDragRef.current?.(dragIdx, e.clientX, e.clientY);
        }
        return;
      }

      if (pendingMapDragUnitUid !== null && draggingMapUnitUid === null && maxPointerDrag >= 5) {
        draggingMapUnitUid = pendingMapDragUnitUid;
        const grabbedUnit = battleState.units.find((u) => u.uid === draggingMapUnitUid);
        if (grabbedUnit) {
          draggingMapUnitPos = { x: grabbedUnit.x, z: grabbedUnit.z };
        }
        domEl.style.cursor = 'grabbing';
        rootElRef.current?.setAttribute('data-dragging-map-unit', draggingMapUnitUid);
      }

      if (draggingMapUnitUid !== null) {
        const ptGround = raycastGround(e.clientX, e.clientY);
        if (ptGround) {
          const hx = THREE.MathUtils.clamp(
            ptGround.x,
            PLAYER_DEPLOYMENT_ZONE.minX + 2,
            PLAYER_DEPLOYMENT_ZONE.maxX - 1.5
          );
          const hz = THREE.MathUtils.clamp(
            ptGround.z,
            PLAYER_DEPLOYMENT_ZONE.minZ + 2,
            PLAYER_DEPLOYMENT_ZONE.maxZ - 2
          );
          draggingMapUnitPos = { x: hx, z: hz };
          laneHoverMesh.visible = true;
          laneHoverMesh.position.set(hx, DEPLOYMENT_GROUND_Y + 0.16, hz);
        }
        domEl.style.cursor = 'grabbing';
        requestRender();
        return;
      }

      if (pendingDragDropSlot !== null && maxPointerDrag >= 8) {
        activeDragDropSlot = pendingDragDropSlot;
        setPickedDropSlot(activeDragDropSlot);
      }

      if (activeDragDropSlot !== null) {
        const ptGround = raycastGround(e.clientX, e.clientY);
        const lane = ptGround ? getLaneAtPosition(battleState.lanes, ptGround.x, ptGround.z) : null;
        if (lane && ptGround) {
          const hx = THREE.MathUtils.clamp(
            ptGround.x,
            PLAYER_DEPLOYMENT_ZONE.minX + 3.6,
            PLAYER_DEPLOYMENT_ZONE.maxX - 3.6
          );
          const hz = THREE.MathUtils.clamp(
            ptGround.z,
            PLAYER_DEPLOYMENT_ZONE.minZ + 3.6,
            PLAYER_DEPLOYMENT_ZONE.maxZ - 3.6
          );
          dragBoardLocalPos = { x: hx, z: hz, overDeployment: true };
          laneHoverMesh.visible = true;
          laneHoverMesh.position.set(hx, DEPLOYMENT_GROUND_Y + 0.16, hz);
          domEl.style.cursor = 'grabbing';
        } else {
          const ptBoard = raycastGroundRaw(e.clientX, e.clientY);
          if (ptBoard && ptBoard.x >= -114.2 && ptBoard.x <= 120 && Math.abs(ptBoard.z) <= 122) {
            dragBoardLocalPos = { x: ptBoard.x, z: ptBoard.z, overDeployment: false };
          } else {
            const ptTray = raycastTrayPlane(e.clientX, e.clientY);
            if (ptTray) {
              dragBoardLocalPos = { x: ptTray.x, z: ptTray.z, overDeployment: false };
            }
          }
          laneHoverMesh.visible = false;
          domEl.style.cursor = 'grabbing';
        }
        requestRender();
        return;
      }

      if (isInspecting) {
        targetOrbitYaw -= dxPx * 0.009;
        targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch + dyPx * 0.0065, 0.04, 1.15);
      }
      requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      if (domEl.hasPointerCapture(e.pointerId)) {
        domEl.releasePointerCapture(e.pointerId);
      }
      activePointerId = null;
      updateCanvasPointerNdc(e.clientX, e.clientY);

      if (pendingRackCardIndex !== null) {
        const clickedRackIdx = pendingRackCardIndex;
        pendingRackCardIndex = null;
        domEl.style.cursor = 'pointer';
        selectCardForSlotRef.current?.(clickedRackIdx);
        return;
      }

      if (pendingCardBoxClick) {
        pendingCardBoxClick = false;
        domEl.style.cursor = 'pointer';
        if (maxPointerDrag < 8) {
          performDrawCardFromBox();
        }
        return;
      }

      if (pendingShopCabinetClick !== null) {
        pendingShopCabinetClick = null;
        return;
      }

      if (draggingMapUnitUid !== null) {
        const movedUid = draggingMapUnitUid;
        const dropPos = draggingMapUnitPos;
        pendingMapDragUnitUid = null;
        draggingMapUnitUid = null;
        draggingMapUnitPos = null;
        laneHoverMesh.visible = false;
        domEl.style.cursor = '';
        rootElRef.current?.setAttribute('data-dragging-map-unit', '');
        const ptGround = dropPos ? null : raycastGround(e.clientX, e.clientY);
        const destX = dropPos?.x ?? ptGround?.x;
        const destZ = dropPos?.z ?? ptGround?.z;
        if (destX !== undefined && destZ !== undefined) {
          performRepositionMapUnit(movedUid, destX, destZ);
        } else {
          const origVisual = battleUnitVisuals.get(movedUid);
          const origUnit = battleState.units.find((u) => u.uid === movedUid);
          if (origVisual && origUnit) {
            mapWestBoardCoords(origUnit.x, origUnit.y, origUnit.z, _westBoardTmp);
            origVisual.group.position.copy(_westBoardTmp);
            origVisual.group.scale.setScalar(westCurScale);
          }
          requestRender();
        }
        hitTargetOnDown = null;
        return;
      }
      pendingMapDragUnitUid = null;

      if (activeDragDropSlot !== null) {
        const droppedSlot = activeDragDropSlot;
        pendingDragDropSlot = null;
        activeDragDropSlot = null;
        dragBoardLocalPos = null;
        laneHoverMesh.visible = false;
        domEl.style.cursor = '';

        const pt = raycastGround(e.clientX, e.clientY);
        const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
        if (lane && pt) {
          performDeployDropZoneUnit(
            droppedSlot.sectionIndex,
            droppedSlot.slotIndex,
            lane.laneIndex as LaneIndex,
            pt.x,
            pt.z
          );
        } else {
          setPickedDropSlot(null);
          flashDropZoneHintRef.current('Drop the model inside the West Deployment Zone');
          requestRender();
        }
        hitTargetOnDown = null;
        return;
      }

      const wasClick = e.type === 'pointerup' && maxPointerDrag < 8;
      const clickedPendingDrop = pendingDragDropSlot;
      pendingDragDropSlot = null;

      if (wasClick) {
        if (
          !isInspecting &&
          battleState.playMode === 'phygital' &&
          battleState.activeScanPickup !== null &&
          battleState.phase === 'player_prep' &&
          battleState.pendingBuffChoices === null
        ) {
          const dzHit = raycastDropZoneSlot(e.clientX, e.clientY);
          if (dzHit) {
            performPutPhygitalPickupInSlot(dzHit.sectionIndex, dzHit.slotIndex);
            hitTargetOnDown = null;
            return;
          }
          const pickup = battleState.activeScanPickup;
          if (pickup.category === 'tool' || pickup.category === 'food') {
            const allyTarget = findAllyTargetNearPointer(e.clientX, e.clientY);
            if (allyTarget) {
              performAttachStagedEquipment(allyTarget.uid);
            } else {
              setPhygitalNotice({
                message:
                  'Click an Allied Unit (Board) or open White Food/Tool Slot (Slots) to attach that card.',
                kind: 'info',
              });
            }
          } else {
            const pt = raycastGround(e.clientX, e.clientY);
            const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
            if (lane && pt) {
              deployStagedPickupRef.current?.(pt.x, pt.z);
            } else {
              setPhygitalNotice({
                message:
                  'Click an open 3D Card Slot (Slots) or the West Island Deployment Zone (Board) to deploy.',
                kind: 'info',
              });
            }
          }
          hitTargetOnDown = null;
          return;
        }

        const selIdx = !isInspecting ? selectedHandIndexRef.current : null;
        if (selIdx !== null) {
          const selectedCardId = battleState.hand[selIdx] ?? null;
          const dzHit = !isPhygitalScene ? raycastDropZoneSlot(e.clientX, e.clientY) : null;
          if (dzHit) {
            performPutCardInSlot(selIdx, dzHit.sectionIndex, dzHit.slotIndex);
          } else if (selectedCardId && isEquipmentCardId(selectedCardId)) {
            const allyTarget = findAllyTargetNearPointer(e.clientX, e.clientY);
            if (allyTarget) {
              performAttachEquipmentToUnit(selIdx, allyTarget.uid);
            } else {
              flashDropZoneHintRef.current(
                'Click an Allied Unit on the island or an open White Food/Tool Slot'
              );
            }
          } else {
            const pt = raycastGround(e.clientX, e.clientY);
            const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
            if (lane && pt) {
              laneHoverMesh.visible = false;
              performDirectCardTapDeploy(selIdx, pt.x, pt.z);
            } else {
              flashDropZoneHintRef.current(
                prepCameraViewRef.current === 'deck'
                  ? 'Click an open 3D Card Slot to place your card'
                  : 'Click the West Island Deployment Zone to deploy your card'
              );
            }
          }
          hitTargetOnDown = null;
          return;
        }

        if (
          !isInspecting &&
          battleState.phase === 'player_prep' &&
          battleState.pendingBuffChoices === null
        ) {
          if (clickedPendingDrop) {
            const curPicked = pickedDropSlotRef.current;
            const samePicked =
              curPicked !== null &&
              curPicked.sectionIndex === clickedPendingDrop.sectionIndex &&
              curPicked.slotIndex === clickedPendingDrop.slotIndex;
            playClickSfx(settingsRef.current);
            setPickedDropSlot(samePicked ? null : clickedPendingDrop);
            pickedHoverBoardLocal = null;
            laneHoverMesh.visible = false;
            requestRender();
            hitTargetOnDown = null;
            return;
          }

          if (pickedDropSlotRef.current !== null) {
            const curPicked = pickedDropSlotRef.current;
            const pt = raycastGround(e.clientX, e.clientY);
            const lane = pt ? getLaneAtPosition(battleState.lanes, pt.x, pt.z) : null;
            if (lane && pt) {
              performDeployDropZoneUnit(
                curPicked.sectionIndex,
                curPicked.slotIndex,
                lane.laneIndex as LaneIndex,
                pt.x,
                pt.z
              );
              hitTargetOnDown = null;
              return;
            }
            const dzHit = raycastDropZoneSlot(e.clientX, e.clientY);
            const dzSlot = dzHit
              ? getDropZoneSlot(battleState, dzHit.sectionIndex, dzHit.slotIndex)
              : null;
            if (dzHit && dzSlot && dzSlot.unitId && dzSlot.uid && !dzSlot.deployed) {
              playClickSfx(settingsRef.current);
              setPickedDropSlot({ sectionIndex: dzHit.sectionIndex, slotIndex: dzHit.slotIndex });
            } else {
              setPickedDropSlot(null);
            }
            pickedHoverBoardLocal = null;
            laneHoverMesh.visible = false;
            requestRender();
            hitTargetOnDown = null;
            return;
          }
        }

        const armedSkill = !isInspecting ? armedMythicSkillRef.current : null;
        if (armedSkill && battleState.phase === 'battle' && battleState.outcome === 'ongoing') {
          const caster = battleState.units.find(
            (u) =>
              u.uid === armedSkill.mythicUid &&
              u.faction === 'allies' &&
              u.hp > 0 &&
              isMythicHeroId(u.unitId)
          );
          if (!caster) {
            setArmedMythicSkill(null);
            armedMythicSkillRef.current = null;
            flashDropZoneHintRef.current('Mythical hero is no longer active');
            hitTargetOnDown = null;
            return;
          }

          const findTargetUnit = (targetFaction: UnitFaction): LaneUnitEntity | null => {
            const directHit = hitTargetOnDown ?? raycastInspectable(e.clientX, e.clientY);
            if (directHit) {
              const cand = findBattleUnitEntity(directHit.uid);
              if (
                cand &&
                cand.hp > 0 &&
                cand.faction === targetFaction &&
                !getPlayableUnitMeta(cand.unitId).isMaker &&
                !cand.combat.isSeveredUpperBody
              ) {
                return cand;
              }
            }
            const ptBoard = raycastGroundRaw(e.clientX, e.clientY);
            if (!ptBoard) return null;
            let best: LaneUnitEntity | null = null;
            let bestDistSq = 2.8 * 2.8;
            const lists = [battleState.units, battleState.miniatures];
            for (const list of lists) {
              for (let i = 0; i < list.length; i++) {
                const u = list[i];
                if (
                  u.hp <= 0 ||
                  u.faction !== targetFaction ||
                  getPlayableUnitMeta(u.unitId).isMaker ||
                  u.combat.isSeveredUpperBody
                ) {
                  continue;
                }
                const dSq = (u.x - ptBoard.x) * (u.x - ptBoard.x) + (u.z - ptBoard.z) * (u.z - ptBoard.z);
                if (dSq <= bestDistSq) {
                  bestDistSq = dSq;
                  best = u;
                }
              }
            }
            return best;
          };

          if (armedSkill.step === 'pick_ally') {
            const ally = findTargetUnit('allies');
            if (!ally) {
              flashDropZoneHintRef.current('Click an Allied Unit to target');
            } else if (armedSkill.kind === 'ally_unit') {
              const res = requestMythicSkill(armedSkill.mythicUid, {
                allyTargetUid: ally.uid,
              });
              if (res.ok) {
                emitMythicSkillVfx(res.sparks, res.projectiles);
                playPurchaseSfx(settingsRef.current);
                setArmedMythicSkill(null);
                armedMythicSkillRef.current = null;
                syncBattleHudState(true);
                requestRender();
              } else {
                flashDropZoneHintRef.current(res.reason ?? 'Cannot activate skill');
              }
            } else if (armedSkill.kind === 'ally_then_enemy') {
              if (Math.hypot(ally.x - caster.x, ally.z - caster.z) > 20) {
                flashDropZoneHintRef.current('Ally target must be within 20 vox of Mayari');
              } else {
                const nextStep: ArmedMythicTargetStep = {
                  ...armedSkill,
                  step: 'pick_enemy',
                  allyTargetUid: ally.uid,
                  allyTargetName: getPlayableUnitMeta(ally.unitId).name,
                };
                setArmedMythicSkill(nextStep);
                armedMythicSkillRef.current = nextStep;
                playClickSfx(settingsRef.current);
                requestRender();
              }
            }
          } else if (armedSkill.step === 'pick_enemy') {
            const enemy = findTargetUnit('systema');
            if (!enemy) {
              flashDropZoneHintRef.current('Click an Enemy Unit to target');
            } else {
              const res = requestMythicSkill(
                armedSkill.mythicUid,
                armedSkill.kind === 'ally_then_enemy'
                  ? { allyTargetUid: armedSkill.allyTargetUid, enemyTargetUid: enemy.uid }
                  : { enemyTargetUid: enemy.uid }
              );
              if (res.ok) {
                emitMythicSkillVfx(res.sparks, res.projectiles);
                playPurchaseSfx(settingsRef.current);
                setArmedMythicSkill(null);
                armedMythicSkillRef.current = null;
                syncBattleHudState(true);
                requestRender();
              } else {
                flashDropZoneHintRef.current(res.reason ?? 'Enemy target out of range');
              }
            }
          } else {
            const ptBoard = raycastGroundRaw(e.clientX, e.clientY);
            if (!ptBoard) {
              flashDropZoneHintRef.current('Click a point on the battlefield');
            } else {
              const res = requestMythicSkill(armedSkill.mythicUid, {
                pointX: ptBoard.x,
                pointZ: ptBoard.z,
              });
              if (res.ok) {
                emitMythicSkillVfx(res.sparks, res.projectiles);
                playPurchaseSfx(settingsRef.current);
                setArmedMythicSkill(null);
                armedMythicSkillRef.current = null;
                syncBattleHudState(true);
                requestRender();
              } else {
                flashDropZoneHintRef.current(res.reason ?? 'Target location out of range');
              }
            }
          }
          hitTargetOnDown = null;
          return;
        }

        const hit = hitTargetOnDown ?? raycastInspectable(e.clientX, e.clientY);
        if (hit) {
          const alreadyViewingSame = isInspecting && hit.uid === inspectUnitUid;
          if (!alreadyViewingSame) {
            playClickSfx(settingsRef.current);
            enterInspectMode(hit.target, hit.uid);
            requestRender();
          }
        }
      }
      hitTargetOnDown = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (isInspecting) {
        const inspectedVisual = inspectUnitUid ? battleUnitVisuals.get(inspectUnitUid) : null;
        const minDist = inspectedVisual
          ? Math.max(2.6, inspectedVisual.heightWorldUnits * 0.9)
          : 2.6;
        const maxDist = inspectedVisual
          ? Math.max(16, inspectedVisual.heightWorldUnits * 5.2)
          : 16;
        targetOrbitDistance = THREE.MathUtils.clamp(
          targetOrbitDistance + e.deltaY * 0.012,
          minDist,
          maxDist
        );
        requestRender();
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerEnter = (e: PointerEvent) => {
      pointerInsideCanvas = true;
      updateCanvasPointerNdc(e.clientX, e.clientY);
      requestRender();
    };
    const onPointerLeave = () => {
      pointerInsideCanvas = false;
      requestRender();
    };

    domEl.addEventListener('pointerenter', onPointerEnter);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container) return;
      const isArPrepStage =
        isPhygitalScene &&
        battleState.phase === 'player_prep' &&
        battleState.outcome === 'ongoing';
      viewWidth = container.clientWidth || (isArPrepStage ? PHYGITAL_STAGE_WIDTH : window.innerWidth);
      viewHeight = container.clientHeight || (isArPrepStage ? PHYGITAL_STAGE_HEIGHT : window.innerHeight);
      camera.aspect = viewWidth / viewHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(viewWidth, viewHeight);
      if (!isArPrepStage || isInspecting) {
        [targetCamX, targetCamY, targetCamZ] = clampPlayCameraState(
          targetCamX,
          targetCamY,
          targetCamZ,
          battleState.phase === 'player_prep'
        );
      }
      requestRender();
    };
    window.addEventListener('resize', onResize);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        onResize();
      });
      resizeObserver.observe(container);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isPhygitalScene && !arucoZoneActiveRef.current) {
        return;
      }
      const activeTag = document.activeElement?.tagName;
      const typingInInput =
        activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      const activeDraftChoices = pendingBuffChoicesRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        playClickSfx(settingsRef.current);
        if (pendingDeployTargetRef.current !== null) {
          cancelPendingDeployRef.current?.();
        } else if (battleState.activeScanPickup !== null) {
          cancelStagedPickupRef.current?.();
        } else if (armedMythicSkillRef.current !== null) {
          setArmedMythicSkill(null);
          armedMythicSkillRef.current = null;
          requestRender();
        } else if (pickedDropSlotRef.current !== null) {
          setPickedDropSlot(null);
          laneHoverMesh.visible = false;
          requestRender();
        } else if (selectedHandIndexRef.current !== null) {
          setSelectedHandIndex(null);
          selectedHandIndexRef.current = null;
          laneHoverMesh.visible = false;
          rightClickTilt = 0;
          syncCardRackHand(true);
          requestRender();
        } else if (shopOpenRef.current) {
          setShopOpen(false);
        } else if (isInspecting) {
          exitInspectMode();
        } else if (battlePhaseRef.current === 'player_prep' && prepCameraViewRef.current !== 'board') {
          setPrepCameraViewRef.current?.('board');
        } else if (!activeDraftChoices) {
          handleExitArSessionRef.current();
        }
        return;
      }
      if (typingInInput || shopOpenRef.current) {
        return;
      }
      if (
        !isInspecting &&
        !activeDraftChoices &&
        battlePhaseRef.current === 'player_prep' &&
        (e.code === 'KeyQ' || e.code === 'KeyE')
      ) {
        e.preventDefault();
        const order = westIslandOrderRef.current;
        if (order.length > 0) {
          const delta = e.code === 'KeyE' ? 1 : -1;
          const pos = Math.max(0, order.indexOf(activeWestIslandRef.current));
          const nextIdx = order[(pos + delta + order.length) % order.length];
          playClickSfx(settingsRef.current);
          switchIslandRef.current?.(nextIdx);
        }
        return;
      }
      if (
        !isInspecting &&
        !activeDraftChoices &&
        !isPhygitalScene &&
        battlePhaseRef.current === 'player_prep' &&
        e.key >= '1' &&
        e.key <= '5'
      ) {
        e.preventDefault();
        const slotIdx = Number(e.key) - 1;
        if (prepCameraViewRef.current === 'deck') {
          selectCardForSlotRef.current?.(slotIdx);
        } else {
          performDirectCardTapDeploy(slotIdx);
        }
        return;
      }
      if (e.code === 'Space' && !activeDraftChoices) {
        e.preventDefault();
        setBattlePaused((prev) => !prev);
        return;
      }
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        keysDown.add(e.code);
        lastTime = performance.now();
        requestRender();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const clearHeld = () => {
      keysDown.clear();
      activePointerId = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    const disposeAllSceneResources = () => {
      isMounted = false;
      exitInspectRef.current = null;
      setInspectAngleRef.current = null;
      toggleEyesRef.current = null;
      setInspectAnimRef.current = null;
      finishPlayerPrepRef.current = null;
      resetBattleRef.current = null;
      switchIslandRef.current = null;
      setSquadFormationRef.current = null;
      startCardDragRef.current = null;
      selectCardForSlotRef.current = null;
      setPrepCameraViewRef.current = null;
      deployMythicRef.current = null;
      triggerMythicSkillRef.current = null;
      syncDropZoneTexturesRef.current = null;
      scanPhysicalCodeRef.current = null;
      autoPlacePhysicalCardInSlotRef.current = null;
      cancelStagedPickupRef.current = null;
      deployStagedPickupRef.current = null;
      pendingDeployTargetRef.current = null;
      confirmPendingDeployRef.current = null;
      cancelPendingDeployRef.current = null;
      triggerPendingArRef.current = null;
      clearArPreviewEffect(true);
      wakePhygitalRenderRef.current = null;
      evaluateStageDragHoverRef.current = null;
      commitStageDragDropRef.current = null;
      if (typeof window !== 'undefined' && window.apirPhygitalBridge) {
        delete window.apirPhygitalBridge;
      }
      window.removeEventListener('apir:phygital-scan', onExternalScanEvent);
      window.removeEventListener('apir:phygital-aruco', onExternalArucoEvent);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('pointerenter', onPointerEnter);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointercancel', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContextMenu);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);

      islandMonuments.dispose();
      for (const d of phygitalTableDisposables) {
        d.dispose();
      }
      cardDropZone.dispose();
      cardRack.dispose();
      cardBox.dispose();
      shopCabinet.dispose();
      cardPickFlights.dispose();
      playerHand.dispose();
      playerZoneOverlay.dispose();
      spawnPadRingGeo.dispose();
      spawnPadCoreGeo.dispose();
      for (const spv of spawnPadVisuals) {
        spv.ringMat.dispose();
        spv.coreMat.dispose();
      }
      laneHoverGeo.dispose();
      laneHoverMat.dispose();
      arPreviewRingGeo.dispose();
      arPreviewRingMat.dispose();
      teleportOuterGeo.dispose();
      teleportOuterMat.dispose();
      teleportCoreGeo.dispose();
      teleportCoreMat.dispose();
      teleportRingGeo.dispose();
      teleportRingMat.dispose();
      for (const visual of battleUnitVisuals.values()) {
        visual.dispose();
      }
      battleUnitVisuals.clear();
      for (const visual of dropZoneVisuals.values()) {
        visual.dispose();
      }
      dropZoneVisuals.clear();
      for (const eqVisual of toolFoodDropVisuals.values()) {
        eqVisual.group.parent?.remove(eqVisual.group);
        eqVisual.dispose();
      }
      toolFoodDropVisuals.clear();
      voxelHealthBars.dispose();
      for (const bucket of pooledUnitVisuals.values()) {
        for (let i = 0; i < bucket.length; i++) {
          bucket[i].dispose();
        }
      }
      pooledUnitVisuals.clear();
      totalPooledUnits = 0;
      for (const bVisual of battleBuildingVisuals.values()) {
        bVisual.dispose();
      }
      battleBuildingVisuals.clear();
      vfxPools.dispose();
      for (const b of westIslandBundles) b?.dispose();
      for (const b of eastIslandBundles) b?.dispose();
      bridgeBundle.dispose();
      boxGeo.dispose();
      fullBoxGeo.dispose();
      swayMat.dispose();
      accentMat.dispose();
      warmEmissiveMat.dispose();
      jadeEmissiveMat.dispose();
      systemaRedEmissiveMat.dispose();
      systemaWhiteEmissiveMat.dispose();
      envTexture.dispose();
      renderer.dispose();

      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };

    if (cancelled) {
      disposeAllSceneResources();
      return;
    }

    earlyCleanups.length = 0;
    cleanupMain = disposeAllSceneResources;

    // Initial paint & loading screen completion
    requestRender();
    reportProgress(100, 'Sanctuary Ready', 'Entering tactical preparation');
    await yieldFrame();
    if (!cancelled) {
      setAssetsReady(true);
    }
    })();

    return () => {
      cancelled = true;
      if (cleanupMain) {
        cleanupMain();
      } else {
        runEarlyCleanups();
      }
    };
  }, []);

  const selectedProfile = useMemo(
    () => getUnitTacticalProfile(selectedUnitId, selectedFaction),
    [selectedUnitId, selectedFaction]
  );

  const isArticulatedSelected =
    selectedProfile.kind === 'unit' && selectedProfile.id !== 'mandirigma';

  const supportsSelectedCombat =
    isArticulatedSelected &&
    Boolean(selectedProfile.unitClass) &&
    supportsFullCombatAnimations(selectedProfile.unitClass!, selectedProfile.id as UnitId);

  const stagedDropCount = useMemo(
    () => battleHud.dropZoneSlots.filter((s) => s.uid !== null && !s.deployed).length,
    [battleHud.dropZoneSlots]
  );

  const dropZoneCardsCount = useMemo(
    () => battleHud.dropZoneSlots.filter((s) => s.unitId !== null).length,
    [battleHud.dropZoneSlots]
  );

  const pickedDropUnitName = useMemo(() => {
    if (!pickedDropSlot) return null;
    const found = battleHud.dropZoneSlots.find(
      (s) =>
        s.sectionIndex === pickedDropSlot.sectionIndex &&
        s.slotIndex === pickedDropSlot.slotIndex
    );
    return found?.unitId ? getBattleCardDisplayName(found.unitId) : null;
  }, [pickedDropSlot, battleHud.dropZoneSlots]);

  const phygitalScreenVisible = !isPhygital || arucoZoneActive;
  const isArPrepViewport =
    isPhygital && battleHud.phase === 'player_prep' && battleHud.outcome === 'ongoing';
  const showDigitalHud = !isPhygital || (isPhygital && arucoZoneActive && !isArPrepViewport);

  return (
    <div
      ref={rootElRef}
      data-testid="play-view-root"
      data-play-mode={playMode}
      data-aruco-locked={isPhygital ? (arucoZoneActive ? 'true' : 'false') : 'na'}
      data-phase={battleHud.phase}
      data-prep-view={battleHud.phase === 'player_prep' ? prepCameraView : battleHud.phase}
      data-shop-open={shopOpen ? 'true' : 'false'}
      data-next-spawn-point={battleHud.nextSpawnPointIndex}
      data-drop-zone-occupied={stagedDropCount}
      data-drop-zone-cards={dropZoneCardsCount}
      data-card-box-count={battleHud.cardBoxCount}
      data-player-hand-pose="hidden"
      data-right-hand-visible="false"
      data-right-hand-mode="hidden"
      data-active-formation={battleHud.activeFormation}
      data-dragging-map-unit=""
      data-render-seq="0"
      data-allies-alive={battleHud.alliesAlive}
      data-picked-drop-slot={
        pickedDropSlot ? `${pickedDropSlot.sectionIndex}:${pickedDropSlot.slotIndex}` : ''
      }
      className={`relative w-full h-screen overflow-hidden ${
        isPhygital && (!arucoZoneActive || isArPrepViewport)
          ? 'bg-[#06080C] text-[#382115]'
          : 'bg-[#FDF6E4] text-[#382115]'
      } select-none`}
    >
      {/* Phygital Live Camera Backdrop & ArUco Marker Calibration Overlay */}
      {isPhygital && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-0 pointer-events-none bg-[#06080C] flex items-center justify-center transition-opacity duration-200 ${
            !arucoZoneActive || isArPrepViewport ? 'opacity-100 visible' : 'opacity-0 invisible'
          }`}
        >
          <video
            ref={phygitalVideoRef}
            autoPlay
            muted
            playsInline
            className={`h-full w-full object-contain ${
              !cameraActive || canvasMirror ? 'opacity-0' : 'opacity-100'
            }`}
          />
          {cameraActive && canvasMirror && (
            <canvas
              ref={phygitalMirrorCanvasRef}
              className="absolute inset-0 h-full w-full object-contain"
            />
          )}
          <canvas
            ref={arucoOverlayCanvasRef}
            className="absolute inset-0 h-full w-full pointer-events-none"
          />
        </div>
      )}

      {/* Live 3D Character Meshes anchored directly over detected Card ArUco Markers (IDs 0..29) */}
      {isPhygital && cameraActive && (!arucoZoneActive || isArPrepViewport) && (
        <div
          aria-hidden="true"
          data-testid="aruco-card-mesh-overlay-layer"
          className="fixed inset-0 z-[15] pointer-events-none"
        >
          <ArucoCardMeshOverlay
            videoRef={phygitalVideoRef}
            fit="contain"
            markersRef={detectedCardArucoMarkersRef}
            cardPool={initialPhygitalDeckCards}
            phygitalHand={arucoZoneActive ? battleHud.phygitalHand : undefined}
            stagedScanPickups={arucoZoneActive ? battleHud.stagedScanPickups : undefined}
            activeScanPickup={arucoZoneActive ? battleHud.activeScanPickup : undefined}
            placedSlotCards={
              arucoZoneActive
                ? [
                    ...battleHud.dropZoneSlots,
                    ...battleHud.makerSlots,
                    ...battleHud.toolFoodSlots,
                  ]
                    .filter((s): s is CardDropZoneSlot & { unitId: BattleCardId } => Boolean(s.unitId))
                    .map((s) => ({ code: s.cardCode, cardId: s.unitId }))
                : undefined
            }
            hidePlacedInSlot={isArPrepViewport && arucoZoneActive}
            reducedMotion={settings.reducedMotion}
            qualityPreset={settings.qualityPreset}
          />
        </div>
      )}

      {/* Game Stage Container: Fullscreen Digital Battle Arena in Digital Mode & Phygital Battle, Matrix3D-warped Slot Area inside Calibrated Board during AR Prep */}
      <div
        data-testid="aruco-screen-zone"
        className={`${
          isPhygital && isArPrepViewport
            ? `absolute top-0 left-0 origin-top-left border border-[#E5B85C]/45 overflow-hidden transition-opacity duration-150 ${
                phygitalScreenVisible
                  ? 'opacity-100 visible pointer-events-auto z-10'
                  : 'opacity-0 invisible pointer-events-none z-0'
              }`
            : `relative w-full h-full overflow-hidden transition-opacity duration-150 ${
                phygitalScreenVisible
                  ? 'opacity-100 visible pointer-events-auto z-10'
                  : 'opacity-0 invisible pointer-events-none z-0'
              }`
        }`}
        style={
          isPhygital && isArPrepViewport
            ? {
                width: `${PHYGITAL_STAGE_WIDTH}px`,
                height: `${PHYGITAL_STAGE_HEIGHT}px`,
                transformOrigin: '0 0',
                transform: phygitalStageCssTransform,
              }
            : undefined
        }
      >
        {/* Dedicated isolated WebGL canvas container */}
        <div
          ref={mountRef}
          data-testid="voxel-canvas-mount"
          className="w-full h-full cursor-default"
        />

        {/* Quick sanctuary cloud close/open curtain masking camera transitions into/out of battlefield clash */}
        <BattleCloudTransition ref={cloudTransitionRef} />

        {/* Compact offset micro-label when dragging a hand card with the 3D Player Hand */}
        {draggingHandCard && (
          <div
            aria-hidden="true"
            className="crayon-hud fixed z-40 pointer-events-none translate-x-6 translate-y-6 px-3 py-1 rounded-xl border-2 border-[#A55734] text-left"
            style={{ left: draggingHandCard.x, top: draggingHandCard.y }}
          >
            <p className="font-display text-[11px] font-extrabold text-[#382115] leading-tight">
              {getBattleCardDisplayName(draggingHandCard.unitId)}
            </p>
          </div>
        )}
      </div>

      {webglLost && (
        <div className="crayon-backdrop fixed inset-0 z-40 flex items-center justify-center px-6">
          <div className="crayon-paper max-w-md p-6 rounded-3xl text-center space-y-4">
            <h1 className="font-display text-xl font-extrabold text-[#382115]">
              3D Landscape Context Unavailable
            </h1>
            <p className="text-sm text-[#5C3A28]">
              WebGL rendering was interrupted in this browser context.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="crayon-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              Return to Menu
            </button>
          </div>
        </div>
      )}

      {/* Digital Mode Perimeter HUD & Controls (used in Digital Mode and Fullscreen Phygital Battle) */}
      {showDigitalHud && (
        <>
          <div className="fixed inset-0 pointer-events-none z-10 flex items-start justify-between p-4 sm:p-5 gap-3">
            {/* Upper-Left Corner: Player 5-HP Crafting Icons + Back Button */}
            <div className="flex flex-col items-start gap-2 shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Back to Menu"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    playClickSfx(settings);
                    if (isPhygital) {
                      handleExitArSession();
                    } else {
                      onBack();
                    }
                  }}
                  className="relative pointer-events-auto w-10 h-10 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
                >
                  <img
                    src={UI_ICONS.circularButton}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(32,16,8,0.5)] pointer-events-none"
                  />
                  <ArrowLeft className="relative z-10 w-4 h-4 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
                </button>

                <CraftingHpPips
                  hp={battleHud.playerHp}
                  maxHp={battleHud.playerMaxHp}
                  side="player"
                />
              </div>

              {inspectingCharacter && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    playClickSfx(settings);
                    exitInspectRef.current?.();
                  }}
                  className="relative pointer-events-auto h-9 px-4 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 shrink-0"
                >
                  <img
                    src={UI_ICONS.rectButtonBg}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-fill drop-shadow pointer-events-none"
                  />
                  <span className="relative z-10 text-xs font-extrabold text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
                    Back to Map
                  </span>
                </button>
              )}
            </div>

            <PlayBattleHud
              battleHud={battleHud}
              battlePaused={battlePaused}
              inspectingCharacter={inspectingCharacter}
              shopOpen={shopOpen}
              settings={settings}
              portraitUrls={portraitUrlsRef.current}
              armedMythicSkill={armedMythicSkill}
              onFinishPlayerPrep={() => finishPlayerPrepRef.current?.()}
              onTogglePause={() => setBattlePaused((p) => !p)}
              onResetBattle={() => resetBattleRef.current?.()}
              onSwitchIsland={(idx) => switchIslandRef.current?.(idx)}
              onSetSquadFormation={(formation) => setSquadFormationRef.current?.(formation)}
              onToggleShopView={() => setShopOpen((prev) => !prev)}
              onDeployMythic={(mythicId) => deployMythicRef.current?.(mythicId)}
              onTriggerMythicSkill={(mythic) => triggerMythicSkillRef.current?.(mythic)}
              onCancelMythicSkill={() => setArmedMythicSkill(null)}
            />

            {/* Upper-Right Corner: Enemy 5-HP Crafting Icons + Optional Notice */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <CraftingHpPips
                hp={battleHud.enemyHp}
                maxHp={battleHud.enemyMaxHp}
                side="enemy"
              />

              {multiplayerSession && (
                <p className="text-[11px] font-display font-extrabold text-[#FFFDF5] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
                  vs {multiplayerSession.opponentName}
                  {battleHud.phase === 'ai_prep' ? ' · Waiting' : ''}
                </p>
              )}
              {dropZoneStatusHint && (
                <p className="max-w-[220px] px-2.5 py-1 rounded-lg bg-[#382115]/80 text-[11px] font-semibold leading-snug text-[#FFFDF5] text-right">
                  {dropZoneStatusHint}
                </p>
              )}
            </div>
          </div>

          {!isPhygital &&
            battleHud.phase === 'player_prep' &&
            !battleHud.pendingBuffChoices &&
            battleHud.outcome === 'ongoing' &&
            !inspectingCharacter && (
              <PrepHeadTiltControls
                prepCameraView={prepCameraView}
                settings={settings}
                rightOffsetClass="right-5"
                onChangeView={(view) => setPrepCameraViewRef.current?.(view)}
              />
            )}
        </>
      )}

      {/* Phygital Mode Viewport Overlay — sleek edge HUD during AR Slot Prep */}
      {isArPrepViewport && arucoZoneActive && assetsReady && (
        <div
          data-testid="phygital-gameplay-overlay"
          className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4"
        >
          {/* Top Edge Overlay Row */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Menu"
                onClick={(e) => {
                  e.currentTarget.blur();
                  playClickSfx(settings);
                  handleExitArSession();
                }}
                className="relative pointer-events-auto w-9 h-9 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 shrink-0"
              >
                <img
                  src={UI_ICONS.circularButton}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-contain drop-shadow pointer-events-none"
                />
                <ArrowLeft className="relative z-10 w-4 h-4 text-[#FFFDF5]" />
              </button>

              <CraftingHpPips
                hp={battleHud.playerHp}
                maxHp={battleHud.playerMaxHp}
                side="player"
              />

              {inspectingCharacter && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    playClickSfx(settings);
                    exitInspectRef.current?.();
                  }}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl border-2 border-[#A55734] bg-[#FFF0CC] text-xs font-bold text-[#382115] hover:bg-[#FFE4A8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Map
                </button>
              )}
            </div>

            <PlayBattleHud
              battleHud={battleHud}
              battlePaused={battlePaused}
              inspectingCharacter={inspectingCharacter}
              shopOpen={shopOpen}
              phygitalOverlay
              settings={settings}
              portraitUrls={portraitUrlsRef.current}
              armedMythicSkill={armedMythicSkill}
              onFinishPlayerPrep={() => finishPlayerPrepRef.current?.()}
              onTogglePause={() => setBattlePaused((p) => !p)}
              onResetBattle={() => resetBattleRef.current?.()}
              onSwitchIsland={(idx) => switchIslandRef.current?.(idx)}
              onSetSquadFormation={(formation) => setSquadFormationRef.current?.(formation)}
              onToggleShopView={() => setShopOpen((prev) => !prev)}
              onDeployMythic={(mythicId) => deployMythicRef.current?.(mythicId)}
              onTriggerMythicSkill={(mythic) => triggerMythicSkillRef.current?.(mythic)}
              onCancelMythicSkill={() => setArmedMythicSkill(null)}
            />

            {/* Top-Right Enemy HP + Compact Calibration & Camera Controls */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <CraftingHpPips
                hp={battleHud.enemyHp}
                maxHp={battleHud.enemyMaxHp}
                side="enemy"
              />
              <div className="crayon-hud relative pointer-events-auto flex items-center gap-1.5 rounded-2xl p-1.5 shrink-0">
              <button
                type="button"
                data-testid="phygital-recalibrate-btn"
                title="Recalibrate physical board corners"
                onClick={() => {
                  playClickSfx(settings);
                  recalibrateBoard();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  calibrationStatus === 'recalibration_suggested'
                    ? 'border-[#C98636] bg-[#FFF1D2] text-[#6B3B10]'
                    : 'crayon-btn-secondary'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#8A4524]" />
                <span className="hidden sm:inline">Recalibrate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  setPhygitalMarkersOpen(true);
                }}
                className="crayon-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <img
                  src={UI_ICONS.qr}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
                <span className="hidden sm:inline">Markers</span>
              </button>

              <button
                type="button"
                aria-expanded={phygitalCamMenuOpen}
                onClick={() => {
                  playClickSfx(settings);
                  setPhygitalCamMenuOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  phygitalCamMenuOpen
                    ? 'border-[#A55734] bg-[#F6BA49] text-[#331B0E]'
                    : 'crayon-btn-secondary'
                }`}
              >
                <img
                  src={UI_ICONS.ar}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
                <span className="hidden sm:inline">Camera</span>
              </button>

              <button
                type="button"
                aria-label="Stop camera"
                onClick={() => {
                  playClickSfx(settings);
                  setPhygitalCamMenuOpen(false);
                  stopPhygitalCamera();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 border-[#C74759] bg-[#FFE6EA] text-xs font-bold text-[#7D1D2B] hover:bg-[#FFD4DB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CameraOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Stop</span>
              </button>

              {phygitalCamMenuOpen && (
                <div className="crayon-paper absolute right-0 top-full mt-2 w-64 rounded-2xl p-3 space-y-2.5 z-30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#382115]">Camera</span>
                    {videoDimsLabel && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[#6B4736]">
                        {videoDimsLabel}
                      </span>
                    )}
                  </div>

                  {cameraDevices.length > 0 && (
                    <select
                      aria-label="Camera device"
                      value={selectedDeviceId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedDeviceId(nextId);
                        if (cameraActive) {
                          void startPhygitalCamera(nextId);
                        }
                      }}
                      className="crayon-input w-full rounded-lg px-2 py-1.5 text-xs font-medium focus:outline-none"
                    >
                      {!selectedDeviceId && <option value="">Default</option>}
                      {cameraDevices.map((dev, idx) => (
                        <option key={dev.deviceId || idx} value={dev.deviceId}>
                          {dev.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="inline-flex items-center rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF5] p-0.5">
                      {(
                        [
                          { id: 'native', label: 'Native' },
                          { id: 'vga', label: '640×480' },
                          { id: 'hd', label: '720p' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playClickSfx(settings);
                            setResolutionPreset(opt.id);
                            if (cameraActive) {
                              void startPhygitalCamera(selectedDeviceId, opt.id);
                            }
                          }}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            resolutionPreset === opt.id
                              ? 'bg-[#F6BA49] text-[#331B0E]'
                              : 'text-[#5C3A28] hover:text-[#382115]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playClickSfx(settings);
                        setCanvasMirror((v) => !v);
                      }}
                      className={`px-2 py-1 rounded-xl border-2 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        canvasMirror
                          ? 'border-[#3C8E67] bg-[#DFF6EA] text-[#154830]'
                          : 'border-[#D4B68C] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115]'
                      }`}
                    >
                      {canvasMirror ? 'Canvas On' : 'Canvas Fix'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#6B4736]">ArUco</span>
                    <div className="inline-flex items-center rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF5] p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSfx(settings);
                          setArucoZoneMode('four_corner');
                        }}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                          arucoZoneMode === 'four_corner'
                            ? 'bg-[#F6BA49] text-[#331B0E]'
                            : 'text-[#5C3A28] hover:text-[#382115]'
                        }`}
                      >
                        4-Corner
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSfx(settings);
                          setArucoZoneMode('single_marker');
                        }}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                          arucoZoneMode === 'single_marker'
                            ? 'bg-[#F6BA49] text-[#331B0E]'
                            : 'text-[#5C3A28] hover:text-[#382115]'
                        }`}
                      >
                        Single
                      </button>
                    </div>
                  </div>
                </div>
              )}
              </div>
            </div>
          </div>

          {/* Bottom Edge Overlay Dock */}
          <div className="flex flex-col items-center gap-2">
            {movementWarning && (
              <div
                role="status"
                data-testid="phygital-movement-warning"
                className="crayon-hud pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-xl border-2 border-[#C98636] bg-[#FFF1D2]/96 px-3.5 py-1.5 text-xs font-semibold text-[#6B3B10]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#B36A1B]" />
                <span>{movementWarning}</span>
                <button
                  type="button"
                  data-testid="phygital-warning-recalibrate-btn"
                  onClick={() => {
                    playClickSfx(settings);
                    recalibrateBoard();
                  }}
                  className="crayon-btn-primary px-2.5 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  Recalibrate
                </button>
                <button
                  type="button"
                  aria-label="Dismiss movement warning"
                  onClick={() => {
                    calibrationManagerRef.current.dismissMovementWarning();
                    setCalibrationStatus('calibrated');
                    setMovementWarning(null);
                  }}
                  className="p-0.5 rounded text-[#6B3B10] hover:text-[#382115] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {cameraActive && greenSignalDetected && (
              <div
                role="status"
                className="crayon-hud pointer-events-auto flex items-center gap-2 rounded-xl border-2 border-[#C98636] bg-[#FFF1D2]/96 px-3 py-1.5 text-xs font-semibold text-[#6B3B10]"
              >
                <span>Green frame</span>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setResolutionPreset('vga');
                    void startPhygitalCamera(selectedDeviceId, 'vga');
                  }}
                  className="px-2 py-0.5 rounded-lg border-2 border-[#C98636] bg-[#FFFDF5] text-[11px] font-bold text-[#6B3B10] cursor-pointer whitespace-nowrap"
                >
                  640×480
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    if (!canvasMirror) setCanvasMirror(true);
                  }}
                  className="px-2 py-0.5 rounded-lg border-2 border-[#3C8E67] bg-[#DFF6EA] text-[11px] font-bold text-[#154830] cursor-pointer whitespace-nowrap"
                >
                  Canvas Fix
                </button>
              </div>
            )}

            {phygitalNotice && (
              <div
                role="status"
                data-testid="phygital-scan-status"
                className={`pointer-events-auto flex items-center gap-2 rounded-xl border-2 px-3.5 py-1.5 text-xs font-semibold shadow-lg ${
                  phygitalNotice.kind === 'error'
                    ? 'border-[#C74759] bg-[#FFE6EA]/96 text-[#7D1D2B]'
                    : phygitalNotice.kind === 'success'
                      ? 'border-[#4EA87E] bg-[#DFF6EA]/96 text-[#164A32]'
                      : 'crayon-hud text-[#382115]'
                }`}
              >
                <span>{phygitalNotice.message}</span>
                <button
                  type="button"
                  aria-label="Dismiss scan notice"
                  onClick={() => setPhygitalNotice(null)}
                  className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {!battleHud.pendingBuffChoices && !inspectingCharacter && (
              <PhygitalPrepBottomBar
                battleHud={battleHud}
                prepCameraView={prepCameraView}
                settings={settings}
                hideTiltControls
                onSwitchIsland={(idx) => switchIslandRef.current?.(idx)}
                onSetSquadFormation={(formation) => setSquadFormationRef.current?.(formation)}
                onChangePrepView={(view) => setPrepCameraViewRef.current?.(view)}
              />
            )}
          </div>
        </div>
      )}

      {/* Phygital Digital Card Staging Area (bottom-right workspace during AR Prep) */}
      {isArPrepViewport &&
        arucoZoneActive &&
        assetsReady &&
        !battleHud.pendingBuffChoices &&
        !inspectingCharacter && (
          <div className="fixed right-4 bottom-24 z-20 pointer-events-none">
            <PhygitalCardStagingDock
              pickups={battleHud.stagedScanPickups}
              phygitalHand={battleHud.phygitalHand}
              phygitalDrawCount={battleHud.phygitalDrawCount}
              currentPesos={battleHud.pearls}
              getEffectiveCost={(cardId) =>
                getEffectiveUnitCost(
                  { buffModifiers: { costMultiplier: battleHud.costMultiplier } },
                  cardId
                )
              }
              portraitUrls={portraitUrlsRef.current}
              trackedVisibleCodes={trackedVisibleCodes}
              slotState={slotScanState}
              slotStatusMessage={slotStatusMessage}
              selectedCardCode={battleHud.activeScanPickup?.code ?? null}
              grabbedCardCode={mouseGrabbingCardCode}
              settings={settings}
              onStartMouseDrag={(code, startEvent) => {
                startEvent.preventDefault();
                const startX = startEvent.clientX;
                const startY = startEvent.clientY;
                let dragActive = false;

                const onMove = (ev: PointerEvent) => {
                  const movedPx = Math.hypot(ev.clientX - startX, ev.clientY - startY);
                  if (!dragActive && movedPx < 6) {
                    return;
                  }
                  if (!dragActive) {
                    dragActive = true;
                    selectStagedPickupRef.current?.(code);
                    setMouseGrabbingCardCode(code);
                  }
                  latestDragPosRef.current = { x: ev.clientX, y: ev.clientY };
                  if (floatingDragCardElRef.current) {
                    floatingDragCardElRef.current.style.transform = `translate3d(${ev.clientX}px, ${ev.clientY}px, 0)`;
                  }
                  const res = evaluateStageDragHoverRef.current?.(ev.clientX, ev.clientY);
                  setDragTargetUi((prev) =>
                    prev.dropTargetLabel === (res?.label ?? null) &&
                    prev.dropTargetValid === (res?.valid ?? false)
                      ? prev
                      : {
                          dropTargetLabel: res?.label ?? null,
                          dropTargetValid: res?.valid ?? false,
                        }
                  );
                };

                const onUp = (ev: PointerEvent) => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                  window.removeEventListener('pointercancel', onUp);
                  if (!dragActive) {
                    playClickSfx(settings);
                    selectStagedPickupRef.current?.(code);
                    triggerPendingArRef.current?.(code);
                    return;
                  }
                  setMouseGrabbingCardCode(null);
                  setDragTargetUi({
                    dropTargetLabel: null,
                    dropTargetValid: false,
                  });
                  commitStageDragDropRef.current?.(ev.clientX, ev.clientY);
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
              }}
              onQuickDeploy={(code) => deployStagedPickupRef.current?.(undefined, undefined, code)}
              onTriggerArEffect={(code) => triggerPendingArRef.current?.(code)}
              onCancelPickup={(code) => cancelStagedPickupRef.current?.(code)}
            />
          </div>
        )}

      {/* Floating Digital Card dragged smoothly by mouse */}
      {isArPrepViewport &&
        arucoZoneActive &&
        assetsReady &&
        mouseGrabbingCardCode !== null &&
        (() => {
          const draggedPickup =
            battleHud.stagedScanPickups.find((p) => p.code === mouseGrabbingCardCode) ??
            battleHud.activeScanPickup;
          if (!draggedPickup) return null;
          return (
            <PhygitalFloatingDragCard
              pickup={draggedPickup}
              effectiveCost={getEffectiveUnitCost(
                { buffModifiers: { costMultiplier: battleHud.costMultiplier } },
                draggedPickup.cardId
              )}
              portraitUrl={portraitUrlsRef.current[draggedPickup.cardId]}
              dropTargetLabel={dragTargetUi.dropTargetLabel}
              dropTargetValid={dragTargetUi.dropTargetValid}
              dragElRef={floatingDragCardElRef}
              initialPos={latestDragPosRef.current}
            />
          );
        })()}

      {/* Peso Cost Confirmation & AR Effect Preview Modal */}
      {phygitalScreenVisible &&
        pendingDeployUi &&
        battleHud.phase === 'player_prep' &&
        !battleHud.pendingBuffChoices &&
        battleHud.outcome === 'ongoing' &&
        !inspectingCharacter && (
          <DeployConfirmModal
            cardId={pendingDeployUi.cardId}
            cardCode={pendingDeployUi.cardCode}
            targetLabel={pendingDeployUi.targetLabel}
            pesoCost={pendingDeployUi.cost}
            currentPesos={Math.floor(battleHud.pearls)}
            affordable={battleHud.pearls >= pendingDeployUi.cost}
            canConfirmDeploy={
              pendingDeployUi.canConfirmDeploy && battleHud.pearls >= pendingDeployUi.cost
            }
            blockerText={pendingDeployUi.blockerText}
            portraitUrl={portraitUrlsRef.current[pendingDeployUi.cardId]}
            isPhygital={isPhygital}
            arPreviewActive={arPreviewActive}
            settings={settings}
            onTriggerArEffect={() => triggerPendingArRef.current?.(pendingDeployUi.cardCode)}
            onConfirm={() => confirmPendingDeployRef.current?.()}
            onCancel={() => cancelPendingDeployRef.current?.()}
          />
        )}

      {/* Shared Viewport Modals & Inspect Controls */}
      {phygitalScreenVisible && battleHud.outcome !== 'ongoing' && (
        <MatchOutcomeModal
          outcome={battleHud.outcome}
          round={battleHud.round}
          builtCount={battleHud.builtCount}
          settings={settings}
          onPlayAgain={() => resetBattleRef.current?.()}
          onMenu={handleExitArSession}
        />
      )}

      {phygitalScreenVisible && inspectingCharacter && (
        <UnitInspectControlsBar
          inspectedName={inspectedName}
          inspectedEquippedLabel={inspectedEquippedLabel}
          isArticulatedSelected={isArticulatedSelected}
          supportsSelectedCombat={supportsSelectedCombat}
          inspectAnimState={inspectAnimState}
          eyesClosed={eyesClosed}
          settings={settings}
          onSetAngle={(preset) => setInspectAngleRef.current?.(preset)}
          onSetAnim={(anim) => setInspectAnimRef.current?.(anim)}
          onToggleEyes={() => toggleEyesRef.current?.()}
        />
      )}

      <PlayLoadingScreen
        visible={!assetsReady && phygitalScreenVisible}
        progress={loadProgress}
        stageLabel={loadStage}
        detailLabel={loadDetail}
        onBack={handleExitArSession}
      />

      {/* Pre-gameplay Camera & One-Time ArUco Board Calibration Gate */}
      {isPhygital && !arucoZoneActive && (
        <PhygitalArGate
          settings={settings}
          cameraActive={cameraActive}
          cameraBusy={cameraBusy}
          cameraError={cameraError}
          cameraDevices={cameraDevices}
          selectedDeviceId={selectedDeviceId}
          resolutionPreset={resolutionPreset}
          canvasMirror={canvasMirror}
          greenSignalDetected={greenSignalDetected}
          videoDimsLabel={videoDimsLabel}
          arucoZoneMode={arucoZoneMode}
          detectedMarkerIds={arucoDetectedIds}
          hadLockedOnce={arucoHadLockedOnce}
          calibrationProgress={calibrationProgress}
          boardConfig={boardConfig}
          onUpdateBoardConfig={handleUpdateBoardConfig}
          onStartCamera={(devId, preset) => void startPhygitalCamera(devId, preset)}
          onStopCamera={stopPhygitalCamera}
          onSelectDevice={setSelectedDeviceId}
          onChangePreset={setResolutionPreset}
          onToggleCanvasMirror={() => setCanvasMirror((v) => !v)}
          onChangeArucoMode={handleChangeArucoMode}
          onBack={handleExitArSession}
        />
      )}

      <ArucoMarkersDialog
        open={isPhygital && arucoZoneActive && phygitalMarkersOpen}
        settings={settings}
        onClose={() => setPhygitalMarkersOpen(false)}
      />

      {/* Optional Screen-Corner ArUco Sticker Overlay when explicitly enabled in Settings */}
      {assetsReady && phygitalScreenVisible && settings.showCornerMarkers && (
        <div
          aria-hidden="true"
          data-testid="play-screen-corner-aruco"
          className="fixed inset-0 z-30 pointer-events-none"
        >
          <div className="absolute top-2 left-2 w-14 h-14 sm:w-16 sm:h-16 p-1 bg-white rounded-xs shadow-lg">
            <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[0]} className="w-full h-full block" />
          </div>
          <div className="absolute bottom-2 left-2 w-14 h-14 sm:w-16 sm:h-16 p-1 bg-white rounded-xs shadow-lg">
            <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[1]} className="w-full h-full block" />
          </div>
          <div className="absolute bottom-2 right-2 w-14 h-14 sm:w-16 sm:h-16 p-1 bg-white rounded-xs shadow-lg">
            <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[2]} className="w-full h-full block" />
          </div>
          <div className="absolute top-2 right-2 w-14 h-14 sm:w-16 sm:h-16 p-1 bg-white rounded-xs shadow-lg">
            <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[3]} className="w-full h-full block" />
          </div>
        </div>
      )}
    </div>
  );
};
