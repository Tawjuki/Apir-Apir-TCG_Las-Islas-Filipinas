import { PHYSICAL_CARD_CODES } from './cardNumberFormat';
import { getPhysicalCardImageUrl } from './cardNumberAssets';
import type { Point2D } from './arucoDetector';
import type { BoardCalibrationStatus, PhysicalBoardConfig } from './ar/types';
import type { BoardCoordinateSystem } from './ar/boardCoordinates';
import {
  DEFAULT_PHYSICAL_CARD_SLOT,
  RECTIFIED_SLOT_HEIGHT,
  RECTIFIED_SLOT_WIDTH,
  extractRectifiedSlotImageData,
  rectifyQuadFromRgbaImageData,
  type PhysicalCardSlotConfig,
} from './ar/cardSlotRecognition';
import type {
  CardSlotFrameObservation,
  VisibleCardObservation,
} from './phygitalScanCore';

export {
  CardScanDebouncer,
  CardSlotScannerStateMachine,
  MultiCardNumberTracker,
  type CardSlotFrameObservation,
  type CardSlotScannerState,
  type CardSlotStepResult,
  type MultiCardTrackerOptions,
  type MultiCardTrackerStepResult,
  type TrackedVisibleCard,
  type VisibleCardObservation,
  type VisibleCardQuadPoint,
} from './phygitalScanCore';

export interface PhysicalCardTemplate {
  code: string;
  /** Primary centered numeral dark-ink normalized feature vector (40x20) */
  vector: Float32Array;
  /** Normalized Sobel edge structure vector of the centered numeral band (40x20) */
  edgeVector: Float32Array;
  /** Individual 3-digit slot normalized ink vectors (14x18 each) */
  digitVectors: readonly [Float32Array, Float32Array, Float32Array];
  /** Bottom APIR-APIR-XXX band dark-ink normalized feature vector (40x8) */
  footerVector: Float32Array;
}

export interface CardFrameMatch {
  code: string;
  confidence: number;
  margin: number;
}

export interface FullFrameCardScanResult {
  detections: VisibleCardObservation[];
  candidateCount: number;
  uncertainCount: number;
}

export interface ApirPhygitalBridgeApi {
  scanCard: (code: string) => boolean;
  setArucoZone?: (
    quadNormalized: readonly [
      { x: number; y: number },
      { x: number; y: number },
      { x: number; y: number },
      { x: number; y: number },
    ],
    detectedIds?: readonly (0 | 1 | 2 | 3)[]
  ) => void;
  clearArucoZone?: () => void;
  recalibrate?: () => void;
  getCalibrationState?: () => {
    status: BoardCalibrationStatus;
    boardConfig: PhysicalBoardConfig;
    calibratedQuadNormalized:
      | readonly [
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
        ]
      | null;
    movementWarningReason: string | null;
  };
  getState: () => {
    phase: string;
    pearls: number;
    handCodes: (string | null)[];
    activePickupCode: string | null;
    stagedCodes?: string[];
    trackedVisibleCodes?: string[];
    arucoLocked?: boolean;
    arucoDetectedIds?: (0 | 1 | 2 | 3)[];
    calibrationStatus?: BoardCalibrationStatus;
    viewportStage?: 'ar_prep' | 'digital_battle';
    pendingConfirmation?: {
      cardId: string;
      cardCode?: string;
      cost: number;
      affordable: boolean;
      canConfirmDeploy: boolean;
    } | null;
  } | null;
  triggerArEffect?: (code?: string) => boolean;
  confirmPendingDeploy?: () => boolean;
  cancelPendingDeploy?: () => void;
}

declare global {
  interface Window {
    apirPhygitalBridge?: ApirPhygitalBridgeApi;
  }
}

const TEMPLATE_W = 40;
const TEMPLATE_H = 20;
const DIGIT_W = 14;
const DIGIT_H = 18;
const FOOTER_W = 40;
const FOOTER_H = 8;

const MIN_CONFIDENCE = 0.5;
const MIN_MARGIN = 0.04;
const MIN_PRESENT_STD_LUMA = 12;
const MIN_PRESENT_EDGE_MEAN = 6.5;
// Higher resolution & higher candidate budget so 1.0" x 1.5" physical cards stay crisp from 25.5 cm above
const ANALYSIS_MAX_WIDTH = 720;
const MAX_CANDIDATES_TO_EVALUATE = 18;

function normalizeZeroMeanUnit(vec: Float32Array): Float32Array | null {
  const len = vec.length;
  let sum = 0;
  for (let i = 0; i < len; i++) sum += vec[i];
  const mean = sum / len;

  let normSq = 0;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const centered = vec[i] - mean;
    out[i] = centered;
    normSq += centered * centered;
  }
  if (normSq < 1e-3) return null;
  const invNorm = 1 / Math.sqrt(normSq);
  for (let i = 0; i < len; i++) {
    out[i] *= invNorm;
  }
  return out;
}

function extractBandFeatures(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  cropXFrac: number,
  cropYFrac: number,
  cropWFrac: number,
  cropHFrac: number,
  outW: number,
  outH: number
): { ink: Float32Array; edge: Float32Array } | null {
  const len = outW * outH;
  const lumas = new Float32Array(len);
  let lumaSum = 0;

  for (let oy = 0; oy < outH; oy++) {
    const sy = Math.min(
      imgH - 1,
      Math.max(0, Math.round((cropYFrac + ((oy + 0.5) / outH) * cropHFrac) * imgH))
    );
    for (let ox = 0; ox < outW; ox++) {
      const sx = Math.min(
        imgW - 1,
        Math.max(0, Math.round((cropXFrac + ((ox + 0.5) / outW) * cropWFrac) * imgW))
      );
      const p = (sy * imgW + sx) * 4;
      const luma = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
      const idx = oy * outW + ox;
      lumas[idx] = luma;
      lumaSum += luma;
    }
  }

  const meanLuma = lumaSum / len;
  const rawInk = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    rawInk[i] = Math.max(0, meanLuma - lumas[i]);
  }
  // Light 3x3 binomial smoothing tolerates 1-2px perspective/camera jitter without losing digit identity
  const smoothInk = new Float32Array(len);
  for (let y = 0; y < outH; y++) {
    const ym = y > 0 ? y - 1 : y;
    const yp = y + 1 < outH ? y + 1 : y;
    for (let x = 0; x < outW; x++) {
      const xm = x > 0 ? x - 1 : x;
      const xp = x + 1 < outW ? x + 1 : x;
      smoothInk[y * outW + x] =
        (rawInk[y * outW + x] * 4 +
          rawInk[ym * outW + x] +
          rawInk[yp * outW + x] +
          rawInk[y * outW + xm] +
          rawInk[y * outW + xp]) *
        0.125;
    }
  }
  const ink = normalizeZeroMeanUnit(smoothInk);
  if (!ink) return null;

  const rawEdge = new Float32Array(len);
  for (let y = 1; y < outH - 1; y++) {
    for (let x = 1; x < outW - 1; x++) {
      const idx = y * outW + x;
      const gx = lumas[idx + 1] - lumas[idx - 1];
      const gy = lumas[idx + outW] - lumas[idx - outW];
      rawEdge[idx] = Math.hypot(gx, gy);
    }
  }
  const edge = normalizeZeroMeanUnit(rawEdge) ?? new Float32Array(len);
  return { ink, edge };
}

/**
 * Builds a feature template for one physical card code (`001`–`030`) directly from RGBA pixels.
 * Shared between runtime image loading and automated tests.
 */
export function buildPhysicalCardTemplateFromRgba(
  code: string,
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number
): PhysicalCardTemplate | null {
  if (imgW < 20 || imgH < 28) return null;

  const primary = extractBandFeatures(
    rgba,
    imgW,
    imgH,
    0.09,
    0.32,
    0.82,
    0.28,
    TEMPLATE_W,
    TEMPLATE_H
  );
  if (!primary) return null;

  const d0 = extractBandFeatures(rgba, imgW, imgH, 0.1, 0.33, 0.27, 0.26, DIGIT_W, DIGIT_H);
  const d1 = extractBandFeatures(rgba, imgW, imgH, 0.365, 0.33, 0.27, 0.26, DIGIT_W, DIGIT_H);
  const d2 = extractBandFeatures(rgba, imgW, imgH, 0.63, 0.33, 0.27, 0.26, DIGIT_W, DIGIT_H);

  const footer = extractBandFeatures(
    rgba,
    imgW,
    imgH,
    0.07,
    0.89,
    0.86,
    0.095,
    FOOTER_W,
    FOOTER_H
  );

  const emptyDigit = () => new Float32Array(DIGIT_W * DIGIT_H);
  return {
    code,
    vector: primary.ink,
    edgeVector: primary.edge,
    digitVectors: [
      d0?.ink ?? emptyDigit(),
      d1?.ink ?? emptyDigit(),
      d2?.ink ?? emptyDigit(),
    ],
    footerVector: footer?.ink ?? new Float32Array(FOOTER_W * FOOTER_H),
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

let cachedTemplatesPromise: Promise<PhysicalCardTemplate[]> | null = null;

export function loadPhysicalCardTemplates(): Promise<PhysicalCardTemplate[]> {
  if (typeof document === 'undefined') return Promise.resolve([]);
  if (cachedTemplatesPromise) return cachedTemplatesPromise;

  cachedTemplatesPromise = (async () => {
    const canvas = document.createElement('canvas');
    canvas.width = RECTIFIED_SLOT_WIDTH;
    canvas.height = RECTIFIED_SLOT_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    const templates: PhysicalCardTemplate[] = [];
    for (const code of PHYSICAL_CARD_CODES) {
      const url = getPhysicalCardImageUrl(code);
      if (!url) continue;
      try {
        const img = await loadImageElement(url);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (w <= 0 || h <= 0) continue;

        ctx.clearRect(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
        ctx.drawImage(img, 0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
        const imgData = ctx.getImageData(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
        const tmpl = buildPhysicalCardTemplateFromRgba(
          code,
          imgData.data,
          RECTIFIED_SLOT_WIDTH,
          RECTIFIED_SLOT_HEIGHT
        );
        if (tmpl) templates.push(tmpl);
      } catch {
        // Ignore single broken asset and keep remaining templates
      }
    }
    return templates;
  })();

  return cachedTemplatesPromise;
}

function dotProduct(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/**
 * Hue-agnostic card-likeness check across all Card Number theme palettes
 * (gold/yellow 001, lavender/pink 002/020, sky-blue 003/015, mint-green 004/028).
 * Distinguishes empty mats, hands, and cluttered desk items from printed Apir cards.
 */
function inspectSlotCardPresence(imgData: ImageData): {
  cardPresent: boolean;
  looksLikeCard: boolean;
} {
  const { width, height, data } = imgData;
  const total = width * height;
  const lumas = new Float32Array(total);

  let sumLuma = 0;
  let brightPixels = 0;

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const luma = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    lumas[i] = luma;
    sumLuma += luma;
    if (luma >= 95) {
      brightPixels += 1;
    }
  }

  const meanLuma = sumLuma / total;
  let varSum = 0;
  for (let i = 0; i < total; i++) {
    const d = lumas[i] - meanLuma;
    varSum += d * d;
  }
  const stdLuma = Math.sqrt(varSum / total);

  let edgeSum = 0;
  let edgeCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx = lumas[idx + 1] - lumas[idx - 1];
      const gy = lumas[idx + width] - lumas[idx - width];
      edgeSum += Math.abs(gx) + Math.abs(gy);
      edgeCount += 1;
    }
  }
  const edgeMean = edgeSum / Math.max(1, edgeCount);

  // Measure contrast between the card background bands and the center 3-digit ink region
  let bodySum = 0;
  let bodyCount = 0;
  const yBodyTop1 = Math.floor(height * 0.14);
  const yBodyTop2 = Math.floor(height * 0.29);
  const yBodyBot1 = Math.floor(height * 0.64);
  const yBodyBot2 = Math.floor(height * 0.82);
  const xMin = Math.floor(width * 0.14);
  const xMax = Math.floor(width * 0.86);

  for (let y = yBodyTop1; y < yBodyTop2; y++) {
    for (let x = xMin; x < xMax; x++) {
      bodySum += lumas[y * width + x];
      bodyCount += 1;
    }
  }
  for (let y = yBodyBot1; y < yBodyBot2; y++) {
    for (let x = xMin; x < xMax; x++) {
      bodySum += lumas[y * width + x];
      bodyCount += 1;
    }
  }
  const bodyMean = bodyCount > 0 ? bodySum / bodyCount : meanLuma;

  let centerInkCount = 0;
  let centerTotal = 0;
  const cy1 = Math.floor(height * 0.31);
  const cy2 = Math.floor(height * 0.61);
  const cx1 = Math.floor(width * 0.08);
  const cx2 = Math.floor(width * 0.92);
  const inkCutoff = Math.max(18, bodyMean - 22);

  for (let y = cy1; y < cy2; y++) {
    for (let x = cx1; x < cx2; x++) {
      const l = lumas[y * width + x];
      if (l < inkCutoff) centerInkCount += 1;
      centerTotal += 1;
    }
  }
  const centerInkFrac = centerTotal > 0 ? centerInkCount / centerTotal : 0;
  const brightFrac = brightPixels / total;

  const cardPresent = stdLuma >= MIN_PRESENT_STD_LUMA && edgeMean >= MIN_PRESENT_EDGE_MEAN;
  const looksLikeCard =
    cardPresent &&
    brightFrac >= 0.22 &&
    centerInkFrac >= 0.04 &&
    centerInkFrac <= 0.72;

  return { cardPresent, looksLikeCard };
}

function matchRectifiedPatchAgainstTemplates(
  imgData: ImageData,
  templates: readonly PhysicalCardTemplate[]
): {
  bestCode: string | null;
  bestScore: number;
  margin: number;
} {
  const cropCandidates = [
    { x: 0.09, y: 0.32, w: 0.82, h: 0.28 },
    { x: 0.09, y: 0.285, w: 0.82, h: 0.28 },
    { x: 0.09, y: 0.355, w: 0.82, h: 0.28 },
    { x: 0.065, y: 0.32, w: 0.82, h: 0.28 },
    { x: 0.115, y: 0.32, w: 0.82, h: 0.28 },
    { x: 0.12, y: 0.335, w: 0.76, h: 0.25 },
    { x: 0.06, y: 0.3, w: 0.88, h: 0.31 },
  ];

  const footer = extractBandFeatures(
    imgData.data,
    imgData.width,
    imgData.height,
    0.07,
    0.89,
    0.86,
    0.095,
    FOOTER_W,
    FOOTER_H
  );

  let topBestCode: string | null = null;
  let topBestScore = -1;
  let topMargin = 0;

  for (const crop of cropCandidates) {
    const feat = extractBandFeatures(
      imgData.data,
      imgData.width,
      imgData.height,
      crop.x,
      crop.y,
      crop.w,
      crop.h,
      TEMPLATE_W,
      TEMPLATE_H
    );
    if (!feat) continue;

    const d0 = extractBandFeatures(
      imgData.data,
      imgData.width,
      imgData.height,
      crop.x + crop.w * 0.01,
      crop.y + crop.h * 0.03,
      crop.w * 0.33,
      crop.h * 0.94,
      DIGIT_W,
      DIGIT_H
    );
    const d1 = extractBandFeatures(
      imgData.data,
      imgData.width,
      imgData.height,
      crop.x + crop.w * 0.335,
      crop.y + crop.h * 0.03,
      crop.w * 0.33,
      crop.h * 0.94,
      DIGIT_W,
      DIGIT_H
    );
    const d2 = extractBandFeatures(
      imgData.data,
      imgData.width,
      imgData.height,
      crop.x + crop.w * 0.66,
      crop.y + crop.h * 0.03,
      crop.w * 0.33,
      crop.h * 0.94,
      DIGIT_W,
      DIGIT_H
    );

    let bestCode = '';
    let bestScore = -1;
    let secondScore = -1;

    for (let t = 0; t < templates.length; t++) {
      const tmpl = templates[t];
      const inkScore = dotProduct(feat.ink, tmpl.vector);
      const edgeScore = dotProduct(feat.edge, tmpl.edgeVector);
      const footerScore = footer ? dotProduct(footer.ink, tmpl.footerVector) : inkScore;

      let digitScoreSum = 0;
      let digitCount = 0;
      if (d0) {
        digitScoreSum += dotProduct(d0.ink, tmpl.digitVectors[0]);
        digitCount += 1;
      }
      if (d1) {
        digitScoreSum += dotProduct(d1.ink, tmpl.digitVectors[1]);
        digitCount += 1;
      }
      if (d2) {
        digitScoreSum += dotProduct(d2.ink, tmpl.digitVectors[2]);
        digitCount += 1;
      }
      const avgDigitScore = digitCount > 0 ? digitScoreSum / digitCount : inkScore;

      const combined =
        0.42 * inkScore + 0.16 * edgeScore + 0.14 * footerScore + 0.28 * avgDigitScore;

      if (combined > bestScore) {
        secondScore = bestScore;
        bestScore = combined;
        bestCode = tmpl.code;
      } else if (combined > secondScore) {
        secondScore = combined;
      }
    }

    const margin = bestScore - Math.max(0, secondScore);
    if (bestScore > topBestScore) {
      topBestScore = bestScore;
      topBestCode = bestCode || null;
      topMargin = margin;
    }
  }

  return {
    bestCode: topBestCode,
    bestScore: topBestScore,
    margin: topMargin,
  };
}

function rotateImageData180(img: ImageData): ImageData {
  const { width, height, data } = img;
  const out = new Uint8ClampedArray(data.length);
  const total = width * height;
  for (let i = 0; i < total; i++) {
    const src = (total - 1 - i) * 4;
    const dst = i * 4;
    out[dst] = data[src];
    out[dst + 1] = data[src + 1];
    out[dst + 2] = data[src + 2];
    out[dst + 3] = data[src + 3];
  }
  return { width, height, data: out, colorSpace: 'srgb' } as ImageData;
}

function rotateQuadCorners180(
  quad: readonly [Point2D, Point2D, Point2D, Point2D]
): [Point2D, Point2D, Point2D, Point2D] {
  return [quad[2], quad[3], quad[0], quad[1]];
}

interface CandidateQuad {
  quadNorm: [Point2D, Point2D, Point2D, Point2D];
  centerNorm: Point2D;
  priority: number;
  allow90DegreeSpin: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function quadAreaNorm(q: readonly [Point2D, Point2D, Point2D, Point2D]): number {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) * 0.5;
}

function makePortraitQuadFromCenterAndAxes(
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  halfW: number,
  halfH: number,
  sw: number,
  sh: number
): [Point2D, Point2D, Point2D, Point2D] {
  const mk = (sx: number, sy: number): Point2D => ({
    x: clamp01((cx + sx * halfW * ux + sy * halfH * vx) / sw),
    y: clamp01((cy + sx * halfW * uy + sy * halfH * vy) / sh),
  });
  return [mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)];
}

/**
 * Locates candidate card regions anywhere in a camera frame across arbitrary angles,
 * scales, and positions using:
 *   1. Bright pastel card-body segmentation with PCA oriented boxes (works on dark/wood mats)
 *   2. Bold dark-ink numeral cluster anchoring (works on bright/white/textured surfaces too)
 */
function proposeFullFrameCardQuads(
  rgba: Uint8ClampedArray,
  sw: number,
  sh: number
): CandidateQuad[] {
  const total = sw * sh;
  const luma = new Float32Array(total);
  const sat = new Float32Array(total);
  let globalSum = 0;

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    luma[i] = l;
    globalSum += l;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    sat[i] = maxC - minC;
  }
  const globalMean = globalSum / total;

  // Integral image for O(1) local background mean luminance
  const iw = sw + 1;
  const integral = new Float64Array(iw * (sh + 1));
  for (let y = 0; y < sh; y++) {
    let rowSum = 0;
    const yOff = y * sw;
    const iRow = (y + 1) * iw;
    const pRow = y * iw;
    for (let x = 0; x < sw; x++) {
      rowSum += luma[yOff + x];
      integral[iRow + x + 1] = integral[pRow + x + 1] + rowSum;
    }
  }

  const boxMean = (x: number, y: number, r: number): number => {
    const x0 = x - r < 0 ? 0 : x - r;
    const y0 = y - r < 0 ? 0 : y - r;
    const x1 = x + r >= sw ? sw - 1 : x + r;
    const y1 = y + r >= sh ? sh - 1 : y + r;
    const area = (x1 - x0 + 1) * (y1 - y0 + 1);
    const sum =
      integral[(y1 + 1) * iw + (x1 + 1)] -
      integral[y0 * iw + (x1 + 1)] -
      integral[(y1 + 1) * iw + x0] +
      integral[y0 * iw + x0];
    return sum / area;
  };

  const proposals: CandidateQuad[] = [];
  const bgRad = Math.max(10, Math.round(Math.min(sw, sh) * 0.12));

  // --- Pass 1: Finer Grid Bright-Card Surface Components (tuned for 1.0"x1.5" cards at 25.5 cm) ---
  const step = Math.max(2, Math.round(sw / 320));
  const sampleOffset = step >> 1;
  const gw = Math.ceil(sw / step);
  const gh = Math.ceil(sh / step);
  const gTotal = gw * gh;
  const brightMask = new Uint8Array(gTotal);
  const inkMask = new Uint8Array(gTotal);

  for (let gy = 0; gy < gh; gy++) {
    const y = Math.min(sh - 1, gy * step + (step >> 1));
    for (let gx = 0; gx < gw; gx++) {
      const x = Math.min(sw - 1, gx * step + (step >> 1));
      const idx = y * sw + x;
      const l = luma[idx];
      const localM = boxMean(x, y, bgRad);
      const gIdx = gy * gw + gx;

      // Bright pastel card body vs surrounding tabletop
      if (l >= Math.max(85, globalMean * 0.72) && (l >= localM - 6 || sat[idx] >= 18)) {
        brightMask[gIdx] = 1;
      }
      // Strong dark ink pixels (digits '001'..'030' inside bright card)
      if (localM - l >= 28 && l <= 165) {
        inkMask[gIdx] = 1;
      }
    }
  }

  // Morphologically bridge 1-cell gaps inside dark digits so '0','0','1' connect into one triplet
  const inkDilated = new Uint8Array(gTotal);
  const inkSpread = Math.max(1, Math.round(gw / 78));
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      if (!inkMask[gy * gw + gx]) continue;
      const y0 = Math.max(0, gy - inkSpread);
      const y1 = Math.min(gh - 1, gy + inkSpread);
      const x0 = Math.max(0, gx - inkSpread * 2);
      const x1 = Math.min(gw - 1, gx + inkSpread * 2);
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          inkDilated[yy * gw + xx] = 1;
        }
      }
    }
  }

  // BFS helper on grid
  const queue = new Int32Array(gTotal);
  const visitedBright = new Uint8Array(gTotal);
  const minBrightCells = Math.max(8, Math.round(gTotal * 0.0022));
  const maxBrightCells = Math.round(gTotal * 0.65);

  for (let start = 0; start < gTotal; start++) {
    if (!brightMask[start] || visitedBright[start]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visitedBright[start] = 1;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % gw;
      const cy = (cur / gw) | 0;
      if (cx > 0 && brightMask[cur - 1] && !visitedBright[cur - 1]) {
        visitedBright[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (cx + 1 < gw && brightMask[cur + 1] && !visitedBright[cur + 1]) {
        visitedBright[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (cy > 0 && brightMask[cur - gw] && !visitedBright[cur - gw]) {
        visitedBright[cur - gw] = 1;
        queue[tail++] = cur - gw;
      }
      if (cy + 1 < gh && brightMask[cur + gw] && !visitedBright[cur + gw]) {
        visitedBright[cur + gw] = 1;
        queue[tail++] = cur + gw;
      }
    }

    if (tail < minBrightCells || tail > maxBrightCells) continue;

    // PCA oriented bounding box of bright card blob using exact sampled cell centers
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      sx += (c % gw) * step + sampleOffset;
      sy += ((c / gw) | 0) * step + sampleOffset;
    }
    const mx = sx / tail;
    const my = sy / tail;

    let cxx = 0;
    let cyy = 0;
    let cxy = 0;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      const dx = (c % gw) * step + sampleOffset - mx;
      const dy = ((c / gw) | 0) * step + sampleOffset - my;
      cxx += dx * dx;
      cyy += dy * dy;
      cxy += dx * dy;
    }
    const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
    let u1x = Math.cos(angle);
    let u1y = Math.sin(angle);
    let u2x = -u1y;
    let u2y = u1x;

    let min1 = Infinity;
    let max1 = -Infinity;
    let min2 = Infinity;
    let max2 = -Infinity;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      const dx = (c % gw) * step + sampleOffset - mx;
      const dy = ((c / gw) | 0) * step + sampleOffset - my;
      const p1 = dx * u1x + dy * u1y;
      const p2 = dx * u2x + dy * u2y;
      if (p1 < min1) min1 = p1;
      if (p1 > max1) max1 = p1;
      if (p2 < min2) min2 = p2;
      if (p2 > max2) max2 = p2;
    }

    const span1 = max1 - min1 + step;
    const span2 = max2 - min2 + step;
    const shortSpan = Math.min(span1, span2);
    const longSpan = Math.max(span1, span2);
    if (shortSpan < 10 || longSpan < 14) continue;
    const aspect = shortSpan / longSpan;
    if (aspect < 0.38 || aspect > 0.94) continue;

    // Compute true oriented box center BEFORE swapping u1/u2 axes
    const c1 = (min1 + max1) * 0.5;
    const c2 = (min2 + max2) * 0.5;
    const centerPxX = mx + c1 * u1x + c2 * u2x;
    const centerPxY = my + c1 * u1y + c2 * u2y;

    // Make axis u = short (width), v = long (height) for portrait orientation
    if (span1 > span2) {
      const tx = u1x;
      const ty = u1y;
      u1x = u2x;
      u1y = u2y;
      u2x = -tx;
      u2y = -ty;
    }

    // Ensure v points downward (+y) when vertical
    if (u2y < 0) {
      u2x = -u2x;
      u2y = -u2y;
      u1x = -u1x;
      u1y = -u1y;
    }

    const quadNorm = makePortraitQuadFromCenterAndAxes(
      centerPxX,
      centerPxY,
      u1x,
      u1y,
      u2x,
      u2y,
      shortSpan * 0.5,
      longSpan * 0.5,
      sw,
      sh
    );
    const area = quadAreaNorm(quadNorm);
    if (area >= 0.0022 && area <= 0.72) {
      proposals.push({
        quadNorm,
        centerNorm: { x: clamp01(centerPxX / sw), y: clamp01(centerPxY / sh) },
        priority: 2 + Math.min(1, area * 4),
        allow90DegreeSpin: aspect > 0.78,
      });
    }
  }

  // --- Pass 2: Dark-Ink Numeral Triplet Anchors ---
  const visitedInk = new Uint8Array(gTotal);
  const minInkCells = Math.max(3, Math.round(gTotal * 0.0005));
  const maxInkCells = Math.round(gTotal * 0.16);

  for (let start = 0; start < gTotal; start++) {
    if (!inkDilated[start] || visitedInk[start]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visitedInk[start] = 1;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % gw;
      const cy = (cur / gw) | 0;
      if (cx > 0 && inkDilated[cur - 1] && !visitedInk[cur - 1]) {
        visitedInk[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (cx + 1 < gw && inkDilated[cur + 1] && !visitedInk[cur + 1]) {
        visitedInk[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (cy > 0 && inkDilated[cur - gw] && !visitedInk[cur - gw]) {
        visitedInk[cur - gw] = 1;
        queue[tail++] = cur - gw;
      }
      if (cy + 1 < gh && inkDilated[cur + gw] && !visitedInk[cur + gw]) {
        visitedInk[cur + gw] = 1;
        queue[tail++] = cur + gw;
      }
    }

    if (tail < minInkCells || tail > maxInkCells) continue;

    let rawInkCount = 0;
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      if (!inkMask[c]) continue;
      rawInkCount += 1;
      sx += (c % gw) * step + sampleOffset;
      sy += ((c / gw) | 0) * step + sampleOffset;
    }
    if (rawInkCount < 3) continue;

    const mx = sx / rawInkCount;
    const my = sy / rawInkCount;

    let cxx = 0;
    let cyy = 0;
    let cxy = 0;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      if (!inkMask[c]) continue;
      const dx = (c % gw) * step + sampleOffset - mx;
      const dy = ((c / gw) | 0) * step + sampleOffset - my;
      cxx += dx * dx;
      cyy += dy * dy;
      cxy += dx * dy;
    }

    const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
    let ux = Math.cos(angle);
    let uy = Math.sin(angle);
    let vx = -uy;
    let vy = ux;

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < tail; i++) {
      const c = queue[i];
      if (!inkMask[c]) continue;
      const dx = (c % gw) * step + sampleOffset - mx;
      const dy = ((c / gw) | 0) * step + sampleOffset - my;
      const pu = dx * ux + dy * uy;
      const pv = dx * vx + dy * vy;
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }

    const spanU = maxU - minU + step;
    const spanV = maxV - minV + step;
    if (spanU < 7 || spanV < 4) continue;
    const inkRatio = spanU / Math.max(3, spanV);
    if (inkRatio < 1.02 || inkRatio > 4.4) continue;

    // Make cross-product u × v positive (right-handed screen coords)
    if (ux * vy - uy * vx < 0) {
      vx = -vx;
      vy = -vy;
    }

    // Center of 1.0" x 1.5" card sits ~0.04 * cardH below the numeral band center along +v
    const estCardW = Math.max(spanU / 0.78, spanV / 0.18);
    const estCardH = estCardW * 1.5;
    const cx = mx + ((minU + maxU) * 0.5) * ux + ((minV + maxV) * 0.5) * vx;
    const cy = my + ((minU + maxU) * 0.5) * uy + ((minV + maxV) * 0.5) * vy;

    for (const dir of [1, -1] as const) {
      const du = ux * dir;
      const duy = uy * dir;
      const dvx = vx * dir;
      const dvy = vy * dir;
      const shiftedCx = cx + dvx * (0.04 * estCardH);
      const shiftedCy = cy + dvy * (0.04 * estCardH);
      const quadNorm = makePortraitQuadFromCenterAndAxes(
        shiftedCx,
        shiftedCy,
        du,
        duy,
        dvx,
        dvy,
        estCardW * 0.52,
        estCardH * 0.52,
        sw,
        sh
      );
      const area = quadAreaNorm(quadNorm);
      if (area >= 0.0022 && area <= 0.72) {
        proposals.push({
          quadNorm,
          centerNorm: { x: clamp01(shiftedCx / sw), y: clamp01(shiftedCy / sh) },
          priority: 1 + Math.min(1, rawInkCount / 60),
          allow90DegreeSpin: false,
        });
      }
    }
  }

  // Sort by priority & deduplicate close centers (tightened to 0.048 so side-by-side 1"x1.5" slots never merge)
  proposals.sort((a, b) => b.priority - a.priority);
  const kept: CandidateQuad[] = [];
  for (const prop of proposals) {
    let duplicate = false;
    for (const k of kept) {
      const dist = Math.hypot(
        prop.centerNorm.x - k.centerNorm.x,
        prop.centerNorm.y - k.centerNorm.y
      );
      if (dist < 0.048) {
        duplicate = true;
        break;
      }
    }
    if (!duplicate) {
      kept.push(prop);
      if (kept.length >= MAX_CANDIDATES_TO_EVALUATE) break;
    }
  }

  return kept;
}

function rotateImageData90CW(img: ImageData): ImageData {
  const { width, height, data } = img;
  const outW = height;
  const outH = width;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const nx = height - 1 - y;
      const ny = x;
      const dst = (ny * outW + nx) * 4;
      out[dst] = data[src];
      out[dst + 1] = data[src + 1];
      out[dst + 2] = data[src + 2];
      out[dst + 3] = data[src + 3];
    }
  }
  return { width: outW, height: outH, data: out, colorSpace: 'srgb' } as ImageData;
}

function evaluateRectifiedPatchOrientations(
  patch: ImageData,
  quadNorm: readonly [Point2D, Point2D, Point2D, Point2D],
  templates: readonly PhysicalCardTemplate[],
  allow90DegreeSpin: boolean
): {
  observation: VisibleCardObservation | null;
  looksLikeUncertainCard: boolean;
} {
  const orientationPatches: Array<{
    img: ImageData;
    quad: readonly [Point2D, Point2D, Point2D, Point2D];
  }> = [
    { img: patch, quad: quadNorm },
    { img: rotateImageData180(patch), quad: rotateQuadCorners180(quadNorm) },
  ];

  if (allow90DegreeSpin) {
    const rot90 = rotateImageData90CW(patch);
    orientationPatches.push({
      img: rot90,
      quad: [quadNorm[3], quadNorm[0], quadNorm[1], quadNorm[2]],
    });
    orientationPatches.push({
      img: rotateImageData180(rot90),
      quad: [quadNorm[1], quadNorm[2], quadNorm[3], quadNorm[0]],
    });
  }

  let bestObs: VisibleCardObservation | null = null;
  let sawCardLike = false;

  for (const candidate of orientationPatches) {
    const presence = inspectSlotCardPresence(candidate.img);
    if (!presence.looksLikeCard) continue;
    sawCardLike = true;

    const match = matchRectifiedPatchAgainstTemplates(candidate.img, templates);
    const confident =
      match.bestCode !== null &&
      match.bestScore >= MIN_CONFIDENCE &&
      match.margin >= MIN_MARGIN;

    if (confident && match.bestCode) {
      if (!bestObs || match.bestScore > bestObs.confidence) {
        const cx =
          (candidate.quad[0].x +
            candidate.quad[1].x +
            candidate.quad[2].x +
            candidate.quad[3].x) *
          0.25;
        const cy =
          (candidate.quad[0].y +
            candidate.quad[1].y +
            candidate.quad[2].y +
            candidate.quad[3].y) *
          0.25;
        bestObs = {
          code: match.bestCode,
          confidence: match.bestScore,
          margin: match.margin,
          quadNorm: candidate.quad,
          centerNorm: { x: cx, y: cy },
        };
      }
    }
  }

  return {
    observation: bestObs,
    looksLikeUncertainCard: !bestObs && sawCardLike,
  };
}

/**
 * Automatically detects and recognizes ALL valid physical cards (`001`–`030`)
 * anywhere inside an RGBA camera frame regardless of position, angle, orientation, or distance.
 */
export function analyzeImageDataForCards(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  templates: readonly PhysicalCardTemplate[]
): FullFrameCardScanResult {
  if (templates.length === 0 || width < 32 || height < 32) {
    return { detections: [], candidateCount: 0, uncertainCount: 0 };
  }

  const candidates = proposeFullFrameCardQuads(rgba, width, height);
  const byCode = new Map<string, VisibleCardObservation>();
  let uncertainCount = 0;

  for (const cand of candidates) {
    const rectified = rectifyQuadFromRgbaImageData(
      rgba,
      width,
      height,
      cand.quadNorm,
      RECTIFIED_SLOT_WIDTH,
      RECTIFIED_SLOT_HEIGHT
    );
    if (!rectified) continue;

    const res = evaluateRectifiedPatchOrientations(
      rectified,
      cand.quadNorm,
      templates,
      cand.allow90DegreeSpin
    );
    if (res.observation) {
      const prev = byCode.get(res.observation.code);
      if (!prev || res.observation.confidence > prev.confidence) {
        byCode.set(res.observation.code, res.observation);
      }
    } else if (res.looksLikeUncertainCard) {
      uncertainCount += 1;
    }
  }

  return {
    detections: Array.from(byCode.values()),
    candidateCount: candidates.length,
    uncertainCount,
  };
}

let fullFrameCanvas: HTMLCanvasElement | null = null;
let fullFrameCtx: CanvasRenderingContext2D | null = null;

/**
 * Captures the live camera feed and runs full-frame card detection + number recognition (`001`–`030`)
 * anywhere within the camera view without requiring a fixed physical slot.
 */
export function analyzeVideoFrameForCards(
  video: HTMLVideoElement,
  templates: readonly PhysicalCardTemplate[]
): FullFrameCardScanResult {
  if (
    templates.length === 0 ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return { detections: [], candidateCount: 0, uncertainCount: 0 };
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = vw > ANALYSIS_MAX_WIDTH ? ANALYSIS_MAX_WIDTH / vw : 1;
  const sw = Math.max(32, Math.round(vw * scale));
  const sh = Math.max(32, Math.round(vh * scale));

  if (!fullFrameCanvas) {
    fullFrameCanvas = document.createElement('canvas');
    fullFrameCtx = fullFrameCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!fullFrameCtx) {
    return { detections: [], candidateCount: 0, uncertainCount: 0 };
  }
  if (fullFrameCanvas.width !== sw || fullFrameCanvas.height !== sh) {
    fullFrameCanvas.width = sw;
    fullFrameCanvas.height = sh;
  }

  fullFrameCtx.drawImage(video, 0, 0, sw, sh);
  const frame = fullFrameCtx.getImageData(0, 0, sw, sh);
  return analyzeImageDataForCards(frame.data, sw, sh, templates);
}

/**
 * Legacy calibrated slot helper retained for callers/tests inspecting a specific slot quad.
 */
export function analyzeScanningSlotForCard(
  video: HTMLVideoElement,
  boardCoords: BoardCoordinateSystem | null,
  templates: readonly PhysicalCardTemplate[],
  slotConfig: PhysicalCardSlotConfig = DEFAULT_PHYSICAL_CARD_SLOT
): CardSlotFrameObservation {
  if (
    templates.length === 0 ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return {
      cardPresent: false,
      looksLikeCard: false,
      matchedCode: null,
      confidence: 0,
      margin: 0,
    };
  }

  const slotPatch = extractRectifiedSlotImageData(video, boardCoords, slotConfig);
  if (!slotPatch) {
    return {
      cardPresent: false,
      looksLikeCard: false,
      matchedCode: null,
      confidence: 0,
      margin: 0,
    };
  }

  const presence = inspectSlotCardPresence(slotPatch);
  if (!presence.cardPresent) {
    return {
      cardPresent: false,
      looksLikeCard: false,
      matchedCode: null,
      confidence: 0,
      margin: 0,
    };
  }

  if (!presence.looksLikeCard) {
    return {
      cardPresent: true,
      looksLikeCard: false,
      matchedCode: null,
      confidence: 0,
      margin: 0,
    };
  }

  const match = matchRectifiedPatchAgainstTemplates(slotPatch, templates);
  const confident =
    match.bestCode !== null &&
    match.bestScore >= MIN_CONFIDENCE &&
    match.margin >= MIN_MARGIN;

  return {
    cardPresent: true,
    looksLikeCard: true,
    matchedCode: confident ? match.bestCode : null,
    confidence: Math.max(0, match.bestScore),
    margin: Math.max(0, match.margin),
  };
}

let legacyScratchCanvas: HTMLCanvasElement | null = null;
let legacyScratchCtx: CanvasRenderingContext2D | null = null;

/**
 * Legacy helper scanning the center frame (preserved for callers without full-frame tracker).
 */
export function analyzeVideoFrameForCard(
  video: HTMLVideoElement,
  templates: readonly PhysicalCardTemplate[]
): CardFrameMatch | null {
  const full = analyzeVideoFrameForCards(video, templates);
  if (full.detections.length > 0) {
    const top = full.detections.reduce((a, b) => (b.confidence > a.confidence ? b : a));
    return {
      code: top.code,
      confidence: top.confidence,
      margin: top.margin,
    };
  }

  if (
    templates.length === 0 ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return null;
  }

  if (!legacyScratchCanvas) {
    legacyScratchCanvas = document.createElement('canvas');
    legacyScratchCanvas.width = RECTIFIED_SLOT_WIDTH;
    legacyScratchCanvas.height = RECTIFIED_SLOT_HEIGHT;
    legacyScratchCtx = legacyScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  const ctx = legacyScratchCtx;
  if (!ctx) return null;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const guideH = vh * 0.72;
  const guideW = Math.min(vw * 0.65, guideH * (5 / 7));
  const guideX = (vw - guideW) * 0.5;
  const guideY = (vh - guideH) * 0.5;

  ctx.clearRect(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
  ctx.drawImage(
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
  const imgData = ctx.getImageData(0, 0, RECTIFIED_SLOT_WIDTH, RECTIFIED_SLOT_HEIGHT);
  const presence = inspectSlotCardPresence(imgData);
  if (!presence.looksLikeCard) return null;

  const match = matchRectifiedPatchAgainstTemplates(imgData, templates);
  if (!match.bestCode || match.bestScore < MIN_CONFIDENCE || match.margin < MIN_MARGIN) {
    return null;
  }

  return {
    code: match.bestCode,
    confidence: match.bestScore,
    margin: match.margin,
  };
}
