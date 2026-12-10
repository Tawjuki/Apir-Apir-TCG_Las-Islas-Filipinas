import {
  applyHomography,
  computePlanarHomography,
  type Point2D,
} from '../arucoDetector';
import type { BoardCoordinateSystem } from './boardCoordinates';
import {
  PHYSICAL_CAMERA_HEIGHT_CM,
  PHYSICAL_CARD_HEIGHT_INCHES,
  PHYSICAL_CARD_WIDTH_INCHES,
  type PhysicalBoardConfig,
} from './types';

/**
 * Physical geometry of a dedicated 1.0" x 1.5" card scanning/placement slot on the board.
 * Coordinates are defined in physical inches from top-left (0, 0) of the board.
 */
export interface PhysicalCardSlotConfig {
  /** Center X position in inches along the board width [0..widthInches] */
  centerXInches: number;
  /** Center Y position in inches along the board height [0..heightInches] */
  centerYInches: number;
  /** Slot card width in inches (1.0" standard physical mini card) */
  widthInches: number;
  /** Slot card height in inches (1.5" standard physical mini card) */
  heightInches: number;
}

/**
 * Default scanning slot sized for a physical 1.0" x 1.5" card on the 12" x 7" board.
 */
export const DEFAULT_PHYSICAL_CARD_SLOT: PhysicalCardSlotConfig = {
  centerXInches: 1.5,
  centerYInches: 5.0,
  widthInches: PHYSICAL_CARD_WIDTH_INCHES,
  heightInches: PHYSICAL_CARD_HEIGHT_INCHES,
};

export const RECTIFIED_SLOT_WIDTH = 100;
export const RECTIFIED_SLOT_HEIGHT = 150;

export type ArPlacementSlotCategory = 'mythical' | 'maker' | 'unit';

export interface ArPlacementSlotSpec extends PhysicalCardSlotConfig {
  id: string;
  zoneIndex: 0 | 1 | 2;
  sectionIndex: number;
  slotIndex: number;
  category: ArPlacementSlotCategory;
  label: string;
  cornersBoardNorm: readonly [Point2D, Point2D, Point2D, Point2D];
}

export interface ArPlacementZoneBox {
  zoneIndex: 0 | 1 | 2;
  label: string;
  cornersBoardNorm: readonly [Point2D, Point2D, Point2D, Point2D];
}

export interface ArPlacementZoneLayout {
  zones: readonly [ArPlacementZoneBox, ArPlacementZoneBox, ArPlacementZoneBox];
  slots: ArPlacementSlotSpec[];
  cardWidthInches: number;
  cardHeightInches: number;
  cameraHeightCm: number;
}

/**
 * Computes expected pixel & normalized frame metrics for a physical 1.0" x 1.5" card
 * viewed by an overhead camera at 25.5 cm (~10.04") above the calibrated board.
 */
export function estimatePhysicalCardScaleAtCameraHeight(
  boardConfig: PhysicalBoardConfig,
  boardQuadNorm?: readonly [Point2D, Point2D, Point2D, Point2D] | null
): {
  cameraHeightCm: number;
  cardWidthInches: number;
  cardHeightInches: number;
  cardWidthBoardFrac: number;
  cardHeightBoardFrac: number;
  expectedBoardAreaFrac: number;
  expectedFrameAreaFrac: number;
} {
  const bw = Math.max(4, boardConfig.widthInches);
  const bh = Math.max(4, boardConfig.heightInches);
  const cardW = Math.max(0.5, boardConfig.cardWidthInches ?? PHYSICAL_CARD_WIDTH_INCHES);
  const cardH = Math.max(0.75, boardConfig.cardHeightInches ?? PHYSICAL_CARD_HEIGHT_INCHES);
  const cameraHeightCm = Math.max(10, boardConfig.cameraHeightCm ?? PHYSICAL_CAMERA_HEIGHT_CM);

  const cardWidthBoardFrac = cardW / bw;
  const cardHeightBoardFrac = cardH / bh;
  const expectedBoardAreaFrac = (cardW * cardH) / (bw * bh);

  let boardFrameAreaFrac = 0.55;
  if (boardQuadNorm && boardQuadNorm.length === 4) {
    let twiceArea = 0;
    for (let i = 0; i < 4; i++) {
      const a = boardQuadNorm[i];
      const b = boardQuadNorm[(i + 1) % 4];
      twiceArea += a.x * b.y - b.x * a.y;
    }
    const measured = Math.abs(twiceArea) * 0.5;
    if (Number.isFinite(measured) && measured > 0.04) {
      boardFrameAreaFrac = Math.min(0.95, measured);
    }
  } else {
    // At 25.5 cm (~10.04") with a ~68 deg webcam FOV, 12"x7" fills ~52% of frame area
    const distScale = Math.pow(PHYSICAL_CAMERA_HEIGHT_CM / cameraHeightCm, 2);
    boardFrameAreaFrac = Math.min(0.9, Math.max(0.18, 0.52 * distScale));
  }

  return {
    cameraHeightCm,
    cardWidthInches: cardW,
    cardHeightInches: cardH,
    cardWidthBoardFrac,
    cardHeightBoardFrac,
    expectedBoardAreaFrac,
    expectedFrameAreaFrac: expectedBoardAreaFrac * boardFrameAreaFrac,
  };
}

/**
 * Returns the [TL, TR, BR, BL] corners of a physical card slot
 * in normalized [0..1] board space.
 */
export function getScanningSlotCornersBoardNorm(
  boardConfig: PhysicalBoardConfig,
  slotConfig: PhysicalCardSlotConfig = DEFAULT_PHYSICAL_CARD_SLOT
): readonly [Point2D, Point2D, Point2D, Point2D] {
  const bw = Math.max(1, boardConfig.widthInches);
  const bh = Math.max(1, boardConfig.heightInches);

  const halfW = Math.min(0.45, Math.max(0.025, slotConfig.widthInches / (2 * bw)));
  const halfH = Math.min(0.45, Math.max(0.035, slotConfig.heightInches / (2 * bh)));
  const cx = Math.min(1 - halfW, Math.max(halfW, slotConfig.centerXInches / bw));
  const cy = Math.min(1 - halfH, Math.max(halfH, slotConfig.centerYInches / bh));

  return [
    { x: cx - halfW, y: cy - halfH },
    { x: cx + halfW, y: cy - halfH },
    { x: cx + halfW, y: cy + halfH },
    { x: cx - halfW, y: cy + halfH },
  ];
}

/**
 * Builds the 3-Zone physical Card Placement Area inside the ArUco-calibrated board interior,
 * with every drop slot strictly dimensioned to the 1.0" x 1.5" physical card footprint.
 */
export function buildArPlacementZoneLayout(
  boardConfig: PhysicalBoardConfig
): ArPlacementZoneLayout {
  const bw = Math.max(6, boardConfig.widthInches);
  const bh = Math.max(4.5, boardConfig.heightInches);
  const cameraHeightCm = boardConfig.cameraHeightCm ?? PHYSICAL_CAMERA_HEIGHT_CM;
  const reqCardW = boardConfig.cardWidthInches ?? PHYSICAL_CARD_WIDTH_INCHES;
  const reqCardH = boardConfig.cardHeightInches ?? PHYSICAL_CARD_HEIGHT_INCHES;
  const cardAspect = reqCardH / Math.max(0.25, reqCardW);

  // Match the 3D CardDropZone3D viewport framing inside the 1200x928 stage:
  // 3 zones centered at 16.7%, 50.0%, 83.3% width; each zone holds Mythical (top), 2x2 Units (mid), Maker (bottom).
  const usableW = bw * 0.9;
  const zoneGapX = bw * 0.036;
  const zoneW = (usableW - zoneGapX * 2) / 3;

  const maxFitCardW = (zoneW - 0.36) * 0.5;
  const maxFitCardH = (bh * 0.86) / 4;
  const cardW = Math.min(reqCardW, maxFitCardW, maxFitCardH / cardAspect);
  const cardH = cardW * cardAspect;

  const landscapeW = Math.min(zoneW - 0.16, cardH);
  const landscapeH = Math.min(bh * 0.165, cardW);

  // Exact vertical centers matching CardDropZone3D camera projection onto calibrated board
  const mythicCenterY = bh * 0.1886;
  const unitRow1CenterY = bh * 0.4077;
  const unitRow2CenterY = bh * 0.6384;
  const makerCenterY = bh * 0.8114;

  const zoneCenterXs = [bw * 0.167, bw * 0.5, bw * 0.833] as const;
  const colHalfOffset = Math.min(bw * 0.0535, Math.max(cardW * 0.5 + 0.09, zoneW * 0.24));

  const zoneLabels = ['Zone 1', 'Zone 2', 'Zone 3'] as const;
  const zones: ArPlacementZoneBox[] = [];
  const slots: ArPlacementSlotSpec[] = [];

  for (let z = 0 as 0 | 1 | 2; z < 3; z = (z + 1) as 0 | 1 | 2) {
    const zCenterX = zoneCenterXs[z];
    const zx0 = Math.max(0.08, zCenterX - zoneW * 0.5);
    const zx1 = Math.min(bw - 0.08, zCenterX + zoneW * 0.5);
    const zy0 = Math.max(0.12, mythicCenterY - landscapeH * 0.62);
    const zy1 = Math.min(bh - 0.12, makerCenterY + landscapeH * 0.62);

    zones.push({
      zoneIndex: z,
      label: zoneLabels[z],
      cornersBoardNorm: [
        { x: zx0 / bw, y: zy0 / bh },
        { x: zx1 / bw, y: zy0 / bh },
        { x: zx1 / bw, y: zy1 / bh },
        { x: zx0 / bw, y: zy1 / bh },
      ],
    });

    const leftColX = zCenterX - colHalfOffset;
    const rightColX = zCenterX + colHalfOffset;

    const addSlot = (
      spec: Omit<ArPlacementSlotSpec, 'widthInches' | 'heightInches' | 'cornersBoardNorm'>,
      widthInches = cardW,
      heightInches = cardH
    ) => {
      const slotCfg: PhysicalCardSlotConfig = {
        centerXInches: spec.centerXInches,
        centerYInches: spec.centerYInches,
        widthInches,
        heightInches,
      };
      slots.push({
        ...spec,
        widthInches,
        heightInches,
        cornersBoardNorm: getScanningSlotCornersBoardNorm(boardConfig, slotCfg),
      });
    };

    // Top Center Row: Orange Mythical Slot (landscape)
    addSlot(
      {
        id: `z${z}-mythical`,
        zoneIndex: z,
        sectionIndex: 3,
        slotIndex: z,
        category: 'mythical',
        label: 'Mythic',
        centerXInches: zCenterX,
        centerYInches: mythicCenterY,
      },
      landscapeW,
      landscapeH
    );

    // Middle 2x2 Portrait Unit Slots (also paired Tool/Food drop targets)
    addSlot({
      id: `z${z}-u0`,
      zoneIndex: z,
      sectionIndex: z,
      slotIndex: 0,
      category: 'unit',
      label: 'Unit 1',
      centerXInches: leftColX,
      centerYInches: unitRow1CenterY,
    });
    addSlot({
      id: `z${z}-u1`,
      zoneIndex: z,
      sectionIndex: z,
      slotIndex: 1,
      category: 'unit',
      label: 'Unit 2',
      centerXInches: rightColX,
      centerYInches: unitRow1CenterY,
    });
    addSlot({
      id: `z${z}-u2`,
      zoneIndex: z,
      sectionIndex: z,
      slotIndex: 2,
      category: 'unit',
      label: 'Unit 3',
      centerXInches: leftColX,
      centerYInches: unitRow2CenterY,
    });
    addSlot({
      id: `z${z}-u3`,
      zoneIndex: z,
      sectionIndex: z,
      slotIndex: 3,
      category: 'unit',
      label: 'Unit 4',
      centerXInches: rightColX,
      centerYInches: unitRow2CenterY,
    });

    // Bottom Center Row: Green Maker Slot (landscape)
    addSlot(
      {
        id: `z${z}-maker`,
        zoneIndex: z,
        sectionIndex: 4,
        slotIndex: z,
        category: 'maker',
        label: 'Maker',
        centerXInches: zCenterX,
        centerYInches: makerCenterY,
      },
      landscapeW,
      landscapeH
    );
  }

  return {
    zones: [zones[0], zones[1], zones[2]],
    slots,
    cardWidthInches: cardW,
    cardHeightInches: cardH,
    cameraHeightCm,
  };
}

/**
 * Matches a normalized [0..1] board coordinate (typically a detected physical card's center)
 * to the nearest physical placement slot inside the ArUco zone.
 */
export function findPlacementSlotAtBoardNorm(
  boardNorm: Point2D,
  boardConfig: PhysicalBoardConfig,
  cardCategory?: 'unit' | 'maker' | 'mythical' | 'tool' | 'food',
  toleranceInches = 0.34
): { slot: ArPlacementSlotSpec; targetSectionIndex: number; targetSlotIndex: number } | null {
  if (
    boardNorm.x < 0 ||
    boardNorm.x > 1 ||
    boardNorm.y < 0 ||
    boardNorm.y > 1
  ) {
    return null;
  }
  const bw = Math.max(1, boardConfig.widthInches);
  const bh = Math.max(1, boardConfig.heightInches);
  const px = boardNorm.x * bw;
  const py = boardNorm.y * bh;

  const layout = buildArPlacementZoneLayout(boardConfig);
  const desiredSlotCat: ArPlacementSlotCategory | null =
    cardCategory === 'tool' || cardCategory === 'food'
      ? 'unit'
      : cardCategory ?? null;

  let best: ArPlacementSlotSpec | null = null;
  let bestDist = Infinity;

  for (const slot of layout.slots) {
    if (desiredSlotCat && slot.category !== desiredSlotCat) continue;
    const halfW = slot.widthInches * 0.5 + toleranceInches;
    const halfH = slot.heightInches * 0.5 + toleranceInches;
    const dx = Math.abs(px - slot.centerXInches);
    const dy = Math.abs(py - slot.centerYInches);
    if (dx <= halfW && dy <= halfH) {
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = slot;
      }
    }
  }

  if (!best) return null;

  // Tool/Food cards map to the paired White Tool/Food section (5 + zoneIndex) on that Unit column
  const targetSectionIndex =
    cardCategory === 'tool' || cardCategory === 'food'
      ? 5 + best.zoneIndex
      : best.sectionIndex;

  return {
    slot: best,
    targetSectionIndex,
    targetSlotIndex: best.slotIndex,
  };
}

/**
 * Projects the physical card scanning slot corners into normalized [0..1] DroidCam
 * camera image coordinates using the persistent calibrated `BoardCoordinateSystem`.
 */
export function getScanningSlotCornersCameraNorm(
  boardCoords: BoardCoordinateSystem,
  slotConfig: PhysicalCardSlotConfig = DEFAULT_PHYSICAL_CARD_SLOT
): readonly [Point2D, Point2D, Point2D, Point2D] | null {
  const boardCorners = getScanningSlotCornersBoardNorm(
    boardCoords.calibration.boardConfig,
    slotConfig
  );
  const camCorners: Point2D[] = [];
  for (const pt of boardCorners) {
    const camPt = boardCoords.boardNormToCameraNorm(pt);
    if (!camPt || !Number.isFinite(camPt.x) || !Number.isFinite(camPt.y)) {
      return null;
    }
    camCorners.push(camPt);
  }
  return [camCorners[0], camCorners[1], camCorners[2], camCorners[3]];
}

let srcScratchCanvas: HTMLCanvasElement | null = null;
let srcScratchCtx: CanvasRenderingContext2D | null = null;
let rectifiedOutCanvas: HTMLCanvasElement | null = null;
let rectifiedOutCtx: CanvasRenderingContext2D | null = null;

/**
 * Perspective-unwarps an arbitrary normalized [0..1] quad [TL, TR, BR, BL] from an RGBA
 * source buffer into an upright `outW × outH` RGBA buffer using bilinear inverse mapping.
 */
export function rectifyQuadFromRgbaImageData(
  srcData: Uint8ClampedArray,
  sw: number,
  sh: number,
  quadNorm: readonly [Point2D, Point2D, Point2D, Point2D],
  outW = RECTIFIED_SLOT_WIDTH,
  outH = RECTIFIED_SLOT_HEIGHT
): ImageData | null {
  if (sw < 2 || sh < 2 || outW < 4 || outH < 4) return null;

  const dstQuad: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: outW, y: 0 },
    { x: outW, y: outH },
    { x: 0, y: outH },
  ];
  const srcQuadPx: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: quadNorm[0].x * sw, y: quadNorm[0].y * sh },
    { x: quadNorm[1].x * sw, y: quadNorm[1].y * sh },
    { x: quadNorm[2].x * sw, y: quadNorm[2].y * sh },
    { x: quadNorm[3].x * sw, y: quadNorm[3].y * sh },
  ];

  const dstToSrc = computePlanarHomography(dstQuad, srcQuadPx);
  if (!dstToSrc) return null;

  const out = new Uint8ClampedArray(outW * outH * 4);
  const m = dstToSrc.m;

  for (let y = 0; y < outH; y++) {
    const py = y + 0.5;
    for (let x = 0; x < outW; x++) {
      const px = x + 0.5;
      const w = m[6] * px + m[7] * py + m[8];
      const outIdx = (y * outW + x) * 4;
      if (Math.abs(w) < 1e-6) {
        out[outIdx + 3] = 255;
        continue;
      }
      const sx = (m[0] * px + m[1] * py + m[2]) / w;
      const sy = (m[3] * px + m[4] * py + m[5]) / w;
      if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) {
        out[outIdx] = 0;
        out[outIdx + 1] = 0;
        out[outIdx + 2] = 0;
        out[outIdx + 3] = 255;
        continue;
      }

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      out[outIdx] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
      out[outIdx + 1] =
        srcData[i00 + 1] * w00 +
        srcData[i10 + 1] * w10 +
        srcData[i01 + 1] * w01 +
        srcData[i11 + 1] * w11;
      out[outIdx + 2] =
        srcData[i00 + 2] * w00 +
        srcData[i10 + 2] * w10 +
        srcData[i01 + 2] * w01 +
        srcData[i11 + 2] * w11;
      out[outIdx + 3] = 255;
    }
  }

  return { width: outW, height: outH, data: out, colorSpace: 'srgb' } as ImageData;
}

/**
 * Extracts a perspectively rectified 100x140 portrait RGBA patch of the card scanning
 * slot from the live DroidCam video element using the calibrated board homography.
 * Handles perspective skew, camera rotation, and board scale automatically.
 */
export function extractRectifiedSlotImageData(
  video: HTMLVideoElement,
  boardCoords: BoardCoordinateSystem | null,
  slotConfig: PhysicalCardSlotConfig = DEFAULT_PHYSICAL_CARD_SLOT
): ImageData | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  if (!rectifiedOutCanvas) {
    rectifiedOutCanvas = document.createElement('canvas');
    rectifiedOutCanvas.width = RECTIFIED_SLOT_WIDTH;
    rectifiedOutCanvas.height = RECTIFIED_SLOT_HEIGHT;
    rectifiedOutCtx = rectifiedOutCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!rectifiedOutCtx) return null;

  const camSlotQuad = boardCoords
    ? getScanningSlotCornersCameraNorm(boardCoords, slotConfig)
    : null;

  if (!camSlotQuad) {
    // Uncalibrated fallback: centered portrait box
    const guideH = vh * 0.72;
    const guideW = Math.min(vw * 0.65, guideH * (5 / 7));
    const guideX = (vw - guideW) * 0.5;
    const guideY = (vh - guideH) * 0.5;
    rectifiedOutCtx.clearRect(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
    rectifiedOutCtx.drawImage(
      video,
      guideX,
      guideY,
      guideW,
      guideH,
      0,
      0,
      RECTIFIED_SLOT_WIDTH,
      RECTIFIED_SLOT_HEIGHT
    );
    return rectifiedOutCtx.getImageData(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
  }

  // Downscale source video slightly if high-res so pixel unwarping stays < 2ms
  const maxSrcW = 640;
  const scale = vw > maxSrcW ? maxSrcW / vw : 1;
  const sw = Math.max(1, Math.round(vw * scale));
  const sh = Math.max(1, Math.round(vh * scale));

  if (!srcScratchCanvas) {
    srcScratchCanvas = document.createElement('canvas');
    srcScratchCtx = srcScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!srcScratchCtx) return null;
  if (srcScratchCanvas.width !== sw || srcScratchCanvas.height !== sh) {
    srcScratchCanvas.width = sw;
    srcScratchCanvas.height = sh;
  }
  srcScratchCtx.drawImage(video, 0, 0, sw, sh);
  const srcImg = srcScratchCtx.getImageData(0, 0, sw, sh);

  return rectifyQuadFromRgbaImageData(
    srcImg.data,
    sw,
    sh,
    camSlotQuad,
    RECTIFIED_SLOT_WIDTH,
    RECTIFIED_SLOT_HEIGHT
  );
}

/**
 * Helper converting a normalized point inside the slot [0..1] to camera norm via homography.
 */
export function mapSlotPointToCameraNorm(
  boardCoords: BoardCoordinateSystem,
  slotPtNorm: Point2D,
  slotConfig: PhysicalCardSlotConfig = DEFAULT_PHYSICAL_CARD_SLOT
): Point2D | null {
  const [tl, tr, br, bl] = getScanningSlotCornersBoardNorm(
    boardCoords.calibration.boardConfig,
    slotConfig
  );
  const top = {
    x: tl.x + (tr.x - tl.x) * slotPtNorm.x,
    y: tl.y + (tr.y - tl.y) * slotPtNorm.x,
  };
  const bottom = {
    x: bl.x + (br.x - bl.x) * slotPtNorm.x,
    y: bl.y + (br.y - bl.y) * slotPtNorm.x,
  };
  const boardPt = {
    x: top.x + (bottom.x - top.x) * slotPtNorm.y,
    y: top.y + (bottom.y - top.y) * slotPtNorm.y,
  };
  return applyHomography(boardCoords.boardToCameraHomography, boardPt);
}
