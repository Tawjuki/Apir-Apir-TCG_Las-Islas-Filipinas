import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleLanes } from './lanes';
import {
  createLaneBattleState,
  createUnitEntity,
  finishPlayerPrep,
  stepLaneBattle,
} from './laneBattle';
import {
  applyOpponentMultiplayerPrepAndStartBattle,
  serializeLocalPlayerPrep,
} from './multiplayerSync';
import { resolveRenderQualityProfile } from './qualityProfile';
import { validateAndMergeSettings } from './settings';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

test('resolveRenderQualityProfile enforces low-high tiers and software GL fallback', () => {
  const high = resolveRenderQualityProfile('high', false);
  assert.equal(high.tier, 'high');
  assert.equal(high.isLow, false);
  assert.equal(high.isSoftwareGl, false);
  assert.equal(high.shadowsEnabled, true);
  assert.equal(high.shadowMapSize, 1024);
  assert.equal(high.antialias, true);
  assert.equal(high.equipmentQuality, 'high');
  assert.equal(high.arScanMaxDim, 640);
  assert.equal(high.enableDamping, true);
  assert.equal(high.enableShaderPrewarm, true);
  assert.equal(high.useFenceSyncPacing, false);
  assert.equal(high.instantTransitions, false);
  assert.equal(high.maxFrameDt, 0.05);
  assert.equal(high.crowdLodThreshold, 18);
  assert.equal(high.batchBuildSize, 4);
  assert.equal(high.getPixelRatio(2), 1.5);
  assert.equal(high.getMaxAnisotropy(8), 4);
  assert.equal(high.getHighLodBudget(24), 18);
  assert.equal(high.getHighLodBudget(40), 12);
  assert.equal(high.getMedLodBudget(24), 36);
  assert.equal(high.getMedLodBudget(40), 26);
  assert.equal(high.getShadowBudget(24), 18);
  assert.equal(high.getShadowBudget(40), 12);
  assert.equal(high.getEmissiveUpdateInterval(10, false), 0);
  assert.equal(high.getEmissiveUpdateInterval(24, false), 0.05);
  assert.equal(high.getEmissiveUpdateInterval(10, true), Infinity);
  assert.equal(high.getBuildingAnimInterval(10, false), 0);
  assert.equal(high.getBuildingAnimInterval(30, false), 0.05);
  assert.equal(high.getBuildingAnimInterval(10, true), Infinity);
  assert.equal(high.getTransitionDuration(0.45, 0.01, false), 0.45);
  assert.equal(high.getTransitionDuration(0.45, 0.01, true), 0.01);

  const low = resolveRenderQualityProfile('low', false);
  assert.equal(low.tier, 'low');
  assert.equal(low.isLow, true);
  assert.equal(low.isSoftwareGl, false);
  assert.equal(low.shadowsEnabled, false);
  assert.equal(low.shadowMapSize, 0);
  assert.equal(low.antialias, false);
  assert.equal(low.equipmentQuality, 'low');
  assert.equal(low.arScanMaxDim, 480);
  assert.equal(low.enableDamping, false);
  assert.equal(low.enableShaderPrewarm, false);
  assert.equal(low.useFenceSyncPacing, false);
  assert.equal(low.instantTransitions, false);
  assert.equal(low.maxFrameDt, 0.05);
  assert.equal(low.crowdLodThreshold, 6);
  assert.equal(low.batchBuildSize, 8);
  assert.equal(low.getPixelRatio(2), 1);
  assert.equal(low.getMaxAnisotropy(8), 1);
  assert.equal(low.getHighLodBudget(24), 6);
  assert.equal(low.getMedLodBudget(24), 16);
  assert.equal(low.getShadowBudget(24), 0);
  assert.equal(low.getEmissiveUpdateInterval(4, false), 0.05);
  assert.equal(low.getBuildingAnimInterval(4, false), 0.05);
  assert.equal(low.getTransitionDuration(0.45, 0.01, false), 0.45);

  const softGl = resolveRenderQualityProfile('high', true);
  assert.equal(softGl.tier, 'low');
  assert.equal(softGl.isLow, true);
  assert.equal(softGl.isSoftwareGl, true);
  assert.equal(softGl.useFenceSyncPacing, true);
  assert.equal(softGl.instantTransitions, true);
  assert.equal(softGl.maxFrameDt, 0.12);
  assert.equal(softGl.getTransitionDuration(0.45, 0.01, false), 0.01);
});

test('validateAndMergeSettings preserves low and high qualityPreset values', () => {
  assert.equal(validateAndMergeSettings({ qualityPreset: 'low' }).qualityPreset, 'low');
  assert.equal(validateAndMergeSettings({ qualityPreset: 'high' }).qualityPreset, 'high');
  assert.equal(validateAndMergeSettings({ qualityPreset: 'invalid' }).qualityPreset, 'high');
});

test('multiplayer battle skips AI auto-spawning and syncs mirrored remote opponent units', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const hostState = createLaneBattleState(lanes, undefined, { isMultiplayer: true });

  const localUnit = createUnitEntity(hostState, 'magsasaka', 'allies', 0, -40, -6);
  hostState.units.push(localUnit);

  const prepRes = finishPlayerPrep(hostState);
  assert.equal(prepRes.ok, true);
  assert.equal(hostState.phase, 'ai_prep');

  // Stepping while waiting for remote player must NOT spawn Systema AI bots
  const waitEvents = stepLaneBattle(hostState, 5.0);
  assert.equal(hostState.phase, 'ai_prep');
  assert.equal(waitEvents.spawnedUnits.length, 0);
  assert.equal(
    hostState.units.filter((u) => u.faction === 'systema').length,
    0
  );

  const guestLanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const guestState = createLaneBattleState(guestLanes, undefined, { isMultiplayer: true });
  const guestUnit = createUnitEntity(guestState, 'kapre', 'allies', 1, -44, 6);
  guestState.units.push(guestUnit);

  const guestPrep = serializeLocalPlayerPrep(guestState, 'guest_uid');
  assert.equal(guestPrep.units.length, 1);

  const spawnedOnHost = applyOpponentMultiplayerPrepAndStartBattle(
    hostState,
    guestPrep,
    'host_uid',
    'host_uid'
  );
  assert.equal(hostState.phase, 'battle');
  assert.equal(hostState.activeAttacker, 'allies');
  assert.ok(spawnedOnHost.some((u) => u.faction === 'systema' && u.unitId === 'kapre'));
});
