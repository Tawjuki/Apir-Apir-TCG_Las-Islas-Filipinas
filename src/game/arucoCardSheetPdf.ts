import type { ArucoBit } from './aruco';

/**
 * Exact OpenCV DICT_4X4_50 dictionary bytes (rotation 0) extracted from
 * OpenCV `modules/objdetect/src/aruco/predefined_dictionaries.hpp` (`DICT_4X4_1000_BYTES[0..49]`).
 *
 * Each entry `[b0, b1]` encodes the 4x4 inner matrix row-major MSB-first:
 *   `b0` bits 7..4 -> row 0 (cols 0..3)
 *   `b0` bits 3..0 -> row 1 (cols 0..3)
 *   `b1` bits 7..4 -> row 2 (cols 0..3)
 *   `b1` bits 3..0 -> row 3 (cols 0..3)
 * where bit `1` = white cell and bit `0` = black cell, surrounded by a 1-cell solid black border (6x6 total).
 */
export const DICT_4X4_50_BYTES_ROT0: readonly (readonly [number, number])[] = [
  [181, 50],  // ID 0  -> APIR-APIR-001
  [15, 154],  // ID 1  -> APIR-APIR-002
  [51, 45],   // ID 2  -> APIR-APIR-003
  [153, 70],  // ID 3  -> APIR-APIR-004
  [84, 158],  // ID 4  -> APIR-APIR-005
  [121, 205], // ID 5  -> APIR-APIR-006
  [158, 46],  // ID 6  -> APIR-APIR-007
  [196, 242], // ID 7  -> APIR-APIR-008
  [254, 218], // ID 8  -> APIR-APIR-009
  [207, 86],  // ID 9  -> APIR-APIR-010
  [249, 145], // ID 10 -> APIR-APIR-011
  [17, 167],  // ID 11 -> APIR-APIR-012
  [14, 183],  // ID 12 -> APIR-APIR-013
  [42, 15],   // ID 13 -> APIR-APIR-014
  [36, 177],  // ID 14 -> APIR-APIR-015
  [38, 62],   // ID 15 -> APIR-APIR-016
  [70, 101],  // ID 16 -> APIR-APIR-017
  [102, 0],   // ID 17 -> APIR-APIR-018
  [108, 94],  // ID 18 -> APIR-APIR-019
  [118, 175], // ID 19 -> APIR-APIR-020
  [134, 139], // ID 20 -> APIR-APIR-021
  [176, 43],  // ID 21 -> APIR-APIR-022
  [204, 213], // ID 22 -> APIR-APIR-023
  [221, 130], // ID 23 -> APIR-APIR-024
  [254, 71],  // ID 24 -> APIR-APIR-025
  [148, 113], // ID 25 -> APIR-APIR-026
  [172, 228], // ID 26 -> APIR-APIR-027
  [165, 84],  // ID 27 -> APIR-APIR-028
  [33, 35],   // ID 28 -> APIR-APIR-029
  [52, 111],  // ID 29 -> APIR-APIR-030
  [68, 21],   // ID 30
  [87, 178],  // ID 31
  [158, 207], // ID 32
  [240, 203], // ID 33
  [8, 174],   // ID 34
  [9, 41],    // ID 35
  [24, 117],  // ID 36
  [4, 255],   // ID 37
  [13, 246],  // ID 38
  [28, 90],   // ID 39
  [23, 24],   // ID 40
  [42, 40],   // ID 41
  [50, 140],  // ID 42
  [56, 178],  // ID 43
  [36, 232],  // ID 44
  [46, 235],  // ID 45
  [45, 63],   // ID 46
  [75, 100],  // ID 47
  [80, 46],   // ID 48
  [80, 19],   // ID 49
];

export const PDF_POINTS_PER_INCH = 72;
export const CARD_MARKER_SIZE_IN = 0.5;
export const CARD_MARKER_SIZE_PT = CARD_MARKER_SIZE_IN * PDF_POINTS_PER_INCH; // Exact 36 pt (6 pt per module)
export const CARD_PDF_PAGE_WIDTH_IN = 8.5;
export const CARD_PDF_PAGE_HEIGHT_IN = 11.0;
export const CARD_PDF_PAGE_WIDTH_PT = CARD_PDF_PAGE_WIDTH_IN * PDF_POINTS_PER_INCH; // 612 pt
export const CARD_PDF_PAGE_HEIGHT_PT = CARD_PDF_PAGE_HEIGHT_IN * PDF_POINTS_PER_INCH; // 792 pt

export interface CardArucoStickerSpec {
  readonly markerId: number;
  readonly cardId: string;
  readonly dictionary: 'DICT_4X4_50';
}

export const APIR_CARD_MARKER_SPECS: readonly CardArucoStickerSpec[] = Array.from(
  { length: 30 },
  (_, idx) => ({
    markerId: idx,
    cardId: `APIR-APIR-${String(idx + 1).padStart(3, '0')}`,
    dictionary: 'DICT_4X4_50' as const,
  })
);

/**
 * Builds the canonical 6x6 binary grid for an OpenCV `DICT_4X4_50` marker ID (0..49).
 * Outer 1-cell border is solid black (`0`); inner 4x4 grid encodes the dictionary codeword (`0` = black, `1` = white).
 */
export function buildAruco4x4_50Matrix(markerId: number): ArucoBit[][] {
  if (!Number.isInteger(markerId) || markerId < 0 || markerId >= DICT_4X4_50_BYTES_ROT0.length) {
    throw new RangeError(
      `DICT_4X4_50 markerId must be an integer in [0, ${DICT_4X4_50_BYTES_ROT0.length - 1}], got ${markerId}`
    );
  }

  const [b0, b1] = DICT_4X4_50_BYTES_ROT0[markerId];
  const packed16 = (b0 << 8) | b1;

  const grid: ArucoBit[][] = Array.from({ length: 6 }, () => Array<ArucoBit>(6).fill(0));
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const bitIndex = r * 4 + c;
      const bit: ArucoBit = ((packed16 >> (15 - bitIndex)) & 1) === 1 ? 1 : 0;
      grid[r + 1][c + 1] = bit;
    }
  }
  return grid;
}

export function buildCardArucoSvg(
  spec: CardArucoStickerSpec,
  options: { quietZoneCells?: number } = {}
): string {
  const quiet = Math.max(0, Math.round(options.quietZoneCells ?? 1));
  const matrix = buildAruco4x4_50Matrix(spec.markerId);
  const totalCells = matrix.length + quiet * 2;
  const rects: string[] = [];

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c] === 0) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#000000"/>`);
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalCells} ${totalCells}" shape-rendering="crispEdges" role="img" aria-label="${spec.cardId} ArUco ${spec.dictionary} ID ${spec.markerId}">`,
    `<title>${spec.cardId} (${spec.dictionary} ID ${spec.markerId})</title>`,
    `<rect x="0" y="0" width="${totalCells}" height="${totalCells}" fill="#FFFFFF"/>`,
    ...rects,
    `</svg>`,
  ].join('');
}

// Standard Adobe Helvetica-Bold glyph widths (1/1000 em) for exact label centering in PDF
const HELVETICA_BOLD_WIDTHS: Record<string, number> = {
  ' ': 278,
  '-': 333,
  '.': 278,
  ':': 333,
  '(': 333,
  ')': 333,
  '/': 278,
  '0': 556,
  '1': 556,
  '2': 556,
  '3': 556,
  '4': 556,
  '5': 556,
  '6': 556,
  '7': 556,
  '8': 556,
  '9': 556,
  A: 722,
  C: 722,
  D: 722,
  I: 278,
  N: 722,
  O: 778,
  P: 667,
  R: 722,
  S: 667,
  T: 611,
  X: 667,
  '_': 556,
};

function measureHelveticaTextWidthPt(text: string, fontSizePt: number): number {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    units += HELVETICA_BOLD_WIDTHS[text[i]] ?? 556;
  }
  return (units / 1000) * fontSizePt;
}

function escapePdfLiteralString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function fmtPt(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(4)).toString();
}

export interface StickerPlacementRect {
  readonly spec: CardArucoStickerSpec;
  /** Bottom-left X in PDF points */
  readonly markerXPt: number;
  /** Bottom-left Y in PDF points */
  readonly markerYPt: number;
  /** Exact marker size in PDF points (36 pt = 0.50 in) */
  readonly markerSizePt: number;
  /** Sticker cell bounding box for dashed cutting guide */
  readonly cellXPt: number;
  readonly cellYPt: number;
  readonly cellWidthPt: number;
  readonly cellHeightPt: number;
  /** Label text baseline center coordinates */
  readonly labelCenterXPt: number;
  readonly labelBaselineYPt: number;
}

export const CARD_STICKER_SHEET_LAYOUT: readonly StickerPlacementRect[] = (() => {
  const cols = 5;
  const rows = 6;
  const cellW = 104; // ~1.444 in per sticker -> 34 pt (0.472 in) quiet zone left & right of 36 pt marker
  const cellH = 102; // ~1.417 in per sticker -> generous vertical spacing
  const gridW = cols * cellW; // 520 pt
  const startX = (CARD_PDF_PAGE_WIDTH_PT - gridW) / 2; // 46 pt (~0.639 in)
  const topY = CARD_PDF_PAGE_HEIGHT_PT - 96; // 696 pt (1.333 in top margin for header & safe printing)

  const placements: StickerPlacementRect[] = [];
  for (let idx = 0; idx < APIR_CARD_MARKER_SPECS.length; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cellX = startX + col * cellW;
    const cellTopY = topY - row * cellH;
    const cellY = cellTopY - cellH;

    // 22 pt pure white quiet margin above the 36 pt marker inside the sticker cell
    const markerX = cellX + (cellW - CARD_MARKER_SIZE_PT) / 2; // +34 pt centered
    const markerY = cellTopY - 22 - CARD_MARKER_SIZE_PT;
    const labelBaselineY = markerY - 15; // 15 pt white clearance below bottom black border

    placements.push({
      spec: APIR_CARD_MARKER_SPECS[idx],
      markerXPt: markerX,
      markerYPt: markerY,
      markerSizePt: CARD_MARKER_SIZE_PT,
      cellXPt: cellX,
      cellYPt: cellY,
      cellWidthPt: cellW,
      cellHeightPt: cellH,
      labelCenterXPt: cellX + cellW / 2,
      labelBaselineYPt: labelBaselineY,
    });
  }
  return placements;
})();

/**
 * Generates a print-ready, exact-scale vector PDF 1.4 document containing all 30 APIR APIR
 * OpenCV `DICT_4X4_50` markers (IDs 0..29 -> `APIR-APIR-001`..`APIR-APIR-030`).
 *
 * Each ArUco marker measures strictly 0.50 x 0.50 in (36 x 36 pt at 72 pt/in) with complete
 * 1-cell black borders on a pure white background and clear card ID labels beneath.
 */
export function buildCardArucoMarkersPdfBytes(): Uint8Array {
  const ops: string[] = [];

  // 1. Pure white page background
  ops.push('1 1 1 rg');
  ops.push(`0 0 ${CARD_PDF_PAGE_WIDTH_PT} ${CARD_PDF_PAGE_HEIGHT_PT} re f`);

  // 2. Concise top print instruction header (outside sticker grid)
  const title = 'APIR APIR CARD ARUCO STICKERS - DICT_4X4_50 (IDS 0-29)';
  const subtitle = 'MARKER SIZE: 0.50 X 0.50 IN  |  PRINT AT 100% SCALE (NO SCALING)';
  ops.push('0.15 0.17 0.21 rg');
  ops.push('BT');
  ops.push('/F1 9.5 Tf');
  ops.push(
    `${fmtPt((CARD_PDF_PAGE_WIDTH_PT - measureHelveticaTextWidthPt(title, 9.5)) / 2)} ${fmtPt(CARD_PDF_PAGE_HEIGHT_PT - 42)} Td`
  );
  ops.push(`(${escapePdfLiteralString(title)}) Tj`);
  ops.push('ET');

  ops.push('0.38 0.42 0.48 rg');
  ops.push('BT');
  ops.push('/F1 7.2 Tf');
  ops.push(
    `${fmtPt((CARD_PDF_PAGE_WIDTH_PT - measureHelveticaTextWidthPt(subtitle, 7.2)) / 2)} ${fmtPt(CARD_PDF_PAGE_HEIGHT_PT - 57)} Td`
  );
  ops.push(`(${escapePdfLiteralString(subtitle)}) Tj`);
  ops.push('ET');

  // Crisp 0.50 in (36 pt) reference verification bar at top-right margin (well clear of grid)
  const refBarX = CARD_PDF_PAGE_WIDTH_PT - 46 - CARD_MARKER_SIZE_PT;
  const refBarY = CARD_PDF_PAGE_HEIGHT_PT - 76;
  ops.push('0.35 0.38 0.44 RG');
  ops.push('0.75 w');
  ops.push(`${fmtPt(refBarX)} ${fmtPt(refBarY)} m ${fmtPt(refBarX + CARD_MARKER_SIZE_PT)} ${fmtPt(refBarY)} l`);
  ops.push(`${fmtPt(refBarX)} ${fmtPt(refBarY - 3)} m ${fmtPt(refBarX)} ${fmtPt(refBarY + 3)} l`);
  ops.push(
    `${fmtPt(refBarX + CARD_MARKER_SIZE_PT)} ${fmtPt(refBarY - 3)} m ${fmtPt(refBarX + CARD_MARKER_SIZE_PT)} ${fmtPt(refBarY + 3)} l S`
  );
  ops.push('BT');
  ops.push('/F1 6 Tf');
  const scaleTag = '0.50 IN CHECK';
  ops.push(`${fmtPt(refBarX - measureHelveticaTextWidthPt(scaleTag, 6) - 5)} ${fmtPt(refBarY - 2)} Td`);
  ops.push(`(${escapePdfLiteralString(scaleTag)}) Tj`);
  ops.push('ET');

  // 3. Subtle dashed cutting guides around sticker cells (far outside marker quiet zones)
  ops.push('q');
  ops.push('0.80 0.82 0.86 RG');
  ops.push('0.45 w');
  ops.push('[3 3] 0 d');
  const cols = 5;
  const rows = 6;
  const first = CARD_STICKER_SHEET_LAYOUT[0];
  const gridLeft = first.cellXPt;
  const gridRight = first.cellXPt + cols * first.cellWidthPt;
  const gridTop = first.cellYPt + first.cellHeightPt;
  const gridBottom = gridTop - rows * first.cellHeightPt;

  for (let c = 0; c <= cols; c++) {
    const x = gridLeft + c * first.cellWidthPt;
    ops.push(`${fmtPt(x)} ${fmtPt(gridBottom)} m ${fmtPt(x)} ${fmtPt(gridTop)} l`);
  }
  for (let r = 0; r <= rows; r++) {
    const y = gridTop - r * first.cellHeightPt;
    ops.push(`${fmtPt(gridLeft)} ${fmtPt(y)} m ${fmtPt(gridRight)} ${fmtPt(y)} l`);
  }
  ops.push('S');
  ops.push('Q');

  // 4. Exact 0.50 x 0.50 in (36 x 36 pt) vector DICT_4X4_50 ArUco markers + card ID labels
  const cellPt = CARD_MARKER_SIZE_PT / 6; // exact 6 pt per module
  const labelFontSize = 7.5;

  for (const item of CARD_STICKER_SHEET_LAYOUT) {
    const grid = buildAruco4x4_50Matrix(item.spec.markerId);
    const markerTopY = item.markerYPt + CARD_MARKER_SIZE_PT;

    // Paint pure black merged horizontal runs per row so zero anti-aliasing seams appear
    ops.push('0 0 0 rg');
    for (let r = 0; r < 6; r++) {
      let c = 0;
      while (c < 6) {
        if (grid[r][c] === 0) {
          const runStart = c;
          while (c < 6 && grid[r][c] === 0) c++;
          const runLen = c - runStart;
          const rx = item.markerXPt + runStart * cellPt;
          const ry = markerTopY - (r + 1) * cellPt;
          const rw = runLen * cellPt;
          // Merge cleanly with row below if contiguous border/cell, keeping bottom row strictly inside 36 pt
          const rh = r < 5 ? cellPt + 0.02 : cellPt;
          const adjY = r < 5 ? ry - 0.02 : ry;
          ops.push(`${fmtPt(rx)} ${fmtPt(adjY)} ${fmtPt(rw)} ${fmtPt(rh)} re f`);
        } else {
          c++;
        }
      }
    }

    // Card ID label strictly below marker quiet zone
    const labelW = measureHelveticaTextWidthPt(item.spec.cardId, labelFontSize);
    ops.push('0.08 0.09 0.12 rg');
    ops.push('BT');
    ops.push(`/F1 ${labelFontSize} Tf`);
    ops.push(`${fmtPt(item.labelCenterXPt - labelW / 2)} ${fmtPt(item.labelBaselineYPt)} Td`);
    ops.push(`(${escapePdfLiteralString(item.spec.cardId)}) Tj`);
    ops.push('ET');
  }

  const contentStream = ops.join('\n') + '\n';
  const encoder = new TextEncoder();
  const contentBytes = encoder.encode(contentStream);

  const objects: string[] = [
    // 1: Catalog
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    // 2: Pages
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    // 3: Single US Letter Portrait Page (612 x 792 pt = 8.5 x 11 in at 72 pt/in)
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${CARD_PDF_PAGE_WIDTH_PT} ${CARD_PDF_PAGE_HEIGHT_PT}] /CropBox [0 0 ${CARD_PDF_PAGE_WIDTH_PT} ${CARD_PDF_PAGE_HEIGHT_PT}] /UserUnit 1 /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
    // 4: Standard Type1 Font (built-in Helvetica-Bold — zero embedding needed)
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    // 5: Page Content Stream
    `5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
    // 6: Document Info Metadata
    '6 0 obj\n<< /Title (APIR APIR ArUco Card Markers DICT_4X4_50) /Subject (30 Print-Ready 0.50 x 0.50 in ArUco Markers APIR-APIR-001 to APIR-APIR-030) /Creator (APIR APIR) >>\nendobj\n',
  ];

  const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const chunks: Uint8Array[] = [encoder.encode(header)];
  let offset = chunks[0].length;
  const offsets: number[] = [0]; // object 0 is always free at offset 0

  for (const obj of objects) {
    offsets.push(offset);
    const bytes = encoder.encode(obj);
    chunks.push(bytes);
    offset += bytes.length;
  }

  const xrefStart = offset;
  const xrefLines: string[] = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  for (let i = 1; i < offsets.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer =
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`;

  chunks.push(encoder.encode(xrefLines.join('') + trailer));

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export function downloadCardArucoMarkersPdf(
  filename = 'apir-apir-card-aruco-markers-dict4x4-50.pdf'
): void {
  const pdfBytes = buildCardArucoMarkersPdfBytes();
  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
