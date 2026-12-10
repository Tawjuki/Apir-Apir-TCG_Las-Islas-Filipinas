import { BOARD_CORNER_MARKERS, buildArucoOriginalMatrix, type ArucoBit } from './aruco';
import { DICT_4X4_50_BYTES_ROT0, buildAruco4x4_50Matrix } from './arucoCardSheetPdf';
import { formatPhysicalCardCode } from './cardNumberFormat';

export interface Point2D {
  x: number;
  y: number;
}

export interface DetectedArucoMarker {
  markerId: 0 | 1 | 2 | 3;
  /** Canonical upright corners [TL, TR, BR, BL] in normalized [0..1] image coordinates */
  corners: readonly [Point2D, Point2D, Point2D, Point2D];
  center: Point2D;
  confidence: number;
  hammingDistance: number;
}

export interface DetectedCardArucoMarker {
  markerId: number;
  /** Physical card code ('001'..'030') corresponding to markerId + 1 */
  code: string;
  /** Canonical upright corners [TL, TR, BR, BL] in normalized [0..1] image coordinates */
  corners: readonly [Point2D, Point2D, Point2D, Point2D];
  center: Point2D;
  confidence: number;
  hammingDistance: number;
  angleRad: number;
}

export type ArucoDetectionMode = 'four_corner' | 'single_marker';

export interface ResolvedArucoZone {
  /** Normalized [0..1] video-space quad [TL, TR, BR, BL] */
  quad: readonly [Point2D, Point2D, Point2D, Point2D];
  detectedIds: readonly (0 | 1 | 2 | 3)[];
  inferredCount: number;
  modeUsed: '4-corner' | '3-corner-inferred' | '2-diagonal-inferred' | 'single-marker';
}

export interface ArucoFrameScanResult {
  markers: DetectedArucoMarker[];
  zone: ResolvedArucoZone | null;
}

export interface AllArucoFrameScanResult extends ArucoFrameScanResult {
  cardMarkers: DetectedCardArucoMarker[];
}

export interface HomographyMatrix3x3 {
  /** Row-major 3x3 entries [m00, m01, m02, m10, m11, m12, m20, m21, m22] */
  m: readonly [number, number, number, number, number, number, number, number, number];
}

interface MarkerPatternVariant {
  markerId: 0 | 1 | 2 | 3;
  rotation: 0 | 1 | 2 | 3;
  /** Row-major 25 inner bits (5x5), matching canonical rotated grid */
  bits: readonly ArucoBit[];
}

interface Card4x4PatternVariant {
  markerId: number;
  rotation: 0 | 1 | 2 | 3;
  /** Row-major 16 inner bits (4x4), matching canonical rotated grid */
  bits: readonly ArucoBit[];
}

function rotateInner5x5Clockwise(grid7x7: ArucoBit[][], times: number): ArucoBit[] {
  let cur: ArucoBit[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (__, c) => grid7x7[r + 1][c + 1])
  );
  const steps = ((times % 4) + 4) % 4;
  for (let s = 0; s < steps; s++) {
    const next: ArucoBit[][] = Array.from({ length: 5 }, () => Array<ArucoBit>(5).fill(0));
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        next[c][4 - r] = cur[r][c];
      }
    }
    cur = next;
  }
  const flat: ArucoBit[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      flat.push(cur[r][c]);
    }
  }
  return flat;
}

function rotateInner4x4Clockwise(grid6x6: ArucoBit[][], times: number): ArucoBit[] {
  let cur: ArucoBit[][] = Array.from({ length: 4 }, (_, r) =>
    Array.from({ length: 4 }, (__, c) => grid6x6[r + 1][c + 1])
  );
  const steps = ((times % 4) + 4) % 4;
  for (let s = 0; s < steps; s++) {
    const next: ArucoBit[][] = Array.from({ length: 4 }, () => Array<ArucoBit>(4).fill(0));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        next[c][3 - r] = cur[r][c];
      }
    }
    cur = next;
  }
  const flat: ArucoBit[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      flat.push(cur[r][c]);
    }
  }
  return flat;
}

const TARGET_PATTERN_VARIANTS: readonly MarkerPatternVariant[] = (() => {
  const out: MarkerPatternVariant[] = [];
  for (const spec of BOARD_CORNER_MARKERS) {
    const mat = buildArucoOriginalMatrix(spec.markerId);
    for (const rot of [0, 1, 2, 3] as const) {
      out.push({
        markerId: spec.markerId,
        rotation: rot,
        bits: rotateInner5x5Clockwise(mat, rot),
      });
    }
  }
  return out;
})();

const CARD_4X4_50_VARIANTS: readonly Card4x4PatternVariant[] = (() => {
  const out: Card4x4PatternVariant[] = [];
  for (let markerId = 0; markerId < DICT_4X4_50_BYTES_ROT0.length; markerId++) {
    const mat = buildAruco4x4_50Matrix(markerId);
    for (const rot of [0, 1, 2, 3] as const) {
      out.push({
        markerId,
        rotation: rot,
        bits: rotateInner4x4Clockwise(mat, rot),
      });
    }
  }
  return out;
})();

/**
 * Solves an 8x8 linear system Ax = b via Gaussian elimination with partial pivoting.
 */
function solveLinear8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-10) return null;

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const diag = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= diag;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-14) continue;
      for (let j = col; j <= n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes a 3x3 planar homography mapping 4 source points -> 4 destination points.
 */
export function computePlanarHomography(
  src: readonly [Point2D, Point2D, Point2D, Point2D],
  dst: readonly [Point2D, Point2D, Point2D, Point2D]
): HomographyMatrix3x3 | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const sol = solveLinear8x8(A, b);
  if (!sol) return null;
  for (let i = 0; i < 8; i++) {
    if (!Number.isFinite(sol[i])) return null;
  }

  return {
    m: [sol[0], sol[1], sol[2], sol[3], sol[4], sol[5], sol[6], sol[7], 1],
  };
}

export function applyHomography(h: HomographyMatrix3x3, pt: Point2D): Point2D | null {
  const m = h.m;
  const w = m[6] * pt.x + m[7] * pt.y + m[8];
  if (Math.abs(w) < 1e-9) return null;
  return {
    x: (m[0] * pt.x + m[1] * pt.y + m[2]) / w,
    y: (m[3] * pt.x + m[4] * pt.y + m[5]) / w,
  };
}

export function invertHomography(h: HomographyMatrix3x3): HomographyMatrix3x3 | null {
  const [a, b, c, d, e, f, g, k, i] = h.m;
  const A = e * i - f * k;
  const B = -(d * i - f * g);
  const C = d * k - e * g;
  const D = -(b * i - c * k);
  const E = a * i - c * g;
  const F = -(a * k - b * g);
  const G = b * f - c * e;
  const K = -(a * f - c * d);
  const I = a * e - b * d;

  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) return null;
  const invDet = 1 / det;

  return {
    m: [
      A * invDet,
      D * invDet,
      G * invDet,
      B * invDet,
      E * invDet,
      K * invDet,
      C * invDet,
      F * invDet,
      I * invDet,
    ],
  };
}

/**
 * Computes a CSS `matrix3d(...)` string that warps an element of size `(stageW, stageH)`
 * with `transform-origin: 0 0` onto the destination quad `[TL, TR, BR, BL]` in viewport pixels.
 */
export function buildCssMatrix3dForQuad(
  stageW: number,
  stageH: number,
  dstQuadPx: readonly [Point2D, Point2D, Point2D, Point2D]
): { cssTransform: string; forward: HomographyMatrix3x3; inverse: HomographyMatrix3x3 } | null {
  if (stageW <= 0 || stageH <= 0) return null;
  const src: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: stageW, y: 0 },
    { x: stageW, y: stageH },
    { x: 0, y: stageH },
  ];
  const forward = computePlanarHomography(src, dstQuadPx);
  if (!forward) return null;
  const inverse = invertHomography(forward);
  if (!inverse) return null;

  const [a, b, c, d, e, f, g, h, one] = forward.m;
  // Column-major 4x4 matrix3d mapping (x, y, 0, 1) -> (ax+by+c, dx+ey+f, 0, gx+hy+1)
  const vals = [a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, one];
  const cssTransform = `matrix3d(${vals.map((v) => v.toFixed(7)).join(', ')})`;
  return { cssTransform, forward, inverse };
}

function cross2D(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function computeConvexHull(points: Point2D[]): Point2D[] {
  if (points.length <= 3) return points.slice();
  const sorted = points
    .slice()
    .sort((p1, p2) => (p1.x !== p2.x ? p1.x - p2.x : p1.y - p2.y));

  const lower: Point2D[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    while (lower.length >= 2 && cross2D(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Point2D[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross2D(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function polygonArea(pts: readonly Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

function simplifyHullToQuad(
  hull: Point2D[],
  minEdgePx = 8
): [Point2D, Point2D, Point2D, Point2D] | null {
  if (hull.length < 4) return null;
  const poly = hull.slice();

  while (poly.length > 4) {
    let minArea = Infinity;
    let minIdx = 0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const prev = poly[(i - 1 + n) % n];
      const cur = poly[i];
      const next = poly[(i + 1) % n];
      const triArea = Math.abs(cross2D(prev, cur, next)) * 0.5;
      if (triArea < minArea) {
        minArea = triArea;
        minIdx = i;
      }
    }
    poly.splice(minIdx, 1);
  }

  // Ensure clockwise order in image coordinates (y-down -> cross2D(0,1,2) > 0)
  if (cross2D(poly[0], poly[1], poly[2]) < 0) {
    poly.reverse();
  }

  // Validate minimum edge lengths and convexity
  for (let i = 0; i < 4; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % 4];
    const c = poly[(i + 2) % 4];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minEdgePx) return null;
    if (cross2D(a, b, c) <= 0) return null;
  }

  return [poly[0], poly[1], poly[2], poly[3]];
}

function sampleLumaBilinear(
  luma: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number
): number {
  const cx = Math.max(0, Math.min(w - 1.001, x));
  const cy = Math.max(0, Math.min(h - 1.001, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;

  const v00 = luma[y0 * w + x0];
  const v10 = luma[y0 * w + x1];
  const v01 = luma[y1 * w + x0];
  const v11 = luma[y1 * w + x1];

  const top = v00 + (v10 - v00) * fx;
  const bot = v01 + (v11 - v01) * fx;
  return top + (bot - top) * fy;
}

const CANONICAL_MARKER_SRC: readonly [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0, y: 0 },
  { x: 7, y: 0 },
  { x: 7, y: 7 },
  { x: 0, y: 7 },
];

function decodeCandidateQuad(
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  luma: Uint8Array,
  w: number,
  h: number
): DetectedArucoMarker | null {
  const homography = computePlanarHomography(CANONICAL_MARKER_SRC, quad);
  if (!homography) return null;

  // Sample all 49 cells (7x7) using a 3x3 subgrid per cell for noise resistance
  const cellValues = new Float32Array(49);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      let acc = 0;
      let count = 0;
      for (const oy of [0.3, 0.5, 0.7]) {
        for (const ox of [0.3, 0.5, 0.7]) {
          const p = applyHomography(homography, { x: c + ox, y: r + oy });
          if (!p) return null;
          acc += sampleLumaBilinear(luma, w, h, p.x, p.y);
          count++;
        }
      }
      cellValues[r * 7 + c] = acc / count;
    }
  }

  // Border cells (24 outer cells) must be dark black
  let borderSum = 0;
  let borderCount = 0;
  let innerMin = 255;
  let innerMax = 0;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const val = cellValues[r * 7 + c];
      if (r === 0 || r === 6 || c === 0 || c === 6) {
        borderSum += val;
        borderCount++;
      } else {
        if (val < innerMin) innerMin = val;
        if (val > innerMax) innerMax = val;
      }
    }
  }
  const borderMean = borderSum / borderCount;

  // Sample white quiet-zone ring just outside [0..7]
  let quietSum = 0;
  let quietCount = 0;
  const quietCoords: readonly Point2D[] = [
    { x: 1.5, y: -0.45 },
    { x: 3.5, y: -0.45 },
    { x: 5.5, y: -0.45 },
    { x: 1.5, y: 7.45 },
    { x: 3.5, y: 7.45 },
    { x: 5.5, y: 7.45 },
    { x: -0.45, y: 1.5 },
    { x: -0.45, y: 3.5 },
    { x: -0.45, y: 5.5 },
    { x: 7.45, y: 1.5 },
    { x: 7.45, y: 3.5 },
    { x: 7.45, y: 5.5 },
  ];
  for (const qc of quietCoords) {
    const p = applyHomography(homography, qc);
    if (!p || p.x < 0 || p.x >= w || p.y < 0 || p.y >= h) continue;
    quietSum += sampleLumaBilinear(luma, w, h, p.x, p.y);
    quietCount++;
  }

  const highRef = quietCount >= 4 ? Math.max(innerMax, quietSum / quietCount) : innerMax;
  const contrast = highRef - borderMean;
  if (contrast < 22) return null;

  const threshold = borderMean + contrast * 0.44;

  // Check border integrity: at least 21 of 24 outer border cells must be dark
  let darkBorderCells = 0;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      if (r === 0 || r === 6 || c === 0 || c === 6) {
        if (cellValues[r * 7 + c] < threshold) darkBorderCells++;
      }
    }
  }
  if (darkBorderCells < 21) return null;

  const innerBits: ArucoBit[] = [];
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      innerBits.push(cellValues[r * 7 + c] >= threshold ? 1 : 0);
    }
  }

  let bestVariant: MarkerPatternVariant | null = null;
  let bestDist = 99;
  let secondDist = 99;

  for (let v = 0; v < TARGET_PATTERN_VARIANTS.length; v++) {
    const variant = TARGET_PATTERN_VARIANTS[v];
    let dist = 0;
    for (let i = 0; i < 25; i++) {
      if (innerBits[i] !== variant.bits[i]) dist++;
    }
    if (dist < bestDist) {
      secondDist = bestDist;
      bestDist = dist;
      bestVariant = variant;
    } else if (dist < secondDist) {
      secondDist = dist;
    }
  }

  if (!bestVariant) return null;
  // Require exact match or unique 1-bit correction with >= 3-bit margin to any other variant
  const validMatch = bestDist === 0 || (bestDist === 1 && secondDist >= 3);
  if (!validMatch) return null;

  // Canonicalize corners so index 0 is the marker's true upright Top-Left corner.
  // If variant was rotated clockwise by `rot` relative to upright, the upright TL corner
  // sits at quad index `rot`.
  const rot = bestVariant.rotation;
  const canonicalCorners: [Point2D, Point2D, Point2D, Point2D] = [
    { x: quad[rot % 4].x / w, y: quad[rot % 4].y / h },
    { x: quad[(rot + 1) % 4].x / w, y: quad[(rot + 1) % 4].y / h },
    { x: quad[(rot + 2) % 4].x / w, y: quad[(rot + 2) % 4].y / h },
    { x: quad[(rot + 3) % 4].x / w, y: quad[(rot + 3) % 4].y / h },
  ];

  const center: Point2D = {
    x:
      (canonicalCorners[0].x +
        canonicalCorners[1].x +
        canonicalCorners[2].x +
        canonicalCorners[3].x) *
      0.25,
    y:
      (canonicalCorners[0].y +
        canonicalCorners[1].y +
        canonicalCorners[2].y +
        canonicalCorners[3].y) *
      0.25,
  };

  const confidence = Math.max(
    0,
    Math.min(1, (contrast / 120) * (1 - bestDist * 0.15) * (darkBorderCells / 24))
  );

  return {
    markerId: bestVariant.markerId,
    corners: canonicalCorners,
    center,
    confidence,
    hammingDistance: bestDist,
  };
}

const CANONICAL_CARD_4X4_SRC: readonly [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0, y: 0 },
  { x: 6, y: 0 },
  { x: 6, y: 6 },
  { x: 0, y: 6 },
];

const CARD_4X4_QUIET_COORDS: readonly Point2D[] = [
  { x: 1.2, y: -0.45 },
  { x: 3.0, y: -0.45 },
  { x: 4.8, y: -0.45 },
  { x: 1.2, y: 6.45 },
  { x: 3.0, y: 6.45 },
  { x: 4.8, y: 6.45 },
  { x: -0.45, y: 1.2 },
  { x: -0.45, y: 3.0 },
  { x: -0.45, y: 4.8 },
  { x: 6.45, y: 1.2 },
  { x: 6.45, y: 3.0 },
  { x: 6.45, y: 4.8 },
];

function decodeCandidateCard4x4Quad(
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  luma: Uint8Array,
  w: number,
  h: number
): DetectedCardArucoMarker | null {
  const homography = computePlanarHomography(CANONICAL_CARD_4X4_SRC, quad);
  if (!homography) return null;

  // Sample all 36 cells (6x6) using a 3x3 subgrid per cell
  const cellValues = new Float32Array(36);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      let acc = 0;
      let count = 0;
      for (const oy of [0.3, 0.5, 0.7]) {
        for (const ox of [0.3, 0.5, 0.7]) {
          const p = applyHomography(homography, { x: c + ox, y: r + oy });
          if (!p) return null;
          acc += sampleLumaBilinear(luma, w, h, p.x, p.y);
          count++;
        }
      }
      cellValues[r * 6 + c] = acc / count;
    }
  }

  // Border cells (20 outer cells) must be dark black
  let borderSum = 0;
  let borderCount = 0;
  let innerMax = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const val = cellValues[r * 6 + c];
      if (r === 0 || r === 5 || c === 0 || c === 5) {
        borderSum += val;
        borderCount++;
      } else if (val > innerMax) {
        innerMax = val;
      }
    }
  }
  const borderMean = borderSum / borderCount;

  // Sample white quiet-zone ring just outside [0..6]
  let quietSum = 0;
  let quietCount = 0;
  for (const qc of CARD_4X4_QUIET_COORDS) {
    const p = applyHomography(homography, qc);
    if (!p || p.x < 0 || p.x >= w || p.y < 0 || p.y >= h) continue;
    quietSum += sampleLumaBilinear(luma, w, h, p.x, p.y);
    quietCount++;
  }

  const highRef = quietCount >= 4 ? Math.max(innerMax, quietSum / quietCount) : innerMax;
  const contrast = highRef - borderMean;
  if (contrast < 20) return null;

  const threshold = borderMean + contrast * 0.44;

  // Check border integrity: at least 17 of 20 outer border cells must be dark
  let darkBorderCells = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if (r === 0 || r === 5 || c === 0 || c === 5) {
        if (cellValues[r * 6 + c] < threshold) darkBorderCells++;
      }
    }
  }
  if (darkBorderCells < 17) return null;

  const innerBits: ArucoBit[] = [];
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= 4; c++) {
      innerBits.push(cellValues[r * 6 + c] >= threshold ? 1 : 0);
    }
  }

  let bestVariant: Card4x4PatternVariant | null = null;
  let bestDist = 99;
  let secondDist = 99;

  for (let v = 0; v < CARD_4X4_50_VARIANTS.length; v++) {
    const variant = CARD_4X4_50_VARIANTS[v];
    let dist = 0;
    for (let i = 0; i < 16; i++) {
      if (innerBits[i] !== variant.bits[i]) dist++;
    }
    if (dist < bestDist) {
      secondDist = bestDist;
      bestDist = dist;
      bestVariant = variant;
    } else if (dist < secondDist) {
      secondDist = dist;
    }
  }

  if (!bestVariant) return null;
  // Require exact match or unique 1-bit correction with >= 3-bit margin across all 50 dictionary codes
  const validMatch = bestDist === 0 || (bestDist === 1 && secondDist >= 3);
  if (!validMatch) return null;
  // Only APIR card IDs 0..29 (cards 001..030) map to physical game cards
  if (bestVariant.markerId < 0 || bestVariant.markerId >= 30) return null;

  const rot = bestVariant.rotation;
  const canonicalCorners: [Point2D, Point2D, Point2D, Point2D] = [
    { x: quad[rot % 4].x / w, y: quad[rot % 4].y / h },
    { x: quad[(rot + 1) % 4].x / w, y: quad[(rot + 1) % 4].y / h },
    { x: quad[(rot + 2) % 4].x / w, y: quad[(rot + 2) % 4].y / h },
    { x: quad[(rot + 3) % 4].x / w, y: quad[(rot + 3) % 4].y / h },
  ];

  const center: Point2D = {
    x:
      (canonicalCorners[0].x +
        canonicalCorners[1].x +
        canonicalCorners[2].x +
        canonicalCorners[3].x) *
      0.25,
    y:
      (canonicalCorners[0].y +
        canonicalCorners[1].y +
        canonicalCorners[2].y +
        canonicalCorners[3].y) *
      0.25,
  };

  const angleRad = Math.atan2(
    canonicalCorners[1].y - canonicalCorners[0].y,
    canonicalCorners[1].x - canonicalCorners[0].x
  );
  const confidence = Math.max(
    0,
    Math.min(1, (contrast / 120) * (1 - bestDist * 0.15) * (darkBorderCells / 20))
  );

  const cardCode = formatPhysicalCardCode(bestVariant.markerId + 1);
  if (!cardCode) return null;

  return {
    markerId: bestVariant.markerId,
    code: cardCode,
    corners: canonicalCorners,
    center,
    confidence,
    hammingDistance: bestDist,
    angleRad,
  };
}

/**
 * Resolves the 4 corners [TL, TR, BR, BL] of the ArUco screen zone in normalized [0..1]
 * image coordinates from the currently visible corner markers (IDs 0, 1, 2, 3).
 */
export function resolveArucoScreenZone(
  markers: readonly DetectedArucoMarker[],
  mode: ArucoDetectionMode
): ResolvedArucoZone | null {
  if (markers.length === 0) return null;

  const byId = new Map<0 | 1 | 2 | 3, DetectedArucoMarker>();
  for (const m of markers) {
    const prev = byId.get(m.markerId);
    if (!prev || m.confidence > prev.confidence) {
      byId.set(m.markerId, m);
    }
  }

  const m0 = byId.get(0); // left_up
  const m1 = byId.get(1); // left_down
  const m2 = byId.get(2); // right_down
  const m3 = byId.get(3); // right_up

  const presentList = [m0, m1, m2, m3].filter((m): m is DetectedArucoMarker => Boolean(m));
  const detectedIds = presentList.map((m) => m.markerId);

  const pickFarthestCorner = (marker: DetectedArucoMarker, ref: Point2D): Point2D => {
    let best = marker.corners[0];
    let bestDistSq = -1;
    for (const c of marker.corners) {
      const dSq = (c.x - ref.x) * (c.x - ref.x) + (c.y - ref.y) * (c.y - ref.y);
      if (dSq > bestDistSq) {
        bestDistSq = dSq;
        best = c;
      }
    }
    return best;
  };

  // Case 1: 3 or 4 corner markers visible -> full quad (with parallelogram inference if 3)
  if (presentList.length >= 3) {
    let cx = 0;
    let cy = 0;
    for (const m of presentList) {
      cx += m.center.x;
      cy += m.center.y;
    }
    const centroid = { x: cx / presentList.length, y: cy / presentList.length };

    let tl = m0 ? pickFarthestCorner(m0, centroid) : null;
    let bl = m1 ? pickFarthestCorner(m1, centroid) : null;
    let br = m2 ? pickFarthestCorner(m2, centroid) : null;
    let tr = m3 ? pickFarthestCorner(m3, centroid) : null;

    let inferredCount = 0;
    if (!tl && tr && bl && br) {
      tl = { x: tr.x + bl.x - br.x, y: tr.y + bl.y - br.y };
      inferredCount = 1;
    } else if (!tr && tl && br && bl) {
      tr = { x: tl.x + br.x - bl.x, y: tl.y + br.y - bl.y };
      inferredCount = 1;
    } else if (!br && tr && bl && tl) {
      br = { x: tr.x + bl.x - tl.x, y: tr.y + bl.y - tl.y };
      inferredCount = 1;
    } else if (!bl && tl && br && tr) {
      bl = { x: tl.x + br.x - tr.x, y: tl.y + br.y - tr.y };
      inferredCount = 1;
    }

    if (tl && tr && br && bl && isValidConvexQuad([tl, tr, br, bl])) {
      return {
        quad: [tl, tr, br, bl],
        detectedIds,
        inferredCount,
        modeUsed: inferredCount === 0 ? '4-corner' : '3-corner-inferred',
      };
    }
  }

  // Case 2: Opposite diagonal pair (0 & 2, or 1 & 3) -> reconstruct orthogonal box along marker axes
  if (presentList.length === 2 && ((m0 && m2) || (m1 && m3))) {
    const a = (m0 ?? m1)!;
    const b = (m2 ?? m3)!;
    const mid = { x: (a.center.x + b.center.x) * 0.5, y: (a.center.y + b.center.y) * 0.5 };
    const pA = pickFarthestCorner(a, mid);
    const pB = pickFarthestCorner(b, mid);

    // Marker local unit axes from canonical marker corners
    const ux = a.corners[1].x - a.corners[0].x;
    const uy = a.corners[1].y - a.corners[0].y;
    const uLen = Math.hypot(ux, uy) || 1;
    const ex = ux / uLen;
    const ey = uy / uLen;

    const vx = a.corners[3].x - a.corners[0].x;
    const vy = a.corners[3].y - a.corners[0].y;
    const vLen = Math.hypot(vx, vy) || 1;
    const fx = vx / vLen;
    const fy = vy / vLen;

    const diagX = pB.x - pA.x;
    const diagY = pB.y - pA.y;
    const det = ex * fy - ey * fx;
    if (Math.abs(det) > 0.25) {
      const alpha = (diagX * fy - diagY * fx) / det;
      const beta = (ex * diagY - ey * diagX) / det;
      const quad: [Point2D, Point2D, Point2D, Point2D] = m0
        ? [
            pA,
            { x: pA.x + alpha * ex, y: pA.y + alpha * ey },
            pB,
            { x: pA.x + beta * fx, y: pA.y + beta * fy },
          ]
        : [
            { x: pA.x - beta * fx, y: pA.y - beta * fy },
            pB,
            { x: pA.x + alpha * ex, y: pA.y + alpha * ey },
            pA,
          ];
      if (isValidConvexQuad(quad)) {
        return {
          quad,
          detectedIds,
          inferredCount: 2,
          modeUsed: '2-diagonal-inferred',
        };
      }
    }
  }

  // Case 3: Single-marker mode (projects an 11:8.5 play zone anchored to any single detected marker)
  if (mode === 'single_marker') {
    const anchor = m0 ?? m3 ?? m2 ?? m1 ?? markers[0];
    const ux = anchor.corners[1].x - anchor.corners[0].x;
    const uy = anchor.corners[1].y - anchor.corners[0].y;
    const vx = anchor.corners[3].x - anchor.corners[0].x;
    const vy = anchor.corners[3].y - anchor.corners[0].y;

    // Expand marker width ~4.8x horizontally and ~3.7x vertically (11:8.5 ratio)
    const spanU = 4.8;
    const spanV = 3.7;
    let tl: Point2D;
    if (anchor.markerId === 0) {
      tl = anchor.corners[0];
    } else if (anchor.markerId === 3) {
      tl = {
        x: anchor.corners[1].x - ux * spanU,
        y: anchor.corners[1].y - uy * spanU,
      };
    } else if (anchor.markerId === 2) {
      tl = {
        x: anchor.corners[2].x - ux * spanU - vx * spanV,
        y: anchor.corners[2].y - uy * spanU - vy * spanV,
      };
    } else {
      tl = {
        x: anchor.corners[3].x - vx * spanV,
        y: anchor.corners[3].y - vy * spanV,
      };
    }

    const rawQuad: [Point2D, Point2D, Point2D, Point2D] = [
      tl,
      { x: tl.x + ux * spanU, y: tl.y + uy * spanU },
      { x: tl.x + ux * spanU + vx * spanV, y: tl.y + uy * spanU + vy * spanV },
      { x: tl.x + vx * spanV, y: tl.y + vy * spanV },
    ];

    // If the projected single-marker zone extends outside [0.02..0.98], translate it gently back into view
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of rawQuad) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    let shiftX = 0;
    let shiftY = 0;
    if (minX < 0.03) shiftX = 0.03 - minX;
    else if (maxX > 0.97) shiftX = 0.97 - maxX;
    if (minY < 0.03) shiftY = 0.03 - minY;
    else if (maxY > 0.97) shiftY = 0.97 - maxY;

    const shifted: [Point2D, Point2D, Point2D, Point2D] = [
      { x: Math.max(0.02, Math.min(0.98, rawQuad[0].x + shiftX)), y: Math.max(0.02, Math.min(0.98, rawQuad[0].y + shiftY)) },
      { x: Math.max(0.02, Math.min(0.98, rawQuad[1].x + shiftX)), y: Math.max(0.02, Math.min(0.98, rawQuad[1].y + shiftY)) },
      { x: Math.max(0.02, Math.min(0.98, rawQuad[2].x + shiftX)), y: Math.max(0.02, Math.min(0.98, rawQuad[2].y + shiftY)) },
      { x: Math.max(0.02, Math.min(0.98, rawQuad[3].x + shiftX)), y: Math.max(0.02, Math.min(0.98, rawQuad[3].y + shiftY)) },
    ];

    if (isValidConvexQuad(shifted)) {
      return {
        quad: shifted,
        detectedIds,
        inferredCount: 3,
        modeUsed: 'single-marker',
      };
    }
  }

  return null;
}

export function isValidConvexQuad(quad: readonly [Point2D, Point2D, Point2D, Point2D]): boolean {
  for (let i = 0; i < 4; i++) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    const c = quad[(i + 2) % 4];
    if (
      !Number.isFinite(a.x) ||
      !Number.isFinite(a.y) ||
      a.x < -0.25 ||
      a.x > 1.25 ||
      a.y < -0.25 ||
      a.y > 1.25
    ) {
      return false;
    }
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.06) return false;
    if (cross2D(a, b, c) <= 0) return false;
  }
  const area = polygonArea(quad);
  return area >= 0.015 && area <= 1.2;
}

// Reusable scratch buffers for zero-GC per-frame video scanning
let scratchW = 0;
let scratchH = 0;
let scratchLuma = new Uint8Array(0);
let scratchIntegral = new Uint32Array(0);
let scratchBinary = new Uint8Array(0);
let scratchVisited = new Uint8Array(0);
let scratchQueue = new Int32Array(0);

function ensureScratchBuffers(w: number, h: number) {
  const len = w * h;
  if (scratchW !== w || scratchH !== h || scratchLuma.length < len) {
    scratchW = w;
    scratchH = h;
    scratchLuma = new Uint8Array(len);
    scratchIntegral = new Uint32Array((w + 1) * (h + 1));
    scratchBinary = new Uint8Array(len);
    scratchVisited = new Uint8Array(len);
    scratchQueue = new Int32Array(len);
  }
}

function runArucoConnectedComponentsScan(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: {
    mode: ArucoDetectionMode;
    detectCorners: boolean;
    detectCardMarkers: boolean;
  }
): AllArucoFrameScanResult {
  if (width < 24 || height < 24 || rgba.length < width * height * 4) {
    return { markers: [], zone: null, cardMarkers: [] };
  }

  ensureScratchBuffers(width, height);
  const luma = scratchLuma;
  const integral = scratchIntegral;
  const binary = scratchBinary;
  const visited = scratchVisited;
  const queue = scratchQueue;

  const stride = width + 1;
  integral.fill(0, 0, stride);

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = y * width;
    const intRowOff = (y + 1) * stride;
    const prevIntRowOff = y * stride;
    integral[intRowOff] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowOff + x;
      const p = idx * 4;
      const yVal = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2]) >> 8;
      luma[idx] = yVal;
      rowSum += yVal;
      integral[intRowOff + x + 1] = integral[prevIntRowOff + x + 1] + rowSum;
    }
  }

  // Adaptive local-mean thresholding with integral image
  const radius = Math.max(12, Math.round(Math.min(width, height) * 0.065));
  const bias = 8;

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const intY0 = y0 * stride;
    const intY1 = (y1 + 1) * stride;
    const rowOff = y * width;

    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[intY1 + x1 + 1] -
        integral[intY0 + x1 + 1] -
        integral[intY1 + x0] +
        integral[intY0 + x0];
      const idx = rowOff + x;
      binary[idx] = luma[idx] * area + bias * area < sum ? 1 : 0;
    }
  }

  visited.fill(0, 0, width * height);
  const markersById = new Map<0 | 1 | 2 | 3, DetectedArucoMarker>();
  const cardMarkersById = new Map<number, DetectedCardArucoMarker>();

  const minBoxDim = options.detectCardMarkers ? 10 : 14;
  const minArea = options.detectCardMarkers ? 44 : 80;
  const minBoundaryPts = options.detectCardMarkers ? 14 : 24;
  const minQuadEdge = options.detectCardMarkers ? 6 : 8;
  const minQuadArea = options.detectCardMarkers ? 64 : 120;

  for (let startIdx = 0; startIdx < width * height; startIdx++) {
    if (binary[startIdx] !== 1 || visited[startIdx] !== 0) continue;

    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = startIdx;
    visited[startIdx] = 1;

    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let area = 0;
    const boundaryPts: Point2D[] = [];

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % width;
      const y = (idx - x) / width;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      let isBoundary = x === 0 || x === width - 1 || y === 0 || y === height - 1;

      // 4-neighbor traversal
      if (x > 0) {
        const n = idx - 1;
        if (binary[n] === 1) {
          if (visited[n] === 0) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        } else {
          isBoundary = true;
        }
      }
      if (x < width - 1) {
        const n = idx + 1;
        if (binary[n] === 1) {
          if (visited[n] === 0) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        } else {
          isBoundary = true;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (binary[n] === 1) {
          if (visited[n] === 0) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        } else {
          isBoundary = true;
        }
      }
      if (y < height - 1) {
        const n = idx + width;
        if (binary[n] === 1) {
          if (visited[n] === 0) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        } else {
          isBoundary = true;
        }
      }

      if (isBoundary) {
        boundaryPts.push({ x: x + 0.5, y: y + 0.5 });
      }
    }

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    if (
      boxW < minBoxDim ||
      boxH < minBoxDim ||
      boxW > width * 0.85 ||
      boxH > height * 0.85 ||
      area < minArea ||
      boundaryPts.length < minBoundaryPts
    ) {
      continue;
    }

    const aspect = boxW / boxH;
    if (aspect < 0.32 || aspect > 3.1) continue;

    const hull = computeConvexHull(boundaryPts);
    const quad = simplifyHullToQuad(hull, minQuadEdge);
    if (!quad) continue;

    const qArea = polygonArea(quad);
    if (qArea < minQuadArea || qArea / (boxW * boxH) < 0.42) continue;

    let matchedCorner = false;
    if (
      options.detectCorners &&
      boxW >= 14 &&
      boxH >= 14 &&
      area >= 80 &&
      boundaryPts.length >= 24 &&
      qArea >= 120
    ) {
      const decoded = decodeCandidateQuad(quad, luma, width, height);
      if (decoded) {
        matchedCorner = true;
        const prev = markersById.get(decoded.markerId);
        if (!prev || decoded.confidence > prev.confidence) {
          markersById.set(decoded.markerId, decoded);
        }
      }
    }

    if (options.detectCardMarkers && !matchedCorner) {
      const decodedCard = decodeCandidateCard4x4Quad(quad, luma, width, height);
      if (decodedCard) {
        const prev = cardMarkersById.get(decodedCard.markerId);
        if (!prev || decodedCard.confidence > prev.confidence) {
          cardMarkersById.set(decodedCard.markerId, decodedCard);
        }
      }
    }
  }

  const markers = Array.from(markersById.values()).sort((a, b) => a.markerId - b.markerId);
  const zone = options.detectCorners ? resolveArucoScreenZone(markers, options.mode) : null;
  const cardMarkers = Array.from(cardMarkersById.values()).sort(
    (a, b) => a.markerId - b.markerId
  );
  return { markers, zone, cardMarkers };
}

/**
 * Detects canonical DICT_ARUCO_ORIGINAL corner markers (IDs 0, 1, 2, 3) in an RGBA pixel buffer
 * and resolves the resulting screen quad.
 */
export function detectArucoMarkersInRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  mode: ArucoDetectionMode = 'four_corner'
): ArucoFrameScanResult {
  const res = runArucoConnectedComponentsScan(rgba, width, height, {
    mode,
    detectCorners: true,
    detectCardMarkers: false,
  });
  return { markers: res.markers, zone: res.zone };
}

/**
 * Detects DICT_4X4_50 card ArUco markers (IDs 0..29 -> codes '001'..'030') in an RGBA pixel buffer.
 */
export function detectCardArucoMarkersInRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): DetectedCardArucoMarker[] {
  return runArucoConnectedComponentsScan(rgba, width, height, {
    mode: 'four_corner',
    detectCorners: false,
    detectCardMarkers: true,
  }).cardMarkers;
}

/**
 * Detects both 4-corner DICT_ARUCO_ORIGINAL board markers and DICT_4X4_50 card markers in one pass.
 */
export function detectAllArucoMarkersInRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  mode: ArucoDetectionMode = 'four_corner'
): AllArucoFrameScanResult {
  return runArucoConnectedComponentsScan(rgba, width, height, {
    mode,
    detectCorners: true,
    detectCardMarkers: true,
  });
}

let videoSampleCanvas: HTMLCanvasElement | null = null;
let videoSampleCtx: CanvasRenderingContext2D | null = null;

function grabVideoSampleRgba(
  video: HTMLVideoElement,
  maxSampleWidth: number
): { data: Uint8ClampedArray; width: number; height: number } | null {
  if (
    typeof document === 'undefined' ||
    video.readyState < 2 ||
    video.videoWidth <= 0 ||
    video.videoHeight <= 0
  ) {
    return null;
  }

  const scale = Math.min(1, maxSampleWidth / video.videoWidth);
  const sw = Math.max(48, Math.round(video.videoWidth * scale));
  const sh = Math.max(48, Math.round(video.videoHeight * scale));

  if (!videoSampleCanvas) {
    videoSampleCanvas = document.createElement('canvas');
    videoSampleCtx = videoSampleCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!videoSampleCtx) return null;

  if (videoSampleCanvas.width !== sw || videoSampleCanvas.height !== sh) {
    videoSampleCanvas.width = sw;
    videoSampleCanvas.height = sh;
  }

  videoSampleCtx.drawImage(video, 0, 0, sw, sh);
  const imgData = videoSampleCtx.getImageData(0, 0, sw, sh);
  return { data: imgData.data, width: sw, height: sh };
}

/**
 * Downsamples the current `<video>` frame and scans for the 4-corner ArUco markers.
 */
export function scanVideoFrameForArucoZone(
  video: HTMLVideoElement,
  mode: ArucoDetectionMode = 'four_corner',
  maxSampleWidth = 480
): ArucoFrameScanResult {
  const sample = grabVideoSampleRgba(video, maxSampleWidth);
  if (!sample) return { markers: [], zone: null };
  return detectArucoMarkersInRgba(sample.data, sample.width, sample.height, mode);
}

/**
 * Downsamples the current `<video>` frame and scans for both corner markers and DICT_4X4_50 card markers.
 */
export function scanVideoFrameForAllAruco(
  video: HTMLVideoElement,
  mode: ArucoDetectionMode = 'four_corner',
  maxSampleWidth = 640
): AllArucoFrameScanResult {
  const sample = grabVideoSampleRgba(video, maxSampleWidth);
  if (!sample) return { markers: [], zone: null, cardMarkers: [] };
  return detectAllArucoMarkersInRgba(sample.data, sample.width, sample.height, mode);
}

/**
 * Downsamples the current `<video>` frame and scans specifically for DICT_4X4_50 card markers (IDs 0..29).
 */
export function scanVideoFrameForCardArucoMarkers(
  video: HTMLVideoElement,
  maxSampleWidth = 640
): DetectedCardArucoMarker[] {
  const sample = grabVideoSampleRgba(video, maxSampleWidth);
  if (!sample) return [];
  return detectCardArucoMarkersInRgba(sample.data, sample.width, sample.height);
}

/**
 * Maps normalized [0..1] camera frame coordinates into rendered element coordinates
 * accounting for CSS `object-contain` or `object-cover`.
 */
export function mapVideoNormalizedQuadToViewportPx(
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  videoW: number,
  videoH: number,
  viewportW: number,
  viewportH: number,
  fit: 'contain' | 'cover' = 'contain'
): [Point2D, Point2D, Point2D, Point2D] {
  if (videoW <= 0 || videoH <= 0 || viewportW <= 0 || viewportH <= 0) {
    return [
      { x: quad[0].x * viewportW, y: quad[0].y * viewportH },
      { x: quad[1].x * viewportW, y: quad[1].y * viewportH },
      { x: quad[2].x * viewportW, y: quad[2].y * viewportH },
      { x: quad[3].x * viewportW, y: quad[3].y * viewportH },
    ];
  }
  const scale =
    fit === 'contain'
      ? Math.min(viewportW / videoW, viewportH / videoH)
      : Math.max(viewportW / videoW, viewportH / videoH);
  const drawnW = videoW * scale;
  const drawnH = videoH * scale;
  const offsetX = (viewportW - drawnW) * 0.5;
  const offsetY = (viewportH - drawnH) * 0.5;

  return [
    { x: offsetX + quad[0].x * drawnW, y: offsetY + quad[0].y * drawnH },
    { x: offsetX + quad[1].x * drawnW, y: offsetY + quad[1].y * drawnH },
    { x: offsetX + quad[2].x * drawnW, y: offsetY + quad[2].y * drawnH },
    { x: offsetX + quad[3].x * drawnW, y: offsetY + quad[3].y * drawnH },
  ];
}
