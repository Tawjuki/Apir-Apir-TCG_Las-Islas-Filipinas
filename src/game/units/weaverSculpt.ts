import { VoxelSculptGrid, lerpHex } from '../mythics/voxelGrid';
import type { MythicFinish } from '../mythics/shared';
import {
  buildFableHumanoidHead,
  sculptFableLeg,
  shadeFableHex,
  type FableHeadOptions,
} from './fableSculpt';

export { lerpHex, sculptFableLeg, shadeFableHex };

export type HumanoidBodyBuild = 'skinny' | 'slender' | 'athletic' | 'muscular' | 'chubby' | 'stocky';

/**
 * Finds the outermost occupied Z voxel at integer (x, y) facing front (+1) or back (-1).
 */
export function getSurfaceZ(grid: VoxelSculptGrid, x: number, y: number, dir: 1 | -1 = 1): number | null {
  const xi = Math.round(x);
  const yi = Math.round(y);
  for (let z = 24; z >= -24; z--) {
    const zi = dir === 1 ? z : -z;
    if (grid.has(xi, yi, zi)) {
      return zi;
    }
  }
  return null;
}

/**
 * Paints flush onto an existing torso/body grid's front (+1) or back (-1) contour,
 * protruding `protrudeLayers` voxels outward without floating or getting buried.
 */
export function paintSurfaceBox(
  grid: VoxelSculptGrid,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  dir: 1 | -1,
  protrudeLayers: number,
  color: number | ((x: number, y: number, z: number) => number),
  finish: MythicFinish | ((x: number, y: number, z: number) => MythicFinish) = 'scale'
): void {
  const minX = Math.round(Math.min(x0, x1));
  const maxX = Math.round(Math.max(x0, x1));
  const minY = Math.round(Math.min(y0, y1));
  const maxY = Math.round(Math.max(y0, y1));
  const layers = Math.max(0, Math.round(protrudeLayers));

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      const sz = getSurfaceZ(grid, x, y, dir);
      if (sz === null) continue;
      for (let l = 0; l <= layers; l++) {
        const z = sz + l * dir;
        const c = typeof color === 'function' ? color(x, y, z) : color;
        const f = typeof finish === 'function' ? finish(x, y, z) : finish;
        grid.set(x, y, z, c, f);
      }
    }
  }
}

export interface WeaverHeadOptions extends FableHeadOptions {
  hairBun?: { pinColor: number; pearlColor: number };
  glassesColor?: number;
  headMirror?: { bandColor: number; rimColor: number; centerColor: number };
  headBandana?: { cloth: number; clothShade: number; band: number; medallion: number };
  elderBeard?: boolean;
  hexerHood?: { dark: number; mid: number; trim: number };
  hornedBand?: { band: number; horn: number; tip: number };
  diwataCrown?: { gold: number; gem: number; petal: number; earring: number };
  engkantoCirclet?: { gold: number; gem: number };
  tamawoAntlers?: { bark: number; moss: number; bud: number };
  earRingsColor?: number;
}

/**
 * Builds high-resolution MagicaVoxel head + carved non-Z-fighting eyes for Weavers,
 * adding spectacles, crowns, hoods, elder beards, hair buns, and botanical antlers cleanly.
 */
export function buildWeaverHumanoidHead(opts: WeaverHeadOptions): {
  headGrid: VoxelSculptGrid;
  eyesOpenGrid: VoxelSculptGrid;
  eyesClosedGrid: VoxelSculptGrid;
} {
  const { headGrid, eyesOpenGrid, eyesClosedGrid } = buildFableHumanoidHead(opts);
  if (opts.archetype === 'maleLean') {
    headGrid.set(0, 5, 8, opts.skinBase, 'fin');
  }

  if (opts.elderBeard) {
    // Full sculpted elder beard + flowing mustache framing lower jaw (no floating voxels)
    headGrid.fillTaperedSegment(
      0,
      3.5,
      6.5,
      0,
      -4.5,
      7.2,
      4.4,
      2.5,
      1.6,
      1.8,
      1.6,
      1.2,
      (_x, y) => (y < -1 ? opts.hairMid : opts.hairDeep),
      'scale',
      0.4
    );
    headGrid.fillBox(-4, 2, 6, -3, 5, 7, opts.hairMid, 'scale');
    headGrid.fillBox(3, 2, 6, 4, 5, 7, opts.hairMid, 'scale');
    headGrid.fillBox(-3, 3, 7, 3, 4, 8, opts.hairHigh, 'scale');
  }

  if (opts.hairBun) {
    // Classic back hair bun + horizontal brass hairpin + 3 white pearls
    headGrid.fillEllipsoid(0, 10.5, -10.0, 4.2, 3.8, 3.2, opts.hairDeep, 'scale');
    headGrid.fillEllipsoid(0, 11.2, -10.5, 3.2, 2.8, 2.5, opts.hairMid, 'scale');
    headGrid.fillBox(-6, 12, -10, 6, 12, -10, opts.hairBun.pinColor, 'brass');
    for (const px of [-2, 0, 2]) {
      headGrid.set(px, 13, -11, opts.hairBun.pearlColor, 'fin');
      headGrid.set(px, 12, -11, opts.hairBun.pearlColor, 'fin');
    }
  }

  if (opts.glassesColor !== undefined) {
    // Crisp spectacles sitting cleanly in front at z=8, framing eyes (y=8..9) without overlapping eyebrows (y=12) or cheeks (y<=6)
    const gc = opts.glassesColor;
    const gFinish = gc < 0x555555 ? 'fin' : 'brass';
    for (const side of [-1, 1] as const) {
      const minX = side === 1 ? 2 : -6;
      const maxX = side === 1 ? 6 : -2;
      headGrid.fillBox(minX, 11, 8, maxX, 11, 8, gc, gFinish);
      headGrid.fillBox(minX, 7, 8, maxX, 7, 8, gc, gFinish);
      // Outer vertical frame bar (open inner side next to nose bridge so eyes stay 100% unobstructed)
      headGrid.fillBox(side * 6, 7, 8, side * 6, 11, 8, gc, gFinish);
      // Temple arms reaching back cleanly to ears
      headGrid.fillBox(side * 7, 10, 8, side * 8, 10, 8, gc, gFinish);
      headGrid.fillBox(side * 8, 10, 0, side * 8, 10, 8, gc, gFinish);
    }
    // Nose bridge connecting left & right frames cleanly
    headGrid.fillBox(-2, 10, 8, 2, 10, 8, gc, gFinish);
  }

  if (opts.headMirror) {
    const { bandColor, rimColor, centerColor } = opts.headMirror;
    // Headband ring around upper crown
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 8; z++) {
        if (Math.abs(x) === 9 || Math.abs(z) >= 8) {
          if (Math.abs(x) <= 8 || Math.abs(z) <= 8) {
            headGrid.set(x, 15, z, bandColor, 'scale');
            headGrid.set(x, 16, z, bandColor, 'scale');
          }
        }
      }
    }
    // Circular metallic reflector disc on forehead
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        const d = Math.hypot(dx, dy);
        if (d <= 3.1) {
          headGrid.set(dx, 16 + dy, 9, d <= 1.2 ? centerColor : rimColor, 'brass');
        }
      }
    }
    headGrid.fillBox(-1, 15, 8, 1, 17, 8, bandColor, 'scale');
  }

  if (opts.headBandana) {
    const { cloth, clothShade, band, medallion } = opts.headBandana;
    // Draped elder healer headwrap + tied back tails + brass brow amulet
    headGrid.fillEllipsoid(0, 17.5, -0.5, 9.2, 3.6, 8.6, cloth, 'scale');
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 8; z++) {
        if (Math.abs(x) >= 8 || z >= 7 || z <= -8) {
          if (Math.abs(x) <= 8 || Math.abs(z) <= 8) {
            headGrid.set(x, 15, z, band, 'scale');
            headGrid.set(x, 16, z, clothShade, 'scale');
          }
        }
      }
    }
    headGrid.fillBox(-1, 14, 8, 1, 16, 9, medallion, 'brass');
    // Tied cloth tail down back
    headGrid.fillTaperedSegment(2, 15, -8, 4, 8, -11, 1.5, 1.4, 1.2, 0.7, 0.9, 0.7, clothShade, 'scale', 0.4);
  }

  if (opts.hexerHood) {
    const { dark, mid, trim } = opts.hexerHood;
    // Sculpted mystic cowl framing head & draping around crown
    for (let y = 2; y <= 20; y++) {
      const rx = y > 17 ? 10.5 - (y - 17) * 1.4 : 10.2;
      const rz = y > 17 ? 9.5 - (y - 17) * 1.2 : 9.6;
      for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
        for (let z = -Math.ceil(rz); z <= 7; z++) {
          if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
          const isShell = y >= 16 || z <= -5 || Math.abs(x) >= 8;
          if (isShell) {
            const isFrontTrim = (y === 16 || Math.abs(x) >= 8) && z >= 5;
            headGrid.set(
              x,
              y,
              z,
              isFrontTrim ? trim : y >= 18 ? mid : dark,
              'scale'
            );
          }
        }
      }
    }
    // Pointed mystic hood peak arching gracefully back
    headGrid.fillTaperedSegment(0, 18, -3, 0, 21, -11, 4.2, 2.2, 4.0, 1.2, 1.0, 1.4, mid, 'scale', 0.4);
    // Draped hair/hood curtain down back
    headGrid.fillBox(-8, -3, -9, 8, 13, -7, dark, 'scale');
  }

  if (opts.hornedBand) {
    const { band, horn, tip } = opts.hornedBand;
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 8; z++) {
        if ((Math.abs(x) >= 8 || Math.abs(z) >= 8) && (Math.abs(x) <= 8 || Math.abs(z) <= 8)) {
          headGrid.set(x, 15, z, band, 'scale');
          headGrid.set(x, 16, z, band, 'scale');
        }
      }
    }
    for (const side of [-1, 1] as const) {
      headGrid.fillTaperedSegment(
        side * 6,
        16,
        1,
        side * 7.5,
        24,
        -1,
        1.5,
        1.5,
        1.4,
        0.55,
        0.75,
        0.55,
        (_x, y) => (y >= 21.5 ? tip : horn),
        (_x, y) => (y >= 21.5 ? 'emissive' : 'scale'),
        0.4
      );
    }
  }

  if (opts.diwataCrown) {
    const { gold, gem, petal, earring } = opts.diwataCrown;
    // Filigree golden diadem headband
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 8; z++) {
        if ((Math.abs(x) >= 8 || Math.abs(z) >= 8) && (Math.abs(x) <= 8 || Math.abs(z) <= 8)) {
          headGrid.set(x, 16, z, gold, 'brass');
          headGrid.set(x, 17, z, gold, 'brass');
        }
      }
    }
    // Lotus crest centerpiece + glowing emerald gem + flanking petals & blossoms
    headGrid.fillTaperedSegment(0, 17, 7.5, 0, 25, 7, 2.2, 2.0, 0.9, 0.55, 0.9, 0.45, gold, 'brass', 0.4);
    headGrid.fillBox(-1, 19, 8, 1, 21, 9, gem, 'emissive');
    for (const side of [-1, 1] as const) {
      headGrid.fillTaperedSegment(
        side * 3.5,
        17,
        7,
        side * 6.5,
        22.5,
        5.5,
        1.4,
        1.4,
        0.8,
        0.45,
        0.65,
        0.45,
        petal,
        'scale',
        0.4
      );
      headGrid.set(side * 5, 19, 7, gem, 'emissive');
      // Dangling golden earrings from pointed ears
      headGrid.fillBox(side * 10, 4, -1, side * 10, 6, -1, earring, 'brass');
      headGrid.set(side * 10, 3, -1, gem, 'emissive');
    }
  }

  if (opts.engkantoCirclet) {
    const { gold, gem } = opts.engkantoCirclet;
    for (let x = -8; x <= 8; x++) {
      for (let z = -9; z <= 8; z++) {
        if ((Math.abs(x) >= 7 || Math.abs(z) >= 8) && (Math.abs(x) <= 7 || Math.abs(z) <= 8)) {
          headGrid.set(x, 16, z, gold, 'brass');
        }
      }
    }
    // Sculpted elven-noble brow peak & crystal gem
    headGrid.fillBox(-2, 16, 8, 2, 18, 9, gold, 'brass');
    headGrid.fillBox(-1, 17, 9, 1, 19, 9, gem, 'emissive');
    for (const side of [-1, 1] as const) {
      headGrid.set(side * 5, 17, 8, gold, 'brass');
      headGrid.set(side * 5, 18, 8, gold, 'brass');
      headGrid.set(side * 9, 6, 0, gold, 'brass');
    }
  }

  if (opts.tamawoAntlers) {
    const { bark, moss, bud } = opts.tamawoAntlers;
    for (const side of [-1, 1] as const) {
      // Main antler beam curving out and up
      headGrid.fillTaperedSegment(
        side * 5,
        16,
        -1,
        side * 10,
        26,
        -2,
        1.5,
        1.5,
        1.5,
        0.65,
        0.75,
        0.65,
        bark,
        'scale',
        0.4
      );
      // Secondary fork prong
      headGrid.fillTaperedSegment(
        side * 7.5,
        21,
        -1.5,
        side * 12,
        24,
        1.5,
        0.9,
        0.9,
        0.9,
        0.45,
        0.55,
        0.45,
        bark,
        'scale',
        0.4
      );
      // Moss foliage tuft + glowing emerald spirit bud anchored solidly to antler prongs
      headGrid.fillEllipsoid(side * 10, 26, -2, 2.2, 1.8, 2.2, moss, 'scale');
      headGrid.fillBox(side * 10, 26, -2, side * 11, 28, -1, bud, 'emissive');
      headGrid.fillBox(side * 11, 23, 1, side * 12, 25, 2, bud, 'emissive');
    }
  }

  return { headGrid, eyesOpenGrid, eyesClosedGrid };
}

export interface WeaverTorsoStyle {
  lowerColor: number;
  lowerLight: number;
  lowerShade: number;
  upperColor: number;
  upperLight: number;
  upperShade: number;
  beltColor: number;
  buckleColor?: number;
  skinBase: number;
  skinLight: number;
  collarColor?: number;
  lapelColor?: number;
  tieColor?: number;
  gender: 'male' | 'female';
  bodyBuild?: HumanoidBodyBuild;
  hemY?: number; // lowest torso Y (default 35 for trousers, lower like 16 for cassock/robe skirts)
  coatSkirtStyle?: 'none' | 'labCoat' | 'cassock' | 'mysticRobe' | 'splitTunic';
}

/**
 * Sculpts high-resolution torsos with distinct 3D body builds (skinny, slender, athletic,
 * muscular, chubby, stocky), supporting protruding potbellies, flared lats, skirts & lapels.
 */
export function sculptWeaverTorsoBase(opts: WeaverTorsoStyle): VoxelSculptGrid {
  const torso = new VoxelSculptGrid();
  const hemY = opts.hemY ?? 35;
  const waistY = 42;
  const topY = 70;
  const isFemale = opts.gender === 'female';
  const build: HumanoidBodyBuild = opts.bodyBuild ?? (isFemale ? 'slender' : 'athletic');

  for (let y = hemY; y <= topY; y++) {
    let rx: number;
    let rzFront: number;
    let rzBack: number;
    let zShift = 0;

    const isClosedSkirt =
      opts.coatSkirtStyle === 'cassock' || opts.coatSkirtStyle === 'mysticRobe';
    const isOpenTail =
      opts.coatSkirtStyle === 'labCoat' || opts.coatSkirtStyle === 'splitTunic';

    if (y < waistY) {
      const u = (waistY - y) / Math.max(1, waistY - hemY);
      const bellU = isClosedSkirt ? Math.pow(u, 0.52) : u;
      const hasSkirt = opts.coatSkirtStyle && opts.coatSkirtStyle !== 'none';
      const flare = hasSkirt ? u * (isFemale ? 3.2 : build === 'chubby' ? 3.6 : 2.6) : 0;
      const skirtFlareZ = isClosedSkirt ? bellU * (build === 'chubby' ? 7.2 : 6.8) : flare * 0.6;
      const tailSweepZ = isOpenTail ? (waistY - y) / Math.max(1, waistY - hemY) : 0;

      if (build === 'skinny') {
        rx = (isFemale ? 6.0 : 5.6) + (isClosedSkirt ? bellU * 3.0 : flare * 0.75);
        rzFront = 3.5 + skirtFlareZ;
        rzBack = 3.4 + skirtFlareZ + tailSweepZ * 6.0;
      } else if (build === 'slender') {
        rx = (isFemale ? 7.8 : 6.7) + (isClosedSkirt ? bellU * 2.8 : flare * 0.9);
        rzFront = 4.6 + skirtFlareZ;
        rzBack = 4.2 + skirtFlareZ + tailSweepZ * 6.0;
      } else if (build === 'muscular') {
        rx = (isFemale ? 7.6 : 7.4) + flare;
        rzFront = 4.9 + skirtFlareZ;
        rzBack = 4.7 + skirtFlareZ + tailSweepZ * 6.0;
      } else if (build === 'chubby') {
        rx = 9.6 + (isClosedSkirt ? bellU * 3.1 : flare);
        rzFront = 6.5 + (isClosedSkirt ? skirtFlareZ * 0.9 : flare * 0.55);
        rzBack = 5.3 + (isClosedSkirt ? bellU * 8.0 : flare * 0.45);
        zShift = isClosedSkirt ? 1.1 * (1 - bellU * 0.7) : 1.1;
      } else if (build === 'stocky') {
        rx = 9.0 + flare;
        rzFront = 5.8 + skirtFlareZ;
        rzBack = 5.2 + skirtFlareZ + tailSweepZ * 5.8;
        zShift = 0.4;
      } else {
        rx = (isFemale ? 8.2 : 7.6) + flare;
        rzFront = (isFemale ? 5.2 : 4.9) + skirtFlareZ;
        rzBack = (isFemale ? 5.2 : 4.9) + skirtFlareZ + tailSweepZ * 6.0;
      }
      if (isOpenTail) {
        zShift -= tailSweepZ * 4.5;
      }
    } else {
      const t = (y - waistY) / (topY - waistY);

      if (build === 'skinny') {
        if (t < 0.25) {
          const p = t / 0.25;
          rx = (isFemale ? 6.0 : 5.6) - p * 0.8;
          rzFront = 3.5 - p * 0.3;
          rzBack = 3.3 - p * 0.2;
        } else if (t < 0.8) {
          const u = (t - 0.25) / 0.55;
          rx = (isFemale ? 5.2 : 4.8) + u * (isFemale ? 2.1 : 2.9);
          rzFront = 3.2 + u * 0.7 + (isFemale ? Math.sin(u * Math.PI) * 0.6 : 0);
          rzBack = 3.1 + u * 0.6;
        } else {
          const u = (t - 0.8) / 0.2;
          rx = (isFemale ? 7.3 : 7.7) - u * 4.4;
          rzFront = 3.9 - u * 1.4;
          rzBack = 3.7 - u * 1.3;
        }
      } else if (build === 'slender') {
        if (t < 0.26) {
          const p = t / 0.26;
          rx = (isFemale ? 7.8 : 6.7) - p * (isFemale ? 2.6 : 1.1);
          rzFront = 4.6 - p * 0.7;
          rzBack = 4.2 - p * 0.6;
        } else if (t < 0.78) {
          const u = (t - 0.26) / 0.52;
          rx = (isFemale ? 5.2 : 5.6) + u * (isFemale ? 3.2 : 3.3);
          rzFront = 3.9 + Math.sin(u * Math.PI) * (isFemale ? 1.2 : 0.7) + u * 0.3;
          rzBack = 3.6 + u * 0.7;
        } else {
          const u = (t - 0.78) / 0.22;
          rx = (isFemale ? 8.4 : 8.9) - u * 4.8;
          rzFront = 4.2 - u * 1.3;
          rzBack = 4.3 - u * 1.4;
        }
      } else if (build === 'muscular') {
        if (t < 0.22) {
          const p = t / 0.22;
          rx = 7.4 - p * 0.6;
          rzFront = 4.9 - p * 0.3;
          rzBack = 4.7 - p * 0.2;
        } else if (t < 0.79) {
          const u = (t - 0.22) / 0.57;
          rx = 6.8 + u * 6.0; // Dramatic V-taper shoulders & lats (up to 12.8!)
          rzFront = 4.6 + Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.85) * 2.3;
          rzBack = 4.5 + u * 1.5;
          zShift = u * 0.5;
        } else {
          const u = (t - 0.79) / 0.21;
          rx = 12.8 - u * 6.8;
          rzFront = 6.3 - u * 2.2;
          rzBack = 6.0 - u * 2.1;
          zShift = 0.5 * (1 - u);
        }
      } else if (build === 'chubby') {
        // Soft sloping shoulders, widest rounded belly at t~0.34, prominent forward potbelly
        const bellyCurve = Math.sin(Math.min(1, t / 0.78) * Math.PI);
        if (t < 0.45) {
          const u = t / 0.45;
          rx = 9.6 + Math.sin(u * Math.PI * 0.5) * 1.4; // swells to ~11.0 at mid-belly
        } else if (t < 0.82) {
          const u = (t - 0.45) / 0.37;
          rx = 11.0 - u * 1.3; // slopes gently inward to ~9.7 at soft shoulders
        } else {
          const u = (t - 0.82) / 0.18;
          rx = 9.7 - u * 4.5;
        }
        rzFront = t < 0.82 ? 6.4 + bellyCurve * 2.0 : 6.4 - ((t - 0.82) / 0.18) * 2.4;
        rzBack = t < 0.82 ? 5.2 + bellyCurve * 0.5 : 5.2 - ((t - 0.82) / 0.18) * 1.8;
        zShift = t < 0.82 ? 1.0 + bellyCurve * 1.3 : 1.0 * (1 - (t - 0.82) / 0.18);
      } else if (build === 'stocky') {
        // Dense husky rectangular worker torso with minimal waist pinch
        if (t < 0.22) {
          rx = 9.0 - (t / 0.22) * 0.2;
          rzFront = 5.8;
          rzBack = 5.2;
          zShift = 0.4;
        } else if (t < 0.8) {
          const u = (t - 0.22) / 0.58;
          rx = 8.8 + u * 2.7; // reaches 11.5 wide dense frame
          rzFront = 5.8 + u * 0.9;
          rzBack = 5.2 + u * 0.8;
          zShift = 0.4;
        } else {
          const u = (t - 0.8) / 0.2;
          rx = 11.5 - u * 5.6;
          rzFront = 6.7 - u * 2.3;
          rzBack = 6.0 - u * 2.0;
          zShift = 0.4 * (1 - u);
        }
      } else {
        // Athletic balanced standard
        if (isFemale) {
          if (t < 0.25) {
            rx = 7.6 - (t / 0.25) * 1.1;
            rzFront = 4.9 - (t / 0.25) * 0.6;
          } else if (t < 0.78) {
            const u = (t - 0.25) / 0.53;
            rx = 6.5 + u * 2.5;
            rzFront = 4.3 + Math.sin(u * Math.PI) * 1.3;
          } else {
            const u = (t - 0.78) / 0.22;
            rx = 9.0 - u * 4.5;
            rzFront = 4.8 - u * 1.5;
          }
          rzBack = rzFront;
        } else {
          if (t < 0.22) {
            rx = 7.6 - (t / 0.22) * 0.4;
            rzFront = 5.0 - (t / 0.22) * 0.2;
          } else if (t < 0.8) {
            const u = (t - 0.22) / 0.58;
            rx = 7.2 + u * 3.6;
            rzFront = 4.8 + u * 1.5;
          } else {
            const u = (t - 0.8) / 0.2;
            rx = 10.8 - u * 5.0;
            rzFront = 6.3 - u * 2.1;
          }
          rzBack = rzFront;
        }
      }
    }

    const neckHalfX = build === 'skinny' ? 2 : 3;
    const neckHalfZ = build === 'skinny' ? 2 : 3;
    const maxXi = Math.ceil(rx);
    const minZi = Math.floor(zShift - rzBack);
    const maxZi = Math.ceil(zShift + rzFront);

    for (let x = -maxXi; x <= maxXi; x++) {
      const groove =
        y >= 53 && y <= 65 && Math.abs(x) <= 1
          ? build === 'muscular'
            ? 0.86
            : build === 'chubby'
              ? 0.96
              : 0.9
          : 1.0;
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceRadFactor = Math.sqrt(Math.max(0, 1 - xTerm));
      const sliceMaxFront = zShift + rzFront * groove * sliceRadFactor;
      const sliceMinBack = zShift - rzBack * sliceRadFactor;

      for (let z = minZi; z <= maxZi; z++) {
        // Hollow inner skirt cavity below hip joint (y <= 37) for cassocks/robes
        if (isClosedSkirt && y <= 37) {
          const innerRx = Math.max(1.5, rx - 1.25);
          const innerDz = z - zShift;
          const innerRz = Math.max(1.5, (innerDz >= 0 ? rzFront : rzBack) - 1.25);
          if ((x / innerRx) ** 2 + (innerDz / innerRz) ** 2 <= 1.0) continue;
        }

        // Open coat / split tunic: keep only rear coat-tail swept behind swinging thighs below y <= 37
        if (isOpenTail && y <= 37) {
          const legSwingBackZ = -((37 - y) * 0.65 + 4.8);
          if (y <= 35) {
            if (z > legSwingBackZ) continue;
          } else if (z > -4.8 && Math.abs(x) >= 2) {
            continue;
          }
        }

        const dz = z - zShift;
        const rzActive = dz >= 0 ? rzFront * (y >= 53 && y <= 65 && dz > 0 ? groove : 1.0) : rzBack;
        if (xTerm + (dz / rzActive) ** 2 > 1.0) continue;

        const isFrontShell = z >= sliceMaxFront - 1.6;
        const isFrontEdge = z >= sliceMaxFront - 2.4;
        const isBackEdge = z <= sliceMinBack + 1.8;

        let color = opts.upperColor;
        let finish: MythicFinish = 'scale';

        if (y >= 67) {
          // Neck / upper collar
          if (Math.abs(x) <= neckHalfX && Math.abs(z) <= neckHalfZ) {
            color = z > 0 ? opts.skinLight : opts.skinBase;
            finish = 'fin';
          } else {
            color = opts.collarColor ?? opts.upperLight;
          }
        } else if (y >= 41 && y <= 44) {
          // Belt / sash conforms to actual outer contour
          if (opts.buckleColor !== undefined && isFrontShell && Math.abs(x) <= 1) {
            color = opts.buckleColor;
            finish = 'brass';
          } else {
            color = opts.beltColor;
          }
        } else if (y < 41) {
          // Lower garment / skirt / coat tails
          if (
            opts.coatSkirtStyle === 'labCoat' ||
            opts.coatSkirtStyle === 'splitTunic'
          ) {
            color = isFrontEdge && Math.abs(x) <= 3 ? opts.lowerColor : dz > 0 ? opts.upperLight : opts.upperShade;
          } else {
            color = isFrontEdge ? opts.lowerLight : isBackEdge ? opts.lowerShade : opts.lowerColor;
          }
        } else {
          // Upper chest & back
          color = isFrontEdge ? opts.upperLight : isBackEdge ? opts.upperShade : opts.upperColor;
          if (opts.lapelColor !== undefined && isFrontShell && y >= 50 && Math.abs(x) >= 2 && Math.abs(x) <= 4) {
            color = opts.lapelColor;
          }
          if (opts.tieColor !== undefined && isFrontShell && y >= 46 && y <= 65 && Math.abs(x) <= 1) {
            color = opts.tieColor;
          }
        }
        torso.set(x, y, z, color, finish);
      }
    }
  }

  return torso;
}

export interface WeaverArmOpts {
  upperColor: number;
  upperShade: number;
  upperLight: number;
  skinBase: number;
  skinLight: number;
  skinShade: number;
  cuffColor?: number;
  cuffFinish?: MythicFinish;
  sleeveEndY?: number;
  armThick?: number;
  pose: 'relaxed' | 'holdSide' | 'cradle' | 'raiseStaff';
}

/**
 * Sculpts a smooth high-resolution Weaver arm + optional attached hand prop callback.
 * Every cell stays 100% connected to the arm grid.
 */
export function sculptWeaverArm(
  side: -1 | 1,
  opts: WeaverArmOpts,
  attachProp?: (grid: VoxelSculptGrid, handPos: [number, number, number], side: -1 | 1) => void
): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const dir = side;
  const th = opts.armThick ?? 1.0;
  const sleeveEndY = opts.sleeveEndY ?? -15;

  let pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }>;
  let handPos: [number, number, number];

  if (opts.pose === 'cradle') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.1 * th, ry: 2.9 * th, rz: 3.1 * th },
      { x: dir * 0.8, y: -7.5, z: 0.8, rx: 2.6 * th, ry: 2.5 * th, rz: 2.6 * th },
      { x: dir * 0.4, y: -14.0, z: 3.6, rx: 2.15 * th, ry: 2.1 * th, rz: 2.2 * th },
      { x: -dir * 1.4, y: -13.5, z: 9.5, rx: 1.8 * th, ry: 1.8 * th, rz: 1.85 * th },
    ];
    handPos = [Math.round(-dir * 1.6), -13, 11];
  } else if (opts.pose === 'raiseStaff') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.15 * th, ry: 2.9 * th, rz: 3.15 * th },
      { x: dir * 1.0, y: -7.5, z: 1.4, rx: 2.65 * th, ry: 2.6 * th, rz: 2.65 * th },
      { x: dir * 1.0, y: -13.5, z: 4.5, rx: 2.2 * th, ry: 2.15 * th, rz: 2.25 * th },
      { x: dir * 0.5, y: -15.0, z: 9.2, rx: 1.8 * th, ry: 1.8 * th, rz: 1.85 * th },
    ];
    handPos = [Math.round(dir * 0.5), -15, 10];
  } else if (opts.pose === 'holdSide') {
    pts = [
      { x: -dir * 0.8, y: 0, z: 0, rx: 3.15 * th, ry: 2.9 * th, rz: 3.15 * th },
      { x: dir * 1.0, y: -7.5, z: 0.4, rx: 2.65 * th, ry: 2.6 * th, rz: 2.65 * th },
      { x: dir * 1.2, y: -14.5, z: 1.6, rx: 2.2 * th, ry: 2.15 * th, rz: 2.2 * th },
      { x: dir * 1.0, y: -21.2, z: 3.2, rx: 1.8 * th, ry: 1.8 * th, rz: 1.8 * th },
    ];
    handPos = [Math.round(dir * 1.0), -22, 3];
  } else {
    pts = [
      { x: -dir * 1.4, y: 0, z: 0, rx: 3.1 * th, ry: Math.min(3.4, 2.85 * th), rz: Math.min(3.55, 3.05 * th) },
      { x: dir * 1.0, y: -7.5, z: 0.3, rx: 2.6 * th, ry: 2.55 * th, rz: 2.6 * th },
      { x: dir * 1.1, y: -14.5, z: 1.0, rx: 2.15 * th, ry: 2.1 * th, rz: 2.15 * th },
      { x: dir * 0.8, y: -21.5, z: 2.0, rx: 1.75 * th, ry: 1.75 * th, rz: 1.75 * th },
    ];
    handPos = [Math.round(dir * 0.8), -22, 2];
  }

  grid.fillSpline(
    pts,
    (x, y, z) => {
      if (y >= sleeveEndY && z <= 5.5) {
        if (Math.abs(y - sleeveEndY) < 1.3) return opts.upperShade;
        return z > 1.2 ? opts.upperLight : opts.upperColor;
      }
      if (opts.cuffColor !== undefined && Math.abs(y - sleeveEndY) < 2.2 && z <= 6.8) {
        return opts.cuffColor;
      }
      return x * dir > 1.4 || z > 1.4 ? opts.skinLight : opts.skinBase;
    },
    (_x, y, z) => {
      if (y >= sleeveEndY && z <= 5.5) return 'scale';
      if (opts.cuffColor !== undefined && Math.abs(y - sleeveEndY) < 2.2 && z <= 6.8) {
        return opts.cuffFinish ?? 'brass';
      }
      return 'fin';
    },
    10
  );

  // Sculpted deltoid shoulder cap (clamped in relaxed pose so thicker arms remain cleanly within bounds)
  const deltRy = opts.pose === 'relaxed' ? Math.min(3.45, 2.9 * th) : 2.9 * th;
  const deltRz = opts.pose === 'relaxed' ? Math.min(3.6, 3.1 * th) : 3.2 * th;
  grid.fillEllipsoid(dir * 0.1, 0.1, 0, 3.2 * th, deltRy, deltRz, opts.upperLight, 'scale');

  // Sculpted hand & thumb
  const [hx, hy, hz] = handPos;
  grid.fillEllipsoid(hx, hy, hz, 1.8 * th, 1.9 * th, 1.8 * th, opts.skinBase, 'fin');
  grid.fillBox(hx - 1, hy, hz + 1, hx + 1, hy + 1, hz + 2, opts.skinLight, 'fin');
  grid.set(hx - dir * 2, hy + 1, hz + 1, opts.skinLight, 'fin');

  if (attachProp) {
    attachProp(grid, handPos, side);
  }
  return grid;
}

/**
 * Sculpts Diwata's cambered emerald-and-gold botanical butterfly wings on a 2x VoxelSculptGrid.
 */
export function sculptButterflyWingGrid(
  side: 1 | -1,
  opts: {
    gold: number;
    emerald: number;
    emeraldBright: number;
    tealDeep: number;
    ivory: number;
  }
): VoxelSculptGrid {
  const wg = new VoxelSculptGrid();

  // Golden upper leading wing rib arching up & out
  wg.fillSpline(
    [
      { x: -side * 1.2, y: 0, z: 0, rx: 1.8, ry: 1.6, rz: 1.8 },
      { x: side * 7, y: 5.5, z: -1.0, rx: 1.3, ry: 1.1, rz: 1.3 },
      { x: side * 16, y: 9.5, z: -2.8, rx: 1.1, ry: 0.9, rz: 1.1 },
      { x: side * 24, y: 11.2, z: -5.2, rx: 0.85, ry: 0.75, rz: 0.9 },
    ],
    opts.gold,
    'brass',
    12
  );

  // Upper forewing gossamer lobe
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const x0 = side * (1.2 + u * 21.5);
    const y0 = u * 10.6;
    const z0 = -u * 5.0;
    const dropY = 7.0 + Math.sin(u * Math.PI) * 3.0;
    const dropZ = 2.0;
    wg.fillTaperedSegment(
      x0,
      y0,
      z0,
      x0 + side * 0.8,
      y0 - dropY,
      z0 - dropZ,
      1.3,
      0.85,
      0.85,
      1.0,
      0.75,
      0.75,
      (_x, y) => {
        if (u > 0.75 && y > y0 - 2.5) return opts.gold;
        if (Math.abs(u - 0.55) < 0.14 && Math.abs(y - (y0 - 3.0)) < 1.8) return opts.ivory;
        if (y < y0 - dropY * 0.78) return opts.tealDeep;
        return opts.emeraldBright;
      },
      (_x, y) => (u > 0.75 && y > y0 - 2.5 ? 'brass' : y < y0 - dropY * 0.78 ? 'scale' : 'emissive'),
      0.32
    );
  }

  // Lower hindwing scalloped lobe
  wg.fillSpline(
    [
      { x: side * 1.5, y: -1.5, z: -0.5, rx: 1.4, ry: 1.2, rz: 1.2 },
      { x: side * 9.0, y: -5.5, z: -2.2, rx: 1.0, ry: 0.9, rz: 0.9 },
      { x: side * 15.0, y: -10.5, z: -4.2, rx: 0.75, ry: 0.7, rz: 0.75 },
    ],
    opts.gold,
    'brass',
    10
  );

  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const x0 = side * (2.0 + u * 13.0);
    const y0 = -2.0 - u * 4.5;
    const z0 = -1.0 - u * 2.5;
    wg.fillTaperedSegment(
      x0,
      y0,
      z0,
      x0 + side * 1.2,
      y0 - (5.5 - u * 1.8),
      z0 - 1.5,
      1.1,
      0.65,
      0.65,
      0.8,
      0.5,
      0.5,
      u > 0.65 ? opts.emeraldBright : opts.emerald,
      u > 0.65 ? 'emissive' : 'scale',
      0.45
    );
  }

  return wg;
}
