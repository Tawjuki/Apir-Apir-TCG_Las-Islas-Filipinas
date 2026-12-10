import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildArucoOriginalMatrix } from './aruco';
import { buildAruco4x4_50Matrix } from './arucoCardSheetPdf';
import {
  applyHomography,
  buildCssMatrix3dForQuad,
  computePlanarHomography,
  detectAllArucoMarkersInRgba,
  detectArucoMarkersInRgba,
  detectCardArucoMarkersInRgba,
  invertHomography,
  mapVideoNormalizedQuadToViewportPx,
  resolveArucoScreenZone,
  type Point2D,
} from './arucoDetector';

function createBlankRgbaCanvas(width: number, height: number, fillLuma = 235): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    buf[p] = fillLuma;
    buf[p + 1] = fillLuma;
    buf[p + 2] = fillLuma;
    buf[p + 3] = 255;
  }
  return buf;
}

function drawArucoMarkerWarped(
  rgba: Uint8Array,
  width: number,
  height: number,
  markerId: 0 | 1 | 2 | 3,
  dstQuadPx: readonly [Point2D, Point2D, Point2D, Point2D],
  rotationSteps = 0
): void {
  const mat = buildArucoOriginalMatrix(markerId);
  const srcQuad: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: -1, y: -1 },
    { x: 8, y: -1 },
    { x: 8, y: 8 },
    { x: -1, y: 8 },
  ];
  const rotatedDst: [Point2D, Point2D, Point2D, Point2D] = [
    dstQuadPx[(0 + rotationSteps) % 4],
    dstQuadPx[(1 + rotationSteps) % 4],
    dstQuadPx[(2 + rotationSteps) % 4],
    dstQuadPx[(3 + rotationSteps) % 4],
  ];
  const inv = computePlanarHomography(rotatedDst, srcQuad);
  if (!inv) throw new Error('Failed to compute marker warp homography');

  let minX = Math.floor(Math.min(...dstQuadPx.map((p) => p.x))) - 2;
  let maxX = Math.ceil(Math.max(...dstQuadPx.map((p) => p.x))) + 2;
  let minY = Math.floor(Math.min(...dstQuadPx.map((p) => p.y))) - 2;
  let maxY = Math.ceil(Math.max(...dstQuadPx.map((p) => p.y))) + 2;
  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(width - 1, maxX);
  maxY = Math.min(height - 1, maxY);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const uv = applyHomography(inv, { x: x + 0.5, y: y + 0.5 });
      if (!uv) continue;
      if (uv.x < -1 || uv.x > 8 || uv.y < -1 || uv.y > 8) continue;

      let luma = 248; // white quiet zone
      const col = Math.floor(uv.x);
      const row = Math.floor(uv.y);
      if (col >= 0 && col < 7 && row >= 0 && row < 7) {
        luma = mat[row][col] === 0 ? 16 : 244;
      }

      const p = (y * width + x) * 4;
      rgba[p] = luma;
      rgba[p + 1] = luma;
      rgba[p + 2] = luma;
      rgba[p + 3] = 255;
    }
  }
}

function drawCardAruco4x4Warped(
  rgba: Uint8Array,
  width: number,
  height: number,
  markerId: number,
  dstQuadPx: readonly [Point2D, Point2D, Point2D, Point2D],
  rotationSteps = 0
): void {
  const mat = buildAruco4x4_50Matrix(markerId);
  const srcQuad: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: -1, y: -1 },
    { x: 7, y: -1 },
    { x: 7, y: 7 },
    { x: -1, y: 7 },
  ];
  const rotatedDst: [Point2D, Point2D, Point2D, Point2D] = [
    dstQuadPx[(0 + rotationSteps) % 4],
    dstQuadPx[(1 + rotationSteps) % 4],
    dstQuadPx[(2 + rotationSteps) % 4],
    dstQuadPx[(3 + rotationSteps) % 4],
  ];
  const inv = computePlanarHomography(rotatedDst, srcQuad);
  if (!inv) throw new Error('Failed to compute card marker warp homography');

  let minX = Math.floor(Math.min(...dstQuadPx.map((p) => p.x))) - 2;
  let maxX = Math.ceil(Math.max(...dstQuadPx.map((p) => p.x))) + 2;
  let minY = Math.floor(Math.min(...dstQuadPx.map((p) => p.y))) - 2;
  let maxY = Math.ceil(Math.max(...dstQuadPx.map((p) => p.y))) + 2;
  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(width - 1, maxX);
  maxY = Math.min(height - 1, maxY);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const uv = applyHomography(inv, { x: x + 0.5, y: y + 0.5 });
      if (!uv) continue;
      if (uv.x < -1 || uv.x > 7 || uv.y < -1 || uv.y > 7) continue;

      let luma = 248;
      const col = Math.floor(uv.x);
      const row = Math.floor(uv.y);
      if (col >= 0 && col < 6 && row >= 0 && row < 6) {
        luma = mat[row][col] === 0 ? 14 : 246;
      }

      const p = (y * width + x) * 4;
      rgba[p] = luma;
      rgba[p + 1] = luma;
      rgba[p + 2] = luma;
      rgba[p + 3] = 255;
    }
  }
}

describe('ArUco Corner Marker Detector & Screen Zone Homography', () => {
  it('computes invertible planar homographies and CSS matrix3d strings accurately', () => {
    const dstQuad: readonly [Point2D, Point2D, Point2D, Point2D] = [
      { x: 180, y: 90 },
      { x: 1020, y: 120 },
      { x: 1110, y: 780 },
      { x: 115, y: 740 },
    ];
    const mat = buildCssMatrix3dForQuad(1200, 928, dstQuad);
    assert.ok(mat, 'Expected valid matrix3d result');
    assert.ok(mat.cssTransform.startsWith('matrix3d('));

    const stageCorners: Point2D[] = [
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 928 },
      { x: 0, y: 928 },
      { x: 600, y: 464 },
    ];

    for (let i = 0; i < 4; i++) {
      const projected = applyHomography(mat.forward, stageCorners[i]);
      assert.ok(projected);
      assert.ok(Math.abs(projected.x - dstQuad[i].x) < 1e-4);
      assert.ok(Math.abs(projected.y - dstQuad[i].y) < 1e-4);

      const roundTrip = applyHomography(mat.inverse, projected);
      assert.ok(roundTrip);
      assert.ok(Math.abs(roundTrip.x - stageCorners[i].x) < 1e-4);
      assert.ok(Math.abs(roundTrip.y - stageCorners[i].y) < 1e-4);
    }

    const invCheck = invertHomography(mat.forward);
    assert.ok(invCheck);
    const mid = applyHomography(mat.forward, stageCorners[4])!;
    const backMid = applyHomography(invCheck, mid)!;
    assert.ok(Math.hypot(backMid.x - 600, backMid.y - 464) < 1e-4);
  });

  it('maps normalized video coordinates to viewport pixels for object-contain without cropping', () => {
    const quad: readonly [Point2D, Point2D, Point2D, Point2D] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    // 640x480 (4:3) video letterboxed inside 1280x720 (16:9) viewport -> 960x720 centered (x offset 160)
    const mapped = mapVideoNormalizedQuadToViewportPx(quad, 640, 480, 1280, 720, 'contain');
    assert.ok(Math.abs(mapped[0].x - 160) < 1e-4);
    assert.ok(Math.abs(mapped[0].y - 0) < 1e-4);
    assert.ok(Math.abs(mapped[1].x - 1120) < 1e-4);
    assert.ok(Math.abs(mapped[2].y - 720) < 1e-4);
  });

  it('detects all 4 corner markers (0..3) and resolves 4-corner tilted perspective quad', () => {
    const W = 480;
    const H = 360;
    const rgba = createBlankRgbaCanvas(W, H, 195);

    // Draw a tilted sheet trapezoid on a medium gray tabletop
    const sheetQuad: readonly [Point2D, Point2D, Point2D, Point2D] = [
      { x: 64, y: 46 },
      { x: 406, y: 64 },
      { x: 432, y: 314 },
      { x: 42, y: 296 },
    ];
    const sheetH = computePlanarHomography(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      sheetQuad
    )!;

    // Fill sheet white interior
    const sheetInv = invertHomography(sheetH)!;
    for (let y = 30; y < 330; y++) {
      for (let x = 30; x < 445; x++) {
        const uv = applyHomography(sheetInv, { x, y });
        if (uv && uv.x >= 0 && uv.x <= 1 && uv.y >= 0 && uv.y <= 1) {
          const p = (y * W + x) * 4;
          rgba[p] = 248;
          rgba[p + 1] = 248;
          rgba[p + 2] = 248;
        }
      }
    }

    const warpMarkerBox = (markerId: 0 | 1 | 2 | 3, u0: number, v0: number, u1: number, v1: number, rot = 0) => {
      const box: [Point2D, Point2D, Point2D, Point2D] = [
        applyHomography(sheetH, { x: u0, y: v0 })!,
        applyHomography(sheetH, { x: u1, y: v0 })!,
        applyHomography(sheetH, { x: u1, y: v1 })!,
        applyHomography(sheetH, { x: u0, y: v1 })!,
      ];
      drawArucoMarkerWarped(rgba, W, H, markerId, box, rot);
    };

    warpMarkerBox(0, 0.04, 0.05, 0.22, 0.28, 0);
    warpMarkerBox(1, 0.04, 0.72, 0.22, 0.95, 1); // rotated 90° sticker should still map outer corner!
    warpMarkerBox(2, 0.78, 0.72, 0.96, 0.95, 2);
    warpMarkerBox(3, 0.78, 0.05, 0.96, 0.28, 3);

    const res = detectArucoMarkersInRgba(rgba, W, H, 'four_corner');
    assert.deepEqual(
      res.markers.map((m) => m.markerId),
      [0, 1, 2, 3]
    );
    assert.ok(res.zone, 'Expected resolved 4-corner ArUco zone');
    assert.equal(res.zone.modeUsed, '4-corner');
    assert.equal(res.zone.inferredCount, 0);
    assert.deepEqual(res.zone.detectedIds, [0, 1, 2, 3]);

    // Check resolved corners hug outer boundaries near sheetQuad normalized corners
    const tol = 0.075;
    assert.ok(Math.abs(res.zone.quad[0].x - sheetQuad[0].x / W) < tol);
    assert.ok(Math.abs(res.zone.quad[0].y - sheetQuad[0].y / H) < tol);
    assert.ok(Math.abs(res.zone.quad[2].x - sheetQuad[2].x / W) < tol);
    assert.ok(Math.abs(res.zone.quad[2].y - sheetQuad[2].y / H) < tol);
  });

  it('infers missing 4th corner in four_corner mode and projects single_marker play zone cleanly', () => {
    const W = 400;
    const H = 300;
    const rgba = createBlankRgbaCanvas(W, H, 245);

    drawArucoMarkerWarped(rgba, W, H, 0, [
      { x: 40, y: 30 },
      { x: 100, y: 30 },
      { x: 100, y: 90 },
      { x: 40, y: 90 },
    ]);
    drawArucoMarkerWarped(rgba, W, H, 1, [
      { x: 40, y: 210 },
      { x: 100, y: 210 },
      { x: 100, y: 270 },
      { x: 40, y: 270 },
    ]);
    drawArucoMarkerWarped(rgba, W, H, 3, [
      { x: 300, y: 30 },
      { x: 360, y: 30 },
      { x: 360, y: 90 },
      { x: 300, y: 90 },
    ]);

    const res3 = detectArucoMarkersInRgba(rgba, W, H, 'four_corner');
    assert.deepEqual(
      res3.markers.map((m) => m.markerId),
      [0, 1, 3]
    );
    assert.ok(res3.zone);
    assert.equal(res3.zone.modeUsed, '3-corner-inferred');
    assert.equal(res3.zone.inferredCount, 1);

    // Single marker projection mode when only ID 0 is visible
    const onlyZero = res3.markers.filter((m) => m.markerId === 0);
    assert.equal(resolveArucoScreenZone(onlyZero, 'four_corner'), null);
    const singleZone = resolveArucoScreenZone(onlyZero, 'single_marker');
    assert.ok(singleZone);
    assert.equal(singleZone.modeUsed, 'single-marker');
    assert.deepEqual(singleZone.detectedIds, [0]);
  });

  it('detects multiple DICT_4X4_50 card markers (001..030) across rotations alongside corner markers', () => {
    const W = 640;
    const H = 480;
    const rgba = createBlankRgbaCanvas(W, H, 244);

    // 2 corner markers (7x7 DICT_ARUCO_ORIGINAL)
    drawArucoMarkerWarped(rgba, W, H, 0, [
      { x: 24, y: 20 },
      { x: 84, y: 20 },
      { x: 84, y: 80 },
      { x: 24, y: 80 },
    ]);
    drawArucoMarkerWarped(rgba, W, H, 2, [
      { x: 556, y: 400 },
      { x: 616, y: 400 },
      { x: 616, y: 460 },
      { x: 556, y: 460 },
    ]);

    // 3 card markers (6x6 DICT_4X4_50): ID 0 -> '001', ID 5 -> '006', ID 29 -> '030'
    drawCardAruco4x4Warped(
      rgba,
      W,
      H,
      0,
      [
        { x: 160, y: 180 },
        { x: 202, y: 182 },
        { x: 200, y: 224 },
        { x: 158, y: 222 },
      ],
      0
    );
    drawCardAruco4x4Warped(
      rgba,
      W,
      H,
      5,
      [
        { x: 300, y: 200 },
        { x: 336, y: 200 },
        { x: 336, y: 236 },
        { x: 300, y: 236 },
      ],
      1
    );
    drawCardAruco4x4Warped(
      rgba,
      W,
      H,
      29,
      [
        { x: 430, y: 190 },
        { x: 454, y: 190 },
        { x: 454, y: 214 },
        { x: 430, y: 214 },
      ],
      2
    );

    const cardOnly = detectCardArucoMarkersInRgba(rgba, W, H);
    assert.deepEqual(
      cardOnly.map((m) => ({ markerId: m.markerId, code: m.code })),
      [
        { markerId: 0, code: '001' },
        { markerId: 5, code: '006' },
        { markerId: 29, code: '030' },
      ]
    );

    const combined = detectAllArucoMarkersInRgba(rgba, W, H, 'four_corner');
    assert.deepEqual(
      combined.markers.map((m) => m.markerId),
      [0, 2]
    );
    assert.deepEqual(
      combined.cardMarkers.map((m) => m.code),
      ['001', '006', '030']
    );
  });
});
