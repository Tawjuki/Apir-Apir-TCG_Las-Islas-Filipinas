import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyGravityPendulumSpringPivot,
  createCloth2SegmentState,
  createSpring2DState,
  MotionImpulseTracker,
  resetSpring2DState,
  sampleSettlementWind,
  SECONDARY_SPRING_PRESETS,
  stepCoupledCloth2Segment,
  stepSpring2D,
} from './secondarySpring';
import { createVoxelBuilding } from './voxelBuildings';
import { createVoxelMandirigmaWarrior } from './voxelWarrior';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

describe('Secondary spring physics & dynamic rigging', () => {
  it('stays at exact equilibrium under zero target and zero impulse', () => {
    const state = createSpring2DState();
    for (let i = 0; i < 60; i++) {
      stepSpring2D(state, 1 / 60, 0, 0, 0, 0, SECONDARY_SPRING_PRESETS.flowingCloth);
    }
    assert.ok(Math.abs(state.angleX) < 1e-6);
    assert.ok(Math.abs(state.angleZ) < 1e-6);
    assert.ok(Math.abs(state.velX) < 1e-6);
    assert.ok(Math.abs(state.velZ) < 1e-6);
  });

  it('exhibits underdamped impulse deflection, overshoot, clamping, and clean decay', () => {
    const state = createSpring2DState();
    const preset = SECONDARY_SPRING_PRESETS.heavyPendulum;

    // Brief strong forward impulse
    for (let i = 0; i < 6; i++) {
      stepSpring2D(state, 1 / 60, 0, 0, 28, 0, preset);
    }
    const peakAngle = state.angleX;
    assert.ok(peakAngle > 0.08 && peakAngle <= preset.maxAngleX);

    // Free damped oscillation until settled; verify zero-crossing overshoot occurs and decays cleanly
    let sawNegativeOvershoot = false;
    for (let i = 0; i < 240; i++) {
      stepSpring2D(state, 1 / 60, 0, 0, 0, 0, preset);
      assert.ok(Math.abs(state.angleX) <= preset.maxAngleX + 1e-6);
      assert.ok(Number.isFinite(state.angleX) && Number.isFinite(state.velX));
      if (state.angleX < -0.01) {
        sawNegativeOvershoot = true;
      }
    }

    assert.ok(sawNegativeOvershoot, 'underdamped spring should overshoot zero before settling');
    assert.ok(
      Math.abs(state.angleX) < 0.01 && Math.abs(state.velX) < 0.05,
      `spring should decay smoothly back to rest (angle=${state.angleX}, vel=${state.velX})`
    );

    resetSpring2DState(state);
    assert.equal(state.angleX, 0);
    assert.equal(state.velX, 0);
  });

  it('extracts finite local velocity, acceleration, and turn impulses via MotionImpulseTracker', () => {
    const tracker = new MotionImpulseTracker();
    tracker.reset(0, 0, 0);

    // Accelerate smoothly along +Z while yaw = 0 (facing +Z)
    let speed = 0;
    let z = 0;
    for (let i = 0; i < 12; i++) {
      speed += 0.45;
      z += speed * 0.016;
      tracker.update(0, z, 0.25 * (i * 0.016), 0.016);
    }

    const s = tracker.sampleOut;
    assert.ok(s.localFwdVel > 1.0, `expected positive localFwdVel, got ${s.localFwdVel}`);
    assert.ok(s.forwardAccel > 1.0, `expected positive forwardAccel, got ${s.forwardAccel}`);
    assert.ok(s.turnRate > 0.05, `expected positive turnRate, got ${s.turnRate}`);

    // Teleport guard: huge 1-frame jump must stay bounded without NaN or spike
    const postJump = tracker.update(100, 100, 0, 0.016);
    assert.ok(Number.isFinite(postJump.speed) && Number.isFinite(postJump.forwardAccel));
    assert.ok(Math.abs(postJump.forwardAccel) <= 45);
  });

  it('couples 2-segment cloth with downstream phase lag and S-curve responsiveness', () => {
    const cloth = createCloth2SegmentState();
    const wind = { windX: 0, windZ: 0, gust: 1 };

    let maxDiff = 0;
    for (let i = 0; i < 90; i++) {
      const elapsed = i * 0.016;
      sampleSettlementWind(3, -2, elapsed, 0.5, wind);
      const impulseX = i < 15 ? -18 : 0;
      stepCoupledCloth2Segment(
        cloth,
        0.016,
        -0.12,
        0,
        impulseX,
        0,
        wind.windX,
        wind.windZ,
        elapsed,
        0.5
      );
      maxDiff = Math.max(maxDiff, Math.abs(cloth.lower.angleX - cloth.upper.angleX));
      assert.ok(Number.isFinite(cloth.upper.angleX) && Number.isFinite(cloth.lower.angleX));
    }
    assert.ok(maxDiff > 0.05, 'lower cloth hem must decouple cleanly from upper segment');
  });

  it('orients gravity pendulum pivots downward under rotated parent arm chains', () => {
    const shoulder = new THREE.Group();
    const elbow = new THREE.Group();
    const hand = new THREE.Group();
    const lanternPivot = new THREE.Group();
    shoulder.rotation.set(-1.1, 0.3, 0.25);
    elbow.rotation.set(-0.65, 0, 0);
    hand.rotation.set(0.2, 0.15, -0.2);

    shoulder.add(elbow);
    elbow.add(hand);
    hand.add(lanternPivot);

    applyGravityPendulumSpringPivot(lanternPivot, [shoulder, elbow, hand], 0, 0, 1.0, 0);
    shoulder.updateMatrixWorld(true);

    const worldQuat = new THREE.Quaternion();
    lanternPivot.getWorldQuaternion(worldQuat);
    const localDownWorld = new THREE.Vector3(0, -1, 0).applyQuaternion(worldQuat);

    assert.ok(
      localDownWorld.y < -0.999,
      `expected gravity-aligned local -Y to point straight down in world space, got y=${localDownWorld.y}`
    );
  });

  it('drives Roaming Warrior secondary cloth & spear tassel across patrol and pause states cleanly', () => {
    const warrior = createVoxelMandirigmaWarrior(PLAYER_DEPLOYMENT_ZONE, false);
    assert.ok(warrior.group.children.length > 0);

    for (let i = 0; i < 20; i++) {
      warrior.update(0.04, 1.2 + i * 0.04);
    }
    warrior.group.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(warrior.group);
    assert.ok(Number.isFinite(box.min.y) && box.min.y >= -0.05 && box.max.y > 2.5);
    warrior.dispose();
  });

  it('nests Watchtower banner_0 -> banner_1 -> banner_2 hierarchy and restores rest cleanly on animate=false', () => {
    const watchtower = createVoxelBuilding('watchtower', { castShadow: false });
    const banner0 = watchtower.group.getObjectByName('banner_0');
    const banner1 = watchtower.group.getObjectByName('banner_1');
    const banner2 = watchtower.group.getObjectByName('banner_2');

    assert.ok(banner0 && banner1 && banner2, 'watchtower must contain banner_0, banner_1, banner_2');
    assert.equal(banner1.parent, banner0, 'banner_1 must be parented under banner_0');
    assert.equal(banner2.parent, banner1, 'banner_2 must be parented under banner_1');

    for (let i = 0; i < 20; i++) {
      watchtower.update(0.2 + i * 0.04, true);
    }
    assert.ok(
      Math.abs(banner0.rotation.y) + Math.abs(banner1.rotation.y) + Math.abs(banner2.rotation.y) > 0.01,
      'nested banner segments should actively sway under wind springs'
    );

    watchtower.update(1.0, false);
    for (const seg of [banner0, banner1, banner2]) {
      assert.ok(Math.abs(seg.rotation.x) < 1e-6);
      assert.ok(Math.abs(seg.rotation.y) < 1e-6);
      assert.ok(Math.abs(seg.rotation.z) < 1e-6);
    }
    watchtower.dispose();
  });
});
