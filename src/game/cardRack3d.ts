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

export const CARD_RACK_LOCAL_X = -137.75;
export const CARD_RACK_LOCAL_Z = -115.0;
export const CARD_RACK_SLOT_COUNT = 5;
const RACK_CARD_HEIGHT = 20.0;
const RACK_CARD_WIDTH = RACK_CARD_HEIGHT * (VOXEL_CARD_COLS / VOXEL_CARD_ROWS); // ~14.67
const RACK_CARD_STEP_X = 15.8; // clean breathing room between adjacent cards without crowding
const RACK_CARD_DEPTH_SCALE = 0.36;

export interface CardRack3DHandle {
  group: THREE.Group;
  cardHitMeshes: THREE.Mesh[];
  getCardHitIndex: (obj: THREE.Object3D) => number | null;
  getCardAnchorLocal: (index: number, out: THREE.Vector3) => THREE.Vector3;
  getCardRestTransformLocal: (
    index: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion
  ) => void;
  syncHand: (
    unitIds: readonly (BattleCardId | null)[],
    portraitUrls?: Partial<Record<BattleCardId, string>>,
    highlightedIndex?: number | null,
    hiddenIndices?: number | readonly number[] | null,
    cardCodes?: readonly (string | null)[] | null
  ) => void;
  update: (
    elapsed: number,
    hoveredIndex: number | null,
    selectedIndex: number | null,
    dt?: number
  ) => void;
  dispose: () => void;
}

const EMPTY_RACK_GEO = new THREE.BufferGeometry();

/**
 * Floating Horizontal Carved Board Container that hovers above the table front edge
 * directly below the 4x4 Card Slots and stacks the player's 5 cards horizontally facing the player.
 */
export function createCardRack3D(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4
): CardRack3DHandle {
  const group = new THREE.Group();
  group.name = 'FloatingBrassRuneCardRack';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const woodDeep = 0x22120a;
  const woodDark = 0x3a2013;
  const woodWarm = 0x5c341f;
  const slateBed = 0x131b24;
  const brassDark = 0x8f6626;
  const brassGold = 0xe0b354;
  const brassBright = 0xf4cf76;
  const tealGlow = 0x4de0dc;
  const goldGlow = 0xffe48f;

  // cardTrayPivot has rotation.y = +PI/2, so rotating -PI/2 + 0.46 angles the left-corner rack gently inward toward the player.
  const baseHoverY = TABLE_TOP_Y + 11.2; // -9.50
  const floatingBoardPivot = new THREE.Group();
  floatingBoardPivot.name = 'FloatingCardBoardContainer';
  floatingBoardPivot.position.set(CARD_RACK_LOCAL_X, baseHoverY, CARD_RACK_LOCAL_Z);
  floatingBoardPivot.rotation.set(0, -Math.PI / 2 + 0.46, 0, 'YXZ');
  group.add(floatingBoardPivot);

  // Tilt the floating board backward (-X rotation) so its front face aims squarely at the overhead Slots POV camera
  const boardTiltGroup = new THREE.Group();
  boardTiltGroup.name = 'FloatingCardBoardTilt';
  boardTiltGroup.rotation.set(-0.96, 0, 0, 'YXZ');
  floatingBoardPivot.add(boardTiltGroup);

  const boardW = 84.0;
  const boardH = 25.0;
  const boardBackZ = -0.5;

  const boardSpecs: ColoredBoxSpec[] = [
    // Deep kamagong rear backboard housing
    {
      x: 0,
      y: 0,
      z: boardBackZ,
      sx: boardW,
      sy: boardH,
      sz: 1.6,
      color: woodDeep,
    },
    // Recessed dark velvet/slate deck tray bed
    {
      x: 0,
      y: 0.2,
      z: boardBackZ + 0.9,
      sx: boardW - 6.0,
      sy: boardH - 3.6,
      sz: 0.45,
      color: slateBed,
    },
    // Top & bottom carved narra frame rails
    {
      x: 0,
      y: boardH * 0.5 - 1.1,
      z: boardBackZ + 1.05,
      sx: boardW + 1.4,
      sy: 2.2,
      sz: 2.0,
      color: woodWarm,
    },
    {
      x: 0,
      y: -(boardH * 0.5 - 1.1),
      z: boardBackZ + 2.7,
      sx: boardW + 1.6,
      sy: 2.2,
      sz: 6.4,
      color: woodDark,
    },
    // Raised front catch-lip along the bottom shelf so the horizontal stacked deck rests snugly inside
    {
      x: 0,
      y: -(boardH * 0.5 - 2.35),
      z: boardBackZ + 5.65,
      sx: boardW - 2.4,
      sy: 1.35,
      sz: 1.15,
      color: brassDark,
    },
    {
      x: 0,
      y: -(boardH * 0.5 - 3.08),
      z: boardBackZ + 5.72,
      sx: boardW - 4.0,
      sy: 0.45,
      sz: 0.9,
      color: brassBright,
    },
    // Left & right sculpted bookend side walls containing the horizontal stack
    {
      x: -(boardW * 0.5 - 1.2),
      y: 0,
      z: boardBackZ + 2.2,
      sx: 2.6,
      sy: boardH - 1.2,
      sz: 4.8,
      color: woodWarm,
    },
    {
      x: boardW * 0.5 - 1.2,
      y: 0,
      z: boardBackZ + 2.2,
      sx: 2.6,
      sy: boardH - 1.2,
      sz: 4.8,
      color: woodWarm,
    },
    // Brass inlaid top crest plate & corner scroll caps
    {
      x: 0,
      y: boardH * 0.5 - 0.15,
      z: boardBackZ + 1.35,
      sx: 24.0,
      sy: 1.15,
      sz: 2.2,
      color: brassGold,
    },
    {
      x: -(boardW * 0.5 - 1.2),
      y: boardH * 0.5 - 1.1,
      z: boardBackZ + 2.2,
      sx: 3.4,
      sy: 3.0,
      sz: 2.4,
      color: brassBright,
    },
    {
      x: boardW * 0.5 - 1.2,
      y: boardH * 0.5 - 1.1,
      z: boardBackZ + 2.2,
      sx: 3.4,
      sy: 3.0,
      sz: 2.4,
      color: brassBright,
    },
    {
      x: -(boardW * 0.5 - 1.2),
      y: -(boardH * 0.5 - 1.1),
      z: boardBackZ + 2.6,
      sx: 3.4,
      sy: 3.0,
      sz: 6.2,
      color: brassDark,
    },
    {
      x: boardW * 0.5 - 1.2,
      y: -(boardH * 0.5 - 1.1),
      z: boardBackZ + 2.6,
      sx: 3.4,
      sy: 3.0,
      sz: 6.2,
      color: brassDark,
    },
  ];

  const boardGlowSpecs: ColoredBoxSpec[] = [
    // Subtle levitation rune strip along underside & shelf rim
    {
      x: 0,
      y: -(boardH * 0.5 + 0.1),
      z: boardBackZ + 1.4,
      sx: boardW - 14.0,
      sy: 0.45,
      sz: 2.4,
      color: tealGlow,
    },
    {
      x: 0,
      y: boardH * 0.5 - 2.35,
      z: boardBackZ + 1.22,
      sx: boardW - 10.0,
      sy: 0.35,
      sz: 0.4,
      color: goldGlow,
    },
    // Side corner magic gems
    {
      x: -(boardW * 0.5 - 1.2),
      y: boardH * 0.5 - 1.1,
      z: boardBackZ + 3.55,
      sx: 1.3,
      sy: 1.3,
      sz: 0.65,
      color: tealGlow,
    },
    {
      x: boardW * 0.5 - 1.2,
      y: boardH * 0.5 - 1.1,
      z: boardBackZ + 3.55,
      sx: 1.3,
      sy: 1.3,
      sz: 0.65,
      color: tealGlow,
    },
  ];

  const boardMeshGeo = track(mergeBoxSpecsToGeometry(boardSpecs));
  const boardMeshMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.32,
    })
  );
  const boardMesh = new THREE.Mesh(boardMeshGeo, boardMeshMat);
  boardMesh.name = 'FloatingBoardContainerMesh';
  boardMesh.castShadow = castShadow;
  boardMesh.receiveShadow = receiveShadow;
  boardTiltGroup.add(boardMesh);

  const boardGlowGeo = track(mergeBoxSpecsToGeometry(boardGlowSpecs));
  const boardGlowMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    })
  );
  const boardGlowMesh = new THREE.Mesh(boardGlowGeo, boardGlowMat);
  boardGlowMesh.name = 'FloatingBoardContainerRunes';
  boardTiltGroup.add(boardGlowMesh);

  const voxelShowcaseMats = getSharedUnitShowcaseMaterials(maxAnisotropy);
  const geoDisposeList: THREE.BufferGeometry[] = [];
  const cardGeoByClass = buildVoxelCardGeometryByClass(RACK_CARD_HEIGHT, geoDisposeList, {
    depthScale: RACK_CARD_DEPTH_SCALE,
  });
  for (const g of geoDisposeList) {
    track(g);
  }
  const defaultCardGeo = cardGeoByClass['makers:0'];

  // Slim hit collider matching stacked card depth so top cards reliably intercept rays first
  const cardHitGeo = track(new THREE.BoxGeometry(RACK_CARD_WIDTH, RACK_CARD_HEIGHT, 0.9));
  const cardHitMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );

  const cardHitMeshes: THREE.Mesh[] = [];
  const hitMeshToIndex = new Map<THREE.Object3D, number>();
  const portraitImgCache = new Map<string, HTMLImageElement>();

  interface RackSlotNode {
    index: number;
    restX: number;
    restY: number;
    restZ: number;
    restRotY: number;
    restRotZ: number;
    cardHolder: THREE.Group;
    pbrMesh: THREE.Mesh;
    emissiveMesh: THREE.Mesh;
    faceMesh: THREE.Mesh;
    faceMat: THREE.MeshBasicMaterial;
    hitMesh: THREE.Mesh;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture | null;
    renderedUnitId: BattleCardId | null;
    renderedHighlighted: boolean;
    renderedPortraitUrl: string | null;
    renderedCardCode: string | null;
    visibleInHand: boolean;
    currentLift: number;
  }

  const slotNodes: RackSlotNode[] = [];

  for (let i = 0; i < CARD_RACK_SLOT_COUNT; i++) {
    const offsetIdx = i - (CARD_RACK_SLOT_COUNT - 1) * 0.5; // -2 .. +2
    const restX = offsetIdx * RACK_CARD_STEP_X;
    // Clean, tidy flat-aligned 5-card row matching sketch
    const restY = 0.35;
    const restZ = 1.25;
    const restRotY = 0;
    const restRotZ = 0;

    const cardHolder = new THREE.Group();
    cardHolder.name = `RackCardHolder_${i}`;
    cardHolder.position.set(restX, restY, restZ);
    cardHolder.rotation.set(0, restRotY, restRotZ, 'YXZ');
    boardTiltGroup.add(cardHolder);

    const pbrMesh = new THREE.Mesh(
      defaultCardGeo.pbr ?? EMPTY_RACK_GEO,
      voxelShowcaseMats[0]
    );
    pbrMesh.name = `RackCard_${i}_PBR`;
    pbrMesh.castShadow = castShadow;
    pbrMesh.receiveShadow = receiveShadow;

    const emissiveMesh = new THREE.Mesh(
      defaultCardGeo.emissive ?? EMPTY_RACK_GEO,
      voxelShowcaseMats[1]
    );
    emissiveMesh.name = `RackCard_${i}_Emissive`;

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
    const faceMesh = new THREE.Mesh(defaultCardGeo.faceGeo, faceMat);
    faceMesh.name = `RackCardFace_${i}`;
    faceMesh.position.set(0, 0, defaultCardGeo.faceZ + 0.03);

    const hitMesh = new THREE.Mesh(cardHitGeo, cardHitMat);
    hitMesh.name = `RackCardHit_${i}`;
    hitMesh.position.set(0, 0, 0.2);

    cardHolder.add(pbrMesh, emissiveMesh, faceMesh, hitMesh);
    cardHitMeshes.push(hitMesh);
    hitMeshToIndex.set(hitMesh, i);

    slotNodes.push({
      index: i,
      restX,
      restY,
      restZ,
      restRotY,
      restRotZ,
      cardHolder,
      pbrMesh,
      emissiveMesh,
      faceMesh,
      faceMat,
      hitMesh,
      canvas,
      tex,
      renderedUnitId: null,
      renderedHighlighted: false,
      renderedPortraitUrl: null,
      renderedCardCode: null,
      visibleInHand: false,
      currentLift: 0,
    });
  }

  const hiddenSet = new Set<number>();
  const syncHand: CardRack3DHandle['syncHand'] = (
    unitIds,
    portraitUrls,
    highlightedIndex = null,
    hiddenIndices = null,
    cardCodes = null
  ) => {
    hiddenSet.clear();
    if (typeof hiddenIndices === 'number') {
      hiddenSet.add(hiddenIndices);
    } else if (hiddenIndices) {
      for (let k = 0; k < hiddenIndices.length; k++) {
        hiddenSet.add(hiddenIndices[k]);
      }
    }
    for (let i = 0; i < slotNodes.length; i++) {
      const node = slotNodes[i];
      const unitId = unitIds[i];
      if (!unitId || hiddenSet.has(i)) {
        node.visibleInHand = false;
        node.cardHolder.visible = false;
        node.hitMesh.visible = false;
        if (!unitId) {
          node.renderedUnitId = null;
          node.renderedHighlighted = false;
          node.renderedPortraitUrl = null;
          node.renderedCardCode = null;
        }
        continue;
      }

      node.visibleInHand = true;
      node.cardHolder.visible = true;
      node.hitMesh.visible = true;
      const isHighlighted = highlightedIndex === i;
      const cardCode = cardCodes?.[i] ?? null;

      const portraitUrl = portraitUrls?.[unitId] ?? null;
      let portraitImg: HTMLImageElement | null = null;
      if (portraitUrl && typeof Image !== 'undefined') {
        portraitImg = portraitImgCache.get(portraitUrl) ?? null;
        if (!portraitImg) {
          portraitImg = new Image();
          portraitImg.src = portraitUrl;
          portraitImg.onload = () => {
            if (node.tex && node.renderedUnitId === unitId) {
              paintVoxelCardFaceCanvas(node.canvas, unitId, {
                portraitImg,
                highlighted: node.renderedHighlighted,
                showClassBadge: true,
                cardCode: node.renderedCardCode ?? undefined,
              });
              node.tex.needsUpdate = true;
            }
          };
          portraitImgCache.set(portraitUrl, portraitImg);
        }
      }

      if (
        node.renderedUnitId !== unitId ||
        node.renderedHighlighted !== isHighlighted ||
        node.renderedPortraitUrl !== portraitUrl ||
        node.renderedCardCode !== cardCode
      ) {
        const classKey = getBattleCardClassKey(unitId);
        const geoSet = cardGeoByClass[`${classKey}:${isHighlighted ? 1 : 0}`];
        node.pbrMesh.geometry = geoSet.pbr ?? EMPTY_RACK_GEO;
        node.emissiveMesh.geometry = geoSet.emissive ?? EMPTY_RACK_GEO;
        if (typeof document !== 'undefined' && node.tex) {
          paintVoxelCardFaceCanvas(node.canvas, unitId, {
            portraitImg,
            highlighted: isHighlighted,
            showClassBadge: true,
            cardCode: cardCode ?? undefined,
          });
          node.tex.needsUpdate = true;
        }
        node.renderedUnitId = unitId;
        node.renderedHighlighted = isHighlighted;
        node.renderedPortraitUrl = portraitUrl;
        node.renderedCardCode = cardCode;
      }
    }
  };

  const update: CardRack3DHandle['update'] = (
    elapsed,
    hoveredIndex,
    _selectedIndex,
    dt = 1 / 60
  ) => {
    const stepDt = Math.max(0, Math.min(0.1, dt));
    const liftAlpha = stepDt > 0 ? 1 - Math.exp(-18 * stepDt) : 0;
    const hoverBob = Math.sin(elapsed * 2.0) * 0.45;
    floatingBoardPivot.position.y = baseHoverY + hoverBob;
    boardGlowMat.opacity = 0.72 + 0.22 * Math.sin(elapsed * 2.5);

    for (let i = 0; i < slotNodes.length; i++) {
      const node = slotNodes[i];
      const isHovered = hoveredIndex === i && node.visibleInHand;
      const targetLift = isHovered ? 1 : 0;
      if (Math.abs(targetLift - node.currentLift) < 0.002) {
        node.currentLift = targetLift;
      } else {
        node.currentLift += (targetLift - node.currentLift) * liftAlpha;
      }

      if (node.visibleInHand) {
        // Hovered card rises cleanly out of the horizontal stack toward the player without clipping neighbors
        node.cardHolder.position.set(
          node.restX,
          node.restY + node.currentLift * 2.6,
          node.restZ + node.currentLift * 3.8
        );
        node.cardHolder.rotation.set(
          node.currentLift * 0.08,
          node.restRotY * (1 - node.currentLift),
          node.restRotZ * (1 - node.currentLift),
          'YXZ'
        );
        node.cardHolder.scale.setScalar(1 + node.currentLift * 0.09);
      }
    }
  };

  const getCardHitIndex = (obj: THREE.Object3D): number | null => hitMeshToIndex.get(obj) ?? null;

  const _anchorTmp = new THREE.Vector3();
  const _restMatTmp = new THREE.Matrix4();
  const _restEulerTmp = new THREE.Euler();
  const _restScaleTmp = new THREE.Vector3();
  const getCardAnchorLocal = (index: number, out: THREE.Vector3): THREE.Vector3 => {
    const node = slotNodes[index] ?? slotNodes[0];
    floatingBoardPivot.updateMatrix();
    boardTiltGroup.updateMatrix();
    _anchorTmp
      .set(node.restX, node.restY + 0.5, node.restZ + 0.4)
      .applyMatrix4(boardTiltGroup.matrix)
      .applyMatrix4(floatingBoardPivot.matrix);
    return out.copy(_anchorTmp);
  };

  const getCardRestTransformLocal: CardRack3DHandle['getCardRestTransformLocal'] = (
    index,
    outPos,
    outQuat
  ) => {
    const node = slotNodes[index] ?? slotNodes[0];
    floatingBoardPivot.updateMatrix();
    boardTiltGroup.updateMatrix();
    _restEulerTmp.set(0, node.restRotY, node.restRotZ, 'YXZ');
    outQuat.setFromEuler(_restEulerTmp);
    _restScaleTmp.set(1, 1, 1);
    _anchorTmp.set(node.restX, node.restY, node.restZ);
    _restMatTmp.compose(_anchorTmp, outQuat, _restScaleTmp);
    _restMatTmp.premultiply(boardTiltGroup.matrix);
    _restMatTmp.premultiply(floatingBoardPivot.matrix);
    _restMatTmp.decompose(outPos, outQuat, _restScaleTmp);
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    group,
    cardHitMeshes,
    getCardHitIndex,
    getCardAnchorLocal,
    getCardRestTransformLocal,
    syncHand,
    update,
    dispose,
  };
}
