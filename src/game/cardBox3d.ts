import * as THREE from 'three';
import { type BattleCardId } from './equipment';
import { getSharedUnitShowcaseMaterials } from './units/voxelRig';
import {
  buildVoxelCardGeometryByClass,
  getBattleCardClassKey,
  paintVoxelCardFaceCanvas,
  VOXEL_CARD_COLS,
  VOXEL_CARD_ROWS,
} from './voxelCard';
import { mergeBoxSpecsToGeometry, type ColoredBoxSpec } from './voxelMeshOptimizer';

const PROJECTOR_FLOOR_Y = -17.2;
const TABLE_TOP_Y = PROJECTOR_FLOOR_Y - 3.5; // -20.70

export const CARD_BOX_LOCAL_X = -137.75;
export const CARD_BOX_LOCAL_Z = 78.0;
export const CARD_BOX_MAX_DISPLAY_CARDS = 10;

const BOX_CARD_HEIGHT = 15.8;
const BOX_CARD_WIDTH = BOX_CARD_HEIGHT * (VOXEL_CARD_COLS / VOXEL_CARD_ROWS); // ~11.68
const BOX_CARD_DEPTH_SCALE = 0.34;
const CHAMBER_FLOOR_Y = 2.5;
const STACK_STEP_Y = 0.68;

export interface CardBox3DHandle {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  getAnchorLocal: (out: THREE.Vector3) => THREE.Vector3;
  getTopCardTransformLocal: (outPos: THREE.Vector3, outQuat: THREE.Quaternion) => void;
  triggerPickAnimation: () => void;
  triggerRoundGrantAnimation: () => void;
  syncBox: (
    cardIds: readonly BattleCardId[],
    portraitUrls?: Partial<Record<BattleCardId, string>>
  ) => void;
  update: (elapsed: number, hovered: boolean, canDraw: boolean, dt?: number) => void;
  dispose: () => void;
}

export interface CardPickFlightPoolHandle {
  group: THREE.Group;
  launch: (
    unitId: BattleCardId,
    handIndex: number,
    startPosLocal: THREE.Vector3,
    startQuatLocal: THREE.Quaternion,
    endPosLocal: THREE.Vector3,
    endQuatLocal: THREE.Quaternion,
    portraitUrls?: Partial<Record<BattleCardId, string>>,
    durationSec?: number
  ) => void;
  update: (
    dt: number,
    onLanded?: (handIndex: number, endPosLocal: THREE.Vector3) => void
  ) => void;
  hasActiveFlights: () => boolean;
  clear: () => void;
  dispose: () => void;
}

const EMPTY_BOX_GEO = new THREE.BufferGeometry();

/**
 * Ornate Carved Hardwood & Brass Supply Card Box seated on the walnut table beside the
 * Floating Brass Rune Card Rack. Visually stacks remaining round cards inside the chest
 * and exposes the top card + glowing rune pips for click-to-draw interaction.
 */
export function createCardBox3D(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4
): CardBox3DHandle {
  const group = new THREE.Group();
  group.name = 'SanctuaryCardSupplyBox';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const woodDeep = 0x22120a;
  const woodDark = 0x3a2013;
  const woodWarm = 0x5c341f;
  const slateWell = 0x101720;
  const brassDark = 0x8f6626;
  const brassGold = 0xe0b354;
  const brassBright = 0xf4cf76;
  const cardBackSlab = 0x1b293b;
  const cardEdgeBrass = 0xc59a3e;

  // Seated on the walnut table in the empty space to the right of the Deployment Zones
  const boxPivot = new THREE.Group();
  boxPivot.name = 'CardBoxTableMount';
  boxPivot.position.set(CARD_BOX_LOCAL_X, TABLE_TOP_Y, CARD_BOX_LOCAL_Z);
  boxPivot.rotation.set(0, -Math.PI / 2 - 0.16, 0, 'YXZ');
  group.add(boxPivot);

  const outerW = 18.6;
  const outerD = 21.8;
  const wallH = 10.6;
  const innerW = BOX_CARD_WIDTH + 1.8;
  const innerD = BOX_CARD_HEIGHT + 1.8;
  const sideThick = (outerW - innerW) * 0.5;
  const endThick = (outerD - innerD) * 0.5;

  // 1. Primary Carved Chest Body & Claw Feet (Wood + Brass Trim)
  const chestSpecs: ColoredBoxSpec[] = [
    // 4 Brass Corner Feet resting flush on TABLE_TOP_Y (y = 0)
    { x: -(outerW * 0.5 - 1.5), y: 0.5, z: -(outerD * 0.5 - 1.5), sx: 3.0, sy: 1.0, sz: 3.0, color: brassDark },
    { x: outerW * 0.5 - 1.5, y: 0.5, z: -(outerD * 0.5 - 1.5), sx: 3.0, sy: 1.0, sz: 3.0, color: brassDark },
    { x: -(outerW * 0.5 - 1.5), y: 0.5, z: outerD * 0.5 - 1.5, sx: 3.0, sy: 1.0, sz: 3.0, color: brassDark },
    { x: outerW * 0.5 - 1.5, y: 0.5, z: outerD * 0.5 - 1.5, sx: 3.0, sy: 1.0, sz: 3.0, color: brassDark },

    // Heavy stepped kamagong base plinth
    { x: 0, y: 1.65, z: 0, sx: outerW + 1.2, sy: 1.4, sz: outerD + 1.2, color: woodDeep },
    { x: 0, y: 2.35, z: 0, sx: innerW, sy: 0.4, sz: innerD, color: slateWell },

    // Left & right carved narra chest walls
    {
      x: -(outerW * 0.5 - sideThick * 0.5),
      y: 2.35 + wallH * 0.5 - 1.1,
      z: 0,
      sx: sideThick,
      sy: wallH - 2.2,
      sz: outerD,
      color: woodDark,
    },
    {
      x: outerW * 0.5 - sideThick * 0.5,
      y: 2.35 + wallH * 0.5 - 1.1,
      z: 0,
      sx: sideThick,
      sy: wallH - 2.2,
      sz: outerD,
      color: woodDark,
    },

    // Front & back chest walls (front wall slightly scalloped lower for easy top-card visibility)
    {
      x: 0,
      y: 2.35 + (wallH - 3.6) * 0.5,
      z: outerD * 0.5 - endThick * 0.5,
      sx: innerW,
      sy: wallH - 3.6,
      sz: endThick,
      color: woodWarm,
    },
    {
      x: 0,
      y: 2.35 + (wallH - 2.2) * 0.5,
      z: -(outerD * 0.5 - endThick * 0.5),
      sx: innerW,
      sy: wallH - 2.2,
      sz: endThick,
      color: woodWarm,
    },

    // Top side rim moldings & brass corner scroll brackets
    {
      x: -(outerW * 0.5 - sideThick * 0.5),
      y: wallH + 0.35,
      z: 0,
      sx: sideThick + 0.6,
      sy: 0.9,
      sz: outerD + 0.6,
      color: brassGold,
    },
    {
      x: outerW * 0.5 - sideThick * 0.5,
      y: wallH + 0.35,
      z: 0,
      sx: sideThick + 0.6,
      sy: 0.9,
      sz: outerD + 0.6,
      color: brassGold,
    },
    {
      x: 0,
      y: wallH - 0.9,
      z: outerD * 0.5 - endThick * 0.5,
      sx: innerW + 0.4,
      sy: 0.85,
      sz: endThick + 0.5,
      color: brassGold,
    },
    {
      x: 0,
      y: wallH + 0.35,
      z: -(outerD * 0.5 - endThick * 0.5),
      sx: innerW + 0.4,
      sy: 0.9,
      sz: endThick + 0.6,
      color: brassGold,
    },

    // Front sculpted keyhole clasp escutcheon
    { x: 0, y: 6.0, z: outerD * 0.5 + 0.45, sx: 4.8, sy: 4.2, sz: 0.9, color: brassBright },
    { x: 0, y: 5.7, z: outerD * 0.5 + 0.95, sx: 1.4, sy: 2.0, sz: 0.45, color: woodDeep },
  ];

  const chestGeo = track(mergeBoxSpecsToGeometry(chestSpecs));
  const chestMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.24,
    })
  );
  const chestMesh = new THREE.Mesh(chestGeo, chestMat);
  chestMesh.name = 'CardBoxChestBody';
  chestMesh.castShadow = castShadow;
  chestMesh.receiveShadow = receiveShadow;
  boxPivot.add(chestMesh);

  // 2. Glowing Rune Rails around the top open mouth of the box (no cover/lid)
  const runeRailMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x4de0dc,
      transparent: true,
      opacity: 0.72,
    })
  );
  const sideRuneGeo = track(new THREE.BoxGeometry(0.45, 0.32, innerD - 1.2));
  const leftRune = new THREE.Mesh(sideRuneGeo, runeRailMat);
  leftRune.position.set(-(outerW * 0.5 - sideThick * 0.5), wallH + 0.86, 0);
  const rightRune = new THREE.Mesh(sideRuneGeo, runeRailMat);
  rightRune.position.set(outerW * 0.5 - sideThick * 0.5, wallH + 0.86, 0);
  boxPivot.add(leftRune, rightRune);

  // 4. 10 Supply Pip Crystals along the front top collar indicating exact card count in the Box (max 10)
  const pipGeo = track(new THREE.BoxGeometry(0.94, 0.52, 0.84));
  const pipMats: THREE.MeshBasicMaterial[] = [];
  const pipMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < CARD_BOX_MAX_DISPLAY_CARDS; i++) {
    const pipMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x263240,
      })
    );
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.name = `CardBoxPip_${i}`;
    pip.position.set(
      (i - (CARD_BOX_MAX_DISPLAY_CARDS - 1) * 0.5) * 1.28,
      wallH - 0.3,
      outerD * 0.5 - endThick * 0.5
    );
    boxPivot.add(pip);
    pipMats.push(pipMat);
    pipMeshes.push(pip);
  }

  // 5. Physical Stacked Card Slabs inside the chamber (height rises/shrinks with supply count)
  const stackGroup = new THREE.Group();
  stackGroup.name = 'CardBoxInnerStack';
  boxPivot.add(stackGroup);

  const slabGeo = track(new THREE.BoxGeometry(BOX_CARD_WIDTH * 0.96, 0.72, BOX_CARD_HEIGHT * 0.96));
  const slabEdgeGeo = track(new THREE.BoxGeometry(BOX_CARD_WIDTH * 1.0, 0.24, BOX_CARD_HEIGHT * 1.0));
  const slabBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: cardBackSlab,
      roughness: 0.72,
      metalness: 0.14,
    })
  );
  const slabEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: cardEdgeBrass,
      roughness: 0.38,
      metalness: 0.64,
    })
  );
  const stackSlabNodes: THREE.Group[] = [];
  for (let i = 0; i < CARD_BOX_MAX_DISPLAY_CARDS; i++) {
    const layer = new THREE.Group();
    layer.name = `CardBoxLayer_${i}`;
    const body = new THREE.Mesh(slabGeo, slabBodyMat);
    const edge = new THREE.Mesh(slabEdgeGeo, slabEdgeMat);
    edge.position.y = 0.24;
    layer.position.set(
      ((i % 2) - 0.5) * 0.22,
      CHAMBER_FLOOR_Y + 0.4 + i * STACK_STEP_Y,
      (((i * 3) % 3) - 1) * 0.16
    );
    layer.rotation.y = ((i % 3) - 1) * 0.025;
    layer.add(body, edge);
    stackGroup.add(layer);
    stackSlabNodes.push(layer);
  }

  // 6. Full-detail Top Voxel Card showing the next card waiting to be drawn
  const cardGeoDisposables: THREE.BufferGeometry[] = [];
  const cardGeoByClass = buildVoxelCardGeometryByClass(BOX_CARD_HEIGHT, cardGeoDisposables, {
    depthScale: BOX_CARD_DEPTH_SCALE,
  });
  for (const g of cardGeoDisposables) track(g);

  const voxelShowcaseMats = getSharedUnitShowcaseMaterials(maxAnisotropy);
  const defaultGeo = cardGeoByClass['frontiers:0'];

  const topCardHolder = new THREE.Group();
  topCardHolder.name = 'CardBoxTopCard';
  topCardHolder.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
  stackGroup.add(topCardHolder);

  const topPbrMesh = new THREE.Mesh(defaultGeo.pbr ?? EMPTY_BOX_GEO, voxelShowcaseMats[0]);
  topPbrMesh.castShadow = castShadow;
  topPbrMesh.receiveShadow = receiveShadow;
  const topEmissiveMesh = new THREE.Mesh(
    defaultGeo.emissive ?? EMPTY_BOX_GEO,
    voxelShowcaseMats[1]
  );

  const topCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement);
  if (typeof document !== 'undefined') {
    topCanvas.width = 256;
    topCanvas.height = 356;
  }
  const topTex =
    typeof document !== 'undefined' ? track(new THREE.CanvasTexture(topCanvas)) : null;
  if (topTex) {
    topTex.colorSpace = THREE.SRGBColorSpace;
    topTex.anisotropy = Math.max(1, maxAnisotropy);
  }

  const topFaceMat = track(
    new THREE.MeshBasicMaterial({
      ...(topTex ? { map: topTex } : { color: 0x241910 }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const topFaceMesh = new THREE.Mesh(defaultGeo.faceGeo, topFaceMat);
  topFaceMesh.position.set(0, 0, defaultGeo.faceZ + 0.03);
  topCardHolder.add(topPbrMesh, topEmissiveMesh, topFaceMesh);

  // 7. Simplified Invisible Proxy Hit Mesh for high-performance raycasting
  const hitGeo = track(new THREE.BoxGeometry(outerW + 3.2, wallH + 6.5, outerD + 3.2));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = 'CardBoxHitProxy';
  hitMesh.position.set(0, (wallH + 6.5) * 0.5, 0);
  boxPivot.add(hitMesh);

  const portraitImgCache = new Map<string, HTMLImageElement>();
  let cardCount = 0;
  let topUnitId: BattleCardId | null = null;
  let renderedUnitId: BattleCardId | null = null;
  let renderedPortraitUrl: string | null = null;
  let topCardBaseY = CHAMBER_FLOOR_Y + 0.9;
  let hoverLift = 0;
  let lastHovered = false;
  let lastCanDraw = false;
  let pickAnimElapsed = 1;
  const PICK_ANIM_DURATION = 0.42;
  let grantAnimElapsed = 1;
  const GRANT_ANIM_DURATION = 0.65;
  let lastPipCount = -1;
  let lastPipCanDraw: boolean | null = null;
  const _runeColorBase = new THREE.Color();
  const _runeColorFlash = new THREE.Color();

  const repaintTopCard = (
    unitId: BattleCardId,
    portraitUrl: string | null,
    highlighted: boolean
  ) => {
    const classKey = getBattleCardClassKey(unitId);
    const geoSet = cardGeoByClass[`${classKey}:${highlighted ? 1 : 0}`];
    topPbrMesh.geometry = geoSet.pbr ?? EMPTY_BOX_GEO;
    topEmissiveMesh.geometry = geoSet.emissive ?? EMPTY_BOX_GEO;

    let portraitImg: HTMLImageElement | null = null;
    if (portraitUrl && typeof Image !== 'undefined') {
      portraitImg = portraitImgCache.get(portraitUrl) ?? null;
      if (!portraitImg) {
        portraitImg = new Image();
        portraitImg.src = portraitUrl;
        portraitImg.onload = () => {
          if (topTex && renderedUnitId === unitId) {
            paintVoxelCardFaceCanvas(topCanvas, unitId, {
              portraitImg,
              highlighted: lastHovered && lastCanDraw,
              showClassBadge: true,
            });
            topTex.needsUpdate = true;
          }
        };
        portraitImgCache.set(portraitUrl, portraitImg);
      }
    }

    if (typeof document !== 'undefined' && topTex) {
      paintVoxelCardFaceCanvas(topCanvas, unitId, {
        portraitImg,
        highlighted,
        showClassBadge: true,
      });
      topTex.needsUpdate = true;
    }
  };

  const triggerPickAnimation: CardBox3DHandle['triggerPickAnimation'] = () => {
    pickAnimElapsed = 0;
  };

  const triggerRoundGrantAnimation: CardBox3DHandle['triggerRoundGrantAnimation'] = () => {
    grantAnimElapsed = 0;
  };

  const syncBox: CardBox3DHandle['syncBox'] = (cardIds, portraitUrls) => {
    cardCount = cardIds.length;
    const visibleCount = Math.min(CARD_BOX_MAX_DISPLAY_CARDS, cardCount);
    const underSlabs = Math.max(0, visibleCount - 1);

    for (let i = 0; i < stackSlabNodes.length; i++) {
      stackSlabNodes[i].visible = i < underSlabs;
    }

    const nextTopId = cardIds[0] ?? null;
    topUnitId = nextTopId;
    if (!nextTopId) {
      topCardHolder.visible = false;
      renderedUnitId = null;
      renderedPortraitUrl = null;
      return;
    }

    topCardHolder.visible = true;
    topCardBaseY = CHAMBER_FLOOR_Y + 0.55 + underSlabs * STACK_STEP_Y;
    topCardHolder.position.set(0, topCardBaseY, 0);

    const portraitUrl = portraitUrls?.[nextTopId] ?? null;
    if (renderedUnitId !== nextTopId || renderedPortraitUrl !== portraitUrl) {
      renderedUnitId = nextTopId;
      renderedPortraitUrl = portraitUrl;
      repaintTopCard(nextTopId, portraitUrl, lastHovered && lastCanDraw);
    }
  };

  const update: CardBox3DHandle['update'] = (elapsed, hovered, canDraw, dt = 1 / 60) => {
    const hoverChanged = hovered !== lastHovered || canDraw !== lastCanDraw;
    lastHovered = hovered;
    lastCanDraw = canDraw;

    if (hoverChanged && topUnitId) {
      repaintTopCard(topUnitId, renderedPortraitUrl, hovered && canDraw);
    }

    const stepDt = Math.max(0, Math.min(0.1, dt));
    if (pickAnimElapsed < PICK_ANIM_DURATION) {
      pickAnimElapsed = Math.min(PICK_ANIM_DURATION, pickAnimElapsed + stepDt);
    }
    if (grantAnimElapsed < GRANT_ANIM_DURATION) {
      grantAnimElapsed = Math.min(GRANT_ANIM_DURATION, grantAnimElapsed + stepDt);
    }

    const pickActive = pickAnimElapsed < PICK_ANIM_DURATION;
    const pickT = pickActive ? pickAnimElapsed / PICK_ANIM_DURATION : 1;
    const pickEnv = pickActive ? Math.sin(pickT * Math.PI) : 0;
    const pickSpring = pickActive ? Math.sin(pickT * Math.PI * 2.4) * (1 - pickT) : 0;

    const grantActive = grantAnimElapsed < GRANT_ANIM_DURATION;
    const grantT = grantActive ? grantAnimElapsed / GRANT_ANIM_DURATION : 1;
    const grantEnv = grantActive ? Math.sin(grantT * Math.PI) : 0;

    // Chest spring recoil on pick / round grant
    boxPivot.position.y = TABLE_TOP_Y + pickEnv * 0.65 + grantEnv * 0.45;
    boxPivot.rotation.z = pickSpring * 0.045;
    stackGroup.position.y = grantEnv * 2.6;

    const targetLift = hovered && cardCount > 0 ? 1 : 0;
    const liftAlpha = stepDt > 0 ? 1 - Math.exp(-18 * stepDt) : 0;
    if (Math.abs(targetLift - hoverLift) < 0.002) {
      hoverLift = targetLift;
    } else {
      hoverLift += (targetLift - hoverLift) * liftAlpha;
    }

    if (topUnitId && topCardHolder.visible) {
      const idleBob = canDraw ? Math.sin(elapsed * 2.8) * 0.28 + 0.35 : 0;
      const revealRaw = Math.min(1, pickT / 0.72);
      const revealEase = 1 - Math.pow(1 - revealRaw, 3);
      const revealOffsetY = pickActive
        ? -STACK_STEP_Y * 1.15 * (1 - revealEase) +
          Math.sin(Math.min(1, pickT / 0.85) * Math.PI) * 0.8
        : 0;
      topCardHolder.position.set(
        0,
        topCardBaseY + idleBob + hoverLift * 2.4 + revealOffsetY,
        hoverLift * 1.4
      );
      topCardHolder.rotation.set(
        -Math.PI / 2 + hoverLift * 0.32,
        0,
        0,
        'YXZ'
      );
      topCardHolder.scale.setScalar(1 + hoverLift * 0.06);
    }

    // Pulse rune rails when drawable; gold flash on pick; cyan surge on round grant
    if (cardCount === 0 && !pickActive && !grantActive) {
      runeRailMat.color.setHex(0x3a4756);
      runeRailMat.opacity = 0.28;
    } else if (canDraw) {
      const pulse = 0.65 + 0.32 * Math.sin(elapsed * 3.4);
      runeRailMat.color.setHex(hovered ? 0xffe48f : 0x4de0dc);
      runeRailMat.opacity = hovered ? 0.96 : pulse;
    } else {
      runeRailMat.color.setHex(0xe0b354);
      runeRailMat.opacity = 0.52;
    }

    if (pickActive) {
      _runeColorBase.copy(runeRailMat.color);
      _runeColorFlash.setHex(0xffe999);
      runeRailMat.color.copy(_runeColorBase).lerp(_runeColorFlash, pickEnv * 0.85);
      runeRailMat.opacity = Math.max(runeRailMat.opacity, 0.72 + pickEnv * 0.28);
    } else if (grantActive) {
      _runeColorBase.copy(runeRailMat.color);
      _runeColorFlash.setHex(0x76fff8);
      runeRailMat.color.copy(_runeColorBase).lerp(_runeColorFlash, grantEnv * 0.9);
      runeRailMat.opacity = Math.max(runeRailMat.opacity, 0.75 + grantEnv * 0.25);
    }

    const activePips = Math.min(CARD_BOX_MAX_DISPLAY_CARDS, cardCount);
    if (activePips !== lastPipCount || canDraw !== lastPipCanDraw) {
      lastPipCount = activePips;
      lastPipCanDraw = canDraw;
      for (let i = 0; i < pipMats.length; i++) {
        if (i < activePips) {
          pipMats[i].color.setHex(canDraw ? 0x4de0dc : 0xe0b354);
        } else {
          pipMats[i].color.setHex(0x1f2a38);
        }
      }
    }
  };

  const _anchorLocalTmp = new THREE.Vector3();
  const _topPosTmp = new THREE.Vector3();
  const _topQuatTmp = new THREE.Quaternion();
  const _topScaleTmp = new THREE.Vector3();
  const _topMatTmp = new THREE.Matrix4();

  const getAnchorLocal: CardBox3DHandle['getAnchorLocal'] = (out) => {
    boxPivot.updateMatrix();
    _anchorLocalTmp.set(0, topCardBaseY + 2.4, 0).applyMatrix4(boxPivot.matrix);
    return out.copy(_anchorLocalTmp);
  };

  const getTopCardTransformLocal: CardBox3DHandle['getTopCardTransformLocal'] = (
    outPos,
    outQuat
  ) => {
    boxPivot.updateMatrix();
    stackGroup.updateMatrix();
    topCardHolder.updateMatrix();
    _topMatTmp
      .copy(boxPivot.matrix)
      .multiply(stackGroup.matrix)
      .multiply(topCardHolder.matrix);
    _topMatTmp.decompose(_topPosTmp, _topQuatTmp, _topScaleTmp);
    outPos.copy(_topPosTmp);
    outQuat.copy(_topQuatTmp);
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    group,
    hitMesh,
    getAnchorLocal,
    getTopCardTransformLocal,
    triggerPickAnimation,
    triggerRoundGrantAnimation,
    syncBox,
    update,
    dispose,
  };
}

/**
 * Pooled 3D flying cards launched when the player picks a card from the Card Box
 * and sends it arcing smoothly into the target slot of FloatingBrassRuneCardRack.
 */
export function createCardPickFlightPool(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4
): CardPickFlightPoolHandle {
  const group = new THREE.Group();
  group.name = 'CardPickFlightPool';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const FLIGHT_CARD_HEIGHT = 20.5;
  const FLIGHT_CARD_DEPTH_SCALE = 0.35;
  const geoList: THREE.BufferGeometry[] = [];
  const cardGeoByClass = buildVoxelCardGeometryByClass(FLIGHT_CARD_HEIGHT, geoList, {
    depthScale: FLIGHT_CARD_DEPTH_SCALE,
  });
  for (const g of geoList) track(g);

  const voxelShowcaseMats = getSharedUnitShowcaseMaterials(maxAnisotropy);
  const defaultGeo = cardGeoByClass['makers:1'];
  const portraitImgCache = new Map<string, HTMLImageElement>();

  interface FlightSlot {
    active: boolean;
    handIndex: number;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    midPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startQuat: THREE.Quaternion;
    midQuat: THREE.Quaternion;
    endQuat: THREE.Quaternion;
    holder: THREE.Group;
    pbrMesh: THREE.Mesh;
    emissiveMesh: THREE.Mesh;
    faceMesh: THREE.Mesh;
    faceMat: THREE.MeshBasicMaterial;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture | null;
    renderedUnitId: BattleCardId | null;
    renderedPortraitUrl: string | null;
  }

  const MAX_FLIGHT_SLOTS = 5;
  const slots: FlightSlot[] = [];

  for (let i = 0; i < MAX_FLIGHT_SLOTS; i++) {
    const holder = new THREE.Group();
    holder.name = `PickFlightCard_${i}`;
    holder.visible = false;
    group.add(holder);

    const pbrMesh = new THREE.Mesh(defaultGeo.pbr ?? EMPTY_BOX_GEO, voxelShowcaseMats[0]);
    pbrMesh.castShadow = castShadow;
    pbrMesh.receiveShadow = receiveShadow;

    const emissiveMesh = new THREE.Mesh(
      defaultGeo.emissive ?? EMPTY_BOX_GEO,
      voxelShowcaseMats[1]
    );

    const canvas =
      typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement);
    if (typeof document !== 'undefined') {
      canvas.width = 256;
      canvas.height = 356;
    }
    const tex =
      typeof document !== 'undefined' ? track(new THREE.CanvasTexture(canvas)) : null;
    if (tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.max(1, maxAnisotropy);
    }

    const faceMat = track(
      new THREE.MeshBasicMaterial({
        ...(tex ? { map: tex } : { color: 0x241910 }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const faceMesh = new THREE.Mesh(defaultGeo.faceGeo, faceMat);
    faceMesh.position.set(0, 0, defaultGeo.faceZ + 0.03);
    holder.add(pbrMesh, emissiveMesh, faceMesh);

    slots.push({
      active: false,
      handIndex: -1,
      elapsed: 0,
      duration: 0.44,
      startPos: new THREE.Vector3(),
      midPos: new THREE.Vector3(),
      endPos: new THREE.Vector3(),
      startQuat: new THREE.Quaternion(),
      midQuat: new THREE.Quaternion(),
      endQuat: new THREE.Quaternion(),
      holder,
      pbrMesh,
      emissiveMesh,
      faceMesh,
      faceMat,
      canvas,
      tex,
      renderedUnitId: null,
      renderedPortraitUrl: null,
    });
  }

  const paintFlightSlot = (slot: FlightSlot, unitId: BattleCardId, portraitUrl: string | null) => {
    const classKey = getBattleCardClassKey(unitId);
    const geoSet = cardGeoByClass[`${classKey}:1`];
    slot.pbrMesh.geometry = geoSet.pbr ?? EMPTY_BOX_GEO;
    slot.emissiveMesh.geometry = geoSet.emissive ?? EMPTY_BOX_GEO;
    slot.faceMesh.position.set(0, 0, geoSet.faceZ + 0.03);

    let portraitImg: HTMLImageElement | null = null;
    if (portraitUrl && typeof Image !== 'undefined') {
      portraitImg = portraitImgCache.get(portraitUrl) ?? null;
      if (!portraitImg) {
        portraitImg = new Image();
        portraitImg.src = portraitUrl;
        portraitImg.onload = () => {
          if (slot.tex && slot.renderedUnitId === unitId) {
            paintVoxelCardFaceCanvas(slot.canvas, unitId, {
              portraitImg,
              highlighted: true,
              showClassBadge: true,
            });
            slot.tex.needsUpdate = true;
          }
        };
        portraitImgCache.set(portraitUrl, portraitImg);
      }
    }

    if (typeof document !== 'undefined' && slot.tex) {
      paintVoxelCardFaceCanvas(slot.canvas, unitId, {
        portraitImg,
        highlighted: true,
        showClassBadge: true,
      });
      slot.tex.needsUpdate = true;
    }
  };

  const _tiltEulerTmp = new THREE.Euler();
  const _tiltQuatTmp = new THREE.Quaternion();
  const _spinQuatTmp = new THREE.Quaternion();
  const _spinAxis = new THREE.Vector3(0, 0, 1);

  const launch: CardPickFlightPoolHandle['launch'] = (
    unitId,
    handIndex,
    startPosLocal,
    startQuatLocal,
    endPosLocal,
    endQuatLocal,
    portraitUrls,
    durationSec = 0.44
  ) => {
    let slot =
      slots.find((s) => s.active && s.handIndex === handIndex) ??
      slots.find((s) => !s.active);
    if (!slot) {
      slot = slots.reduce((best, curr) =>
        curr.elapsed / curr.duration > best.elapsed / best.duration ? curr : best
      );
    }

    slot.active = true;
    slot.handIndex = handIndex;
    slot.elapsed = 0;
    slot.duration = Math.max(0.05, durationSec);
    slot.startPos.copy(startPosLocal);
    slot.endPos.copy(endPosLocal);
    slot.midPos
      .copy(startPosLocal)
      .lerp(endPosLocal, 0.46)
      .addScaledVector(_spinAxis, 0);
    slot.midPos.x += 7.5;
    slot.midPos.y = Math.max(startPosLocal.y, endPosLocal.y) + 21.5;

    slot.startQuat.copy(startQuatLocal);
    slot.endQuat.copy(endQuatLocal);
    _tiltEulerTmp.set(0.24, 0.14, 0.08, 'YXZ');
    _tiltQuatTmp.setFromEuler(_tiltEulerTmp);
    slot.midQuat.copy(endQuatLocal).multiply(_tiltQuatTmp);

    const portraitUrl = portraitUrls?.[unitId] ?? null;
    if (slot.renderedUnitId !== unitId || slot.renderedPortraitUrl !== portraitUrl) {
      slot.renderedUnitId = unitId;
      slot.renderedPortraitUrl = portraitUrl;
      paintFlightSlot(slot, unitId, portraitUrl);
    }

    slot.holder.position.copy(slot.startPos);
    slot.holder.quaternion.copy(slot.startQuat);
    slot.holder.scale.setScalar(1);
    slot.holder.visible = true;
  };

  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();

  const update: CardPickFlightPoolHandle['update'] = (dt, onLanded) => {
    const stepDt = Math.max(0, dt);
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      slot.elapsed += stepDt;
      const rawU = Math.min(1, slot.elapsed / slot.duration);
      const t = rawU * rawU * rawU * (rawU * (rawU * 6 - 15) + 10);
      const invT = 1 - t;

      // Quadratic Bezier arc from chest top -> elevated apex -> target rack slot
      _p0.copy(slot.startPos).multiplyScalar(invT * invT);
      _p1.copy(slot.midPos).multiplyScalar(2 * invT * t);
      slot.holder.position
        .copy(_p0)
        .add(_p1)
        .addScaledVector(slot.endPos, t * t);

      // Two-stage quaternion slerp (flat box -> viewer-facing apex -> rack rest pose)
      if (t < 0.45) {
        const k = t / 0.45;
        slot.holder.quaternion.copy(slot.startQuat).slerp(slot.midQuat, k * (2 - k));
      } else {
        const k = (t - 0.45) / 0.55;
        slot.holder.quaternion.copy(slot.midQuat).slerp(slot.endQuat, k * k * (3 - 2 * k));
      }

      const flourishSpin = Math.sin(rawU * Math.PI) * 0.14;
      _spinQuatTmp.setFromAxisAngle(_spinAxis, flourishSpin);
      slot.holder.quaternion.multiply(_spinQuatTmp);
      slot.holder.scale.setScalar(1 + Math.sin(rawU * Math.PI) * 0.14);

      if (rawU >= 1) {
        const landedIdx = slot.handIndex;
        slot.active = false;
        slot.holder.visible = false;
        slot.holder.scale.setScalar(1);
        onLanded?.(landedIdx, slot.endPos);
      }
    }
  };

  const hasActiveFlights: CardPickFlightPoolHandle['hasActiveFlights'] = () =>
    slots.some((s) => s.active);

  const clear: CardPickFlightPoolHandle['clear'] = () => {
    for (let i = 0; i < slots.length; i++) {
      slots[i].active = false;
      slots[i].holder.visible = false;
    }
  };

  const dispose: CardPickFlightPoolHandle['dispose'] = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    group,
    launch,
    update,
    hasActiveFlights,
    clear,
    dispose,
  };
}
