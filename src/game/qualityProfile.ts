import type { QualityPreset } from './types';

export interface RenderQualityProfile {
  tier: QualityPreset;
  isLow: boolean;
  antialias: boolean;
  shadowsEnabled: boolean;
  crowdLodThreshold: number;
  batchBuildSize: number;
  getPixelRatio: (devicePixelRatio: number) => number;
  getHighLodBudget: (totalUnits: number) => number;
  getMedLodBudget: (totalUnits: number) => number;
  getShadowBudget: (totalUnits: number) => number;
}

/**
 * Resolves Low-High rendering & simulation tier rules with low coupling.
 * Software WebGL automatically enforces 'low' tier constraints for smooth frame pacing.
 */
export function resolveRenderQualityProfile(
  preset: QualityPreset | undefined,
  isSoftwareGl: boolean
): RenderQualityProfile {
  const tier: QualityPreset = isSoftwareGl || preset === 'low' ? 'low' : 'high';
  const isLow = tier === 'low';

  return {
    tier,
    isLow,
    antialias: !isLow,
    shadowsEnabled: !isLow,
    crowdLodThreshold: isLow ? 12 : 18,
    batchBuildSize: isLow ? 8 : 4,
    getPixelRatio: (devicePixelRatio: number) =>
      isLow ? 1 : Math.min(Math.max(1, devicePixelRatio || 1), 1.5),
    getHighLodBudget: (totalUnits: number) =>
      isLow ? 10 : totalUnits <= 34 ? 18 : 12,
    getMedLodBudget: (totalUnits: number) =>
      isLow ? 22 : totalUnits <= 34 ? 36 : 26,
    getShadowBudget: (totalUnits: number) =>
      isLow ? 0 : totalUnits <= 34 ? 18 : 12,
  };
}
