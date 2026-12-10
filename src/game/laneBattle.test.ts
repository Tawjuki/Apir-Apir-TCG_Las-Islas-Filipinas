import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { RoguelikeBuffModal } from '../components/RoguelikeBuffModal';
import { PlayBattleHud } from '../components/play/PlayBattleHud';
import { buildVoxelCardGeometryByClass, VOXEL_CARD_CLASS_STYLES } from './voxelCard';
import {
  AI_PREP_DURATION_SEC,
  BASE_TURN_PEARL_GRANT,
  BATTLE_DECK_SIZE,
  BATTLE_HAND_SIZE,
  BUFF_DRAFT_DURATION_SEC,
  BUILDING_TURN_PEARL_BONUS,
  DEFAULT_BATTLE_DECK,
  DROP_ZONE_SECTION_COUNT,
  DROP_ZONE_SLOTS_PER_SECTION,
  DROP_ZONE_TOTAL_SLOTS,
  KEEP_MAX_HP,
  MAX_CARD_BOX_SIZE,
  MAX_COMBAT_UNITS_DEPLOYED,
  MAX_MYTHIC_UNITS_DEPLOYED,
  MAX_PEARLS,
  MAX_UNITS_PER_COMBAT_TYPE,
  PLAYER_MAP_SPAWN_POINTS,
  PLAYER_MAX_HP,
  PLAYER_PREP_DURATION_SEC,
  ROUND_CARD_BOX_GRANT,
  SHOP_SLOT_COUNT,
  SQUAD_FORMATION_OPTIONS,
  STARTING_CARD_BOX_COUNT,
  STARTING_PEARLS,
  createLaneBattleState,
  createUnitEntity,
  deployDropZoneSlotUnit,
  deployHandCard,
  deployHandCardDirectToMap,
  drawCardFromBox,
  dropHandCardToZone,
  finishPlayerPrep,
  getBalancedArmyFormationTargets,
  getBattleLaneGroundY,
  getBuiltSlotCount,
  getDropZoneSlot,
  getEffectiveUnitCost,
  getFactionCombatUnitCounts,
  getFormationSlotCoordinates,
  getLaneBattleHudSnapshot,
  getMakerBuildingId,
  isUnitInRiverWater,
  placeMakerCardInSlot,
  previewFormationSpawnPads,
  putCardInSlotAndSpawnToMap,
  repositionPlayerUnitInZone,
  selectRoguelikeBuff,
  setDeckSlotUnit,
  setSquadFormation,
  stepLaneBattle,
  switchPlayerIsland,
} from './laneBattle';
import {
  DROP_ZONE_LOCAL_HALF_Z,
  DROP_ZONE_LOCAL_MAX_X,
  DROP_ZONE_LOCAL_MIN_X,
  LANDSCAPE_OUTLINE_HEIGHT_X,
  PORTRAIT_OUTLINE_HEIGHT_X,
  PORTRAIT_OUTLINE_WIDTH_Z,
  createCardDropZone3D,
} from './cardDropZone3d';
import { CARD_BOX_LOCAL_X, CARD_BOX_LOCAL_Z, createCardBox3D } from './cardBox3d';
import { CARD_RACK_LOCAL_X, CARD_RACK_LOCAL_Z, CARD_RACK_SLOT_COUNT, createCardRack3D } from './cardRack3d';
import {
  BATTLE_BOARD_YAW,
  BATTLE_BUILDING_CAM_POS,
  BATTLE_BUILDING_LOOK_AT,
  BOARD_TURN_DURATION,
  CARD_TRAY_Z_OFFSET,
  CLOUD_TRANSITION_CLOSE_SEC,
  CLOUD_TRANSITION_HOLD_SEC,
  CLOUD_TRANSITION_TOTAL_SEC,
  DEFAULT_CAMERA_Y,
  DEFAULT_CAMERA_Z,
  PREP_BOARD_YAW,
  PREP_DECK_CAM_POS,
  PREP_DECK_LOOK_AT,
  PREP_DEFAULT_CAMERA_Y,
  PREP_DEFAULT_CAMERA_Z,
  PREP_PITCH_RATIO,
  TABLE_PITCH_RATIO,
  clampPlayCameraState,
  evaluateCloudTransition,
  isBattlePostRotationCameraActive,
} from './playSceneHelpers';
import { getRoguelikeBuffDefinition } from './roguelikeBuffs';
import { DEFAULT_PLAYER_DECK, deriveBattleSetupFromPlayerDeck } from './deck';
import { isMythicHeroId } from './mythicHeroes';
import { completeBuildingInSlot, createBattleLanes } from './lanes';
import {
  BRIDGE_HALF_SPAN_X,
  BRIDGE_LANE_CENTERS_Z,
  DEPLOYMENT_GROUND_Y,
  ISLAND_WEST_MAX_X,
  ISLAND_WEST_MIN_X,
  PLAYER_DEPLOYMENT_ZONE,
  PLAYER_ISLAND_COUNT,
} from './voxelWorld';

test('lane battle begins in Round 1 player_prep with 60s clock, zero buffs, and 8-card deck split 5 hand / 3 cardBox', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  const hud = getLaneBattleHudSnapshot(state);

  assert.equal(state.units.length, 0);
  assert.equal(state.deck.length, BATTLE_DECK_SIZE);
  assert.equal(new Set(state.deck).size, BATTLE_DECK_SIZE);
  assert.equal(state.hand.length, BATTLE_HAND_SIZE);
  assert.equal(state.cardBox.length, STARTING_CARD_BOX_COUNT);
  assert.equal(state.queue.length, 0);
  assert.equal(hud.cardBoxCount, STARTING_CARD_BOX_COUNT);
  assert.equal(hud.roundCardGrant, ROUND_CARD_BOX_GRANT);
  assert.equal(hud.pearls, STARTING_PEARLS);
  assert.equal(hud.turnPearlGrant, BASE_TURN_PEARL_GRANT);
  assert.equal(hud.westKeepHp, KEEP_MAX_HP);
  assert.equal(hud.eastKeepHp, KEEP_MAX_HP);
  assert.equal(hud.builtCount, 0);
  assert.equal(hud.outcome, 'ongoing');
  assert.equal(hud.round, 1);
  assert.equal(hud.phase, 'player_prep');
  assert.equal(hud.prepSecLeft, PLAYER_PREP_DURATION_SEC);
  assert.equal(hud.pendingBuffChoices, null);

  for (const lane of lanes) {
    assert.equal(lane.buildingSlots.length, 1);
    for (const slot of lane.buildingSlots) {
      assert.equal(slot.status, 'empty');
      assert.equal(slot.buildingVisibleOnMap, false);
    }
  }
});

test('deployHandCard spends Pearls, leaves hand slot empty without auto-refill, clamps West island bounds, and locks outside player_prep', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  const card0 = state.hand[0]!;
  const initialBoxCount = state.cardBox.length;

  const deployed = deployHandCard(state, 0, 0, -120, 12);
  assert.equal(deployed.ok, true);
  assert.ok(deployed.spawned);
  assert.equal(deployed.spawned.unitId, card0);
  assert.equal(deployed.spawned.laneIndex, 0);
  assert.equal(deployed.spawned.animState, 'idle');
  assert.ok(deployed.spawned.x >= PLAYER_DEPLOYMENT_ZONE.minX);
  assert.ok(deployed.spawned.x <= PLAYER_DEPLOYMENT_ZONE.maxX);
  assert.equal(state.hand[0], null);
  assert.equal(state.cardBox.length, initialBoxCount);
  assert.equal(state.queue[state.queue.length - 1], card0);
  assert.equal(state.pearls, STARTING_PEARLS - deployed.spawned.cost);

  state.pearls = 5;
  const broke = deployHandCard(state, 1, 0, -40, 0);
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, 'insufficient_pearls');

  state.pearls = MAX_PEARLS;
  state.phase = 'battle';
  const locked = deployHandCard(state, 1, 0, -40, 0);
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'not_player_prep');

  state.phase = 'finished';
  state.outcome = 'victory';
  const ended = deployHandCard(state, 1, 0, -40, 0);
  assert.equal(ended.ok, false);
  assert.equal(ended.reason, 'finished');
});

test('Card Box draws into open hand slots, blocks draws when full or empty, and replenishes each new round', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // Hand begins 5/5 full so drawing fails cleanly as hand_full
  assert.equal(drawCardFromBox(state).reason, 'hand_full');

  // Playing 4 cards leaves slots 0..3 null (no automatic refill) and 3 cards waiting in Card Box
  for (let i = 0; i < 4; i++) {
    assert.equal(deployHandCard(state, i, 0, -45, 0).ok, true);
  }
  assert.equal(state.hand.filter((c) => c === null).length, 4);
  assert.equal(state.cardBox.length, STARTING_CARD_BOX_COUNT);
  assert.equal(state.queue.length, 4);

  // Draw all 3 Round 1 Card Box cards manually into empty hand slots
  const expectedBoxCards = [...state.cardBox];
  for (let i = 0; i < expectedBoxCards.length; i++) {
    const draw = drawCardFromBox(state);
    assert.equal(draw.ok, true);
    assert.equal(draw.unitId, expectedBoxCards[i]);
    assert.equal(draw.handIndex, i);
    assert.equal(state.hand[i], expectedBoxCards[i]);
  }

  // Once Card Box is emptied in Round 1, no further mid-round draws are available
  assert.equal(state.cardBox.length, 0);
  assert.equal(drawCardFromBox(state).reason, 'box_empty');

  // Advance through Round 1 battle -> Round 2 player_prep and verify Card Box receives round grant
  finishPlayerPrep(state);
  stepLaneBattle(state, AI_PREP_DURATION_SEC + 0.1, false, () => 0.1);
  // Settle battle by simulating an ally rush + clear
  state.units = [];
  state.miniatures = [];
  state.nextPrepSide = 'allies';
  state.battleRoundElapsed = 2.0;
  // Trigger transitionToNextPrepTurn via stepLaneBattle when a side finishes round or via round timer
  // Add one enemy unit and defeat it so battle round finishes naturally
  const enemy = createUnitEntity(state, 'pulis', 'systema', 0, 40, 0);
  enemy.hp = 0;
  enemy.defeatTimer = 0.01;
  state.units.push(enemy);
  const step1 = stepLaneBattle(state, 0.1, false, () => 0.5);
  assert.equal(step1.phaseChanged, true);
  assert.equal(state.phase, 'player_prep');
  assert.equal(state.round, 2);
  assert.equal(step1.roundCardsGranted, ROUND_CARD_BOX_GRANT);
  assert.equal(step1.shopOpened, true);
  assert.equal(state.cardBox.length, ROUND_CARD_BOX_GRANT);

  // Round 2+ opens with Shop instead of blocking prep with 3 random blessing cards
  assert.equal(state.pendingBuffChoices, null);
  assert.equal(getLaneBattleHudSnapshot(state).shopAvailable, true);
  assert.equal(getLaneBattleHudSnapshot(state).shopSlotCount, SHOP_SLOT_COUNT);
  const round2Draw = drawCardFromBox(state);
  assert.equal(round2Draw.ok, true);
  assert.equal(round2Draw.handIndex, 3);
  assert.equal(state.cardBox.length, ROUND_CARD_BOX_GRANT - 1);
});

test('Card Box automatically grants 3 cards every new round even when queue is empty', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  assert.equal(state.queue.length, 0);
  const initialBox = state.cardBox.length;

  // Player spends 0 cards in Round 1 -> queue stays empty
  finishPlayerPrep(state);
  stepLaneBattle(state, AI_PREP_DURATION_SEC + 0.1, false, () => 0.1);

  state.units = [];
  state.nextPrepSide = 'allies';
  state.battleRoundElapsed = 2.0;
  const enemy = createUnitEntity(state, 'pulis', 'systema', 0, 40, 0);
  enemy.hp = 0;
  enemy.defeatTimer = 0.01;
  state.units.push(enemy);

  const stepEv = stepLaneBattle(state, 0.1, false, () => 0.5);
  assert.equal(stepEv.phaseChanged, true);
  assert.equal(state.phase, 'player_prep');
  assert.equal(state.round, 2);
  assert.equal(stepEv.roundCardsGranted, ROUND_CARD_BOX_GRANT);
  assert.equal(ROUND_CARD_BOX_GRANT, 3);
  assert.equal(state.cardBox.length, initialBox + ROUND_CARD_BOX_GRANT);
  for (const grantedCard of state.cardBox) {
    assert.ok(state.deck.includes(grantedCard as (typeof state.deck)[number]));
  }
});

test('setDeckSlotUnit preserves deck uniqueness across swaps and new unit assignments', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes, DEFAULT_BATTLE_DECK);
  const original0 = state.deck[0];
  const original1 = state.deck[1];

  assert.equal(setDeckSlotUnit(state, 0, original1), true);
  assert.equal(state.deck[0], original1);
  assert.equal(state.deck[1], original0);
  assert.equal(new Set(state.deck).size, BATTLE_DECK_SIZE);

  assert.equal(setDeckSlotUnit(state, 7, 'doktor'), true);
  assert.equal(state.deck[7], 'doktor');
  assert.equal(new Set(state.deck).size, BATTLE_DECK_SIZE);
  assert.ok(state.hand.includes('doktor') || state.cardBox.includes('doktor') || state.queue.includes('doktor'));
});

test('getBattleLaneGroundY transitions smoothly over the central bridge and never elevates open ocean water', () => {
  assert.equal(getBattleLaneGroundY(-40, 0), DEPLOYMENT_GROUND_Y);
  assert.equal(getBattleLaneGroundY(38, 0), DEPLOYMENT_GROUND_Y);
  assert.equal(getBattleLaneGroundY(0, 22), DEPLOYMENT_GROUND_Y);
  const midBridgeY = getBattleLaneGroundY(0, BRIDGE_LANE_CENTERS_Z[0]);
  const edgeBridgeY = getBattleLaneGroundY(BRIDGE_HALF_SPAN_X - 0.2, BRIDGE_LANE_CENTERS_Z[0]);
  assert.ok(midBridgeY > 2.8, `Expected bridge crest > 2.8, got ${midBridgeY}`);
  assert.ok(edgeBridgeY > DEPLOYMENT_GROUND_Y && edgeBridgeY < midBridgeY);
});

test('allies and Systema enemies deployed anywhere on their islands funnel across the single middle bridge and never enter water', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';

  const allyNorth = createUnitEntity(state, 'sundalo', 'allies', 0, -18, -24);
  const allySouth = createUnitEntity(state, 'arnisador', 'allies', 0, -18, 24);
  state.units.push(allyNorth, allySouth);

  let maxNorthX = allyNorth.x;
  let maxSouthX = allySouth.x;
  for (let step = 0; step < 720; step++) {
    stepLaneBattle(state, 0.05);
    maxNorthX = Math.max(maxNorthX, allyNorth.x);
    maxSouthX = Math.max(maxSouthX, allySouth.x);
    for (const u of state.units) {
      assert.equal(
        isUnitInRiverWater(u.x, u.z),
        false,
        `Unit ${u.uid} entered ocean water at (${u.x.toFixed(2)}, ${u.z.toFixed(2)}) on step ${step}`
      );
    }
    if (state.phase !== 'battle') break;
  }

  assert.ok(maxNorthX > 10, `North ally should cross central bridge to East island, got maxX=${maxNorthX}`);
  assert.ok(maxSouthX > 10, `South ally should cross central bridge to East island, got maxX=${maxSouthX}`);
  assert.equal(allyNorth.x, allyNorth.startX, 'Ally North resets to starting X after battle');
  assert.equal(allyNorth.z, allyNorth.startZ, 'Ally North resets to starting Z after battle');

  // Separate wave for West-bound Systema unit from far flank onto the central bridge
  const enemyState = createLaneBattleState(lanes);
  enemyState.phase = 'battle';
  enemyState.activeAttacker = 'systema';
  enemyState.nextPrepSide = 'allies';
  const westBoundEnemy = createUnitEntity(enemyState, 'pulis', 'systema', 0, 18, 22);
  enemyState.units.push(westBoundEnemy);

  let minEnemyX = westBoundEnemy.x;
  for (let step = 0; step < 720; step++) {
    stepLaneBattle(enemyState, 0.05);
    minEnemyX = Math.min(minEnemyX, westBoundEnemy.x);
    for (const u of enemyState.units) {
      assert.equal(
        isUnitInRiverWater(u.x, u.z),
        false,
        `Unit ${u.uid} entered ocean water at (${u.x.toFixed(2)}, ${u.z.toFixed(2)}) on step ${step}`
      );
    }
    if (enemyState.phase !== 'battle') break;
  }

  assert.ok(minEnemyX < -10, `Enemy should cross central bridge to West island, got minX=${minEnemyX}`);
  assert.equal(westBoundEnemy.x, westBoundEnemy.startX, 'Enemy resets to starting X after battle');
  assert.equal(westBoundEnemy.z, westBoundEnemy.startZ, 'Enemy resets to starting Z after battle');
});

test('Maker constructs dedicated slot building, boosts Turn Pearl grant, and dead Maker frees unbuilt slot', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';

  const targetSlot = lanes[0].buildingSlots[0];
  const firstMaker = createUnitEntity(state, 'magsasaka', 'allies', 0, targetSlot.center.x, targetSlot.center.z);
  state.units.push(firstMaker);

  assert.equal(firstMaker.targetBuildingSlotId, targetSlot.id);
  assert.equal(firstMaker.pendingBuildingId, getMakerBuildingId('magsasaka'));

  firstMaker.hp = 0;
  stepLaneBattle(state, 0.05);
  assert.equal(targetSlot.status, 'empty');
  assert.equal(targetSlot.reservedByUnitId, null);

  const builder = createUnitEntity(state, 'panday', 'allies', 0, targetSlot.center.x, targetSlot.center.z);
  state.units.push(builder);
  let builtCount = 0;
  for (let i = 0; i < 60; i++) {
    const ev = stepLaneBattle(state, 0.05);
    builtCount += ev.completedBuildings.length;
  }

  assert.equal(builtCount, 1);
  assert.equal(targetSlot.status, 'occupied');
  assert.equal(targetSlot.buildingVisibleOnMap, true);
  assert.equal(getBuiltSlotCount(lanes), 1);
  assert.equal(
    getLaneBattleHudSnapshot(state).turnPearlGrant,
    BASE_TURN_PEARL_GRANT + BUILDING_TURN_PEARL_BONUS
  );
});

test('combat, Weaver healing, Sanctuary Guardian bolt, and Keep destruction resolve battle outcome', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';

  const woundedAlly = createUnitEntity(state, 'sundalo', 'allies', 0, -18, -10);
  woundedAlly.hp = 40;
  const healer = createUnitEntity(state, 'albularyo', 'allies', 0, -20, -10);
  const deepBreacher = createUnitEntity(state, 'pulis', 'systema', 0, -38, 18);
  const initialBreachHp = deepBreacher.hp;

  state.units.push(woundedAlly, healer, deepBreacher);
  const ev = stepLaneBattle(state, 0.05);

  assert.ok(woundedAlly.hp > 40, 'Healer Weaver should restore wounded ally HP');
  assert.ok(deepBreacher.hp < initialBreachHp, 'West Sanctuary Guardian should strike breached invader');
  assert.ok(ev.sparks.some((s) => s.kind === 'heal'));
  assert.ok(ev.sparks.some((s) => s.kind === 'strike'));

  state.units = [];
  const siegeHero = createUnitEntity(state, 'sundalo', 'allies', 0, 68, 0);
  state.eastKeepHp = 15;
  state.units.push(siegeHero);

  for (let i = 0; i < 80; i++) {
    stepLaneBattle(state, 0.05);
    if (state.phase !== 'battle') break;
  }
  assert.equal(state.enemyHp, PLAYER_MAX_HP - 1, 'First Keep fall should cost 1 enemy Crafting HP');
  assert.equal(state.outcome, 'ongoing');
  assert.equal(state.eastKeepHp, KEEP_MAX_HP);

  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.enemyHp = 1;
  state.eastKeepHp = 15;
  state.units = [createUnitEntity(state, 'sundalo', 'allies', 0, 68, 0)];
  for (let i = 0; i < 80; i++) {
    stepLaneBattle(state, 0.05);
    if (state.outcome !== 'ongoing') break;
  }
  assert.equal(state.outcome, 'victory');
  assert.equal(state.enemyHp, 0);
  assert.equal(state.eastKeepHp, 0);
  assert.equal(state.phase, 'finished');

  const defeatState = createLaneBattleState(lanes);
  defeatState.phase = 'battle';
  defeatState.activeAttacker = 'systema';
  defeatState.nextPrepSide = 'allies';
  defeatState.playerHp = 1;
  defeatState.westKeepHp = 15;
  const invader = createUnitEntity(
    defeatState,
    'pulis',
    'systema',
    0,
    lanes[0].bounds.minX + 0.5,
    0
  );
  defeatState.units.push(invader);

  for (let i = 0; i < 80; i++) {
    stepLaneBattle(defeatState, 0.05);
    if (defeatState.outcome !== 'ongoing') break;
  }
  assert.equal(defeatState.outcome, 'defeat');
  assert.equal(defeatState.playerHp, 0);
  assert.equal(defeatState.westKeepHp, 0);
  assert.ok(invader.x >= lanes[0].bounds.minX, 'Enemy should stop and siege at island deployment end');
});

test('turn-based cycle runs Round 1 dual prep directly into shared clash resolution and Round 2+ prep buffs with no coin flip', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);

  // 1. Round 1 opens in player_prep with 60s timer and NO roguelike buff
  assert.equal(state.phase, 'player_prep');
  assert.equal(state.round, 1);
  assert.equal(state.prepTimer, PLAYER_PREP_DURATION_SEC);
  assert.equal(getLaneBattleHudSnapshot(state).pendingBuffChoices, null);

  // Verify 60s countdown ticks down and auto-advances if Ready isn't clicked
  const deployRes = deployHandCard(state, 2, 0, -48, lanes[0].centerZ);
  assert.equal(deployRes.ok, true);
  const allyFirstRound = deployRes.spawned!;
  const baseAttack = allyFirstRound.attack;

  stepLaneBattle(state, 20);
  assert.equal(state.phase, 'player_prep');
  assert.equal(Math.round(state.prepTimer), 40);

  // Clicking Ready finishes Player Prep early and enters Systema AI Quick Prep
  const readyRes = finishPlayerPrep(state);
  assert.equal(readyRes.ok, true);
  assert.equal(state.phase, 'ai_prep');
  assert.equal(state.aiPrepCount, 1);

  // 2. Round 1 AI Prep spawns enemies and transitions directly into shared clash battle (rng 0.2 -> 'allies' attack first)
  let enteredBattle = false;
  for (let i = 0; i < 10; i++) {
    const ev = stepLaneBattle(state, AI_PREP_DURATION_SEC / 5, false, () => 0.2);
    if (ev.phaseChanged && getLaneBattleHudSnapshot(state).phase === 'battle') {
      enteredBattle = true;
      break;
    }
  }
  assert.equal(enteredBattle, true);
  assert.equal(state.phase, 'battle');
  assert.equal(state.firstAttacker, 'allies');
  assert.equal(state.activeAttacker, 'allies');
  assert.equal(getLaneBattleHudSnapshot(state).enemyActiveBuffs.length, 0);

  // When active attacker's wave breaks through to East Keep, Keep takes siege damage and clash resolves to next player's prep (Systema Round 2)
  for (const u of state.units) {
    if (u.faction === 'systema') u.hp = 0;
  }
  for (const m of state.miniatures) {
    if (m.faction === 'systema') m.hp = 0;
  }
  allyFirstRound.x = 68;
  allyFirstRound.attackCooldown = 0;
  let sawKeepDamage = false;
  for (let i = 0; i < 40; i++) {
    stepLaneBattle(state, 0.1, false, () => 0.25);
    if (state.eastKeepHp < KEEP_MAX_HP) sawKeepDamage = true;
    if (getLaneBattleHudSnapshot(state).phase !== 'battle') break;
  }
  assert.equal(sawKeepDamage, true, 'East Keep should take siege damage before round concludes');
  assert.equal(state.enemyHp, PLAYER_MAX_HP - 1, 'Losing the clash should deduct 1 enemy HP pip');
  assert.equal(state.eastKeepHp, KEEP_MAX_HP, 'Keep HP resets cleanly for the next round');
  assert.equal(state.phase, 'ai_prep');
  assert.equal(state.round, 2);
  assert.equal(state.aiPrepCount, 2);
  assert.equal(
    getLaneBattleHudSnapshot(state).enemyActiveBuffs.length,
    1,
    'Systema AI should gain an automatic buff starting Round 2'
  );

  // 3. Systema finishes Round 2 AI prep -> Battle 2 (activeAttacker = 'systema') -> wipe Systema wave to trigger Player Round 2 Prep
  for (let i = 0; i < 10; i++) {
    stepLaneBattle(state, AI_PREP_DURATION_SEC / 5, false, () => 0.25);
    if (getLaneBattleHudSnapshot(state).phase === 'battle') break;
  }
  assert.equal(state.phase, 'battle');
  assert.equal(state.activeAttacker, 'systema');

  // Wipe out active Systema attackers so Battle 2 concludes cleanly into Player Round 2 Prep
  for (const u of state.units) {
    if (u.faction === 'systema') u.hp = 0;
  }
  for (const m of state.miniatures) {
    if (m.faction === 'systema') m.hp = 0;
  }
  // 4. Player enters Round 2 Preparation -> Shop opens (6 slots) instead of the 3-random-cards blessing draft, prep clock starts running cleanly
  let round2Ev = stepLaneBattle(state, 0.1, false, () => 0.4);
  for (let i = 0; i < 15 && state.phase !== 'player_prep'; i++) {
    round2Ev = stepLaneBattle(state, 0.1, false, () => 0.4);
  }
  assert.equal(state.phase, 'player_prep');
  assert.equal(state.round, 2);
  assert.equal(state.playerPrepCount, 2);
  assert.equal(round2Ev.shopOpened, true);
  const round2Hud = getLaneBattleHudSnapshot(state);
  assert.equal(round2Hud.pendingBuffChoices, null);
  assert.equal(round2Hud.buffDraftSecLeft, 0);
  assert.equal(round2Hud.shopAvailable, true);
  assert.equal(round2Hud.shopSlotCount, 6);

  stepLaneBattle(state, 2.0);
  assert.equal(Math.round(state.prepTimer), PLAYER_PREP_DURATION_SEC - 2);
  assert.ok(baseAttack > 0);
});

test('voxelCard builds multi-layered 3D voxel chassis geometries across all unit classes and highlight states', () => {
  const disposables: THREE.BufferGeometry[] = [];
  const geoByClass = buildVoxelCardGeometryByClass(0.42, disposables);
  const classes = ['makers', 'frontiers', 'weavers', 'fables'] as const;

  for (const unitClass of classes) {
    assert.ok(VOXEL_CARD_CLASS_STYLES[unitClass].badgeLabel.length > 0);
    for (const hl of [0, 1] as const) {
      const set = geoByClass[`${unitClass}:${hl}`];
      assert.ok(set, `Missing voxel card geometry set for ${unitClass}:${hl}`);
      assert.ok(set.voxelCount > 350, `Expected dense multi-layer card voxels, got ${set.voxelCount}`);
      assert.ok(set.pbr && set.pbr.getAttribute('position').count > 0);
      assert.ok(set.emissive && set.emissive.getAttribute('position').count > 0);
      assert.ok(set.pbr.getAttribute('aFinish'), 'Voxel card PBR geometry missing aFinish attribute');
      assert.ok(set.faceZ > 0 && set.faceZ < set.thickness * 0.5);
    }
  }

  for (const g of disposables) g.dispose();
});

test('RoguelikeBuffModal SSR markup renders clear tactical prompts and shared clash camera matches prep POV with board turn', () => {
  const choices = [
    getRoguelikeBuffDefinition('bathala_fury'),
    getRoguelikeBuffDefinition('tidal_harvest'),
    getRoguelikeBuffDefinition('temple_aegis'),
  ];

  const buffHtml = renderToStaticMarkup(
    React.createElement(RoguelikeBuffModal, {
      choices,
      buffRound: 2,
      draftSecLeft: 10,
      activeBuffCounts: { bathala_fury: 1 },
      onSelectBuff: () => {},
    })
  );

  assert.ok(buffHtml.includes('Choose One Blessing'));
  assert.ok(buffHtml.includes('Round 2 Preparation · Blessing Draft'));
  assert.ok(buffHtml.includes('data-testid="buff-draft-timer"'));
  assert.ok(buffHtml.includes('10s'));
  assert.ok(buffHtml.includes("Bathala&#x27;s Fury"));
  assert.ok(buffHtml.includes('Tidal Pearl Harvest'));
  assert.ok(buffHtml.includes('Sun-Temple Aegis'));
  assert.ok(buffHtml.includes('Active ×1'));
  assert.ok(buffHtml.includes('data-testid="buff-choice-0"'));
  assert.ok(buffHtml.includes('data-testid="buff-choice-2"'));

  assert.equal(PREP_BOARD_YAW, Math.PI / 2);
  assert.equal(BATTLE_BOARD_YAW, 0);
  assert.notEqual(BATTLE_BOARD_YAW, PREP_BOARD_YAW);
  assert.equal(TABLE_PITCH_RATIO, PREP_PITCH_RATIO);
  assert.equal(DEFAULT_CAMERA_Z, PREP_DEFAULT_CAMERA_Z);
  assert.ok(PREP_DEFAULT_CAMERA_Y >= 220, 'Prep board POV should be zoomed out cleanly to show full board');
  assert.equal(DEFAULT_CAMERA_Y, PREP_DEFAULT_CAMERA_Y);
  const [, clampedPrepY, clampedPrepZ] = clampPlayCameraState(
    0,
    PREP_DEFAULT_CAMERA_Y,
    PREP_DEFAULT_CAMERA_Z,
    true
  );
  assert.equal(clampedPrepY, PREP_DEFAULT_CAMERA_Y);
  assert.equal(clampedPrepZ, PREP_DEFAULT_CAMERA_Z);
  const [, clampedBattleY, clampedBattleZ] = clampPlayCameraState(
    0,
    DEFAULT_CAMERA_Y,
    DEFAULT_CAMERA_Z,
    false
  );
  assert.equal(clampedBattleY, DEFAULT_CAMERA_Y);
  assert.equal(clampedBattleZ, DEFAULT_CAMERA_Z);
});

test('Range units emit typed projectiles on attack, heal, and siege while Melee units emit none and hold closer range', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';

  // Separated along Z on West Island so each unit engages its intended pair cleanly
  const allyHurt = createUnitEntity(state, 'arnisador', 'allies', 0, -24, -26);
  allyHurt.hp = 60;
  const allyHealer = createUnitEntity(state, 'albularyo', 'allies', 0, -28, -26);
  const allyPulis = createUnitEntity(state, 'pulis', 'allies', 0, -18, -8);
  const allyTsuper = createUnitEntity(state, 'tsuper', 'allies', 0, -18, 8);
  const enemyMeleeTarget = createUnitEntity(state, 'kapre', 'systema', 0, -13, -8);
  const enemyTsuperTarget = createUnitEntity(state, 'tiyanak', 'systema', 0, -13, 8);

  // Pure melee clash — emits 0 unit projectiles
  const meleeAlly = createUnitEntity(state, 'arnisador', 'allies', 0, -15, 26);
  const meleeEnemy = createUnitEntity(state, 'sigbin', 'systema', 0, -13.5, 26);

  state.units.push(
    allyHurt,
    allyHealer,
    allyPulis,
    allyTsuper,
    enemyMeleeTarget,
    enemyTsuperTarget,
    meleeAlly,
    meleeEnemy
  );

  const ev = stepLaneBattle(state, 0.05);
  const kinds = ev.projectiles.map((p) => p.kind);
  assert.ok(kinds.includes('heal'), 'Range healer albularyo should emit heal projectile');
  assert.ok(kinds.includes('bullet'), 'Range pulis should emit bullet projectile');
  assert.ok(kinds.includes('wrench'), 'Range tsuper should emit wrench projectile');
  assert.equal(ev.projectiles.length, 3, 'Only Range units should emit projectiles (pure melee clash emits 0)');

  for (const p of ev.projectiles) {
    assert.ok(p.durationSec > 0 && p.scale > 0);
    assert.ok(p.fromY > DEPLOYMENT_GROUND_Y, 'Projectiles launch from elevated weapon/chest height');
  }

  // Range backliner halts at standoff distance rather than closing into melee overlap
  const standoffState = createLaneBattleState(lanes);
  standoffState.phase = 'battle';
  standoffState.activeAttacker = 'allies';
  standoffState.nextPrepSide = 'systema';
  const tankFront = createUnitEntity(standoffState, 'kapre', 'allies', 0, 14.8, 0);
  const rangeBack = createUnitEntity(standoffState, 'bumbero', 'allies', 0, 10.6, 0);
  const enemyGuard = createUnitEntity(standoffState, 'bungisngis', 'systema', 0, 15.2, 0);
  standoffState.units.push(tankFront, rangeBack, enemyGuard);

  const standEv = stepLaneBattle(standoffState, 0.05);
  assert.equal(rangeBack.animState, 'attack', 'Range bumbero should engage at standoff behind Melee frontliner');
  assert.ok(standEv.projectiles.some((p) => p.kind === 'water'), 'Bumbero should fire pressurized water projectile');
  assert.ok(tankFront.x - rangeBack.x >= 4.0, 'Range unit halts cleanly behind Melee frontliner');
});

test('players can switch among 5 independent islands during preparation phase with per-island garrisons and buildings', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  const startHud = getLaneBattleHudSnapshot(state);
  assert.equal(startHud.activeWestIsland, 0);
  assert.equal(startHud.westIslands.length, PLAYER_ISLAND_COUNT);
  assert.equal(PLAYER_ISLAND_COUNT, 5);

  // Deploy a Maker + guard on Island 1 (index 0) and complete Island 1's building
  const d0 = deployHandCard(state, 0, 0, -48, 0);
  const d1 = deployHandCard(state, 1, 0, -38, 4);
  assert.equal(d0.ok && d1.ok, true);
  assert.equal(state.units.length, 2);

  // Switch to Island 2 (index 1) — clean slate for Island 2 while Island 1 keeps its 2 units in garrison
  const sw1 = switchPlayerIsland(state, 1);
  assert.equal(sw1.ok, true);
  assert.equal(sw1.changed, true);
  assert.equal(state.activeWestIsland, 1);
  assert.equal(state.units.length, 0);

  const d2 = deployHandCard(state, 2, 0, -44, -4);
  assert.equal(d2.ok, true);
  assert.equal(state.units.length, 1);

  // Complete a building on Island 2 and another on Island 5 (index 4)
  completeBuildingInSlot(state.lanes[0].buildingSlots[0], 'farm-island-1', 'farm');
  assert.equal(switchPlayerIsland(state, 4).ok, true);
  completeBuildingInSlot(state.lanes[0].buildingSlots[0], 'forge-island-4', 'forge');

  const hud = getLaneBattleHudSnapshot(state);
  assert.equal(hud.activeWestIsland, 4);
  assert.equal(hud.westIslands[0].unitCount, 2);
  assert.equal(hud.westIslands[1].unitCount, 1);
  assert.equal(hud.westIslands[1].hasBuilding, true);
  assert.equal(hud.westIslands[4].hasBuilding, true);
  assert.equal(hud.builtCount, 2);
  assert.equal(hud.turnPearlGrant, BASE_TURN_PEARL_GRANT + 2 * BUILDING_TURN_PEARL_BONUS);

  // Switching back to Island 1 restores its exact 2 garrisoned units
  assert.equal(switchPlayerIsland(state, 0).ok, true);
  assert.equal(state.units.length, 2);

  // Switching locks while a Blessing Draft is open or outside player_prep
  state.pendingBuffChoices = ['bathala_fury', 'tidal_harvest', 'temple_aegis'];
  assert.equal(switchPlayerIsland(state, 2).reason, 'buff_pending');
  state.pendingBuffChoices = null;

  state.phase = 'battle';
  assert.equal(switchPlayerIsland(state, 2).reason, 'not_player_prep');
});

test('stepLaneBattle simulates 64 concurrent units smoothly without NaN or frame spikes', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';

  const allyRoster = ['arnisador', 'sundalo', 'pulis', 'magsasaka', 'albularyo', 'bumbero', 'kapre', 'tikbalang'] as const;
  const enemyRoster = ['sigbin', 'aswang', 'manananggal', 'tiyanak', 'mangkukulam', 'santelmo', 'bungisngis', 'tigmamanukan'] as const;

  for (let i = 0; i < 32; i++) {
    const zOffset = ((i % 8) - 3.5) * 4.5;
    const xSpread = (Math.floor(i / 8)) * 3.2;
    state.units.push(
      createUnitEntity(state, allyRoster[i % allyRoster.length], 'allies', 0, -28 + xSpread, zOffset),
      createUnitEntity(state, enemyRoster[i % enemyRoster.length], 'systema', 0, 28 - xSpread, zOffset)
    );
  }
  assert.equal(state.units.length, 64);

  const startMs = performance.now();
  for (let frame = 0; frame < 120; frame++) {
    stepLaneBattle(state, 1 / 60, false, () => 0.5);
  }
  const elapsedMs = performance.now() - startMs;

  assert.ok(elapsedMs < 250, `120 frames of 64-unit battle should finish quickly (took ${elapsedMs.toFixed(2)}ms)`);
  for (const unit of state.units) {
    assert.ok(Number.isFinite(unit.x) && Number.isFinite(unit.y) && Number.isFinite(unit.z));
    assert.ok(Number.isFinite(unit.hp));
  }
});

test('Card Drop Zone has 4 sections of 4 character slots, stages dropped hand cards, and deploys models to West Deployment Zone', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  const initHud = getLaneBattleHudSnapshot(state);
  assert.equal(DROP_ZONE_SECTION_COUNT, 4);
  assert.equal(DROP_ZONE_SLOTS_PER_SECTION, 4);
  assert.equal(initHud.dropZoneSlots.length, DROP_ZONE_TOTAL_SLOTS);
  assert.ok(initHud.dropZoneSlots.every((slot) => slot.unitId === null && slot.uid === null));

  // Dropping card 0 (magsasaka) into section 1 slot 2 stages it without yet spawning on the island or auto-refilling slot 0
  const firstUnitId = state.hand[0]!;
  const expectedCost = getEffectiveUnitCost(state, firstUnitId);
  const dropRes = dropHandCardToZone(state, 0, 1, 2);
  assert.equal(dropRes.ok, true);
  assert.equal(dropRes.slot?.sectionIndex, 1);
  assert.equal(dropRes.slot?.slotIndex, 2);
  assert.equal(dropRes.slot?.unitId, firstUnitId);
  assert.ok(dropRes.slot?.uid);
  assert.equal(state.pearls, MAX_PEARLS - expectedCost);
  assert.equal(state.hand[0], null);
  assert.equal(state.units.length, 0);

  // Dropping into the same occupied slot (1, 2) falls back to the first open slot in section 1 (slot 0)
  const secondUnitId = state.hand[1]!;
  const fallbackDrop = dropHandCardToZone(state, 1, 1, 2);
  assert.equal(fallbackDrop.ok, true);
  assert.equal(fallbackDrop.slot?.sectionIndex, 1);
  assert.equal(fallbackDrop.slot?.slotIndex, 0);
  assert.equal(fallbackDrop.slot?.unitId, secondUnitId);

  // Fill remaining 2 slots in section 1, then verify 5th drop into section 1 rejects as section_full
  assert.equal(dropHandCardToZone(state, 2, 1).ok, true);
  assert.equal(dropHandCardToZone(state, 3, 1).ok, true);
  const fullReject = dropHandCardToZone(state, 4, 1);
  assert.equal(fullReject.ok, false);
  assert.equal(fullReject.reason, 'section_full');

  // Deploying the staged model from section 1 slot 2 puts it in West Deployment Zone while keeping the card in its slot
  const deployRes = deployDropZoneSlotUnit(state, 1, 2, 0, -140, 6);
  assert.equal(deployRes.ok, true);
  assert.ok(deployRes.spawned);
  assert.equal(deployRes.spawned.unitId, firstUnitId);
  assert.equal(deployRes.spawned.cost, expectedCost);
  assert.ok(deployRes.spawned.x >= PLAYER_DEPLOYMENT_ZONE.minX);
  assert.ok(deployRes.spawned.x <= PLAYER_DEPLOYMENT_ZONE.maxX);
  assert.equal(state.units.length, 1);
  assert.equal(getDropZoneSlot(state, 1, 2)?.unitId, firstUnitId);
  assert.equal(getDropZoneSlot(state, 1, 2)?.costPaid, expectedCost);
  assert.equal(getDropZoneSlot(state, 1, 2)?.deployed, true);
  assert.equal(getDropZoneSlot(state, 1, 2)?.uid, null);

  // Re-deploying an already-deployed card slot fails cleanly, and empty slots still report empty_slot
  assert.equal(deployDropZoneSlotUnit(state, 1, 2, 0, -40, 0).reason, 'already_deployed');
  assert.equal(deployDropZoneSlotUnit(state, 0, 0, 0, -40, 0).reason, 'empty_slot');

  // If all 4 slots in section 1 are full of cards, an already-deployed slot can be recycled cleanly
  assert.equal(dropHandCardToZone(state, 4, 1, 2).ok, true);
  assert.equal(getDropZoneSlot(state, 1, 2)?.deployed, false);
  assert.ok(getDropZoneSlot(state, 1, 2)?.uid);

  // Draw from Card Box so hand slot 0 has a valid card before testing battle phase lock
  assert.equal(drawCardFromBox(state).ok, true);
  // Locks outside player_prep
  state.phase = 'battle';
  assert.equal(dropHandCardToZone(state, 0, 0).reason, 'not_player_prep');
  assert.equal(deployDropZoneSlotUnit(state, 1, 0, 0, -40, 0).reason, 'not_player_prep');
});

test('deployHandCardDirectToMap spawns units directly onto the map across 4 spawn points without piling up', () => {
  assert.equal(PLAYER_MAP_SPAWN_POINTS.length, 4);
  for (const pt of PLAYER_MAP_SPAWN_POINTS) {
    assert.ok(pt.x >= PLAYER_DEPLOYMENT_ZONE.minX + 2 && pt.x <= PLAYER_DEPLOYMENT_ZONE.maxX - 1.5);
    assert.ok(pt.z >= PLAYER_DEPLOYMENT_ZONE.minZ + 2 && pt.z <= PLAYER_DEPLOYMENT_ZONE.maxZ - 2);
  }

  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // First 4 card taps distribute cleanly across the 4 distinct spawn points
  const spawnedPoints: number[] = [];
  for (let i = 0; i < 4; i++) {
    const res = deployHandCardDirectToMap(state, i % state.hand.length);
    assert.equal(res.ok, true);
    assert.ok(res.spawned);
    assert.equal(typeof res.spawnPointIndex, 'number');
    spawnedPoints.push(res.spawnPointIndex!);
  }
  assert.deepEqual(spawnedPoints, [0, 1, 2, 3]);
  assert.equal(state.units.length, 4);

  // Draw 3 remaining cards from Card Box:
  // - panday (Maker) & sarangay (Maker) deploy cleanly outside the 4-combat-unit cap
  // - arnisador (3rd Frontier) is blocked cleanly by max-2-per-type
  // - remaining hand[4] (santelmo, 1st Fable / 4th combat unit) deploys cleanly
  state.pearls = MAX_PEARLS;
  const drawPanday = drawCardFromBox(state);
  assert.equal(drawPanday.ok, true);
  assert.equal(drawPanday.unitId, 'panday');
  assert.equal(deployHandCardDirectToMap(state, drawPanday.handIndex!).ok, true);

  const drawArnisador = drawCardFromBox(state);
  assert.equal(drawArnisador.ok, true);
  assert.equal(drawArnisador.unitId, 'arnisador');
  const thirdFrontierReject = deployHandCardDirectToMap(state, drawArnisador.handIndex!);
  assert.equal(thirdFrontierReject.ok, false);
  assert.equal(thirdFrontierReject.reason, 'type_cap_reached');

  const drawSarangay = drawCardFromBox(state);
  assert.equal(drawSarangay.ok, true);
  assert.equal(drawSarangay.unitId, 'sarangay');
  assert.equal(deployHandCardDirectToMap(state, drawSarangay.handIndex!).ok, true);

  assert.equal(deployHandCardDirectToMap(state, 4).ok, true);
  assert.equal(getFactionCombatUnitCounts(state, 'allies').total, MAX_COMBAT_UNITS_DEPLOYED);

  // Attempting to deploy a 5th combat unit (e.g. doktor) after replacing arnisador is blocked by unit_cap_reached
  state.hand[drawArnisador.handIndex!] = 'doktor';
  const fifthCombatReject = deployHandCardDirectToMap(state, drawArnisador.handIndex!);
  assert.equal(fifthCombatReject.ok, false);
  assert.equal(fifthCombatReject.reason, 'unit_cap_reached');

  for (let a = 0; a < state.units.length; a++) {
    for (let b = a + 1; b < state.units.length; b++) {
      const dist = Math.hypot(state.units[a].x - state.units[b].x, state.units[a].z - state.units[b].z);
      assert.ok(dist >= 2.0, `Expected units ${a} and ${b} not to pile up (dist=${dist.toFixed(2)})`);
    }
  }

  // Re-fill slot 0 by artificially cycling a Maker into box & drawing before pearl/phase check
  state.cardBox.push('magsasaka');
  state.hand[0] = null;
  assert.equal(drawCardFromBox(state).ok, true);
  // Cannot direct-deploy outside player_prep or without sufficient Pearls
  state.pearls = 0;
  assert.equal(deployHandCardDirectToMap(state, 0).reason, 'insufficient_pearls');
  state.pearls = MAX_PEARLS;
  state.phase = 'battle';
  assert.equal(deployHandCardDirectToMap(state, 0).reason, 'not_player_prep');
});

test('putCardInSlotAndSpawnToMap seats card in 3D slot deck, spawns to spawn point, and repositionPlayerUnitInZone moves character inside zone', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // Board card slot deck starts completely empty until player places a card
  assert.ok(state.dropZoneSlots.every((s) => s.unitId === null));

  const firstId = state.hand[0];
  const res = putCardInSlotAndSpawnToMap(state, 0, 2, 1);
  assert.equal(res.ok, true);
  assert.equal(res.slot?.sectionIndex, 2);
  assert.equal(res.slot?.slotIndex, 1);
  assert.equal(res.slot?.unitId, firstId);
  assert.equal(res.slot?.deployed, true);
  assert.equal(res.spawnPointIndex, 0);
  assert.ok(res.spawned);
  assert.equal(state.units.length, 1);

  // Grabbing the spawned unit and moving it like a chess piece places it at exact coordinates inside West Deployment Zone
  const moveRes = repositionPlayerUnitInZone(state, res.spawned.uid, -40, 8);
  assert.equal(moveRes.ok, true);
  assert.equal(moveRes.unit?.x, -40);
  assert.equal(moveRes.unit?.z, 8);

  // Attempting to move outside zone clamps strictly inside PLAYER_DEPLOYMENT_ZONE
  const clampRes = repositionPlayerUnitInZone(state, res.spawned.uid, 999, -999);
  assert.equal(clampRes.ok, true);
  assert.ok(clampRes.unit!.x <= PLAYER_DEPLOYMENT_ZONE.maxX - 1.5);
  assert.ok(clampRes.unit!.z >= PLAYER_DEPLOYMENT_ZONE.minZ + 2);

  // Cannot reposition outside player_prep
  state.phase = 'battle';
  assert.equal(repositionPlayerUnitInZone(state, res.spawned.uid, -45, 0).reason, 'not_player_prep');
});

test('all six squad formations keep 16 slots inside West Deployment Zone, well-separated, and rearrange live', () => {
  assert.equal(SQUAD_FORMATION_OPTIONS.length, 6);

  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;

  for (const opt of SQUAD_FORMATION_OPTIONS) {
    const coords: Array<{ x: number; z: number }> = [];
    for (let sec = 0; sec < DROP_ZONE_SECTION_COUNT; sec++) {
      for (let slot = 0; slot < DROP_ZONE_SLOTS_PER_SECTION; slot++) {
        const pt = getFormationSlotCoordinates(opt.id, sec, slot);
        assert.ok(
          pt.x >= minX && pt.x <= maxX && pt.z >= minZ && pt.z <= maxZ,
          `Formation ${opt.id} slot (${sec},${slot}) out of deployment bounds: (${pt.x}, ${pt.z})`
        );
        coords.push(pt);
      }
    }
    for (let a = 0; a < coords.length; a++) {
      for (let b = a + 1; b < coords.length; b++) {
        const d = Math.hypot(coords[a].x - coords[b].x, coords[a].z - coords[b].z);
        assert.ok(
          d >= 3.5,
          `Formation ${opt.id} slots ${a} & ${b} too close: dist=${d.toFixed(2)}`
        );
      }
    }
  }

  // Spawn 4 combat units into Section 0 and verify switching between all 6 formations moves them to exact geometry
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;
  state.hand = ['manggugubat', 'sundalo', 'albularyo', 'santelmo', 'arnisador'];
  for (let k = 0; k < 4; k++) {
    const res = putCardInSlotAndSpawnToMap(state, k, 0, k);
    assert.equal(res.ok, true);
    assert.equal(res.spawned?.squadSectionIndex, 0);
    assert.equal(res.spawned?.squadSlotIndex, k);
  }
  assert.equal(state.units.length, 4);

  // 3 Front / 1 Back: first 3 share high X, 4th sits back at lower X
  const f31 = setSquadFormation(state, 'three_front_one_back');
  assert.equal(f31.ok, true);
  assert.equal(getLaneBattleHudSnapshot(state).activeFormation, 'three_front_one_back');
  const xs31 = state.units.map((u) => u.x);
  assert.ok(xs31[0] === xs31[1] && xs31[1] === xs31[2] && xs31[3] < xs31[0]);

  // 1 Front / 3 Back: 1st sits at higher X, back 3 share lower X
  const f13 = setSquadFormation(state, 'one_front_three_back');
  assert.equal(f13.ok, true);
  assert.ok(f13.moved.length >= 2);
  const xs13 = state.units.map((u) => u.x);
  assert.ok(xs13[0] > xs13[1] && xs13[1] === xs13[2] && xs13[2] === xs13[3]);

  // Horizontal line: all 4 in section 0 share identical Z and distinct X
  const fh = setSquadFormation(state, 'horizontal_line');
  assert.equal(fh.ok, true);
  const zsH = state.units.map((u) => u.z);
  assert.ok(zsH.every((z) => z === zsH[0]));

  // Vertical line: all 4 in section 0 share identical X and distinct Z
  const fv = setSquadFormation(state, 'vertical_line');
  assert.equal(fv.ok, true);
  const xsV = state.units.map((u) => u.x);
  assert.ok(xsV.every((x) => x === xsV[0]));

  // Diamond: slot 0 frontmost (+X), slot 3 backmost (-X), slots 1 & 2 center X flanking Z
  const fd = setSquadFormation(state, 'diamond');
  assert.equal(fd.ok, true);
  assert.ok(state.units[0].x > state.units[1].x && state.units[1].x === state.units[2].x && state.units[3].x < state.units[1].x);
  assert.ok(state.units[1].z < 0 && state.units[2].z > 0);

  // Blocked outside player_prep
  state.phase = 'battle';
  assert.equal(setSquadFormation(state, 'two_front_two_back').reason, 'not_player_prep');
});

test('balanced army formations distribute any squad size 1..16 symmetrically and spawn pad previews follow placements', () => {
  const minX = PLAYER_DEPLOYMENT_ZONE.minX + 2;
  const maxX = PLAYER_DEPLOYMENT_ZONE.maxX - 1.5;
  const minZ = PLAYER_DEPLOYMENT_ZONE.minZ + 2;
  const maxZ = PLAYER_DEPLOYMENT_ZONE.maxZ - 2;
  const centerX = (minX + maxX) / 2;

  for (const opt of SQUAD_FORMATION_OPTIONS) {
    for (let count = 1; count <= 16; count++) {
      const targets = getBalancedArmyFormationTargets(opt.id, count);
      assert.equal(targets.length, count);
      for (const pt of targets) {
        assert.ok(
          pt.x >= minX && pt.x <= maxX && pt.z >= minZ && pt.z <= maxZ,
          `Balanced ${opt.id} count=${count} out of bounds: (${pt.x}, ${pt.z})`
        );
      }
      for (let a = 0; a < targets.length; a++) {
        for (let b = a + 1; b < targets.length; b++) {
          const d = Math.hypot(targets[a].x - targets[b].x, targets[a].z - targets[b].z);
          assert.ok(
            d >= 3.5,
            `Balanced ${opt.id} count=${count} overlap: (${a},${b}) dist=${d.toFixed(2)}`
          );
        }
      }
      // Bounding-box midpoint and mass centroid stay balanced around the deployment zone center
      const xs = targets.map((p) => p.x);
      const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
      const avgX = targets.reduce((s, p) => s + p.x, 0) / count;
      const avgZ = targets.reduce((s, p) => s + p.z, 0) / count;
      assert.ok(
        Math.abs(midX - centerX) <= 2.2,
        `Balanced ${opt.id} count=${count} skewed X midpoint ${midX.toFixed(2)} vs ${centerX.toFixed(2)}`
      );
      assert.ok(
        Math.abs(avgX - centerX) <= 4.1,
        `Balanced ${opt.id} count=${count} skewed X centroid ${avgX.toFixed(2)} vs ${centerX.toFixed(2)}`
      );
      assert.ok(
        Math.abs(avgZ) <= 2.5,
        `Balanced ${opt.id} count=${count} skewed Z centroid ${avgZ.toFixed(2)}`
      );
    }
  }

  // Spawn pad previews start with 4 pads, shrink without overlapping placed allies, and track formation switches
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;
  state.hand = ['manggugubat', 'sundalo', 'albularyo', 'santelmo', 'arnisador'];

  const emptyPreviews = previewFormationSpawnPads(state, false);
  assert.equal(emptyPreviews.length, 4);
  assert.equal(emptyPreviews[0].isNextSpawn, true);
  assert.equal(emptyPreviews.filter((p) => p.isNextSpawn).length, 1);

  const firstDeploy = deployHandCardDirectToMap(state, 0);
  assert.equal(firstDeploy.ok, true);
  const oneUnitPreviews = previewFormationSpawnPads(state, false);
  assert.equal(oneUnitPreviews.length, 3);
  for (const pad of oneUnitPreviews) {
    const dist = Math.hypot(pad.x - firstDeploy.spawned!.x, pad.z - firstDeploy.spawned!.z);
    assert.ok(dist >= 2.2, `Preview pad overlapped placed unit: dist=${dist.toFixed(2)}`);
  }

  // Manually moved unit preserves its custom position while deploying additional cards,
  // and explicit setSquadFormation resets all allies cleanly into centered formation
  const movedRes = repositionPlayerUnitInZone(state, firstDeploy.spawned!.uid, -30.5, 9.2);
  assert.equal(movedRes.ok, true);
  const secondDeploy = deployHandCardDirectToMap(state, 1);
  assert.equal(secondDeploy.ok, true);
  assert.equal(firstDeploy.spawned!.x, -30.5);
  assert.equal(firstDeploy.spawned!.z, 9.2);

  const fRes = setSquadFormation(state, 'horizontal_line');
  assert.equal(fRes.ok, true);
  assert.equal(firstDeploy.spawned!.z, 0);
  assert.equal(secondDeploy.spawned!.z, 0);
});

test('Card Box enforces maximum capacity of 10 cards across round grants', () => {
  assert.equal(MAX_CARD_BOX_SIZE, 10);
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // Fill cardBox to 8 cards (with space for 2 more up to max 10)
  while (state.cardBox.length < 8) {
    state.cardBox.push('magsasaka');
  }
  assert.equal(state.cardBox.length, 8);

  // Deploy 1 ally, run Round 1 -> Systema attacks -> wipe Systema wave -> Round 2 player_prep grants only 2 of 3 cards (capped at 10)
  assert.equal(deployHandCardDirectToMap(state, 0).ok, true);
  assert.equal(finishPlayerPrep(state).ok, true);
  for (let i = 0; i < 10 && state.phase === 'ai_prep'; i++) {
    stepLaneBattle(state, AI_PREP_DURATION_SEC / 4, false, () => 0.1);
  }
  state.activeAttacker = 'systema';
  state.nextPrepSide = 'allies';
  for (const u of state.units) {
    if (u.faction === 'systema') u.hp = 0;
  }
  for (const m of state.miniatures) {
    if (m.faction === 'systema') m.hp = 0;
  }
  let roundEv = stepLaneBattle(state, 0.1, false, () => 0.25);
  for (let i = 0; i < 20 && state.phase !== 'player_prep'; i++) {
    roundEv = stepLaneBattle(state, 0.1, false, () => 0.25);
  }

  assert.equal(state.phase, 'player_prep');
  assert.equal(roundEv.roundCardsGranted, 2);
  assert.equal(state.cardBox.length, 10);

  // Subsequent grant while full at 10 grants 0 additional cards
  assert.equal(finishPlayerPrep(state).ok, true);
  for (let i = 0; i < 10 && getLaneBattleHudSnapshot(state).phase === 'ai_prep'; i++) {
    stepLaneBattle(state, AI_PREP_DURATION_SEC / 4, false, () => 0.1);
  }
  state.activeAttacker = 'systema';
  state.nextPrepSide = 'allies';
  for (const u of state.units) {
    if (u.faction === 'systema') u.hp = 0;
  }
  for (const m of state.miniatures) {
    if (m.faction === 'systema') m.hp = 0;
  }
  let nextEv = stepLaneBattle(state, 0.1, false, () => 0.25);
  for (let i = 0; i < 20 && getLaneBattleHudSnapshot(state).phase !== 'player_prep'; i++) {
    nextEv = stepLaneBattle(state, 0.1, false, () => 0.25);
  }

  assert.equal(state.phase, 'player_prep');
  assert.equal(nextEv.roundCardsGranted, 0);
  assert.equal(state.cardBox.length, 10);
});

test('placeMakerCardInSlot keeps Makers out of unit dropZoneSlots and passive Makers work near building without dying or attacking', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // Hand slot 0 in DEFAULT_BATTLE_DECK is 'magsasaka' (Maker)
  const makerRes = placeMakerCardInSlot(state, 0, 1);
  assert.equal(makerRes.ok, true);
  assert.ok(makerRes.spawned);
  assert.equal(makerRes.spawned.unitClass, 'makers');
  assert.ok(state.dropZoneSlots.every((s) => s.unitId === null), 'Maker must not duplicate into unit dropZoneSlots');
  assert.equal(state.makerSlots[1].unitId, 'magsasaka');
  assert.equal(state.makerSlots[1].deployed, true);

  // Combat unit slot rejects Maker via placeMakerCardInSlot if non-maker hand index (1 = manggugubat)
  assert.equal(placeMakerCardInSlot(state, 1, 0).reason, 'not_maker');

  // Spawn an aggressive Systema invader right next to the building and start Allies battle phase
  const invader = createUnitEntity(state, 'pulis', 'systema', 0, -64, 0);
  state.units.push(invader);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.nextPrepSide = 'systema';
  state.guardianCooldown = 10;

  const maker = makerRes.spawned;
  const initialInvaderHp = invader.hp;
  const initialEastKeepHp = state.eastKeepHp;

  for (let i = 0; i < 60; i++) {
    stepLaneBattle(state, 0.05);
    if (state.phase !== 'battle') break;
  }

  // Maker must remain at full HP (cannot die), never attack invader or East Keep, and stay near West building (-72, 0)
  assert.equal(maker.hp, maker.maxHp);
  assert.equal(invader.hp, initialInvaderHp);
  assert.equal(state.eastKeepHp, initialEastKeepHp);
  assert.ok(maker.x < -55, `Expected passive Maker to stay near building (x=${maker.x})`);
  // Once the Maker completes the building and no combat allies exist, wave transitions cleanly to next prep turn
  assert.equal(getBuiltSlotCount(lanes), 1);
  assert.equal(state.phase, 'ai_prep');
});

test('createCardDropZone3D uses 3"x9.5" zone, 0.75" T/B & 0.25" L/R margins, 2x2 portrait 2" shared Unit+Food slots, and 0.50" spacing', () => {
  const dz = createCardDropZone3D(false, false, 1);
  const colCentersZ = [-42.0, 0.0, 42.0] as const;
  const INCH = 9.0;
  const unitHalfH = PORTRAIT_OUTLINE_HEIGHT_X * 0.5;
  const unitHalfW = PORTRAIT_OUTLINE_WIDTH_Z * 0.5;
  const landHalfH = LANDSCAPE_OUTLINE_HEIGHT_X * 0.5;

  assert.equal(DROP_ZONE_LOCAL_MIN_X, -180.5);
  assert.equal(DROP_ZONE_LOCAL_MAX_X, -95.0);
  assert.equal(DROP_ZONE_LOCAL_MAX_X - DROP_ZONE_LOCAL_MIN_X, 9.5 * INCH);

  for (let col = 0; col < 3; col++) {
    const colZ = colCentersZ[col];
    const mythical = dz.getSlotAnchor(3, col);
    const maker = dz.getSlotAnchor(4, col);
    const u0 = dz.getSlotAnchor(col, 0); // top-left
    const u1 = dz.getSlotAnchor(col, 1); // top-right
    const u2 = dz.getSlotAnchor(col, 2); // bottom-left
    const u3 = dz.getSlotAnchor(col, 3); // bottom-right
    const f0 = dz.getSlotAnchor(5 + col, 0);
    const f2 = dz.getSlotAnchor(5 + col, 2);

    // Middle-aligned Maker & Mythical
    assert.equal(mythical.localZ, colZ);
    assert.equal(maker.localZ, colZ);

    // 0.75" top & bottom margins
    const topMargin = DROP_ZONE_LOCAL_MAX_X - (mythical.localX + landHalfH);
    const bottomMargin = (maker.localX - landHalfH) - DROP_ZONE_LOCAL_MIN_X;
    assert.ok(Math.abs(topMargin - 0.75 * INCH) < 1e-4);
    assert.ok(Math.abs(bottomMargin - 0.75 * INCH) < 1e-4);

    // 0.25" left & right margins and 0.50" middle column spacing
    const leftMargin = (u0.localZ - unitHalfW) - (colZ - 1.5 * INCH);
    const rightMargin = (colZ + 1.5 * INCH) - (u1.localZ + unitHalfW);
    const midGapZ = (u1.localZ - unitHalfW) - (u0.localZ + unitHalfW);
    assert.ok(Math.abs(leftMargin - 0.25 * INCH) < 1e-4);
    assert.ok(Math.abs(rightMargin - 0.25 * INCH) < 1e-4);
    assert.ok(Math.abs(midGapZ - 0.5 * INCH) < 1e-4);
    assert.equal(u0.localZ, u2.localZ);
    assert.equal(u1.localZ, u3.localZ);

    // Shared 2" portrait slot: Unit spans 0..1.5", Food/Tool spans 0.5..2.0" stacked above Unit
    assert.equal(f0.localZ, u0.localZ);
    assert.equal(f2.localZ, u2.localZ);
    assert.ok(f0.localY > u0.localY, 'Food/Tool card layer must sit above Unit card');
    assert.ok(Math.abs((f0.localX - u0.localX) - 0.5 * INCH) < 1e-4);
    assert.ok(Math.abs(((f0.localX + unitHalfH) - (u0.localX - unitHalfH)) - 2.0 * INCH) < 1e-4);

    // 0.50" vertical spacing between Maker, Bottom Row, Top Row, and Mythical
    const gapMakerToBottom = (u2.localX - unitHalfH) - (maker.localX + landHalfH);
    const gapBetweenRows = (u0.localX - unitHalfH) - (f2.localX + unitHalfH);
    const gapTopToMythical = (mythical.localX - landHalfH) - (f0.localX + unitHalfH);
    for (const gap of [gapMakerToBottom, gapBetweenRows, gapTopToMythical]) {
      assert.ok(Math.abs(gap - 0.5 * INCH) < 1e-4, `Expected 0.50" (${0.5 * INCH}u) gap, got ${gap}`);
    }
  }

  // Card Rack sits 2" further left (-115.0) and both Card Rack & Card Box middle-align vertically with the Deployment Zone
  const dropZoneMidX = (DROP_ZONE_LOCAL_MIN_X + DROP_ZONE_LOCAL_MAX_X) * 0.5;
  assert.equal(CARD_RACK_LOCAL_Z, -115.0);
  assert.ok(CARD_RACK_LOCAL_Z < -DROP_ZONE_LOCAL_HALF_Z, 'Card rack should sit in the left space');
  assert.ok(CARD_BOX_LOCAL_Z > DROP_ZONE_LOCAL_HALF_Z, 'Card box should sit in the right space');
  assert.equal(CARD_RACK_LOCAL_X, dropZoneMidX);
  assert.equal(CARD_BOX_LOCAL_X, dropZoneMidX);

  const trayPivot = new THREE.Group();
  trayPivot.position.set(0, 0, CARD_TRAY_Z_OFFSET);
  trayPivot.rotation.y = PREP_BOARD_YAW;
  const rack = createCardRack3D(false, false, 1);
  const box = createCardBox3D(false, false, 1);
  trayPivot.add(dz.group, rack.group, box.group);
  trayPivot.updateMatrixWorld(true);

  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.3, 1850);
  cam.position.copy(PREP_DECK_CAM_POS);
  cam.lookAt(PREP_DECK_LOOK_AT);
  cam.updateMatrixWorld(true);
  const tmp = new THREE.Vector3();
  for (const aspect of [4 / 3, 16 / 9]) {
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    for (let i = 0; i < CARD_RACK_SLOT_COUNT; i++) {
      rack.getCardAnchorLocal(i, tmp).applyMatrix4(trayPivot.matrixWorld).project(cam);
      assert.ok(Math.abs(tmp.x) < 0.96 && Math.abs(tmp.y) < 0.92, `Rack card ${i} out of view at aspect=${aspect}`);
    }
    box.getAnchorLocal(tmp).applyMatrix4(trayPivot.matrixWorld).project(cam);
    assert.ok(Math.abs(tmp.x) < 0.92 && Math.abs(tmp.y) < 0.92, `Card box out of view at aspect=${aspect}`);
  }

  rack.dispose();
  box.dispose();
  dz.dispose();
});

test('post-rotation battle camera activates immediately after turntable rotation and looks 45 degrees down over the building zone & player island', () => {
  // Inactive during prep & while board rotation is still animating
  assert.equal(
    isBattlePostRotationCameraActive('player_prep', PREP_BOARD_YAW, PREP_BOARD_YAW, BOARD_TURN_DURATION),
    false
  );
  assert.equal(
    isBattlePostRotationCameraActive('ai_prep', PREP_BOARD_YAW, PREP_BOARD_YAW, BOARD_TURN_DURATION),
    false
  );
  assert.equal(
    isBattlePostRotationCameraActive('battle', PREP_BOARD_YAW * 0.5, BATTLE_BOARD_YAW, BOARD_TURN_DURATION * 0.5),
    false
  );
  assert.equal(
    isBattlePostRotationCameraActive('battle', BATTLE_BOARD_YAW, BATTLE_BOARD_YAW, BOARD_TURN_DURATION - 0.01),
    false
  );

  // Active immediately once rotation finishes in battle AND remains active across battle -> ai_prep
  assert.equal(
    isBattlePostRotationCameraActive('battle', BATTLE_BOARD_YAW, BATTLE_BOARD_YAW, BOARD_TURN_DURATION),
    true
  );
  assert.equal(
    isBattlePostRotationCameraActive('ai_prep', BATTLE_BOARD_YAW, BATTLE_BOARD_YAW, BOARD_TURN_DURATION),
    true
  );

  // Camera sits above the player's West Island just above/behind the building zone at (-72, 2, 0)
  const buildingZone = createBattleLanes(PLAYER_DEPLOYMENT_ZONE)[0].buildingSlots[0].center;
  assert.ok(
    BATTLE_BUILDING_CAM_POS.x >= ISLAND_WEST_MIN_X &&
      BATTLE_BUILDING_CAM_POS.x <= ISLAND_WEST_MAX_X,
    'Camera X must stay over the player West Island'
  );
  assert.ok(
    BATTLE_BUILDING_CAM_POS.x < buildingZone.x &&
      Math.abs(BATTLE_BUILDING_CAM_POS.x - buildingZone.x) <= 20,
    'Camera sits just above/behind the building zone'
  );
  assert.ok(BATTLE_BUILDING_CAM_POS.y > DEPLOYMENT_GROUND_Y && BATTLE_BUILDING_CAM_POS.y < 60);

  // Looks forward across the player's land (+X) at an exact 45-degree downward pitch
  const forwardX = BATTLE_BUILDING_LOOK_AT.x - BATTLE_BUILDING_CAM_POS.x;
  const forwardZ = BATTLE_BUILDING_LOOK_AT.z - BATTLE_BUILDING_CAM_POS.z;
  const horizDist = Math.hypot(forwardX, forwardZ);
  const dropY = BATTLE_BUILDING_CAM_POS.y - BATTLE_BUILDING_LOOK_AT.y;
  const pitchRad = Math.atan2(dropY, horizDist);
  const pitchDeg = THREE.MathUtils.radToDeg(pitchRad);

  assert.ok(forwardX > 0, 'Camera looks east across the player land toward the bridge');
  assert.ok(Math.abs(pitchDeg - 45) < 1e-4, `Expected 45° downward pitch, got ${pitchDeg}°`);
});

test('cloud close/open transition closes before switching camera at full cover and opens cleanly', () => {
  const start = evaluateCloudTransition(0);
  assert.equal(start.cover, 0);
  assert.equal(start.shouldSwitchCamera, false);
  assert.equal(start.finished, false);

  const midClose = evaluateCloudTransition(CLOUD_TRANSITION_CLOSE_SEC * 0.5);
  assert.ok(midClose.cover > 0.4 && midClose.cover < 0.6);
  assert.equal(midClose.shouldSwitchCamera, false);
  assert.equal(midClose.finished, false);

  const atHold = evaluateCloudTransition(CLOUD_TRANSITION_CLOSE_SEC + CLOUD_TRANSITION_HOLD_SEC * 0.5);
  assert.equal(atHold.cover, 1);
  assert.equal(atHold.shouldSwitchCamera, true);
  assert.equal(atHold.finished, false);

  const midOpen = evaluateCloudTransition(
    CLOUD_TRANSITION_CLOSE_SEC + CLOUD_TRANSITION_HOLD_SEC + 0.12
  );
  assert.ok(midOpen.cover > 0 && midOpen.cover < 1);
  assert.equal(midOpen.shouldSwitchCamera, true);
  assert.equal(midOpen.finished, false);

  const end = evaluateCloudTransition(CLOUD_TRANSITION_TOTAL_SEC + 0.02);
  assert.equal(end.cover, 0);
  assert.equal(end.shouldSwitchCamera, true);
  assert.equal(end.finished, true);
});

test('after every battle round, surviving units reset back to their starting formation and manual positions', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);

  const deployA = deployHandCardDirectToMap(state, 2);
  const deployB = deployHandCardDirectToMap(state, 3);
  assert.equal(deployA.ok, true);
  assert.equal(deployB.ok, true);
  const unitA = deployA.spawned!;
  const unitB = deployB.spawned!;

  // Arrange formation and manually reposition unitB before battle
  setSquadFormation(state, 'diamond');
  repositionPlayerUnitInZone(state, unitB.uid, -52, 8);
  const homeA = { x: unitA.x, y: unitA.y, z: unitA.z, heading: unitA.heading };
  const homeB = { x: unitB.x, y: unitB.y, z: unitB.z, heading: unitB.heading };

  // Advance into Round 1 battle (ai_prep -> battle)
  finishPlayerPrep(state);
  for (let i = 0; i < 12; i++) {
    stepLaneBattle(state, AI_PREP_DURATION_SEC / 5, false, () => 0.2);
    if (state.phase === 'battle') break;
  }
  assert.equal(state.phase, 'battle');

  // March units away from their starting positions across the island/bridge
  for (let i = 0; i < 40; i++) {
    stepLaneBattle(state, 0.1, false, () => 0.25);
  }
  assert.ok(Math.abs(unitA.x - homeA.x) > 3, 'Unit A marched forward during battle');
  assert.ok(Math.abs(unitB.x - homeB.x) > 3, 'Unit B marched forward during battle');

  // Resolve battle round cleanly back to next prep turn
  state.nextPrepSide = 'allies';
  state.siegeEndTimer = 0.05;
  stepLaneBattle(state, 0.1, false, () => 0.25);
  assert.equal(state.phase, 'player_prep');

  // Surviving allies must be reset cleanly to their exact starting positions & headings
  assert.equal(unitA.x, homeA.x);
  assert.equal(unitA.y, homeA.y);
  assert.equal(unitA.z, homeA.z);
  assert.equal(unitA.heading, homeA.heading);
  assert.equal(unitA.animState, 'idle');

  assert.equal(unitB.x, homeB.x);
  assert.equal(unitB.y, homeB.y);
  assert.equal(unitB.z, homeB.z);
  assert.equal(unitB.heading, homeB.heading);
  assert.equal(unitB.animState, 'idle');
});

test('both Player and Systema enforce the 4-combat-unit cap and max-2-per-type rule across deployment paths and rounds', () => {
  assert.equal(MAX_COMBAT_UNITS_DEPLOYED, 4);
  assert.equal(MAX_UNITS_PER_COMBAT_TYPE, 2);

  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = MAX_PEARLS;

  // Player attempts 3rd Frontier via deployHandCard, dropHandCardToZone, and putCardInSlotAndSpawnToMap
  state.hand = ['pulis', 'sundalo', 'arnisador', 'doktor', 'diwata'];
  assert.equal(deployHandCard(state, 0, 0, -48, -6).ok, true);
  assert.equal(deployHandCard(state, 1, 0, -48, 6).ok, true);
  assert.equal(deployHandCard(state, 2, 0, -42, 0).reason, 'type_cap_reached');
  assert.equal(dropHandCardToZone(state, 2, 0, 0).reason, 'type_cap_reached');
  assert.equal(putCardInSlotAndSpawnToMap(state, 2, 0, 0).reason, 'type_cap_reached');

  // Player deploys 2 Weavers to hit 4 total combat units (2 Frontiers + 2 Weavers)
  assert.equal(deployHandCard(state, 3, 0, -54, -6).ok, true);
  assert.equal(deployHandCard(state, 4, 0, -54, 6).ok, true);
  const counts = getFactionCombatUnitCounts(state, 'allies');
  assert.equal(counts.total, 4);
  assert.equal(counts.byType.frontiers, 2);
  assert.equal(counts.byType.weavers, 2);
  assert.equal(counts.byType.fables, 0);

  // Even a new Fable (count 0 < 2) cannot bypass the 4-unit combat cap
  state.hand[0] = 'santelmo';
  assert.equal(deployHandCard(state, 0, 0, -40, 0).reason, 'unit_cap_reached');
  assert.equal(dropHandCardToZone(state, 0, 1, 0).reason, 'unit_cap_reached');
  assert.equal(putCardInSlotAndSpawnToMap(state, 0, 1, 0).reason, 'unit_cap_reached');

  // Makers are non-combat and do not consume the 4 combat slots
  state.hand[1] = 'magsasaka';
  assert.equal(placeMakerCardInSlot(state, 1, 0).ok, true);

  // Frontier miniatures do not count toward the 4-unit leader cap
  assert.ok(state.miniatures.filter((m) => m.faction === 'allies' && m.hp > 0).length === 8);

  // Systema AI spawns waves across Rounds 1..5 cleanly obeying total <= 4 and each class <= 2,
  // even when surviving Systema units persist across rounds
  finishPlayerPrep(state);
  for (let roundIdx = 1; roundIdx <= 5; roundIdx++) {
    for (let i = 0; i < 12 && state.phase === 'ai_prep'; i++) {
      stepLaneBattle(state, AI_PREP_DURATION_SEC / 5, false, () => (roundIdx % 2 === 0 ? 0.8 : 0.2));
    }
    assert.equal(state.phase, 'battle');
    const sysCounts = getFactionCombatUnitCounts(state, 'systema');
    assert.ok(
      sysCounts.total >= 1 && sysCounts.total <= MAX_COMBAT_UNITS_DEPLOYED,
      `Round ${roundIdx} Systema total combat units=${sysCounts.total} exceeded cap ${MAX_COMBAT_UNITS_DEPLOYED}`
    );
    assert.ok(sysCounts.byType.frontiers <= MAX_UNITS_PER_COMBAT_TYPE, `Round ${roundIdx} Systema frontiers=${sysCounts.byType.frontiers}`);
    assert.ok(sysCounts.byType.weavers <= MAX_UNITS_PER_COMBAT_TYPE, `Round ${roundIdx} Systema weavers=${sysCounts.byType.weavers}`);
    assert.ok(sysCounts.byType.fables <= MAX_UNITS_PER_COMBAT_TYPE, `Round ${roundIdx} Systema fables=${sysCounts.byType.fables}`);

    // Keep 2 Systema units alive and advance to next round's prep/ai_prep to verify persistent survival respects caps
    let kept = 0;
    for (const u of state.units) {
      if (u.faction === 'systema') {
        if (kept < 2) {
          kept++;
        } else {
          u.hp = 0;
        }
      }
    }
    state.nextPrepSide = 'systema';
    state.siegeEndTimer = 0.05;
    stepLaneBattle(state, 0.1, false, () => 0.5);
    if (getLaneBattleHudSnapshot(state).phase === 'player_prep') {
      finishPlayerPrep(state);
    }
  }
});

test('all 23 ranged units spawn with exact 10-23 vox attackRange and engage enemies at standoff distance', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';

  const expectedRanges: ReadonlyArray<readonly [Parameters<typeof createUnitEntity>[1], number]> = [
    ['pulis', 15],
    ['sundalo', 20],
    ['bumbero', 10],
    ['tanod', 13],
    ['doktor', 10],
    ['guro', 13],
    ['abogado', 13],
    ['albularyo', 10],
    ['pari', 13],
    ['mangkukulam', 15],
    ['mambabarang', 15],
    ['diwata', 13],
    ['engkanto', 15],
    ['tamawo', 15],
    ['tsuper', 10],
    ['musikero', 13],
    ['santelmo', 18],
    ['tigmamanukan', 20],
    ['lalahon', 23],
    ['mayari', 23],
    ['sidapa', 23],
    ['sarimanok', 23],
    ['lakapati', 23],
  ];

  for (const [unitId, expected] of expectedRanges) {
    const ent = createUnitEntity(state, unitId, 'allies', 0, -20, 0);
    assert.equal(ent.attackRange, expected, `${unitId}: expected attackRange=${expected}, got ${ent.attackRange}`);
  }

  // Verify 23-vox Lalahon engages enemy at 22 vox standoff without walking closer
  const lalahon = createUnitEntity(state, 'lalahon', 'allies', 0, -22, 0);
  const enemy = createUnitEntity(state, 'sundalo', 'systema', 0, 0, 0);
  state.units.push(lalahon, enemy);
  const startX = lalahon.x;
  const ev = stepLaneBattle(state, 0.05);
  assert.equal(lalahon.animState, 'attack', 'Lalahon should attack enemy 22 vox away within 23 vox range');
  assert.equal(lalahon.x, startX, 'Lalahon should hold position while target is in range');
  assert.ok(ev.projectiles.some((p) => p.kind === 'orb'), 'Lalahon should fire projectile across 22 vox');
});

test('all deck cards including Mythicals, Makers, Tools, and Food populate hand/cardBox/queue and Mythics deploy from hand to Section 3', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const setup = deriveBattleSetupFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(lanes, setup.battleDeck, {
    selectedIslands: setup.selectedIslands,
    mythicalIds: setup.mythicalIds,
    toolIds: setup.toolIds,
    foodIds: setup.foodIds,
    extraUnitIds: setup.allUnitIds,
  });

  const combinedPool = [...state.hand, ...state.cardBox, ...state.queue];
  for (const mythicId of setup.mythicalIds) {
    assert.ok(combinedPool.includes(mythicId), `Expected Mythical ${mythicId} inside playable deck pool`);
  }
  for (const makerId of DEFAULT_PLAYER_DECK.makerIds) {
    assert.ok(combinedPool.includes(makerId), `Expected Maker ${makerId} inside playable deck pool`);
  }
  for (const toolId of setup.toolIds) {
    assert.ok(combinedPool.includes(toolId), `Expected Tool ${toolId} inside playable deck pool`);
  }
  for (const foodId of setup.foodIds) {
    assert.ok(combinedPool.includes(foodId), `Expected Food ${foodId} inside playable deck pool`);
  }

  // At least one Mythical is dealt into the opening 5-card hand
  const mythicIdx = state.hand.findIndex((id) =>
    setup.mythicalIds.includes(id as (typeof setup.mythicalIds)[number])
  );
  assert.ok(mythicIdx >= 0, 'Opening hand should include a Mythical card from the deck');

  state.pearls = 999;
  const deployMythicFromHand = deployHandCardDirectToMap(state, mythicIdx);
  assert.equal(deployMythicFromHand.ok, true, 'Mythical card in hand should deploy directly to island Section 3');
  assert.equal(isMythicHeroId(deployMythicFromHand.spawned!.unitId), true);
  assert.equal(deployMythicFromHand.slot?.sectionIndex, 3);

  // Enforces MAX_MYTHIC_UNITS_DEPLOYED (3) and already_deployed across hand cards
  const dupId = deployMythicFromHand.spawned!.unitId;
  state.hand[0] = dupId;
  const dupRes = deployHandCardDirectToMap(state, 0);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.reason, 'already_deployed');

  const extraMythics = (['bakunawa', 'apolaki', 'mayari', 'sidapa'] as const).filter((id) => id !== dupId);
  state.hand[0] = extraMythics[0];
  state.hand[1] = extraMythics[1];
  state.hand[2] = extraMythics[2];
  assert.equal(deployHandCardDirectToMap(state, 0).ok, true);
  assert.equal(deployHandCardDirectToMap(state, 1).ok, true);
  const capRes = deployHandCardDirectToMap(state, 2);
  assert.equal(capRes.ok, false);
  assert.equal(capRes.reason, 'mythic_cap_reached');
  assert.equal(
    state.units.filter((u) => u.faction === 'allies' && isMythicHeroId(u.unitId) && u.hp > 0).length,
    MAX_MYTHIC_UNITS_DEPLOYED
  );
});

test('5-HP Crafting match rule deducts 1 HP per lost clash until reaching 0 HP for victory or defeat', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  assert.equal(state.playerHp, PLAYER_MAX_HP);
  assert.equal(state.enemyHp, PLAYER_MAX_HP);

  for (let lost = 1; lost < PLAYER_MAX_HP; lost++) {
    state.phase = 'battle';
    state.activeAttacker = 'allies';
    state.nextPrepSide = 'systema';
    state.units = [];
    state.miniatures = [];
    state.siegeEndTimer = 0.05;
    stepLaneBattle(state, 0.1, false, () => 0.4);
    assert.equal(state.enemyHp, PLAYER_MAX_HP - lost);
    assert.equal(state.outcome, 'ongoing');
  }

  // Final enemy HP triggers match victory
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.units = [];
  state.miniatures = [];
  state.siegeEndTimer = 0.05;
  stepLaneBattle(state, 0.1, false, () => 0.4);
  assert.equal(state.enemyHp, 0);
  assert.equal(state.outcome, 'victory');
  assert.equal(state.phase, 'finished');

  // Verify player HP loss reaching 0 triggers defeat
  const defeatState = createLaneBattleState(lanes);
  for (let lost = 1; lost < PLAYER_MAX_HP; lost++) {
    defeatState.phase = 'battle';
    defeatState.activeAttacker = 'systema';
    defeatState.nextPrepSide = 'allies';
    defeatState.units = [];
    defeatState.miniatures = [];
    defeatState.siegeEndTimer = 0.05;
    stepLaneBattle(defeatState, 0.1, false, () => 0.4);
    assert.equal(defeatState.playerHp, PLAYER_MAX_HP - lost);
    assert.equal(defeatState.outcome, 'ongoing');
  }
  defeatState.phase = 'battle';
  defeatState.activeAttacker = 'systema';
  defeatState.units = [];
  defeatState.miniatures = [];
  defeatState.siegeEndTimer = 0.05;
  stepLaneBattle(defeatState, 0.1, false, () => 0.4);
  assert.equal(defeatState.playerHp, 0);
  assert.equal(defeatState.outcome, 'defeat');
  assert.equal(defeatState.phase, 'finished');
});

test('battleUnitProfiles and PlayBattleHud expose live unit HP bars instead of point scores alongside Round Stage Timer', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.hand = ['pulis', 'apolaki', ...state.hand.slice(2)];
  state.pearls = MAX_PEARLS;
  assert.equal(deployHandCard(state, 0, 0, -48, 0).ok, true);
  assert.equal(deployHandCard(state, 1, 0, -42, 0).ok, true);

  const enemy = createUnitEntity(state, 'sundalo', 'systema', 0, 42, 0);
  state.units.push(enemy);
  state.phase = 'battle';

  const allyUnit = state.units.find((u) => u.unitId === 'pulis')!;
  allyUnit.hp = Math.max(1, Math.floor(allyUnit.maxHp / 2));

  const hud = getLaneBattleHudSnapshot(state);
  assert.ok(hud.battleUnitProfiles.length >= 3);
  const pulisProfile = hud.battleUnitProfiles.find((p) => p.unitId === 'pulis');
  const enemyProfile = hud.battleUnitProfiles.find((p) => p.faction === 'systema');
  assert.ok(pulisProfile);
  assert.equal(pulisProfile.hp, allyUnit.hp);
  assert.equal(pulisProfile.maxHp, allyUnit.maxHp);
  assert.ok(enemyProfile);

  const html = renderToStaticMarkup(
    React.createElement(PlayBattleHud, {
      battleHud: hud,
      battlePaused: false,
      inspectingCharacter: false,
      settings: {
        masterVolume: 70,
        sfxEnabled: true,
        reducedMotion: false,
        qualityPreset: 'high',
      },
      onFinishPlayerPrep: () => {},
      onTogglePause: () => {},
      onResetBattle: () => {},
      onSwitchIsland: () => {},
      onSetSquadFormation: () => {},
    })
  );

  assert.match(html, /data-testid="turn-phase-hud"/);
  assert.match(html, />ROUND<\/span>/);
  assert.match(html, />STAGE<\/span>/);
  assert.match(html, />TIMER<\/span>/);
  assert.match(html, /data-testid="battle-unit-profiles"/);
  assert.match(html, /role="progressbar"/);
  assert.match(html, new RegExp(`${allyUnit.hp}/${allyUnit.maxHp}`));
  assert.equal(html.includes('0 pts'), false);
});

