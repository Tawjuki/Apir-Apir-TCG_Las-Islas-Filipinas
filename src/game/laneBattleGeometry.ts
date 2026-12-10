import type { BattleLane, LaneIndex } from './lanes';
import type { UnitFaction } from './units';
import {
  BRIDGE_HALF_SPAN_X,
  BRIDGE_HALF_WIDTH_Z,
  BRIDGE_LANE_CENTERS_Z,
  DEPLOYMENT_GROUND_Y,
  PLAYER_DEPLOYMENT_ZONE,
  getRiverCenterX,
  isIslandTile,
} from './voxelWorld';

export const BRIDGE_CROSS_HALF_X = BRIDGE_HALF_SPAN_X + 0.9;
export const BRIDGE_APPROACH_X = BRIDGE_HALF_SPAN_X + 2.2;
export const BRIDGE_SAFE_HALF_Z = BRIDGE_HALF_WIDTH_Z - 0.45;
export const RIVER_NO_WALK_HALF_X = BRIDGE_HALF_SPAN_X + 0.35;
export const ZONE_CENTER_X = -44.15;

export interface BridgeBoundedEntity {
  faction: UnitFaction;
  laneIndex: LaneIndex;
  laneOffsetZ: number;
  x: number;
  y: number;
  z: number;
}

export function isOnAnyBridgeDeck(x: number, z: number): boolean {
  if (Math.abs(x) > BRIDGE_CROSS_HALF_X) return false;
  return BRIDGE_LANE_CENTERS_Z.some((bz) => Math.abs(z - bz) <= BRIDGE_SAFE_HALF_Z + 0.25);
}

export function isUnitInRiverWater(x: number, z: number): boolean {
  return !isIslandTile(Math.round(x), Math.round(z)) && !isOnAnyBridgeDeck(x, z);
}

export function getBattleLaneGroundY(x: number, z?: number): number {
  const absX = Math.abs(x);
  if (absX > BRIDGE_HALF_SPAN_X + 0.6) {
    return DEPLOYMENT_GROUND_Y;
  }
  if (
    z !== undefined &&
    !BRIDGE_LANE_CENTERS_Z.some((bz) => Math.abs(z - bz) <= BRIDGE_HALF_WIDTH_Z + 0.35)
  ) {
    return DEPLOYMENT_GROUND_Y;
  }
  const bridgeBlend = Math.min(1, (BRIDGE_HALF_SPAN_X + 0.6 - absX) / 0.9);
  const archLift = Math.max(0, 1 - absX / (BRIDGE_HALF_SPAN_X + 0.5)) * 0.68;
  const bridgeTop = 2.36 + archLift;
  return DEPLOYMENT_GROUND_Y + (bridgeTop - DEPLOYMENT_GROUND_Y) * bridgeBlend;
}

export function clampToDeploymentSafeBounds(rawX: number, rawZ: number): { x: number; z: number } {
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;
  return {
    x: Number(Math.max(minX, Math.min(maxX, rawX)).toFixed(2)),
    z: Number(Math.max(minZ, Math.min(maxZ, rawZ)).toFixed(2)),
  };
}

export function getBridgeDeckZ(
  unit: Pick<BridgeBoundedEntity, 'laneIndex'>,
  lanes: readonly BattleLane[]
): number {
  const lane = lanes[unit.laneIndex];
  return (
    BRIDGE_LANE_CENTERS_Z[unit.laneIndex] ?? lane?.bridgeCenterZ ?? BRIDGE_LANE_CENTERS_Z[0] ?? 0
  );
}

export function getTargetBridgeLaneZ(
  unit: Pick<BridgeBoundedEntity, 'laneIndex' | 'laneOffsetZ'>,
  lanes: readonly BattleLane[]
): number {
  const bridgeZ = getBridgeDeckZ(unit, lanes);
  const spread = Math.max(0.95, BRIDGE_SAFE_HALF_Z - 1.1);
  const bridgeOffset = Math.max(-spread, Math.min(spread, unit.laneOffsetZ * 1.4));
  return bridgeZ + bridgeOffset;
}

export function constrainToDryGroundOrBridge(
  unit: BridgeBoundedEntity,
  prevX: number,
  prevZ: number,
  lanes: readonly BattleLane[]
): void {
  const bridgeZ = getBridgeDeckZ(unit, lanes);
  const rc = getRiverCenterX(unit.z);
  const distFromRiver = Math.abs(unit.x - rc);

  if (distFromRiver < RIVER_NO_WALK_HALF_X) {
    const matchedBridgeZ =
      BRIDGE_LANE_CENTERS_Z.find((bz) => Math.abs(unit.z - bz) <= BRIDGE_SAFE_HALF_Z + 0.15) ??
      (Math.abs(unit.z - bridgeZ) <= BRIDGE_SAFE_HALF_Z + 0.15 ? bridgeZ : null);

    if (matchedBridgeZ !== null && Math.abs(unit.x) <= BRIDGE_CROSS_HALF_X) {
      unit.z = Math.max(
        matchedBridgeZ - BRIDGE_SAFE_HALF_Z,
        Math.min(matchedBridgeZ + BRIDGE_SAFE_HALF_Z, unit.z)
      );
    } else {
      const prevRc = getRiverCenterX(prevZ);
      const bankSide =
        prevX !== prevRc
          ? Math.sign(prevX - prevRc)
          : unit.faction === 'allies'
            ? -1
            : 1;
      unit.x = rc + bankSide * (RIVER_NO_WALK_HALF_X + 0.2);
    }
  } else if (
    Math.abs(unit.x) <= BRIDGE_CROSS_HALF_X &&
    Math.abs(unit.z - bridgeZ) <= BRIDGE_HALF_WIDTH_Z + 0.4
  ) {
    unit.z = Math.max(
      bridgeZ - BRIDGE_SAFE_HALF_Z,
      Math.min(bridgeZ + BRIDGE_SAFE_HALF_Z, unit.z)
    );
  }

  // Keep units clear of outer coastal ocean tiles around either circular island, sliding smoothly along curved shores
  if (isUnitInRiverWater(unit.x, unit.z)) {
    const islandCenterX = unit.x >= 0 ? 48 : -48;
    if (!isUnitInRiverWater(prevX, prevZ)) {
      if (!isUnitInRiverWater(unit.x, prevZ * 0.94)) {
        unit.z = prevZ * 0.94;
      } else if (!isUnitInRiverWater(prevX, unit.z * 0.94)) {
        unit.x = prevX;
        unit.z *= 0.94;
      } else {
        unit.x = prevX + Math.sign(islandCenterX - prevX) * 0.25;
        unit.z = prevZ * 0.94;
        if (isUnitInRiverWater(unit.x, unit.z)) {
          unit.x = prevX;
          unit.z = prevZ;
        }
      }
    } else {
      unit.x += Math.sign(islandCenterX - unit.x) * 0.6;
      unit.z *= 0.92;
    }
  }

  unit.y = getBattleLaneGroundY(unit.x, unit.z);
}
