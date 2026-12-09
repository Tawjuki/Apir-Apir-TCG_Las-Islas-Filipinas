import { VoxelSculptGrid, lerpHex } from '../mythics/voxelGrid';
import type { MythicFinish } from '../mythics/shared';
import { sculptMuscularTorsoRelief } from '../mythics/humanoidSculpt';
import {
  buildWeaverHumanoidHead,
  getSurfaceZ,
  paintSurfaceBox,
  sculptFableLeg,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
  shadeFableHex,
  type HumanoidBodyBuild,
  type WeaverHeadOptions,
} from './weaverSculpt';

export {
  buildWeaverHumanoidHead,
  getSurfaceZ,
  lerpHex,
  paintSurfaceBox,
  sculptFableLeg,
  sculptMuscularTorsoRelief,
  sculptWeaverArm,
  sculptWeaverTorsoBase,
  shadeFableHex,
  type HumanoidBodyBuild,
  type WeaverHeadOptions,
};

export const MAKER_SKIN = {
  moreno: { base: 0xb8764c, light: 0xce8b5f, shade: 0x8c5533, lip: 0x6e3f27, lipH: 0x8a5235 },
  sun: { base: 0xad683e, light: 0xc27b50, shade: 0x824a28, lip: 0x663720, lipH: 0x82492c },
  gold: { base: 0xc9966b, light: 0xdcae84, shade: 0xa1714b, lip: 0x994549, lipH: 0xb55a5e },
  weath: { base: 0x9c603e, light: 0xb37450, shade: 0x734227, lip: 0x5c3420, lipH: 0x78472f },
  fair: { base: 0xe3b48f, light: 0xf2cab0, shade: 0xbd8d68, lip: 0x9e5745, lipH: 0xb86f5b },
} as const;

/**
 * Sculpts a detailed conical woven Salakot hat directly onto a humanoid headGrid.
 */
export function sculptSalakotOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    brimColor: number;
    crownColor: number;
    trimColor: number;
    finialColor?: number;
    baseY?: number;
    radius?: number;
  }
): void {
  const baseY = opts.baseY ?? 15;
  const maxR = opts.radius ?? 13.5;
  const brimEdge = shadeFableHex(opts.brimColor, 0.78);
  const rib = shadeFableHex(opts.crownColor, 0.72);
  const finial = opts.finialColor ?? 0xd9b24c;

  // Inner head-band collar anchoring hat firmly to cranium without air gap
  for (let y = baseY - 1; y <= baseY + 1; y++) {
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 8; z++) {
        if (Math.hypot(x, z) <= 9.2 && (y === baseY + 1 || Math.hypot(x, z) >= 7.2)) {
          headGrid.set(x, y, z, brimEdge, 'scale');
        }
      }
    }
  }

  // Conical 8-tier flared woven crown + structural radial ribs
  const tiers = 9;
  for (let t = 0; t <= tiers; t++) {
    const u = t / tiers;
    const y = baseY + Math.round(u * 8);
    const r = Math.max(1.8, maxR * (1 - u * 0.86));
    const rInner = t === 0 ? 7.2 : Math.max(0, r - 2.4);
    const ceilR = Math.ceil(r);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        const d = Math.hypot(x, z);
        if (d > r + 0.15) continue;
        if (t <= 2 && d < rInner) continue;
        let col = opts.crownColor;
        if (t === 0 && d >= r - 1.2) {
          col = brimEdge;
        } else if (t === 0) {
          col = opts.brimColor;
        } else if (t === 4 || t === 7) {
          col = opts.trimColor;
        } else if (Math.abs(x) <= 0.6 || Math.abs(z) <= 0.6 || Math.abs(Math.abs(x) - Math.abs(z)) <= 0.7) {
          col = rib;
        } else if (t % 2 === 1) {
          col = opts.brimColor;
        }
        headGrid.set(x, y, z, col, 'scale');
        if (t > 0 && d <= r - 0.8) {
          headGrid.set(x, y - 1, z, brimEdge, 'scale');
        }
      }
    }
  }

  // Chin cord straps down temples
  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 9, 10, 1, side * 9, baseY, 1, brimEdge, 'scale');
  }

  // Turned brass finial spire at apex
  const topY = baseY + 9;
  headGrid.fillBox(-2, topY, -2, 2, topY, 2, shadeFableHex(finial, 0.86), 'brass');
  headGrid.fillBox(-1, topY + 1, -1, 1, topY + 2, 1, finial, 'brass');
  headGrid.set(0, topY + 3, 0, shadeFableHex(finial, 1.14), 'brass');
}

/**
 * Sculpts a peaked service cap (PNP police cap, tanod watchman cap) on headGrid.
 */
export function sculptPeakedCapOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    visorColor: number;
    crownColor: number;
    pipeColor: number;
    bandColor: number;
    emblemColor: number;
    emblemFinish?: MythicFinish;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 15;
  const crownTop = baseY + 6;

  // Main cap body & piped flared top
  for (let y = baseY; y <= crownTop; y++) {
    const u = (y - baseY) / (crownTop - baseY);
    const rx = 8.8 + (u > 0.5 ? (u - 0.5) * 2.0 : 0);
    const rz = 9.0 + (u > 0.5 ? (u - 0.5) * 1.8 : 0);
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
        let col = opts.crownColor;
        let fin: MythicFinish = 'scale';
        if (y === baseY) {
          col = opts.bandColor;
        } else if (y === baseY + 1 && z > 6) {
          col = opts.bandColor;
          fin = opts.emblemFinish ?? 'brass';
        } else if (y === crownTop - 1 && (x / rx) ** 2 + (z / rz) ** 2 > 0.72) {
          col = opts.pipeColor;
        }
        headGrid.set(x, y, z, col, fin);
      }
    }
  }

  // Glossy curved front visor well above eye sockets (y = baseY..baseY+1 -> >= 15)
  for (let x = -7; x <= 7; x++) {
    const zReach = Math.round(12.5 - (x * x) * 0.08);
    for (let z = 6; z <= zReach; z++) {
      headGrid.set(x, baseY, z, opts.visorColor, 'fin');
      if (z <= 9) headGrid.set(x, baseY + 1, z, opts.visorColor, 'fin');
    }
  }

  // Front crest emblem
  headGrid.fillBox(-1, baseY + 2, 8, 1, baseY + 4, 9, opts.emblemColor, opts.emblemFinish ?? 'brass');
  headGrid.set(0, baseY + 5, 9, opts.emblemColor, opts.emblemFinish ?? 'brass');
}

/**
 * Sculpts a sculpted hard hat (Mason) or firefighter helmet with rear neck guard (Bumbero).
 */
export function sculptHardHatOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    shellColor: number;
    brimColor: number;
    ridgeColor: number;
    badgeColor: number;
    badgeFinish?: MythicFinish;
    strapColor: number;
    rearNeckShield?: boolean;
    earFlaps?: boolean;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 15;
  // Dome shell
  for (let y = baseY; y <= baseY + 7; y++) {
    const u = (y - baseY) / 7;
    const rx = 9.4 * Math.sqrt(Math.max(0.08, 1 - u * u * 0.78));
    const rz = 9.6 * Math.sqrt(Math.max(0.08, 1 - u * u * 0.78));
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
        const isRidge = Math.abs(x) <= 1 && y >= baseY + 4;
        headGrid.set(x, y, z, isRidge ? opts.ridgeColor : opts.shellColor, 'scale');
      }
    }
  }
  // Raised crest spine along crown
  headGrid.fillBox(-1, baseY + 5, -7, 1, baseY + 8, 7, opts.ridgeColor, 'scale');

  // Rim brim
  for (let x = -10; x <= 10; x++) {
    const zFront = Math.round(12.2 - (x * x) * 0.045);
    const zBack = opts.rearNeckShield ? -Math.round(13.5 - (x * x) * 0.045) : -Math.round(10.4 - (x * x) * 0.04);
    for (let z = zBack; z <= zFront; z++) {
      if (Math.hypot(x, z * 0.8) <= 12.5) {
        headGrid.set(x, baseY, z, opts.brimColor, 'scale');
      }
    }
  }

  // Front shield / badge
  headGrid.fillBox(-2, baseY + 1, 8, 2, baseY + 4, 10, opts.badgeColor, opts.badgeFinish ?? 'scale');
  headGrid.fillBox(-1, baseY + 4, 8, 1, baseY + 5, 9, opts.badgeColor, opts.badgeFinish ?? 'scale');

  // Rear ratchet strap
  headGrid.fillBox(-4, baseY - 1, -10, 4, baseY, -9, opts.strapColor, 'scale');

  if (opts.earFlaps) {
    for (const side of [-1, 1] as const) {
      headGrid.fillBox(side * 9, baseY - 4, -3, side * 9, baseY, 1, opts.strapColor, 'scale');
    }
  }
}

/**
 * Sculpts a tactical combat helmet with NVGs (Sundalo).
 * Kept compact (width <= 21 voxels, depth <= 22 voxels) for keyHumanIds bounds.
 */
export function sculptCombatHelmetOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    shellColor: number;
    shellLight: number;
    bandColor: number;
    nvgColor: number;
    lensColor: number;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 14;
  // Ballistic dome
  for (let y = baseY; y <= baseY + 7; y++) {
    const u = (y - baseY) / 7;
    const rx = 9.6 * Math.sqrt(Math.max(0.12, 1 - u * u * 0.78));
    const rz = 9.8 * Math.sqrt(Math.max(0.12, 1 - u * u * 0.78));
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      for (let z = -Math.ceil(rz); z <= Math.ceil(rz); z++) {
        if ((x / rx) ** 2 + (z / rz) ** 2 > 1.0) continue;
        // Clear front face brow area below y = 15
        if (y === baseY && z > 6) continue;
        const isBand = y === baseY + 1;
        const isTop = y >= baseY + 5;
        headGrid.set(x, y, z, isBand ? opts.bandColor : isTop ? opts.shellLight : opts.shellColor, 'scale');
      }
    }
  }
  // Cheek/ear armor flaps framing sides cleanly
  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 9, 10, -6, side * 9, baseY + 1, 1, opts.shellColor, 'scale');
  }
  // Front NVG mount & flipped-up dual tubes with cyan night-vision lenses
  headGrid.fillBox(-2, baseY + 1, 8, 2, baseY + 3, 10, opts.nvgColor, 'brass');
  for (const side of [-1, 1] as const) {
    headGrid.fillBox(side * 2 - (side < 0 ? 0 : 1), baseY + 3, 9, side * 2 + (side > 0 ? 0 : 1), baseY + 4, 11, opts.nvgColor, 'brass');
    headGrid.set(side * 2, baseY + 3, 11, opts.lensColor, 'brass');
  }
  // Rear counterweight pouch
  headGrid.fillBox(-3, baseY, -10, 3, baseY + 2, -9, opts.bandColor, 'scale');
}

/**
 * Sculpts a wide woven straw hat with dark ribbon & side bow (Maglalako).
 */
export function sculptStrawHatOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    strawColor: number;
    strawLight: number;
    strawShade: number;
    bandColor: number;
    bowColor: number;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 15;
  // Inner crown socket
  headGrid.fillEllipsoid(0, baseY + 2, 0, 8.6, 3.5, 8.6, opts.strawShade, 'scale');

  // Wide brim
  for (let x = -13; x <= 13; x++) {
    for (let z = -13; z <= 13; z++) {
      const d = Math.hypot(x, z);
      if (d <= 13.0 && d >= 7.0) {
        const edge = d >= 11.8;
        headGrid.set(x, baseY + 1, z, edge ? opts.strawShade : (Math.round(d) % 2 === 0 ? opts.strawColor : opts.strawLight), 'scale');
      }
    }
  }

  // Stepped cylindrical crown + navy ribbon band + side bow
  for (let y = baseY + 2; y <= baseY + 6; y++) {
    const r = y === baseY + 6 ? 7.2 : 8.5;
    for (let x = -9; x <= 9; x++) {
      for (let z = -9; z <= 9; z++) {
        if (Math.hypot(x, z) <= r) {
          const isRibbon = y <= baseY + 3;
          headGrid.set(x, y, z, isRibbon ? opts.bandColor : y === baseY + 6 ? opts.strawShade : opts.strawColor, 'scale');
        }
      }
    }
  }
  headGrid.fillBox(8, baseY + 2, -1, 9, baseY + 3, 2, opts.bowColor, 'scale');
}

/**
 * Sculpts rounded forging goggles resting cleanly on the forehead (y = 15..18, above eye sockets).
 */
export function sculptForeheadGoggles(
  headGrid: VoxelSculptGrid,
  opts: {
    bandColor: number;
    frameColor: number;
    lensColor: number;
    rivetColor: number;
    baseY?: number;
  }
): void {
  const y0 = opts.baseY ?? 15;
  // Sweatband wrapping around cranium
  for (let x = -9; x <= 9; x++) {
    for (let z = -9; z <= 8; z++) {
      if ((Math.abs(x) >= 8 || Math.abs(z) >= 8) && (Math.abs(x) <= 8 || Math.abs(z) <= 8)) {
        headGrid.set(x, y0, z, opts.bandColor, 'scale');
        headGrid.set(x, y0 + 1, z, opts.bandColor, 'scale');
      }
    }
  }
  headGrid.fillBox(-2, y0, -9, 2, y0 + 1, -9, shadeFableHex(opts.bandColor, 0.78), 'scale');
  // Dual circular goggles perched on brow
  for (const side of [-1, 1] as const) {
    const cx = side * 4;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -1; dy <= 2; dy++) {
        const d = Math.hypot(dx, dy - 0.5);
        if (d <= 2.3) {
          const isLens = d <= 1.25;
          headGrid.set(cx + dx, y0 + 1 + dy, 8, opts.frameColor, 'brass');
          headGrid.set(cx + dx, y0 + 1 + dy, 9, isLens ? opts.lensColor : opts.frameColor, isLens ? 'brass' : 'brass');
        }
      }
    }
    headGrid.set(side * 7, y0 + 1, 8, opts.rivetColor, 'brass');
  }
  headGrid.fillBox(-1, y0 + 1, 8, 1, y0 + 2, 9, opts.bandColor, 'scale');
}

/**
 * Sculpts layered crimson Putong warrior turban + brass clasp + sweeping crest plume (Manggugubat).
 */
export function sculptPutongTurbanOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    cloth: number;
    clothShade: number;
    claspGold: number;
    plumeBase: number;
    plumeTip: number;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 14;
  headGrid.fillEllipsoid(0, baseY + 2, -0.5, 9.5, 3.8, 9.2, opts.cloth, 'scale');
  headGrid.fillEllipsoid(0, baseY + 5, -0.5, 7.6, 2.4, 7.6, opts.clothShade, 'scale');
  // Wrap folds
  for (let x = -9; x <= 9; x++) {
    for (let z = -9; z <= 8; z++) {
      if ((Math.abs(x) >= 8 || Math.abs(z) >= 8) && (Math.abs(x) <= 8 || Math.abs(z) <= 8)) {
        headGrid.set(x, baseY, z, opts.cloth, 'scale');
        headGrid.set(x, baseY + 1, z, opts.clothShade, 'scale');
      }
    }
  }
  // Trailing knot drape on right side
  headGrid.fillTaperedSegment(8.5, baseY + 1, -2, 10, baseY - 5, -4, 1.5, 1.4, 1.5, 0.8, 1.0, 0.8, opts.cloth, 'scale', 0.4);
  // Gold front brooch
  headGrid.fillBox(-2, baseY + 1, 8, 2, baseY + 4, 9, opts.claspGold, 'brass');
  // Sweeping crown plume anchored solidly through clasp/turban top
  headGrid.fillSpline(
    [
      { x: 0, y: baseY + 6, z: 0, rx: 1.5, ry: 1.5, rz: 2.2 },
      { x: 0, y: baseY + 10, z: -2, rx: 1.1, ry: 1.4, rz: 2.4 },
      { x: 0, y: baseY + 13, z: -5, rx: 0.75, ry: 1.1, rz: 2.0 },
    ],
    (_x, y) => (y >= baseY + 11 ? opts.plumeTip : opts.plumeBase),
    'scale',
    10
  );
}

/**
 * Sculpts Tindera's head kerchief pad + woven Bilao tray brimming with colorful produce.
 * Kept within radius <= 10 so keyHumanIds width <= 1.15u.
 */
export function sculptBilaoTrayOnHead(
  headGrid: VoxelSculptGrid,
  opts: {
    padColor: number;
    trayColor: number;
    rimColor: number;
    baseY?: number;
  }
): void {
  const baseY = opts.baseY ?? 18;
  // Wrapped cloth dikitan pad resting on crown
  headGrid.fillEllipsoid(0, baseY, -0.5, 8.6, 1.6, 8.4, opts.padColor, 'scale');
  // Circular woven Bilao tray (radius 10.4 -> width 21 voxels <= 0.82u, within 1.15u cap)
  for (let x = -10; x <= 10; x++) {
    for (let z = -10; z <= 10; z++) {
      const d = Math.hypot(x, z);
      if (d <= 10.4) {
        const isRim = d >= 8.6;
        headGrid.set(x, baseY + 1, z, opts.trayColor, 'scale');
        headGrid.set(x, baseY + 2, z, isRim ? opts.rimColor : opts.trayColor, 'scale');
        if (isRim) {
          headGrid.set(x, baseY + 3, z, opts.rimColor, 'scale');
          headGrid.set(x, baseY + 4, z, opts.rimColor, 'scale');
        }
      }
    }
  }
  // Abundant tall heap of sculpted tropical fruits & vegetables inside tray
  headGrid.fillEllipsoid(-4, baseY + 5, 3, 3.4, 2.6, 3.4, 0xf2b729, 'scale'); // golden mangoes
  headGrid.fillEllipsoid(4, baseY + 5, 2, 3.5, 2.7, 3.3, 0x56a346, 'scale'); // pechay greens
  headGrid.fillEllipsoid(0, baseY + 5, -4, 3.5, 2.8, 3.3, 0xd9433b, 'scale'); // tomatoes
  headGrid.fillEllipsoid(0, baseY + 6, 1, 2.8, 2.4, 2.8, 0xe87a24, 'scale'); // papayas
  headGrid.fillEllipsoid(4, baseY + 4, -4, 1.8, 1.5, 2.6, 0x6b3282, 'scale'); // purple talong
  headGrid.fillEllipsoid(0, baseY + 4, 4, 2.2, 1.6, 1.8, 0xe67b24, 'scale'); // kabocha squash
  headGrid.fillEllipsoid(-5, baseY + 4, -3, 1.8, 1.5, 1.8, 0x9bd63c, 'scale'); // calamansi
}

export type ColossusTorsoShape = 'barrel' | 'vTaper' | 'hulk' | 'potbelly' | 'pear';

/**
 * Sculpts differentiated muscular or pot-bellied colossus torsos (y = 31..69) for monsters & ogres.
 */
export function sculptColossusBarrelTorso(opts: {
  skinBase: number;
  skinLight: number;
  skinShade: number;
  loinColor: number;
  beltColor: number;
  buckleColor?: number;
  skinFinish?: MythicFinish;
  shape?: ColossusTorsoShape;
}): VoxelSculptGrid {
  const torso = new VoxelSculptGrid();
  const fin = opts.skinFinish ?? 'fin';
  const shape: ColossusTorsoShape = opts.shape ?? 'barrel';

  for (let y = 31; y <= 69; y++) {
    const t = (y - 31) / 38;
    let rx: number;
    let rzFront: number;
    let rzBack: number;
    let zShift = 0;

    if (shape === 'vTaper') {
      // Hyper-wide bull/warrior colossus (Sarangay): tight waist -> massive shoulder span
      if (t < 0.25) {
        rx = 9.8 + t * 2.2;
        rzFront = 7.4 + t * 1.8;
        rzBack = rzFront;
      } else if (t < 0.8) {
        const u = (t - 0.25) / 0.55;
        rx = 10.35 + u * 6.0;
        rzFront = 7.85 + Math.sin(u * Math.PI) * 2.4;
        rzBack = 7.6 + u * 1.4;
        zShift = u * 0.6;
      } else {
        const u = (t - 0.8) / 0.2;
        rx = 16.35 - u * 7.2;
        rzFront = 8.9 - u * 2.8;
        rzBack = 9.0 - u * 2.8;
      }
    } else if (shape === 'hulk') {
      // Towering broad-shouldered giant colossus (Kapre)
      if (t < 0.25) {
        rx = 11.4 + t * 3.0;
        rzFront = 8.4 + t * 2.0;
        rzBack = rzFront;
      } else if (t < 0.8) {
        const u = (t - 0.25) / 0.55;
        rx = 12.15 + u * 3.85;
        rzFront = 8.9 + Math.sin(u * Math.PI) * 1.8;
        rzBack = 8.8 + u * 1.0;
      } else {
        const u = (t - 0.8) / 0.2;
        rx = 16.0 - u * 6.8;
        rzFront = 9.5 - u * 3.0;
        rzBack = 9.5 - u * 3.0;
      }
    } else if (shape === 'potbelly') {
      // Wide protruding potbelly ogre (Berberoka): huge forward belly overhang, narrower sloping shoulders
      const belly = Math.sin(Math.min(1, t / 0.82) * Math.PI);
      if (t < 0.45) {
        rx = 13.0 + Math.sin((t / 0.45) * Math.PI * 0.5) * 2.8;
      } else if (t < 0.82) {
        rx = 15.8 - ((t - 0.45) / 0.37) * 3.0;
      } else {
        rx = 12.8 - ((t - 0.82) / 0.18) * 5.2;
      }
      rzFront = t < 0.82 ? 9.2 + belly * 3.2 : 9.2 - ((t - 0.82) / 0.18) * 3.2;
      rzBack = t < 0.82 ? 7.6 + belly * 0.8 : 7.6 - ((t - 0.82) / 0.18) * 2.6;
      zShift = t < 0.82 ? 1.4 + belly * 2.4 : 1.4 * (1 - (t - 0.82) / 0.18);
    } else if (shape === 'pear') {
      // Heavy bottom-heavy rotund nightmare (Batibat): wide sagging hips/belly tapering to narrow shoulders
      const sag = Math.sin(Math.min(1, t / 0.75) * Math.PI * 0.85);
      if (t < 0.32) {
        rx = 14.6 + (t / 0.32) * 1.2;
      } else if (t < 0.82) {
        rx = 15.8 - ((t - 0.32) / 0.5) * 4.2;
      } else {
        rx = 11.6 - ((t - 0.82) / 0.18) * 4.6;
      }
      rzFront = t < 0.82 ? 9.8 + sag * 2.2 - t * 1.2 : 8.6 - ((t - 0.82) / 0.18) * 2.8;
      rzBack = t < 0.82 ? 8.2 - t * 0.8 : 7.4 - ((t - 0.82) / 0.18) * 2.4;
      zShift = t < 0.82 ? 1.8 + sag * 1.6 - t * 1.0 : 0.8 * (1 - (t - 0.82) / 0.18);
    } else {
      // Standard heavy barrel colossus
      if (t < 0.25) {
        rx = 11.2 + t * 2.8;
        rzFront = 8.2 + t * 2.0;
      } else if (t < 0.8) {
        const u = (t - 0.25) / 0.55;
        rx = 11.9 + u * 3.4;
        rzFront = 8.7 + Math.sin(u * Math.PI) * 1.6;
      } else {
        const u = (t - 0.8) / 0.2;
        rx = 15.3 - u * 6.4;
        rzFront = 9.0 - u * 2.8;
      }
      rzBack = rzFront;
    }

    const maxXi = Math.ceil(rx);
    const minZi = Math.floor(zShift - rzBack);
    const maxZi = Math.ceil(zShift + rzFront);
    for (let x = -maxXi; x <= maxXi; x++) {
      const groove = y >= 50 && y <= 62 && Math.abs(x) <= 1 ? (shape === 'potbelly' || shape === 'pear' ? 0.97 : 0.91) : 1.0;
      const xTerm = (x / rx) ** 2;
      if (xTerm > 1.0) continue;
      const sliceRad = Math.sqrt(Math.max(0, 1 - xTerm));
      const sliceFront = zShift + rzFront * groove * sliceRad;
      const sliceBack = zShift - rzBack * sliceRad;

      for (let z = minZi; z <= maxZi; z++) {
        // Carve lateral hip swing pockets below hip joint (y <= 32), preserving center loincloth core (|x| <= 1)
        if (y <= 32 && Math.abs(x) >= 2) continue;

        const dz = z - zShift;
        const rzActive = dz > 0 ? rzFront * groove : rzBack;
        if (xTerm + (dz / rzActive) ** 2 > 1.0) continue;

        const isFrontSurface = z >= sliceFront - 2.6;
        const isBackSurface = z <= sliceBack + 2.4;
        let color = opts.skinBase;
        let cellFinish: MythicFinish = fin;

        if (y <= 37) {
          color = opts.loinColor;
          cellFinish = 'scale';
        } else if (y <= 40) {
          if (opts.buckleColor !== undefined && isFrontSurface && Math.abs(x) <= 2) {
            color = opts.buckleColor;
            cellFinish = 'brass';
          } else {
            color = opts.beltColor;
            cellFinish = 'scale';
          }
        } else if (isFrontSurface && y >= 50 && y <= 61 && Math.abs(x) >= 2 && Math.abs(x) <= Math.floor(rx * 0.72)) {
          color = opts.skinLight;
        } else if (isFrontSurface && y >= 42 && y <= 49 && Math.abs(x) <= 5) {
          color = shape === 'potbelly' || shape === 'pear' ? opts.skinLight : y === 44 || y === 48 || x === 0 ? opts.skinShade : opts.skinLight;
        } else if (y >= 63) {
          color = dz > 0 ? opts.skinLight : opts.skinShade;
        } else if (isBackSurface) {
          color = opts.skinShade;
        }
        torso.set(x, y, z, color, cellFinish);
      }
    }
  }

  return torso;
}

/**
 * Sculpts a heavy colossus/brute arm with thick deltoid, forearm & optional attached weapon/prop.
 */
export function sculptBruteSculptArm(
  side: -1 | 1,
  opts: {
    upperColor: number;
    upperShade: number;
    skinBase: number;
    skinLight: number;
    skinShade: number;
    bracerColor?: number;
    bracerFinish?: MythicFinish;
    armThick?: number;
    pose: 'relaxed' | 'gripForward' | 'clawed' | 'holdHigh';
    clawColor?: number;
    skinFinish?: MythicFinish;
  },
  attachProp?: (grid: VoxelSculptGrid, handPos: [number, number, number], side: -1 | 1) => void
): VoxelSculptGrid {
  const grid = new VoxelSculptGrid();
  const dir = side;
  const th = opts.armThick ?? 1.4;
  const sFin = opts.skinFinish ?? 'fin';

  let pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }>;
  let handPos: [number, number, number];

  if (opts.pose === 'gripForward' || opts.pose === 'holdHigh') {
    const endY = opts.pose === 'holdHigh' ? -15 : -20;
    const endZ = opts.pose === 'holdHigh' ? 10 : 8;
    pts = [
      { x: -dir * 1.4, y: 0, z: 0, rx: 3.3 * th, ry: 3.1 * th, rz: 3.3 * th },
      { x: dir * 1.2, y: -7.5, z: 1.5, rx: 2.8 * th, ry: 2.7 * th, rz: 2.8 * th },
      { x: dir * 1.2, y: -14.5, z: 4.5, rx: 2.4 * th, ry: 2.3 * th, rz: 2.4 * th },
      { x: dir * 0.6, y: endY, z: endZ, rx: 2.0 * th, ry: 2.0 * th, rz: 2.0 * th },
    ];
    handPos = [Math.round(dir * 0.6), endY - 1, endZ + 1];
  } else {
    pts = [
      { x: -dir * 1.4, y: 0, z: 0, rx: 3.3 * th, ry: 3.1 * th, rz: 3.3 * th },
      { x: dir * 1.3, y: -8.0, z: 0.6, rx: 2.85 * th, ry: 2.75 * th, rz: 2.85 * th },
      { x: dir * 1.5, y: -15.5, z: 2.2, rx: 2.4 * th, ry: 2.35 * th, rz: 2.4 * th },
      { x: dir * 0.9, y: -22.5, z: 4.2, rx: 2.0 * th, ry: 2.0 * th, rz: 2.0 * th },
    ];
    handPos = [Math.round(dir * 0.9), -23, 5];
  }

  grid.fillSpline(
    pts,
    (x, y, z) => {
      if (y >= -9) return z > 1.2 ? opts.skinLight : opts.upperColor;
      if (opts.bracerColor !== undefined && y <= -16 && y >= -20 && z <= 6) return opts.bracerColor;
      return x * dir > 1.5 || z > 1.8 ? opts.skinLight : z < -2 ? opts.skinShade : opts.skinBase;
    },
    (_x, y, z) => {
      if (y >= -9) return sFin;
      if (opts.bracerColor !== undefined && y <= -16 && y >= -20 && z <= 6) {
        return opts.bracerFinish ?? 'scale';
      }
      return sFin;
    },
    10
  );

  // Sculpted massive deltoid cap
  grid.fillEllipsoid(dir * 0.2, 0.4, 0, 3.4 * th, 3.2 * th, 3.4 * th, opts.upperColor, sFin);

  const [hx, hy, hz] = handPos;
  grid.fillEllipsoid(hx, hy, hz, 2.0 * th, 2.1 * th, 2.0 * th, opts.skinBase, sFin);
  grid.fillBox(hx - 1, hy, hz + 1, hx + 1, hy + 1, hz + 2, opts.skinLight, sFin);

  if (opts.pose === 'clawed') {
    const clawCol = opts.clawColor ?? 0xe6dec8;
    for (const dx of [-1.6, 0, 1.6]) {
      grid.fillTaperedSegment(
        hx + dx,
        hy - 1.0,
        hz + 0.8,
        hx + dx * 1.15,
        hy - 4.2,
        hz + 2.8,
        0.85,
        0.85,
        0.85,
        0.55,
        0.55,
        0.55,
        clawCol,
        'fin',
        0.2
      );
    }
  }

  if (attachProp) {
    attachProp(grid, handPos, side);
  }
  return grid;
}

/**
 * Sculpts a woven bucket/basket suspended naturally below handPos via an arched bail handle.
 */
export function attachHandBasket(
  grid: VoxelSculptGrid,
  [hx, hy, hz]: [number, number, number],
  side: -1 | 1,
  opts: {
    rimColor: number;
    weaveColor: number;
    weaveDark: number;
    widthRx?: number;
    height?: number;
    offsetOutward?: number;
    fillProduce?: (grid: VoxelSculptGrid, bx: number, topY: number, bz: number) => void;
  }
): void {
  const rx = opts.widthRx ?? 4.0;
  const h = opts.height ?? 7;
  const outward = opts.offsetOutward ?? 1;
  const bx = hx + side * outward;
  const topY = hy - 5;
  const botY = topY - h;

  // Handle grip inside closed palm + slim arched bail curving cleanly down to front & back bucket rim
  grid.fillBox(Math.min(hx, bx), hy - 2, hz - 2, Math.max(hx, bx), hy - 1, hz + 2, opts.rimColor, 'scale');
  const attachZ = Math.max(2, Math.round(rx - 0.6));
  for (const zDir of [-1, 1] as const) {
    grid.fillTaperedSegment(
      bx,
      hy - 2,
      hz + zDir * 2,
      bx,
      topY,
      hz + zDir * attachZ,
      0.75,
      0.75,
      0.75,
      0.75,
      0.75,
      0.75,
      opts.rimColor,
      'scale',
      0.2
    );
  }

  // Woven tapered circular bucket/basket body
  for (let y = botY; y <= topY; y++) {
    const t = (y - botY) / Math.max(1, h);
    const r = rx - 0.9 + t * 1.1;
    const ceilR = Math.ceil(r);
    for (let dx = -ceilR; dx <= ceilR; dx++) {
      for (let dz = -ceilR; dz <= ceilR; dz++) {
        if (Math.hypot(dx, dz) <= r) {
          const isRim = y === topY || y === botY;
          const isHoop = y === Math.round((botY + topY) * 0.5);
          const col = isRim ? opts.rimColor : isHoop ? opts.weaveDark : opts.weaveColor;
          grid.set(bx + dx, y, hz + dz, col, 'scale');
        }
      }
    }
  }

  if (opts.fillProduce) {
    opts.fillProduce(grid, bx, topY, hz);
  }
}
