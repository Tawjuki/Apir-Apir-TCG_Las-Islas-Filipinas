import type { ArucoDetectionMode, Point2D } from '../arucoDetector';
import type { MarkerPrintSizeCm } from '../aruco';

export const PHYSICAL_CAMERA_HEIGHT_CM = 25.5;
export const PHYSICAL_CARD_WIDTH_INCHES = 1.0;
export const PHYSICAL_CARD_HEIGHT_INCHES = 1.5;

/**
 * Physical dimensions and ArUco marker layout of the tabletop play board.
 * Default matches a 12" wide x 7" tall tabletop board with 5 cm corner markers,
 * 1.0" x 1.5" physical cards, and an overhead camera positioned 25.5 cm above.
 */
export interface PhysicalBoardConfig {
  /** Physical width of the playable board in inches (left-to-right, e.g. 12). */
  widthInches: number;
  /** Physical height of the playable board in inches (top-to-bottom, e.g. 7). */
  heightInches: number;
  /** Printed ArUco marker physical size in centimeters. */
  markerSizeCm: MarkerPrintSizeCm | number;
  /** Overhead camera distance above the physical play surface in centimeters (default 25.5 cm). */
  cameraHeightCm?: number;
  /** Physical card width in inches (default 1.0"). */
  cardWidthInches?: number;
  /** Physical card height in inches (default 1.5"). */
  cardHeightInches?: number;
  /**
   * Optional physical inset (in inches) from the outer board edges to the
   * detected outer corners of the corner ArUco markers. Defaults to 0 on all sides.
   */
  markerInsetInches: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
  /** Mapping from board corner position to DICT_ARUCO_ORIGINAL marker ID. */
  cornerMarkerIds: {
    topLeft: 0 | 1 | 2 | 3;
    bottomLeft: 0 | 1 | 2 | 3;
    bottomRight: 0 | 1 | 2 | 3;
    topRight: 0 | 1 | 2 | 3;
  };
}

export interface CameraCalibrationMeta {
  deviceId: string;
  videoWidth: number;
  videoHeight: number;
  aspectRatio: number;
}

export interface CalibratedMarkerSnapshot {
  markerId: 0 | 1 | 2 | 3;
  center: Point2D;
  corners: readonly [Point2D, Point2D, Point2D, Point2D];
  confidence: number;
}

export type CalibrationSourceMode =
  | '4-corner'
  | '3-corner-inferred'
  | '2-diagonal-inferred'
  | 'single-marker'
  | 'manual-bridge';

/**
 * Immutable snapshot produced by a successful one-time board calibration.
 * Remains valid throughout gameplay even when ArUco markers are covered.
 */
export interface BoardCalibrationData {
  version: 1;
  calibratedAtMs: number;
  detectionMode: ArucoDetectionMode;
  sourceMode: CalibrationSourceMode;
  /**
   * Calibrated marker-outer quad [TL, TR, BR, BL] in normalized [0..1] camera image space.
   */
  markerQuadNormalized: readonly [Point2D, Point2D, Point2D, Point2D];
  /**
   * Physical board perimeter quad [TL, TR, BR, BL] in normalized [0..1] camera image space.
   * Identical to markerQuadNormalized when markerInsetInches are 0.
   */
  boardQuadNormalized: readonly [Point2D, Point2D, Point2D, Point2D];
  detectedIds: readonly (0 | 1 | 2 | 3)[];
  markerSnapshots: readonly CalibratedMarkerSnapshot[];
  boardConfig: PhysicalBoardConfig;
  cameraMeta: CameraCalibrationMeta;
  /** Heuristic geometry quality score in [0..1]. */
  qualityScore: number;
}

export type BoardCalibrationStatus =
  | 'uncalibrated'
  | 'calibrating'
  | 'calibrated'
  | 'recalibration_suggested';

export interface CalibrationProgress {
  status: BoardCalibrationStatus;
  detectedIds: readonly (0 | 1 | 2 | 3)[];
  missingIds: readonly (0 | 1 | 2 | 3)[];
  stableFrames: number;
  requiredStableFrames: number;
  /** Clear human-readable guidance or failure reason during calibration. */
  statusMessage: string;
  /** True when statusMessage represents a geometry/calibration validation failure. */
  hasError: boolean;
  /** Non-null when board/camera movement is suspected after calibration. */
  movementWarningReason: string | null;
}

export interface MovementCheckResult {
  moved: boolean;
  maxMarkerDeltaNorm: number;
  reason: string | null;
}
