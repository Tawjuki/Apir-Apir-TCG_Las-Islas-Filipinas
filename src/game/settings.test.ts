import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS, validateAndMergeSettings } from './settings';

test('validateAndMergeSettings clamps volume and preserves valid booleans', () => {
  const merged = validateAndMergeSettings({
    masterVolume: 150,
    sfxEnabled: false,
    reducedMotion: true,
    showCornerMarkers: true,
  });

  assert.equal(merged.masterVolume, 100);
  assert.equal(merged.sfxEnabled, false);
  assert.equal(merged.reducedMotion, true);
  assert.equal(merged.showCornerMarkers, true);
});

test('validateAndMergeSettings falls back cleanly on invalid input', () => {
  const fallback = validateAndMergeSettings(null);
  assert.deepEqual(fallback, DEFAULT_SETTINGS);
  assert.equal(DEFAULT_SETTINGS.showCornerMarkers, false);
});

test('validateAndMergeSettings trims and preserves preferredCameraId when non-empty', () => {
  const withCam = validateAndMergeSettings({ preferredCameraId: '  cam-123  ' });
  assert.equal(withCam.preferredCameraId, 'cam-123');

  const blankCam = validateAndMergeSettings({ preferredCameraId: '   ' });
  assert.equal(blankCam.preferredCameraId, undefined);
});

