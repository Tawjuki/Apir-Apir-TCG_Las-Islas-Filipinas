export interface AabbBounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

const DEFAULT_EPS_OCC = 0.001;
const COPLANAR_EPS = 0.0004;

export interface AabbFaceCullerOptions {
  /** Minimum penetration/coverage margin matching the legacy EPS_OCC check (default 0.001). */
  epsOcc?: number;
  /** Also cull a face when another box shares the exact same outer plane and covers >= area (breaks identical/coplanar Z-fighting). */
  cullCoplanarCovered?: boolean;
}

/**
 * Exact O(N) spatial-hash face-occlusion accelerator for axis-aligned voxel AABBs.
 * Produces identical containment results to brute-force pair checks while eliminating O(N^2) bottlenecks.
 */
export class AabbFaceCuller {
  private readonly bounds: readonly AabbBounds[];
  private readonly epsOcc: number;
  private readonly cullCoplanarCovered: boolean;
  private readonly useGrid: boolean;
  private readonly invCellSize: number;
  private readonly cellMap: Map<number, number[]>;
  private readonly largeIndices: number[];

  constructor(bounds: readonly AabbBounds[], options: AabbFaceCullerOptions = {}) {
    this.bounds = bounds;
    this.epsOcc = options.epsOcc ?? DEFAULT_EPS_OCC;
    this.cullCoplanarCovered = options.cullCoplanarCovered ?? false;
    this.cellMap = new Map();
    this.largeIndices = [];

    if (bounds.length <= 24) {
      this.useGrid = false;
      this.invCellSize = 1;
      return;
    }

    // Choose a cell size near the average span so typical voxels occupy 1-8 cells.
    let sumSpan = 0;
    for (let i = 0; i < bounds.length; i++) {
      const b = bounds[i];
      sumSpan += (b.x1 - b.x0) + (b.y1 - b.y0) + (b.z1 - b.z0);
    }
    const meanSpan = sumSpan / (bounds.length * 3);
    const cellSize = Math.max(0.25, meanSpan * 1.6);
    this.invCellSize = 1 / cellSize;
    this.useGrid = true;

    const pad = this.cullCoplanarCovered ? this.epsOcc + COPLANAR_EPS : this.epsOcc;
    const inv = this.invCellSize;

    for (let i = 0; i < bounds.length; i++) {
      const b = bounds[i];
      const cx0 = Math.floor((b.x0 - pad) * inv);
      const cx1 = Math.floor((b.x1 + pad) * inv);
      const cy0 = Math.floor((b.y0 - pad) * inv);
      const cy1 = Math.floor((b.y1 + pad) * inv);
      const cz0 = Math.floor((b.z0 - pad) * inv);
      const cz1 = Math.floor((b.z1 + pad) * inv);

      if (
        cx0 < -512 ||
        cx1 > 511 ||
        cy0 < -512 ||
        cy1 > 511 ||
        cz0 < -512 ||
        cz1 > 511
      ) {
        this.largeIndices.push(i);
        continue;
      }

      const cellCount = (cx1 - cx0 + 1) * (cy1 - cy0 + 1) * (cz1 - cz0 + 1);
      if (cellCount > 27) {
        this.largeIndices.push(i);
        continue;
      }

      for (let cx = cx0; cx <= cx1; cx++) {
        const kx = (cx + 512) << 20;
        for (let cy = cy0; cy <= cy1; cy++) {
          const kxy = kx | ((cy + 512) << 10);
          for (let cz = cz0; cz <= cz1; cz++) {
            const key = kxy | (cz + 512);
            let bucket = this.cellMap.get(key);
            if (!bucket) {
              bucket = [];
              this.cellMap.set(key, bucket);
            }
            bucket.push(i);
          }
        }
      }
    }
  }

  private matchesFace(
    idx: number,
    j: number,
    a: AabbBounds,
    b: AabbBounds,
    face: number
  ): boolean {
    const eps = this.epsOcc;
    switch (face) {
      case 0: // +X
        if (
          b.y0 <= a.y0 + eps &&
          b.y1 >= a.y1 - eps &&
          b.z0 <= a.z0 + eps &&
          b.z1 >= a.z1 - eps
        ) {
          if (b.x0 <= a.x1 + eps && b.x1 >= a.x1 + eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.x1 - a.x1) <= COPLANAR_EPS &&
            b.x0 < a.x1 - eps
          ) {
            const aArea = (a.y1 - a.y0) * (a.z1 - a.z0);
            const bArea = (b.y1 - b.y0) * (b.z1 - b.z0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
      case 1: // -X
        if (
          b.y0 <= a.y0 + eps &&
          b.y1 >= a.y1 - eps &&
          b.z0 <= a.z0 + eps &&
          b.z1 >= a.z1 - eps
        ) {
          if (b.x0 <= a.x0 - eps && b.x1 >= a.x0 - eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.x0 - a.x0) <= COPLANAR_EPS &&
            b.x1 > a.x0 + eps
          ) {
            const aArea = (a.y1 - a.y0) * (a.z1 - a.z0);
            const bArea = (b.y1 - b.y0) * (b.z1 - b.z0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
      case 2: // +Y
        if (
          b.x0 <= a.x0 + eps &&
          b.x1 >= a.x1 - eps &&
          b.z0 <= a.z0 + eps &&
          b.z1 >= a.z1 - eps
        ) {
          if (b.y0 <= a.y1 + eps && b.y1 >= a.y1 + eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.y1 - a.y1) <= COPLANAR_EPS &&
            b.y0 < a.y1 - eps
          ) {
            const aArea = (a.x1 - a.x0) * (a.z1 - a.z0);
            const bArea = (b.x1 - b.x0) * (b.z1 - b.z0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
      case 3: // -Y
        if (
          b.x0 <= a.x0 + eps &&
          b.x1 >= a.x1 - eps &&
          b.z0 <= a.z0 + eps &&
          b.z1 >= a.z1 - eps
        ) {
          if (b.y0 <= a.y0 - eps && b.y1 >= a.y0 - eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.y0 - a.y0) <= COPLANAR_EPS &&
            b.y1 > a.y0 + eps
          ) {
            const aArea = (a.x1 - a.x0) * (a.z1 - a.z0);
            const bArea = (b.x1 - b.x0) * (b.z1 - b.z0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
      case 4: // +Z
        if (
          b.x0 <= a.x0 + eps &&
          b.x1 >= a.x1 - eps &&
          b.y0 <= a.y0 + eps &&
          b.y1 >= a.y1 - eps
        ) {
          if (b.z0 <= a.z1 + eps && b.z1 >= a.z1 + eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.z1 - a.z1) <= COPLANAR_EPS &&
            b.z0 < a.z1 - eps
          ) {
            const aArea = (a.x1 - a.x0) * (a.y1 - a.y0);
            const bArea = (b.x1 - b.x0) * (b.y1 - b.y0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
      case 5: // -Z
        if (
          b.x0 <= a.x0 + eps &&
          b.x1 >= a.x1 - eps &&
          b.y0 <= a.y0 + eps &&
          b.y1 >= a.y1 - eps
        ) {
          if (b.z0 <= a.z0 - eps && b.z1 >= a.z0 - eps) return true;
          if (
            this.cullCoplanarCovered &&
            Math.abs(b.z0 - a.z0) <= COPLANAR_EPS &&
            b.z1 > a.z0 + eps
          ) {
            const aArea = (a.x1 - a.x0) * (a.y1 - a.y0);
            const bArea = (b.x1 - b.x0) * (b.y1 - b.y0);
            if (bArea > aArea + 1e-6 || (Math.abs(bArea - aArea) <= 1e-6 && j < idx)) {
              return true;
            }
          }
        }
        return false;
    }
    return false;
  }

  isFaceOccluded(idx: number, face: number): boolean {
    const bounds = this.bounds;
    const a = bounds[idx];

    if (!this.useGrid) {
      for (let j = 0; j < bounds.length; j++) {
        if (j !== idx && this.matchesFace(idx, j, a, bounds[j], face)) {
          return true;
        }
      }
      return false;
    }

    // Check oversized/out-of-grid occluders first
    for (let li = 0; li < this.largeIndices.length; li++) {
      const j = this.largeIndices[li];
      if (j !== idx && this.matchesFace(idx, j, a, bounds[j], face)) {
        return true;
      }
    }

    const eps = this.epsOcc;
    let qx = (a.x0 + a.x1) * 0.5;
    let qy = (a.y0 + a.y1) * 0.5;
    let qz = (a.z0 + a.z1) * 0.5;
    if (face === 0) qx = a.x1 + eps;
    else if (face === 1) qx = a.x0 - eps;
    else if (face === 2) qy = a.y1 + eps;
    else if (face === 3) qy = a.y0 - eps;
    else if (face === 4) qz = a.z1 + eps;
    else qz = a.z0 - eps;

    const inv = this.invCellSize;
    const cx = Math.floor(qx * inv);
    const cy = Math.floor(qy * inv);
    const cz = Math.floor(qz * inv);

    if (
      cx < -512 ||
      cx > 511 ||
      cy < -512 ||
      cy > 511 ||
      cz < -512 ||
      cz > 511
    ) {
      for (let j = 0; j < bounds.length; j++) {
        if (j !== idx && this.matchesFace(idx, j, a, bounds[j], face)) {
          return true;
        }
      }
      return false;
    }

    const key = ((cx + 512) << 20) | ((cy + 512) << 10) | (cz + 512);
    const bucket = this.cellMap.get(key);
    if (!bucket) return false;

    for (let k = 0; k < bucket.length; k++) {
      const j = bucket[k];
      if (j !== idx && this.matchesFace(idx, j, a, bounds[j], face)) {
        return true;
      }
    }
    return false;
  }
}
