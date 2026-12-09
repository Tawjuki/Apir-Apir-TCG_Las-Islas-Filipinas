import assert from 'node:assert/strict';
import test from 'node:test';
import { CardSlotScannerStateMachine } from '../phygitalScanCore';
import { DEFAULT_PHYSICAL_BOARD_CONFIG } from './boardCalibration';
import { BoardCoordinateSystem } from './boardCoordinates';
import {
  buildArPlacementZoneLayout,
  DEFAULT_PHYSICAL_CARD_SLOT,
  estimatePhysicalCardScaleAtCameraHeight,
  findPlacementSlotAtBoardNorm,
  getScanningSlotCornersBoardNorm,
  getScanningSlotCornersCameraNorm,
} from './cardSlotRecognition';
import type { BoardCalibrationData } from './types';

test('CardSlotScannerStateMachine recognizes once per placement, prevents duplicates while sitting, detects removal, and resets for next card', () => {
  const scanner = new CardSlotScannerStateMachine({
    requiredMatchFrames: 3,
    requiredRemovalFrames: 4,
    uncertainThresholdFrames: 4,
  });

  // 1. Empty slot frames stay idle
  const emptyStep = scanner.push({
    cardPresent: false,
    looksLikeCard: false,
    matchedCode: null,
    confidence: 0,
    margin: 0,
  });
  assert.equal(emptyStep.state, 'empty');
  assert.equal(emptyStep.newlyRecognizedCode, null);

  // 2. Physical card 004 placed -> requires 3 consecutive detections before locking & emitting once
  const card004Obs = {
    cardPresent: true,
    looksLikeCard: true,
    matchedCode: '004',
    confidence: 0.78,
    margin: 0.19,
  };
  assert.equal(scanner.push(card004Obs).newlyRecognizedCode, null);
  assert.equal(scanner.push(card004Obs).newlyRecognizedCode, null);
  const lockedStep = scanner.push(card004Obs);
  assert.equal(lockedStep.state, 'locked');
  assert.equal(lockedStep.newlyRecognizedCode, '004');
  assert.equal(lockedStep.lockedCode, '004');

  // 3. Card stays in slot for many frames -> NEVER emits duplicate digital card
  for (let i = 0; i < 20; i++) {
    const stay = scanner.push(card004Obs);
    assert.equal(stay.state, 'locked');
    assert.equal(stay.newlyRecognizedCode, null);
    assert.equal(stay.cardRemovedThisFrame, false);
  }

  // 4. Momentary occlusion / flicker of 2 empty frames should NOT prematurely clear lock
  const emptyObs = {
    cardPresent: false,
    looksLikeCard: false,
    matchedCode: null,
    confidence: 0,
    margin: 0,
  };
  assert.equal(scanner.push(emptyObs).state, 'locked');
  assert.equal(scanner.push(emptyObs).state, 'locked');
  // Card reappears before removal threshold
  assert.equal(scanner.push(card004Obs).state, 'locked');

  // 5. Removing card permanently (4 empty frames) clears slot & triggers cardRemovedThisFrame
  scanner.push(emptyObs);
  scanner.push(emptyObs);
  scanner.push(emptyObs);
  const removedStep = scanner.push(emptyObs);
  assert.equal(removedStep.state, 'empty');
  assert.equal(removedStep.cardRemovedThisFrame, true);
  assert.equal(removedStep.lockedCode, null);

  // 6. Another card (020) can now be scanned immediately
  const card020Obs = {
    cardPresent: true,
    looksLikeCard: true,
    matchedCode: '020',
    confidence: 0.81,
    margin: 0.24,
  };
  scanner.push(card020Obs);
  scanner.push(card020Obs);
  const secondLocked = scanner.push(card020Obs);
  assert.equal(secondLocked.state, 'locked');
  assert.equal(secondLocked.newlyRecognizedCode, '020');
});

test('CardSlotScannerStateMachine rejects random non-card objects and uncertain reads without emitting fake cards', () => {
  const scanner = new CardSlotScannerStateMachine({
    requiredMatchFrames: 3,
    requiredRemovalFrames: 3,
    uncertainThresholdFrames: 4,
  });

  const clutterObs = {
    cardPresent: true,
    looksLikeCard: false,
    matchedCode: null,
    confidence: 0.15,
    margin: 0.01,
  };

  for (let i = 0; i < 3; i++) {
    const res = scanner.push(clutterObs);
    assert.equal(res.newlyRecognizedCode, null);
    assert.equal(res.state, 'detecting');
  }
  const uncertainRes = scanner.push(clutterObs);
  assert.equal(uncertainRes.state, 'uncertain');
  assert.equal(uncertainRes.statusKind, 'uncertain');
  assert.equal(uncertainRes.newlyRecognizedCode, null);
  assert.ok(uncertainRes.statusMessage?.includes('Unrecognized object'));
});

test('Scanning slot corners project inside calibrated 12x7 physical board homography', () => {
  const slotBoardCorners = getScanningSlotCornersBoardNorm(
    DEFAULT_PHYSICAL_BOARD_CONFIG,
    DEFAULT_PHYSICAL_CARD_SLOT
  );
  for (const pt of slotBoardCorners) {
    assert.ok(pt.x >= 0 && pt.x <= 1);
    assert.ok(pt.y >= 0 && pt.y <= 1);
  }

  const cal: BoardCalibrationData = {
    version: 1,
    calibratedAtMs: 1000,
    detectionMode: 'four_corner',
    sourceMode: '4-corner',
    markerQuadNormalized: [
      { x: 0.14, y: 0.14 },
      { x: 0.86, y: 0.16 },
      { x: 0.9, y: 0.86 },
      { x: 0.1, y: 0.84 },
    ],
    boardQuadNormalized: [
      { x: 0.14, y: 0.14 },
      { x: 0.86, y: 0.16 },
      { x: 0.9, y: 0.86 },
      { x: 0.1, y: 0.84 },
    ],
    detectedIds: [0, 1, 2, 3],
    markerSnapshots: [],
    boardConfig: DEFAULT_PHYSICAL_BOARD_CONFIG,
    cameraMeta: { deviceId: 'cam', videoWidth: 1280, videoHeight: 720, aspectRatio: 16 / 9 },
    qualityScore: 0.95,
  };
  const coords = BoardCoordinateSystem.fromCalibration(cal, 1200, 700)!;
  assert.ok(coords);

  const camCorners = getScanningSlotCornersCameraNorm(coords, DEFAULT_PHYSICAL_CARD_SLOT)!;
  assert.ok(camCorners);
  assert.equal(camCorners.length, 4);
  // Bottom-left physical slot sits on the left/lower side of camera board quad
  assert.ok(camCorners[0].x < 0.45 && camCorners[2].y > 0.45);
});

import {
  analyzeImageDataForCards,
  buildPhysicalCardTemplateFromRgba,
  MultiCardNumberTracker,
  type PhysicalCardTemplate,
} from '../phygitalCardScanner';

function drawSyntheticNumberCardRgba(
  code: '001' | '003' | '004',
  bgRgb: readonly [number, number, number],
  inkRgb: readonly [number, number, number],
  w = 80,
  h = 112
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      data[p] = bgRgb[0];
      data[p + 1] = bgRgb[1];
      data[p + 2] = bgRgb[2];
      data[p + 3] = 255;
    }
  }

  const fillRectNorm = (nx: number, ny: number, nw: number, nh: number) => {
    const x0 = Math.max(0, Math.floor(nx * w));
    const y0 = Math.max(0, Math.floor(ny * h));
    const x1 = Math.min(w - 1, Math.ceil((nx + nw) * w));
    const y1 = Math.min(h - 1, Math.ceil((ny + nh) * h));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = (y * w + x) * 4;
        data[p] = inkRgb[0];
        data[p + 1] = inkRgb[1];
        data[p + 2] = inkRgb[2];
      }
    }
  };

  // Distinct digit silhouettes in normalized band y=[0.33..0.59]
  const drawDigit = (digit: string, dx: number) => {
    const dw = 0.2;
    if (digit === '0') {
      fillRectNorm(dx, 0.34, dw, 0.045);
      fillRectNorm(dx, 0.545, dw, 0.045);
      fillRectNorm(dx, 0.34, 0.045, 0.25);
      fillRectNorm(dx + dw - 0.045, 0.34, 0.045, 0.25);
    } else if (digit === '1') {
      fillRectNorm(dx + 0.04, 0.35, 0.07, 0.04);
      fillRectNorm(dx + 0.08, 0.34, 0.05, 0.25);
      fillRectNorm(dx + 0.03, 0.545, 0.14, 0.045);
    } else if (digit === '3') {
      fillRectNorm(dx, 0.34, dw, 0.045);
      fillRectNorm(dx + 0.04, 0.44, dw - 0.04, 0.045);
      fillRectNorm(dx, 0.545, dw, 0.045);
      fillRectNorm(dx + dw - 0.045, 0.34, 0.045, 0.25);
    } else if (digit === '4') {
      fillRectNorm(dx, 0.34, 0.045, 0.14);
      fillRectNorm(dx, 0.45, dw, 0.045);
      fillRectNorm(dx + dw - 0.05, 0.34, 0.05, 0.25);
    }
  };

  drawDigit(code[0], 0.13);
  drawDigit(code[1], 0.395);
  drawDigit(code[2], 0.66);

  // Footer strip APIR-APIR-XXX
  fillRectNorm(0.12, 0.91, 0.76, 0.05);
  return data;
}

function blitPatchIntoScene(
  scene: Uint8ClampedArray,
  sceneW: number,
  sceneH: number,
  patch: Uint8ClampedArray,
  patchW: number,
  patchH: number,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  rotate180 = false
) {
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(patchH - 1, Math.floor(((rotate180 ? dstH - 1 - y : y) / dstH) * patchH));
    const ty = dstY + y;
    if (ty < 0 || ty >= sceneH) continue;
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(patchW - 1, Math.floor(((rotate180 ? dstW - 1 - x : x) / dstW) * patchW));
      const tx = dstX + x;
      if (tx < 0 || tx >= sceneW) continue;
      const sp = (sy * patchW + sx) * 4;
      const dp = (ty * sceneW + tx) * 4;
      scene[dp] = patch[sp];
      scene[dp + 1] = patch[sp + 1];
      scene[dp + 2] = patch[sp + 2];
      scene[dp + 3] = 255;
    }
  }
}

test('MultiCardNumberTracker tracks multiple simultaneous cards by number without duplicates and resets removed cards for re-scan', () => {
  const tracker = new MultiCardNumberTracker({
    requiredMatchFrames: 2,
    requiredRemovalFrames: 4,
    candidateMissTolerance: 1,
  });

  const quadA = [
    { x: 0.1, y: 0.15 },
    { x: 0.25, y: 0.15 },
    { x: 0.25, y: 0.42 },
    { x: 0.1, y: 0.42 },
  ] as const;
  const quadB = [
    { x: 0.6, y: 0.2 },
    { x: 0.76, y: 0.2 },
    { x: 0.76, y: 0.48 },
    { x: 0.6, y: 0.48 },
  ] as const;

  const obs001 = { code: '001', confidence: 0.85, margin: 0.22, quadNorm: quadA, centerNorm: { x: 0.175, y: 0.285 } };
  const obs003 = { code: '003', confidence: 0.82, margin: 0.18, quadNorm: quadB, centerNorm: { x: 0.68, y: 0.34 } };

  // Frame 1: streak starts, nothing emitted yet
  const f1 = tracker.pushFrame([obs001, obs003], 100);
  assert.deepEqual(f1.newlyRecognizedCodes, []);

  // Frame 2: both card numbers confirm simultaneously
  const f2 = tracker.pushFrame([obs001, obs003], 200);
  assert.deepEqual(f2.newlyRecognizedCodes.sort(), ['001', '003']);
  assert.deepEqual(f2.trackedCards.map((c) => c.code).sort(), ['001', '003']);

  // Card 001 slides across the camera view -> stays locked, zero duplicate emissions
  const moved001 = {
    ...obs001,
    centerNorm: { x: 0.48, y: 0.52 },
    quadNorm: [
      { x: 0.4, y: 0.38 },
      { x: 0.56, y: 0.38 },
      { x: 0.56, y: 0.66 },
      { x: 0.4, y: 0.66 },
    ] as const,
  };
  const f3 = tracker.pushFrame([moved001, obs003], 300);
  assert.deepEqual(f3.newlyRecognizedCodes, []);
  assert.deepEqual(f3.removedCodesThisFrame, []);
  assert.equal(
    f3.trackedCards.find((c) => c.code === '001')?.centerNorm.x,
    0.48
  );

  // Brief 2-frame hand occlusion over 001 keeps it tracked without dropping
  tracker.pushFrame([obs003], 400);
  const f5 = tracker.pushFrame([obs003], 500);
  assert.deepEqual(f5.removedCodesThisFrame, []);
  assert.ok(tracker.hasTrackedCode('001'));

  // Card 001 actually leaves view for 4 frames -> cleared cleanly while 003 stays tracked
  tracker.pushFrame([obs003], 600);
  const f7 = tracker.pushFrame([obs003], 700);
  assert.deepEqual(f7.removedCodesThisFrame, ['001']);
  assert.equal(tracker.hasTrackedCode('001'), false);
  assert.equal(tracker.hasTrackedCode('003'), true);

  // Bringing card 001 back later scans it again once
  tracker.pushFrame([obs001, obs003], 800);
  const f9 = tracker.pushFrame([obs001, obs003], 900);
  assert.deepEqual(f9.newlyRecognizedCodes, ['001']);
});

test('analyzeImageDataForCards detects multiple pastel/color card numbers anywhere in camera view and rejects clutter', () => {
  const card001Rgba = drawSyntheticNumberCardRgba('001', [236, 206, 118], [92, 26, 26]);
  const card003Rgba = drawSyntheticNumberCardRgba('003', [156, 198, 232], [22, 34, 72]);
  const card004Rgba = drawSyntheticNumberCardRgba('004', [168, 222, 184], [18, 62, 34]);

  const templates: PhysicalCardTemplate[] = [
    buildPhysicalCardTemplateFromRgba('001', card001Rgba, 80, 112)!,
    buildPhysicalCardTemplateFromRgba('003', card003Rgba, 80, 112)!,
    buildPhysicalCardTemplateFromRgba('004', card004Rgba, 80, 112)!,
  ];
  assert.ok(templates.every(Boolean));

  // Dark textured table scene (320x200) with card 001 top-left upright & card 004 bottom-right upside-down (180 deg)
  const sceneW = 320;
  const sceneH = 200;
  const scene = new Uint8ClampedArray(sceneW * sceneH * 4);
  for (let i = 0; i < scene.length; i += 4) {
    scene[i] = 36;
    scene[i + 1] = 42;
    scene[i + 2] = 48;
    scene[i + 3] = 255;
  }

  blitPatchIntoScene(scene, sceneW, sceneH, card001Rgba, 80, 112, 24, 22, 74, 108, false);
  blitPatchIntoScene(scene, sceneW, sceneH, card004Rgba, 80, 112, 210, 68, 76, 110, true);

  const scan = analyzeImageDataForCards(scene, sceneW, sceneH, templates);
  const detectedCodes = scan.detections.map((d) => d.code).sort();
  assert.deepEqual(detectedCodes, ['001', '004']);

  // Pure random/blank noise scene must not hallucinate any card code
  const noiseScene = new Uint8ClampedArray(sceneW * sceneH * 4);
  let seed = 1337;
  for (let i = 0; i < noiseScene.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 40 + (seed % 75);
    noiseScene[i] = v;
    noiseScene[i + 1] = v;
    noiseScene[i + 2] = v;
    noiseScene[i + 3] = 255;
  }
  const clutterScan = analyzeImageDataForCards(noiseScene, sceneW, sceneH, templates);
  assert.deepEqual(clutterScan.detections, []);
});

test('buildArPlacementZoneLayout and findPlacementSlotAtBoardNorm lay out 1.0x1.5 inch card slots inside 12x7 ArUco zone at 25.5cm height', () => {
  assert.equal(DEFAULT_PHYSICAL_BOARD_CONFIG.cardWidthInches, 1.0);
  assert.equal(DEFAULT_PHYSICAL_BOARD_CONFIG.cardHeightInches, 1.5);
  assert.equal(DEFAULT_PHYSICAL_BOARD_CONFIG.cameraHeightCm, 25.5);

  const layout = buildArPlacementZoneLayout(DEFAULT_PHYSICAL_BOARD_CONFIG);
  assert.equal(layout.zones.length, 3);
  assert.equal(layout.slots.length, 18);
  assert.equal(layout.cardWidthInches, 1.0);
  assert.equal(layout.cardHeightInches, 1.5);
  assert.equal(layout.cameraHeightCm, 25.5);

  for (const slot of layout.slots) {
    for (const corner of slot.cornersBoardNorm) {
      assert.ok(corner.x >= 0 && corner.x <= 1);
      assert.ok(corner.y >= 0 && corner.y <= 1);
    }
  }

  const scaleMetrics = estimatePhysicalCardScaleAtCameraHeight(DEFAULT_PHYSICAL_BOARD_CONFIG);
  assert.equal(scaleMetrics.cameraHeightCm, 25.5);
  assert.ok(Math.abs(scaleMetrics.cardWidthBoardFrac - 1 / 12) < 1e-6);
  assert.ok(Math.abs(scaleMetrics.cardHeightBoardFrac - 1.5 / 7) < 1e-6);

  // Unit slot in Zone 1, Slot 2
  const z1u2 = layout.slots.find((s) => s.id === 'z1-u2')!;
  const z1u2Norm = {
    x: z1u2.centerXInches / DEFAULT_PHYSICAL_BOARD_CONFIG.widthInches,
    y: z1u2.centerYInches / DEFAULT_PHYSICAL_BOARD_CONFIG.heightInches,
  };
  const unitMatch = findPlacementSlotAtBoardNorm(z1u2Norm, DEFAULT_PHYSICAL_BOARD_CONFIG, 'unit');
  assert.equal(unitMatch?.targetSectionIndex, 1);
  assert.equal(unitMatch?.targetSlotIndex, 2);

  // Tool/Food dropped onto the same Zone 1 Slot 2 routes to White Tool/Food section (5 + 1 = 6)
  const toolMatch = findPlacementSlotAtBoardNorm(z1u2Norm, DEFAULT_PHYSICAL_BOARD_CONFIG, 'tool');
  assert.equal(toolMatch?.targetSectionIndex, 6);
  assert.equal(toolMatch?.targetSlotIndex, 2);

  // Mythical dropped onto Zone 2 Mythic slot routes to section 3, slot 2
  const z2Myth = layout.slots.find((s) => s.id === 'z2-mythical')!;
  const z2MythNorm = {
    x: z2Myth.centerXInches / DEFAULT_PHYSICAL_BOARD_CONFIG.widthInches,
    y: z2Myth.centerYInches / DEFAULT_PHYSICAL_BOARD_CONFIG.heightInches,
  };
  const mythMatch = findPlacementSlotAtBoardNorm(
    z2MythNorm,
    DEFAULT_PHYSICAL_BOARD_CONFIG,
    'mythical'
  );
  assert.equal(mythMatch?.targetSectionIndex, 3);
  assert.equal(mythMatch?.targetSlotIndex, 2);

  // Maker dropped onto Zone 0 Maker slot routes to section 4, slot 0
  const z0Maker = layout.slots.find((s) => s.id === 'z0-maker')!;
  const z0MakerNorm = {
    x: z0Maker.centerXInches / DEFAULT_PHYSICAL_BOARD_CONFIG.widthInches,
    y: z0Maker.centerYInches / DEFAULT_PHYSICAL_BOARD_CONFIG.heightInches,
  };
  const makerMatch = findPlacementSlotAtBoardNorm(
    z0MakerNorm,
    DEFAULT_PHYSICAL_BOARD_CONFIG,
    'maker'
  );
  assert.equal(makerMatch?.targetSectionIndex, 4);
  assert.equal(makerMatch?.targetSlotIndex, 0);

  // Outside calibrated ArUco zone returns null
  assert.equal(
    findPlacementSlotAtBoardNorm({ x: -0.05, y: 0.5 }, DEFAULT_PHYSICAL_BOARD_CONFIG, 'unit'),
    null
  );
});

test('analyzeImageDataForCards detects 1.0x1.5 inch cards sized as viewed from 25.5cm camera height', () => {
  const card001Rgba = drawSyntheticNumberCardRgba('001', [236, 206, 118], [92, 26, 26], 80, 120);
  const card003Rgba = drawSyntheticNumberCardRgba('003', [156, 198, 232], [22, 34, 72], 80, 120);

  const templates: PhysicalCardTemplate[] = [
    buildPhysicalCardTemplateFromRgba('001', card001Rgba, 80, 120)!,
    buildPhysicalCardTemplateFromRgba('003', card003Rgba, 80, 120)!,
  ];
  assert.ok(templates.every(Boolean));

  // Overhead 25.5cm camera view (640x360): 12"x7" fills ~70% width -> 1.0"x1.5" card is ~38x57 px (~6% width)
  const sceneW = 640;
  const sceneH = 360;
  const scene = new Uint8ClampedArray(sceneW * sceneH * 4);
  for (let i = 0; i < scene.length; i += 4) {
    scene[i] = 34;
    scene[i + 1] = 40;
    scene[i + 2] = 46;
    scene[i + 3] = 255;
  }

  blitPatchIntoScene(scene, sceneW, sceneH, card001Rgba, 80, 120, 140, 110, 38, 57, false);
  blitPatchIntoScene(scene, sceneW, sceneH, card003Rgba, 80, 120, 380, 195, 38, 57, true);

  const scan = analyzeImageDataForCards(scene, sceneW, sceneH, templates);
  const detectedCodes = scan.detections.map((d) => d.code).sort();
  assert.deepEqual(detectedCodes, ['001', '003']);
});


