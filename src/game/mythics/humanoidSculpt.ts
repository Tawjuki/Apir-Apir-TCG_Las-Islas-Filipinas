import * as THREE from 'three';
import type { MythicFinish } from './shared';
import { VoxelSculptGrid, lerpHex } from './voxelGrid';

export type MagicaFaceArchetype =
  | 'maleWarrior' // Square chiseled jaw, stern narrow brow, unblushed skin, firm mouth (Apolaki)
  | 'maleLean'    // Narrower tall oval cranium, high cheekbones, sharp narrow almond eyes (Sidapa)
  | 'femaleFierce'// Heart-shaped jaw, angled cat-eyes, confident smirk, subtle flame markings (Lalahon)
  | 'softRound';  // Softer rounded cheeks/chin, warm serene wide-set almond eyes, gentle smile (Lakapati)

export type HatFitMode =
  | 'none'
  | 'cap'
  | 'helmet'
  | 'wideHat'
  | 'turban'
  | 'hood'
  | 'bandana'
  | 'pad'
  | 'circlet';

export type HairStyleId =
  | 'default'
  | 'tsuperCrop'
  | 'buzzFade'
  | 'taperedCrop'
  | 'highAndTight'
  | 'regulationFade'
  | 'saltPepperSidePart'
  | 'slickCrop'
  | 'farmerTaper'
  | 'coastalShaggy'
  | 'indieShag'
  | 'gnomeCurls'
  | 'mossyWisps'
  | 'warriorLongBraids'
  | 'hexerStrands'
  | 'elderSides'
  | 'martialTail'
  | 'elderWaveLocks'
  | 'sweptChignon'
  | 'spikyForge'
  | 'sweptDoctor'
  | 'softWaveBun'
  | 'pompExecutive'
  | 'friarTonsure'
  | 'shaggySpikes'
  | 'royalCurledWaves'
  | 'elvenSilkenLocks'
  | 'wildForestMane'
  | 'layeredNightWaves'
  | 'datuWarriorTrim'
  | 'harvestCenterPart'
  | 'volcanicSweep'
  | 'sovereignSlickBack';

export interface MagicaHeadPalette {
  archetype: MagicaFaceArchetype;
  hairStyle?: HairStyleId;
  hatFit?: HatFitMode;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  skinBlush?: number;
  lipColor: number;
  lipHighlight: number;
  hairDeep: number;
  hairMid: number;
  hairHigh: number;
  sclera?: number;
  pupil?: number;
  irisDeep: number;
  irisBright: number;
  facePaintColor?: number;
  facePaintFinish?: MythicFinish;
}

/**
 * Sculpts 4 genuinely distinct MagicaVoxel head shapes, noses, mouths, hairlines,
 * and eye geometries so every mythic humanoid has an unmistakable silhouette and expression
 * rather than sharing a single template.
 */
export function buildMagicaHeadAndEyes(
  headGrid: VoxelSculptGrid,
  palette: MagicaHeadPalette
): {
  eyesOpenGrid: VoxelSculptGrid;
  eyesClosedGrid: VoxelSculptGrid;
} {
  const {
    archetype,
    hairStyle = 'default',
    hatFit = 'none',
    skinBase,
    skinLight,
    skinShade,
    skinBlush = skinBase,
    lipColor,
    lipHighlight,
    hairDeep,
    hairMid,
    hairHigh,
    sclera = 0xf7f8fc,
    pupil = 0x0b0f1e,
    irisDeep,
    irisBright,
    facePaintColor,
    facePaintFinish = 'brass',
  } = palette;

  const isMale = archetype === 'maleWarrior' || archetype === 'maleLean';
  const headH = archetype === 'maleLean' ? 18 : archetype === 'softRound' ? 16 : 17;
  const baseMaxX = archetype === 'maleWarrior' ? 8 : archetype === 'maleLean' ? 7 : 8;
  const baseMaxZ = archetype === 'maleLean' ? 7 : 7;

  // 1. Archetype-specific cranium & jawline sculpting
  for (let y = 0; y <= headH; y++) {
    let jawInset = 0;
    let topInset = 0;

    if (archetype === 'maleWarrior') {
      // Strong, broad, square warrior jaw all the way down to y=0
      jawInset = y === 0 ? 1 : 0;
      topInset = y === headH ? 2 : y === headH - 1 ? 1 : 0;
    } else if (archetype === 'maleLean') {
      // Sharp tapered chin + tall chiseled cheekbones
      jawInset = y === 0 ? 3 : y === 1 ? 2 : y === 2 ? 1 : 0;
      topInset = y === headH ? 2 : y === headH - 1 ? 1 : 0;
    } else if (archetype === 'femaleFierce') {
      // Heart-shaped pointed chin with sculpted cheeks
      jawInset = y === 0 ? 3 : y === 1 ? 2 : y === 2 ? 1 : 0;
      topInset = y === headH ? 2 : y === headH - 1 ? 1 : 0;
    } else {
      // Soft rounded cheeks and gentle chin
      jawInset = y === 0 ? 3 : y === 1 ? 1 : 0;
      topInset = y >= headH - 1 ? 2 : y === headH - 2 ? 1 : 0;
    }

    const inset = Math.max(jawInset, topInset);
    const maxX = baseMaxX - inset;
    const maxZ = baseMaxZ - (y === 0 ? 1 : topInset);

    for (let x = -maxX; x <= maxX; x++) {
      for (let z = -maxZ; z <= maxZ; z++) {
        const corner = Math.abs(x) >= maxX - 1 && Math.abs(z) >= maxZ - 1;
        const hardCorner = Math.abs(x) === maxX && Math.abs(z) === maxZ;
        if (hardCorner) continue;
        if (archetype !== 'maleWarrior' && corner && (y <= 2 || y >= headH - 2)) continue;
        if (archetype === 'maleWarrior' && corner && y >= headH - 1) continue;

        let col = skinBase;
        if (y === 0) {
          col = skinShade;
        } else if (
          archetype === 'maleLean' &&
          z === maxZ &&
          y >= 5 &&
          y <= 6 &&
          Math.abs(x) >= 5
        ) {
          // Chiseled hollow cheekbone contour on Sidapa
          col = skinShade;
        } else if (
          !isMale &&
          z === maxZ &&
          y >= 5 &&
          y <= 6 &&
          Math.abs(x) >= 5 &&
          Math.abs(x) <= 6
        ) {
          col = skinBlush;
        } else if (z === maxZ && y >= 9) {
          col = skinLight;
        }
        headGrid.set(x, y, z, col, 'fin');
      }
    }
  }

  // Male brow ridge / stronger supraorbital plane (kept at y=13..14 so y=12 eyebrows at z=7 stay unobstructed)
  if (isMale) {
    const browW = baseMaxX - 2;
    headGrid.fillBox(-browW, 13, 7, browW, 13, 8, skinShade, 'fin');
    headGrid.fillBox(-browW + 1, 14, 8, browW - 1, 14, 8, skinLight, 'fin');
  }

  // Cheek / forehead markings
  if (facePaintColor !== undefined) {
    if (archetype === 'maleWarrior') {
      // Bold war-paint bars under eyes
      headGrid.fillBox(-6, 5, 7, -4, 5, 7, facePaintColor, facePaintFinish);
      headGrid.fillBox(4, 5, 7, 6, 5, 7, facePaintColor, facePaintFinish);
    } else if (archetype === 'maleLean') {
      // Vertical soul-rune ticks under eyes + forehead diamond
      headGrid.set(-4, 6, 7, facePaintColor, facePaintFinish);
      headGrid.set(-4, 5, 7, facePaintColor, facePaintFinish);
      headGrid.set(4, 6, 7, facePaintColor, facePaintFinish);
      headGrid.set(4, 5, 7, facePaintColor, facePaintFinish);
      headGrid.set(0, 14, 8, facePaintColor, facePaintFinish);
    } else if (archetype === 'femaleFierce') {
      // Swept flame cheek flicks
      headGrid.set(-6, 6, 7, facePaintColor, facePaintFinish);
      headGrid.set(-5, 5, 7, facePaintColor, facePaintFinish);
      headGrid.set(6, 6, 7, facePaintColor, facePaintFinish);
      headGrid.set(5, 5, 7, facePaintColor, facePaintFinish);
    } else {
      // Soft harvest petal mark on forehead
      headGrid.set(0, 13, 7, facePaintColor, facePaintFinish);
    }
  }

  // Distinct sculpted nose per archetype
  if (archetype === 'maleWarrior') {
    headGrid.fillBox(-1, 5, 8, 1, 6, 8, skinBase, 'fin');
    headGrid.set(0, 7, 8, skinLight, 'fin');
    headGrid.set(0, 5, 9, skinLight, 'fin');
    headGrid.set(0, 4, 7, skinShade, 'fin');
  } else if (archetype === 'maleLean') {
    headGrid.set(0, 7, 8, skinLight, 'fin');
    headGrid.set(0, 6, 8, skinLight, 'fin');
    headGrid.set(0, 5, 9, skinBase, 'fin');
    headGrid.set(0, 4, 7, skinShade, 'fin');
  } else if (archetype === 'femaleFierce') {
    headGrid.set(0, 6, 8, skinLight, 'fin');
    headGrid.set(0, 5, 8, skinBase, 'fin');
    headGrid.set(0, 4, 7, skinShade, 'fin');
  } else {
    // Button nose
    headGrid.set(0, 5, 8, skinLight, 'fin');
    headGrid.set(0, 4, 7, skinShade, 'fin');
  }

  // Distinct mouth / expression per archetype
  if (archetype === 'maleWarrior') {
    // Firm, resolute, un-lipsticked warrior mouth (wider)
    headGrid.fillBox(-2, 2, 7, 2, 2, 7, skinShade, 'fin');
    headGrid.fillBox(-1, 2, 7, 1, 2, 7, lipColor, 'fin');
  } else if (archetype === 'maleLean') {
    // Stoic thin straight line mouth
    headGrid.fillBox(-1, 2, 7, 1, 2, 7, lipColor, 'fin');
    headGrid.set(0, 1, 7, skinShade, 'fin');
  } else if (archetype === 'femaleFierce') {
    // Confident asymmetric smirk
    headGrid.set(-1, 2, 7, lipColor, 'fin');
    headGrid.set(0, 2, 7, lipHighlight, 'fin');
    headGrid.set(1, 2, 7, lipHighlight, 'fin');
    headGrid.set(2, 3, 7, lipColor, 'fin');
  } else {
    // Gentle warm smile
    headGrid.set(-2, 3, 7, lipColor, 'fin');
    headGrid.set(-1, 2, 7, lipHighlight, 'fin');
    headGrid.set(0, 2, 7, lipHighlight, 'fin');
    headGrid.set(1, 2, 7, lipHighlight, 'fin');
    headGrid.set(2, 3, 7, lipColor, 'fin');
  }

  // Ears
  const earX = baseMaxX + 1;
  for (const side of [-1, 1] as const) {
    headGrid.set(side * earX, 7, 0, skinBase, 'fin');
    headGrid.set(side * earX, 8, 0, skinLight, 'fin');
    headGrid.set(side * earX, 6, 0, skinShade, 'fin');
  }

  // 2. Sculpted Character-Specific Hairstyle + Hat-Clearance Engine
  sculptHeadHairstyle(headGrid, {
    hairStyle,
    hatFit,
    headH,
    baseMaxX,
    baseMaxZ,
    hairDeep,
    hairMid,
    hairHigh,
  });

  // 3. Carve eye sockets AFTER all hair sculpting (zero Z-fighting or occluded eyes)
  const eyeMaxX = archetype === 'maleLean' ? 5 : 6;
  headGrid.carveBox(2, 7, 7, eyeMaxX, 12, 7);
  headGrid.carveBox(-eyeMaxX, 7, 7, -2, 12, 7);

  const paintEyeForSide = (grid: VoxelSculptGrid, side: -1 | 1, closed: boolean) => {
    const inner = side * 2;
    const midInner = side * 3;
    const midOuter = side * 4;
    const outer = side * 5;
    const corner = side * eyeMaxX;

    if (closed) {
      const minX = side === 1 ? 2 : -eyeMaxX;
      const maxX = side === 1 ? eyeMaxX : -2;
      grid.fillBox(minX, 7, 7, maxX, 12, 7, skinBase, 'fin');
      grid.fillBox(minX, 11, 7, maxX, 11, 7, skinLight, 'fin');
      const lidMin = side === 1 ? 2 : -Math.min(5, eyeMaxX);
      const lidMax = side === 1 ? Math.min(5, eyeMaxX) : -2;
      grid.fillBox(lidMin, 8, 7, lidMax, 8, 7, hairDeep, 'scale');
      if (!isMale) grid.set(corner, 9, 7, hairDeep, 'scale');
    } else if (archetype === 'maleWarrior') {
      // Stern narrower warrior eyes (rows y=8..9 only, bold downward-angled brow at y=10..11)
      grid.fillBox(
        side === 1 ? 2 : -6,
        7,
        7,
        side === 1 ? 6 : -2,
        7,
        7,
        skinBase,
        'fin'
      );
      // Row y=8 (stern lower lid + dark pupil/iris)
      grid.set(inner, 8, 7, sclera, 'fin');
      grid.set(midInner, 8, 7, irisDeep, 'fin');
      grid.set(midOuter, 8, 7, pupil, 'fin');
      grid.set(outer, 8, 7, irisBright, 'fin');
      grid.set(corner, 8, 7, sclera, 'fin');
      // Row y=9 (upper eye + crisp catchlight)
      grid.set(inner, 9, 7, sclera, 'fin');
      grid.set(midInner, 9, 7, irisBright, 'fin');
      grid.set(midOuter, 9, 7, pupil, 'fin');
      grid.set(outer, 9, 7, sclera, 'fin');
      grid.set(corner, 9, 7, skinShade, 'fin');
      // Row y=10 (heavy straight upper lid & inner scowl)
      grid.set(inner, 10, 7, hairDeep, 'scale');
      grid.set(midInner, 10, 7, skinShade, 'fin');
      grid.set(midOuter, 10, 7, skinShade, 'fin');
      grid.set(outer, 10, 7, skinLight, 'fin');
      grid.set(corner, 10, 7, skinLight, 'fin');
    } else if (archetype === 'maleLean') {
      // Sharp narrow hooded almond eyes (rows y=8..9, x=2..5)
      grid.fillBox(
        side === 1 ? 2 : -5,
        7,
        7,
        side === 1 ? 5 : -2,
        7,
        7,
        skinShade,
        'fin'
      );
      grid.set(inner, 8, 7, irisDeep, 'fin');
      grid.set(midInner, 8, 7, pupil, 'fin');
      grid.set(midOuter, 8, 7, irisBright, 'fin');
      grid.set(outer, 8, 7, sclera, 'fin');

      grid.set(inner, 9, 7, sclera, 'fin');
      grid.set(midInner, 9, 7, irisBright, 'fin');
      grid.set(midOuter, 9, 7, pupil, 'fin');
      grid.set(outer, 9, 7, irisDeep, 'fin');

      grid.fillBox(
        side === 1 ? 2 : -5,
        10,
        7,
        side === 1 ? 5 : -2,
        10,
        7,
        hairDeep,
        'scale'
      );
      grid.fillBox(
        side === 1 ? 2 : -5,
        11,
        7,
        side === 1 ? 5 : -2,
        11,
        7,
        skinLight,
        'fin'
      );
    } else if (archetype === 'femaleFierce') {
      // Slanted cat-like winged volcanic eyes (rows y=8..10 slanted up at outer edge)
      grid.set(inner, 7, 7, irisDeep, 'fin');
      grid.set(midInner, 7, 7, irisBright, 'fin');
      grid.set(midOuter, 7, 7, skinBase, 'fin');
      grid.set(outer, 7, 7, skinBase, 'fin');
      grid.set(corner, 7, 7, skinBase, 'fin');

      grid.set(inner, 8, 7, sclera, 'fin');
      grid.set(midInner, 8, 7, pupil, 'fin');
      grid.set(midOuter, 8, 7, irisBright, 'fin');
      grid.set(outer, 8, 7, sclera, 'fin');
      grid.set(corner, 8, 7, skinLight, 'fin');

      grid.set(inner, 9, 7, hairDeep, 'scale');
      grid.set(midInner, 9, 7, irisDeep, 'fin');
      grid.set(midOuter, 9, 7, pupil, 'fin');
      grid.set(outer, 9, 7, sclera, 'fin');
      grid.set(corner, 9, 7, hairDeep, 'scale'); // sharp cat-eye wing!

      grid.set(inner, 10, 7, skinLight, 'fin');
      grid.set(midInner, 10, 7, hairDeep, 'scale');
      grid.set(midOuter, 10, 7, hairDeep, 'scale');
      grid.set(outer, 10, 7, hairDeep, 'scale');
      grid.set(corner, 10, 7, hairDeep, 'scale');

      grid.fillBox(
        side === 1 ? 2 : -6,
        11,
        7,
        side === 1 ? 6 : -2,
        11,
        7,
        skinLight,
        'fin'
      );
    } else {
      // Soft serene wide-set warm almond eyes
      grid.set(inner, 7, 7, skinBase, 'fin');
      grid.set(midInner, 7, 7, irisDeep, 'fin');
      grid.set(midOuter, 7, 7, irisBright, 'fin');
      grid.set(outer, 7, 7, sclera, 'fin');
      grid.set(corner, 7, 7, skinBase, 'fin');

      grid.set(inner, 8, 7, sclera, 'fin');
      grid.set(midInner, 8, 7, pupil, 'fin');
      grid.set(midOuter, 8, 7, irisBright, 'fin');
      grid.set(outer, 8, 7, sclera, 'fin');
      grid.set(corner, 8, 7, skinBase, 'fin');

      grid.set(inner, 9, 7, sclera, 'fin');
      grid.set(midInner, 9, 7, irisDeep, 'fin');
      grid.set(midOuter, 9, 7, sclera, 'fin');
      grid.set(outer, 9, 7, hairDeep, 'scale');
      grid.set(corner, 9, 7, skinLight, 'fin');

      grid.fillBox(
        side === 1 ? 2 : -6,
        10,
        7,
        side === 1 ? 6 : -2,
        10,
        7,
        skinLight,
        'fin'
      );
      grid.fillBox(
        side === 1 ? 3 : -5,
        10,
        7,
        side === 1 ? 5 : -3,
        10,
        7,
        hairDeep,
        'scale'
      );
      grid.fillBox(
        side === 1 ? 2 : -6,
        11,
        7,
        side === 1 ? 6 : -2,
        11,
        7,
        skinLight,
        'fin'
      );
    }

    // Archetype-specific eyebrows (rows y=11..12)
    if (archetype === 'maleWarrior') {
      grid.fillBox(
        side === 1 ? 2 : -6,
        11,
        7,
        side === 1 ? 6 : -2,
        12,
        7,
        skinLight,
        'fin'
      );
      grid.set(inner, 10, 7, hairDeep, 'scale');
      grid.set(midInner, 11, 7, hairDeep, 'scale');
      grid.set(midOuter, 11, 7, hairMid, 'scale');
      grid.set(outer, 12, 7, hairDeep, 'scale');
      grid.set(corner, 12, 7, hairDeep, 'scale');
    } else if (archetype === 'maleLean') {
      grid.fillBox(
        side === 1 ? 2 : -5,
        12,
        7,
        side === 1 ? 5 : -2,
        12,
        7,
        skinLight,
        'fin'
      );
      grid.set(inner, 11, 7, hairDeep, 'scale');
      grid.set(midInner, 11, 7, hairMid, 'scale');
      grid.set(midOuter, 12, 7, hairDeep, 'scale');
      grid.set(outer, 12, 7, hairDeep, 'scale');
    } else if (archetype === 'femaleFierce') {
      grid.fillBox(
        side === 1 ? 2 : -6,
        12,
        7,
        side === 1 ? 6 : -2,
        12,
        7,
        skinLight,
        'fin'
      );
      grid.set(inner, 11, 7, hairDeep, 'scale');
      grid.set(midInner, 12, 7, hairMid, 'scale');
      grid.set(midOuter, 12, 7, hairDeep, 'scale');
      grid.set(outer, 12, 7, hairHigh, 'scale');
    } else {
      // Soft gentle arched brow
      grid.fillBox(
        side === 1 ? 2 : -6,
        12,
        7,
        side === 1 ? 6 : -2,
        12,
        7,
        skinLight,
        'fin'
      );
      grid.set(inner, 11, 7, hairMid, 'scale');
      grid.set(midInner, 12, 7, hairMid, 'scale');
      grid.set(midOuter, 12, 7, hairMid, 'scale');
      grid.set(outer, 11, 7, hairDeep, 'scale');
    }
  };

  const eyesOpenGrid = new VoxelSculptGrid();
  paintEyeForSide(eyesOpenGrid, 1, false);
  paintEyeForSide(eyesOpenGrid, -1, false);

  const eyesClosedGrid = new VoxelSculptGrid();
  paintEyeForSide(eyesClosedGrid, 1, true);
  paintEyeForSide(eyesClosedGrid, -1, true);

  return { eyesOpenGrid, eyesClosedGrid };
}

interface HairSculptContext {
  hairStyle: HairStyleId;
  hatFit: HatFitMode;
  headH: number;
  baseMaxX: number;
  baseMaxZ: number;
  hairDeep: number;
  hairMid: number;
  hairHigh: number;
}

/**
 * Sculpts 32 character-distinct 3D MagicaVoxel hairstyles with strict hat-clearance envelopes
 * so hair frames faces naturally beneath caps, helmets, wide hats, hoods, turbans, and circlets
 * without ever poking through closed headwear shells or obstructing carved eyes (y=7..12, z=7).
 */
function sculptHeadHairstyle(headGrid: VoxelSculptGrid, ctx: HairSculptContext): void {
  const { hairStyle, hatFit, headH, baseMaxX, baseMaxZ, hairDeep, hairMid, hairHigh } = ctx;

  // Determine the maximum vertical Y allowed for hair voxels based on headwear fit & specific style
  let hatCeilY = headH + 1;
  switch (hatFit) {
    case 'cap':
      hatCeilY = hairStyle === 'tsuperCrop' ? 13 : 14;
      break;
    case 'helmet':
      hatCeilY = hairStyle === 'datuWarriorTrim' ? 12 : hairStyle === 'highAndTight' ? 13 : 14;
      break;
    case 'wideHat':
      hatCeilY = hairStyle === 'indieShag' ? 14 : 13;
      break;
    case 'turban':
      hatCeilY = 13;
      break;
    case 'hood':
      hatCeilY = 15;
      break;
    case 'bandana':
      hatCeilY = 14;
      break;
    case 'pad':
      hatCeilY = 17;
      break;
    case 'circlet':
    case 'none':
    default:
      hatCeilY = headH + 5;
      break;
  }

  // Helper: paint hair onto existing cranium crown & sides/back within [minY..maxY]
  const paintScalpCap = (
    minCrownY: number,
    maxY: number,
    backMinY: number,
    sideMinY: number,
    opts?: {
      sideMaxZ?: number;
      frontPeakFn?: (x: number) => number;
      partX?: number;
      streakMod?: number;
      radiusExpandX?: number;
      radiusExpandZ?: number;
    }
  ) => {
    const sideMaxZ = opts?.sideMaxZ ?? 3;
    const streakMod = opts?.streakMod ?? 5;
    const expandX = opts?.radiusExpandX ?? 0;
    const expandZ = opts?.radiusExpandZ ?? 0;
    const clampedMaxY = Math.min(maxY, hatCeilY);

    for (let y = Math.min(backMinY, sideMinY, minCrownY); y <= clampedMaxY; y++) {
      // Top cap dome expansion above head cranium if requested
      if (y > headH) {
        const u = (y - headH) / Math.max(1, clampedMaxY - headH + 1);
        const rx = baseMaxX - 1 + expandX * (1 - u * 0.55);
        const rz = baseMaxZ - 1 + expandZ * (1 - u * 0.55);
        for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
          for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
            if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
            if (opts?.partX !== undefined && Math.abs(x - opts.partX) <= 0.6 && z >= 1 && y === clampedMaxY) {
              headGrid.set(x, y, z, hairDeep, 'scale');
              continue;
            }
            const col = (Math.abs(x) + z + y) % streakMod === 0 ? hairHigh : y === clampedMaxY ? hairHigh : hairMid;
            headGrid.set(x, y, z, col, 'scale');
          }
        }
        continue;
      }

      for (let x = -baseMaxX - 1; x <= baseMaxX + 1; x++) {
        for (let z = -baseMaxZ - 1; z <= baseMaxZ + 1; z++) {
          const onOuterShell =
            Math.abs(x) <= baseMaxX && Math.abs(z) <= baseMaxZ && headGrid.has(x, y, z);
          const isBackWrap = z <= -baseMaxZ + 1 && Math.abs(x) <= baseMaxX;
          const isSideBurn = Math.abs(x) >= baseMaxX - 1 && z >= -baseMaxZ && z <= sideMaxZ;
          const isCrown = y >= minCrownY;
          const frontCutoff = opts?.frontPeakFn ? opts.frontPeakFn(x) : minCrownY;
          const isFrontHairline = z >= baseMaxZ - 1 && y >= frontCutoff;

          if (!onOuterShell && !(expandX > 0 && Math.abs(x) === baseMaxX + 1 && y >= sideMinY && z <= sideMaxZ - 1 && z >= -baseMaxZ + 1)) {
            continue;
          }

          let paint = false;
          if (isCrown && (z < baseMaxZ - 1 || isFrontHairline || y >= headH - 1)) {
            paint = true;
          } else if (isBackWrap && y >= backMinY && (z === -baseMaxZ || headGrid.has(x, y, z))) {
            paint = true;
          } else if (isSideBurn && y >= sideMinY) {
            paint = true;
          }

          // Never overwrite face front eye/nose/mouth region (y <= 12, z >= 6, |x| <= baseMaxX - 1)
          if (z >= baseMaxZ - 1 && y <= 12 && Math.abs(x) <= baseMaxX - 1) {
            paint = false;
          }
          if (!paint) continue;

          // Only recolor outer visible surface voxels (preserve inner solid volume)
          const isExterior =
            y >= headH - 1 ||
            Math.abs(x) >= baseMaxX - 1 ||
            Math.abs(z) >= baseMaxZ - 1 ||
            !headGrid.has(x, y + 1, z);
          if (!isExterior) continue;

          let col = hairMid;
          if (y <= Math.min(backMinY, sideMinY) + 1 || z <= -baseMaxZ + 1) {
            col = hairDeep;
          } else if ((Math.abs(x) + y + z) % streakMod === 0 || (opts?.partX !== undefined && Math.abs(x - opts.partX) === 1 && y >= minCrownY)) {
            col = hairHigh;
          }
          if (opts?.partX !== undefined && Math.round(x) === opts.partX && z >= 0 && y >= headH - 1) {
            col = hairDeep;
          }
          headGrid.set(x, y, z, col, 'scale');
        }
      }
    }
  };

  // Helper: sculpt 1-voxel outer volume shell wrapping crown (y <= ceiling) without entering closed hat space
  const addDomeVolume = (minY: number, maxY: number, rxBoost: number, rzBoost: number, partX?: number) => {
    const topY = Math.min(maxY, hatCeilY);
    for (let y = minY; y <= topY; y++) {
      const t = (y - minY) / Math.max(1, topY - minY);
      const taper = y > headH ? Math.sqrt(Math.max(0.15, 1 - Math.pow((y - headH) / Math.max(1, topY - headH + 1), 2))) : 1;
      const rx = (baseMaxX + rxBoost) * taper;
      const rz = (baseMaxZ + rzBoost) * taper;
      for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
        for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
          if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
          if (z > baseMaxZ - 1 && y <= 12) continue;
          if (z > baseMaxZ && y <= 13) continue;
          const isPart = partX !== undefined && Math.round(x) === partX && z > 0 && t > 0.65;
          const highlight = !isPart && ((Math.abs(x) + Math.round(y * 1.5) + z) % 4 === 0);
          headGrid.set(x, y, z, isPart ? hairDeep : highlight ? hairHigh : hairMid, 'scale');
        }
      }
    }
  };

  switch (hairStyle) {
    // ─────────────────────────────────────────────────────────────────────────────
    // HATTED / CAP / HELMET STYLES (respects strict hatCeilY; distinct lower framing)
    // ─────────────────────────────────────────────────────────────────────────────
    case 'tsuperCrop': {
      // Hat: baseball cap (hatCeilY = 13). Crisp square temples + neat low boxy nape crop
      paintScalpCap(13, 13, 5, 7, { sideMaxZ: 3, streakMod: 6 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 6, 1, side * baseMaxX, 12, 3, hairDeep, 'scale');
        headGrid.set(side * baseMaxX, 11, 4, hairMid, 'scale');
      }
      headGrid.fillBox(-5, 3, -baseMaxZ, 5, 6, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'buzzFade': {
      // Mason: hard hat (hatCeilY = 14). Ultra-short military buzz skin-fade above temples
      paintScalpCap(13, 14, 9, 10, { sideMaxZ: 2, streakMod: 7 });
      headGrid.fillBox(-6, 7, -baseMaxZ, 6, 9, -baseMaxZ, hairMid, 'scale');
      break;
    }

    case 'taperedCrop': {
      // Bumbero: fire helmet with earFlaps at |x|=9, z=-3..1 (hatCeilY = 14). Thick tapered sideburns forward at z=2..4
      paintScalpCap(13, 14, 4, 8, { sideMaxZ: 4, streakMod: 5 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 5, 2, side * baseMaxX, 13, 4, hairMid, 'scale');
        headGrid.fillBox(side * baseMaxX, 4, 3, side * baseMaxX, 6, 4, hairDeep, 'scale');
      }
      headGrid.fillBox(-6, 2, -baseMaxZ - 1, 6, 11, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'highAndTight': {
      // Sundalo: combat helmet (hatCeilY = 13). High-and-tight military buzzed sides + razor-clean nape
      paintScalpCap(13, 13, 8, 11, { sideMaxZ: 1, streakMod: 6 });
      headGrid.fillBox(-5, 7, -baseMaxZ, 5, 8, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'regulationFade': {
      // Pulis: peaked police cap (hatCeilY = 14). Clean uniform-tapered temples + trimmed squared nape
      paintScalpCap(13, 14, 5, 8, { sideMaxZ: 2, streakMod: 5 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 7, 0, side * baseMaxX, 13, 2, hairDeep, 'scale');
      }
      headGrid.fillBox(-6, 4, -baseMaxZ, 6, 6, -baseMaxZ, hairMid, 'scale');
      break;
    }

    case 'saltPepperSidePart': {
      // Tanod: peaked tanod cap (hatCeilY = 14). Full puffed salt-and-pepper side locks & thick collar-length nape
      paintScalpCap(13, 14, 2, 6, { sideMaxZ: 4, partX: -3, streakMod: 3 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 5, -5, side * (baseMaxX + 1), 13, 4, hairMid, 'scale');
        headGrid.fillBox(side * (baseMaxX + 1), 8, -3, side * (baseMaxX + 1), 12, 3, hairHigh, 'scale');
      }
      headGrid.fillBox(-7, 1, -baseMaxZ - 1, 7, 13, -baseMaxZ, hairMid, 'scale');
      headGrid.fillBox(-5, 2, -baseMaxZ - 1, 5, 10, -baseMaxZ - 1, hairHigh, 'scale');
      break;
    }

    case 'slickCrop': {
      // Maglalako: straw hat (hatCeilY = 13). Slick close-cropped hairline with sharp neat ear tapers
      paintScalpCap(13, 13, 6, 9, { sideMaxZ: 2, partX: 3, streakMod: 5 });
      for (const side of [-1, 1] as const) {
        headGrid.set(side * baseMaxX, 8, 2, hairDeep, 'scale');
        headGrid.set(side * baseMaxX, 9, 2, hairMid, 'scale');
      }
      break;
    }

    case 'farmerTaper': {
      // Magsasaka: salakot (hatCeilY = 13). Sun-weathered short farmer's taper & pointed brow sideburns
      paintScalpCap(13, 13, 6, 9, { sideMaxZ: 2, streakMod: 5 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 7, 1, side * baseMaxX, 12, 2, hairDeep, 'scale');
      }
      headGrid.fillBox(-5, 5, -baseMaxZ, 5, 7, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'coastalShaggy': {
      // Mangingisda: salakot (hatCeilY = 13). Windblown salty wavy side-flares & shaggy ocean-curled nape
      paintScalpCap(13, 13, 2, 5, { sideMaxZ: 4, streakMod: 3 });
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 12, 1,
          side * (baseMaxX + 2), 4, -2,
          1.3, 1.3, 1.5,
          0.9, 1.0, 1.1,
          (_x, y) => (y % 3 === 0 ? hairHigh : hairMid),
          'scale',
          0.4
        );
        headGrid.fillBox(side * baseMaxX, 8, 3, side * (baseMaxX + 1), 12, 4, hairMid, 'scale');
      }
      // Shaggy flared rear curls
      for (let x = -7; x <= 7; x += 2) {
        const dropY = x % 4 === 0 ? 0 : 2;
        headGrid.fillBox(x - 1, dropY, -baseMaxZ - 1, x + 1, 12, -baseMaxZ, x % 4 === 0 ? hairHigh : hairDeep, 'scale');
      }
      break;
    }

    case 'indieShag': {
      // Musikero: buntal hat (hatCeilY = 14). Floppy parted brow bangs + bouncy indie temple & collar curls
      paintScalpCap(13, 14, 1, 4, { sideMaxZ: 5, partX: -2, streakMod: 3 });
      // Floppy parted forehead fringe sweeping gently left & right above eyes
      headGrid.fillTaperedSegment(-7, 14, 6, -2, 13, 8, 1.2, 1.1, 1.1, 0.7, 0.8, 0.8, hairHigh, 'scale', 0.4);
      headGrid.fillTaperedSegment(7, 14, 6, 2, 13, 8, 1.2, 1.1, 1.1, 0.7, 0.8, 0.8, hairMid, 'scale', 0.4);
      // Cheek & collar curls
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 13, 4,
          side * (baseMaxX + 1.5), 3, 2,
          1.2, 1.2, 1.2,
          0.8, 0.9, 0.9,
          side > 0 ? hairHigh : hairMid,
          'scale',
          0.4
        );
      }
      for (let x = -7; x <= 7; x++) {
        const yEnd = (Math.abs(x) % 3 === 0) ? 0 : 2;
        headGrid.fillBox(x, yEnd, -baseMaxZ - 1, x, 13, -baseMaxZ, x % 3 === 0 ? hairHigh : hairDeep, 'scale');
      }
      break;
    }

    case 'gnomeCurls': {
      // Duwende: toadstool cap (hatCeilY = 13). Puffy round white gnome ear-tufts & fluffy back curl puff
      paintScalpCap(13, 13, 4, 7, { sideMaxZ: 3, streakMod: 3 });
      for (const side of [-1, 1] as const) {
        headGrid.fillEllipsoid(side * (baseMaxX + 0.5), 9.5, -1, 2.2, 2.8, 2.6, hairHigh, 'scale');
        headGrid.fillEllipsoid(side * (baseMaxX + 0.5), 5.5, 1, 1.8, 2.2, 2.2, hairMid, 'scale');
      }
      headGrid.fillEllipsoid(0, 7, -baseMaxZ - 0.5, 6.2, 4.2, 2.2, hairHigh, 'scale');
      break;
    }

    case 'mossyWisps': {
      // Nuno sa Punso: moss cap (hatCeilY = 13). Sparse stringy aged-silver wisps draggling down cheeks & nape
      paintScalpCap(13, 13, 3, 7, { sideMaxZ: 3, streakMod: 2 });
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 12, 2,
          side * (baseMaxX + 1), -2, 3,
          0.95, 1.0, 0.95,
          0.6, 0.7, 0.6,
          hairHigh,
          'scale',
          0.45
        );
      }
      for (const bx of [-6, -2, 2, 6]) {
        headGrid.fillTaperedSegment(
          bx, 12, -baseMaxZ,
          bx + (bx < 0 ? -1 : 1), -1, -baseMaxZ - 1,
          1.0, 1.0, 1.0,
          0.65, 0.75, 0.65,
          bx % 4 === 0 ? hairMid : hairHigh,
          'scale',
          0.45
        );
      }
      break;
    }

    case 'warriorLongBraids': {
      // Manggugubat: Putong turban (hatCeilY = 13). Thick braided temple ropes + notched back war-braids
      paintScalpCap(13, 13, 3, 7, { sideMaxZ: 3, streakMod: 4 });
      for (const side of [-1, 1] as const) {
        // Forward temple war-braid framing jaw
        headGrid.fillTaperedSegment(
          side * baseMaxX, 12, 3,
          side * (baseMaxX + 1), -4, 4,
          1.2, 1.2, 1.2,
          0.85, 0.9, 0.85,
          (_x, y) => (Math.floor(y) % 2 === 0 ? hairHigh : hairDeep),
          'scale',
          0.4
        );
        headGrid.set(side * (baseMaxX + 1), -2, 4, 0xd4a437, 'brass');
      }
      // Three distinct thick braided back cascades below turban line (y <= 13)
      for (const bx of [-4.5, 0, 4.5]) {
        headGrid.fillTaperedSegment(
          bx, 12, -baseMaxZ,
          bx, -10, -baseMaxZ - 1,
          1.7, 1.4, 1.3,
          1.1, 1.2, 1.0,
          (_x, y) => (Math.floor(y) % 2 === 0 ? hairHigh : hairDeep),
          'scale',
          0.42
        );
      }
      break;
    }

    case 'hexerStrands': {
      // Mangkukulam: mystic cowl hood (y>=16 || z<=-5 || |x|>=8 -> keep hair strictly within y<=15, |x|<=7, z>=-4)
      // Parted dark-violet brow bangs + moody inner cheek tendrils framing face inside cowl
      headGrid.fillTaperedSegment(-6, 15, 7, -1, 13, 8, 1.1, 1.0, 1.0, 0.7, 0.8, 0.7, hairMid, 'scale', 0.4);
      headGrid.fillTaperedSegment(6, 15, 7, 1, 13, 8, 1.1, 1.0, 1.0, 0.7, 0.8, 0.7, hairHigh, 'scale', 0.4);
      headGrid.fillBox(-6, 14, 6, 6, 15, 7, hairDeep, 'scale');
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * 7, 14, 5,
          side * 7, 2, 6,
          0.95, 1.0, 0.95,
          0.7, 0.8, 0.7,
          (_x, y) => (y % 3 === 0 ? hairHigh : hairMid),
          'scale',
          0.42
        );
      }
      break;
    }

    case 'elderSides': {
      // Karpintero: bandana (hatCeilY = 14); preserve pencil slot at x=-9..-8, y=11..12, z=-4..4
      paintScalpCap(13, 14, 4, 7, { sideMaxZ: 3, streakMod: 5 });
      headGrid.fillBox(-6, 4, -baseMaxZ - 1, 6, 13, -baseMaxZ, hairDeep, 'scale');
      headGrid.fillBox(baseMaxX, 6, -2, baseMaxX, 13, 3, hairMid, 'scale');
      headGrid.fillBox(-baseMaxX, 6, -2, -baseMaxX, 10, 3, hairMid, 'scale');
      break;
    }

    case 'martialTail': {
      // Arnisador: bandana (hatCeilY = 14); shaved clean temples + tied samurai-arnis ponytail skewed -X clear of bandana knot
      paintScalpCap(13, 14, 7, 10, { sideMaxZ: 1, streakMod: 5 });
      headGrid.fillTaperedSegment(
        -1, 13, -baseMaxZ,
        -2, 1, -baseMaxZ - 3.5,
        1.5, 1.5, 1.4,
        0.75, 1.0, 0.8,
        (_x, y) => (y >= 11 ? hairHigh : y % 3 === 0 ? hairHigh : hairMid),
        'scale',
        0.4
      );
      break;
    }

    case 'elderWaveLocks': {
      // Albularyo: bandana (hatCeilY = 14); keep x=2..4, y=8..15, z=-8..-11 clear for bandana knot & medallion (x=-1..1, y=14, z=8..9)
      paintScalpCap(13, 14, 1, 4, {
        sideMaxZ: 3,
        streakMod: 2,
        frontPeakFn: (x) => (Math.abs(x) <= 2 ? 15 : 13),
      });
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 13, 1,
          side * (baseMaxX + 1.5), 1, -1,
          1.25, 1.2, 1.3,
          0.9, 1.0, 1.0,
          (_x, y) => (y % 2 === 0 ? hairHigh : hairMid),
          'scale',
          0.4
        );
      }
      // Flowing silver-grey back curls shifted away from bandana knot (+X side z=-8..-11)
      for (let x = -6; x <= 6; x++) {
        if (x >= 1 && x <= 5) continue;
        headGrid.fillBox(x, -2, -baseMaxZ - 1, x, 13, -baseMaxZ, x % 2 === 0 ? hairHigh : hairMid, 'scale');
      }
      headGrid.fillBox(1, -2, -baseMaxZ, 5, 7, -baseMaxZ, hairMid, 'scale');
      break;
    }

    case 'sweptChignon': {
      // Tindera: Bilao pad at baseY=18 (hatCeilY = 17); leave |x|=8..9, y=5..7, z=0 clear for gold earrings
      paintScalpCap(13, 17, 5, 8, { sideMaxZ: 3, streakMod: 4 });
      addDomeVolume(14, 17, 0.4, 0.4, 0);
      // Smooth swept side temples curving into rear hair bun (avoiding ear ring z=0, y=5..7)
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 15, 4,
          side * baseMaxX, 10, -7,
          1.2, 1.4, 1.3,
          1.0, 1.2, 1.2,
          hairMid,
          'scale',
          0.4
        );
      }
      headGrid.fillBox(-6, 5, -baseMaxZ - 1, 6, 15, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // CIRCLES / OPEN-CROWN / HATLESS STYLES (rich, unmistakable 3D silhouettes)
    // ─────────────────────────────────────────────────────────────────────────────
    case 'spikyForge': {
      // Panday: forehead goggles at y=15..16 perimeter -> blazing flame spikes burst above inside |x|<=7, z=-7..5
      paintScalpCap(13, 17, 6, 7, { sideMaxZ: 4, streakMod: 4 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 4, 1, side * (baseMaxX + 0.5), 14, 4, hairDeep, 'scale');
      }
      // Textured spiky hair bed rising gently behind the goggles band
      for (let y = 16; y <= 18; y++) {
        const shrink = y - 16;
        for (let x = -7 + shrink; x <= 7 - shrink; x++) {
          for (let z = -7 + shrink; z <= 5 - shrink; z++) {
            headGrid.set(x, y, z, (Math.abs(x) + z + y) % 3 === 0 ? hairHigh : hairMid, 'scale');
          }
        }
      }
      const spikes: Array<[number, number, number, number, number]> = [
        [0, 16, 3, 22, -2],
        [-3.5, 16, 2, 21, -1],
        [3.5, 16, 2, 21, -1],
        [-5, 16, -2, 20, -4],
        [5, 16, -2, 20, -4],
        [0, 16, -3, 21, -6],
        [-2.5, 16, -5, 19, -7],
        [2.5, 16, -5, 19, -7],
      ];
      for (const [sx, sy, sz, ty, tz] of spikes) {
        headGrid.fillTaperedSegment(
          sx, sy, sz,
          sx * 1.1, ty, tz,
          1.8, 1.5, 1.8,
          0.6, 0.8, 0.6,
          (_x, y) => (y >= ty - 1 ? hairHigh : hairMid),
          'scale',
          0.4
        );
      }
      break;
    }

    case 'sweptDoctor': {
      // Doktor: head-mirror band y=15..16, reflector z=9 -> neat parted wave y=16..20 inside band (z<=6) + crisp sideburns (y<=9 or z<=5 for glasses arm)
      paintScalpCap(13, 17, 6, 8, { sideMaxZ: 3, partX: -3, streakMod: 4 });
      // Crisp swept top coif kept at z <= 6 so it never clips mirror disc at z = 9
      for (let y = 15; y <= 20; y++) {
        const u = (y - 15) / 5;
        const rx = 7.1 * (1 - u * 0.28);
        const zMax = Math.round(6 - u * 1.5);
        const zMin = Math.round(-7 + u * 1.2);
        for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
          for (let z = zMin; z <= zMax; z++) {
            if ((x / rx) ** 2 + ((z - 0.2) / 7.0) ** 2 > 1.0) continue;
            if (x === -3 && z >= 0 && y >= 18) {
              headGrid.set(x, y, z, hairDeep, 'scale');
              continue;
            }
            headGrid.set(x, y, z, (x + y) % 3 === 0 ? hairHigh : hairMid, 'scale');
          }
        }
      }
      headGrid.fillBox(-6, 5, -baseMaxZ - 1, 6, 15, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'softWaveBun': {
      // Guro: graceful Filipiniana swept dome + gentle curved bangs above golden glasses + soft cheek tendrils (clear of y=10, z=0..8 glasses arms!)
      paintScalpCap(13, 17, 5, 8, { sideMaxZ: 2, partX: 0, streakMod: 4 });
      addDomeVolume(14, 19, 0.8, 0.7, 0);
      // Asymmetric graceful diagonal bangs sitting neatly above brow
      headGrid.fillTaperedSegment(-7, 16, 6, -1, 13.2, 8, 1.35, 1.15, 1.15, 0.75, 0.85, 0.8, hairMid, 'scale', 0.4);
      headGrid.fillTaperedSegment(7, 16, 6, 1, 13.2, 8, 1.35, 1.15, 1.15, 0.75, 0.85, 0.8, hairHigh, 'scale', 0.4);
      // Cheek curl tendrils passing slightly forward of ears below glasses arm (y <= 9)
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 13, -1,
          side * (baseMaxX + 1), 3, 2,
          1.1, 1.1, 1.1,
          0.7, 0.8, 0.7,
          hairMid,
          'scale',
          0.42
        );
      }
      headGrid.fillBox(-6, 5, -baseMaxZ - 1, 6, 16, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'pompExecutive': {
      // Abogado: tall distinguished silver-streaked courtroom pompadour rising cleanly at front
      paintScalpCap(13, 17, 5, 7, { sideMaxZ: 3, partX: -4, streakMod: 4 });
      for (let y = 14; y <= 22; y++) {
        const u = (y - 14) / 8;
        const rx = 7.4 * (1 - u * 0.22);
        const zCenter = 1.6 + u * 1.4;
        const rz = 7.0 * (1 - u * 0.28);
        for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
          for (let z = Math.floor(zCenter - rz); z <= Math.ceil(zCenter + rz); z++) {
            if ((x / rx) ** 2 + ((z - zCenter) / rz) ** 2 > 1.0) continue;
            const isSilverTemple = Math.abs(x) >= 6 && y <= 16;
            const isCrestHighlight = (Math.abs(x) <= 2 && z >= 4 && y >= 19) || isSilverTemple;
            headGrid.set(x, y, z, isCrestHighlight ? hairHigh : x === -4 && y >= 19 ? hairDeep : hairMid, 'scale');
          }
        }
      }
      // Silver-temple sideburns
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 6, 0, side * (baseMaxX + 0.5), 14, 3, hairHigh, 'scale');
      }
      headGrid.fillBox(-6, 4, -baseMaxZ - 1, 6, 15, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'friarTonsure': {
      // Pari: open smooth tonsure skin crown at center (rx=5.2, rz=5.0 -> (0,16,0) stays skin 'fin'!),
      // ringed continuously around sides, back corners & temples by a plump rounded friar hair halo (y=8..14)!
      for (let y = 7; y <= 14; y++) {
        const rxIn = y >= 13 ? 5.2 : 5.6;
        const rzIn = y >= 13 ? 5.0 : 5.4;
        const rxOut = y === 14 ? 8.8 : 9.6;
        const rzOut = y === 14 ? 8.0 : 8.6;
        for (let x = -10; x <= 10; x++) {
          for (let z = -9; z <= 8; z++) {
            const dOut = (Math.abs(x) / rxOut) ** 2.8 + (Math.abs(z) / rzOut) ** 2.8;
            const dIn = (x / rxIn) ** 2 + (z / rzIn) ** 2;
            if (dOut > 1.0 || dIn <= 1.0) continue;
            // Keep open bald front-center forehead above brow while wrapping temples continuously
            if (z >= 5 && Math.abs(x) <= 5) continue;
            if (z >= 4 && y <= 11 && Math.abs(x) <= 7) continue;
            const col = (y === 14 || (Math.abs(x) + z) % 5 === 0) ? hairHigh : y <= 9 ? hairDeep : hairMid;
            headGrid.set(x, y, z, col, 'scale');
          }
        }
      }
      headGrid.fillBox(-7, 4, -baseMaxZ - 1, 7, 9, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'shaggySpikes': {
      // Mambabarang: hornedBand horns anchor at |x|>=6, y=16 -> jagged spiky black-olive mohawk crest between horns (|x|<=4.5) + spiky bangs
      paintScalpCap(13, 17, 4, 6, { sideMaxZ: 3, streakMod: 4 });
      for (const [sx, sy, sz, ty, tz] of [
        [0, 16, 4, 22, 2],
        [-2.5, 16, 2, 21, 0],
        [2.5, 16, 2, 21, 0],
        [0, 16, -1, 22, -4],
        [-2.5, 16, -4, 20, -7],
        [2.5, 16, -4, 20, -7],
      ] as const) {
        headGrid.fillTaperedSegment(
          sx, sy, sz,
          sx, ty, tz,
          1.4, 1.3, 1.5,
          0.55, 0.75, 0.55,
          (_x, y) => (y >= ty - 1 ? hairHigh : hairMid),
          'scale',
          0.42
        );
      }
      // Jagged uneven hex bangs across upper brow
      for (const bx of [-5, -2, 1, 4]) {
        headGrid.fillTaperedSegment(bx, 16, 7, bx + (bx < 0 ? 1 : -1), 13, 8, 1.0, 1.0, 1.0, 0.6, 0.7, 0.6, bx % 2 === 0 ? hairHigh : hairMid, 'scale', 0.42);
      }
      break;
    }

    case 'royalCurledWaves': {
      // Diwata: golden diadem headband around y=16..17 -> regal high waves inside/behind diadem (z<=5) + spiraling front cheek ringlets
      paintScalpCap(13, 17, 4, 6, { sideMaxZ: 4, partX: 0, streakMod: 4 });
      for (let y = 16; y <= 20; y++) {
        const rx = 7.4 - (y - 16) * 0.6;
        for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
          for (let z = -6; z <= 5; z++) {
            if ((x / rx) ** 2 + ((z + 0.5) / 6.2) ** 2 > 1.0) continue;
            headGrid.set(x, y, z, x === 0 && y >= 18 ? hairDeep : (x + y) % 3 === 0 ? hairHigh : hairMid, 'scale');
          }
        }
      }
      // Graceful S-curve royal front cheek ringlets framing jawline
      for (const side of [-1, 1] as const) {
        headGrid.fillSpline(
          [
            { x: side * 8, y: 14, z: 3, rx: 1.15, ry: 1.15, rz: 1.15 },
            { x: side * 9, y: 10, z: 4, rx: 1.1, ry: 1.1, rz: 1.1 },
            { x: side * 8.5, y: 6, z: 5, rx: 1.05, ry: 1.05, rz: 1.05 },
            { x: side * 9, y: 2, z: 3.5, rx: 0.9, ry: 0.95, rz: 0.9 },
          ],
          (_x, y) => (y % 4 === 0 ? hairHigh : hairMid),
          'scale',
          6
        );
      }
      break;
    }

    case 'elvenSilkenLocks': {
      // Engkanto: elven golden locks with sculpted tall crown, dramatic asymmetric diagonal sweep bang & pointed-ear cheek wisps + long back locks
      paintScalpCap(13, 17, 2, 5, { sideMaxZ: 4, partX: 4, streakMod: 3 });
      addDomeVolume(14, 19, 0.7, 0.7, 4);
      // Dramatic diagonal asymmetric silken sweep across brow from +X temple to -X cheek (kept y >= 13 above eyes!)
      headGrid.fillTaperedSegment(6, 16, 7, -6, 13, 8, 1.4, 1.2, 1.2, 0.75, 0.85, 0.75, hairHigh, 'scale', 0.4);
      headGrid.fillTaperedSegment(-6, 15, 7, -8, 11, 5, 1.1, 1.0, 1.0, 0.7, 0.8, 0.7, hairMid, 'scale', 0.4);
      // Slender silken sidelocks draping down in front of pointed ears
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * 8, 13, 4,
          side * 8.5, 1, 5,
          1.0, 1.1, 1.0,
          0.65, 0.75, 0.65,
          hairHigh,
          'scale',
          0.42
        );
      }
      // Long flowing golden elven back locks
      for (let y = -6; y <= 16; y++) {
        const wave = Math.round(Math.sin(y * 0.4) * 0.8);
        const halfW = y < -2 ? 5 : 7;
        for (let x = -halfW; x <= halfW; x++) {
          for (let z = -baseMaxZ - 2; z <= -baseMaxZ; z++) {
            headGrid.set(x, y, z, (x + y + wave) % 3 === 0 ? hairHigh : hairMid, 'scale');
          }
        }
      }
      break;
    }

    case 'wildForestMane': {
      // Tamawo: antlers sprout from |x|=5..6, y=16 -> tall arched forest moss-green mane crest strictly inside |x|<=4.2 + bushy sideburns
      paintScalpCap(13, 17, 4, 5, { sideMaxZ: 4, streakMod: 3 });
      for (let y = 15; y <= 21; y++) {
        const u = (y - 15) / 6;
        const rx = 4.2 * (1 - u * 0.25);
        for (let x = -Math.floor(rx); x <= Math.floor(rx); x++) {
          for (let z = -7; z <= 5; z++) {
            if ((x / rx) ** 2 + ((z + 0.5) / 6.5) ** 2 > 1.0) continue;
            const col = (y >= 19 || (Math.abs(x) + z + y) % 3 === 0) ? hairHigh : hairMid;
            headGrid.set(x, y, z, col, 'scale');
          }
        }
      }
      // Bushy forest warrior sideburns
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 3, -2, side * (baseMaxX + 1.5), 13, 4, hairMid, 'scale');
        headGrid.fillBox(side * (baseMaxX + 1), 6, -1, side * (baseMaxX + 1.5), 11, 3, hairHigh, 'scale');
      }
      break;
    }

    case 'layeredNightWaves': {
      // Manananggal: high vampire-enchantress dark dome + straight crisp hime bangs (y=13..15) + squared hime cheek locks
      paintScalpCap(13, 17, 4, 6, { sideMaxZ: 5, partX: 0, streakMod: 4 });
      addDomeVolume(14, 20, 0.9, 0.8, 0);
      // Crisp squared hime-cut front fringe at y=13..15 above eyes
      headGrid.fillBox(-5, 13, 7, 5, 15, 8, hairDeep, 'scale');
      headGrid.fillBox(-4, 15, 8, 4, 15, 8, hairHigh, 'scale');
      // Squared hime sidelocks framing lower cheeks
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * 8, 3, 4, side * 9, 14, 6, hairMid, 'scale');
        headGrid.fillBox(side * 9, 4, 4, side * 9, 12, 5, hairHigh, 'scale');
      }
      break;
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // MYTHIC HERO HAIRSTYLES (4 distinct deity silhouettes)
    // ─────────────────────────────────────────────────────────────────────────────
    case 'datuWarriorTrim': {
      // Apolaki: sun-god helmeted Datu -> trimmed rugged nape & fierce sharp sideburns below y=12 helmet rim
      paintScalpCap(11, 12, 3, 5, { sideMaxZ: 4, streakMod: 5 });
      for (const side of [-1, 1] as const) {
        headGrid.fillBox(side * baseMaxX, 4, 1, side * baseMaxX, 12, 4, hairDeep, 'scale');
        headGrid.fillBox(side * baseMaxX, 6, 3, side * baseMaxX, 11, 4, hairMid, 'scale');
      }
      headGrid.fillBox(-6, 2, -baseMaxZ - 1, 6, 12, -baseMaxZ, hairDeep, 'scale');
      break;
    }

    case 'harvestCenterPart': {
      // Lakapati: center-parted flowing crown + gentle parted forehead tendrils meeting pearl braids & back bun
      paintScalpCap(13, 17, 3, 6, { sideMaxZ: 4, partX: 0, streakMod: 4 });
      addDomeVolume(14, 18, 0.6, 0.6, 0);
      headGrid.fillTaperedSegment(-6, 16, 6, -2, 13, 8, 1.3, 1.1, 1.1, 0.7, 0.8, 0.7, hairHigh, 'scale', 0.4);
      headGrid.fillTaperedSegment(6, 16, 6, 2, 13, 8, 1.3, 1.1, 1.1, 0.7, 0.8, 0.7, hairHigh, 'scale', 0.4);
      break;
    }

    case 'volcanicSweep': {
      // Lalahon: fiery volcano goddess -> swept widow's peak & high wind-swept temples feeding her rear flame ponytail
      paintScalpCap(13, 17, 4, 6, {
        sideMaxZ: 4,
        streakMod: 3,
        frontPeakFn: (x) => (Math.abs(x) <= 1 ? 13 : 15),
      });
      addDomeVolume(15, 19, 0.5, 0.5);
      // Swept-back fierce widow's peak center crest
      headGrid.fillTaperedSegment(0, 14, 8, 0, 19, -4, 1.6, 1.2, 1.5, 1.2, 1.0, 1.2, hairHigh, 'scale', 0.4);
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 14, 5,
          side * (baseMaxX + 1), 16, -7,
          1.2, 1.2, 1.2,
          1.0, 1.1, 1.1,
          hairHigh,
          'scale',
          0.4
        );
      }
      break;
    }

    case 'sovereignSlickBack': {
      // Sidapa: Death Deity -> silver-streaked aristocratic swept widow's peak & sharp slicked-back temples behind ears
      paintScalpCap(13, 18, 2, 6, {
        sideMaxZ: 3,
        streakMod: 3,
        frontPeakFn: (x) => (Math.abs(x) <= 1 ? 13 : 15),
      });
      addDomeVolume(15, 19, 0.4, 0.4);
      headGrid.fillTaperedSegment(0, 13, 8, 0, 19, -5, 1.5, 1.2, 1.4, 1.1, 1.0, 1.2, hairHigh, 'scale', 0.4);
      for (const side of [-1, 1] as const) {
        headGrid.fillTaperedSegment(
          side * baseMaxX, 13, 4,
          side * baseMaxX, 11, -7,
          1.1, 1.2, 1.2,
          0.9, 1.0, 1.0,
          hairHigh,
          'scale',
          0.4
        );
      }
      break;
    }

    case 'default':
    default: {
      paintScalpCap(13, headH + 1, 2, 6, { sideMaxZ: 3, streakMod: 5 });
      break;
    }
  }
}

/**
 * Sculpts muscular wide-stance male legs + greaves / wraps (Apolaki / Sidapa).
 * Includes sculpted quadriceps sweep and gastrocnemius calf definition.
 */
export function sculptMaleLegs(
  grid: VoxelSculptGrid,
  opts: {
    stanceWidth: number;
    stepOffsetZ: number;
    skinBase: number;
    skinLight: number;
    skinShade?: number;
    bootColor: number;
    trimColor: number;
    thighColor: number;
    thighFinish?: MythicFinish;
    calfRadius?: number;
    thighRadius?: number;
  }
): void {
  const {
    stanceWidth,
    stepOffsetZ,
    skinBase,
    skinLight,
    skinShade = skinBase,
    bootColor,
    trimColor,
    thighColor,
    thighFinish = 'scale',
    calfRadius = 3.05,
    thighRadius = 4.05,
  } = opts;

  const buildLeg = (side: -1 | 1, stepZ: number) => {
    const lx = side * stanceWidth;
    // Heavy armored boot / sandal
    grid.fillBox(lx - 2.3, 0, stepZ - 2.8, lx + 2.3, 1, stepZ + 4.4, bootColor, 'brass');
    grid.fillBox(lx - 2.0, 2, stepZ - 2.4, lx + 2.0, 3, stepZ + 3.2, trimColor, 'brass');

    grid.fillSpline(
      [
        { x: lx, y: 2, z: stepZ - 0.5, rx: 2.1, ry: 2.0, rz: 2.3 },
        { x: lx, y: 12, z: stepZ - 0.6, rx: calfRadius, ry: calfRadius, rz: calfRadius + 0.35 },
        { x: lx * 0.96, y: 22, z: stepZ * 0.5, rx: calfRadius - 0.25, ry: calfRadius - 0.2, rz: calfRadius },
        { x: lx * 0.86, y: 32, z: stepZ * 0.2, rx: thighRadius, ry: thighRadius, rz: thighRadius + 0.35 },
        { x: lx * 0.68, y: 42, z: 0, rx: thighRadius + 0.35, ry: thighRadius + 0.3, rz: thighRadius + 0.3 },
      ],
      (x, y, z) => {
        if (y <= 19) return y % 6 === 0 ? trimColor : bootColor;
        if (y >= 20 && y <= 24) return skinLight;
        if (thighColor === skinBase) {
          const isQuadPeak = z > stepZ * 0.2 + 1.5 && Math.abs(x - lx * 0.85) < 1.6;
          if (isQuadPeak) return skinLight;
          return x * side > Math.abs(lx) ? skinLight : Math.abs(x - lx * 0.85) > thighRadius - 0.6 ? skinShade : skinBase;
        }
        return thighColor;
      },
      (_x, y) => (y <= 19 ? 'brass' : thighColor === skinBase || (y >= 20 && y <= 24) ? 'fin' : thighFinish),
      10
    );

    // Sculpted rear calf gastrocnemius & front vastus lateralis sweep
    grid.fillEllipsoid(lx + side * 0.5, 31, stepZ * 0.25 + 1.2, 1.8, 4.6, 1.8, thighColor === skinBase ? skinLight : thighColor, thighColor === skinBase ? 'fin' : thighFinish);
  };

  buildLeg(-1, stepOffsetZ);
  buildLeg(1, -stepOffsetZ * 0.65);
}

/**
 * Sculpts athletic / buff arms with distinct rounded deltoid cap, bulging bicep peak,
 * tapered elbow, muscular forearm, and sculpted clenched/gripping hand.
 */
export function buildWarriorArm(
  grid: VoxelSculptGrid,
  side: -1 | 1,
  opts: {
    skinBase: number;
    skinLight: number;
    skinShade: number;
    bracerColor: number;
    armThick?: number;
    pose: 'spearRaised' | 'shieldForward' | 'lanternForward' | 'staffOutward';
  }
): void {
  const dir = side;
  const th = opts.armThick ?? 1.25;

  let pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }>;
  let handPos: [number, number, number];

  if (opts.pose === 'spearRaised') {
    pts = [
      { x: 0, y: 0, z: 0, rx: 2.8 * th, ry: 2.8 * th, rz: 2.8 * th }, // heavy deltoid
      { x: dir * 2.2, y: -4.2, z: 1.5, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th }, // bicep peak
      { x: dir * 3.0, y: -6.8, z: 4.5, rx: 2.05 * th, ry: 2.0 * th, rz: 2.05 * th }, // elbow
      { x: dir * 2.5, y: -2.0, z: 8.5, rx: 2.2 * th, ry: 2.15 * th, rz: 2.2 * th }, // muscular forearm
      { x: dir * 2.0, y: 3.0, z: 10.5, rx: 1.7 * th, ry: 1.7 * th, rz: 1.7 * th }, // wrist
    ];
    handPos = [Math.round(dir * 2), 4, 11];
  } else if (opts.pose === 'shieldForward') {
    pts = [
      { x: 0, y: 0, z: 0, rx: 2.8 * th, ry: 2.8 * th, rz: 2.8 * th },
      { x: dir * 2.0, y: -5.5, z: 1.8, rx: 2.55 * th, ry: 2.5 * th, rz: 2.6 * th },
      { x: dir * 2.4, y: -9.5, z: 5.5, rx: 2.1 * th, ry: 2.05 * th, rz: 2.1 * th },
      { x: dir * 1.4, y: -9.0, z: 10.0, rx: 1.95 * th, ry: 1.95 * th, rz: 1.95 * th },
    ];
    handPos = [Math.round(dir * 1), -9, 11];
  } else if (opts.pose === 'lanternForward') {
    pts = [
      { x: 0, y: 0, z: 0, rx: 2.65 * th, ry: 2.65 * th, rz: 2.65 * th },
      { x: dir * 1.8, y: -5.8, z: 1.6, rx: 2.35 * th, ry: 2.35 * th, rz: 2.4 * th },
      { x: dir * 2.0, y: -8.6, z: 6.4, rx: 2.0 * th, ry: 1.95 * th, rz: 2.0 * th },
      { x: dir * 1.4, y: -5.6, z: 11.4, rx: 1.75 * th, ry: 1.75 * th, rz: 1.75 * th },
    ];
    handPos = [Math.round(dir * 1.4), -5, 12];
  } else {
    // staffOutward
    pts = [
      { x: 0, y: 0, z: 0, rx: 2.65 * th, ry: 2.65 * th, rz: 2.65 * th },
      { x: dir * 2.5, y: -6.0, z: 1.0, rx: 2.35 * th, ry: 2.3 * th, rz: 2.35 * th },
      { x: dir * 3.8, y: -11.4, z: 3.5, rx: 2.05 * th, ry: 2.0 * th, rz: 2.05 * th },
      { x: dir * 4.0, y: -13.0, z: 6.2, rx: 1.75 * th, ry: 1.75 * th, rz: 1.75 * th },
    ];
    handPos = [Math.round(dir * 4), -13, 7];
  }

  grid.fillSpline(
    pts,
    (x, y, z) => {
      if (z >= 4.5 && z <= 8.2) return opts.bracerColor;
      return y > -2 || x * dir > 2.2 ? opts.skinLight : opts.skinBase;
    },
    (_x, _y, z) => (z >= 4.5 && z <= 8.2 ? 'brass' : 'fin'),
    9
  );

  // Bulging deltoid cap & bicep highlight
  grid.fillEllipsoid(dir * 0.4, 0.3, 0, 2.9 * th, 2.7 * th, 2.9 * th, opts.skinLight, 'fin');

  const [hx, hy, hz] = handPos;
  grid.fillBox(hx - 1, hy - 1, hz - 1, hx + 1, hy + 1, hz + 1, opts.skinLight, 'fin');
  grid.set(hx, hy + 1, hz + 1, opts.skinBase, 'fin');
  grid.set(hx - dir, hy, hz + 1, opts.skinShade, 'fin');
}

/**
 * Sculpts 3D pectoral mounds and 6-pack abdominal blocks onto a muscular torso grid.
 */
export function sculptMuscularTorsoRelief(
  grid: VoxelSculptGrid,
  opts: {
    pectoralColor: number;
    pectoralHighlight: number;
    pectoralShade: number;
    pectoralFinish?: MythicFinish;
    abColor: number;
    abHighlight: number;
    abFinish?: MythicFinish;
    chestZ: number;
    abZ: number;
    pecSpreadX?: number;
    pecY?: number;
  }
): void {
  const {
    pectoralColor,
    pectoralHighlight,
    pectoralShade,
    pectoralFinish = 'fin',
    abColor,
    abHighlight,
    abFinish = 'fin',
    chestZ,
    abZ,
    pecSpreadX = 3.8,
    pecY = 12.6,
  } = opts;

  // Dual sculpted 3D pectoral mounds with crisp center cleavage groove
  for (const side of [-1, 1] as const) {
    grid.fillEllipsoid(
      side * pecSpreadX,
      pecY,
      chestZ,
      3.1,
      2.5,
      1.5,
      (_x, y, z) => (y > pecY + 0.8 || z > chestZ + 0.6 ? pectoralHighlight : y < pecY - 1.2 ? pectoralShade : pectoralColor),
      pectoralFinish
    );
  }
  // Carve subtle sternum cleft
  grid.carveBox(0, pecY - 2, Math.round(chestZ + 1), 0, pecY + 2, Math.round(chestZ + 2));

  // Sculpted 6-pack abs (2 columns x 3 rows) + oblique ridges
  for (const abY of [2.5, 5.5, 8.3]) {
    for (const side of [-1, 1] as const) {
      grid.fillEllipsoid(
        side * 1.65,
        abY,
        abZ,
        1.15,
        0.95,
        0.85,
        (_x, y) => (y >= abY ? abHighlight : abColor),
        abFinish
      );
    }
  }
  // Lateral oblique ridges
  for (const side of [-1, 1] as const) {
    grid.fillSpline(
      [
        { x: side * 5.0, y: 1.5, z: abZ - 1.2, rx: 1.0, ry: 1.0, rz: 1.0 },
        { x: side * 5.8, y: 6.5, z: abZ - 0.8, rx: 1.1, ry: 1.0, rz: 1.0 },
      ],
      pectoralShade,
      abFinish,
      5
    );
  }
}

/**
 * Sculpts athletic/toned deity legs + sandals (Lalahon / Lakapati / Mayari).
 */
export function sculptDeityLegs(
  grid: VoxelSculptGrid,
  opts: {
    stanceWidth: number;
    stepZFront: number;
    stepZBack: number;
    skinBase: number;
    skinLight: number;
    soleColor: number;
    strapColor: number;
    bootHighColor?: number;
    bootEndY?: number;
    muscleScale?: number;
  }
): void {
  const ms = opts.muscleScale ?? 1.15;
  const buildLeg = (side: -1 | 1, stepZ: number) => {
    const lx = side * opts.stanceWidth;
    grid.fillBox(lx - 1.7, 0, stepZ - 2.3, lx + 1.7, 0, stepZ + 3.5, opts.soleColor, 'brass');
    grid.fillBox(lx - 1.5, 1, stepZ - 2.1, lx + 1.5, 1, stepZ + 3.3, opts.bootHighColor ?? opts.skinBase, opts.bootHighColor ? 'scale' : 'fin');
    grid.fillBox(lx - 1.4, 2, stepZ + 1.2, lx + 1.4, 2, stepZ + 2.0, opts.strapColor, 'brass');
    grid.fillSpline(
      [
        { x: lx, y: 2, z: stepZ - 0.5, rx: 1.55 * ms, ry: 1.55 * ms, rz: 1.65 * ms },
        { x: lx, y: 12, z: stepZ - 0.5, rx: 2.2 * ms, ry: 2.2 * ms, rz: 2.35 * ms },
        { x: lx, y: 22, z: stepZ * 0.5, rx: 2.05 * ms, ry: 2.05 * ms, rz: 2.15 * ms },
        { x: lx * 0.9, y: 33, z: stepZ * 0.25, rx: 2.75 * ms, ry: 2.75 * ms, rz: 2.85 * ms },
        { x: lx * 0.8, y: 42, z: 0, rx: 3.1 * ms, ry: 3.1 * ms, rz: 3.1 * ms },
      ],
      (x, y) => {
        if (opts.bootHighColor !== undefined && opts.bootEndY !== undefined && y <= opts.bootEndY) {
          return y === opts.bootEndY ? opts.strapColor : opts.bootHighColor;
        }
        return x * side > Math.abs(lx) ? opts.skinLight : opts.skinBase;
      },
      (_x, y) =>
        opts.bootHighColor !== undefined && opts.bootEndY !== undefined && y <= opts.bootEndY
          ? y === opts.bootEndY
            ? 'brass'
            : 'scale'
          : 'fin',
      8
    );
  };
  buildLeg(-1, opts.stepZFront);
  buildLeg(1, opts.stepZBack);
}

/**
 * Helper to create a pivot group for a limb/prop attached inside a parent pivot.
 */
export function makeGridGroup(
  attachVoxelGrid: (parent: THREE.Object3D, grid: VoxelSculptGrid, cellSize?: number) => void,
  grid: VoxelSculptGrid,
  U: number,
  pos?: readonly [number, number, number]
): THREE.Group {
  const g = new THREE.Group();
  if (pos) g.position.set(pos[0], pos[1], pos[2]);
  attachVoxelGrid(g, grid, U);
  return g;
}

export { lerpHex };
