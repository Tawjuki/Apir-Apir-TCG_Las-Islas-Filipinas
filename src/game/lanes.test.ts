import assert from 'node:assert/strict';
import test from 'node:test';
import {
  beginBuildingConstruction,
  clearBuildingSlot,
  completeBuildingInSlot,
  createBattleLanes,
  findBuildingSlotAtPosition,
  getAllBuildingSlots,
  getLaneAtPosition,
  isDedicatedBuildingArea,
  isPointInBounds,
  reserveBuildingSlot,
} from './lanes';
import {
  buildFarmhouseCoreBoxes,
  buildFarmhouseVoxelBoxes,
  FARMHOUSE_BACK_CROP_PLOTS,
} from './voxelBuildings';
import {
  DEPLOYMENT_GROUND_Y,
  getTerrainHeight,
  isBridgeTile,
  isInsideDeploymentZone,
  isRiverTile,
  isWestIslandTile,
  PLAYER_DEPLOYMENT_ZONE,
} from './voxelWorld';

test('West Island holds 1 flagless dedicated building slot at (-72, 0) outside deployment zone on flat dry ground', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  assert.equal(lanes.length, PLAYER_DEPLOYMENT_ZONE.lanes);
  assert.equal(lanes.length, 1);

  const lane = lanes[0];
  assert.equal(lane.laneIndex, 0);
  assert.equal(lane.buildingSlots.length, 1);

  const slot = lane.buildingSlots[0];
  assert.equal(slot.isBuildingDedicatedSlot, true);
  assert.equal(slot.buildingVisibleOnMap, false);
  assert.equal(slot.markerType, 'none');
  assert.equal(slot.status, 'empty');
  assert.equal(slot.reservedByUnitId, null);
  assert.equal(slot.buildingId, null);
  assert.equal(slot.center.x, -72);
  assert.equal(slot.center.z, 0);
  assert.equal(slot.center.y, DEPLOYMENT_GROUND_Y);

  // Deployment zone holds no building slots / flags anymore
  assert.equal(isInsideDeploymentZone(slot.center.x, slot.center.z, PLAYER_DEPLOYMENT_ZONE), false);
  assert.equal(isPointInBounds(slot.center.x, slot.center.z, slot.bounds), true);

  // Ground under the entire dedicated building slot is flat dry West Island ground
  for (let x = Math.ceil(slot.bounds.minX); x <= Math.floor(slot.bounds.maxX); x++) {
    for (let z = Math.ceil(slot.bounds.minZ); z <= Math.floor(slot.bounds.maxZ); z++) {
      assert.equal(isWestIslandTile(x, z), true);
      assert.equal(getTerrainHeight(x, z), DEPLOYMENT_GROUND_Y);
      assert.equal(isRiverTile(x, z), false);
      assert.equal(isBridgeTile(x, z), false);
    }
  }

  assert.equal(getLaneAtPosition(lanes, -48, 0)?.laneIndex, 0);
  assert.equal(findBuildingSlotAtPosition(lanes, slot.center.x, slot.center.z)?.id, slot.id);
  assert.equal(isDedicatedBuildingArea(lanes, slot.center.x, slot.center.z), true);

  const allSlots = getAllBuildingSlots(lanes);
  assert.equal(allSlots.length, 1);
  assert.equal(new Set(allSlots.map((s) => s.id)).size, allSlots.length);
  assert.equal(isDedicatedBuildingArea(lanes, -48, 0), false);
  assert.equal(isDedicatedBuildingArea(lanes, -20, 0), false);
});

test('building slot lifecycle reserves, constructs, reveals on occupation, and resets cleanly', () => {
  const lanes = createBattleLanes();
  const slot = lanes[0].buildingSlots[0];

  assert.equal(reserveBuildingSlot(slot, 'unit-builder-1'), true);
  assert.equal(slot.status, 'reserved');
  assert.equal(slot.buildingVisibleOnMap, false);

  // Another unit cannot hijack a reserved slot
  assert.equal(reserveBuildingSlot(slot, 'unit-builder-2'), false);
  assert.equal(beginBuildingConstruction(slot, 'unit-builder-2', 'watchtower'), false);

  // Reserved unit begins construction (still not complete) and then completes building
  assert.equal(beginBuildingConstruction(slot, 'unit-builder-1', 'watchtower'), true);
  assert.equal(slot.status, 'under_construction');
  assert.equal(slot.buildingVisibleOnMap, false);

  assert.equal(completeBuildingInSlot(slot, 'bldg-watchtower-1', 'watchtower'), true);
  assert.equal(slot.status, 'occupied');
  assert.equal(slot.buildingVisibleOnMap, true);
  assert.equal(slot.buildingId, 'bldg-watchtower-1');
  assert.equal(slot.reservedByUnitId, null);

  clearBuildingSlot(slot);
  assert.equal(slot.status, 'empty');
  assert.equal(slot.buildingVisibleOnMap, false);
  assert.equal(slot.buildingId, null);
});

test('preview voxel farmhouse core fits inside 10x10 slot while 3 back 2x2 crop plots sit behind it on flat dry West Island ground', () => {
  const lanes = createBattleLanes();
  const lane = lanes[0];
  const slot = lane.buildingSlots[0];
  const coreBoxes = buildFarmhouseCoreBoxes();
  const fullBoxes = buildFarmhouseVoxelBoxes();
  assert.ok(coreBoxes.length >= 30);
  assert.ok(fullBoxes.length > coreBoxes.length);

  let minCoreX = Infinity;
  let maxCoreX = -Infinity;
  let minCoreY = Infinity;
  let maxCoreY = -Infinity;
  let minCoreZ = Infinity;
  let maxCoreZ = -Infinity;

  for (const box of coreBoxes) {
    minCoreX = Math.min(minCoreX, box.x - box.sx / 2);
    maxCoreX = Math.max(maxCoreX, box.x + box.sx / 2);
    minCoreY = Math.min(minCoreY, box.yBottom);
    maxCoreY = Math.max(maxCoreY, box.yBottom + box.sy);
    minCoreZ = Math.min(minCoreZ, box.z - box.sz / 2);
    maxCoreZ = Math.max(maxCoreZ, box.z + box.sz / 2);
  }

  const slotHalfX = (slot.bounds.maxX - slot.bounds.minX) / 2;
  const slotHalfZ = (slot.bounds.maxZ - slot.bounds.minZ) / 2;

  assert.equal(minCoreY, 0);
  assert.ok(maxCoreY >= 5.5 && maxCoreY <= 8.0);
  assert.ok(minCoreX >= -slotHalfX && maxCoreX <= slotHalfX);
  assert.ok(minCoreZ >= -slotHalfZ && maxCoreZ <= slotHalfZ);

  assert.equal(FARMHOUSE_BACK_CROP_PLOTS.length, 3);
  assert.equal(FARMHOUSE_BACK_CROP_PLOTS.filter((p) => p.status === 'grown').length, 2);
  assert.equal(FARMHOUSE_BACK_CROP_PLOTS.filter((p) => p.status === 'empty').length, 1);

  for (const plot of FARMHOUSE_BACK_CROP_PLOTS) {
    assert.equal(plot.size, 2);
    const worldMinX = slot.center.x + plot.localX - plot.size / 2;
    const worldMaxX = slot.center.x + plot.localX + plot.size / 2;
    const worldMinZ = slot.center.z + plot.localZ - plot.size / 2;
    const worldMaxZ = slot.center.z + plot.localZ + plot.size / 2;
    assert.ok(worldMaxX < slot.bounds.minX);
    for (let x = Math.ceil(worldMinX); x <= Math.floor(worldMaxX); x++) {
      for (let z = Math.ceil(worldMinZ); z <= Math.floor(worldMaxZ); z++) {
        assert.equal(isWestIslandTile(x, z), true);
        assert.equal(getTerrainHeight(x, z), DEPLOYMENT_GROUND_Y);
      }
    }
  }
});
