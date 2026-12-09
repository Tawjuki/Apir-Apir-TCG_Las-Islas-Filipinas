import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_UNIT_ENTRIES,
  ARTICULATED_ANIM_CONFIGS,
  FABLE_ANIM_CONFIGS,
  FRONTIER_ANIM_CONFIGS,
  MAKER_ANIM_CONFIGS,
  UNIT_ATTACK_PATTERNS,
  WEAVER_ANIM_CONFIGS,
  buildSegmentedArticulatedGrids,
  createEmptyUnitPose,
  createUnitModel,
  evaluateArticulatedPose,
  getUnitAttackPattern,
  getUnitsByClass,
  isArticulatedUnitId,
  isFableUnitId,
  isFrontierUnitId,
  isMakerUnitId,
  isWeaverUnitId,
  supportsFullCombatAnimations,
} from './index';
import { evaluatePatternEnvelope } from './attackPatterns';
import type { VoxelSculptGrid } from '../mythics/voxelGrid';
import type { ArticulatedUnitId } from './index';
import type { FableUnitId, FrontierUnitId, MakerUnitId, WeaverUnitId } from './types';

function getVisibleBounds(root: THREE.Object3D, skip: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj.visible &&
      obj !== skip &&
      obj.geometry.type !== 'CircleGeometry'
    ) {
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (mat && !mat.visible) return;
      box.expandByObject(obj);
    }
  });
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

function countCrossMeshCoplanarOverlaps(root: THREE.Object3D, skip: THREE.Object3D): number {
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
}

const MAKER_IDS: readonly MakerUnitId[] = getUnitsByClass('makers').map(
  (u) => u.id as MakerUnitId
);
const FRONTIER_IDS: readonly FrontierUnitId[] = getUnitsByClass('frontiers').map(
  (u) => u.id as FrontierUnitId
);
const WEAVER_IDS: readonly WeaverUnitId[] = getUnitsByClass('weavers').map(
  (u) => u.id as WeaverUnitId
);
const FABLE_IDS: readonly FableUnitId[] = getUnitsByClass('fables').map(
  (u) => u.id as FableUnitId
);
const ARTICULATED_IDS: readonly ArticulatedUnitId[] = [
  ...MAKER_IDS,
  ...FRONTIER_IDS,
  ...WEAVER_IDS,
  ...FABLE_IDS,
];

describe('Maker, Frontier, Weaver, and Fable full-body rigs and animations (idle, walk, attack, defeat)', () => {
  it('identifies all 10 Makers, 10 Frontiers, 10 Weavers, and 10 Fables with full combat/defeat support', () => {
    assert.equal(MAKER_IDS.length, 10);
    assert.equal(FRONTIER_IDS.length, 10);
    assert.equal(WEAVER_IDS.length, 10);
    assert.equal(FABLE_IDS.length, 10);

    for (const id of MAKER_IDS) {
      assert.equal(isMakerUnitId(id), true, `${id} must be recognized as Maker`);
      assert.equal(isFrontierUnitId(id), false, `${id} must not be Frontier`);
      assert.equal(isWeaverUnitId(id), false, `${id} must not be Weaver`);
      assert.equal(isFableUnitId(id), false, `${id} must not be Fable`);
      assert.equal(isArticulatedUnitId(id), true, `${id} must be articulated`);
      assert.equal(
        supportsFullCombatAnimations('makers', id),
        true,
        `${id} must support combat animations`
      );
      assert.ok(MAKER_ANIM_CONFIGS[id], `missing MakerAnimConfig for ${id}`);
    }

    for (const id of FRONTIER_IDS) {
      assert.equal(isFrontierUnitId(id), true, `${id} must be recognized as Frontier`);
      assert.equal(isMakerUnitId(id), false, `${id} must not be Maker`);
      assert.equal(isWeaverUnitId(id), false, `${id} must not be Weaver`);
      assert.equal(isFableUnitId(id), false, `${id} must not be Fable`);
      assert.equal(isArticulatedUnitId(id), true, `${id} must be articulated`);
      assert.equal(
        supportsFullCombatAnimations('frontiers', id),
        true,
        `${id} must support combat animations`
      );
      assert.ok(FRONTIER_ANIM_CONFIGS[id], `missing Frontier anim config for ${id}`);
    }

    for (const id of WEAVER_IDS) {
      assert.equal(isWeaverUnitId(id), true, `${id} must be recognized as Weaver`);
      assert.equal(isMakerUnitId(id), false, `${id} must not be Maker`);
      assert.equal(isFrontierUnitId(id), false, `${id} must not be Frontier`);
      assert.equal(isFableUnitId(id), false, `${id} must not be Fable`);
      assert.equal(isArticulatedUnitId(id), true, `${id} must be articulated`);
      assert.equal(
        supportsFullCombatAnimations('weavers', id),
        true,
        `${id} must support combat animations`
      );
      assert.ok(WEAVER_ANIM_CONFIGS[id], `missing Weaver anim config for ${id}`);
    }

    for (const id of FABLE_IDS) {
      assert.equal(isFableUnitId(id), true, `${id} must be recognized as Fable`);
      assert.equal(isMakerUnitId(id), false, `${id} must not be Maker`);
      assert.equal(isFrontierUnitId(id), false, `${id} must not be Frontier`);
      assert.equal(isWeaverUnitId(id), false, `${id} must not be Weaver`);
      assert.equal(isArticulatedUnitId(id), true, `${id} must be articulated`);
      assert.equal(
        supportsFullCombatAnimations('fables', id),
        true,
        `${id} must support combat animations`
      );
      assert.ok(FABLE_ANIM_CONFIGS[id], `missing Fable anim config for ${id}`);
    }
  });

  it('decomposes all 40 Makers, Frontiers, Weavers, and Fables into single-component articulated body segments with preserved weapon/prop geometry', () => {
    const articulatedEntries = ALL_UNIT_ENTRIES.filter(
      (e) =>
        e.definition.unitClass === 'makers' ||
        e.definition.unitClass === 'frontiers' ||
        e.definition.unitClass === 'weavers' ||
        e.definition.unitClass === 'fables'
    );
    assert.equal(articulatedEntries.length, 40);

    for (const { definition, blueprint } of articulatedEntries) {
      const id = definition.id as ArticulatedUnitId;
      const segmented = buildSegmentedArticulatedGrids(id, blueprint);
      assert.ok(segmented, `${id}: expected buildSegmentedArticulatedGrids to succeed`);

      const torsoPairs = [
        ['pelvis', segmented.pelvis],
        ['chest', segmented.chest],
        ['neck', segmented.neck],
      ] as const;
      for (const [segName, grid] of torsoPairs) {
        assert.ok(grid && grid.size > 0, `${id}.${segName}: expected non-empty segment grid`);
        const comps = countConnectedGridComponents(grid);
        assert.equal(
          comps,
          1,
          `${id}.${segName}: expected 1 connected voxel component, got ${comps}`
        );
      }

      if (id === 'tigmamanukan') {
        assert.equal(segmented.leftUpperArm, null);
        assert.equal(segmented.leftForearm, null);
        assert.equal(segmented.leftHand, null);
        assert.equal(segmented.rightUpperArm, null);
        assert.equal(segmented.rightForearm, null);
        assert.equal(segmented.rightHand, null);
      } else {
        const armPairs = [
          ['leftUpperArm', segmented.leftUpperArm],
          ['leftForearm', segmented.leftForearm],
          ['leftHand', segmented.leftHand],
          ['rightUpperArm', segmented.rightUpperArm],
          ['rightForearm', segmented.rightForearm],
          ['rightHand', segmented.rightHand],
        ] as const;
        for (const [segName, grid] of armPairs) {
          assert.ok(grid && grid.size > 0, `${id}.${segName}: expected non-empty arm segment grid`);
          const comps = countConnectedGridComponents(grid);
          assert.equal(
            comps,
            1,
            `${id}.${segName}: expected 1 connected voxel component, got ${comps}`
          );
        }
      }

      const isHover =
        id === 'diwata' || id === 'santelmo' || id === 'tigmamanukan' || id === 'manananggal';
      if (isHover) {
        assert.equal(segmented.leftThigh, null);
        assert.equal(segmented.leftShin, null);
        assert.equal(segmented.leftFoot, null);
        assert.equal(segmented.rightThigh, null);
        assert.equal(segmented.rightShin, null);
        assert.equal(segmented.rightFoot, null);
      } else {
        const legPairs = [
          ['leftThigh', segmented.leftThigh],
          ['leftShin', segmented.leftShin],
          ['leftFoot', segmented.leftFoot],
          ['rightThigh', segmented.rightThigh],
          ['rightShin', segmented.rightShin],
          ['rightFoot', segmented.rightFoot],
        ] as const;
        for (const [segName, grid] of legPairs) {
          assert.ok(grid && grid.size > 0, `${id}.${segName}: expected non-empty leg segment grid`);
          const comps = countConnectedGridComponents(grid);
          assert.equal(
            comps,
            1,
            `${id}.${segName}: expected 1 connected voxel component, got ${comps}`
          );
        }
      }

      if (id === 'maglalako') {
        assert.ok(
          segmented.yokeFrontProp &&
            segmented.yokeFrontProp.size > 0 &&
            segmented.yokeFrontPivotVoxels &&
            segmented.yokeBackProp &&
            segmented.yokeBackProp.size > 0 &&
            segmented.yokeBackPivotVoxels,
          `maglalako: hanging front & back Taho pots should be segmented on independent spring pivots`
        );
        assert.equal(countConnectedGridComponents(segmented.yokeFrontProp), 1);
        assert.equal(countConnectedGridComponents(segmented.yokeBackProp), 1);
      }
      if (id === 'mason') {
        const bounds = segmented.leftHand!.getBounds()!;
        assert.ok(
          bounds.maxZ >= 4 && bounds.maxY >= 1,
          `mason: cradled CHB block should stay attached to leftHand (y=[${bounds.minY}..${bounds.maxY}], z=[${bounds.minZ}..${bounds.maxZ}])`
        );
      }
      if (id === 'karpintero') {
        const bounds = segmented.leftHand!.getBounds()!;
        assert.ok(
          bounds.maxZ >= 3 && bounds.maxY >= 1,
          `karpintero: cradled timber plank should stay attached to leftHand (y=[${bounds.minY}..${bounds.maxY}], z=[${bounds.minZ}..${bounds.maxZ}])`
        );
      }
      if (id === 'sundalo') {
        const bounds = segmented.rightHand!.getBounds()!;
        assert.ok(
          bounds.minY <= -22 && bounds.maxY >= 8 && bounds.maxZ >= 5,
          `sundalo: carbine buttstock + barrel should remain unified on rightHand (y=[${bounds.minY}..${bounds.maxY}], z=[${bounds.minZ}..${bounds.maxZ}])`
        );
      }
      if (id === 'manggugubat') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        const rightBounds = segmented.rightHand!.getBounds()!;
        assert.ok(leftBounds.maxZ >= 4, `manggugubat: Kalasag shield should stay on leftHand`);
        assert.ok(rightBounds.maxZ >= 10, `manggugubat: Kampilan blade should stay on rightHand`);
      }
      if (id === 'duwende') {
        assert.ok(
          segmented.leftHangingLantern && segmented.leftHangingLantern.size > 0 && segmented.leftLanternPivotVoxels,
          `duwende: hanging brass lantern should be segmented on its own pendulum pivot`
        );
        assert.equal(
          countConnectedGridComponents(segmented.leftHangingLantern),
          1,
          `duwende.leftHangingLantern: expected 1 connected voxel component`
        );
      }
      if (id === 'mangingisda') {
        assert.ok(
          segmented.rightRodTip && segmented.rightRodTip.size > 0 && segmented.rightRodTipPivotVoxels,
          `mangingisda: upper bamboo rod tip should be segmented for flex animation`
        );
        assert.ok(
          segmented.rightHangingProp &&
            segmented.rightHangingProp.size > 0 &&
            segmented.rightHangingPropPivotVoxels,
          `mangingisda: hanging fishing line, bobber, and hook should be segmented on their own pendulum pivot`
        );
        assert.equal(
          countConnectedGridComponents(segmented.rightRodTip),
          1,
          `mangingisda.rightRodTip: expected 1 connected voxel component`
        );
        assert.equal(
          countConnectedGridComponents(segmented.rightHangingProp),
          1,
          `mangingisda.rightHangingProp: expected 1 connected voxel component`
        );
      }
      if (id === 'kapre') {
        const headBounds = blueprint.sculpted!.head.getBounds()!;
        const rightBounds = segmented.rightHand!.getBounds()!;
        const hasMouthSmoke = blueprint.animatedProps?.some(
          (p) => p.attach === 'head' && p.kind === 'smokePlume'
        );
        assert.ok(
          headBounds.maxZ >= 17 && hasMouthSmoke,
          `kapre: lit tabako cigarette and smokePlume should be attached to mouth/head (maxZ=${headBounds.maxZ}, hasMouthSmoke=${hasMouthSmoke})`
        );
        assert.ok(rightBounds.maxZ >= 10, `kapre: hardwood club should stay on rightHand`);
      }
      if (id === 'siyokoy') {
        const rightBounds = segmented.rightHand!.getBounds()!;
        assert.ok(rightBounds.maxZ >= 10, `siyokoy: sea trident should stay on rightHand`);
      }
      if (id === 'abogado') {
        assert.ok(
          segmented.leftHangingLantern &&
            segmented.leftHangingLantern.size > 0 &&
            segmented.leftLanternPivotVoxels &&
            segmented.leftHangingPreset === 'heavyPendulum',
          `abogado: hanging briefcase should be segmented on its own heavyPendulum spring pivot`
        );
        const bagBounds = segmented.leftHangingLantern.getBounds()!;
        assert.ok(bagBounds.minY < -4, `abogado: briefcase hangs below grip pivot (minY=${bagBounds.minY})`);
        assert.equal(countConnectedGridComponents(segmented.leftHangingLantern), 1);
      }
      if (id === 'albularyo') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        assert.ok(leftBounds.maxZ >= 3, `albularyo: herb/salve jar should stay attached to leftHand (maxZ=${leftBounds.maxZ})`);
      }
      if (id === 'pari') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        assert.ok(leftBounds.maxZ >= 3, `pari: Bible should stay attached to leftHand (maxZ=${leftBounds.maxZ})`);
      }
      if (id === 'mangkukulam') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        assert.ok(leftBounds.maxZ >= 6, `mangkukulam: voodoo doll should stay attached to leftHand (maxZ=${leftBounds.maxZ})`);
      }
      if (id === 'mambabarang') {
        const rightBounds = segmented.rightHand!.getBounds()!;
        assert.ok(
          rightBounds.maxZ >= 4 && rightBounds.maxY >= 6,
          `mambabarang: bamboo canister should stay attached to rightHand (y=[${rightBounds.minY}..${rightBounds.maxY}], z=[${rightBounds.minZ}..${rightBounds.maxZ}])`
        );
      }
      if (id === 'diwata') {
        const rightBounds = segmented.rightHand!.getBounds()!;
        const hasOrbProp = blueprint.animatedProps?.some(
          (p) => p.attach === 'rightHand' && p.kind === 'spiritOrb'
        );
        assert.ok(
          rightBounds.maxZ >= 4 && rightBounds.maxY >= 3 && hasOrbProp,
          `diwata: lotus filigree cradle + animated spirit orb should stay attached to rightHand (y=[${rightBounds.minY}..${rightBounds.maxY}], z=[${rightBounds.minZ}..${rightBounds.maxZ}], hasOrbProp=${hasOrbProp})`
        );
      }
      if (id === 'engkanto') {
        const rightForearmBounds = segmented.rightForearm!.getBounds()!;
        const rightBounds = segmented.rightHand!.getBounds()!;
        assert.ok(
          segmented.chestClothUpper &&
            segmented.chestClothUpper.size > 0 &&
            segmented.chestClothLower &&
            segmented.chestClothLower.size > 0 &&
            segmented.chestClothUpperPivotVoxels &&
            segmented.chestClothLowerPivotVoxels,
          `engkanto: upper & lower cape segments should be extracted for coupled 2-segment spring rigging`
        );
        assert.equal(countConnectedGridComponents(segmented.chestClothUpper), 1);
        assert.equal(countConnectedGridComponents(segmented.chestClothLower), 1);
        assert.ok(
          rightBounds.maxY - rightBounds.minY >= 46 && rightBounds.maxZ >= 6 && rightForearmBounds.maxY <= 5,
          `engkanto: crystal spear should remain unified on rightHand (hand y=[${rightBounds.minY}..${rightBounds.maxY}], z=[${rightBounds.minZ}..${rightBounds.maxZ}], forearm y=[${rightForearmBounds.minY}..${rightForearmBounds.maxY}])`
        );
      }
      if (id === 'musikero') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        const rightBounds = segmented.rightHand!.getBounds()!;
        assert.ok(leftBounds.maxZ >= 3, `musikero: fretting hand should hold guitar neck (maxZ=${leftBounds.maxZ})`);
        assert.ok(rightBounds.maxX >= 3, `musikero: strumming hand should reach strings across guitar body (maxX=${rightBounds.maxX})`);
      }
      if (id === 'santelmo') {
        const leftBounds = segmented.leftHand!.getBounds()!;
        const rightBounds = segmented.rightHand!.getBounds()!;
        const hasLeftFireball = blueprint.animatedProps?.some(
          (p) => p.attach === 'leftHand' && p.kind === 'fireball'
        );
        const hasRightFireball = blueprint.animatedProps?.some(
          (p) => p.attach === 'rightHand' && p.kind === 'fireball'
        );
        assert.ok(
          leftBounds.maxZ >= 3 && hasLeftFireball,
          `santelmo: left palm ember + animated fireball should stay on leftHand (maxZ=${leftBounds.maxZ}, hasLeftFireball=${hasLeftFireball})`
        );
        assert.ok(
          rightBounds.maxZ >= 3 && hasRightFireball,
          `santelmo: right palm ember + animated fireball should stay on rightHand (maxZ=${rightBounds.maxZ}, hasRightFireball=${hasRightFireball})`
        );
      }
      if (id === 'manananggal') {
        const pelvisBounds = segmented.pelvis.getBounds()!;
        assert.ok(pelvisBounds.minY <= 2, `manananggal: hanging visceral tendrils should stay on pelvis (minY=${pelvisBounds.minY})`);
      }
      if (id === 'aswang') {
        assert.ok(
          segmented.chestClothUpper &&
            segmented.chestClothUpper.size > 0 &&
            segmented.chestClothLower &&
            segmented.chestClothLower.size > 0 &&
            segmented.chestClothUpperPivotVoxels &&
            segmented.chestClothLowerPivotVoxels,
          `aswang: upper & lower crimson cloak should be extracted for coupled 2-segment cloth springs`
        );
        assert.equal(countConnectedGridComponents(segmented.chestClothUpper), 1);
        assert.equal(countConnectedGridComponents(segmented.chestClothLower), 1);
      }
      if (id === 'berberoka') {
        const pelvisBounds = segmented.pelvis.getBounds()!;
        assert.ok(
          pelvisBounds.minX <= -19,
          `berberoka: hip bamboo canteen should remain unified on pelvis (minX=${pelvisBounds.minX})`
        );
      }
    }
  });

  it('produces biomechanically valid waist, elbow, knee/stifle, wing, tail, and emissive articulation across all states for all 40 articulated units', () => {
    for (const id of ARTICULATED_IDS) {
      const cfg = ARTICULATED_ANIM_CONFIGS[id];
      const isHover =
        id === 'diwata' || id === 'santelmo' || id === 'tigmamanukan' || id === 'manananggal';
      const hasWings = id === 'diwata' || id === 'tigmamanukan' || id === 'manananggal';
      const hasArms = id !== 'tigmamanukan';
      const heightWorldUnits =
        id === 'sarangay' || id === 'kapre' || id === 'tamawo' || id === 'berberoka'
          ? 5.6
          : id === 'batibat'
            ? 6.2
            : id === 'tigmamanukan'
              ? 2.27
              : 3.55;

      const idlePose = evaluateArticulatedPose({
        id,
        state: 'idle',
        stateTime: 0.5,
        elapsed: 0.5,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
        heightWorldUnits,
      });
      assert.equal(idlePose.forceEyesClosed, false);
      if (isHover) {
        assert.equal(idlePose.leftLegRot.x, 0);
        assert.equal(idlePose.leftKneeRot.x, 0);
      } else {
        assert.ok(idlePose.leftKneeRot.x > 0 && idlePose.rightKneeRot.x > 0, `${id}: idle knees should be softly unlocked`);
      }
      if (hasWings) {
        assert.ok(Math.abs(idlePose.leftWingRot.z) > 0.04, `${id}: idle wings should flap or beat softly`);
      }
      if (hasArms) {
        assert.ok(idlePose.leftElbowRot.x < 0 && idlePose.rightElbowRot.x < 0, `${id}: idle elbows should flex naturally forward`);
      }

      // Walk stride peak checks
      const walkA = evaluateArticulatedPose({
        id,
        state: 'walk',
        stateTime: 0.3,
        elapsed: 0.3,
        walkPhase: Math.PI * 0.5,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      const walkB = evaluateArticulatedPose({
        id,
        state: 'walk',
        stateTime: 0.6,
        elapsed: 0.6,
        walkPhase: Math.PI * 1.5,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      const walkPass = evaluateArticulatedPose({
        id,
        state: 'walk',
        stateTime: 0.45,
        elapsed: 0.45,
        walkPhase: Math.PI * 0.9,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });

      if (isHover) {
        assert.equal(walkA.leftLegRot.x, 0);
        assert.equal(walkA.leftKneeRot.x, 0);
      } else {
        assert.ok(
          Math.abs(walkA.leftLegRot.x - walkB.leftLegRot.x) > 0.35,
          `${id}: walk should swing legs oppositely`
        );
        const minPassKnee =
          id === 'tindera' || id === 'pari' || id === 'mangkukulam' ? 0.18 : 0.25;
        assert.ok(
          walkPass.leftKneeRot.x >= minPassKnee && walkPass.rightKneeRot.x >= 0.05,
          `${id}: passing walk knee flexion (${walkPass.leftKneeRot.x.toFixed(3)}) must be >= ${minPassKnee} without backward hyperextension`
        );
      }

      if (hasWings) {
        const wingUp = evaluateArticulatedPose({
          id,
          state: 'walk',
          stateTime: 0.15,
          elapsed: 0.15,
          walkPhase: Math.PI * 0.25,
          baseLeftArmRot: [-0.2, 0, 0.15],
          baseRightArmRot: [-0.6, 0, -0.15],
          bounceAmp: 0.1,
        });
        const wingDown = evaluateArticulatedPose({
          id,
          state: 'walk',
          stateTime: 0.35,
          elapsed: 0.35,
          walkPhase: Math.PI * 0.75,
          baseLeftArmRot: [-0.2, 0, 0.15],
          baseRightArmRot: [-0.6, 0, -0.15],
          bounceAmp: 0.1,
        });
        assert.ok(
          Math.abs(wingUp.leftWingRot.z - wingDown.leftWingRot.z) > 0.4,
          `${id}: walk should actively flap wings`
        );
      }

      assert.ok(
        Math.abs(walkA.waistRot.y - walkB.waistRot.y) > 0.04,
        `${id}: walk should counter-rotate chest at waist`
      );
      if (id !== 'musikero') {
        assert.ok(
          (walkA.bodyRot.y + walkA.hipRot.y) * walkA.waistRot.y < 0,
          `${id}: walk waist twist must counter-rotate against pelvis twist`
        );
      }
      if (hasArms) {
        assert.ok(
          walkA.leftElbowRot.x <= -0.15 && walkA.rightElbowRot.x <= -0.15,
          `${id}: walk elbows must stay within forward flexion range`
        );
      }

      if (id === 'tindera' || id === 'pari' || id === 'mangkukulam') {
        assert.ok(
          Math.abs(walkA.leftLegRot.x) <= 0.25,
          `${id} stride (${walkA.leftLegRot.x}) must respect skirt/cassock/robe limit`
        );
      }
      if (id === 'tindera') {
        assert.ok(
          Math.abs(
            walkA.headRot.x +
              walkA.neckRot.x +
              walkA.hipRot.x +
              walkA.bodyRot.x +
              walkA.waistRot.x
          ) < 0.02,
          'tindera must counter-stabilize head+neck against pelvis+waist pitch to balance Bilao tray'
        );
      }

      if (id === 'tikbalang' || id === 'siyokoy' || id === 'sigbin' || id === 'aswang' || id === 'tigmamanukan') {
        assert.ok(
          Math.abs(walkA.tailRot.y - walkB.tailRot.y) > 0.25 || Math.abs(walkA.tailRot.x - walkB.tailRot.x) > 0.2,
          `${id}: walk should actively animate tail`
        );
      }

      // Attack windup vs strike
      const windup = evaluateArticulatedPose({
        id,
        state: 'attack',
        stateTime: cfg.attackDuration * 0.26,
        elapsed: 0.25,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      const strike = evaluateArticulatedPose({
        id,
        state: 'attack',
        stateTime: cfg.attackDuration * 0.48,
        elapsed: 0.45,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      const attackDelta = hasArms
        ? Math.abs(strike.rightArmRot.x - windup.rightArmRot.x) +
          Math.abs(strike.rightElbowRot.x - windup.rightElbowRot.x) +
          Math.abs(strike.leftArmRot.x - windup.leftArmRot.x) +
          Math.abs(strike.leftElbowRot.x - windup.leftElbowRot.x) +
          Math.abs(strike.waistRot.y - windup.waistRot.y) +
          Math.abs(strike.waistRot.x - windup.waistRot.x)
        : Math.abs(strike.leftWingRot.z - windup.leftWingRot.z) +
          Math.abs(strike.waistRot.x - windup.waistRot.x) +
          Math.abs(strike.bodyRot.x - windup.bodyRot.x) +
          Math.abs(strike.tailRot.x - windup.tailRot.x);
      assert.ok(
        attackDelta > 0.8,
        `${id}: attack windup->strike must drive articulated joints strongly (got ${attackDelta})`
      );
      if (hasWings) {
        assert.ok(
          Math.abs(strike.leftWingRot.z - windup.leftWingRot.z) > 0.4,
          `${id}: attack should visibly drive wings`
        );
      }
      if (!isHover) {
        assert.ok(
          windup.leftKneeRot.x >= 0.05 && strike.leftKneeRot.x >= 0.05,
          `${id}: attack knees must flex forward naturally without negative hyperextension`
        );
      }

      if (
        id === 'duwende' ||
        id === 'nuno_sa_punso' ||
        id === 'sarangay' ||
        id === 'tanod' ||
        id === 'tikbalang' ||
        id === 'kapre' ||
        id === 'bungisngis' ||
        id === 'siyokoy' ||
        id === 'albularyo' ||
        id === 'mangkukulam' ||
        id === 'mambabarang' ||
        id === 'diwata' ||
        id === 'engkanto' ||
        id === 'tamawo' ||
        id === 'musikero' ||
        id === 'tiyanak' ||
        id === 'sigbin' ||
        id === 'santelmo' ||
        id === 'tigmamanukan' ||
        id === 'manananggal' ||
        id === 'aswang' ||
        id === 'berberoka' ||
        id === 'batibat'
      ) {
        assert.ok(
          strike.emissiveScale > 1.2,
          `${id}: attack should boost glowing aura/lantern/ember/orb/eye emissive scale`
        );
      }

      if (id === 'tikbalang' || id === 'siyokoy' || id === 'sigbin') {
        assert.ok(
          Math.abs(strike.tailRot.y - windup.tailRot.y) > 0.45,
          `${id}: attack should whip tail dynamically between windup and strike`
        );
      }

      // Defeat stagger & settled topple
      const stagger = evaluateArticulatedPose({
        id,
        state: 'defeat',
        stateTime: cfg.defeatDuration * 0.15,
        elapsed: 0.15,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      const settled = evaluateArticulatedPose({
        id,
        state: 'defeat',
        stateTime: cfg.defeatDuration,
        elapsed: cfg.defeatDuration,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
      assert.equal(stagger.forceEyesClosed, true, `${id}: eyes close on defeat stagger`);
      assert.equal(settled.forceEyesClosed, true, `${id}: eyes stay closed when defeated`);
      if (isHover) {
        assert.ok(settled.bodyPos.y < -0.35, `${id}: hover defeat must settle downward toward plinth`);
        if (hasWings) {
          assert.ok(
            Math.hypot(settled.leftWingRot.y, settled.leftWingRot.z) > 0.5,
            `${id}: wings fold or sprawl cleanly on defeat`
          );
        }
      } else {
        assert.ok(stagger.leftKneeRot.x > 0.25, `${id}: knees buckle on defeat stagger`);
      }
      assert.ok(
        Math.hypot(settled.bodyRot.x, settled.bodyRot.z) > 1.1,
        `${id}: settled defeat tilt (${settled.bodyRot.x}, ${settled.bodyRot.z}) must topple horizontally`
      );
      assert.ok(settled.shadowScale > 1.3, `${id}: defeat shadow widens beneath fallen torso`);
      assert.ok(settled.emissiveScale < 0.3, `${id}: emissives dim on defeat`);
    }
  });

  it('keeps all 40 articulated Maker, Frontier, Weaver, and Fable 3D models above ground with zero cross-mesh coplanar Z-fighting across idle, walk, attack, and defeat', () => {
    for (const id of ARTICULATED_IDS) {
      const visual = createUnitModel(id, {
        position: { x: 0, y: 0, z: 0 },
        heading: 0,
        castShadow: false,
      });

      try {
        const idleBox = getVisibleBounds(visual.group, visual.hitMesh);
        const idleHeight = idleBox.max.y - idleBox.min.y;
        assert.ok(idleBox.min.y >= -0.002, `${id}: idle minY=${idleBox.min.y}`);
        assert.equal(
          countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
          0,
          `${id}: coplanar Z-fighting detected at idle`
        );

        // Walk cycle
        visual.setAnimationState('walk', true);
        assert.equal(visual.getAnimationState(), 'walk');
        for (let step = 0; step < 16; step++) {
          visual.update(0.06, step * 0.06);
          const box = getVisibleBounds(visual.group, visual.hitMesh);
          assert.ok(box.min.y >= -0.002, `${id}: walk step ${step} minY=${box.min.y}`);
          if (step === 6) {
            assert.equal(
              countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
              0,
              `${id}: coplanar Z-fighting detected during walk`
            );
          }
        }

        // Attack cycle
        visual.setAnimationState('attack', true);
        assert.equal(visual.getAnimationState(), 'attack');
        let maxForwardZ = -Infinity;
        let minForwardZ = Infinity;
        for (let step = 0; step < 18; step++) {
          visual.update(0.06, 1.0 + step * 0.06);
          const box = getVisibleBounds(visual.group, visual.hitMesh);
          assert.ok(box.min.y >= -0.002, `${id}: attack step ${step} minY=${box.min.y}`);
          maxForwardZ = Math.max(maxForwardZ, box.max.z);
          minForwardZ = Math.min(minForwardZ, box.max.z);
          if (step === 7) {
            assert.equal(
              countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
              0,
              `${id}: coplanar Z-fighting detected during attack`
            );
          }
        }
        assert.ok(
          maxForwardZ - minForwardZ > 0.15,
          `${id}: attack should produce visible forward motion in 3D bounds`
        );

        // Defeat collapse & settled rest
        visual.setAnimationState('defeat', true);
        assert.equal(visual.getAnimationState(), 'defeat');
        for (let step = 0; step < 24; step++) {
          visual.update(0.06, 3.0 + step * 0.06);
          const box = getVisibleBounds(visual.group, visual.hitMesh);
          assert.ok(
            box.min.y >= -0.002,
            `${id}: defeat step ${step} minY=${box.min.y} sinks below plinth`
          );
          if (step === 18) {
            assert.equal(
              countCrossMeshCoplanarOverlaps(visual.group, visual.hitMesh),
              0,
              `${id}: coplanar Z-fighting detected during defeat`
            );
          }
        }

        const fallenBox = getVisibleBounds(visual.group, visual.hitMesh);
        const fallenHeight = fallenBox.max.y - fallenBox.min.y;
        const idleFootprint = Math.max(
          idleBox.max.x - idleBox.min.x,
          idleBox.max.z - idleBox.min.z
        );
        const fallenFootprint = Math.max(
          fallenBox.max.x - fallenBox.min.x,
          fallenBox.max.z - fallenBox.min.z
        );
        assert.ok(
          fallenHeight < idleHeight * 0.8,
          `${id}: fallen height (${fallenHeight.toFixed(2)}) should be noticeably lower than standing (${idleHeight.toFixed(2)})`
        );
        assert.ok(
          fallenFootprint > idleFootprint * 1.15,
          `${id}: fallen footprint (${fallenFootprint.toFixed(2)}) should exceed standing (${idleFootprint.toFixed(2)})`
        );

        // Returning to idle restores standing posture cleanly
        visual.update(0.016, 5.0, false);
        assert.equal(visual.getAnimationState(), 'idle');
        const recoveredBox = getVisibleBounds(visual.group, visual.hitMesh);
        const recoveredHeight = recoveredBox.max.y - recoveredBox.min.y;
        assert.ok(recoveredBox.min.y >= -0.002, `${id}: recovered idle minY=${recoveredBox.min.y}`);
        assert.ok(
          Math.abs(recoveredHeight - idleHeight) < 0.25,
          `${id}: recovered height (${recoveredHeight.toFixed(2)}) should match idle (${idleHeight.toFixed(2)})`
        );
      } finally {
        visual.dispose();
      }
    }
  });

  it('enforces real-life Maker craft/tool biomechanics across Tindera, Maglalako, Mangingisda, Karpintero, Panday, and Nuno', () => {
    // 1. Tindera keeps Bilao head-tray level and right produce basket upright during attack, attacking with free left palm
    const tinderaWindup = evaluateArticulatedPose({
      id: 'tindera',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.tindera.attackDuration * 0.26,
      elapsed: 0.25,
      walkPhase: 0,
      baseLeftArmRot: [-0.24, 0, 0.2],
      baseRightArmRot: [-0.08, 0, -0.22],
      bounceAmp: 0.09,
    });
    const tinderaStrike = evaluateArticulatedPose({
      id: 'tindera',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.tindera.attackDuration * 0.48,
      elapsed: 0.45,
      walkPhase: 0,
      baseLeftArmRot: [-0.24, 0, 0.2],
      baseRightArmRot: [-0.08, 0, -0.22],
      bounceAmp: 0.09,
    });
    assert.ok(
      Math.abs(tinderaStrike.rightArmRot.x) < 0.35,
      `tindera right produce basket arm must remain nearly upright during attack (got ${tinderaStrike.rightArmRot.x})`
    );
    assert.ok(
      Math.abs(tinderaStrike.leftArmRot.x - tinderaWindup.leftArmRot.x) > 0.7,
      `tindera free left arm must execute market ward sweep`
    );
    assert.ok(
      Math.abs(
        tinderaStrike.headRot.x +
          tinderaStrike.neckRot.x +
          tinderaStrike.hipRot.x +
          tinderaStrike.bodyRot.x +
          tinderaStrike.waistRot.x
      ) < 0.04,
      `tindera head pitch must counter torso to keep Bilao tray balanced in attack`
    );

    // 2. Maglalako keeps left hand bracing up toward bamboo Pingga yoke while ringing brass bell with right hand
    const maglalakoWalk = evaluateArticulatedPose({
      id: 'maglalako',
      state: 'walk',
      stateTime: 0.3,
      elapsed: 0.3,
      walkPhase: Math.PI * 0.5,
      baseLeftArmRot: [-0.22, 0, 0.2],
      baseRightArmRot: [-0.45, 0, -0.08],
      bounceAmp: 0.1,
    });
    assert.ok(
      maglalakoWalk.leftArmRot.x < -0.65 && maglalakoWalk.leftElbowRot.x < -0.55,
      `maglalako left arm must brace bamboo Pingga pole while walking`
    );

    // 3. Mangingisda whips bamboo rod forward cleanly from high overhead windup without slamming fragile rod into dirt
    const fishWindup = evaluateArticulatedPose({
      id: 'mangingisda',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.mangingisda.attackDuration * 0.28,
      elapsed: 0.28,
      walkPhase: 0,
      baseLeftArmRot: [-0.08, 0, 0.2],
      baseRightArmRot: [-0.58, 0.08, -0.14],
      bounceAmp: 0.09,
    });
    const fishYank = evaluateArticulatedPose({
      id: 'mangingisda',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.mangingisda.attackDuration * 0.74,
      elapsed: 0.74,
      walkPhase: 0,
      baseLeftArmRot: [-0.08, 0, 0.2],
      baseRightArmRot: [-0.58, 0.08, -0.14],
      bounceAmp: 0.09,
    });
    assert.ok(fishWindup.rightArmRot.x < -1.7, `mangingisda loads rod overhead before whip-cast`);
    assert.ok(fishYank.rightElbowRot.x < -0.5, `mangingisda sets hook with upward yank follow-through`);

    // 4. Karpintero performs alternating push-pull Lagari rip-saw strokes with elbow while bracing 2x4 plank
    const karpSamples: number[] = [];
    for (const frac of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const p = evaluateArticulatedPose({
        id: 'karpintero',
        state: 'attack',
        stateTime: MAKER_ANIM_CONFIGS.karpintero.attackDuration * frac,
        elapsed: frac,
        walkPhase: 0,
        baseLeftArmRot: [-0.4, 0, 0.14],
        baseRightArmRot: [-0.55, 0, -0.14],
        bounceAmp: 0.1,
      });
      karpSamples.push(p.rightElbowRot.x);
    }
    const maxElbow = Math.max(...karpSamples);
    const minElbow = Math.min(...karpSamples);
    assert.ok(
      maxElbow - minElbow > 0.5,
      `karpintero right elbow must pump in push-pull Lagari saw strokes (span=${(maxElbow - minElbow).toFixed(2)})`
    );

    // 5. Panday blacksmith drives heavy vertical downward anvil hammer drop from overhead windup
    const pandayWindup = evaluateArticulatedPose({
      id: 'panday',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.panday.attackDuration * 0.28,
      elapsed: 0.28,
      walkPhase: 0,
      baseLeftArmRot: [-0.16, 0, 0.14],
      baseRightArmRot: [-0.75, 0, -0.14],
      bounceAmp: 0.1,
    });
    const pandayStrike = evaluateArticulatedPose({
      id: 'panday',
      state: 'attack',
      stateTime: MAKER_ANIM_CONFIGS.panday.attackDuration * 0.48,
      elapsed: 0.48,
      walkPhase: 0,
      baseLeftArmRot: [-0.16, 0, 0.14],
      baseRightArmRot: [-0.75, 0, -0.14],
      bounceAmp: 0.1,
    });
    assert.ok(pandayWindup.rightArmRot.x < -2.1, `panday cocks hammer high past shoulder`);
    assert.ok(
      pandayStrike.rightArmRot.x - pandayWindup.rightArmRot.x > 1.6,
      `panday drives powerful downward hammer swing`
    );
  });

  it('defines unique weapon-matched attack patterns for all 40 articulated units', () => {
    assert.equal(Object.keys(UNIT_ATTACK_PATTERNS).length, 40);

    const seenPatternNames = new Set<string>();

    for (const id of ARTICULATED_IDS) {
      const desc = getUnitAttackPattern(id);
      assert.equal(desc.id, id);
      assert.ok(desc.weapon.trim().length > 0, `${id}: expected non-empty weapon`);
      assert.ok(desc.patternName.trim().length > 0, `${id}: expected non-empty patternName`);
      assert.ok(desc.description.trim().length > 0, `${id}: expected non-empty description`);
      assert.ok(desc.beatCount >= 1, `${id}: expected beatCount >= 1`);
      assert.equal(desc.beatPeaks.length, desc.beatCount, `${id}: beatPeaks length must match beatCount`);
      for (const peak of desc.beatPeaks) {
        assert.ok(peak > 0 && peak < 1, `${id}: beat peak ${peak} must be in (0, 1)`);
        const env = evaluatePatternEnvelope(peak, desc.beatPeaks);
        assert.ok(env.strength > 0.85, `${id}: expected strong VFX envelope at peak ${peak}`);
      }
      assert.equal(
        seenPatternNames.has(desc.patternName),
        false,
        `Duplicate patternName "${desc.patternName}" found on ${id}`
      );
      seenPatternNames.add(desc.patternName);
    }
  });

  it('drives distinct multi-beat weapon choreographies across Frontier, Weaver, and Fable arsenals', () => {
    const evalAt = (id: ArticulatedUnitId, frac: number) => {
      const cfg = ARTICULATED_ANIM_CONFIGS[id];
      return evaluateArticulatedPose({
        id,
        state: 'attack',
        stateTime: cfg.attackDuration * frac,
        elapsed: cfg.attackDuration * frac,
        walkPhase: 0,
        baseLeftArmRot: [-0.2, 0, 0.15],
        baseRightArmRot: [-0.6, 0, -0.15],
        bounceAmp: 0.1,
      });
    };

    // Arnisador: Sinawali twin-stick criss-cross rotates waist alternately positive and negative
    const arnisSamples = [0.22, 0.34, 0.5, 0.66, 0.82].map((f) => evalAt('arnisador', f));
    const arnisMinYaw = Math.min(...arnisSamples.map((p) => p.waistRot.y));
    const arnisMaxYaw = Math.max(...arnisSamples.map((p) => p.waistRot.y));
    assert.ok(
      arnisMinYaw < -0.15 && arnisMaxYaw > 0.15,
      `arnisador sinawali should weave torso left and right (yaw [${arnisMinYaw.toFixed(2)}, ${arnisMaxYaw.toFixed(2)}])`
    );

    // Sundalo: Braced carbine burst kicks right arm upward cleanly on burst recoil
    const sundaloAim = evalAt('sundalo', 0.24);
    const sundaloKick1 = evalAt('sundalo', 0.38);
    assert.ok(
      Math.abs(sundaloKick1.rightArmRot.x - sundaloAim.rightArmRot.x) > 0.12 &&
        (sundaloKick1.attackVfxStrength ?? 0) > 0.5,
      `sundalo carbine burst should produce recoil kick and muzzle VFX`
    );

    // Musikero: Acoustic guitar strumming drives rapid right-elbow cadence while keeping left fretting hand raised
    const musikSamples = [0.28, 0.4, 0.52, 0.64, 0.76].map((f) => evalAt('musikero', f));
    const musikSpan =
      Math.max(...musikSamples.map((p) => p.rightElbowRot.x)) -
      Math.min(...musikSamples.map((p) => p.rightElbowRot.x));
    assert.ok(
      musikSpan > 0.25 && musikSamples.some((p) => (p.attackVfxStrength ?? 0) > 0.5),
      `musikero strumming should oscillate right elbow across chord beats (span=${musikSpan.toFixed(2)})`
    );

    // Engkanto: Crystal spear flourish + storm call invokes both right spear hand and left casting hand
    const engkantoFlourish = evalAt('engkanto', 0.36);
    const engkantoCast = evalAt('engkanto', 0.66);
    assert.ok(
      Math.abs(engkantoCast.leftArmRot.x - engkantoFlourish.leftArmRot.x) > 0.35 &&
        Math.abs(engkantoFlourish.rightArmRot.x - engkantoCast.rightArmRot.x) > 0.2,
      'engkanto should sequence spear flourish with left-hand lightning storm cast'
    );
  });

  it('keeps ranged equipment aimed down-lane, upright props level, elbows flexed, and two-hand holds anchored across idle, walk, and attack', () => {
    const setupRig = (id: ArticulatedUnitId) => {
      const entry = ALL_UNIT_ENTRIES.find((e) => e.definition.id === id);
      assert.ok(entry, `Missing entry for ${id}`);
      const bp = entry.blueprint;
      const seg = buildSegmentedArticulatedGrids(id, bp);
      assert.ok(seg, `Missing segmented grids for ${id}`);
      const V = bp.voxelScale;

      const body = new THREE.Group();
      body.rotation.order = 'YXZ';
      const hip = new THREE.Group();
      hip.rotation.order = 'YXZ';
      hip.position.set(0, seg.hipY * V, 0);
      body.add(hip);
      const [wx, wy, wz] = seg.waistPivotVoxels;
      const waist = new THREE.Group();
      waist.rotation.order = 'YXZ';
      waist.position.set(wx * V, (wy - seg.hipY) * V, wz * V);
      hip.add(waist);

      const clavicleX = Math.min(bp.shoulderX * 0.4, 3.2);
      const lSh = new THREE.Group();
      lSh.rotation.order = 'YXZ';
      lSh.position.set((clavicleX - wx) * V, (bp.shoulderY - wy) * V, -wz * V);
      waist.add(lSh);
      const lArm = new THREE.Group();
      lArm.rotation.order = 'YXZ';
      lArm.position.set((bp.shoulderX - clavicleX) * V, 0, 0);
      lSh.add(lArm);
      const lElb = new THREE.Group();
      lElb.rotation.order = 'YXZ';
      if (seg.leftElbowPivotVoxels) {
        lElb.position.set(
          seg.leftElbowPivotVoxels[0] * V,
          seg.leftElbowPivotVoxels[1] * V,
          seg.leftElbowPivotVoxels[2] * V
        );
      }
      lArm.add(lElb);
      const lHand = new THREE.Group();
      lHand.rotation.order = 'YXZ';
      if (seg.leftWristPivotVoxels) {
        lHand.position.set(
          seg.leftWristPivotVoxels[0] * V,
          seg.leftWristPivotVoxels[1] * V,
          seg.leftWristPivotVoxels[2] * V
        );
      }
      lElb.add(lHand);

      const rSh = new THREE.Group();
      rSh.rotation.order = 'YXZ';
      rSh.position.set((-clavicleX - wx) * V, (bp.shoulderY - wy) * V, -wz * V);
      waist.add(rSh);
      const rArm = new THREE.Group();
      rArm.rotation.order = 'YXZ';
      rArm.position.set((-bp.shoulderX + clavicleX) * V, 0, 0);
      rSh.add(rArm);
      const rElb = new THREE.Group();
      rElb.rotation.order = 'YXZ';
      if (seg.rightElbowPivotVoxels) {
        rElb.position.set(
          seg.rightElbowPivotVoxels[0] * V,
          seg.rightElbowPivotVoxels[1] * V,
          seg.rightElbowPivotVoxels[2] * V
        );
      }
      rArm.add(rElb);
      const rHand = new THREE.Group();
      rHand.rotation.order = 'YXZ';
      if (seg.rightWristPivotVoxels) {
        rHand.position.set(
          seg.rightWristPivotVoxels[0] * V,
          seg.rightWristPivotVoxels[1] * V,
          seg.rightWristPivotVoxels[2] * V
        );
      }
      rElb.add(rHand);

      const dur = ARTICULATED_ANIM_CONFIGS[id].attackDuration;
      const evalPose = (state: 'idle' | 'walk' | 'attack', t: number, wp = 0) => {
        const pose = evaluateArticulatedPose({
          id,
          state,
          stateTime: t,
          elapsed: t,
          walkPhase: wp,
          baseLeftArmRot: bp.leftArmBaseRot ?? [0, 0, 0],
          baseRightArmRot: bp.rightArmBaseRot ?? [0, 0, 0],
          baseBodyTiltX: bp.bodyTiltX ?? 0,
          bounceAmp: 0.1,
          heightWorldUnits: entry.definition.targetHeight,
          loopAttack: true,
        });
        body.rotation.set(pose.bodyRot.x, pose.bodyRot.y, pose.bodyRot.z);
        hip.rotation.set(pose.hipRot.x, pose.hipRot.y, pose.hipRot.z);
        waist.rotation.set(pose.waistRot.x, pose.waistRot.y, pose.waistRot.z);
        lSh.rotation.set(pose.leftShoulderRot.x, pose.leftShoulderRot.y, pose.leftShoulderRot.z);
        lArm.rotation.set(pose.leftArmRot.x, pose.leftArmRot.y, pose.leftArmRot.z);
        lElb.rotation.set(pose.leftElbowRot.x, pose.leftElbowRot.y, pose.leftElbowRot.z);
        lHand.rotation.set(pose.leftHandRot.x, pose.leftHandRot.y, pose.leftHandRot.z);
        rSh.rotation.set(pose.rightShoulderRot.x, pose.rightShoulderRot.y, pose.rightShoulderRot.z);
        rArm.rotation.set(pose.rightArmRot.x, pose.rightArmRot.y, pose.rightArmRot.z);
        rElb.rotation.set(pose.rightElbowRot.x, pose.rightElbowRot.y, pose.rightElbowRot.z);
        rHand.rotation.set(pose.rightHandRot.x, pose.rightHandRot.y, pose.rightHandRot.z);
        body.updateMatrixWorld(true);
        return pose;
      };

      const dir = (grp: THREE.Object3D, x: number, y: number, z: number) =>
        new THREE.Vector3(x, y, z).normalize().transformDirection(grp.matrixWorld);
      const pt = (grp: THREE.Object3D, x: number, y: number, z: number) =>
        new THREE.Vector3(x * V, y * V, z * V).applyMatrix4(grp.matrixWorld);

      return { V, wy, dur, waist, lHand, rHand, evalPose, dir, pt };
    };

    // 1. Firearms, hose nozzle, flashlight & batuta aim down-lane (+Z) across idle, walk, and strike beats
    for (const spec of [
      { id: 'pulis' as const, hand: 'rHand' as const, axis: [0, -8.5, 10.5] as const, fracs: [0.42, 0.7] },
      { id: 'sundalo' as const, hand: 'rHand' as const, axis: [0, -1, 0] as const, fracs: [0.42, 0.58, 0.74] },
      { id: 'bumbero' as const, hand: 'rHand' as const, axis: [0, -7.8, 9.5] as const, fracs: [0.42, 0.72] },
      { id: 'tanod' as const, hand: 'lHand' as const, axis: [0, 0, 1] as const, fracs: [0.32, 0.54, 0.76] },
      { id: 'tanod' as const, hand: 'rHand' as const, axis: [0, 0, 1] as const, fracs: [0.32, 0.54, 0.76] },
      { id: 'tsuper' as const, hand: 'rHand' as const, axis: [0, 0, 1] as const, fracs: [0.42, 0.72] },
    ]) {
      const rig = setupRig(spec.id);
      const samples: Array<[string, 'idle' | 'walk' | 'attack', number]> = [
        ['idle', 'idle', 0.2],
        ['walk', 'walk', 0],
        ...spec.fracs.map((f): [string, 'attack', number] => [`attack@${f}`, 'attack', rig.dur * f]),
      ];
      for (const [label, st, t] of samples) {
        const pose = rig.evalPose(st, t);
        const d = rig.dir(rig[spec.hand], spec.axis[0], spec.axis[1], spec.axis[2]);
        assert.ok(
          d.z >= 0.78,
          `${spec.id} ${spec.hand} ${label} must aim down-lane (+Z >= 0.78, got z=${d.z.toFixed(2)})`
        );
        assert.ok(
          pose.leftElbowRot.x <= -0.1 && pose.rightElbowRot.x <= -0.1,
          `${spec.id} ${label} elbows must stay flexed (L=${pose.leftElbowRot.x.toFixed(2)}, R=${pose.rightElbowRot.x.toFixed(2)})`
        );
      }
    }

    // 2. Upright handheld vessels & orbs (Albularyo jar, Pari scripture, Mangkukulam doll, Diwata lotus, Mambabarang canister)
    for (const id of ['albularyo', 'pari', 'mangkukulam', 'diwata'] as const) {
      const rig = setupRig(id);
      const hand = id === 'diwata' ? rig.rHand : rig.lHand;
      for (const [label, st, t] of [
        ['idle', 'idle', 0.2],
        ['walk', 'walk', 0],
        ['attackA', 'attack', rig.dur * 0.44],
        ['attackB', 'attack', rig.dur * 0.74],
      ] as const) {
        rig.evalPose(st, t);
        const up = rig.dir(hand, 0, 1, 0);
        assert.ok(
          up.y >= 0.85,
          `${id} ${label} held prop must stay upright (up.y=${up.y.toFixed(2)})`
        );
      }
    }
    const mamba = setupRig('mambabarang');
    mamba.evalPose('idle', 0.2);
    assert.ok(mamba.dir(mamba.rHand, 0, 1, 0).y >= 0.9, 'mambabarang idle canister upright');
    mamba.evalPose('walk', 0, 0);
    assert.ok(mamba.dir(mamba.rHand, 0, 1, 0).y >= 0.9, 'mambabarang walk canister upright');
    mamba.evalPose('attack', mamba.dur * 0.74);
    const mambaPour = mamba.dir(mamba.rHand, 0, 1, 0);
    assert.ok(
      mambaPour.z >= 0.4 && mambaPour.y >= 0.6,
      `mambabarang unleash pours forward-up (got ${mambaPour.toArray().map((n) => n.toFixed(2))})`
    );

    // 3. Mangingisda bamboo rod stays aimed forward on hook-set & Engkanto halberd spear stays flexed and aimed forward
    const fish = setupRig('mangingisda');
    for (const [label, st, t] of [
      ['idle', 'idle', 0.2],
      ['walk', 'walk', 0],
      ['cast', 'attack', fish.dur * 0.46],
      ['hookSet', 'attack', fish.dur * 0.76],
    ] as const) {
      fish.evalPose(st, t);
      const rod = fish.dir(fish.rHand, 0, 0, 1);
      assert.ok(rod.z >= 0.55, `mangingisda ${label} rod must point forward (z=${rod.z.toFixed(2)})`);
    }

    const eng = setupRig('engkanto');
    const engPose = eng.evalPose('attack', eng.dur * 0.36);
    const engSpear = eng.dir(eng.rHand, 0, 1, 0);
    assert.ok(engSpear.z >= 0.65, `engkanto lance must level forward (z=${engSpear.z.toFixed(2)})`);
    assert.ok(engPose.rightElbowRot.x <= -0.1, `engkanto right elbow must stay flexed (got ${engPose.rightElbowRot.x})`);

    // 4. Two-handed holds: Maglalako left palm anchored on Pingga yoke, Mangkukulam needle pin reaches doll across all 3 beats
    const mag = setupRig('maglalako');
    for (const [label, st, t] of [
      ['idle', 'idle', 0.2],
      ['walk', 'walk', 0],
      ['toll', 'attack', mag.dur * 0.52],
    ] as const) {
      mag.evalPose(st, t);
      const palm = mag.pt(mag.lHand, 0, -2, 0);
      const pole = mag.pt(mag.waist, 12.1, 68.5 - mag.wy, 11);
      const dist = palm.distanceTo(pole);
      assert.ok(dist <= 0.3, `maglalako ${label} left palm must anchor Pingga yoke (dist=${dist.toFixed(2)})`);
    }

    const kukulam = setupRig('mangkukulam');
    for (const frac of [0.3, 0.48, 0.7]) {
      kukulam.evalPose('attack', kukulam.dur * frac);
      const doll = kukulam.pt(kukulam.lHand, 0.5, 3, 2);
      const pinTip = kukulam.pt(kukulam.rHand, 0, 0, 3);
      const dist = pinTip.distanceTo(doll);
      assert.ok(dist <= 0.55, `mangkukulam jab@${frac} pin must strike near doll (dist=${dist.toFixed(2)})`);
    }
  });

  it('reuses outPose bit-identically and supports LOD throttling, shadow toggles, and pool resets cleanly', () => {
    const outPose = createEmptyUnitPose();
    for (const id of ['magsasaka', 'arnisador', 'diwata', 'aswang'] as const) {
      for (const state of ['idle', 'walk', 'attack', 'defeat'] as const) {
        const params = {
          id,
          state,
          stateTime: 0.42,
          elapsed: 1.75,
          walkPhase: 2.3,
          baseLeftArmRot: [0.1, 0, 0] as [number, number, number],
          baseRightArmRot: [-0.2, 0, 0] as [number, number, number],
          baseBodyTiltX: 0.04,
          bounceAmp: 0.08,
          heightWorldUnits: 4.5,
          loopAttack: true,
        };
        const fresh = evaluateArticulatedPose(params);
        const reused = evaluateArticulatedPose(params, outPose);
        assert.equal(reused, outPose);
        assert.deepEqual(reused, fresh);
      }
    }

    for (const id of ['magsasaka', 'diwata', 'aswang'] as const) {
      const visual = createUnitModel(id, {
        position: { x: 0, y: 0, z: 0 },
        heading: 0,
        castShadow: true,
      });
      try {
        visual.setDetailLevel?.('culled');
        visual.setCastShadow?.(false);
        visual.update(0.016, 0.5, 'walk');

        visual.setDetailLevel?.('low');
        for (let i = 0; i < 6; i++) {
          visual.update(0.02, 0.6 + i * 0.02, 'walk');
        }
        const lowBounds = getVisibleBounds(visual.group, visual.hitMesh);
        assert.ok(lowBounds.min.y >= -0.002, `${id} low LOD sank below floor: ${lowBounds.min.y}`);

        visual.setDetailLevel?.('medium');
        visual.setCastShadow?.(true);
        for (let i = 0; i < 6; i++) {
          visual.update(0.02, 0.8 + i * 0.02, 'attack');
        }
        const medBounds = getVisibleBounds(visual.group, visual.hitMesh);
        assert.ok(medBounds.min.y >= -0.002, `${id} medium LOD sank below floor: ${medBounds.min.y}`);

        visual.resetForPool?.({
          position: { x: 10, y: 0, z: -5 },
          heading: Math.PI / 2,
          castShadow: false,
        });
        assert.equal(visual.getAnimationState(), 'idle');
        assert.equal(visual.group.position.x, 10);
        assert.equal(visual.group.position.z, -5);
        visual.update(0.016, 1.0, 'idle');
        const pooledBounds = getVisibleBounds(visual.group, visual.hitMesh);
        assert.ok(pooledBounds.min.y >= -0.002, `${id} pooled reset sank below floor: ${pooledBounds.min.y}`);
      } finally {
        visual.dispose();
      }
    }
  });
});




