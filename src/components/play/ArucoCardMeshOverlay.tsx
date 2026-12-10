import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  mapVideoNormalizedQuadToViewportPx,
  type DetectedCardArucoMarker,
} from '../../game/arucoDetector';
import { formatPhysicalCardCode } from '../../game/cardNumberFormat';
import {
  derivePhygitalCardPoolFromPlayerDeck,
  type PhygitalCardPoolEntry,
  type PlayerDeckConfig,
} from '../../game/deck';
import { resolveArucoCardBadgeMeta, toCssHex } from '../../game/battleCardMeta';
import {
  isEquipmentCardId,
  type BattleCardId,
  type EquipmentCardId,
} from '../../game/equipment';
import type { PhygitalHandSlot, StagedScanPickup } from '../../game/laneBattle';
import {
  createMythicUnitVisualAdapter,
  isMythicHeroId,
  type MythicHeroId,
} from '../../game/mythicHeroes';
import { resolveRenderQuality } from '../../game/qualityProfile';
import type { QualityPreset } from '../../game/types';
import { createUnitModel, type UnitVisual } from '../../game/units';
import { createEquipmentModel, type EquipmentVisual } from '../../game/voxelEquipment';
import {
  applyRoomEnvironment,
  createConfiguredWebGLRenderer,
  scheduleSoftwareGlAfterDraw,
} from '../../game/webglHelpers';

export interface ResolvedArucoMarkerCard {
  markerId: number;
  code: string;
  cardId: BattleCardId;
  name: string;
  categoryLabel: string;
  accentHex: number;
}

/**
 * Resolves a DICT_4X4_50 card ArUco marker ID (0..29 -> code '001'..'030') to its
 * specific BattleCardId character/equipment, prioritizing live match hand/staged slots
 * and falling back deterministically to the player's 30-card phygital pool.
 */
export function resolveCardForArucoMarker(
  markerId: number,
  cardPool: readonly PhygitalCardPoolEntry[],
  options?: {
    phygitalHand?: readonly (PhygitalHandSlot | null)[];
    stagedScanPickups?: readonly StagedScanPickup[];
    activeScanPickup?: StagedScanPickup | null;
    placedSlotCards?: ReadonlyArray<{ code?: string; cardId: BattleCardId }>;
  }
): ResolvedArucoMarkerCard | null {
  if (!Number.isInteger(markerId) || markerId < 0 || markerId >= 30) return null;
  const code = formatPhysicalCardCode(markerId + 1);
  if (!code) return null;

  let cardId: BattleCardId | undefined;
  let poolCategory: string | undefined;

  if (options?.activeScanPickup && options.activeScanPickup.code === code) {
    cardId = options.activeScanPickup.cardId;
    poolCategory = options.activeScanPickup.category;
  }

  if (!cardId && options?.stagedScanPickups) {
    const staged = options.stagedScanPickups.find((p) => p.code === code);
    if (staged) {
      cardId = staged.cardId;
      poolCategory = staged.category;
    }
  }

  if (!cardId && options?.phygitalHand) {
    const slot = options.phygitalHand.find((s) => s !== null && s.code === code);
    if (slot) {
      cardId = slot.cardId;
      poolCategory = slot.category;
    }
  }

  if (!cardId && options?.placedSlotCards) {
    const placed = options.placedSlotCards.find((p) => p.code === code);
    if (placed) {
      cardId = placed.cardId;
    }
  }

  if (!cardId) {
    const fallback = cardPool[markerId];
    if (fallback) {
      cardId = fallback.cardId;
      poolCategory = fallback.category;
    }
  }

  if (!cardId) return null;

  const badge = resolveArucoCardBadgeMeta(cardId, poolCategory);
  return {
    markerId,
    code,
    cardId,
    name: badge.name,
    categoryLabel: badge.categoryLabel,
    accentHex: badge.accentHex,
  };
}

interface ArucoCardMeshOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  fit?: 'contain' | 'cover';
  /** Live mutable ref of currently detected DICT_4X4_50 card markers for zero-rerender updates */
  markersRef?: React.RefObject<readonly DetectedCardArucoMarker[]>;
  /** Optional prop alternative when caller tracks detected card markers in state */
  markers?: readonly DetectedCardArucoMarker[];
  playerDeck?: PlayerDeckConfig;
  cardPool?: readonly PhygitalCardPoolEntry[];
  phygitalHand?: readonly (PhygitalHandSlot | null)[];
  stagedScanPickups?: readonly StagedScanPickup[];
  activeScanPickup?: StagedScanPickup | null;
  placedSlotCards?: ReadonlyArray<{ code?: string; cardId: BattleCardId }>;
  hidePlacedInSlot?: boolean;
  reducedMotion?: boolean;
  showLabels?: boolean;
  qualityPreset?: QualityPreset;
  className?: string;
}

interface ActiveMarkerMeshEntry {
  key: string;
  markerId: number;
  code: string;
  cardId: BattleCardId;
  name: string;
  categoryLabel: string;
  accentHex: number;
  pivot: THREE.Group;
  modelRoot: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  unitVisual: UnitVisual | null;
  equipmentVisual: EquipmentVisual | null;
  baseHeight: number;
  lastSeenAt: number;
  targetX: number;
  targetY: number;
  currentX: number;
  currentY: number;
  targetScale: number;
  currentScale: number;
  targetYawOffset: number;
  currentYawOffset: number;
  screenX: number;
  screenY: number;
  markerPxSpan: number;
  initializedPose: boolean;
}

const MARKER_GRACE_MS = 460;

export const ArucoCardMeshOverlay: React.FC<ArucoCardMeshOverlayProps> = ({
  videoRef,
  fit = 'contain',
  markersRef,
  markers = [],
  playerDeck,
  cardPool: cardPoolProp,
  phygitalHand,
  stagedScanPickups,
  activeScanPickup,
  placedSlotCards,
  hidePlacedInSlot = false,
  reducedMotion = false,
  showLabels = true,
  qualityPreset = 'high',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const fallbackPool = React.useMemo(
    () => cardPoolProp ?? (playerDeck ? derivePhygitalCardPoolFromPlayerDeck(playerDeck) : []),
    [cardPoolProp, playerDeck]
  );

  const markersPropRef = useRef<readonly DetectedCardArucoMarker[]>(markers);
  markersPropRef.current = markers;

  const configRef = useRef({
    fit,
    cardPool: fallbackPool,
    phygitalHand,
    stagedScanPickups,
    activeScanPickup,
    placedSlotCards,
    hidePlacedInSlot,
    reducedMotion,
    showLabels,
  });
  configRef.current = {
    fit,
    cardPool: fallbackPool,
    phygitalHand,
    stagedScanPickups,
    activeScanPickup,
    placedSlotCards,
    hidePlacedInSlot,
    reducedMotion,
    showLabels,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const qualityProfile = resolveRenderQuality(qualityPreset);
    let vpW = Math.max(240, container.clientWidth || window.innerWidth);
    let vpH = Math.max(180, container.clientHeight || window.innerHeight);

    const renderer = createConfiguredWebGLRenderer({
      qualityProfile,
      alpha: true,
      toneMappingExposure: 1.08,
      size: { width: vpW, height: vpH },
      clearColor: 0x000000,
      clearAlpha: 0,
    });
    if (!renderer) {
      return;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const disposeEnv = applyRoomEnvironment(renderer, scene);

    const camera = new THREE.OrthographicCamera(
      -vpW * 0.5,
      vpW * 0.5,
      vpH * 0.5,
      -vpH * 0.5,
      -1200,
      1200
    );
    camera.position.set(0, 0, 500);
    camera.lookAt(0, 0, 0);

    const hemiLight = new THREE.HemisphereLight(0xffebd2, 0x261a14, 0.94);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.92);
    keyLight.position.set(220, 360, 420);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88c2ff, 0.85);
    rimLight.position.set(-260, 180, -180);
    scene.add(rimLight);

    const ringGeo = new THREE.RingGeometry(1.15, 1.48, 32);
    ringGeo.rotateX(-Math.PI / 2);

    const maxAniso = qualityProfile.getMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
    const activeEntries = new Map<number, ActiveMarkerMeshEntry>();
    let needsClearRender = false;

    const createMeshEntry = (
      resolved: ResolvedArucoMarkerCard,
      nowMs: number
    ): ActiveMarkerMeshEntry => {
      const pivot = new THREE.Group();
      pivot.rotation.x = 0.34; // Tilt gently forward toward overhead camera for 3D depth

      const modelRoot = new THREE.Group();
      pivot.add(modelRoot);

      const ringMat = new THREE.MeshBasicMaterial({
        color: resolved.accentHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.04;
      pivot.add(ringMesh);

      let unitVisual: UnitVisual | null = null;
      let equipmentVisual: EquipmentVisual | null = null;
      let baseHeight = 4.6;

      if (isEquipmentCardId(resolved.cardId)) {
        equipmentVisual = createEquipmentModel(resolved.cardId as EquipmentCardId, {
          castShadow: false,
          maxAnisotropy: maxAniso,
          scale: 1.55,
          rotateSlowly: true,
          qualityTier: qualityProfile.equipmentQuality,
        });
        modelRoot.add(equipmentVisual.group);
        baseHeight = Math.max(3.2, equipmentVisual.heightWorldUnits);
      } else if (isMythicHeroId(resolved.cardId)) {
        unitVisual = createMythicUnitVisualAdapter(resolved.cardId as MythicHeroId, {
          faction: 'allies',
          heading: 0,
          castShadow: false,
          maxAnisotropy: maxAniso,
        });
        modelRoot.add(unitVisual.group);
        baseHeight = Math.max(4.4, unitVisual.heightWorldUnits);
      } else {
        unitVisual = createUnitModel(resolved.cardId, {
          faction: 'allies',
          heading: 0,
          castShadow: false,
          maxAnisotropy: maxAniso,
        });
        unitVisual.setAnimationState('idle', true);
        modelRoot.add(unitVisual.group);
        baseHeight = Math.max(3.8, unitVisual.heightWorldUnits);
      }

      scene.add(pivot);

      return {
        key: `${resolved.markerId}:${resolved.cardId}`,
        markerId: resolved.markerId,
        code: resolved.code,
        cardId: resolved.cardId,
        name: resolved.name,
        categoryLabel: resolved.categoryLabel,
        accentHex: resolved.accentHex,
        pivot,
        modelRoot,
        ringMesh,
        ringMat,
        unitVisual,
        equipmentVisual,
        baseHeight,
        lastSeenAt: nowMs,
        targetX: 0,
        targetY: 0,
        currentX: 0,
        currentY: 0,
        targetScale: 16,
        currentScale: 16,
        targetYawOffset: 0.25,
        currentYawOffset: 0.25,
        screenX: vpW * 0.5,
        screenY: vpH * 0.5,
        markerPxSpan: 48,
        initializedPose: false,
      };
    };

    const disposeMeshEntry = (entry: ActiveMarkerMeshEntry) => {
      scene.remove(entry.pivot);
      entry.unitVisual?.dispose();
      entry.equipmentVisual?.dispose();
      entry.ringMat.dispose();
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      vpW = Math.max(120, Math.floor(entry.contentRect.width));
      vpH = Math.max(120, Math.floor(entry.contentRect.height));
      camera.left = -vpW * 0.5;
      camera.right = vpW * 0.5;
      camera.top = vpH * 0.5;
      camera.bottom = -vpH * 0.5;
      camera.updateProjectionMatrix();
      renderer.setSize(vpW, vpH);
      needsClearRender = true;
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let startTimerId = 0;
    let cancelAfterDraw: (() => void) | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawLabelsOverlay = () => {
      const canvas = labelCanvasRef.current;
      if (!canvas) return;
      if (canvas.width !== vpW || canvas.height !== vpH) {
        canvas.width = vpW;
        canvas.height = vpH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, vpW, vpH);
      if (!configRef.current.showLabels || activeEntries.size === 0) return;

      ctx.save();
      ctx.font = '700 11px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const entry of activeEntries.values()) {
        const badgeText = `#${entry.code} · ${entry.name}`;
        const textW = ctx.measureText(badgeText).width;
        const padX = 9;
        const boxW = Math.min(vpW - 12, textW + padX * 2);
        const boxH = 22;
        const bx = Math.max(boxW * 0.5 + 6, Math.min(vpW - boxW * 0.5 - 6, entry.screenX));
        const by = Math.max(
          16,
          Math.min(vpH - 16, entry.screenY + Math.max(22, entry.markerPxSpan * 0.55) + 12)
        );

        const hexStr = toCssHex(entry.accentHex);
        ctx.fillStyle = 'rgba(12, 16, 24, 0.86)';
        ctx.strokeStyle = hexStr;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - boxW * 0.5, by - boxH * 0.5, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFF7E8';
        ctx.fillText(badgeText, bx, by + 0.5);
      }
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(qualityProfile.maxFrameDt, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const cfg = configRef.current;
      const dt = cfg.reducedMotion ? 0 : rawDt;
      elapsed += dt;

      const currentMarkers = markersRef ? markersRef.current ?? [] : markersPropRef.current;
      const vid = videoRef.current;
      const vidW = vid && vid.videoWidth > 0 ? vid.videoWidth : vpW;
      const vidH = vid && vid.videoHeight > 0 ? vid.videoHeight : vpH;

      for (const m of currentMarkers) {
        if (
          cfg.hidePlacedInSlot &&
          cfg.placedSlotCards?.some((p) => p.code === m.code)
        ) {
          const existingPlaced = activeEntries.get(m.markerId);
          if (existingPlaced) {
            disposeMeshEntry(existingPlaced);
            activeEntries.delete(m.markerId);
            needsClearRender = true;
          }
          continue;
        }
        const resolved = resolveCardForArucoMarker(m.markerId, cfg.cardPool, {
          phygitalHand: cfg.phygitalHand,
          stagedScanPickups: cfg.stagedScanPickups,
          activeScanPickup: cfg.activeScanPickup,
          placedSlotCards: cfg.placedSlotCards,
        });
        if (!resolved) continue;

        const pts = mapVideoNormalizedQuadToViewportPx(
          m.corners,
          vidW,
          vidH,
          vpW,
          vpH,
          cfg.fit
        );
        const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) * 0.25;
        const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) * 0.25;
        const edgeTop = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const edgeRight = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);
        const edgeBot = Math.hypot(pts[3].x - pts[2].x, pts[3].y - pts[2].y);
        const edgeLeft = Math.hypot(pts[0].x - pts[3].x, pts[0].y - pts[3].y);
        const markerSpanPx = Math.max(16, (edgeTop + edgeRight + edgeBot + edgeLeft) * 0.25);

        let entry = activeEntries.get(resolved.markerId);
        const desiredKey = `${resolved.markerId}:${resolved.cardId}`;
        if (!entry || entry.key !== desiredKey) {
          if (entry) {
            disposeMeshEntry(entry);
          }
          entry = createMeshEntry(resolved, now);
          activeEntries.set(resolved.markerId, entry);
        }

        entry.lastSeenAt = now;
        entry.screenX = cx;
        entry.screenY = cy;
        entry.markerPxSpan = markerSpanPx;

        // Place character standing nicely on the ArUco marker quad center
        const worldX = cx - vpW * 0.5;
        const worldY = vpH * 0.5 - cy - markerSpanPx * 0.14;
        const desiredPixelHeight = Math.max(
          74,
          Math.min(Math.min(vpW, vpH) * 0.44, markerSpanPx * 2.25)
        );
        const worldScale = desiredPixelHeight / entry.baseHeight;

        entry.targetX = worldX;
        entry.targetY = worldY;
        entry.targetScale = worldScale;
        entry.targetYawOffset = -m.angleRad * 0.45;

        if (!entry.initializedPose) {
          entry.initializedPose = true;
          entry.currentX = worldX;
          entry.currentY = worldY;
          entry.currentScale = worldScale;
          entry.currentYawOffset = entry.targetYawOffset;
        }
      }

      // Prune expired markers past grace period
      for (const [markerId, entry] of activeEntries.entries()) {
        if (now - entry.lastSeenAt > MARKER_GRACE_MS) {
          disposeMeshEntry(entry);
          activeEntries.delete(markerId);
          needsClearRender = true;
        }
      }

      if (activeEntries.size > 0) {
        const damp =
          qualityProfile.instantTransitions || cfg.reducedMotion ? 1 : 1 - Math.exp(-14 * rawDt);
        const spinAngle = cfg.reducedMotion ? 0.35 : elapsed * 0.72;

        for (const entry of activeEntries.values()) {
          entry.currentX += (entry.targetX - entry.currentX) * damp;
          entry.currentY += (entry.targetY - entry.currentY) * damp;
          entry.currentScale += (entry.targetScale - entry.currentScale) * damp;
          entry.currentYawOffset += (entry.targetYawOffset - entry.currentYawOffset) * damp;

          const staleAge = Math.max(0, now - entry.lastSeenAt - 140);
          const fadeFactor =
            staleAge > 0 ? Math.max(0.15, 1 - staleAge / (MARKER_GRACE_MS - 140)) : 1;

          entry.pivot.position.set(entry.currentX, entry.currentY, 0);
          entry.pivot.scale.setScalar(entry.currentScale * fadeFactor);
          entry.modelRoot.rotation.y = spinAngle + entry.currentYawOffset;
          entry.ringMat.opacity = 0.78 * fadeFactor;

          if (entry.unitVisual) {
            entry.unitVisual.update(dt, elapsed, 'idle');
          } else if (entry.equipmentVisual) {
            entry.equipmentVisual.update(dt, elapsed);
          }
        }

        renderer.render(scene, camera);
        drawLabelsOverlay();
        needsClearRender = false;
      } else if (needsClearRender) {
        renderer.clear();
        drawLabelsOverlay();
        needsClearRender = false;
      }

      if (qualityProfile.useFenceSyncPacing) {
        cancelAfterDraw = scheduleSoftwareGlAfterDraw(renderer, () => !disposed, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (qualityProfile.useFenceSyncPacing) {
      startTimerId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(startTimerId);
      cancelAfterDraw?.();
      resizeObserver.disconnect();
      for (const entry of activeEntries.values()) {
        disposeMeshEntry(entry);
      }
      activeEntries.clear();
      ringGeo.dispose();
      disposeEnv();
      renderer.dispose();
    };
  }, [markersRef, videoRef, qualityPreset]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative w-full h-full overflow-hidden ${className}`}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      <canvas
        ref={labelCanvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />
    </div>
  );
};
