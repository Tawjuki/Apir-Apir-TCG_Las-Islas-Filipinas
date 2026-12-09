import type { MythicFinish } from './shared';
import { VoxelSculptGrid } from './voxelGrid';

/**
 * Shared builders for multi-part animated voxel prop grids (fireballs, lotus
 * blossoms, crescent blades, starburst rays, crystal shards, sea-vortex ribbons,
 * hex sigils, spirit butterflies, and scarab wisps). Every helper produces a
 * single cohesive VoxelSculptGrid with clean radial clearance so sibling
 * animated layers never share coplanar Z-fighting faces.
 */

export function buildVoxelSparkGrid(
  colorCore: number,
  colorTip: number,
  radius = 1.0,
  finish: MythicFinish = 'emissive'
): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  if (radius <= 1.05) {
    g.set(0, 0, 0, colorCore, finish);
    g.set(0, 1, 0, colorTip, finish);
  } else {
    g.fillEllipsoid(0, 0, 0, radius, radius * 1.2, radius, colorCore, finish);
    g.set(0, Math.ceil(radius * 1.2), 0, colorTip, finish);
  }
  return g;
}

export function buildVoxelOrbRingGrid(opts: {
  radius: number;
  thickness?: number;
  steps?: number;
  colorMain: number;
  finishMain?: MythicFinish;
  colorAccent?: number;
  finishAccent?: MythicFinish;
  accentEvery?: number;
  doubleBandY?: boolean;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const steps = opts.steps ?? 72;
  const r = opts.radius;
  const thick = opts.thickness ?? 0.6;
  const fMain = opts.finishMain ?? 'brass';
  const fAcc = opts.finishAccent ?? fMain;
  const cAcc = opts.colorAccent ?? opts.colorMain;
  const every = opts.accentEvery ?? 12;

  for (let a = 0; a < steps; a++) {
    const rad = (a / steps) * Math.PI * 2;
    const isAccent = a % every === 0;
    const col = isAccent ? cAcc : opts.colorMain;
    const fin = isAccent ? fAcc : fMain;
    for (const rr of thick > 0.5 ? [r - 0.35, r + 0.35] : [r]) {
      const rx = Math.round(Math.cos(rad) * rr);
      const rz = Math.round(Math.sin(rad) * rr);
      g.set(rx, 0, rz, col, fin);
      if (opts.doubleBandY) {
        g.set(rx, 1, rz, col, fin);
      }
    }
  }
  return g;
}

export function buildFlameMantleGrid(opts: {
  innerRadius: number;
  topHeight: number;
  tongueCount?: number;
  colorBase: number;
  colorMid: number;
  colorTip: number;
  baseFinish?: MythicFinish;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const tongues = opts.tongueCount ?? 3;
  const rBase = opts.innerRadius;
  const hTop = opts.topHeight;
  const baseFin = opts.baseFinish ?? 'emissive';

  for (let t = 0; t < tongues; t++) {
    const baseAngle = (t / tongues) * Math.PI * 2;
    const pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
    const segs = 5;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const ang = baseAngle + u * Math.PI * 0.95;
      // Start strictly outside the inner core sphere near equator, then curve in above it
      const r = u < 0.35 ? rBase : rBase * (1 - (u - 0.35) / 0.65) + 0.35;
      const y = -1.2 + u * (hTop + 1.2);
      const rad = 1.25 - u * 0.72;
      pts.push({
        x: Math.cos(ang) * r,
        y,
        z: Math.sin(ang) * r,
        rx: rad,
        ry: rad * 1.15,
        rz: rad,
      });
    }
    g.fillSpline(
      pts,
      (_x, y) => {
        if (y > hTop * 0.62) return opts.colorTip;
        if (y > hTop * 0.22) return opts.colorMid;
        return opts.colorBase;
      },
      (_x, y) => (y < 0.6 ? baseFin : 'emissive'),
      10
    );
  }
  return g;
}

export function buildSwirlArcsGrid(opts: {
  radius: number;
  arcCount?: number;
  arcSpanRad?: number;
  colorMain: number;
  colorTip: number;
  finish?: MythicFinish;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const count = opts.arcCount ?? 2;
  const span = opts.arcSpanRad ?? Math.PI * 0.62;
  const fin = opts.finish ?? 'emissive';

  for (let k = 0; k < count; k++) {
    const startAng = (k / count) * Math.PI * 2;
    const pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const ang = startAng + u * span;
      pts.push({
        x: Math.cos(ang) * opts.radius,
        y: Math.sin(u * Math.PI) * 1.4 - 0.3,
        z: Math.sin(ang) * opts.radius,
        rx: 0.55 + (1 - u) * 0.35,
        ry: 0.65 + (1 - u) * 0.35,
        rz: 0.55 + (1 - u) * 0.35,
      });
    }
    g.fillSpline(
      pts,
      (_x, _y, _z, u) => (u > 0.65 ? opts.colorTip : opts.colorMain),
      fin,
      8
    );
  }
  return g;
}

/**
 * Multi-petal cupped lotus / sacred blossom (replaces generic sphere+ring magic).
 */
export function buildBloomingLotusGrid(opts: {
  radius: number;
  height: number;
  petalCount?: number;
  colorCore: number;
  colorPetalBase: number;
  colorPetalTip: number;
  petalFinish?: MythicFinish;
  innerRingOnly?: boolean;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const count = opts.petalCount ?? 6;
  const R = opts.radius;
  const H = opts.height;
  const pFin = opts.petalFinish ?? 'emissive';

  if (!opts.innerRingOnly) {
    // Glowing seed-heart receptacle at lotus center
    g.fillTaperedSegment(0, -0.8, 0, 0, H * 0.42, 0, R * 0.36, 0.7, R * 0.36, R * 0.16, 0.7, R * 0.16, opts.colorCore, 'emissive', 0.4);
  }

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const pts = [
      { x: cos * (R * 0.25), y: -0.4, z: sin * (R * 0.25), rx: 0.75, ry: 0.65, rz: 0.75 },
      { x: cos * (R * 0.78), y: H * 0.35, z: sin * (R * 0.78), rx: 1.05, ry: 0.75, rz: 1.05 },
      { x: cos * R, y: H * 0.85, z: sin * R, rx: 0.75, ry: 0.9, rz: 0.75 },
      { x: cos * (R * 0.88), y: H * 1.15, z: sin * (R * 0.88), rx: 0.4, ry: 0.65, rz: 0.4 },
    ];
    g.fillSpline(
      pts,
      (_x, _y, _z, u) => (u > 0.62 ? opts.colorPetalTip : opts.colorPetalBase),
      (_x, _y, _z, u) => (u > 0.55 ? 'emissive' : pFin),
      8
    );
  }
  return g;
}

/**
 * Twin sculpted vertical/tilted crescent moon blades or Okir horn crests.
 */
export function buildCrescentRelicGrid(opts: {
  radius: number;
  arcCount?: number;
  spanRad?: number;
  thickness?: number;
  colorMain: number;
  colorTip: number;
  finishMain?: MythicFinish;
  finishTip?: MythicFinish;
  vertical?: boolean;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const count = opts.arcCount ?? 2;
  const span = opts.spanRad ?? Math.PI * 0.78;
  const thick = opts.thickness ?? 0.9;
  const fMain = opts.finishMain ?? 'brass';
  const fTip = opts.finishTip ?? 'emissive';

  for (let k = 0; k < count; k++) {
    const baseAng = (k / count) * Math.PI * 2 - span * 0.5;
    const pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
    const steps = 8;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const ang = baseAng + u * span;
      const taper = Math.sin(u * Math.PI); // thick in crescent belly, razor sharp at horns
      const rRad = Math.max(0.35, thick * (0.28 + taper * 0.95));
      if (opts.vertical) {
        pts.push({
          x: Math.cos(ang) * opts.radius,
          y: Math.sin(ang) * opts.radius,
          z: (k === 0 ? 1 : -1) * Math.sin(u * Math.PI) * 0.6,
          rx: rRad,
          ry: rRad,
          rz: rRad * 0.85,
        });
      } else {
        pts.push({
          x: Math.cos(ang) * opts.radius,
          y: (u - 0.5) * 1.6 * (k % 2 === 0 ? 1 : -1),
          z: Math.sin(ang) * opts.radius,
          rx: rRad,
          ry: rRad * 0.9,
          rz: rRad,
        });
      }
    }
    g.fillSpline(
      pts,
      (_x, _y, _z, u) => (u < 0.16 || u > 0.84 ? opts.colorTip : opts.colorMain),
      (_x, _y, _z, u) => (u < 0.16 || u > 0.84 ? fTip : fMain),
      10
    );
  }
  return g;
}

/**
 * Radiating Filipino sunburst / starlight crest with alternating long & short rays.
 */
export function buildStarburstCrestGrid(opts: {
  innerRadius: number;
  longRayLength: number;
  shortRayLength?: number;
  rayCount?: number;
  colorHub: number;
  colorRay: number;
  colorTip: number;
  hubFinish?: MythicFinish;
  rayFinish?: MythicFinish;
  plane?: 'xy' | 'xz';
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const rays = opts.rayCount ?? 8;
  const rIn = opts.innerRadius;
  const longLen = opts.longRayLength;
  const shortLen = opts.shortRayLength ?? longLen * 0.62;
  const hubFin = opts.hubFinish ?? 'brass';
  const rayFin = opts.rayFinish ?? 'emissive';
  const plane = opts.plane ?? 'xy';

  if (rIn >= 0.8) {
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      const c = Math.round(Math.cos(ang) * rIn);
      const s = Math.round(Math.sin(ang) * rIn);
      if (plane === 'xy') g.set(c, s, 0, opts.colorHub, hubFin);
      else g.set(c, 0, s, opts.colorHub, hubFin);
    }
  }

  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const isLong = i % 2 === 0;
    const rOut = rIn + (isLong ? longLen : shortLen);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const x0 = cos * rIn;
    const y0 = plane === 'xy' ? sin * rIn : 0;
    const z0 = plane === 'xz' ? sin * rIn : 0;
    const x1 = cos * rOut;
    const y1 = plane === 'xy' ? sin * rOut : 0;
    const z1 = plane === 'xz' ? sin * rOut : 0;

    g.fillTaperedSegment(
      x0,
      y0,
      z0,
      x1,
      y1,
      z1,
      isLong ? 0.95 : 0.7,
      isLong ? 0.95 : 0.7,
      0.65,
      0.32,
      0.32,
      0.32,
      (_x, _y, _z, u) => (u > 0.62 ? opts.colorTip : opts.colorRay),
      rayFin,
      0.45
    );
  }
  return g;
}

/**
 * Faceted elongated crystal diamond / bipyramid shard (arcane prism).
 */
export function buildCrystalPrismGrid(opts: {
  radius: number;
  halfHeight: number;
  colorCore: number;
  colorFacet: number;
  colorTip: number;
  finish?: MythicFinish;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const r = opts.radius;
  const h = opts.halfHeight;
  const fin = opts.finish ?? 'emissive';

  g.fillTaperedSegment(
    0,
    0,
    0,
    0,
    h,
    0,
    r,
    0.7,
    r,
    0.35,
    0.7,
    0.35,
    (_x, y) => (y > h * 0.6 ? opts.colorTip : y > h * 0.25 ? opts.colorFacet : opts.colorCore),
    fin,
    0.4
  );
  g.fillTaperedSegment(
    0,
    0,
    0,
    0,
    -h * 0.85,
    0,
    r,
    0.7,
    r,
    0.35,
    0.7,
    0.35,
    (_x, y) => (y < -h * 0.5 ? opts.colorTip : opts.colorFacet),
    fin,
    0.4
  );
  return g;
}

/**
 * Rising helical ocean wave-ribbons (Bakunawa abyssal vortex & Siyokoy whirlpool).
 */
export function buildSeaVortexRibbonGrid(opts: {
  radiusBase: number;
  radiusTop: number;
  height: number;
  ribbonCount?: number;
  turns?: number;
  colorDeep: number;
  colorFoam: number;
  finishDeep?: MythicFinish;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const count = opts.ribbonCount ?? 3;
  const turns = opts.turns ?? 0.85;
  const fDeep = opts.finishDeep ?? 'emissive';

  for (let k = 0; k < count; k++) {
    const startAng = (k / count) * Math.PI * 2;
    const pts: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number }> = [];
    const segs = 7;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const ang = startAng + u * Math.PI * 2 * turns;
      const r = opts.radiusBase + (opts.radiusTop - opts.radiusBase) * u;
      const rad = 0.95 - u * 0.48;
      pts.push({
        x: Math.cos(ang) * r,
        y: -opts.height * 0.35 + u * opts.height,
        z: Math.sin(ang) * r,
        rx: rad,
        ry: rad * 0.85,
        rz: rad,
      });
    }
    g.fillSpline(
      pts,
      (_x, _y, _z, u) => (u > 0.65 ? opts.colorFoam : opts.colorDeep),
      (_x, _y, _z, u) => (u > 0.5 ? 'emissive' : fDeep),
      8
    );
  }
  return g;
}

/**
 * Geometric floating triangular/hexagonal curse sigil with glowing corner runes.
 */
export function buildHexSigilGrid(opts: {
  radius: number;
  sides?: number;
  colorFrame: number;
  colorNode: number;
  frameFinish?: MythicFinish;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const sides = opts.sides ?? 3;
  const r = opts.radius;
  const fFrame = opts.frameFinish ?? 'emissive';

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const x0 = Math.cos(a0) * r;
    const z0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r;
    const z1 = Math.sin(a1) * r;
    g.fillTaperedSegment(x0, 0, z0, x1, 0, z1, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45, opts.colorFrame, fFrame, 0.4);
    // Protruding ritual corner horn spike
    g.fillTaperedSegment(
      x0,
      0,
      z0,
      Math.cos(a0) * (r + 1.8),
      0.8,
      Math.sin(a0) * (r + 1.8),
      0.65,
      0.65,
      0.65,
      0.3,
      0.45,
      0.3,
      opts.colorNode,
      'emissive',
      0.4
    );
  }
  return g;
}

/**
 * 4-pointed cross-starlet diamond spark (replaces generic 2-voxel dots).
 */
export function buildStarletDiamondGrid(colorCore: number, colorRay: number): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  g.set(0, 0, 0, colorCore, 'emissive');
  g.set(0, 1, 0, colorRay, 'emissive');
  g.set(0, -1, 0, colorRay, 'emissive');
  g.set(1, 0, 0, colorRay, 'emissive');
  g.set(-1, 0, 0, colorRay, 'emissive');
  return g;
}

/**
 * Tiny winged spirit butterfly / moth or bioluminescent scarab wisp.
 */
export function buildWingedWispGrid(opts: {
  bodyColor: number;
  wingColor: number;
  wingTipColor: number;
  bodyFinish?: MythicFinish;
  wingspan?: number;
}): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  const span = opts.wingspan ?? 2;
  g.fillBox(0, 0, -1, 0, 0, 1, opts.bodyColor, opts.bodyFinish ?? 'scale');
  for (const side of [-1, 1] as const) {
    g.set(side, 1, 0, opts.wingColor, 'emissive');
    if (span >= 2) {
      g.set(side * 2, 1, 1, opts.wingTipColor, 'emissive');
      g.set(side * 2, 0, -1, opts.wingColor, 'emissive');
    }
  }
  return g;
}

export function buildUnitFloatingMoteGrid(color: number, finish: MythicFinish = 'emissive'): VoxelSculptGrid {
  const g = new VoxelSculptGrid();
  g.fillBox(0, 0, 0, 1, 1, 1, color, finish);
  return g;
}
