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
  assert.equal(high.shadowsEnabled, true);
  assert.equal(high.antialias, true);
  assert.equal(high.getPixelRatio(2), 1.5);
  assert.equal(high.getShadowBudget(24), 18);

  const low = resolveRenderQualityProfile('low', false);
  assert.equal(low.tier, 'low');
  assert.equal(low.isLow, true);
  assert.equal(low.shadowsEnabled, false);
  assert.equal(low.antialias, false);
  assert.equal(low.getPixelRatio(2), 1);
  assert.equal(low.getShadowBudget(24), 0);

  const softGl = resolveRenderQualityProfile('high', true);
  assert.equal(softGl.tier, 'low');
  assert.equal(softGl.isLow, true);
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
