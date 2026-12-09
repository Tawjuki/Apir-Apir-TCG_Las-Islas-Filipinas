import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DECK_ISLAND_REQUIRED_COUNT,
  DECK_MAX_CARD_COPIES,
  DECK_MAX_MYTHICAL_COPIES,
  DECK_QUOTAS,
  DECK_TOTAL_CARDS,
  DEFAULT_PLAYER_DECK,
  FOOD_CARDS,
  TOOL_CARDS,
  addCardToDeck,
  autoFillPlayerDeck,
  clonePlayerDeck,
  createEmptyPlayerDeck,
  deriveBattleSetupFromPlayerDeck,
  derivePhygitalCardPoolFromPlayerDeck,
  getDeckCounts,
  normalizePlayerDeck,
  removeCardFromDeck,
  toggleDeckIsland,
  validatePlayerDeck,
} from './deck';
import {
  createLaneBattleState,
  getLaneBattleHudSnapshot,
  switchPlayerIsland,
} from './laneBattle';
import { createBattleLanes } from './lanes';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

test('default player deck satisfies updated quotas (16U / 3M / 3Mk / 4T / 4F) and 3-of-5 islands', () => {
  const result = validatePlayerDeck(DEFAULT_PLAYER_DECK);
  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
  assert.equal(result.counts.islands, 3);
  assert.equal(result.counts.unit, 16);
  assert.equal(result.counts.mythical, 3);
  assert.equal(result.counts.maker, 3);
  assert.equal(result.counts.tool, 4);
  assert.equal(result.counts.food, 4);
  assert.equal(result.counts.totalCards, DECK_TOTAL_CARDS);
  assert.equal(DECK_TOTAL_CARDS, 30);
});

test('island toggle enforces maximum 3 out of 5 islands', () => {
  let deck = createEmptyPlayerDeck();
  for (const idx of [0, 2, 4] as const) {
    const res = toggleDeckIsland(deck, idx);
    assert.equal(res.changed, true);
    deck = res.nextDeck;
  }
  assert.deepEqual(deck.selectedIslands, [0, 2, 4]);

  const fourth = toggleDeckIsland(deck, 1);
  assert.equal(fourth.changed, false);
  assert.equal(fourth.reason, 'limit_reached');

  const removeRes = toggleDeckIsland(deck, 2);
  assert.equal(removeRes.changed, true);
  assert.deepEqual(removeRes.nextDeck.selectedIslands, [0, 4]);

  const replaceRes = toggleDeckIsland(removeRes.nextDeck, 3);
  assert.equal(replaceRes.changed, true);
  assert.deepEqual(replaceRes.nextDeck.selectedIslands, [0, 3, 4]);
});

test('unit category rejects maker IDs and enforces 16-card cap and 2-copy limit', () => {
  let deck = createEmptyPlayerDeck();

  const wrongClass = addCardToDeck(deck, 'unit', 'magsasaka');
  assert.equal(wrongClass.added, false);
  assert.equal(wrongClass.reason, 'invalid_card');

  const c1 = addCardToDeck(deck, 'unit', 'sundalo');
  const c2 = addCardToDeck(c1.nextDeck, 'unit', 'sundalo');
  const c3 = addCardToDeck(c2.nextDeck, 'unit', 'sundalo');
  assert.equal(c1.added, true);
  assert.equal(c2.added, true);
  assert.equal(c3.added, false);
  assert.equal(c3.reason, 'copy_limit_reached');
  assert.equal(DECK_MAX_CARD_COPIES, 2);

  deck = c2.nextDeck;
  const rem = removeCardFromDeck(deck, 'unit', 'sundalo');
  assert.equal(rem.removed, true);
  assert.equal(rem.nextDeck.unitIds.length, 1);

  const filled = autoFillPlayerDeck(createEmptyPlayerDeck());
  const validation = validatePlayerDeck(filled);
  assert.equal(validation.valid, true);
  assert.equal(getDeckCounts(filled).unit, DECK_QUOTAS.unit);
  assert.equal(getDeckCounts(filled).mythical, DECK_QUOTAS.mythical);
  assert.equal(getDeckCounts(filled).tool, DECK_QUOTAS.tool);
  assert.equal(getDeckCounts(filled).food, DECK_QUOTAS.food);

  const overflow = addCardToDeck(filled, 'unit', 'tikbalang');
  assert.equal(overflow.added, false);
  assert.equal(overflow.reason, 'category_full');
});

test('mythical allows 3 unique heroes and tool/food catalogs enforce 4-card caps', () => {
  let deck = createEmptyPlayerDeck();
  const m1 = addCardToDeck(deck, 'mythical', 'bakunawa');
  assert.equal(m1.added, true);
  const dup = addCardToDeck(m1.nextDeck, 'mythical', 'bakunawa');
  assert.equal(dup.added, false);
  assert.equal(dup.reason, 'copy_limit_reached');
  assert.equal(DECK_MAX_MYTHICAL_COPIES, 1);

  const m2 = addCardToDeck(m1.nextDeck, 'mythical', 'apolaki');
  const m3 = addCardToDeck(m2.nextDeck, 'mythical', 'mayari');
  const m4 = addCardToDeck(m3.nextDeck, 'mythical', 'sidapa');
  assert.equal(m2.added, true);
  assert.equal(m3.added, true);
  assert.equal(m4.added, false);
  assert.equal(m4.reason, 'category_full');
  assert.deepEqual(m3.nextDeck.mythicalIds, ['bakunawa', 'apolaki', 'mayari']);

  deck = m3.nextDeck;
  assert.equal(TOOL_CARDS.length, 10);
  assert.equal(FOOD_CARDS.length, 10);
  for (let i = 0; i < 4; i++) {
    deck = addCardToDeck(deck, 'tool', TOOL_CARDS[i].id).nextDeck;
    deck = addCardToDeck(deck, 'food', FOOD_CARDS[i].id).nextDeck;
  }
  assert.equal(addCardToDeck(deck, 'tool', TOOL_CARDS[4].id).reason, 'category_full');
  assert.equal(addCardToDeck(deck, 'food', FOOD_CARDS[4].id).reason, 'category_full');
});

test('normalizePlayerDeck sanitizes corrupted entries, migrates legacy IDs, and forwards equipment', () => {
  const dirty = normalizePlayerDeck({
    selectedIslands: [4, 2, 4, 99, 1, 0],
    unitIds: ['sundalo', 'magsasaka', 'bad_id', 'diwata', 'santelmo'],
    mythicalIds: ['bakunawa', 'not_a_mythic', 'bakunawa', 'sidapa'],
    makerIds: ['panday', 'sundalo'],
    toolIds: ['kampilan_whetstone', 'unknown_tool', 'itak'],
    foodIds: ['buko_nectar', 'banana_cue'],
  });
  assert.deepEqual(dirty.selectedIslands, [1, 2, 4]);
  assert.equal(dirty.selectedIslands.length, DECK_ISLAND_REQUIRED_COUNT);
  assert.deepEqual(dirty.unitIds, ['sundalo', 'diwata', 'santelmo']);
  assert.deepEqual(dirty.mythicalIds, ['bakunawa', 'sidapa']);
  assert.deepEqual(dirty.makerIds, ['panday']);
  assert.deepEqual(dirty.toolIds, ['kampilan', 'itak']);
  assert.deepEqual(dirty.foodIds, ['taho', 'banana_cue']);

  const legacyMigrated = normalizePlayerDeck({
    selectedIslands: [0, 1, 2],
    mythicalId: 'lalahon',
  });
  assert.deepEqual(legacyMigrated.mythicalIds, ['lalahon']);

  const valid = clonePlayerDeck(DEFAULT_PLAYER_DECK);
  valid.selectedIslands = [1, 3, 4];
  const setup = deriveBattleSetupFromPlayerDeck(valid);
  assert.deepEqual(setup.selectedIslands, [1, 3, 4]);
  assert.equal(setup.battleDeck.length, 8);
  assert.equal(new Set(setup.battleDeck).size, 8);
  assert.equal(setup.allUnitIds.length, valid.unitIds.length + valid.makerIds.length);
  assert.equal(setup.toolIds.length, 4);
  assert.equal(setup.foodIds.length, 4);
});

test('createLaneBattleState restricts West Islands to the 3 selected deck islands', () => {
  const deck = clonePlayerDeck(DEFAULT_PLAYER_DECK);
  deck.selectedIslands = [1, 3, 4];
  const setup = deriveBattleSetupFromPlayerDeck(deck);

  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    setup.battleDeck,
    { selectedIslands: setup.selectedIslands }
  );

  const hud = getLaneBattleHudSnapshot(state);
  assert.equal(hud.activeWestIsland, 1);
  assert.deepEqual(
    hud.westIslands.map((isl) => isl.index),
    [1, 3, 4]
  );

  const rejected = switchPlayerIsland(state, 0);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'invalid_island');

  const sw3 = switchPlayerIsland(state, 3);
  assert.equal(sw3.ok, true);
  assert.equal(sw3.changed, true);
  assert.equal(state.activeWestIsland, 3);

  const sw4 = switchPlayerIsland(state, 4);
  assert.equal(sw4.ok, true);
  assert.equal(sw4.changed, true);
  assert.equal(getLaneBattleHudSnapshot(state).activeWestIsland, 4);
});

test('derivePhygitalCardPoolFromPlayerDeck yields 30 unordered deck entries and tolerates legacy orderedSlots saves', () => {
  const pool = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  assert.equal(pool.length, 30);
  assert.equal(pool.filter((c) => c.category === 'unit').length, 16);
  assert.equal(pool.filter((c) => c.category === 'mythical').length, 3);
  assert.equal(pool.filter((c) => c.category === 'maker').length, 3);
  assert.equal(pool.filter((c) => c.category === 'tool').length, 4);
  assert.equal(pool.filter((c) => c.category === 'food').length, 4);

  // Legacy deck object containing old orderedSlots normalizes cleanly
  const legacyWithSlots = normalizePlayerDeck({
    selectedIslands: [0, 1, 2],
    unitIds: DEFAULT_PLAYER_DECK.unitIds,
    mythicalIds: DEFAULT_PLAYER_DECK.mythicalIds,
    makerIds: DEFAULT_PLAYER_DECK.makerIds,
    toolIds: DEFAULT_PLAYER_DECK.toolIds,
    foodIds: DEFAULT_PLAYER_DECK.foodIds,
    orderedSlots: [{ code: '001', category: 'maker', cardId: 'magsasaka' }],
  });
  assert.equal(derivePhygitalCardPoolFromPlayerDeck(legacyWithSlots).length, 30);
});
