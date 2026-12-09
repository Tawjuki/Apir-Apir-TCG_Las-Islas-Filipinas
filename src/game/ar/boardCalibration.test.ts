import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ArucoFrameScanResult, DetectedArucoMarker, Point2D } from '../arucoDetector';
import {
  BoardCoordinateSystem,
  CalibrationSessionManager,
  DEFAULT_PHYSICAL_BOARD_CONFIG,
  clearCalibrationSession,
  loadCalibrationFromSession,
  saveCalibrationToSession,
  type CameraCalibrationMeta,
} from './index';

const TEST_CAMERA_META: CameraCalibrationMeta = {
  deviceId: 'droidcam-usb',
  videoWidth: 1280,
  videoHeight: 720,
  aspectRatio: 1280 / 720,
};

function makeMarker(
  markerId: 0 | 1 | 2 | 3,
  cx: number,
  cy: number,
  half = 0.04
): DetectedArucoMarker {
  return {
    markerId,
    center: { x: cx, y: cy },
    corners: [
      { x: cx - half, y: cy - half },
      { x: cx + half, y: cy - half },
      { x: cx + half, y: cy + half },
      { x: cx - half, y: cy + half },
    ],
    confidence: 0.95,
    hammingDistance: 0,
  };
}

function makeFourCornerScan(
  quad: readonly [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0.15, y: 0.15 },
    { x: 0.85, y: 0.18 },
    { x: 0.88, y: 0.82 },
    { x: 0.12, y: 0.79 },
  ],
  offsetX = 0,
  offsetY = 0
): ArucoFrameScanResult {
  const shifted: [Point2D, Point2D, Point2D, Point2D] = [
    { x: quad[0].x + offsetX, y: quad[0].y + offsetY },
    { x: quad[1].x + offsetX, y: quad[1].y + offsetY },
    { x: quad[2].x + offsetX, y: quad[2].y + offsetY },
    { x: quad[3].x + offsetX, y: quad[3].y + offsetY },
  ];
  return {
    markers: [
      makeMarker(0, shifted[0].x + 0.04, shifted[0].y + 0.04),
      makeMarker(1, shifted[3].x + 0.04, shifted[3].y - 0.04),
      makeMarker(2, shifted[2].x - 0.04, shifted[2].y - 0.04),
      makeMarker(3, shifted[1].x - 0.04, shifted[1].y + 0.04),
    ],
    zone: {
      quad: shifted,
      detectedIds: [0, 1, 2, 3],
      inferredCount: 0,
      modeUsed: '4-corner',
    },
  };
}

describe('One-Time AR Board Calibration & Persistent Coordinate System', () => {
  it('requires all 4 markers and stable frames before locking calibration in four_corner mode', () => {
    const manager = new CalibrationSessionManager({
      requiredStableFrames4Corner: 3,
      persistSession: false,
    });

    // Only 3 markers visible -> must NOT lock calibration even if zone could be inferred
    const partialScan: ArucoFrameScanResult = {
      markers: [
        makeMarker(0, 0.2, 0.2),
        makeMarker(1, 0.2, 0.8),
        makeMarker(3, 0.8, 0.2),
      ],
      zone: {
        quad: [
          { x: 0.16, y: 0.16 },
          { x: 0.84, y: 0.16 },
          { x: 0.84, y: 0.84 },
          { x: 0.16, y: 0.84 },
        ],
        detectedIds: [0, 1, 3],
        inferredCount: 1,
        modeUsed: '3-corner-inferred',
      },
    };

    const r0 = manager.pushCalibrationScan(partialScan, TEST_CAMERA_META, 'four_corner', 100);
    assert.equal(r0.lockedNow, false);
    assert.equal(manager.isCalibrated(), false);
    assert.deepEqual(r0.progress.missingIds, [2]);
    assert.match(r0.progress.statusMessage, /RD·2/);

    // 3 stable 4-corner frames lock calibration cleanly
    const fullScan = makeFourCornerScan();
    assert.equal(
      manager.pushCalibrationScan(fullScan, TEST_CAMERA_META, 'four_corner', 200).lockedNow,
      false
    );
    assert.equal(manager.getStatus(), 'calibrating');
    assert.equal(
      manager.pushCalibrationScan(fullScan, TEST_CAMERA_META, 'four_corner', 300).lockedNow,
      false
    );
    const locked = manager.pushCalibrationScan(fullScan, TEST_CAMERA_META, 'four_corner', 400);
    assert.equal(locked.lockedNow, true);
    assert.ok(locked.calibration);
    assert.equal(manager.isCalibrated(), true);
    assert.equal(manager.getStatus(), 'calibrated');
  });

  it('rejects degenerate/skewed geometry with a clear message instead of locking a bad board', () => {
    const manager = new CalibrationSessionManager({
      requiredStableFrames4Corner: 2,
      persistSession: false,
    });

    const tinySkewedScan: ArucoFrameScanResult = {
      markers: [
        makeMarker(0, 0.4, 0.4),
        makeMarker(1, 0.4, 0.42),
        makeMarker(2, 0.42, 0.42),
        makeMarker(3, 0.42, 0.4),
      ],
      zone: {
        quad: [
          { x: 0.4, y: 0.4 },
          { x: 0.42, y: 0.4 },
          { x: 0.42, y: 0.42 },
          { x: 0.4, y: 0.42 },
        ],
        detectedIds: [0, 1, 2, 3],
        inferredCount: 0,
        modeUsed: '4-corner',
      },
    };

    const res = manager.pushCalibrationScan(tinySkewedScan, TEST_CAMERA_META, 'four_corner', 100);
    assert.equal(res.lockedNow, false);
    assert.equal(manager.isCalibrated(), false);
    assert.equal(res.progress.hasError, true);
    assert.ok(res.progress.statusMessage.length > 10);
  });

  it('keeps calibration locked and coordinate system active when all markers are covered', () => {
    const manager = new CalibrationSessionManager({
      requiredStableFrames4Corner: 2,
      persistSession: false,
    });
    const scan = makeFourCornerScan();
    manager.pushCalibrationScan(scan, TEST_CAMERA_META, 'four_corner', 100);
    const locked = manager.pushCalibrationScan(scan, TEST_CAMERA_META, 'four_corner', 200);
    assert.ok(locked.calibration);
    const savedQuad = locked.calibration.boardQuadNormalized;

    // Simulate all 4 markers completely covered by hands/cards
    const occludedScan: ArucoFrameScanResult = { markers: [], zone: null };
    const afterOcclusion = manager.pushCalibrationScan(
      occludedScan,
      TEST_CAMERA_META,
      'four_corner',
      300
    );
    assert.equal(afterOcclusion.lockedNow, false);
    assert.equal(manager.isCalibrated(), true);
    assert.equal(manager.getStatus(), 'calibrated');
    assert.deepEqual(manager.getCalibration()?.boardQuadNormalized, savedQuad);

    // Passive movement check during occlusion must NOT trigger a false warning
    const moveRes = manager.checkForMovement(occludedScan, TEST_CAMERA_META);
    assert.equal(moveRes.moved, false);
    assert.equal(manager.getStatus(), 'calibrated');
  });

  it('flags recalibration_suggested only on genuine marker shift or camera shift, and resets cleanly', () => {
    const manager = new CalibrationSessionManager({
      requiredStableFrames4Corner: 1,
      persistSession: false,
    });
    manager.pushCalibrationScan(makeFourCornerScan(), TEST_CAMERA_META, 'four_corner', 100);
    assert.equal(manager.isCalibrated(), true);

    // Shifted physical board (12% normalized shift across 3 samples)
    const shiftedScan = makeFourCornerScan(undefined, 0.12, 0.08);
    assert.equal(manager.checkForMovement(shiftedScan, TEST_CAMERA_META).moved, false);
    assert.equal(manager.checkForMovement(shiftedScan, TEST_CAMERA_META).moved, false);
    const third = manager.checkForMovement(shiftedScan, TEST_CAMERA_META);
    assert.equal(third.moved, true);
    assert.equal(manager.getStatus(), 'recalibration_suggested');
    assert.equal(manager.isCalibrated(), true); // Island stays visible until user recalibrates

    manager.recalibrate(false);
    assert.equal(manager.isCalibrated(), false);
    assert.equal(manager.getStatus(), 'uncalibrated');
    assert.equal(manager.getCalibration(), null);
  });

  it('converts camera coordinates into calibrated 12x7 board coordinates without markers', () => {
    const manager = new CalibrationSessionManager({
      boardConfig: DEFAULT_PHYSICAL_BOARD_CONFIG,
      requiredStableFrames4Corner: 1,
      persistSession: false,
    });
    const quad: readonly [Point2D, Point2D, Point2D, Point2D] = [
      { x: 0.1, y: 0.2 },
      { x: 0.9, y: 0.2 },
      { x: 0.9, y: 0.8 },
      { x: 0.1, y: 0.8 },
    ];
    const locked = manager.pushCalibrationScan(
      makeFourCornerScan(quad),
      TEST_CAMERA_META,
      'four_corner',
      100
    );
    assert.ok(locked.calibration);

    const coords = BoardCoordinateSystem.fromCalibration(locked.calibration, 1200, 928)!;
    assert.ok(coords);
    const vpTransform = coords.computeViewportTransform(1280, 720, 1280, 720, 'contain');
    assert.ok(vpTransform);

    const cameraCenter = { x: 0.5, y: 0.5 };
    const boardNorm = coords.cameraNormToBoardNorm(cameraCenter)!;
    const boardInches = coords.cameraNormToPhysicalInches(cameraCenter)!;
    assert.ok(boardNorm);
    assert.ok(boardInches);
    assert.equal(coords.isInsideBoard(boardNorm), true);
    assert.ok(Math.abs(boardNorm.x - 0.5) < 1e-4);
    assert.ok(Math.abs(boardNorm.y - 0.5) < 1e-4);
    assert.ok(Math.abs(boardInches.x - 6.0) < 1e-3);
    assert.ok(Math.abs(boardInches.y - 3.5) < 1e-3);
  });

  it('saves, loads, and clears session-scoped calibration cleanly', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const manager = new CalibrationSessionManager({
      requiredStableFrames4Corner: 1,
      persistSession: false,
    });
    const locked = manager.pushCalibrationScan(
      makeFourCornerScan(),
      TEST_CAMERA_META,
      'four_corner',
      1234
    );
    assert.ok(locked.calibration);

    saveCalibrationToSession(locked.calibration, mockStorage);
    const loaded = loadCalibrationFromSession(mockStorage);
    assert.ok(loaded);
    assert.deepEqual(loaded.boardQuadNormalized, locked.calibration.boardQuadNormalized);

    clearCalibrationSession(mockStorage);
    assert.equal(loadCalibrationFromSession(mockStorage), null);
  });
});
