import * as THREE from 'three';
import {
  PREP_WEST_ISLAND_CENTER_X,
  PREP_WEST_ISLAND_LIFT_Y,
  PREP_WEST_ISLAND_SCALE,
} from '../../game/playSceneHelpers';
import { DEPLOYMENT_GROUND_Y } from '../../game/voxelWorld';

export interface PlayIslandMaterialsController {
  swayUniforms: { uTime: { value: number } };
  islandBundleMats: {
    swayMat: THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
    warmEmissiveMat: THREE.MeshStandardMaterial;
    jadeEmissiveMat: THREE.MeshBasicMaterial;
    systemaRedEmissiveMat: THREE.MeshStandardMaterial;
    systemaWhiteEmissiveMat: THREE.MeshStandardMaterial;
  };
  updateEmissives: (elapsed: number) => void;
  dispose: () => void;
}

export interface TeleportBeamAssembly {
  group: THREE.Group;
  setAccentColor: (hex: number) => void;
  updateOut: (rawProgress: number) => void;
  updateIn: (rawProgress: number) => void;
  syncTransform: (centerX: number, scale: number, liftBaseY: number) => void;
  hide: () => void;
  dispose: () => void;
}

export interface SpawnPadVisual {
  padGroup: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
}

export interface SpawnPadPool {
  group: THREE.Group;
  pads: SpawnPadVisual[];
  dispose: () => void;
}

export interface PlacementBeacons {
  laneHoverMesh: THREE.Mesh;
  laneHoverMat: THREE.MeshBasicMaterial;
  arPreviewRingMesh: THREE.Mesh;
  arPreviewRingMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createPlayLightingRig(
  scene: THREE.Scene,
  shadowsEnabled: boolean,
  shadowMapSize: number
): void {
  const hemi = new THREE.HemisphereLight(0xffe7c2, 0x3b2416, 1.05);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffebcc, 2.2);
  sunLight.position.set(-72, 195, 110);
  sunLight.target.position.set(0, -17, 30);
  scene.add(sunLight.target);
  sunLight.castShadow = shadowsEnabled;
  if (shadowsEnabled && shadowMapSize > 0) {
    sunLight.shadow.mapSize.width = shadowMapSize;
    sunLight.shadow.mapSize.height = shadowMapSize;
  }
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 520;
  const d = 215;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xb9d8f5, 0.55);
  rimLight.position.set(115, 75, -95);
  scene.add(rimLight);

  const holoUnderGlow = new THREE.PointLight(0xffdc88, 1.7, 160, 0.55);
  holoUnderGlow.position.set(0, -10.5, 0);
  scene.add(holoUnderGlow);
}

export function createIslandBundleMaterialSet(): PlayIslandMaterialsController {
  const swayUniforms = { uTime: { value: 0 } };
  const swayMat = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.04,
  });
  swayMat.customProgramCacheKey = () => 'island-sway-v1';
  swayMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swayUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
          uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 sInstPos = instanceMatrix[3].xyz;
            float gust = sin(uTime * 1.5 + sInstPos.x * 0.085 + sInstPos.z * 0.07) * 0.15;
            float crossZ = cos(uTime * 1.2 + sInstPos.z * 0.11) * 0.10;
            transformed.x += gust / max(length(instanceMatrix[0].xyz), 0.001);
            transformed.z += crossZ / max(length(instanceMatrix[2].xyz), 0.001);
          #endif`
      );
  };

  const accentMat = new THREE.MeshStandardMaterial({
    roughness: 0.3,
    metalness: 0.68,
  });
  const warmEmissiveMat = new THREE.MeshStandardMaterial({
    roughness: 0.25,
    metalness: 0.1,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 1.5,
  });
  const jadeEmissiveMat = new THREE.MeshBasicMaterial({
    toneMapped: false,
  });
  const systemaRedEmissiveMat = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.14,
    emissive: new THREE.Color(0xff1e38),
    emissiveIntensity: 1.85,
  });
  const systemaWhiteEmissiveMat = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.4,
  });

  const islandBundleMats = {
    swayMat,
    accentMat,
    warmEmissiveMat,
    jadeEmissiveMat,
    systemaRedEmissiveMat,
    systemaWhiteEmissiveMat,
  };

  return {
    swayUniforms,
    islandBundleMats,
    updateEmissives: (elapsed: number) => {
      swayUniforms.uTime.value = elapsed;
      warmEmissiveMat.emissiveIntensity = 1.38 + Math.sin(elapsed * 6.8) * 0.22;
      jadeEmissiveMat.color.setScalar(0.96 + 0.16 * Math.sin(elapsed * 4.5));
      systemaRedEmissiveMat.emissiveIntensity = 1.55 + 0.45 * Math.sin(elapsed * 5.2);
      systemaWhiteEmissiveMat.emissiveIntensity = 1.25 + 0.3 * Math.cos(elapsed * 4.4);
    },
    dispose: () => {
      swayMat.dispose();
      accentMat.dispose();
      warmEmissiveMat.dispose();
      jadeEmissiveMat.dispose();
      systemaRedEmissiveMat.dispose();
      systemaWhiteEmissiveMat.dispose();
    },
  };
}

export function createTeleportBeamAssembly(boardPivot: THREE.Group): TeleportBeamAssembly {
  const teleportFxGroup = new THREE.Group();
  teleportFxGroup.position.set(
    PREP_WEST_ISLAND_CENTER_X,
    DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y,
    0
  );
  teleportFxGroup.scale.setScalar(PREP_WEST_ISLAND_SCALE);
  teleportFxGroup.visible = false;
  boardPivot.add(teleportFxGroup);

  const teleportOuterGeo = new THREE.CylinderGeometry(39.5, 39.5, 44, 32, 1, true);
  const teleportOuterMat = new THREE.MeshBasicMaterial({
    color: 0x6dd0ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const teleportOuterMesh = new THREE.Mesh(teleportOuterGeo, teleportOuterMat);
  teleportOuterMesh.position.y = 14;
  teleportOuterMesh.renderOrder = 7;
  teleportFxGroup.add(teleportOuterMesh);

  const teleportCoreGeo = new THREE.CylinderGeometry(14, 7, 58, 20, 1, true);
  const teleportCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf4fcff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const teleportCoreMesh = new THREE.Mesh(teleportCoreGeo, teleportCoreMat);
  teleportCoreMesh.position.y = 20;
  teleportCoreMesh.renderOrder = 7;
  teleportFxGroup.add(teleportCoreMesh);

  const teleportRingGeo = new THREE.RingGeometry(34, 41.5, 40);
  teleportRingGeo.rotateX(-Math.PI / 2);
  const teleportRingMat = new THREE.MeshBasicMaterial({
    color: 0xf0c86e,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const teleportRingMesh = new THREE.Mesh(teleportRingGeo, teleportRingMat);
  teleportRingMesh.renderOrder = 7;
  teleportFxGroup.add(teleportRingMesh);

  return {
    group: teleportFxGroup,
    setAccentColor: (hex: number) => {
      teleportOuterMat.color.setHex(Number.isFinite(hex) ? hex : 0x6dd0ff);
    },
    updateOut: (rawP: number) => {
      const easeOut = rawP * rawP;
      teleportFxGroup.visible = true;
      teleportOuterMat.opacity = Math.sin(rawP * Math.PI * 0.5) * 0.28;
      teleportOuterMesh.scale.set(
        0.25 + 0.75 * (1 - easeOut * 0.65),
        1,
        0.25 + 0.75 * (1 - easeOut * 0.65)
      );
      teleportCoreMat.opacity = rawP * 0.72;
      teleportCoreMesh.scale.set(0.5 + rawP * 0.8, 1, 0.5 + rawP * 0.8);
      teleportRingMat.opacity = (1 - rawP * 0.25) * 0.68;
      teleportRingMesh.position.y = -2 + rawP * 14;
      teleportRingMesh.scale.setScalar(1 - rawP * 0.65);
    },
    updateIn: (rawP: number) => {
      const easeIn = 1 - Math.pow(1 - rawP, 3);
      teleportFxGroup.visible = true;
      teleportOuterMat.opacity = (1 - rawP) * 0.28;
      teleportOuterMesh.scale.set(0.45 + easeIn * 0.6, 1, 0.45 + easeIn * 0.6);
      teleportCoreMat.opacity = Math.pow(1 - rawP, 1.5) * 0.72;
      teleportCoreMesh.scale.set(1.2 - rawP * 0.6, 1, 1.2 - rawP * 0.6);
      teleportRingMat.opacity = (1 - rawP) * 0.7;
      teleportRingMesh.position.y = 10 - easeIn * 12;
      teleportRingMesh.scale.setScalar(0.35 + easeIn * 0.72);
    },
    syncTransform: (centerX: number, scale: number, liftBaseY: number) => {
      teleportFxGroup.position.set(centerX, DEPLOYMENT_GROUND_Y + liftBaseY, 0);
      teleportFxGroup.scale.setScalar(scale);
    },
    hide: () => {
      teleportFxGroup.visible = false;
    },
    dispose: () => {
      teleportOuterGeo.dispose();
      teleportOuterMat.dispose();
      teleportCoreGeo.dispose();
      teleportCoreMat.dispose();
      teleportRingGeo.dispose();
      teleportRingMat.dispose();
    },
  };
}

export function createSpawnPadPool(parent: THREE.Group, maxPads: number): SpawnPadPool {
  const spawnPadGroup = new THREE.Group();
  const spawnPadRingGeo = new THREE.RingGeometry(1.7, 2.35, 24);
  spawnPadRingGeo.rotateX(-Math.PI / 2);
  const spawnPadCoreGeo = new THREE.CircleGeometry(1.35, 20);
  spawnPadCoreGeo.rotateX(-Math.PI / 2);

  const pads: SpawnPadVisual[] = [];
  for (let idx = 0; idx < maxPads; idx++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf0c86e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x6dd0ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const padGroup = new THREE.Group();
    padGroup.visible = false;
    const ringMesh = new THREE.Mesh(spawnPadRingGeo, ringMat);
    ringMesh.position.y = 0.01;
    ringMesh.renderOrder = 3;
    const coreMesh = new THREE.Mesh(spawnPadCoreGeo, coreMat);
    coreMesh.renderOrder = 2;
    padGroup.add(coreMesh, ringMesh);
    spawnPadGroup.add(padGroup);
    pads.push({ padGroup, ringMat, coreMat, ringMesh, coreMesh });
  }
  parent.add(spawnPadGroup);

  return {
    group: spawnPadGroup,
    pads,
    dispose: () => {
      spawnPadRingGeo.dispose();
      spawnPadCoreGeo.dispose();
      for (const pad of pads) {
        pad.ringMat.dispose();
        pad.coreMat.dispose();
      }
    },
  };
}

export function createPlacementBeacons(parent: THREE.Group): PlacementBeacons {
  const laneHoverGeo = new THREE.PlaneGeometry(9.8, 9.8);
  laneHoverGeo.rotateX(-Math.PI / 2);
  const laneHoverMat = new THREE.MeshBasicMaterial({
    color: 0xf0c86e,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const laneHoverMesh = new THREE.Mesh(laneHoverGeo, laneHoverMat);
  laneHoverMesh.visible = false;
  laneHoverMesh.renderOrder = 3;
  parent.add(laneHoverMesh);

  const arPreviewRingGeo = new THREE.RingGeometry(1.9, 2.75, 28);
  arPreviewRingGeo.rotateX(-Math.PI / 2);
  const arPreviewRingMat = new THREE.MeshBasicMaterial({
    color: 0x4de0dc,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const arPreviewRingMesh = new THREE.Mesh(arPreviewRingGeo, arPreviewRingMat);
  arPreviewRingMesh.visible = false;
  arPreviewRingMesh.renderOrder = 4;
  parent.add(arPreviewRingMesh);

  return {
    laneHoverMesh,
    laneHoverMat,
    arPreviewRingMesh,
    arPreviewRingMat,
    dispose: () => {
      laneHoverGeo.dispose();
      laneHoverMat.dispose();
      arPreviewRingGeo.dispose();
      arPreviewRingMat.dispose();
    },
  };
}
