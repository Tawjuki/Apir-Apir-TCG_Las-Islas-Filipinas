import * as THREE from 'three';
import type { MythicFinish } from './shared';

export interface VoxelCell {
  color: number;
  finish: MythicFinish;
}

export type VoxelColorSampler =
  | number
  | ((x: number, y: number, z: number, u: number, ny: number, nz: number) => number | null);

export type VoxelFinishSampler =
  | MythicFinish
  | ((x: number, y: number, z: number, u: number, ny: number, nz: number) => MythicFinish);

const COORD_OFFSET = 512;
const COORD_MASK = 1023;
const FINISH_LIST: readonly MythicFinish[] = ['scale', 'fin', 'brass', 'emissive'];

function encodeFinish(finish: MythicFinish): number {
  switch (finish) {
    case 'fin':
      return 1;
    case 'brass':
      return 2;
    case 'emissive':
      return 3;
    default:
      return 0;
  }
}

function packCell(color: number, finishCode: number): number {
  return ((finishCode & 3) << 24) | (color & 0xffffff);
}

function unpackColor(cell: number): number {
  return cell & 0xffffff;
}

function unpackFinishCode(cell: number): number {
  return (cell >>> 24) & 3;
}

let _sliceColor = new Int32Array(4096);
let _sliceMeta = new Uint16Array(4096);
let _sliceVisited = new Uint8Array(4096);

function ensureSliceScratch(area: number): void {
  if (_sliceColor.length >= area) return;
  let cap = _sliceColor.length;
  while (cap < area) cap *= 2;
  _sliceColor = new Int32Array(cap);
  _sliceMeta = new Uint16Array(cap);
  _sliceVisited = new Uint8Array(cap);
}

function packCoord(ix: number, iy: number, iz: number): number {
  return (
    (((ix + COORD_OFFSET) & COORD_MASK) << 20) |
    (((iy + COORD_OFFSET) & COORD_MASK) << 10) |
    ((iz + COORD_OFFSET) & COORD_MASK)
  );
}

function unpackX(key: number): number {
  return ((key >>> 20) & COORD_MASK) - COORD_OFFSET;
}

function unpackY(key: number): number {
  return ((key >>> 10) & COORD_MASK) - COORD_OFFSET;
}

function unpackZ(key: number): number {
  return (key & COORD_MASK) - COORD_OFFSET;
}

export function lerpHex(hexA: number, hexB: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const ar = (hexA >> 16) & 0xff;
  const ag = (hexA >> 8) & 0xff;
  const ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff;
  const bg = (hexB >> 8) & 0xff;
  const bb = hexB & 0xff;
  const r = Math.round(ar + (br - ar) * c);
  const g = Math.round(ag + (bg - ag) * c);
  const b = Math.round(ab + (bb - ab) * c);
  return (r << 16) | (g << 8) | b;
}

interface FaceDef {
  normal: readonly [number, number, number];
  uAxis: readonly [number, number, number];
  vAxis: readonly [number, number, number];
  corners: readonly (readonly [number, number, number, number, number])[]; // x, y, z, su, sv
}

// Winding order matches Three.js CCW front faces with outward normals
const GRID_FACES: readonly FaceDef[] = [
  // +X
  {
    normal: [1, 0, 0],
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
    corners: [
      [0.5, 0.5, 0.5, 1, 1],
      [0.5, -0.5, 0.5, -1, 1],
      [0.5, -0.5, -0.5, -1, -1],
      [0.5, 0.5, -0.5, 1, -1],
    ],
  },
  // -X
  {
    normal: [-1, 0, 0],
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
    corners: [
      [-0.5, 0.5, -0.5, 1, -1],
      [-0.5, -0.5, -0.5, -1, -1],
      [-0.5, -0.5, 0.5, -1, 1],
      [-0.5, 0.5, 0.5, 1, 1],
    ],
  },
  // +Y
  {
    normal: [0, 1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    corners: [
      [-0.5, 0.5, -0.5, -1, -1],
      [-0.5, 0.5, 0.5, -1, 1],
      [0.5, 0.5, 0.5, 1, 1],
      [0.5, 0.5, -0.5, 1, -1],
    ],
  },
  // -Y
  {
    normal: [0, -1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    corners: [
      [-0.5, -0.5, 0.5, -1, 1],
      [-0.5, -0.5, -0.5, -1, -1],
      [0.5, -0.5, -0.5, 1, -1],
      [0.5, -0.5, 0.5, 1, 1],
    ],
  },
  // +Z
  {
    normal: [0, 0, 1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      [-0.5, 0.5, 0.5, -1, 1],
      [-0.5, -0.5, 0.5, -1, -1],
      [0.5, -0.5, 0.5, 1, -1],
      [0.5, 0.5, 0.5, 1, 1],
    ],
  },
  // -Z
  {
    normal: [0, 0, -1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      [0.5, 0.5, -0.5, 1, 1],
      [0.5, -0.5, -0.5, 1, -1],
      [-0.5, -0.5, -0.5, -1, -1],
      [-0.5, 0.5, -0.5, -1, 1],
    ],
  },
];

const _tmpColor = new THREE.Color();

export interface VoxelSplinePoint {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry?: number;
  rz?: number;
}

/**
 * Sparse 3D integer voxel grid with O(N) hidden-face culling and
 * MagicaVoxel-style 4-level per-corner ambient occlusion.
 */
export class VoxelSculptGrid {
  private readonly cells = new Map<number, number>();

  get size(): number {
    return this.cells.size;
  }

  private hasInt(ix: number, iy: number, iz: number): boolean {
    return this.cells.has(
      (((ix + COORD_OFFSET) & COORD_MASK) << 20) |
        (((iy + COORD_OFFSET) & COORD_MASK) << 10) |
        ((iz + COORD_OFFSET) & COORD_MASK)
    );
  }

  has(ix: number, iy: number, iz: number): boolean {
    return this.cells.has(packCoord(Math.round(ix), Math.round(iy), Math.round(iz)));
  }

  get(ix: number, iy: number, iz: number): VoxelCell | undefined {
    const packed = this.cells.get(packCoord(Math.round(ix), Math.round(iy), Math.round(iz)));
    if (packed === undefined) return undefined;
    return {
      color: unpackColor(packed),
      finish: FINISH_LIST[unpackFinishCode(packed)],
    };
  }

  mirrorX(): VoxelSculptGrid {
    const out = new VoxelSculptGrid();
    for (const [key, packed] of this.cells) {
      const ix = unpackX(key);
      const iy = unpackY(key);
      const iz = unpackZ(key);
      out.cells.set(packCoord(-ix, iy, iz), packed);
    }
    return out;
  }

  /**
   * Produces a 2x-coarser voxel grid for 'low' quality rendering while prioritizing
   * emissive and brass accents so key visual highlights remain intact.
   */
  downsampleHalf(): VoxelSculptGrid {
    const out = new VoxelSculptGrid();
    if (this.cells.size === 0) return out;
    const bestPriority = new Map<number, number>();
    for (const [key, packed] of this.cells.entries()) {
      const ix = unpackX(key);
      const iy = unpackY(key);
      const iz = unpackZ(key);
      const cx = Math.floor(ix / 2);
      const cy = Math.floor(iy / 2);
      const cz = Math.floor(iz / 2);
      if (
        cx < -COORD_OFFSET ||
        cx > COORD_OFFSET - 1 ||
        cy < -COORD_OFFSET ||
        cy > COORD_OFFSET - 1 ||
        cz < -COORD_OFFSET ||
        cz > COORD_OFFSET - 1
      ) {
        continue;
      }
      const cKey = packCoord(cx, cy, cz);
      const fCode = unpackFinishCode(packed);
      const finishWeight = fCode === 3 ? 16 : fCode === 2 ? 8 : fCode === 1 ? 4 : 2;
      const parityBonus = (ix & 1) === 0 && (iy & 1) === 0 && (iz & 1) === 0 ? 1 : 0;
      const priority = finishWeight + parityBonus;
      const prev = bestPriority.get(cKey) ?? -1;
      if (priority > prev) {
        bestPriority.set(cKey, priority);
        out.cells.set(cKey, packed);
      }
    }
    return out;
  }

  set(
    x: number,
    y: number,
    z: number,
    color: number,
    finish: MythicFinish = 'scale'
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    if (
      ix < -COORD_OFFSET ||
      ix > COORD_OFFSET - 1 ||
      iy < -COORD_OFFSET ||
      iy > COORD_OFFSET - 1 ||
      iz < -COORD_OFFSET ||
      iz > COORD_OFFSET - 1
    ) {
      return;
    }
    this.cells.set(packCoord(ix, iy, iz), packCell(color, encodeFinish(finish)));
  }

  unset(x: number, y: number, z: number): void {
    this.cells.delete(packCoord(Math.round(x), Math.round(y), Math.round(z)));
  }

  paintIfPresent(x: number, y: number, z: number, color: number, finish?: MythicFinish): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    const key = packCoord(ix, iy, iz);
    const existing = this.cells.get(key);
    if (existing === undefined) return;
    const finishCode = finish !== undefined ? encodeFinish(finish) : unpackFinishCode(existing);
    this.cells.set(key, packCell(color, finishCode));
  }

  fillBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: VoxelColorSampler,
    finish: VoxelFinishSampler = 'scale'
  ): void {
    const minX = Math.round(Math.min(x0, x1));
    const maxX = Math.round(Math.max(x0, x1));
    const minY = Math.round(Math.min(y0, y1));
    const maxY = Math.round(Math.max(y0, y1));
    const minZ = Math.round(Math.min(z0, z1));
    const maxZ = Math.round(Math.max(z0, z1));
    const spanY = Math.max(1, maxY - minY);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const ty = (y - minY) / spanY;
        for (let z = minZ; z <= maxZ; z++) {
          const c = typeof color === 'function' ? color(x, y, z, ty, 0, 0) : color;
          if (c === null) continue;
          const f = typeof finish === 'function' ? finish(x, y, z, ty, 0, 0) : finish;
          this.set(x, y, z, c, f);
        }
      }
    }
  }

  carveBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const minX = Math.round(Math.min(x0, x1));
    const maxX = Math.round(Math.max(x0, x1));
    const minY = Math.round(Math.min(y0, y1));
    const maxY = Math.round(Math.max(y0, y1));
    const minZ = Math.round(Math.min(z0, z1));
    const maxZ = Math.round(Math.max(z0, z1));
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          this.unset(x, y, z);
        }
      }
    }
  }

  fillEllipsoid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    color: VoxelColorSampler,
    finish: VoxelFinishSampler = 'scale'
  ): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const z0 = Math.floor(cz - rz);
    const z1 = Math.ceil(cz + rz);
    const invRx = 1 / Math.max(0.25, rx);
    const invRy = 1 / Math.max(0.25, ry);
    const invRz = 1 / Math.max(0.25, rz);

    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) * invRx;
      for (let y = y0; y <= y1; y++) {
        const dy = (y - cy) * invRy;
        for (let z = z0; z <= z1; z++) {
          const dz = (z - cz) * invRz;
          if (dx * dx + dy * dy + dz * dz <= 1.0) {
            const c =
              typeof color === 'function' ? color(x, y, z, dx, dy, dz) : color;
            if (c === null) continue;
            const f = typeof finish === 'function' ? finish(x, y, z, dx, dy, dz) : finish;
            this.set(x, y, z, c, f);
          }
        }
      }
    }
  }

  carveEllipsoid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number
  ): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const z0 = Math.floor(cz - rz);
    const z1 = Math.ceil(cz + rz);
    const invRx = 1 / Math.max(0.25, rx);
    const invRy = 1 / Math.max(0.25, ry);
    const invRz = 1 / Math.max(0.25, rz);

    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) * invRx;
      for (let y = y0; y <= y1; y++) {
        const dy = (y - cy) * invRy;
        for (let z = z0; z <= z1; z++) {
          const dz = (z - cz) * invRz;
          if (dx * dx + dy * dy + dz * dz <= 1.0) {
            this.unset(x, y, z);
          }
        }
      }
    }
  }

  /**
   * Sweeps an elliptical cross-section along a line segment from p0 to p1.
   */
  fillTaperedSegment(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    rx0: number,
    ry0: number,
    rz0: number,
    rx1: number,
    ry1: number,
    rz1: number,
    color: VoxelColorSampler,
    finish: VoxelFinishSampler = 'scale',
    stepScale = 0.45
  ): void {
    const dist = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const steps = Math.max(1, Math.ceil(dist / Math.max(0.25, stepScale)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const cz = z0 + (z1 - z0) * t;
      const rx = rx0 + (rx1 - rx0) * t;
      const ry = ry0 + (ry1 - ry0) * t;
      const rz = rz0 + (rz1 - rz0) * t;
      const resolvedColor: VoxelColorSampler =
        typeof color === 'function'
          ? (x, y, z, nx, ny, nz) => color(x, y, z, t, ny, nz + nx * 0)
          : color;
      const resolvedFinish: VoxelFinishSampler =
        typeof finish === 'function'
          ? (x, y, z, _u, ny, nz) => finish(x, y, z, t, ny, nz)
          : finish;
      this.fillEllipsoid(cx, cy, cz, rx, ry, rz, resolvedColor, resolvedFinish);
    }
  }

  /**
   * Sweeps a smooth Catmull-Rom spline with anisotropic elliptical radii.
   */
  fillSpline(
    points: readonly VoxelSplinePoint[],
    color: VoxelColorSampler,
    finish: VoxelFinishSampler = 'scale',
    samplesPerSegment = 14
  ): void {
    if (points.length < 2) return;
    const catmull = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        0.5 *
        (2 * p1 +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
      );
    };

    const totalSegs = points.length - 1;
    for (let seg = 0; seg < totalSegs; seg++) {
      const p0 = points[Math.max(0, seg - 1)];
      const p1 = points[seg];
      const p2 = points[seg + 1];
      const p3 = points[Math.min(points.length - 1, seg + 2)];
      for (let i = 0; i <= samplesPerSegment; i++) {
        const localT = i / samplesPerSegment;
        const globalT = (seg + localT) / totalSegs;
        const cx = catmull(p0.x, p1.x, p2.x, p3.x, localT);
        const cy = catmull(p0.y, p1.y, p2.y, p3.y, localT);
        const cz = catmull(p0.z, p1.z, p2.z, p3.z, localT);
        const rx = Math.max(0.4, catmull(p0.rx, p1.rx, p2.rx, p3.rx, localT));
        const ry = Math.max(
          0.4,
          catmull(p0.ry ?? p0.rx, p1.ry ?? p1.rx, p2.ry ?? p2.rx, p3.ry ?? p3.rx, localT)
        );
        const rz = Math.max(
          0.4,
          catmull(p0.rz ?? p0.rx, p1.rz ?? p1.rx, p2.rz ?? p2.rx, p3.rz ?? p3.rx, localT)
        );
        const resolvedColor: VoxelColorSampler =
          typeof color === 'function'
            ? (x, y, z, _nx, ny, nz) => color(x, y, z, globalT, ny, nz)
            : color;
        const resolvedFinish: VoxelFinishSampler =
          typeof finish === 'function'
            ? (x, y, z, _u, ny, nz) => finish(x, y, z, globalT, ny, nz)
            : finish;
        this.fillEllipsoid(cx, cy, cz, rx, ry, rz, resolvedColor, resolvedFinish);
      }
    }
  }

  private greedyMergeFaces(
    includeFinishInBucket: boolean
  ): Array<{
    bucketKey: string;
    faceIdx: number;
    sliceCoord: number;
    u0: number;
    v0: number;
    w: number;
    h: number;
    color: number;
    finish: MythicFinish;
    ao0: number;
    ao1: number;
    ao2: number;
    ao3: number;
  }> {
    interface SliceAccum {
      bucketIdx: number;
      faceIdx: number;
      sliceCoord: number;
      uMin: number;
      uMax: number;
      vMin: number;
      vMax: number;
      us: number[];
      vs: number[];
      colors: number[];
      metas: number[];
    }

    const slices = new Map<number, SliceAccum>();

    const cornerAo = (
      ox: number,
      oy: number,
      oz: number,
      ux: number,
      uy: number,
      uz: number,
      vx: number,
      vy: number,
      vz: number,
      su: number,
      sv: number
    ): number => {
      const s1 = this.hasInt(ox + su * ux, oy + su * uy, oz + su * uz) ? 1 : 0;
      const s2 = this.hasInt(ox + sv * vx, oy + sv * vy, oz + sv * vz) ? 1 : 0;
      if (s1 && s2) return 3;
      const c = this.hasInt(
        ox + su * ux + sv * vx,
        oy + su * uy + sv * vy,
        oz + su * uz + sv * vz
      )
        ? 1
        : 0;
      return s1 + s2 + c;
    };

    for (const [key, packed] of this.cells.entries()) {
      const ix = unpackX(key);
      const iy = unpackY(key);
      const iz = unpackZ(key);
      const color = unpackColor(packed);
      const finishCode = unpackFinishCode(packed);
      const bucketIdx = includeFinishInBucket ? finishCode : finishCode === 3 ? 1 : 0;

      for (let f = 0; f < 6; f++) {
        const face = GRID_FACES[f];
        const [nx, ny, nz] = face.normal;
        const ox = ix + nx;
        const oy = iy + ny;
        const oz = iz + nz;
        if (this.hasInt(ox, oy, oz)) continue;

        const [ux, uy, uz] = face.uAxis;
        const [vx, vy, vz] = face.vAxis;
        const c0 = face.corners[0];
        const c1 = face.corners[1];
        const c2 = face.corners[2];
        const c3 = face.corners[3];

        const ao0 = cornerAo(ox, oy, oz, ux, uy, uz, vx, vy, vz, c0[3], c0[4]);
        const ao1 = cornerAo(ox, oy, oz, ux, uy, uz, vx, vy, vz, c1[3], c1[4]);
        const ao2 = cornerAo(ox, oy, oz, ux, uy, uz, vx, vy, vz, c2[3], c2[4]);
        const ao3 = cornerAo(ox, oy, oz, ux, uy, uz, vx, vy, vz, c3[3], c3[4]);

        const sliceCoord = f < 2 ? ix : f < 4 ? iy : iz;
        const u = ix * ux + iy * uy + iz * uz;
        const v = ix * vx + iy * vy + iz * vz;
        const meta = (finishCode << 8) | (ao0 << 6) | (ao1 << 4) | (ao2 << 2) | ao3;
        const sliceId =
          ((bucketIdx & 3) << 13) | ((f & 7) << 10) | ((sliceCoord + COORD_OFFSET) & COORD_MASK);

        let slice = slices.get(sliceId);
        if (!slice) {
          slice = {
            bucketIdx,
            faceIdx: f,
            sliceCoord,
            uMin: u,
            uMax: u,
            vMin: v,
            vMax: v,
            us: [u],
            vs: [v],
            colors: [color],
            metas: [meta],
          };
          slices.set(sliceId, slice);
        } else {
          if (u < slice.uMin) slice.uMin = u;
          if (u > slice.uMax) slice.uMax = u;
          if (v < slice.vMin) slice.vMin = v;
          if (v > slice.vMax) slice.vMax = v;
          slice.us.push(u);
          slice.vs.push(v);
          slice.colors.push(color);
          slice.metas.push(meta);
        }
      }
    }

    const out: Array<{
      bucketKey: string;
      faceIdx: number;
      sliceCoord: number;
      u0: number;
      v0: number;
      w: number;
      h: number;
      color: number;
      finish: MythicFinish;
      ao0: number;
      ao1: number;
      ao2: number;
      ao3: number;
    }> = [];

    for (const slice of slices.values()) {
      const bucketKey = includeFinishInBucket
        ? FINISH_LIST[slice.bucketIdx]
        : slice.bucketIdx === 1
          ? 'emissive'
          : 'pbr';
      const wSpan = slice.uMax - slice.uMin + 1;
      const hSpan = slice.vMax - slice.vMin + 1;
      const area = wSpan * hSpan;
      const n = slice.us.length;

      if (area <= 65536) {
        ensureSliceScratch(area);
        _sliceColor.fill(-1, 0, area);
        _sliceVisited.fill(0, 0, area);

        for (let i = 0; i < n; i++) {
          const idx = (slice.vs[i] - slice.vMin) * wSpan + (slice.us[i] - slice.uMin);
          _sliceColor[idx] = slice.colors[i];
          _sliceMeta[idx] = slice.metas[i];
        }

        for (let dv = 0; dv < hSpan; dv++) {
          const rowBase = dv * wSpan;
          for (let du = 0; du < wSpan; du++) {
            const idx0 = rowBase + du;
            const c = _sliceColor[idx0];
            if (c === -1 || _sliceVisited[idx0] !== 0) continue;
            const m = _sliceMeta[idx0];

            let w = 1;
            while (du + w < wSpan) {
              const nextIdx = rowBase + du + w;
              if (_sliceVisited[nextIdx] !== 0 || _sliceColor[nextIdx] !== c || _sliceMeta[nextIdx] !== m) {
                break;
              }
              w++;
            }

            let h = 1;
            outerH: while (dv + h < hSpan) {
              const nextRowBase = (dv + h) * wSpan;
              for (let x = 0; x < w; x++) {
                const cellIdx = nextRowBase + du + x;
                if (
                  _sliceVisited[cellIdx] !== 0 ||
                  _sliceColor[cellIdx] !== c ||
                  _sliceMeta[cellIdx] !== m
                ) {
                  break outerH;
                }
              }
              h++;
            }

            for (let y = 0; y < h; y++) {
              const markBase = (dv + y) * wSpan + du;
              for (let x = 0; x < w; x++) {
                _sliceVisited[markBase + x] = 1;
              }
            }

            out.push({
              bucketKey,
              faceIdx: slice.faceIdx,
              sliceCoord: slice.sliceCoord,
              u0: slice.uMin + du,
              v0: slice.vMin + dv,
              w,
              h,
              color: c,
              finish: FINISH_LIST[(m >>> 8) & 3],
              ao0: (m >>> 6) & 3,
              ao1: (m >>> 4) & 3,
              ao2: (m >>> 2) & 3,
              ao3: m & 3,
            });
          }
        }
      } else {
        // Fallback for abnormally wide sparse slices
        const indexMap = new Map<number, number>();
        const order = new Array<number>(n);
        for (let i = 0; i < n; i++) {
          order[i] = i;
          indexMap.set(((slice.vs[i] + COORD_OFFSET) << 10) | (slice.us[i] + COORD_OFFSET), i);
        }
        order.sort((a, b) =>
          slice.vs[a] !== slice.vs[b] ? slice.vs[a] - slice.vs[b] : slice.us[a] - slice.us[b]
        );
        const visited = new Uint8Array(n);
        for (let oi = 0; oi < n; oi++) {
          const i0 = order[oi];
          if (visited[i0] !== 0) continue;
          const u0 = slice.us[i0];
          const v0 = slice.vs[i0];
          const c = slice.colors[i0];
          const m = slice.metas[i0];

          let w = 1;
          while (true) {
            const ni = indexMap.get(((v0 + COORD_OFFSET) << 10) | (u0 + w + COORD_OFFSET));
            if (ni === undefined || visited[ni] !== 0 || slice.colors[ni] !== c || slice.metas[ni] !== m) {
              break;
            }
            w++;
          }

          let h = 1;
          outerFallbackH: while (true) {
            for (let du = 0; du < w; du++) {
              const ni = indexMap.get(((v0 + h + COORD_OFFSET) << 10) | (u0 + du + COORD_OFFSET));
              if (ni === undefined || visited[ni] !== 0 || slice.colors[ni] !== c || slice.metas[ni] !== m) {
                break outerFallbackH;
              }
            }
            h++;
          }

          for (let dv = 0; dv < h; dv++) {
            for (let du = 0; du < w; du++) {
              const ni = indexMap.get(((v0 + dv + COORD_OFFSET) << 10) | (u0 + du + COORD_OFFSET));
              if (ni !== undefined) visited[ni] = 1;
            }
          }

          out.push({
            bucketKey,
            faceIdx: slice.faceIdx,
            sliceCoord: slice.sliceCoord,
            u0,
            v0,
            w,
            h,
            color: c,
            finish: FINISH_LIST[(m >>> 8) & 3],
            ao0: (m >>> 6) & 3,
            ao1: (m >>> 4) & 3,
            ao2: (m >>> 2) & 3,
            ao3: m & 3,
          });
        }
      }
    }

    return out;
  }

  /**
   * Builds per-finish merged BufferGeometries with AO-aware 2D slice greedy meshing,
   * 4-level MagicaVoxel corner AO, and AO-aware quad diagonal flipping.
   */
  buildGeometries(cellSize: number): Record<MythicFinish, THREE.BufferGeometry | null> {
    const result: Record<MythicFinish, THREE.BufferGeometry | null> = {
      scale: null,
      fin: null,
      brass: null,
      emissive: null,
    };
    if (this.cells.size === 0) return result;

    const mergedQuads = this.greedyMergeFaces(true);
    const buckets: Record<MythicFinish, typeof mergedQuads> = {
      scale: [],
      fin: [],
      brass: [],
      emissive: [],
    };
    for (const q of mergedQuads) {
      buckets[q.finish].push(q);
    }

    (['scale', 'fin', 'brass', 'emissive'] as const).forEach((finish) => {
      const quads = buckets[finish];
      if (quads.length === 0) return;

      const isEmissive = finish === 'emissive';
      const aoStep = isEmissive ? 0.025 : finish === 'fin' ? 0.075 : 0.115;
      const totalVerts = quads.length * 4;
      const totalIndices = quads.length * 6;
      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const colors = new Float32Array(totalVerts * 3);
      const indices =
        totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

      for (let q = 0; q < quads.length; q++) {
        const quad = quads[q];
        const face = GRID_FACES[quad.faceIdx];
        const [nx, ny, nz] = face.normal;
        const [ux, uy, uz] = face.uAxis;
        const [vx, vy, vz] = face.vAxis;

        _tmpColor.setHex(quad.color);
        const faceTone = isEmissive
          ? 1.0
          : ny > 0.5
            ? 1.05
            : ny < -0.5
              ? 0.84
              : nz > 0.5
                ? 1.01
                : nz < -0.5
                  ? 0.92
                  : 0.96;

        const aos = [quad.ao0, quad.ao1, quad.ao2, quad.ao3];
        const nWorld = (quad.sliceCoord + 0.5 * (nx + ny + nz)) * cellSize;
        const uMin = (quad.u0 - 0.5) * cellSize;
        const uMax = (quad.u0 + quad.w - 0.5) * cellSize;
        const vMin = (quad.v0 - 0.5) * cellSize;
        const vMax = (quad.v0 + quad.h - 0.5) * cellSize;

        const vOffset = q * 4;
        for (let c = 0; c < 4; c++) {
          const dst = (vOffset + c) * 3;
          const corner = face.corners[c];
          const uCoord = corner[3] < 0 ? uMin : uMax;
          const vCoord = corner[4] < 0 ? vMin : vMax;

          positions[dst] = nx !== 0 ? nWorld : ux * uCoord + vx * vCoord;
          positions[dst + 1] = ny !== 0 ? nWorld : uy * uCoord + vy * vCoord;
          positions[dst + 2] = nz !== 0 ? nWorld : uz * uCoord + vz * vCoord;

          normals[dst] = nx;
          normals[dst + 1] = ny;
          normals[dst + 2] = nz;

          const aoFactor = 1.0 - aos[c] * aoStep;
          const shade = Math.min(1.08, faceTone * aoFactor);
          colors[dst] = Math.min(1, _tmpColor.r * shade);
          colors[dst + 1] = Math.min(1, _tmpColor.g * shade);
          colors[dst + 2] = Math.min(1, _tmpColor.b * shade);
        }

        const iOffset = q * 6;
        if (quad.ao0 + quad.ao2 > quad.ao1 + quad.ao3) {
          indices[iOffset] = vOffset + 1;
          indices[iOffset + 1] = vOffset + 2;
          indices[iOffset + 2] = vOffset + 3;
          indices[iOffset + 3] = vOffset + 1;
          indices[iOffset + 4] = vOffset + 3;
          indices[iOffset + 5] = vOffset;
        } else {
          indices[iOffset] = vOffset;
          indices[iOffset + 1] = vOffset + 1;
          indices[iOffset + 2] = vOffset + 2;
          indices[iOffset + 3] = vOffset;
          indices[iOffset + 4] = vOffset + 2;
          indices[iOffset + 5] = vOffset + 3;
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      result[finish] = geo;
    });

    return result;
  }

  forEachCell(cb: (ix: number, iy: number, iz: number, cell: VoxelCell) => void): void {
    for (const [key, packed] of this.cells.entries()) {
      cb(unpackX(key), unpackY(key), unpackZ(key), {
        color: unpackColor(packed),
        finish: FINISH_LIST[unpackFinishCode(packed)],
      });
    }
  }

  getBounds(): {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  } | null {
    if (this.cells.size === 0) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const key of this.cells.keys()) {
      const ix = unpackX(key);
      const iy = unpackY(key);
      const iz = unpackZ(key);
      if (ix < minX) minX = ix;
      if (ix > maxX) maxX = ix;
      if (iy < minY) minY = iy;
      if (iy > maxY) maxY = iy;
      if (iz < minZ) minZ = iz;
      if (iz > maxZ) maxZ = iz;
    }
    return {
      minX: minX - 0.5,
      maxX: maxX + 0.5,
      minY: minY - 0.5,
      maxY: maxY + 0.5,
      minZ: minZ - 0.5,
      maxZ: maxZ + 0.5,
    };
  }

  /**
   * Builds unit-rig compatible BufferGeometries (`pbr` + `emissive`) with AO-aware 2D slice
   * greedy meshing, 4-level MagicaVoxel corner AO, AO-aware quad diagonal flipping, seamless
   * world-space triplanar UVs, and `aFinish`.
   */
  buildUnitGeometries(
    cellSize: number,
    splitOptions?: {
      ySliceBands?: readonly (readonly [number, number])[];
      xSliceBands?: readonly { xMin: number; xMax: number; yMin?: number; yMax?: number }[];
    }
  ): {
    pbr: THREE.BufferGeometry | null;
    emissive: THREE.BufferGeometry | null;
  } {
    if (this.cells.size === 0) return { pbr: null, emissive: null };

    const mergedQuads = this.greedyMergeFaces(false);

    interface SubdividedQuad {
      faceIdx: number;
      sliceCoord: number;
      u0: number;
      v0: number;
      w: number;
      h: number;
      color: number;
      finish: MythicFinish;
      ao0: number;
      ao1: number;
      ao2: number;
      ao3: number;
    }

    const subdivideQuad = (quad: (typeof mergedQuads)[number]): SubdividedQuad[] => {
      if (!splitOptions || (!splitOptions.ySliceBands && !splitOptions.xSliceBands)) {
        return [quad];
      }
      const face = GRID_FACES[quad.faceIdx];
      const [nx, ny, nz] = face.normal;
      const [ux, uy] = face.uAxis;
      const [vx, vy] = face.vAxis;

      const nCoord = quad.sliceCoord + 0.5 * (nx + ny + nz);
      const uStart = quad.u0 - 0.5;
      const vStart = quad.v0 - 0.5;

      const xMin = nx !== 0 ? nCoord : ux !== 0 ? uStart : vStart;
      const xMax = nx !== 0 ? nCoord : ux !== 0 ? uStart + quad.w : vStart + quad.h;
      const yMin = ny !== 0 ? nCoord : uy !== 0 ? uStart : vStart;
      const yMax = ny !== 0 ? nCoord : uy !== 0 ? uStart + quad.w : vStart + quad.h;

      const uCuts: number[] = [];
      const vCuts: number[] = [];

      if (splitOptions.ySliceBands) {
        for (let b = 0; b < splitOptions.ySliceBands.length; b++) {
          const [bMin, bMax] = splitOptions.ySliceBands[b];
          if (yMax <= bMin || yMin >= bMax) continue;
          if (uy !== 0 && quad.w > 1) {
            for (let k = 1; k < quad.w; k++) {
              const coord = uStart + k;
              if (coord > bMin && coord < bMax) uCuts.push(k);
            }
          } else if (vy !== 0 && quad.h > 1) {
            for (let k = 1; k < quad.h; k++) {
              const coord = vStart + k;
              if (coord > bMin && coord < bMax) vCuts.push(k);
            }
          }
        }
      }

      if (splitOptions.xSliceBands) {
        for (let b = 0; b < splitOptions.xSliceBands.length; b++) {
          const xb = splitOptions.xSliceBands[b];
          if (xb.yMin !== undefined && yMax < xb.yMin) continue;
          if (xb.yMax !== undefined && yMin > xb.yMax) continue;
          if (xMax <= xb.xMin || xMin >= xb.xMax) continue;
          if (ux !== 0 && quad.w > 1) {
            for (let k = 1; k < quad.w; k++) {
              const coord = uStart + k;
              if (coord > xb.xMin && coord < xb.xMax) uCuts.push(k);
            }
          } else if (vx !== 0 && quad.h > 1) {
            for (let k = 1; k < quad.h; k++) {
              const coord = vStart + k;
              if (coord > xb.xMin && coord < xb.xMax) vCuts.push(k);
            }
          }
        }
      }

      if (uCuts.length === 0 && vCuts.length === 0) {
        return [quad];
      }

      const uniqueSorted = (cuts: number[], total: number): number[] => {
        if (cuts.length === 0) return [0, total];
        const sorted = Array.from(new Set(cuts)).sort((a, b) => a - b);
        return [0, ...sorted, total];
      };

      const uStops = uniqueSorted(uCuts, quad.w);
      const vStops = uniqueSorted(vCuts, quad.h);

      // Map the 4 quad corners by (su in {0,1}, sv in {0,1}) for bilinear AO interpolation
      const origAos = [quad.ao0, quad.ao1, quad.ao2, quad.ao3];
      let ao00 = 0;
      let ao01 = 0;
      let ao10 = 0;
      let ao11 = 0;
      for (let c = 0; c < 4; c++) {
        const su = face.corners[c][3] < 0 ? 0 : 1;
        const sv = face.corners[c][4] < 0 ? 0 : 1;
        if (su === 0 && sv === 0) ao00 = origAos[c];
        else if (su === 0 && sv === 1) ao01 = origAos[c];
        else if (su === 1 && sv === 0) ao10 = origAos[c];
        else ao11 = origAos[c];
      }
      const sampleAo = (tu: number, tv: number): number =>
        (1 - tu) * (1 - tv) * ao00 +
        (1 - tu) * tv * ao01 +
        tu * (1 - tv) * ao10 +
        tu * tv * ao11;

      const cornerKey = face.corners.map((corner) => [
        corner[3] < 0 ? 0 : 1,
        corner[4] < 0 ? 0 : 1,
      ] as const);

      const out: SubdividedQuad[] = [];
      for (let iu = 0; iu < uStops.length - 1; iu++) {
        const uA = uStops[iu];
        const uB = uStops[iu + 1];
        const tuA = uA / quad.w;
        const tuB = uB / quad.w;
        for (let iv = 0; iv < vStops.length - 1; iv++) {
          const vA = vStops[iv];
          const vB = vStops[iv + 1];
          const tvA = vA / quad.h;
          const tvB = vB / quad.h;
          out.push({
            faceIdx: quad.faceIdx,
            sliceCoord: quad.sliceCoord,
            u0: quad.u0 + uA,
            v0: quad.v0 + vA,
            w: uB - uA,
            h: vB - vA,
            color: quad.color,
            finish: quad.finish,
            ao0: sampleAo(cornerKey[0][0] ? tuB : tuA, cornerKey[0][1] ? tvB : tvA),
            ao1: sampleAo(cornerKey[1][0] ? tuB : tuA, cornerKey[1][1] ? tvB : tvA),
            ao2: sampleAo(cornerKey[2][0] ? tuB : tuA, cornerKey[2][1] ? tvB : tvA),
            ao3: sampleAo(cornerKey[3][0] ? tuB : tuA, cornerKey[3][1] ? tvB : tvA),
          });
        }
      }
      return out;
    };

    const pbrQuads: SubdividedQuad[] = [];
    const emissiveQuads: SubdividedQuad[] = [];
    for (let i = 0; i < mergedQuads.length; i++) {
      const q = mergedQuads[i];
      const list = q.bucketKey === 'emissive' ? emissiveQuads : pbrQuads;
      const parts = subdivideQuad(q);
      for (let p = 0; p < parts.length; p++) list.push(parts[p]);
    }

    const buildBucket = (
      quads: readonly SubdividedQuad[],
      isEmissive: boolean
    ): THREE.BufferGeometry | null => {
      if (quads.length === 0) return null;
      const totalVerts = quads.length * 4;
      const totalIndices = quads.length * 6;
      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const colors = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      const finishes = isEmissive ? null : new Float32Array(totalVerts * 3);
      const indices =
        totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
      const uvWorldScale = 1.45;

      for (let q = 0; q < quads.length; q++) {
        const quad = quads[q];
        const face = GRID_FACES[quad.faceIdx];
        const [nx, ny, nz] = face.normal;
        const [ux, uy, uz] = face.uAxis;
        const [vx, vy, vz] = face.vAxis;

        _tmpColor.setHex(quad.color);
        const aoStep = isEmissive ? 0.025 : quad.finish === 'fin' ? 0.075 : 0.115;
        const faceTone = isEmissive
          ? 1.0
          : ny > 0.5
            ? 1.05
            : ny < -0.5
              ? 0.84
              : nz > 0.5
                ? 1.01
                : nz < -0.5
                  ? 0.92
                  : 0.96;

        let finMetal = 0.03;
        let finRoughScale = 1.0;
        let finAlbedoMix = 0.8;
        if (finishes) {
          if (quad.finish === 'brass') {
            finMetal = 0.84;
            finRoughScale = 0.26;
            finAlbedoMix = 0.0;
          } else if (quad.finish === 'fin') {
            finMetal = 0.03;
            finRoughScale = 0.82;
            finAlbedoMix = 0.55;
          } else {
            finMetal = 0.04;
            finRoughScale = 0.94;
            finAlbedoMix = 0.8;
          }
        }

        const nWorld = (quad.sliceCoord + 0.5 * (nx + ny + nz)) * cellSize;
        const uMin = (quad.u0 - 0.5) * cellSize;
        const uMax = (quad.u0 + quad.w - 0.5) * cellSize;
        const vMin = (quad.v0 - 0.5) * cellSize;
        const vMax = (quad.v0 + quad.h - 0.5) * cellSize;

        const aos = [quad.ao0, quad.ao1, quad.ao2, quad.ao3];
        const vOffset = q * 4;
        for (let c = 0; c < 4; c++) {
          const dst = (vOffset + c) * 3;
          const corner = face.corners[c];
          const uCoord = corner[3] < 0 ? uMin : uMax;
          const vCoord = corner[4] < 0 ? vMin : vMax;

          const wx = nx !== 0 ? nWorld : ux * uCoord + vx * vCoord;
          const wy = ny !== 0 ? nWorld : uy * uCoord + vy * vCoord;
          const wz = nz !== 0 ? nWorld : uz * uCoord + vz * vCoord;
          positions[dst] = wx;
          positions[dst + 1] = wy;
          positions[dst + 2] = wz;

          normals[dst] = nx;
          normals[dst + 1] = ny;
          normals[dst + 2] = nz;

          const aoFactor = 1.0 - aos[c] * aoStep;
          const shade = Math.min(1.08, faceTone * aoFactor);
          colors[dst] = Math.min(1, _tmpColor.r * shade);
          colors[dst + 1] = Math.min(1, _tmpColor.g * shade);
          colors[dst + 2] = Math.min(1, _tmpColor.b * shade);

          if (finishes) {
            finishes[dst] = finMetal;
            finishes[dst + 1] = finRoughScale;
            finishes[dst + 2] = finAlbedoMix;
          }

          const uvDst = (vOffset + c) * 2;
          if (Math.abs(nx) > 0.5) {
            uvs[uvDst] = wz * uvWorldScale;
            uvs[uvDst + 1] = wy * uvWorldScale;
          } else if (Math.abs(ny) > 0.5) {
            uvs[uvDst] = wx * uvWorldScale;
            uvs[uvDst + 1] = wz * uvWorldScale;
          } else {
            uvs[uvDst] = wx * uvWorldScale;
            uvs[uvDst + 1] = wy * uvWorldScale;
          }
        }

        const iOffset = q * 6;
        if (quad.ao0 + quad.ao2 > quad.ao1 + quad.ao3) {
          indices[iOffset] = vOffset + 1;
          indices[iOffset + 1] = vOffset + 2;
          indices[iOffset + 2] = vOffset + 3;
          indices[iOffset + 3] = vOffset + 1;
          indices[iOffset + 4] = vOffset + 3;
          indices[iOffset + 5] = vOffset;
        } else {
          indices[iOffset] = vOffset;
          indices[iOffset + 1] = vOffset + 1;
          indices[iOffset + 2] = vOffset + 2;
          indices[iOffset + 3] = vOffset;
          indices[iOffset + 4] = vOffset + 2;
          indices[iOffset + 5] = vOffset + 3;
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      if (finishes) {
        geo.setAttribute('aFinish', new THREE.BufferAttribute(finishes, 3));
      }
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      return geo;
    };

    return {
      pbr: buildBucket(pbrQuads, false),
      emissive: buildBucket(emissiveQuads, true),
    };
  }

  /**
   * Builds Mythic Hero BufferGeometries (`pbr` combining scale/fin/brass via `aFinish` + `emissive`)
   * with AO-aware 2D slice greedy meshing and reduced draw calls.
   */
  buildMythicPbrAndEmissive(cellSize: number): {
    pbr: THREE.BufferGeometry | null;
    emissive: THREE.BufferGeometry | null;
  } {
    if (this.cells.size === 0) return { pbr: null, emissive: null };

    const mergedQuads = this.greedyMergeFaces(false);
    const pbrQuads: typeof mergedQuads = [];
    const emissiveQuads: typeof mergedQuads = [];
    for (let i = 0; i < mergedQuads.length; i++) {
      const q = mergedQuads[i];
      if (q.bucketKey === 'emissive') emissiveQuads.push(q);
      else pbrQuads.push(q);
    }

    const buildBucket = (
      quads: typeof mergedQuads,
      isEmissive: boolean
    ): THREE.BufferGeometry | null => {
      if (quads.length === 0) return null;
      const totalVerts = quads.length * 4;
      const totalIndices = quads.length * 6;
      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const colors = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      const finishes = isEmissive ? null : new Float32Array(totalVerts * 3);
      const indices =
        totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
      const uvWorldScale = 0.48;

      for (let q = 0; q < quads.length; q++) {
        const quad = quads[q];
        const face = GRID_FACES[quad.faceIdx];
        const [nx, ny, nz] = face.normal;
        const [ux, uy, uz] = face.uAxis;
        const [vx, vy, vz] = face.vAxis;

        _tmpColor.setHex(quad.color);
        const aoStep = isEmissive ? 0.025 : quad.finish === 'fin' ? 0.075 : 0.115;
        const faceTone = isEmissive
          ? 1.0
          : ny > 0.5
            ? 1.05
            : ny < -0.5
              ? 0.84
              : nz > 0.5
                ? 1.01
                : nz < -0.5
                  ? 0.92
                  : 0.96;

        let finMetal = 0.14;
        let finRough = 0.62;
        let finAlbedoMix = 0.4;
        if (finishes) {
          if (quad.finish === 'brass') {
            finMetal = 0.82;
            finRough = 0.24;
            finAlbedoMix = 0.0;
          } else if (quad.finish === 'fin') {
            finMetal = 0.06;
            finRough = 0.72;
            finAlbedoMix = 0.34;
          }
        }

        const nWorld = (quad.sliceCoord + 0.5 * (nx + ny + nz)) * cellSize;
        const uMin = (quad.u0 - 0.5) * cellSize;
        const uMax = (quad.u0 + quad.w - 0.5) * cellSize;
        const vMin = (quad.v0 - 0.5) * cellSize;
        const vMax = (quad.v0 + quad.h - 0.5) * cellSize;

        const aos = [quad.ao0, quad.ao1, quad.ao2, quad.ao3];
        const vOffset = q * 4;
        for (let c = 0; c < 4; c++) {
          const dst = (vOffset + c) * 3;
          const corner = face.corners[c];
          const uCoord = corner[3] < 0 ? uMin : uMax;
          const vCoord = corner[4] < 0 ? vMin : vMax;

          const wx = nx !== 0 ? nWorld : ux * uCoord + vx * vCoord;
          const wy = ny !== 0 ? nWorld : uy * uCoord + vy * vCoord;
          const wz = nz !== 0 ? nWorld : uz * uCoord + vz * vCoord;
          positions[dst] = wx;
          positions[dst + 1] = wy;
          positions[dst + 2] = wz;

          normals[dst] = nx;
          normals[dst + 1] = ny;
          normals[dst + 2] = nz;

          const aoFactor = 1.0 - aos[c] * aoStep;
          const shade = Math.min(1.08, faceTone * aoFactor);
          colors[dst] = Math.min(1, _tmpColor.r * shade);
          colors[dst + 1] = Math.min(1, _tmpColor.g * shade);
          colors[dst + 2] = Math.min(1, _tmpColor.b * shade);

          if (finishes) {
            finishes[dst] = finMetal;
            finishes[dst + 1] = finRough;
            finishes[dst + 2] = finAlbedoMix;
          }

          const uvDst = (vOffset + c) * 2;
          if (Math.abs(nx) > 0.5) {
            uvs[uvDst] = wz * uvWorldScale;
            uvs[uvDst + 1] = wy * uvWorldScale;
          } else if (Math.abs(ny) > 0.5) {
            uvs[uvDst] = wx * uvWorldScale;
            uvs[uvDst + 1] = wz * uvWorldScale;
          } else {
            uvs[uvDst] = wx * uvWorldScale;
            uvs[uvDst + 1] = wy * uvWorldScale;
          }
        }

        const iOffset = q * 6;
        if (quad.ao0 + quad.ao2 > quad.ao1 + quad.ao3) {
          indices[iOffset] = vOffset + 1;
          indices[iOffset + 1] = vOffset + 2;
          indices[iOffset + 2] = vOffset + 3;
          indices[iOffset + 3] = vOffset + 1;
          indices[iOffset + 4] = vOffset + 3;
          indices[iOffset + 5] = vOffset;
        } else {
          indices[iOffset] = vOffset;
          indices[iOffset + 1] = vOffset + 1;
          indices[iOffset + 2] = vOffset + 2;
          indices[iOffset + 3] = vOffset;
          indices[iOffset + 4] = vOffset + 2;
          indices[iOffset + 5] = vOffset + 3;
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      if (finishes) {
        geo.setAttribute('aFinish', new THREE.BufferAttribute(finishes, 3));
      }
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      return geo;
    };

    return {
      pbr: buildBucket(pbrQuads, false),
      emissive: buildBucket(emissiveQuads, true),
    };
  }
}
