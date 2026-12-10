import type { QualityPreset } from './types';

export interface RenderQualityProfile {
  tier: QualityPreset;
  isLow: boolean;
  isSoftwareGl: boolean;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  equipmentQuality: QualityPreset;
  arScanMaxDim: number;
  enableDamping: boolean;
  enableShaderPrewarm: boolean;
  useFenceSyncPacing: boolean;
  instantTransitions: boolean;
  maxFrameDt: number;
  crowdLodThreshold: number;
  batchBuildSize: number;
  getPixelRatio: (devicePixelRatio: number) => number;
  getMaxAnisotropy: (deviceMaxAnisotropy: number) => number;
  getHighLodBudget: (totalUnits: number) => number;
  getMedLodBudget: (totalUnits: number) => number;
  getShadowBudget: (totalUnits: number) => number;
  getEmissiveUpdateInterval: (totalUnits: number, reducedMotion: boolean) => number;
  getBuildingAnimInterval: (totalUnits: number, reducedMotion: boolean) => number;
  getTransitionDuration: (
    normalSec: number,
    instantSec?: number,
    reducedMotion?: boolean
  ) => number;
}

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL renderers (SwiftShader/llvmpipe/softpipe) once per session
 * so 3D views do not repeatedly create & lose temporary WebGL2 contexts.
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    return true;
  }
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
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
    isSoftwareGl,
    antialias: !isLow,
    shadowsEnabled: !isLow,
    shadowMapSize: isLow ? 0 : 1024,
    equipmentQuality: tier,
    arScanMaxDim: isLow ? 480 : 640,
    enableDamping: !isLow,
    enableShaderPrewarm: !isLow,
    useFenceSyncPacing: isSoftwareGl,
    instantTransitions: isSoftwareGl,
    maxFrameDt: isSoftwareGl ? 0.12 : 0.05,
    crowdLodThreshold: isLow ? 6 : 18,
    batchBuildSize: isLow ? 8 : 4,
    getPixelRatio: (devicePixelRatio: number) =>
      isLow ? 1 : Math.min(Math.max(1, devicePixelRatio || 1), 1.5),
    getMaxAnisotropy: (deviceMaxAnisotropy: number) =>
      isLow ? 1 : Math.min(Math.max(1, deviceMaxAnisotropy || 1), 4),
    getHighLodBudget: (totalUnits: number) =>
      isLow ? 6 : totalUnits <= 34 ? 18 : 12,
    getMedLodBudget: (totalUnits: number) =>
      isLow ? 16 : totalUnits <= 34 ? 36 : 26,
    getShadowBudget: (totalUnits: number) =>
      isLow ? 0 : totalUnits <= 34 ? 18 : 12,
    getEmissiveUpdateInterval: (totalUnits: number, reducedMotion: boolean) =>
      reducedMotion ? Infinity : isLow || totalUnits > 20 ? 0.05 : 0,
    getBuildingAnimInterval: (totalUnits: number, reducedMotion: boolean) =>
      reducedMotion ? Infinity : isLow || totalUnits > 24 ? 0.05 : 0,
    getTransitionDuration: (
      normalSec: number,
      instantSec = 0.01,
      reducedMotion = false
    ) => (isSoftwareGl || reducedMotion ? instantSec : normalSec),
  };
}

export function resolveRenderQuality(preset?: QualityPreset): RenderQualityProfile {
  return resolveRenderQualityProfile(preset, detectSoftwareGl());
}
