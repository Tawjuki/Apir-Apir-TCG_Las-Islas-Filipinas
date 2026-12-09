import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BOARD_CORNER_MARKERS,
  LETTER_PAGE_HEIGHT_IN,
  LETTER_PAGE_MARGIN_IN,
  LETTER_PAGE_WIDTH_IN,
  LETTER_PRINTABLE_HEIGHT_IN,
  LETTER_PRINTABLE_WIDTH_IN,
  buildArucoMarkerSvg,
  buildArucoOriginalMatrix,
  buildLetterStickerSheetSvg,
  getBoardCornerMarker,
  injectPngDpiMetadata,
} from './aruco';
import {
  APIR_CARD_MARKER_SPECS,
  CARD_MARKER_SIZE_IN,
  CARD_MARKER_SIZE_PT,
  CARD_PDF_PAGE_HEIGHT_PT,
  CARD_PDF_PAGE_WIDTH_PT,
  CARD_STICKER_SHEET_LAYOUT,
  buildAruco4x4_50Matrix,
  buildCardArucoMarkersPdfBytes,
  buildCardArucoSvg,
} from './arucoCardSheetPdf';
import { DEFAULT_SETTINGS } from './settings';
import { ArucoMarkersView } from '../components/ArucoMarkersView';
import { ArucoMarkersDialog } from '../components/play/PhygitalArGate';

describe('4-Corner Phygital ArUco Markers', () => {
  it('defines exactly 4 fixed distinct corner markers for Left Up, Left Down, Right Down, and Right Up', () => {
    assert.equal(BOARD_CORNER_MARKERS.length, 4);
    assert.deepEqual(
      BOARD_CORNER_MARKERS.map((m) => m.id),
      ['left_up', 'left_down', 'right_down', 'right_up']
    );
    assert.deepEqual(
      BOARD_CORNER_MARKERS.map((m) => m.markerId),
      [0, 1, 2, 3]
    );
    assert.deepEqual(
      BOARD_CORNER_MARKERS.map((m) => m.label),
      ['Left Up Corner', 'Left Down Corner', 'Right Down Corner', 'Right Up Corner']
    );
    assert.equal(getBoardCornerMarker('right_up').markerId, 3);
  });

  it('builds canonical 7x7 DICT_ARUCO_ORIGINAL matrices with solid black borders and distinct bit patterns', () => {
    const serializedPatterns = new Set<string>();

    for (const marker of BOARD_CORNER_MARKERS) {
      const matrix = buildArucoOriginalMatrix(marker.markerId);
      assert.equal(matrix.length, 7);
      for (const row of matrix) {
        assert.equal(row.length, 7);
      }

      // Outer 1-cell border must be all black (0)
      for (let i = 0; i < 7; i++) {
        assert.equal(matrix[0][i], 0, `${marker.id} top border must be black`);
        assert.equal(matrix[6][i], 0, `${marker.id} bottom border must be black`);
        assert.equal(matrix[i][0], 0, `${marker.id} left border must be black`);
        assert.equal(matrix[i][6], 0, `${marker.id} right border must be black`);
      }

      // Inner 5x5 rows must match valid DICT_ARUCO_ORIGINAL Hamming(5,2) words
      const validWords = new Set(['10000', '10111', '01001', '01110']);
      for (let r = 1; r <= 5; r++) {
        const innerWord = matrix[r].slice(1, 6).join('');
        assert.ok(validWords.has(innerWord), `${marker.id} row ${r} invalid Hamming word: ${innerWord}`);
      }

      serializedPatterns.add(matrix.map((r) => r.join('')).join('/'));
    }

    assert.equal(serializedPatterns.size, 4, 'All 4 corner markers must have distinct bit matrices');

    // Verify bottom row differences for IDs 0..3
    assert.equal(buildArucoOriginalMatrix(0)[5].slice(1, 6).join(''), '10000');
    assert.equal(buildArucoOriginalMatrix(1)[5].slice(1, 6).join(''), '10111');
    assert.equal(buildArucoOriginalMatrix(2)[5].slice(1, 6).join(''), '01001');
    assert.equal(buildArucoOriginalMatrix(3)[5].slice(1, 6).join(''), '01110');
  });

  it('generates exact 11x8.5 landscape SVG sticker sheet with zero outer margin and embeds 300 DPI pHYs PNG metadata', () => {
    assert.equal(LETTER_PAGE_WIDTH_IN, 11);
    assert.equal(LETTER_PAGE_HEIGHT_IN, 8.5);
    assert.equal(LETTER_PAGE_MARGIN_IN, 0);
    assert.equal(LETTER_PRINTABLE_WIDTH_IN, 11);
    assert.equal(LETTER_PRINTABLE_HEIGHT_IN, 8.5);

    const sheetSvg = buildLetterStickerSheetSvg({ markerSizeCm: 5 });
    assert.ok(sheetSvg.includes('width="11in"'));
    assert.ok(sheetSvg.includes('height="8.5in"'));
    assert.ok(sheetSvg.includes('viewBox="0 0 11 8.5"'));
    // Must contain only the ArUco marker rects (no <text> clutter or dashed center guides)
    assert.ok(!sheetSvg.includes('<text'));
    assert.ok(!sheetSvg.includes('stroke-dasharray'));

    // Minimal synthetic PNG header + IHDR (33 bytes)
    const fakePng = new Uint8Array(45);
    fakePng.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
    const withDpi = injectPngDpiMetadata(fakePng, 300);
    assert.equal(withDpi.length, fakePng.length + 21);
    // pHYs chunk starts at offset 33, type bytes at 37..40
    assert.equal(String.fromCharCode(withDpi[37], withDpi[38], withDpi[39], withDpi[40]), 'pHYs');
    const view = new DataView(withDpi.buffer, withDpi.byteOffset, withDpi.byteLength);
    assert.equal(view.getUint32(41, false), 11811); // 300 DPI in pixels/meter
    assert.equal(view.getUint32(45, false), 11811);
    assert.equal(withDpi[49], 1); // meters unit
  });

  it('generates crisp SVG strings and renders ArucoMarkersView SSR markup cleanly', () => {
    for (const marker of BOARD_CORNER_MARKERS) {
      const svg = buildArucoMarkerSvg(marker, { sizePx: 512, quietZoneCells: 1 });
      assert.ok(svg.includes('viewBox="0 0 9 9"'));
      assert.ok(svg.includes('shape-rendering="crispEdges"'));
      assert.ok(svg.includes('fill="#FFFFFF"'));
      assert.ok(svg.includes('fill="#000000"'));
      assert.ok(svg.includes(marker.label));
    }

    const html = renderToStaticMarkup(
      React.createElement(ArucoMarkersView, {
        settings: DEFAULT_SETTINGS,
        onUpdateSettings: () => {},
        onBack: () => {},
      })
    );
    assert.ok(html.includes('Left Up Corner'));
    assert.ok(html.includes('Left Down Corner'));
    assert.ok(html.includes('Right Down Corner'));
    assert.ok(html.includes('Right Up Corner'));
    assert.ok(html.includes('Download 4-Corner Sheet'));
    assert.ok(html.includes('Print 11×8.5 Sheet'));
    assert.ok(html.includes('11×8.5 SVG'));
    assert.ok(html.includes('data-testid="aruco-print-sheet"'));
    assert.ok(html.includes('w-[11in] h-[8.5in]'));
    assert.ok(html.includes('download-png-left_up'));
    assert.ok(html.includes('download-svg-right_up'));
    assert.ok(html.includes('data-testid="download-card-aruco-pdf-btn"'));
    assert.ok(html.includes('data-testid="download-card-aruco-pdf-section-btn"'));
    assert.ok(html.includes('APIR-APIR-001'));
    assert.ok(html.includes('APIR-APIR-030'));

    const dialogHtml = renderToStaticMarkup(
      React.createElement(ArucoMarkersDialog, {
        open: true,
        settings: DEFAULT_SETTINGS,
        onClose: () => {},
      })
    );
    assert.ok(dialogHtml.includes('data-testid="dialog-download-card-aruco-pdf-btn"'));
    assert.ok(dialogHtml.includes('Download PDF'));
  });
});

describe('APIR Card ArUco Sticker PDF (OpenCV DICT_4X4_50)', () => {
  it('maps marker IDs 0..29 to APIR-APIR-001 through APIR-APIR-030 with valid 6x6 DICT_4X4_50 grids', () => {
    assert.equal(APIR_CARD_MARKER_SPECS.length, 30);
    assert.equal(APIR_CARD_MARKER_SPECS[0].markerId, 0);
    assert.equal(APIR_CARD_MARKER_SPECS[0].cardId, 'APIR-APIR-001');
    assert.equal(APIR_CARD_MARKER_SPECS[29].markerId, 29);
    assert.equal(APIR_CARD_MARKER_SPECS[29].cardId, 'APIR-APIR-030');

    const rotate4x4Ccw = (inner: number[][]): number[][] =>
      Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (__, c) => inner[c][3 - r]));

    const allRotatedKeys = new Set<string>();
    for (const spec of APIR_CARD_MARKER_SPECS) {
      const grid = buildAruco4x4_50Matrix(spec.markerId);
      assert.equal(grid.length, 6);
      for (let i = 0; i < 6; i++) {
        assert.equal(grid[i].length, 6);
        assert.equal(grid[0][i], 0, `${spec.cardId} top border must be black`);
        assert.equal(grid[5][i], 0, `${spec.cardId} bottom border must be black`);
        assert.equal(grid[i][0], 0, `${spec.cardId} left border must be black`);
        assert.equal(grid[i][5], 0, `${spec.cardId} right border must be black`);
      }

      let cur: number[][] = grid.slice(1, 5).map((row) => row.slice(1, 5));
      for (let rot = 0; rot < 4; rot++) {
        const key = cur.map((r) => r.join('')).join('/');
        assert.ok(!allRotatedKeys.has(key), `Duplicate/rotationally colliding pattern for ${spec.cardId}`);
        allRotatedKeys.add(key);
        cur = rotate4x4Ccw(cur);
      }

      const svg = buildCardArucoSvg(spec);
      assert.ok(svg.includes('viewBox="0 0 8 8"'));
      assert.ok(svg.includes(spec.cardId));
    }

    assert.equal(allRotatedKeys.size, 120);
  });

  it('builds a valid print-ready 1:1 vector PDF with exact 0.50 x 0.50 in markers and non-overlapping sticker cells', () => {
    assert.equal(CARD_MARKER_SIZE_IN, 0.5);
    assert.equal(CARD_MARKER_SIZE_PT, 36);
    assert.equal(CARD_PDF_PAGE_WIDTH_PT, 612);
    assert.equal(CARD_PDF_PAGE_HEIGHT_PT, 792);
    assert.equal(CARD_STICKER_SHEET_LAYOUT.length, 30);

    for (const placement of CARD_STICKER_SHEET_LAYOUT) {
      assert.equal(placement.markerSizePt, 36);
      assert.ok(placement.markerXPt >= placement.cellXPt + 24);
      assert.ok(placement.cellXPt + placement.cellWidthPt - (placement.markerXPt + 36) >= 24);
      assert.ok(placement.markerYPt - placement.labelBaselineYPt >= 12);
    }

    const pdfBytes = buildCardArucoMarkersPdfBytes();
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);

    assert.ok(pdfText.startsWith('%PDF-1.4\n'));
    assert.ok(pdfText.includes('/MediaBox [0 0 612 792]'));
    assert.ok(pdfText.includes('/BaseFont /Helvetica-Bold'));
    assert.ok(pdfText.includes('xref\n'));
    assert.ok(pdfText.includes('%%EOF\n'));

    for (const spec of APIR_CARD_MARKER_SPECS) {
      assert.ok(pdfText.includes(`(${spec.cardId}) Tj`), `Missing label ${spec.cardId} in PDF stream`);
    }
  });
});


