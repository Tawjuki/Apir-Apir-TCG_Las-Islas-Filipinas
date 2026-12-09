import * as THREE from 'three';
import type { UnitFaction } from './units';
import { mergeBoxSpecsToGeometry, type ColoredBoxSpec } from './voxelMeshOptimizer';

const BAR_INNER_WIDTH = 3.84;
const BAR_LEFT_X = -BAR_INNER_WIDTH * 0.5; // -1.92
const MIN_VISIBLE_FILL_RATIO = 0.04;

export interface SyncVoxelHealthBarOptions {
  uid: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  faction: UnitFaction;
  hasEquipment: boolean;
  cameraQuat: THREE.Quaternion;
  scale?: number;
}

export interface VoxelHealthBarPool {
  readonly group: THREE.Group;
  beginFrame: () => void;
  syncUnitBar: (opts: SyncVoxelHealthBarOptions) => void;
  endFrame: () => void;
  updateBillboards: (cameraQuat: THREE.Quaternion) => void;
  dispose: () => void;
}

interface PooledHealthBarNode {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  equipPipMesh: THREE.Mesh;
  touched: boolean;
}

function buildVoxelFrameGeometry(): THREE.BufferGeometry {
  const frameDark = 0x0c111a;
  const frameEdge = 0x222c3c;
  const trackBg = 0x18202e;
  const notchDark = 0x090d14;
  const specs: ColoredBoxSpec[] = [
    // Stepped voxel outer backing & top/bottom border rails
    { x: 0, y: 0, z: -0.07, sx: 4.32, sy: 0.78, sz: 0.22, color: frameDark },
    { x: 0, y: 0.36, z: 0.01, sx: 4.04, sy: 0.14, sz: 0.28, color: frameEdge },
    { x: 0, y: -0.36, z: 0.01, sx: 4.04, sy: 0.14, sz: 0.28, color: frameEdge },
    // Stepped left and right voxel endcaps
    { x: -2.14, y: 0, z: 0.02, sx: 0.34, sy: 0.62, sz: 0.34, color: frameEdge },
    { x: -2.30, y: 0, z: 0.0, sx: 0.16, sy: 0.40, sz: 0.24, color: frameDark },
    { x: 2.14, y: 0, z: 0.02, sx: 0.34, sy: 0.62, sz: 0.34, color: frameEdge },
    { x: 2.30, y: 0, z: 0.0, sx: 0.16, sy: 0.40, sz: 0.24, color: frameDark },
    // Recessed dark track cavity behind HP bricks
    { x: 0, y: 0, z: -0.01, sx: BAR_INNER_WIDTH + 0.06, sy: 0.50, sz: 0.18, color: trackBg },
    // 3 quarter-bar voxel divider notches across front face for tactical readability
    { x: -BAR_INNER_WIDTH * 0.25, y: 0, z: 0.14, sx: 0.07, sy: 0.54, sz: 0.06, color: notchDark },
    { x: 0, y: 0, z: 0.14, sx: 0.08, sy: 0.58, sz: 0.07, color: notchDark },
    { x: BAR_INNER_WIDTH * 0.25, y: 0, z: 0.14, sx: 0.07, sy: 0.54, sz: 0.06, color: notchDark },
  ];
  return mergeBoxSpecsToGeometry(specs);
}

function buildEquipmentPipGeometry(): THREE.BufferGeometry {
  const goldOuter = 0xd4a853;
  const goldCore = 0xffe48a;
  const specs: ColoredBoxSpec[] = [
    { x: 0, y: 0, z: 0, sx: 0.48, sy: 0.48, sz: 0.26, color: goldOuter },
    { x: 0, y: 0, z: 0.06, sx: 0.28, sy: 0.28, sz: 0.24, color: goldCore },
  ];
  return mergeBoxSpecsToGeometry(specs);
}

export function createVoxelHealthBarPool(parent: THREE.Object3D, initialCapacity = 24): VoxelHealthBarPool {
  const group = new THREE.Group();
  group.name = 'VoxelHealthBarPool';
  parent.add(group);

  const frameGeo = buildVoxelFrameGeometry();
  const equipPipGeo = buildEquipmentPipGeometry();

  // Left-aligned unit bar geometries (pivot at X = 0 so scale.x shrinks cleanly toward left edge)
  const fillGeo = new THREE.BoxGeometry(1, 0.44, 0.22);
  fillGeo.translate(0.5, 0, 0);

  const shieldGeo = new THREE.BoxGeometry(1, 0.18, 0.28);
  shieldGeo.translate(0.5, 0, 0);

  const frameMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const allyHealthyMat = new THREE.MeshBasicMaterial({ color: 0x49df98, toneMapped: false });
  const allyWarnMat = new THREE.MeshBasicMaterial({ color: 0xf5b843, toneMapped: false });
  const allyCritMat = new THREE.MeshBasicMaterial({ color: 0xff7a45, toneMapped: false });
  const enemyHealthyMat = new THREE.MeshBasicMaterial({ color: 0xff4d5e, toneMapped: false });
  const enemyWarnMat = new THREE.MeshBasicMaterial({ color: 0xff8a47, toneMapped: false });
  const shieldMat = new THREE.MeshBasicMaterial({ color: 0x72e3ff, toneMapped: false });
  const equipPipMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });

  const barsByUid = new Map<string, PooledHealthBarNode>();
  const freeList: PooledHealthBarNode[] = [];
  const allBars: PooledHealthBarNode[] = [];
  const staleUids: string[] = [];

  const createBarNode = (): PooledHealthBarNode => {
    const barGroup = new THREE.Group();
    barGroup.visible = false;

    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.renderOrder = 10;

    const fillMesh = new THREE.Mesh(fillGeo, allyHealthyMat);
    fillMesh.position.set(BAR_LEFT_X, 0, 0.04);
    fillMesh.renderOrder = 11;

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.set(BAR_LEFT_X, 0.30, 0.07);
    shieldMesh.visible = false;
    shieldMesh.renderOrder = 12;

    const equipPipMesh = new THREE.Mesh(equipPipGeo, equipPipMat);
    equipPipMesh.position.set(2.58, 0, 0.04);
    equipPipMesh.rotation.z = Math.PI * 0.25;
    equipPipMesh.visible = false;
    equipPipMesh.renderOrder = 12;

    barGroup.add(frameMesh, fillMesh, shieldMesh, equipPipMesh);
    group.add(barGroup);

    const node: PooledHealthBarNode = {
      group: barGroup,
      fillMesh,
      shieldMesh,
      equipPipMesh,
      touched: false,
    };
    allBars.push(node);
    return node;
  };

  for (let i = 0; i < initialCapacity; i++) {
    freeList.push(createBarNode());
  }

  const beginFrame = () => {
    for (const node of barsByUid.values()) {
      node.touched = false;
    }
  };

  const syncUnitBar = (opts: SyncVoxelHealthBarOptions) => {
    const safeMaxHp = Math.max(1, opts.maxHp);
    const ratio = Math.max(0, Math.min(1, opts.hp / safeMaxHp));
    if (ratio <= 0) return;

    let node = barsByUid.get(opts.uid);
    if (!node) {
      node = freeList.pop() ?? createBarNode();
      barsByUid.set(opts.uid, node);
    }
    node.touched = true;

    node.group.visible = true;
    node.group.position.set(opts.worldX, opts.worldY, opts.worldZ);
    node.group.quaternion.copy(opts.cameraQuat);
    node.group.scale.setScalar(opts.scale ?? 1);

    const visualRatio = Math.max(MIN_VISIBLE_FILL_RATIO, ratio);
    node.fillMesh.scale.set(BAR_INNER_WIDTH * visualRatio, 1, 1);

    if (opts.faction === 'allies') {
      node.fillMesh.material =
        ratio <= 0.2 ? allyCritMat : ratio <= 0.42 ? allyWarnMat : allyHealthyMat;
    } else {
      node.fillMesh.material = ratio <= 0.35 ? enemyWarnMat : enemyHealthyMat;
    }

    if (opts.shieldHp > 0.5) {
      const shieldRatio = Math.max(0.05, Math.min(1, opts.shieldHp / safeMaxHp));
      node.shieldMesh.visible = true;
      node.shieldMesh.scale.set(BAR_INNER_WIDTH * shieldRatio, 1, 1);
    } else {
      node.shieldMesh.visible = false;
    }

    node.equipPipMesh.visible = opts.hasEquipment;
  };

  const endFrame = () => {
    staleUids.length = 0;
    for (const [uid, node] of barsByUid.entries()) {
      if (!node.touched) {
        node.group.visible = false;
        staleUids.push(uid);
      }
    }
    for (let i = 0; i < staleUids.length; i++) {
      const uid = staleUids[i];
      const node = barsByUid.get(uid);
      if (node) {
        barsByUid.delete(uid);
        freeList.push(node);
      }
    }
  };

  const updateBillboards = (cameraQuat: THREE.Quaternion) => {
    for (const node of barsByUid.values()) {
      node.group.quaternion.copy(cameraQuat);
    }
  };

  const dispose = () => {
    group.parent?.remove(group);
    frameGeo.dispose();
    equipPipGeo.dispose();
    fillGeo.dispose();
    shieldGeo.dispose();
    frameMat.dispose();
    allyHealthyMat.dispose();
    allyWarnMat.dispose();
    allyCritMat.dispose();
    enemyHealthyMat.dispose();
    enemyWarnMat.dispose();
    shieldMat.dispose();
    equipPipMat.dispose();
    barsByUid.clear();
    freeList.length = 0;
    allBars.length = 0;
  };

  return {
    group,
    beginFrame,
    syncUnitBar,
    endFrame,
    updateBillboards,
    dispose,
  };
}
