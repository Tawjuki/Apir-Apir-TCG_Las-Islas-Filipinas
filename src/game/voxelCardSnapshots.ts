import * as THREE from 'three';
import type { BattleCardId } from './equipment';
import { resolveRenderQuality } from './qualityProfile';
import type { QualityPreset } from './types';
import { getSharedUnitShowcaseMaterials } from './units/voxelRig';
import {
  buildVoxelCardGeometryByClass,
  getBattleCardClassKey,
  paintVoxelCardFaceCanvas,
} from './voxelCard';
import { applyRoomEnvironment, createConfiguredWebGLRenderer } from './webglHelpers';

const SNAPSHOT_WIDTH_PX = 276;
const SNAPSHOT_HEIGHT_PX = 372;
const SNAPSHOT_ASPECT = SNAPSHOT_WIDTH_PX / SNAPSHOT_HEIGHT_PX;
const SNAPSHOT_FOV_DEG = 22;
const CARD_FACE_CANVAS_W = 340;
const CARD_FACE_CANVAS_H = 480;
const CARD_WORLD_HEIGHT = 2.3;
const CARD_DEPTH_SCALE = 0.72;

const EMPTY_GEO = new THREE.BufferGeometry();

export interface VoxelCardSnapshotStudio {
  renderCardSnapshot: (
    cardId: BattleCardId,
    options?: {
      portraitImg?: HTMLImageElement | null;
      highlighted?: boolean;
    }
  ) => string | null;
  dispose: () => void;
}

/**
 * Offscreen 3D studio that renders actual sculpted Three.js Voxel Cards
 * (beveled frame, chamfered corners, brass crests, recessed CanvasTexture face)
 * from a crisp 3/4 perspective angle for UI card grids in Shop and Deck.
 */
export function createVoxelCardSnapshotStudio(
  qualityPreset: QualityPreset = 'high'
): VoxelCardSnapshotStudio | null {
  if (typeof document === 'undefined') return null;

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = SNAPSHOT_WIDTH_PX;
  outputCanvas.height = SNAPSHOT_HEIGHT_PX;

  const qualityProfile = resolveRenderQuality(qualityPreset);
  const renderer = createConfiguredWebGLRenderer({
    qualityProfile,
    canvas: outputCanvas,
    alpha: true,
    preserveDrawingBuffer: true,
    toneMappingExposure: 1.15,
    pixelRatio: 1,
    clearColor: 0x000000,
    clearAlpha: 0,
    size: {
      width: SNAPSHOT_WIDTH_PX,
      height: SNAPSHOT_HEIGHT_PX,
      updateStyle: false,
    },
  });
  if (!renderer) {
    return null;
  }

  const scene = new THREE.Scene();
  const disposeEnv = applyRoomEnvironment(renderer, scene);

  const hemi = new THREE.HemisphereLight(0xfff5e4, 0x263142, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe9c7, 2.35);
  keyLight.position.set(-2.9, 4.1, 5.4);
  scene.add(keyLight);

  const rimEdgeLight = new THREE.DirectionalLight(0xffe19c, 1.45);
  rimEdgeLight.position.set(3.8, 1.8, 1.2);
  scene.add(rimEdgeLight);

  const fillLight = new THREE.DirectionalLight(0x98ceff, 0.9);
  fillLight.position.set(2.4, -1.6, 4.4);
  scene.add(fillLight);

  const camera = new THREE.PerspectiveCamera(SNAPSHOT_FOV_DEG, SNAPSHOT_ASPECT, 0.1, 30);
  camera.position.set(0, 0.04, 7.15);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  const maxAniso = qualityProfile.getMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
  const showcaseMaterials = getSharedUnitShowcaseMaterials(maxAniso);

  const geoDisposables: THREE.BufferGeometry[] = [];
  const cardGeoByClass = buildVoxelCardGeometryByClass(CARD_WORLD_HEIGHT, geoDisposables, {
    depthScale: CARD_DEPTH_SCALE,
  });
  const defaultGeo = cardGeoByClass['makers:0'];

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = CARD_FACE_CANVAS_W;
  faceCanvas.height = CARD_FACE_CANVAS_H;

  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = Math.max(1, maxAniso);

  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Tilt card cleanly in 3/4 angle so beveled voxel slab thickness & brass corners clearly pop in 3D
  const cardRoot = new THREE.Group();
  cardRoot.rotation.set(-0.075, -0.21, 0.015, 'YXZ');
  scene.add(cardRoot);

  const pbrMesh = new THREE.Mesh(defaultGeo.pbr ?? EMPTY_GEO, showcaseMaterials[0]);
  const emissiveMesh = new THREE.Mesh(defaultGeo.emissive ?? EMPTY_GEO, showcaseMaterials[1]);
  const faceMesh = new THREE.Mesh(defaultGeo.faceGeo, faceMat);
  faceMesh.position.set(0, 0, defaultGeo.faceZ + 0.004);
  cardRoot.add(pbrMesh, emissiveMesh, faceMesh);

  let disposed = false;

  return {
    renderCardSnapshot: (
      cardId: BattleCardId,
      options: {
        portraitImg?: HTMLImageElement | null;
        highlighted?: boolean;
      } = {}
    ): string | null => {
      if (disposed) return null;
      const highlighted = Boolean(options.highlighted);
      const classKey = getBattleCardClassKey(cardId);
      const geoSet = cardGeoByClass[`${classKey}:${highlighted ? 1 : 0}`];
      pbrMesh.geometry = geoSet.pbr ?? EMPTY_GEO;
      emissiveMesh.geometry = geoSet.emissive ?? EMPTY_GEO;
      faceMesh.geometry = geoSet.faceGeo;
      faceMesh.position.set(0, 0, geoSet.faceZ + 0.004);

      paintVoxelCardFaceCanvas(faceCanvas, cardId, {
        portraitImg: options.portraitImg ?? null,
        highlighted,
        showClassBadge: true,
      });
      faceTex.needsUpdate = true;

      renderer.clear();
      renderer.render(scene, camera);
      return outputCanvas.toDataURL('image/png');
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const g of geoDisposables) {
        g.dispose();
      }
      faceTex.dispose();
      faceMat.dispose();
      disposeEnv();
      renderer.dispose();
    },
  };
}
