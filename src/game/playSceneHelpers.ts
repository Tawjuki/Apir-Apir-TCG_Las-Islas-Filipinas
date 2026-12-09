import * as THREE from 'three';
import type { ProjectileKind } from './units';
import { buildOptimizedVoxelWorldMeshes, type OptimizedVoxelWorldMeshes } from './voxelMeshOptimizer';
import { DEPLOYMENT_GROUND_Y, type LaneDeploymentZone, type VoxelInstance, type VoxelWorldData } from './voxelWorld';

// Steep overhead tabletop perspective matching 1.5m x 1.5m table + 0.5m board + separated Card Drop Zone
export const CAMERA_FOV = 46;
export const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
export const PREP_DEFAULT_CAMERA_Y = 232;
export const PREP_DEFAULT_CAMERA_Z = 14;
export const PREP_PITCH_RATIO = 0.72;
export const TABLE_PITCH_RATIO = PREP_PITCH_RATIO;
export const DEFAULT_CAMERA_Y = PREP_DEFAULT_CAMERA_Y; // 232 (matches Prep Board POV)
export const DEFAULT_CAMERA_Z = PREP_DEFAULT_CAMERA_Z;
export const MIN_PREP_CAMERA_Y = 72;
export const MAX_PREP_CAMERA_Y = 280;
export const PREP_WEST_ISLAND_CENTER_X = 0;
export const BATTLE_WEST_ISLAND_CENTER_X = -48;
export const PREP_WEST_ISLAND_SCALE = 1.75;
export const PREP_WEST_ISLAND_LIFT_Y = 8.5;
export const EAST_SKY_FALL_START_Y = 138;
export const EAST_SKY_FALL_DELAY = 0.22;
export const EAST_SKY_FALL_DURATION = 1.48;
export const BRIDGE_REVEAL_DELAY = 0.28;
export const BRIDGE_REVEAL_DURATION = 1.32;
export const PREP_DECK_CAM_POS = new THREE.Vector3(0, 228, 328);
export const PREP_DECK_LOOK_AT = new THREE.Vector3(0, -15.5, 185.0);
export const PREP_SHOP_CAM_POS = new THREE.Vector3(-56, 34, 284);
export const PREP_SHOP_LOOK_AT = new THREE.Vector3(-63, -6.0, 213);
export const CARD_TRAY_Z_OFFSET = 48;
export const PREP_BOARD_YAW = Math.PI / 2;
export const BATTLE_BOARD_YAW = 0;
export const BOARD_TURN_DURATION = 1.75;
export const BATTLE_BUILDING_CAM_POS = new THREE.Vector3(-88, 46, 0);
export const BATTLE_BUILDING_LOOK_AT = new THREE.Vector3(-44, DEPLOYMENT_GROUND_Y, 0);
export const MIN_CAMERA_Y = 90;
export const MAX_CAMERA_Y = 360;

export function isBattlePostRotationCameraActive(
  phase: 'player_prep' | 'ai_prep' | 'battle' | 'finished',
  currentBoardYaw: number,
  boardYawTo: number,
  boardTurnElapsed: number
): boolean {
  return (
    phase !== 'player_prep' &&
    Math.abs(currentBoardYaw - BATTLE_BOARD_YAW) < 1e-4 &&
    Math.abs(boardYawTo - BATTLE_BOARD_YAW) < 1e-4 &&
    boardTurnElapsed >= BOARD_TURN_DURATION
  );
}

export const CLOUD_TRANSITION_CLOSE_SEC = 0.28;
export const CLOUD_TRANSITION_HOLD_SEC = 0.06;
export const CLOUD_TRANSITION_OPEN_SEC = 0.36;
export const CLOUD_TRANSITION_TOTAL_SEC =
  CLOUD_TRANSITION_CLOSE_SEC + CLOUD_TRANSITION_HOLD_SEC + CLOUD_TRANSITION_OPEN_SEC;

export interface CloudTransitionSample {
  /** 0 = fully parted off-screen, 1 = fully closed covering the screen */
  cover: number;
  /** True once the clouds have reached full cover so the camera switches cleanly behind them */
  shouldSwitchCamera: boolean;
  /** True once the parting animation finishes */
  finished: boolean;
}

export function evaluateCloudTransition(elapsedSec: number): CloudTransitionSample {
  const t = Math.max(0, elapsedSec);
  if (t < CLOUD_TRANSITION_CLOSE_SEC) {
    const p = t / CLOUD_TRANSITION_CLOSE_SEC;
    const cover = p * p * p * (p * (p * 6 - 15) + 10);
    return { cover, shouldSwitchCamera: false, finished: false };
  }
  const holdEnd = CLOUD_TRANSITION_CLOSE_SEC + CLOUD_TRANSITION_HOLD_SEC;
  if (t < holdEnd) {
    return { cover: 1, shouldSwitchCamera: true, finished: false };
  }
  const openT = t - holdEnd;
  if (openT < CLOUD_TRANSITION_OPEN_SEC) {
    const p = openT / CLOUD_TRANSITION_OPEN_SEC;
    const eased = p * p * p * (p * (p * 6 - 15) + 10);
    return { cover: 1 - eased, shouldSwitchCamera: true, finished: false };
  }
  return { cover: 0, shouldSwitchCamera: true, finished: true };
}

export interface WestIslandTransformParams {
  centerX: number;
  scaleXZ: number;
  scaleY: number;
  liftY: number;
  twistY: number;
}

export function mapWestIslandLogicalToBoard(
  lx: number,
  ly: number,
  lz: number,
  params: WestIslandTransformParams,
  out: THREE.Vector3
): THREE.Vector3 {
  const rx = lx - BATTLE_WEST_ISLAND_CENTER_X;
  const ry = ly - DEPLOYMENT_GROUND_Y;
  const cosTwist = Math.cos(params.twistY);
  const sinTwist = Math.sin(params.twistY);
  out.set(
    params.centerX + (rx * cosTwist + lz * sinTwist) * params.scaleXZ,
    DEPLOYMENT_GROUND_Y + params.liftY + ry * params.scaleY,
    (-rx * sinTwist + lz * cosTwist) * params.scaleXZ
  );
  return out;
}

export function mapBoardToWestIslandLogicalXZ(
  bx: number,
  bz: number,
  params: Pick<WestIslandTransformParams, 'centerX' | 'scaleXZ' | 'twistY'>,
  out: { x: number; z: number }
): { x: number; z: number } {
  const invScale = params.scaleXZ > 0.05 ? 1 / params.scaleXZ : 1;
  const sx = (bx - params.centerX) * invScale;
  const sz = bz * invScale;
  const cosTwist = Math.cos(params.twistY);
  const sinTwist = Math.sin(params.twistY);
  out.x = BATTLE_WEST_ISLAND_CENTER_X + (sx * cosTwist - sz * sinTwist);
  out.z = sx * sinTwist + sz * cosTwist;
  return out;
}

export function evaluateSkyFallOffsetY(
  progress: number,
  startY = EAST_SKY_FALL_START_Y
): number {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  if (p >= 1) return 0;
  // C2 quintic descent from the clouds, accelerating smoothly and cushioning onto the East dock
  const ease = p * p * p * (p * (p * 6 - 15) + 10);
  return startY * (1 - ease);
}

export function computeBridgeVoxelThreshold(item: Pick<VoxelInstance, 'x' | 'y'>): number {
  const span = THREE.MathUtils.clamp((item.x + 9.5) / 19.0, 0, 1);
  // Stagger masonry abutments & arch ribs -> plank deck -> upper railings & lanterns across the span
  const stageBias = item.y < 1.9 ? 0 : item.y < 2.8 ? 0.08 : 0.14;
  return Math.min(0.78, span * 0.64 + stageBias);
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _quat = new THREE.Quaternion();
const _projPos = new THREE.Vector3();
const _projNext = new THREE.Vector3();
const _projDir = new THREE.Vector3();
const _projScale = new THREE.Vector3();
const _projAxisZ = new THREE.Vector3(0, 0, 1);

export function clampPlayCameraState(
  x: number,
  y: number,
  z: number,
  isPrep = false
): [number, number, number] {
  if (isPrep) {
    return [
      THREE.MathUtils.clamp(x, -46, 46),
      THREE.MathUtils.clamp(y, MIN_PREP_CAMERA_Y, MAX_PREP_CAMERA_Y),
      THREE.MathUtils.clamp(z, PREP_DEFAULT_CAMERA_Z - 46, PREP_DEFAULT_CAMERA_Z + 52),
    ];
  }
  const cy = THREE.MathUtils.clamp(y, MIN_CAMERA_Y, MAX_CAMERA_Y);
  const maxPanX = 34;
  const minPanZ = DEFAULT_CAMERA_Z - 36;
  const maxPanZ = DEFAULT_CAMERA_Z + 32;
  return [
    THREE.MathUtils.clamp(x, -maxPanX, maxPanX),
    cy,
    THREE.MathUtils.clamp(z, minPanZ, maxPanZ),
  ];
}

export function setProjectileDimensions(
  kind: ProjectileKind,
  scale: number,
  out: THREE.Vector3
): void {
  switch (kind) {
    case 'beam':
      out.set(0.24 * scale, 0.24 * scale, 1.85 * scale);
      break;
    case 'lance':
      out.set(0.28 * scale, 0.28 * scale, 1.65 * scale);
      break;
    case 'bullet':
      out.set(0.22 * scale, 0.22 * scale, 1.15 * scale);
      break;
    case 'feather':
      out.set(0.42 * scale, 0.14 * scale, 1.05 * scale);
      break;
    case 'water':
      out.set(0.48 * scale, 0.42 * scale, 1.28 * scale);
      break;
    case 'wrench':
      out.set(0.72 * scale, 0.22 * scale, 0.34 * scale);
      break;
    case 'produce':
      out.set(0.46 * scale, 0.46 * scale, 0.46 * scale);
      break;
    case 'orb':
      out.set(0.5 * scale, 0.5 * scale, 0.5 * scale);
      break;
    case 'heal':
      out.set(0.44 * scale, 0.44 * scale, 0.44 * scale);
      break;
    case 'note':
      out.set(0.46 * scale, 0.36 * scale, 0.46 * scale);
      break;
  }
}

export function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createFiveFaceBoxGeometry(): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const index = geo.getIndex();
  const normal = geo.getAttribute('normal');
  if (index && normal) {
    const kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);
      // Drop the -Y bottom face (never visible from top-down camera)
      if (normal.getY(a) < -0.5 && normal.getY(b) < -0.5 && normal.getY(c) < -0.5) {
        continue;
      }
      kept.push(a, b, c);
    }
    geo.setIndex(kept);
  }
  return geo;
}

export function buildInstancedBucket(
  items: VoxelInstance[],
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean,
  asTopPlane = false
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (asTopPlane) {
      _dummy.position.set(item.x, item.y + item.sy / 2, item.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(item.sx, 1, item.sz);
    } else {
      _dummy.position.set(item.x, item.y, item.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(item.sx, item.sy, item.sz);
    }
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    _color.setHex(item.color);
    mesh.setColorAt(i, _color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.computeBoundingSphere();
  return mesh;
}

export interface BlueZoneVisual {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createIslandDeploymentZone(zone: LaneDeploymentZone): BlueZoneVisual {
  const group = new THREE.Group();
  const centerX = (zone.minX + zone.maxX) / 2;
  const totalDepth = zone.maxZ - zone.minZ;
  const laneSlotDepth = totalDepth / Math.max(1, zone.lanes);
  const laneMarkerDepth = zone.lanes <= 1 ? totalDepth : laneSlotDepth - 0.7;
  const laneLengthX = zone.maxX - zone.minX;
  const markerY = zone.groundY + 0.14;

  const laneFillGeo = new THREE.PlaneGeometry(laneLengthX, laneMarkerDepth);
  laneFillGeo.rotateX(-Math.PI / 2);

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x5ec9ff,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const laneOutlineMat = new THREE.LineBasicMaterial({
    color: 0xf7d674,
    transparent: true,
    opacity: 0.9,
  });

  const accentTickMat = new THREE.LineBasicMaterial({
    color: 0xffeba8,
    transparent: true,
    opacity: 0.98,
  });

  const halfX = laneLengthX / 2;
  const halfZ = laneMarkerDepth / 2;
  const laneOutlineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-halfX, 0, -halfZ),
    new THREE.Vector3(halfX, 0, -halfZ),
    new THREE.Vector3(halfX, 0, halfZ),
    new THREE.Vector3(-halfX, 0, halfZ),
  ]);

  // Subtle dashed central march axis pointing toward the single middle bridge (z = 0)
  const laneGuideGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-halfX + 1.5, 0, 0),
    new THREE.Vector3(halfX - 1.5, 0, 0),
  ]);
  const guideMat = new THREE.LineDashedMaterial({
    color: 0xf7d674,
    transparent: true,
    opacity: 0.45,
    dashSize: 2.2,
    gapSize: 1.8,
  });

  const disposables: Array<{ dispose: () => void }> = [
    laneFillGeo,
    laneOutlineGeo,
    laneGuideGeo,
    fillMat,
    laneOutlineMat,
    accentTickMat,
    guideMat,
  ];

  const zoneCount = Math.max(1, zone.lanes);
  for (let i = 0; i < zoneCount; i++) {
    const laneCenterZ = zone.minZ + (i + 0.5) * laneSlotDepth;

    const fillMesh = new THREE.Mesh(laneFillGeo, fillMat);
    fillMesh.position.set(centerX, markerY - 0.02, laneCenterZ);
    fillMesh.renderOrder = 1;
    group.add(fillMesh);

    const outlineLoop = new THREE.LineLoop(laneOutlineGeo, laneOutlineMat);
    outlineLoop.position.set(centerX, markerY, laneCenterZ);
    outlineLoop.renderOrder = 2;
    group.add(outlineLoop);

    const guideLine = new THREE.Line(laneGuideGeo, guideMat);
    guideLine.computeLineDistances();
    guideLine.position.set(centerX, markerY, laneCenterZ);
    guideLine.renderOrder = 2;
    group.add(guideLine);
  }

  // Outer perimeter L-shaped tactical corner brackets framing the West Island deployment zone
  const bracketLen = 4.6;
  const pad = 0.65;
  const bx0 = zone.minX - pad;
  const bx1 = zone.maxX + pad;
  const bz0 = zone.minZ - pad;
  const bz1 = zone.maxZ + pad;
  const bracketPoints = [
    new THREE.Vector3(bx0, markerY + 0.02, bz0 + bracketLen),
    new THREE.Vector3(bx0, markerY + 0.02, bz0),
    new THREE.Vector3(bx0, markerY + 0.02, bz0),
    new THREE.Vector3(bx0 + bracketLen, markerY + 0.02, bz0),

    new THREE.Vector3(bx1 - bracketLen, markerY + 0.02, bz0),
    new THREE.Vector3(bx1, markerY + 0.02, bz0),
    new THREE.Vector3(bx1, markerY + 0.02, bz0),
    new THREE.Vector3(bx1, markerY + 0.02, bz0 + bracketLen),

    new THREE.Vector3(bx1, markerY + 0.02, bz1 - bracketLen),
    new THREE.Vector3(bx1, markerY + 0.02, bz1),
    new THREE.Vector3(bx1, markerY + 0.02, bz1),
    new THREE.Vector3(bx1 - bracketLen, markerY + 0.02, bz1),

    new THREE.Vector3(bx0 + bracketLen, markerY + 0.02, bz1),
    new THREE.Vector3(bx0, markerY + 0.02, bz1),
    new THREE.Vector3(bx0, markerY + 0.02, bz1),
    new THREE.Vector3(bx0, markerY + 0.02, bz1 - bracketLen),
  ];
  const bracketsGeo = new THREE.BufferGeometry().setFromPoints(bracketPoints);
  disposables.push(bracketsGeo);
  const bracketsLines = new THREE.LineSegments(bracketsGeo, accentTickMat);
  bracketsLines.renderOrder = 3;
  group.add(bracketsLines);

  return {
    group,
    update: (elapsed: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
      fillMat.opacity = 0.07 + pulse * 0.04;
      laneOutlineMat.opacity = 0.72 + pulse * 0.18;
      guideMat.opacity = 0.32 + pulse * 0.18;
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

export interface IslandBundleMaterials {
  swayMat: THREE.Material;
  accentMat: THREE.Material;
  warmEmissiveMat: THREE.Material;
  jadeEmissiveMat: THREE.Material;
  systemaRedEmissiveMat: THREE.Material;
  systemaWhiteEmissiveMat: THREE.Material;
}

export interface IslandMeshBundle {
  group: THREE.Group;
  optimized: OptimizedVoxelWorldMeshes;
  updateEmissives: (elapsed: number) => void;
  dispose: () => void;
}

export function createIslandWorldBundle(
  data: VoxelWorldData,
  includeFlatGround: boolean,
  boxGeo: THREE.BufferGeometry,
  mats: IslandBundleMaterials,
  isSoftwareGl: boolean
): IslandMeshBundle {
  const canopySwayItems: VoxelInstance[] = [];
  const clutterSwayItems: VoxelInstance[] = [];
  for (const item of data.sway) {
    if (item.sx >= 1.2 || item.sy >= 1.8) {
      canopySwayItems.push(item);
    } else {
      clutterSwayItems.push(item);
    }
  }

  const warmEmissiveItems: VoxelInstance[] = [];
  const jadeEmissiveItems: VoxelInstance[] = [];
  const systemaRedEmissiveItems: VoxelInstance[] = [];
  const systemaWhiteEmissiveItems: VoxelInstance[] = [];
  for (const item of data.emissive) {
    if (item.color === 0xff1e38) {
      systemaRedEmissiveItems.push(item);
    } else if (item.color === 0xffffff) {
      systemaWhiteEmissiveItems.push(item);
    } else if (
      item.color === 0xffb347 ||
      item.color === 0xffc65c ||
      item.color === 0xf2b84b
    ) {
      warmEmissiveItems.push(item);
    } else {
      jadeEmissiveItems.push(item);
    }
  }

  const optimized = buildOptimizedVoxelWorldMeshes(
    data,
    () => false,
    mats.accentMat,
    mats.accentMat,
    !isSoftwareGl,
    !isSoftwareGl
  );

  const canopySwayMesh = buildInstancedBucket(
    canopySwayItems,
    boxGeo,
    mats.swayMat,
    !isSoftwareGl,
    !isSoftwareGl
  );
  const clutterSwayMesh = buildInstancedBucket(
    clutterSwayItems,
    boxGeo,
    mats.swayMat,
    false,
    !isSoftwareGl
  );
  const warmEmissiveMesh = buildInstancedBucket(
    warmEmissiveItems,
    boxGeo,
    mats.warmEmissiveMat,
    false,
    false
  );
  const jadeEmissiveMesh = buildInstancedBucket(
    jadeEmissiveItems,
    boxGeo,
    mats.jadeEmissiveMat,
    false,
    false
  );
  const systemaRedEmissiveMesh = buildInstancedBucket(
    systemaRedEmissiveItems,
    boxGeo,
    mats.systemaRedEmissiveMat,
    false,
    false
  );
  const systemaWhiteEmissiveMesh = buildInstancedBucket(
    systemaWhiteEmissiveItems,
    boxGeo,
    mats.systemaWhiteEmissiveMat,
    false,
    false
  );

  const group = new THREE.Group();
  if (includeFlatGround) {
    group.add(optimized.flatGroundMesh);
  }
  group.add(optimized.terrainMatteMesh);
  group.add(optimized.nonGridMatteMesh);
  group.add(optimized.accentMesh);
  if (canopySwayItems.length > 0) group.add(canopySwayMesh);
  if (clutterSwayItems.length > 0) group.add(clutterSwayMesh);
  if (warmEmissiveItems.length > 0) group.add(warmEmissiveMesh);
  if (jadeEmissiveItems.length > 0) group.add(jadeEmissiveMesh);
  if (systemaRedEmissiveItems.length > 0) group.add(systemaRedEmissiveMesh);
  if (systemaWhiteEmissiveItems.length > 0) group.add(systemaWhiteEmissiveMesh);

  const updateEmissives = (elapsed: number) => {
    if (warmEmissiveItems.length > 0) {
      for (let i = 0; i < warmEmissiveItems.length; i++) {
        const item = warmEmissiveItems[i];
        const flicker = 0.88 + 0.22 * Math.sin(elapsed * 9.6 + i * 2.3);
        _dummy.position.set(item.x, item.y + (flicker - 1) * item.sy * 0.3, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(
          item.sx * (0.94 + (flicker - 0.88) * 0.35),
          item.sy * flicker,
          item.sz * (0.94 + (flicker - 0.88) * 0.35)
        );
        _dummy.updateMatrix();
        warmEmissiveMesh.setMatrixAt(i, _dummy.matrix);
      }
      warmEmissiveMesh.instanceMatrix.needsUpdate = true;
    }
    if (jadeEmissiveItems.length > 0) {
      for (let i = 0; i < jadeEmissiveItems.length; i++) {
        const item = jadeEmissiveItems[i];
        const shimmer = 0.92 + 0.16 * Math.sin(elapsed * 4.8 + i * 1.9);
        _dummy.position.set(item.x, item.y, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(item.sx * shimmer, item.sy * shimmer, item.sz * shimmer);
        _dummy.updateMatrix();
        jadeEmissiveMesh.setMatrixAt(i, _dummy.matrix);
      }
      jadeEmissiveMesh.instanceMatrix.needsUpdate = true;
    }
    if (systemaRedEmissiveItems.length > 0) {
      for (let i = 0; i < systemaRedEmissiveItems.length; i++) {
        const item = systemaRedEmissiveItems[i];
        const codePulse = 0.92 + 0.16 * Math.sin(elapsed * 7.5 + i * 1.7);
        _dummy.position.set(item.x, item.y, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(item.sx * codePulse, item.sy * codePulse, item.sz * codePulse);
        _dummy.updateMatrix();
        systemaRedEmissiveMesh.setMatrixAt(i, _dummy.matrix);
      }
      systemaRedEmissiveMesh.instanceMatrix.needsUpdate = true;
    }
    if (systemaWhiteEmissiveItems.length > 0) {
      for (let i = 0; i < systemaWhiteEmissiveItems.length; i++) {
        const item = systemaWhiteEmissiveItems[i];
        const corePulse = 0.94 + 0.12 * Math.cos(elapsed * 6.0 + i);
        _dummy.position.set(item.x, item.y, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(item.sx * corePulse, item.sy * corePulse, item.sz * corePulse);
        _dummy.updateMatrix();
        systemaWhiteEmissiveMesh.setMatrixAt(i, _dummy.matrix);
      }
      systemaWhiteEmissiveMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    optimized.dispose();
    canopySwayMesh.dispose();
    clutterSwayMesh.dispose();
    warmEmissiveMesh.dispose();
    jadeEmissiveMesh.dispose();
    systemaRedEmissiveMesh.dispose();
    systemaWhiteEmissiveMesh.dispose();
  };

  return { group, optimized, updateEmissives, dispose };
}

export interface AnimatedSkyBridgeBundle {
  group: THREE.Group;
  setRevealProgress: (progress: number) => void;
  updateEmissives: (elapsed: number) => void;
  dispose: () => void;
}

export function createAnimatedSkyBridgeBundle(
  data: VoxelWorldData,
  boxGeo: THREE.BufferGeometry,
  mats: IslandBundleMaterials,
  isSoftwareGl: boolean
): AnimatedSkyBridgeBundle {
  const matteMat = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.04,
  });

  const matteItems = data.matte;
  const accentItems = data.accent;
  const emissiveItems = data.emissive;

  const matteMesh = buildInstancedBucket(
    matteItems,
    boxGeo,
    matteMat,
    !isSoftwareGl,
    !isSoftwareGl
  );
  const accentMesh = buildInstancedBucket(
    accentItems,
    boxGeo,
    mats.accentMat,
    !isSoftwareGl,
    !isSoftwareGl
  );
  const emissiveMesh = buildInstancedBucket(
    emissiveItems,
    boxGeo,
    mats.warmEmissiveMat,
    false,
    false
  );

  matteMesh.frustumCulled = false;
  accentMesh.frustumCulled = false;
  emissiveMesh.frustumCulled = false;

  const group = new THREE.Group();
  if (matteItems.length > 0) group.add(matteMesh);
  if (accentItems.length > 0) group.add(accentMesh);
  if (emissiveItems.length > 0) group.add(emissiveMesh);

  const matteThresholds = new Float32Array(matteItems.length);
  for (let i = 0; i < matteItems.length; i++) {
    matteThresholds[i] = computeBridgeVoxelThreshold(matteItems[i]);
  }
  const accentThresholds = new Float32Array(accentItems.length);
  for (let i = 0; i < accentItems.length; i++) {
    accentThresholds[i] = computeBridgeVoxelThreshold(accentItems[i]);
  }
  const emissiveThresholds = new Float32Array(emissiveItems.length);
  for (let i = 0; i < emissiveItems.length; i++) {
    emissiveThresholds[i] = computeBridgeVoxelThreshold(emissiveItems[i]);
  }

  let currentReveal = 1;
  const WINDOW = 0.22;

  const applyLayerReveal = (
    items: readonly VoxelInstance[],
    thresholds: Float32Array,
    mesh: THREE.InstancedMesh,
    progress: number
  ) => {
    if (items.length === 0) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const localP = THREE.MathUtils.clamp((progress - thresholds[i]) / WINDOW, 0, 1);
      if (localP <= 0) {
        _dummy.position.set(item.x, item.y - 6, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else if (localP >= 1) {
        _dummy.position.set(item.x, item.y, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(item.sx, item.sy, item.sz);
      } else {
        const easeOut = 1 - Math.pow(1 - localP, 3);
        const popScale = easeOut * (1 + Math.sin(localP * Math.PI) * 0.16);
        // Arch ribs & lower abutments rise from beneath while planks & railings drop cleanly into lock
        const dirY = item.y < 1.9 ? -3.8 : 4.2;
        const twistSign = i % 2 === 0 ? 1 : -1;
        _dummy.position.set(item.x, item.y + dirY * (1 - easeOut), item.z);
        _dummy.rotation.set(
          (1 - easeOut) * 0.34 * twistSign,
          0,
          (1 - easeOut) * 0.22 * -twistSign
        );
        _dummy.scale.set(
          item.sx * popScale,
          item.sy * popScale,
          item.sz * popScale
        );
      }
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const setRevealProgress = (progress: number) => {
    const clamped = THREE.MathUtils.clamp(progress, 0, 1);
    if (Math.abs(clamped - currentReveal) < 1e-4 && (clamped === 0 || clamped === 1)) {
      return;
    }
    currentReveal = clamped;
    applyLayerReveal(matteItems, matteThresholds, matteMesh, clamped);
    applyLayerReveal(accentItems, accentThresholds, accentMesh, clamped);
    applyLayerReveal(emissiveItems, emissiveThresholds, emissiveMesh, clamped);
  };

  const updateEmissives = (elapsed: number) => {
    if (emissiveItems.length === 0 || currentReveal < 0.12) return;
    for (let i = 0; i < emissiveItems.length; i++) {
      const localP =
        currentReveal >= 1
          ? 1
          : THREE.MathUtils.clamp((currentReveal - emissiveThresholds[i]) / WINDOW, 0, 1);
      if (localP < 1) continue;
      const item = emissiveItems[i];
      const flicker = 0.88 + 0.22 * Math.sin(elapsed * 9.6 + i * 2.3);
      _dummy.position.set(item.x, item.y + (flicker - 1) * item.sy * 0.3, item.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(
        item.sx * (0.94 + (flicker - 0.88) * 0.35),
        item.sy * flicker,
        item.sz * (0.94 + (flicker - 0.88) * 0.35)
      );
      _dummy.updateMatrix();
      emissiveMesh.setMatrixAt(i, _dummy.matrix);
    }
    emissiveMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    matteMat.dispose();
    matteMesh.dispose();
    accentMesh.dispose();
    emissiveMesh.dispose();
  };

  return { group, setRevealProgress, updateEmissives, dispose };
}

export interface ActiveSpark {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy: number;
  vz?: number;
  life: number;
  maxLife: number;
  color: number;
  size: number;
}

export interface ActiveProjectile {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  age: number;
  durationSec: number;
  arcHeight: number;
  color: number;
  kind: ProjectileKind;
  scale: number;
}

export interface SparkProjectilePoolsHandle {
  pushSpark: (spark: ActiveSpark) => void;
  pushProjectile: (proj: ActiveProjectile) => void;
  spawnBoardBurst: (
    x: number,
    y: number,
    z: number,
    count: number,
    color: number | ((idx: number) => number),
    opts?: {
      spreadXZ?: number;
      stepY?: number;
      vy?: number | ((idx: number) => number);
      life?: number;
      size?: number;
    }
  ) => void;
  spawnTrayBurst: (
    trayLocalX: number,
    trayLocalY: number,
    trayLocalZ: number,
    cardTrayPivot: THREE.Object3D,
    boardPivot: THREE.Object3D,
    count: number,
    color: number | ((idx: number) => number),
    opts?: {
      spreadX?: number;
      spreadZ?: number;
      stepY?: number;
      vy?: number | ((idx: number) => number);
      life?: number;
      size?: number;
    }
  ) => void;
  spawnTeleportBurst: (
    westIslandCenterX: number,
    colorHex: number,
    outward: boolean,
    scale?: number,
    baseY?: number
  ) => void;
  update: (dt: number, elapsed: number) => void;
  clear: () => void;
  dispose: () => void;
}

export function createSparkAndProjectilePools(
  fullBoxGeo: THREE.BufferGeometry,
  boardPivot: THREE.Group
): SparkProjectilePoolsHandle {
  const SPARK_POOL_SIZE = 48;
  const activeSparks: ActiveSpark[] = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sparkMesh = new THREE.InstancedMesh(fullBoxGeo, sparkMat, SPARK_POOL_SIZE);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 5;
  sparkMesh.count = 0;
  for (let i = 0; i < SPARK_POOL_SIZE; i++) {
    _dummy.position.set(0, -60, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    sparkMesh.setMatrixAt(i, _dummy.matrix);
    _color.setHex(0xf0c86e);
    sparkMesh.setColorAt(i, _color);
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  boardPivot.add(sparkMesh);

  const PROJECTILE_POOL_SIZE = 72;
  const activeProjectiles: ActiveProjectile[] = [];
  const projectileMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const projectileMesh = new THREE.InstancedMesh(fullBoxGeo, projectileMat, PROJECTILE_POOL_SIZE);
  projectileMesh.frustumCulled = false;
  projectileMesh.renderOrder = 6;
  projectileMesh.count = 0;
  for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
    _dummy.position.set(0, -60, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    projectileMesh.setMatrixAt(i, _dummy.matrix);
    _color.setHex(0xffffff);
    projectileMesh.setColorAt(i, _color);
  }
  projectileMesh.instanceMatrix.needsUpdate = true;
  if (projectileMesh.instanceColor) projectileMesh.instanceColor.needsUpdate = true;
  boardPivot.add(projectileMesh);

  const _traySparkTmp = new THREE.Vector3();

  const pushSpark: SparkProjectilePoolsHandle['pushSpark'] = (spark) => {
    if (activeSparks.length >= SPARK_POOL_SIZE) activeSparks.shift();
    activeSparks.push(spark);
  };

  const pushProjectile: SparkProjectilePoolsHandle['pushProjectile'] = (proj) => {
    if (activeProjectiles.length >= PROJECTILE_POOL_SIZE) activeProjectiles.shift();
    activeProjectiles.push(proj);
  };

  const spawnBoardBurst: SparkProjectilePoolsHandle['spawnBoardBurst'] = (
    x,
    y,
    z,
    count,
    color,
    opts
  ) => {
    const spreadXZ = opts?.spreadXZ ?? 0.6;
    const stepY = opts?.stepY ?? 0.16;
    const life = opts?.life ?? 0.45;
    const size = opts?.size ?? 0.45;
    for (let k = 0; k < count; k++) {
      pushSpark({
        x: x + ((k % 3) - 1) * spreadXZ,
        y: y + k * stepY,
        z: z + (k % 2 === 0 ? spreadXZ * 0.85 : -spreadXZ * 0.85),
        vy: typeof opts?.vy === 'function' ? opts.vy(k) : (opts?.vy ?? 2.5),
        life,
        maxLife: life,
        color: typeof color === 'function' ? color(k) : color,
        size,
      });
    }
  };

  const spawnTrayBurst: SparkProjectilePoolsHandle['spawnTrayBurst'] = (
    trayLocalX,
    trayLocalY,
    trayLocalZ,
    cardTrayPivot,
    targetBoardPivot,
    count,
    color,
    opts
  ) => {
    const spreadX = opts?.spreadX ?? 1.4;
    const spreadZ = opts?.spreadZ ?? 1.2;
    const stepY = opts?.stepY ?? 0.25;
    const life = opts?.life ?? 0.45;
    const size = opts?.size ?? 0.48;
    for (let k = 0; k < count; k++) {
      _traySparkTmp.set(
        trayLocalX + ((k % 3) - 1) * spreadX,
        trayLocalY + k * stepY,
        trayLocalZ + (k % 2 === 0 ? spreadZ : -spreadZ)
      );
      cardTrayPivot.localToWorld(_traySparkTmp);
      targetBoardPivot.worldToLocal(_traySparkTmp);
      pushSpark({
        x: _traySparkTmp.x,
        y: _traySparkTmp.y,
        z: _traySparkTmp.z,
        vy: typeof opts?.vy === 'function' ? opts.vy(k) : (opts?.vy ?? 2.4 + (k % 3) * 0.55),
        life,
        maxLife: life,
        color: typeof color === 'function' ? color(k) : color,
        size,
      });
    }
  };

  const spawnTeleportBurst: SparkProjectilePoolsHandle['spawnTeleportBurst'] = (
    westIslandCenterX,
    colorHex,
    outward,
    scale = 1,
    baseY = DEPLOYMENT_GROUND_Y
  ) => {
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2 + (outward ? 0.18 : 0);
      const radius = (outward ? 14 + (k % 3) * 8 : 26 + (k % 3) * 5) * scale;
      pushSpark({
        x: westIslandCenterX + Math.cos(ang) * radius,
        y: baseY + (0.6 + (k % 3) * 0.7) * scale,
        z: Math.sin(ang) * radius,
        vy: (outward ? 3.8 : 5.4) * Math.max(1, scale * 0.85),
        life: 0.42,
        maxLife: 0.42,
        color: colorHex,
        size: (outward ? 0.65 : 0.55) * Math.max(1, scale * 0.85),
      });
    }
  };

  const update: SparkProjectilePoolsHandle['update'] = (dt, elapsed) => {
    const drag = dt > 0 ? Math.exp(-3.2 * dt) : 1;
    for (let i = activeSparks.length - 1; i >= 0; i--) {
      const s = activeSparks[i];
      s.life -= dt;
      if (s.vx) {
        s.x += s.vx * dt;
        s.vx *= drag;
      }
      if (s.vz) {
        s.z += s.vz * dt;
        s.vz *= drag;
      }
      s.y += s.vy * dt;
      s.vy *= drag;
      if (s.life <= 0) {
        activeSparks[i] = activeSparks[activeSparks.length - 1];
        activeSparks.pop();
      }
    }
    sparkMesh.count = activeSparks.length;
    if (activeSparks.length > 0) {
      for (let i = 0; i < activeSparks.length; i++) {
        const s = activeSparks[i];
        const remainFrac = Math.max(0, s.life / s.maxLife);
        const ageFrac = 1 - remainFrac;
        const popIn = ageFrac < 0.18 ? ageFrac / 0.18 : 1;
        const smoothScale = s.size * popIn * Math.pow(remainFrac, 0.72);
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.rotation.set(elapsed * 4 + i, elapsed * 3, 0);
        _dummy.scale.setScalar(smoothScale);
        _dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(s.color);
        sparkMesh.setColorAt(i, _color);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    }

    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const p = activeProjectiles[i];
      p.age += dt;
      if (p.age >= p.durationSec) {
        activeProjectiles[i] = activeProjectiles[activeProjectiles.length - 1];
        activeProjectiles.pop();
      }
    }
    projectileMesh.count = activeProjectiles.length;
    if (activeProjectiles.length > 0) {
      for (let i = 0; i < activeProjectiles.length; i++) {
        const p = activeProjectiles[i];
        const t = Math.min(1, Math.max(0, p.age / p.durationSec));
        const arcY = 4 * p.arcHeight * t * (1 - t);
        _projPos.set(
          p.fromX + (p.toX - p.fromX) * t,
          p.fromY + (p.toY - p.fromY) * t + arcY,
          p.fromZ + (p.toZ - p.fromZ) * t
        );
        _dummy.position.copy(_projPos);

        if (
          p.kind === 'wrench' ||
          p.kind === 'produce' ||
          p.kind === 'orb' ||
          p.kind === 'heal' ||
          p.kind === 'note'
        ) {
          _dummy.rotation.set(p.age * 11 + i, p.age * 15, p.age * 7);
        } else {
          const tNext = Math.min(1, t + 0.05);
          const tPrev = tNext > t ? t : Math.max(0, t - 0.05);
          if (tPrev < t) {
            _projPos.set(
              p.fromX + (p.toX - p.fromX) * tPrev,
              p.fromY + (p.toY - p.fromY) * tPrev + 4 * p.arcHeight * tPrev * (1 - tPrev),
              p.fromZ + (p.toZ - p.fromZ) * tPrev
            );
          }
          _projNext.set(
            p.fromX + (p.toX - p.fromX) * tNext,
            p.fromY + (p.toY - p.fromY) * tNext + 4 * p.arcHeight * tNext * (1 - tNext),
            p.fromZ + (p.toZ - p.fromZ) * tNext
          );
          _projDir.subVectors(_projNext, _projPos);
          if (_projDir.lengthSq() > 1e-6) {
            _projDir.normalize();
            _quat.setFromUnitVectors(_projAxisZ, _projDir);
            _dummy.quaternion.copy(_quat);
          } else {
            _dummy.rotation.set(0, 0, 0);
          }
        }

        setProjectileDimensions(p.kind, p.scale, _projScale);
        const endTaper = t > 0.85 ? 1 - ((t - 0.85) / 0.15) * 0.45 : 1;
        _projScale.multiplyScalar(endTaper);
        _dummy.scale.copy(_projScale);
        _dummy.updateMatrix();
        projectileMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(p.color);
        projectileMesh.setColorAt(i, _color);
      }
      projectileMesh.instanceMatrix.needsUpdate = true;
      if (projectileMesh.instanceColor) projectileMesh.instanceColor.needsUpdate = true;
    }
  };

  const clear = () => {
    activeSparks.length = 0;
    sparkMesh.count = 0;
    activeProjectiles.length = 0;
    projectileMesh.count = 0;
  };

  const dispose = () => {
    sparkMat.dispose();
    sparkMesh.dispose();
    projectileMat.dispose();
    projectileMesh.dispose();
  };

  return {
    pushSpark,
    pushProjectile,
    spawnBoardBurst,
    spawnTrayBurst,
    spawnTeleportBurst,
    update,
    clear,
    dispose,
  };
}
