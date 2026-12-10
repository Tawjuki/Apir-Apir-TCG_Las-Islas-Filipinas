import type { VoxelSculptGrid } from '../mythics/voxelGrid';

/**
 * High-detail voxel grid resolution (0.033 world units per voxel, 4/3x finer than 0.044
 * and ~2.67x finer than the original 0.088 grid), enabling sculpted bevels, crisp rims,
 * separated ingredients, fuller grooves, and garnishes while preserving exact physical
 * world dimensions across Showcase, Drop Zones, and unit attachments.
 */
export const EQUIPMENT_CELL_SIZE = 0.033;

export interface FloatingEquipmentPart {
  grid: VoxelSculptGrid;
  pivot: [number, number, number];
  bobAmp?: number;
  bobFreq?: number;
  spinSpeed?: number;
  phaseOffset?: number;
}

export interface BuiltEquipmentParts {
  staticGrid: VoxelSculptGrid;
  floatParts?: FloatingEquipmentPart[];
  cellSize?: number;
}
