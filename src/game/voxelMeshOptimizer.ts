import * as THREE from 'three';
import {
  RIVER_FALL_EDGE_Z,
  WORLD_DEPTH,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  WORLD_WIDTH,
  type VoxelInstance,
  type VoxelWorldData,
} from './voxelWorld';
import { AabbFaceCuller, type AabbBounds } from './voxelSpatialCuller';

export interface ColoredBoxSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
  color: number;
}

export interface OptimizedVoxelWorldMeshes {
  flatGroundMesh: THREE.Mesh;
  riverBedMesh: THREE.Mesh;
  terrainMatteMesh: THREE.Mesh;
  nonGridMatteMesh: THREE.Mesh;
  accentMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  dispose: () => void;
}

const _unitBoxFull = new THREE.BoxGeometry(1, 1, 1);

export function createFiveFaceBoxGeometry(): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const index = geo.getIndex();
  const normal = geo.getAttribute('normal');
  if (index && normal) {
    const kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);
      // Drop the -Y bottom face (never visible from top-down camera)
      if (normal.getY(a) < -0.5 && normal.getY(b) < -0.5 && normal.getY(c) < -0.5) {
        continue;
      }
      kept.push(a, b, c);
    }
    geo.setIndex(kept);
  }
  return geo;
}

const _unitBoxTop5 = createFiveFaceBoxGeometry();

const SHARED_EMPTY_GEO = new THREE.BufferGeometry();
const SHARED_EMPTY_MAT = new THREE.MeshBasicMaterial({ visible: false });

const AA_FACE_NORMALS: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const AA_FACE_CORNERS: readonly (readonly [number, number, number][])[] = [
  [
    [0.5, 0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, -0.5, -0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, -0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ],
  [
    [-0.5, 0.5, -0.5],
    [-0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, -0.5],
  ],
  [
    [-0.5, -0.5, 0.5],
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0.5, -0.5, 0.5],
  ],
  [
    [-0.5, 0.5, 0.5],
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
  ],
  [
    [0.5, 0.5, -0.5],
    [0.5, -0.5, -0.5],
    [-0.5, -0.5, -0.5],
    [-0.5, 0.5, -0.5],
  ],
];

const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _normMat3 = new THREE.Matrix3();
const _vPos = new THREE.Vector3();
const _vNorm = new THREE.Vector3();

export function mergeBoxSpecsToGeometry(
  boxes: readonly ColoredBoxSpec[],
  dropBottomFace = false
): THREE.BufferGeometry {
  if (boxes.length === 0) {
    return new THREE.BufferGeometry();
  }

  const aaBoxes: ColoredBoxSpec[] = [];
  const aaBounds: AabbBounds[] = [];
  const rotBoxes: ColoredBoxSpec[] = [];

  for (let b = 0; b < boxes.length; b++) {
    const box = boxes[b];
    const rx = box.rx ?? 0;
    const ry = box.ry ?? 0;
    const rz = box.rz ?? 0;
    if (rx === 0 && ry === 0 && rz === 0) {
      aaBoxes.push(box);
      const hx = box.sx * 0.5;
      const hy = box.sy * 0.5;
      const hz = box.sz * 0.5;
      aaBounds.push({
        x0: box.x - hx,
        x1: box.x + hx,
        y0: box.y - hy,
        y1: box.y + hy,
        z0: box.z - hz,
        z1: box.z + hz,
      });
    } else {
      rotBoxes.push(box);
    }
  }

  const keptAaQuads: number[] = [];
  if (aaBoxes.length > 0) {
    const culler = new AabbFaceCuller(aaBounds, {
      epsOcc: 0.001,
      cullCoplanarCovered: true,
    });
    for (let i = 0; i < aaBoxes.length; i++) {
      for (let face = 0; face < 6; face++) {
        if (dropBottomFace && face === 3) continue;
        if (!culler.isFaceOccluded(i, face)) {
          keptAaQuads.push(i, face);
        }
      }
    }
  }

  const rotSrcGeo = dropBottomFace ? _unitBoxTop5 : _unitBoxFull;
  const rotSrcPos = rotSrcGeo.getAttribute('position');
  const rotSrcNorm = rotSrcGeo.getAttribute('normal');
  const rotSrcIdx = rotSrcGeo.getIndex()!;
  const rotVertPerBox = rotSrcPos.count;
  const rotIdxPerBox = rotSrcIdx.count;

  const aaQuadCount = keptAaQuads.length / 2;
  const totalVerts = aaQuadCount * 4 + rotBoxes.length * rotVertPerBox;
  const totalIdx = aaQuadCount * 6 + rotBoxes.length * rotIdxPerBox;

  if (totalVerts === 0) {
    return new THREE.BufferGeometry();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices =
    totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

  let vCursor = 0;
  let iCursor = 0;

  for (let q = 0; q < keptAaQuads.length; q += 2) {
    const box = aaBoxes[keptAaQuads[q]];
    const face = keptAaQuads[q + 1];
    _color.setHex(box.color);
    const [nx, ny, nz] = AA_FACE_NORMALS[face];
    const corners = AA_FACE_CORNERS[face];

    const vBase = vCursor;
    for (let c = 0; c < 4; c++) {
      const dst = (vBase + c) * 3;
      positions[dst] = corners[c][0] * box.sx + box.x;
      positions[dst + 1] = corners[c][1] * box.sy + box.y;
      positions[dst + 2] = corners[c][2] * box.sz + box.z;

      normals[dst] = nx;
      normals[dst + 1] = ny;
      normals[dst + 2] = nz;

      colors[dst] = _color.r;
      colors[dst + 1] = _color.g;
      colors[dst + 2] = _color.b;
    }

    indices[iCursor] = vBase;
    indices[iCursor + 1] = vBase + 1;
    indices[iCursor + 2] = vBase + 2;
    indices[iCursor + 3] = vBase;
    indices[iCursor + 4] = vBase + 2;
    indices[iCursor + 5] = vBase + 3;

    vCursor += 4;
    iCursor += 6;
  }

  for (let b = 0; b < rotBoxes.length; b++) {
    const box = rotBoxes[b];
    _color.setHex(box.color);
    _euler.set(box.rx ?? 0, box.ry ?? 0, box.rz ?? 0);
    _quat.setFromEuler(_euler);
    _pos.set(box.x, box.y, box.z);
    _scale.set(box.sx, box.sy, box.sz);
    _mat4.compose(_pos, _quat, _scale);
    _normMat3.getNormalMatrix(_mat4);

    const vOffset = vCursor;
    for (let v = 0; v < rotVertPerBox; v++) {
      const dst = (vOffset + v) * 3;
      _vPos.set(rotSrcPos.getX(v), rotSrcPos.getY(v), rotSrcPos.getZ(v)).applyMatrix4(_mat4);
      _vNorm
        .set(rotSrcNorm.getX(v), rotSrcNorm.getY(v), rotSrcNorm.getZ(v))
        .applyMatrix3(_normMat3)
        .normalize();

      positions[dst] = _vPos.x;
      positions[dst + 1] = _vPos.y;
      positions[dst + 2] = _vPos.z;

      normals[dst] = _vNorm.x;
      normals[dst + 1] = _vNorm.y;
      normals[dst + 2] = _vNorm.z;

      colors[dst] = _color.r;
      colors[dst + 1] = _color.g;
      colors[dst + 2] = _color.b;
    }

    for (let i = 0; i < rotIdxPerBox; i++) {
      indices[iCursor + i] = rotSrcIdx.getX(i) + vOffset;
    }

    vCursor += rotVertPerBox;
    iCursor += rotIdxPerBox;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

class QuadGeometryBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private vertCount = 0;

  pushQuad(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    x3: number,
    y3: number,
    z3: number,
    nx: number,
    ny: number,
    nz: number,
    colorHex: number
  ): void {
    _color.setHex(colorHex);
    const r = _color.r;
    const g = _color.g;
    const b = _color.b;

    const base = this.vertCount;
    this.positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
    this.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.colors.push(r, g, b, r, g, b, r, g, b, r, g, b);
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.vertCount += 4;
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    if (this.vertCount === 0) return geo;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.vertCount > 65535) {
      geo.setIndex(new THREE.Uint32BufferAttribute(this.indices, 1));
    } else {
      geo.setIndex(new THREE.Uint16BufferAttribute(this.indices, 1));
    }
    geo.computeBoundingSphere();
    return geo;
  }
}

function createVoxelPlaneFromRgba(
  rgba: Uint8Array,
  planeY: number,
  roughness: number,
  metalness: number,
  receiveShadow: boolean
): { mesh: THREE.Mesh; disposables: Array<{ dispose: () => void }> } {
  const texture = new THREE.DataTexture(rgba, WORLD_WIDTH, WORLD_DEPTH, THREE.RGBAFormat);
  texture.flipY = true;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_DEPTH);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.5,
    roughness,
    metalness,
  });

  const mesh = new THREE.Mesh(geo, mat);
  // Integer world grid [-144..143] occupies [-144.5..143.5], centered at (-0.5, y, -0.5)
  mesh.position.set(-0.5, planeY, -0.5);
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadow;

  return { mesh, disposables: [texture, geo, mat] };
}

export function buildOptimizedVoxelWorldMeshes(
  voxelData: VoxelWorldData,
  isFloatingCube: (item: VoxelInstance) => boolean,
  accentMat: THREE.Material,
  waterMat: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean
): OptimizedVoxelWorldMeshes {
  const disposables: Array<{ dispose: () => void }> = [];

  const CELL_COUNT = WORLD_WIDTH * WORLD_DEPTH;
  const colTopY = new Float32Array(CELL_COUNT);
  const colBottomY = new Float32Array(CELL_COUNT);
  const colCapBottomY = new Float32Array(CELL_COUNT);
  const colTopColor = new Int32Array(CELL_COUNT).fill(-1);
  const colSideColor = new Int32Array(CELL_COUNT).fill(-1);
  const hasTopQuad = new Uint8Array(CELL_COUNT);

  const flat2Rgba = new Uint8Array(CELL_COUNT * 4);
  const bedRgba = new Uint8Array(CELL_COUNT * 4);
  let hasRiverBed = false;
  const nonGridMatteSpecs: ColoredBoxSpec[] = [];

  const writePixel = (rgba: Uint8Array, idx: number, hex: number) => {
    const p = idx * 4;
    rgba[p] = (hex >> 16) & 0xff;
    rgba[p + 1] = (hex >> 8) & 0xff;
    rgba[p + 2] = hex & 0xff;
    rgba[p + 3] = 255;
  };

  for (let i = 0; i < voxelData.matte.length; i++) {
    const item = voxelData.matte[i];
    if (isFloatingCube(item)) continue;

    const isUnitGridCell =
      item.sx === 1 &&
      item.sz === 1 &&
      Number.isInteger(item.x) &&
      Number.isInteger(item.z) &&
      item.x >= WORLD_MIN_X &&
      item.x <= WORLD_MAX_X &&
      item.z >= WORLD_MIN_Z &&
      item.z <= WORLD_MAX_Z;

    if (!isUnitGridCell) {
      nonGridMatteSpecs.push(item);
      continue;
    }

    const yBottom = item.y - item.sy / 2;
    const yTop = item.y + item.sy / 2;

    // Bridge abutments & Tier 1 dais perimeter sit ON TOP of the base terrain layer (never mountain caps with sy=0.45)
    const isBridgeAbutment =
      Math.abs(yBottom - 0.8) < 0.02 && Math.abs(item.sy - 1.45) < 0.02;
    const isTier1DaisBlock = Math.abs(yBottom - 2.0) < 0.02 && item.sy >= 0.85;
    if (isBridgeAbutment || isTier1DaisBlock) {
      nonGridMatteSpecs.push(item);
      continue;
    }

    const idx = (item.z - WORLD_MIN_Z) * WORLD_WIDTH + (item.x - WORLD_MIN_X);

    const isHalfStep = (val: number) => Math.abs(val * 2 - Math.round(val * 2)) < 0.04;

    if (Math.abs(item.sy - 0.45) < 0.02 && Math.abs(yTop - 2.0) < 0.02) {
      // Flat y = 2.0 plain tile -> baked into single DataTexture quad
      writePixel(flat2Rgba, idx, item.color);
      colTopY[idx] = 2.0;
      colCapBottomY[idx] = 1.55;
      colTopColor[idx] = item.color;
      hasTopQuad[idx] = 0;
    } else if (Math.abs(yTop - 0.72) < 0.02 && yBottom <= 0.01) {
      // Riverbed y = 0.72 tile -> baked into single DataTexture quad
      hasRiverBed = true;
      writePixel(bedRgba, idx, item.color);
      colTopY[idx] = 0.72;
      colBottomY[idx] = Math.min(colBottomY[idx], yBottom);
      colCapBottomY[idx] = 0;
      colTopColor[idx] = item.color;
      colSideColor[idx] = item.color;
      hasTopQuad[idx] = 0;
    } else if (Math.abs(yTop - 0.35) < 0.02 && Math.abs(yBottom) < 0.02) {
      // Systema pit floor
      colTopY[idx] = 0.35;
      colBottomY[idx] = 0;
      colCapBottomY[idx] = 0;
      colTopColor[idx] = item.color;
      colSideColor[idx] = item.color;
      hasTopQuad[idx] = 1;
    } else if (yBottom <= 0.01 && Math.abs(yTop - 1.65) < 0.02) {
      // Riverbank base column
      colBottomY[idx] = Math.min(colBottomY[idx], yBottom);
      colSideColor[idx] = item.color;
    } else if (Math.abs(yBottom - 1.65) < 0.02 && Math.abs(yTop - 1.97) < 0.02) {
      // Riverbank top cap
      colTopY[idx] = 1.97;
      colCapBottomY[idx] = 1.65;
      colTopColor[idx] = item.color;
      hasTopQuad[idx] = 1;
    } else if (
      yBottom <= 0.01 &&
      isHalfStep(yTop + 0.45) &&
      yTop >= 1.5
    ) {
      // Exposed cliff/mound earth pillar (supports 0.5-stepped & integer heights)
      colBottomY[idx] = Math.min(colBottomY[idx], yBottom);
      colSideColor[idx] = item.color;
    } else if (
      Math.abs(item.sy - 0.45) < 0.02 &&
      yTop >= 2.45 &&
      isHalfStep(yTop)
    ) {
      // Elevated mound/hill/mountain top cap (h >= 2.5 in 0.5 steps)
      const hSnapped = Math.round(yTop * 2) / 2;
      colTopY[idx] = hSnapped;
      colCapBottomY[idx] = hSnapped - 0.45;
      colTopColor[idx] = item.color;
      hasTopQuad[idx] = 1;
    } else {
      nonGridMatteSpecs.push(item);
    }
  }

  // 1. Baked Flat Ground & Optional Riverbed Quads (2-4 triangles total!)
  const flatGroundBuilt = createVoxelPlaneFromRgba(
    flat2Rgba,
    2.0,
    0.88,
    0.04,
    receiveShadow
  );
  disposables.push(...flatGroundBuilt.disposables);

  let riverBedMesh: THREE.Mesh;
  if (hasRiverBed) {
    const riverBedBuilt = createVoxelPlaneFromRgba(
      bedRgba,
      0.72,
      0.88,
      0.04,
      receiveShadow
    );
    disposables.push(...riverBedBuilt.disposables);
    riverBedMesh = riverBedBuilt.mesh;
  } else {
    riverBedMesh = new THREE.Mesh(SHARED_EMPTY_GEO, SHARED_EMPTY_MAT);
    riverBedMesh.visible = false;
  }

  // 2. Greedy-Merged + Face-Culled Static Terrain Geometry
  const terrainBuilder = new QuadGeometryBuilder();
  const visitedTop = new Uint8Array(CELL_COUNT);

  for (let iz = 0; iz < WORLD_DEPTH; iz++) {
    const rowOff = iz * WORLD_WIDTH;
    for (let ix = 0; ix < WORLD_WIDTH; ix++) {
      const idx = rowOff + ix;
      if (!hasTopQuad[idx] || visitedTop[idx]) continue;

      const y = colTopY[idx];
      const color = colTopColor[idx];
      if (color < 0) continue;

      let w = 1;
      while (ix + w < WORLD_WIDTH) {
        const nIdx = rowOff + ix + w;
        if (
          visitedTop[nIdx] ||
          !hasTopQuad[nIdx] ||
          colTopY[nIdx] !== y ||
          colTopColor[nIdx] !== color
        ) {
          break;
        }
        w++;
      }

      let d = 1;
      outer: while (iz + d < WORLD_DEPTH) {
        const nextRow = (iz + d) * WORLD_WIDTH;
        for (let kx = 0; kx < w; kx++) {
          const nIdx = nextRow + ix + kx;
          if (
            visitedTop[nIdx] ||
            !hasTopQuad[nIdx] ||
            colTopY[nIdx] !== y ||
            colTopColor[nIdx] !== color
          ) {
            break outer;
          }
        }
        d++;
      }

      for (let kz = 0; kz < d; kz++) {
        const markRow = (iz + kz) * WORLD_WIDTH;
        for (let kx = 0; kx < w; kx++) {
          visitedTop[markRow + ix + kx] = 1;
        }
      }

      const x0 = WORLD_MIN_X + ix - 0.5;
      const x1 = x0 + w;
      const z0 = WORLD_MIN_Z + iz - 0.5;
      const z1 = z0 + d;
      // +Y top face (CCW looking down from +Y: (x0,z0) -> (x0,z1) -> (x1,z1) -> (x1,z0))
      terrainBuilder.pushQuad(
        x0, y, z0,
        x0, y, z1,
        x1, y, z1,
        x1, y, z0,
        0, 1, 0,
        color
      );
    }
  }

  // Greedy-merge exposed vertical cliff faces along collinear runs sharing (yLo, yHi, col)
  const getOccTop = (ix: number, iz: number): number => {
    if (ix < 0 || ix >= WORLD_WIDTH || iz < 0 || iz >= WORLD_DEPTH) return -100;
    const h = colTopY[iz * WORLD_WIDTH + ix];
    return h > 0 ? h : -100;
  };

  const flushRunXWall = (
    px: number,
    dirX: -1 | 1,
    zStartIdx: number,
    zEndIdx: number,
    yLo: number,
    yHi: number,
    col: number
  ) => {
    if (col < 0) return;
    const zA = WORLD_MIN_Z + zStartIdx - 0.5;
    const zB = WORLD_MIN_Z + zEndIdx + 0.5;
    if (dirX === -1) {
      terrainBuilder.pushQuad(
        px, yLo, zA,
        px, yLo, zB,
        px, yHi, zB,
        px, yHi, zA,
        -1, 0, 0,
        col
      );
    } else {
      terrainBuilder.pushQuad(
        px, yLo, zB,
        px, yLo, zA,
        px, yHi, zA,
        px, yHi, zB,
        1, 0, 0,
        col
      );
    }
  };

  const flushRunZWall = (
    pz: number,
    dirZ: -1 | 1,
    xStartIdx: number,
    xEndIdx: number,
    yLo: number,
    yHi: number,
    col: number
  ) => {
    if (col < 0) return;
    const xA = WORLD_MIN_X + xStartIdx - 0.5;
    const xB = WORLD_MIN_X + xEndIdx + 0.5;
    if (dirZ === -1) {
      terrainBuilder.pushQuad(
        xB, yLo, pz,
        xA, yLo, pz,
        xA, yHi, pz,
        xB, yHi, pz,
        0, 0, -1,
        col
      );
    } else {
      terrainBuilder.pushQuad(
        xA, yLo, pz,
        xB, yLo, pz,
        xB, yHi, pz,
        xA, yHi, pz,
        0, 0, 1,
        col
      );
    }
  };

  // Sweep X-normal cliffs (-X, +X) along Z spans
  for (const dirX of [-1, 1] as const) {
    const faceOffset = dirX === -1 ? -0.5 : 0.5;
    for (let ix = 0; ix < WORLD_WIDTH; ix++) {
      const px = WORLD_MIN_X + ix + faceOffset;
      let loStart = -1;
      let loY0 = 0;
      let loY1 = 0;
      let loCol = -1;

      let hiStart = -1;
      let hiY0 = 0;
      let hiY1 = 0;
      let hiCol = -1;

      for (let iz = 0; iz < WORLD_DEPTH; iz++) {
        const idx = iz * WORLD_WIDTH + ix;
        const top = colTopY[idx];
        const nOccTop = getOccTop(ix + dirX, iz);
        let curLo0 = 0;
        let curLo1 = 0;
        let curLoCol = -1;
        let curHi0 = 0;
        let curHi1 = 0;
        let curHiCol = -1;

        if (top > 0 && top > nOccTop) {
          const wallBot = Math.max(colBottomY[idx], nOccTop);
          if (top > wallBot + 0.001) {
            const topCol = colTopColor[idx];
            const sideCol = colSideColor[idx] >= 0 ? colSideColor[idx] : topCol;
            const capBot = colCapBottomY[idx];
            if (wallBot < capBot) {
              const sHi = Math.min(capBot, top);
              if (sHi > wallBot + 0.001 && sideCol >= 0) {
                curLo0 = wallBot;
                curLo1 = sHi;
                curLoCol = sideCol;
              }
              if (top > capBot + 0.001 && topCol >= 0) {
                curHi0 = capBot;
                curHi1 = top;
                curHiCol = topCol;
              }
            } else if (topCol >= 0) {
              curHi0 = wallBot;
              curHi1 = top;
              curHiCol = topCol;
            }
          }
        }

        if (curLoCol !== loCol || curLo0 !== loY0 || curLo1 !== loY1) {
          if (loCol >= 0) flushRunXWall(px, dirX, loStart, iz - 1, loY0, loY1, loCol);
          loStart = iz;
          loY0 = curLo0;
          loY1 = curLo1;
          loCol = curLoCol;
        }
        if (curHiCol !== hiCol || curHi0 !== hiY0 || curHi1 !== hiY1) {
          if (hiCol >= 0) flushRunXWall(px, dirX, hiStart, iz - 1, hiY0, hiY1, hiCol);
          hiStart = iz;
          hiY0 = curHi0;
          hiY1 = curHi1;
          hiCol = curHiCol;
        }
      }

      if (loCol >= 0) flushRunXWall(px, dirX, loStart, WORLD_DEPTH - 1, loY0, loY1, loCol);
      if (hiCol >= 0) flushRunXWall(px, dirX, hiStart, WORLD_DEPTH - 1, hiY0, hiY1, hiCol);
    }
  }

  // Sweep Z-normal cliffs (-Z, +Z) along X spans
  for (const dirZ of [-1, 1] as const) {
    const faceOffset = dirZ === -1 ? -0.5 : 0.5;
    for (let iz = 0; iz < WORLD_DEPTH; iz++) {
      const pz = WORLD_MIN_Z + iz + faceOffset;
      const rowOff = iz * WORLD_WIDTH;
      let loStart = -1;
      let loY0 = 0;
      let loY1 = 0;
      let loCol = -1;

      let hiStart = -1;
      let hiY0 = 0;
      let hiY1 = 0;
      let hiCol = -1;

      for (let ix = 0; ix < WORLD_WIDTH; ix++) {
        const idx = rowOff + ix;
        const top = colTopY[idx];
        const nOccTop = getOccTop(ix, iz + dirZ);
        let curLo0 = 0;
        let curLo1 = 0;
        let curLoCol = -1;
        let curHi0 = 0;
        let curHi1 = 0;
        let curHiCol = -1;

        if (top > 0 && top > nOccTop) {
          const wallBot = Math.max(colBottomY[idx], nOccTop);
          if (top > wallBot + 0.001) {
            const topCol = colTopColor[idx];
            const sideCol = colSideColor[idx] >= 0 ? colSideColor[idx] : topCol;
            const capBot = colCapBottomY[idx];
            if (wallBot < capBot) {
              const sHi = Math.min(capBot, top);
              if (sHi > wallBot + 0.001 && sideCol >= 0) {
                curLo0 = wallBot;
                curLo1 = sHi;
                curLoCol = sideCol;
              }
              if (top > capBot + 0.001 && topCol >= 0) {
                curHi0 = capBot;
                curHi1 = top;
                curHiCol = topCol;
              }
            } else if (topCol >= 0) {
              curHi0 = wallBot;
              curHi1 = top;
              curHiCol = topCol;
            }
          }
        }

        if (curLoCol !== loCol || curLo0 !== loY0 || curLo1 !== loY1) {
          if (loCol >= 0) flushRunZWall(pz, dirZ, loStart, ix - 1, loY0, loY1, loCol);
          loStart = ix;
          loY0 = curLo0;
          loY1 = curLo1;
          loCol = curLoCol;
        }
        if (curHiCol !== hiCol || curHi0 !== hiY0 || curHi1 !== hiY1) {
          if (hiCol >= 0) flushRunZWall(pz, dirZ, hiStart, ix - 1, hiY0, hiY1, hiCol);
          hiStart = ix;
          hiY0 = curHi0;
          hiY1 = curHi1;
          hiCol = curHiCol;
        }
      }

      if (loCol >= 0) flushRunZWall(pz, dirZ, loStart, WORLD_WIDTH - 1, loY0, loY1, loCol);
      if (hiCol >= 0) flushRunZWall(pz, dirZ, hiStart, WORLD_WIDTH - 1, hiY0, hiY1, hiCol);
    }
  }

  const terrainGeo = terrainBuilder.build();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  disposables.push(terrainGeo, terrainMat);

  const terrainMatteMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMatteMesh.castShadow = castShadow;
  terrainMatteMesh.receiveShadow = receiveShadow;

  // 3. Static Non-Grid Matte Structures (bridges, dais, ruins, spires, trees trunks, boulders) -> 1 culled draw call
  const nonGridGeo = mergeBoxSpecsToGeometry(nonGridMatteSpecs, true);
  const nonGridMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  disposables.push(nonGridGeo, nonGridMat);

  const nonGridMatteMesh = new THREE.Mesh(nonGridGeo, nonGridMat);
  nonGridMatteMesh.castShadow = castShadow;
  nonGridMatteMesh.receiveShadow = receiveShadow;

  // 4. Static Accent Trim -> 1 culled draw call
  const accentSpecs: ColoredBoxSpec[] = [];
  for (let i = 0; i < voxelData.accent.length; i++) {
    const item = voxelData.accent[i];
    if (!isFloatingCube(item)) accentSpecs.push(item);
  }
  const accentGeo = mergeBoxSpecsToGeometry(accentSpecs, true);
  const accentMeshMat = (accentMat as THREE.MeshStandardMaterial).clone();
  accentMeshMat.vertexColors = true;
  disposables.push(accentGeo, accentMeshMat);

  const accentMesh = new THREE.Mesh(accentGeo, accentMeshMat);
  accentMesh.castShadow = castShadow;
  accentMesh.receiveShadow = receiveShadow;

  // 5. River Water Surface -> top-face quads + waterfall crest front faces only (skip allocation when empty)
  let waterMesh: THREE.Mesh;
  if (voxelData.water.length === 0) {
    waterMesh = new THREE.Mesh(SHARED_EMPTY_GEO, SHARED_EMPTY_MAT);
    waterMesh.visible = false;
  } else {
    const waterBuilder = new QuadGeometryBuilder();
    for (let i = 0; i < voxelData.water.length; i++) {
      const w = voxelData.water[i];
      const yTop = w.y + w.sy / 2;
      const yBot = w.y - w.sy / 2;
      const x0 = w.x - w.sx / 2;
      const x1 = w.x + w.sx / 2;
      const z0 = w.z - w.sz / 2;
      const z1 = w.z + w.sz / 2;

      waterBuilder.pushQuad(
        x0, yTop, z0,
        x0, yTop, z1,
        x1, yTop, z1,
        x1, yTop, z0,
        0, 1, 0,
        w.color
      );

      if (w.z <= -(RIVER_FALL_EDGE_Z - 2)) {
        waterBuilder.pushQuad(
          x1, yBot, z0,
          x0, yBot, z0,
          x0, yTop, z0,
          x1, yTop, z0,
          0, 0, -1,
          w.color
        );
      } else if (w.z >= RIVER_FALL_EDGE_Z - 2) {
        waterBuilder.pushQuad(
          x0, yBot, z1,
          x1, yBot, z1,
          x1, yTop, z1,
          x0, yTop, z1,
          0, 0, 1,
          w.color
        );
      }
    }
    const waterGeo = waterBuilder.build();
    const waterMeshMat = waterMat.clone() as THREE.MeshStandardMaterial;
    waterMeshMat.vertexColors = true;
    if (waterMat.onBeforeCompile) {
      waterMeshMat.onBeforeCompile = waterMat.onBeforeCompile;
    }
    disposables.push(waterGeo, waterMeshMat);

    waterMesh = new THREE.Mesh(waterGeo, waterMeshMat);
    waterMesh.castShadow = false;
    waterMesh.receiveShadow = receiveShadow;
  }

  return {
    flatGroundMesh: flatGroundBuilt.mesh,
    riverBedMesh,
    terrainMatteMesh,
    nonGridMatteMesh,
    accentMesh,
    waterMesh,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
