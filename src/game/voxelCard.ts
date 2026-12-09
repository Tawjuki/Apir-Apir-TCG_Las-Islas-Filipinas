import * as THREE from 'three';
import {
  getEquipmentDefinition,
  isEquipmentCardId,
  type BattleCardId,
} from './equipment';
import { VoxelSculptGrid, lerpHex } from './mythics/voxelGrid';
import {
  getPlayableUnitMeta,
  type PlayableCardClassKey,
} from './mythicHeroes';
import type { UnitClassId } from './units';
import { getUnitTacticalProfile } from './unitTacticalCodex';

/**
 * Multi-layered 3D sculpted voxel card geometry:
 * - Stepped beveled border with chamfered corners and brass corner studs
 * - Sculpted back plate with Bathala Sun-Ray medallion and glowing Teal Sanctuary core
 * - Recessed front artwork pocket so CanvasTexture portrait + nameplate sit cleanly framed
 */
export const VOXEL_CARD_HALF_X = 8; // 17 voxels wide (-8..8)
export const VOXEL_CARD_HALF_Y = 11; // 23 voxels tall (-11..11)
export const VOXEL_CARD_COLS = VOXEL_CARD_HALF_X * 2 + 1; // 17
export const VOXEL_CARD_ROWS = VOXEL_CARD_HALF_Y * 2 + 1; // 23
export const VOXEL_CARD_ART_COLS = 13.4;
export const VOXEL_CARD_ART_ROWS = 19.4;

const BRASS_GOLD = 0xe6bb4d;
const BRASS_BRIGHT = 0xffe48a;
const BRASS_ANTIQUE = 0xb58024;
const SANCTUARY_TEAL_GEM = 0x4de0dc;
const PEARL_GEM = 0xfff5d6;
const CARD_CORE_DARK = 0x101824;
const CARD_BACK_SLATE = 0x162233;
const CARD_BACK_EDGE = 0x1e2e44;

export type VoxelCardClassKey = PlayableCardClassKey | 'food' | 'tool';

export interface VoxelCardClassStyle {
  borderHex: number;
  borderBrightHex: number;
  borderShadeHex: number;
  borderCss: string;
  topBgCss: string;
  bottomBgCss: string;
  accentCss: string;
  badgeLabel: string;
}

export const VOXEL_CARD_CLASS_STYLES: Record<UnitClassId, VoxelCardClassStyle> = {
  makers: {
    borderHex: 0x4ba383,
    borderBrightHex: 0x7be0ba,
    borderShadeHex: 0x265c49,
    borderCss: '#4BA383',
    topBgCss: '#2F665B',
    bottomBgCss: '#122423',
    accentCss: '#BCEAD8',
    badgeLabel: 'MAKER',
  },
  frontiers: {
    borderHex: 0x4a8fe2,
    borderBrightHex: 0x7cb8ff,
    borderShadeHex: 0x254b7a,
    borderCss: '#4A8FE2',
    topBgCss: '#2C5682',
    bottomBgCss: '#111F33',
    accentCss: '#C2DCFC',
    badgeLabel: 'FRONTIER',
  },
  weavers: {
    borderHex: 0x986ad9,
    borderBrightHex: 0xc29bf8,
    borderShadeHex: 0x4b2f75,
    borderCss: '#986AD9',
    topBgCss: '#533A73',
    bottomBgCss: '#1B132B',
    accentCss: '#DFCCFC',
    badgeLabel: 'WEAVER',
  },
  fables: {
    borderHex: 0xd95b52,
    borderBrightHex: 0xff897f,
    borderShadeHex: 0x6e2724,
    borderCss: '#D95B52',
    topBgCss: '#6B2F36',
    bottomBgCss: '#211016',
    accentCss: '#F9C6C1',
    badgeLabel: 'FABLE',
  },
};

export const MYTHIC_VOXEL_CARD_STYLE: VoxelCardClassStyle = {
  borderHex: 0xe87d38,
  borderBrightHex: 0xffc66e,
  borderShadeHex: 0x7c3614,
  borderCss: '#E87D38',
  topBgCss: '#6E3618',
  bottomBgCss: '#24110A',
  accentCss: '#FFE2A8',
  badgeLabel: 'MYTHIC',
};

export const FOOD_VOXEL_CARD_STYLE: VoxelCardClassStyle = {
  borderHex: 0xe8a845,
  borderBrightHex: 0xffda86,
  borderShadeHex: 0x7c4f14,
  borderCss: '#E8A845',
  topBgCss: '#63431B',
  bottomBgCss: '#21160A',
  accentCss: '#F9E1AD',
  badgeLabel: 'FOOD',
};

export const TOOL_VOXEL_CARD_STYLE: VoxelCardClassStyle = {
  borderHex: 0x5cc9ff,
  borderBrightHex: 0xa3e4ff,
  borderShadeHex: 0x245e82,
  borderCss: '#5CC9FF',
  topBgCss: '#244A64',
  bottomBgCss: '#0D1B26',
  accentCss: '#C5EEFF',
  badgeLabel: 'TOOL',
};

export function getVoxelCardStyle(cardKey: VoxelCardClassKey): VoxelCardClassStyle {
  if (cardKey === 'mythic') return MYTHIC_VOXEL_CARD_STYLE;
  if (cardKey === 'food') return FOOD_VOXEL_CARD_STYLE;
  if (cardKey === 'tool') return TOOL_VOXEL_CARD_STYLE;
  return VOXEL_CARD_CLASS_STYLES[cardKey];
}

export function getBattleCardClassKey(cardId: BattleCardId): VoxelCardClassKey {
  if (isEquipmentCardId(cardId)) {
    return getEquipmentDefinition(cardId).category;
  }
  return getPlayableUnitMeta(cardId).cardClassKey;
}

export interface VoxelCardGeometrySet {
  pbr: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
  faceGeo: THREE.PlaneGeometry;
  faceZ: number;
  cellSize: number;
  width: number;
  height: number;
  thickness: number;
  voxelCount: number;
}

function buildVoxelCardGrid(unitClass: VoxelCardClassKey, highlighted: boolean): VoxelSculptGrid {
  const style = getVoxelCardStyle(unitClass);
  const grid = new VoxelSculptGrid();

  const rimColor = highlighted ? BRASS_BRIGHT : style.borderHex;
  const rimBevel = highlighted ? PEARL_GEM : style.borderBrightHex;
  const rimShade = highlighted ? BRASS_ANTIQUE : style.borderShadeHex;

  for (let x = -VOXEL_CARD_HALF_X; x <= VOXEL_CARD_HALF_X; x++) {
    for (let y = -VOXEL_CARD_HALF_Y; y <= VOXEL_CARD_HALF_Y; y++) {
      const ax = Math.abs(x);
      const ay = Math.abs(y);

      // Chamfer the outer 4 corner voxels for an authentic sculpted relic silhouette
      if (ax === VOXEL_CARD_HALF_X && ay === VOXEL_CARD_HALF_Y) {
        continue;
      }

      const isOuterEdge = ax === VOXEL_CARD_HALF_X || ay === VOXEL_CARD_HALF_Y;
      const isCornerBracket =
        (ax >= 6 && ay >= 9 && ax + ay >= 15) || (ax === 7 && ay === 10);
      const isTopCrest = y === VOXEL_CARD_HALF_Y && ax <= 2;
      const isBottomCrest = y === -VOXEL_CARD_HALF_Y && ax <= 3;

      // z = -1: Carved Sun-Medallion Back Plate
      const distCenter = Math.hypot(x, y);
      const isBackRim = ax >= 7 || ay >= 10;
      const isBackCornerStud = ax >= 6 && ay >= 9 && ax + ay >= 15;
      const isSunCore = distCenter <= 2.4;
      const isSunRay =
        (ax === 0 && ay >= 3 && ay <= 6) ||
        (ay === 0 && ax >= 3 && ax <= 5) ||
        (ax === ay && ax >= 3 && ax <= 4);

      if (isSunCore) {
        if (distCenter <= 1.25) {
          grid.set(x, y, -1, SANCTUARY_TEAL_GEM, 'emissive');
        } else {
          grid.set(x, y, -1, BRASS_GOLD, 'brass');
        }
      } else if (isSunRay || isBackCornerStud) {
        grid.set(x, y, -1, BRASS_GOLD, 'brass');
      } else if (isBackRim) {
        grid.set(x, y, -1, isOuterEdge ? rimShade : CARD_BACK_EDGE, 'fin');
      } else {
        grid.set(x, y, -1, CARD_BACK_SLATE, 'fin');
      }

      // z = 0: Solid structural core backing & outer beveled lip
      if (isCornerBracket || isTopCrest || isBottomCrest) {
        grid.set(x, y, 0, BRASS_GOLD, 'brass');
      } else if (isOuterEdge) {
        grid.set(x, y, 0, rimShade, 'scale');
      } else if (ax >= 7 || ay >= 10) {
        grid.set(x, y, 0, rimColor, 'scale');
      } else {
        grid.set(x, y, 0, CARD_CORE_DARK, 'fin');
      }

      // z = +1: Raised Front Voxel Frame around the recessed artwork pocket (|x| <= 6, |y| <= 9)
      const inFrameRing = ax >= 7 || ay >= 10;
      const isCornerInlay = ax >= 6 && ay >= 8 && (ax + ay >= 15 || (ax === 6 && ay === 9));
      const isPearlCornerGem = x === 7 && y === 10;
      const isMidSideNotch = ay === 0 && ax === 7;

      if (isPearlCornerGem) {
        grid.set(x, y, 1, PEARL_GEM, 'emissive');
      } else if (isCornerInlay || isTopCrest || isBottomCrest) {
        grid.set(x, y, 1, highlighted ? BRASS_BRIGHT : BRASS_GOLD, 'brass');
      } else if (isMidSideNotch) {
        grid.set(x, y, 1, BRASS_ANTIQUE, 'brass');
      } else if (inFrameRing) {
        const isInnerLip = ax === 7 || ay === 10;
        if (highlighted && isInnerLip && ((ax + ay) & 1) === 0) {
          grid.set(x, y, 1, BRASS_BRIGHT, 'brass');
        } else {
          grid.set(
            x,
            y,
            1,
            lerpHex(rimColor, rimBevel, isInnerLip ? 0.55 : 0.15),
            'scale'
          );
        }
      }
    }
  }

  return grid;
}

/**
 * Builds shared voxel card chassis + recessed face PlaneGeometry scaled to match a desired world height.
 * Callers share these geometries across card instances and dispose them via the returned list.
 */
export function buildVoxelCardGeometryByClass(
  targetHeightWorld: number,
  disposables: THREE.BufferGeometry[],
  options: { depthScale?: number } = {}
): Record<`${VoxelCardClassKey}:${0 | 1}`, VoxelCardGeometrySet> {
  const depthScale = THREE.MathUtils.clamp(options.depthScale ?? 1, 0.15, 2.0);
  const cellSize = targetHeightWorld / VOXEL_CARD_ROWS;
  const width = VOXEL_CARD_COLS * cellSize;
  const height = VOXEL_CARD_ROWS * cellSize;
  const thickness = 3 * cellSize * depthScale;
  const faceZ = 0.6 * cellSize * depthScale; // Seated cleanly inside the +1.5*cell*depthScale raised voxel rim

  const faceGeo = new THREE.PlaneGeometry(
    VOXEL_CARD_ART_COLS * cellSize,
    VOXEL_CARD_ART_ROWS * cellSize
  );
  disposables.push(faceGeo);

  const classes: VoxelCardClassKey[] = [
    'makers',
    'frontiers',
    'weavers',
    'fables',
    'mythic',
    'food',
    'tool',
  ];
  const out = {} as Record<`${VoxelCardClassKey}:${0 | 1}`, VoxelCardGeometrySet>;

  for (const unitClass of classes) {
    for (const hl of [0, 1] as const) {
      const grid = buildVoxelCardGrid(unitClass, hl === 1);
      const built = grid.buildUnitGeometries(cellSize);
      if (built.pbr) {
        if (depthScale !== 1) built.pbr.scale(1, 1, depthScale);
        disposables.push(built.pbr);
      }
      if (built.emissive) {
        if (depthScale !== 1) built.emissive.scale(1, 1, depthScale);
        disposables.push(built.emissive);
      }
      out[`${unitClass}:${hl}`] = {
        pbr: built.pbr,
        emissive: built.emissive,
        faceGeo,
        faceZ,
        cellSize,
        width,
        height,
        thickness,
        voxelCount: grid.size,
      };
    }
  }

  return out;
}

export function paintVoxelCardFaceCanvas(
  canvas: HTMLCanvasElement,
  cardId: BattleCardId,
  options: {
    portraitImg?: HTMLImageElement | null;
    highlighted?: boolean;
    costOverride?: number;
    deployed?: boolean;
    showClassBadge?: boolean;
    cardCode?: string;
  } = {}
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {
    portraitImg = null,
    highlighted = false,
    costOverride,
    deployed = false,
    showClassBadge = true,
    cardCode,
  } = options;

  const w = canvas.width;
  const h = canvas.height;
  const isEquip = isEquipmentCardId(cardId);
  const equipDef = isEquip ? getEquipmentDefinition(cardId) : null;
  const unitDef = !isEquip ? getPlayableUnitMeta(cardId) : null;
  const unitCost = !isEquip ? getUnitTacticalProfile(cardId, 'allies').stats.cost : 0;

  const style = getVoxelCardStyle(
    equipDef ? equipDef.category : unitDef!.cardClassKey
  );
  const cardName = equipDef ? equipDef.name : unitDef!.name;
  const cardCost = costOverride ?? (equipDef ? equipDef.cost : unitCost);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, style.topBgCss);
  grad.addColorStop(0.62, '#17202c');
  grad.addColorStop(1, style.bottomBgCss);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Warm sunlit halo behind character or item
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.04, w * 0.5, h * 0.4, w * 0.5);
  glow.addColorStop(0, 'rgba(248, 224, 165, 0.44)');
  glow.addColorStop(1, 'rgba(248, 224, 165, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, 0, 0, w, h);
  } else {
    ctx.strokeStyle = style.borderCss;
    ctx.lineWidth = Math.max(2, Math.round(w * 0.02));
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, w * 0.24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = style.accentCss;
    ctx.font = `bold ${Math.round(w * 0.2)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cardName.slice(0, 2).toUpperCase(), w * 0.5, h * 0.43);
  }

  // Bottom nameplate scrim
  const scrimH = Math.round(h * 0.34);
  const scrim = ctx.createLinearGradient(0, h - scrimH, 0, h);
  scrim.addColorStop(0, 'rgba(10, 15, 23, 0)');
  scrim.addColorStop(0.4, 'rgba(10, 15, 23, 0.9)');
  scrim.addColorStop(1, 'rgba(10, 15, 23, 0.98)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h - scrimH, w, scrimH);

  // Crisp inner hairline gold rule framing the recessed artwork window
  ctx.strokeStyle = highlighted ? '#FFE48A' : 'rgba(240, 200, 110, 0.72)';
  ctx.lineWidth = Math.max(2, Math.round(w * 0.015));
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Cost badge top-right
  const badgeW = Math.round(w * 0.25);
  const badgeH = Math.round(h * 0.115);
  const badgeX = w - badgeW - Math.round(w * 0.05);
  const badgeY = Math.round(h * 0.045);
  ctx.fillStyle = 'rgba(11, 15, 22, 0.94)';
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle = highlighted ? '#FFE48A' : '#d4a853';
  ctx.lineWidth = Math.max(1.5, Math.round(w * 0.012));
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
  ctx.fillStyle = '#f0c86e';
  ctx.font = `bold ${Math.round(w * 0.105)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    String(cardCost),
    badgeX + badgeW * 0.5,
    badgeY + badgeH * 0.54
  );

  // Card Name (shrinks cleanly for longer equipment names like "Nilagang Itlog" / "Chicken Adobo")
  const nameFontPx = cardName.length > 11 ? Math.round(w * 0.088) : Math.round(w * 0.105);
  ctx.fillStyle = '#f5efe6';
  ctx.font = `bold ${nameFontPx}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cardName, w * 0.5, h - Math.round(h * (showClassBadge ? 0.145 : 0.11)));

  if (showClassBadge) {
    ctx.fillStyle = style.accentCss;
    ctx.font = `bold ${Math.round(w * 0.066)}px sans-serif`;
    const subLabel = equipDef ? `${style.badgeLabel} · ${equipDef.tag.toUpperCase()}` : style.badgeLabel;
    ctx.fillText(subLabel, w * 0.5, h - Math.round(h * 0.055));
  }

  if (cardCode && !deployed) {
    const idW = Math.round(w * 0.28);
    const idH = Math.round(h * 0.095);
    const idX = Math.round(w * 0.05);
    const idY = Math.round(h * 0.045);
    ctx.fillStyle = 'rgba(11, 15, 22, 0.9)';
    ctx.fillRect(idX, idY, idW, idH);
    ctx.strokeStyle = 'rgba(240, 200, 110, 0.75)';
    ctx.lineWidth = Math.max(1.5, Math.round(w * 0.01));
    ctx.strokeRect(idX, idY, idW, idH);
    ctx.fillStyle = '#f5efe6';
    ctx.font = `bold ${Math.round(w * 0.072)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${cardCode}`, idX + idW * 0.5, idY + idH * 0.54);
  }

  if (deployed) {
    ctx.fillStyle = 'rgba(10, 16, 24, 0.24)';
    ctx.fillRect(0, 0, w, h);

    const tagW = Math.round(w * 0.45);
    const tagH = Math.round(h * 0.1);
    const tagX = Math.round(w * 0.05);
    const tagY = Math.round(h * 0.045);
    ctx.fillStyle = 'rgba(13, 35, 32, 0.94)';
    ctx.fillRect(tagX, tagY, tagW, tagH);
    ctx.strokeStyle = isEquip ? style.borderCss : '#6dc7a4';
    ctx.lineWidth = 2;
    ctx.strokeRect(tagX, tagY, tagW, tagH);

    ctx.fillStyle = isEquip ? style.accentCss : '#9ef0ce';
    ctx.font = `bold ${Math.round(w * 0.062)}px sans-serif`;
    ctx.fillText(isEquip ? 'EQUIPPED' : 'DEPLOYED', tagX + tagW * 0.5, tagY + tagH * 0.54);
  }
}
