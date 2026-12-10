import {
  mapVideoNormalizedQuadToViewportPx,
  type DetectedArucoMarker,
  type DetectedCardArucoMarker,
  type Point2D,
} from '../arucoDetector';
import type { BoardCoordinateSystem } from './boardCoordinates';
import { buildArPlacementZoneLayout } from './cardSlotRecognition';

function traceQuadPath(
  ctx: CanvasRenderingContext2D,
  pts: readonly [Point2D, Point2D, Point2D, Point2D]
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();
}

function projectBoardQuadToViewport(
  boardCoords: BoardCoordinateSystem,
  cornersBoardNorm: readonly [Point2D, Point2D, Point2D, Point2D],
  vidW: number,
  vidH: number,
  vpW: number,
  vpH: number
): readonly [Point2D, Point2D, Point2D, Point2D] | null {
  const camPts: Point2D[] = [];
  for (const bn of cornersBoardNorm) {
    const cp = boardCoords.boardNormToCameraNorm(bn);
    if (!cp) return null;
    camPts.push(cp);
  }
  if (camPts.length !== 4) return null;
  return mapVideoNormalizedQuadToViewportPx(
    [camPts[0], camPts[1], camPts[2], camPts[3]],
    vidW,
    vidH,
    vpW,
    vpH,
    'contain'
  );
}

export interface ArucoCalibrationOverlayParams {
  canvas: HTMLCanvasElement;
  videoEl: HTMLVideoElement;
  viewportW: number;
  viewportH: number;
  markers: readonly DetectedArucoMarker[];
  cardMarkers: readonly DetectedCardArucoMarker[];
  zoneQuadNormalized: readonly [Point2D, Point2D, Point2D, Point2D] | null;
  locked: boolean;
  isPlayerPrep: boolean;
  boardCoords: BoardCoordinateSystem | null;
  occupiedArSlotKeys: ReadonlySet<string>;
  hoveredArSlotId: string | null;
  trackedVisibleCards: ReadonlyArray<{
    code: string;
    quadNorm: readonly [Point2D, Point2D, Point2D, Point2D];
  }>;
}

/**
 * Renders the 2D ArUco calibration corners, 3-zone physical placement grid,
 * and live physical card bounding overlays onto the AR backdrop canvas.
 */
export function drawArucoCalibrationOverlay(
  params: ArucoCalibrationOverlayParams
): void {
  const {
    canvas,
    videoEl,
    viewportW: vpW,
    viewportH: vpH,
    markers,
    cardMarkers,
    zoneQuadNormalized,
    locked,
    isPlayerPrep,
    boardCoords,
    occupiedArSlotKeys,
    hoveredArSlotId,
    trackedVisibleCards,
  } = params;

  if (canvas.width !== vpW || canvas.height !== vpH) {
    canvas.width = vpW;
    canvas.height = vpH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, vpW, vpH);

  const vidW = videoEl.videoWidth > 0 ? videoEl.videoWidth : vpW;
  const vidH = videoEl.videoHeight > 0 ? videoEl.videoHeight : vpH;

  if (!locked) {
    for (const m of markers) {
      const pts = mapVideoNormalizedQuadToViewportPx(m.corners, vidW, vidH, vpW, vpH, 'contain');
      ctx.strokeStyle = '#3CC896';
      ctx.lineWidth = 2.5;
      traceQuadPath(ctx, pts);
      ctx.stroke();

      ctx.fillStyle = 'rgba(11, 14, 19, 0.86)';
      ctx.fillRect(pts[0].x - 2, pts[0].y - 22, 46, 18);
      ctx.fillStyle = '#8BEEC8';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`ID ${m.markerId}`, pts[0].x + 4, pts[0].y - 9);
    }

    for (const cm of cardMarkers) {
      const pts = mapVideoNormalizedQuadToViewportPx(cm.corners, vidW, vidH, vpW, vpH, 'contain');
      ctx.strokeStyle = '#F0C86E';
      ctx.lineWidth = 2;
      traceQuadPath(ctx, pts);
      ctx.stroke();
    }
  }

  if (zoneQuadNormalized) {
    const zonePx = mapVideoNormalizedQuadToViewportPx(
      zoneQuadNormalized,
      vidW,
      vidH,
      vpW,
      vpH,
      'contain'
    );
    ctx.strokeStyle = locked ? 'rgba(229, 184, 92, 0.42)' : 'rgba(229, 184, 92, 0.58)';
    ctx.lineWidth = locked ? 1.5 : 2;
    traceQuadPath(ctx, zonePx);
    ctx.stroke();
  }

  if (locked && isPlayerPrep && boardCoords) {
    const layout = buildArPlacementZoneLayout(boardCoords.calibration.boardConfig);
    for (const zone of layout.zones) {
      const pxPts = projectBoardQuadToViewport(
        boardCoords,
        zone.cornersBoardNorm,
        vidW,
        vidH,
        vpW,
        vpH
      );
      if (!pxPts) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 200, 110, 0.62)';
      ctx.lineWidth = 1.75;
      traceQuadPath(ctx, pxPts);
      ctx.stroke();
      ctx.fillStyle = 'rgba(11, 14, 19, 0.78)';
      ctx.fillRect(pxPts[0].x + 2, pxPts[0].y + 2, 48, 15);
      ctx.fillStyle = '#F0C86E';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(zone.label, pxPts[0].x + 6, pxPts[0].y + 13);
      ctx.restore();
    }

    for (const slot of layout.slots) {
      const pxPts = projectBoardQuadToViewport(
        boardCoords,
        slot.cornersBoardNorm,
        vidW,
        vidH,
        vpW,
        vpH
      );
      if (!pxPts) continue;
      const isOccupied = occupiedArSlotKeys.has(`${slot.sectionIndex}:${slot.slotIndex}`);
      const isHovered = hoveredArSlotId === slot.id;
      const strokeColor =
        slot.category === 'mythical'
          ? '#E87D38'
          : slot.category === 'maker'
            ? '#42C985'
            : '#F0C86E';

      ctx.save();
      if (isOccupied) {
        ctx.fillStyle = 'rgba(66, 201, 133, 0.22)';
      } else if (isHovered) {
        ctx.fillStyle = 'rgba(240, 200, 110, 0.26)';
      } else {
        ctx.fillStyle = 'rgba(9, 13, 20, 0.18)';
      }
      traceQuadPath(ctx, pxPts);
      ctx.fill();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isHovered ? 2.6 : 1.5;
      if (!isOccupied && !isHovered) {
        ctx.setLineDash([4, 3]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const cx = (pxPts[0].x + pxPts[2].x) * 0.5;
      const cy = (pxPts[0].y + pxPts[2].y) * 0.5;
      ctx.fillStyle = isOccupied ? '#9FF7B8' : strokeColor;
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isOccupied ? `${slot.label} ✓` : slot.label, cx, cy);
      ctx.restore();
    }
  }

  if (locked && isPlayerPrep && trackedVisibleCards.length > 0) {
    for (const card of trackedVisibleCards) {
      const cardPx = mapVideoNormalizedQuadToViewportPx(
        card.quadNorm,
        vidW,
        vidH,
        vpW,
        vpH,
        'contain'
      );
      ctx.save();
      ctx.strokeStyle = 'rgba(109, 199, 164, 0.9)';
      ctx.lineWidth = 2.5;
      traceQuadPath(ctx, cardPx);
      ctx.stroke();

      ctx.fillStyle = 'rgba(9, 13, 20, 0.84)';
      ctx.fillRect(cardPx[0].x, cardPx[0].y - 20, 84, 18);
      ctx.fillStyle = '#8BEEC8';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`CARD #${card.code}`, cardPx[0].x + 5, cardPx[0].y - 7);
      ctx.restore();
    }
  }
}
