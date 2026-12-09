export const WORLD_MIN_X = -144;
export const WORLD_MAX_X = 143;
export const WORLD_MIN_Z = -144;
export const WORLD_MAX_Z = 143;

export const WORLD_WIDTH = WORLD_MAX_X - WORLD_MIN_X + 1; // 288
export const WORLD_DEPTH = WORLD_MAX_Z - WORLD_MIN_Z + 1; // 288

// Circular organic floating sky-islands (~80 x 80 each) hovering above a square tabletop board
export const BOARD_HALF_X = 114;
export const BOARD_HALF_Z = 114;
export const PLAYFIELD_HALF_X = 104;
export const PLAYFIELD_HALF_Z = 104;
export const ISLAND_WEST_CENTER_X = -48;
export const ISLAND_EAST_CENTER_X = 48;
export const ISLAND_BASE_RADIUS = 39.8;
export const ISLAND_WEST_MIN_X = -89;
export const ISLAND_WEST_MAX_X = -8;
export const ISLAND_EAST_MIN_X = 8;
export const ISLAND_EAST_MAX_X = 89;
export const ISLAND_HALF_Z = 42;
export const SQUARE_ARENA_HALF = 104;
export const DEPLOYMENT_GROUND_Y = 2;

export interface LaneDeploymentZone {
  side: 'west';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  size: number;
  lanes: number;
  groundY: number;
}

export const PLAYER_DEPLOYMENT_ZONE: LaneDeploymentZone = {
  side: 'west',
  minX: -62,
  maxX: -26.8,
  minZ: -12.67,
  maxZ: 12.67,
  size: 35.2,
  lanes: 1,
  groundY: DEPLOYMENT_GROUND_Y,
};

// Single central bridge spanning the middle gap between West Island (-8) and East Island (+8)
export const BRIDGE_LANE_CENTERS_Z: readonly number[] = [0];
export const BRIDGE_HALF_WIDTH_Z = 4;
export const BRIDGE_HALF_SPAN_X = 7;
export const BOARD_CANAL_EDGE_Z = ISLAND_HALF_Z;
export const RIVER_FALL_EDGE_Z = ISLAND_HALF_Z;

export interface RiverBoulderSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
}

// No river or boulders in the sky-island battlefield
export const RIVER_BOULDERS: readonly RiverBoulderSpec[] = [];

export type VoxelBucket = 'matte' | 'accent' | 'emissive' | 'water' | 'sway';

export interface VoxelInstance {
  x: number;
  y: number; // center Y
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  bucket: VoxelBucket;
}

export interface CrystalShardInstance {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  tiltX: number;
  tiltZ: number;
  rotY: number;
  color: number;
  isFarBack: boolean;
}

export type IslandSlotIndex = 0 | 1 | 2 | 3 | 4;
export const PLAYER_ISLAND_COUNT = 5;

export interface IslandBiomeTheme {
  index: IslandSlotIndex;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const WEST_ISLAND_THEMES: readonly IslandBiomeTheme[] = [
  { index: 0, name: 'Olympia', subtitle: 'Rome & Greek', accentHex: '#E8C97A' },
  { index: 1, name: 'Homestead', subtitle: 'Forest & Farms', accentHex: '#5AB84A' },
  { index: 2, name: 'Coral Abyss', subtitle: 'Underwater Reef', accentHex: '#3FD6C6' },
  { index: 3, name: 'Soul Land', subtitle: 'Ethereal Mist', accentHex: '#7BC8FF' },
  { index: 4, name: 'Mystical', subtitle: 'Crystal Sanctum', accentHex: '#B69EFF' },
];

export const EAST_ISLAND_THEMES: readonly IslandBiomeTheme[] = [
  { index: 0, name: 'Obsidian Rift', subtitle: 'Crimson Spires', accentHex: '#FF4058' },
  { index: 1, name: 'Iron Bastion', subtitle: 'Gunmetal Vents', accentHex: '#E0684B' },
  { index: 2, name: 'Void Amethyst', subtitle: 'Arcane Shards', accentHex: '#C56BFF' },
  { index: 3, name: 'Cinder Wastes', subtitle: 'Ember Basalt', accentHex: '#FF7838' },
  { index: 4, name: 'Blight Necropolis', subtitle: 'Spectral Crypts', accentHex: '#48E5B5' },
];

export interface VoxelWorldData {
  matte: VoxelInstance[];
  accent: VoxelInstance[];
  emissive: VoxelInstance[];
  water: VoxelInstance[];
  sway: VoxelInstance[];
  crystals: CrystalShardInstance[];
  totalBlocks: number;
  westKeepCenter: { x: number; y: number; z: number };
  eastKeepCenter: { x: number; y: number; z: number };
}

function hash2d(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2d(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2d(ix, iz);
  const b = hash2d(ix + 1, iz);
  const c = hash2d(ix, iz + 1);
  const d = hash2d(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function organicPatch(x: number, z: number, scale = 0.14): number {
  const wx = x * scale;
  const wz = z * scale;
  const n1 = smoothNoise2d(wx, wz);
  const n2 = smoothNoise2d(wx * 2.15 + 7.3, wz * 2.15 - 4.1);
  return n1 * 0.68 + n2 * 0.32;
}

export function getCircularIslandRadiusAtAngle(angle: number, isEast: boolean): number {
  const p1 = isEast ? 1.85 : 0.35;
  const p2 = isEast ? 0.65 : -0.8;
  const p3 = isEast ? -0.4 : 1.1;
  const p4 = isEast ? -1.2 : 0.95;
  // Asymmetric coves and headlands so each island feels organically sculpted rather than symmetrical
  const rawWave =
    0.55 +
    Math.cos(angle * 2 + p4) * 0.52 +
    Math.sin(angle * 3 + p1) * 1.05 +
    Math.cos(angle * 5 + p2) * 0.55 +
    Math.sin(angle * 7 + p3) * 0.32;
  // Guarantee minimum local radius >= 39.45 so deployment zone corners and keeps stay well inside
  return Math.max(39.45, ISLAND_BASE_RADIUS + rawWave);
}

export function isInsideDeploymentZone(
  x: number,
  z: number,
  zone: LaneDeploymentZone = PLAYER_DEPLOYMENT_ZONE
): boolean {
  return x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ;
}

export function getRiverCenterX(_z: number): number {
  return 0;
}

export function isInsideGameBoard(x: number, z: number): boolean {
  return Math.abs(x) <= BOARD_HALF_X && Math.abs(z) <= BOARD_HALF_Z;
}

export function isInsidePlayfield(x: number, z: number): boolean {
  return Math.abs(x) <= PLAYFIELD_HALF_X && Math.abs(z) <= PLAYFIELD_HALF_Z;
}

export function isInsideSquareArena(x: number, z: number): boolean {
  return Math.abs(x) <= SQUARE_ARENA_HALF && Math.abs(z) <= SQUARE_ARENA_HALF;
}

// Two organic circular floating sky islands separated by a central open-air chasm (x = -7..+7)
export function isWestIslandTile(x: number, z: number): boolean {
  if (x > ISLAND_WEST_MAX_X || x < ISLAND_WEST_MIN_X - 2) return false;
  if (x >= -11 && x <= ISLAND_WEST_MAX_X && Math.abs(z) <= 5) return true;
  if (
    x >= PLAYER_DEPLOYMENT_ZONE.minX - 1 &&
    x <= PLAYER_DEPLOYMENT_ZONE.maxX + 1 &&
    Math.abs(z) <= PLAYER_DEPLOYMENT_ZONE.maxZ + 1
  ) {
    return true;
  }
  const dx = x - ISLAND_WEST_CENTER_X;
  const angle = Math.atan2(z, dx);
  return Math.hypot(dx, z) <= getCircularIslandRadiusAtAngle(angle, false);
}

export function isEastIslandTile(x: number, z: number): boolean {
  if (x < ISLAND_EAST_MIN_X || x > ISLAND_EAST_MAX_X + 2) return false;
  if (x >= ISLAND_EAST_MIN_X && x <= 11 && Math.abs(z) <= 5) return true;
  const dx = x - ISLAND_EAST_CENTER_X;
  const angle = Math.atan2(z, dx);
  return Math.hypot(dx, z) <= getCircularIslandRadiusAtAngle(angle, true);
}

export function isIslandTile(x: number, z: number): boolean {
  return isWestIslandTile(x, z) || isEastIslandTile(x, z);
}

export function isSkyGapTile(x: number, z: number): boolean {
  return !isIslandTile(x, z);
}

export function isRiverTile(_x: number, _z: number): boolean {
  // No river or water on the floating sky islands
  return false;
}

export function isRiverBankTile(x: number, z: number): boolean {
  if (!isIslandTile(x, z)) return false;
  return (
    !isIslandTile(x - 1, z) ||
    !isIslandTile(x + 1, z) ||
    !isIslandTile(x, z - 1) ||
    !isIslandTile(x, z + 1)
  );
}

export function isBridgeTile(x: number, z: number): boolean {
  if (Math.abs(x) > BRIDGE_HALF_SPAN_X) return false;
  return BRIDGE_LANE_CENTERS_Z.some((cz) => Math.abs(z - cz) <= BRIDGE_HALF_WIDTH_Z);
}

export function getDaisDist(x: number, z: number): number {
  return Math.max(Math.abs(x + 72), Math.abs(z));
}

export function isDaisZone(_x: number, _z: number): boolean {
  // Podium removed
  return false;
}

export function getTerrainHeight(x: number, z: number): number {
  if (isIslandTile(x, z)) return DEPLOYMENT_GROUND_Y;
  // Open sky chasm everywhere outside the two circular floating islands
  return 0;
}

interface DioramaCellLayout {
  height: number; // terrain top (2.0 for flat plain/shore, 2.5..7.5 in 0.5 steps for mounds & crags)
  isWaterPool: boolean;
  isDryFissure: boolean;
  isCropRow: boolean;
  cropAlternate: boolean;
}

function inRect(x: number, z: number, x0: number, x1: number, z0: number, z1: number): boolean {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

function moundLift(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  maxLift: number,
  plateauFrac = 0.28,
  noiseAmp = 0.12
): number {
  const nx = (x - cx) / rx;
  const nz = (z - cz) / rz;
  const dist = Math.hypot(nx, nz) + (organicPatch(x + cx * 0.13, z + cz * 0.17, 0.22) - 0.5) * noiseAmp;
  if (dist >= 1.0) return 0;
  if (dist <= plateauFrac) return maxLift;
  const t = 1 - (dist - plateauFrac) / Math.max(0.05, 1 - plateauFrac);
  const smooth = t * t * (3 - 2 * t);
  return Math.round(smooth * maxLift * 2) / 2;
}

function isGameplayPlainTile(x: number, z: number, isEastSide: boolean): boolean {
  if (!isEastSide) {
    // Keep 10x10 Building Area (-72, 0), Deployment Zone, and Bridge Approach completely plain & flat
    if (Math.abs(x + 72) <= 7 && Math.abs(z) <= 7.5) return true;
    if (x >= -64 && x <= -25 && Math.abs(z) <= 14.5) return true;
    if (x >= -72 && x <= -8 && Math.abs(z) <= 7.5) return true;
    return false;
  }
  if (Math.abs(x - 72) <= 7 && Math.abs(z) <= 7) return true;
  if (x >= 8 && x <= 65 && Math.abs(z) <= 14) return true;
  return false;
}

function getDioramaCellLayout(
  x: number,
  z: number,
  isEastSide: boolean,
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): DioramaCellLayout {
  const flat: DioramaCellLayout = {
    height: DEPLOYMENT_GROUND_Y,
    isWaterPool: false,
    isDryFissure: false,
    isCropRow: false,
    cropAlternate: false,
  };
  if (isGameplayPlainTile(x, z, isEastSide) || isRiverBankTile(x, z)) {
    return flat;
  }

  const cx = isEastSide ? ISLAND_EAST_CENTER_X : ISLAND_WEST_CENTER_X;
  const dx = x - cx;
  const distToShore = getCircularIslandRadiusAtAngle(Math.atan2(z, dx), isEastSide) - Math.hypot(dx, z);
  if (distToShore <= 1.75) {
    return flat;
  }

  if (!isEastSide) {
    // Bold organic elevated mounds/hills along North, South, and far-West flanks (gameplay interior stays flat y=2.0)
    let lift = 0;

    if (westBiome === 0) {
      // 0: Olympia — North Acropolis Hill, NE Olive Ridge, SE Amphitheater Bluff, SW Cypress Hill, West Overlook
      lift = Math.max(
        lift,
        moundLift(x, z, -55, -26, 15.5, 10.5, 2.5, 0.36, 0.1),  // y = 4.5 Acropolis plateau
        moundLift(x, z, -29, -23, 10.5, 7.8, 2.0, 0.3, 0.12),   // y = 4.0 NE Ruin hill
        moundLift(x, z, -39, 25, 14.5, 9.8, 2.5, 0.34, 0.1),    // y = 4.5 SE Amphitheater terrace
        moundLift(x, z, -66, 24, 11.5, 8.8, 2.5, 0.28, 0.12),   // y = 4.5 SW Cypress hill
        moundLift(x, z, -82, 0, 6.2, 12.5, 2.0, 0.26, 0.14)     // y = 4.0 Far-west bluff
      );
    } else if (westBiome === 1) {
      // 1: Homestead — keep North & South crop plots flat y = 2.0, raise rolling woodland hills & windmill knoll
      const inNorthFarm = inRect(x, z, -52, -33, -29, -20);
      const inSouthFarm = inRect(x, z, -69, -56, 20, 27);
      if (inNorthFarm || inSouthFarm) {
        return {
          height: DEPLOYMENT_GROUND_Y,
          isWaterPool: false,
          isDryFissure: false,
          isCropRow: true,
          cropAlternate: ((z % 2) + 2) % 2 === 0,
        };
      }
      lift = Math.max(
        lift,
        moundLift(x, z, -66, -24, 12.8, 9.4, 3.0, 0.28, 0.14),  // y = 5.0 NW Woodland hill
        moundLift(x, z, -28, -23, 9.5, 7.8, 2.0, 0.34, 0.1),    // y = 4.0 NE Windmill hill
        moundLift(x, z, -33, 24, 13.5, 9.5, 2.5, 0.3, 0.14),    // y = 4.5 SE Pine ridge
        moundLift(x, z, -73, 21, 9.0, 7.4, 2.0, 0.32, 0.1),     // y = 4.0 SW Cottage rise
        moundLift(x, z, -82, 0, 6.0, 12.0, 2.0, 0.24, 0.14)     // y = 4.0 West orchard bluff
      );
      // Keep barn apron & farm path smoothly leveled around (-42, -31) and (-52, 21)
      if (inRect(x, z, -47, -37, -35, -18) || inRect(x, z, -56, -48, 18, 25)) {
        lift = Math.min(lift, 0.5);
      }
    } else if (westBiome === 2) {
      // 2: Coral Abyss — Sandbar mound under sunken ship + stepped reef shelves & dunes
      lift = Math.max(
        lift,
        moundLift(x, z, -54, -25, 15.0, 9.4, 2.0, 0.4, 0.12),   // y = 4.0 Shipwreck sandbar ridge
        moundLift(x, z, -28, -22, 10.2, 7.6, 2.5, 0.26, 0.16),  // y = 4.5 NE Reef bluff
        moundLift(x, z, -63, 24, 12.6, 9.0, 2.5, 0.32, 0.15),   // y = 4.5 SW Coral shelf
        moundLift(x, z, -38, 25, 11.8, 8.8, 3.0, 0.24, 0.16),   // y = 5.0 SE Reef pinnacle mound
        moundLift(x, z, -82, 0, 6.2, 12.2, 2.0, 0.26, 0.14)     // y = 4.0 West kelp ridge
      );
    } else if (westBiome === 3) {
      // 3: Soul Land — Stepped Spirit Shrine mound, twin rune knolls, ancestral burial mounds
      lift = Math.max(
        lift,
        moundLift(x, z, -52, -26, 14.0, 9.5, 2.5, 0.34, 0.1),   // y = 4.5 North Spirit Shrine hill
        moundLift(x, z, -70, -21, 9.0, 7.4, 2.0, 0.28, 0.14),   // y = 4.0 NW Monolith knoll
        moundLift(x, z, -30, -22, 9.6, 7.6, 2.0, 0.3, 0.14),    // y = 4.0 NE Rune hill
        moundLift(x, z, -62, 24, 12.2, 9.0, 2.5, 0.32, 0.1),    // y = 4.5 SW Ancestral terrace
        moundLift(x, z, -33, 24, 11.5, 8.6, 2.5, 0.28, 0.14),   // y = 4.5 SE Willow mound
        moundLift(x, z, -82, 0, 6.0, 12.0, 2.0, 0.26, 0.12)     // y = 4.0 West mist bluff
      );
    } else {
      // 4: Mystical — Keep interior floor clean flat #8284C9, raise sculpted outer crystal sanctuary terraces
      lift = Math.max(
        lift,
        moundLift(x, z, -53, -26, 15.0, 9.6, 3.0, 0.32, 0.1),   // y = 5.0 North Grand Geode ridge
        moundLift(x, z, -31, -23, 10.6, 7.8, 2.5, 0.3, 0.12),   // y = 4.5 NE Crystal hill
        moundLift(x, z, -66, 24, 12.8, 9.2, 2.5, 0.32, 0.12),   // y = 4.5 SW Crystal terrace
        moundLift(x, z, -36, 25, 13.2, 9.4, 3.0, 0.3, 0.12),    // y = 5.0 SE Crystal crest
        moundLift(x, z, -82, 0, 6.2, 12.4, 2.5, 0.26, 0.12)     // y = 4.5 West crystal ridge
      );
    }

    return { ...flat, height: DEPLOYMENT_GROUND_Y + lift };
  }

  // EAST ISLAND organic stepped crags, volcanic cones & fortified ridges (distinct per biome)
  let eLift = Math.max(
    moundLift(x, z, 48, -27, 18.0, 9.5, 3.0, 0.28, 0.16),
    moundLift(x, z, 65, -26, 11.0, 8.2, 4.0, 0.24, 0.15),
    moundLift(x, z, 28, -25, 9.5, 7.6, 2.5, 0.28, 0.16),
    moundLift(x, z, 46, 26, 17.5, 9.2, 3.0, 0.26, 0.16),
    moundLift(x, z, 64, 24, 10.5, 7.8, 3.5, 0.25, 0.16),
    moundLift(x, z, 27, 24, 9.0, 7.2, 2.0, 0.3, 0.16),
    moundLift(x, z, 82, -11, 5.8, 8.5, 2.5, 0.3, 0.15),
    moundLift(x, z, 82, 11, 5.8, 8.5, 2.5, 0.3, 0.15)
  );
  if (eastBiome === 1) {
    // Iron Bastion: boxy stepped fortress ramparts
    if (inRect(x, z, 34, 62, -31, -21)) eLift = Math.max(eLift, 3.0);
    if (inRect(x, z, 36, 58, 21, 29)) eLift = Math.max(eLift, 3.0);
  } else if (eastBiome === 2) {
    eLift = Math.max(eLift, moundLift(x, z, 66, 24, 9.5, 7.0, 4.5, 0.24, 0.18));
  } else if (eastBiome === 3) {
    eLift = Math.max(eLift, moundLift(x, z, 49, -27, 9.0, 7.0, 5.0, 0.22, 0.15));
  }
  return { ...flat, height: DEPLOYMENT_GROUND_Y + eLift };
}

function pushBlock(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  x: number,
  yBottom: number,
  z: number,
  height: number,
  color: number,
  bucket: VoxelBucket = 'matte',
  sx = 1,
  sz = 1
): void {
  buckets[bucket].push({
    x,
    y: yBottom + height / 2,
    z,
    sx,
    sy: height,
    sz,
    color,
    bucket,
  });
}

// Stored Systema Floating Cubes generator (kept in code for later use, intentionally uncalled)
export function buildStoredSystemaFloatingCubes(
  buckets: Record<VoxelBucket, VoxelInstance[]>
): void {
  const redDeepest = 0x45050d;
  const redDarker = 0x6b0815;
  const redDark = 0x8c0c1e;
  const redCrimson = 0xb51026;
  const redBright = 0xd9162f;
  const redVivid = 0xeb2841;
  const redLight = 0xf54e63;
  const redLighter = 0xff7082;
  const redPale = 0xff94a1;
  const glowRed = 0xff1e38;
  const glowLightRed = 0xff5c70;

  interface FloatingCubeSpec {
    x: number;
    yBottom: number;
    z: number;
    size: number;
    color: number;
    bucket: VoxelBucket;
  }

  const cubes: FloatingCubeSpec[] = [
    { x: 87, yBottom: 7.5, z: 0, size: 9.4, color: redDarker, bucket: 'matte' },
    { x: 83.5, yBottom: 10.2, z: -4.2, size: 7.2, color: redLighter, bucket: 'matte' },
    { x: 90.8, yBottom: 9.0, z: 4.2, size: 7.2, color: redCrimson, bucket: 'matte' },
    { x: 88.2, yBottom: 14.0, z: -1.4, size: 6.2, color: redBright, bucket: 'matte' },
    { x: 84.2, yBottom: 5.8, z: 5.6, size: 6.0, color: redDark, bucket: 'matte' },
    { x: 92.6, yBottom: 11.6, z: -6.0, size: 5.6, color: redDeepest, bucket: 'matte' },
    { x: 81.0, yBottom: 12.6, z: 1.8, size: 5.2, color: redLight, bucket: 'matte' },
    { x: 77.2, yBottom: 7.0, z: -8.6, size: 5.4, color: redCrimson, bucket: 'matte' },
    { x: 78.2, yBottom: 8.8, z: 9.0, size: 5.1, color: redDarker, bucket: 'matte' },
    { x: 95.8, yBottom: 7.8, z: 9.8, size: 5.4, color: redLighter, bucket: 'matte' },
    { x: 96.6, yBottom: 6.8, z: -11.2, size: 5.2, color: redDeepest, bucket: 'matte' },
    { x: 87.5, yBottom: 8.2, z: -12.8, size: 4.8, color: redBright, bucket: 'matte' },
    { x: 86.5, yBottom: 7.8, z: 12.8, size: 5.0, color: redLight, bucket: 'matte' },
    { x: 85.0, yBottom: 16.0, z: -5.0, size: 2.6, color: redLighter, bucket: 'accent' },
    { x: 90.2, yBottom: 15.5, z: 5.0, size: 2.6, color: redDark, bucket: 'accent' },
    { x: 87.0, yBottom: 21.5, z: 0.5, size: 2.3, color: glowRed, bucket: 'emissive' },
    { x: 82.2, yBottom: 16.8, z: 1.5, size: 1.7, color: glowLightRed, bucket: 'emissive' },
    { x: 91.8, yBottom: 16.4, z: -1.8, size: 1.7, color: glowRed, bucket: 'emissive' },
    { x: 74.0, yBottom: 9.2, z: 4.2, size: 3.2, color: redVivid, bucket: 'matte' },
    { x: 75.5, yBottom: 11.6, z: -12.8, size: 3.6, color: redPale, bucket: 'matte' },
  ];

  for (const c of cubes) {
    pushBlock(buckets, c.x, c.yBottom, c.z, c.size, c.color, c.bucket, c.size, c.size);
  }
}

function buildCentralSkyBridge(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  centerZ: number
): void {
  const stoneDark = 0x4f4e49;
  const stoneMid = 0x69675f;
  const stoneLight = 0x87837a;
  const timberDark = 0x4a301c;
  const timber = 0x614026;
  const plankLight = 0xd1a666;
  const plankMid = 0xb88d4e;
  const plankDark = 0x9c733a;
  const ropeRail = 0x8c6c3e;
  const brass = 0xdca84a;
  const torch = 0xffb347;

  // Stepped masonry bridgehead abutments anchored into West (-9.5..-7.5) and East (+7.5..+9.5) cliff edges
  for (const ax of [-9.5, -8.5, -7.5, 7.5, 8.5, 9.5]) {
    for (let dz = -4.5; dz <= 4.5; dz += 1.0) {
      const outer = Math.abs(dz) >= 3.0;
      pushBlock(
        buckets,
        ax,
        0.35,
        centerZ + dz,
        1.9,
        outer ? stoneDark : stoneMid,
        'matte',
        1.0,
        1.0
      );
      if (Math.abs(ax) === 8.5 && Math.abs(dz) <= 2.5) {
        pushBlock(buckets, ax, 2.02, centerZ + dz, 0.22, stoneLight, 'matte', 0.9, 0.9);
      }
    }
  }

  // Timber arch ribs & diagonal cross-trusses bracing beneath the bridge
  for (let bx = -7.0; bx <= 7.0; bx += 1.75) {
    const archH = Math.max(0, 1 - Math.abs(bx) / 8.2) * 0.64;
    const h = 1.45 + Math.abs(bx) * 0.11;
    for (const pz of [-3.9, 0, 3.9]) {
      pushBlock(
        buckets,
        bx,
        0.55,
        centerZ + pz,
        h + archH,
        pz === 0 ? timberDark : timber,
        'matte',
        0.52,
        0.54
      );
    }
    pushBlock(buckets, bx, 0.95 + archH * 0.5, centerZ, 0.34, timberDark, 'matte', 0.44, 7.8);
  }

  // Fine 0.46u alternating arched deck planks spanning x = -8.25..+8.25
  let plankIdx = 0;
  for (let x = -8.25; x <= 8.26; x += 0.5) {
    const archLift = Math.max(0, 1 - Math.abs(x) / 8.3) * 0.66;
    const deckBottom = 2.02 + archLift;
    for (const sz of [-4.0, -1.9, 1.9, 4.0]) {
      pushBlock(buckets, x, deckBottom - 0.24, centerZ + sz, 0.28, timberDark, 'matte', 0.52, 0.48);
    }
    const plankColor =
      plankIdx % 3 === 0 ? plankLight : plankIdx % 3 === 1 ? plankMid : plankDark;
    pushBlock(buckets, x, deckBottom, centerZ, 0.3, plankColor, 'matte', 0.45, 8.6);
    // Brass deck rivets along outer edges
    if (plankIdx % 2 === 0) {
      pushBlock(buckets, x, deckBottom + 0.26, centerZ - 4.05, 0.12, brass, 'accent', 0.2, 0.2);
      pushBlock(buckets, x, deckBottom + 0.26, centerZ + 4.05, 0.12, brass, 'accent', 0.2, 0.2);
    }
    plankIdx++;
  }

  // Double-tier railings, carved bridgehead stone pillars, arch lintels & hanging lanterns
  for (const sideZ of [-4.35, 4.35]) {
    for (let x = -8; x <= 8; x += 0.5) {
      const lift = Math.max(0, 1 - Math.abs(x) / 8.3) * 0.66;
      pushBlock(buckets, x, 2.95 + lift, centerZ + sideZ, 0.18, ropeRail, 'matte', 0.52, 0.24);
      pushBlock(buckets, x, 2.55 + lift, centerZ + sideZ, 0.12, timber, 'matte', 0.52, 0.16);
    }
    for (const postX of [-8, -6, -4, -2, 0, 2, 4, 6, 8]) {
      const lift = Math.max(0, 1 - Math.abs(postX) / 8.3) * 0.66;
      const isEndPost = Math.abs(postX) === 8;
      const isMidPost = postX === 0 || Math.abs(postX) === 4;
      if (isEndPost) {
        pushBlock(buckets, postX, 2.02 + lift, centerZ + sideZ, 0.42, stoneDark, 'matte', 0.92, 0.92);
        pushBlock(buckets, postX, 2.44 + lift, centerZ + sideZ, 1.45, stoneLight, 'matte', 0.68, 0.68);
        pushBlock(buckets, postX, 3.89 + lift, centerZ + sideZ, 0.26, brass, 'accent', 0.78, 0.78);
        pushBlock(buckets, postX, 4.15 + lift, centerZ + sideZ, 0.54, torch, 'emissive', 0.48, 0.48);
        pushBlock(buckets, postX, 4.69 + lift, centerZ + sideZ, 0.2, stoneDark, 'matte', 0.62, 0.62);
      } else {
        pushBlock(
          buckets,
          postX,
          2.18 + lift,
          centerZ + sideZ,
          isMidPost ? 1.15 : 0.92,
          timber,
          'matte',
          0.36,
          0.36
        );
        if (isMidPost) {
          pushBlock(buckets, postX, 3.33 + lift, centerZ + sideZ, 0.2, brass, 'accent', 0.42, 0.42);
          pushBlock(buckets, postX, 3.53 + lift, centerZ + sideZ, 0.34, torch, 'emissive', 0.3, 0.3);
        }
      }
    }
  }
}

function buildFloatingIslandUndersides(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  sides: { west: boolean; east: boolean },
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): void {
  const westUndersideColors: readonly {
    rimEarth: number;
    midRock: number;
    deepStone: number;
    keelRock: number;
    vineCol: number;
    topCol: number;
    shoreRim: number;
  }[] = [
    // 0: Olympia (Rome & Greek)
    {
      rimEarth: 0x9c8868,
      midRock: 0x7a6952,
      deepStone: 0x574b3c,
      keelRock: 0x383028,
      vineCol: 0x5d8e45,
      topCol: 0x6b9e4b,
      shoreRim: 0xe6d8b8,
    },
    // 1: Homestead (Forest & Farms)
    {
      rimEarth: 0x6b4b2e,
      midRock: 0x52483e,
      deepStone: 0x3f3934,
      keelRock: 0x2b2825,
      vineCol: 0x3d823c,
      topCol: 0x4e9c44,
      shoreRim: 0xd9be7a,
    },
    // 2: Coral Abyss (Underwater Reef & Shipwreck)
    {
      rimEarth: 0x2f6b6e,
      midRock: 0x245257,
      deepStone: 0x1a3d42,
      keelRock: 0x11292e,
      vineCol: 0x2ea69a,
      topCol: 0x3b9494,
      shoreRim: 0x9ad1be,
    },
    // 3: Soul Land
    {
      rimEarth: 0x3a4361,
      midRock: 0x2c334d,
      deepStone: 0x20253b,
      keelRock: 0x151929,
      vineCol: 0x63a9e0,
      topCol: 0x354066,
      shoreRim: 0xa9bfd9,
    },
    // 4: Mystical (plain pinkish-bluish + crystals)
    {
      rimEarth: 0x5c5b8f,
      midRock: 0x4b4878,
      deepStone: 0x39365e,
      keelRock: 0x262445,
      vineCol: 0xb88ce8,
      topCol: 0x8284c9,
      shoreRim: 0xcabce3,
    },
  ];

  const eastUndersideColors: readonly {
    rimEarth: number;
    midRock: number;
    deepStone: number;
    keelRock: number;
    vineCol: number;
    topCol: number;
    shoreRim: number;
    spireCol: number;
  }[] = [
    {
      rimEarth: 0x252030,
      midRock: 0x1b1724,
      deepStone: 0x14111c,
      keelRock: 0x0d0b13,
      vineCol: 0x3d1a2c,
      topCol: 0x2b2136,
      shoreRim: 0x451d32,
      spireCol: 0x261a36,
    },
    {
      rimEarth: 0x343844,
      midRock: 0x262a34,
      deepStone: 0x1b1e26,
      keelRock: 0x111319,
      vineCol: 0x4f2424,
      topCol: 0x363e4d,
      shoreRim: 0x592c28,
      spireCol: 0x454e61,
    },
    {
      rimEarth: 0x322142,
      midRock: 0x241831,
      deepStone: 0x191124,
      keelRock: 0x100b17,
      vineCol: 0x5a236b,
      topCol: 0x36274d,
      shoreRim: 0x4d2352,
      spireCol: 0x4c296b,
    },
    {
      rimEarth: 0x332220,
      midRock: 0x251918,
      deepStone: 0x1a1211,
      keelRock: 0x110c0b,
      vineCol: 0x63251b,
      topCol: 0x362b2c,
      shoreRim: 0x5e261f,
      spireCol: 0x3b2524,
    },
    {
      rimEarth: 0x203330,
      midRock: 0x172624,
      deepStone: 0x101c1b,
      keelRock: 0x0a1212,
      vineCol: 0x2a7a63,
      topCol: 0x243b37,
      shoreRim: 0x2e524a,
      spireCol: 0x23453d,
    },
  ];

  const buildCircularStrata = (centerX: number, isEast: boolean) => {
    const wPal = westUndersideColors[westBiome];
    const ePal = eastUndersideColors[eastBiome];
    const rimEarth = isEast ? ePal.rimEarth : wPal.rimEarth;
    const midRock = isEast ? ePal.midRock : wPal.midRock;
    const deepStone = isEast ? ePal.deepStone : wPal.deepStone;
    const keelRock = isEast ? ePal.keelRock : wPal.keelRock;
    const vineCol = isEast ? ePal.vineCol : wPal.vineCol;
    const budCol = isEast
      ? eastBiome === 4
        ? 0x48e5b5
        : 0xff1e38
      : westBiome === 4
        ? 0xe09cff
        : westBiome === 3
          ? 0x7bc8ff
          : westBiome === 2
            ? 0x4df2df
            : 0x7bc950;

    // Hybrid bedrock underside: 2x2 deep inner keel core + crisp 1x1 stepped outer cliff apron
    for (let ox = -42; ox <= 42; ox += 2) {
      const wx = centerX + ox;
      if (isEast ? wx < ISLAND_EAST_MIN_X + 0.5 : wx > ISLAND_WEST_MAX_X - 0.5) continue;
      for (let oz = -42; oz <= 42; oz += 2) {
        const dist = Math.hypot(ox, oz);
        const angle = Math.atan2(oz, ox);
        const localR = getCircularIslandRadiusAtAngle(angle, isEast);
        const normR = dist / localR;
        if (normR > 0.64) continue;

        const cragNoise = hash2d(wx * 0.7, oz * 0.7);
        const taper = Math.pow(Math.max(0.02, 1 - normR * normR * 0.92), 0.74);
        const depth = 1.6 + taper * 9.5 + cragNoise * 2.25;
        const yTop = 1.62;
        const yBottom = Math.max(-11.2, yTop - depth);
        const colHeight = yTop - yBottom;
        const colColor = normR > 0.52 ? midRock : normR > 0.3 ? deepStone : keelRock;

        pushBlock(buckets, wx, yBottom, oz, colHeight, colColor, 'matte', 2, 2);
      }
    }

    for (let ox = -42; ox <= 42; ox++) {
      const wx = centerX + ox;
      if (isEast ? wx < ISLAND_EAST_MIN_X + 0.5 : wx > ISLAND_WEST_MAX_X - 0.5) continue;
      for (let oz = -42; oz <= 42; oz++) {
        const dist = Math.hypot(ox, oz);
        const angle = Math.atan2(oz, ox);
        const localR = getCircularIslandRadiusAtAngle(angle, isEast);
        const normR = dist / localR;
        if (normR <= 0.6 || normR > 0.975) continue;
        // Skip cells already covered by 2x2 inner keel grid (even-aligned cells inside normR <= 0.64)
        const inInnerGrid = Math.abs(ox) % 2 === 0 && Math.abs(oz) % 2 === 0 && normR <= 0.64;
        if (inInnerGrid) continue;

        const cragNoise = hash2d(wx * 0.75, oz * 0.75);
        const ribNoise = hash2d(wx * 1.9, oz * 1.9);
        const taper = Math.pow(Math.max(0.02, 1 - normR * normR * 0.92), 0.74);
        const depth = 1.35 + taper * 9.35 + (normR < 0.78 ? cragNoise * 1.65 : cragNoise * 0.9);
        const yTop = 1.62;
        const yBottom = Math.max(-10.8, yTop - depth);
        const colHeight = yTop - yBottom;
        const colColor = normR > 0.79 ? rimEarth : normR > 0.64 ? midRock : deepStone;

        pushBlock(buckets, wx, yBottom, oz, colHeight, colColor, 'matte', 1, 1);

        // Stratified outer cliff shelves & protruding bedrock ribs
        if (normR > 0.78 && ribNoise > 0.54) {
          const shelfY = yTop - (ribNoise > 0.76 ? 0.85 : 1.45);
          if (shelfY > yBottom + 0.45) {
            pushBlock(buckets, wx, shelfY, oz, 0.36, normR > 0.88 ? midRock : deepStone, 'matte', 1.35, 1.35);
          }
        }
        // Embedded crystal/ore veins peeking out of the lower cliff wall
        if (normR > 0.84 && ribNoise > 0.88) {
          pushBlock(
            buckets,
            wx,
            yTop - 1.05,
            oz,
            0.3,
            budCol,
            isEast || westBiome >= 2 ? 'emissive' : 'accent',
            0.52,
            0.52
          );
        }
      }
    }

    // Asymmetrical 4-tier hanging stalactite crags clustered around the keel
    for (let i = 0; i < 30; i++) {
      const jitter = (hash2d(i * 4.7, isEast ? 19 : 7) - 0.5) * 0.44;
      const a = (i / 30) * Math.PI * 2 + (isEast ? 0.42 : 0.14) + jitter;
      const r = 5 + hash2d(i * 9.1, isEast ? 31 : 13) * 21;
      const sx = centerX + Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      if (isEast ? sx < ISLAND_EAST_MIN_X + 2 : sx > ISLAND_WEST_MAX_X - 2) continue;
      const h = 2.4 + hash2d(i * 3.3, 41) * 2.8;
      const w = 2.6 + hash2d(i * 5.9, 23) * 1.4;
      const baseDrop = -4.6 - (1 - r / 30) * 2.1;
      pushBlock(buckets, sx, baseDrop - h * 0.55, sz, h * 0.55, midRock, 'matte', w, w);
      pushBlock(buckets, sx, baseDrop - h, sz, h * 0.45, deepStone, 'matte', w * 0.72, w * 0.72);
      pushBlock(buckets, sx, baseDrop - h - 1.25, sz, 1.25, keelRock, 'matte', w * 0.44, w * 0.44);
      pushBlock(buckets, sx, baseDrop - h - 1.95, sz, 0.7, keelRock, 'matte', w * 0.22, w * 0.22);
      if (i % 4 === 0) {
        pushBlock(
          buckets,
          sx + 0.45,
          baseDrop - h * 0.62,
          sz - 0.35,
          0.65,
          budCol,
          isEast || westBiome >= 2 ? 'emissive' : 'accent',
          0.42,
          0.42
        );
      }
    }

    // Multi-segment dangling sky-roots, chains & coastal vines staggered around the cliff rim
    for (let i = 0; i < 48; i++) {
      const jitter = (hash2d(i * 6.3, isEast ? 53 : 29) - 0.5) * 0.28;
      const a = (i / 48) * Math.PI * 2 + 0.17 + jitter;
      const localR = getCircularIslandRadiusAtAngle(a, isEast);
      const vx = centerX + Math.cos(a) * (localR - 0.15);
      const vz = Math.sin(a) * (localR - 0.15);
      if (Math.abs(vx) <= 13.5 && Math.abs(vz) <= 7.8) continue;
      const dropH = 1.6 + hash2d(i * 2.7, 67) * 2.6;
      pushBlock(buckets, vx, 1.4 - dropH * 0.55, vz, dropH * 0.55, vineCol, 'sway', 0.44, 0.44);
      pushBlock(buckets, vx + 0.22, 1.4 - dropH, vz - 0.14, dropH * 0.48, vineCol, 'sway', 0.28, 0.28);
      if (i % 3 === 0) {
        pushBlock(
          buckets,
          vx + 0.22,
          1.12 - dropH,
          vz - 0.14,
          0.28,
          budCol,
          isEast || westBiome >= 2 ? 'emissive' : 'sway',
          0.34,
          0.34
        );
      }
    }
  };

  // Small floating satellite islets drifting off the circular shores built from clean 1x1 grid voxels
  type SatelliteShape = 'crescent' | 'tri_lobe' | 'elongated_ridge' | 'split_arch';
  const buildSatelliteIslet = (
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    isEast: boolean,
    shape: SatelliteShape
  ) => {
    const wPal = westUndersideColors[westBiome];
    const ePal = eastUndersideColors[eastBiome];
    const stoneTop = isEast ? ePal.topCol : wPal.topCol;
    const stoneRim = isEast ? ePal.shoreRim : wPal.shoreRim;
    const rockMid = isEast ? ePal.midRock : wPal.rimEarth;
    const rockKeel = isEast ? ePal.keelRock : wPal.keelRock;

    const rScale = radius / 2.4;
    let crownX = cx;
    let crownZ = cz;
    let bestCoreScore = -999;

    const sampleCell = (ox: number, oz: number): number => {
      const u = ox / rScale;
      const w = oz / rScale;
      if (shape === 'crescent') {
        const dir = isEast ? -1 : 1;
        const outer = Math.hypot(u, w);
        const bay = Math.hypot(u - dir * 1.35, w * 0.92);
        if (outer > 3.6 || bay < 2.05) return 0;
        const margin = Math.min(3.6 - outer, bay - 2.05);
        return margin > 0.72 ? 2 : 1;
      }
      if (shape === 'tri_lobe') {
        const d1 = Math.hypot(u + 1.55, w + 0.95);
        const d2 = Math.hypot(u - 1.6, w + 0.25);
        const d3 = Math.hypot(u + 0.15, w - 1.65);
        const dMin = Math.min(d1, d2, d3);
        if (dMin > 1.75) return 0;
        return dMin <= 0.98 ? 2 : 1;
      }
      if (shape === 'elongated_ridge') {
        const wCenter = Math.sin(u * 0.72) * 0.85;
        if (Math.abs(u) > 3.8) return 0;
        const halfW = 1.45 - Math.abs(u) * 0.14;
        const dw = Math.abs(w - wCenter);
        if (dw > halfW) return 0;
        return dw <= halfW * 0.52 && Math.abs(u) <= 2.3 ? 2 : 1;
      }
      // 'split_arch'
      const dWest = Math.hypot((u + 1.65) / 1.55, (w + 0.65) / 1.3);
      const dEast = Math.hypot((u - 1.55) / 1.5, (w - 0.7) / 1.45);
      const bridge = Math.abs(w - u * 0.35) <= 0.65 && Math.abs(u) <= 1.25;
      const dBest = Math.min(dWest, dEast);
      if (dBest <= 1.0) return dBest <= 0.6 ? 2 : 1;
      return bridge ? 1 : 0;
    };

    for (let ox = -4; ox <= 4; ox++) {
      for (let oz = -4; oz <= 4; oz++) {
        const tier = sampleCell(ox, oz);
        if (tier <= 0) continue;

        const vx = cx + ox;
        const vz = cz + oz;
        const keelDepth = tier >= 2 ? 2.15 + ((Math.abs(ox + oz) % 2) * 0.45) : 1.05;
        const keelCol = tier >= 2 ? rockKeel : rockMid;

        // Clean 1x1 voxel column with stepped rocky underside and shore/turf cap
        pushBlock(buckets, vx, cy - keelDepth, vz, keelDepth, keelCol, 'matte', 1, 1);
        pushBlock(buckets, vx, cy, vz, 0.42, stoneRim, 'matte', 1, 1);
        if (tier >= 2) {
          pushBlock(buckets, vx, cy + 0.42, vz, 0.32, stoneTop, 'matte', 1, 1);
          const score = 10 - Math.hypot(ox, oz);
          if (score > bestCoreScore) {
            bestCoreScore = score;
            crownX = vx;
            crownZ = vz;
          }
        }
      }
    }

    const crownY = cy + (bestCoreScore > -999 ? 0.74 : 0.42);

    if (isEast) {
      const eastCoreEmissive = eastBiome === 4 ? 0x48e5b5 : 0xff1e38;
      pushBlock(buckets, crownX, crownY, crownZ, 0.35, ePal.deepStone, 'matte', 1.25, 1.25);
      pushBlock(buckets, crownX, crownY + 0.35, crownZ, 1.45, ePal.spireCol, 'matte', 0.72, 0.72);
      pushBlock(buckets, crownX - 0.55, crownY, crownZ + 0.42, 0.85, ePal.spireCol, 'matte', 0.42, 0.42);
      pushBlock(buckets, crownX, crownY + 1.8, crownZ, 0.55, eastCoreEmissive, 'emissive', 0.48, 0.48);
    } else if (westBiome === 0) {
      // Olympia marble shrine column, step base, amphora & golden brazier
      pushBlock(buckets, crownX, crownY, crownZ, 0.28, 0xd9d0ba, 'matte', 1.3, 1.3);
      pushBlock(buckets, crownX, crownY + 0.28, crownZ, 1.35, 0xf2ede2, 'matte', 0.54, 0.54);
      pushBlock(buckets, crownX, crownY + 1.63, crownZ, 0.22, 0xdca84a, 'accent', 0.66, 0.66);
      pushBlock(buckets, crownX, crownY + 1.85, crownZ, 0.44, 0xffc65c, 'emissive', 0.38, 0.38);
      pushBlock(buckets, crownX + 0.55, crownY, crownZ - 0.35, 0.48, 0xc96c47, 'matte', 0.34, 0.34);
    } else if (westBiome === 1) {
      // Homestead forest canopy tree + bushes
      pushBlock(buckets, crownX, crownY, crownZ, 1.25, 0x6b4728, 'matte', 0.46, 0.46);
      pushBlock(buckets, crownX, crownY + 1.25, crownZ, 0.58, 0x3b8a3e, 'sway', 1.35, 1.35);
      pushBlock(buckets, crownX - 0.65, crownY + 1.3, crownZ + 0.35, 0.52, 0x4b9e4b, 'sway', 0.95, 0.95);
      pushBlock(buckets, crownX + 0.65, crownY + 1.28, crownZ - 0.3, 0.5, 0x5bb854, 'sway', 0.9, 0.9);
      pushBlock(buckets, crownX, crownY + 1.83, crownZ, 0.52, 0x66c456, 'sway', 0.95, 0.95);
      pushBlock(buckets, crownX + 0.55, crownY, crownZ + 0.45, 0.38, 0x4b9e4b, 'sway', 0.48, 0.48);
    } else if (westBiome === 2) {
      // Underwater branching coral, clam & swaying kelp
      pushBlock(buckets, crownX + 0.28, crownY, crownZ - 0.15, 1.65, 0x2ea67a, 'sway', 0.3, 0.3);
      pushBlock(buckets, crownX - 0.28, crownY, crownZ + 0.2, 1.05, 0xff6b8b, 'matte', 0.52, 0.52);
      pushBlock(buckets, crownX - 0.55, crownY + 0.45, crownZ + 0.25, 0.62, 0xff8fa8, 'matte', 0.3, 0.3);
      pushBlock(buckets, crownX, crownY, crownZ, 0.55, 0x4df2df, 'emissive', 0.44, 0.44);
    } else if (westBiome === 3) {
      // Soul Land glowing spirit-wisp obelisk & cairn
      pushBlock(buckets, crownX, crownY, crownZ, 0.3, 0x2c334d, 'matte', 1.05, 1.05);
      pushBlock(buckets, crownX, crownY + 0.3, crownZ, 1.25, 0x3a4361, 'matte', 0.62, 0.62);
      pushBlock(buckets, crownX, crownY + 1.75, crownZ, 0.55, 0x7bc8ff, 'emissive', 0.46, 0.46);
      pushBlock(buckets, crownX - 0.55, crownY, crownZ + 0.35, 0.42, 0x5c6e9e, 'matte', 0.42, 0.42);
    } else {
      // Mystical pinkish-bluish arcane crystal spire
      pushBlock(buckets, crownX, crownY, crownZ, 1.05, 0x5c5b8f, 'matte', 0.72, 0.72);
      pushBlock(buckets, crownX, crownY + 1.05, crownZ, 0.95, 0xe09cff, 'emissive', 0.5, 0.5);
      pushBlock(buckets, crownX + 0.42, crownY + 0.35, crownZ - 0.32, 0.68, 0x8ab8ff, 'emissive', 0.36, 0.36);
      pushBlock(buckets, crownX - 0.38, crownY + 0.25, crownZ + 0.35, 0.54, 0xf282eb, 'emissive', 0.32, 0.32);
    }
  };

  if (sides.west) {
    buildCircularStrata(ISLAND_WEST_CENTER_X, false);
    buildSatelliteIslet(-84, 0.6, -30, 2.4, false, 'crescent');
    buildSatelliteIslet(-21, 0.4, 34, 2.1, false, 'tri_lobe');
    buildSatelliteIslet(-71, 0.35, 36, 1.8, false, 'elongated_ridge');
  }
  if (sides.east) {
    buildCircularStrata(ISLAND_EAST_CENTER_X, true);
    buildSatelliteIslet(84, 0.6, 30, 2.4, true, 'elongated_ridge');
    buildSatelliteIslet(21, 0.4, -34, 2.1, true, 'split_arch');
  }
}

function buildIslandSceneryProps(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  sides: { west: boolean; east: boolean },
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): void {
  const getTerrainSurfaceY = (tx: number, tz: number, isEast: boolean): number => {
    const rx = Math.round(tx);
    const rz = Math.round(tz);
    if (!isIslandTile(rx, rz)) return DEPLOYMENT_GROUND_Y;
    return getDioramaCellLayout(rx, rz, isEast, westBiome, eastBiome).height;
  };
  const getWestTerrainY = (tx: number, tz: number): number => getTerrainSurfaceY(tx, tz, false);
  const getEastTerraceY = (tx: number, tz: number): number => getTerrainSurfaceY(tx, tz, true);

  const getFootprintSupportY = (
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    isEast = false
  ): { minY: number; maxY: number } => {
    let minY = Infinity;
    let maxY = -Infinity;
    const sx = Math.max(1, Math.round(halfW));
    const sz = Math.max(1, Math.round(halfD));
    for (let ox = -sx; ox <= sx; ox++) {
      for (let oz = -sz; oz <= sz; oz++) {
        const h = getTerrainSurfaceY(cx + ox, cz + oz, isEast);
        if (h < minY) minY = h;
        if (h > maxY) maxY = h;
      }
    }
    if (!Number.isFinite(minY)) return { minY: DEPLOYMENT_GROUND_Y, maxY: DEPLOYMENT_GROUND_Y };
    return { minY, maxY };
  };

  const addGrassTuftsAndPebbles = (
    gx: number,
    gz: number,
    _baseY: number,
    grassCol: number,
    pebbleDark: number,
    pebbleLight: number
  ) => {
    const baseY = getWestTerrainY(gx, gz);
    pushBlock(buckets, gx - 0.45, baseY, gz + 0.25, 0.3, grassCol, 'sway', 0.16, 0.16);
    pushBlock(buckets, gx - 0.25, baseY, gz + 0.38, 0.38, grassCol, 'sway', 0.16, 0.16);
    pushBlock(buckets, gx - 0.35, baseY, gz + 0.12, 0.24, grassCol, 'sway', 0.16, 0.16);
    pushBlock(buckets, gx + 0.42, baseY, gz - 0.3, 0.26, pebbleDark, 'matte', 0.48, 0.44);
    pushBlock(buckets, gx + 0.56, baseY + 0.22, gz - 0.26, 0.2, pebbleLight, 'matte', 0.3, 0.3);
    pushBlock(buckets, gx + 0.12, baseY, gz - 0.52, 0.18, pebbleDark, 'matte', 0.28, 0.24);
  };

  const addTreeMound = (tx: number, tz: number, baseY: number, earthCol: number, grassCol: number) => {
    pushBlock(buckets, tx, baseY, tz, 0.3, earthCol, 'matte', 2.2, 2.0);
    pushBlock(buckets, tx + 0.15, baseY + 0.3, tz - 0.1, 0.2, grassCol, 'matte', 1.55, 1.45);
  };

  const addSlenderDioramaTree = (
    tx: number,
    tz: number,
    tall: number,
    trunkCol = 0x5c3c22,
    leafDark = 0x3d8f40,
    leafLight = 0x75cc52,
    baseY = getWestTerrainY(tx, tz)
  ) => {
    const trunkH = tall * 0.54;
    pushBlock(buckets, tx, baseY, tz, 0.25, trunkCol, 'matte', 0.72, 0.72);
    pushBlock(buckets, tx, baseY, tz, trunkH, trunkCol, 'matte', 0.42, 0.42);
    pushBlock(buckets, tx, baseY + trunkH, tz, tall * 0.3, leafDark, 'sway', 1.45, 1.45);
    pushBlock(buckets, tx - 0.35, baseY + trunkH + tall * 0.18, tz + 0.28, tall * 0.24, leafDark, 'sway', 0.95, 0.95);
    pushBlock(buckets, tx + 0.25, baseY + trunkH + tall * 0.3, tz - 0.15, tall * 0.28, leafLight, 'sway', 1.1, 1.1);
  };

  const addIslandTree = (
    tx: number,
    tz: number,
    tall: number,
    trunkCol = 0x6b4728,
    leafDark = 0x39803d,
    leafLight = 0x57b054,
    offsetX = 0.25,
    offsetZ = -0.15,
    baseY = getWestTerrainY(tx, tz)
  ) => {
    const trunkH = tall * 0.56;
    pushBlock(buckets, tx, baseY, tz, 0.28, trunkCol, 'matte', 1.15, 0.52);
    pushBlock(buckets, tx, baseY, tz, 0.28, trunkCol, 'matte', 0.52, 1.15);
    pushBlock(buckets, tx, baseY, tz, trunkH, trunkCol, 'matte', 0.68, 0.68);
    pushBlock(buckets, tx + 0.42, baseY + trunkH * 0.65, tz - 0.25, 0.34, trunkCol, 'matte', 0.85, 0.32);
    pushBlock(buckets, tx, baseY + trunkH, tz, 1.25, leafDark, 'sway', 3.0, 2.9);
    pushBlock(buckets, tx - 0.85, baseY + trunkH + 0.35, tz + 0.55, 0.9, leafDark, 'sway', 1.5, 1.5);
    pushBlock(buckets, tx + offsetX, baseY + trunkH + 1.25, tz + offsetZ, 0.95, leafLight, 'sway', 2.0, 2.0);
    pushBlock(buckets, tx + offsetX * 0.4, baseY + trunkH + 2.05, tz - offsetZ * 0.4, 0.62, leafLight, 'sway', 1.15, 1.15);
  };

  // ==================== 0: OLYMPIA (ROME & GREEK MYTHOLOGY) ====================
  const addGreekTemple = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 4, 3);
    const marbleLight = 0xf4efe4;
    const marbleMid = 0xe3dac7;
    const marbleDark = 0xc4b99f;
    const terracotta = 0xc96c47;
    const roofPeak = 0xa34e2f;
    const goldCol = 0xdca84a;

    // 3-step marble stylobate grounded cleanly on Acropolis mound slope
    const step1H = maxY - minY + 0.34;
    pushBlock(buckets, tx, minY, tz, step1H, marbleDark, 'matte', 8.4, 5.8);
    pushBlock(buckets, tx, minY + step1H, tz, 0.3, marbleMid, 'matte', 7.6, 5.0);
    pushBlock(buckets, tx, minY + step1H + 0.3, tz, 0.28, marbleLight, 'matte', 6.8, 4.3);
    const deckY = minY + step1H + 0.58;

    // Monumental front staircase descending South toward the open courtyard
    for (let s = 0; s < 4; s++) {
      pushBlock(buckets, tx, minY + s * 0.24, tz + 3.25 - s * 0.32, 0.28, marbleMid, 'matte', 3.2 - s * 0.15, 0.55);
    }

    // Inner cella sanctuary, bronze tripod & glowing eternal flame altar
    pushBlock(buckets, tx, deckY, tz, 2.35, marbleMid, 'matte', 3.6, 2.2);
    pushBlock(buckets, tx, deckY + 0.15, tz + 1.12, 1.4, 0x453224, 'matte', 0.85, 0.22);
    pushBlock(buckets, tx, deckY + 0.3, tz + 1.48, 0.55, goldCol, 'accent', 0.92, 0.68);
    pushBlock(buckets, tx, deckY + 0.85, tz + 1.48, 0.52, 0xffc65c, 'emissive', 0.5, 0.5);

    // 10 Fluted Doric perimeter columns (5 front, 5 back) with stepped bases & echinus capitals
    for (const cxOff of [-2.8, -1.4, 0, 1.4, 2.8] as const) {
      for (const czOff of [-1.7, 1.7] as const) {
        pushBlock(buckets, tx + cxOff, deckY, tz + czOff, 0.22, marbleDark, 'matte', 0.72, 0.72);
        pushBlock(buckets, tx + cxOff, deckY + 0.22, tz + czOff, 2.15, marbleLight, 'matte', 0.46, 0.46);
        pushBlock(buckets, tx + cxOff, deckY + 2.37, tz + czOff, 0.24, marbleMid, 'matte', 0.76, 0.76);
      }
    }

    // Architrave, triglyph frieze, triangular pediment & golden acroterion finials
    const roofY = deckY + 2.61;
    pushBlock(buckets, tx, roofY, tz, 0.34, marbleLight, 'matte', 7.2, 4.7);
    for (let fx = -2.8; fx <= 2.85; fx += 0.7) {
      pushBlock(buckets, tx + fx, roofY + 0.18, tz + 2.36, 0.22, 0x3b638f, 'matte', 0.32, 0.14);
      pushBlock(buckets, tx + fx, roofY + 0.18, tz - 2.36, 0.22, 0x3b638f, 'matte', 0.32, 0.14);
    }
    pushBlock(buckets, tx, roofY + 0.34, tz, 0.38, terracotta, 'matte', 6.8, 4.0);
    pushBlock(buckets, tx, roofY + 0.72, tz, 0.38, roofPeak, 'matte', 5.8, 2.6);
    pushBlock(buckets, tx, roofY + 1.1, tz, 0.34, 0x8f4024, 'matte', 5.0, 1.35);
    pushBlock(buckets, tx, roofY + 1.44, tz, 0.26, goldCol, 'accent', 4.8, 0.56);
    pushBlock(buckets, tx - 2.75, roofY + 0.75, tz, 0.42, goldCol, 'accent', 0.42, 0.42);
    pushBlock(buckets, tx + 2.75, roofY + 0.75, tz, 0.42, goldCol, 'accent', 0.42, 0.42);
  };

  const addRomanAqueduct = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 3, 1);
    const travertine = 0xe3dac7;
    const stoneDark = 0xc4b99f;
    const deckY = maxY + 0.25;
    for (const px of [-2.4, -0.8, 0.8, 2.4] as const) {
      pushBlock(buckets, tx + px, minY, tz, deckY - minY + 1.65, stoneDark, 'matte', 0.72, 1.1);
      pushBlock(buckets, tx + px, minY, tz, deckY - minY + 0.25, travertine, 'matte', 0.94, 1.32);
    }
    // Arched bridge lintels between piers + water channel trough + ivy
    for (const ax of [-1.6, 0, 1.6] as const) {
      pushBlock(buckets, tx + ax, deckY + 1.35, tz, 0.38, travertine, 'matte', 1.15, 0.95);
    }
    pushBlock(buckets, tx, deckY + 1.65, tz, 0.45, travertine, 'matte', 6.1, 1.28);
    pushBlock(buckets, tx, deckY + 2.1, tz, 0.22, 0x4ca6c4, 'matte', 5.6, 0.52);
    pushBlock(buckets, tx - 1.2, deckY + 1.1, tz + 0.55, 0.72, 0x5d8c48, 'sway', 0.55, 0.24);
    pushBlock(buckets, tx + 1.5, deckY + 0.85, tz - 0.55, 0.85, 0x4f7d3d, 'sway', 0.48, 0.24);
  };

  const addRomanAmphitheater = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 4, 3);
    const travertine = 0xe3dac7;
    const travertineDark = 0xc4b99f;
    const goldAccent = 0xe8c97a;
    const padH = maxY - minY + 0.24;
    pushBlock(buckets, tx, minY, tz, padH, travertineDark, 'matte', 7.2, 5.2);
    const baseY = minY + padH;
    // Arena mosaic medallion
    pushBlock(buckets, tx, baseY, tz, 0.14, 0xc96c47, 'matte', 4.4, 3.2);
    pushBlock(buckets, tx, baseY + 0.14, tz, 0.1, goldAccent, 'accent', 1.9, 1.4);
    // 3-tier semicircular travertine seating + outer arched ribs
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * 0.06 + (i / 10) * Math.PI * 0.88;
      const bx = tx + Math.cos(a) * 2.85;
      const bz = tz + Math.sin(a) * 2.15;
      pushBlock(buckets, bx, baseY, bz, 0.48, travertine, 'matte', 0.92, 0.88);
      pushBlock(buckets, bx + Math.cos(a) * 0.75, baseY, bz + Math.sin(a) * 0.72, 0.92, travertineDark, 'matte', 0.9, 0.85);
      pushBlock(buckets, bx + Math.cos(a) * 1.42, baseY, bz + Math.sin(a) * 1.35, 1.42, 0xf2ede2, 'matte', 0.78, 0.78);
    }
    // 4 Flanking golden flame obelisks
    for (const fx of [-3.5, 3.5] as const) {
      for (const fz of [-1.2, 1.1] as const) {
        pushBlock(buckets, tx + fx, baseY, tz + fz, 1.25, travertine, 'matte', 0.62, 0.62);
        pushBlock(buckets, tx + fx, baseY + 1.25, tz + fz, 0.18, goldAccent, 'accent', 0.74, 0.74);
        pushBlock(buckets, tx + fx, baseY + 1.43, tz + fz, 0.42, 0xffc65c, 'emissive', 0.4, 0.4);
      }
    }
  };

  const addGreekRuinColumns = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 2, 1);
    const baseH = maxY - minY + 0.28;
    pushBlock(buckets, tx, minY, tz, baseH, 0xc9bfa8, 'matte', 4.4, 2.7);
    const deckY = minY + baseH;
    pushBlock(buckets, tx - 1.3, deckY, tz, 2.6, 0xf2ede2, 'matte', 0.56, 0.56);
    pushBlock(buckets, tx - 0.1, deckY, tz - 0.2, 2.6, 0xebe4d5, 'matte', 0.54, 0.54);
    pushBlock(buckets, tx + 1.25, deckY, tz - 0.25, 1.35, 0xe3dac7, 'matte', 0.56, 0.56);
    pushBlock(buckets, tx - 0.7, deckY + 2.6, tz - 0.1, 0.34, 0xe3dac7, 'matte', 2.25, 0.78);
    pushBlock(buckets, tx + 0.45, deckY, tz + 0.85, 0.48, 0xd9d0ba, 'matte', 1.2, 0.54);
    // Terracotta amphora vase cluster + bronze brazier
    pushBlock(buckets, tx - 2.15, deckY, tz + 0.75, 0.58, 0xc96c47, 'matte', 0.44, 0.44);
    pushBlock(buckets, tx - 1.75, deckY, tz + 0.95, 0.42, 0xa85232, 'matte', 0.34, 0.34);
    pushBlock(buckets, tx + 2.1, deckY, tz + 0.62, 0.78, 0xdca84a, 'accent', 0.52, 0.52);
    pushBlock(buckets, tx + 2.1, deckY + 0.78, tz + 0.62, 0.38, 0xffc65c, 'emissive', 0.36, 0.36);
  };

  const addMarbleStatuePlinth = (tx: number, tz: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, 0.42, 0xc9bfa8, 'matte', 1.6, 1.6);
    pushBlock(buckets, tx, baseY + 0.42, tz, 0.34, 0xe3dac7, 'matte', 1.18, 1.18);
    pushBlock(buckets, tx, baseY + 0.76, tz, 1.1, 0xf2ede2, 'matte', 0.62, 0.58);
    pushBlock(buckets, tx, baseY + 1.86, tz, 0.44, 0xf4efe4, 'matte', 0.42, 0.42);
    pushBlock(buckets, tx + 0.38, baseY + 0.76, tz, 1.65, 0xe8c97a, 'accent', 0.16, 0.16);
    pushBlock(buckets, tx, baseY + 2.3, tz, 0.28, 0xffd275, 'emissive', 0.32, 0.32);
  };

  const addMediterraneanCypress = (tx: number, tz: number, tall: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, tall * 0.26, 0x634427, 'matte', 0.44, 0.44);
    pushBlock(buckets, tx, baseY + tall * 0.26, tz, tall * 0.32, 0x26572b, 'sway', 1.25, 1.25);
    pushBlock(buckets, tx, baseY + tall * 0.58, tz, tall * 0.3, 0x336e36, 'sway', 0.94, 0.94);
    pushBlock(buckets, tx, baseY + tall * 0.88, tz, tall * 0.26, 0x428244, 'sway', 0.64, 0.64);
    pushBlock(buckets, tx, baseY + tall * 1.14, tz, tall * 0.18, 0x549952, 'sway', 0.36, 0.36);
  };

  // ==================== 1: HOMESTEAD (PLAIN FOREST, HOUSES & FARMS) ====================
  const addAncientOak = (tx: number, tz: number, tall: number, crownShiftX: number, crownShiftZ: number) => {
    const baseY = getWestTerrainY(tx, tz);
    addTreeMound(tx, tz, baseY, 0x664526, 0x4ca64a);
    const trunkY = baseY + 0.5;
    pushBlock(buckets, tx, trunkY, tz, 0.38, 0x52341b, 'matte', 1.35, 0.55);
    pushBlock(buckets, tx, trunkY, tz, 0.38, 0x52341b, 'matte', 0.55, 1.35);
    pushBlock(buckets, tx, trunkY, tz, tall * 0.5, 0x5e3c20, 'matte', 0.82, 0.82);
    const canopyY = trunkY + tall * 0.5;
    pushBlock(buckets, tx, canopyY, tz, 1.35, 0x2a692f, 'sway', 3.45, 3.25);
    pushBlock(buckets, tx + crownShiftX, canopyY + 0.65, tz + crownShiftZ, 1.18, 0x3d8c3f, 'sway', 2.45, 2.45);
    pushBlock(buckets, tx - crownShiftX * 0.55, canopyY + 0.45, tz - crownShiftZ * 0.55, 0.95, 0x489e48, 'sway', 1.85, 1.75);
    pushBlock(buckets, tx - crownShiftX * 0.3, canopyY + 1.55, tz - crownShiftZ * 0.25, 0.88, 0x5ec24e, 'sway', 1.55, 1.65);
  };

  const addPineTree = (tx: number, tz: number, tall: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, tall * 0.32, 0x593a1f, 'matte', 0.54, 0.54);
    pushBlock(buckets, tx, baseY + tall * 0.3, tz, tall * 0.28, 0x24542d, 'sway', 2.45, 2.45);
    pushBlock(buckets, tx, baseY + tall * 0.58, tz, tall * 0.28, 0x2f6b36, 'sway', 1.9, 1.9);
    pushBlock(buckets, tx, baseY + tall * 0.86, tz, tall * 0.26, 0x3b803f, 'sway', 1.35, 1.35);
    pushBlock(buckets, tx, baseY + tall * 1.12, tz, tall * 0.22, 0x4d9e4d, 'sway', 0.72, 0.72);
  };

  const addForestLogAndFerns = (tx: number, tz: number, alignX: boolean) => {
    const baseY = getWestTerrainY(tx, tz);
    const sx = alignX ? 2.5 : 0.82;
    const sz = alignX ? 0.82 : 2.5;
    pushBlock(buckets, tx, baseY, tz, 0.58, 0x573a21, 'matte', sx, sz);
    pushBlock(buckets, tx, baseY + 0.15, tz, 0.28, 0x7a5634, 'matte', sx + 0.1, sz * 0.75);
    pushBlock(buckets, tx + 0.35, baseY + 0.58, tz - 0.12, 0.2, 0x4da348, 'sway', sx * 0.65, sz * 0.65);
    pushBlock(buckets, tx - 0.9, baseY, tz + 0.95, 0.48, 0x53a64b, 'sway', 0.9, 0.9);
    pushBlock(buckets, tx - 1.15, baseY, tz + 0.45, 0.38, 0x3f8f41, 'sway', 0.65, 0.65);
    for (const [mx, mz] of [[0.85, 0.75], [1.15, 0.55], [0.65, 1.05]] as const) {
      pushBlock(buckets, tx + mx, baseY, tz + mz, 0.26, 0xead8b5, 'matte', 0.2, 0.2);
      pushBlock(buckets, tx + mx, baseY + 0.26, tz + mz, 0.18, 0xd45b42, 'matte', 0.4, 0.4);
    }
  };

  const addSettlementCottage = (
    tx: number,
    tz: number,
    tall: number,
    roofCol: number,
    roofLight: number,
    wideX: boolean
  ) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 1, 1);
    const bw = wideX ? 2.7 : 2.25;
    const bd = wideX ? 2.15 : 2.55;
    const foundH = maxY - minY + 0.42;
    pushBlock(buckets, tx, minY, tz, foundH, 0x877b68, 'matte', bw, bd);
    const wallY = minY + foundH;
    const wallH = tall * 0.44;
    pushBlock(buckets, tx, wallY, tz, wallH, 0xeadec6, 'matte', bw - 0.3, bd - 0.3);
    // Timber corner posts & door
    for (const cx of [-bw * 0.38, bw * 0.38]) {
      for (const cz of [-bd * 0.38, bd * 0.38]) {
        pushBlock(buckets, tx + cx, wallY, tz + cz, wallH, 0x5c3c22, 'matte', 0.24, 0.24);
      }
    }
    pushBlock(buckets, tx, wallY, tz + bd * 0.42, 0.92, 0x6b4523, 'matte', 0.56, 0.18);
    // Warm glowing window + wooden flowerbox
    const wx = tx + (wideX ? 0.96 : 0);
    const wz = tz + (wideX ? 0 : 0.96);
    pushBlock(buckets, wx, wallY + 0.46, wz, 0.42, 0xffc65c, 'emissive', 0.38, 0.42);
    pushBlock(buckets, wx, wallY + 0.24, wz, 0.2, 0x5c3c22, 'matte', 0.54, 0.54);
    pushBlock(buckets, wx, wallY + 0.42, wz, 0.16, 0xe85c6a, 'sway', 0.42, 0.42);
    // Pitched roof + stone chimney
    const roofBase = wallY + wallH;
    pushBlock(buckets, tx, roofBase, tz, 0.48, roofCol, 'matte', bw + 0.24, bd + 0.24);
    pushBlock(buckets, tx, roofBase + 0.48, tz, 0.44, roofLight, 'matte', bw * 0.72, bd * 0.72);
    pushBlock(buckets, tx, roofBase + 0.92, tz, 0.34, 0x6e3d28, 'matte', bw * 0.38, bd * 0.38);
    pushBlock(buckets, tx - bw * 0.28, roofBase + 0.4, tz - bd * 0.22, 1.15, 0x7d756b, 'matte', 0.44, 0.44);
  };

  const addWindmillTower = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 1, 1);
    const baseH = maxY - minY + 0.48;
    pushBlock(buckets, tx, minY, tz, baseH, 0x7d756b, 'matte', 2.75, 2.75);
    const y0 = minY + baseH;
    pushBlock(buckets, tx, y0, tz, 1.5, 0x998e7c, 'matte', 2.2, 2.2);
    pushBlock(buckets, tx, y0 + 1.5, tz, 1.7, 0xeadec6, 'matte', 1.85, 1.85);
    pushBlock(buckets, tx, y0 + 2.0, tz + 0.96, 0.44, 0xffc65c, 'emissive', 0.42, 0.18);
    pushBlock(buckets, tx, y0 + 3.2, tz, 0.52, 0xa84332, 'matte', 2.15, 2.15);
    pushBlock(buckets, tx, y0 + 3.72, tz, 0.48, 0xc45642, 'matte', 1.35, 1.35);
    // Hub + 4 cross-arms + crisp cream canvas sails facing South toward arena
    const hubY = y0 + 2.75;
    const sailZ = tz + 1.15;
    pushBlock(buckets, tx, hubY, sailZ, 0.38, 0x5c3a21, 'matte', 0.38, 0.55);
    pushBlock(buckets, tx, hubY - 0.14, sailZ + 0.12, 0.22, 0x5c3a21, 'matte', 4.4, 0.2);
    pushBlock(buckets, tx, hubY - 2.15, sailZ + 0.12, 4.4, 0x5c3a21, 'matte', 0.2, 0.2);
    pushBlock(buckets, tx + 1.35, hubY + 0.24, sailZ + 0.16, 0.58, 0xf4efe2, 'sway', 1.45, 0.14);
    pushBlock(buckets, tx - 1.35, hubY - 0.54, sailZ + 0.16, 0.58, 0xf4efe2, 'sway', 1.45, 0.14);
    pushBlock(buckets, tx - 0.34, hubY + 0.7, sailZ + 0.16, 1.35, 0xf4efe2, 'sway', 0.56, 0.14);
    pushBlock(buckets, tx + 0.34, hubY - 1.9, sailZ + 0.16, 1.35, 0xf4efe2, 'sway', 0.56, 0.14);
  };

  const addFarmBarnAndHay = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 2, 1);
    const padH = maxY - minY + 0.38;
    pushBlock(buckets, tx, minY, tz, padH, 0x7d7260, 'matte', 3.7, 3.0);
    const baseY = minY + padH;
    pushBlock(buckets, tx, baseY, tz, 1.95, 0xa84332, 'matte', 3.2, 2.55);
    // Double barn door & white X-brace trim + loft hay door
    pushBlock(buckets, tx, baseY + 0.05, tz + 1.3, 1.25, 0x6b4523, 'matte', 1.2, 0.2);
    pushBlock(buckets, tx, baseY + 1.38, tz + 1.3, 0.45, 0xe6be4c, 'matte', 0.65, 0.22);
    pushBlock(buckets, tx, baseY + 1.95, tz, 0.55, 0x5c3a21, 'matte', 3.55, 2.95);
    pushBlock(buckets, tx, baseY + 2.5, tz, 0.48, 0x754b2c, 'matte', 2.4, 2.3);
    pushBlock(buckets, tx, baseY + 2.98, tz, 0.44, 0x8c5e3a, 'matte', 0.85, 0.85);
    // Tall Farm Silo beside the barn
    pushBlock(buckets, tx - 2.65, minY, tz - 0.3, padH + 2.8, 0x999286, 'matte', 1.45, 1.45);
    pushBlock(buckets, tx - 2.65, minY + padH + 2.8, tz - 0.3, 0.55, 0xb85838, 'matte', 1.55, 1.55);
    // Hay bales, wooden cart & lantern post
    pushBlock(buckets, tx + 2.45, minY, tz + 0.4, 0.7, 0xe6be4c, 'matte', 0.95, 0.85);
    pushBlock(buckets, tx + 2.65, minY + 0.7, tz + 0.25, 0.58, 0xd4a93b, 'matte', 0.74, 0.68);
    pushBlock(buckets, tx + 3.45, minY + 0.25, tz - 0.55, 0.42, 0x6b4523, 'matte', 1.25, 0.88);
    pushBlock(buckets, tx - 2.3, minY, tz + 1.05, 1.35, 0x5c3a21, 'matte', 0.28, 0.28);
    pushBlock(buckets, tx - 2.3, minY + 1.35, tz + 1.05, 0.38, 0xffc65c, 'emissive', 0.4, 0.4);
  };

  const addWhitePicketFence = (fx: number, fz: number, length: number, alongX: boolean) => {
    const fenceCol = 0xf2ede4;
    const posts = Math.max(4, Math.round(length * 1.6));
    const step = length / posts;
    const start = -length / 2;
    for (let i = 0; i <= posts; i++) {
      const off = start + i * step;
      const px = fx + (alongX ? off : 0);
      const pz = fz + (alongX ? 0 : off);
      const py = getWestTerrainY(px, pz);
      pushBlock(buckets, px, py, pz, 0.54, fenceCol, 'matte', 0.18, 0.18);
      if (i < posts) {
        pushBlock(
          buckets,
          px + (alongX ? step * 0.5 : 0),
          py + 0.28,
          pz + (alongX ? 0 : step * 0.5),
          0.11,
          fenceCol,
          'matte',
          alongX ? step + 0.05 : 0.12,
          alongX ? 0.12 : step + 0.05
        );
      }
    }
  };

  const addFarmPlotCrops = (x0: number, x1: number, z0: number, z1: number) => {
    const baseY = DEPLOYMENT_GROUND_Y;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const isWheat = ((cz % 2) + 2) % 2 === 0;
        if (isWheat) {
          pushBlock(buckets, cx - 0.22, baseY, cz - 0.18, 0.58, 0xe8be3f, 'sway', 0.2, 0.2);
          pushBlock(buckets, cx + 0.22, baseY, cz + 0.18, 0.64, 0xf2cf5c, 'sway', 0.2, 0.2);
        } else if ((Math.abs(cx + cz) % 3) === 0) {
          pushBlock(buckets, cx, baseY, cz, 0.36, 0xde722b, 'matte', 0.44, 0.44);
          pushBlock(buckets, cx, baseY + 0.36, cz, 0.16, 0x4ca346, 'sway', 0.16, 0.16);
        } else {
          pushBlock(buckets, cx, baseY, cz, 0.3, 0x5ab84a, 'sway', 0.46, 0.46);
        }
      }
    }
    // Scarecrow standing guard in the middle of the plot
    const sx = Math.round((x0 + x1) * 0.5);
    const sz = Math.round((z0 + z1) * 0.5);
    pushBlock(buckets, sx, baseY, sz, 1.45, 0x6b4523, 'matte', 0.2, 0.2);
    pushBlock(buckets, sx, baseY + 1.05, sz, 0.18, 0x6b4523, 'matte', 1.15, 0.18);
    pushBlock(buckets, sx, baseY + 0.62, sz, 0.65, 0x4a6b8c, 'matte', 0.44, 0.34);
    pushBlock(buckets, sx, baseY + 1.45, sz, 0.34, 0xe6be4c, 'matte', 0.36, 0.36);
    pushBlock(buckets, sx, baseY + 1.79, sz, 0.14, 0xc78f48, 'matte', 0.64, 0.64);
  };

  const addVillageWell = (tx: number, tz: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, 0.22, 0x736d62, 'matte', 2.2, 2.2);
    pushBlock(buckets, tx, baseY + 0.22, tz, 0.62, 0x878074, 'matte', 1.75, 1.75);
    pushBlock(buckets, tx, baseY + 0.84, tz, 0.16, 0x4b7ca6, 'matte', 1.15, 1.15);
    pushBlock(buckets, tx - 0.66, baseY + 0.84, tz, 1.18, 0x6e4a2b, 'matte', 0.26, 0.26);
    pushBlock(buckets, tx + 0.66, baseY + 0.84, tz, 1.18, 0x6e4a2b, 'matte', 0.26, 0.26);
    pushBlock(buckets, tx, baseY + 2.02, tz, 0.42, 0xb85838, 'matte', 1.95, 1.6);
    pushBlock(buckets, tx, baseY + 2.44, tz, 0.3, 0xd16a45, 'matte', 1.35, 1.0);
  };

  // ==================== 2: CORAL ABYSS (UNDERWATER CORALS & SUNKEN SHIP) ====================
  const addSunkenShipwreck = (sx: number, sz: number) => {
    const { minY, maxY } = getFootprintSupportY(sx, sz, 5, 2);
    const hullDark = 0x472d19;
    const hullMid = 0x6b4629;
    const hullLight = 0x875c38;
    const sailTorn = 0xd6ccb6;
    const barnacle = 0x358c7d;

    const sandH = maxY - minY + 0.28;
    pushBlock(buckets, sx, minY, sz, sandH, 0x7cb5a5, 'matte', 11.8, 4.6);
    const baseY = minY + sandH;
    // Stepped keel & main hull
    pushBlock(buckets, sx - 0.5, baseY, sz, 1.35, hullDark, 'matte', 9.0, 3.2);
    pushBlock(buckets, sx - 0.5, baseY + 1.35, sz, 0.24, hullLight, 'matte', 8.4, 2.75);
    // 14 Curved port & starboard hull ribs
    for (let r = -3; r <= 3; r++) {
      pushBlock(buckets, sx - 0.5 + r * 1.25, baseY + 1.48, sz - 1.35, 0.64, hullMid, 'matte', 0.46, 0.32);
      pushBlock(buckets, sx - 0.5 + r * 1.25, baseY + 1.48, sz + 1.35, 0.54, hullMid, 'matte', 0.46, 0.32);
    }
    // Ornate raised stern quarterdeck & glowing cabin windows
    pushBlock(buckets, sx - 3.7, baseY + 1.59, sz, 1.22, hullMid, 'matte', 2.5, 2.85);
    pushBlock(buckets, sx - 3.7, baseY + 2.81, sz, 0.26, hullLight, 'matte', 2.7, 3.05);
    pushBlock(buckets, sx - 4.9, baseY + 1.95, sz - 0.6, 0.44, 0xffc857, 'emissive', 0.24, 0.52);
    pushBlock(buckets, sx - 4.9, baseY + 1.95, sz + 0.6, 0.44, 0xffc857, 'emissive', 0.24, 0.52);
    pushBlock(buckets, sx - 4.95, baseY + 2.95, sz, 0.48, 0xffc857, 'emissive', 0.34, 0.34);
    // Prow figurehead, bowsprit & anchor
    pushBlock(buckets, sx + 4.45, baseY + 0.65, sz, 1.15, hullMid, 'matte', 1.65, 2.0);
    pushBlock(buckets, sx + 5.75, baseY + 1.48, sz, 0.32, hullLight, 'matte', 2.4, 0.42);
    pushBlock(buckets, sx + 4.6, minY, sz + 1.9, 0.42, 0x3b4854, 'matte', 0.85, 0.62);
    // Snapped mainmast & foremast with crow's nests & tattered swaying sails
    pushBlock(buckets, sx + 0.1, baseY + 1.59, sz, 3.85, hullDark, 'matte', 0.52, 0.52);
    pushBlock(buckets, sx + 0.1, baseY + 4.35, sz, 0.34, hullLight, 'matte', 1.35, 1.35);
    pushBlock(buckets, sx + 0.25, baseY + 3.45, sz + 0.4, 0.3, hullMid, 'matte', 0.36, 3.4);
    pushBlock(buckets, sx + 0.48, baseY + 2.35, sz + 0.52, 1.45, sailTorn, 'sway', 0.28, 2.55);
    pushBlock(buckets, sx + 2.55, baseY + 1.59, sz, 2.35, hullDark, 'matte', 0.42, 0.42);
    pushBlock(buckets, sx + 2.68, baseY + 3.05, sz + 0.2, 0.26, hullMid, 'matte', 0.3, 2.2);
    pushBlock(buckets, sx + 2.85, baseY + 2.15, sz + 0.35, 1.05, sailTorn, 'sway', 0.24, 1.65);
    // Barnacles, kelp & overflowing treasure chest spilling gold coins
    pushBlock(buckets, sx - 1.8, baseY + 1.0, sz + 1.65, 0.72, barnacle, 'sway', 0.85, 0.42);
    pushBlock(buckets, sx + 2.1, baseY + 0.45, sz - 1.65, 0.82, 0x2ea67a, 'sway', 0.65, 0.55);
    pushBlock(buckets, sx + 1.95, minY, sz + 2.35, 0.66, 0x5c3a1e, 'matte', 1.15, 0.8);
    pushBlock(buckets, sx + 1.95, minY + 0.66, sz + 2.35, 0.34, 0xffd147, 'emissive', 0.82, 0.52);
    pushBlock(buckets, sx + 2.65, minY, sz + 2.55, 0.22, 0xffd147, 'emissive', 0.42, 0.42);
  };

  const addBranchingCoral = (cx: number, cz: number, scale: number, baseCol: number, tipCol: number) => {
    const baseY = getWestTerrainY(cx, cz);
    pushBlock(buckets, cx, baseY, cz, 0.4 * scale, 0x2b6e70, 'matte', 1.55 * scale, 1.45 * scale);
    pushBlock(buckets, cx, baseY + 0.4 * scale, cz, 1.55 * scale, baseCol, 'matte', 0.52 * scale, 0.52 * scale);
    pushBlock(buckets, cx - 0.58 * scale, baseY + 1.05 * scale, cz + 0.22 * scale, 1.15 * scale, baseCol, 'matte', 0.4 * scale, 0.4 * scale);
    pushBlock(buckets, cx + 0.55 * scale, baseY + 0.92 * scale, cz - 0.25 * scale, 1.05 * scale, baseCol, 'matte', 0.38 * scale, 0.38 * scale);
    pushBlock(buckets, cx + 0.18 * scale, baseY + 1.18 * scale, cz + 0.52 * scale, 0.85 * scale, baseCol, 'matte', 0.34 * scale, 0.34 * scale);
    pushBlock(buckets, cx, baseY + 1.95 * scale, cz, 0.4 * scale, tipCol, 'emissive', 0.46 * scale, 0.46 * scale);
    pushBlock(buckets, cx - 0.58 * scale, baseY + 2.2 * scale, cz + 0.22 * scale, 0.34 * scale, tipCol, 'emissive', 0.36 * scale, 0.36 * scale);
    pushBlock(buckets, cx + 0.55 * scale, baseY + 1.97 * scale, cz - 0.25 * scale, 0.32 * scale, tipCol, 'emissive', 0.34 * scale, 0.34 * scale);
  };

  const addBrainCoral = (cx: number, cz: number, colA: number, colB: number) => {
    const baseY = getWestTerrainY(cx, cz);
    pushBlock(buckets, cx, baseY, cz, 0.72, colA, 'matte', 1.85, 1.7);
    pushBlock(buckets, cx, baseY + 0.72, cz, 0.48, colB, 'matte', 1.22, 1.12);
    pushBlock(buckets, cx - 0.52, baseY + 0.52, cz + 0.45, 0.42, colB, 'matte', 0.65, 0.65);
    pushBlock(buckets, cx + 0.35, baseY + 1.2, cz - 0.2, 0.28, 0x4df2df, 'emissive', 0.38, 0.38);
  };

  const addTubeSpongeCluster = (tx: number, tz: number, colBody: number, colGlow: number) => {
    const baseY = getWestTerrainY(tx, tz);
    for (const [ox, oz, h, w] of [
      [0, 0, 1.35, 0.38],
      [-0.42, 0.28, 0.95, 0.32],
      [0.38, -0.22, 1.12, 0.34],
      [0.12, 0.42, 0.72, 0.28],
    ] as const) {
      pushBlock(buckets, tx + ox, baseY, tz + oz, h, colBody, 'matte', w, w);
      pushBlock(buckets, tx + ox, baseY + h, tz + oz, 0.16, colGlow, 'emissive', w * 0.72, w * 0.72);
    }
  };

  const addCoralSeaArch = (ax: number, az: number) => {
    const { minY, maxY } = getFootprintSupportY(ax, az, 2, 1);
    const pierH = maxY - minY + 2.45;
    pushBlock(buckets, ax - 1.65, minY, az, pierH, 0x2b6e70, 'matte', 1.15, 1.25);
    pushBlock(buckets, ax + 1.65, minY, az, pierH, 0x2b6e70, 'matte', 1.15, 1.25);
    pushBlock(buckets, ax, minY + pierH, az, 0.68, 0x489c98, 'matte', 4.35, 1.15);
    pushBlock(buckets, ax, minY + pierH + 0.68, az, 0.42, 0xff6b8b, 'matte', 2.45, 0.85);
    pushBlock(buckets, ax - 1.1, minY + pierH + 0.68, az + 0.25, 0.52, 0x4df2df, 'emissive', 0.42, 0.42);
  };

  const addKelpForestCluster = (kx: number, kz: number, tall: number) => {
    const baseY = getWestTerrainY(kx, kz);
    const offsets = [
      [-0.45, -0.35, 1.0, 0x238c67],
      [0.42, -0.15, 0.84, 0x32b582],
      [-0.1, 0.45, 0.72, 0x2ea67a],
      [0.25, 0.35, 0.58, 0x3ec48e],
    ] as const;
    for (const [ox, oz, scaleH, col] of offsets) {
      pushBlock(buckets, kx + ox, baseY, kz + oz, tall * scaleH, col, 'sway', 0.3, 0.3);
      pushBlock(buckets, kx + ox + 0.14, baseY + tall * scaleH * 0.45, kz + oz, 0.3, 0x4ad49a, 'sway', 0.56, 0.24);
      pushBlock(buckets, kx + ox - 0.14, baseY + tall * scaleH * 0.78, kz + oz, 0.28, 0x62e3ad, 'sway', 0.52, 0.24);
    }
  };

  const addGiantClamPearl = (cx: number, cz: number) => {
    const baseY = getWestTerrainY(cx, cz);
    pushBlock(buckets, cx, baseY, cz, 0.34, 0xd9d0bc, 'matte', 1.65, 1.3);
    pushBlock(buckets, cx, baseY + 0.34, cz - 0.48, 0.78, 0xebe3d3, 'matte', 1.5, 0.34);
    pushBlock(buckets, cx, baseY + 0.34, cz + 0.08, 0.46, 0xb5fbff, 'emissive', 0.46, 0.46);
    pushBlock(buckets, cx + 0.95, baseY, cz + 0.55, 0.16, 0xff8c42, 'matte', 0.52, 0.2);
    pushBlock(buckets, cx + 0.95, baseY, cz + 0.55, 0.16, 0xff8c42, 'matte', 0.2, 0.52);
  };

  // ==================== 3: SOUL LAND (SPIRIT TORII, MONOLITHS & WISPS) ====================
  const addSoulMonolith = (tx: number, tz: number, tall: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, 0.45, 0x2c3454, 'matte', 1.85, 1.85);
    pushBlock(buckets, tx, baseY + 0.45, tz, tall * 0.62, 0x44507a, 'matte', 0.94, 0.94);
    pushBlock(buckets, tx, baseY + 0.45 + tall * 0.28, tz + 0.48, 0.56, 0x7bc8ff, 'emissive', 0.24, 0.14);
    pushBlock(buckets, tx, baseY + 0.45 + tall * 0.62, tz, 0.26, 0x9ab8e0, 'accent', 1.24, 1.24);
    pushBlock(buckets, tx, baseY + 1.05 + tall * 0.62, tz, 0.65, 0x7bc8ff, 'emissive', 0.64, 0.64);
    pushBlock(buckets, tx - 0.72, baseY + 0.9 + tall * 0.35, tz + 0.45, 0.48, 0x9cd4ff, 'emissive', 0.24, 0.24);
  };

  const addSpiritTorii = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 2, 1);
    const baseH = maxY - minY + 0.32;
    pushBlock(buckets, tx, minY, tz, baseH, 0x262d47, 'matte', 4.4, 2.2);
    const deckY = minY + baseH;
    // Stepped stone stair approach descending South
    for (let s = 0; s < 3; s++) {
      pushBlock(buckets, tx, minY + s * 0.22, tz + 1.45 - s * 0.3, 0.24, 0x44507a, 'matte', 2.2, 0.46);
    }
    // Twin pillars + collar bases + double curved kasagi lintels + shimenawa
    pushBlock(buckets, tx - 1.25, deckY, tz, 0.4, 0x1d2338, 'matte', 0.88, 0.88);
    pushBlock(buckets, tx + 1.25, deckY, tz, 0.4, 0x1d2338, 'matte', 0.88, 0.88);
    pushBlock(buckets, tx - 1.25, deckY + 0.4, tz, 2.75, 0x353f66, 'matte', 0.58, 0.58);
    pushBlock(buckets, tx + 1.25, deckY + 0.4, tz, 2.75, 0x353f66, 'matte', 0.58, 0.58);
    pushBlock(buckets, tx, deckY + 2.35, tz, 0.32, 0x44507a, 'matte', 3.15, 0.52);
    pushBlock(buckets, tx, deckY + 3.05, tz, 0.38, 0x5c6e9e, 'matte', 3.75, 0.84);
    pushBlock(buckets, tx - 1.95, deckY + 3.22, tz, 0.26, 0x7bc8ff, 'emissive', 0.36, 0.56);
    pushBlock(buckets, tx + 1.95, deckY + 3.22, tz, 0.26, 0x7bc8ff, 'emissive', 0.36, 0.56);
    pushBlock(buckets, tx, deckY + 2.68, tz, 0.4, 0x7bc8ff, 'emissive', 0.46, 0.58);
  };

  const addSoulBrazier = (tx: number, tz: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, 0.32, 0x242b47, 'matte', 1.15, 1.15);
    pushBlock(buckets, tx, baseY + 0.32, tz, 0.72, 0x3a4361, 'matte', 0.54, 0.54);
    pushBlock(buckets, tx, baseY + 1.04, tz, 0.48, 0x7bc8ff, 'emissive', 0.52, 0.52);
    pushBlock(buckets, tx, baseY + 1.52, tz, 0.22, 0x5c6e9e, 'matte', 0.96, 0.96);
  };

  const addWeepingSpiritWillow = (tx: number, tz: number, tall: number) => {
    const baseY = getWestTerrainY(tx, tz);
    pushBlock(buckets, tx, baseY, tz, 0.3, 0x626b85, 'matte', 1.25, 0.52);
    pushBlock(buckets, tx, baseY, tz, 0.3, 0x626b85, 'matte', 0.52, 1.25);
    const trunkH = tall * 0.58;
    pushBlock(buckets, tx, baseY, tz, trunkH, 0x7b86a3, 'matte', 0.68, 0.68);
    const topY = baseY + trunkH;
    pushBlock(buckets, tx, topY, tz, 1.15, 0x4b74a8, 'sway', 3.0, 2.9);
    pushBlock(buckets, tx + 0.2, topY + 1.15, tz - 0.15, 0.78, 0x89c4f7, 'sway', 2.0, 1.9);
    // Cascading weeping cyan willow tendrils
    for (const [wx, wz, drop] of [
      [-1.15, 0.55, 1.25],
      [1.1, 0.45, 1.35],
      [-0.55, -1.05, 1.15],
      [0.65, -0.95, 1.2],
      [0.05, 1.15, 1.3],
    ] as const) {
      pushBlock(buckets, tx + wx, topY - drop, tz + wz, drop + 0.15, 0x7bc8ff, 'sway', 0.26, 0.26);
    }
    pushBlock(buckets, tx - 0.9, baseY + 0.9, tz + 0.9, 0.3, 0x9cd4ff, 'emissive', 0.28, 0.28);
  };

  const addBoneSlateCairn = (cx: number, cz: number) => {
    const baseY = getWestTerrainY(cx, cz);
    pushBlock(buckets, cx, baseY, cz, 0.4, 0x353f66, 'matte', 1.3, 1.2);
    pushBlock(buckets, cx + 0.08, baseY + 0.4, cz - 0.06, 0.36, 0x566594, 'matte', 0.88, 0.88);
    pushBlock(buckets, cx - 0.04, baseY + 0.76, cz + 0.04, 0.32, 0x9ab8e0, 'matte', 0.54, 0.54);
    pushBlock(buckets, cx, baseY + 1.08, cz, 0.28, 0x7bc8ff, 'emissive', 0.3, 0.3);
  };

  // ==================== 4: MYSTICAL (BUNCH OF CRYSTALS ON PLAIN PINKISH-BLUISH) ====================
  const addMysticalCrystalCluster = (tx: number, tz: number, tall: number, pinkPrimary: boolean) => {
    const baseY = getWestTerrainY(tx, tz);
    const colA = pinkPrimary ? 0xe09cff : 0x8ab8ff;
    const colB = pinkPrimary ? 0x8ab8ff : 0xe09cff;
    pushBlock(buckets, tx, baseY, tz, 0.46, 0x5c5b8f, 'matte', 2.05, 1.9);
    // Faceted stepped crystal core + tapering tip
    pushBlock(buckets, tx - 0.15, baseY + 0.46, tz + 0.1, tall * 0.68, colA, 'emissive', 0.82, 0.82);
    pushBlock(buckets, tx - 0.15, baseY + 0.46 + tall * 0.68, tz + 0.1, tall * 0.24, 0xf2b5ff, 'emissive', 0.46, 0.46);
    pushBlock(buckets, tx + 0.68, baseY + 0.42, tz - 0.45, tall * 0.54, colB, 'emissive', 0.54, 0.54);
    pushBlock(buckets, tx - 0.65, baseY + 0.38, tz - 0.52, tall * 0.4, 0xb89eff, 'emissive', 0.42, 0.42);
    pushBlock(buckets, tx + 0.32, baseY + 0.32, tz + 0.62, tall * 0.32, colA, 'emissive', 0.36, 0.36);
  };

  const addGrandCrystalSpire = (tx: number, tz: number, tall: number, pinkCore: boolean) => {
    const baseY = getWestTerrainY(tx, tz);
    const coreCol = pinkCore ? 0xf282eb : 0x7eaaff;
    const tipCol = pinkCore ? 0xffb8fc : 0xb3d4ff;
    const sideColA = pinkCore ? 0x8ab8ff : 0xe09cff;
    const sideColB = 0xb89eff;
    pushBlock(buckets, tx, baseY, tz, 0.56, 0x4b4878, 'matte', 3.0, 2.8);
    pushBlock(buckets, tx, baseY + 0.56, tz, tall * 0.72, coreCol, 'emissive', 1.15, 1.15);
    pushBlock(buckets, tx, baseY + 0.56 + tall * 0.72, tz, tall * 0.24, tipCol, 'emissive', 0.74, 0.74);
    pushBlock(buckets, tx, baseY + 0.56 + tall * 0.96, tz, tall * 0.16, 0xffffff, 'emissive', 0.38, 0.38);
    pushBlock(buckets, tx - 0.98, baseY + 0.48, tz + 0.42, tall * 0.66, sideColA, 'emissive', 0.7, 0.7);
    pushBlock(buckets, tx + 0.95, baseY + 0.45, tz - 0.38, tall * 0.56, sideColB, 'emissive', 0.62, 0.62);
    pushBlock(buckets, tx + 0.25, baseY + 0.4, tz + 0.98, tall * 0.44, sideColA, 'emissive', 0.5, 0.5);
    pushBlock(buckets, tx - 0.45, baseY + 0.36, tz - 0.92, tall * 0.38, coreCol, 'emissive', 0.44, 0.44);
  };

  const addSmallCrystalShardBed = (tx: number, tz: number, pinkPrimary: boolean) => {
    const baseY = getWestTerrainY(tx, tz);
    const c1 = pinkPrimary ? 0xe09cff : 0x8ab8ff;
    const c2 = pinkPrimary ? 0x99b8ff : 0xf282eb;
    pushBlock(buckets, tx, baseY, tz, 0.26, 0x5c5b8f, 'matte', 1.38, 1.28);
    pushBlock(buckets, tx - 0.32, baseY + 0.26, tz + 0.18, 0.95, c1, 'emissive', 0.4, 0.4);
    pushBlock(buckets, tx + 0.35, baseY + 0.22, tz - 0.22, 0.72, c2, 'emissive', 0.34, 0.34);
    pushBlock(buckets, tx + 0.05, baseY + 0.22, tz + 0.42, 0.52, c1, 'emissive', 0.26, 0.26);
  };

  const addMysticalBlossomTree = (tx: number, tz: number, tall: number, pinkHeavy: boolean) => {
    const baseY = getWestTerrainY(tx, tz);
    const c1 = pinkHeavy ? 0xd99be0 : 0x8da7ed;
    const c2 = pinkHeavy ? 0x9aa8f0 : 0xe6a8eb;
    addTreeMound(tx, tz, baseY, 0x5c5b8f, 0x9c98d4);
    const trunkY = baseY + 0.5;
    pushBlock(buckets, tx, trunkY, tz, tall * 0.56, 0x595e82, 'matte', 0.68, 0.68);
    pushBlock(buckets, tx, trunkY + tall * 0.56, tz, 1.3, c1, 'sway', 3.1, 2.9);
    pushBlock(buckets, tx + 0.35, trunkY + tall * 0.56 + 1.3, tz - 0.25, 0.9, c2, 'sway', 2.05, 2.15);
    pushBlock(buckets, tx - 0.7, baseY, tz + 0.65, 0.48, 0xc89eff, 'emissive', 0.38, 0.38);
    pushBlock(buckets, tx + 0.65, baseY, tz - 0.55, 0.38, 0x8ab8ff, 'emissive', 0.3, 0.3);
  };

  const addMysticalShrineGate = (tx: number, tz: number, tall: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 2, 1);
    const padH = maxY - minY + 0.34;
    pushBlock(buckets, tx, minY, tz, padH, 0x4b4878, 'matte', 3.4, 1.8);
    const baseY = minY + padH;
    pushBlock(buckets, tx - 1.05, baseY, tz, tall * 0.84, 0x62649c, 'matte', 0.68, 0.68);
    pushBlock(buckets, tx + 1.05, baseY, tz, tall * 0.84, 0x6c6ea8, 'matte', 0.68, 0.68);
    pushBlock(buckets, tx, baseY + tall * 0.84, tz, 0.4, 0xa89ee0, 'accent', 2.95, 0.86);
    pushBlock(buckets, tx, baseY + tall * 1.02, tz, 0.58, 0xf282eb, 'emissive', 0.48, 0.48);
    pushBlock(buckets, tx, baseY + tall * 0.44, tz, 0.62, 0xe09cff, 'emissive', 0.48, 0.48);
  };

  const addAstralObservatory = (tx: number, tz: number) => {
    const { minY, maxY } = getFootprintSupportY(tx, tz, 2, 2);
    const padH = maxY - minY + 0.36;
    pushBlock(buckets, tx, minY, tz, padH, 0x4b4878, 'matte', 3.6, 3.6);
    const deckY = minY + padH;
    pushBlock(buckets, tx, deckY, tz, 0.32, 0x6c6ea8, 'matte', 2.6, 2.6);
    pushBlock(buckets, tx, deckY + 0.32, tz, 0.14, 0xa89ee0, 'accent', 1.65, 1.65);
    pushBlock(buckets, tx, deckY + 0.85, tz, 0.72, 0x8ab8ff, 'emissive', 0.66, 0.66);
    for (const [px, pz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const) {
      pushBlock(buckets, tx + px, deckY + 0.32, tz + pz, 1.15, 0x5c5b8f, 'matte', 0.34, 0.34);
      pushBlock(buckets, tx + px, deckY + 1.47, tz + pz, 0.3, 0xe09cff, 'emissive', 0.28, 0.28);
    }
  };

  const addFloatingCrystalPlinth = (fx: number, baseY: number, fz: number, radius: number, pinkPrimary: boolean) => {
    const colCrystal = pinkPrimary ? 0xe09cff : 0x8ab8ff;
    const colCrystal2 = pinkPrimary ? 0x8ab8ff : 0xe09cff;
    pushBlock(buckets, fx, baseY - 0.9, fz, 0.9, 0x4b4878, 'matte', radius * 1.15, radius * 1.15);
    pushBlock(buckets, fx, baseY - 1.55, fz, 0.65, 0x39365e, 'matte', radius * 0.62, radius * 0.62);
    pushBlock(buckets, fx, baseY - 2.05, fz, 0.5, 0x262445, 'matte', radius * 0.32, radius * 0.32);
    pushBlock(buckets, fx, baseY, fz, 0.4, 0xa59fd6, 'matte', radius * 1.75, radius * 1.65);
    pushBlock(buckets, fx - 0.2, baseY + 0.4, fz + 0.1, 2.05, colCrystal, 'emissive', 0.66, 0.66);
    pushBlock(buckets, fx + 0.55, baseY + 0.4, fz - 0.35, 1.3, colCrystal2, 'emissive', 0.44, 0.44);
    pushBlock(buckets, fx - 0.55, baseY + 0.4, fz - 0.4, 0.85, 0xb89eff, 'emissive', 0.34, 0.34);
  };

  const addCoastalRock = (rx: number, rz: number, size: number, isEast: boolean) => {
    const baseY = getTerrainSurfaceY(rx, rz, isEast);
    const baseCol = isEast
      ? eastBiome === 1
        ? 0x2e3542
        : eastBiome === 2
          ? 0x2a1c38
          : eastBiome === 3
            ? 0x2d2120
            : eastBiome === 4
              ? 0x1a2e29
              : 0x20182b
      : westBiome === 0
        ? 0xb8af96
        : westBiome === 1
          ? 0x626959
          : westBiome === 2
            ? 0x2a696b
            : westBiome === 3
              ? 0x3a4361
              : 0x62649c;
    const capCol = isEast
      ? eastBiome === 1
        ? 0x454f61
        : eastBiome === 2
          ? 0x452b5c
          : eastBiome === 3
            ? 0x4a312c
            : eastBiome === 4
              ? 0x2b4a42
              : 0x37223d
      : westBiome === 0
        ? 0xe3dac7
        : westBiome === 1
          ? 0x7c8f68
          : westBiome === 2
            ? 0x68b5a8
            : westBiome === 3
              ? 0x7084ab
              : 0xa59fd6;
    pushBlock(buckets, rx, baseY, rz, size * 0.65, baseCol, 'matte', size * 1.38, size * 1.18);
    pushBlock(buckets, rx + 0.18, baseY + size * 0.65, rz - 0.12, size * 0.45, capCol, 'matte', size * 0.78, size * 0.72);
    pushBlock(buckets, rx - size * 0.55, baseY, rz + size * 0.38, size * 0.35, baseCol, 'matte', size * 0.56, size * 0.52);
  };

  if (sides.west) {
    // Landmarks clustered cleanly along North (z < -16), South (z > 16), & far-West flanks (gameplay interior stays flat y=2.0)
    if (westBiome === 0) {
      // 0: Olympia (Rome & Greek Mythology)
      addGreekTemple(-55, -27);
      addRomanAqueduct(-28, -22);
      addGreekRuinColumns(-36, -29);
      addMarbleStatuePlinth(-69, -22);
      addMarbleStatuePlinth(-43, -21);
      addRomanAmphitheater(-39, 26);
      addGreekRuinColumns(-67, 24);
      addMarbleStatuePlinth(-25, 22);
      addMarbleStatuePlinth(-56, 22);
      addMediterraneanCypress(-66, -28, 3.8);
      addMediterraneanCypress(-46, -29, 3.5);
      addMediterraneanCypress(-23, -22, 3.2);
      addMediterraneanCypress(-73, 19, 3.5);
      addMediterraneanCypress(-52, 28, 3.4);
      addMediterraneanCypress(-30, 31, 3.1);
      addIslandTree(-82, -8, 2.8, 0x634427, 0x5d8c48, 0x87ab68, -0.25, 0.2);
      addIslandTree(-82, 8, 2.6, 0x634427, 0x5d8c48, 0x87ab68, 0.2, 0.2);
      addIslandTree(-29, 29, 2.6, 0x634427, 0x5d8c48, 0x87ab68, 0.2, -0.25);
      for (const [gx, gz] of [
        [-62, -21],
        [-47, -23],
        [-34, -27],
        [-22, -25],
        [-58, 22],
        [-46, 21],
        [-31, 21],
        [-63, 29],
      ] as const) {
        addGrassTuftsAndPebbles(gx, gz, DEPLOYMENT_GROUND_Y, 0x6ea64d, 0xc9bfa8, 0xf2ede2);
      }
      for (const [rx, rz, sz] of [
        [-75, -24, 1.15],
        [-50, -35, 1.2],
        [-22, -19, 1.0],
        [-73, 28, 1.1],
        [-47, 35, 1.1],
        [-83, 0, 1.05],
      ] as const) {
        addCoastalRock(rx, rz, sz, false);
      }
    } else if (westBiome === 1) {
      // 1: Homestead (Plain Forest, Houses & Flat Farms)
      addFarmBarnAndHay(-42, -31);
      addWindmillTower(-28, -23);
      addSettlementCottage(-33, -20, 2.9, 0xb85838, 0xd16a45, true);
      addSettlementCottage(-60, 22, 3.0, 0x4a6b8c, 0x6389b0, false);
      addSettlementCottage(-73, 21, 2.9, 0xa87638, 0xc78f48, false);
      addVillageWell(-52, 21);
      // White picket fences & dense farm crops bordering flat North & South farm plots
      addWhitePicketFence(-42.5, -19.2, 18.0, true);
      addWhitePicketFence(-52.8, -24.5, 9.5, false);
      addWhitePicketFence(-62.5, 19.2, 13.0, true);
      addFarmPlotCrops(-51, -34, -28, -21);
      addFarmPlotCrops(-68, -57, 21, 26);
      // Woodland forest cluster on NW hill, SE pine knoll & far-West orchard bluff
      addAncientOak(-68, -24, 3.5, -0.35, 0.25);
      addAncientOak(-60, -27, 3.2, 0.4, -0.25);
      addPineTree(-75, -19, 3.5);
      addPineTree(-64, -21, 3.2);
      addSlenderDioramaTree(-56, -24, 2.9);
      addAncientOak(-32, 24, 3.3, -0.3, -0.25);
      addPineTree(-24, 21, 3.3);
      addPineTree(-29, 29, 3.1);
      addSlenderDioramaTree(-42, 26, 2.9);
      addIslandTree(-82, 8, 2.9, 0x5c3c22, 0x2f7533, 0x4ca64a, 0.2, 0.25);
      addIslandTree(-82, -7, 2.8, 0x5c3c22, 0x3b8a3e, 0x66c456, -0.2, -0.2);
      addForestLogAndFerns(-71, -26, true);
      addForestLogAndFerns(-37, 23, false);
      for (const [gx, gz] of [
        [-66, -28],
        [-56, -21],
        [-24, -23],
        [-47, 24],
        [-28, 27],
        [-68, 28],
        [-80, 0],
      ] as const) {
        addGrassTuftsAndPebbles(gx, gz, DEPLOYMENT_GROUND_Y, 0x5bb84a, 0x8a8b8f, 0xb0b2b8);
      }
      for (const [rx, rz, sz] of [
        [-76, -23, 1.15],
        [-49, -35, 1.15],
        [-21, -21, 1.0],
        [-70, 30, 1.1],
        [-38, 34, 1.05],
      ] as const) {
        addCoastalRock(rx, rz, sz, false);
      }
    } else if (westBiome === 2) {
      // 2: Coral Abyss (Underwater Reef & Sunken Ship)
      addSunkenShipwreck(-54, -25);
      addCoralSeaArch(-38, 25);
      addBranchingCoral(-31, -23, 1.38, 0xff6b8b, 0xffa8be);
      addBranchingCoral(-25, -20, 1.15, 0xff8c42, 0xffc778);
      addBranchingCoral(-69, -22, 1.28, 0xb87bff, 0xe2b8ff);
      addBranchingCoral(-44, 24, 1.45, 0xff6b8b, 0xffa8be);
      addBranchingCoral(-63, 24, 1.35, 0x2eb8b8, 0x4df2df);
      addBranchingCoral(-28, 23, 1.22, 0xff8c42, 0xffd082);
      addBrainCoral(-48, 21, 0xd4639e, 0xff9ec8);
      addBrainCoral(-69, 21, 0x4aa89c, 0x7ae3d3);
      addBrainCoral(-41, -22, 0xe89c48, 0xffcf78);
      addTubeSpongeCluster(-59, 26, 0x9b5de5, 0xe09cff);
      addTubeSpongeCluster(-35, -26, 0xff7082, 0xffc65c);
      addTubeSpongeCluster(-82, -4, 0x2eb8b8, 0x4df2df);
      addGiantClamPearl(-34, 26);
      addGiantClamPearl(-66, -26);
      addKelpForestCluster(-74, -18, 3.6);
      addKelpForestCluster(-29, -27, 3.8);
      addKelpForestCluster(-56, 27, 3.7);
      addKelpForestCluster(-34, 21, 3.4);
      addKelpForestCluster(-72, 25, 3.5);
      addKelpForestCluster(-82, 8, 3.4);
      for (const [gx, gz] of [
        [-63, -21],
        [-37, -21],
        [-51, 26],
        [-45, 28],
        [-24, 21],
        [-79, 2],
      ] as const) {
        addGrassTuftsAndPebbles(gx, gz, DEPLOYMENT_GROUND_Y, 0x3ec48e, 0x2b6e70, 0x89c4b4);
      }
      for (const [rx, rz, sz] of [
        [-75, -22, 1.15],
        [-44, -35, 1.2],
        [-22, -19, 1.0],
        [-70, 29, 1.1],
        [-49, 34, 1.15],
      ] as const) {
        addCoastalRock(rx, rz, sz, false);
      }
    } else if (westBiome === 3) {
      // 3: Soul Land (Spirit Torii, Ancestral Pavilion, Willows & Wisps)
      addSpiritTorii(-52, -26);
      addSpiritTorii(-62, 24);
      // Multi-tiered Ancestral Spirit Shrine Pavilion on NE-North terrace (-40, -25)
      const { minY: pavMinY, maxY: pavMaxY } = getFootprintSupportY(-40, -25, 2, 2, false);
      const pavDeckY = pavMinY + (pavMaxY - pavMinY + 0.45);
      pushBlock(buckets, -40, pavMinY, -25, pavDeckY - pavMinY, 0x2c334d, 'matte', 4.4, 4.4);
      for (const [px, pz] of [
        [-41.5, -26.5],
        [-38.5, -26.5],
        [-41.5, -23.5],
        [-38.5, -23.5],
      ] as const) {
        pushBlock(buckets, px, pavDeckY, pz, 2.5, 0x3a4361, 'matte', 0.48, 0.48);
        pushBlock(buckets, px, pavDeckY + 2.1, pz, 0.3, 0x7bc8ff, 'emissive', 0.36, 0.36);
      }
      pushBlock(buckets, -40, pavDeckY, -25, 0.85, 0x2c334d, 'matte', 1.2, 1.2);
      pushBlock(buckets, -40, pavDeckY + 0.85, -25, 0.65, 0x7bc8ff, 'emissive', 0.68, 0.68);
      pushBlock(buckets, -40, pavDeckY + 2.5, -25, 0.42, 0x1b2136, 'matte', 5.1, 5.1);
      pushBlock(buckets, -40, pavDeckY + 2.92, -25, 0.48, 0x252d47, 'matte', 3.4, 3.4);
      pushBlock(buckets, -40, pavDeckY + 3.4, -25, 0.65, 0x3a4361, 'matte', 1.4, 1.4);
      pushBlock(buckets, -40, pavDeckY + 4.05, -25, 0.48, 0x7bc8ff, 'emissive', 0.48, 0.48);

      addSoulMonolith(-70, -21, 3.4);
      addSoulMonolith(-30, -22, 3.2);
      addSoulMonolith(-31, 23, 3.2);
      addSoulMonolith(-73, 19, 3.0);
      addSoulMonolith(-82, 2, 3.1);
      addSoulMonolith(-56, -29, 2.9);
      addSoulMonolith(-45, 27, 3.0);
      addSoulBrazier(-47, -23);
      addSoulBrazier(-57, -23);
      addSoulBrazier(-44, 23);
      addSoulBrazier(-67, 23);
      addSoulBrazier(-25, 21);
      addSoulBrazier(-76, -15);
      addSoulBrazier(-76, 15);
      addWeepingSpiritWillow(-61, -27, 3.1);
      addWeepingSpiritWillow(-26, -21, 2.9);
      addWeepingSpiritWillow(-52, 26, 3.1);
      addWeepingSpiritWillow(-35, 26, 3.1);
      addWeepingSpiritWillow(-81, -8, 2.9);
      addWeepingSpiritWillow(-79, 10, 2.8);
      addBoneSlateCairn(-42, -22);
      addBoneSlateCairn(-37, -27);
      addBoneSlateCairn(-48, 22);
      addBoneSlateCairn(-66, 28);
      addBoneSlateCairn(-27, 26);
      addBoneSlateCairn(-67, -26);
      for (const [gx, gz] of [
        [-64, -21],
        [-31, -26],
        [-65, 21],
        [-28, 25],
        [-72, -25],
        [-80, 9],
        [-47, 26],
        [-58, -21],
      ] as const) {
        addGrassTuftsAndPebbles(gx, gz, DEPLOYMENT_GROUND_Y, 0x7bc8ff, 0x3a4361, 0x6d82ab);
      }
      for (const [rx, rz, sz] of [
        [-74, -22, 1.15],
        [-45, -35, 1.2],
        [-71, 28, 1.1],
        [-23, 21, 1.05],
        [-35, -32, 1.1],
        [-57, 33, 1.1],
      ] as const) {
        addCoastalRock(rx, rz, sz, false);
      }
    } else {
      // 4: Mystical (Faceted Crystals, Starlight Gazebo & Astral Observatory on sculpted outer mounds; interior plain #8284C9 stays flat)
      addGrandCrystalSpire(-53, -27, 4.5, true);
      addGrandCrystalSpire(-36, 25, 4.3, false);
      addGrandCrystalSpire(-67, 24, 3.9, true);
      addGrandCrystalSpire(-82, 0, 3.7, false);
      addGrandCrystalSpire(-48, 26, 3.6, true);
      addAstralObservatory(-31, -23);
      // Crystalline Starlight Gazebo Shrine on SE terrace (-26, 24)
      const { minY: gazMinY, maxY: gazMaxY } = getFootprintSupportY(-26, 24, 2, 2, false);
      const gazDeckY = gazMinY + (gazMaxY - gazMinY + 0.42);
      pushBlock(buckets, -26, gazMinY, 24, gazDeckY - gazMinY, 0x5c5b8f, 'matte', 3.8, 3.8);
      for (const [gx, gz] of [
        [-27.2, 22.8],
        [-24.8, 22.8],
        [-27.2, 25.2],
        [-24.8, 25.2],
      ] as const) {
        pushBlock(buckets, gx, gazDeckY, gz, 2.2, 0x7674b0, 'matte', 0.42, 0.42);
        pushBlock(buckets, gx, gazDeckY + 1.8, gz, 0.32, 0xe09cff, 'emissive', 0.34, 0.34);
      }
      pushBlock(buckets, -26, gazDeckY + 2.2, 24, 0.36, 0x62649c, 'matte', 4.1, 4.1);
      pushBlock(buckets, -26, gazDeckY + 2.56, 24, 1.15, 0x8ab8ff, 'emissive', 0.72, 0.72);
      pushBlock(buckets, -26, gazDeckY + 0.6, 24, 0.85, 0xe09cff, 'emissive', 0.54, 0.54);

      addMysticalCrystalCluster(-64, -22, 3.4, false);
      addMysticalCrystalCluster(-39, -24, 3.2, true);
      addMysticalCrystalCluster(-27, -21, 3.0, false);
      addMysticalCrystalCluster(-54, 24, 3.3, true);
      addMysticalCrystalCluster(-25, 22, 2.9, false);
      addMysticalCrystalCluster(-81, 9, 3.0, true);
      addMysticalCrystalCluster(-60, -29, 3.1, false);
      addMysticalCrystalCluster(-74, 21, 2.9, true);
      addSmallCrystalShardBed(-46, -22, true);
      addSmallCrystalShardBed(-59, -28, false);
      addSmallCrystalShardBed(-32, -27, true);
      addSmallCrystalShardBed(-61, 21, false);
      addSmallCrystalShardBed(-45, 23, true);
      addSmallCrystalShardBed(-30, 27, false);
      addSmallCrystalShardBed(-69, -25, true);
      addSmallCrystalShardBed(-82, -8, false);
      addSmallCrystalShardBed(-38, 28, true);
      addMysticalShrineGate(-46, -28, 3.3);
      addMysticalBlossomTree(-73, -20, 2.9, true);
      addMysticalBlossomTree(-23, -18, 2.7, false);
      addMysticalBlossomTree(-61, 27, 3.0, true);
      addMysticalBlossomTree(-81, -9, 2.8, false);
      addMysticalBlossomTree(-42, -28, 2.7, true);
      addMysticalBlossomTree(-56, 29, 2.8, false);
      // Hovering crystal-ringed sky pedestals floating off North & South rims
      addFloatingCrystalPlinth(-55, 4.8, -44, 1.85, true);
      addFloatingCrystalPlinth(-22, 5.4, -36, 1.7, false);
      addFloatingCrystalPlinth(-61, 4.4, 42, 1.75, false);
      addFloatingCrystalPlinth(-24, 5.1, 38, 1.65, true);
      addFloatingCrystalPlinth(-78, 4.6, -29, 1.6, false);
      addFloatingCrystalPlinth(-77, 4.5, 31, 1.65, true);
      for (const [gx, gz] of [
        [-41, -21],
        [-68, -25],
        [-64, 24],
        [-32, 22],
        [-50, 27],
        [-35, -21],
        [-71, 26],
      ] as const) {
        addGrassTuftsAndPebbles(gx, gz, DEPLOYMENT_GROUND_Y, 0xc8a4f2, 0x62649c, 0xb5a7d6);
      }
      for (const [rx, rz, sz] of [
        [-57, -25, 1.1],
        [-42, -35, 1.15],
        [-73, 25, 1.05],
        [-21, -18, 0.95],
        [-68, -32, 1.1],
        [-47, 34, 1.1],
      ] as const) {
        addCoastalRock(rx, rz, sz, false);
      }
    }

    // Asymmetrical perimeter markers outside the 10x10 Keep pad at (-72, 0)
    const markerBase =
      westBiome === 0
        ? 0xd9d0ba
        : westBiome === 1
          ? 0x5c4732
          : westBiome === 2
            ? 0x2b6e70
            : westBiome === 3
              ? 0x3a4361
              : 0x5c5b8f;
    const markerAccent =
      westBiome === 0
        ? 0xe8c97a
        : westBiome === 1
          ? 0x86c959
          : westBiome === 2
            ? 0x4df2df
            : westBiome === 3
              ? 0x7bc8ff
              : 0xe09cff;
    for (const [ox, oz, h] of [
      [-7, -7, 0.54],
      [-8, 6, 0.4],
      [7, -7, 0.66],
      [7, 8, 0.46],
    ] as const) {
      pushBlock(buckets, -72 + ox, DEPLOYMENT_GROUND_Y, oz, h, markerBase, 'matte', 1.1, 1.1);
      pushBlock(buckets, -72 + ox, DEPLOYMENT_GROUND_Y + h, oz, 0.35, markerAccent, 'accent', 0.72, 0.72);
    }
  }

  if (sides.east) {
    // East Island biome-specific landmarks & tiered crag spires seated on organic elevated mounds
    const eastBase =
      eastBiome === 1
        ? 0x262c38
        : eastBiome === 2
          ? 0x241636
          : eastBiome === 3
            ? 0x241a18
            : eastBiome === 4
              ? 0x162624
              : 0x161121;
    const eastPillar =
      eastBiome === 1
        ? 0x414c61
        : eastBiome === 2
          ? 0x452666
          : eastBiome === 3
            ? 0x472822
            : eastBiome === 4
              ? 0x25453e
              : 0x261a36;
    const eastAccentTop =
      eastBiome === 1
        ? 0x62718c
        : eastBiome === 2
          ? 0x8038ab
          : eastBiome === 4
            ? 0x48e5b5
            : 0xff1e38;
    const eastEmissiveCol = eastBiome === 4 ? 0x48e5b5 : 0xff1e38;

    // Stepped spires + side buttresses + glowing conduit veins
    for (const [ox, oz, h] of [
      [66, -29, 4.2],
      [56, -25, 3.5],
      [48, -27, 3.7],
      [37, -26, 3.4],
      [27, -28, 3.9],
      [61, 25, 3.6],
      [52, 27, 3.8],
      [42, 26, 4.1],
      [33, 25, 3.3],
      [25, 24, 3.1],
      [82, -11, 4.0],
      [81, 13, 3.5],
      [84, 3, 4.4],
      [79, -19, 3.4],
      [79, 20, 3.3],
    ] as const) {
      const baseY = getEastTerraceY(ox, oz);
      pushBlock(buckets, ox, baseY, oz, 0.55, eastBase, 'matte', 2.2, 2.2);
      pushBlock(buckets, ox, baseY + 0.55, oz, h * 0.55, eastPillar, 'matte', 1.35, 1.35);
      pushBlock(buckets, ox, baseY + 0.55 + h * 0.55, oz, h * 0.45, eastPillar, 'matte', 0.92, 0.92);
      pushBlock(buckets, ox - 0.82, baseY + 0.35, oz + 0.62, h * 0.42, eastBase, 'matte', 0.55, 0.55);
      pushBlock(buckets, ox + 0.78, baseY + 0.35, oz - 0.58, h * 0.34, eastBase, 'matte', 0.48, 0.48);
      if (eastBiome === 1 || eastBiome === 4) {
        pushBlock(buckets, ox, baseY + 0.55 + h, oz, 0.34, eastAccentTop, 'accent', 1.25, 1.25);
        pushBlock(buckets, ox, baseY + 0.89 + h, oz, 0.5, eastEmissiveCol, 'emissive', 0.64, 0.64);
      } else {
        pushBlock(buckets, ox, baseY + 0.55 + h, oz, 0.65, eastEmissiveCol, 'emissive', 0.7, 0.7);
      }
    }

    // Biome-specific East centerpiece landmarks (North, South & Citadel flanks)
    const addEastGate = (gx: number, gz: number) => {
      const { minY, maxY } = getFootprintSupportY(gx, gz, 2, 1, true);
      const deckY = minY + (maxY - minY + 0.42);
      pushBlock(buckets, gx, minY, gz, deckY - minY, eastBase, 'matte', 4.6, 2.2);
      pushBlock(buckets, gx - 1.45, deckY, gz, 3.4, eastPillar, 'matte', 0.85, 0.85);
      pushBlock(buckets, gx + 1.45, deckY, gz, 3.4, eastPillar, 'matte', 0.85, 0.85);
      pushBlock(buckets, gx - 1.45, deckY + 1.5, gz + 0.55, 0.38, eastEmissiveCol, 'emissive', 0.36, 0.25);
      pushBlock(buckets, gx + 1.45, deckY + 1.5, gz + 0.55, 0.38, eastEmissiveCol, 'emissive', 0.36, 0.25);
      pushBlock(buckets, gx, deckY + 3.4, gz, 0.55, eastAccentTop, 'accent', 4.1, 1.05);
      pushBlock(buckets, gx, deckY + 2.4, gz, 0.85, eastEmissiveCol, 'emissive', 0.68, 0.68);
    };
    const addEastCinderVent = (vx: number, vz: number) => {
      const baseY = getEastTerraceY(vx, vz);
      pushBlock(buckets, vx, baseY, vz, 0.9, eastBase, 'matte', 3.4, 3.4);
      pushBlock(buckets, vx, baseY + 0.9, vz, 0.85, eastPillar, 'matte', 2.4, 2.4);
      pushBlock(buckets, vx, baseY + 1.55, vz, 0.4, eastEmissiveCol, 'emissive', 1.35, 1.35);
    };
    const addEastBrazier = (bx: number, bz: number) => {
      const baseY = getEastTerraceY(bx, bz);
      pushBlock(buckets, bx, baseY, bz, 0.45, eastBase, 'matte', 1.25, 1.25);
      pushBlock(buckets, bx, baseY + 0.45, bz, 0.95, eastPillar, 'matte', 0.68, 0.68);
      pushBlock(buckets, bx, baseY + 1.4, bz, 0.24, eastAccentTop, 'accent', 0.88, 0.88);
      pushBlock(buckets, bx, baseY + 1.64, bz, 0.52, eastEmissiveCol, 'emissive', 0.48, 0.48);
    };

    if (eastBiome === 1) {
      // Iron Bastion crenelated fortress bunkers & smokestacks
      addEastGate(48, -26);
      addEastGate(46, 25);
      addEastGate(66, -24);
    } else if (eastBiome === 3) {
      // Cinder Caldera volcanic vents
      addEastCinderVent(49, -27);
      addEastCinderVent(52, 25);
      addEastCinderVent(65, -26);
      addEastCinderVent(29, 25);
    } else {
      // Obsidian / Void Amethyst / Blight Rift Arches
      addEastGate(47, -27);
      addEastGate(47, 26);
      addEastGate(66, 24);
    }

    for (const [bx, bz] of [
      [34, -22],
      [58, -22],
      [73, -22],
      [34, 22],
      [58, 22],
      [74, 18],
      [22, -20],
      [22, 20],
    ] as const) {
      addEastBrazier(bx, bz);
    }

    for (const [rx, rz, sz] of [
      [75, -20, 1.25],
      [56, -34, 1.15],
      [20, -22, 1.05],
      [72, 23, 1.3],
      [50, 36, 1.2],
      [29, 31, 1.0],
      [83, -2, 1.2],
      [41, -35, 1.15],
      [64, -31, 1.15],
      [63, 31, 1.15],
      [19, 21, 1.0],
    ] as const) {
      addCoastalRock(rx, rz, sz, true);
    }

    for (const [ox, oz, h] of [
      [-7, -7, 0.5],
      [-7, 8, 0.4],
      [8, -6, 0.55],
      [7, 7, 0.45],
    ] as const) {
      pushBlock(buckets, 72 + ox, DEPLOYMENT_GROUND_Y, oz, h, eastBase, 'matte', 1.1, 1.1);
      pushBlock(buckets, 72 + ox, DEPLOYMENT_GROUND_Y + h, oz, 0.35, eastEmissiveCol, 'emissive', 0.65, 0.65);
    }
  }
}

type WestEdgeBiome = 'cove' | 'limestone' | 'moss' | 'harbor';
type EastEdgeBiome = 'basalt' | 'fissure' | 'obsidian' | 'bulwark';

const WEST_EDGE_SEQUENCES: Readonly<Record<IslandSlotIndex, readonly WestEdgeBiome[]>> = {
  0: ['limestone', 'cove', 'limestone', 'harbor', 'cove', 'limestone', 'moss', 'harbor'],
  1: ['moss', 'cove', 'moss', 'harbor', 'cove', 'limestone', 'moss', 'cove'],
  2: ['cove', 'moss', 'cove', 'limestone', 'cove', 'moss', 'harbor', 'cove'],
  3: ['limestone', 'harbor', 'limestone', 'limestone', 'harbor', 'limestone', 'harbor', 'limestone'],
  4: ['limestone', 'harbor', 'limestone', 'harbor', 'limestone', 'harbor', 'limestone', 'harbor'],
};

const EAST_EDGE_SEQUENCE: readonly EastEdgeBiome[] = [
  'basalt',
  'fissure',
  'obsidian',
  'bulwark',
  'fissure',
  'basalt',
  'bulwark',
  'obsidian',
];

function getWestEdgeBiome(angle: number, westBiome: IslandSlotIndex = 0): WestEdgeBiome {
  const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sector = Math.floor((norm / (Math.PI * 2)) * 8) % 8;
  return WEST_EDGE_SEQUENCES[westBiome][sector];
}

function getEastEdgeBiome(angle: number): EastEdgeBiome {
  const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sector = Math.floor((norm / (Math.PI * 2)) * 8) % 8;
  return EAST_EDGE_SEQUENCE[sector];
}

function buildIslandEdgeVariations(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  sides: { west: boolean; east: boolean },
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): void {
  const buildShoreDetails = (centerX: number, isEast: boolean) => {
    const stations = 84;
    for (let i = 0; i < stations; i++) {
      const jitter = (hash2d(i * 3.1, isEast ? 71 : 17) - 0.5) * 0.035;
      const angle = (i / stations) * Math.PI * 2 + (isEast ? 0.06 : 0.03) + jitter;
      const localR = getCircularIslandRadiusAtAngle(angle, isEast);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const inX = centerX + cosA * (localR - 0.15);
      const inZ = sinA * (localR - 0.15);
      const rimX = centerX + cosA * (localR + 0.45);
      const rimZ = sinA * (localR + 0.45);
      const outX = centerX + cosA * (localR + 1.12);
      const outZ = sinA * (localR + 1.12);

      // Keep bridgehead mouths clear on both sides
      if (Math.abs(rimX) <= 14.5 && Math.abs(rimZ) <= 7.8) continue;

      if (!isEast) {
        const biome = getWestEdgeBiome(angle, westBiome);
        if (biome === 'cove') {
          const shoalCol =
            westBiome === 0
              ? 0xe3dac7
              : westBiome === 1
                ? 0xcab072
                : westBiome === 2
                  ? 0x89c4b4
                  : westBiome === 3
                    ? 0x7b96b8
                    : 0xb5a7d6;
          const foamCol =
            westBiome === 0
              ? 0xf2ede2
              : westBiome === 1
                ? 0xe5cb8a
                : westBiome === 2
                  ? 0xa8e0d5
                  : westBiome === 3
                    ? 0xa9c9eb
                    : 0xd6c7ed;
          pushBlock(buckets, rimX, 0.72, rimZ, 0.92, shoalCol, 'matte', 1.45, 1.45);
          pushBlock(buckets, outX, 0.35, outZ, 0.68, foamCol, 'matte', 1.05, 1.05);
          if (hash2d(i, 11) > 0.42) {
            pushBlock(buckets, outX, 1.03, outZ, 0.24, shoalCol, 'matte', 0.65, 0.65);
          } else {
            pushBlock(
              buckets,
              rimX,
              1.64,
              rimZ,
              0.34,
              westBiome === 0 ? 0xc9bfa8 : westBiome === 2 ? 0x2ea69a : westBiome === 4 ? 0x62649c : 0x8a643c,
              'matte',
              1.18,
              0.52
            );
          }
        } else if (biome === 'limestone') {
          const rockCol =
            westBiome === 0
              ? 0xc9bfa8
              : westBiome === 1
                ? 0x736f65
                : westBiome === 2
                  ? 0x2b6e70
                  : westBiome === 3
                    ? 0x3f4c6e
                    : 0x62649c;
          const capCol =
            westBiome === 0
              ? 0xf2ede2
              : westBiome === 1
                ? 0xbab39e
                : westBiome === 2
                  ? 0x68b5a8
                  : westBiome === 3
                    ? 0x8ea8cc
                    : 0xa59fd6;
          pushBlock(buckets, rimX, 0.25, rimZ, 1.45, rockCol, 'matte', 1.5, 1.5);
          pushBlock(
            buckets,
            outX,
            -0.35,
            outZ,
            1.25,
            westBiome === 0 ? 0x9c8868 : westBiome === 2 ? 0x1a3d42 : westBiome === 4 ? 0x4b4878 : 0x5c5850,
            'matte',
            1.15,
            1.15
          );
          pushBlock(buckets, rimX, 1.7, rimZ, 0.44, capCol, 'matte', 1.15, 1.15);
          if (hash2d(i, 23) > 0.45) {
            pushBlock(buckets, inX, 1.98, inZ, 0.34, capCol, 'matte', 0.62, 0.62);
          }
        } else if (biome === 'moss') {
          const swayCol =
            westBiome === 0
              ? 0x5d8c48
              : westBiome === 1
                ? 0x4ca346
                : westBiome === 2
                  ? 0x2eb88a
                  : westBiome === 3
                    ? 0x7bc8ff
                    : 0xb89ee8;
          pushBlock(
            buckets,
            rimX,
            0.85,
            rimZ,
            0.95,
            westBiome === 2 ? 0x245257 : westBiome === 4 ? 0x5c5b8f : 0x4b5c37,
            'matte',
            1.55,
            1.55
          );
          pushBlock(buckets, rimX, 1.8, rimZ, 0.36, swayCol, 'sway', 1.55, 1.55);
          pushBlock(buckets, outX, 0.4, outZ, 1.35, swayCol, 'sway', 0.56, 0.56);
          if (hash2d(i, 37) > 0.4) {
            pushBlock(buckets, inX, 1.98, inZ, 0.28, swayCol, 'sway', 0.54, 0.54);
          }
        } else {
          const lanternCol =
            westBiome === 2 ? 0x4df2df : westBiome === 3 ? 0x7bc8ff : westBiome === 4 ? 0xe09cff : 0xffb347;
          const postCol =
            westBiome === 0
              ? 0xe3dac7
              : westBiome === 2
                ? 0x245257
                : westBiome === 3
                  ? 0x2c3454
                  : westBiome === 4
                    ? 0x5c5b8f
                    : 0x52341b;
          const ledgeCol =
            westBiome === 0
              ? 0xc9bfa8
              : westBiome === 2
                ? 0x3b9494
                : westBiome === 3
                  ? 0x46527d
                  : westBiome === 4
                    ? 0x7d7ab8
                    : 0x875c35;
          const capCol =
            westBiome === 0 || westBiome === 1
              ? 0xdca84a
              : westBiome === 2
                ? 0x68b5a8
                : westBiome === 3
                  ? 0x9ab8e0
                  : 0x9aa8f0;
          pushBlock(buckets, rimX, -0.1, rimZ, 1.95, postCol, 'matte', 0.85, 0.85);
          pushBlock(buckets, outX * 0.35 + rimX * 0.65, 1.15, outZ * 0.35 + rimZ * 0.65, 0.42, ledgeCol, 'matte', 1.3, 1.3);
          pushBlock(buckets, inX, 1.95, inZ, 0.26, ledgeCol, 'matte', 0.55, 0.55);
          if (hash2d(i, 41) > 0.55) {
            pushBlock(buckets, rimX, 1.85, rimZ, 0.68, postCol, 'matte', 0.54, 0.54);
            pushBlock(buckets, rimX, 2.53, rimZ, 0.26, capCol, 'accent', 0.66, 0.66);
            pushBlock(buckets, rimX, 2.79, rimZ, 0.42, lanternCol, 'emissive', 0.44, 0.44);
          }
        }
      } else {
        const biome = getEastEdgeBiome(angle);
        const eastEmissiveCol = eastBiome === 4 ? 0x48e5b5 : 0xff1e38;
        if (biome === 'basalt') {
          const colH = 1.65 + (i % 3) * 0.52;
          const colA =
            eastBiome === 1
              ? 0x353d4f
              : eastBiome === 2
                ? 0x2b1d42
                : eastBiome === 3
                  ? 0x2e2120
                  : eastBiome === 4
                    ? 0x1a332d
                    : 0x202533;
          pushBlock(buckets, rimX, 0.1, rimZ, colH, colA, 'matte', 1.35, 1.35);
          pushBlock(buckets, outX, -0.45, outZ, 1.35, 0x161924, 'matte', 1.05, 1.05);
          pushBlock(buckets, inX, 1.95, inZ, 0.36, colA, 'matte', 0.65, 0.65);
        } else if (biome === 'fissure') {
          pushBlock(buckets, rimX, 0.35, rimZ, 1.35, 0x2b1526, 'matte', 1.45, 1.45);
          pushBlock(buckets, rimX, 1.25, rimZ, 0.38, eastEmissiveCol, 'emissive', 0.9, 0.9);
          pushBlock(buckets, outX, 0.2, outZ, 0.95, 0x1d101c, 'matte', 1.0, 1.0);
          pushBlock(buckets, inX, 1.92, inZ, 0.24, eastEmissiveCol, 'emissive', 0.48, 0.48);
        } else if (biome === 'obsidian') {
          const toothH = 1.4 + (i % 2) * 0.75;
          const tColA =
            eastBiome === 1
              ? 0x3b4559
              : eastBiome === 2
                ? 0x3d225c
                : eastBiome === 3
                  ? 0x3d231f
                  : eastBiome === 4
                    ? 0x1d3b34
                    : 0x28193b;
          const tColB =
            eastBiome === 1
              ? 0x525e75
              : eastBiome === 2
                ? 0x5d3085
                : eastBiome === 3
                  ? 0x5c2f26
                  : eastBiome === 4
                    ? 0x2c594f
                    : 0x3b1f4a;
          pushBlock(buckets, rimX, 0.45, rimZ, toothH, tColA, 'matte', 1.15, 1.15);
          pushBlock(buckets, outX, 0.85, outZ, toothH * 0.75, tColB, 'matte', 0.75, 0.75);
          pushBlock(buckets, inX, 1.96, inZ, 0.42, tColB, 'matte', 0.54, 0.54);
        } else {
          pushBlock(buckets, rimX, 0.0, rimZ, 1.9, 0x2b3242, 'matte', 1.35, 1.35);
          pushBlock(buckets, rimX, 1.9, rimZ, 0.32, 0x414b61, 'accent', 1.15, 1.15);
          pushBlock(buckets, outX, 1.35, outZ, 0.42, eastEmissiveCol, 'emissive', 0.65, 0.65);
          pushBlock(buckets, inX, 1.95, inZ, 0.28, 0x31394a, 'matte', 0.6, 0.6);
        }
      }
    }
  };

  if (sides.west) buildShoreDetails(ISLAND_WEST_CENTER_X, false);
  if (sides.east) buildShoreDetails(ISLAND_EAST_CENTER_X, true);
}

export function isSystemaEastTile(x: number, z: number): boolean {
  return isEastIslandTile(x, z);
}

function getBiomeCliffSideColor(
  isEastSide: boolean,
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): { cliffSideCol: number; ribColA: number; ribColB: number } {
  if (!isEastSide) {
    if (westBiome === 0) return { cliffSideCol: 0xc9bfa8, ribColA: 0xe3dac7, ribColB: 0x9c8868 };
    if (westBiome === 1) return { cliffSideCol: 0x664526, ribColA: 0xa65c4e, ribColB: 0x9c9ea3 };
    if (westBiome === 2) return { cliffSideCol: 0x245257, ribColA: 0x3b9494, ribColB: 0x7cb5a5 };
    if (westBiome === 3) return { cliffSideCol: 0x2c3454, ribColA: 0x485682, ribColB: 0x6678ab };
    return { cliffSideCol: 0x5c5b8f, ribColA: 0x8783bf, ribColB: 0x9e78bf };
  }
  if (eastBiome === 1) return { cliffSideCol: 0x262c38, ribColA: 0x3f495c, ribColB: 0x536078 };
  if (eastBiome === 2) return { cliffSideCol: 0x261738, ribColA: 0x452666, ribColB: 0x693496 };
  if (eastBiome === 3) return { cliffSideCol: 0x241917, ribColA: 0x472620, ribColB: 0x702d20 };
  if (eastBiome === 4) return { cliffSideCol: 0x162624, ribColA: 0x25453e, ribColB: 0x35695c };
  return { cliffSideCol: 0x1a1426, ribColA: 0x2e2140, ribColB: 0x422a5c };
}

function getBiomeWaterPoolColors(westBiome: IslandSlotIndex): {
  bedCol: number;
  waterCol: number;
} {
  if (westBiome === 2) return { bedCol: 0x193638, waterCol: 0x28a39c };
  return { bedCol: 0x162b26, waterCol: 0x268f8c };
}

function getIslandTileColor(
  x: number,
  z: number,
  isEastSide: boolean,
  noiseTint: number,
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex,
  layout?: DioramaCellLayout
): number {
  if (!isEastSide && layout?.isCropRow) {
    return layout.cropAlternate ? 0x6bb53f : 0xe3b83e;
  }

  // Smooth asymmetrical multi-octave organic noise (zero checkerboard grid!)
  const patch = organicPatch(x + (isEastSide ? 19.3 : -7.1), z + (isEastSide ? -11.7 : 13.4), 0.14);
  const drift = organicPatch(x * 0.85 - z * 0.42, z * 0.85 + x * 0.42, 0.085);
  const centerX = isEastSide ? ISLAND_EAST_CENTER_X : ISLAND_WEST_CENTER_X;
  const dx = x - centerX;
  const angle = Math.atan2(z, dx);
  const localRadius = getCircularIslandRadiusAtAngle(angle, isEastSide);
  const distFromCenter = Math.hypot(dx, z);
  const distToShore = localRadius - distFromCenter;

  if (!isEastSide) {
    // Dedicated 10x10 building pad at (-72, 0)
    const dxSlot = Math.abs(x + 72);
    const dzSlot = Math.abs(z);
    if (dxSlot <= 5 && dzSlot <= 5) {
      if (dxSlot === 5 || dzSlot === 5) {
        if (westBiome === 0) return 0xe8c97a;
        if (westBiome === 1) return 0xcfa96a;
        if (westBiome === 2) return 0x4df2df;
        if (westBiome === 3) return 0x7bc8ff;
        return 0xc8a4f2;
      }
      if (dxSlot <= 1 && dzSlot <= 1) {
        if (westBiome === 2) return 0xa8f5ff;
        if (westBiome === 3) return 0xb8e6ff;
        if (westBiome === 4) return 0xe8c4ff;
        return 0xf0c96e;
      }
      if (westBiome === 0) return patch > 0.52 ? 0xd9d0ba : 0xc9bfa8;
      if (westBiome === 1) return patch > 0.52 ? 0x967346 : 0x8d6b3f;
      if (westBiome === 2) return patch > 0.52 ? 0x2b6e70 : 0x245257;
      if (westBiome === 3) return patch > 0.52 ? 0x3a4361 : 0x313954;
      return 0x6c6ea8;
    }

    const inDeployZone = isInsideDeploymentZone(x, z, PLAYER_DEPLOYMENT_ZONE);
    const minDeployX = Math.ceil(PLAYER_DEPLOYMENT_ZONE.minX);
    const maxDeployX = Math.floor(PLAYER_DEPLOYMENT_ZONE.maxX);
    const minDeployZ = Math.ceil(PLAYER_DEPLOYMENT_ZONE.minZ);
    const maxDeployZ = Math.floor(PLAYER_DEPLOYMENT_ZONE.maxZ);
    const onDeployBorder =
      (x === minDeployX || x === maxDeployX) &&
      z >= minDeployZ &&
      z <= maxDeployZ;
    const onDeploySideBorder =
      (z === minDeployZ || z === maxDeployZ) &&
      x >= minDeployX &&
      x <= maxDeployX;
    if (onDeployBorder || onDeploySideBorder) {
      if (westBiome === 0) return 0xe8c97a;
      if (westBiome === 1) return 0x7ab858;
      if (westBiome === 2) return 0x4df2df;
      if (westBiome === 3) return 0x7bc8ff;
      return 0xb896eb;
    }

    const nearBridgeMouth = x >= -13 && Math.abs(z) <= 6;
    if (!inDeployZone && !nearBridgeMouth) {
      if (distToShore <= 3.6) {
        if (westBiome === 0) {
          return patch > 0.62 ? 0xebe3cf : patch > 0.34 ? 0xdec9a2 : 0xcab88e;
        }
        if (westBiome === 1) {
          return patch > 0.6 ? 0xe2c786 : patch > 0.3 ? 0xd6ba76 : 0xcab072;
        }
        if (westBiome === 2) {
          return patch > 0.55 ? 0x9ad1be : patch > 0.28 ? 0x89c4b4 : 0x56a39d;
        }
        if (westBiome === 3) {
          return patch > 0.6 ? 0xa4bad4 : patch > 0.3 ? 0x8ea6c4 : 0x7a8eb0;
        }
        // 4: Mystical shoreline: smooth pale pinkish-bluish rim
        return patch > 0.5 ? 0xcabce3 : 0xbcb3db;
      }
      if (distToShore <= 6.2) {
        if (westBiome === 0) return patch > 0.5 ? 0x88b55c : 0x7ba652;
        if (westBiome === 1) return patch > 0.5 ? 0x62b253 : 0x59a34b;
        if (westBiome === 2) return patch > 0.5 ? 0x4ea8a0 : 0x3b8c88;
        if (westBiome === 3) return patch > 0.5 ? 0x3f4f7a : 0x354369;
        return 0x9591cc;
      }
    }

    // 5 distinct player island base ground palettes (sampled at (-40, 0)):
    const elev = layout?.height ?? DEPLOYMENT_GROUND_Y;
    if (westBiome === 0) {
      // Olympia: Mediterranean marble courtyard zones along North/South rims + sculpted sage-olive terraces
      if (!inDeployZone && (inRect(x, z, -64, -46, -30, -19) || inRect(x, z, -47, -30, 19, 29))) {
        return elev >= 3.5 ? 0xf0eadb : patch > 0.52 ? 0xe8e1cf : 0xd9d0ba;
      }
      if (elev >= 3.5) return drift > 0.5 ? 0x628f44 : 0x56803b;
      if (elev >= 2.5) return drift > 0.5 ? 0x6c9c4c : 0x5d8a40;
      return drift > 0.6 ? 0x79ab56 : drift > 0.32 ? 0x6b9e4b : 0x5f8e42;
    }
    if (westBiome === 1) {
      // Homestead: plain woodland emerald turf (with soft farm dirt trim & deeper forest-moss mound crests)
      if (!inDeployZone && inRect(x, z, -48, -36, -34, -29)) {
        return patch > 0.5 ? 0x967346 : 0x85643b;
      }
      if (elev >= 3.5) return drift > 0.5 ? 0x3b7d34 : 0x316b2b;
      if (elev >= 2.5) return drift > 0.5 ? 0x458f3d : 0x3a7d34;
      return drift > 0.62 ? 0x4e9c44 : drift > 0.34 ? 0x438c3b : 0x397a33;
    }
    if (westBiome === 2) {
      // Coral Abyss: smooth sandy-teal seabed floor blending marine sand & deeper reef ledges
      if (elev >= 3.5) return patch > 0.5 ? 0x2a7a80 : 0x206166;
      if (elev >= 2.5) return patch > 0.5 ? 0x368c8f : 0x297275;
      if (patch > 0.62) return 0x7db8b2;
      return drift > 0.58 ? 0x3b9494 : drift > 0.32 ? 0x2e7d80 : 0x25696e;
    }
    if (westBiome === 3) {
      // Soul Land: deep twilight indigo & misty slate mounds
      if (elev >= 3.5) return drift > 0.5 ? 0x3d4b78 : 0x333f66;
      if (elev >= 2.5) return drift > 0.5 ? 0x36436b : 0x2d3759;
      return drift > 0.6 ? 0x343f66 : drift > 0.32 ? 0x2c3454 : 0x242b47;
    }
    // 4: Mystical: clean, plain pinkish-bluish interior (#8284C9); raised outer crystal ridges take deeper amethyst slate
    if (elev >= 3.5) return patch > 0.5 ? 0x6765a3 : 0x5c5b8f;
    if (elev >= 2.5) return patch > 0.5 ? 0x7674b5 : 0x6c6ea8;
    return 0x8284c9;
  }

  // EAST CIRCULAR ISLAND: 5 distinct Systema terrain palettes (non-checkered organic patches)
  const distKeep = Math.hypot(x - 72, z);
  if (distKeep <= 2.4) {
    return eastBiome === 1 ? 0xd44f2c : eastBiome === 2 ? 0xa332c7 : eastBiome === 4 ? 0x32bfa0 : 0xb8142f;
  }
  if (distKeep <= 5.2) {
    return eastBiome === 1 ? 0x363e4d : eastBiome === 2 ? 0x36204a : eastBiome === 4 ? 0x203b36 : 0x2c1a36;
  }
  if (distKeep <= 6.8) {
    return eastBiome === 1 ? 0x592b27 : eastBiome === 2 ? 0x542266 : eastBiome === 4 ? 0x2a544c : 0x4a1628;
  }

  const nearBridgeMouth = x <= 13 && Math.abs(z) <= 6;
  if (!nearBridgeMouth && distToShore <= 3.6) {
    if (eastBiome === 1) return patch > 0.5 ? 0x562b27 : 0x472320;
    if (eastBiome === 2) return patch > 0.5 ? 0x4b2250 : 0x3b1a40;
    if (eastBiome === 3) return patch > 0.5 ? 0x5a251e : 0x471c17;
    if (eastBiome === 4) return patch > 0.5 ? 0x21423b : 0x18332d;
    return patch > 0.5 ? 0x392337 : 0x2f1d2e;
  }

  if (eastBiome === 1) return drift > 0.6 ? 0x3b4554 : drift > 0.32 ? 0x323a47 : 0x2a313d;
  if (eastBiome === 2) return drift > 0.6 ? 0x342b4a : drift > 0.32 ? 0x2a233b : 0x221c32;
  if (eastBiome === 3) return drift > 0.6 ? 0x32292b : drift > 0.32 ? 0x282122 : 0x201b1c;
  if (eastBiome === 4) return drift > 0.6 ? 0x26423d : drift > 0.32 ? 0x1d322f : 0x172624;
  return drift > 0.6 ? 0x313643 : drift > 0.32 ? 0x282c37 : noiseTint > 0.5 ? 0x232732 : 0x21252f;
}

function getEdgeCliffAndCurbColors(
  isEastSide: boolean,
  edgeAngle: number,
  noiseTint: number,
  westBiome: IslandSlotIndex,
  eastBiome: IslandSlotIndex
): { cliffSideCol: number; curbCol: number } {
  if (!isEastSide) {
    const edgeBiome = getWestEdgeBiome(edgeAngle, westBiome);
    if (edgeBiome === 'cove') {
      const cliffSideCol =
        westBiome === 0
          ? 0x9c8868
          : westBiome === 2
            ? 0x245257
            : westBiome === 3
              ? 0x3a4361
              : westBiome === 4
                ? 0x5c5b8f
                : 0x7a5b38;
      const curbCol =
        westBiome === 0
          ? noiseTint > 0.5 ? 0xe8e1cf : 0xd9d0ba
          : westBiome === 1
            ? noiseTint > 0.5 ? 0xe5cb8a : 0xd4b670
            : westBiome === 2
              ? noiseTint > 0.5 ? 0x9ad1be : 0x7db8b2
              : westBiome === 3
                ? noiseTint > 0.5 ? 0xa9bfd9 : 0x8ea6c4
                : noiseTint > 0.5 ? 0xd6c7ed : 0xbcb3db;
      return { cliffSideCol, curbCol };
    }
    if (edgeBiome === 'limestone') {
      const cliffSideCol =
        westBiome === 0
          ? 0x9c8868
          : westBiome === 2
            ? 0x1a3d42
            : westBiome === 3
              ? 0x2f3752
              : westBiome === 4
                ? 0x4b4878
                : 0x66625a;
      const curbCol =
        westBiome === 0
          ? noiseTint > 0.5 ? 0xf2ede2 : 0xc9bfa8
          : westBiome === 1
            ? noiseTint > 0.5 ? 0xbdb6a2 : 0x9f9885
            : westBiome === 2
              ? noiseTint > 0.5 ? 0x68b5a8 : 0x3b9494
              : westBiome === 3
                ? noiseTint > 0.5 ? 0x748ab0 : 0x5c7094
                : noiseTint > 0.5 ? 0xb4aad9 : 0x9b92c4;
      return { cliffSideCol, curbCol };
    }
    if (edgeBiome === 'moss') {
      const cliffSideCol =
        westBiome === 0
          ? 0x574b3c
          : westBiome === 2
            ? 0x1a3d42
            : westBiome === 3
              ? 0x2c3454
              : westBiome === 4
                ? 0x525285
                : 0x4b5438;
      const curbCol =
        westBiome === 0
          ? noiseTint > 0.5 ? 0x79ab56 : 0x5d8c48
          : westBiome === 1
            ? noiseTint > 0.5 ? 0x56a64c : 0x438a3d
            : westBiome === 2
              ? noiseTint > 0.5 ? 0x3ec48e : 0x289970
              : westBiome === 3
                ? noiseTint > 0.5 ? 0x6ba6db : 0x5288ba
                : noiseTint > 0.5 ? 0xc2a1eb : 0x9f8bd6;
      return { cliffSideCol, curbCol };
    }
    return {
      cliffSideCol:
        westBiome === 0
          ? 0x9c8868
          : westBiome === 2
            ? 0x245257
            : westBiome === 3
              ? 0x242b47
              : westBiome === 4
                ? 0x4b4878
                : 0x52341c,
      curbCol:
        westBiome === 0
          ? noiseTint > 0.5 ? 0xe8c97a : 0xd9d0ba
          : westBiome === 2
            ? noiseTint > 0.5 ? 0x4df2df : 0x3b9494
            : westBiome === 3
              ? noiseTint > 0.5 ? 0x596d99 : 0x46577a
              : westBiome === 4
                ? noiseTint > 0.5 ? 0xa199cf : 0x8681b8
                : noiseTint > 0.5 ? 0x9c6e42 : 0x7d5530,
    };
  }

  const edgeBiome = getEastEdgeBiome(edgeAngle);
  if (edgeBiome === 'basalt') {
    const cliffSideCol =
      eastBiome === 1 ? 0x262c38 : eastBiome === 2 ? 0x211833 : eastBiome === 4 ? 0x172624 : 0x171b26;
    const curbCol =
      eastBiome === 1
        ? noiseTint > 0.5 ? 0x454f63 : 0x343c4d
        : eastBiome === 2
          ? noiseTint > 0.5 ? 0x3d2a5e : 0x2c1d45
          : eastBiome === 3
            ? noiseTint > 0.5 ? 0x402d2a : 0x2e201e
            : eastBiome === 4
              ? noiseTint > 0.5 ? 0x284740 : 0x1b332d
              : noiseTint > 0.5 ? 0x2c3345 : 0x212736;
    return { cliffSideCol, curbCol };
  }
  if (edgeBiome === 'fissure') {
    return {
      cliffSideCol: eastBiome === 4 ? 0x152e27 : 0x261220,
      curbCol:
        eastBiome === 4
          ? noiseTint > 0.5 ? 0x2c6e5c : 0x1e4d40
          : noiseTint > 0.5 ? 0x631932 : 0x451427,
    };
  }
  if (edgeBiome === 'obsidian') {
    const cliffSideCol =
      eastBiome === 1 ? 0x2c3442 : eastBiome === 2 ? 0x26143d : eastBiome === 4 ? 0x162b26 : 0x1a1329;
    const curbCol =
      eastBiome === 2
        ? noiseTint > 0.5 ? 0x5c2e82 : 0x421f61
        : eastBiome === 4
          ? noiseTint > 0.5 ? 0x35695c : 0x23473e
          : noiseTint > 0.5 ? 0x3b224f : 0x2b183b;
    return { cliffSideCol, curbCol };
  }
  return {
    cliffSideCol: eastBiome === 4 ? 0x1c302c : 0x222836,
    curbCol:
      eastBiome === 4
        ? noiseTint > 0.5 ? 0x3b5952 : 0x2a403b
        : noiseTint > 0.5 ? 0x414b61 : 0x31394a,
  };
}

function populateSideWorld(
  buckets: Record<VoxelBucket, VoxelInstance[]>,
  options: {
    west: boolean;
    east: boolean;
    bridge: boolean;
    westBiome: IslandSlotIndex;
    eastBiome: IslandSlotIndex;
  }
): void {
  const { west, east, bridge, westBiome, eastBiome } = options;

  if (west || east) {
    for (let x = WORLD_MIN_X; x <= WORLD_MAX_X; x++) {
      for (let z = WORLD_MIN_Z; z <= WORLD_MAX_Z; z++) {
        const isWestTile = west && isWestIslandTile(x, z);
        const isEastTile = east && isEastIslandTile(x, z);
        if (!isWestTile && !isEastTile) {
          continue;
        }

        const h = DEPLOYMENT_GROUND_Y;
        const noiseTint = hash2d(x * 3, z * 3);
        const onCliffEdge = isRiverBankTile(x, z);
        const isEastSide = isEastTile;

        if (onCliffEdge) {
          const cx = isEastSide ? ISLAND_EAST_CENTER_X : ISLAND_WEST_CENTER_X;
          const edgeAngle = Math.atan2(z, x - cx);
          const { cliffSideCol, curbCol } = getEdgeCliffAndCurbColors(
            isEastSide,
            edgeAngle,
            noiseTint,
            westBiome,
            eastBiome
          );
          pushBlock(buckets, x, 0, z, h - 0.35, cliffSideCol, 'matte', 1, 1);
          pushBlock(buckets, x, h - 0.35, z, 0.32, curbCol, 'matte', 1, 1);
          continue;
        }

        const layout = getDioramaCellLayout(x, z, isEastSide, westBiome, eastBiome);
        if (layout.isWaterPool && !isEastSide) {
          const { bedCol, waterCol } = getBiomeWaterPoolColors(westBiome);
          pushBlock(buckets, x, 0, z, 1.05, bedCol, 'matte', 1, 1);
          pushBlock(buckets, x, 1.05, z, 0.35, waterCol, 'matte', 1, 1);
          continue;
        }
        if (layout.isDryFissure && !isEastSide) {
          // Dry fractured basalt trench floor with faint glowing cyan soul-veins (ZERO water!)
          const fissureBed = hash2d(x * 5, z * 5) > 0.5 ? 0x161a2b : 0x111524;
          pushBlock(buckets, x, 0, z, 1.15, fissureBed, 'matte', 1, 1);
          if (hash2d(x * 9.3, z * 4.7) > 0.72) {
            pushBlock(buckets, x, 1.15, z, 0.14, 0x3b8ec4, 'emissive', 0.38, 0.78);
          }
          continue;
        }

        const topColor = getIslandTileColor(x, z, isEastSide, noiseTint, westBiome, eastBiome, layout);
        const { cliffSideCol, ribColA, ribColB } = getBiomeCliffSideColor(isEastSide, westBiome, eastBiome);

        const emitSurfaceMicroDetail = (tileY: number) => {
          if (isGameplayPlainTile(x, z, isEastSide) || layout.isCropRow) return;
          const cx = isEastSide ? ISLAND_EAST_CENTER_X : ISLAND_WEST_CENTER_X;
          const distToShore =
            getCircularIslandRadiusAtAngle(Math.atan2(z, x - cx), isEastSide) - Math.hypot(x - cx, z);
          if (!isEastSide && westBiome === 4 && tileY <= 2.05 && distToShore > 5.8) return;
          const cluster = organicPatch(x * 0.72 + (isEastSide ? 17 : -9), z * 0.72, 0.28);
          const microSeed = hash2d(x * 7.1 + (isEastSide ? 41 : 13), z * 5.7);
          if (cluster < (isEastSide ? 0.34 : 0.44) || microSeed < 0.34) return;
          const ox = (hash2d(x * 3.1, z * 9.3) - 0.5) * 0.52;
          const oz = (hash2d(x * 8.7, z * 2.9) - 0.5) * 0.52;
          if (!isEastSide) {
            if (westBiome === 0) {
              if (microSeed > 0.72) {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.32, 0x5c8f42, 'sway', 0.16, 0.16);
                pushBlock(buckets, x + ox + 0.16, tileY, z + oz - 0.12, 0.24, 0x6ea64d, 'sway', 0.14, 0.14);
                pushBlock(buckets, x - ox * 0.45, tileY, z + oz * 0.55, 0.18, tileY >= 3.0 ? 0xd9d0ba : 0x4f7d38, 'sway', 0.2, 0.2);
              } else {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.2, tileY >= 3.0 ? 0xc9bfa8 : 0x5a8c40, tileY >= 3.0 ? 'matte' : 'sway', 0.24, 0.24);
              }
            } else if (westBiome === 1) {
              if (microSeed > 0.68) {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.34, 0x4ea340, 'sway', 0.18, 0.18);
                pushBlock(buckets, x + ox, tileY + 0.34, z + oz, 0.12, microSeed > 0.86 ? 0xf2cf5c : 0xe8687a, 'sway', 0.15, 0.15);
                pushBlock(buckets, x - ox * 0.5, tileY, z - oz * 0.4, 0.22, 0x3b8535, 'sway', 0.2, 0.2);
              } else {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.22, 0x428f3b, 'sway', 0.24, 0.24);
              }
            } else if (westBiome === 2) {
              if (microSeed > 0.7) {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.38, 0x2ea67a, 'sway', 0.18, 0.18);
                pushBlock(buckets, x - ox * 0.5, tileY, z - oz * 0.5, 0.24, microSeed > 0.86 ? 0xff6b8b : 0xff8c42, 'matte', 0.24, 0.24);
              } else {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.2, 0x388585, 'matte', 0.28, 0.26);
                if (microSeed > 0.56) {
                  pushBlock(buckets, x - ox * 0.4, tileY, z + oz * 0.5, 0.16, 0x4df2df, 'emissive', 0.14, 0.14);
                }
              }
            } else if (westBiome === 3) {
              if (microSeed > 0.72) {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.28, 0x7bc8ff, 'emissive', 0.16, 0.16);
                pushBlock(buckets, x - ox * 0.5, tileY, z - oz * 0.5, 0.22, 0x3a4361, 'matte', 0.26, 0.26);
              } else {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.24, 0x3d496e, 'matte', 0.3, 0.28);
                if (microSeed > 0.52) {
                  pushBlock(buckets, x - ox * 0.4, tileY, z + oz * 0.4, 0.24, 0x576799, 'sway', 0.16, 0.16);
                }
              }
            } else {
              // Mystical raised crystal ridges & outer shore rim crystal flecks
              if (microSeed > 0.66) {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.38, microSeed > 0.82 ? 0xe09cff : 0x8ab8ff, 'emissive', 0.2, 0.2);
                pushBlock(buckets, x - ox * 0.5, tileY, z - oz * 0.4, 0.22, 0x5c5b8f, 'matte', 0.24, 0.24);
              } else {
                pushBlock(buckets, x + ox, tileY, z + oz, 0.22, 0x626099, 'matte', 0.28, 0.28);
                if (microSeed > 0.5) {
                  pushBlock(buckets, x - ox * 0.4, tileY, z + oz * 0.45, 0.24, 0xf282eb, 'emissive', 0.14, 0.14);
                }
              }
            }
          } else {
            const eastFleckEmissive = eastBiome === 4 ? 0x48e5b5 : 0xff1e38;
            if (microSeed > 0.74) {
              pushBlock(buckets, x + ox, tileY, z + oz, 0.34, eastFleckEmissive, 'emissive', 0.2, 0.2);
              pushBlock(buckets, x - ox * 0.5, tileY, z - oz * 0.5, 0.26, ribColB, 'matte', 0.26, 0.26);
            } else {
              pushBlock(buckets, x + ox, tileY, z + oz, 0.26, ribColA, 'matte', 0.34, 0.32);
              if (microSeed > 0.52) {
                pushBlock(buckets, x - ox * 0.45, tileY, z + oz * 0.45, 0.18, ribColB, 'matte', 0.22, 0.22);
              }
            }
          }
        };

        if (layout.height >= 2.45) {
          pushBlock(buckets, x, 0, z, layout.height - 0.45, cliffSideCol, 'matte', 1, 1);
          pushBlock(buckets, x, layout.height - 0.45, z, 0.45, topColor, 'matte', 1, 1);
          emitSurfaceMicroDetail(layout.height);

          // Protruding cliffside ribs (or glowing arcane veins on Soul Land / Mystical) inset into stepped mound slopes
          if (layout.height >= 3.0) {
            const dirs: readonly [number, number][] = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ];
            for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
              const [dx, dz] = dirs[dIdx];
              const nx = x + dx;
              const nz = z + dz;
              if (isGameplayPlainTile(nx, nz, isEastSide)) continue;
              const nLayout = getDioramaCellLayout(nx, nz, isEastSide, westBiome, eastBiome);
              const nH = nLayout.isWaterPool || nLayout.isDryFissure ? 1 : nLayout.height;
              if (layout.height - nH >= 1.5 && hash2d(x * 7.3 + dIdx * 3.1, z * 5.9 - dIdx * 1.7) > 0.58) {
                const ribCol = hash2d(x * 11, z * 13 + dIdx) > 0.48 ? ribColA : ribColB;
                const ribY = layout.height - 1.35 - (Math.abs(x + z) % 2) * 0.55;
                if (ribY >= nH + 0.1) {
                  const isArcaneVein = !isEastSide && (westBiome === 3 || westBiome === 4) && hash2d(x * 3.7, z * 8.3 + dIdx) > 0.58;
                  pushBlock(
                    buckets,
                    x + dx * 0.38,
                    ribY,
                    z + dz * 0.38,
                    0.68,
                    isArcaneVein ? (westBiome === 4 ? 0xe09cff : 0xb89eff) : ribCol,
                    isArcaneVein ? 'emissive' : 'matte',
                    dz !== 0 ? 1.15 : 0.44,
                    dx !== 0 ? 1.15 : 0.44
                  );
                }
              }
            }
          }
          continue;
        }

        // Standard y = 2.0 flat tile; emit canyon wall column when bordering a sunken water pool or dry chasm
        pushBlock(buckets, x, h - 0.45, z, 0.45, topColor, 'matte', 1, 1);
        emitSurfaceMicroDetail(h);
        if (!isEastSide) {
          const checkSink = (nx: number, nz: number) => {
            const nl = getDioramaCellLayout(nx, nz, false, westBiome, eastBiome);
            return nl.isWaterPool || nl.isDryFissure;
          };
          if (checkSink(x + 1, z) || checkSink(x - 1, z) || checkSink(x, z + 1) || checkSink(x, z - 1)) {
            pushBlock(buckets, x, 0, z, h - 0.45, cliffSideCol, 'matte', 1, 1);
          }
        }
      }
    }

    buildFloatingIslandUndersides(buckets, { west, east }, westBiome, eastBiome);
    buildIslandEdgeVariations(buckets, { west, east }, westBiome, eastBiome);
    buildIslandSceneryProps(buckets, { west, east }, westBiome, eastBiome);
  }

  if (bridge) {
    for (const bridgeZ of BRIDGE_LANE_CENTERS_Z) {
      buildCentralSkyBridge(buckets, bridgeZ);
    }
  }
}

function finalizeVoxelWorldData(
  buckets: Record<VoxelBucket, VoxelInstance[]>
): VoxelWorldData {
  return {
    matte: buckets.matte,
    accent: buckets.accent,
    emissive: buckets.emissive,
    water: buckets.water,
    sway: buckets.sway,
    crystals: [],
    totalBlocks:
      buckets.matte.length +
      buckets.accent.length +
      buckets.emissive.length +
      buckets.water.length +
      buckets.sway.length,
    westKeepCenter: { x: -72, y: DEPLOYMENT_GROUND_Y, z: 0 },
    eastKeepCenter: { x: 72, y: DEPLOYMENT_GROUND_Y, z: 0 },
  };
}

export function generateSideIslandVoxelWorld(
  side: 'west' | 'east' | 'bridge',
  biomeIndex: IslandSlotIndex = 0
): VoxelWorldData {
  const buckets: Record<VoxelBucket, VoxelInstance[]> = {
    matte: [],
    accent: [],
    emissive: [],
    water: [],
    sway: [],
  };

  populateSideWorld(buckets, {
    west: side === 'west',
    east: side === 'east',
    bridge: side === 'bridge',
    westBiome: side === 'west' ? biomeIndex : 0,
    eastBiome: side === 'east' ? biomeIndex : 0,
  });

  return finalizeVoxelWorldData(buckets);
}

export function generateVoxelWorld(
  westBiome: IslandSlotIndex = 0,
  eastBiome: IslandSlotIndex = 0
): VoxelWorldData {
  const buckets: Record<VoxelBucket, VoxelInstance[]> = {
    matte: [],
    accent: [],
    emissive: [],
    water: [],
    sway: [],
  };

  populateSideWorld(buckets, {
    west: true,
    east: true,
    bridge: true,
    westBiome,
    eastBiome,
  });

  return finalizeVoxelWorldData(buckets);
}
