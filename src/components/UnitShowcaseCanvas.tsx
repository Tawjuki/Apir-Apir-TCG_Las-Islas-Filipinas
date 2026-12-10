import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  SYSTEMA_TRIM_HEX,
  UNIT_CLASSES,
  createUnitModel,
  getSharedSystemaUnitShowcaseMaterials,
  getSharedUnitShowcaseMaterials,
  getUnitDefinition,
} from '../game/units';
import type { UnitAnimationState, UnitFaction, UnitId, UnitVisual } from '../game/units';
import {
  createMythicHero,
  getMythicHeroDefinition,
  getSharedMythicShowcaseMaterials,
  type MythicHeroId,
  type MythicHeroVisual,
} from '../game/mythicHeroes';
import { driveMythicHeroAnimation } from '../game/mythics/shared';
import {
  BUILDING_DEFINITIONS,
  createVoxelBuilding,
  type BuildingId,
  type VoxelBuildingVisual,
} from '../game/voxelBuildings';
import {
  createPlayerHandModel,
  type PlayerHandPoseId,
  type PlayerHandVisual,
} from '../game/voxelPlayerHand';

import {
  createEquipmentModel,
  type EquipmentVisual,
} from '../game/voxelEquipment';
import {
  getEquipmentDefinition,
  type EquipmentCardId,
} from '../game/equipment';
import {
  detectSoftwareGl,
  resolveRenderQualityProfile,
  type RenderQualityProfile,
} from '../game/qualityProfile';
import type { QualityPreset } from '../game/types';

interface UnitShowcaseCanvasProps {
  unitId?: UnitId;
  faction?: UnitFaction;
  mythicId?: MythicHeroId;
  equipmentId?: EquipmentCardId;
  showPlayerHand?: boolean;
  handPose?: PlayerHandPoseId;
  showSampleCard?: boolean;
  animationState: UnitAnimationState;
  animRestartSignal: number;
  buildingAnimate?: boolean;
  autoRotate: boolean;
  reducedMotion: boolean;
  resetViewSignal: number;
  transparentStage?: boolean;
  qualityPreset?: QualityPreset;
}

function getMakerCompanionBuildingId(unitId?: UnitId): BuildingId | null {
  if (!unitId) return null;
  return BUILDING_DEFINITIONS.find((b) => b.makerUnitId === unitId)?.id ?? null;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();
const _frameBounds = new THREE.Box3();

function createRadialFloorAlphaTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const t = Math.max(0, Math.min(1, 1 - Math.max(0, dist - 0.18) / 0.74));
      const alpha = Math.round(t * t * (3 - 2 * t) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = alpha;
      data[idx + 1] = alpha;
      data[idx + 2] = alpha;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

export const UnitShowcaseCanvas: React.FC<UnitShowcaseCanvasProps> = ({
  unitId,
  faction = 'allies',
  mythicId,
  equipmentId,
  showPlayerHand = false,
  handPose = 'idle',
  showSampleCard = false,
  animationState,
  animRestartSignal,
  buildingAnimate = true,
  autoRotate,
  reducedMotion,
  resetViewSignal,
  transparentStage = false,
  qualityPreset = 'high',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const animationStateRef = useRef<UnitAnimationState>(animationState);
  const buildingAnimateRef = useRef(buildingAnimate);
  const handPoseRef = useRef<PlayerHandPoseId>(handPose);
  const showSampleCardRef = useRef(showSampleCard);
  const autoRotateRef = useRef(autoRotate);
  const reducedMotionRef = useRef(reducedMotion);
  animationStateRef.current = animationState;
  buildingAnimateRef.current = buildingAnimate;
  handPoseRef.current = handPose;
  showSampleCardRef.current = showSampleCard;
  autoRotateRef.current = autoRotate;
  reducedMotionRef.current = reducedMotion;

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    isSoftwareGl: boolean;
    qualityProfile: RenderQualityProfile;
    activeKey: string | null;
    activeKind: 'unit' | 'mythic' | 'hand' | 'equipment';
    hasCompanionBuilding: boolean;
    activeRootGroup: THREE.Group | null;
    activeUnit: UnitVisual | MythicHeroVisual | PlayerHandVisual | EquipmentVisual | null;
    activeCompanionBuilding: VoxelBuildingVisual | null;
    plinthGroup: THREE.Group;
    floorMesh: THREE.Mesh;
    keyLight: THREE.DirectionalLight;
    classAccentMat: THREE.MeshStandardMaterial;
    transitionActive: boolean;
    shadersWarmed: boolean;
    desiredCamPos: THREE.Vector3;
    desiredTarget: THREE.Vector3;
    mythicAnimElapsed: number;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const qualityProfile = resolveRenderQualityProfile(qualityPreset, isSoftwareGl);
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(280, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityProfile.antialias,
        alpha: transparentStage,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(qualityProfile.getPixelRatio(window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    if (transparentStage) {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.shadowMap.enabled = qualityProfile.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    if (!transparentStage) {
      scene.background = new THREE.Color(0x0c1017);
      scene.fog = new THREE.FogExp2(0x0c1017, 0.014);
    }

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    camera.position.set(2.4, 3.2, 6.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = qualityProfile.enableDamping;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 2.4;
    controls.maxDistance = 22;
    controls.target.set(0, 1.7, 0);
    controls.update();

    // 4-Point Studio Lighting Rig (hemi + warm key + cool rim + subtle warm bounce fill)
    const hemiLight = new THREE.HemisphereLight(0x9abbf2, 0x151922, 0.76);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.98);
    keyLight.position.set(5.5, 10.5, 6.5);
    keyLight.castShadow = qualityProfile.shadowsEnabled;
    if (qualityProfile.shadowsEnabled && qualityProfile.shadowMapSize > 0) {
      keyLight.shadow.mapSize.width = qualityProfile.shadowMapSize;
      keyLight.shadow.mapSize.height = qualityProfile.shadowMapSize;
    }
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7db8ff, 1.12);
    rimLight.position.set(-5.5, 6.0, -6.5);
    scene.add(rimLight);

    const bounceFillLight = new THREE.DirectionalLight(0xffdfb8, 0.38);
    bounceFillLight.position.set(-4.0, 1.6, 5.5);
    scene.add(bounceFillLight);

    // Multi-part circular basalt display plinth (top flush at y = 0)
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const plinthGroup = new THREE.Group();
    const stoneDarkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x11161f,
        roughness: 0.86,
        metalness: 0.08,
        envMapIntensity: 0.25,
      })
    );
    const stoneTopMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x171e2a,
        roughness: 0.82,
        metalness: 0.08,
        envMapIntensity: 0.3,
      })
    );
    const trimRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4943a,
        roughness: 0.28,
        metalness: 0.78,
      })
    );
    const classAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4943a,
        emissive: 0xd4943a,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.45,
      })
    );

    const topDiscGeo = track(new THREE.CylinderGeometry(1.88, 2.0, 0.16, 48));
    const topDisc = new THREE.Mesh(topDiscGeo, stoneTopMat);
    topDisc.position.y = -0.08;
    topDisc.receiveShadow = qualityProfile.shadowsEnabled;
    plinthGroup.add(topDisc);

    const accentBandGeo = track(new THREE.CylinderGeometry(1.96, 2.02, 0.048, 48));
    const accentBand = new THREE.Mesh(accentBandGeo, classAccentMat);
    accentBand.position.y = -0.056;
    plinthGroup.add(accentBand);

    const rimBandGeo = track(new THREE.CylinderGeometry(2.04, 2.12, 0.08, 48));
    const rimBand = new THREE.Mesh(rimBandGeo, trimRingMat);
    rimBand.position.y = -0.14;
    plinthGroup.add(rimBand);

    const baseTierGeo = track(new THREE.CylinderGeometry(2.3, 2.52, 0.24, 48));
    const baseTier = new THREE.Mesh(baseTierGeo, stoneDarkMat);
    baseTier.position.y = -0.3;
    baseTier.receiveShadow = qualityProfile.shadowsEnabled;
    plinthGroup.add(baseTier);

    const floorAlphaTex = track(createRadialFloorAlphaTexture());
    const floorGeo = track(new THREE.CircleGeometry(14, 48));
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = track(
      transparentStage
        ? new THREE.ShadowMaterial({
            opacity: 0.24,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x0c1017,
            alphaMap: floorAlphaTex,
            transparent: true,
            depthWrite: false,
            roughness: 0.96,
            metalness: 0.02,
            envMapIntensity: 0.12,
          })
    );
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.42;
    floorMesh.receiveShadow = qualityProfile.shadowsEnabled;
    scene.add(floorMesh);

    scene.add(plinthGroup);

    const state = {
      scene,
      camera,
      controls,
      renderer,
      isSoftwareGl,
      qualityProfile,
      activeKey: null as string | null,
      activeKind: 'unit' as 'unit' | 'mythic' | 'hand' | 'equipment',
      hasCompanionBuilding: false,
      activeRootGroup: null as THREE.Group | null,
      activeUnit: null as UnitVisual | MythicHeroVisual | PlayerHandVisual | EquipmentVisual | null,
      activeCompanionBuilding: null as VoxelBuildingVisual | null,
      plinthGroup,
      floorMesh,
      keyLight,
      classAccentMat,
      transitionActive: false,
      shadersWarmed: false,
      desiredCamPos: new THREE.Vector3(2.4, 3.2, 6.8),
      desiredTarget: new THREE.Vector3(0, 1.7, 0),
      mythicAnimElapsed: 0,
    };
    sceneRef.current = state;

    const cancelTransition = () => {
      state.transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(220, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let buildingAnimTime = 0;
    let prevBuildingKey: string | null = null;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const maxDt = isSoftwareGl ? 0.12 : 0.05;
      const rawDt = Math.min(maxDt, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const dt = reducedMotionRef.current ? 0 : rawDt;
      elapsed += dt;

      if (state.transitionActive) {
        if (isSoftwareGl || reducedMotionRef.current) {
          camera.position.copy(state.desiredCamPos);
          controls.target.copy(state.desiredTarget);
          state.transitionActive = false;
        } else {
          const factor = 1 - Math.exp(-7.5 * rawDt);
          camera.position.lerp(state.desiredCamPos, factor);
          controls.target.lerp(state.desiredTarget, factor);
          _deltaVec.subVectors(camera.position, state.desiredCamPos);
          if (_deltaVec.lengthSq() < 0.002) {
            camera.position.copy(state.desiredCamPos);
            controls.target.copy(state.desiredTarget);
            state.transitionActive = false;
          }
        }
      }

      controls.autoRotate =
        autoRotateRef.current && !reducedMotionRef.current && !isSoftwareGl;
      controls.autoRotateSpeed = 1.6;
      controls.update();

      if (state.activeUnit) {
        if (autoRotateRef.current && !reducedMotionRef.current && isSoftwareGl) {
          const rotTarget = state.activeRootGroup ?? state.activeUnit.group;
          rotTarget.rotation.y += rawDt * 0.55;
        }
        if (state.activeKind === 'hand') {
          (state.activeUnit as PlayerHandVisual).update(
            dt,
            elapsed,
            reducedMotionRef.current ? 'idle' : handPoseRef.current
          );
        } else if (state.activeKind === 'equipment') {
          (state.activeUnit as EquipmentVisual).update(dt, elapsed);
        } else if (state.activeKind === 'mythic') {
          const targetAnim = reducedMotionRef.current ? 'idle' : animationStateRef.current;
          state.mythicAnimElapsed += dt;
          const mythic = state.activeUnit as MythicHeroVisual;
          driveMythicHeroAnimation(mythic, targetAnim, state.mythicAnimElapsed);
          mythic.update(dt, elapsed);
        } else {
          (state.activeUnit as UnitVisual).update(
            dt,
            elapsed,
            reducedMotionRef.current ? 'idle' : animationStateRef.current
          );
          if (state.activeCompanionBuilding) {
            if (prevBuildingKey !== state.activeKey) {
              prevBuildingKey = state.activeKey;
              buildingAnimTime = 0;
            }
            const shouldAnimateBuilding =
              buildingAnimateRef.current && !reducedMotionRef.current;
            if (shouldAnimateBuilding) {
              buildingAnimTime += rawDt;
            }
            state.activeCompanionBuilding.update(buildingAnimTime, shouldAnimateBuilding);
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (state.activeRootGroup) {
        scene.remove(state.activeRootGroup);
        state.activeRootGroup = null;
      }
      if (state.activeUnit) {
        scene.remove(state.activeUnit.group);
        state.activeUnit.dispose();
        state.activeUnit = null;
      }
      if (state.activeCompanionBuilding) {
        scene.remove(state.activeCompanionBuilding.group);
        state.activeCompanionBuilding.dispose();
        state.activeCompanionBuilding = null;
      }

      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [transparentStage, qualityPreset]);

  // Swap active 3D unit (+ signature building for Makers), mythic, or player hand model without recreating the WebGL context
  useEffect(() => {
    const state = sceneRef.current;
    if (!state) return;

    const targetKind: 'unit' | 'mythic' | 'hand' | 'equipment' = showPlayerHand
      ? 'hand'
      : equipmentId
        ? 'equipment'
        : mythicId
          ? 'mythic'
          : 'unit';
    const targetKey = showPlayerHand
      ? `hand:commander:${state.qualityProfile.tier}`
      : equipmentId
        ? `equipment:${equipmentId}:${state.qualityProfile.equipmentQuality}`
        : mythicId
          ? `mythic:${mythicId}:${state.qualityProfile.tier}`
          : unitId
            ? `unit:${unitId}:${faction}:${state.qualityProfile.tier}`
            : null;
    if (!targetKey) return;

    const maxAniso = state.qualityProfile.getMaxAnisotropy(
      state.renderer.capabilities.getMaxAnisotropy()
    );
    const castShadow = state.qualityProfile.shadowsEnabled;

    const isSameModel = state.activeKey === targetKey;
    if (!isSameModel) {
      if (state.activeRootGroup) {
        state.scene.remove(state.activeRootGroup);
        state.activeRootGroup = null;
      }
      if (state.activeUnit) {
        state.scene.remove(state.activeUnit.group);
        state.activeUnit.dispose();
        state.activeUnit = null;
      }
      if (state.activeCompanionBuilding) {
        state.scene.remove(state.activeCompanionBuilding.group);
        state.activeCompanionBuilding.dispose();
        state.activeCompanionBuilding = null;
      }

      state.activeKey = targetKey;
      state.activeKind = targetKind;
      state.hasCompanionBuilding = false;

      if (showPlayerHand) {
        state.classAccentMat.color.setHex(0xd4943a);
        state.classAccentMat.emissive.setHex(0xd4943a);
        state.plinthGroup.visible = true;
        state.plinthGroup.scale.setScalar(1.04);
        state.floorMesh.position.y = -0.42;
        state.floorMesh.scale.setScalar(1);
        state.controls.minDistance = 2.0;
        state.controls.maxDistance = 16;
        state.keyLight.shadow.camera.left = -6;
        state.keyLight.shadow.camera.right = 6;
        state.keyLight.shadow.camera.top = 8;
        state.keyLight.shadow.camera.bottom = -3;
        state.keyLight.shadow.camera.updateProjectionMatrix();

        const initHandPose = reducedMotionRef.current ? 'idle' : handPoseRef.current;
        const visual = createPlayerHandModel({
          castShadow,
          maxAnisotropy: maxAniso,
          initialPose: initHandPose,
          showSampleCard: showSampleCardRef.current,
        });
        visual.group.rotation.y = initHandPose === 'pinch_card' ? 1.9 : 0.85;
        state.scene.add(visual.group);
        state.activeUnit = visual;
      } else if (equipmentId) {
        const def = getEquipmentDefinition(equipmentId);
        state.classAccentMat.color.setHex(def.accentColorHex);
        state.classAccentMat.emissive.setHex(def.accentColorHex);
        state.plinthGroup.visible = true;
        state.plinthGroup.scale.setScalar(0.95);
        state.floorMesh.position.y = -0.42;
        state.floorMesh.scale.setScalar(1);
        state.controls.minDistance = 2.0;
        state.controls.maxDistance = 14;
        state.keyLight.shadow.camera.left = -6;
        state.keyLight.shadow.camera.right = 6;
        state.keyLight.shadow.camera.top = 8;
        state.keyLight.shadow.camera.bottom = -3;
        state.keyLight.shadow.camera.updateProjectionMatrix();

        const visual = createEquipmentModel(equipmentId, {
          castShadow,
          maxAnisotropy: maxAniso,
          qualityTier: state.qualityProfile.equipmentQuality,
        });
        visual.group.rotation.y = 0.42;
        state.scene.add(visual.group);
        state.activeUnit = visual;
      } else if (mythicId) {
        const def = getMythicHeroDefinition(mythicId);
        state.classAccentMat.color.setHex(def.accentHex);
        state.classAccentMat.emissive.setHex(def.accentHex);
        state.plinthGroup.visible = false;
        state.floorMesh.position.y = -0.005;
        state.floorMesh.scale.setScalar(2.2);
        state.controls.minDistance = 10.5;
        state.controls.maxDistance = 56;
        state.keyLight.shadow.camera.left = -14;
        state.keyLight.shadow.camera.right = 14;
        state.keyLight.shadow.camera.top = 18;
        state.keyLight.shadow.camera.bottom = -8;
        state.keyLight.shadow.camera.updateProjectionMatrix();

        const visual = createMythicHero(
          mythicId,
          { x: 0, y: 0, z: 0 },
          castShadow,
          maxAniso
        );
        visual.group.rotation.y = 0.36;
        state.scene.add(visual.group);
        state.activeUnit = visual;
      } else if (unitId) {
        const def = getUnitDefinition(unitId);
        const accentColor =
          faction === 'systema' ? SYSTEMA_TRIM_HEX : UNIT_CLASSES[def.unitClass].trimColorHex;
        state.classAccentMat.color.setHex(accentColor);
        state.classAccentMat.emissive.setHex(accentColor);

        const companionBuildingId =
          def.unitClass === 'makers' ? getMakerCompanionBuildingId(unitId) : null;

        if (companionBuildingId) {
          state.hasCompanionBuilding = true;
          state.plinthGroup.visible = false;
          state.floorMesh.position.y = -0.005;
          state.floorMesh.scale.setScalar(2.45);
          state.controls.minDistance = 6.5;
          state.controls.maxDistance = 38;
          state.keyLight.shadow.camera.left = -12;
          state.keyLight.shadow.camera.right = 12;
          state.keyLight.shadow.camera.top = 16;
          state.keyLight.shadow.camera.bottom = -8;
          state.keyLight.shadow.camera.updateProjectionMatrix();

          const rootGroup = new THREE.Group();
          const unitVisual = createUnitModel(unitId, {
            position: { x: 2.35, y: 0, z: 2.25 },
            heading: 0.28,
            castShadow,
            maxAnisotropy: maxAniso,
            faction,
          });
          unitVisual.setAnimationState(
            reducedMotionRef.current ? 'idle' : animationStateRef.current,
            true
          );

          const buildingVisual = createVoxelBuilding(companionBuildingId, {
            position: { x: -1.65, y: 0, z: -2.05 },
            castShadow,
            maxAnisotropy: maxAniso,
          });
          buildingVisual.group.scale.setScalar(0.56);
          buildingVisual.group.rotation.y = -Math.PI * 0.28;

          rootGroup.add(buildingVisual.group);
          rootGroup.add(unitVisual.group);
          state.scene.add(rootGroup);
          state.activeRootGroup = rootGroup;
          state.activeUnit = unitVisual;
          state.activeCompanionBuilding = buildingVisual;
        } else {
          state.plinthGroup.visible = true;
          state.plinthGroup.scale.setScalar(1);
          state.floorMesh.position.y = -0.42;
          state.floorMesh.scale.setScalar(1);
          state.controls.minDistance = 2.4;
          state.controls.maxDistance = 22;
          state.keyLight.shadow.camera.left = -8;
          state.keyLight.shadow.camera.right = 8;
          state.keyLight.shadow.camera.top = 11;
          state.keyLight.shadow.camera.bottom = -4;
          state.keyLight.shadow.camera.updateProjectionMatrix();

          const visual = createUnitModel(unitId, {
            position: { x: 0, y: 0, z: 0 },
            heading: 0.36,
            castShadow,
            maxAnisotropy: maxAniso,
            faction,
          });
          visual.setAnimationState(
            reducedMotionRef.current ? 'idle' : animationStateRef.current,
            true
          );
          state.scene.add(visual.group);
          state.activeUnit = visual;
        }
      }

      if (!state.shadersWarmed && state.qualityProfile.enableShaderPrewarm) {
        state.shadersWarmed = true;
        const [pbrMat, emissiveMat] = getSharedUnitShowcaseMaterials(maxAniso);
        const [sysPbrMat, sysEmissiveMat] = getSharedSystemaUnitShowcaseMaterials(maxAniso);
        const [mythicPbrMat] = getSharedMythicShowcaseMaterials(maxAniso);
        const warmGeo = new THREE.BufferGeometry();
        warmGeo.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0]), 3)
        );
        warmGeo.setAttribute(
          'normal',
          new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)
        );
        warmGeo.setAttribute(
          'color',
          new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1]), 3)
        );
        warmGeo.setAttribute(
          'uv',
          new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2)
        );
        warmGeo.setAttribute(
          'aFinish',
          new THREE.BufferAttribute(
            new Float32Array([0.03, 1, 1, 0.03, 1, 1, 0.03, 1, 1]),
            3
          )
        );
        warmGeo.setIndex([0, 1, 2]);
        const warmPbr = new THREE.Mesh(warmGeo, pbrMat);
        const warmEmissive = new THREE.Mesh(warmGeo, emissiveMat);
        const warmSysPbr = new THREE.Mesh(warmGeo, sysPbrMat);
        const warmSysEmissive = new THREE.Mesh(warmGeo, sysEmissiveMat);
        const warmMythic = new THREE.Mesh(warmGeo, mythicPbrMat);
        warmPbr.frustumCulled = false;
        warmEmissive.frustumCulled = false;
        warmSysPbr.frustumCulled = false;
        warmSysEmissive.frustumCulled = false;
        warmMythic.frustumCulled = false;
        state.scene.add(warmPbr, warmEmissive, warmSysPbr, warmSysEmissive, warmMythic);
        state.renderer.compile(state.scene, state.camera);
        state.scene.remove(warmPbr, warmEmissive, warmSysPbr, warmSysEmissive, warmMythic);
        warmGeo.dispose();
      }
    }

    const active = state.activeUnit;
    if (!active) return;

    const frameTarget = state.activeRootGroup ?? active.group;
    frameTarget.updateMatrixWorld(true);
    _frameBounds.makeEmpty();
    const companionHitMesh = state.activeCompanionBuilding?.hitMesh;
    frameTarget.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        obj !== active.hitMesh &&
        obj !== companionHitMesh &&
        obj.visible &&
        obj.geometry.type !== 'CircleGeometry'
      ) {
        _frameBounds.expandByObject(obj);
      }
    });
    const minY = Number.isFinite(_frameBounds.min.y) ? _frameBounds.min.y : 0;
    const maxY = Number.isFinite(_frameBounds.max.y) ? _frameBounds.max.y : active.heightWorldUnits;
    const spanY = Math.max(active.heightWorldUnits, maxY - minY);
    const maxHoriz = Number.isFinite(_frameBounds.max.x)
      ? Math.max(_frameBounds.max.x - _frameBounds.min.x, _frameBounds.max.z - _frameBounds.min.z)
      : 10;

    let targetY = (minY + maxY) * 0.48;
    let dist = Math.max(5.2, Math.max(spanY, maxY * 0.96) * (targetKind === 'mythic' ? 1.95 : 2.34));
    if (state.hasCompanionBuilding) {
      const centerX = Number.isFinite(_frameBounds.min.x)
        ? (_frameBounds.min.x + _frameBounds.max.x) * 0.5
        : 0;
      const centerZ = Number.isFinite(_frameBounds.min.z)
        ? (_frameBounds.min.z + _frameBounds.max.z) * 0.5
        : 0;
      targetY = (minY + maxY) * 0.36;
      dist = Math.max(13.2, Math.max(spanY * 2.15, maxHoriz * 1.32));
      _targetLook.set(centerX, targetY, centerZ);
      _targetPos.set(centerX + dist * 0.42, targetY + dist * 0.34, centerZ + dist * 0.88);
    } else if (targetKind === 'hand') {
      targetY = (minY + maxY) * 0.56;
      dist = Math.max(4.5, Math.max(spanY, maxHoriz) * 1.84);
      _targetLook.set(-0.08, targetY, -0.18);
      _targetPos.set(dist * 0.44, targetY + dist * 0.24, dist * 0.88);
    } else if (targetKind === 'equipment') {
      targetY = (minY + maxY) * 0.52;
      dist = Math.max(4.4, Math.max(spanY, maxHoriz) * 2.1);
      _targetLook.set(0, targetY, 0);
      _targetPos.set(dist * 0.42, targetY + dist * 0.28, dist * 0.88);
    } else {
      _targetLook.set(0, targetY, 0);
      _targetPos.set(dist * 0.36, targetY + dist * 0.22, dist * 0.92);
    }

    state.desiredTarget.copy(_targetLook);
    state.desiredCamPos.copy(_targetPos);
    if (state.isSoftwareGl || reducedMotionRef.current) {
      state.camera.position.copy(_targetPos);
      state.controls.target.copy(_targetLook);
      state.controls.update();
      state.transitionActive = false;
      state.renderer.render(state.scene, state.camera);
    } else {
      state.transitionActive = true;
    }
  }, [unitId, faction, mythicId, equipmentId, showPlayerHand, resetViewSignal, qualityPreset]);

  // Apply animation state transitions & replays without moving the camera
  useEffect(() => {
    const state = sceneRef.current;
    if (!state || !state.activeUnit) return;
    if (state.activeKind === 'unit') {
      (state.activeUnit as UnitVisual).setAnimationState(
        reducedMotion ? 'idle' : animationState,
        true
      );
    } else if (state.activeKind === 'mythic') {
      state.mythicAnimElapsed = 0;
      const targetAnim = reducedMotion ? 'idle' : animationState;
      const mythic = state.activeUnit as MythicHeroVisual;
      driveMythicHeroAnimation(mythic, targetAnim, 0);
      if (reducedMotion) {
        mythic.update(0, 0);
      }
    } else if (state.activeKind === 'hand') {
      const handVisual = state.activeUnit as PlayerHandVisual;
      const targetPose = reducedMotion ? 'idle' : handPose;
      handVisual.setPose(targetPose, reducedMotion);
      handVisual.group.rotation.y = targetPose === 'pinch_card' ? 1.9 : 0.85;
      handVisual.setSampleCardVisible(showSampleCard);
    }
  }, [
    animationState,
    animRestartSignal,
    handPose,
    showSampleCard,
    reducedMotion,
    unitId,
    faction,
    mythicId,
    equipmentId,
    showPlayerHand,
  ]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0C1017] text-[#C8D0DC] p-6 text-center">
        <p className="font-display text-lg text-[#F5EFE6]">3D Preview Unavailable</p>
        <p className="mt-1 text-sm text-[#8D98A8]">
          WebGL rendering context could not be initialized on this display.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none"
      aria-label="Interactive 3D unit model viewer"
    />
  );
};
