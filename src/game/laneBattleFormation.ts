import { getLaneAtPosition, type BattleLane, type LaneIndex } from './lanes';
import { isNoncombatantMaker, type UnitCombatState } from './skills';
import type { UnitFaction } from './units';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';
import {
  ZONE_CENTER_X,
  clampToDeploymentSafeBounds,
  getBattleLaneGroundY,
} from './laneBattleGeometry';
import type { PlayableCardClassKey, PlayableUnitId } from './mythicHeroes';

export const DROP_ZONE_SECTION_COUNT = 4;
export const DROP_ZONE_SLOTS_PER_SECTION = 4;
export const DROP_ZONE_TOTAL_SLOTS = DROP_ZONE_SECTION_COUNT * DROP_ZONE_SLOTS_PER_SECTION;

export type SquadFormationId =
  | 'three_front_one_back'
  | 'one_front_three_back'
  | 'two_front_two_back'
  | 'horizontal_line'
  | 'vertical_line'
  | 'diamond';

export interface SquadFormationOption {
  id: SquadFormationId;
  label: string;
  shortLabel: string;
}

export const SQUAD_FORMATION_OPTIONS: readonly SquadFormationOption[] = [
  { id: 'three_front_one_back', shortLabel: '3-1', label: '3 Front / 1 Back' },
  { id: 'one_front_three_back', shortLabel: '1-3', label: '1 Front / 3 Back' },
  { id: 'two_front_two_back', shortLabel: '2-2', label: '2 Front / 2 Back' },
  { id: 'horizontal_line', shortLabel: 'H-Line', label: 'Horizontal Line' },
  { id: 'vertical_line', shortLabel: 'V-Line', label: 'Vertical Line' },
  { id: 'diamond', shortLabel: 'Diamond', label: 'Diamond Formation' },
];

export const DEFAULT_SQUAD_FORMATION: SquadFormationId = 'two_front_two_back';

export interface FormationPreviewPad {
  x: number;
  z: number;
  isNextSpawn: boolean;
}

export interface FormationMoveRecord {
  uid: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

export interface FormationUnitLike {
  uid: string;
  unitId: PlayableUnitId;
  faction: UnitFaction;
  unitClass: PlayableCardClassKey;
  hp: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  laneIndex: LaneIndex;
  startX: number;
  startY: number;
  startZ: number;
  startHeading: number;
  startLaneIndex: LaneIndex;
  squadSectionIndex?: number | null;
  squadSlotIndex?: number | null;
  manuallyPlaced?: boolean;
  combat: UnitCombatState;
}

// Equal symmetric spacing inside usable PLAYER_DEPLOYMENT_ZONE (x in [-60.0, -28.3], center -44.15; z in [-10.67, 10.67], center 0)
const SECTION_COLUMN_CENTERS_X = [-31.1, -39.8, -48.5, -57.2] as const;
const LINE_COLS_X = [-29.45, -39.25, -49.05, -58.85] as const;
const VLINE_Z = [-9.0, -3.0, 3.0, 9.0] as const;
const HLINE_ROW_Z = [-3.0, 3.0, -9.0, 9.0] as const;
const TWO_ROW_Z = [-6.3, 6.3] as const;
const THREE_ROW_Z = [-8.4, 0, 8.4] as const;
const DIAMOND_WING_Z = [-7.8, 7.8] as const;

export function getFormationSlotCoordinates(
  formation: SquadFormationId,
  sectionIndex: number,
  slotIndex: number
): { x: number; z: number } {
  const sec =
    ((Math.floor(sectionIndex) % DROP_ZONE_SECTION_COUNT) + DROP_ZONE_SECTION_COUNT) %
    DROP_ZONE_SECTION_COUNT;
  const sl =
    ((Math.floor(slotIndex) % DROP_ZONE_SLOTS_PER_SECTION) + DROP_ZONE_SLOTS_PER_SECTION) %
    DROP_ZONE_SLOTS_PER_SECTION;

  let rawX: number = ZONE_CENTER_X;
  let rawZ = 0;

  if (formation === 'horizontal_line') {
    rawX = LINE_COLS_X[sl];
    rawZ = HLINE_ROW_Z[sec];
  } else if (formation === 'vertical_line') {
    rawX = LINE_COLS_X[sec];
    rawZ = VLINE_Z[sl];
  } else if (formation === 'three_front_one_back') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl < 3) {
      rawX = cx + 2.15;
      rawZ = THREE_ROW_Z[sl];
    } else {
      rawX = cx - 2.15;
      rawZ = 0;
    }
  } else if (formation === 'one_front_three_back') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl === 0) {
      rawX = cx + 2.15;
      rawZ = 0;
    } else {
      rawX = cx - 2.15;
      rawZ = THREE_ROW_Z[sl - 1];
    }
  } else if (formation === 'diamond') {
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    if (sl === 0) {
      rawX = cx + 2.15;
      rawZ = 0;
    } else if (sl === 1 || sl === 2) {
      rawX = cx;
      rawZ = DIAMOND_WING_Z[sl - 1];
    } else {
      rawX = cx - 2.15;
      rawZ = 0;
    }
  } else {
    // 'two_front_two_back'
    const cx = SECTION_COLUMN_CENTERS_X[sec];
    rawX = sl < 2 ? cx + 2.15 : cx - 2.15;
    rawZ = TWO_ROW_Z[sl % 2];
  }

  return clampToDeploymentSafeBounds(rawX, rawZ);
}

/**
 * Computes evenly distributed, center-balanced formation positions across the entire
 * PLAYER_DEPLOYMENT_ZONE for any active army size N (1..16+).
 */
export function getBalancedArmyFormationTargets(
  formation: SquadFormationId,
  totalCount: number
): Array<{ x: number; z: number }> {
  const n = Math.max(0, Math.floor(totalCount));
  if (n === 0) return [];

  const capped = Math.min(n, DROP_ZONE_TOTAL_SLOTS);
  const groupCount = Math.ceil(capped / DROP_ZONE_SLOTS_PER_SECTION);
  const baseSize = Math.floor(capped / groupCount);
  const extraCount = capped % groupCount;

  const colCentersByCount: Record<number, readonly number[]> = {
    1: [ZONE_CENTER_X],
    2: [-36.2, -52.1],
    3: [-32.65, ZONE_CENTER_X, -55.65],
    4: SECTION_COLUMN_CENTERS_X,
  };
  const vlineColsByCount: Record<number, readonly number[]> = {
    1: [ZONE_CENTER_X],
    2: [-36.2, -52.1],
    3: [-32.65, ZONE_CENTER_X, -55.65],
    4: LINE_COLS_X,
  };
  const hlineRowsByCount: Record<number, readonly number[]> = {
    1: [0],
    2: [-5.3, 5.3],
    3: [-8.0, 0, 8.0],
    4: HLINE_ROW_Z,
  };
  const halfDepthByCount: Record<number, number> = {
    1: 7.95,
    2: 3.6,
    3: 2.6,
    4: 2.15,
  };
  const diamondHalfByCount: Record<number, number> = {
    1: 10.65,
    2: 3.8,
    3: 2.6,
    4: 2.15,
  };

  const hlineCols2 = [-34.35, -53.95] as const;
  const hlineCols3 = [-31.1, ZONE_CENTER_X, -57.2] as const;

  const cols = colCentersByCount[groupCount] ?? SECTION_COLUMN_CENTERS_X;
  const vlineCols = vlineColsByCount[groupCount] ?? LINE_COLS_X;
  const hlineRows = hlineRowsByCount[groupCount] ?? HLINE_ROW_Z;
  const halfX = halfDepthByCount[groupCount] ?? 2.15;
  const diamondHalfX = diamondHalfByCount[groupCount] ?? 2.15;

  const targets: Array<{ x: number; z: number }> = [];

  for (let g = 0; g < groupCount; g++) {
    const k = baseSize + (g < extraCount ? 1 : 0);
    const cx = cols[g] ?? ZONE_CENTER_X;
    const vx = vlineCols[g] ?? ZONE_CENTER_X;
    const hz = hlineRows[g] ?? 0;

    for (let j = 0; j < k; j++) {
      let rawX: number = cx;
      let rawZ = 0;

      if (k === 1) {
        rawX =
          formation === 'horizontal_line'
            ? ZONE_CENTER_X
            : formation === 'vertical_line'
              ? vx
              : cx;
        rawZ = formation === 'horizontal_line' ? hz : 0;
      } else if (k === 2) {
        if (formation === 'horizontal_line') {
          rawX = hlineCols2[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = TWO_ROW_Z[j];
        } else if (formation === 'two_front_two_back') {
          rawX = cx;
          rawZ = TWO_ROW_Z[j];
        } else if (formation === 'diamond') {
          rawX = cx + (j === 0 ? diamondHalfX : -diamondHalfX);
          rawZ = 0;
        } else {
          rawX = cx + (j === 0 ? halfX : -halfX);
          rawZ = 0;
        }
      } else if (k === 3) {
        if (formation === 'horizontal_line') {
          rawX = hlineCols3[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = THREE_ROW_Z[j];
        } else if (formation === 'three_front_one_back') {
          if (j < 2) {
            rawX = cx + halfX;
            rawZ = TWO_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        } else if (formation === 'one_front_three_back') {
          if (j === 0) {
            rawX = cx + halfX;
            rawZ = 0;
          } else {
            rawX = cx - halfX;
            rawZ = TWO_ROW_Z[j - 1];
          }
        } else if (formation === 'diamond') {
          if (j === 0) {
            rawX = cx + diamondHalfX;
            rawZ = 0;
          } else {
            rawX = cx - diamondHalfX;
            rawZ = DIAMOND_WING_Z[j - 1];
          }
        } else {
          if (j < 2) {
            rawX = cx + halfX;
            rawZ = TWO_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        }
      } else {
        if (formation === 'horizontal_line') {
          rawX = LINE_COLS_X[j];
          rawZ = hz;
        } else if (formation === 'vertical_line') {
          rawX = vx;
          rawZ = VLINE_Z[j];
        } else if (formation === 'three_front_one_back') {
          if (j < 3) {
            rawX = cx + halfX;
            rawZ = THREE_ROW_Z[j];
          } else {
            rawX = cx - halfX;
            rawZ = 0;
          }
        } else if (formation === 'one_front_three_back') {
          if (j === 0) {
            rawX = cx + halfX;
            rawZ = 0;
          } else {
            rawX = cx - halfX;
            rawZ = THREE_ROW_Z[j - 1];
          }
        } else if (formation === 'diamond') {
          if (j === 0) {
            rawX = cx + diamondHalfX;
            rawZ = 0;
          } else if (j === 1 || j === 2) {
            rawX = cx;
            rawZ = DIAMOND_WING_Z[j - 1];
          } else {
            rawX = cx - diamondHalfX;
            rawZ = 0;
          }
        } else {
          rawX = j < 2 ? cx + halfX : cx - halfX;
          rawZ = TWO_ROW_Z[j % 2];
        }
      }

      targets.push(clampToDeploymentSafeBounds(rawX, rawZ));
    }
  }

  for (let extra = DROP_ZONE_TOTAL_SLOTS; extra < n; extra++) {
    const anchor = targets[extra % targets.length];
    const ring = Math.floor(extra / DROP_ZONE_TOTAL_SLOTS);
    const angle = ((extra % 8) / 8) * Math.PI * 2 + 0.4;
    targets.push(
      clampToDeploymentSafeBounds(
        anchor.x + Math.cos(angle) * (2.6 + ring * 1.4),
        anchor.z + Math.sin(angle) * (2.6 + ring * 1.4)
      )
    );
  }

  return targets;
}

/**
 * Returns upcoming unplaced spawn preview pads aligned with the active balanced formation.
 */
export function previewFormationSpawnPads(
  state: { units: readonly FormationUnitLike[]; activeFormation: SquadFormationId },
  includeNextWhenOverFour: boolean
): FormationPreviewPad[] {
  const allies = state.units.filter(
    (u) =>
      u.faction === 'allies' &&
      u.hp > 0 &&
      u.squadSectionIndex !== 4 &&
      !u.combat.isDuwendeGuard &&
      !isNoncombatantMaker(u)
  );
  if (allies.length >= DROP_ZONE_TOTAL_SLOTS) {
    return [];
  }

  if (allies.length === 0) {
    const fourTargets = getBalancedArmyFormationTargets(state.activeFormation, 4);
    return fourTargets.map((pt, idx) => ({
      x: pt.x,
      z: pt.z,
      isNextSpawn: idx === 0,
    }));
  }

  if (allies.length < 4) {
    const fourTargets = getBalancedArmyFormationTargets(state.activeFormation, 4);
    const unused = fourTargets.filter((pt) =>
      allies.every((u) => Math.hypot(u.x - pt.x, u.z - pt.z) >= 2.2)
    );
    const needed = 4 - allies.length;
    const picked = unused.slice(0, needed);
    return picked.map((pt, idx) => ({
      x: pt.x,
      z: pt.z,
      isNextSpawn: idx === 0,
    }));
  }

  if (!includeNextWhenOverFour) {
    return [];
  }

  const nextTotal = Math.min(DROP_ZONE_TOTAL_SLOTS, allies.length + 1);
  const nextTargets = getBalancedArmyFormationTargets(state.activeFormation, nextTotal);
  const nextCandidate = nextTargets[nextTargets.length - 1];
  return nextCandidate ? [{ x: nextCandidate.x, z: nextCandidate.z, isNextSpawn: true }] : [];
}

export function resolveClearDeploymentCoord(
  tx: number,
  tz: number,
  occupiedCoords: ReadonlyArray<{ x: number; z: number }>,
  minDist = 1.95
): { x: number; z: number } {
  if (occupiedCoords.every((c) => Math.hypot(c.x - tx, c.z - tz) >= minDist)) {
    return clampToDeploymentSafeBounds(tx, tz);
  }
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;
  for (let ring = 1; ring <= 5; ring++) {
    const rad = 2.2 + (ring - 1) * 1.6;
    const steps = 6 + ring * 2;
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2;
      const cx = Math.max(minX, Math.min(maxX, tx + Math.cos(ang) * rad));
      const cz = Math.max(minZ, Math.min(maxZ, tz + Math.sin(ang) * rad));
      if (occupiedCoords.every((c) => Math.hypot(c.x - cx, c.z - cz) >= minDist)) {
        return { x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)) };
      }
    }
  }
  return clampToDeploymentSafeBounds(tx, tz);
}

export function getSortedFormationOrder<T extends Pick<FormationUnitLike, 'squadSectionIndex' | 'squadSlotIndex'>>(
  units: readonly T[]
): T[] {
  return [...units]
    .map((u, originalIdx) => ({ u, originalIdx }))
    .sort((a, b) => {
      const keyA =
        (a.u.squadSectionIndex ?? DROP_ZONE_SECTION_COUNT) * DROP_ZONE_SLOTS_PER_SECTION +
        (a.u.squadSlotIndex ?? DROP_ZONE_SLOTS_PER_SECTION);
      const keyB =
        (b.u.squadSectionIndex ?? DROP_ZONE_SECTION_COUNT) * DROP_ZONE_SLOTS_PER_SECTION +
        (b.u.squadSlotIndex ?? DROP_ZONE_SLOTS_PER_SECTION);
      if (keyA !== keyB) return keyA - keyB;
      return a.originalIdx - b.originalIdx;
    })
    .map((entry) => entry.u);
}

export function applyBalancedFormationToUnitList(
  units: FormationUnitLike[],
  lanes: readonly BattleLane[],
  formation: SquadFormationId,
  recordMoves: boolean,
  respectManualPlacement: boolean
): FormationMoveRecord[] {
  const allies = units.filter(
    (u) =>
      u.faction === 'allies' &&
      u.hp > 0 &&
      u.squadSectionIndex !== 4 &&
      !u.combat.isDuwendeGuard &&
      !isNoncombatantMaker(u)
  );
  if (allies.length === 0) return [];

  if (!respectManualPlacement) {
    for (let i = 0; i < allies.length; i++) {
      allies[i].manuallyPlaced = false;
    }
  }

  const fixedUnits = allies.filter((u) => Boolean(u.manuallyPlaced));
  const formationUnits = getSortedFormationOrder(allies.filter((u) => !u.manuallyPlaced));
  const targets = getBalancedArmyFormationTargets(formation, formationUnits.length);

  const usedCoords: Array<{ x: number; z: number }> = fixedUnits.map((u) => ({
    x: u.x,
    z: u.z,
  }));
  const moved: FormationMoveRecord[] = [];

  for (let idx = 0; idx < formationUnits.length; idx++) {
    const u = formationUnits[idx];
    const prevX = u.x;
    const prevZ = u.z;
    const target = targets[idx] ?? { x: ZONE_CENTER_X, z: 0 };
    const resolved = resolveClearDeploymentCoord(target.x, target.z, usedCoords, 1.95);
    usedCoords.push(resolved);
    u.x = resolved.x;
    u.z = resolved.z;
    u.y = getBattleLaneGroundY(u.x, u.z);
    u.heading = Math.PI / 2;
    const lane = getLaneAtPosition(lanes, u.x, u.z);
    if (lane && (lane.laneIndex === 0 || lane.laneIndex === 1 || lane.laneIndex === 2)) {
      u.laneIndex = lane.laneIndex;
    }
    u.startX = u.x;
    u.startY = u.y;
    u.startZ = u.z;
    u.startHeading = u.heading;
    u.startLaneIndex = u.laneIndex;
    if (
      recordMoves &&
      (Math.abs(resolved.x - prevX) > 0.01 || Math.abs(resolved.z - prevZ) > 0.01)
    ) {
      moved.push({
        uid: u.uid,
        fromX: prevX,
        fromZ: prevZ,
        toX: resolved.x,
        toZ: resolved.z,
      });
    }
  }

  return moved;
}
