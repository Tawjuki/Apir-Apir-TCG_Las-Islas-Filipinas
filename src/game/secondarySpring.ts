import * as THREE from 'three';

export type SecondarySpringPresetId =
  | 'heavyPendulum'
  | 'mediumLeather'
  | 'flowingCloth'
  | 'lightPlume';

export interface SecondarySpringPreset {
  readonly stiffness: number;
  readonly damping: number;
  readonly gravityWeight: number;
  readonly maxAngleX: number;
  readonly maxAngleZ: number;
  readonly windScale: number;
  readonly impulseGain: number;
  readonly turnGain: number;
}

export const SECONDARY_SPRING_PRESETS: Readonly<
  Record<SecondarySpringPresetId, SecondarySpringPreset>
> = {
  heavyPendulum: {
    stiffness: 42,
    damping: 4.2,
    gravityWeight: 0.92,
    maxAngleX: 0.78,
    maxAngleZ: 0.78,
    windScale: 0.25,
    impulseGain: 0.75,
    turnGain: 0.55,
  },
  mediumLeather: {
    stiffness: 70,
    damping: 6.8,
    gravityWeight: 0.65,
    maxAngleX: 0.62,
    maxAngleZ: 0.62,
    windScale: 0.45,
    impulseGain: 0.62,
    turnGain: 0.45,
  },
  flowingCloth: {
    stiffness: 52,
    damping: 5.2,
    gravityWeight: 0.5,
    maxAngleX: 0.85,
    maxAngleZ: 0.78,
    windScale: 0.95,
    impulseGain: 0.85,
    turnGain: 0.65,
  },
  lightPlume: {
    stiffness: 95,
    damping: 7.4,
    gravityWeight: 0.2,
    maxAngleX: 0.75,
    maxAngleZ: 0.75,
    windScale: 1.25,
    impulseGain: 0.95,
    turnGain: 0.72,
  },
};

export interface Spring2DState {
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
  yaw: number;
  yawVel: number;
}

export interface Cloth2SegmentState {
  upper: Spring2DState;
  lower: Spring2DState;
}

export interface SettlementWindSample {
  windX: number;
  windZ: number;
  gust: number;
}

export interface MotionImpulseSample {
  localFwdVel: number;
  localLatVel: number;
  forwardAccel: number;
  lateralAccel: number;
  turnRate: number;
  speed: number;
}

export function createSpring2DState(initialX = 0, initialZ = 0, initialYaw = 0): Spring2DState {
  return {
    angleX: initialX,
    angleZ: initialZ,
    velX: 0,
    velZ: 0,
    yaw: initialYaw,
    yawVel: 0,
  };
}

export function resetSpring2DState(
  state: Spring2DState,
  restX = 0,
  restZ = 0,
  restYaw = 0
): void {
  state.angleX = restX;
  state.angleZ = restZ;
  state.velX = 0;
  state.velZ = 0;
  state.yaw = restYaw;
  state.yawVel = 0;
}

export function createCloth2SegmentState(): Cloth2SegmentState {
  return {
    upper: createSpring2DState(),
    lower: createSpring2DState(),
  };
}

export function resetCloth2SegmentState(state: Cloth2SegmentState): void {
  resetSpring2DState(state.upper);
  resetSpring2DState(state.lower);
}

const MAX_SPRING_DT = 0.05;
const SUB_STEP_DT = 1 / 60;
const MAX_ANG_VEL = 18.0;

function clampScalar(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return val < min ? min : val > max ? max : val;
}

function wrapAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Coherent settlement-wide breeze & gust sampler with spatial wave propagation so banners,
 * lanterns, capes, and crops sway smoothly without allocation.
 */
export function sampleSettlementWind(
  worldX: number,
  worldZ: number,
  elapsed: number,
  phaseOffset: number,
  out: SettlementWindSample
): SettlementWindSample {
  const safeX = Number.isFinite(worldX) ? worldX : 0;
  const safeZ = Number.isFinite(worldZ) ? worldZ : 0;
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  const phase = Number.isFinite(phaseOffset) ? phaseOffset : 0;

  const waveA = Math.sin(t * 1.18 + safeX * 0.14 + safeZ * 0.09 + phase);
  const waveB = Math.sin(t * 2.35 - safeX * 0.19 + safeZ * 0.16 + phase * 1.37);
  const gustEnv = 0.65 + 0.35 * Math.sin(t * 0.48 + safeX * 0.06 - safeZ * 0.05);
  const swirl = Math.cos(t * 1.62 + safeZ * 0.21 + phase * 0.83);

  out.gust = gustEnv;
  out.windX = (0.55 + waveA * 0.65 + waveB * 0.32) * gustEnv;
  out.windZ = (0.28 + swirl * 0.58 + waveB * 0.25) * gustEnv;
  return out;
}

/**
 * Projects world wind vector `(windX, windZ)` into an entity's local frame (facing heading `yaw`)
 * and adds them to local-space target/impulse coordinates.
 */
export function projectWorldVectorToLocal(
  worldX: number,
  worldZ: number,
  headingYaw: number
): [number, number] {
  const c = Math.cos(headingYaw);
  const s = Math.sin(headingYaw);
  // Local +Z = (sin(yaw), cos(yaw)), Local +X = (cos(yaw), -sin(yaw))
  const localFwd = worldX * s + worldZ * c;
  const localLat = worldX * c - worldZ * s;
  return [localLat, localFwd];
}

export function projectWorldVectorToLocalOut(
  worldX: number,
  worldZ: number,
  headingYaw: number,
  out: { lat: number; fwd: number }
): void {
  const c = Math.cos(headingYaw);
  const s = Math.sin(headingYaw);
  out.fwd = worldX * s + worldZ * c;
  out.lat = worldX * c - worldZ * s;
}

/**
 * Tracks root world position and yaw across frames to extract finite clamped linear velocity,
 * acceleration, and turn angular rate in the character's local frame (zero per-frame allocations).
 */
export class MotionImpulseTracker {
  private prevX = 0;
  private prevZ = 0;
  private prevYaw = 0;
  private prevLocalFwdVel = 0;
  private prevLocalLatVel = 0;
  private initialized = false;
  public readonly sampleOut: MotionImpulseSample = {
    localFwdVel: 0,
    localLatVel: 0,
    forwardAccel: 0,
    lateralAccel: 0,
    turnRate: 0,
    speed: 0,
  };

  public reset(x = 0, z = 0, yaw = 0): void {
    this.prevX = x;
    this.prevZ = z;
    this.prevYaw = yaw;
    this.prevLocalFwdVel = 0;
    this.prevLocalLatVel = 0;
    this.initialized = true;
    this.sampleOut.localFwdVel = 0;
    this.sampleOut.localLatVel = 0;
    this.sampleOut.forwardAccel = 0;
    this.sampleOut.lateralAccel = 0;
    this.sampleOut.turnRate = 0;
    this.sampleOut.speed = 0;
  }

  public update(x: number, z: number, yaw: number, dt: number): MotionImpulseSample {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeZ = Number.isFinite(z) ? z : 0;
    const safeYaw = Number.isFinite(yaw) ? yaw : 0;

    if (!this.initialized || !Number.isFinite(dt) || dt <= 1e-5) {
      this.prevX = safeX;
      this.prevZ = safeZ;
      this.prevYaw = safeYaw;
      this.initialized = true;
      this.sampleOut.forwardAccel *= 0.85;
      this.sampleOut.lateralAccel *= 0.85;
      this.sampleOut.turnRate *= 0.85;
      return this.sampleOut;
    }

    const clampedDt = Math.min(0.1, dt);
    const invDt = 1 / Math.max(0.004, clampedDt);
    const dx = safeX - this.prevX;
    const dz = safeZ - this.prevZ;
    // Guard against abrupt world teleports (> 8u in one frame)
    const dist = Math.hypot(dx, dz);
    let vx = 0;
    let vz = 0;
    if (dist < 8.0) {
      vx = dx * invDt;
      vz = dz * invDt;
    }

    const c = Math.cos(safeYaw);
    const s = Math.sin(safeYaw);
    const localFwdVel = clampScalar(vx * s + vz * c, -24, 24);
    const localLatVel = clampScalar(vx * c - vz * s, -24, 24);

    const dyaw = wrapAngleDelta(safeYaw - this.prevYaw);
    const rawTurnRate = Math.abs(dyaw) < 1.8 ? dyaw * invDt : 0;

    const fwdAccel = clampScalar((localFwdVel - this.prevLocalFwdVel) * invDt, -45, 45);
    const latAccel = clampScalar((localLatVel - this.prevLocalLatVel) * invDt, -45, 45);

    const smooth = 1 - Math.exp(-14 * clampedDt);
    this.sampleOut.localFwdVel += (localFwdVel - this.sampleOut.localFwdVel) * smooth;
    this.sampleOut.localLatVel += (localLatVel - this.sampleOut.localLatVel) * smooth;
    this.sampleOut.forwardAccel += (fwdAccel - this.sampleOut.forwardAccel) * smooth;
    this.sampleOut.lateralAccel += (latAccel - this.sampleOut.lateralAccel) * smooth;
    this.sampleOut.turnRate += (clampScalar(rawTurnRate, -12, 12) - this.sampleOut.turnRate) * smooth;
    this.sampleOut.speed = Math.hypot(this.sampleOut.localFwdVel, this.sampleOut.localLatVel);

    this.prevX = safeX;
    this.prevZ = safeZ;
    this.prevYaw = safeYaw;
    this.prevLocalFwdVel = localFwdVel;
    this.prevLocalLatVel = localLatVel;

    return this.sampleOut;
  }
}

/**
 * Integrates a 2-axis damped harmonic spring toward `(targetX, targetZ)` under additive impulse
 * acceleration `(impulseX, impulseZ)` with fixed sub-stepping and strict stability bounds.
 */
export function stepSpring2D(
  state: Spring2DState,
  dt: number,
  targetX: number,
  targetZ: number,
  impulseX: number,
  impulseZ: number,
  preset: SecondarySpringPreset,
  yawTarget = 0,
  yawStiffness = 28,
  yawDamping = 4.5
): void {
  const safeTargetX = clampScalar(targetX, -preset.maxAngleX * 1.25, preset.maxAngleX * 1.25);
  const safeTargetZ = clampScalar(targetZ, -preset.maxAngleZ * 1.25, preset.maxAngleZ * 1.25);
  const safeImpX = clampScalar(impulseX, -80, 80);
  const safeImpZ = clampScalar(impulseZ, -80, 80);

  if (!Number.isFinite(dt) || dt <= 0) {
    // Allow deterministic pose evaluation at dt=0 without exploding state
    return;
  }

  let remaining = Math.min(MAX_SPRING_DT, dt);
  const steps = Math.max(1, Math.ceil(remaining / SUB_STEP_DT));
  const h = remaining / steps;
  const k = preset.stiffness;
  const c = preset.damping;

  for (let i = 0; i < steps; i++) {
    const ax = k * (safeTargetX - state.angleX) - c * state.velX + safeImpX;
    const az = k * (safeTargetZ - state.angleZ) - c * state.velZ + safeImpZ;

    state.velX = clampScalar(state.velX + ax * h, -MAX_ANG_VEL, MAX_ANG_VEL);
    state.velZ = clampScalar(state.velZ + az * h, -MAX_ANG_VEL, MAX_ANG_VEL);

    state.angleX += state.velX * h;
    state.angleZ += state.velZ * h;

    if (state.angleX > preset.maxAngleX) {
      state.angleX = preset.maxAngleX;
      if (state.velX > 0) state.velX *= -0.22;
    } else if (state.angleX < -preset.maxAngleX) {
      state.angleX = -preset.maxAngleX;
      if (state.velX < 0) state.velX *= -0.22;
    }

    if (state.angleZ > preset.maxAngleZ) {
      state.angleZ = preset.maxAngleZ;
      if (state.velZ > 0) state.velZ *= -0.22;
    } else if (state.angleZ < -preset.maxAngleZ) {
      state.angleZ = -preset.maxAngleZ;
      if (state.velZ < 0) state.velZ *= -0.22;
    }

    const ayaw = yawStiffness * (clampScalar(yawTarget, -0.8, 0.8) - state.yaw) - yawDamping * state.yawVel;
    state.yawVel = clampScalar(state.yawVel + ayaw * h, -MAX_ANG_VEL, MAX_ANG_VEL);
    state.yaw = clampScalar(state.yaw + state.yawVel * h, -0.75, 0.75);
  }
  remaining = 0;
  void remaining;
}

/**
 * Integrates a 2-segment chained cloth (upper torso cape -> lower hem) with upstream coupling
 * and phase-delayed breeze ripple so capes billow in true S-curves.
 */
export function stepCoupledCloth2Segment(
  state: Cloth2SegmentState,
  dt: number,
  baseTargetX: number,
  baseTargetZ: number,
  impulseX: number,
  impulseZ: number,
  windLat: number,
  windFwd: number,
  elapsed: number,
  phaseOffset: number,
  upperPreset: SecondarySpringPreset = SECONDARY_SPRING_PRESETS.flowingCloth,
  lowerPreset: SecondarySpringPreset = SECONDARY_SPRING_PRESETS.lightPlume
): void {
  const flutterA = Math.sin(elapsed * 4.1 + phaseOffset) * 0.045;
  const flutterB = Math.cos(elapsed * 3.3 + phaseOffset * 1.4) * 0.035;

  const upTargetX = baseTargetX + (windFwd * 0.14 + flutterA) * upperPreset.windScale;
  const upTargetZ = baseTargetZ + (windLat * 0.12 + flutterB) * upperPreset.windScale;

  stepSpring2D(
    state.upper,
    dt,
    upTargetX,
    upTargetZ,
    impulseX * upperPreset.impulseGain,
    impulseZ * upperPreset.impulseGain,
    upperPreset
  );

  // Downstream hem tracks phase-shifted wind flutter + trailing upper slope + angular velocity lag
  const lowerRippleX = Math.sin(elapsed * 5.2 + phaseOffset - 0.85) * 0.075 * lowerPreset.windScale;
  const lowerRippleZ = Math.cos(elapsed * 4.4 + phaseOffset - 0.65) * 0.065 * lowerPreset.windScale;

  const lowTargetX =
    state.upper.angleX * 0.34 -
    state.upper.velX * 0.045 +
    windFwd * 0.18 * lowerPreset.windScale +
    lowerRippleX;
  const lowTargetZ =
    state.upper.angleZ * 0.28 -
    state.upper.velZ * 0.04 +
    windLat * 0.16 * lowerPreset.windScale +
    lowerRippleZ;

  stepSpring2D(
    state.lower,
    dt,
    lowTargetX,
    lowTargetZ,
    impulseX * lowerPreset.impulseGain * 0.55 - state.upper.velX * 0.35,
    impulseZ * lowerPreset.impulseGain * 0.55 - state.upper.velZ * 0.35,
    lowerPreset
  );
}

const _gravParentQuat = new THREE.Quaternion();
const _gravWorldQuat = new THREE.Quaternion();
const _gravBlendQuat = new THREE.Quaternion();
const _gravFwd = new THREE.Vector3();
const _gravEuler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Aligns a child pendulum pivot toward world downward gravity plus spring swing angles `(swingX, swingZ)`,
 * weighted by `gravityWeight` (`[0, 1]`), with optional spring twist `swingYaw`. Zero allocations.
 */
export function applyGravityPendulumSpringPivot(
  pivot: THREE.Object3D,
  parentChain: readonly THREE.Object3D[],
  swingX: number,
  swingZ: number,
  gravityWeight: number,
  swingYaw = 0
): void {
  _gravParentQuat.identity();
  for (let i = 0; i < parentChain.length; i++) {
    _gravParentQuat.multiply(parentChain[i].quaternion);
  }
  _gravFwd.set(0, 0, 1).applyQuaternion(_gravParentQuat);
  const yawY = Math.atan2(_gravFwd.x, _gravFwd.z) + swingYaw;
  _gravWorldQuat.setFromEuler(_gravEuler.set(swingX, yawY, swingZ, 'YXZ'));
  const w = clampScalar(gravityWeight, 0, 1);
  if (w < 0.999) {
    _gravBlendQuat.copy(_gravParentQuat);
    _gravBlendQuat.slerp(_gravWorldQuat, w);
    pivot.quaternion.copy(_gravParentQuat).invert().multiply(_gravBlendQuat);
  } else {
    pivot.quaternion.copy(_gravParentQuat).invert().multiply(_gravWorldQuat);
  }
}

/**
 * Computes approximate parent pitch/roll compensation in parent-local `(X, Z)` rotations for joints
 * attached to head/torso/pelvis where simple Euler pitch/roll works cleanly without gimbal twist.
 */
export function sampleParentTiltForHinge(
  parentChain: readonly THREE.Object3D[],
  gravityWeight: number,
  outEuler: { x: number; z: number }
): void {
  _gravParentQuat.identity();
  for (let i = 0; i < parentChain.length; i++) {
    _gravParentQuat.multiply(parentChain[i].quaternion);
  }
  _gravEuler.setFromQuaternion(_gravParentQuat, 'YXZ');
  const w = clampScalar(gravityWeight, 0, 1);
  outEuler.x = clampScalar(-_gravEuler.x * w, -0.85, 0.85);
  outEuler.z = clampScalar(-_gravEuler.z * w, -0.85, 0.85);
}
