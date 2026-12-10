import * as THREE from 'three';
import type { EquipmentVisual } from '../../game/voxelEquipment';
import type { VoxelBuildingVisual } from '../../game/voxelBuildings';
import {
  createMythicUnitVisualAdapter,
  isMythicHeroId,
  type PlayableUnitId,
} from '../../game/mythicHeroes';
import {
  createUnitModel,
  type UnitAnimationState,
  type UnitFaction,
  type UnitVisual,
} from '../../game/units';

export interface PlayUnitVisualPoolOptions {
  boardPivot: THREE.Group;
  shadowsEnabled: boolean;
  maxAnisotropy: number;
  getInstantTransitions: () => boolean;
  getReducedMotion: () => boolean;
  maxPooledUnits?: number;
}

/**
 * Manages active and pooled 3D unit visuals, drop-zone models, equipment visuals,
 * building visuals, and heading yaw smoothing for the PlayView 3D arena.
 */
export function createPlayUnitVisualManager(opts: PlayUnitVisualPoolOptions) {
  const maxPooled = opts.maxPooledUnits ?? 144;

  const battleUnitVisuals = new Map<string, UnitVisual>();
  const dropZoneVisuals = new Map<string, UnitVisual>();
  const toolFoodDropVisuals = new Map<string, EquipmentVisual>();
  const battleBuildingVisuals = new Map<string, VoxelBuildingVisual>();
  const pooledUnitVisuals = new Map<string, UnitVisual[]>();
  const unitSmoothedYaw = new Map<string, number>();
  const unitLastLogicalX = new Map<string, number>();
  const unitLastLogicalZ = new Map<string, number>();
  let totalPooledUnits = 0;

  const acquireUnitVisual = (
    unitId: PlayableUnitId,
    faction: UnitFaction,
    x: number,
    y: number,
    z: number,
    heading: number,
    animState: UnitAnimationState,
    parentGroup: THREE.Group | THREE.Scene = opts.boardPivot
  ): UnitVisual => {
    const poolKey = `${unitId}:${faction}`;
    const bucket = pooledUnitVisuals.get(poolKey);
    let visual: UnitVisual;
    if (bucket && bucket.length > 0) {
      visual = bucket.pop()!;
      totalPooledUnits = Math.max(0, totalPooledUnits - 1);
      visual.resetForPool?.({
        position: { x, y, z },
        heading,
        castShadow: opts.shadowsEnabled,
      });
    } else {
      visual = isMythicHeroId(unitId)
        ? createMythicUnitVisualAdapter(unitId, {
            position: { x, y, z },
            heading,
            castShadow: opts.shadowsEnabled,
            maxAnisotropy: opts.maxAnisotropy,
            faction,
          })
        : createUnitModel(unitId, {
            position: { x, y, z },
            heading,
            castShadow: opts.shadowsEnabled,
            maxAnisotropy: opts.maxAnisotropy,
            faction,
          });
    }
    visual.setAnimationState(animState, true);
    visual.group.scale.set(1, 1, 1);
    parentGroup.add(visual.group);
    return visual;
  };

  const releaseUnitVisual = (visual: UnitVisual) => {
    visual.group.parent?.remove(visual.group);
    if (!visual.resetForPool) {
      visual.dispose();
      return;
    }
    if (totalPooledUnits >= maxPooled) {
      let largestBucket: UnitVisual[] | null = null;
      for (const candidate of pooledUnitVisuals.values()) {
        if (candidate.length > (largestBucket?.length ?? 0)) {
          largestBucket = candidate;
        }
      }
      const evicted = largestBucket?.shift();
      if (evicted) {
        totalPooledUnits = Math.max(0, totalPooledUnits - 1);
        evicted.dispose();
      }
    }
    const poolKey = `${visual.id}:${visual.faction}`;
    let bucket = pooledUnitVisuals.get(poolKey);
    if (!bucket) {
      bucket = [];
      pooledUnitVisuals.set(poolKey, bucket);
    }
    bucket.push(visual);
    totalPooledUnits++;
  };

  const trackInitialPose = (uid: string, heading: number, x: number, z: number) => {
    unitSmoothedYaw.set(uid, heading);
    unitLastLogicalX.set(uid, x);
    unitLastLogicalZ.set(uid, z);
  };

  const clearUnitTracking = (uid: string) => {
    unitSmoothedYaw.delete(uid);
    unitLastLogicalX.delete(uid);
    unitLastLogicalZ.delete(uid);
  };

  const resolveUnitDisplayYaw = (
    uid: string,
    targetHeading: number,
    lx: number,
    lz: number,
    dt: number,
    forceSnap = false
  ): number => {
    const prevYaw = unitSmoothedYaw.get(uid);
    const prevX = unitLastLogicalX.get(uid);
    const prevZ = unitLastLogicalZ.get(uid);
    unitLastLogicalX.set(uid, lx);
    unitLastLogicalZ.set(uid, lz);
    const jumpedFar =
      prevX !== undefined &&
      prevZ !== undefined &&
      (lx - prevX) * (lx - prevX) + (lz - prevZ) * (lz - prevZ) > 100;
    if (
      prevYaw === undefined ||
      forceSnap ||
      jumpedFar ||
      opts.getInstantTransitions() ||
      opts.getReducedMotion()
    ) {
      unitSmoothedYaw.set(uid, targetHeading);
      return targetHeading;
    }
    const diff = Math.atan2(Math.sin(targetHeading - prevYaw), Math.cos(targetHeading - prevYaw));
    const yawAlpha = dt > 0 ? 1 - Math.exp(-16 * dt) : 1;
    const nextYaw = Math.abs(diff) < 0.003 ? targetHeading : prevYaw + diff * yawAlpha;
    unitSmoothedYaw.set(uid, nextYaw);
    return nextYaw;
  };

  const resetActiveBattleVisuals = () => {
    for (const visual of battleUnitVisuals.values()) {
      releaseUnitVisual(visual);
    }
    battleUnitVisuals.clear();
    for (const visual of dropZoneVisuals.values()) {
      releaseUnitVisual(visual);
    }
    dropZoneVisuals.clear();
    for (const eqVisual of toolFoodDropVisuals.values()) {
      eqVisual.group.parent?.remove(eqVisual.group);
      eqVisual.dispose();
    }
    toolFoodDropVisuals.clear();
    for (const bVisual of battleBuildingVisuals.values()) {
      opts.boardPivot.remove(bVisual.group);
      bVisual.dispose();
    }
    battleBuildingVisuals.clear();
    unitSmoothedYaw.clear();
    unitLastLogicalX.clear();
    unitLastLogicalZ.clear();
  };

  const disposeAll = () => {
    for (const visual of battleUnitVisuals.values()) {
      visual.dispose();
    }
    battleUnitVisuals.clear();
    for (const visual of dropZoneVisuals.values()) {
      visual.dispose();
    }
    dropZoneVisuals.clear();
    for (const eqVisual of toolFoodDropVisuals.values()) {
      eqVisual.group.parent?.remove(eqVisual.group);
      eqVisual.dispose();
    }
    toolFoodDropVisuals.clear();
    for (const bucket of pooledUnitVisuals.values()) {
      for (let i = 0; i < bucket.length; i++) {
        bucket[i].dispose();
      }
    }
    pooledUnitVisuals.clear();
    totalPooledUnits = 0;
    for (const bVisual of battleBuildingVisuals.values()) {
      bVisual.dispose();
    }
    battleBuildingVisuals.clear();
    unitSmoothedYaw.clear();
    unitLastLogicalX.clear();
    unitLastLogicalZ.clear();
  };

  return {
    battleUnitVisuals,
    dropZoneVisuals,
    toolFoodDropVisuals,
    battleBuildingVisuals,
    acquireUnitVisual,
    releaseUnitVisual,
    trackInitialPose,
    clearUnitTracking,
    resolveUnitDisplayYaw,
    resetActiveBattleVisuals,
    disposeAll,
  };
}
