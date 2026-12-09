/**
 * Canonical 4-corner ArUco fiducial markers for phygital board & screen boundary tracking.
 *
 * Uses OpenCV DICT_ARUCO_ORIGINAL (7x7 marker = 1-bit black border + 5x5 Hamming(5,2) grid).
 * Each row maps 2 data bits from the 10-bit marker ID (MSB-first) to one of the four valid words:
 *   00 -> [1, 0, 0, 0, 0]
 *   01 -> [1, 0, 1, 1, 1]
 *   10 -> [0, 1, 0, 0, 1]
 *   11 -> [0, 1, 1, 1, 0]
 */

export type BoardCornerId = 'left_up' | 'left_down' | 'right_down' | 'right_up';

export type ArucoBit = 0 | 1;

export type MarkerPrintSizeCm = 4 | 5 | 6;

// US Letter Landscape: 11" wide x 8.5" tall (edge-to-edge, no safe margin)
export const LETTER_PAGE_WIDTH_IN = 11;
export const LETTER_PAGE_HEIGHT_IN = 8.5;
export const LETTER_PAGE_MARGIN_IN = 0;
export const LETTER_PRINTABLE_WIDTH_IN = LETTER_PAGE_WIDTH_IN - LETTER_PAGE_MARGIN_IN * 2; // 11.0"
export const LETTER_PRINTABLE_HEIGHT_IN = LETTER_PAGE_HEIGHT_IN - LETTER_PAGE_MARGIN_IN * 2; // 8.5"
export const LETTER_SHEET_DPI = 300;
export const LETTER_SHEET_WIDTH_PX = Math.round(LETTER_PAGE_WIDTH_IN * LETTER_SHEET_DPI); // 3300
export const LETTER_SHEET_HEIGHT_PX = Math.round(LETTER_PAGE_HEIGHT_IN * LETTER_SHEET_DPI); // 2550
export const LETTER_SHEET_MARGIN_PX = Math.round(LETTER_PAGE_MARGIN_IN * LETTER_SHEET_DPI); // 0

export interface BoardCornerMarkerSpec {
  readonly id: BoardCornerId;
  readonly markerId: 0 | 1 | 2 | 3;
  readonly label: string;
  readonly positionLabel: string;
  readonly shortCode: string;
  readonly dictionary: 'DICT_ARUCO_ORIGINAL';
  readonly fileSlug: string;
  readonly description: string;
}

const ARUCO_HAMMING_WORDS: readonly [
  readonly [ArucoBit, ArucoBit, ArucoBit, ArucoBit, ArucoBit],
  readonly [ArucoBit, ArucoBit, ArucoBit, ArucoBit, ArucoBit],
  readonly [ArucoBit, ArucoBit, ArucoBit, ArucoBit, ArucoBit],
  readonly [ArucoBit, ArucoBit, ArucoBit, ArucoBit, ArucoBit],
] = [
  [1, 0, 0, 0, 0],
  [1, 0, 1, 1, 1],
  [0, 1, 0, 0, 1],
  [0, 1, 1, 1, 0],
];

export const BOARD_CORNER_MARKERS: readonly BoardCornerMarkerSpec[] = [
  {
    id: 'left_up',
    markerId: 0,
    label: 'Left Up Corner',
    positionLabel: 'Top-Left Boundary',
    shortCode: 'LU · ID 0',
    dictionary: 'DICT_ARUCO_ORIGINAL',
    fileSlug: 'apir-apir-aruco-left-up-id0',
    description: 'Anchors the upper-left origin (0, 0) of the screen and physical board frame.',
  },
  {
    id: 'left_down',
    markerId: 1,
    label: 'Left Down Corner',
    positionLabel: 'Bottom-Left Boundary',
    shortCode: 'LD · ID 1',
    dictionary: 'DICT_ARUCO_ORIGINAL',
    fileSlug: 'apir-apir-aruco-left-down-id1',
    description: 'Anchors the lower-left edge near the player deck rack and card drop zone.',
  },
  {
    id: 'right_down',
    markerId: 2,
    label: 'Right Down Corner',
    positionLabel: 'Bottom-Right Boundary',
    shortCode: 'RD · ID 2',
    dictionary: 'DICT_ARUCO_ORIGINAL',
    fileSlug: 'apir-apir-aruco-right-down-id2',
    description: 'Anchors the lower-right edge to lock horizontal scale and perspective skew.',
  },
  {
    id: 'right_up',
    markerId: 3,
    label: 'Right Up Corner',
    positionLabel: 'Top-Right Boundary',
    shortCode: 'RU · ID 3',
    dictionary: 'DICT_ARUCO_ORIGINAL',
    fileSlug: 'apir-apir-aruco-right-up-id3',
    description: 'Anchors the upper-right enemy boundary to complete the 4-point screen homography.',
  },
];

export function getBoardCornerMarker(id: BoardCornerId): BoardCornerMarkerSpec {
  const found = BOARD_CORNER_MARKERS.find((m) => m.id === id);
  return found ?? BOARD_CORNER_MARKERS[0];
}

/**
 * Builds the canonical 7x7 binary grid for an OpenCV DICT_ARUCO_ORIGINAL marker ID.
 * `0` = solid black cell, `1` = white cell.
 */
export function buildArucoOriginalMatrix(markerId: number): ArucoBit[][] {
  if (!Number.isInteger(markerId) || markerId < 0 || markerId > 1023) {
    throw new RangeError(`markerId must be an integer in [0, 1023], got ${markerId}`);
  }

  const size = 7;
  const grid: ArucoBit[][] = Array.from({ length: size }, () =>
    Array<ArucoBit>(size).fill(0)
  );

  for (let innerRow = 0; innerRow < 5; innerRow++) {
    const pair = (markerId >> ((4 - innerRow) * 2)) & 3;
    const word = ARUCO_HAMMING_WORDS[pair];
    for (let innerCol = 0; innerCol < 5; innerCol++) {
      grid[innerRow + 1][innerCol + 1] = word[innerCol];
    }
  }

  return grid;
}

/**
 * Builds a crisp vector SVG string with a pure white quiet-zone margin for reliable camera tracking.
 */
export function buildArucoMarkerSvg(
  spec: BoardCornerMarkerSpec,
  options: { sizePx?: number; quietZoneCells?: number } = {}
): string {
  const sizePx = Math.max(128, Math.round(options.sizePx ?? 512));
  const quiet = Math.max(1, Math.round(options.quietZoneCells ?? 1));
  const matrix = buildArucoOriginalMatrix(spec.markerId);
  const gridCells = matrix.length; // 7
  const totalCells = gridCells + quiet * 2; // 9

  const blackRects: string[] = [];
  for (let r = 0; r < gridCells; r++) {
    for (let c = 0; c < gridCells; c++) {
      if (matrix[r][c] === 0) {
        blackRects.push(
          `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#000000"/>`
        );
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${totalCells} ${totalCells}" shape-rendering="crispEdges" role="img" aria-label="${spec.label} ArUco marker ID ${spec.markerId}">`,
    `<title>${spec.label} (${spec.dictionary} ID ${spec.markerId})</title>`,
    `<rect x="0" y="0" width="${totalCells}" height="${totalCells}" fill="#FFFFFF"/>`,
    ...blackRects,
    `</svg>`,
  ].join('');
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Injects an explicit PNG pHYs chunk (pixels-per-meter) so OS viewers and printers
 * read the exact 11" x 8.5" physical page size at 300 DPI instead of defaulting to 72/96 DPI.
 */
export function injectPngDpiMetadata(pngBytes: Uint8Array, dpi = LETTER_SHEET_DPI): Uint8Array {
  const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  if (pngBytes.length < 33) return pngBytes;
  for (let i = 0; i < PNG_SIG.length; i++) {
    if (pngBytes[i] !== PNG_SIG[i]) return pngBytes;
  }

  // First chunk after 8-byte signature is IHDR (4 len + 4 type + 13 data + 4 crc = 25 bytes -> ends at offset 33)
  const insertOffset = 33;
  const ppm = Math.round(dpi / 0.0254); // 300 DPI -> 11811 px/m

  const physChunk = new Uint8Array(21);
  const view = new DataView(physChunk.buffer);
  view.setUint32(0, 9, false); // chunk data length = 9 bytes
  physChunk[4] = 0x70; // 'p'
  physChunk[5] = 0x48; // 'H'
  physChunk[6] = 0x59; // 'Y'
  physChunk[7] = 0x73; // 's'
  view.setUint32(8, ppm, false);
  view.setUint32(12, ppm, false);
  physChunk[16] = 1; // unit = meters
  const crc = crc32(physChunk.subarray(4, 17));
  view.setUint32(17, crc, false);

  const out = new Uint8Array(pngBytes.length + physChunk.length);
  out.set(pngBytes.subarray(0, insertOffset), 0);
  out.set(physChunk, insertOffset);
  out.set(pngBytes.subarray(insertOffset), insertOffset + physChunk.length);
  return out;
}

/**
 * Builds an exact 11" x 8.5" (US Letter Landscape) vector SVG sheet with no outer page margin
 * containing ONLY the four corner ArUco markers on a pure white background (no center text or labels).
 */
export function buildLetterStickerSheetSvg(options: {
  markerSizeCm?: MarkerPrintSizeCm;
} = {}): string {
  const markerSizeCm: MarkerPrintSizeCm = options.markerSizeCm ?? 5;
  const markerIn = markerSizeCm / 2.54;
  const cellIn = markerIn / 9; // 7x7 marker + 1-cell white quiet zone on each side = 9 cells

  const leftX = LETTER_PAGE_MARGIN_IN;
  const topY = LETTER_PAGE_MARGIN_IN;
  const rightX = LETTER_PAGE_WIDTH_IN - LETTER_PAGE_MARGIN_IN - markerIn;
  const bottomY = LETTER_PAGE_HEIGHT_IN - LETTER_PAGE_MARGIN_IN - markerIn;

  const placements: Array<{ cornerId: BoardCornerId; x: number; y: number }> = [
    { cornerId: 'left_up', x: leftX, y: topY },
    { cornerId: 'left_down', x: leftX, y: bottomY },
    { cornerId: 'right_down', x: rightX, y: bottomY },
    { cornerId: 'right_up', x: rightX, y: topY },
  ];

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LETTER_PAGE_WIDTH_IN}in" height="${LETTER_PAGE_HEIGHT_IN}in" viewBox="0 0 ${LETTER_PAGE_WIDTH_IN} ${LETTER_PAGE_HEIGHT_IN}" shape-rendering="crispEdges" role="img" aria-label="11 by 8.5 inch Landscape ArUco Corner Sticker Sheet">`,
    `<title>Apir Apir 11x8.5 ArUco Corner Sticker Sheet (${markerSizeCm}cm, full-bleed)</title>`,
    `<rect x="0" y="0" width="${LETTER_PAGE_WIDTH_IN}" height="${LETTER_PAGE_HEIGHT_IN}" fill="#FFFFFF"/>`,
  ];

  for (const p of placements) {
    const spec = getBoardCornerMarker(p.cornerId);
    const matrix = buildArucoOriginalMatrix(spec.markerId);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 0) {
          const rx = p.x + (c + 1) * cellIn;
          const ry = p.y + (r + 1) * cellIn;
          parts.push(
            `<rect x="${rx.toFixed(4)}" y="${ry.toFixed(4)}" width="${(cellIn + 0.0004).toFixed(4)}" height="${(cellIn + 0.0004).toFixed(4)}" fill="#000000"/>`
          );
        }
      }
    }
  }

  parts.push('</svg>');
  return parts.join('');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadArucoSvg(spec: BoardCornerMarkerSpec): void {
  const svg = buildArucoMarkerSvg(spec, { sizePx: 1024, quietZoneCells: 1 });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${spec.fileSlug}.svg`);
}

export function downloadLetterStickerSheetSvg(options: {
  markerSizeCm?: MarkerPrintSizeCm;
} = {}): void {
  const markerSizeCm = options.markerSizeCm ?? 5;
  const svg = buildLetterStickerSheetSvg({ markerSizeCm });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `apir-apir-aruco-11x8.5-${markerSizeCm}cm-sticker-sheet.svg`);
}

export async function downloadArucoPng(
  spec: BoardCornerMarkerSpec,
  pixelSize: number = 1026
): Promise<void> {
  const quiet = 1;
  const matrix = buildArucoOriginalMatrix(spec.markerId);
  const totalCells = matrix.length + quiet * 2; // 9
  const cellPx = Math.max(32, Math.round(pixelSize / totalCells));
  const canvasSize = cellPx * totalCells;

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for PNG export.');
  }

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasSize, canvasSize);

  ctx.fillStyle = '#000000';
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c] === 0) {
        ctx.fillRect((c + quiet) * cellPx, (r + quiet) * cellPx, cellPx, cellPx);
      }
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('PNG export failed.'));
    }, 'image/png');
  });
  triggerBlobDownload(blob, `${spec.fileSlug}.png`);
}

/**
 * Generates an exact 11" x 8.5" (US Letter Landscape, 3300 x 2550 px at 300 DPI with embedded pHYs metadata)
 * printable sticker-paper PNG containing ONLY the 4 corner ArUco markers flush to the page edges.
 */
export async function downloadFourCornerCalibrationSheetPng(options: {
  markerSizeCm?: MarkerPrintSizeCm;
} = {}): Promise<void> {
  const markerSizeCm: MarkerPrintSizeCm = options.markerSizeCm ?? 5;
  const width = LETTER_SHEET_WIDTH_PX; // 3300 (11.0" @ 300 DPI)
  const height = LETTER_SHEET_HEIGHT_PX; // 2550 (8.5" @ 300 DPI)
  const margin = LETTER_SHEET_MARGIN_PX; // 0 (no outer page margin)

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for 11x8.5 sheet export.');
  }

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const quiet = 1;
  const targetMarkerPx = (markerSizeCm / 2.54) * LETTER_SHEET_DPI;
  const cellPx = Math.max(24, Math.round(targetMarkerPx / 9));
  const markerSpan = 9 * cellPx;

  const placements: Array<{ cornerId: BoardCornerId; x: number; y: number }> = [
    { cornerId: 'left_up', x: margin, y: margin },
    { cornerId: 'left_down', x: margin, y: height - margin - markerSpan },
    { cornerId: 'right_down', x: width - margin - markerSpan, y: height - margin - markerSpan },
    { cornerId: 'right_up', x: width - margin - markerSpan, y: margin },
  ];

  for (const { cornerId, x, y } of placements) {
    const spec = getBoardCornerMarker(cornerId);
    const matrix = buildArucoOriginalMatrix(spec.markerId);

    ctx.fillStyle = '#000000';
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 0) {
          ctx.fillRect(x + (c + quiet) * cellPx, y + (r + quiet) * cellPx, cellPx, cellPx);
        }
      }
    }
  }

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('11x8.5 PNG export failed.'));
    }, 'image/png');
  });
  const rawBuffer = new Uint8Array(await rawBlob.arrayBuffer());
  const dpiPngBytes = injectPngDpiMetadata(rawBuffer, LETTER_SHEET_DPI);
  const finalBlob = new Blob([dpiPngBytes.buffer as ArrayBuffer], { type: 'image/png' });
  triggerBlobDownload(finalBlob, `apir-apir-aruco-11x8.5-${markerSizeCm}cm-sticker-sheet.png`);
}
