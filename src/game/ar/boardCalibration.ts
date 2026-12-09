import {
  applyHomography,
  computePlanarHomography,
  isValidConvexQuad,
  type ArucoDetectionMode,
  type ArucoFrameScanResult,
  type DetectedArucoMarker,
  type Point2D,
} from '../arucoDetector';
import { getMarkerCornersInBoardNorm } from './boardCoordinates';
import { hasCameraMetaShifted } from './cameraSystem';
import {
  PHYSICAL_CAMERA_HEIGHT_CM,
  PHYSICAL_CARD_HEIGHT_INCHES,
  PHYSICAL_CARD_WIDTH_INCHES,
  type BoardCalibrationData,
  type BoardCalibrationStatus,
  type CalibratedMarkerSnapshot,
  type CalibrationProgress,
  type CalibrationSourceMode,
  type CameraCalibrationMeta,
  type MovementCheckResult,
  type PhysicalBoardConfig,
} from './types';

export const DEFAULT_PHYSICAL_BOARD_CONFIG: PhysicalBoardConfig = {
  widthInches: 12,
  heightInches: 7,
  markerSizeCm: 5,
  cameraHeightCm: PHYSICAL_CAMERA_HEIGHT_CM,
  cardWidthInches: PHYSICAL_CARD_WIDTH_INCHES,
  cardHeightInches: PHYSICAL_CARD_HEIGHT_INCHES,
  markerInsetInches: {
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  cornerMarkerIds: {
    topLeft: 0,
    bottomLeft: 1,
    bottomRight: 2,
    topRight: 3,
  },
};

export const AR_CALIBRATION_SESSION_KEY = 'apir_ar_board_calibration_v1';

const ALL_CORNER_IDS: readonly (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];
const DEFAULT_REQUIRED_STABLE_FRAMES_4CORNER = 3;
const DEFAULT_REQUIRED_STABLE_FRAMES_SINGLE = 2;
const CALIBRATION_JITTER_TOLERANCE_NORM = 0.032;
const MOVEMENT_DELTA_THRESHOLD_NORM = 0.055;
const MOVEMENT_REQUIRED_CONSECUTIVE_SAMPLES = 3;

function clonePoint(p: Point2D): Point2D {
  return { x: p.x, y: p.y };
}

function cloneQuad(
  quad: readonly [Point2D, Point2D, Point2D, Point2D]
): [Point2D, Point2D, Point2D, Point2D] {
  return [
    clonePoint(quad[0]),
    clonePoint(quad[1]),
    clonePoint(quad[2]),
    clonePoint(quad[3]),
  ];
}

function quadMaxCornerDrift(
  a: readonly [Point2D, Point2D, Point2D, Point2D],
  b: readonly [Point2D, Point2D, Point2D, Point2D]
): number {
  let maxDist = 0;
  for (let i = 0; i < 4; i++) {
    const d = Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
    if (d > maxDist) maxDist = d;
  }
  return maxDist;
}

function averageNormalizedQuads(
  quads: readonly (readonly [Point2D, Point2D, Point2D, Point2D])[]
): [Point2D, Point2D, Point2D, Point2D] {
  const count = Math.max(1, quads.length);
  const out: [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  for (const q of quads) {
    for (let i = 0; i < 4; i++) {
      out[i].x += q[i].x / count;
      out[i].y += q[i].y / count;
    }
  }
  return out;
}

/**
 * Validates that a candidate 4-point quad forms a plausible perspective projection
 * of the rectangular physical board rather than a twisted/collapsed false detection.
 */
export function validateCalibratedQuadGeometry(
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  config: PhysicalBoardConfig = DEFAULT_PHYSICAL_BOARD_CONFIG
): { valid: boolean; qualityScore: number; errorMessage: string | null } {
  if (!isValidConvexQuad(quad)) {
    return {
      valid: false,
      qualityScore: 0,
      errorMessage: 'Marker geometry is skewed or overlapping. Flatten the camera angle over all 4 corners.',
    };
  }

  const topLen = Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y);
  const bottomLen = Math.hypot(quad[2].x - quad[3].x, quad[2].y - quad[3].y);
  const leftLen = Math.hypot(quad[3].x - quad[0].x, quad[3].y - quad[0].y);
  const rightLen = Math.hypot(quad[2].x - quad[1].x, quad[2].y - quad[1].y);

  const minEdge = Math.min(topLen, bottomLen, leftLen, rightLen);
  if (minEdge < 0.08) {
    return {
      valid: false,
      qualityScore: 0,
      errorMessage: 'Board markers appear too small in frame. Move camera closer to the physical board.',
    };
  }

  // Opposite edges should not collapse disproportionately
  const horizSymmetry = Math.min(topLen, bottomLen) / Math.max(topLen, bottomLen);
  const vertSymmetry = Math.min(leftLen, rightLen) / Math.max(leftLen, rightLen);
  if (horizSymmetry < 0.35 || vertSymmetry < 0.35) {
    return {
      valid: false,
      qualityScore: 0,
      errorMessage: 'Extreme camera tilt detected. Position the overhead camera more evenly above the board.',
    };
  }

  // Soft sanity check against expected board proportions (12" x 7" -> ~1.71, or rotated)
  const avgW = (topLen + bottomLen) * 0.5;
  const avgH = (leftLen + rightLen) * 0.5;
  const measuredAspect = avgW / Math.max(1e-5, avgH);
  const expectedAspect = config.widthInches / Math.max(1e-5, config.heightInches);
  const aspectConsistency = Math.min(measuredAspect, expectedAspect) / Math.max(measuredAspect, expectedAspect);
  const qualityScore = Math.max(
    0.1,
    Math.min(1, horizSymmetry * 0.35 + vertSymmetry * 0.35 + Math.min(1, aspectConsistency + 0.15) * 0.3)
  );

  return {
    valid: true,
    qualityScore,
    errorMessage: null,
  };
}

/**
 * Derives the full outer physical board quad from the calibrated marker quad,
 * applying any configured physical marker edge insets.
 */
export function expandMarkerQuadToBoardQuad(
  markerQuad: readonly [Point2D, Point2D, Point2D, Point2D],
  config: PhysicalBoardConfig
): [Point2D, Point2D, Point2D, Point2D] {
  const { left, right, top, bottom } = config.markerInsetInches;
  if (left <= 0 && right <= 0 && top <= 0 && bottom <= 0) {
    return cloneQuad(markerQuad);
  }
  const markerBoardNorm = getMarkerCornersInBoardNorm(config);
  const h = computePlanarHomography(markerBoardNorm, markerQuad);
  if (!h) return cloneQuad(markerQuad);

  const tl = applyHomography(h, { x: 0, y: 0 });
  const tr = applyHomography(h, { x: 1, y: 0 });
  const br = applyHomography(h, { x: 1, y: 1 });
  const bl = applyHomography(h, { x: 0, y: 1 });
  if (!tl || !tr || !br || !bl) return cloneQuad(markerQuad);
  return [tl, tr, br, bl];
}

function toMarkerSnapshots(markers: readonly DetectedArucoMarker[]): CalibratedMarkerSnapshot[] {
  return markers.map((m) => ({
    markerId: m.markerId,
    center: clonePoint(m.center),
    corners: cloneQuad(m.corners),
    confidence: m.confidence,
  }));
}

export function saveCalibrationToSession(
  calibration: BoardCalibrationData,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined' ? window.sessionStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(AR_CALIBRATION_SESSION_KEY, JSON.stringify(calibration));
  } catch {
    // Ignore storage quota/private-mode errors
  }
}

export function loadCalibrationFromSession(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.sessionStorage : undefined
): BoardCalibrationData | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AR_CALIBRATION_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BoardCalibrationData>;
    if (
      parsed.version !== 1 ||
      !Array.isArray(parsed.boardQuadNormalized) ||
      parsed.boardQuadNormalized.length !== 4 ||
      !Array.isArray(parsed.markerQuadNormalized) ||
      parsed.markerQuadNormalized.length !== 4 ||
      !parsed.boardConfig ||
      !parsed.cameraMeta
    ) {
      return null;
    }
    return parsed as BoardCalibrationData;
  } catch {
    return null;
  }
}

export function clearCalibrationSession(
  storage: Pick<Storage, 'removeItem'> | undefined = typeof window !== 'undefined' ? window.sessionStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(AR_CALIBRATION_SESSION_KEY);
  } catch {
    // Ignore
  }
}

function formatMarkerIdShort(id: 0 | 1 | 2 | 3): string {
  switch (id) {
    case 0:
      return 'LU·0';
    case 1:
      return 'LD·1';
    case 2:
      return 'RD·2';
    case 3:
      return 'RU·3';
  }
}

export interface CalibrationManagerOptions {
  boardConfig?: PhysicalBoardConfig;
  requiredStableFrames4Corner?: number;
  requiredStableFramesSingle?: number;
  persistSession?: boolean;
}

/**
 * Manages the one-time ArUco board calibration lifecycle and post-calibration
 * persistence + movement monitoring.
 *
 * Key invariant: Once `status` reaches `'calibrated'`, marker occlusion (0..3 missing markers)
 * NEVER resets, hides, or recalculates the saved calibration.
 */
export class CalibrationSessionManager {
  private boardConfig: PhysicalBoardConfig;
  private readonly requiredFrames4Corner: number;
  private readonly requiredFramesSingle: number;
  private readonly persistSession: boolean;

  private status: BoardCalibrationStatus = 'uncalibrated';
  private calibration: BoardCalibrationData | null = null;
  private sampleQuads: [Point2D, Point2D, Point2D, Point2D][] = [];
  private latestMarkers: readonly DetectedArucoMarker[] = [];
  private lastScanError: string | null = null;
  private movementWarningReason: string | null = null;
  private movementShiftStreak = 0;

  constructor(options: CalibrationManagerOptions = {}) {
    this.boardConfig = options.boardConfig ?? DEFAULT_PHYSICAL_BOARD_CONFIG;
    this.requiredFrames4Corner = Math.max(
      1,
      options.requiredStableFrames4Corner ?? DEFAULT_REQUIRED_STABLE_FRAMES_4CORNER
    );
    this.requiredFramesSingle = Math.max(
      1,
      options.requiredStableFramesSingle ?? DEFAULT_REQUIRED_STABLE_FRAMES_SINGLE
    );
    this.persistSession = options.persistSession ?? true;
  }

  getStatus(): BoardCalibrationStatus {
    return this.status;
  }

  getCalibration(): BoardCalibrationData | null {
    return this.calibration;
  }

  getBoardConfig(): PhysicalBoardConfig {
    return this.boardConfig;
  }

  setBoardConfig(next: PhysicalBoardConfig): void {
    this.boardConfig = next;
  }

  isCalibrated(): boolean {
    return this.status === 'calibrated' || this.status === 'recalibration_suggested';
  }

  restoreFromSession(currentMeta?: CameraCalibrationMeta): BoardCalibrationData | null {
    const saved = loadCalibrationFromSession();
    if (!saved) return null;
    if (currentMeta) {
      const shift = hasCameraMetaShifted(saved.cameraMeta, currentMeta);
      if (shift.shifted) {
        clearCalibrationSession();
        return null;
      }
    }
    this.calibration = saved;
    this.boardConfig = saved.boardConfig;
    this.status = 'calibrated';
    this.movementWarningReason = null;
    this.movementShiftStreak = 0;
    return saved;
  }

  /**
   * Feeds a live ArUco frame scan during initial calibration.
   * Once calibrated, this is a no-op so incomplete marker detections can never
   * corrupt or overwrite the locked calibration.
   */
  pushCalibrationScan(
    scan: ArucoFrameScanResult,
    cameraMeta: CameraCalibrationMeta,
    mode: ArucoDetectionMode,
    nowMs: number
  ): { lockedNow: boolean; calibration: BoardCalibrationData | null; progress: CalibrationProgress } {
    if (this.isCalibrated()) {
      return {
        lockedNow: false,
        calibration: this.calibration,
        progress: this.getProgress(mode),
      };
    }

    this.latestMarkers = scan.markers;
    const detectedSet = new Set(scan.markers.map((m) => m.markerId));

    if (mode === 'four_corner') {
      // Require ALL 4 corner markers (0, 1, 2, 3) for reliable one-time board calibration
      const missing = ALL_CORNER_IDS.filter((id) => !detectedSet.has(id));
      if (missing.length > 0 || !scan.zone || scan.zone.modeUsed !== '4-corner') {
        this.sampleQuads = [];
        this.status = 'uncalibrated';
        this.lastScanError = null;
        return {
          lockedNow: false,
          calibration: null,
          progress: this.getProgress(mode),
        };
      }

      const geo = validateCalibratedQuadGeometry(scan.zone.quad, this.boardConfig);
      if (!geo.valid) {
        this.sampleQuads = [];
        this.status = 'uncalibrated';
        this.lastScanError = geo.errorMessage;
        return {
          lockedNow: false,
          calibration: null,
          progress: this.getProgress(mode),
        };
      }

      const candidateQuad = cloneQuad(scan.zone.quad);
      if (this.sampleQuads.length > 0) {
        const prevQuad = this.sampleQuads[this.sampleQuads.length - 1];
        const drift = quadMaxCornerDrift(prevQuad, candidateQuad);
        if (drift > CALIBRATION_JITTER_TOLERANCE_NORM) {
          // Camera or hand moved while calibrating — restart stability window from this cleaner frame
          this.sampleQuads = [candidateQuad];
          this.status = 'calibrating';
          this.lastScanError = 'Hold camera steady over all 4 markers to finish calibration.';
          return {
            lockedNow: false,
            calibration: null,
            progress: this.getProgress(mode),
          };
        }
      }

      this.lastScanError = null;
      this.sampleQuads.push(candidateQuad);
      this.status = 'calibrating';

      if (this.sampleQuads.length < this.requiredFrames4Corner) {
        return {
          lockedNow: false,
          calibration: null,
          progress: this.getProgress(mode),
        };
      }

      const averagedMarkerQuad = averageNormalizedQuads(this.sampleQuads);
      const averagedGeo = validateCalibratedQuadGeometry(averagedMarkerQuad, this.boardConfig);
      if (!averagedGeo.valid) {
        this.sampleQuads = [];
        this.status = 'uncalibrated';
        this.lastScanError = averagedGeo.errorMessage;
        return {
          lockedNow: false,
          calibration: null,
          progress: this.getProgress(mode),
        };
      }

      const boardQuad = expandMarkerQuadToBoardQuad(averagedMarkerQuad, this.boardConfig);
      const lockedData: BoardCalibrationData = {
        version: 1,
        calibratedAtMs: nowMs,
        detectionMode: mode,
        sourceMode: '4-corner',
        markerQuadNormalized: averagedMarkerQuad,
        boardQuadNormalized: boardQuad,
        detectedIds: [0, 1, 2, 3],
        markerSnapshots: toMarkerSnapshots(scan.markers),
        boardConfig: this.boardConfig,
        cameraMeta,
        qualityScore: averagedGeo.qualityScore,
      };

      this.calibration = lockedData;
      this.status = 'calibrated';
      this.sampleQuads = [];
      this.movementWarningReason = null;
      this.movementShiftStreak = 0;
      if (this.persistSession) {
        saveCalibrationToSession(lockedData);
      }

      return {
        lockedNow: true,
        calibration: lockedData,
        progress: this.getProgress(mode),
      };
    }

    // Single-marker fallback mode (when explicitly selected by player)
    if (!scan.zone) {
      this.sampleQuads = [];
      this.status = 'uncalibrated';
      this.lastScanError = null;
      return {
        lockedNow: false,
        calibration: null,
        progress: this.getProgress(mode),
      };
    }

    const geo = validateCalibratedQuadGeometry(scan.zone.quad, this.boardConfig);
    if (!geo.valid) {
      this.sampleQuads = [];
      this.status = 'uncalibrated';
      this.lastScanError = geo.errorMessage;
      return {
        lockedNow: false,
        calibration: null,
        progress: this.getProgress(mode),
      };
    }

    const candidateQuad = cloneQuad(scan.zone.quad);
    if (this.sampleQuads.length > 0) {
      const prevQuad = this.sampleQuads[this.sampleQuads.length - 1];
      if (quadMaxCornerDrift(prevQuad, candidateQuad) > CALIBRATION_JITTER_TOLERANCE_NORM) {
        this.sampleQuads = [candidateQuad];
        this.status = 'calibrating';
        this.lastScanError = null;
        return {
          lockedNow: false,
          calibration: null,
          progress: this.getProgress(mode),
        };
      }
    }

    this.lastScanError = null;
    this.sampleQuads.push(candidateQuad);
    this.status = 'calibrating';

    if (this.sampleQuads.length < this.requiredFramesSingle) {
      return {
        lockedNow: false,
        calibration: null,
        progress: this.getProgress(mode),
      };
    }

    const averagedMarkerQuad = averageNormalizedQuads(this.sampleQuads);
    const boardQuad = expandMarkerQuadToBoardQuad(averagedMarkerQuad, this.boardConfig);
    const lockedData: BoardCalibrationData = {
      version: 1,
      calibratedAtMs: nowMs,
      detectionMode: mode,
      sourceMode: scan.zone.modeUsed,
      markerQuadNormalized: averagedMarkerQuad,
      boardQuadNormalized: boardQuad,
      detectedIds: [...scan.zone.detectedIds],
      markerSnapshots: toMarkerSnapshots(scan.markers),
      boardConfig: this.boardConfig,
      cameraMeta,
      qualityScore: geo.qualityScore,
    };

    this.calibration = lockedData;
    this.status = 'calibrated';
    this.sampleQuads = [];
    this.movementWarningReason = null;
    this.movementShiftStreak = 0;
    if (this.persistSession) {
      saveCalibrationToSession(lockedData);
    }

    return {
      lockedNow: true,
      calibration: lockedData,
      progress: this.getProgress(mode),
    };
  }

  /**
   * Explicitly pins a calibration from an external bridge / tester quad.
   */
  setManualCalibration(
    quadNormalized: readonly [Point2D, Point2D, Point2D, Point2D],
    detectedIds: readonly (0 | 1 | 2 | 3)[] = ALL_CORNER_IDS,
    cameraMeta: CameraCalibrationMeta,
    nowMs = Date.now()
  ): BoardCalibrationData {
    const markerQuad = cloneQuad(quadNormalized);
    const boardQuad = expandMarkerQuadToBoardQuad(markerQuad, this.boardConfig);
    const sourceMode: CalibrationSourceMode =
      detectedIds.length === 4 ? '4-corner' : 'manual-bridge';
    const data: BoardCalibrationData = {
      version: 1,
      calibratedAtMs: nowMs,
      detectionMode: detectedIds.length >= 2 ? 'four_corner' : 'single_marker',
      sourceMode,
      markerQuadNormalized: markerQuad,
      boardQuadNormalized: boardQuad,
      detectedIds: [...detectedIds],
      markerSnapshots: [],
      boardConfig: this.boardConfig,
      cameraMeta,
      qualityScore: 1,
    };

    this.calibration = data;
    this.status = 'calibrated';
    this.sampleQuads = [];
    this.lastScanError = null;
    this.movementWarningReason = null;
    this.movementShiftStreak = 0;
    if (this.persistSession) {
      saveCalibrationToSession(data);
    }
    return data;
  }

  /**
   * Optional passive post-calibration movement check.
   *
   * - If markers are covered (`scan.markers.length === 0`), returns `{ moved: false }`
   *   and keeps calibration active!
   * - Only flags movement when currently visible markers deviate consistently from
   *   their calibrated anchor positions or when camera metadata shifts.
   */
  checkForMovement(
    scan: ArucoFrameScanResult | null,
    cameraMeta: CameraCalibrationMeta
  ): MovementCheckResult {
    if (!this.calibration || !this.isCalibrated()) {
      return { moved: false, maxMarkerDeltaNorm: 0, reason: null };
    }

    const camShift = hasCameraMetaShifted(this.calibration.cameraMeta, cameraMeta);
    if (camShift.shifted) {
      this.status = 'recalibration_suggested';
      this.movementWarningReason = camShift.reason;
      return {
        moved: true,
        maxMarkerDeltaNorm: 1,
        reason: camShift.reason,
      };
    }

    if (!scan || scan.markers.length === 0 || this.calibration.markerSnapshots.length === 0) {
      // Markers are occluded by hands/cards — completely expected during gameplay!
      this.movementShiftStreak = 0;
      return { moved: false, maxMarkerDeltaNorm: 0, reason: null };
    }

    let maxDelta = 0;
    let comparedCount = 0;
    for (const liveMarker of scan.markers) {
      const ref = this.calibration.markerSnapshots.find(
        (snap) => snap.markerId === liveMarker.markerId
      );
      if (!ref) continue;
      comparedCount++;
      const delta = Math.hypot(
        liveMarker.center.x - ref.center.x,
        liveMarker.center.y - ref.center.y
      );
      if (delta > maxDelta) maxDelta = delta;
    }

    if (comparedCount === 0) {
      this.movementShiftStreak = 0;
      return { moved: false, maxMarkerDeltaNorm: 0, reason: null };
    }

    if (maxDelta >= MOVEMENT_DELTA_THRESHOLD_NORM) {
      this.movementShiftStreak += 1;
      if (this.movementShiftStreak >= MOVEMENT_REQUIRED_CONSECUTIVE_SAMPLES) {
        const reason = 'Camera or physical board moved — recalibration recommended.';
        this.status = 'recalibration_suggested';
        this.movementWarningReason = reason;
        return { moved: true, maxMarkerDeltaNorm: maxDelta, reason };
      }
    } else {
      this.movementShiftStreak = 0;
    }

    return { moved: false, maxMarkerDeltaNorm: maxDelta, reason: null };
  }

  dismissMovementWarning(): void {
    if (this.status === 'recalibration_suggested') {
      this.status = 'calibrated';
      this.movementWarningReason = null;
      this.movementShiftStreak = 0;
    }
  }

  /**
   * Clears the saved calibration so the player can re-scan the 4 corner markers.
   */
  recalibrate(clearSession = true): void {
    this.status = 'uncalibrated';
    this.calibration = null;
    this.sampleQuads = [];
    this.latestMarkers = [];
    this.lastScanError = null;
    this.movementWarningReason = null;
    this.movementShiftStreak = 0;
    if (clearSession && this.persistSession) {
      clearCalibrationSession();
    }
  }

  getProgress(mode: ArucoDetectionMode): CalibrationProgress {
    const detectedIds = this.latestMarkers.map((m) => m.markerId);
    const detectedSet = new Set(detectedIds);
    const missingIds = ALL_CORNER_IDS.filter((id) => !detectedSet.has(id));
    const requiredStableFrames =
      mode === 'four_corner' ? this.requiredFrames4Corner : this.requiredFramesSingle;

    if (this.isCalibrated()) {
      return {
        status: this.status,
        detectedIds: this.calibration?.detectedIds ?? detectedIds,
        missingIds: [],
        stableFrames: requiredStableFrames,
        requiredStableFrames,
        statusMessage:
          this.movementWarningReason ??
          'Board calibrated — ArUco markers may now be covered safely.',
        hasError: false,
        movementWarningReason: this.movementWarningReason,
      };
    }

    if (this.lastScanError) {
      return {
        status: this.status,
        detectedIds,
        missingIds,
        stableFrames: this.sampleQuads.length,
        requiredStableFrames,
        statusMessage: this.lastScanError,
        hasError: true,
        movementWarningReason: null,
      };
    }

    if (this.status === 'calibrating') {
      return {
        status: this.status,
        detectedIds,
        missingIds,
        stableFrames: this.sampleQuads.length,
        requiredStableFrames,
        statusMessage: `Locking board geometry (${this.sampleQuads.length}/${requiredStableFrames})...`,
        hasError: false,
        movementWarningReason: null,
      };
    }

    if (mode === 'four_corner') {
      if (detectedIds.length === 0) {
        return {
          status: 'uncalibrated',
          detectedIds,
          missingIds,
          stableFrames: 0,
          requiredStableFrames,
          statusMessage: 'Place all 4 corner ArUco markers inside the camera view to calibrate.',
          hasError: false,
          movementWarningReason: null,
        };
      }
      const missingLabels = missingIds.map(formatMarkerIdShort).join(', ');
      return {
        status: 'uncalibrated',
        detectedIds,
        missingIds,
        stableFrames: 0,
        requiredStableFrames,
        statusMessage: `Detected ${detectedIds.length}/4 markers — still need ${missingLabels}.`,
        hasError: false,
        movementWarningReason: null,
      };
    }

    return {
      status: 'uncalibrated',
      detectedIds,
      missingIds,
      stableFrames: 0,
      requiredStableFrames,
      statusMessage: 'Show at least 1 corner ArUco marker to calibrate in Single mode.',
      hasError: false,
      movementWarningReason: null,
    };
  }
}
