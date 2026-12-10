import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ALL_MYTHIC_HERO_IDS,
  MYTHIC_HERO_DEFINITIONS,
  MYTHIC_HERO_SCALE_MULTIPLIER,
  NORMAL_UNIT_HEIGHT,
  createMythicHero,
  createMythicHeroBakunawa,
  createMythicUnitVisualAdapter,
  getMythicHeroDefinition,
  type MythicHeroId,
} from './mythicHeroes';
import { MYTHIC_VOXEL_SIZE } from './mythics/shared';
import { createVoxelMandirigmaWarrior } from './voxelWarrior';
import { PLAYER_DEPLOYMENT_ZONE, generateVoxelWorld } from './voxelWorld';

test('Bakunawa mythic hero sits on the podium at 4x normal unit scale', () => {
  const world = generateVoxelWorld();
  const warrior = createVoxelMandirigmaWarrior(PLAYER_DEPLOYMENT_ZONE, false);
  const bakunawa = createMythicHeroBakunawa(world.westKeepCenter, false);

  try {
    // Measure actual warrior bounding height at default idle pose
    warrior.group.updateMatrixWorld(true);
    const warriorBox = new THREE.Box3();
    warrior.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && obj !== warrior.hitMesh && obj.geometry.type !== 'CircleGeometry') {
        warriorBox.expandByObject(obj);
      }
    });
    const warriorHeight = warriorBox.max.y - warriorBox.min.y;
    assert.ok(Math.abs(warriorHeight - NORMAL_UNIT_HEIGHT) < 0.25);

    assert.ok(MYTHIC_VOXEL_SIZE <= 0.2, `Expected 2x finer voxel grid <= 0.2, got ${MYTHIC_VOXEL_SIZE}`);
    assert.ok(
      bakunawa.voxelCount >= 200,
      `Expected Bakunawa to have >= 200 sculpted voxels, got ${bakunawa.voxelCount}`
    );

    // Bakunawa height should be ~4x normal unit height (~14.28 world units)
    const expectedHeight = warriorHeight * MYTHIC_HERO_SCALE_MULTIPLIER;
    const ratio = bakunawa.heightWorldUnits / warriorHeight;
    assert.ok(
      ratio >= 3.8 && ratio <= 4.2,
      `Expected Bakunawa to be ~4x normal unit height (${expectedHeight.toFixed(2)}), got ${bakunawa.heightWorldUnits.toFixed(2)} (${ratio.toFixed(2)}x)`
    );

    // Positioned cleanly on the West podium center facing East (+X)
    const pos = bakunawa.getPosition(new THREE.Vector3());
    assert.equal(pos.x, world.westKeepCenter.x);
    assert.equal(pos.y, world.westKeepCenter.y);
    assert.equal(pos.z, world.westKeepCenter.z);
    assert.ok(Math.abs(bakunawa.getHeading() - Math.PI / 2) < 1e-6);

    // Fits comfortably inside the 14.8 x 14.8 Narra deck without hitting corner braziers at ±7.5
    bakunawa.group.updateMatrixWorld(true);
    const heroBox = new THREE.Box3();
    bakunawa.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj !== bakunawa.hitMesh && obj.geometry.type !== 'CircleGeometry') {
        heroBox.expandByObject(obj);
      }
    });
    const relMinX = heroBox.min.x - world.westKeepCenter.x;
    const relMaxX = heroBox.max.x - world.westKeepCenter.x;
    const relMinZ = heroBox.min.z - world.westKeepCenter.z;
    const relMaxZ = heroBox.max.z - world.westKeepCenter.z;
    assert.ok(relMinX >= -6.8 && relMaxX <= 6.8, `X span [${relMinX.toFixed(2)}, ${relMaxX.toFixed(2)}] exceeds podium center`);
    assert.ok(relMinZ >= -6.8 && relMaxZ <= 6.8, `Z span [${relMinZ.toFixed(2)}, ${relMaxZ.toFixed(2)}] exceeds podium center`);

    // Animation & eye-toggle lifecycle work cleanly
    bakunawa.update(0.016, 1.5);
    bakunawa.setForceEyesClosed(true);
    bakunawa.update(0.016, 2.0);
    bakunawa.setForceEyesClosed(false);
  } finally {
    warrior.dispose();
    bakunawa.dispose();
  }
});

test('all 10 Philippine mythic hero models build, scale at 4x, fit podium bounds, and animate cleanly', () => {
  const expectedIds: readonly MythicHeroId[] = [
    'bakunawa',
    'lalahon',
    'mayari',
    'sidapa',
    'minokawa',
    'arimaonga',
    'sarimanok',
    'apolaki',
    'lakapati',
    'bacobaco',
  ];

  assert.equal(MYTHIC_HERO_DEFINITIONS.length, 10);
  assert.deepEqual(ALL_MYTHIC_HERO_IDS, expectedIds);

  const world = generateVoxelWorld();
  const warrior = createVoxelMandirigmaWarrior(PLAYER_DEPLOYMENT_ZONE, false);

  try {
    warrior.group.updateMatrixWorld(true);
    const warriorBox = new THREE.Box3();
    warrior.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && obj !== warrior.hitMesh && obj.geometry.type !== 'CircleGeometry') {
        warriorBox.expandByObject(obj);
      }
    });
    const warriorHeight = warriorBox.max.y - warriorBox.min.y;

    for (const id of expectedIds) {
      const def = getMythicHeroDefinition(id);
      const hero = createMythicHero(id, world.westKeepCenter, false);

      try {
        assert.equal(hero.id, def.id);
        assert.equal(hero.name, def.name);
        assert.equal(hero.title, def.title);
        assert.equal((hero.hitMesh.material as THREE.Material).visible, false);
        assert.ok(
          hero.voxelCount >= 200,
          `${id}: expected >= 200 sculpted voxels at 2x detail, got ${hero.voxelCount}`
        );

        const ratio = hero.heightWorldUnits / warriorHeight;
        assert.ok(
          ratio >= 3.8 && ratio <= 4.2,
          `${id}: expected ~4x normal unit height, got ${hero.heightWorldUnits.toFixed(2)} (${ratio.toFixed(2)}x)`
        );

        hero.group.updateMatrixWorld(true);
        const heroBox = new THREE.Box3();
        let visibleMeshes = 0;
        hero.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.visible && obj !== hero.hitMesh && obj.geometry.type !== 'CircleGeometry') {
            visibleMeshes++;
            heroBox.expandByObject(obj);
          }
        });
        assert.ok(visibleMeshes > 0, `${id}: expected visible meshes`);

        const relMinX = heroBox.min.x - world.westKeepCenter.x;
        const relMaxX = heroBox.max.x - world.westKeepCenter.x;
        const relMinZ = heroBox.min.z - world.westKeepCenter.z;
        const relMaxZ = heroBox.max.z - world.westKeepCenter.z;
        assert.ok(
          relMinX >= -6.8 && relMaxX <= 6.8,
          `${id}: X span [${relMinX.toFixed(2)}, ${relMaxX.toFixed(2)}] exceeds podium deck`
        );
        assert.ok(
          relMinZ >= -6.8 && relMaxZ <= 6.8,
          `${id}: Z span [${relMinZ.toFixed(2)}, ${relMaxZ.toFixed(2)}] exceeds podium deck`
        );

        hero.update(0.016, 1.4);
        hero.setForceEyesClosed(true);
        hero.update(0.016, 2.2);
        hero.setForceEyesClosed(false);
        hero.update(0.016, 3.8);

        if (id === 'apolaki') {
          // Apolaki carries the 2x enlarged 3D Kalasag war shield (~6.6u wide x ~12.3u tall)
          let maxArmWidth = 0;
          let maxArmHeight = 0;
          hero.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.visible && obj !== hero.hitMesh && obj.geometry.type !== 'CircleGeometry') {
              const b = new THREE.Box3().setFromObject(obj);
              const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
              const h = b.max.y - b.min.y;
              if (w > maxArmWidth) maxArmWidth = w;
              if (h > maxArmHeight) maxArmHeight = h;
            }
          });
          assert.ok(maxArmWidth >= 6.0, `Expected Apolaki 2x shield width >= 6.0u, got ${maxArmWidth.toFixed(2)}u`);
          assert.ok(maxArmHeight >= 11.5, `Expected Apolaki 2x shield height >= 11.5u, got ${maxArmHeight.toFixed(2)}u`);
        }
      } finally {
        hero.dispose();
      }
    }
  } finally {
    warrior.dispose();
  }
});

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

test('all 10 mythic heroes and Mandirigma warrior have zero coplanar Z-fighting, stay grounded, and instantiate lazily from cache', () => {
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

  // Warm cache across all 10 Mythic Heroes, then verify warm instantiation skips sculpting (< 50ms)
  for (const id of ALL_MYTHIC_HERO_IDS) {
    createMythicHero(id, { x: 0, y: 0, z: 0 }, false).dispose();
  }

  const warmStart = performance.now();
  const warmHeroes = ALL_MYTHIC_HERO_IDS.map((id) => createMythicHero(id, { x: 0, y: 0, z: 0 }, false));
  const warmMs = performance.now() - warmStart;
  assert.ok(warmMs < 50, `Expected lazy cached instantiation of all 10 Mythic Heroes < 50ms, got ${warmMs.toFixed(1)}ms`);

  try {
    for (const hero of warmHeroes) {
      assert.ok(
        getVisibleMinY(hero.group, hero.hitMesh) >= -0.001,
        `${hero.id}: sinks below podium base at idle`
      );
      assert.equal(
        countCrossMeshCoplanarOverlaps(hero.group, hero.hitMesh),
        0,
        `${hero.id}: has cross-mesh coplanar Z-fighting at idle`
      );

      hero.update(0.016, 1.23);
      assert.ok(
        getVisibleMinY(hero.group, hero.hitMesh) >= -0.001,
        `${hero.id}: sinks below podium base when animated`
      );
      assert.equal(
        countCrossMeshCoplanarOverlaps(hero.group, hero.hitMesh),
        0,
        `${hero.id}: has cross-mesh coplanar Z-fighting when animated`
      );
    }
  } finally {
    for (const hero of warmHeroes) {
      hero.dispose();
    }
  }

  // Mandirigma warrior hero checks
  const warrior = createVoxelMandirigmaWarrior(PLAYER_DEPLOYMENT_ZONE, false);
  try {
    warrior.update(0.016, 0);
    assert.ok(
      getVisibleMinY(warrior.group, warrior.hitMesh) >= PLAYER_DEPLOYMENT_ZONE.groundY - 0.001,
      'warrior sinks below groundY at idle'
    );
    assert.equal(
      countCrossMeshCoplanarOverlaps(warrior.group, warrior.hitMesh),
      0,
      'warrior has coplanar Z-fighting at idle'
    );
    for (let s = 1; s <= 12; s++) {
      warrior.update(0.08, s * 0.08);
      assert.ok(
        getVisibleMinY(warrior.group, warrior.hitMesh) >= PLAYER_DEPLOYMENT_ZONE.groundY - 0.001,
        `warrior sinks below groundY during walk step ${s}`
      );
      assert.equal(
        countCrossMeshCoplanarOverlaps(warrior.group, warrior.hitMesh),
        0,
        `warrior has coplanar Z-fighting during walk step ${s}`
      );
    }
  } finally {
    warrior.dispose();
  }
});

test('humanoid mythic heroes have 18 articulated bone pivots, no built-in plinth, idle-only grounding/zero Z-fighting, and head clearance', () => {
  const humanoidIds: readonly MythicHeroId[] = ['apolaki', 'mayari', 'lalahon', 'lakapati', 'sidapa'];
  const MIN_HEAD_CLEARANCE_WORLD = 0.2; // ~1.5 mythic micro-voxels (U=0.135)
  const HEAD_CHIN_Y_WORLD = 8.85;
  const REQUIRED_BONE_NAMES = [
    'hipPivot',
    'waistPivot',
    'neckPivot',
    'headPivot',
    'leftShoulderPivot',
    'leftArmPivot',
    'leftElbowPivot',
    'leftHandPivot',
    'rightShoulderPivot',
    'rightArmPivot',
    'rightElbowPivot',
    'rightHandPivot',
    'leftLegPivot',
    'leftKneePivot',
    'leftFootPivot',
    'rightLegPivot',
    'rightKneePivot',
    'rightFootPivot',
  ] as const;

  const collectWorldVertsAbove = (root: THREE.Object3D, skip: THREE.Object3D, minY: number): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible || obj === skip) return;
      const pos = obj.geometry.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (v.y >= minY) pts.push(v);
      }
    });
    return pts;
  };

  const getVisibleMinY = (root: THREE.Object3D, skip: THREE.Object3D): number => {
    root.updateMatrixWorld(true);
    let minY = Infinity;
    const v = new THREE.Vector3();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && obj !== skip && obj.geometry.type !== 'CircleGeometry') {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && !mat.visible) return;
        const pos = obj.geometry.getAttribute('position');
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
          if (v.y < minY) minY = v.y;
        }
      }
    });
    return minY;
  };

  for (const id of humanoidIds) {
    const hero = createMythicHero(id, { x: 0, y: 0, z: 0 }, false);
    try {
      const legacyControls = hero as unknown as {
        setAnimationState?: unknown;
        getAnimationState?: unknown;
      };
      assert.equal(legacyControls.setAnimationState, undefined, `${id}: should not expose setAnimationState`);
      assert.equal(legacyControls.getAnimationState, undefined, `${id}: should not expose getAnimationState`);

      const bones = new Map<string, THREE.Object3D>();
      hero.group.traverse((obj) => {
        if (obj.name) bones.set(obj.name, obj);
      });

      for (const boneName of REQUIRED_BONE_NAMES) {
        assert.ok(bones.has(boneName), `${id}: expected 18-bone pivot "${boneName}"`);
      }
      assert.equal(bones.has('plinth'), false, `${id}: should not have built-in plinth group`);
      const headPivot = bones.get('headPivot')!;
      const leftShoulderPivot = bones.get('leftShoulderPivot')!;
      const rightShoulderPivot = bones.get('rightShoulderPivot')!;

      // Verify idle grounding, zero Z-fighting, and head clearance across idle timestamps
      let minDist = Infinity;
      let worstDetail = '';
      for (const t of [0, 0.45, 0.9, 1.55, 2.2]) {
        hero.update(0.016, t);
        hero.group.updateMatrixWorld(true);

        const minY = getVisibleMinY(hero.group, hero.hitMesh);
        assert.ok(
          minY >= 0,
          `${id}: sinks below ground (${minY.toFixed(4)}) during idle at t=${t}`
        );
        if (t === 0.45) {
          assert.equal(
            countCrossMeshCoplanarOverlaps(hero.group, hero.hitMesh),
            0,
            `${id}: has cross-mesh coplanar Z-fighting during idle at t=${t}`
          );
        }

        const headVerts = collectWorldVertsAbove(headPivot, hero.hitMesh, HEAD_CHIN_Y_WORLD);
        assert.ok(headVerts.length > 0, `${id}: expected head vertices`);
        for (const [side, pivot] of [
          ['leftArm', leftShoulderPivot],
          ['rightArm', rightShoulderPivot],
        ] as const) {
          const armVerts = collectWorldVertsAbove(pivot, hero.hitMesh, HEAD_CHIN_Y_WORLD);
          for (const av of armVerts) {
            for (const hv of headVerts) {
              const d = av.distanceTo(hv);
              if (d < minDist) {
                minDist = d;
                worstDetail = `t=${t} ${side} (${av.x.toFixed(2)},${av.y.toFixed(2)},${av.z.toFixed(2)}) vs head (${hv.x.toFixed(2)},${hv.y.toFixed(2)},${hv.z.toFixed(2)})`;
              }
            }
          }
        }
      }

      assert.ok(
        minDist >= MIN_HEAD_CLEARANCE_WORLD,
        `${id}: arm/weapon touches or clips head (${minDist.toFixed(3)}u < ${MIN_HEAD_CLEARANCE_WORLD}u at ${worstDetail})`
      );
    } finally {
      hero.dispose();
    }
  }
});

test('beast mythic heroes remain strictly idle-only with grounding and zero Z-fighting', () => {
  const beastIds: readonly MythicHeroId[] = [
    'bakunawa',
    'arimaonga',
    'bacobaco',
    'minokawa',
    'sarimanok',
  ];

  const getVisibleBounds = (root: THREE.Object3D, skip: THREE.Object3D): THREE.Box3 => {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && obj !== skip && obj.geometry.type !== 'CircleGeometry') {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && !mat.visible) return;
        box.expandByObject(obj);
      }
    });
    return box;
  };

  for (const id of beastIds) {
    const hero = createMythicHero(id, { x: 0, y: 0, z: 0 }, false);
    try {
      const legacyControls = hero as unknown as {
        setAnimationState?: unknown;
        getAnimationState?: unknown;
      };
      assert.equal(legacyControls.setAnimationState, undefined, `${id}: should not expose setAnimationState`);
      assert.equal(legacyControls.getAnimationState, undefined, `${id}: should not expose getAnimationState`);

      for (const t of [0, 0.2, 0.55, 0.9, 1.35]) {
        hero.update(0.016, t);
        const box = getVisibleBounds(hero.group, hero.hitMesh);
        assert.ok(
          box.min.y >= -0.001,
          `${id}: sinks below podium base (${box.min.y.toFixed(4)}) during idle at t=${t}`
        );
        if (t === 0.55) {
          assert.equal(
            countCrossMeshCoplanarOverlaps(hero.group, hero.hitMesh),
            0,
            `${id}: has cross-mesh coplanar Z-fighting during idle at t=${t}`
          );
        }
      }
    } finally {
      hero.dispose();
    }
  }
});

test('all 10 mythic heroes carry triplanar UVs and subtle lowered-opacity pastel crayon textures', () => {
  for (const id of ALL_MYTHIC_HERO_IDS) {
    const hero = createMythicHero(id, { x: 0, y: 0, z: 0 }, false);
    try {
      let pbrMeshCount = 0;
      let checkedMeshCount = 0;
      let hasSubtleCrayonMix = false;

      hero.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (obj === hero.hitMesh || obj.geometry.type === 'CircleGeometry') return;

        checkedMeshCount++;
        const posAttr = obj.geometry.getAttribute('position');
        const uvAttr = obj.geometry.getAttribute('uv');
        assert.ok(uvAttr, `${id}: mythic mesh missing triplanar uv attribute`);
        assert.equal(uvAttr.count, posAttr.count, `${id}: uv count must match position count`);

        const mat = obj.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          assert.ok(mat.map, `${id}: mythic material missing pastel crayon map`);
          assert.ok(mat.bumpMap, `${id}: mythic material missing pastel crayon bumpMap`);
          assert.ok(mat.roughnessMap, `${id}: mythic material missing pastel crayon roughnessMap`);

          const finishAttr = obj.geometry.getAttribute('aFinish');
          if (finishAttr) {
            pbrMeshCount++;
            for (let i = 0; i < finishAttr.count; i++) {
              const mixWeight = finishAttr.getZ(i);
              assert.ok(
                mixWeight >= 0 && mixWeight <= 0.45,
                `${id}: expected subtle lowered crayon opacity (<= 0.45), got ${mixWeight}`
              );
              if (mixWeight > 0) hasSubtleCrayonMix = true;
            }
          }
        }
      });

      assert.ok(checkedMeshCount >= 1, `${id}: expected visible mythic meshes`);
      assert.ok(pbrMeshCount >= 1, `${id}: expected at least one PBR mythic mesh with aFinish`);
      assert.ok(hasSubtleCrayonMix, `${id}: hero PBR meshes should apply subtle crayon texture mix`);
    } finally {
      hero.dispose();
    }
  }
});

test('mythic hero signature props (fireballs, orbs, lanterns, plumes, sparkles) animate independently over time', () => {
  const snapshotNamedTransforms = (root: THREE.Object3D, names: readonly string[]) => {
    root.updateMatrixWorld(true);
    const out = new Map<string, { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }>();
    root.traverse((obj) => {
      if (!obj.name) return;
      if (names.some((n) => obj.name === n || obj.name.startsWith(n))) {
        out.set(obj.name, {
          pos: [obj.position.x, obj.position.y, obj.position.z],
          rot: [obj.rotation.x, obj.rotation.y, obj.rotation.z],
          scale: [obj.scale.x, obj.scale.y, obj.scale.z],
        });
      }
    });
    return out;
  };

  const differs = (
    a: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] },
    b: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }
  ) =>
    a.pos.some((v, i) => Math.abs(v - b.pos[i]) > 1e-3) ||
    a.rot.some((v, i) => Math.abs(v - b.rot[i]) > 1e-3) ||
    a.scale.some((v, i) => Math.abs(v - b.scale[i]) > 1e-3);

  const cases: Array<{ id: MythicHeroId; names: string[] }> = [
    { id: 'lalahon', names: ['fireCore', 'fireMantle', 'flameHalo', 'fireSpark_'] },
    { id: 'mayari', names: ['innerHaloRing', 'moonCore', 'moonRing', 'moonStarlet_'] },
    { id: 'sidapa', names: ['lanternFlame', 'lanternWisp_', 'staffWisp_'] },
    { id: 'bacobaco', names: ['volcano'] },
    { id: 'minokawa', names: ['eclipse'] },
  ];

  for (const c of cases) {
    const hero = createMythicHero(c.id, { x: 0, y: 0, z: 0 }, false);
    try {
      hero.update(0.016, 0.25);
      const t0 = snapshotNamedTransforms(hero.group, c.names);
      hero.update(0.016, 1.45);
      const t1 = snapshotNamedTransforms(hero.group, c.names);

      if (c.id === 'lalahon' || c.id === 'mayari' || c.id === 'sidapa') {
        assert.ok(t0.size >= 3, `${c.id}: expected animated prop nodes, got ${t0.size}`);
        let movedCount = 0;
        for (const [key, snap0] of t0) {
          const snap1 = t1.get(key);
          if (snap1 && differs(snap0, snap1)) movedCount++;
        }
        assert.ok(movedCount >= 3, `${c.id}: expected >= 3 animated prop parts to move, got ${movedCount}`);
      } else {
        // Beast heroes: compare all non-shadow visible mesh world matrices across timestamps
        hero.update(0.016, 0.25);
        hero.group.updateMatrixWorld(true);
        const mats0: THREE.Matrix4[] = [];
        hero.group.traverse((o) => {
          if (o instanceof THREE.Mesh && o !== hero.hitMesh && o.geometry.type !== 'CircleGeometry') {
            mats0.push(o.matrixWorld.clone());
          }
        });
        hero.update(0.016, 1.45);
        hero.group.updateMatrixWorld(true);
        const mats1: THREE.Matrix4[] = [];
        hero.group.traverse((o) => {
          if (o instanceof THREE.Mesh && o !== hero.hitMesh && o.geometry.type !== 'CircleGeometry') {
            mats1.push(o.matrixWorld.clone());
          }
        });
        let changed = 0;
        for (let i = 0; i < Math.min(mats0.length, mats1.length); i++) {
          for (let e = 0; e < 16; e++) {
            if (Math.abs(mats0[i].elements[e] - mats1[i].elements[e]) > 1e-3) {
              changed++;
              break;
            }
          }
        }
        assert.ok(changed >= 4, `${c.id}: expected >= 4 animated mesh transforms to change, got ${changed}`);
      }
    } finally {
      hero.dispose();
    }
  }
});

test('all 10 mythic heroes perform anatomically sound walk, attack, and defeat animations via adapter', () => {
  const getVisibleBoundsY = (root: THREE.Object3D, skip: THREE.Object3D) => {
    root.updateMatrixWorld(true);
    let minY = Infinity;
    let maxY = -Infinity;
    const v = new THREE.Vector3();
    let hasNan = false;
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible || obj === skip) return;
      if (obj.geometry.type === 'CircleGeometry') return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (mat && !mat.visible) return;
      const pos = obj.geometry.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
          hasNan = true;
        }
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
      }
    });
    return { minY, maxY, hasNan };
  };

  const captureWorldSig = (root: THREE.Object3D, skip: THREE.Object3D): number[] => {
    root.updateMatrixWorld(true);
    const sig: number[] = [];
    root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.visible && o !== skip && o.geometry.type !== 'CircleGeometry') {
        sig.push(o.matrixWorld.elements[12], o.matrixWorld.elements[13], o.matrixWorld.elements[14], o.matrixWorld.elements[0], o.matrixWorld.elements[5]);
      }
    });
    return sig;
  };

  const maxDiff = (a: number[], b: number[]): number => {
    let m = 0;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > m) m = d;
    }
    return m;
  };

  const flyingWalkIds = new Set<MythicHeroId>(['bakunawa', 'minokawa', 'sarimanok', 'mayari']);
  const groundedBeastIds = new Set<MythicHeroId>(['arimaonga', 'bacobaco']);
  const humanoidIds = new Set<MythicHeroId>(['apolaki', 'sidapa', 'lalahon', 'mayari', 'lakapati']);

  for (const id of ALL_MYTHIC_HERO_IDS) {
    const adapter = createMythicUnitVisualAdapter(id, {
      faction: 'allies',
      heading: 0,
      castShadow: false,
    });
    try {
      // Expected structural rigArchetype
      if (flyingWalkIds.has(id)) {
        assert.equal(adapter.rigArchetype, 'hover', `${id}: expected hover rigArchetype`);
      } else if (groundedBeastIds.has(id)) {
        assert.equal(adapter.rigArchetype, 'beast', `${id}: expected beast rigArchetype`);
      } else {
        assert.equal(adapter.rigArchetype, 'biped', `${id}: expected biped rigArchetype`);
      }

      // Sample idle
      adapter.update(0.05, 0.5, 'idle');
      const idleBounds = getVisibleBoundsY(adapter.group, adapter.hitMesh);
      assert.equal(idleBounds.hasNan, false, `${id}: NaN in idle pose`);
      assert.ok(idleBounds.minY >= -0.02, `${id}: idle minY sunk (${idleBounds.minY.toFixed(4)})`);
      const idleSig = captureWorldSig(adapter.group, adapter.hitMesh);

      // Step into walk cleanly (simulate real elapsed time progression so damped blends settle)
      let walkMinYAtMid = 0;
      let t = 0.5;
      for (let step = 0; step < 30; step++) {
        t += 0.04;
        adapter.update(0.04, t, 'walk');
        const wb = getVisibleBoundsY(adapter.group, adapter.hitMesh);
        assert.equal(wb.hasNan, false, `${id}: NaN during walk step ${step}`);
        assert.ok(wb.minY >= -0.02, `${id}: walk step ${step} sunk below ground (${wb.minY.toFixed(4)})`);
        if (step === 29) {
          walkMinYAtMid = wb.minY;
        }

        if (humanoidIds.has(id)) {
          const bones = new Map<string, THREE.Object3D>();
          adapter.group.traverse((o) => {
            if (o.name) bones.set(o.name, o);
          });
          const lk = bones.get('leftKneePivot')!;
          const rk = bones.get('rightKneePivot')!;
          const le = bones.get('leftElbowPivot')!;
          const re = bones.get('rightElbowPivot')!;
          assert.ok(lk.rotation.x >= -0.02, `${id}: left knee hyperextended (${lk.rotation.x.toFixed(3)})`);
          assert.ok(rk.rotation.x >= -0.02, `${id}: right knee hyperextended (${rk.rotation.x.toFixed(3)})`);
          assert.ok(le.rotation.x <= 0.05, `${id}: left elbow bent backward (${le.rotation.x.toFixed(3)})`);
          assert.ok(re.rotation.x <= 0.05, `${id}: right elbow bent backward (${re.rotation.x.toFixed(3)})`);

          if (id === 'lakapati') {
            const ll = bones.get('leftLegPivot')!;
            const rl = bones.get('rightLegPivot')!;
            assert.ok(Math.abs(ll.rotation.x) <= 0.18, `lakapati stride too wide for malong (${ll.rotation.x.toFixed(3)})`);
            assert.ok(Math.abs(rl.rotation.x) <= 0.18, `lakapati stride too wide for malong (${rl.rotation.x.toFixed(3)})`);
          }
        }
      }

      const walkSig = captureWorldSig(adapter.group, adapter.hitMesh);
      assert.ok(maxDiff(idleSig, walkSig) > 0.05, `${id}: walk animation should differ visibly from idle`);

      if (flyingWalkIds.has(id)) {
        assert.ok(
          walkMinYAtMid - idleBounds.minY >= 0.85,
          `${id}: flying/levitating walk must lift body clearly off ground (delta ${(walkMinYAtMid - idleBounds.minY).toFixed(3)} < 0.85)`
        );
      }
      if (groundedBeastIds.has(id)) {
        assert.ok(
          walkMinYAtMid < 0.75,
          `${id}: grounded quadruped walk must stay near ground (minY ${walkMinYAtMid.toFixed(3)})`
        );
      }

      // Sample attack state through full strike envelope
      for (let step = 0; step < 24; step++) {
        t += 0.04;
        adapter.update(0.04, t, 'attack');
        const ab = getVisibleBoundsY(adapter.group, adapter.hitMesh);
        assert.equal(ab.hasNan, false, `${id}: NaN during attack step ${step}`);
        assert.ok(ab.minY >= -0.02, `${id}: attack step ${step} sunk below ground (${ab.minY.toFixed(4)})`);
      }
      const attackSig = captureWorldSig(adapter.group, adapter.hitMesh);
      assert.ok(maxDiff(idleSig, attackSig) > 0.05, `${id}: attack pose should differ visibly from idle`);

      // Sample defeat state through collapse
      for (let step = 0; step < 30; step++) {
        t += 0.05;
        adapter.update(0.05, t, 'defeat');
        const db = getVisibleBoundsY(adapter.group, adapter.hitMesh);
        assert.equal(db.hasNan, false, `${id}: NaN during defeat step ${step}`);
        assert.ok(db.minY >= -0.02, `${id}: defeat step ${step} sunk below ground (${db.minY.toFixed(4)})`);
      }
      const defeatSig = captureWorldSig(adapter.group, adapter.hitMesh);
      assert.ok(maxDiff(idleSig, defeatSig) > 0.05, `${id}: defeat pose should differ visibly from idle`);

      // Pool reset clears transform & returns cleanly to upright idle
      adapter.resetForPool?.({ faction: 'allies', heading: 0, position: { x: 0, y: 0, z: 0 } });
      adapter.update(0.04, 0.2, 'idle');
      const resetBounds = getVisibleBoundsY(adapter.group, adapter.hitMesh);
      assert.ok(resetBounds.minY >= -0.02 && resetBounds.minY < 0.65, `${id}: resetForPool minY unexpected (${resetBounds.minY.toFixed(3)})`);
    } finally {
      adapter.dispose();
    }
  }
});

