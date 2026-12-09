import * as THREE from 'three';
import { mergeBoxSpecsToGeometry, type ColoredBoxSpec } from './voxelMeshOptimizer';

const PROJECTOR_FLOOR_Y = -17.2;
const TABLE_TOP_Y = PROJECTOR_FLOOR_Y - 3.5; // -20.70

export const SHOP_CABINET_LOCAL_X = -165.5;
export const SHOP_CABINET_LOCAL_Z = -63.0;
export const SHOP_CABINET_COLS = 3;
export const SHOP_CABINET_ROWS = 2;
export const SHOP_CABINET_SLOT_COUNT = SHOP_CABINET_COLS * SHOP_CABINET_ROWS; // 6

const CABINET_OUTER_W = 40.8;
const CABINET_OUTER_D = 12.6;
const CABINET_SIDE_WALL_T = 2.4;
const CABINET_MULLION_T = 1.6;
const CABINET_SHELF_T = 1.6;
const CABINET_BASE_H = 4.2;
const CABINET_BAY_H = 10.6;
const CABINET_HEADER_Y =
  CABINET_BASE_H +
  SHOP_CABINET_ROWS * CABINET_BAY_H +
  (SHOP_CABINET_ROWS - 1) * CABINET_SHELF_T; // 27.0

export interface ShopCabinetSlotAnchor {
  slotIndex: number;
  row: number;
  col: number;
  localX: number;
  localY: number;
  localZ: number;
}

export interface CreateShopCabinetOptions {
  mountMode?: 'table' | 'center_front';
}

export interface ShopCabinet3DHandle {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  slotHitMeshes: THREE.Mesh[];
  getAnchorLocal: (out: THREE.Vector3) => THREE.Vector3;
  getSlotAnchorLocal: (slotIndex: number, out: THREE.Vector3) => THREE.Vector3;
  getSlotHitIndex: (obj: THREE.Object3D) => number | null;
  update: (
    elapsed: number,
    hoveredCabinet: boolean,
    hoveredSlotIndex: number | null,
    dt?: number,
    selectedSlotIndex?: number | null
  ) => void;
  dispose: () => void;
}

function createShopSignTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1b110b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer brass border
  ctx.strokeStyle = '#e0b354';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  // Inner filigree rule
  ctx.strokeStyle = 'rgba(244, 207, 118, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Corner rivets
  ctx.fillStyle = '#f4cf76';
  for (const [rx, ry] of [
    [24, 24],
    [canvas.width - 24, 24],
    [24, canvas.height - 24],
    [canvas.width - 24, canvas.height - 24],
  ] as const) {
    ctx.fillRect(rx - 4, ry - 4, 8, 8);
  }

  ctx.fillStyle = '#fff0be';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOP', canvas.width * 0.5, canvas.height * 0.54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Ornate 6-Slot Voxel Merchant Cabinet seated on the walnut table to the left of
 * FloatingBrassRuneCardRack. Features Filipino kamagong/narra joinery, brushed brass
 * trim, capiz lantern sconces, and 2x3 = 6 empty illuminated display cubbies.
 */
export function createShopCabinet3D(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4,
  options: CreateShopCabinetOptions = {}
): ShopCabinet3DHandle {
  const mountMode = options.mountMode ?? 'table';
  const group = new THREE.Group();
  group.name = 'VoxelShopCabinet';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const woodDeep = 0x1e1009;
  const woodDark = 0x351d11;
  const woodWarm = 0x59321e;
  const woodHighlight = 0x764528;
  const slateBay = 0x101720;
  const velvetBack = 0x141d29;
  const brassDark = 0x8f6626;
  const brassGold = 0xe0b354;
  const brassBright = 0xf4cf76;
  const capizAmber = 0xffcf78;
  const capizCream = 0xfff1cc;

  // 'table': cardTrayPivot has rot.y = +PI/2, so rot.y = -PI/2 faces world +Z; +0.16 turns gently toward center player POV
  // 'center_front': centered at origin facing straight +Z for the middle-centered popup overlay
  const cabinetPivot = new THREE.Group();
  cabinetPivot.name =
    mountMode === 'center_front' ? 'ShopCabinetOverlayMount' : 'ShopCabinetTableMount';
  if (mountMode === 'center_front') {
    cabinetPivot.position.set(0, -16.8, 0);
    cabinetPivot.rotation.set(0, 0, 0, 'YXZ');
  } else {
    cabinetPivot.position.set(SHOP_CABINET_LOCAL_X, TABLE_TOP_Y, SHOP_CABINET_LOCAL_Z);
    cabinetPivot.rotation.set(0, -Math.PI / 2 + 0.16, 0, 'YXZ');
  }
  group.add(cabinetPivot);

  const innerSpanW = CABINET_OUTER_W - CABINET_SIDE_WALL_T * 2; // 36.0
  const slotW = (innerSpanW - (SHOP_CABINET_COLS - 1) * CABINET_MULLION_T) / SHOP_CABINET_COLS; // ~10.93
  const backThick = 1.6;
  const frontFaceZ = CABINET_OUTER_D * 0.5;
  const backWallZ = -CABINET_OUTER_D * 0.5 + backThick * 0.5;
  const interiorCenterZ = (backWallZ + backThick * 0.5 + frontFaceZ) * 0.5;
  const interiorDepth = frontFaceZ - (backWallZ + backThick * 0.5);

  const bodySpecs: ColoredBoxSpec[] = [];
  const emissiveSpecs: ColoredBoxSpec[] = [];

  // 1. 4 Carved Brass Claw Feet resting flush on TABLE_TOP_Y (y = 0)
  const footInsetX = CABINET_OUTER_W * 0.5 - 1.2;
  const footInsetZ = CABINET_OUTER_D * 0.5 - 1.2;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      bodySpecs.push(
        { x: sx * footInsetX, y: 0.55, z: sz * footInsetZ, sx: 3.4, sy: 1.1, sz: 3.4, color: brassDark },
        { x: sx * footInsetX, y: 1.35, z: sz * footInsetZ, sx: 2.6, sy: 0.6, sz: 2.6, color: brassGold }
      );
    }
  }

  // 2. Heavy Stepped Kamagong Base Plinth + Front Merchant Counter Ledge
  bodySpecs.push(
    { x: 0, y: 2.2, z: 0, sx: CABINET_OUTER_W + 2.4, sy: 1.3, sz: CABINET_OUTER_D + 2.0, color: woodDeep },
    { x: 0, y: 3.4, z: 0, sx: CABINET_OUTER_W + 1.0, sy: 1.6, sz: CABINET_OUTER_D + 0.8, color: woodDark },
    // Projecting brass counter lip along the front apron
    { x: 0, y: 3.9, z: frontFaceZ + 0.8, sx: CABINET_OUTER_W + 1.6, sy: 0.75, sz: 1.6, color: brassGold },
    { x: 0, y: 2.9, z: frontFaceZ + 0.6, sx: 14.0, sy: 0.9, sz: 0.6, color: brassBright }
  );

  // 3. Outer Side Pilasters + Rear Paneled Backboard
  const fullColumnH = CABINET_HEADER_Y + 1.4 - CABINET_BASE_H;
  const fullColumnMidY = CABINET_BASE_H + fullColumnH * 0.5;
  for (const sx of [-1, 1] as const) {
    const px = sx * (CABINET_OUTER_W * 0.5 - CABINET_SIDE_WALL_T * 0.5);
    bodySpecs.push(
      { x: px, y: fullColumnMidY, z: 0, sx: CABINET_SIDE_WALL_T, sy: fullColumnH, sz: CABINET_OUTER_D, color: woodDark },
      // Outer fluted wood pilaster trim + brass capital & plinth collars
      { x: px + sx * 0.35, y: fullColumnMidY, z: frontFaceZ - 0.8, sx: 1.6, sy: fullColumnH - 1.8, sz: 2.0, color: woodWarm },
      { x: px, y: CABINET_BASE_H + 0.65, z: frontFaceZ - 0.5, sx: CABINET_SIDE_WALL_T + 0.6, sy: 1.1, sz: 2.4, color: brassGold },
      { x: px, y: CABINET_HEADER_Y - 0.4, z: frontFaceZ - 0.5, sx: CABINET_SIDE_WALL_T + 0.6, sy: 1.1, sz: 2.4, color: brassGold }
    );
  }

  // Solid hardwood backboard + recessed dark velvet backing plate
  bodySpecs.push(
    { x: 0, y: fullColumnMidY, z: backWallZ, sx: innerSpanW + 0.8, sy: fullColumnH, sz: backThick, color: woodDeep },
    {
      x: 0,
      y: CABINET_BASE_H + (CABINET_HEADER_Y - CABINET_BASE_H) * 0.5,
      z: backWallZ + backThick * 0.5 + 0.2,
      sx: innerSpanW - 0.4,
      sy: CABINET_HEADER_Y - CABINET_BASE_H - 0.4,
      sz: 0.4,
      color: velvetBack,
    }
  );

  // 4. Horizontal Shelves (Mid Divider + Top Lintel) & Vertical Mullions creating 2x3 = 6 distinct slots
  const midShelfY = CABINET_BASE_H + CABINET_BAY_H + CABINET_SHELF_T * 0.5;
  const topLintelY = CABINET_HEADER_Y + 0.7;
  bodySpecs.push(
    // Middle horizontal shelf divider + front brass edge band
    { x: 0, y: midShelfY, z: interiorCenterZ, sx: innerSpanW, sy: CABINET_SHELF_T, sz: interiorDepth, color: woodWarm },
    { x: 0, y: midShelfY, z: frontFaceZ - 0.25, sx: innerSpanW + 0.4, sy: 0.55, sz: 0.7, color: brassGold },
    // Top cabinet lintel beam
    { x: 0, y: topLintelY, z: 0, sx: CABINET_OUTER_W + 0.8, sy: 1.4, sz: CABINET_OUTER_D + 0.6, color: woodDark }
  );

  const baySpanH = CABINET_HEADER_Y - CABINET_BASE_H;
  const bayMidY = CABINET_BASE_H + baySpanH * 0.5;
  for (let m = 0; m < SHOP_CABINET_COLS - 1; m++) {
    const mx = -innerSpanW * 0.5 + (m + 1) * slotW + (m + 0.5) * CABINET_MULLION_T;
    bodySpecs.push(
      { x: mx, y: bayMidY, z: interiorCenterZ, sx: CABINET_MULLION_T, sy: baySpanH, sz: interiorDepth - 0.4, color: woodWarm },
      { x: mx, y: bayMidY, z: frontFaceZ - 0.28, sx: CABINET_MULLION_T * 0.72, sy: baySpanH, sz: 0.65, color: brassDark }
    );
  }

  // 5. Individual Pedestals & Slate Floors inside all 6 Slots (top row 0..2, bottom row 3..5)
  const slotCenters: Array<{ row: number; col: number; x: number; floorY: number; midY: number }> = [];
  const slotRimMats: THREE.MeshBasicMaterial[] = [];
  const slotBackMats: THREE.MeshBasicMaterial[] = [];
  const slotHitMeshes: THREE.Mesh[] = [];
  const slotHitGeo = track(new THREE.BoxGeometry(slotW - 0.3, CABINET_BAY_H - 0.3, interiorDepth));
  const slotRimGeo = track(new THREE.BoxGeometry(slotW - 1.6, 0.34, 0.52));
  const slotSideRimGeo = track(new THREE.BoxGeometry(0.32, CABINET_BAY_H - 1.8, 0.42));
  const slotBackGlowGeo = track(new THREE.BoxGeometry(slotW - 1.8, CABINET_BAY_H - 1.8, 0.25));

  for (let row = 0; row < SHOP_CABINET_ROWS; row++) {
    // Row 0 = Top row, Row 1 = Bottom row
    const logicalRowFromBottom = SHOP_CABINET_ROWS - 1 - row;
    const floorY = CABINET_BASE_H + logicalRowFromBottom * (CABINET_BAY_H + CABINET_SHELF_T);
    const midY = floorY + CABINET_BAY_H * 0.5;

    for (let col = 0; col < SHOP_CABINET_COLS; col++) {
      const slotIndex = row * SHOP_CABINET_COLS + col;
      const cx = -innerSpanW * 0.5 + col * (slotW + CABINET_MULLION_T) + slotW * 0.5;
      slotCenters.push({ row, col, x: cx, floorY, midY });

      // Recessed slate shelf pad + tiered display pedestal inside each empty cubby
      bodySpecs.push(
        { x: cx, y: floorY + 0.18, z: interiorCenterZ, sx: slotW - 0.5, sy: 0.36, sz: interiorDepth - 0.6, color: slateBay },
        { x: cx, y: floorY + 0.62, z: interiorCenterZ + 0.4, sx: slotW - 3.0, sy: 0.58, sz: interiorDepth - 2.6, color: woodDeep },
        { x: cx, y: floorY + 1.02, z: interiorCenterZ + 0.4, sx: slotW - 4.2, sy: 0.34, sz: interiorDepth - 3.8, color: brassDark },
        // Small front brass label tag centered at bottom rim of each cubby
        { x: cx, y: floorY - 0.38, z: frontFaceZ + 0.22, sx: 4.4, sy: 0.62, sz: 0.45, color: brassBright }
      );

      // Subtle cubby inner aura backplate & rune frame rails for hover readability
      const backGlowMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x22384e,
          transparent: true,
          opacity: 0.38,
        })
      );
      const backGlowMesh = new THREE.Mesh(slotBackGlowGeo, backGlowMat);
      backGlowMesh.name = `ShopSlotBack_${slotIndex}`;
      backGlowMesh.position.set(cx, midY, backWallZ + backThick * 0.5 + 0.52);
      cabinetPivot.add(backGlowMesh);
      slotBackMats.push(backGlowMat);

      const rimMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x4de0dc,
          transparent: true,
          opacity: 0.48,
        })
      );
      const topRim = new THREE.Mesh(slotRimGeo, rimMat);
      topRim.position.set(cx, floorY + CABINET_BAY_H - 0.42, frontFaceZ - 0.45);
      const leftRim = new THREE.Mesh(slotSideRimGeo, rimMat);
      leftRim.position.set(cx - (slotW * 0.5 - 0.65), midY, frontFaceZ - 0.45);
      const rightRim = new THREE.Mesh(slotSideRimGeo, rimMat);
      rightRim.position.set(cx + (slotW * 0.5 - 0.65), midY, frontFaceZ - 0.45);
      cabinetPivot.add(topRim, leftRim, rightRim);
      slotRimMats.push(rimMat);

      const slotHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
      const slotHit = new THREE.Mesh(slotHitGeo, slotHitMat);
      slotHit.name = `ShopCabinetSlotHit_${slotIndex}`;
      slotHit.position.set(cx, midY, interiorCenterZ + 0.2);
      slotHit.userData.shopSlotIndex = slotIndex;
      cabinetPivot.add(slotHit);
      slotHitMeshes.push(slotHit);
    }
  }

  // 6. Crowning Pediment, Twin Capiz Lantern Sconces & Corner Brass Finials
  const roofBaseY = CABINET_HEADER_Y + 1.4; // 28.4
  bodySpecs.push(
    { x: 0, y: roofBaseY + 0.8, z: 0.2, sx: CABINET_OUTER_W + 3.2, sy: 1.6, sz: CABINET_OUTER_D + 2.4, color: woodWarm },
    { x: 0, y: roofBaseY + 2.05, z: 0.1, sx: CABINET_OUTER_W + 0.6, sy: 1.1, sz: CABINET_OUTER_D + 0.8, color: woodDark },
    { x: 0, y: roofBaseY + 3.1, z: 0, sx: 21.0, sy: 2.2, sz: CABINET_OUTER_D - 1.2, color: woodDeep },
    { x: 0, y: roofBaseY + 4.3, z: 0, sx: 22.2, sy: 0.65, sz: CABINET_OUTER_D - 0.4, color: brassGold },
    // Signboard brass outer frame sitting proudly on front crown pediment
    { x: 0, y: roofBaseY + 2.8, z: frontFaceZ + 0.6, sx: 16.6, sy: 4.5, sz: 1.2, color: brassDark }
  );

  // Twin corner roof finials + hanging warm capiz lantern sconces on left & right gables
  for (const sx of [-1, 1] as const) {
    const fx = sx * (CABINET_OUTER_W * 0.5 + 0.4);
    bodySpecs.push(
      { x: fx, y: roofBaseY + 2.5, z: frontFaceZ - 1.6, sx: 2.0, sy: 1.8, sz: 2.0, color: brassGold },
      { x: fx, y: roofBaseY + 4.0, z: frontFaceZ - 1.6, sx: 1.1, sy: 1.6, sz: 1.1, color: brassBright },
      // Lantern iron bracket arm + cap above lantern
      { x: fx + sx * 1.1, y: CABINET_HEADER_Y - 1.0, z: frontFaceZ - 2.2, sx: 2.4, sy: 0.7, sz: 0.9, color: brassDark },
      { x: fx + sx * 1.8, y: CABINET_HEADER_Y - 1.7, z: frontFaceZ - 2.2, sx: 2.4, sy: 0.65, sz: 2.4, color: woodHighlight }
    );
    emissiveSpecs.push(
      { x: fx + sx * 1.8, y: CABINET_HEADER_Y - 2.9, z: frontFaceZ - 2.2, sx: 1.7, sy: 1.8, sz: 1.7, color: capizAmber },
      { x: fx + sx * 1.8, y: CABINET_HEADER_Y - 2.9, z: frontFaceZ - 2.2, sx: 0.9, sy: 1.0, sz: 1.9, color: capizCream }
    );
  }

  const cabinetGeo = track(mergeBoxSpecsToGeometry(bodySpecs));
  const cabinetMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.25,
    })
  );
  const cabinetMesh = new THREE.Mesh(cabinetGeo, cabinetMat);
  cabinetMesh.name = 'ShopCabinetBody';
  cabinetMesh.castShadow = castShadow;
  cabinetMesh.receiveShadow = receiveShadow;
  cabinetPivot.add(cabinetMesh);

  const lanternGeo = track(mergeBoxSpecsToGeometry(emissiveSpecs));
  const lanternMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    })
  );
  const lanternMesh = new THREE.Mesh(lanternGeo, lanternMat);
  lanternMesh.name = 'ShopCabinetLanterns';
  cabinetPivot.add(lanternMesh);

  // 7. Front "SHOP" Marquee Sign Plaque
  const signTex = createShopSignTexture(maxAnisotropy);
  if (signTex) track(signTex);
  const signGeo = track(new THREE.PlaneGeometry(15.6, 3.8));
  const signMat = track(
    new THREE.MeshBasicMaterial({
      ...(signTex ? { map: signTex } : { color: 0x26160c }),
    })
  );
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.name = 'ShopCabinetSignPlaque';
  signMesh.position.set(0, roofBaseY + 2.8, frontFaceZ + 1.24);
  cabinetPivot.add(signMesh);

  // 8. Simplified Outer Proxy Hit Mesh for fast hover/click detection
  const totalCabinetH = roofBaseY + 5.2;
  const hitGeo = track(new THREE.BoxGeometry(CABINET_OUTER_W + 4.5, totalCabinetH + 2.0, CABINET_OUTER_D + 3.0));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = 'ShopCabinetHitProxy';
  hitMesh.position.set(0, (totalCabinetH + 2.0) * 0.5, 0);
  cabinetPivot.add(hitMesh);

  const _rimBaseCol = new THREE.Color();
  const _rimGoldCol = new THREE.Color(0xffe48f);
  const _rimTealCol = new THREE.Color(0x4de0dc);
  const _slotBackBaseCol = new THREE.Color(0x1b2c3d);
  const _slotBackHoverCol = new THREE.Color(0x3a321c);

  const update: ShopCabinet3DHandle['update'] = (
    elapsed,
    hoveredCabinet,
    hoveredSlotIndex,
    _dt,
    selectedSlotIndex = null
  ) => {
    const gentlePulse = 0.44 + 0.16 * Math.sin(elapsed * 2.4);

    for (let i = 0; i < SHOP_CABINET_SLOT_COUNT; i++) {
      const isSlotSelected = selectedSlotIndex === i;
      const isSlotHovered = hoveredSlotIndex === i;
      const rimMat = slotRimMats[i];
      const backMat = slotBackMats[i];

      if (isSlotSelected) {
        rimMat.color.copy(_rimGoldCol);
        rimMat.opacity = 1;
        backMat.color.copy(_slotBackHoverCol);
        backMat.opacity = 0.7;
      } else if (isSlotHovered) {
        rimMat.color.copy(_rimGoldCol);
        rimMat.opacity = 0.95;
        backMat.color.copy(_slotBackHoverCol);
        backMat.opacity = 0.62;
      } else if (hoveredCabinet) {
        _rimBaseCol.copy(_rimTealCol).lerp(_rimGoldCol, 0.45);
        rimMat.color.copy(_rimBaseCol);
        rimMat.opacity = 0.72 + 0.12 * Math.sin(elapsed * 3.6 + i * 0.5);
        backMat.color.copy(_slotBackBaseCol);
        backMat.opacity = 0.46;
      } else {
        rimMat.color.copy(_rimTealCol);
        rimMat.opacity = gentlePulse;
        backMat.color.copy(_slotBackBaseCol);
        backMat.opacity = 0.34;
      }
    }
  };

  const _anchorTmp = new THREE.Vector3();
  const getAnchorLocal: ShopCabinet3DHandle['getAnchorLocal'] = (out) => {
    cabinetPivot.updateMatrix();
    _anchorTmp.set(0, totalCabinetH * 0.5, 0).applyMatrix4(cabinetPivot.matrix);
    return out.copy(_anchorTmp);
  };

  const getSlotAnchorLocal: ShopCabinet3DHandle['getSlotAnchorLocal'] = (slotIndex, out) => {
    const slot = slotCenters[slotIndex] ?? slotCenters[0];
    cabinetPivot.updateMatrix();
    _anchorTmp
      .set(slot.x, slot.floorY + 1.25, interiorCenterZ + 0.4)
      .applyMatrix4(cabinetPivot.matrix);
    return out.copy(_anchorTmp);
  };

  const getSlotHitIndex: ShopCabinet3DHandle['getSlotHitIndex'] = (obj) => {
    const idx = obj.userData?.shopSlotIndex;
    return typeof idx === 'number' && idx >= 0 && idx < SHOP_CABINET_SLOT_COUNT ? idx : null;
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    group,
    hitMesh,
    slotHitMeshes,
    getAnchorLocal,
    getSlotAnchorLocal,
    getSlotHitIndex,
    update,
    dispose,
  };
}
