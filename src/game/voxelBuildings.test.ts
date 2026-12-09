import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  BUILDING_DEFINITIONS,
  BUILDING_LOT_HALF,
  BUILDING_LOT_SIZE,
  buildBuildingVoxelBoxes,
  buildFarmhouseVoxelBoxes,
  createVoxelBuilding,
  createVoxelFarmhouse,
  getBuildingDefinition,
  mergeBuildingBoxesByFinish,
  type BuildingVoxelBox,
} from './voxelBuildings';
import { getUnitsByClass } from './units';

test('catalog defines all 10 Makers buildings with matching Makers unit owners', () => {
  assert.equal(BUILDING_DEFINITIONS.length, 10);
  const makerUnits = getUnitsByClass('makers');
  assert.equal(makerUnits.length, 10);

  const makerUnitIds = new Set(makerUnits.map((u) => u.id));
  const buildingMakerIds = new Set(BUILDING_DEFINITIONS.map((b) => b.makerUnitId));
  assert.equal(buildingMakerIds.size, 10);

  for (const id of makerUnitIds) {
    assert.ok(buildingMakerIds.has(id), `Missing building for maker unit: ${id}`);
  }
});

const MIN_OPT_BOX_COUNTS: Record<string, number> = {
  farmhouse: 150,
  forge: 110,
  fishing_dock: 110,
  sari_sari_store: 120,
  vendor_stall: 110,
  watchtower: 130,
  lumber_mill: 120,
  underground_den: 85,
  punso_shrine: 100,
  mining_camp: 100,
};

test('every building fits strictly inside the 10x10 landscape footprint grounded at y = 0 with bottom-face optimization and living idle animations', () => {
  for (const def of BUILDING_DEFINITIONS) {
    assert.equal(def.lotSize, BUILDING_LOT_SIZE);
    const resolved = getBuildingDefinition(def.id);
    assert.equal(resolved.name, def.name);

    const boxes = buildBuildingVoxelBoxes(def.id);
    const minCount = MIN_OPT_BOX_COUNTS[def.id] ?? 85;
    assert.ok(
      boxes.length >= minCount,
      `${def.id} expected >= ${minCount} voxel boxes, got ${boxes.length}`
    );

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let groundBoxCount = 0;

    for (const box of boxes) {
      assert.ok(box.sx > 0 && box.sy > 0 && box.sz > 0, `${def.id} has non-positive box dimension`);
      assert.ok(box.yBottom >= 0, `${def.id} has negative yBottom (${box.yBottom})`);
      if (box.yBottom <= 0.001) {
        groundBoxCount++;
      }

      minX = Math.min(minX, box.x - box.sx / 2);
      maxX = Math.max(maxX, box.x + box.sx / 2);
      minY = Math.min(minY, box.yBottom);
      maxY = Math.max(maxY, box.yBottom + box.sy);
      minZ = Math.min(minZ, box.z - box.sz / 2);
      maxZ = Math.max(maxZ, box.z + box.sz / 2);
    }

    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;

    assert.equal(minY, 0, `${def.id} must sit flush at y = 0`);
    assert.ok(groundBoxCount > 0, `${def.id} must have ground-level boxes at y = 0`);
    assert.ok(minX >= -BUILDING_LOT_HALF - 1e-6, `${def.id} minX=${minX} exceeds -${BUILDING_LOT_HALF}`);
    assert.ok(maxX <= BUILDING_LOT_HALF + 1e-6, `${def.id} maxX=${maxX} exceeds ${BUILDING_LOT_HALF}`);
    assert.ok(minZ >= -BUILDING_LOT_HALF - 1e-6, `${def.id} minZ=${minZ} exceeds -${BUILDING_LOT_HALF}`);
    assert.ok(maxZ <= BUILDING_LOT_HALF + 1e-6, `${def.id} maxZ=${maxZ} exceeds ${BUILDING_LOT_HALF}`);
    assert.ok(spanX >= 5.0 && spanZ >= 5.0, `${def.id} footprint too small: spanX=${spanX}, spanZ=${spanZ}`);
    assert.ok(maxY >= 4.2 && maxY <= 10.0, `${def.id} maxY=${maxY} out of expected architectural range`);

    const merged = mergeBuildingBoxesByFinish(boxes);
    const nonEmptyFinishes = Object.values(merged).filter(Boolean);
    assert.ok(nonEmptyFinishes.length >= 2, `${def.id} should use multiple finishes`);

    const totalMergedVerts = nonEmptyFinishes.reduce(
      (sum, geo) => sum + (geo ? geo.getAttribute('position').count : 0),
      0
    );
    assert.ok(
      totalMergedVerts < boxes.length * 24,
      `${def.id} should cull ground-facing vertices (${totalMergedVerts} vs naive ${boxes.length * 24})`
    );

    for (const geo of nonEmptyFinishes) {
      geo?.dispose();
    }

    const visual = createVoxelBuilding(def.id, { castShadow: false });
    assert.ok(visual.group.children.length >= 2);

    const animGroups = visual.group.children.filter(
      (child): child is THREE.Group => child instanceof THREE.Group
    );
    assert.ok(animGroups.length >= 1, `${def.id} must have at least one animated sub-group`);

    const restSnapshots = animGroups.map((g) => ({
      pos: g.position.toArray(),
      rot: [g.rotation.x, g.rotation.y, g.rotation.z],
      scale: g.scale.toArray(),
    }));

    visual.update(1.37, true);
    let changed = false;
    animGroups.forEach((g, idx) => {
      for (const val of [
        g.position.x,
        g.position.y,
        g.position.z,
        g.rotation.x,
        g.rotation.y,
        g.rotation.z,
        g.scale.x,
        g.scale.y,
        g.scale.z,
      ]) {
        assert.ok(Number.isFinite(val), `${def.id} animated transform produced non-finite number`);
      }
      const prev = restSnapshots[idx];
      if (
        Math.abs(g.position.x - prev.pos[0]) > 1e-4 ||
        Math.abs(g.position.y - prev.pos[1]) > 1e-4 ||
        Math.abs(g.position.z - prev.pos[2]) > 1e-4 ||
        Math.abs(g.rotation.x - prev.rot[0]) > 1e-4 ||
        Math.abs(g.rotation.y - prev.rot[1]) > 1e-4 ||
        Math.abs(g.rotation.z - prev.rot[2]) > 1e-4 ||
        Math.abs(g.scale.x - prev.scale[0]) > 1e-4 ||
        Math.abs(g.scale.y - prev.scale[1]) > 1e-4 ||
        Math.abs(g.scale.z - prev.scale[2]) > 1e-4
      ) {
        changed = true;
      }
    });
    assert.ok(changed, `${def.id} update(1.37, true) should animate at least one sub-group`);

    visual.update(1.37, false);
    animGroups.forEach((g, idx) => {
      const prev = restSnapshots[idx];
      assert.ok(Math.abs(g.position.x - prev.pos[0]) < 1e-6);
      assert.ok(Math.abs(g.position.y - prev.pos[1]) < 1e-6);
      assert.ok(Math.abs(g.position.z - prev.pos[2]) < 1e-6);
      assert.ok(Math.abs(g.rotation.x) < 1e-6);
      assert.ok(Math.abs(g.rotation.y) < 1e-6);
      assert.ok(Math.abs(g.rotation.z) < 1e-6);
      assert.ok(Math.abs(g.scale.x - 1) < 1e-6);
      assert.ok(Math.abs(g.scale.y - 1) < 1e-6);
      assert.ok(Math.abs(g.scale.z - 1) < 1e-6);
    });

    visual.dispose();
  }
});

function findCoplanarFaceOverlaps(boxes: readonly BuildingVoxelBox[]): string[] {
  const eps = 0.009;
  const minOv = 0.008;
  const norm = boxes.map((b) => ({
    x0: b.x - b.sx / 2,
    x1: b.x + b.sx / 2,
    y0: b.yBottom,
    y1: b.yBottom + b.sy,
    z0: b.z - b.sz / 2,
    z1: b.z + b.sz / 2,
    color: `0x${b.color.toString(16)}`,
    anim: b.animTag ?? '',
  }));

  const hits: string[] = [];
  for (let a = 0; a < norm.length; a++) {
    const A = norm[a];
    for (let b = a + 1; b < norm.length; b++) {
      const B = norm[b];
      const ovX = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
      const ovY = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
      const ovZ = Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0);

      if (ovY > minOv && ovZ > minOv) {
        if (Math.abs(A.x1 - B.x1) <= eps) hits.push(`+X ${a}(${A.color}) vs ${b}(${B.color})`);
        if (Math.abs(A.x0 - B.x0) <= eps) hits.push(`-X ${a}(${A.color}) vs ${b}(${B.color})`);
      }
      if (ovX > minOv && ovZ > minOv) {
        if (Math.abs(A.y1 - B.y1) <= eps) hits.push(`+Y ${a}(${A.color}) vs ${b}(${B.color})`);
        // Static ground-level bottom faces (yBottom <= 0.001) are culled by mergeBuildingBoxesByFinish
        if (Math.abs(A.y0 - B.y0) <= eps && !(A.y0 <= 0.001 && !A.anim && !B.anim)) {
          hits.push(`-Y ${a}(${A.color}) vs ${b}(${B.color})`);
        }
      }
      if (ovX > minOv && ovY > minOv) {
        if (Math.abs(A.z1 - B.z1) <= eps) hits.push(`+Z ${a}(${A.color}) vs ${b}(${B.color})`);
        if (Math.abs(A.z0 - B.z0) <= eps) hits.push(`-Z ${a}(${A.color}) vs ${b}(${B.color})`);
      }
    }
  }
  return hits;
}

test('no building has coplanar same-normal overlapping voxel faces (Z-fighting)', () => {
  for (const def of BUILDING_DEFINITIONS) {
    const hits = findCoplanarFaceOverlaps(buildBuildingVoxelBoxes(def.id));
    assert.deepEqual(hits, [], `${def.id} has coplanar face overlaps: ${hits.join(', ')}`);
  }

  const arenaFarmhouseHits = findCoplanarFaceOverlaps(buildFarmhouseVoxelBoxes());
  assert.deepEqual(
    arenaFarmhouseHits,
    [],
    `buildFarmhouseVoxelBoxes has coplanar face overlaps: ${arenaFarmhouseHits.join(', ')}`
  );
});

test('all buildings and PlayView farmhouse carry triplanar UVs and pastel crayon textures', () => {
  const assertVisualHasCrayonTextures = (root: THREE.Group, label: string) => {
    let meshCount = 0;
    let mapCount = 0;
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.geometry.type === 'PlaneGeometry') return;
      meshCount++;
      const posAttr = obj.geometry.getAttribute('position');
      const uvAttr = obj.geometry.getAttribute('uv');
      assert.ok(uvAttr, `${label}: building mesh missing triplanar uv attribute`);
      assert.equal(uvAttr.count, posAttr.count, `${label}: uv count must match vertex count`);
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        assert.ok(mat.bumpMap, `${label}: building material missing pastel crayon bumpMap`);
        if (mat.metalness < 0.5 && mat.roughness > 0.2) {
          assert.ok(mat.map, `${label}: matte/wood/stone/emissive material missing crayon map`);
          assert.ok(mat.roughnessMap, `${label}: material missing crayon roughnessMap`);
          mapCount++;
        }
      }
    });
    assert.ok(meshCount >= 2, `${label}: expected multiple building finish meshes`);
    assert.ok(mapCount >= 2, `${label}: expected pastel crayon maps on building finishes`);
  };

  for (const def of BUILDING_DEFINITIONS) {
    const visual = createVoxelBuilding(def.id, { castShadow: false });
    assertVisualHasCrayonTextures(visual.group, def.id);
    visual.dispose();
  }

  const arenaFarmhouse = createVoxelFarmhouse(
    {
      id: 'test-slot',
      side: 'west',
      laneIndex: 1,
      slotIndex: 0,
      isBuildingDedicatedSlot: true,
      buildingVisibleOnMap: true,
      markerType: 'flag',
      status: 'occupied',
      center: { x: 0, y: 0, z: 0 },
      bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 },
      flagPosition: { x: 0, y: 0, z: 0 },
      reservedByUnitId: null,
      buildingId: 'test-farmhouse',
      buildingKind: 'farmhouse',
    },
    false
  );
  assertVisualHasCrayonTextures(arenaFarmhouse.group, 'arena-farmhouse');
  arenaFarmhouse.dispose();
});
