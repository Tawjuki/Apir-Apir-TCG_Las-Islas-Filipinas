import * as THREE from 'three';
import type { BattleLane, LaneBuildingSlot } from './lanes';
import { getAllBuildingSlots } from './lanes';

export interface BuildingSlotFlagsVisual {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface AnimatedFlagEntry {
  slot: LaneBuildingSlot;
  root: THREE.Group;
  clothPivot: THREE.Group;
  phase: number;
}

/**
 * Pure voxel tactical marker flags placed on each lane's dedicated building slot.
 * Only the subtle flag is shown; the building slot footprint itself stays hidden until units build there.
 */
export function createBuildingSlotFlags(
  lanes: readonly BattleLane[],
  castShadow: boolean
): BuildingSlotFlagsVisual {
  const group = new THREE.Group();
  const slots = getAllBuildingSlots(lanes);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared geometries across all lane flags
  const collarGeo = track(new THREE.BoxGeometry(0.46, 0.24, 0.46));
  const poleGeo = track(new THREE.BoxGeometry(0.22, 3.2, 0.22));
  const finialGeo = track(new THREE.BoxGeometry(0.38, 0.42, 0.38));
  const crossbarGeo = track(new THREE.BoxGeometry(1.36, 0.16, 0.16));
  const bannerMainGeo = track(new THREE.BoxGeometry(1.42, 0.92, 0.14));
  const bannerStripeGeo = track(new THREE.BoxGeometry(0.36, 0.96, 0.18));
  const bannerTailGeo = track(new THREE.BoxGeometry(0.54, 0.54, 0.12));
  const shadowGeo = track(new THREE.CircleGeometry(0.62, 16));
  shadowGeo.rotateX(-Math.PI / 2);

  // Distinct material finishes (matte iron/wood/cloth vs reflective brass)
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262c36,
      roughness: 0.85,
      metalness: 0.18,
    })
  );
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3b24,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b856,
      roughness: 0.26,
      metalness: 0.78,
    })
  );
  const bannerClothMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x35aef5,
      roughness: 0.72,
      metalness: 0.04,
      emissive: new THREE.Color(0x165e96),
      emissiveIntensity: 0.22,
    })
  );
  const bannerTailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e83c9,
      roughness: 0.74,
      metalness: 0.04,
    })
  );
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x0b160d,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );

  const entries: AnimatedFlagEntry[] = [];

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const root = new THREE.Group();
    root.position.set(slot.flagPosition.x, slot.flagPosition.y, slot.flagPosition.z);
    root.visible = !slot.buildingVisibleOnMap;

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.03;
    shadow.renderOrder = 2;
    root.add(shadow);

    const collar = new THREE.Mesh(collarGeo, ironMat);
    collar.position.y = 0.12;
    collar.castShadow = castShadow;
    collar.receiveShadow = castShadow;
    root.add(collar);

    const pole = new THREE.Mesh(poleGeo, woodMat);
    pole.position.y = 0.24 + 1.6;
    pole.castShadow = castShadow;
    pole.receiveShadow = castShadow;
    root.add(pole);

    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.y = 3.44 + 0.21;
    finial.castShadow = castShadow;
    root.add(finial);

    const clothPivot = new THREE.Group();
    clothPivot.position.set(0.08, 2.86, 0);

    const crossbar = new THREE.Mesh(crossbarGeo, brassMat);
    crossbar.position.set(0.62, 0.46, 0);
    crossbar.castShadow = castShadow;
    clothPivot.add(crossbar);

    const bannerMain = new THREE.Mesh(bannerMainGeo, bannerClothMat);
    bannerMain.position.set(0.71, -0.02, 0);
    bannerMain.castShadow = castShadow;
    clothPivot.add(bannerMain);

    const bannerStripe = new THREE.Mesh(bannerStripeGeo, brassMat);
    bannerStripe.position.set(0.24, -0.02, 0);
    bannerStripe.castShadow = castShadow;
    clothPivot.add(bannerStripe);

    const bannerTail = new THREE.Mesh(bannerTailGeo, bannerTailMat);
    bannerTail.position.set(1.69, -0.02, 0);
    bannerTail.castShadow = castShadow;
    clothPivot.add(bannerTail);

    root.add(clothPivot);
    group.add(root);

    entries.push({
      slot,
      root,
      clothPivot,
      phase: i * 1.35,
    });
  }

  return {
    group,
    update: (elapsed: number) => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const shouldShow = !entry.slot.buildingVisibleOnMap;
        if (entry.root.visible !== shouldShow) {
          entry.root.visible = shouldShow;
        }
        if (!shouldShow) continue;
        entry.clothPivot.rotation.y = Math.sin(elapsed * 2.8 + entry.phase) * 0.16;
        entry.clothPivot.rotation.z = Math.cos(elapsed * 2.1 + entry.phase) * 0.04;
      }
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
