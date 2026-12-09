import type { GameSettings } from './types';

export const SETTINGS_STORAGE_KEY = 'apir_apir_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 65,
  sfxEnabled: true,
  reducedMotion: false,
  qualityPreset: 'high',
  showCornerMarkers: false,
};

export function validateAndMergeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const masterVolume =
    typeof obj.masterVolume === 'number' && Number.isFinite(obj.masterVolume)
      ? Math.max(0, Math.min(100, Math.round(obj.masterVolume)))
      : DEFAULT_SETTINGS.masterVolume;

  const sfxEnabled =
    typeof obj.sfxEnabled === 'boolean' ? obj.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled;

  const reducedMotion =
    typeof obj.reducedMotion === 'boolean' ? obj.reducedMotion : DEFAULT_SETTINGS.reducedMotion;

  const qualityPreset =
    obj.qualityPreset === 'low' || obj.qualityPreset === 'high'
      ? obj.qualityPreset
      : DEFAULT_SETTINGS.qualityPreset;

  const showCornerMarkers =
    typeof obj.showCornerMarkers === 'boolean'
      ? obj.showCornerMarkers
      : DEFAULT_SETTINGS.showCornerMarkers;

  const preferredCameraId =
    typeof obj.preferredCameraId === 'string' && obj.preferredCameraId.trim().length > 0
      ? obj.preferredCameraId.trim()
      : undefined;

  return {
    masterVolume,
    sfxEnabled,
    reducedMotion,
    qualityPreset,
    showCornerMarkers,
    ...(preferredCameraId ? { preferredCameraId } : {}),
  };
}

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return validateAndMergeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): GameSettings {
  const sanitized = validateAndMergeSettings(settings);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
    }
  } catch {
    // Ignore storage quota errors
  }
  return sanitized;
}
