import * as THREE from 'three';
import { mergeBoxSpecsToGeometry, type ColoredBoxSpec } from './voxelMeshOptimizer';
import { buildSanctuaryTableAndHall } from './sanctuaryTableAndHall';
import {
  ISLAND_BASE_RADIUS,
  ISLAND_EAST_CENTER_X,
  ISLAND_WEST_CENTER_X,
} from './voxelWorld';

export const OUTER_CLOUD_SQUARE_HALF = 200;
export const TABLETOP_BOUNDARY_HALF_X = 148;
export const TABLETOP_BOUNDARY_HALF_Z = 148;
export const BOARD_OUTER_HALF_X = 114;
export const BOARD_OUTER_HALF_Z = 114;
export const BOARD_INNER_HALF_X = 104;
export const BOARD_INNER_HALF_Z = 104;
export const PROJECTOR_FLOOR_Y = -17.2;
// Real-world proportions: board = 228x228 (0.5m sq), table = 684x684 (1.5m sq) centered on player side
export const TABLE_SIZE = 684;
export const TABLE_HALF = TABLE_SIZE / 2;
export const TABLE_CENTER_Z = -86;

export interface IslandMonumentsHandle {
  tableGroup: THREE.Group;
  boardGroup: THREE.Group;
  setPrepSingleIslandMode: (prepOnly: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createWalnutTableTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e311d';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.042) * 7 + Math.cos(y * 0.115) * 3.5;
    const tone = 56 + Math.floor((Math.sin(y * 0.085) + 1) * 16);
    ctx.fillStyle = `rgba(${tone + 26}, ${Math.floor(tone * 0.68)}, ${Math.floor(tone * 0.38)}, 0.42)`;
    ctx.fillRect(0, y + (wave % 2), 512, 2);
  }

  // Subtle walnut/oak wood knots and plank bevel seams
  for (let k = 0; k < 6; k++) {
    const kx = ((k * 173 + 64) % 440) + 36;
    const ky = ((k * 137 + 42) % 440) + 36;
    const grad = ctx.createRadialGradient(kx, ky, 2, kx, ky, 22);
    grad.addColorStop(0, 'rgba(34, 18, 9, 0.48)');
    grad.addColorStop(0.6, 'rgba(72, 42, 22, 0.25)');
    grad.addColorStop(1, 'rgba(78, 49, 29, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 28, 10, (k % 3 - 1) * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let py = 64; py < 512; py += 64) {
    ctx.strokeStyle = 'rgba(28, 15, 7, 0.56)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(512, py);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(138, 92, 56, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, py + 2);
    ctx.lineTo(512, py + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export type SeaIslandArchetype =
  | 'crescent_atoll'
  | 'twin_islet'
  | 'rocky_crag'
  | 'curved_sandbar'
  | 'clover_reef'
  | 'teardrop_lagoon';

export type BigSeaIslandArchetype = never;

export const BIG_SEA_ISLAND_SPECS: ReadonlyArray<
  readonly [number, number, number, string, number, number, number]
> = [];

export const SEA_ISLAND_SPECS: ReadonlyArray<
  readonly [x: number, z: number, scale: number, archetype: SeaIslandArchetype, yaw: number]
> = [
  // North sea channel small islets (varied organic non-square shapes)
  [-36, -68, 1.12, 'crescent_atoll', 0.4],
  [36, -66, 1.08, 'clover_reef', 1.1],
  [-4, -64, 1.05, 'teardrop_lagoon', 0.55],
  [-22, -88, 0.96, 'curved_sandbar', 0.25],
  [20, -88, 1.0, 'rocky_crag', -0.45],
  [-68, -68, 1.06, 'twin_islet', 0.65],
  [68, -68, 1.04, 'crescent_atoll', -0.95],
  [-86, -42, 0.98, 'teardrop_lagoon', 0.5],
  [86, -42, 0.95, 'curved_sandbar', 0.9],
  // South sea channel small islets
  [-34, 68, 1.14, 'twin_islet', -0.35],
  [38, 66, 1.08, 'crescent_atoll', 0.3],
  [4, 64, 1.06, 'clover_reef', -0.65],
  [-20, 88, 0.98, 'rocky_crag', 0.8],
  [24, 88, 0.94, 'curved_sandbar', -1.1],
  [-68, 68, 1.05, 'rocky_crag', -2.3],
  [68, 68, 1.06, 'teardrop_lagoon', 2.45],
  [-86, 42, 0.98, 'clover_reef', -0.5],
  [86, 42, 1.04, 'twin_islet', -0.8],
  // Central strait islets weaving past the sky bridge chasm
  [0, -44, 0.94, 'curved_sandbar', 0.35],
  [0, 44, 0.94, 'curved_sandbar', -0.45],
  [-8, -15, 0.88, 'rocky_crag', 0.7],
  [8, 15, 0.9, 'crescent_atoll', -0.6],
];

function createInnerSkyBoardTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Sunlit open tropical sea far beneath the floating battle islands
  const seaGrad = ctx.createRadialGradient(440, 410, 60, 512, 512, 760);
  seaGrad.addColorStop(0, '#2c93d6');
  seaGrad.addColorStop(0.32, '#217bc0');
  seaGrad.addColorStop(0.68, '#1760a4');
  seaGrad.addColorStop(1, '#10447c');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle sunlit water caustic bands & horizontal ocean current shimmer
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const cx = 80 + ((i * 197) % 864);
    const cy = 70 + ((i * 149) % 884);
    const rx = 56 + (i % 5) * 28;
    const ry = 18 + (i % 3) * 10;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(110, 212, 248, 0.14)' : 'rgba(12, 54, 104, 0.16)');
    g.addColorStop(1, 'rgba(32, 128, 198, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Horizontal ocean wave glints catching high-altitude sunlight
  ctx.save();
  ctx.lineCap = 'round';
  for (let w = 0; w < 140; w++) {
    const wx = ((w * 173 + 29) % 920) + 52;
    const wy = ((w * 241 + 47) % 940) + 42;
    const len = 14 + (w % 5) * 9;
    ctx.strokeStyle =
      w % 4 === 0 ? 'rgba(224, 250, 255, 0.28)' : 'rgba(148, 224, 252, 0.18)';
    ctx.lineWidth = w % 5 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(wx - len, wy);
    ctx.quadraticCurveTo(wx, wy + (w % 2 === 0 ? 1.5 : -1.5), wx + len, wy);
    ctx.stroke();
  }
  ctx.restore();

  const toU = (wx: number) => ((wx + BOARD_INNER_HALF_X) / (BOARD_INNER_HALF_X * 2)) * 1024;
  const toV = (wz: number) => ((wz + BOARD_INNER_HALF_Z) / (BOARD_INNER_HALF_Z * 2)) * 1024;

  const westCenterX = ISLAND_WEST_CENTER_X;
  const eastCenterX = ISLAND_EAST_CENTER_X;
  const radiusPx = (ISLAND_BASE_RADIUS / (BOARD_INNER_HALF_X * 2)) * 1024;

  // Deep ocean shadow pools + faint magic halos cast onto the sea far below the West & East floating islands
  ctx.save();
  for (const [cxWorld, ringCol, glowCol] of [
    [westCenterX, 'rgba(255, 224, 132, 0.36)', 'rgba(10, 34, 68, 0.34)'],
    [eastCenterX, 'rgba(216, 132, 255, 0.32)', 'rgba(10, 30, 64, 0.34)'],
  ] as const) {
    const ux = toU(cxWorld);
    const vy = toV(0);
    const shadow = ctx.createRadialGradient(ux, vy, radiusPx * 0.15, ux, vy, radiusPx * 1.15);
    shadow.addColorStop(0, glowCol);
    shadow.addColorStop(0.72, 'rgba(12, 42, 82, 0.18)');
    shadow.addColorStop(1, 'rgba(12, 42, 82, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(ux, vy, radiusPx * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ux, vy, radiusPx * 0.98, 0, Math.PI * 2);
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.restore();

  // Soft shallow-water turquoise tint beneath the small voxel islets (no ring outlines)
  ctx.save();
  for (let i = 0; i < SEA_ISLAND_SPECS.length; i++) {
    const [ix, iz, sc, archetype, yaw] = SEA_ISLAND_SPECS[i];
    const ux = toU(ix);
    const vz = toV(iz);
    const rx =
      (archetype === 'curved_sandbar'
        ? 36
        : archetype === 'twin_islet' || archetype === 'teardrop_lagoon'
          ? 33
          : 29) * sc;
    const rz =
      (archetype === 'curved_sandbar'
        ? 18
        : archetype === 'twin_islet'
          ? 22
          : archetype === 'teardrop_lagoon'
            ? 23
            : 25) * sc;
    const outerR = Math.max(rx, rz) * 1.25;

    ctx.save();
    ctx.translate(ux, vz);
    ctx.rotate(-yaw);

    const lagoon = ctx.createRadialGradient(0, 0, outerR * 0.1, 0, 0, outerR);
    lagoon.addColorStop(0, 'rgba(112, 232, 224, 0.52)');
    lagoon.addColorStop(0.5, 'rgba(54, 186, 210, 0.28)');
    lagoon.addColorStop(1, 'rgba(24, 108, 178, 0)');
    ctx.fillStyle = lagoon;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.25, rz * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Recessed sea-well edge vignette so the inner rim feels deeply inset beneath the carved frame
  const wallShadow = 36;
  const topEdge = ctx.createLinearGradient(0, 0, 0, wallShadow);
  topEdge.addColorStop(0, 'rgba(8, 22, 46, 0.42)');
  topEdge.addColorStop(1, 'rgba(8, 22, 46, 0)');
  ctx.fillStyle = topEdge;
  ctx.fillRect(0, 0, 1024, wallShadow);

  const botEdge = ctx.createLinearGradient(0, 1024 - wallShadow, 0, 1024);
  botEdge.addColorStop(0, 'rgba(8, 22, 46, 0)');
  botEdge.addColorStop(1, 'rgba(8, 22, 46, 0.42)');
  ctx.fillStyle = botEdge;
  ctx.fillRect(0, 1024 - wallShadow, 1024, wallShadow);

  const leftEdge = ctx.createLinearGradient(0, 0, wallShadow, 0);
  leftEdge.addColorStop(0, 'rgba(8, 22, 46, 0.42)');
  leftEdge.addColorStop(1, 'rgba(8, 22, 46, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, wallShadow, 1024);

  const rightEdge = ctx.createLinearGradient(1024 - wallShadow, 0, 1024, 0);
  rightEdge.addColorStop(0, 'rgba(8, 22, 46, 0)');
  rightEdge.addColorStop(1, 'rgba(8, 22, 46, 0.42)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(1024 - wallShadow, 0, wallShadow, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createMagicCircleTexture(
  maxAnisotropy: number,
  primaryStroke: string,
  accentStroke: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Outer celestial rune ring
  ctx.strokeStyle = primaryStroke;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 204, 0, Math.PI * 2);
  ctx.stroke();

  // Inscribed 8-pointed arcane star
  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 2.4;
  for (let rot = 0; rot < 2; rot++) {
    const offset = rot * (Math.PI / 4);
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = offset + (i / 4) * Math.PI * 2;
      const px = cx + Math.cos(a) * 202;
      const py = cy + Math.sin(a) * 202;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Runic glyphs & star beads around the outer ring band
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 196 : 208;
    const r1 = 226;
    ctx.strokeStyle = i % 3 === 0 ? primaryStroke : accentStroke;
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (i % 3 === 0) {
      const mx = cx + Math.cos(a + Math.PI / 24) * 216;
      const my = cy + Math.sin(a + Math.PI / 24) * 216;
      ctx.fillStyle = primaryStroke;
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Inner spell mandala rings
  ctx.strokeStyle = primaryStroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createFloatingIslandMonuments(
  castShadow: boolean,
  receiveShadow: boolean,
  maxAnisotropy = 4
): IslandMonumentsHandle {
  const tableGroup = new THREE.Group();
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const prepHiddenObjects: THREE.Object3D[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const westCenterX = ISLAND_WEST_CENTER_X; // -48
  const eastCenterX = ISLAND_EAST_CENTER_X; // +48

  // =========================================================================
  // 1. CARVED FILIPINO HARDWOOD VOXEL TABLE + LANTERN-LIT SANCTUARY HALL
  // =========================================================================
  const tableTex = createWalnutTableTexture(maxAnisotropy);
  if (tableTex) track(tableTex);
  const sanctuaryHall = buildSanctuaryTableAndHall(tableGroup, {
    tableSize: TABLE_SIZE,
    tableCenterZ: TABLE_CENTER_Z,
    tableSurfaceTex: tableTex,
    castShadow,
    receiveShadow,
    maxAnisotropy,
    track,
  });

  // Stationary stepped walnut & brass circular turntable plinth beneath the rotating board
  const rotatorPlinthGeo = track(new THREE.CylinderGeometry(133, 137.5, 0.95, 64));
  const rotatorPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x28160d,
      roughness: 0.68,
      metalness: 0.14,
    })
  );
  const rotatorPlinthMesh = new THREE.Mesh(rotatorPlinthGeo, rotatorPlinthMat);
  rotatorPlinthMesh.position.set(0, PROJECTOR_FLOOR_Y - 3.02, 0);
  rotatorPlinthMesh.castShadow = castShadow;
  rotatorPlinthMesh.receiveShadow = receiveShadow;
  tableGroup.add(rotatorPlinthMesh);

  const rotatorTrackGeo = track(new THREE.CylinderGeometry(128.5, 130.5, 0.42, 64));
  const rotatorBrassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb88936,
      roughness: 0.36,
      metalness: 0.68,
    })
  );
  const rotatorTrackMesh = new THREE.Mesh(rotatorTrackGeo, rotatorBrassMat);
  rotatorTrackMesh.position.set(0, PROJECTOR_FLOOR_Y - 2.34, 0);
  rotatorTrackMesh.receiveShadow = receiveShadow;
  tableGroup.add(rotatorTrackMesh);

  // 40 brass gear teeth & 4 stationary cardinal pointer brackets around the circular rotator rim
  const rotatorGearSpecs: ColoredBoxSpec[] = [];
  const gearToothCount = 40;
  for (let i = 0; i < gearToothCount; i++) {
    const a = (i / gearToothCount) * Math.PI * 2;
    const tx = Math.cos(a) * 131.6;
    const tz = Math.sin(a) * 131.6;
    rotatorGearSpecs.push({
      x: tx,
      y: PROJECTOR_FLOOR_Y - 2.34,
      z: tz,
      sx: i % 5 === 0 ? 3.2 : 2.4,
      sy: 0.46,
      sz: i % 5 === 0 ? 3.2 : 2.4,
      color: i % 10 === 0 ? 0xf2cd74 : 0x9b7029,
    });
  }
  for (const [bx, bz, sx, sz] of [
    [0, -135.8, 10.5, 4.4],
    [0, 135.8, 10.5, 4.4],
    [-135.8, 0, 4.4, 10.5],
    [135.8, 0, 4.4, 10.5],
  ] as const) {
    rotatorGearSpecs.push(
      { x: bx, y: PROJECTOR_FLOOR_Y - 2.95, z: bz, sx: sx + 1.8, sy: 0.9, sz: sz + 1.8, color: 0x3b2316 },
      { x: bx, y: PROJECTOR_FLOOR_Y - 2.28, z: bz, sx, sy: 0.5, sz, color: 0xe2b758 }
    );
  }
  const rotatorGearGeo = track(mergeBoxSpecsToGeometry(rotatorGearSpecs, false));
  const rotatorGearMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.56,
    })
  );
  const rotatorGearMesh = new THREE.Mesh(rotatorGearGeo, rotatorGearMat);
  rotatorGearMesh.castShadow = castShadow;
  rotatorGearMesh.receiveShadow = receiveShadow;
  tableGroup.add(rotatorGearMesh);

  // Upper rotating bearing drum attached beneath the square board (spins smoothly with boardGroup)
  const bearingDrumGeo = track(new THREE.CylinderGeometry(121.5, 123.8, 0.46, 64));
  const bearingDrumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2316,
      roughness: 0.58,
      metalness: 0.22,
    })
  );
  const bearingDrumMesh = new THREE.Mesh(bearingDrumGeo, bearingDrumMat);
  bearingDrumMesh.position.set(0, PROJECTOR_FLOOR_Y - 1.9, 0);
  bearingDrumMesh.castShadow = castShadow;
  bearingDrumMesh.receiveShadow = receiveShadow;
  group.add(bearingDrumMesh);

  const bearingLugSpecs: ColoredBoxSpec[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    bearingLugSpecs.push({
      x: Math.cos(a) * 123.0,
      y: PROJECTOR_FLOOR_Y - 1.88,
      z: Math.sin(a) * 123.0,
      sx: 2.6,
      sy: 0.48,
      sz: 2.6,
      color: i % 4 === 0 ? 0xf5d47b : 0xc2933f,
    });
  }
  const bearingLugGeo = track(mergeBoxSpecsToGeometry(bearingLugSpecs, false));
  const bearingLugMesh = new THREE.Mesh(bearingLugGeo, rotatorGearMat);
  group.add(bearingLugMesh);

  // =========================================================================
  // 2. OPEN SKY INSIDE THE SQUARE BOARD WELL (beneath the floating islands)
  // =========================================================================
  const skyBedTex = createInnerSkyBoardTexture(maxAnisotropy);
  if (skyBedTex) track(skyBedTex);
  const skyBedMat = track(
    new THREE.MeshBasicMaterial(
      skyBedTex ? { map: skyBedTex } : { color: 0x1b68a8 }
    )
  );
  const skyBedGeo = track(new THREE.PlaneGeometry(BOARD_INNER_HALF_X * 2, BOARD_INNER_HALF_Z * 2));
  skyBedGeo.rotateX(-Math.PI / 2);
  const skyBedMesh = new THREE.Mesh(skyBedGeo, skyBedMat);
  skyBedMesh.position.set(0, PROJECTOR_FLOOR_Y + 0.04, 0);
  group.add(skyBedMesh);

  // Varied 3D cloud archetypes, flapping voxel birds, wind wisps & tiny floating sky pebbles inside the sky well
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      emissive: new THREE.Color(0x88c8f2),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );

  type CloudArchetype = 'cumulus_tower' | 'wispy_cirrus' | 'cotton_cluster' | 'low_mist' | 'horizon_bank';
  interface InnerSkyCloud {
    baseX: number;
    baseY: number;
    baseZ: number;
    baseScale: number;
    driftSpeed: number;
    group: THREE.Group;
  }
  const CLOUD_WRAP_HALF = 86;
  const CLOUD_WRAP_SPAN = CLOUD_WRAP_HALF * 2;
  const innerClouds: InnerSkyCloud[] = [];
  const innerCloudSeeds: Array<[number, number, number, number, number, CloudArchetype]> = [
    // Low layer clouds drifting steadily horizontally above the sea & small islands
    [-70, -13.0, -76, 1.25, 2.2, 'horizon_bank'],
    [-12, -13.2, -80, 1.2, 2.0, 'cotton_cluster'],
    [46, -12.9, -66, 1.15, 2.35, 'cumulus_tower'],
    [-58, -12.8, -50, 1.1, 2.15, 'low_mist'],
    [22, -13.1, -46, 1.15, 2.1, 'cotton_cluster'],
    [74, -12.9, -56, 1.18, 2.25, 'horizon_bank'],
    [-72, -13.0, 54, 1.22, 2.2, 'cumulus_tower'],
    [-18, -13.1, 78, 1.25, 2.05, 'horizon_bank'],
    [38, -12.8, 66, 1.18, 2.3, 'cotton_cluster'],
    [-46, -12.9, 62, 1.1, 2.15, 'low_mist'],
    [68, -13.0, 48, 1.15, 2.25, 'cotton_cluster'],
    // Mid-altitude clouds gliding smoothly across the central strait & flanks
    [-64, -11.4, -22, 1.05, 2.85, 'wispy_cirrus'],
    [10, -11.6, -26, 1.0, 2.95, 'cotton_cluster'],
    [62, -11.3, 22, 1.08, 2.8, 'wispy_cirrus'],
    [-28, -11.7, 26, 1.0, 2.75, 'low_mist'],
    [0, -11.9, 0, 0.98, 2.6, 'cotton_cluster'],
    // High sunlit cirrus wisps moving slightly faster horizontally for atmospheric depth
    [-48, -9.6, -70, 1.05, 3.6, 'wispy_cirrus'],
    [34, -9.4, -34, 0.96, 3.8, 'wispy_cirrus'],
    [-36, -9.5, 34, 0.96, 3.7, 'wispy_cirrus'],
    [52, -9.3, 72, 1.05, 3.55, 'wispy_cirrus'],
  ];

  const buildCloudSpecs = (archetype: CloudArchetype, seedIdx: number): ColoredBoxSpec[] => {
    const white = 0xffffff;
    const warm = seedIdx % 2 === 0 ? 0xfff8e6 : 0xf2f9ff;
    const blush = seedIdx % 3 === 0 ? 0xffeef0 : 0xedf6ff;
    const shade = 0xc9e2f8;
    const deepShade = 0xb4d3f2;

    switch (archetype) {
      case 'cumulus_tower':
        return [
          { x: 0, y: 0, z: 0, sx: 11.2, sy: 2.1, sz: 7.4, color: white },
          { x: -4.4, y: 0.7, z: 0.9, sx: 6.4, sy: 1.8, sz: 5.2, color: warm },
          { x: 4.3, y: 0.6, z: -0.8, sx: 6.8, sy: 1.7, sz: 5.4, color: white },
          { x: -0.5, y: 1.9, z: 0.2, sx: 6.2, sy: 1.9, sz: 4.6, color: warm },
          { x: 0.8, y: 3.1, z: -0.2, sx: 3.8, sy: 1.4, sz: 3.0, color: white },
          { x: 0, y: -1.1, z: 0, sx: 9.8, sy: 0.95, sz: 6.2, color: deepShade },
        ];
      case 'wispy_cirrus':
        return [
          { x: 0, y: 0, z: 0, sx: 14.5, sy: 0.75, sz: 2.6, color: warm },
          { x: -5.8, y: 0.35, z: 1.0, sx: 7.4, sy: 0.55, sz: 1.7, color: white },
          { x: 6.2, y: -0.25, z: -0.9, sx: 8.2, sy: 0.55, sz: 1.8, color: blush },
          { x: 1.8, y: 0.55, z: 0.4, sx: 5.5, sy: 0.45, sz: 1.4, color: white },
        ];
      case 'cotton_cluster':
        return [
          { x: 0, y: 0, z: 0, sx: 8.6, sy: 1.8, sz: 6.2, color: white },
          { x: -4.1, y: 0.3, z: -1.6, sx: 5.2, sy: 1.5, sz: 4.0, color: blush },
          { x: 3.9, y: 0.4, z: 1.7, sx: 5.4, sy: 1.5, sz: 4.2, color: warm },
          { x: -1.2, y: 1.4, z: 0.5, sx: 4.8, sy: 1.4, sz: 3.6, color: white },
          { x: 2.4, y: 1.2, z: -1.0, sx: 4.0, sy: 1.2, sz: 3.0, color: warm },
          { x: 0, y: -0.85, z: 0, sx: 7.8, sy: 0.8, sz: 5.2, color: shade },
        ];
      case 'low_mist':
        return [
          { x: 0, y: 0, z: 0, sx: 9.8, sy: 1.0, sz: 5.8, color: warm },
          { x: -3.2, y: 0.45, z: 0.7, sx: 5.4, sy: 0.8, sz: 4.0, color: white },
          { x: 3.4, y: 0.35, z: -0.6, sx: 5.6, sy: 0.75, sz: 3.8, color: shade },
        ];
      case 'horizon_bank':
        return [
          { x: 0, y: 0, z: 0, sx: 14.8, sy: 1.6, sz: 6.2, color: white },
          { x: -5.4, y: 0.9, z: 0.5, sx: 7.4, sy: 1.4, sz: 4.6, color: warm },
          { x: 5.2, y: 0.8, z: -0.4, sx: 7.8, sy: 1.3, sz: 4.4, color: blush },
          { x: -0.4, y: 1.6, z: 0.1, sx: 6.6, sy: 1.2, sz: 3.8, color: white },
          { x: 0, y: -0.85, z: 0, sx: 13.4, sy: 0.8, sz: 5.4, color: deepShade },
        ];
    }
  };

  for (let i = 0; i < innerCloudSeeds.length; i++) {
    const [cx, cy, cz, sc, driftSpeed, archetype] = innerCloudSeeds[i];
    const cSpecs = buildCloudSpecs(archetype, i);
    const cGeo = track(mergeBoxSpecsToGeometry(cSpecs, false));
    const cMesh = new THREE.Mesh(cGeo, cloudMat);
    const cGroup = new THREE.Group();
    cGroup.add(cMesh);
    cGroup.position.set(cx, cy, cz);
    cGroup.scale.setScalar(sc);
    group.add(cGroup);
    innerClouds.push({
      baseX: cx,
      baseY: cy,
      baseZ: cz,
      baseScale: sc,
      driftSpeed,
      group: cGroup,
    });
  }

  // Animated flying voxel birds soaring in V-formations & figure-8 loops across the open sky well
  const birdBodyGeo = track(
    mergeBoxSpecsToGeometry(
      [
        { x: 0, y: 0, z: 0, sx: 1.05, sy: 0.32, sz: 0.36, color: 0xffffff }, // body
        { x: 0.56, y: 0.08, z: 0, sx: 0.36, sy: 0.26, sz: 0.26, color: 0xffffff }, // head
        { x: 0.82, y: 0.04, z: 0, sx: 0.24, sy: 0.1, sz: 0.12, color: 0xf4b247 }, // golden beak
        { x: -0.64, y: 0.06, z: 0, sx: 0.42, sy: 0.1, sz: 0.46, color: 0xdbe6f2 }, // tail fan
      ],
      false
    )
  );
  const birdLeftWingGeo = track(
    mergeBoxSpecsToGeometry(
      [
        { x: 0.05, y: 0, z: 0.5, sx: 0.48, sy: 0.1, sz: 0.96, color: 0xffffff },
        { x: -0.1, y: 0.02, z: 1.18, sx: 0.32, sy: 0.08, sz: 0.54, color: 0xd0e2f5 },
      ],
      false
    )
  );
  const birdRightWingGeo = track(
    mergeBoxSpecsToGeometry(
      [
        { x: 0.05, y: 0, z: -0.5, sx: 0.48, sy: 0.1, sz: 0.96, color: 0xffffff },
        { x: -0.1, y: 0.02, z: -1.18, sx: 0.32, sy: 0.08, sz: 0.54, color: 0xd0e2f5 },
      ],
      false
    )
  );
  const birdMaterials = [
    track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: 0xfffaf0,
        roughness: 0.65,
        metalness: 0.05,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: 0xdcf0ff,
        roughness: 0.62,
        metalness: 0.08,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: 0xffe8ba,
        roughness: 0.58,
        metalness: 0.1,
      })
    ),
  ];

  interface SkyBird {
    root: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    figureEight: boolean;
    flapRate: number;
    bobAmp: number;
  }
  const skyBirds: SkyBird[] = [];
  const birdSeeds: Array<[number, number, number, number, number, number, number, boolean, number, number]> = [
    // North open sky soaring V-flock
    [0, -7.8, -66, 28, 12, 0.36, 0.0, true, 9.2, 1.05],
    [0, -8.1, -66, 28, 12, 0.36, -0.22, true, 9.6, 0.92],
    [0, -8.2, -66, 28, 12, 0.36, -0.44, true, 8.9, 0.88],
    // South open sky soaring V-flock
    [0, -7.4, 66, 30, 13, -0.34, 1.2, true, 9.0, 1.08],
    [0, -7.7, 66, 30, 13, -0.34, 0.98, true, 9.5, 0.94],
    [0, -7.8, 66, 30, 13, -0.34, 0.76, true, 8.8, 0.88],
    // Central sky chasm gliding birds weaving north-south between the islands
    [0, -6.5, 0, 8.5, 42, 0.28, 0.4, false, 8.6, 1.12],
    [0, -7.0, 0, 8.5, 42, 0.28, 0.18, false, 9.1, 0.95],
    [0, -9.2, 0, 9.5, 46, -0.25, 3.3, false, 8.4, 1.0],
    [0, -9.6, 0, 9.5, 46, -0.25, 3.08, false, 9.3, 0.9],
    // Low circling gulls skimming smoothly above the clouds
    [-56, -13.4, -64, 16, 10, 0.42, 0.8, false, 9.8, 0.86],
    [56, -13.4, -64, 16, 10, -0.4, 2.1, false, 9.4, 0.86],
    [-56, -13.4, 64, 16, 10, -0.42, 4.0, false, 9.6, 0.86],
    [56, -13.4, 64, 16, 10, 0.4, 5.2, false, 9.2, 0.86],
  ];

  for (let i = 0; i < birdSeeds.length; i++) {
    const [cx, cy, cz, rx, rz, speed, phase, figureEight, flapRate, scale] = birdSeeds[i];
    const bMat = birdMaterials[i % birdMaterials.length];
    const root = new THREE.Group();
    const bodyMesh = new THREE.Mesh(birdBodyGeo, bMat);
    root.add(bodyMesh);

    const leftWing = new THREE.Group();
    leftWing.position.set(0, 0.08, 0.16);
    leftWing.add(new THREE.Mesh(birdLeftWingGeo, bMat));
    root.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.position.set(0, 0.08, -0.16);
    rightWing.add(new THREE.Mesh(birdRightWingGeo, bMat));
    root.add(rightWing);

    root.scale.setScalar(scale);
    root.position.set(cx, cy, cz);
    group.add(root);

    skyBirds.push({
      root,
      leftWing,
      rightWing,
      cx,
      cy,
      cz,
      rx,
      rz,
      speed,
      phase,
      figureEight,
      flapRate,
      bobAmp: 0.42,
    });
  }

  // Small voxel archipelago islets resting cleanly on the sunlit ocean floor (no rings, no clamped/overlapping boxes)
  const seaIslandSpecsAll: ColoredBoxSpec[] = [];
  const seaIslandEmissiveSpecs: ColoredBoxSpec[] = [];

  const pushVoxel = (
    target: ColoredBoxSpec[],
    wx: number,
    wyBottom: number,
    wz: number,
    sx: number,
    sy: number,
    sz: number,
    color: number
  ) => {
    target.push({
      x: wx,
      y: PROJECTOR_FLOOR_Y + 0.04 + wyBottom + sy * 0.5,
      z: wz,
      sx,
      sy,
      sz,
      color,
    });
  };

  const pushVoxelPalm = (wx: number, wyBase: number, wz: number, vSize: number, dirSign: number) => {
    const wood = 0x7b522e;
    const woodRing = 0x623f21;
    const leafDark = 0x3b8c35;
    const leafBright = 0x58b548;
    const tW = vSize * 0.52;
    const stepH = vSize * 0.72;
    const leanStep = vSize * 0.24 * dirSign;

    pushVoxel(seaIslandSpecsAll, wx, wyBase, wz, tW, stepH, tW, wood);
    pushVoxel(seaIslandSpecsAll, wx + leanStep, wyBase + stepH, wz, tW * 0.9, stepH, tW * 0.9, woodRing);
    pushVoxel(seaIslandSpecsAll, wx + leanStep * 2, wyBase + stepH * 2, wz, tW * 0.82, stepH, tW * 0.82, wood);

    const cx = wx + leanStep * 2;
    const cy = wyBase + stepH * 3;
    const fW = vSize * 0.82;
    const fH = vSize * 0.36;
    pushVoxel(seaIslandSpecsAll, cx, cy, wz, fW, fH, fW, leafBright);
    pushVoxel(seaIslandSpecsAll, cx - fW, cy - fH * 0.35, wz, fW, fH, fW * 0.85, leafDark);
    pushVoxel(seaIslandSpecsAll, cx + fW, cy - fH * 0.35, wz, fW, fH, fW * 0.85, leafDark);
    pushVoxel(seaIslandSpecsAll, cx, cy - fH * 0.35, wz - fW, fW * 0.85, fH, fW, leafBright);
    pushVoxel(seaIslandSpecsAll, cx, cy - fH * 0.35, wz + fW, fW * 0.85, fH, fW, leafBright);
    pushVoxel(seaIslandSpecsAll, cx, cy + fH, wz, fW * 0.72, fH * 0.8, fW * 0.72, leafBright);
  };

  const pushVoxelBroadleafTree = (wx: number, wyBase: number, wz: number, vSize: number) => {
    const tW = vSize * 0.54;
    const tH = vSize * 1.15;
    const cW = vSize * 0.9;
    const cH = vSize * 0.62;
    pushVoxel(seaIslandSpecsAll, wx, wyBase, wz, tW, tH, tW, 0x6b4728);
    const cy = wyBase + tH;
    pushVoxel(seaIslandSpecsAll, wx, cy, wz, cW, cH, cW, 0x39803d);
    pushVoxel(seaIslandSpecsAll, wx - cW, cy, wz, cW, cH * 0.85, cW, 0x39803d);
    pushVoxel(seaIslandSpecsAll, wx + cW, cy, wz, cW, cH * 0.85, cW, 0x4ca149);
    pushVoxel(seaIslandSpecsAll, wx, cy, wz - cW, cW, cH * 0.85, cW, 0x4ca149);
    pushVoxel(seaIslandSpecsAll, wx, cy, wz + cW, cW, cH * 0.85, cW, 0x39803d);
    pushVoxel(seaIslandSpecsAll, wx, cy + cH, wz, cW * 1.15, cH * 0.85, cW * 1.15, 0x5bbd52);
  };

  const distToSegment = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq)) : 0;
    return { dist: Math.hypot(px - (ax + abx * t), pz - (az + abz * t)), t };
  };

  // Sample integer voxel column height (0 = open sea, 1 = reef/wet sand, 2 = dry beach, 3 = grass mound, 4+ = crag peak)
  const sampleSmallIslandVoxel = (
    u: number,
    w: number,
    archetype: SeaIslandArchetype
  ): { levels: number; kind: 'reef' | 'sand' | 'grass' | 'rock' | 'coral_pink' | 'coral_teal' } => {
    if (archetype === 'crescent_atoll') {
      const rOuter = Math.hypot(u, w);
      const rBay = Math.hypot((u - 1.35) * 1.0, w * 0.92);
      if (rOuter > 3.85 || rBay < 2.15) return { levels: 0, kind: 'reef' };
      const margin = Math.min(3.85 - rOuter, rBay - 2.15);
      if (u < -1.1 && margin > 0.72) return { levels: 3, kind: 'grass' };
      if (margin > 0.35) return { levels: 2, kind: 'sand' };
      return { levels: 1, kind: 'reef' };
    }
    if (archetype === 'twin_islet') {
      const dMain = Math.hypot((u + 1.85) / 1.85, (w + 0.4) / 1.55);
      const dMini = Math.hypot((u - 2.05) / 1.35, (w - 0.65) / 1.15);
      const bridgeDist = distToSegment(u, w, -0.45, -0.1, 0.95, 0.35).dist;
      if (dMain <= 1.0) {
        if (dMain <= 0.55) return { levels: 3, kind: 'grass' };
        if (dMain <= 0.82) return { levels: 2, kind: 'sand' };
        return { levels: 1, kind: 'reef' };
      }
      if (dMini <= 1.0) {
        if (dMini <= 0.48) return { levels: 3, kind: 'rock' };
        if (dMini <= 0.8) return { levels: 2, kind: 'sand' };
        return { levels: 1, kind: 'reef' };
      }
      if (bridgeDist <= 0.72) return { levels: 1, kind: 'reef' };
      return { levels: 0, kind: 'reef' };
    }
    if (archetype === 'rocky_crag') {
      const a1 = distToSegment(u, w, 0, 0, 3.2, 0.45);
      const a2 = distToSegment(u, w, 0, 0, -2.3, -2.5);
      const a3 = distToSegment(u, w, 0, 0, -1.7, 2.7);
      const stack = Math.hypot(u - 2.4, w + 2.3);
      const minD = Math.min(a1.dist + a1.t * 0.45, a2.dist + a2.t * 0.45, a3.dist + a3.t * 0.45);
      if (stack <= 0.92) return { levels: stack <= 0.45 ? 3 : 1, kind: 'rock' };
      if (minD > 1.48) return { levels: 0, kind: 'reef' };
      const rCenter = Math.hypot(u, w);
      if (rCenter <= 1.05) return { levels: 5, kind: 'rock' };
      if (rCenter <= 1.85) return { levels: 4, kind: 'rock' };
      if (minD <= 0.78) return { levels: 3, kind: 'grass' };
      if (minD <= 1.15) return { levels: 2, kind: 'sand' };
      return { levels: 1, kind: 'reef' };
    }
    if (archetype === 'curved_sandbar') {
      if (Math.abs(u) > 4.0) return { levels: 0, kind: 'reef' };
      const wCenter = Math.sin(u * 0.78) * 1.45;
      const halfW = 1.08 + 0.34 * Math.cos(u * 0.45);
      const dw = Math.abs(w - wCenter);
      if (dw > halfW) return { levels: 0, kind: 'reef' };
      if (Math.abs(u) <= 1.1 && dw <= 0.52) return { levels: 3, kind: 'grass' };
      if (dw <= halfW * 0.68 && Math.abs(u) <= 3.1) return { levels: 2, kind: 'sand' };
      return { levels: 1, kind: 'reef' };
    }
    if (archetype === 'clover_reef') {
      const rCore = Math.hypot(u, w);
      const lobes = [
        [2.05, 0.2],
        [-1.05, 1.85],
        [-1.0, -1.85],
      ] as const;
      let bestIdx = -1;
      let bestDist = 999;
      for (let li = 0; li < lobes.length; li++) {
        const d = Math.hypot(u - lobes[li][0], w - lobes[li][1]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = li;
        }
      }
      if (bestDist > 1.72 && rCore > 1.25) return { levels: 0, kind: 'reef' };
      if (rCore < 0.78) return { levels: 1, kind: 'reef' };
      if (bestDist <= 0.72) {
        if (bestIdx === 0) return { levels: 3, kind: 'grass' };
        if (bestIdx === 1) return { levels: 3, kind: 'coral_pink' };
        return { levels: 3, kind: 'coral_teal' };
      }
      if (bestDist <= 1.25) return { levels: 2, kind: 'sand' };
      return { levels: 1, kind: 'reef' };
    }
    // 'teardrop_lagoon'
    if (u < -3.35 || u > 3.85) return { levels: 0, kind: 'reef' };
    const t = (u + 3.35) / 7.2;
    const wCenter = -0.3 * Math.sin(t * Math.PI);
    const halfW = 2.25 * Math.sin(Math.PI * Math.pow(t, 0.52)) * (1 - 0.34 * t);
    const dw = Math.abs(w - wCenter);
    if (dw > halfW) return { levels: 0, kind: 'reef' };
    if (t >= 0.14 && t <= 0.48 && dw <= halfW * 0.56) return { levels: 3, kind: 'grass' };
    if (dw <= halfW * 0.72 && t <= 0.82) return { levels: 2, kind: 'sand' };
    return { levels: 1, kind: 'reef' };
  };

  for (let i = 0; i < SEA_ISLAND_SPECS.length; i++) {
    const [ix, iz, sc, archetype, yaw] = SEA_ISLAND_SPECS[i];
    const vSize = 0.76 * sc;
    const stepH = 0.44 * sc;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const sandLight = 0xedd79a;
    const sandWarm = 0xd9bb78;
    const reefSand = 0xc9e8dc;
    const grassMain = 0x52a348;
    const grassBright = 0x69ba59;
    const rockDark = 0x686b70;
    const rockLight = 0x84878c;
    const coralPink = 0xe87b64;
    const coralTeal = 0x4fd6c4;

    let treeSpot: { wx: number; wz: number; topY: number } | null = null;
    let bestTreeScore = -1;

    for (let gx = -5; gx <= 5; gx++) {
      for (let gz = -5; gz <= 5; gz++) {
        // Rotate grid sample into local archetype space while emitting axis-aligned voxels
        const u = gx * cosY - gz * sinY;
        const w = gx * sinY + gz * cosY;
        const col = sampleSmallIslandVoxel(u, w, archetype);
        if (col.levels <= 0) continue;

        const wx = ix + gx * vSize;
        const wz = iz + gz * vSize;
        const checker = (gx + gz) & 1;

        if (col.levels === 1) {
          pushVoxel(seaIslandSpecsAll, wx, 0, wz, vSize, stepH * 0.75, vSize, col.kind === 'rock' ? rockDark : reefSand);
        } else if (col.levels === 2) {
          pushVoxel(seaIslandSpecsAll, wx, 0, wz, vSize, stepH * 1.45, vSize, checker ? sandLight : sandWarm);
        } else {
          const baseH = stepH * 1.45;
          pushVoxel(seaIslandSpecsAll, wx, 0, wz, vSize, baseH, vSize, sandWarm);
          const capLevels = col.levels - 2;
          const capH = stepH * capLevels;
          let capCol = checker ? grassMain : grassBright;
          if (col.kind === 'rock') {
            capCol = col.levels >= 5 ? rockLight : rockDark;
          } else if (col.kind === 'coral_pink') {
            capCol = coralPink;
          } else if (col.kind === 'coral_teal') {
            capCol = coralTeal;
          }
          pushVoxel(seaIslandSpecsAll, wx, baseH, wz, vSize, capH, vSize, capCol);

          if (col.kind === 'grass') {
            const score = 10 - Math.hypot(u + 1.2, w);
            if (score > bestTreeScore) {
              bestTreeScore = score;
              treeSpot = { wx, wz, topY: baseH + capH };
            }
          }
        }
      }
    }

    if (treeSpot) {
      if (archetype === 'teardrop_lagoon') {
        pushVoxelBroadleafTree(treeSpot.wx, treeSpot.topY, treeSpot.wz, vSize * 0.72);
      } else if (archetype === 'crescent_atoll' || archetype === 'twin_islet') {
        pushVoxelPalm(treeSpot.wx, treeSpot.topY, treeSpot.wz, vSize * 0.78, i % 2 === 0 ? 1 : -1);
      }
    }
  }

  const seaArchipelagoGeo = track(mergeBoxSpecsToGeometry(seaIslandSpecsAll, false));
  const seaArchipelagoMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.03,
    })
  );
  const seaArchipelagoMesh = new THREE.Mesh(seaArchipelagoGeo, seaArchipelagoMat);
  seaArchipelagoMesh.receiveShadow = receiveShadow;
  seaArchipelagoMesh.castShadow = castShadow;
  group.add(seaArchipelagoMesh);
  prepHiddenObjects.push(seaArchipelagoMesh);

  if (seaIslandEmissiveSpecs.length > 0) {
    const seaBeaconGeo = track(mergeBoxSpecsToGeometry(seaIslandEmissiveSpecs, false));
    const seaBeaconMat = track(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
      })
    );
    const seaBeaconMesh = new THREE.Mesh(seaBeaconGeo, seaBeaconMat);
    group.add(seaBeaconMesh);
    prepHiddenObjects.push(seaBeaconMesh);
  }

  // =========================================================================
  // 3. TIERED CARVED WALNUT & BRASS BOARD FRAME + TABLETOP PLAYMAT & PROPS
  // =========================================================================
  const woodDeep = 0x28160d;
  const woodDark = 0x3b2316;
  const woodWarm = 0x5c3621;
  const woodRidge = 0x76482b;
  const brassDark = 0x8f6626;
  const goldBrass = 0xe0b354;
  const brassBright = 0xf4cf76;
  const magicGold = 0xffe082;
  const magicViolet = 0xd98aff;
  const sapphire = 0x3b96d6;
  const crimsonRuby = 0xb8243c;
  const matFelt = 0x1c2520;

  const railSpanX = BOARD_OUTER_HALF_X - BOARD_INNER_HALF_X; // 10
  const railSpanZ = BOARD_OUTER_HALF_Z - BOARD_INNER_HALF_Z; // 10
  const boardThick = 2.6;
  const boardCenterY = PROJECTOR_FLOOR_Y - 0.3;

  const frameSpecs: ColoredBoxSpec[] = [
    // Hand-stitched dark sage-slate tabletop playmat apron beneath the board on the walnut table
    {
      x: 0,
      y: PROJECTOR_FLOOR_Y - 1.52,
      z: 0,
      sx: BOARD_OUTER_HALF_X * 2 + 22,
      sy: 0.24,
      sz: BOARD_OUTER_HALF_Z * 2 + 18,
      color: matFelt,
    },
    // Stepped outer walnut board skirt & main plinth
    {
      x: 0,
      y: PROJECTOR_FLOOR_Y - 1.08,
      z: 0,
      sx: BOARD_OUTER_HALF_X * 2 + 3.8,
      sy: 0.9,
      sz: BOARD_OUTER_HALF_Z * 2 + 3.8,
      color: woodDeep,
    },
    {
      x: 0,
      y: PROJECTOR_FLOOR_Y - 0.72,
      z: 0,
      sx: BOARD_OUTER_HALF_X * 2,
      sy: 1.4,
      sz: BOARD_OUTER_HALF_Z * 2,
      color: woodDark,
    },
    // Raised warm-walnut beveled frame enclosing the square sky-well
    {
      x: 0,
      y: boardCenterY + 0.5,
      z: -(BOARD_INNER_HALF_Z + railSpanZ / 2),
      sx: BOARD_OUTER_HALF_X * 2 + 1.2,
      sy: boardThick,
      sz: railSpanZ,
      color: woodWarm,
    },
    {
      x: 0,
      y: boardCenterY + 0.5,
      z: BOARD_INNER_HALF_Z + railSpanZ / 2,
      sx: BOARD_OUTER_HALF_X * 2 + 1.2,
      sy: boardThick,
      sz: railSpanZ,
      color: woodWarm,
    },
    {
      x: -(BOARD_INNER_HALF_X + railSpanX / 2),
      y: boardCenterY + 0.5,
      z: 0,
      sx: railSpanX,
      sy: boardThick,
      sz: BOARD_INNER_HALF_Z * 2,
      color: woodWarm,
    },
    {
      x: BOARD_INNER_HALF_X + railSpanX / 2,
      y: boardCenterY + 0.5,
      z: 0,
      sx: railSpanX,
      sy: boardThick,
      sz: BOARD_INNER_HALF_Z * 2,
      color: woodWarm,
    },
    // Carved top molding crest ridge centered along all 4 rails
    {
      x: 0,
      y: boardCenterY + 1.88,
      z: -(BOARD_INNER_HALF_Z + railSpanZ * 0.58),
      sx: BOARD_OUTER_HALF_X * 2 - 12,
      sy: 0.42,
      sz: 3.4,
      color: woodRidge,
    },
    {
      x: 0,
      y: boardCenterY + 1.88,
      z: BOARD_INNER_HALF_Z + railSpanZ * 0.58,
      sx: BOARD_OUTER_HALF_X * 2 - 12,
      sy: 0.42,
      sz: 3.4,
      color: woodRidge,
    },
    {
      x: -(BOARD_INNER_HALF_X + railSpanX * 0.58),
      y: boardCenterY + 1.88,
      z: 0,
      sx: 3.4,
      sy: 0.42,
      sz: BOARD_INNER_HALF_Z * 2 - 12,
      color: woodRidge,
    },
    {
      x: BOARD_INNER_HALF_X + railSpanX * 0.58,
      y: boardCenterY + 1.88,
      z: 0,
      sx: 3.4,
      sy: 0.42,
      sz: BOARD_INNER_HALF_Z * 2 - 12,
      color: woodRidge,
    },
    // Brass & dark-bronze stepped filigree bezel lining the inner sky-well rim
    {
      x: 0,
      y: boardCenterY + 1.88,
      z: -(BOARD_INNER_HALF_Z + 1.15),
      sx: BOARD_INNER_HALF_X * 2 + 2.3,
      sy: 0.34,
      sz: 1.25,
      color: goldBrass,
    },
    {
      x: 0,
      y: boardCenterY + 1.88,
      z: BOARD_INNER_HALF_Z + 1.15,
      sx: BOARD_INNER_HALF_X * 2 + 2.3,
      sy: 0.34,
      sz: 1.25,
      color: goldBrass,
    },
    {
      x: -(BOARD_INNER_HALF_X + 1.15),
      y: boardCenterY + 1.88,
      z: 0,
      sx: 1.25,
      sy: 0.34,
      sz: BOARD_INNER_HALF_Z * 2,
      color: goldBrass,
    },
    {
      x: BOARD_INNER_HALF_X + 1.15,
      y: boardCenterY + 1.88,
      z: 0,
      sx: 1.25,
      sy: 0.34,
      sz: BOARD_INNER_HALF_Z * 2,
      color: goldBrass,
    },
    // Outer brass edge trim & dark bronze step lip
    {
      x: 0,
      y: boardCenterY + 1.72,
      z: -(BOARD_OUTER_HALF_Z - 0.55),
      sx: BOARD_OUTER_HALF_X * 2 + 0.6,
      sy: 0.28,
      sz: 0.9,
      color: brassDark,
    },
    {
      x: 0,
      y: boardCenterY + 1.72,
      z: BOARD_OUTER_HALF_Z - 0.55,
      sx: BOARD_OUTER_HALF_X * 2 + 0.6,
      sy: 0.28,
      sz: 0.9,
      color: brassDark,
    },
    {
      x: -(BOARD_OUTER_HALF_X - 0.55),
      y: boardCenterY + 1.72,
      z: 0,
      sx: 0.9,
      sy: 0.28,
      sz: BOARD_OUTER_HALF_Z * 2 - 1.2,
      color: brassDark,
    },
    {
      x: BOARD_OUTER_HALF_X - 0.55,
      y: boardCenterY + 1.72,
      z: 0,
      sx: 0.9,
      sy: 0.28,
      sz: BOARD_OUTER_HALF_Z * 2 - 1.2,
      color: brassDark,
    },
  ];

  // Carved brass rivets & ornamental rail brackets spaced evenly around all 4 sides
  for (let offset = -84; offset <= 84; offset += 24) {
    if (Math.abs(offset) < 10) continue; // reserve midpoints for cardinal plaques
    for (const sideZ of [-1, 1] as const) {
      const rz = sideZ * (BOARD_INNER_HALF_Z + railSpanZ * 0.55);
      frameSpecs.push(
        { x: offset, y: boardCenterY + 2.15, z: rz, sx: 2.2, sy: 0.26, sz: 4.8, color: brassDark },
        { x: offset, y: boardCenterY + 2.34, z: rz, sx: 1.0, sy: 0.22, sz: 1.0, color: brassBright }
      );
    }
    for (const sideX of [-1, 1] as const) {
      const rx = sideX * (BOARD_INNER_HALF_X + railSpanX * 0.55);
      frameSpecs.push(
        { x: rx, y: boardCenterY + 2.15, z: offset, sx: 4.8, sy: 0.26, sz: 2.2, color: brassDark },
        { x: rx, y: boardCenterY + 2.34, z: offset, sx: 1.0, sy: 0.22, sz: 1.0, color: brassBright }
      );
    }
  }

  // Cardinal Faction Emblems & Compass Medallions on the 4 rail midpoints
  // West Rail Sun-Sanctuary Sapphire Crest (-109, 0) & East Rail Systema Ruby Crest (+109, 0)
  for (const sideX of [-1, 1] as const) {
    const mx = sideX * (BOARD_INNER_HALF_X + railSpanX * 0.52);
    const jewelCol = sideX < 0 ? sapphire : crimsonRuby;
    frameSpecs.push(
      { x: mx, y: boardCenterY + 2.15, z: 0, sx: 9.2, sy: 0.55, sz: 16.4, color: woodDark },
      { x: mx, y: boardCenterY + 2.48, z: 0, sx: 7.4, sy: 0.35, sz: 13.6, color: goldBrass },
      { x: mx, y: boardCenterY + 2.75, z: 0, sx: 4.2, sy: 0.38, sz: 7.2, color: jewelCol },
      { x: mx, y: boardCenterY + 2.68, z: -5.4, sx: 2.2, sy: 0.45, sz: 2.2, color: brassBright },
      { x: mx, y: boardCenterY + 2.68, z: 5.4, sx: 2.2, sy: 0.45, sz: 2.2, color: brassBright }
    );
  }
  // North & South Brass Compass Rose Plaques (0, ±109)
  for (const sideZ of [-1, 1] as const) {
    const mz = sideZ * (BOARD_INNER_HALF_Z + railSpanZ * 0.52);
    frameSpecs.push(
      { x: 0, y: boardCenterY + 2.15, z: mz, sx: 16.4, sy: 0.55, sz: 9.2, color: woodDark },
      { x: 0, y: boardCenterY + 2.48, z: mz, sx: 13.6, sy: 0.35, sz: 7.4, color: goldBrass },
      { x: 0, y: boardCenterY + 2.74, z: mz, sx: 4.6, sy: 0.36, sz: 4.6, color: brassBright },
      { x: -5.4, y: boardCenterY + 2.66, z: mz, sx: 2.0, sy: 0.42, sz: 2.0, color: brassDark },
      { x: 5.4, y: boardCenterY + 2.66, z: mz, sx: 2.0, sy: 0.42, sz: 2.0, color: brassDark }
    );
  }

  // 4 Stepped Corner Bastions holding hovering dual-ring enchanted mana crystals
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const cx = sx * (BOARD_INNER_HALF_X + railSpanX * 0.52);
      const cz = sz * (BOARD_INNER_HALF_Z + railSpanZ * 0.52);
      const px = cx - sx * 1.5;
      const pz = cz - sz * 1.5;
      frameSpecs.push(
        { x: cx, y: boardCenterY + 1.05, z: cz, sx: 12.8, sy: 2.35, sz: 12.8, color: woodDark },
        { x: cx, y: boardCenterY + 2.32, z: cz, sx: 11.4, sy: 0.45, sz: 11.4, color: goldBrass },
        { x: px, y: boardCenterY + 2.75, z: pz, sx: 6.4, sy: 0.85, sz: 6.4, color: woodDark },
        { x: px, y: boardCenterY + 3.25, z: pz, sx: 4.4, sy: 0.42, sz: 4.4, color: brassBright }
      );
      // 4 mini corner finial studs around each bastion
      for (const bx of [-4.2, 4.2] as const) {
        for (const bz of [-4.2, 4.2] as const) {
          frameSpecs.push({
            x: cx + bx,
            y: boardCenterY + 2.68,
            z: cz + bz,
            sx: 1.15,
            sy: 0.55,
            sz: 1.15,
            color: brassDark,
          });
        }
      }
    }
  }

  const boardGeo = track(mergeBoxSpecsToGeometry(frameSpecs, false));
  const boardMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.2,
    })
  );
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.castShadow = castShadow;
  boardMesh.receiveShadow = receiveShadow;
  group.add(boardMesh);

  // Floating rotating Mana Crystals with dual astrolabe rings over the 4 board corner bastions
  interface CornerCrystal {
    mesh: THREE.Mesh;
    halo: THREE.Mesh;
    outerHalo: THREE.Mesh;
    baseY: number;
    phase: number;
  }
  const cornerCrystals: CornerCrystal[] = [];
  const crystalGeo = track(new THREE.OctahedronGeometry(2.25, 0));
  const crystalHaloGeo = track(new THREE.TorusGeometry(3.0, 0.14, 8, 28));
  crystalHaloGeo.rotateX(Math.PI / 2);
  const outerHaloGeo = track(new THREE.TorusGeometry(3.85, 0.1, 8, 32));
  outerHaloGeo.rotateX(Math.PI / 2);
  const westCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffdf7a,
      emissive: new THREE.Color(0xffb838),
      emissiveIntensity: 1.2,
      roughness: 0.18,
      metalness: 0.35,
    })
  );
  const eastCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd994ff,
      emissive: new THREE.Color(0xab4cff),
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.35,
    })
  );
  const crystalHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0.78,
    })
  );
  const outerHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xbfeaff,
      transparent: true,
      opacity: 0.56,
    })
  );

  let crystalIdx = 0;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const cx = sx * (BOARD_INNER_HALF_X + railSpanX * 0.52) - sx * 1.5;
      const cz = sz * (BOARD_INNER_HALF_Z + railSpanZ * 0.52) - sz * 1.5;
      const baseY = boardCenterY + 6.4;
      const cMesh = new THREE.Mesh(crystalGeo, sx < 0 ? westCrystalMat : eastCrystalMat);
      cMesh.scale.set(0.88, 1.48, 0.88);
      cMesh.position.set(cx, baseY, cz);
      group.add(cMesh);

      const halo = new THREE.Mesh(crystalHaloGeo, crystalHaloMat);
      halo.position.set(cx, baseY - 0.75, cz);
      group.add(halo);

      const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);
      outerHalo.position.set(cx, baseY - 1.25, cz);
      group.add(outerHalo);

      if (sx > 0) {
        prepHiddenObjects.push(cMesh, halo, outerHalo);
      }

      cornerCrystals.push({ mesh: cMesh, halo, outerHalo, baseY, phase: crystalIdx * 1.57 });
      crystalIdx++;
    }
  }

  // =========================================================================
  // 4. GOLDEN RUNE RIM, CORNER SOCKET GLOW & ISLAND CARDINAL STAR-MARKS
  // =========================================================================
  const runeSpecs: ColoredBoxSpec[] = [
    { x: 0, y: PROJECTOR_FLOOR_Y + 0.32, z: -(BOARD_INNER_HALF_Z + 0.3), sx: BOARD_INNER_HALF_X * 2, sy: 0.28, sz: 0.55, color: magicGold },
    { x: 0, y: PROJECTOR_FLOOR_Y + 0.32, z: BOARD_INNER_HALF_Z + 0.3, sx: BOARD_INNER_HALF_X * 2, sy: 0.28, sz: 0.55, color: magicGold },
    { x: -(BOARD_INNER_HALF_X + 0.3), y: PROJECTOR_FLOOR_Y + 0.32, z: 0, sx: 0.55, sy: 0.28, sz: BOARD_INNER_HALF_Z * 2, color: magicGold },
    { x: BOARD_INNER_HALF_X + 0.3, y: PROJECTOR_FLOOR_Y + 0.32, z: 0, sx: 0.55, sy: 0.28, sz: BOARD_INNER_HALF_Z * 2, color: magicGold },
  ];

  // Glowing crystal sockets atop the 4 corner bastions
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const px = sx * (BOARD_INNER_HALF_X + railSpanX * 0.52) - sx * 1.5;
      const pz = sz * (BOARD_INNER_HALF_Z + railSpanZ * 0.52) - sz * 1.5;
      runeSpecs.push({
        x: px,
        y: boardCenterY + 3.55,
        z: pz,
        sx: 3.1,
        sy: 0.22,
        sz: 3.1,
        color: sx < 0 ? magicGold : magicViolet,
      });
    }
  }

  const addIslandRunePips = (centerX: number, col: number) => {
    const r = ISLAND_BASE_RADIUS + 2.4;
    for (const [dx, dz] of [
      [0, -r],
      [0, r],
      [-r, 0],
    ] as const) {
      runeSpecs.push({ x: centerX + dx, y: 1.85, z: dz, sx: 0.95, sy: 0.28, sz: 0.95, color: col });
    }
  };
  addIslandRunePips(westCenterX, magicGold);
  addIslandRunePips(eastCenterX, magicViolet);

  const runeGeo = track(mergeBoxSpecsToGeometry(runeSpecs, false));
  const runeMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    })
  );
  const runeMesh = new THREE.Mesh(runeGeo, runeMat);
  group.add(runeMesh);

  // =========================================================================
  // 5. ROTATING ARCANE SPELL MANDALAS & SHIMMERING AURORA VEILS IN THE SKY WELL
  // =========================================================================
  const westRingTex = createMagicCircleTexture(maxAnisotropy, 'rgba(255, 224, 128, 0.9)', 'rgba(255, 248, 200, 0.72)');
  if (westRingTex) track(westRingTex);
  const eastRingTex = createMagicCircleTexture(maxAnisotropy, 'rgba(224, 132, 255, 0.86)', 'rgba(255, 168, 212, 0.7)');
  if (eastRingTex) track(eastRingTex);
  const westRingGeo = track(new THREE.PlaneGeometry(78, 78));
  westRingGeo.rotateX(-Math.PI / 2);
  const eastRingGeo = track(new THREE.PlaneGeometry(78, 78));
  eastRingGeo.rotateX(-Math.PI / 2);

  const westRingMat = track(
    new THREE.MeshBasicMaterial({
      ...(westRingTex ? { map: westRingTex } : { color: 0xffe080 }),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const eastRingMat = track(
    new THREE.MeshBasicMaterial({
      ...(eastRingTex ? { map: eastRingTex } : { color: 0xe084ff }),
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const westRingMesh = new THREE.Mesh(westRingGeo, westRingMat);
  westRingMesh.position.set(westCenterX, PROJECTOR_FLOOR_Y + 0.16, 0);
  group.add(westRingMesh);

  const eastRingMesh = new THREE.Mesh(eastRingGeo, eastRingMat);
  eastRingMesh.position.set(eastCenterX, PROJECTOR_FLOOR_Y + 0.16, 0);
  group.add(eastRingMesh);
  prepHiddenObjects.push(eastRingMesh);

  // Shimmering vertical aurora-mist mana veils cradling the islands inside the sky-well
  const auroraUniforms = { uTime: { value: 0 } };
  const makeAuroraVeilMat = (baseHex: number, secondaryHex: number, peakAlpha: number) =>
    track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: auroraUniforms.uTime,
          uColorA: { value: new THREE.Color(baseHex) },
          uColorB: { value: new THREE.Color(secondaryHex) },
          uPeakAlpha: { value: peakAlpha },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uPeakAlpha;
          varying vec2 vUv;
          void main() {
            float verticalFade = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
            float ribbonA = 0.5 + 0.5 * sin(vUv.x * 18.84955 + uTime * 1.15 + vUv.y * 3.2);
            float ribbonB = 0.5 + 0.5 * cos(vUv.x * 31.4159 - uTime * 0.85 + vUv.y * 4.5);
            float shimmer = 0.45 + 0.55 * (ribbonA * 0.6 + ribbonB * 0.4);
            vec3 col = mix(uColorA, uColorB, ribbonB);
            float alpha = uPeakAlpha * verticalFade * shimmer;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

  const westVeilMat = makeAuroraVeilMat(0xffe184, 0xffffff, 0.2);
  const eastVeilMat = makeAuroraVeilMat(0xd684ff, 0xff94c8, 0.16);

  const createCircularAurora = (centerX: number, radius: number, mat: THREE.ShaderMaterial) => {
    const height = 19.0; // y = -17.0 up to +2.0
    const centerY = PROJECTOR_FLOOR_Y + 0.1 + height / 2;
    const cylGeo = track(new THREE.CylinderGeometry(radius, radius * 0.94, height, 48, 1, true));
    const mesh = new THREE.Mesh(cylGeo, mat);
    mesh.position.set(centerX, centerY, 0);
    group.add(mesh);
    return mesh;
  };

  createCircularAurora(westCenterX, ISLAND_BASE_RADIUS + 1.4, westVeilMat);
  const eastAuroraMesh = createCircularAurora(eastCenterX, ISLAND_BASE_RADIUS + 1.4, eastVeilMat);
  prepHiddenObjects.push(eastAuroraMesh);

  // Soft enchanted mana ribbons arching from the 4 corner crystals into the sky-well
  const ribbonGeo = track(new THREE.PlaneGeometry(1, 0.9));
  const westRibbonMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe49a,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const eastRibbonMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xdca0ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const startX = sx * (BOARD_INNER_HALF_X + railSpanX * 0.52) - sx * 1.5;
      const startZ = sz * (BOARD_INNER_HALF_Z + railSpanZ * 0.52) - sz * 1.5;
      const startY = boardCenterY + 5.8;
      const targetX = sx * (ISLAND_EAST_CENTER_X + ISLAND_BASE_RADIUS * 0.68);
      const targetZ = sz * (ISLAND_BASE_RADIUS * 0.68);
      const targetY = 1.2;
      const dist = Math.hypot(targetX - startX, targetY - startY, targetZ - startZ);
      const ribbonMesh = new THREE.Mesh(ribbonGeo, sx < 0 ? westRibbonMat : eastRibbonMat);
      ribbonMesh.scale.set(dist, 1, 1);
      ribbonMesh.position.set((startX + targetX) / 2, (startY + targetY) / 2, (startZ + targetZ) / 2);
      ribbonMesh.lookAt(targetX, targetY, targetZ);
      ribbonMesh.rotateY(Math.PI / 2);
      group.add(ribbonMesh);
      if (sx > 0) {
        prepHiddenObjects.push(ribbonMesh);
      }
    }
  }

  // =========================================================================
  // 6. RISING GOLDEN STARLIGHT & MANA SPARKS INSIDE THE BOARD'S SKY WELL
  // =========================================================================
  interface MagicMote {
    x: number;
    z: number;
    speed: number;
    phase: number;
    size: number;
    isEast: boolean;
  }
  const motes: MagicMote[] = [];
  for (let i = 0; i < 68; i++) {
    const r1 = ((i * 73 + 19) % 100) / 100;
    const r2 = ((i * 41 + 31) % 100) / 100;
    const x = (r1 - 0.5) * (BOARD_INNER_HALF_X * 1.85);
    motes.push({
      x,
      z: (r2 - 0.5) * (BOARD_INNER_HALF_Z * 1.85),
      speed: 1.8 + (i % 5) * 0.45,
      phase: i * 0.77,
      size: 0.28 + (i % 3) * 0.09,
      isEast: x > 0,
    });
  }
  const moteGeo = track(new THREE.OctahedronGeometry(0.62, 0));
  const moteMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const moteMesh = track(new THREE.InstancedMesh(moteGeo, moteMat, motes.length));
  moteMesh.frustumCulled = false;
  for (let i = 0; i < motes.length; i++) {
    _color.setHex(
      motes[i].isEast
        ? i % 3 === 0
          ? 0xffdf88
          : 0xd992ff
        : i % 3 === 0
          ? 0xfff2b2
          : 0xb6f2ff
    );
    moteMesh.setColorAt(i, _color);
  }
  if (moteMesh.instanceColor) {
    moteMesh.instanceColor.needsUpdate = true;
  }
  group.add(moteMesh);

  const update = (elapsed: number) => {
    sanctuaryHall.update(elapsed);
    auroraUniforms.uTime.value = elapsed;
    westRingMesh.rotation.y = elapsed * 0.11;
    eastRingMesh.rotation.y = -elapsed * 0.11;

    const pulse = 0.76 + 0.14 * Math.sin(elapsed * 2.0);
    runeMat.opacity = pulse;
    westRingMat.opacity = 0.76 + 0.16 * Math.sin(elapsed * 1.6);
    eastRingMat.opacity = 0.72 + 0.16 * Math.cos(elapsed * 1.6);

    for (let i = 0; i < cornerCrystals.length; i++) {
      const c = cornerCrystals[i];
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.6 + c.phase) * 0.55;
      c.mesh.rotation.y = elapsed * 0.85 + c.phase;
      c.halo.position.y = c.mesh.position.y - 0.75;
      c.halo.rotation.z = elapsed * 0.6 + c.phase;
      c.outerHalo.position.y = c.mesh.position.y - 1.25;
      c.outerHalo.rotation.z = -elapsed * 0.45 + c.phase;
    }

    for (let i = 0; i < innerClouds.length; i++) {
      const c = innerClouds[i];
      const rawX = c.baseX + elapsed * c.driftSpeed;
      const wx =
        ((((rawX + CLOUD_WRAP_HALF) % CLOUD_WRAP_SPAN) + CLOUD_WRAP_SPAN) % CLOUD_WRAP_SPAN) -
        CLOUD_WRAP_HALF;
      c.group.position.set(wx, c.baseY, c.baseZ);
      const edgeDist = CLOUD_WRAP_HALF - Math.abs(wx);
      const edgeFade = Math.min(1, Math.max(0.001, edgeDist / 16));
      c.group.scale.set(
        c.baseScale * edgeFade,
        c.baseScale * (0.4 + 0.6 * edgeFade),
        c.baseScale * edgeFade
      );
    }

    for (let i = 0; i < skyBirds.length; i++) {
      const b = skyBirds[i];
      const t = elapsed * b.speed + b.phase;
      const nextT = t + 0.04 * Math.sign(b.speed || 1);
      const px = b.cx + Math.cos(t) * b.rx;
      const pz = b.figureEight ? b.cz + Math.sin(t * 2) * b.rz : b.cz + Math.sin(t) * b.rz;
      const nx = b.cx + Math.cos(nextT) * b.rx;
      const nz = b.figureEight ? b.cz + Math.sin(nextT * 2) * b.rz : b.cz + Math.sin(nextT) * b.rz;
      const vx = nx - px;
      const vz = nz - pz;
      const py = b.cy + Math.sin(elapsed * 1.2 + b.phase) * b.bobAmp;

      b.root.position.set(px, py, pz);
      b.root.rotation.y = Math.atan2(-vz, vx);
      b.root.rotation.x = Math.sin(t) * 0.14;

      // Alternate active wingbeats with graceful soaring glides
      const glideMix = 0.42 + 0.58 * Math.max(0, Math.sin(elapsed * 0.9 + b.phase));
      const flap = Math.sin(elapsed * b.flapRate + b.phase * 2.1) * (0.48 * glideMix) + 0.06;
      b.leftWing.rotation.x = flap;
      b.rightWing.rotation.x = -flap;
    }

    const cycleSpan = 26;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const yFrac = (((elapsed * m.speed + m.phase * 4.5) % cycleSpan) + cycleSpan) % cycleSpan;
      const y = PROJECTOR_FLOOR_Y + 0.4 + yFrac;
      const fadeScale = yFrac < 3 ? yFrac / 3 : yFrac > cycleSpan - 4 ? (cycleSpan - yFrac) / 4 : 1;
      _dummy.position.set(
        m.x + Math.sin(elapsed * 1.15 + m.phase) * 0.8,
        y,
        m.z + Math.cos(elapsed * 0.95 + m.phase) * 0.8
      );
      _dummy.rotation.set(elapsed * 0.5, elapsed * 1.1 + m.phase, 0);
      _dummy.scale.setScalar(m.size * fadeScale);
      _dummy.updateMatrix();
      moteMesh.setMatrixAt(i, _dummy.matrix);
    }
    moteMesh.instanceMatrix.needsUpdate = true;
  };

  const setPrepSingleIslandMode = (prepOnly: boolean) => {
    for (let i = 0; i < prepHiddenObjects.length; i++) {
      prepHiddenObjects[i].visible = !prepOnly;
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { tableGroup, boardGroup: group, setPrepSingleIslandMode, update, dispose };
}
