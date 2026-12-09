import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isEquipmentCardId, type BattleCardId, type EquipmentCardId } from './equipment';
import {
  createMythicUnitVisualAdapter,
  isMythicHeroId,
  type PlayableUnitId,
} from './mythicHeroes';
import {
  createUnitModel,
  getSharedUnitShowcaseMaterials,
  type UnitVisual,
} from './units';
import { createEquipmentModel, type EquipmentVisual } from './voxelEquipment';

const PORTRAIT_FOV_DEG = 24;
const PORTRAIT_TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(PORTRAIT_FOV_DEG * 0.5));
const PORTRAIT_ASPECT = 100 / 142;
const PORTRAIT_WIDTH_PX = 216;
const PORTRAIT_HEIGHT_PX = 306;

const _portraitBox = new THREE.Box3();
const _meshBox = new THREE.Box3();

function detectSoftwareGl(): boolean {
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

interface PortraitFraming {
  targetX: number;
  targetY: number;
  targetZ: number;
  camY: number;
  camDist: number;
}

function prepareEquipmentPortrait(visual: EquipmentVisual): PortraitFraming {
  visual.update(0, 0);
  visual.group.updateMatrixWorld(true);
  _portraitBox.makeEmpty();

  visual.group.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.visible) return;
    if (child === visual.hitMesh) return;
    const geo = child.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    _meshBox.copy(geo.boundingBox).applyMatrix4(child.matrixWorld);
    _portraitBox.union(_meshBox);
  });

  if (_portraitBox.isEmpty()) {
    const fallbackH = Math.max(0.8, visual.heightWorldUnits);
    const camDist = (fallbackH * 0.9) / PORTRAIT_TAN_HALF_FOV;
    return {
      targetX: 0,
      targetY: fallbackH * 0.45,
      targetZ: 0,
      camY: fallbackH * 0.72,
      camDist,
    };
  }

  const rawH = Math.max(0.5, _portraitBox.max.y - _portraitBox.min.y);
  const rawW = Math.max(0.5, _portraitBox.max.x - _portraitBox.min.x);
  const rawD = Math.max(0.4, _portraitBox.max.z - _portraitBox.min.z);
  const centerY = (_portraitBox.min.y + _portraitBox.max.y) * 0.5;
  const centerX = (_portraitBox.min.x + _portraitBox.max.x) * 0.5;
  const centerZ = (_portraitBox.min.z + _portraitBox.max.z) * 0.5;

  const desiredVisibleH = Math.max(rawH * 1.48, (rawW * 1.38) / PORTRAIT_ASPECT);
  const camDist = (desiredVisibleH * 0.5) / PORTRAIT_TAN_HALF_FOV + rawD * 0.45;
  return {
    targetX: centerX,
    targetY: centerY - desiredVisibleH * 0.08,
    targetZ: centerZ,
    camY: centerY + desiredVisibleH * 0.24,
    camDist,
  };
}

function prepareHalfBodyPortrait(visual: UnitVisual): PortraitFraming {
  visual.setForceEyesClosed(false);
  visual.setAnimationState('idle', true);
  visual.update(0, 0, 'idle');

  visual.group.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      child.geometry instanceof THREE.PlaneGeometry &&
      child.renderOrder === 2
    ) {
      child.visible = false;
    }
  });

  visual.group.updateMatrixWorld(true);
  _portraitBox.makeEmpty();

  visual.group.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.visible) return;
    if (child === visual.hitMesh) return;
    const mat = Array.isArray(child.material) ? child.material[0] : child.material;
    if (!mat || !mat.visible) return;
    if (mat.transparent && mat.opacity === 0) return;

    const geo = child.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;

    _meshBox.copy(geo.boundingBox).applyMatrix4(child.matrixWorld);
    _portraitBox.union(_meshBox);
  });

  if (_portraitBox.isEmpty()) {
    const fallbackH = Math.max(1.2, visual.heightWorldUnits);
    const halfBodyH = fallbackH * 0.48;
    const desiredVisibleH = halfBodyH / 0.62;
    const camDist = (desiredVisibleH * 0.5) / PORTRAIT_TAN_HALF_FOV;
    const targetY = fallbackH - 0.37 * desiredVisibleH;
    return {
      targetX: 0,
      targetY,
      targetZ: 0,
      camY: targetY + desiredVisibleH * 0.02,
      camDist,
    };
  }

  const rawH = Math.max(0.5, _portraitBox.max.y - _portraitBox.min.y);
  const rawW = Math.max(0.5, _portraitBox.max.x - _portraitBox.min.x);
  const rawD = Math.max(0.4, _portraitBox.max.z - _portraitBox.min.z);

  const cropFrac = rawH > 1.55 ? 0.48 : 0.58;
  const halfBodyH = rawH * cropFrac;

  const widthSafeH = Math.min(rawW, halfBodyH * 1.15) / (0.88 * PORTRAIT_ASPECT);
  const desiredVisibleH = Math.max(halfBodyH / 0.62, widthSafeH);

  const targetX = (_portraitBox.min.x + _portraitBox.max.x) * 0.5 * 0.32;
  const targetZ = (_portraitBox.min.z + _portraitBox.max.z) * 0.5;
  const targetY = _portraitBox.max.y - 0.37 * desiredVisibleH;
  const camDist = (desiredVisibleH * 0.5) / PORTRAIT_TAN_HALF_FOV + rawD * 0.14;

  return {
    targetX,
    targetY,
    targetZ,
    camY: targetY + desiredVisibleH * 0.02,
    camDist,
  };
}

export interface UnitPortraitStudio {
  renderUnitPortrait: (cardId: BattleCardId) => string | null;
  dispose: () => void;
}

export function createUnitPortraitStudio(): UnitPortraitStudio | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = PORTRAIT_WIDTH_PX;
  canvas.height = PORTRAIT_HEIGHT_PX;

  const isSoftwareGl = detectSoftwareGl();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(1);
  renderer.setSize(PORTRAIT_WIDTH_PX, PORTRAIT_HEIGHT_PX, false);
  renderer.setClearColor(0x000000, 0);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  const envTex = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const scene = new THREE.Scene();
  scene.environment = envTex;

  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x263142, 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffe9c7, 2.2);
  key.position.set(-2.8, 4.6, 5.4);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x98ceff, 0.95);
  fill.position.set(3.4, 2.0, 4.2);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffcf87, 0.92);
  rim.position.set(-2.4, 3.2, -4.5);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(PORTRAIT_FOV_DEG, PORTRAIT_ASPECT, 0.1, 40);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  if (!isSoftwareGl) {
    getSharedUnitShowcaseMaterials(maxAniso);
  }

  return {
    renderUnitPortrait: (cardId: BattleCardId): string | null => {
      if (isEquipmentCardId(cardId)) {
        const visual = createEquipmentModel(cardId as EquipmentCardId, {
          position: { x: 0, y: 0, z: 0 },
          heading: Math.PI / 5,
          castShadow: false,
          maxAnisotropy: maxAniso,
        });
        scene.add(visual.group);

        const framing = prepareEquipmentPortrait(visual);
        camera.position.set(
          framing.targetX + framing.camDist * 0.22,
          framing.camY,
          framing.targetZ + framing.camDist * 0.96
        );
        camera.lookAt(framing.targetX, framing.targetY, framing.targetZ);
        camera.updateProjectionMatrix();

        renderer.clear();
        renderer.render(scene, camera);
        const dataUrl = canvas.toDataURL('image/png');

        scene.remove(visual.group);
        visual.dispose();
        return dataUrl;
      }

      const unitId = cardId as PlayableUnitId;
      const opts = {
        position: { x: 0, y: 0, z: 0 },
        heading: Math.PI / 4,
        castShadow: false,
        maxAnisotropy: maxAniso,
        faction: 'allies' as const,
      };
      const visual = isMythicHeroId(unitId)
        ? createMythicUnitVisualAdapter(unitId, opts)
        : createUnitModel(unitId, opts);
      scene.add(visual.group);

      const framing = prepareHalfBodyPortrait(visual);
      camera.position.set(framing.targetX, framing.camY, framing.targetZ + framing.camDist);
      camera.lookAt(framing.targetX, framing.targetY, framing.targetZ);
      camera.updateProjectionMatrix();

      renderer.clear();
      renderer.render(scene, camera);
      const dataUrl = canvas.toDataURL('image/png');

      scene.remove(visual.group);
      visual.dispose();
      return dataUrl;
    },
    dispose: () => {
      envTarget.dispose();
      renderer.dispose();
    },
  };
}
