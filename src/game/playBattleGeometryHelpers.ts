import type { LaneBattleState, LaneUnitEntity } from './laneBattle';
import { TAN_HALF_FOV } from './playSceneHelpers';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

export function getPhygitalSlotAreaCamY(viewW: number, viewH: number): number {
  const aspect = Math.max(0.5, viewW / Math.max(1, viewH));
  const distZ = 85.5 / 0.88 / (2 * TAN_HALF_FOV);
  const distX = 111.0 / 0.88 / (2 * TAN_HALF_FOV * aspect);
  return -20.7 + Math.max(distZ, distX);
}

export function clampWestDeploymentCoords(
  x: number,
  z: number,
  marginMinX = 2,
  marginMaxX = 1.5,
  marginZ = 2
): [number, number] {
  const cx = Math.min(
    PLAYER_DEPLOYMENT_ZONE.maxX - marginMaxX,
    Math.max(PLAYER_DEPLOYMENT_ZONE.minX + marginMinX, x)
  );
  const cz = Math.min(
    PLAYER_DEPLOYMENT_ZONE.maxZ - marginZ,
    Math.max(PLAYER_DEPLOYMENT_ZONE.minZ + marginZ, z)
  );
  return [cx, cz];
}

export function findNearestBattleUnit(
  unitLists: ReadonlyArray<readonly LaneUnitEntity[]>,
  worldX: number,
  worldZ: number,
  maxRadius: number,
  predicate: (unit: LaneUnitEntity) => boolean
): LaneUnitEntity | null {
  let best: LaneUnitEntity | null = null;
  let bestDistSq = maxRadius * maxRadius;
  for (const list of unitLists) {
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!predicate(u)) continue;
      const dx = u.x - worldX;
      const dz = u.z - worldZ;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = u;
      }
    }
  }
  return best;
}

export function resolveTargetIslandColForSlot(
  sectionIndex: number,
  slotIndex?: number
): number | null {
  if (sectionIndex < 3) return sectionIndex;
  if (sectionIndex >= 5) return sectionIndex - 5;
  if (slotIndex !== undefined && slotIndex < 3) return slotIndex;
  return null;
}

export function computeQuickHudSignature(battleState: LaneBattleState): string {
  let aAlive = 0;
  let eAlive = 0;
  let equipCount = 0;
  for (let i = 0; i < battleState.units.length; i++) {
    const u = battleState.units[i];
    if (u.hp > 0) {
      if (u.faction === 'allies') aAlive++;
      else eAlive++;
      if (u.equippedItemId) equipCount++;
    }
  }
  const tfSig = battleState.toolFoodSlots.map((s) => s.unitId ?? '').join('.');
  return `${battleState.phase}|${battleState.outcome}|${battleState.round}|${Math.ceil(
    battleState.prepTimer
  )}|${battleState.pendingBuffChoices ? Math.ceil(battleState.buffDraftTimer) : -1}|${Math.floor(
    battleState.pearls
  )}|${battleState.playerHp}:${battleState.enemyHp}|${Math.round(
    battleState.westKeepHp
  )}|${Math.round(battleState.eastKeepHp)}|${aAlive}:${eAlive}|eq:${equipCount}|tf:${tfSig}|${
    battleState.cardBox.length
  }|${battleState.hand.join(',')}|${battleState.activeWestIsland}|${
    battleState.activeEastIsland
  }|${battleState.activeFormation}`;
}
