import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_UNIT_ENTRIES,
  ALL_UNIT_IDS,
  UNIT_CLASSES,
  UNIT_DEFINITIONS,
  createUnitModel,
  getUnitDefinition,
  getUnitsByClass,
} from './index';
import { VoxelSculptGrid, type VoxelCell } from '../mythics/voxelGrid';
import { buildSegmentedArticulatedGrids } from './jointRig';
import { ARTICULATED_ANIM_CONFIGS, evaluateArticulatedPose, isArticulatedUnitId } from './animations';
import type { BodyArchetype, BodyBuild, UnitClassId, UnitId, UnitVoxelBox } from './types';

function computeBoxesBounds(
  boxes: readonly UnitVoxelBox[],
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0
): THREE.Box3 {
  const box = new THREE.Box3();
  const min = new THREE.Vector3();
  const max = new THREE.Vector3();
  for (const b of boxes) {
    min.set(
      offsetX + b.x - b.sx * 0.5,
      offsetY + b.y - b.sy * 0.5,
      offsetZ + b.z - b.sz * 0.5
    );
    max.set(
      offsetX + b.x + b.sx * 0.5,
      offsetY + b.y + b.sy * 0.5,
      offsetZ + b.z + b.sz * 0.5
    );
    box.expandByPoint(min);
    box.expandByPoint(max);
  }
  return box;
}

function computeGridBounds(
  grid: VoxelSculptGrid,
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0
): THREE.Box3 {
  const box = new THREE.Box3();
  const b = grid.getBounds();
  if (!b) return box;
  box.min.set(offsetX + b.minX, offsetY + b.minY, offsetZ + b.minZ);
  box.max.set(offsetX + b.maxX, offsetY + b.maxY, offsetZ + b.maxZ);
  return box;
}

function countConnectedGridComponents(grid: VoxelSculptGrid): number {
  const coords: Array<[number, number, number]> = [];
  const keySet = new Set<string>();
  grid.forEachCell((ix, iy, iz) => {
    coords.push([ix, iy, iz]);
    keySet.add(`${ix},${iy},${iz}`);
  });
  if (coords.length === 0) return 0;

  const visited = new Set<string>();
  let components = 0;
  for (const [sx, sy, sz] of coords) {
    const startKey = `${sx},${sy},${sz}`;
    if (visited.has(startKey)) continue;
    components++;
    visited.add(startKey);
    const queue: Array<[number, number, number]> = [[sx, sy, sz]];
    while (queue.length > 0) {
      const [cx, cy, cz] = queue.pop()!;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nk = `${cx + dx},${cy + dy},${cz + dz}`;
            if (keySet.has(nk) && !visited.has(nk)) {
              visited.add(nk);
              queue.push([cx + dx, cy + dy, cz + dz]);
            }
          }
        }
      }
    }
  }
  return components;
}

function collectGridCells(grid: VoxelSculptGrid): Array<{ ix: number; iy: number; iz: number; cell: VoxelCell }> {
  const out: Array<{ ix: number; iy: number; iz: number; cell: VoxelCell }> = [];
  grid.forEachCell((ix, iy, iz, cell) => out.push({ ix, iy, iz, cell }));
  return out;
}

describe('40-unit class registry and ready voxel models', () => {
  it('registers exactly 40 unique units divided into 10 units per class', () => {
    assert.equal(ALL_UNIT_ENTRIES.length, 40);
    assert.equal(UNIT_DEFINITIONS.length, 40);
    assert.equal(ALL_UNIT_IDS.length, 40);
    assert.equal(new Set(ALL_UNIT_IDS).size, 40);

    const names = UNIT_DEFINITIONS.map((def) => def.name);
    assert.equal(new Set(names).size, 40);

    const expectedByClass: Record<UnitClassId, readonly UnitId[]> = {
      makers: [
        'magsasaka',
        'panday',
        'mangingisda',
        'tindera',
        'maglalako',
        'mason',
        'karpintero',
        'duwende',
        'nuno_sa_punso',
        'sarangay',
      ],
      frontiers: [
        'pulis',
        'sundalo',
        'arnisador',
        'bumbero',
        'tanod',
        'manggugubat',
        'tikbalang',
        'kapre',
        'bungisngis',
        'siyokoy',
      ],
      weavers: [
        'doktor',
        'guro',
        'abogado',
        'albularyo',
        'pari',
        'mangkukulam',
        'mambabarang',
        'diwata',
        'engkanto',
        'tamawo',
      ],
      fables: [
        'tsuper',
        'musikero',
        'tiyanak',
        'sigbin',
        'santelmo',
        'tigmamanukan',
        'manananggal',
        'aswang',
        'berberoka',
        'batibat',
      ],
    };

    for (const classId of Object.keys(expectedByClass) as UnitClassId[]) {
      assert.ok(UNIT_CLASSES[classId], `Missing class metadata for ${classId}`);
      const units = getUnitsByClass(classId);
      assert.equal(units.length, 10, `${classId} must have exactly 10 units`);
      assert.deepEqual(
        units.map((u) => u.id),
        expectedByClass[classId]
      );
    }
  });

  it('keeps unit definitions strictly model-focused without skills or abilities', () => {
    for (const def of UNIT_DEFINITIONS) {
      const record = def as unknown as Record<string, unknown>;
      assert.equal('skills' in record, false);
      assert.equal('abilities' in record, false);
      assert.equal('stats' in record, false);
      assert.equal('manaCost' in record, false);
    }
  });

  it('ensures zero floating or disconnected body parts across all 40 blueprints', () => {
    for (const { definition, blueprint } of ALL_UNIT_ENTRIES) {
      const id = definition.id;
      const sc = blueprint.sculpted;
      const torsoBounds = sc
        ? computeGridBounds(sc.torso)
        : computeBoxesBounds(blueprint.torso);
      const headBounds = sc
        ? computeGridBounds(sc.head, 0, blueprint.headY, blueprint.headZ ?? 0)
        : computeBoxesBounds(blueprint.head, 0, blueprint.headY, blueprint.headZ ?? 0);

      assert.ok(
        torsoBounds.intersectsBox(headBounds),
        `${id}: head is floating/disconnected from torso (torsoMaxY=${torsoBounds.max.y.toFixed(
          2
        )}, headMinY=${headBounds.min.y.toFixed(2)})`
      );

      if (sc ? sc.leftArm && sc.leftArm.size > 0 : blueprint.leftArm.length > 0) {
        const leftArmBounds = sc
          ? computeGridBounds(sc.leftArm!, blueprint.shoulderX, blueprint.shoulderY, 0)
          : computeBoxesBounds(blueprint.leftArm, blueprint.shoulderX, blueprint.shoulderY, 0);
        assert.ok(
          torsoBounds.intersectsBox(leftArmBounds),
          `${id}: leftArm floats away from torso (torsoMaxX=${torsoBounds.max.x.toFixed(
            2
          )}, armMinX=${leftArmBounds.min.x.toFixed(2)})`
        );
      }

      if (sc ? sc.rightArm && sc.rightArm.size > 0 : blueprint.rightArm.length > 0) {
        const rightArmBounds = sc
          ? computeGridBounds(sc.rightArm!, -blueprint.shoulderX, blueprint.shoulderY, 0)
          : computeBoxesBounds(blueprint.rightArm, -blueprint.shoulderX, blueprint.shoulderY, 0);
        assert.ok(
          torsoBounds.intersectsBox(rightArmBounds),
          `${id}: rightArm floats away from torso (torsoMinX=${torsoBounds.min.x.toFixed(
            2
          )}, armMaxX=${rightArmBounds.max.x.toFixed(2)})`
        );
      }

      if (sc ? sc.leftWing && sc.leftWing.size > 0 : blueprint.leftWing && blueprint.leftWing.length > 0) {
        const [wx, wy, wz] = blueprint.wingPos ?? [2.0, blueprint.shoulderY, -1.3];
        const leftWingBounds = sc
          ? computeGridBounds(sc.leftWing!, wx, wy, wz)
          : computeBoxesBounds(blueprint.leftWing!, wx, wy, wz);
        assert.ok(
          torsoBounds.intersectsBox(leftWingBounds),
          `${id}: leftWing is detached from torso back/side`
        );
      }

      if (sc ? sc.rightWing && sc.rightWing.size > 0 : blueprint.rightWing && blueprint.rightWing.length > 0) {
        const [wx, wy, wz] = blueprint.wingPos ?? [2.0, blueprint.shoulderY, -1.3];
        const rightWingBounds = sc
          ? computeGridBounds(sc.rightWing!, -wx, wy, wz)
          : computeBoxesBounds(blueprint.rightWing!, -wx, wy, wz);
        assert.ok(
          torsoBounds.intersectsBox(rightWingBounds),
          `${id}: rightWing is detached from torso back/side`
        );
      }

      if (sc ? sc.leftLeg && sc.leftLeg.size > 0 : blueprint.leftLeg && blueprint.leftLeg.length > 0) {
        const leftLegBounds = sc
          ? computeGridBounds(sc.leftLeg!, blueprint.legX, blueprint.legHipY, 0)
          : computeBoxesBounds(blueprint.leftLeg!, blueprint.legX, blueprint.legHipY, 0);
        assert.ok(
          torsoBounds.intersectsBox(leftLegBounds),
          `${id}: leftLeg is detached from torso pelvis`
        );
        assert.ok(
          Math.abs(leftLegBounds.min.y) <= 0.6,
          `${id}: leftLeg foot minY=${leftLegBounds.min.y.toFixed(2)} not grounded near y=0`
        );
      }

      if (sc) {
        for (const [partName, grid] of [
          ['torso', sc.torso],
          ['head', sc.head],
          ['leftArm', sc.leftArm],
          ['rightArm', sc.rightArm],
          ['leftLeg', sc.leftLeg],
          ['rightLeg', sc.rightLeg],
          ['leftWing', sc.leftWing],
          ['rightWing', sc.rightWing],
          ['tail', sc.tail],
        ] as const) {
          if (!grid || grid.size === 0) continue;
          const components = countConnectedGridComponents(grid);
          assert.equal(
            components,
            1,
            `${id}.${partName}: expected 1 connected voxel component, got ${components}`
          );
        }
      }
    }
  });

  it('renders Santelmo in fiery red/crimson-orange colors rather than blue', () => {
    const santelmo = ALL_UNIT_ENTRIES.find((e) => e.definition.id === 'santelmo');
    assert.ok(santelmo);
    const tmp = new THREE.Color();
    const sc = santelmo.blueprint.sculpted;
    const colors: number[] = sc
      ? [
          ...collectGridCells(sc.torso),
          ...collectGridCells(sc.head),
          ...(sc.leftArm ? collectGridCells(sc.leftArm) : []),
          ...(sc.rightArm ? collectGridCells(sc.rightArm) : []),
        ].map((c) => c.cell.color)
      : [
          ...santelmo.blueprint.torso,
          ...santelmo.blueprint.head,
          ...santelmo.blueprint.leftArm,
          ...santelmo.blueprint.rightArm,
        ].map((b) => b.color);

    for (const color of colors) {
      const r = ((color >> 16) & 0xff) / 255;
      const b = (color & 0xff) / 255;
      assert.ok(
        r > b + 0.3,
        `Expected Santelmo fire voxel 0x${color.toString(16)} to be fiery red/orange, not blue`
      );
    }
    assert.ok(santelmo.blueprint.emissiveColor !== undefined);
    tmp.setHex(santelmo.blueprint.emissiveColor);
    assert.ok(tmp.r > tmp.b + 0.3, 'Santelmo emissiveColor must be red/crimson');
  });

  it('has zero overlapping coplanar Z-fighting faces across all 40 blueprints (same-color, cross-part, and appendages)', () => {
    const EPS = 0.005;
    const overlap1D = (a0: number, a1: number, b0: number, b1: number) =>
      Math.min(a1, b1) - Math.max(a0, b0) > 0.01;

    const areCoplanar = (
      a: UnitVoxelBox,
      b: UnitVoxelBox,
      axOff = 0,
      ayOff = 0,
      azOff = 0,
      bxOff = 0,
      byOff = 0,
      bzOff = 0
    ): boolean => {
      const ax0 = axOff + a.x - a.sx / 2;
      const ax1 = axOff + a.x + a.sx / 2;
      const ay0 = ayOff + a.y - a.sy / 2;
      const ay1 = ayOff + a.y + a.sy / 2;
      const az0 = azOff + a.z - a.sz / 2;
      const az1 = azOff + a.z + a.sz / 2;
      const bx0 = bxOff + b.x - b.sx / 2;
      const bx1 = bxOff + b.x + b.sx / 2;
      const by0 = byOff + b.y - b.sy / 2;
      const by1 = byOff + b.y + b.sy / 2;
      const bz0 = bzOff + b.z - b.sz / 2;
      const bz1 = bzOff + b.z + b.sz / 2;

      const xCoplanar =
        overlap1D(ay0, ay1, by0, by1) &&
        overlap1D(az0, az1, bz0, bz1) &&
        (Math.abs(ax0 - bx0) < EPS || Math.abs(ax1 - bx1) < EPS);
      const yCoplanar =
        overlap1D(ax0, ax1, bx0, bx1) &&
        overlap1D(az0, az1, bz0, bz1) &&
        (Math.abs(ay0 - by0) < EPS || Math.abs(ay1 - by1) < EPS);
      const zCoplanar =
        overlap1D(ax0, ax1, bx0, bx1) &&
        overlap1D(ay0, ay1, by0, by1) &&
        (Math.abs(az0 - bz0) < EPS || Math.abs(az1 - bz1) < EPS);

      return xCoplanar || yCoplanar || zCoplanar;
    };

    for (const { definition, blueprint } of ALL_UNIT_ENTRIES) {
      if (blueprint.sculpted) {
        const sc = blueprint.sculpted;
        for (const { ix, iy, iz } of collectGridCells(sc.eyesOpen)) {
          assert.equal(
            sc.head.has(ix, iy, iz),
            false,
            `${definition.id}: head and eyesOpen overlap at (${ix},${iy},${iz})`
          );
        }
        for (const { ix, iy, iz } of collectGridCells(sc.eyesClosed)) {
          assert.equal(
            sc.head.has(ix, iy, iz),
            false,
            `${definition.id}: head and eyesClosed overlap at (${ix},${iy},${iz})`
          );
        }
        continue;
      }

      const parts = [
        ['torso', blueprint.torso],
        ['torsoProp', blueprint.torsoProp?.boxes ?? []],
        ['head', blueprint.head],
        ['eyesOpen', blueprint.eyesOpen],
        ['eyesClosed', blueprint.eyesClosed],
        ['leftArm', blueprint.leftArm],
        ['rightArm', blueprint.rightArm],
        ['leftLeg', blueprint.leftLeg ?? []],
        ['rightLeg', blueprint.rightLeg ?? []],
        ['leftWing', blueprint.leftWing ?? []],
        ['rightWing', blueprint.rightWing ?? []],
        ['tail', blueprint.tail ?? []],
        ['aura', blueprint.aura ?? []],
      ] as const;

      for (const [partName, list] of parts) {
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            assert.equal(
              areCoplanar(list[i], list[j]),
              false,
              `${definition.id}.${partName} boxes ${i} and ${j} share a coplanar Z-fighting face`
            );
          }
        }
      }

      // Cross-part coplanar checks in shared local spaces / rest attachments
      for (let i = 0; i < blueprint.head.length; i++) {
        for (let j = 0; j < blueprint.eyesOpen.length; j++) {
          assert.equal(
            areCoplanar(blueprint.head[i], blueprint.eyesOpen[j]),
            false,
            `${definition.id}: head[${i}] and eyesOpen[${j}] share a coplanar face`
          );
        }
        for (let j = 0; j < blueprint.eyesClosed.length; j++) {
          assert.equal(
            areCoplanar(blueprint.head[i], blueprint.eyesClosed[j]),
            false,
            `${definition.id}: head[${i}] and eyesClosed[${j}] share a coplanar face`
          );
        }
      }

      const headOff: [number, number, number] = [0, blueprint.headY, blueprint.headZ ?? 0];
      const legY = blueprint.legHipY;
      const crossTorsoPairs: Array<{
        name: string;
        boxes: readonly UnitVoxelBox[];
        offset: [number, number, number];
      }> = [
        { name: 'head', boxes: blueprint.head, offset: headOff },
        { name: 'leftLeg', boxes: blueprint.leftLeg ?? [], offset: [blueprint.legX, legY, 0] },
        { name: 'rightLeg', boxes: blueprint.rightLeg ?? [], offset: [-blueprint.legX, legY, 0] },
      ];
      if (!blueprint.leftArmBaseRot) {
        crossTorsoPairs.push({
          name: 'leftArm',
          boxes: blueprint.leftArm,
          offset: [blueprint.shoulderX, blueprint.shoulderY, 0],
        });
      }
      if (!blueprint.rightArmBaseRot) {
        crossTorsoPairs.push({
          name: 'rightArm',
          boxes: blueprint.rightArm,
          offset: [-blueprint.shoulderX, blueprint.shoulderY, 0],
        });
      }
      if (blueprint.torsoProp && !blueprint.torsoProp.rot) {
        crossTorsoPairs.push({
          name: 'torsoProp',
          boxes: blueprint.torsoProp.boxes,
          offset: blueprint.torsoProp.pos,
        });
      }

      for (const pair of crossTorsoPairs) {
        for (let i = 0; i < blueprint.torso.length; i++) {
          for (let j = 0; j < pair.boxes.length; j++) {
            assert.equal(
              areCoplanar(
                blueprint.torso[i],
                pair.boxes[j],
                0,
                0,
                0,
                pair.offset[0],
                pair.offset[1],
                pair.offset[2]
              ),
              false,
              `${definition.id}: torso[${i}] and ${pair.name}[${j}] share a coplanar face`
            );
          }
        }
      }
    }
  });

  it('anchors held weapons, shields, tools, bags, and props inside sculpted hands without floating', () => {
    const boxesTouch = (a: UnitVoxelBox, b: UnitVoxelBox): boolean => {
      const eps = 0.04;
      const ox = Math.min(a.x + a.sx / 2, b.x + b.sx / 2) - Math.max(a.x - a.sx / 2, b.x - b.sx / 2);
      const oy = Math.min(a.y + a.sy / 2, b.y + b.sy / 2) - Math.max(a.y - a.sy / 2, b.y - b.sy / 2);
      const oz = Math.min(a.z + a.sz / 2, b.z + b.sz / 2) - Math.max(a.z - a.sz / 2, b.z - b.sz / 2);
      return ox >= -eps && oy >= -eps && oz >= -eps;
    };

    const inGripChannel = (b: UnitVoxelBox, isBrute: boolean): boolean => {
      const cy = isBrute ? -8.70 : -8.44;
      const halfX = isBrute ? 1.12 : 0.72;
      const halfY = isBrute ? 0.88 : 0.56;
      const zMin = isBrute ? -1.56 : -0.94;
      const zMax = isBrute ? 2.52 : 1.82;
      const ox = Math.min(b.x + b.sx / 2, halfX) - Math.max(b.x - b.sx / 2, -halfX);
      const oy = Math.min(b.y + b.sy / 2, cy + halfY) - Math.max(b.y - b.sy / 2, cy - halfY);
      const oz = Math.min(b.z + b.sz / 2, zMax) - Math.max(b.z - b.sz / 2, zMin);
      return ox > 0 && oy > 0 && oz > 0.5;
    };

    for (const { definition, blueprint } of ALL_UNIT_ENTRIES) {
      const isBrute = definition.rigArchetype === 'brute';
      for (const side of ['leftArm', 'rightArm'] as const) {
        const arm = blueprint[side];
        if (arm.length === 0) continue;

        const visited = new Set<number>([0]);
        const queue = [0];
        for (let i = 1; i < arm.length; i++) {
          if (inGripChannel(arm[i], isBrute)) {
            visited.add(i);
            queue.push(i);
          }
        }
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (let j = 0; j < arm.length; j++) {
            if (!visited.has(j) && boxesTouch(arm[cur], arm[j])) {
              visited.add(j);
              queue.push(j);
            }
          }
        }
        assert.equal(
          visited.size,
          arm.length,
          `${definition.id}.${side}: has ${arm.length - visited.size} floating/un-gripped prop box(es)`
        );
      }
    }
  });

  it('builds, animates, and disposes every one of the 40 ready 3D models within folklore height bounds', () => {
    const pos = new THREE.Vector3();
    const smallIds = new Set<UnitId>(['duwende', 'nuno_sa_punso', 'tiyanak']);
    const giantIds = new Set<UnitId>([
      'sarangay',
      'tikbalang',
      'kapre',
      'bungisngis',
      'berberoka',
      'batibat',
    ]);

    for (const id of ALL_UNIT_IDS) {
      const def = getUnitDefinition(id);
      const visual = createUnitModel(id, {
        position: { x: 4, y: 0, z: -3 },
        heading: Math.PI / 2,
        castShadow: false,
      });

      assert.equal(visual.id, def.id);
      assert.equal(visual.unitClass, def.unitClass);
      assert.ok(visual.group instanceof THREE.Group);
      assert.ok(visual.hitMesh instanceof THREE.Mesh);
      assert.equal((visual.hitMesh.material as THREE.Material).visible, false);

      visual.getPosition(pos);
      assert.equal(pos.x, 4);
      assert.equal(pos.z, -3);
      assert.ok(Math.abs(visual.getHeading() - Math.PI / 2) < 1e-6);

      // Strictly below 4x Mythic Hero ceiling (~14.28u) and above minimum height
      assert.ok(
        visual.heightWorldUnits > 1.4 && visual.heightWorldUnits < 8.5,
        `${id} heightWorldUnits=${visual.heightWorldUnits.toFixed(2)} out of range`
      );

      if (smallIds.has(id)) {
        assert.ok(
          visual.heightWorldUnits < 2.5,
          `Expected small folklore unit ${id} < 2.5u, got ${visual.heightWorldUnits.toFixed(2)}`
        );
      } else if (giantIds.has(id)) {
        assert.ok(
          visual.heightWorldUnits >= 4.7,
          `Expected giant folklore unit ${id} >= 4.7u, got ${visual.heightWorldUnits.toFixed(2)}`
        );
      }

      let visibleMeshes = 0;
      visual.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj !== visual.hitMesh) {
          visibleMeshes++;
          const posAttr = obj.geometry.getAttribute('position');
          const uvAttr = obj.geometry.getAttribute('uv');
          assert.ok(uvAttr, `${id}: visible mesh missing triplanar uv attribute`);
          assert.equal(
            uvAttr.count,
            posAttr.count,
            `${id}: uv vertex count (${uvAttr.count}) must match position count (${posAttr.count})`
          );
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              assert.ok(mat.bumpMap, `${id}: material missing crayon/pastel bumpMap`);
              assert.ok(mat.roughnessMap, `${id}: material missing crayon/pastel roughnessMap`);
              if (mat.metalness < 0.5) {
                assert.ok(mat.map, `${id}: matte/emissive material missing crayon/pastel albedo map`);
              }
            }
          }
        }
      });
      assert.ok(visibleMeshes > 0, `${id}: expected at least one visible voxel mesh`);

      visual.setForceEyesClosed(true);
      visual.update(0.016, 1.2, true);
      visual.setForceEyesClosed(false);
      visual.update(0.016, 3.4, false);
      visual.dispose();
    }
  });

  it('gives Tsuper a regular belt + shoulder towel, Musikero an intact acoustic guitar, distinct archetypes, and high-res faces', () => {
    const tsuper = ALL_UNIT_ENTRIES.find((e) => e.definition.id === 'tsuper');
    assert.ok(tsuper);
    const tsuperTorso = tsuper.blueprint.sculpted?.torso;
    assert.ok(tsuperTorso);
    const tsuperBounds = computeGridBounds(tsuperTorso);
    const tsuperDepthWorld = (tsuperBounds.max.z - tsuperBounds.min.z) * tsuper.blueprint.voxelScale;
    assert.ok(
      tsuperDepthWorld < 0.9,
      `Tsuper torso max world depth=${tsuperDepthWorld.toFixed(2)}u should be human-proportioned without jeepney waist hull`
    );
    const tsuperCells = collectGridCells(tsuperTorso);
    assert.ok(
      tsuperCells.some((c) => c.ix > 3 && c.iy > 60 && c.cell.color === 0xf7f7f5),
      'Tsuper must wear a towel over his shoulder'
    );
    assert.ok(
      tsuperCells.some((c) => c.cell.finish === 'brass' && c.iy >= 42 && c.iy <= 44 && c.iz > 3),
      'Tsuper must have a regular belt with brass buckle'
    );

    const musikero = ALL_UNIT_ENTRIES.find((e) => e.definition.id === 'musikero');
    assert.ok(musikero);
    assert.ok(musikero.blueprint.torsoProp, 'Musikero must mount an intact torsoProp acoustic guitar');
    const guitarGrid = musikero.blueprint.sculpted?.torsoProp;
    assert.ok(guitarGrid && guitarGrid.size >= 180);
    assert.equal(musikero.blueprint.armSwingScale, 0);
    const guitarCells = collectGridCells(guitarGrid);
    assert.ok(
      guitarCells.some((c) => c.cell.color === 0xd99b52),
      'Musikero guitar must include warm spruce soundboard'
    );
    assert.ok(
      guitarCells.some((c) => c.cell.color === 0x1a0f08),
      'Musikero guitar must include acoustic soundhole'
    );
    assert.ok(
      guitarCells.filter((c) => c.cell.finish === 'brass' && c.iz === 3).length >= 20,
      'Musikero guitar must include continuous strings spanning bridge to nut'
    );

    // Verify all 8 distinct body archetypes are represented across the 40-unit roster
    const expectedArchetypes: BodyArchetype[] = [
      'vanguard',
      'agile',
      'civic',
      'sage',
      'sprite',
      'beast',
      'colossus',
      'hover',
    ];
    const seenArchetypes = new Set(UNIT_DEFINITIONS.map((def) => def.bodyArchetype));
    for (const archetype of expectedArchetypes) {
      assert.ok(seenArchetypes.has(archetype), `Missing body archetype ${archetype}`);
    }

    const headSignatures = new Set(
      ALL_UNIT_ENTRIES.map((e) =>
        e.blueprint.sculpted
          ? JSON.stringify(collectGridCells(e.blueprint.sculpted.head).map((c) => [c.ix, c.iy, c.iz, c.cell.color]))
          : JSON.stringify(e.blueprint.head)
      )
    );
    assert.ok(
      headSignatures.size >= 30,
      `Expected diverse head/face blueprints across 40 units, got ${headSignatures.size}`
    );
    const keyHumanIds = ['tsuper', 'musikero', 'panday', 'tindera', 'sundalo', 'doktor'] as const;
    const keyHumanFaces = keyHumanIds.map((id) => {
      const entry = ALL_UNIT_ENTRIES.find((e) => e.definition.id === id);
      return entry?.blueprint.sculpted
        ? JSON.stringify(collectGridCells(entry.blueprint.sculpted.head).map((c) => [c.ix, c.iy, c.iz, c.cell.color]))
        : JSON.stringify(entry?.blueprint.head);
    });
    assert.equal(new Set(keyHumanFaces).size, 6, 'Key human units must each have distinct head/face geometry');

    for (const id of keyHumanIds) {
      const entry = ALL_UNIT_ENTRIES.find((e) => e.definition.id === id);
      assert.ok(entry);
      if (entry.blueprint.sculpted) {
        const hb = computeGridBounds(entry.blueprint.sculpted.head);
        const wWorld = (hb.max.x - hb.min.x) * entry.blueprint.voxelScale;
        const dWorld = (hb.max.z - hb.min.z) * entry.blueprint.voxelScale;
        assert.ok(
          wWorld >= 0.55 && wWorld <= 1.15,
          `${id}: sculpted head width ${wWorld.toFixed(2)}u out of range`
        );
        assert.ok(
          dWorld >= 0.50 && dWorld <= 1.15,
          `${id}: sculpted head depth ${dWorld.toFixed(2)}u out of range`
        );
        assert.ok(hb.min.y <= 0.1, `${id}: sculpted jaw/chin must extend down cleanly to chin baseline`);
      } else {
        const primaryHeadCore = entry.blueprint.head[0];
        assert.ok(
          primaryHeadCore.sx >= 9.0 && primaryHeadCore.sx <= 11.5,
          `${id}: 2x head width sx=${primaryHeadCore.sx} out of archetype range`
        );
        assert.ok(
          primaryHeadCore.sz >= 8.5 && primaryHeadCore.sz <= 10.5,
          `${id}: 2x head depth sz=${primaryHeadCore.sz} out of archetype range`
        );
        const jawCore = entry.blueprint.head[1] ?? primaryHeadCore;
        const chinMinY = Math.min(
          primaryHeadCore.y - primaryHeadCore.sy * 0.5,
          jawCore.y - jawCore.sy * 0.5
        );
        assert.ok(
          chinMinY <= 0.1,
          `${id}: unified head/jaw core must extend cleanly to chin baseline without a shrunk lower jaw`
        );
      }
    }

    const voxelCounts = new Map<UnitId, number>();
    let totalVoxels = 0;
    for (const { definition, blueprint } of ALL_UNIT_ENTRIES) {
      const sc = blueprint.sculpted;
      const count = sc
        ? sc.torso.size +
          (sc.torsoProp?.size ?? 0) +
          sc.head.size +
          sc.eyesOpen.size +
          (sc.leftArm?.size ?? 0) +
          (sc.rightArm?.size ?? 0) +
          (sc.leftLeg?.size ?? 0) +
          (sc.rightLeg?.size ?? 0) +
          (sc.leftWing?.size ?? 0) +
          (sc.rightWing?.size ?? 0) +
          (sc.tail?.size ?? 0) +
          (sc.aura?.size ?? 0)
        : blueprint.torso.length +
          (blueprint.torsoProp?.boxes.length ?? 0) +
          blueprint.head.length +
          blueprint.eyesOpen.length +
          blueprint.leftArm.length +
          blueprint.rightArm.length +
          (blueprint.leftLeg?.length ?? 0) +
          (blueprint.rightLeg?.length ?? 0) +
          (blueprint.leftWing?.length ?? 0) +
          (blueprint.rightWing?.length ?? 0) +
          (blueprint.tail?.length ?? 0) +
          (blueprint.aura?.length ?? 0);
      voxelCounts.set(definition.id, count);
      totalVoxels += count;
      assert.ok(count >= 120, `${definition.id}: expected >= 120 sculpted voxels at 2x density, got ${count}`);
    }
    const avgVoxels = totalVoxels / ALL_UNIT_ENTRIES.length;
    assert.ok(avgVoxels >= 260, `Expected high-density 2x average >= 260 voxels/unit, got ${avgVoxels.toFixed(1)}`);
    for (const flagshipId of ['tsuper', 'musikero', 'doktor', 'magsasaka', 'mangingisda'] as const) {
      const count = voxelCounts.get(flagshipId) ?? 0;
      assert.ok(count >= 280, `${flagshipId}: expected >= 280 sculpted voxels at 2x density, got ${count}`);
    }
  });

  it('optimizes voxel meshes with AO-aware greedy merging while preserving bounds and UVs', () => {
    // 1. Solid 8x6x4 box (192 voxels, 208 unmerged exposed face quads) -> greedy merges into exact 6 outer quads
    const boxGrid = new VoxelSculptGrid();
    boxGrid.fillBox(0, 0, 0, 7, 5, 3, 0xd99b52, 'fin');
    assert.equal(boxGrid.size, 192);

    const { pbr, emissive } = boxGrid.buildUnitGeometries(0.1);
    assert.ok(pbr);
    assert.equal(emissive, null);
    assert.equal(pbr.getIndex()?.count, 6 * 6, '8x6x4 box should merge into 6 quads (36 indices / 12 tris)');
    assert.equal(pbr.getAttribute('position').count, 6 * 4, '8x6x4 box should emit 24 vertices');
    pbr.computeBoundingBox();
    assert.ok(Math.abs(pbr.boundingBox!.min.x - -0.05) < 1e-5);
    assert.ok(Math.abs(pbr.boundingBox!.max.x - 0.75) < 1e-5);
    assert.ok(Math.abs(pbr.boundingBox!.max.y - 0.55) < 1e-5);
    assert.ok(Math.abs(pbr.boundingBox!.max.z - 0.35) < 1e-5);
    pbr.dispose();

    // 2. Real sculpted unit torso (doktor) reduces triangle count significantly vs unmerged exposed voxel faces
    const doktor = ALL_UNIT_ENTRIES.find((e) => e.definition.id === 'doktor');
    assert.ok(doktor?.blueprint.sculpted);
    const torsoGrid = doktor.blueprint.sculpted.torso;
    let exposedFaces = 0;
    const dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ] as const;
    torsoGrid.forEachCell((ix, iy, iz) => {
      for (const [dx, dy, dz] of dirs) {
        if (!torsoGrid.has(ix + dx, iy + dy, iz + dz)) exposedFaces++;
      }
    });
    const built = torsoGrid.buildUnitGeometries(doktor.blueprint.voxelScale);
    const mergedTriCount =
      ((built.pbr?.getIndex()?.count ?? 0) + (built.emissive?.getIndex()?.count ?? 0)) / 3;
    const unmergedTriCount = exposedFaces * 2;
    assert.ok(
      mergedTriCount < unmergedTriCount * 0.65,
      `Expected greedy meshing to cut Doktor torso triangles significantly (merged=${mergedTriCount}, unmerged=${unmergedTriCount})`
    );
    built.pbr?.dispose();
    built.emissive?.dispose();
  });

  it('keeps everyday professions empty-handed and removes illogical or redundant held props', () => {
    const byId = new Map(ALL_UNIT_ENTRIES.map((e) => [e.definition.id, e.blueprint]));

    const hasEmissive = (grid?: VoxelSculptGrid) =>
      grid ? collectGridCells(grid).some((c) => c.cell.finish === 'emissive') : false;
    const hasFinish = (grid: VoxelSculptGrid | undefined, finish: VoxelCell['finish']) =>
      grid ? collectGridCells(grid).some((c) => c.cell.finish === finish) : false;
    const spanZ = (grid?: VoxelSculptGrid) => {
      const b = grid?.getBounds();
      return b ? b.maxZ - b.minZ : 0;
    };
    const isEmptyRelaxedArm = (grid?: VoxelSculptGrid) => {
      const b = grid?.getBounds();
      return Boolean(b && b.maxZ - b.minZ <= 8 && b.maxY - b.minY <= 29 && b.maxY <= 4 && b.minY >= -25);
    };

    // Doktor & Guro work empty-handed with relaxed symmetric arms
    for (const id of ['doktor', 'guro'] as const) {
      const bp = byId.get(id)!;
      assert.equal(hasEmissive(bp.sculpted?.leftArm), false, `${id} leftArm should have no glowing prop`);
      assert.equal(hasEmissive(bp.sculpted?.rightArm), false, `${id} rightArm should have no glowing prop`);
      assert.equal(isEmptyRelaxedArm(bp.sculpted?.leftArm), true, `${id} leftArm should be empty-handed`);
      assert.equal(isEmptyRelaxedArm(bp.sculpted?.rightArm), true, `${id} rightArm should be empty-handed`);
    }

    // Abogado holds only a slim briefcase in leftArm, no Scales of Justice in rightArm
    const abogado = byId.get('abogado')!;
    assert.equal(hasFinish(abogado.sculpted?.rightArm, 'brass'), false, 'Abogado rightArm must not hold brass Scales of Justice');
    assert.equal(isEmptyRelaxedArm(abogado.sculpted?.rightArm), true, 'Abogado rightArm must be empty-handed');
    assert.ok(spanZ(abogado.sculpted?.leftArm) > 10, 'Abogado leftArm should hold briefcase');

    // Panday keeps forging hammer in rightArm and no glowing torch-like billet in leftArm
    const panday = byId.get('panday')!;
    assert.equal(panday.emissiveColor, undefined, 'Panday should not have emissive torch glow');
    assert.equal(hasEmissive(panday.sculpted?.leftArm), false, 'Panday leftArm must not hold glowing billet');
    assert.equal(isEmptyRelaxedArm(panday.sculpted?.leftArm), true, 'Panday leftArm should be empty-handed');
    assert.ok(spanZ(panday.sculpted?.rightArm) > 12, 'Panday rightArm must hold forging hammer');

    // Pulis carries service pistol in rightArm (empty leftArm); Bumbero carries pressurized brass fire-hose nozzle in rightArm (empty leftArm)
    const pulis = byId.get('pulis')!;
    assert.equal(isEmptyRelaxedArm(pulis.sculpted?.leftArm), true, 'Pulis leftArm must not hold riot shield');
    assert.ok(hasFinish(pulis.sculpted?.rightArm, 'brass'), 'Pulis rightArm should hold metallic service pistol');
    assert.ok(spanZ(pulis.sculpted?.rightArm) >= 10, 'Pulis rightArm should hold forward pistol silhouette');

    const bumbero = byId.get('bumbero')!;
    assert.equal(hasFinish(bumbero.sculpted?.leftArm, 'brass'), false, 'Bumbero leftArm must not hold disconnected brass nozzle');
    assert.equal(isEmptyRelaxedArm(bumbero.sculpted?.leftArm), true, 'Bumbero leftArm should be empty-handed');
    assert.ok(hasFinish(bumbero.sculpted?.rightArm, 'brass'), 'Bumbero rightArm should hold brass fire-hose nozzle');
    assert.ok(spanZ(bumbero.sculpted?.rightArm) >= 12, 'Bumbero rightArm should hold pressurized hose nozzle');

    // Tsuper carries chrome wrench & lug-nut in rightArm; Tamawo arms carry glowing emerald sap gauntlets
    const tsuper = byId.get('tsuper')!;
    assert.ok(hasFinish(tsuper.sculpted?.rightArm, 'brass'), 'Tsuper rightArm should hold chrome/brass wrench');
    const tamawo = byId.get('tamawo')!;
    assert.ok(hasEmissive(tamawo.sculpted?.leftArm), 'Tamawo leftArm should carry glowing sap gauntlet');
    assert.ok(hasEmissive(tamawo.sculpted?.rightArm), 'Tamawo rightArm should carry glowing sap gauntlet');

    // Pari holds Bible only (no staff or floating aura)
    const pari = byId.get('pari')!;
    assert.equal(pari.sculpted?.aura, undefined, 'Pari should not have floating halo aura');
    assert.equal(pari.emissiveColor, undefined, 'Pari should not have emissive aura');
    assert.equal(hasEmissive(pari.sculpted?.leftArm), false, 'Pari Bible cross should be brass, not emissive');
    assert.equal(hasFinish(pari.sculpted?.rightArm, 'brass'), false, 'Pari rightArm must not hold brass staff');
    assert.equal(isEmptyRelaxedArm(pari.sculpted?.rightArm), true, 'Pari rightArm should be empty-handed');

    // Magsasaka keeps back Bakid & hoe, empty left hand; Albularyo & Mangkukulam have empty right hands (no orb-staff / flaming wand)
    const magsasaka = byId.get('magsasaka')!;
    assert.equal(isEmptyRelaxedArm(magsasaka.sculpted?.leftArm), true, 'Magsasaka leftArm should be empty-handed');
    for (const id of ['albularyo', 'mangkukulam'] as const) {
      const bp = byId.get(id)!;
      assert.equal(hasEmissive(bp.sculpted?.rightArm), false, `${id} rightArm must not hold glowing staff/wand`);
      assert.equal(isEmptyRelaxedArm(bp.sculpted?.rightArm), true, `${id} rightArm should be empty-handed`);
    }
  });

  it('equips Mangingisda with a fishing pole, centers hanging buckets cleanly, and keeps tools & weapons realistically scaled', () => {
    const byId = new Map(ALL_UNIT_ENTRIES.map((e) => [e.definition.id, e.blueprint]));
    const spanX = (grid?: VoxelSculptGrid) => {
      const b = grid?.getBounds();
      return b ? b.maxX - b.minX : 0;
    };
    const spanZ = (grid?: VoxelSculptGrid) => {
      const b = grid?.getBounds();
      return b ? b.maxZ - b.minZ : 0;
    };

    // Mangingisda: bamboo fishing pole with bobber & line (no wide 3-prong trident) + centered vertical fish bucket
    const mangingisda = byId.get('mangingisda')!;
    const poleCells = collectGridCells(mangingisda.sculpted!.rightArm!);
    assert.ok(poleCells.some((c) => c.cell.color === 0xd9352b), 'Mangingisda fishing pole must include red float bobber');
    assert.ok(poleCells.some((c) => c.cell.color === 0xe6edf5), 'Mangingisda fishing pole must include line/hook');
    assert.ok(spanX(mangingisda.sculpted?.rightArm) <= 9, `Mangingisda buff fishing pole arm should have no wide trident fork, got spanX=${spanX(mangingisda.sculpted?.rightArm)}`);
    const tipXs = poleCells.filter((c) => c.iz > 20).map((c) => c.ix);
    assert.ok(Math.max(...tipXs) - Math.min(...tipXs) <= 3, 'Mangingisda fishing rod tip must be single slim pole, not 3-prong trident');
    assert.ok(spanZ(mangingisda.sculpted?.rightArm) >= 35, 'Mangingisda fishing pole should extend cleanly forward');
    assert.ok(spanX(mangingisda.sculpted?.leftArm) <= 11, `Mangingisda bucket should hang cleanly near palm, got spanX=${spanX(mangingisda.sculpted?.leftArm)}`);

    // Tindera: centered compact market basket
    const tindera = byId.get('tindera')!;
    assert.ok(spanX(tindera.sculpted?.rightArm) <= 11, `Tindera basket should hang cleanly near palm, got spanX=${spanX(tindera.sculpted?.rightArm)}`);

    // Panday: realistically small blacksmith hammer (not giant maul)
    const panday = byId.get('panday')!;
    assert.ok(spanX(panday.sculpted?.rightArm) <= 10, `Panday hammer head should be realistically small, got spanX=${spanX(panday.sculpted?.rightArm)}`);
    assert.ok(spanZ(panday.sculpted?.rightArm) <= 24, `Panday hammer should be realistically sized, got spanZ=${spanZ(panday.sculpted?.rightArm)}`);

    // Realistic tool & weapon bounds across Civic/Frontier units
    const magsasaka = byId.get('magsasaka')!;
    assert.ok(spanX(magsasaka.sculpted?.rightArm) <= 10, 'Magsasaka hoe blade should be realistic');
    assert.ok(spanZ(magsasaka.sculpted?.rightArm) <= 44, 'Magsasaka hoe shaft should be realistic');

    const pulis = byId.get('pulis')!;
    assert.ok(spanZ(pulis.sculpted?.rightArm) <= 22, 'Pulis service pistol should be realistically compact');

    const arnisador = byId.get('arnisador')!;
    assert.ok(spanZ(arnisador.sculpted?.rightArm) <= 26, 'Arnisador rattan stick should be realistically sized');

    const bumbero = byId.get('bumbero')!;
    assert.ok(spanX(bumbero.sculpted?.rightArm) <= 14, 'Bumbero nozzle & hose grip should be realistically proportioned');
    assert.ok(spanZ(bumbero.sculpted?.rightArm) <= 28, 'Bumbero pressurized fire-hose nozzle should be realistically sized');

    const manggugubat = byId.get('manggugubat')!;
    assert.ok(spanX(manggugubat.sculpted?.leftArm) >= 22, 'Manggugubat Kalasag shield width should be 2x enlarged');
    assert.ok(spanZ(manggugubat.sculpted?.leftArm) >= 50, 'Manggugubat Kalasag shield height should be 2x enlarged');
    assert.ok(spanZ(manggugubat.sculpted?.rightArm) <= 40, 'Manggugubat Kampilan sword should be well proportioned');
  });

  it('represents all 8 BodyBuild types and produces measurable 3D silhouette differences across builds', () => {
    const expectedBuilds: BodyBuild[] = [
      'skinny',
      'slender',
      'athletic',
      'muscular',
      'chubby',
      'stocky',
      'beast',
      'colossus',
    ];
    const seenBuilds = new Set(UNIT_DEFINITIONS.map((def) => def.bodyBuild));
    for (const build of expectedBuilds) {
      assert.ok(seenBuilds.has(build), `Missing bodyBuild ${build}`);
    }

    const byId = new Map(ALL_UNIT_ENTRIES.map((e) => [e.definition.id, e]));

    // Helper: measure torso X-width or front Z-reach within a normalized vertical band [t0..t1] of the torso grid
    const measureTorsoBand = (id: UnitId, t0: number, t1: number) => {
      const entry = byId.get(id)!;
      const torso = entry.blueprint.sculpted!.torso;
      const bounds = torso.getBounds()!;
      const yMin = bounds.minY + (bounds.maxY - bounds.minY) * t0;
      const yMax = bounds.minY + (bounds.maxY - bounds.minY) * t1;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      torso.forEachCell((ix, iy, iz) => {
        if (iy >= yMin && iy <= yMax) {
          if (ix < minX) minX = ix;
          if (ix > maxX) maxX = ix;
          if (iz < minZ) minZ = iz;
          if (iz > maxZ) maxZ = iz;
        }
      });
      return {
        width: maxX - minX,
        depth: maxZ - minZ,
        frontZ: maxZ,
        shoulderSpanX: entry.blueprint.shoulderX,
      };
    };

    const musikero = measureTorsoBand('musikero', 0.25, 0.85); // skinny
    const guroWaist = measureTorsoBand('guro', 0.25, 0.65); // slender waist & ribcage (below butterfly sleeves)
    const tindera = measureTorsoBand('tindera', 0.25, 0.85); // slender
    const doktor = measureTorsoBand('doktor', 0.25, 0.85); // athletic
    const doktorWaist = measureTorsoBand('doktor', 0.25, 0.65);
    const panday = measureTorsoBand('panday', 0.55, 0.85); // muscular chest
    const pandayWaist = measureTorsoBand('panday', 0.22, 0.42);
    const tsuper = measureTorsoBand('tsuper', 0.25, 0.6); // chubby belly
    const pari = measureTorsoBand('pari', 0.25, 0.6); // chubby belly
    const mason = measureTorsoBand('mason', 0.25, 0.65); // stocky

    // Skinny & slender are clearly narrower than athletic, stocky, muscular, and chubby
    assert.ok(
      musikero.width < doktor.width,
      `Expected skinny musikero width (${musikero.width}) < athletic doktor (${doktor.width})`
    );
    assert.ok(
      guroWaist.width < doktorWaist.width,
      `Expected slender guro waist (${guroWaist.width}) < athletic doktor (${doktorWaist.width})`
    );
    assert.ok(
      tindera.width < doktor.width,
      `Expected slender tindera width (${tindera.width}) < athletic doktor (${doktor.width})`
    );
    assert.ok(
      panday.shoulderSpanX > musikero.shoulderSpanX + 2.5,
      `Expected muscular shoulderX (${panday.shoulderSpanX}) >> skinny (${musikero.shoulderSpanX})`
    );
    assert.ok(
      panday.width > pandayWaist.width + 2,
      `Expected muscular V-taper chest (${panday.width}) > waist (${pandayWaist.width})`
    );

    // Chubby builds protrude substantially further forward in belly depth than skinny/slender/athletic
    assert.ok(
      tsuper.frontZ > doktor.frontZ + 2,
      `Expected chubby tsuper belly frontZ (${tsuper.frontZ}) > athletic doktor (${doktor.frontZ})`
    );
    assert.ok(
      pari.frontZ > guroWaist.frontZ + 2,
      `Expected chubby pari belly frontZ (${pari.frontZ}) > slender guro (${guroWaist.frontZ})`
    );
    assert.ok(
      mason.width > guroWaist.width + 2,
      `Expected stocky mason waist/torso (${mason.width}) > slender guro (${guroWaist.width})`
    );

    // Colossi: Berberoka (potbelly) protrudes further forward at mid-belly vs Sarangay (V-taper)
    const sarangayMid = measureTorsoBand('sarangay', 0.22, 0.5);
    const sarangayChest = measureTorsoBand('sarangay', 0.65, 0.85);
    const berberokaMid = measureTorsoBand('berberoka', 0.22, 0.55);
    const batibatLow = measureTorsoBand('batibat', 0.12, 0.4);
    const batibatChest = measureTorsoBand('batibat', 0.68, 0.85);

    assert.ok(
      sarangayChest.width > sarangayMid.width + 4,
      `Expected Sarangay V-taper chest (${sarangayChest.width}) >> waist (${sarangayMid.width})`
    );
    assert.ok(
      berberokaMid.frontZ > sarangayMid.frontZ + 2,
      `Expected Berberoka potbelly frontZ (${berberokaMid.frontZ}) > Sarangay (${sarangayMid.frontZ})`
    );
    assert.ok(
      batibatLow.width > batibatChest.width,
      `Expected Batibat pear lower torso (${batibatLow.width}) > upper chest (${batibatChest.width})`
    );
  });

  it('gives humanoids distinct hairstyles and keeps hair cleanly tucked inside closed hats, helmets, hoods, and turbans', () => {
    const byId = new Map(ALL_UNIT_ENTRIES.map((e) => [e.definition.id, e.blueprint]));

    // 1. Hat-clearance check: inside each closed hat's vertical cover band [minHatY..maxCrownY],
    //    hair colors must NEVER poke out above or through the hat exterior shell.
    const hatClearanceSpecs: Array<{
      id: UnitId;
      minHatY: number;
      hairColors: readonly number[];
    }> = [
      { id: 'tsuper', minHatY: 14, hairColors: [0x1c1410, 0x2b1e16, 0x3b2a20] },
      { id: 'musikero', minHatY: 15, hairColors: [0x1c1410, 0x2b1e16, 0x3b2a20] },
      { id: 'mason', minHatY: 15, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'bumbero', minHatY: 15, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'sundalo', minHatY: 14, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'pulis', minHatY: 15, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'tanod', minHatY: 15, hairColors: [0x3b332d, 0x5c524a, 0x857b72] },
      { id: 'maglalako', minHatY: 15, hairColors: [0x241710, 0x362418, 0x4a3324] },
      { id: 'magsasaka', minHatY: 15, hairColors: [0x241710, 0x362418, 0x4a3324] },
      { id: 'mangingisda', minHatY: 15, hairColors: [0x241710, 0x362418, 0x4a3324] },
      { id: 'manggugubat', minHatY: 14, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'mangkukulam', minHatY: 16, hairColors: [0x1a141c, 0x2b1d2e, 0x3d2a42] },
      { id: 'duwende', minHatY: 14, hairColors: [0xede6d5, 0xf7f3e8, 0xffffff] },
      { id: 'nuno_sa_punso', minHatY: 14, hairColors: [0xbec7c2, 0xcbd4cf, 0xd9e0dc] },
      { id: 'tindera', minHatY: 18, hairColors: [0x241710, 0x362418, 0x4a3324] },
      { id: 'karpintero', minHatY: 16, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'arnisador', minHatY: 16, hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'albularyo', minHatY: 16, hairColors: [0x615e5b, 0x7a7672, 0xaba7a2] },
    ];

    for (const spec of hatClearanceSpecs) {
      const head = byId.get(spec.id)!.sculpted!.head;
      const hairSet = new Set(spec.hairColors);
      const leaked: string[] = [];
      head.forEachCell((ix, iy, iz, cell) => {
        if (iy >= spec.minHatY && hairSet.has(cell.color)) {
          leaked.push(`(${ix},${iy},${iz})`);
        }
      });
      assert.equal(
        leaked.length,
        0,
        `${spec.id}: hair voxels protrude into/above hat zone (y >= ${spec.minHatY}): ${leaked.slice(0, 6).join(', ')}`
      );
    }

    // 2. Hair silhouette uniqueness check helper (collects hair-colored voxel coordinates)
    const hairCoords = (id: UnitId, colors: readonly number[], maxY?: number): Set<string> => {
      const set = new Set<string>();
      const palette = new Set(colors);
      byId.get(id)!.sculpted!.head.forEachCell((ix, iy, iz, cell) => {
        if (palette.has(cell.color) && (maxY === undefined || iy <= maxY)) {
          set.add(`${ix},${iy},${iz}`);
        }
      });
      return set;
    };
    const symmetricDiff = (a: Set<string>, b: Set<string>): number => {
      let diff = 0;
      for (const k of a) if (!b.has(k)) diff++;
      for (const k of b) if (!a.has(k)) diff++;
      return diff;
    };

    const hatlessSpecs: Array<{ id: UnitId; hairColors: readonly number[] }> = [
      { id: 'panday', hairColors: [0x241710, 0x332117, 0x452f22] },
      { id: 'doktor', hairColors: [0x1e140e, 0x2b1d15, 0x3b2a1f] },
      { id: 'guro', hairColors: [0x1e140e, 0x2b1d15, 0x3b2a1f] },
      { id: 'abogado', hairColors: [0x1e140e, 0x454347, 0x8d8d94] },
      { id: 'pari', hairColors: [0x1e140e, 0x2b1d15, 0x453226] },
      { id: 'mambabarang', hairColors: [0x161a14, 0x232920, 0x333b2e] },
      { id: 'diwata', hairColors: [0x1c1714, 0x2b221d, 0x3b2f28] },
      { id: 'engkanto', hairColors: [0x8f6b24, 0xe3ba52, 0xf2d179] },
      { id: 'tamawo', hairColors: [0x243627, 0x334736, 0x455e49] },
      { id: 'manananggal', hairColors: [0x120f17, 0x1d1626, 0x2a2038] },
    ];

    // Verify Pari has an open tonsure skin crown (skin voxels visible at y = 15..16 center top)
    const pariHead = byId.get('pari')!.sculpted!.head;
    const pariTopCenter = pariHead.get(0, 16, 0);
    assert.ok(
      pariTopCenter && pariTopCenter.finish === 'fin',
      'Pari should have an exposed tonsure skin crown at (0, 16, 0)'
    );

    // Every pair of hatless humanoids must have a distinct hairstyle silhouette
    for (let i = 0; i < hatlessSpecs.length; i++) {
      const a = hairCoords(hatlessSpecs[i].id, hatlessSpecs[i].hairColors);
      for (let j = i + 1; j < hatlessSpecs.length; j++) {
        const b = hairCoords(hatlessSpecs[j].id, hatlessSpecs[j].hairColors);
        const diff = symmetricDiff(a, b);
        assert.ok(
          diff >= 30,
          `Expected distinct hairstyles between ${hatlessSpecs[i].id} and ${hatlessSpecs[j].id}, symmetricDiff=${diff}`
        );
      }
    }

    // Same-hat pairs must differ cleanly in visible lower hair framing (y <= 14)
    const sameHatPairs: Array<[{ id: UnitId; cols: number[] }, { id: UnitId; cols: number[] }]> = [
      [
        { id: 'magsasaka', cols: [0x241710, 0x362418, 0x4a3324] },
        { id: 'mangingisda', cols: [0x241710, 0x362418, 0x4a3324] },
      ],
      [
        { id: 'pulis', cols: [0x241710, 0x332117, 0x452f22] },
        { id: 'tanod', cols: [0x3b332d, 0x5c524a, 0x857b72] },
      ],
      [
        { id: 'duwende', cols: [0xede6d5, 0xf7f3e8, 0xffffff] },
        { id: 'nuno_sa_punso', cols: [0xbec7c2, 0xcbd4cf, 0xd9e0dc] },
      ],
      [
        { id: 'karpintero', cols: [0x241710, 0x332117, 0x452f22] },
        { id: 'arnisador', cols: [0x241710, 0x332117, 0x452f22] },
      ],
      [
        { id: 'arnisador', cols: [0x241710, 0x332117, 0x452f22] },
        { id: 'albularyo', cols: [0x615e5b, 0x7a7672, 0xaba7a2] },
      ],
    ];
    for (const [p1, p2] of sameHatPairs) {
      const a = hairCoords(p1.id, p1.cols, 15);
      const b = hairCoords(p2.id, p2.cols, 15);
      const diff = symmetricDiff(a, b);
      assert.ok(
        diff >= 20,
        `Expected distinct lower hairstyle framing under shared hat between ${p1.id} and ${p2.id}, symmetricDiff=${diff}`
      );
    }
  });

  it('never sinks below ground, has zero coplanar Z-fighting across animated meshes, and instantiates rapidly from cache', () => {
    const countCrossMeshCoplanarOverlaps = (root: THREE.Object3D, skip: THREE.Object3D): number => {
      root.updateMatrixWorld(true);
      const meshes: { id: number; tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] }[] = [];
      root.traverse((obj) => {
        if (obj === skip) return;
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          if (!cur.visible) return;
          cur = cur.parent;
        }
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        if (mesh.material && !Array.isArray(mesh.material) && !mesh.material.visible) return;
        if (mesh.geometry.type === 'CircleGeometry') return;
        const pos = mesh.geometry.getAttribute('position');
        if (!pos) return;
        const index = mesh.geometry.getIndex();
        const count = index ? index.count : pos.count;
        const tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
        for (let i = 0; i < count; i += 3) {
          const i0 = index ? index.getX(i) : i;
          const i1 = index ? index.getX(i + 1) : i + 1;
          const i2 = index ? index.getX(i + 2) : i + 2;
          tris.push([
            new THREE.Vector3().fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld),
            new THREE.Vector3().fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld),
            new THREE.Vector3().fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld),
          ]);
        }
        meshes.push({ id: mesh.id, tris });
      });

      const planes = new Map<
        string,
        {
          u: THREE.Vector3;
          v: THREE.Vector3;
          items: { objId: number; pts: [number, number][]; minX: number; maxX: number; minY: number; maxY: number }[];
        }
      >();
      const e1 = new THREE.Vector3();
      const e2 = new THREE.Vector3();
      const n = new THREE.Vector3();
      const q = (v: number) => Math.round(v * 1e4);

      for (const m of meshes) {
        for (const [a, b, c] of m.tris) {
          e1.subVectors(b, a);
          e2.subVectors(c, a);
          n.crossVectors(e1, e2);
          const len = n.length();
          if (len < 1e-8) continue;
          n.divideScalar(len);
          let d = n.dot(a);
          if (n.x < -1e-4 || (Math.abs(n.x) <= 1e-4 && (n.y < -1e-4 || (Math.abs(n.y) <= 1e-4 && n.z < 0)))) {
            n.negate();
            d = -d;
          }
          const key = `${q(n.x)},${q(n.y)},${q(n.z)},${q(d)}`;
          let p = planes.get(key);
          if (!p) {
            const up = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
            const u = new THREE.Vector3().crossVectors(up, n).normalize();
            const v = new THREE.Vector3().crossVectors(n, u).normalize();
            p = { u, v, items: [] };
            planes.set(key, p);
          }
          const p0: [number, number] = [p.u.dot(a), p.v.dot(a)];
          const p1: [number, number] = [p.u.dot(b), p.v.dot(b)];
          const p2: [number, number] = [p.u.dot(c), p.v.dot(c)];
          p.items.push({
            objId: m.id,
            pts: [p0, p1, p2],
            minX: Math.min(p0[0], p1[0], p2[0]),
            maxX: Math.max(p0[0], p1[0], p2[0]),
            minY: Math.min(p0[1], p1[1], p2[1]),
            maxY: Math.max(p0[1], p1[1], p2[1]),
          });
        }
      }

      const area2 = (a: [number, number], b: [number, number], c: [number, number]) =>
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

      const clipPoly = (poly: [number, number][], a: [number, number], b: [number, number]): [number, number][] => {
        const out: [number, number][] = [];
        for (let i = 0; i < poly.length; i++) {
          const curr = poly[i];
          const prev = poly[(i + poly.length - 1) % poly.length];
          const dc = area2(a, b, curr);
          const dp = area2(a, b, prev);
          if (dc >= -1e-7) {
            if (dp < -1e-7) {
              const t = dp / (dp - dc);
              out.push([prev[0] + t * (curr[0] - prev[0]), prev[1] + t * (curr[1] - prev[1])]);
            }
            out.push(curr);
          } else if (dp >= -1e-7) {
            const t = dp / (dp - dc);
            out.push([prev[0] + t * (curr[0] - prev[0]), prev[1] + t * (curr[1] - prev[1])]);
          }
        }
        return out;
      };

      let overlaps = 0;
      for (const p of planes.values()) {
        const items = p.items;
        if (items.length < 2) continue;
        for (let i = 0; i < items.length; i++) {
          const A = items[i];
          for (let j = i + 1; j < items.length; j++) {
            const B = items[j];
            if (A.objId === B.objId) continue;
            if (A.maxX <= B.minX + 1e-4 || B.maxX <= A.minX + 1e-4 || A.maxY <= B.minY + 1e-4 || B.maxY <= A.minY + 1e-4) {
              continue;
            }
            let poly: [number, number][] = B.pts.slice();
            const ptsA = area2(A.pts[0], A.pts[1], A.pts[2]) >= 0 ? A.pts : [A.pts[0], A.pts[2], A.pts[1]];
            for (let e = 0; e < 3; e++) {
              poly = clipPoly(poly, ptsA[e], ptsA[(e + 1) % 3]);
              if (poly.length < 3) break;
            }
            if (poly.length >= 3) {
              let a = 0;
              for (let k = 1; k + 1 < poly.length; k++) {
                a += Math.abs(area2(poly[0], poly[k], poly[k + 1]));
              }
              if (a * 0.5 > 1e-5) overlaps++;
            }
          }
        }
      }
      return overlaps;
    };

    const getVisibleMinY = (root: THREE.Object3D, skip: THREE.Object3D): number => {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.visible && obj !== skip && obj.geometry.type !== 'CircleGeometry') {
          const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (mat && !mat.visible) return;
          box.expandByObject(obj);
        }
      });
      return box.min.y;
    };

    // Ensure geometry cache is warmed then measure warm instantiation across all 40 units
    for (const id of ALL_UNIT_IDS) {
      createUnitModel(id, { position: { x: 0, y: 0, z: 0 }, heading: 0, castShadow: false }).dispose();
    }

    const warmStart = performance.now();
    const warmModels = ALL_UNIT_IDS.map((id) =>
      createUnitModel(id, { position: { x: 0, y: 0, z: 0 }, heading: 0, castShadow: false })
    );
    const warmElapsed = performance.now() - warmStart;
    assert.ok(warmElapsed < 60, `Expected warm instantiation of 40 units < 60ms, got ${warmElapsed.toFixed(1)}ms`);

    try {
      for (const visual of warmModels) {
        assert.ok(
          getVisibleMinY(visual.group, visual.hitMesh) >= -0.002,
          `${visual.id}: unit sinks below ground at idle`
        );
        assert.equal(
          countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
          0,
          `${visual.id}: has cross-mesh coplanar Z-fighting at idle`
        );

        visual.update(0.016, 0.52, false);
        assert.ok(
          getVisibleMinY(visual.group, visual.hitMesh) >= -0.002,
          `${visual.id}: unit sinks below ground during idle breathe`
        );

        let peakChecked = false;
        for (let step = 0; step < 8; step++) {
          visual.update(0.08, step * 0.08, true);
          assert.ok(
            getVisibleMinY(visual.group, visual.hitMesh) >= -0.002,
            `${visual.id}: unit sinks below ground during walk step=${step}`
          );
          if (step === 2 && !peakChecked) {
            peakChecked = true;
            assert.equal(
              countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
              0,
              `${visual.id}: has cross-mesh coplanar Z-fighting while walking`
            );
          }
        }

        // Verify stopping mid-stride never dips feet below ground
        visual.update(0.016, 1.8, false);
        assert.ok(
          getVisibleMinY(visual.group, visual.hitMesh) >= -0.002,
          `${visual.id}: unit sinks below ground while stopping mid-stride`
        );
      }
    } finally {
      for (const visual of warmModels) {
        visual.dispose();
      }
    }
  });

  it('keeps arms and held equipment cleanly clear of the head across idle, walk, and attack poses for all articulated units', () => {
    const bodyGroup = new THREE.Group();
    bodyGroup.rotation.order = 'YXZ';
    const hipPivot = new THREE.Group();
    hipPivot.rotation.order = 'YXZ';
    bodyGroup.add(hipPivot);

    const waistPivot = new THREE.Group();
    waistPivot.rotation.order = 'YXZ';
    hipPivot.add(waistPivot);

    const neckPivot = new THREE.Group();
    neckPivot.rotation.order = 'YXZ';
    waistPivot.add(neckPivot);

    const headGroup = new THREE.Group();
    headGroup.rotation.order = 'YXZ';
    neckPivot.add(headGroup);

    const leftShoulderPivot = new THREE.Group();
    leftShoulderPivot.rotation.order = 'YXZ';
    const leftArmPivot = new THREE.Group();
    leftArmPivot.rotation.order = 'YXZ';
    const leftElbowPivot = new THREE.Group();
    leftElbowPivot.rotation.order = 'YXZ';
    const leftHandPivot = new THREE.Group();
    leftHandPivot.rotation.order = 'YXZ';
    leftElbowPivot.add(leftHandPivot);
    leftArmPivot.add(leftElbowPivot);
    leftShoulderPivot.add(leftArmPivot);
    waistPivot.add(leftShoulderPivot);

    const rightShoulderPivot = new THREE.Group();
    rightShoulderPivot.rotation.order = 'YXZ';
    const rightArmPivot = new THREE.Group();
    rightArmPivot.rotation.order = 'YXZ';
    const rightElbowPivot = new THREE.Group();
    rightElbowPivot.rotation.order = 'YXZ';
    const rightHandPivot = new THREE.Group();
    rightHandPivot.rotation.order = 'YXZ';
    rightElbowPivot.add(rightHandPivot);
    rightArmPivot.add(rightElbowPivot);
    rightShoulderPivot.add(rightArmPivot);
    waistPivot.add(rightShoulderPivot);

    const invHead = new THREE.Matrix4();
    const partToHead = new THREE.Matrix4();
    const pt = new THREE.Vector3();

    const collectCells = (
      grid: VoxelSculptGrid | null | undefined,
      minYFilter = -999,
      maxYFilter = 999
    ): Array<[number, number, number]> => {
      const cells: Array<[number, number, number]> = [];
      if (!grid) return cells;
      grid.forEachCell((ix, iy, iz) => {
        if (iy >= minYFilter && iy <= maxYFilter) cells.push([ix, iy, iz]);
      });
      return cells;
    };

    const MIN_HEAD_CLEARANCE_VOXELS = 1.8;

    for (const { definition: def, blueprint: bp } of ALL_UNIT_ENTRIES) {
      const sc = bp.sculpted;
      if (!sc || !isArticulatedUnitId(def.id)) continue;
      const seg = buildSegmentedArticulatedGrids(def.id, bp);
      assert.ok(seg, `${def.id}: expected segmented articulated grids`);

      const headCells: Array<[number, number, number]> = [];
      let hMinX = Infinity, hMaxX = -Infinity;
      let hMinY = Infinity, hMaxY = -Infinity;
      let hMinZ = Infinity, hMaxZ = -Infinity;
      sc.head.forEachCell((ix, iy, iz) => {
        if (iy < 0) return; // chin upward (head, face, hair, helmets, hats; excludes chest beard drapes)
        headCells.push([ix, iy, iz]);
        if (ix < hMinX) hMinX = ix;
        if (ix > hMaxX) hMaxX = ix;
        if (iy < hMinY) hMinY = iy;
        if (iy > hMaxY) hMaxY = iy;
        if (iz < hMinZ) hMinZ = iz;
        if (iz > hMaxZ) hMaxZ = iz;
      });

      const V = bp.voxelScale;
      const hipY = seg.hipY;
      hipPivot.position.set(0, hipY * V, 0);
      const [wx, wy, wz] = seg.waistPivotVoxels;
      waistPivot.position.set(wx * V, (wy - hipY) * V, wz * V);

      if (seg.neckPivotVoxels) {
        const [nx, ny, nz] = seg.neckPivotVoxels;
        neckPivot.position.set(nx * V, ny * V, nz * V);
        headGroup.position.set((-wx - nx) * V, (bp.headY - wy - ny) * V, ((bp.headZ ?? 0) - wz - nz) * V);
      } else {
        neckPivot.position.set(0, 0, 0);
        headGroup.position.set(-wx * V, (bp.headY - wy) * V, ((bp.headZ ?? 0) - wz) * V);
      }

      const clavicleX = Math.min(bp.shoulderX * 0.4, 3.2);
      leftShoulderPivot.position.set((clavicleX - wx) * V, (bp.shoulderY - wy) * V, -wz * V);
      leftArmPivot.position.set((bp.shoulderX - clavicleX) * V, 0, 0);
      rightShoulderPivot.position.set((-clavicleX - wx) * V, (bp.shoulderY - wy) * V, -wz * V);
      rightArmPivot.position.set((-bp.shoulderX + clavicleX) * V, 0, 0);

      if (seg.leftElbowPivotVoxels) {
        leftElbowPivot.position.set(
          seg.leftElbowPivotVoxels[0] * V,
          seg.leftElbowPivotVoxels[1] * V,
          seg.leftElbowPivotVoxels[2] * V
        );
      } else {
        leftElbowPivot.position.set(0, 0, 0);
      }
      if (seg.leftWristPivotVoxels) {
        leftHandPivot.position.set(
          seg.leftWristPivotVoxels[0] * V,
          seg.leftWristPivotVoxels[1] * V,
          seg.leftWristPivotVoxels[2] * V
        );
      } else {
        leftHandPivot.position.set(0, 0, 0);
      }

      if (seg.rightElbowPivotVoxels) {
        rightElbowPivot.position.set(
          seg.rightElbowPivotVoxels[0] * V,
          seg.rightElbowPivotVoxels[1] * V,
          seg.rightElbowPivotVoxels[2] * V
        );
      } else {
        rightElbowPivot.position.set(0, 0, 0);
      }
      if (seg.rightWristPivotVoxels) {
        rightHandPivot.position.set(
          seg.rightWristPivotVoxels[0] * V,
          seg.rightWristPivotVoxels[1] * V,
          seg.rightWristPivotVoxels[2] * V
        );
      } else {
        rightHandPivot.position.set(0, 0, 0);
      }

      const parts = [
        { name: 'leftHand', grp: leftHandPivot, cells: collectCells(seg.leftHand) },
        { name: 'rightHand', grp: rightHandPivot, cells: collectCells(seg.rightHand) },
        { name: 'leftForearm', grp: leftElbowPivot, cells: collectCells(seg.leftForearm) },
        { name: 'rightForearm', grp: rightElbowPivot, cells: collectCells(seg.rightForearm) },
        { name: 'leftUpperArm', grp: leftArmPivot, cells: collectCells(seg.leftUpperArm, -999, -4) },
        { name: 'rightUpperArm', grp: rightArmPivot, cells: collectCells(seg.rightUpperArm, -999, -4) },
      ];

      const baseL = bp.leftArmBaseRot ?? [0, 0, 0];
      const baseR = bp.rightArmBaseRot ?? [0, 0, 0];
      const baseTilt = bp.bodyTiltX ?? 0;
      const dur = ARTICULATED_ANIM_CONFIGS[def.id].attackDuration;

      const evalStates: Array<{ label: string; state: 'idle' | 'walk' | 'attack'; t: number; wp: number }> = [
        { label: 'idle0', state: 'idle', t: 0.0, wp: 0 },
        { label: 'idle1', state: 'idle', t: 0.7, wp: 0 },
      ];
      for (let i = 0; i < 8; i++) {
        evalStates.push({ label: `walk${i}`, state: 'walk', t: i * 0.1, wp: (i / 8) * Math.PI * 2 });
      }
      for (let i = 0; i <= 10; i++) {
        evalStates.push({ label: `attack${i}`, state: 'attack', t: (i / 10) * dur, wp: 0 });
      }

      let minDistSq = Infinity;
      let worstDetail = '';
      const margin = MIN_HEAD_CLEARANCE_VOXELS + 0.5;

      for (const st of evalStates) {
        const pose = evaluateArticulatedPose({
          id: def.id,
          state: st.state,
          stateTime: st.t,
          elapsed: st.t,
          walkPhase: st.wp,
          baseLeftArmRot: baseL,
          baseRightArmRot: baseR,
          baseBodyTiltX: baseTilt,
          bounceAmp: 0.1,
          heightWorldUnits: def.targetHeight,
          loopAttack: true,
        });
        bodyGroup.rotation.set(pose.bodyRot.x, pose.bodyRot.y, pose.bodyRot.z);
        hipPivot.rotation.set(pose.hipRot.x, pose.hipRot.y, pose.hipRot.z);
        waistPivot.rotation.set(pose.waistRot.x, pose.waistRot.y, pose.waistRot.z);
        neckPivot.rotation.set(pose.neckRot.x, pose.neckRot.y, pose.neckRot.z);
        headGroup.rotation.set(pose.headRot.x, pose.headRot.y, pose.headRot.z);
        leftShoulderPivot.rotation.set(
          pose.leftShoulderRot.x,
          pose.leftShoulderRot.y,
          pose.leftShoulderRot.z
        );
        leftArmPivot.rotation.set(pose.leftArmRot.x, pose.leftArmRot.y, pose.leftArmRot.z);
        leftElbowPivot.rotation.set(pose.leftElbowRot.x, pose.leftElbowRot.y, pose.leftElbowRot.z);
        leftHandPivot.rotation.set(pose.leftHandRot.x, pose.leftHandRot.y, pose.leftHandRot.z);
        rightShoulderPivot.rotation.set(
          pose.rightShoulderRot.x,
          pose.rightShoulderRot.y,
          pose.rightShoulderRot.z
        );
        rightArmPivot.rotation.set(pose.rightArmRot.x, pose.rightArmRot.y, pose.rightArmRot.z);
        rightElbowPivot.rotation.set(pose.rightElbowRot.x, pose.rightElbowRot.y, pose.rightElbowRot.z);
        rightHandPivot.rotation.set(pose.rightHandRot.x, pose.rightHandRot.y, pose.rightHandRot.z);
        bodyGroup.updateMatrixWorld(true);
        invHead.copy(headGroup.matrixWorld).invert();

        for (const part of parts) {
          if (part.cells.length === 0) continue;
          partToHead.multiplyMatrices(invHead, part.grp.matrixWorld);
          for (const [cx, cy, cz] of part.cells) {
            pt.set(cx * V, cy * V, cz * V).applyMatrix4(partToHead);
            const hx = pt.x / V;
            const hy = pt.y / V;
            const hz = pt.z / V;
            if (
              hy < Math.max(-1.5, hMinY - margin) ||
              hy > hMaxY + margin ||
              hx < hMinX - margin ||
              hx > hMaxX + margin ||
              hz < hMinZ - margin ||
              hz > hMaxZ + margin
            ) {
              continue;
            }
            for (const [gx, gy, gz] of headCells) {
              const dx = hx - gx;
              if (dx > margin || dx < -margin) continue;
              const dy = hy - gy;
              if (dy > margin || dy < -margin) continue;
              const dz = hz - gz;
              if (dz > margin || dz < -margin) continue;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < minDistSq) {
                minDistSq = d2;
                worstDetail = `${st.label} ${part.name}(${cx},${cy},${cz}) -> head(${hx.toFixed(1)},${hy.toFixed(1)},${hz.toFixed(1)})`;
              }
            }
          }
        }
      }

      const minDist = Math.sqrt(minDistSq);
      assert.ok(
        minDist >= MIN_HEAD_CLEARANCE_VOXELS,
        `${def.id}: equipment/arm grazes or clips head (minDist=${minDist.toFixed(2)} < ${MIN_HEAD_CLEARANCE_VOXELS} voxels at ${worstDetail})`
      );
    }
  });

  it('animates held fireballs, spirit orbs, lantern flames, smoke plumes, and ambient aura islands independently', () => {
    const collectWorldTransforms = (root: THREE.Object3D, skip: THREE.Object3D) => {
      root.updateMatrixWorld(true);
      const mats: THREE.Matrix4[] = [];
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj !== skip && obj.geometry.type !== 'CircleGeometry') {
          mats.push(obj.matrixWorld.clone());
        }
      });
      return mats;
    };

    const targetIds: UnitId[] = ['santelmo', 'diwata', 'duwende', 'kapre', 'mambabarang'];
    for (const id of targetIds) {
      const model = createUnitModel(id, { position: { x: 0, y: 0, z: 0 }, heading: 0, castShadow: false });
      try {
        model.update(0.016, 0.2, false);
        const m0 = collectWorldTransforms(model.group, model.hitMesh);
        model.update(0.016, 1.35, false);
        const m1 = collectWorldTransforms(model.group, model.hitMesh);

        assert.equal(m0.length, m1.length, `${id}: expected consistent mesh count across timestamps`);
        let movedMeshes = 0;
        for (let i = 0; i < m0.length; i++) {
          for (let e = 0; e < 16; e++) {
            if (Math.abs(m0[i].elements[e] - m1[i].elements[e]) > 1e-3) {
              movedMeshes++;
              break;
            }
          }
        }
        assert.ok(
          movedMeshes >= 6,
          `${id}: expected >= 6 independently moving prop/aura/limb meshes, got ${movedMeshes}`
        );
      } finally {
        model.dispose();
      }
    }
  });

  it('gives Mason and Mangingisda manly broad square jawlines, heavy brows, and rugged facial hair', () => {
    const byId = new Map(ALL_UNIT_ENTRIES.map((e) => [e.definition.id, e.blueprint]));

    for (const [id, hairDeep] of [
      ['mason', 0x241710],
      ['mangingisda', 0x241710],
    ] as const) {
      const bp = byId.get(id)!;
      const head = bp.sculpted!.head;
      const eyesOpen = bp.sculpted!.eyesOpen;

      // Broad square lower jaw at chin height (y=0..1 spans at least x=-7..7)
      let jawMinX = Infinity;
      let jawMaxX = -Infinity;
      let mustacheVoxels = 0;
      head.forEachCell((ix, iy, iz, cell) => {
        if (iy <= 1 && iz >= 1) {
          if (ix < jawMinX) jawMinX = ix;
          if (ix > jawMaxX) jawMaxX = ix;
        }
        if (iy >= 2 && iy <= 4 && iz >= 7 && Math.abs(ix) <= 4 && cell.color === hairDeep) {
          mustacheVoxels++;
        }
      });
      assert.ok(
        jawMaxX - jawMinX >= 12,
        `${id}: expected broad square jawline span >= 12 at y<=1, got [${jawMinX}..${jawMaxX}]`
      );
      assert.ok(mustacheVoxels >= 8, `${id}: expected sculpted mustache voxels >= 8, got ${mustacheVoxels}`);

      // Heavy masculine brows across y=10..11 in eyesOpen
      let browHairVoxels = 0;
      eyesOpen.forEachCell((_ix, iy, _iz, cell) => {
        if (iy >= 10 && iy <= 11 && cell.color === hairDeep) {
          browHairVoxels++;
        }
      });
      assert.ok(browHairVoxels >= 10, `${id}: expected heavy brow hair voxels >= 10, got ${browHairVoxels}`);
    }

    const mangingisdaDef = UNIT_DEFINITIONS.find((d) => d.id === 'mangingisda')!;
    const mangingisdaBp = byId.get('mangingisda')!;
    assert.equal(mangingisdaDef.bodyBuild, 'muscular', 'mangingisda should have a buff muscular build');
    assert.ok(mangingisdaBp.shoulderX >= 12, `mangingisda should have broad buff shoulders, got ${mangingisdaBp.shoulderX}`);
  });

  it('builds translucent Systema evil-faction counterparts as exact replicas for all 40 regular characters', () => {
    const pos = new THREE.Vector3();
    for (const id of ALL_UNIT_IDS) {
      const ally = createUnitModel(id, { position: { x: 0, y: 0, z: 0 }, castShadow: false });
      const sys = createUnitModel(id, {
        position: { x: 2, y: 0, z: -1 },
        heading: Math.PI / 2,
        castShadow: false,
        faction: 'systema',
      });

      try {
        assert.equal(ally.faction, 'allies');
        assert.equal(sys.faction, 'systema');
        assert.equal(sys.id, ally.id);
        assert.equal(sys.unitClass, ally.unitClass);
        assert.equal(
          sys.heightWorldUnits,
          ally.heightWorldUnits,
          `${id}: Systema counterpart height must exactly match regular character`
        );

        sys.getPosition(pos);
        assert.equal(pos.x, 2);
        assert.equal(pos.z, -1);

        const allyMeshes: THREE.Mesh[] = [];
        const sysMeshes: THREE.Mesh[] = [];
        ally.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj !== ally.hitMesh && obj.geometry.type !== 'CircleGeometry') {
            allyMeshes.push(obj);
          }
        });
        sys.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj !== sys.hitMesh && obj.geometry.type !== 'CircleGeometry') {
            sysMeshes.push(obj);
          }
        });

        assert.equal(
          sysMeshes.length,
          allyMeshes.length,
          `${id}: Systema counterpart must preserve exact replica mesh count`
        );

        let shiftedColorDiffs = 0;
        for (let i = 0; i < sysMeshes.length; i++) {
          const aMesh = allyMeshes[i];
          const sMesh = sysMeshes[i];
          if (sMesh.material instanceof THREE.MeshStandardMaterial) {
            assert.equal(sMesh.material.transparent, true, `${id}: Systema material must be translucent`);
            assert.ok(
              sMesh.material.opacity > 0.5 && sMesh.material.opacity < 0.95,
              `${id}: Systema opacity (${sMesh.material.opacity}) must be visibly translucent`
            );
            assert.equal(sMesh.material.depthWrite, true);
            assert.ok(sMesh.material.bumpMap, `${id}: Systema material missing bumpMap`);
            assert.ok(sMesh.material.roughnessMap, `${id}: Systema material missing roughnessMap`);
            assert.ok(sMesh.material.map, `${id}: Systema material missing albedo map`);
          }

          const aPos = aMesh.geometry.getAttribute('position');
          const sPos = sMesh.geometry.getAttribute('position');
          if (aPos && sPos) {
            assert.equal(sPos.count, aPos.count, `${id}: Systema geometry must be an exact vertex replica`);
          }

          const aCol = aMesh.geometry.getAttribute('color');
          const sCol = sMesh.geometry.getAttribute('color');
          if (aCol && sCol) {
            const sampleStep = Math.max(1, Math.floor(sCol.count / 12));
            for (let v = 0; v < sCol.count; v += sampleStep) {
              const dr = Math.abs(aCol.getX(v) - sCol.getX(v));
              const dg = Math.abs(aCol.getY(v) - sCol.getY(v));
              const db = Math.abs(aCol.getZ(v) - sCol.getZ(v));
              if (dr + dg + db > 0.08) shiftedColorDiffs++;
            }
          }
        }

        assert.ok(
          shiftedColorDiffs > 0,
          `${id}: expected Systema counterpart vertex colors to shift into evil palette`
        );

        for (const state of ['idle', 'walk', 'attack', 'defeat'] as const) {
          sys.setAnimationState(state, true);
          sys.update(0.016, 0.45, state);
        }
      } finally {
        ally.dispose();
        sys.dispose();
      }
    }
  });

  it('maintains single-component waist segments, zero rest-pose outer-shell overlap, and tear-free waist/hip continuity across all 40 units', () => {
    const collectPts = (grid: VoxelSculptGrid): Array<{ x: number; y: number; z: number }> => {
      const pts: Array<{ x: number; y: number; z: number }> = [];
      grid.forEachCell((x, y, z) => {
        pts.push({ x, y, z });
      });
      return pts;
    };

    const states = ['idle', 'walk', 'attack', 'defeat'] as const;
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const q = new THREE.Quaternion();
    const qi = new THREE.Quaternion();
    const pivotVec = new THREE.Vector3();
    const ptVec = new THREE.Vector3();

    for (const entry of ALL_UNIT_ENTRIES) {
      const id = entry.definition.id;
      assert.ok(isArticulatedUnitId(id), `${id}: expected articulated unit ID`);
      const sc = entry.blueprint.sculpted;
      assert.ok(sc, `${id}: expected sculpted blueprint`);

      const seg = buildSegmentedArticulatedGrids(id, entry.blueprint);
      assert.ok(seg, `${id}: expected segmented grids`);

      assert.equal(
        countConnectedGridComponents(seg.pelvis),
        1,
        `${id}: pelvis should be a single connected voxel component`
      );
      assert.equal(
        countConnectedGridComponents(seg.chest),
        1,
        `${id}: chest should be a single connected voxel component`
      );

      const hipY = seg.hipY;
      const [wx, wy, wz] = seg.waistPivotVoxels;
      const pelvisPts = collectPts(seg.pelvis);
      const chestPts = collectPts(seg.chest);
      const pWorldKeys = new Set(pelvisPts.map((v) => `${v.x},${v.y + hipY},${v.z}`));
      const cWorldKeys = new Set(chestPts.map((v) => `${v.x + wx},${v.y + wy},${v.z + wz}`));

      // Interior joint caps must never touch exposed outer-shell torso faces (prevents rest-pose Z-fighting)
      for (const k of pWorldKeys) {
        if (!cWorldKeys.has(k)) continue;
        const [x, y, z] = k.split(',').map(Number);
        const isOuter: boolean =
          !sc.torso.has(x + 1, y, z) ||
          !sc.torso.has(x - 1, y, z) ||
          !sc.torso.has(x, y + 1, z) ||
          !sc.torso.has(x, y - 1, z) ||
          !sc.torso.has(x, y, z + 1) ||
          !sc.torso.has(x, y, z - 1);
        assert.equal(
          isOuter,
          false,
          `${id}: rest-pose waist cap voxel at (${x},${y},${z}) overlaps an outer-shell face`
        );
      }

      const pSet = new Set(pelvisPts.map((v) => `${v.x},${v.y},${v.z}`));
      const cSet = new Set(chestPts.map((v) => `${v.x},${v.y},${v.z}`));
      const chestSeam = chestPts.filter(
        (v) =>
          v.y === 1 &&
          pWorldKeys.has(`${v.x + wx},${wy},${v.z + wz}`) &&
          !(
            cSet.has(`${v.x + 1},1,${v.z}`) &&
            cSet.has(`${v.x - 1},1,${v.z}`) &&
            cSet.has(`${v.x},1,${v.z + 1}`) &&
            cSet.has(`${v.x},1,${v.z - 1}`)
          )
      );
      const pTopY = wy - hipY;
      const pelvisSeam = pelvisPts.filter(
        (v) =>
          v.y === pTopY &&
          cWorldKeys.has(`${v.x},${wy + 1},${v.z}`) &&
          !(
            pSet.has(`${v.x + 1},${v.y},${v.z}`) &&
            pSet.has(`${v.x - 1},${v.y},${v.z}`) &&
            pSet.has(`${v.x},${v.y},${v.z + 1}`) &&
            pSet.has(`${v.x},${v.y},${v.z - 1}`)
          )
      );

      assert.ok(chestSeam.length > 0, `${id}: expected non-empty lower chest seam rim`);
      assert.ok(pelvisSeam.length > 0, `${id}: expected non-empty upper pelvis seam rim`);

      pivotVec.set(wx, wy - hipY, wz);
      const cfg = ARTICULATED_ANIM_CONFIGS[id];
      let maxChestGap = 0;
      let maxPelvisGap = 0;

      for (const state of states) {
        const duration =
          state === 'attack' ? cfg.attackDuration : state === 'defeat' ? cfg.defeatDuration : 1.2;
        const steps = state === 'attack' ? 16 : state === 'defeat' ? 6 : 8;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * duration;
          const pose = evaluateArticulatedPose({
            id,
            state,
            stateTime: t,
            elapsed: t,
            walkPhase: t * 6,
            baseLeftArmRot: entry.blueprint.leftArmBaseRot ?? [0, 0, 0],
            baseRightArmRot: entry.blueprint.rightArmBaseRot ?? [0, 0, 0],
            baseBodyTiltX: entry.blueprint.bodyTiltX ?? 0,
            bounceAmp: 0.04,
            heightWorldUnits: entry.definition.targetHeight,
            loopAttack: true,
          });
          euler.set(pose.waistRot.x, pose.waistRot.y, pose.waistRot.z, 'YXZ');
          q.setFromEuler(euler);
          qi.copy(q).invert();

          for (const v of chestSeam) {
            ptVec.set(v.x, v.y, v.z).applyQuaternion(q).add(pivotVec);
            let minDist = Infinity;
            for (const pv of pelvisPts) {
              const d = Math.hypot(ptVec.x - pv.x, ptVec.y - pv.y, ptVec.z - pv.z);
              if (d < minDist) minDist = d;
            }
            if (minDist > maxChestGap) maxChestGap = minDist;
          }

          for (const v of pelvisSeam) {
            ptVec.set(v.x, v.y, v.z).sub(pivotVec).applyQuaternion(qi);
            let minDist = Infinity;
            for (const cv of chestPts) {
              const d = Math.hypot(ptVec.x - cv.x, ptVec.y - cv.y, ptVec.z - cv.z);
              if (d < minDist) minDist = d;
            }
            if (minDist > maxPelvisGap) maxPelvisGap = minDist;
          }
        }
      }

      assert.ok(
        maxChestGap <= 2.25,
        `${id}: chest waist rim gap ${maxChestGap.toFixed(2)} voxels exceeds 2.25 seamless limit`
      );
      assert.ok(
        maxPelvisGap <= 2.25,
        `${id}: pelvis hip rim gap ${maxPelvisGap.toFixed(2)} voxels exceeds 2.25 seamless limit`
      );
    }
  });

  it('paints normalized hip/pelvis SkinnedMesh weights, keeps live attack seams tear-free across all 40 units, and preserves Batibat/Berberoka thigh containment and Systema parity', () => {
    const tmpV = new THREE.Vector3();
    const hipInv = new THREE.Matrix4();
    const restPos = new THREE.Vector3();
    const curPos = new THREE.Vector3();

    for (const entry of ALL_UNIT_ENTRIES) {
      const id = entry.definition.id;
      const V = entry.blueprint.voxelScale;
      const model = createUnitModel(id);
      try {
        const skinnedMeshes: THREE.SkinnedMesh[] = [];
        model.group.traverse((obj) => {
          if (obj instanceof THREE.SkinnedMesh) {
            skinnedMeshes.push(obj);
          }
        });
        assert.ok(
          skinnedMeshes.length >= 2,
          `${id}: expected at least pelvis and chest SkinnedMesh instances, got ${skinnedMeshes.length}`
        );

        // Verify normalized skinIndex / skinWeight attributes and shared 4-bone skeleton
        const skeletons = new Set<THREE.Skeleton>();
        for (const sm of skinnedMeshes) {
          skeletons.add(sm.skeleton);
          assert.equal(sm.skeleton.bones.length, 4, `${id}: expected 4-bone hip/pelvis skeleton`);
          const skinIdx = sm.geometry.getAttribute('skinIndex');
          const skinW = sm.geometry.getAttribute('skinWeight');
          assert.ok(skinIdx && skinW, `${id}: SkinnedMesh missing skinIndex/skinWeight attributes`);
          assert.equal(skinIdx.count, sm.geometry.getAttribute('position').count);
          assert.equal(skinW.count, sm.geometry.getAttribute('position').count);

          for (let i = 0; i < skinW.count; i++) {
            const w0 = skinW.getX(i);
            const w1 = skinW.getY(i);
            const w2 = skinW.getZ(i);
            const w3 = skinW.getW(i);
            assert.ok(
              w0 >= -1e-5 && w1 >= -1e-5 && w2 >= -1e-5 && w3 >= -1e-5 &&
              w0 <= 1 + 1e-5 && w1 <= 1 + 1e-5 && w2 <= 1 + 1e-5 && w3 <= 1 + 1e-5,
              `${id}: skinWeight out of [0,1] at vertex ${i}`
            );
            const sum = w0 + w1 + w2 + w3;
            assert.ok(
              Math.abs(sum - 1) <= 1e-3,
              `${id}: skinWeight sum ${sum} !== 1 at vertex ${i}`
            );
          }
        }
        assert.equal(skeletons.size, 1, `${id}: all skinned parts must share one Skeleton`);

        if (id === 'batibat') {
          const emissiveSkinned = skinnedMeshes.filter((sm) => {
            const mat = sm.material as THREE.MeshStandardMaterial;
            return mat.emissiveIntensity > 0;
          });
          assert.ok(
            emissiveSkinned.length >= 2,
            `${id}: expected both pelvis and chest emissive sap fissures to be SkinnedMeshes`
          );
        }

        // Advance to rest first to snapshot rest-pose pelvis/chest seam vertex pairs
        model.setAnimationState('idle', true);
        model.group.updateMatrixWorld(true);

        const pelvisMesh = skinnedMeshes[0];
        const [hipBone, waistBone, leftLegBone, rightLegBone] = pelvisMesh.skeleton.bones;
        const hipRestInv = pelvisMesh.skeleton.boneInverses[0];
        const seg = buildSegmentedArticulatedGrids(id, entry.blueprint)!;
        const [wx, wy, wz] = seg.waistPivotVoxels;
        const seamVoxY = wy + 0.5;
        const sc = entry.blueprint.sculpted!;

        const getPartRoleAndOffset = (
          sm: THREE.SkinnedMesh
        ): { role: 'pelvis' | 'chest' | 'leftThigh' | 'rightThigh'; off: [number, number, number] } => {
          if (sm.parent === waistBone.parent) return { role: 'chest', off: [wx, wy, wz] };
          if (leftLegBone.parent !== hipBone && sm.parent === leftLegBone.parent) {
            return { role: 'leftThigh', off: [entry.blueprint.legX, entry.blueprint.legHipY, 0] };
          }
          if (rightLegBone.parent !== hipBone && sm.parent === rightLegBone.parent) {
            return { role: 'rightThigh', off: [-entry.blueprint.legX, entry.blueprint.legHipY, 0] };
          }
          return { role: 'pelvis', off: [0, seg.hipY, 0] };
        };

        // Evaluate peak attack phase and ensure zero outer waist seam tearing across PBR and emissive parts
        const cfg = ARTICULATED_ANIM_CONFIGS[id];
        model.setAnimationState('attack', true);
        let maxWaistSeamDeltaVox = 0;

        for (let step = 0; step <= 8; step++) {
          const dt = step === 0 ? 0.001 : cfg.attackDuration / 8;
          model.update(dt, 0, 'attack');
          model.group.updateMatrixWorld(true);

          const seamBucket = new Map<string, THREE.Vector3[]>();
          for (let m = 0; m < skinnedMeshes.length; m++) {
            const sm = skinnedMeshes[m];
            const { role, off } = getPartRoleAndOffset(sm);
            if (role !== 'pelvis' && role !== 'chest') continue;
            const posAttr = sm.geometry.getAttribute('position');
            for (let idx = 0; idx < posAttr.count; idx++) {
              const vxRaw = posAttr.getX(idx) / V + off[0];
              const vyRaw = posAttr.getY(idx) / V + off[1];
              const vzRaw = posAttr.getZ(idx) / V + off[2];
              if (Math.abs(vyRaw - seamVoxY) > 0.05) continue;

              const vx = Math.round(vxRaw * 10) / 10;
              const vy = Math.round(vyRaw * 10) / 10;
              const vz = Math.round(vzRaw * 10) / 10;
              const ix = Math.round(vxRaw);
              const iz = Math.round(vzRaw);
              const isOuter =
                !sc.torso.has(ix + 1, wy, iz) ||
                !sc.torso.has(ix - 1, wy, iz) ||
                !sc.torso.has(ix, wy, iz + 1) ||
                !sc.torso.has(ix, wy, iz - 1);
              if (!isOuter) continue;

              sm.getVertexPosition(idx, tmpV);
              tmpV.applyMatrix4(sm.matrixWorld);
              const key = `${vx},${vy},${vz}`;
              let arr = seamBucket.get(key);
              if (!arr) {
                arr = [];
                seamBucket.set(key, arr);
              }
              arr.push(tmpV.clone());
            }
          }

          for (const pts of seamBucket.values()) {
            if (pts.length < 2) continue;
            const ref = pts[0];
            for (let k = 1; k < pts.length; k++) {
              const deltaVox = ref.distanceTo(pts[k]) / V;
              if (deltaVox > maxWaistSeamDeltaVox) maxWaistSeamDeltaVox = deltaVox;
            }
          }
        }

        assert.ok(
          maxWaistSeamDeltaVox <= 0.02,
          `${id}: live SkinnedMesh outer waist seam tore by ${maxWaistSeamDeltaVox.toFixed(4)} voxels during attack`
        );

        // Verify upper-thigh socket stability in hip space and 100% knee lock on legged units
        const legHipY = entry.blueprint.legHipY;
        const jointSpec = ARTICULATED_JOINT_SPECS_CHECK(id);
        const hipRestPos = new THREE.Vector3();
        for (const sm of skinnedMeshes) {
          const { role, off } = getPartRoleAndOffset(sm);
          if (role !== 'leftThigh' && role !== 'rightThigh') continue;

          const posAttr = sm.geometry.getAttribute('position');
          const skinW = sm.geometry.getAttribute('skinWeight');
          const isLeft = role === 'leftThigh';
          const kneeY = legHipY + (isLeft ? jointSpec.leftKneeY : jointSpec.rightKneeY) + 0.5;

          model.setAnimationState('attack', true);
          model.update(cfg.attackDuration * 0.45, 0, 'attack');
          model.group.updateMatrixWorld(true);
          hipInv.copy(hipBone.matrixWorld).invert();

          for (let i = 0; i < posAttr.count; i++) {
            const vy = posAttr.getY(i) / V + off[1];
            if (vy >= legHipY + 2.8) {
              // Socket dome must stay locked in hip space (no pelvic poke-through)
              assert.ok(
                skinW.getX(i) >= 0.999,
                `${id}: upper-thigh socket vertex at vy=${vy.toFixed(2)} not locked to hipBone`
              );
              restPos.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(sm.bindMatrix);
              hipRestPos.copy(restPos).applyMatrix4(hipRestInv);
              sm.getVertexPosition(i, curPos);
              curPos.applyMatrix4(sm.matrixWorld).applyMatrix4(hipInv);
              const driftVox = curPos.distanceTo(hipRestPos) / V;
              assert.ok(
                driftVox <= 0.01,
                `${id}: upper-thigh socket drifted ${driftVox.toFixed(4)} voxels in hip space`
              );
            }
            if (vy <= kneeY + 1.5) {
              const wLeg = isLeft ? skinW.getZ(i) : skinW.getW(i);
              assert.ok(
                wLeg >= 0.999,
                `${id}: lower-thigh knee vertex at vy=${vy.toFixed(2)} split from leg bone (wLeg=${wLeg})`
              );
            }
          }
        }
      } finally {
        model.dispose();
      }
    }

    // Batibat & Berberoka specific checks: rear-pelvis thigh containment + Systema skinWeight parity
    for (const colossusId of ['batibat', 'berberoka'] as const) {
      const entry = ALL_UNIT_ENTRIES.find((e) => e.definition.id === colossusId)!;
      const seg = buildSegmentedArticulatedGrids(colossusId, entry.blueprint)!;
      const pelvisSet = new Set<string>();
      seg.pelvis.forEachCell((x, y, z) => pelvisSet.add(`${x},${y + seg.hipY},${z}`));
      const pBounds = seg.pelvis.getBounds()!;
      const pMinZ = pBounds.minZ;

      let rearOutCount = 0;
      const legY = entry.blueprint.legHipY;
      const legX = entry.blueprint.legX;
      seg.leftThigh?.forEachCell((x, y, z) => {
        const wy = y + legY;
        if (wy >= legY - 1 && z < pMinZ && !pelvisSet.has(`${x + legX},${wy},${z}`)) {
          rearOutCount++;
        }
      });
      assert.ok(
        rearOutCount <= 16,
        `${colossusId}: upper thigh protrudes behind pelvis (${rearOutCount} cells)`
      );

      const ally = createUnitModel(colossusId, { faction: 'allies' });
      const sys = createUnitModel(colossusId, { faction: 'systema' });
      try {
        const allySkins: THREE.SkinnedMesh[] = [];
        const sysSkins: THREE.SkinnedMesh[] = [];
        ally.group.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) allySkins.push(o);
        });
        sys.group.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) sysSkins.push(o);
        });
        assert.equal(sysSkins.length, allySkins.length, `${colossusId}: Systema SkinnedMesh count mismatch`);
        for (let m = 0; m < allySkins.length; m++) {
          const aW = allySkins[m].geometry.getAttribute('skinWeight');
          const sW = sysSkins[m].geometry.getAttribute('skinWeight');
          const aI = allySkins[m].geometry.getAttribute('skinIndex');
          const sI = sysSkins[m].geometry.getAttribute('skinIndex');
          assert.equal(sW.count, aW.count);
          for (let v = 0; v < aW.count; v += Math.max(1, Math.floor(aW.count / 32))) {
            assert.equal(sI.getX(v), aI.getX(v));
            assert.equal(sI.getY(v), aI.getY(v));
            assert.equal(sI.getZ(v), aI.getZ(v));
            assert.equal(sI.getW(v), aI.getW(v));
            assert.ok(Math.abs(sW.getX(v) - aW.getX(v)) < 1e-5);
            assert.ok(Math.abs(sW.getY(v) - aW.getY(v)) < 1e-5);
            assert.ok(Math.abs(sW.getZ(v) - aW.getZ(v)) < 1e-5);
            assert.ok(Math.abs(sW.getW(v) - aW.getW(v)) < 1e-5);
          }
        }
      } finally {
        ally.dispose();
        sys.dispose();
      }
    }
  });
});

function ARTICULATED_JOINT_SPECS_CHECK(id: UnitId): { leftKneeY: number; rightKneeY: number } {
  // Matches jointRig default knee offsets when omitted
  const seg = buildSegmentedArticulatedGrids(
    id,
    ALL_UNIT_ENTRIES.find((e) => e.definition.id === id)!.blueprint
  )!;
  return {
    leftKneeY: seg.leftKneePivotVoxels ? seg.leftKneePivotVoxels[1] : -16,
    rightKneeY: seg.rightKneePivotVoxels ? seg.rightKneePivotVoxels[1] : -16,
  };
}


