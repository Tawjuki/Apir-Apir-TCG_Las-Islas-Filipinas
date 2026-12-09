import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOARD_HALF_X,
  BOARD_HALF_Z,
  BRIDGE_HALF_SPAN_X,
  BRIDGE_HALF_WIDTH_Z,
  BRIDGE_LANE_CENTERS_Z,
  buildStoredSystemaFloatingCubes,
  DEPLOYMENT_GROUND_Y,
  EAST_ISLAND_THEMES,
  generateSideIslandVoxelWorld,
  generateVoxelWorld,
  getTerrainHeight,
  ISLAND_BASE_RADIUS,
  ISLAND_EAST_CENTER_X,
  ISLAND_EAST_MAX_X,
  ISLAND_EAST_MIN_X,
  ISLAND_HALF_Z,
  ISLAND_WEST_CENTER_X,
  ISLAND_WEST_MAX_X,
  ISLAND_WEST_MIN_X,
  isBridgeTile,
  isDaisZone,
  isEastIslandTile,
  isRiverBankTile,
  isRiverTile,
  isSkyGapTile,
  isSystemaEastTile,
  isWestIslandTile,
  PLAYER_DEPLOYMENT_ZONE,
  PLAYER_ISLAND_COUNT,
  PLAYFIELD_HALF_X,
  PLAYFIELD_HALF_Z,
  RIVER_BOULDERS,
  WEST_ISLAND_THEMES,
  WORLD_DEPTH,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  WORLD_WIDTH,
  type IslandSlotIndex,
  type VoxelBucket,
  type VoxelInstance,
} from './voxelWorld';
import * as THREE from 'three';
import {
  BIG_SEA_ISLAND_SPECS,
  BOARD_INNER_HALF_X,
  BOARD_INNER_HALF_Z,
  BOARD_OUTER_HALF_X,
  BOARD_OUTER_HALF_Z,
  PROJECTOR_FLOOR_Y,
  SEA_ISLAND_SPECS,
} from './islandMonuments';
import {
  BATTLE_WEST_ISLAND_CENTER_X,
  EAST_SKY_FALL_START_Y,
  PREP_SHOP_CAM_POS,
  PREP_SHOP_LOOK_AT,
  PREP_WEST_ISLAND_CENTER_X,
  PREP_WEST_ISLAND_LIFT_Y,
  PREP_WEST_ISLAND_SCALE,
  computeBridgeVoxelThreshold,
  evaluateSkyFallOffsetY,
  mapBoardToWestIslandLogicalXZ,
  mapWestIslandLogicalToBoard,
} from './playSceneHelpers';
import {
  SHOP_CABINET_COLS,
  SHOP_CABINET_LOCAL_X,
  SHOP_CABINET_LOCAL_Z,
  SHOP_CABINET_ROWS,
  SHOP_CABINET_SLOT_COUNT,
  createShopCabinet3D,
} from './shopCabinet3d';

test('voxel world forms two circular organic floating islands above the lower board with no river', () => {
  assert.equal(WORLD_WIDTH, 288);
  assert.equal(WORLD_DEPTH, 288);
  assert.equal(ISLAND_WEST_MIN_X, -89);
  assert.equal(ISLAND_WEST_MAX_X, -8);
  assert.equal(ISLAND_EAST_MIN_X, 8);
  assert.equal(ISLAND_EAST_MAX_X, 89);
  assert.equal(ISLAND_HALF_Z, 42);

  // Circular proportions (~80 x 80 each) with rounded corners cut away unlike a box
  assert.equal(isWestIslandTile(-48, 0), true);
  assert.equal(isWestIslandTile(-48, 35), true);
  assert.equal(isWestIslandTile(-48, -35), true);
  assert.equal(isWestIslandTile(-86, -38), false);
  assert.equal(isWestIslandTile(-86, 38), false);
  assert.equal(isWestIslandTile(-10, -36), false);
  assert.equal(isWestIslandTile(-10, 36), false);
  assert.equal(isWestIslandTile(-8, 0), true);

  assert.equal(isEastIslandTile(48, 0), true);
  assert.equal(isEastIslandTile(48, 35), true);
  assert.equal(isEastIslandTile(48, -35), true);
  assert.equal(isEastIslandTile(86, -38), false);
  assert.equal(isEastIslandTile(86, 38), false);
  assert.equal(isEastIslandTile(10, -36), false);
  assert.equal(isEastIslandTile(10, 36), false);
  assert.equal(isEastIslandTile(8, 0), true);

  // Square lower tabletop board dimensions & islands hovering cleanly inside it
  assert.equal(BOARD_HALF_X, BOARD_HALF_Z);
  assert.equal(PLAYFIELD_HALF_X, PLAYFIELD_HALF_Z);
  assert.equal(BOARD_INNER_HALF_X, BOARD_INNER_HALF_Z);
  assert.equal(BOARD_OUTER_HALF_X, BOARD_OUTER_HALF_Z);
  assert.ok(ISLAND_WEST_MIN_X > -BOARD_INNER_HALF_X);
  assert.ok(ISLAND_EAST_MAX_X < BOARD_INNER_HALF_X);
  assert.ok(ISLAND_HALF_Z < BOARD_INNER_HALF_Z);

  // Open air gap separates the two islands with zero water/river
  assert.equal(isSkyGapTile(0, 0), true);
  assert.equal(isSkyGapTile(0, 15), true);
  assert.equal(isSkyGapTile(-48, 45), true);
  assert.equal(isRiverTile(0, 0), false);
  assert.equal(isRiverTile(-48, 46), false);
  assert.equal(isRiverTile(48, -46), false);
  assert.equal(RIVER_BOULDERS.length, 0);

  // Outer void stays empty ground height 0, circular islands sit flat at DEPLOYMENT_GROUND_Y
  assert.equal(getTerrainHeight(WORLD_MIN_X, WORLD_MIN_Z), 0);
  assert.equal(getTerrainHeight(WORLD_MAX_X, WORLD_MAX_Z), 0);
  assert.equal(getTerrainHeight(0, 0), 0);
  assert.equal(getTerrainHeight(-48, 10), DEPLOYMENT_GROUND_Y);
  assert.equal(getTerrainHeight(48, -10), DEPLOYMENT_GROUND_Y);

  const world = generateVoxelWorld();
  assert.ok(world.totalBlocks >= 28000, `Expected >= 28,000 total blocks (2x density), got ${world.totalBlocks}`);
  assert.ok(world.matte.length > 0);
  assert.ok(world.accent.length > 0);
  assert.ok(world.emissive.length > 0);
  assert.equal(world.water.length, 0);
  assert.ok(world.sway.length > 0);

  // Both floating islands have tapered rocky undersides staying cleanly ABOVE the lower board deck
  const westUnderside = world.matte.filter((v) => v.x < -8 && v.y - v.sy / 2 < 0);
  const eastUnderside = world.matte.filter((v) => v.x > 8 && v.y - v.sy / 2 < 0);
  assert.ok(westUnderside.length >= 20);
  assert.ok(eastUnderside.length >= 20);
  const lowestVoxelBottom = Math.min(...[...westUnderside, ...eastUnderside].map((v) => v.y - v.sy / 2));
  assert.ok(lowestVoxelBottom > PROJECTOR_FLOOR_Y + 3.5);
  // Both islands exhibit varied coastal edge curb palettes across sectors
  const westEdgeColors = new Set(
    world.matte
      .filter((v) => v.x < -8 && Math.abs(v.sy - 0.32) < 0.01)
      .map((v) => v.color)
  );
  const eastEdgeColors = new Set(
    world.matte
      .filter((v) => v.x > 8 && Math.abs(v.sy - 0.32) < 0.01)
      .map((v) => v.color)
  );
  assert.ok(westEdgeColors.size >= 6, `Expected varied West shore edge colors, got ${westEdgeColors.size}`);
  assert.ok(eastEdgeColors.size >= 6, `Expected varied East shore edge colors, got ${eastEdgeColors.size}`);
});

test('player deployment zone stays clear, flat, and set back from the island edge on the West Island', () => {
  const width = PLAYER_DEPLOYMENT_ZONE.maxX - PLAYER_DEPLOYMENT_ZONE.minX;
  const depth = PLAYER_DEPLOYMENT_ZONE.maxZ - PLAYER_DEPLOYMENT_ZONE.minZ;
  assert.ok(Math.abs(width - 44 / 1.25) < 0.05, `Expected width ~35.2, got ${width}`);
  assert.ok(Math.abs(depth - 38 / 1.5) < 0.05, `Expected height ~25.33, got ${depth}`);
  assert.equal(PLAYER_DEPLOYMENT_ZONE.size, 35.2);
  assert.equal(PLAYER_DEPLOYMENT_ZONE.lanes, 1);

  assert.equal(PLAYER_DEPLOYMENT_ZONE.minZ, -PLAYER_DEPLOYMENT_ZONE.maxZ);
  assert.equal(PLAYER_DEPLOYMENT_ZONE.minX, -62);
  assert.equal(PLAYER_DEPLOYMENT_ZONE.maxX, -26.8);

  // Every corner sits comfortably inside the circular shore rather than hugging the cliff edge
  for (const cx of [PLAYER_DEPLOYMENT_ZONE.minX, PLAYER_DEPLOYMENT_ZONE.maxX]) {
    for (const cz of [PLAYER_DEPLOYMENT_ZONE.minZ, PLAYER_DEPLOYMENT_ZONE.maxZ]) {
      const distFromCenter = Math.hypot(cx - ISLAND_WEST_CENTER_X, cz);
      assert.ok(distFromCenter <= ISLAND_BASE_RADIUS - 5, `Corner (${cx}, ${cz}) too close to edge: r=${distFromCenter}`);
    }
  }
  assert.ok(ISLAND_EAST_CENTER_X > 0);

  for (let x = Math.ceil(PLAYER_DEPLOYMENT_ZONE.minX); x <= Math.floor(PLAYER_DEPLOYMENT_ZONE.maxX); x++) {
    for (let z = Math.ceil(PLAYER_DEPLOYMENT_ZONE.minZ); z <= Math.floor(PLAYER_DEPLOYMENT_ZONE.maxZ); z++) {
      assert.equal(isWestIslandTile(x, z), true);
      assert.equal(getTerrainHeight(x, z), DEPLOYMENT_GROUND_Y);
      assert.equal(isRiverTile(x, z), false);
    }
  }
});

test('one central sky bridge spans the middle gap between West and East islands at z = 0', () => {
  assert.equal(BRIDGE_LANE_CENTERS_Z.length, 1);
  assert.equal(BRIDGE_LANE_CENTERS_Z[0], 0);
  assert.equal(isSkyGapTile(0, 0), true);
  assert.equal(isSkyGapTile(0, 15), true);
  assert.equal(isSkyGapTile(0, -15), true);

  assert.equal(isBridgeTile(0, 0), true);
  assert.equal(isBridgeTile(-BRIDGE_HALF_SPAN_X, 0), true);
  assert.equal(isBridgeTile(BRIDGE_HALF_SPAN_X, 0), true);
  assert.equal(isBridgeTile(0, BRIDGE_HALF_WIDTH_Z), true);
  assert.equal(isBridgeTile(0, -BRIDGE_HALF_WIDTH_Z), true);
  // No side bridges away from the middle
  assert.equal(isBridgeTile(0, -14), false);
  assert.equal(isBridgeTile(0, 14), false);
});

test('west podium is removed so westKeepCenter sits flush on West Island flat ground', () => {
  const world = generateVoxelWorld();
  assert.equal(world.westKeepCenter.x, -72);
  assert.equal(world.westKeepCenter.y, DEPLOYMENT_GROUND_Y);
  assert.equal(world.westKeepCenter.z, world.eastKeepCenter.z);

  assert.equal(getTerrainHeight(-72, 0), DEPLOYMENT_GROUND_Y);
  assert.equal(isDaisZone(-72, 0), false);

  const raisedPodiumObstacles = [...world.matte, ...world.accent, ...world.emissive].filter(
    (v) => Math.abs(v.x + 72) <= 6 && Math.abs(v.z) <= 6 && v.y + v.sy / 2 > DEPLOYMENT_GROUND_Y + 0.05
  );
  assert.equal(raisedPodiumObstacles.length, 0);

  // Verify no central stone/crimson road colors appear along z = 0 between Keep and bridgeheads
  const westCenterTile = world.matte.find((v) => v.x === -20 && v.z === 0 && v.y > 1);
  assert.ok(westCenterTile);
  assert.notEqual(westCenterTile.color, 0xc29e68);
  assert.notEqual(westCenterTile.color, 0xb38e58);

  const eastCenterTile = world.matte.find((v) => v.x === 20 && v.z === 0 && v.y > 1);
  assert.ok(eastCenterTile);
  assert.notEqual(eastCenterTile.color, 0x3b1b2b);
  assert.notEqual(eastCenterTile.color, 0x2e1726);
});

test('east island stays flat without floating cubes while stored cube generator preserves them for later', () => {
  assert.equal(isSystemaEastTile(-20, 0), false);
  assert.equal(isSystemaEastTile(0, 0), false);
  assert.equal(isRiverBankTile(8, 0), true);
  assert.equal(isSystemaEastTile(8, 0), true);
  assert.equal(isSystemaEastTile(-8, 0), false);
  assert.equal(isSystemaEastTile(20, 0), true);
  assert.equal(isSystemaEastTile(72, 0), true);

  assert.equal(getTerrainHeight(72, 0), DEPLOYMENT_GROUND_Y);
  assert.equal(getTerrainHeight(60, 0), DEPLOYMENT_GROUND_Y);

  const world = generateVoxelWorld();
  assert.equal(world.eastKeepCenter.x, 72);
  assert.equal(world.eastKeepCenter.y, DEPLOYMENT_GROUND_Y);

  // No floating cubes emitted into the active world right now
  const liveFloatingCubes = world.matte.filter(
    (v) => v.x > 60 && v.sx >= 3 && v.sy >= 3 && v.sz >= 3 && v.y - v.sy / 2 >= 4.5
  );
  assert.equal(liveFloatingCubes.length, 0);
  assert.equal(world.crystals.length, 0);

  // Stored cube builder still produces the cube geometry on demand when needed later
  const storedBuckets: Record<VoxelBucket, VoxelInstance[]> = {
    matte: [],
    accent: [],
    emissive: [],
    water: [],
    sway: [],
  };
  buildStoredSystemaFloatingCubes(storedBuckets);
  assert.ok(storedBuckets.matte.length >= 10);
  assert.ok(storedBuckets.emissive.length >= 3);
});

test('all 5 West and East island biomes generate distinct terrains and split cleanly from central bridge', () => {
  assert.equal(PLAYER_ISLAND_COUNT, 5);
  assert.equal(WEST_ISLAND_THEMES.length, 5);
  assert.equal(EAST_ISLAND_THEMES.length, 5);
  assert.deepEqual(
    WEST_ISLAND_THEMES.map((theme) => theme.name),
    ['Olympia', 'Homestead', 'Coral Abyss', 'Soul Land', 'Mystical']
  );

  const westTopColors = new Set<number>();
  const eastTopColors = new Set<number>();

  for (let i = 0; i < PLAYER_ISLAND_COUNT; i++) {
    const idx = i as IslandSlotIndex;
    const west = generateSideIslandVoxelWorld('west', idx);
    const east = generateSideIslandVoxelWorld('east', idx);

    assert.equal(west.water.length, 0);
    assert.equal(west.crystals.length, 0);
    assert.equal(east.water.length, 0);
    assert.equal(east.crystals.length, 0);
    assert.ok(west.matte.every((v) => v.x <= ISLAND_WEST_MAX_X + 2));
    assert.ok(east.matte.every((v) => v.x >= ISLAND_EAST_MIN_X - 2));

    const wTile = west.matte.find((v) => v.x === -40 && v.z === 0 && Math.abs(v.sy - 0.45) < 0.01);
    const eTile = east.matte.find((v) => v.x === 40 && v.z === 0 && Math.abs(v.sy - 0.45) < 0.01);
    assert.ok(wTile);
    assert.ok(eTile);
    westTopColors.add(wTile.color);
    eastTopColors.add(eTile.color);

    // Every West island keeps the flat 10x10 dedicated building pad at (-72, 0) clear
    const raisedOnPad = [...west.matte, ...west.accent, ...west.emissive].filter(
      (v) => Math.abs(v.x + 72) <= 6 && Math.abs(v.z) <= 6 && v.y + v.sy / 2 > DEPLOYMENT_GROUND_Y + 0.05
    );
    assert.equal(raisedOnPad.length, 0);

    // Every West island keeps PLAYER_DEPLOYMENT_ZONE interior clear of raised scenery
    const raisedInDeploy = [...west.matte, ...west.accent, ...west.emissive, ...west.sway].filter(
      (v) =>
        v.x >= PLAYER_DEPLOYMENT_ZONE.minX + 0.5 &&
        v.x <= PLAYER_DEPLOYMENT_ZONE.maxX - 0.5 &&
        Math.abs(v.z) <= PLAYER_DEPLOYMENT_ZONE.maxZ - 0.5 &&
        v.y + v.sy / 2 > DEPLOYMENT_GROUND_Y + 0.05
    );
    assert.equal(raisedInDeploy.length, 0, `West biome ${idx} should keep deployment interior clear`);

    // Asymmetrical landscape props: North vs South scenery distributions must differ
    const northProps = [...west.sway, ...west.emissive].filter((v) => v.z < -14 && v.y >= DEPLOYMENT_GROUND_Y);
    const southProps = [...west.sway, ...west.emissive].filter((v) => v.z > 14 && v.y >= DEPLOYMENT_GROUND_Y);
    assert.ok(northProps.length > 0 && southProps.length > 0);
    const northSig = northProps.map((v) => `${v.x.toFixed(1)},${Math.abs(v.z).toFixed(1)}`).sort().join('|');
    const southSig = southProps.map((v) => `${v.x.toFixed(1)},${Math.abs(v.z).toFixed(1)}`).sort().join('|');
    assert.notEqual(northSig, southSig, `West biome ${idx} should use an asymmetrical north/south landscape layout`);

    // Floor inside deployment interior must not alternate in a strict 2x2 checkerboard pattern
    const deployInteriorTiles = west.matte.filter(
      (v) =>
        Math.abs(v.sy - 0.45) < 0.01 &&
        v.x >= -56 &&
        v.x <= -32 &&
        Math.abs(v.z) <= 8
    );
    if (idx === 4) {
      // Mystical uses a plain pinkish-bluish floor
      const uniqueMysticalColors = new Set(deployInteriorTiles.map((v) => v.color));
      assert.equal(uniqueMysticalColors.size, 1, 'Mystical floor should be plain pinkish-bluish without tiling noise');
      assert.equal(wTile.color, 0x8284c9);
    } else {
      let checkerMatches = 0;
      const colorByKey = new Map<string, number>();
      for (const tile of deployInteriorTiles) {
        colorByKey.set(`${tile.x},${tile.z}`, tile.color);
      }
      for (const tile of deployInteriorTiles) {
        const right = colorByKey.get(`${tile.x + 2},${tile.z}`);
        const up = colorByKey.get(`${tile.x},${tile.z + 2}`);
        const diag = colorByKey.get(`${tile.x + 2},${tile.z + 2}`);
        if (right !== undefined && up !== undefined && diag !== undefined) {
          if (tile.color === diag && right === up && tile.color !== right) {
            checkerMatches++;
          }
        }
      }
      assert.ok(checkerMatches < deployInteriorTiles.length * 0.25, `West biome ${idx} floor should not look checkered`);
    }

    // Sculpted 0.5-stepped elevated mounds along non-gameplay outer flanks (>= 2.5u) with zero sunken water pools or dry fissures
    const elevatedTerraceTiles = west.matte.filter(
      (v) => v.sx === 1 && v.sz === 1 && Math.abs(v.sy - 0.45) < 0.01 && v.y + v.sy / 2 >= 2.45
    );
    const sunkenWaterTiles = west.matte.filter(
      (v) => v.sx === 1 && v.sz === 1 && Math.abs(v.sy - 0.35) < 0.01 && Math.abs(v.y + v.sy / 2 - 1.4) < 0.05
    );
    const dryFissureBeds = west.matte.filter(
      (v) => v.sx === 1 && v.sz === 1 && Math.abs(v.sy - 1.15) < 0.01 && Math.abs(v.y + v.sy / 2 - 1.15) < 0.05
    );
    assert.ok(
      elevatedTerraceTiles.length >= 120,
      `West biome ${idx} should sculpt elevated outer mounds (>=120 tiles), got ${elevatedTerraceTiles.length}`
    );
    assert.equal(sunkenWaterTiles.length, 0, `West biome ${idx} should not carve sunken interior pools`);
    assert.equal(dryFissureBeds.length, 0, `West biome ${idx} should not carve internal dry fissures`);

    // 2x+ Voxel Density check over baseline (~6,280 West / ~7,690 East)
    assert.ok(
      west.totalBlocks >= 12500,
      `West biome ${idx} should use >= 12,500 voxels (2x baseline), got ${west.totalBlocks}`
    );
    assert.ok(
      east.totalBlocks >= 14500,
      `East biome ${idx} should use >= 14,500 voxels (2x baseline), got ${east.totalBlocks}`
    );

    if (idx === 0) {
      // Olympia: cream marble temple/ruins tones + golden flames
      const marbleBlocks = west.matte.filter((v) => v.color === 0xf2ede2 || v.color === 0xe3dac7);
      const flameBlocks = west.emissive.filter((v) => v.color === 0xffc65c);
      assert.ok(marbleBlocks.length >= 20, 'Olympia should feature cream marble Greek/Roman structures');
      assert.ok(flameBlocks.length >= 4, 'Olympia should include eternal golden braziers');
    }
    if (idx === 1) {
      // Homestead: flat farm crop tiles along North/South plots
      const cropTiles = west.matte.filter(
        (v) => Math.abs(v.sy - 0.45) < 0.01 && (v.color === 0x6bb53f || v.color === 0xe3b83e)
      );
      assert.ok(cropTiles.length >= 16, 'Homestead should feature flat wheat and vegetable farm plots');
    }
    if (idx === 2) {
      // Coral Abyss: vibrant reef corals and glowing shipwreck treasure
      const coralBlocks = west.matte.filter((v) => v.color === 0xff6b8b || v.color === 0x9b5de5);
      const abyssGlow = west.emissive.filter((v) => v.color === 0x4df2df || v.color === 0xffd147);
      assert.ok(coralBlocks.length >= 8, 'Coral Abyss should feature vibrant coral formations along the rim');
      assert.ok(abyssGlow.length >= 6, 'Coral Abyss should feature bioluminescent reef accents and shipwreck treasure');
    }
    if (idx === 3) {
      // Soul Land: pale spirit cyan lanterns/runes
      const soulGlow = west.emissive.filter((v) => v.color === 0x7bc8ff);
      assert.ok(soulGlow.length >= 8, 'Soul Land should feature glowing spirit torii/brazier accents');
    }
    if (idx === 4) {
      // Mystical: hovering sky crystal plinths off the outer rim and dense crystal formations
      const floatingPlinths = west.matte.filter(
        (v) => v.x < -8 && Math.abs(v.z) >= 40 && v.y >= 4.0
      );
      assert.ok(floatingPlinths.length >= 2, 'Mystical should feature hovering crystal sky plinths off the outer rim');
      assert.ok(west.emissive.length >= 30, 'Mystical should densely crown North and South rims with glowing crystals');
    }
  }

  assert.equal(westTopColors.size, 5, 'Each of the 5 West islands should have a distinct ground palette');
  assert.equal(eastTopColors.size, 5, 'Each of the 5 East islands should have a distinct ground palette');

  const bridge = generateSideIslandVoxelWorld('bridge');
  assert.ok(bridge.matte.length > 0);
  assert.ok(bridge.matte.every((v) => Math.abs(v.x) <= 9.5));
});

test('board sea design removes big centerpiece islands and uses varied non-square small islets inside the inner well', () => {
  assert.equal(BIG_SEA_ISLAND_SPECS.length, 0, 'Big centerpiece sea islands should be removed from the map');
  assert.ok(SEA_ISLAND_SPECS.length >= 16, 'Should scatter small satellite sea islands for archipelago scale');

  const archetypes = new Set(SEA_ISLAND_SPECS.map(([, , , archetype]) => archetype));
  assert.ok(archetypes.size >= 6, `Expected varied small island shapes, got ${archetypes.size}`);

  // Verify every small island sits cleanly inside the inner sea well (|x|, |z| within BOARD_INNER_HALF)
  for (const [ix, iz, sc] of SEA_ISLAND_SPECS) {
    const reach = 7 * sc;
    assert.ok(Math.abs(ix) + reach <= BOARD_INNER_HALF_X - 2, `Small sea island at (${ix}, ${iz}) exceeds X sea well`);
    assert.ok(Math.abs(iz) + reach <= BOARD_INNER_HALF_Z - 2, `Small sea island at (${ix}, ${iz}) exceeds Z sea well`);
  }

  // Verify coastal floating satellite islets are built from distinct 1x1 voxels in non-square shapes
  const world = generateVoxelWorld();
  const westCrescentVoxels = world.matte.filter(
    (v) => Math.abs(v.x + 84) <= 4 && Math.abs(v.z + 30) <= 4 && Math.abs(v.sy - 0.42) < 0.01
  );
  const eastRidgeVoxels = world.matte.filter(
    (v) => Math.abs(v.x - 84) <= 4 && Math.abs(v.z - 30) <= 4 && Math.abs(v.sy - 0.42) < 0.01
  );
  assert.ok(westCrescentVoxels.length >= 10, 'West crescent satellite islet should consist of multiple 1x1 voxels');
  assert.ok(eastRidgeVoxels.length >= 10, 'East ridge satellite islet should consist of multiple 1x1 voxels');
  assert.ok(westCrescentVoxels.every((v) => v.sx === 1 && v.sz === 1), 'West satellite islet should use 1x1 voxels');
  assert.ok(eastRidgeVoxels.every((v) => v.sx === 1 && v.sz === 1), 'East satellite islet should use 1x1 voxels');

  // Verify the voxel layouts form non-square silhouettes (crescent has hollow bay, ridge is elongated)
  const crescentKeys = new Set(westCrescentVoxels.map((v) => `${v.x},${v.z}`));
  assert.equal(crescentKeys.size, westCrescentVoxels.length, 'Voxel cells must not overlap');
  assert.ok(!crescentKeys.has('-83,-30'), 'West crescent islet should leave an open bay hollow');
  const ridgeXs = eastRidgeVoxels.map((v) => v.x);
  const ridgeZs = eastRidgeVoxels.map((v) => v.z);
  const ridgeSpanX = Math.max(...ridgeXs) - Math.min(...ridgeXs);
  const ridgeSpanZ = Math.max(...ridgeZs) - Math.min(...ridgeZs);
  assert.ok(ridgeSpanX > ridgeSpanZ, 'East elongated ridge islet should span wider along X than Z');
});

test('prep centered/scaled West island transform round-trips cleanly and East island sky-fall settles at y=0', () => {
  // Centered and scaled Prep West Island stays safely inside the tabletop sky-well & above sky floor
  assert.equal(PREP_WEST_ISLAND_CENTER_X, 0);
  assert.ok(PREP_WEST_ISLAND_SCALE > 1.4);
  assert.ok(ISLAND_BASE_RADIUS * PREP_WEST_ISLAND_SCALE < BOARD_INNER_HALF_X - 20);
  const lowestScaledPrepY = DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y - 15.18 * PREP_WEST_ISLAND_SCALE;
  assert.ok(lowestScaledPrepY > PROJECTOR_FLOOR_Y + 0.5);

  const prepParams = {
    centerX: PREP_WEST_ISLAND_CENTER_X,
    scaleXZ: PREP_WEST_ISLAND_SCALE,
    scaleY: PREP_WEST_ISLAND_SCALE,
    liftY: PREP_WEST_ISLAND_LIFT_Y,
    twistY: 0,
  };
  const boardPos = mapWestIslandLogicalToBoard(
    BATTLE_WEST_ISLAND_CENTER_X,
    DEPLOYMENT_GROUND_Y,
    0,
    prepParams,
    new THREE.Vector3()
  );
  assert.ok(Math.abs(boardPos.x - 0) < 1e-6);
  assert.ok(Math.abs(boardPos.y - (DEPLOYMENT_GROUND_Y + PREP_WEST_ISLAND_LIFT_Y)) < 1e-6);
  assert.ok(Math.abs(boardPos.z - 0) < 1e-6);

  const sampleBoard = mapWestIslandLogicalToBoard(-34.5, DEPLOYMENT_GROUND_Y, 7.25, prepParams, new THREE.Vector3());
  const roundTrip = mapBoardToWestIslandLogicalXZ(sampleBoard.x, sampleBoard.z, prepParams, { x: 0, z: 0 });
  assert.ok(Math.abs(roundTrip.x - -34.5) < 1e-6);
  assert.ok(Math.abs(roundTrip.z - 7.25) < 1e-6);

  assert.equal(evaluateSkyFallOffsetY(0), EAST_SKY_FALL_START_Y);
  let prevFallY = evaluateSkyFallOffsetY(0);
  for (let p = 0.1; p <= 1.0001; p += 0.1) {
    const curY = evaluateSkyFallOffsetY(p);
    assert.ok(curY <= prevFallY, `Expected slow sky descent to decrease monotonically at p=${p}`);
    prevFallY = curY;
  }
  assert.ok(evaluateSkyFallOffsetY(0.5) < EAST_SKY_FALL_START_Y && evaluateSkyFallOffsetY(0.5) > 20);
  assert.ok(evaluateSkyFallOffsetY(0.9) > 0 && evaluateSkyFallOffsetY(0.9) <= 4);
  assert.equal(evaluateSkyFallOffsetY(1), 0);

  // Bridge construction wave progresses smoothly from West (-9.5) toward East (+9.5) and lower ribs -> deck -> lanterns
  const westRib = computeBridgeVoxelThreshold({ x: -8, y: 1.0 });
  const westDeck = computeBridgeVoxelThreshold({ x: -8, y: 2.2 });
  const westLantern = computeBridgeVoxelThreshold({ x: -8, y: 3.6 });
  const eastDeck = computeBridgeVoxelThreshold({ x: 8, y: 2.2 });
  assert.ok(westRib < westDeck && westDeck < westLantern);
  assert.ok(westDeck < eastDeck);
});

test('createShopCabinet3D builds an empty 6-slot (2x3) tabletop cabinet left of Card Rack and disposes cleanly', () => {
  assert.equal(SHOP_CABINET_COLS, 3);
  assert.equal(SHOP_CABINET_ROWS, 2);
  assert.equal(SHOP_CABINET_SLOT_COUNT, 6);
  assert.ok(SHOP_CABINET_LOCAL_X < -150);
  assert.ok(SHOP_CABINET_LOCAL_Z < -45, 'Shop cabinet should sit cleanly left of Card Rack');

  const cabinet = createShopCabinet3D(false, false, 1);
  assert.equal(cabinet.slotHitMeshes.length, 6);
  assert.ok(cabinet.hitMesh);

  const anchors: THREE.Vector3[] = [];
  for (let i = 0; i < SHOP_CABINET_SLOT_COUNT; i++) {
    assert.equal(cabinet.getSlotHitIndex(cabinet.slotHitMeshes[i]), i);
    const pos = cabinet.getSlotAnchorLocal(i, new THREE.Vector3());
    assert.ok(pos.y > PROJECTOR_FLOOR_Y - 3.5, `Slot ${i} pedestal must sit above tabletop`);
    anchors.push(pos);
  }

  // Distinct upper and lower shelf heights and non-overlapping cubby centers
  const uniqueYs = new Set(anchors.map((a) => a.y.toFixed(2)));
  assert.equal(uniqueYs.size, 2, '2x3 shop cabinet should arrange 6 slots across 2 distinct shelf rows');
  for (let a = 0; a < anchors.length; a++) {
    for (let b = a + 1; b < anchors.length; b++) {
      assert.ok(anchors[a].distanceTo(anchors[b]) >= 8.0, `Slots ${a} and ${b} should remain well separated`);
    }
  }

  // Shop close-up camera sits squarely in front of cabinet mount looking back toward the cabinet
  assert.ok(PREP_SHOP_CAM_POS.z > PREP_SHOP_LOOK_AT.z);
  assert.ok(Math.abs(PREP_SHOP_LOOK_AT.x - SHOP_CABINET_LOCAL_Z) < 6);

  cabinet.update(1.5, true, 2, 0.016);
  cabinet.dispose();

  const overlayCabinet = createShopCabinet3D(false, false, 1, { mountMode: 'center_front' });
  const overlayAnchor = overlayCabinet.getAnchorLocal(new THREE.Vector3());
  assert.ok(Math.abs(overlayAnchor.x) < 1e-4, 'Overlay cabinet should be horizontally centered');
  assert.ok(Math.abs(overlayAnchor.y) < 1.5, 'Overlay cabinet should be vertically centered near y=0');
  assert.ok(Math.abs(overlayAnchor.z) < 1e-4, 'Overlay cabinet should be depth-centered');

  overlayCabinet.group.updateMatrixWorld(true);
  const signMesh = overlayCabinet.group.getObjectByName('ShopCabinetSignPlaque');
  assert.ok(signMesh, 'Shop cabinet should include front SHOP marquee sign');
  const signWorld = signMesh!.getWorldPosition(new THREE.Vector3());
  const signForward = new THREE.Vector3(0, 0, 1).applyQuaternion(
    signMesh!.getWorldQuaternion(new THREE.Quaternion())
  );
  assert.ok(signWorld.z > 5, 'Front SHOP sign should sit on the +Z front face');
  assert.ok(signForward.z > 0.99, 'Front SHOP sign should face straight +Z toward camera');

  overlayCabinet.update(1.5, true, 0, 0.016, 3);
  overlayCabinet.dispose();
});
