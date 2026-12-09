import {
  applyHomography,
  buildCssMatrix3dForQuad,
  computePlanarHomography,
  invertHomography,
  mapVideoNormalizedQuadToViewportPx,
  type HomographyMatrix3x3,
  type Point2D,
} from '../arucoDetector';
import type { BoardCalibrationData, PhysicalBoardConfig } from './types';

export interface StageViewportTransform {
  cssTransform: string;
  viewportQuadPx: readonly [Point2D, Point2D, Point2D, Point2D];
  stageToViewport: HomographyMatrix3x3;
  viewportToStage: HomographyMatrix3x3;
}

const UNIT_BOARD_QUAD: readonly [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/**
 * Computes the normalized [0..1] board coordinates corresponding to the 4 marker corners
 * after accounting for any configured physical edge insets.
 */
export function getMarkerCornersInBoardNorm(
  config: PhysicalBoardConfig
): readonly [Point2D, Point2D, Point2D, Point2D] {
  const safeW = Math.max(1, config.widthInches);
  const safeH = Math.max(1, config.heightInches);
  const u0 = Math.max(0, Math.min(0.4, config.markerInsetInches.left / safeW));
  const u1 = Math.max(u0 + 0.2, Math.min(1, 1 - config.markerInsetInches.right / safeW));
  const v0 = Math.max(0, Math.min(0.4, config.markerInsetInches.top / safeH));
  const v1 = Math.max(v0 + 0.2, Math.min(1, 1 - config.markerInsetInches.bottom / safeH));

  return [
    { x: u0, y: v0 },
    { x: u1, y: v0 },
    { x: u1, y: v1 },
    { x: u0, y: v1 },
  ];
}

/**
 * Persistent Board Coordinate System built from a one-time calibration snapshot.
 *
 * Converts cleanly between:
 * - Camera normalized space [0..1] x [0..1] (DroidCam video)
 * - Board normalized space [0..1] x [0..1]
 * - Physical board inches [0..widthInches] x [0..heightInches] (e.g. 12" x 7")
 * - 3D Stage pixels [0..stageW] x [0..stageH]
 * - Viewport pixels [0..vpW] x [0..vpH]
 *
 * Does NOT require any ArUco markers to remain visible after construction.
 */
export class BoardCoordinateSystem {
  readonly calibration: BoardCalibrationData;
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly cameraToBoardHomography: HomographyMatrix3x3;
  readonly boardToCameraHomography: HomographyMatrix3x3;

  private lastViewportTransform: StageViewportTransform | null = null;
  private lastViewportW = 0;
  private lastViewportH = 0;

  private constructor(
    calibration: BoardCalibrationData,
    stageWidth: number,
    stageHeight: number,
    cameraToBoardHomography: HomographyMatrix3x3,
    boardToCameraHomography: HomographyMatrix3x3
  ) {
    this.calibration = calibration;
    this.stageWidth = stageWidth;
    this.stageHeight = stageHeight;
    this.cameraToBoardHomography = cameraToBoardHomography;
    this.boardToCameraHomography = boardToCameraHomography;
  }

  static fromCalibration(
    calibration: BoardCalibrationData,
    stageWidth: number,
    stageHeight: number
  ): BoardCoordinateSystem | null {
    const cameraToBoard = computePlanarHomography(
      calibration.boardQuadNormalized,
      UNIT_BOARD_QUAD
    );
    if (!cameraToBoard) return null;
    const boardToCamera = invertHomography(cameraToBoard);
    if (!boardToCamera) return null;

    return new BoardCoordinateSystem(
      calibration,
      stageWidth,
      stageHeight,
      cameraToBoard,
      boardToCamera
    );
  }

  /**
   * Computes (or updates on viewport/video resize) the CSS matrix3d warp and pixel
   * homographies placing the 3D voxel stage over the calibrated physical board.
   */
  computeViewportTransform(
    viewportW: number,
    viewportH: number,
    videoW: number,
    videoH: number,
    fit: 'contain' | 'cover' = 'contain'
  ): StageViewportTransform | null {
    const vpW = Math.max(1, viewportW);
    const vpH = Math.max(1, viewportH);
    const vidW = videoW > 0 ? videoW : this.calibration.cameraMeta.videoWidth;
    const vidH = videoH > 0 ? videoH : this.calibration.cameraMeta.videoHeight;

    const viewportQuadPx = mapVideoNormalizedQuadToViewportPx(
      this.calibration.boardQuadNormalized,
      vidW,
      vidH,
      vpW,
      vpH,
      fit
    );

    const matrix = buildCssMatrix3dForQuad(
      this.stageWidth,
      this.stageHeight,
      viewportQuadPx
    );
    if (!matrix) return null;

    this.lastViewportW = vpW;
    this.lastViewportH = vpH;
    this.lastViewportTransform = {
      cssTransform: matrix.cssTransform,
      viewportQuadPx,
      stageToViewport: matrix.forward,
      viewportToStage: matrix.inverse,
    };
    return this.lastViewportTransform;
  }

  getLatestViewportTransform(): StageViewportTransform | null {
    return this.lastViewportTransform;
  }

  getLatestViewportSize(): { width: number; height: number } {
    return { width: this.lastViewportW, height: this.lastViewportH };
  }

  /**
   * Converts normalized camera coordinates [0..1]
   * into normalized calibrated board coordinates [0..1].
   */
  cameraNormToBoardNorm(cameraPt: Point2D): Point2D | null {
    return applyHomography(this.cameraToBoardHomography, cameraPt);
  }

  /**
   * Converts normalized board coordinates [0..1] back into normalized camera coordinates [0..1].
   */
  boardNormToCameraNorm(boardPt: Point2D): Point2D | null {
    return applyHomography(this.boardToCameraHomography, boardPt);
  }

  /**
   * Converts normalized camera coordinates [0..1] into physical board inches
   * (e.g., [0..12] x [0..7] on the 7" x 12" board).
   */
  cameraNormToPhysicalInches(cameraPt: Point2D): Point2D | null {
    const boardNorm = this.cameraNormToBoardNorm(cameraPt);
    if (!boardNorm) return null;
    return {
      x: boardNorm.x * this.calibration.boardConfig.widthInches,
      y: boardNorm.y * this.calibration.boardConfig.heightInches,
    };
  }

  /**
   * Converts physical board inches into normalized camera coordinates [0..1].
   */
  physicalInchesToCameraNorm(inchesPt: Point2D): Point2D | null {
    const safeW = Math.max(1e-6, this.calibration.boardConfig.widthInches);
    const safeH = Math.max(1e-6, this.calibration.boardConfig.heightInches);
    return this.boardNormToCameraNorm({
      x: inchesPt.x / safeW,
      y: inchesPt.y / safeH,
    });
  }

  /**
   * Converts normalized board coordinates [0..1] into 3D stage pixels [0..stageW] x [0..stageH].
   */
  boardNormToStagePx(boardPt: Point2D): Point2D {
    return {
      x: boardPt.x * this.stageWidth,
      y: boardPt.y * this.stageHeight,
    };
  }

  /**
   * Converts viewport pixel coordinates (mouse/touch or mapped cursor) into normalized board [0..1].
   */
  viewportPxToBoardNorm(viewportPt: Point2D): Point2D | null {
    if (!this.lastViewportTransform) return null;
    const stagePt = applyHomography(this.lastViewportTransform.viewportToStage, viewportPt);
    if (!stagePt) return null;
    return {
      x: stagePt.x / this.stageWidth,
      y: stagePt.y / this.stageHeight,
    };
  }

  /**
   * Converts normalized board coordinates [0..1] into viewport pixels.
   */
  boardNormToViewportPx(boardPt: Point2D): Point2D | null {
    if (!this.lastViewportTransform) return null;
    const stagePt = this.boardNormToStagePx(boardPt);
    return applyHomography(this.lastViewportTransform.stageToViewport, stagePt);
  }

  isInsideBoard(boardNorm: Point2D, margin = 0): boolean {
    return (
      boardNorm.x >= -margin &&
      boardNorm.x <= 1 + margin &&
      boardNorm.y >= -margin &&
      boardNorm.y <= 1 + margin
    );
  }
}
