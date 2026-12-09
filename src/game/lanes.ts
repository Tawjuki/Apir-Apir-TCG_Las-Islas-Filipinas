import {
  BRIDGE_LANE_CENTERS_Z,
  PLAYER_DEPLOYMENT_ZONE,
  type LaneDeploymentZone,
} from './voxelWorld';

export type LaneIndex = 0 | 1 | 2 | 3;

export type BuildingSlotStatus = 'empty' | 'reserved' | 'under_construction' | 'occupied';

export interface WorldBounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldPoint3D {
  x: number;
  y: number;
  z: number;
}

export type ForgeWeaponProperty = 'piercing' | 'cleaving' | 'heavy';

export type VendorCharmId =
  | 'warriors_charm'
  | 'guardians_charm'
  | 'travelers_charm'
  | 'hunters_charm';

export interface BuildingSlotPassiveRuntime {
  prodTimer: number;
  resourceCount: number;
  storedCount: number;
  storedForgeWeapons: ForgeWeaponProperty[];
  storedVendorItems: VendorCharmId[];
  denStartSpawnDone: boolean;
}

export function createEmptyBuildingPassiveRuntime(): BuildingSlotPassiveRuntime {
  return {
    prodTimer: 0,
    resourceCount: 0,
    storedCount: 0,
    storedForgeWeapons: [],
    storedVendorItems: [],
    denStartSpawnDone: false,
  };
}

export interface LaneBuildingSlot {
  id: string;
  side: 'west' | 'east';
  laneIndex: number;
  slotIndex: number;
  /** Mechanic flag marking this region as a dedicated building slot */
  isBuildingDedicatedSlot: true;
  /** Kept false on the map until a unit constructs a building in this slot */
  buildingVisibleOnMap: boolean;
  /** Visual marker placed on the dedicated area while unbuilt ('none' when flagless) */
  markerType: 'none' | 'flag';
  status: BuildingSlotStatus;
  center: WorldPoint3D;
  bounds: WorldBounds2D;
  flagPosition: WorldPoint3D;
  reservedByUnitId: string | null;
  buildingId: string | null;
  buildingKind: string | null;
  isDestroyed?: boolean;
  passiveRuntime?: BuildingSlotPassiveRuntime;
}

export interface BattleLane {
  laneIndex: number;
  side: 'west' | 'east';
  bounds: WorldBounds2D;
  centerZ: number;
  bridgeCenterZ: number;
  groundY: number;
  buildingSlots: LaneBuildingSlot[];
}

export const BUILDING_SLOT_WIDTH_X = 10;
export const BUILDING_SLOT_DEPTH_Z = 10;
export const BUILDING_SLOT_CENTER_X = -56;

export function isPointInBounds(x: number, z: number, bounds: WorldBounds2D): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

function makeBuildingSlot(
  side: 'west' | 'east',
  laneIndex: number,
  slotIndex: number,
  slotCenterX: number,
  centerZ: number,
  groundY: number
): LaneBuildingSlot {
  const halfSlotX = BUILDING_SLOT_WIDTH_X / 2;
  const halfSlotZ = BUILDING_SLOT_DEPTH_Z / 2;
  return {
    id: `${side}-lane-${laneIndex}-building-slot-${slotIndex}`,
    side,
    laneIndex,
    slotIndex,
    isBuildingDedicatedSlot: true,
    buildingVisibleOnMap: false,
    markerType: 'none',
    status: 'empty',
    center: {
      x: slotCenterX,
      y: groundY,
      z: centerZ,
    },
    bounds: {
      minX: slotCenterX - halfSlotX,
      maxX: slotCenterX + halfSlotX,
      minZ: centerZ - halfSlotZ,
      maxZ: centerZ + halfSlotZ,
    },
    flagPosition: {
      x: slotCenterX,
      y: groundY,
      z: centerZ,
    },
    reservedByUnitId: null,
    buildingId: null,
    buildingKind: null,
  };
}

export function createEastMultiplayerLanes(
  zone: LaneDeploymentZone = PLAYER_DEPLOYMENT_ZONE
): BattleLane[] {
  const minX = Math.abs(zone.maxX);
  const maxX = Math.abs(zone.minX);
  const centerZ = (zone.minZ + zone.maxZ) * 0.5;
  const bridgeCenterZ = BRIDGE_LANE_CENTERS_Z[0] ?? centerZ;
  return [
    {
      laneIndex: 0,
      side: 'east',
      bounds: {
        minX,
        maxX,
        minZ: zone.minZ,
        maxZ: zone.maxZ,
      },
      centerZ,
      bridgeCenterZ,
      groundY: zone.groundY,
      buildingSlots: [makeBuildingSlot('east', 0, 0, 72, 0, zone.groundY)],
    },
  ];
}

export function createBattleLanes(
  zone: LaneDeploymentZone = PLAYER_DEPLOYMENT_ZONE
): BattleLane[] {
  const totalDepth = zone.maxZ - zone.minZ;
  const slotCenterX = Math.max(
    zone.minX + BUILDING_SLOT_WIDTH_X / 2 + 2,
    Math.min(zone.maxX - BUILDING_SLOT_WIDTH_X / 2 - 2, BUILDING_SLOT_CENTER_X)
  );

  // Unified Two-Island mode (lanes === 1): 1 dedicated building slot at (-72, 0) where the mythic spot used to be
  if (zone.lanes <= 1) {
    const centerZ = (zone.minZ + zone.maxZ) * 0.5;
    const bridgeCenterZ = BRIDGE_LANE_CENTERS_Z[0] ?? centerZ;
    const buildingSlots = [
      makeBuildingSlot(zone.side, 0, 0, -72, 0, zone.groundY),
    ];

    return [
      {
        laneIndex: 0,
        side: zone.side,
        bounds: {
          minX: zone.minX,
          maxX: zone.maxX,
          minZ: zone.minZ,
          maxZ: zone.maxZ,
        },
        centerZ,
        bridgeCenterZ,
        groundY: zone.groundY,
        buildingSlots,
      },
    ];
  }

  const laneDepth = totalDepth / zone.lanes;
  const lanes: BattleLane[] = [];

  for (let i = 0; i < zone.lanes; i++) {
    const laneMinZ = zone.minZ + i * laneDepth;
    const laneMaxZ = laneMinZ + laneDepth;
    const centerZ = laneMinZ + laneDepth * 0.5;
    const bridgeCenterZ = BRIDGE_LANE_CENTERS_Z[i] ?? centerZ;
    const slot = makeBuildingSlot(zone.side, i, 0, slotCenterX, centerZ, zone.groundY);

    lanes.push({
      laneIndex: i,
      side: zone.side,
      bounds: {
        minX: zone.minX,
        maxX: zone.maxX,
        minZ: laneMinZ,
        maxZ: laneMaxZ,
      },
      centerZ,
      bridgeCenterZ,
      groundY: zone.groundY,
      buildingSlots: [slot],
    });
  }

  return lanes;
}

export function getAllBuildingSlots(lanes: readonly BattleLane[]): LaneBuildingSlot[] {
  const slots: LaneBuildingSlot[] = [];
  for (const lane of lanes) {
    for (const slot of lane.buildingSlots) {
      slots.push(slot);
    }
  }
  return slots;
}

export function getLaneAtPosition(
  lanes: readonly BattleLane[],
  x: number,
  z: number
): BattleLane | null {
  for (const lane of lanes) {
    if (isPointInBounds(x, z, lane.bounds)) {
      return lane;
    }
  }
  return null;
}

export function findBuildingSlotAtPosition(
  lanes: readonly BattleLane[],
  x: number,
  z: number
): LaneBuildingSlot | null {
  for (const lane of lanes) {
    for (const slot of lane.buildingSlots) {
      if (slot.isBuildingDedicatedSlot && isPointInBounds(x, z, slot.bounds)) {
        return slot;
      }
    }
  }
  return null;
}

export function isDedicatedBuildingArea(
  lanes: readonly BattleLane[],
  x: number,
  z: number
): boolean {
  return findBuildingSlotAtPosition(lanes, x, z) !== null;
}

export function reserveBuildingSlot(slot: LaneBuildingSlot, unitId: string): boolean {
  if (!slot.isBuildingDedicatedSlot || slot.status !== 'empty') {
    return false;
  }
  slot.status = 'reserved';
  slot.reservedByUnitId = unitId;
  return true;
}

export function beginBuildingConstruction(
  slot: LaneBuildingSlot,
  unitId: string,
  buildingKind: string
): boolean {
  if (!slot.isBuildingDedicatedSlot) return false;
  if (slot.status === 'occupied') return false;
  if (slot.status === 'reserved' && slot.reservedByUnitId !== unitId) {
    return false;
  }
  slot.status = 'under_construction';
  slot.reservedByUnitId = unitId;
  slot.buildingKind = buildingKind;
  return true;
}

export function completeBuildingInSlot(
  slot: LaneBuildingSlot,
  buildingId: string,
  buildingKind: string
): boolean {
  if (!slot.isBuildingDedicatedSlot || slot.status === 'occupied') {
    return false;
  }
  slot.status = 'occupied';
  slot.buildingId = buildingId;
  slot.buildingKind = buildingKind;
  slot.reservedByUnitId = null;
  slot.buildingVisibleOnMap = true;
  slot.isDestroyed = false;
  slot.passiveRuntime = createEmptyBuildingPassiveRuntime();
  return true;
}

export function destroyBuildingInSlot(slot: LaneBuildingSlot): boolean {
  if (!slot.isBuildingDedicatedSlot || slot.status !== 'occupied') {
    return false;
  }
  slot.isDestroyed = true;
  slot.buildingVisibleOnMap = false;
  return true;
}

export function clearBuildingSlot(slot: LaneBuildingSlot): void {
  slot.status = 'empty';
  slot.reservedByUnitId = null;
  slot.buildingId = null;
  slot.buildingKind = null;
  slot.buildingVisibleOnMap = false;
  slot.isDestroyed = false;
  slot.passiveRuntime = undefined;
}
