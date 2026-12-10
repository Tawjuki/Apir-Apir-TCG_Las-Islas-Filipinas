import * as THREE from 'three';
import {
  DROP_ZONE_SLOTS_PER_SECTION,
  type CardDropZoneSlot,
} from './laneBattle';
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

const INCH = 9.0;

// 3 transparent Deployment Zones with 3" length (Z) x 9.5" height (X) proportions on the tabletop
export const DROP_ZONE_AREA_COUNT = 3;
export const DROP_ZONE_LOCAL_MIN_X = -180.5;
export const DROP_ZONE_LOCAL_MAX_X = -95.0;
export const DROP_ZONE_LOCAL_HALF_Z = 56.0;
export const DROP_ZONE_DECK_TOP_Y = TABLE_TOP_Y + 0.08; // -20.62
export const DROP_ZONE_CARD_SURFACE_Y = DROP_ZONE_DECK_TOP_Y + 0.44; // -20.18
export const DROP_ZONE_UNIT_STAND_Y = TABLE_TOP_Y + 0.38; // -20.32

const AREA_CENTERS_Z = [-42.0, 0.0, 42.0] as const;
const AREA_LENGTH_X = 9.5 * INCH; // 85.5 (9.5 inches tall)
const AREA_WIDTH_Z = 3.0 * INCH; // 27.0 (3.0 inches wide)

const MARGIN_TOP_BOTTOM = 0.75 * INCH; // 6.75 (0.75" bottom & above margins)
const MARGIN_LEFT_RIGHT = 0.25 * INCH; // 2.25 (0.25" left & right margins)
const SLOT_SPACING = 0.5 * INCH; // 4.50 (0.50" spacing between slots/rows/columns)

// Portrait Unit + Food/Tool shared slot: 1.00" wide x 2.00" tall
// Inside the 2.00" slot, Unit card spans 0.00" to 1.50", and Food/Tool card spans 0.50" to 2.00" above it.
export const PORTRAIT_OUTLINE_WIDTH_Z =
  (AREA_WIDTH_Z - MARGIN_LEFT_RIGHT * 2 - SLOT_SPACING) * 0.5; // 9.0 (1.00")
export const PORTRAIT_OUTLINE_HEIGHT_X = 1.5 * INCH; // 13.5 (1.50")
const SHARED_UNIT_SLOT_HEIGHT_X = 2.0 * INCH; // 18.0 (2.00")
const PORTRAIT_COL_OFFSET_Z = (PORTRAIT_OUTLINE_WIDTH_Z + SLOT_SPACING) * 0.5; // 6.75 (0.75")
const TOOL_FOOD_ABOVE_DX = 0.5 * INCH; // 4.50 (0.50" offset so 0.5" to 2.0" sits above 0" to 1.5")
const TOOL_FOOD_LAYER_Y = 0.46; // Elevated cleanly above the Unit card thickness along +Y

// Landscape Maker (above bottom margin) & Mythical (below top margin) slots, centered horizontally
export const LANDSCAPE_OUTLINE_HEIGHT_X =
  (AREA_LENGTH_X -
    MARGIN_TOP_BOTTOM * 2 -
    SHARED_UNIT_SLOT_HEIGHT_X * 2 -
    SLOT_SPACING * 3) *
  0.5; // 11.25 (1.25")
export const LANDSCAPE_OUTLINE_WIDTH_Z =
  LANDSCAPE_OUTLINE_HEIGHT_X * (VOXEL_CARD_ROWS / VOXEL_CARD_COLS); // ~15.22

const OUTLINE_BORDER_THICK = 0.42;

// Vertically positioned from bottom (-180.5) to top (-95.0) inside the 9.5" deployment zone
const MAKER_ROW_X =
  DROP_ZONE_LOCAL_MIN_X + MARGIN_TOP_BOTTOM + LANDSCAPE_OUTLINE_HEIGHT_X * 0.5; // -168.125
const UNIT_ROW_BOTTOM_BASE_X =
  DROP_ZONE_LOCAL_MIN_X + MARGIN_TOP_BOTTOM + LANDSCAPE_OUTLINE_HEIGHT_X + SLOT_SPACING; // -158.00
const UNIT_ROW_TOP_BASE_X =
  UNIT_ROW_BOTTOM_BASE_X + SHARED_UNIT_SLOT_HEIGHT_X + SLOT_SPACING; // -135.50
const MYTHICAL_ROW_X =
  DROP_ZONE_LOCAL_MAX_X - MARGIN_TOP_BOTTOM - LANDSCAPE_OUTLINE_HEIGHT_X * 0.5; // -107.375

export type DropZoneSlotCategory = 'mythical' | 'maker' | 'unit' | 'tool_food';

export interface DropZoneIslandTheme {
  label: string;
  accentHex: string;
}

export interface DropZoneSlotAnchor {
  sectionIndex: number;
  slotIndex: number;
  localX: number;
  localY: number;
  localZ: number;
}

export interface CardDropZone3DHandle {
  group: THREE.Group;
  slotHitMeshes: THREE.Mesh[];
  getSlotHitInfo: (mesh: THREE.Object3D) => { sectionIndex: number; slotIndex: number } | null;
  getSlotAnchor: (sectionIndex: number, slotIndex: number) => DropZoneSlotAnchor;
  setIslandThemes?: (islands: readonly DropZoneIslandTheme[]) => void;
  syncSlots: (
    slots: readonly CardDropZoneSlot[],
    portraitUrls?: Partial<Record<BattleCardId, string>>,
    options?: { keepDeployedActive?: boolean }
  ) => void;
  setHighlightState: (opts: {
    acceptingCardDrop: boolean;
    alwaysShowSlotOutlines?: boolean;
    activeCardCategory?: DropZoneSlotCategory | null;
    hoveredSlot: { sectionIndex: number; slotIndex: number } | null;
    pickedSlot: { sectionIndex: number; slotIndex: number } | null;
    elapsed: number;
    dt?: number;
  }) => void;
  dispose: () => void;
}

function slotKey(sectionIndex: number, slotIndex: number): string {
  return `${sectionIndex}:${slotIndex}`;
}

function addOutlineRectSpecs(
  specs: ColoredBoxSpec[],
  x: number,
  y: number,
  z: number,
  sx: number,
  sz: number,
  thickness: number,
  height: number,
  color: number
): void {
  specs.push(
    { x: x + (sx - thickness) * 0.5, y, z, sx: thickness, sy: height, sz, color },
    { x: x - (sx - thickness) * 0.5, y, z, sx: thickness, sy: height, sz, color },
    {
      x,
      y,
      z: z - (sz - thickness) * 0.5,
      sx: Math.max(0.2, sx - thickness * 2),
      sy: height,
      sz: thickness,
      color,
    },
    {
      x,
      y,
      z: z + (sz - thickness) * 0.5,
      sx: Math.max(0.2, sx - thickness * 2),
      sy: height,
      sz: thickness,
      color,
    }
  );
}

function buildHollowOutlineGeometry(
  sx: number,
  sz: number,
  thickness: number,
  height: number,
  color: number
): THREE.BufferGeometry {
  const specs: ColoredBoxSpec[] = [];
  addOutlineRectSpecs(specs, 0, 0, 0, sx, sz, thickness, height, color);
  return mergeBoxSpecsToGeometry(specs);
}

const CATEGORY_COLORS: Record<DropZoneSlotCategory, number> = {
  mythical: 0xe87d38, // Orange
  maker: 0x42c985, // Green
  unit: 0x0b0e14, // Black
  tool_food: 0xf4f6fa, // White
};

const EMPTY_SLOT_VOXEL_GEO = new THREE.BufferGeometry();

export function createCardDropZone3D(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4
): CardDropZone3DHandle {
  const group = new THREE.Group();
  group.name = 'MinimalDeploymentZones3D';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Only the rectangular outer outline of each of the 3 Deployment Zones is permanently visible
  const outerFrameSpecs: ColoredBoxSpec[] = [];
  const areaCenterX = (DROP_ZONE_LOCAL_MIN_X + DROP_ZONE_LOCAL_MAX_X) * 0.5; // -137.75

  for (let col = 0; col < DROP_ZONE_AREA_COUNT; col++) {
    addOutlineRectSpecs(
      outerFrameSpecs,
      areaCenterX,
      TABLE_TOP_Y + 0.08,
      AREA_CENTERS_Z[col],
      AREA_LENGTH_X,
      AREA_WIDTH_Z,
      0.5,
      0.14,
      0xd4a853
    );
  }

  const outerFrameGeo = track(mergeBoxSpecsToGeometry(outerFrameSpecs));
  const outerFrameMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.3,
    })
  );
  const outerFrameMesh = new THREE.Mesh(outerFrameGeo, outerFrameMat);
  outerFrameMesh.castShadow = castShadow;
  outerFrameMesh.receiveShadow = receiveShadow;
  group.add(outerFrameMesh);

  // Portrait outline & hit/highlight geometries for Unit (0..1.5") and Food/Tool (0.5..2.0") cards
  const portraitOutlineGeo = track(
    buildHollowOutlineGeometry(
      PORTRAIT_OUTLINE_HEIGHT_X,
      PORTRAIT_OUTLINE_WIDTH_Z,
      OUTLINE_BORDER_THICK,
      0.12,
      0xffffff
    )
  );
  const portraitHitGeo = track(
    new THREE.BoxGeometry(PORTRAIT_OUTLINE_HEIGHT_X + 0.4, 3.6, PORTRAIT_OUTLINE_WIDTH_Z + 0.4)
  );
  const portraitHighlightGeo = track(
    new THREE.PlaneGeometry(PORTRAIT_OUTLINE_WIDTH_Z - 0.5, PORTRAIT_OUTLINE_HEIGHT_X - 0.5)
  );
  portraitHighlightGeo.rotateX(-Math.PI / 2);
  portraitHighlightGeo.rotateY(-Math.PI / 2);

  // Landscape outline & hit/highlight geometries for Maker & Mythical slots
  const landscapeOutlineGeo = track(
    buildHollowOutlineGeometry(
      LANDSCAPE_OUTLINE_HEIGHT_X,
      LANDSCAPE_OUTLINE_WIDTH_Z,
      OUTLINE_BORDER_THICK,
      0.12,
      0xffffff
    )
  );
  const landscapeHitGeo = track(
    new THREE.BoxGeometry(LANDSCAPE_OUTLINE_HEIGHT_X + 0.6, 3.6, LANDSCAPE_OUTLINE_WIDTH_Z + 0.6)
  );
  const landscapeHighlightGeo = track(
    new THREE.PlaneGeometry(LANDSCAPE_OUTLINE_WIDTH_Z - 0.5, LANDSCAPE_OUTLINE_HEIGHT_X - 0.5)
  );
  landscapeHighlightGeo.rotateX(-Math.PI / 2);
  landscapeHighlightGeo.rotateY(-Math.PI / 2);

  const slotHitMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );

  const ringGeo = track(new THREE.RingGeometry(2.6, 3.3, 24));
  ringGeo.rotateX(-Math.PI / 2);

  const voxelGeos: THREE.BufferGeometry[] = [];
  const portraitCardGeoByClass = buildVoxelCardGeometryByClass(
    PORTRAIT_OUTLINE_HEIGHT_X,
    voxelGeos,
    { depthScale: 0.22 }
  );
  const landscapeCardGeoByClass = buildVoxelCardGeometryByClass(
    LANDSCAPE_OUTLINE_WIDTH_Z,
    voxelGeos,
    { depthScale: 0.22 }
  );
  for (const g of voxelGeos) track(g);
  const portraitWidthScale =
    PORTRAIT_OUTLINE_WIDTH_Z / Math.max(0.1, portraitCardGeoByClass['makers:0'].width);
  const voxelShowcaseMats = getSharedUnitShowcaseMaterials(maxAnisotropy);

  const slotAnchors = new Map<string, DropZoneSlotAnchor>();
  const slotHitMeshes: THREE.Mesh[] = [];
  const hitMeshToSlot = new Map<THREE.Object3D, { sectionIndex: number; slotIndex: number }>();

  interface SlotVisualNode {
    sectionIndex: number;
    slotIndex: number;
    slotCategory: DropZoneSlotCategory;
    cardGeoSetByClass: typeof portraitCardGeoByClass;
    anchor: DropZoneSlotAnchor;
    hitMesh: THREE.Mesh;
    outlineMesh: THREE.Mesh;
    outlineMat: THREE.MeshBasicMaterial;
    highlightMesh: THREE.Mesh;
    highlightMat: THREE.MeshBasicMaterial;
    ringMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    cardGroup: THREE.Group;
    cardPbrMesh: THREE.Mesh;
    cardEmissiveMesh: THREE.Mesh;
    cardFaceMesh: THREE.Mesh;
    cardFaceMat: THREE.MeshBasicMaterial;
    cardCanvas: HTMLCanvasElement;
    cardTex: THREE.CanvasTexture;
    renderedUnitId: BattleCardId | null;
    renderedCost: number;
    renderedDeployed: boolean;
    renderedPortraitUrl: string | null;
    renderedCardCode: string | null;
    hoverMix: number;
  }

  const slotNodes: SlotVisualNode[] = [];
  const slotNodeMap = new Map<string, SlotVisualNode>();

  const createSlotNode = (opts: {
    sectionIndex: number;
    slotIndex: number;
    slotCategory: DropZoneSlotCategory;
    centerX: number;
    centerZ: number;
    layerOffsetY?: number;
  }) => {
    const {
      sectionIndex,
      slotIndex,
      slotCategory,
      centerX,
      centerZ,
      layerOffsetY = 0,
    } = opts;

    const isPortrait = slotCategory === 'unit' || slotCategory === 'tool_food';
    const cardGeoSetByClass = isPortrait ? portraitCardGeoByClass : landscapeCardGeoByClass;
    const defaultSlotCardGeo = cardGeoSetByClass['makers:0'];
    const outlineGeo = isPortrait ? portraitOutlineGeo : landscapeOutlineGeo;
    const hitGeo = isPortrait ? portraitHitGeo : landscapeHitGeo;
    const highlightGeo = isPortrait ? portraitHighlightGeo : landscapeHighlightGeo;

    const anchor: DropZoneSlotAnchor = {
      sectionIndex,
      slotIndex,
      localX: centerX,
      localY: DROP_ZONE_UNIT_STAND_Y + layerOffsetY,
      localZ: centerZ,
    };
    slotAnchors.set(slotKey(sectionIndex, slotIndex), anchor);

    const hitMesh = new THREE.Mesh(hitGeo, slotHitMat);
    hitMesh.position.set(centerX, DROP_ZONE_DECK_TOP_Y + 1.8 + layerOffsetY, centerZ);
    hitMesh.visible = false;
    group.add(hitMesh);
    slotHitMeshes.push(hitMesh);
    hitMeshToSlot.set(hitMesh, { sectionIndex, slotIndex });

    const outlineMat = track(
      new THREE.MeshBasicMaterial({
        color: CATEGORY_COLORS[slotCategory],
        transparent: true,
        opacity: slotCategory === 'unit' ? 0.96 : 0.92,
      })
    );
    const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
    outlineMesh.position.set(centerX, TABLE_TOP_Y + 0.1 + layerOffsetY, centerZ);
    outlineMesh.renderOrder = slotCategory === 'tool_food' ? 3 : 2;
    outlineMesh.visible = false; // Hidden until an eligible card is ready to be placed here
    group.add(outlineMesh);

    const highlightMat = track(
      new THREE.MeshBasicMaterial({
        color: CATEGORY_COLORS[slotCategory],
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const highlightMesh = new THREE.Mesh(highlightGeo, highlightMat);
    highlightMesh.position.set(centerX, TABLE_TOP_Y + 0.08 + layerOffsetY, centerZ);
    highlightMesh.renderOrder = slotCategory === 'tool_food' ? 2 : 1;
    highlightMesh.visible = false;
    group.add(highlightMesh);

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf0c86e,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(centerX, DROP_ZONE_DECK_TOP_Y + 0.22 + layerOffsetY, centerZ);
    ringMesh.renderOrder = 4;
    ringMesh.visible = false;
    group.add(ringMesh);

    const cardCanvas =
      typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement);
    if (typeof document !== 'undefined') {
      cardCanvas.width = 256;
      cardCanvas.height = 356;
    }
    const cardTex =
      typeof document !== 'undefined' ? track(new THREE.CanvasTexture(cardCanvas)) : null;
    if (cardTex) {
      cardTex.colorSpace = THREE.SRGBColorSpace;
      cardTex.anisotropy = Math.max(1, maxAnisotropy);
    }

    const cardPbrMesh = new THREE.Mesh(
      defaultSlotCardGeo.pbr ?? EMPTY_SLOT_VOXEL_GEO,
      voxelShowcaseMats[0]
    );
    cardPbrMesh.castShadow = castShadow;
    cardPbrMesh.receiveShadow = receiveShadow;

    const cardEmissiveMesh = new THREE.Mesh(
      defaultSlotCardGeo.emissive ?? EMPTY_SLOT_VOXEL_GEO,
      voxelShowcaseMats[1]
    );

    const cardFaceMat = track(
      new THREE.MeshBasicMaterial({
        ...(cardTex ? { map: cardTex } : { color: 0x2a1f16 }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const cardFaceMesh = new THREE.Mesh(defaultSlotCardGeo.faceGeo, cardFaceMat);
    cardFaceMesh.position.z = defaultSlotCardGeo.faceZ + 0.03;

    const cardVoxelHolder = new THREE.Group();
    if (isPortrait) {
      // Portrait lying flat face-up: card top (+Y) -> +trayX (upward), card right (+X) -> +trayZ (right)
      cardVoxelHolder.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ');
      cardVoxelHolder.scale.set(portraitWidthScale, 1, 1);
    } else {
      // Landscape lying flat face-up: card long edge along trayZ, short edge along trayX
      cardVoxelHolder.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
    }
    cardVoxelHolder.add(cardPbrMesh, cardEmissiveMesh, cardFaceMesh);

    const cardGroup = new THREE.Group();
    cardGroup.position.set(
      centerX,
      TABLE_TOP_Y + 0.12 + layerOffsetY + defaultSlotCardGeo.thickness * 0.5,
      centerZ
    );
    cardGroup.add(cardVoxelHolder);
    cardGroup.visible = false;
    group.add(cardGroup);

    const node: SlotVisualNode = {
      sectionIndex,
      slotIndex,
      slotCategory,
      cardGeoSetByClass,
      anchor,
      hitMesh,
      outlineMesh,
      outlineMat,
      highlightMesh,
      highlightMat,
      ringMesh,
      ringMat,
      cardGroup,
      cardPbrMesh,
      cardEmissiveMesh,
      cardFaceMesh,
      cardFaceMat,
      cardCanvas,
      cardTex: cardTex as THREE.CanvasTexture,
      renderedUnitId: null,
      renderedCost: 0,
      renderedDeployed: false,
      renderedPortraitUrl: null,
      renderedCardCode: null,
      hoverMix: 0,
    };
    slotNodes.push(node);
    slotNodeMap.set(slotKey(sectionIndex, slotIndex), node);
  };

  for (let col = 0; col < DROP_ZONE_AREA_COUNT; col++) {
    const colZ = AREA_CENTERS_Z[col];

    // Top-Center Row: Orange Mythical Slot (landscape, below 0.75" top margin) -> sectionIndex = 3, slotIndex = col
    createSlotNode({
      sectionIndex: 3,
      slotIndex: col,
      slotCategory: 'mythical',
      centerX: MYTHICAL_ROW_X,
      centerZ: colZ,
    });

    // Bottom-Center Row: Green Maker Slot (landscape, above 0.75" bottom margin) -> sectionIndex = 4, slotIndex = col
    createSlotNode({
      sectionIndex: 4,
      slotIndex: col,
      slotCategory: 'maker',
      centerX: MAKER_ROW_X,
      centerZ: colZ,
    });

    // 2 columns x 2 rows of 2" portrait slots centered between Maker & Mythical with 0.50" spacing:
    //   slotIndex 0: Top row, Left column
    //   slotIndex 1: Top row, Right column
    //   slotIndex 2: Bottom row, Left column
    //   slotIndex 3: Bottom row, Right column
    for (let slotIndex = 0; slotIndex < DROP_ZONE_SLOTS_PER_SECTION; slotIndex++) {
      const gridRow = Math.floor(slotIndex / 2); // 0 = top row, 1 = bottom row
      const gridCol = slotIndex % 2; // 0 = left col, 1 = right col
      const slotBaseX = gridRow === 0 ? UNIT_ROW_TOP_BASE_X : UNIT_ROW_BOTTOM_BASE_X;
      const slotCenterZ = colZ + (gridCol === 0 ? -PORTRAIT_COL_OFFSET_Z : PORTRAIT_COL_OFFSET_Z);
      const unitCenterX = slotBaseX + PORTRAIT_OUTLINE_HEIGHT_X * 0.5; // 0.00" to 1.50"
      const foodToolCenterX = unitCenterX + TOOL_FOOD_ABOVE_DX; // 0.50" to 2.00" (above Unit card)

      // White Tool/Food slot stacked above the Unit card inside the shared 2" portrait slot
      createSlotNode({
        sectionIndex: 5 + col,
        slotIndex,
        slotCategory: 'tool_food',
        centerX: foodToolCenterX,
        centerZ: slotCenterZ,
        layerOffsetY: TOOL_FOOD_LAYER_Y,
      });

      // Black Unit slot -> sectionIndex = col (0..2), slotIndex = 0..3
      createSlotNode({
        sectionIndex: col,
        slotIndex,
        slotCategory: 'unit',
        centerX: unitCenterX,
        centerZ: slotCenterZ,
        layerOffsetY: 0,
      });
    }
  }

  const portraitImgCache = new Map<string, HTMLImageElement>();

  const syncSlots: CardDropZone3DHandle['syncSlots'] = (slots, portraitUrls, options) => {
    const keepDeployedActive = options?.keepDeployedActive ?? false;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const node = slotNodeMap.get(slotKey(slot.sectionIndex, slot.slotIndex));
      if (!node) continue;

      if (!slot.unitId) {
        node.cardGroup.visible = false;
        node.renderedUnitId = null;
        node.renderedCost = 0;
        node.renderedDeployed = false;
        node.renderedPortraitUrl = null;
        node.renderedCardCode = null;
        continue;
      }

      node.cardGroup.visible = true;
      const isDeployed = keepDeployedActive ? false : Boolean(slot.deployed || !slot.uid);
      const cardCode = slot.cardCode ?? null;
      const portraitUrl = portraitUrls?.[slot.unitId] ?? null;
      let portraitImg: HTMLImageElement | null = null;
      if (portraitUrl && typeof Image !== 'undefined') {
        portraitImg = portraitImgCache.get(portraitUrl) ?? null;
        if (!portraitImg) {
          portraitImg = new Image();
          portraitImg.src = portraitUrl;
          portraitImg.onload = () => {
            if (node.renderedUnitId === slot.unitId) {
              paintVoxelCardFaceCanvas(node.cardCanvas, slot.unitId!, {
                portraitImg,
                highlighted: !node.renderedDeployed,
                costOverride: slot.costPaid || undefined,
                deployed: node.renderedDeployed,
                showClassBadge: true,
                cardCode: node.renderedCardCode ?? undefined,
              });
              node.cardTex.needsUpdate = true;
            }
          };
          portraitImgCache.set(portraitUrl, portraitImg);
        }
      }

      const needsRepaint =
        node.renderedUnitId !== slot.unitId ||
        node.renderedCost !== slot.costPaid ||
        node.renderedDeployed !== isDeployed ||
        node.renderedPortraitUrl !== portraitUrl ||
        node.renderedCardCode !== cardCode;

      if (needsRepaint) {
        const classKey = getBattleCardClassKey(slot.unitId);
        const geoSet = node.cardGeoSetByClass[`${classKey}:${isDeployed ? 0 : 1}`];
        node.cardPbrMesh.geometry = geoSet.pbr ?? EMPTY_SLOT_VOXEL_GEO;
        node.cardEmissiveMesh.geometry = geoSet.emissive ?? EMPTY_SLOT_VOXEL_GEO;
        paintVoxelCardFaceCanvas(node.cardCanvas, slot.unitId, {
          portraitImg,
          highlighted: !isDeployed,
          costOverride: slot.costPaid || undefined,
          deployed: isDeployed,
          showClassBadge: true,
          cardCode: cardCode ?? undefined,
        });
        node.cardTex.needsUpdate = true;
        node.renderedUnitId = slot.unitId;
        node.renderedCost = slot.costPaid;
        node.renderedDeployed = isDeployed;
        node.renderedPortraitUrl = portraitUrl;
        node.renderedCardCode = cardCode;
      }
    }
  };

  const setHighlightState: CardDropZone3DHandle['setHighlightState'] = ({
    acceptingCardDrop,
    alwaysShowSlotOutlines = false,
    activeCardCategory = null,
    hoveredSlot,
    pickedSlot,
    elapsed,
    dt = 1 / 60,
  }) => {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5);
    const stepDt = Math.max(0, Math.min(0.1, dt));
    const hoverAlpha = stepDt > 0 ? 1 - Math.exp(-20 * stepDt) : 1;
    for (let i = 0; i < slotNodes.length; i++) {
      const node = slotNodes[i];
      const hasCard = node.renderedUnitId !== null;
      const hasModelWaiting = hasCard && !node.renderedDeployed;
      const isHovered =
        hoveredSlot !== null &&
        hoveredSlot.sectionIndex === node.sectionIndex &&
        hoveredSlot.slotIndex === node.slotIndex;
      const isPicked =
        pickedSlot !== null &&
        pickedSlot.sectionIndex === node.sectionIndex &&
        pickedSlot.slotIndex === node.slotIndex;

      const matchesCategory =
        !activeCardCategory || activeCardCategory === node.slotCategory;
      const isAvailableEmptySlot = acceptingCardDrop && !hasCard && matchesCategory;
      const showPassiveArOutline = alwaysShowSlotOutlines && !hasCard && node.slotCategory !== 'tool_food';

      const targetMix = isHovered && (isAvailableEmptySlot || (!acceptingCardDrop && hasModelWaiting)) ? 1 : 0;
      if (Math.abs(targetMix - node.hoverMix) < 0.004) {
        node.hoverMix = targetMix;
      } else {
        node.hoverMix += (targetMix - node.hoverMix) * hoverAlpha;
      }

      // Empty slot outlines appear when accepting a matching card OR continuously in AR Prep Slot Mode
      node.outlineMesh.visible = isAvailableEmptySlot || showPassiveArOutline;
      node.hitMesh.visible = isAvailableEmptySlot || (!acceptingCardDrop && hasModelWaiting);

      if (isPicked) {
        node.highlightMesh.visible = true;
        node.highlightMat.color.setHex(0xf0c86e);
        node.highlightMat.opacity = 0.28 + 0.1 * pulse;
        node.ringMesh.visible = true;
        node.ringMat.color.setHex(0xf0c86e);
        node.ringMat.opacity = 0.85;
        node.ringMesh.scale.setScalar(1.06 + 0.05 * pulse);
      } else if (isAvailableEmptySlot) {
        node.outlineMat.color.setHex(CATEGORY_COLORS[node.slotCategory]);
        const baseOutlineOp =
          node.slotCategory === 'unit' ? 0.86 + 0.12 * pulse : 0.72 + 0.24 * pulse;
        node.outlineMat.opacity = baseOutlineOp + (1.0 - baseOutlineOp) * node.hoverMix;
        node.outlineMesh.scale.setScalar(1 + 0.04 * node.hoverMix);

        node.highlightMesh.visible = node.hoverMix > 0.01;
        if (node.highlightMesh.visible) {
          node.highlightMat.color.setHex(0xf0c86e);
          node.highlightMat.opacity = 0.26 * node.hoverMix;
        }
        node.ringMesh.visible = node.hoverMix > 0.01;
        if (node.ringMesh.visible) {
          node.ringMat.color.setHex(0xf0c86e);
          node.ringMat.opacity = 0.78 * node.hoverMix;
          node.ringMesh.scale.setScalar(0.92 + 0.08 * node.hoverMix);
        }
      } else if (showPassiveArOutline) {
        node.outlineMat.color.setHex(CATEGORY_COLORS[node.slotCategory]);
        node.outlineMat.opacity = node.slotCategory === 'unit' ? 0.68 : 0.62;
        node.outlineMesh.scale.setScalar(1);
        node.highlightMesh.visible = false;
        node.ringMesh.visible = false;
      } else if (!acceptingCardDrop && hasModelWaiting && node.hoverMix > 0.01) {
        node.highlightMesh.visible = true;
        node.highlightMat.color.setHex(0x6dd0ff);
        node.highlightMat.opacity = 0.24 * node.hoverMix;
        node.ringMesh.visible = true;
        node.ringMat.color.setHex(0x6dd0ff);
        node.ringMat.opacity = 0.72 * node.hoverMix;
        node.ringMesh.scale.setScalar(0.94 + 0.08 * node.hoverMix);
      } else {
        node.highlightMesh.visible = false;
        node.ringMesh.visible = false;
      }
    }
  };

  const getSlotHitInfo = (mesh: THREE.Object3D) => hitMeshToSlot.get(mesh) ?? null;

  const getSlotAnchor = (sectionIndex: number, slotIndex: number): DropZoneSlotAnchor => {
    return (
      slotAnchors.get(slotKey(sectionIndex, slotIndex)) ??
      slotAnchors.get(slotKey(3, 2)) ??
      slotNodes[0].anchor
    );
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    group,
    slotHitMeshes,
    getSlotHitInfo,
    getSlotAnchor,
    syncSlots,
    setHighlightState,
    dispose,
  };
}

export const SLOT_CARD_SHORT_SIDE = PORTRAIT_OUTLINE_WIDTH_Z;
