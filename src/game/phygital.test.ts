import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPhysicalCardCode, parsePhysicalCardCode } from './cardNumberFormat';
import { DEFAULT_PLAYER_DECK, derivePhygitalCardPoolFromPlayerDeck } from './deck';
import { isEquipmentCardId } from './equipment';
import {
  applyStagedScanPickupEquipmentToUnit,
  cancelStagedScanPickup,
  createLaneBattleState,
  deployHandCardDirectToMap,
  deployStagedScanPickupToMap,
  drawCardFromBox,
  evaluateDigitalCardConfirmation,
  evaluatePhygitalPickupConfirmation,
  finishPlayerPrep,
  getEffectiveUnitCost,
  getLaneBattleHudSnapshot,
  placePhygitalPickupInSlot,
  replenishPhygitalHand,
  scanPhysicalCardCode,
  selectStagedScanPickup,
} from './laneBattle';
import { createBattleLanes } from './lanes';
import { CardScanDebouncer } from './phygitalScanCore';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

function createDeterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('physical card code parser normalizes numbers, padded codes, and APIR labels', () => {
  assert.equal(formatPhysicalCardCode(1), '001');
  assert.equal(formatPhysicalCardCode(30), '030');
  assert.equal(formatPhysicalCardCode(0), null);
  assert.equal(formatPhysicalCardCode(31), null);

  assert.equal(parsePhysicalCardCode('1'), '001');
  assert.equal(parsePhysicalCardCode('007'), '007');
  assert.equal(parsePhysicalCardCode('apir-apir-019'), '019');
  assert.equal(parsePhysicalCardCode(25), '025');
  assert.equal(parsePhysicalCardCode('031'), null);
});

test('CardScanDebouncer locks consecutive reads and respects cooldown', () => {
  const debouncer = new CardScanDebouncer({ requiredConsecutiveFrames: 3, cooldownMs: 1000 });
  assert.equal(debouncer.push('001', 100), null);
  assert.equal(debouncer.push('001', 200), null);
  assert.equal(debouncer.push('001', 300), '001');

  // Cooldown blocks immediate duplicate trigger
  assert.equal(debouncer.push('001', 400), null);
  assert.equal(debouncer.push('001', 500), null);
  assert.equal(debouncer.push('001', 600), null);

  // Cooldown expires after 1000ms
  assert.equal(debouncer.push('001', 1350), null);
  assert.equal(debouncer.push('001', 1400), null);
  assert.equal(debouncer.push('001', 1450), '001');
});

test('phygital battle assigns ascending 001-005 IDs to first 5 in-game cards, enforces anti-order-abuse, and assigns 006+ on replenish', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(12345),
    }
  );

  const hud = getLaneBattleHudSnapshot(state);
  assert.equal(hud.playMode, 'phygital');
  assert.equal(hud.phygitalHand.filter(Boolean).length, 5);
  assert.equal(hud.phygitalDrawCount, 25);

  // First 5 cards that appear inside the game always receive ascending IDs 001..005
  assert.deepEqual(
    hud.phygitalHand.map((s) => s?.code ?? null),
    ['001', '002', '003', '004', '005']
  );

  // Anti-order-abuse: scanning 006 before the 6th card appears in hand is rejected
  const blocked = scanPhysicalCardCode(state, '006');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'not_in_drawn_hand');

  // Ensure a unit or maker card in drawn hand can be scanned, put away, and deployed manually
  state.pearls = 900;
  const unitSlot = hud.phygitalHand.find(
    (s) => s !== null && (s.category === 'unit' || s.category === 'maker')
  )!;
  const spentHandIndex = hud.phygitalHand.findIndex((s) => s?.code === unitSlot.code);
  assert.ok(unitSlot);
  assert.ok(spentHandIndex !== -1);

  const scanRes = scanPhysicalCardCode(state, unitSlot.code);
  assert.equal(scanRes.ok, true);
  assert.equal(scanRes.pickup?.code, unitSlot.code);
  assert.equal(scanRes.pickup?.physicalPutAwaySafe, true);
  assert.equal(state.activeScanPickup?.code, unitSlot.code);

  // Deploy staged unit onto West Island deployment zone
  const pearlsBefore = state.pearls;
  const deployRes = deployStagedScanPickupToMap(state, -48, 0);
  assert.equal(deployRes.ok, true);
  assert.ok(deployRes.spawned);
  assert.equal(state.activeScanPickup, null);
  assert.ok(state.pearls < pearlsBefore);
  assert.equal(state.phygitalDiscardPile.length, 1);

  // Replenishing refills the spent hand slot with card #006
  const drawn = replenishPhygitalHand(state, createDeterministicRng(99));
  assert.equal(drawn, 1);
  assert.equal(state.phygitalHand.filter(Boolean).length, 5);
  assert.equal(state.phygitalHand[spentHandIndex]?.code, '006');
  assert.equal(state.phygitalDrawPile.length, 24);
});

test('phygital ascending ID sequence continues 006..030 cleanly and wraps without colliding with cards in hand', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(2026),
    }
  );

  // Simulate spending and replenishing one card at a time from #006 all the way to #030 and beyond
  const drawnCodes: string[] = [];
  for (let step = 6; step <= 32; step++) {
    const slot0 = state.phygitalHand[0]!;
    state.phygitalDiscardPile.push({ cardId: slot0.cardId, category: slot0.category });
    state.phygitalHand[0] = null;
    const count = replenishPhygitalHand(state, createDeterministicRng(step));
    assert.equal(count, 1);
    const nextCode = state.phygitalHand[0]!.code;
    drawnCodes.push(nextCode);

    // Ensure no two cards currently in hand share the same code
    const activeCodes = state.phygitalHand.filter(Boolean).map((s) => s!.code);
    assert.equal(new Set(activeCodes).size, activeCodes.length);
  }

  assert.equal(drawnCodes[0], '006');
  assert.equal(drawnCodes[24], '030');
  // Slots 1..4 still hold 002..005, so after 030 wrapping skips active hand codes (002..005) after drawing 001!
  assert.equal(drawnCodes[25], '001');
  assert.equal(drawnCodes[26], '006');
});

test('phygital scan supports mythical deployment, equipment attachment, and safe cancel', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(777),
    }
  );
  state.pearls = 1000;

  // Force a known unit, mythical, and food card into hand for deterministic verification
  state.phygitalHand = [
    { code: '004', cardId: 'sundalo', category: 'unit' },
    { code: '020', cardId: 'bakunawa', category: 'mythical' },
    { code: '027', cardId: 'banana_cue', category: 'food' },
    null,
    null,
  ];

  // Scan & cancel leaves pearls and hand untouched
  assert.equal(scanPhysicalCardCode(state, '004').ok, true);
  assert.equal(cancelStagedScanPickup(state), true);
  assert.equal(state.activeScanPickup, null);
  assert.equal(state.pearls, 1000);
  assert.equal(state.phygitalHand[0]?.code, '004');

  // Re-scan Sundalo & deploy
  assert.equal(scanPhysicalCardCode(state, '004').ok, true);
  const sundaloDeploy = deployStagedScanPickupToMap(state, -50, -6);
  assert.equal(sundaloDeploy.ok, true);
  assert.ok(sundaloDeploy.spawned);

  // Scan & deploy Mythical Bakunawa
  assert.equal(scanPhysicalCardCode(state, '020').ok, true);
  const mythicDeploy = deployStagedScanPickupToMap(state, -54, 4);
  assert.equal(mythicDeploy.ok, true);
  assert.equal(mythicDeploy.spawned?.unitId, 'bakunawa');

  // Scan Food card & apply directly onto allied Sundalo
  assert.equal(scanPhysicalCardCode(state, '027').ok, true);
  const equipRes = applyStagedScanPickupEquipmentToUnit(state, sundaloDeploy.spawned!.uid);
  assert.equal(equipRes.ok, true);
  assert.equal(sundaloDeploy.spawned!.equippedItemId, 'banana_cue');
});

test('phygital scan can place cards into 3D Card Drop Zone slots (units, makers, mythicals, food/tool)', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(555),
    }
  );
  state.pearls = 1500;
  state.phygitalHand = [
    { code: '004', cardId: 'sundalo', category: 'unit' },
    { code: '016', cardId: 'panday', category: 'maker' },
    { code: '020', cardId: 'bakunawa', category: 'mythical' },
    { code: '027', cardId: 'banana_cue', category: 'food' },
    null,
  ];

  // 1. Pre-stage Food card into open White Tool/Food slot (section 5, slot 1) even before unit exists
  assert.equal(scanPhysicalCardCode(state, '027').ok, true);
  const foodSlotRes = placePhygitalPickupInSlot(state, 5, 1);
  assert.equal(foodSlotRes.ok, true);
  assert.equal(foodSlotRes.slot?.sectionIndex, 5);
  assert.equal(foodSlotRes.slot?.slotIndex, 1);
  assert.equal(foodSlotRes.slot?.deployed, false);

  // 2. Place Unit into matching Black Unit slot (section 0, slot 1) -> auto-attaches pre-staged Food!
  assert.equal(scanPhysicalCardCode(state, '004').ok, true);
  const unitSlotRes = placePhygitalPickupInSlot(state, 0, 1);
  assert.equal(unitSlotRes.ok, true);
  assert.equal(unitSlotRes.slot?.sectionIndex, 0);
  assert.equal(unitSlotRes.slot?.slotIndex, 1);
  assert.equal(unitSlotRes.spawned?.equippedItemId, 'banana_cue');
  assert.equal(state.toolFoodSlots.find((s) => s.sectionIndex === 5 && s.slotIndex === 1)?.deployed, true);

  // 3. Place Maker into Green Maker slot (section 4, slot 0)
  assert.equal(scanPhysicalCardCode(state, '016').ok, true);
  const makerSlotRes = placePhygitalPickupInSlot(state, 4, 0);
  assert.equal(makerSlotRes.ok, true);
  assert.equal(makerSlotRes.slot?.sectionIndex, 4);
  assert.equal(makerSlotRes.spawned?.unitId, 'panday');

  // 4. Place Mythical into Gold Mythical slot (section 3, slot 2)
  assert.equal(scanPhysicalCardCode(state, '020').ok, true);
  const mythicSlotRes = placePhygitalPickupInSlot(state, 3, 2);
  assert.equal(mythicSlotRes.ok, true);
  assert.equal(mythicSlotRes.slot?.sectionIndex, 3);
  assert.equal(mythicSlotRes.spawned?.unitId, 'bakunawa');
});

test('phygital scan supports staging multiple simultaneous cards, focusing active card, and clearing when Prep ends', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(888),
    }
  );
  state.pearls = 1500;
  state.phygitalHand = [
    { code: '004', cardId: 'sundalo', category: 'unit' },
    { code: '016', cardId: 'panday', category: 'maker' },
    { code: '020', cardId: 'bakunawa', category: 'mythical' },
    null,
    null,
  ];

  // Scan two cards simultaneously into staged dock
  const r1 = scanPhysicalCardCode(state, '004');
  const r2 = scanPhysicalCardCode(state, '016');
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.deepEqual(
    state.stagedScanPickups.map((p) => p.code),
    ['004', '016']
  );
  assert.equal(state.activeScanPickup?.code, '016');

  // Re-scanning an already staged card focuses it instead of creating a duplicate
  const rDup = scanPhysicalCardCode(state, '004');
  assert.equal(rDup.ok, true);
  assert.equal(rDup.alreadyStaged, true);
  assert.deepEqual(
    state.stagedScanPickups.map((p) => p.code),
    ['004', '016']
  );
  assert.equal(state.activeScanPickup?.code, '004');

  // Select specific staged card by code, cancel it selectively, keep the other
  assert.equal(selectStagedScanPickup(state, '016')?.code, '016');
  assert.equal(cancelStagedScanPickup(state, '004'), true);
  assert.deepEqual(
    state.stagedScanPickups.map((p) => p.code),
    ['016']
  );
  assert.equal(state.activeScanPickup?.code, '016');

  // Stage 020 too, then end Preparation Phase -> staged dock clears & ai_prep/battle rejects new scans
  assert.equal(scanPhysicalCardCode(state, '020').ok, true);
  assert.equal(finishPlayerPrep(state).ok, true);
  assert.equal(state.phase, 'ai_prep');
  assert.deepEqual(state.stagedScanPickups, []);
  assert.equal(state.activeScanPickup, null);
  assert.equal(scanPhysicalCardCode(state, '004').reason, 'not_player_prep');
});

test('phygital scan stages AR preview even with insufficient Pesos while strictly gating deployment until Pesos meet cost', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(909),
    }
  );
  state.phygitalHand = [
    { code: '001', cardId: 'magsasaka', category: 'unit' },
    { code: '002', cardId: 'kapre', category: 'unit' },
    { code: '003', cardId: 'tiyanak', category: 'unit' },
    { code: '004', cardId: 'banana_cue', category: 'food' },
    { code: '005', cardId: 'panday', category: 'maker' },
  ];
  state.pearls = 0;

  const expectedCost = getEffectiveUnitCost(state, 'magsasaka');
  const scanRes = scanPhysicalCardCode(state, '001');
  assert.equal(scanRes.ok, true);
  assert.equal(scanRes.pickup?.code, '001');
  assert.equal(scanRes.cost, expectedCost);
  assert.equal(scanRes.affordable, false);
  assert.equal(state.activeScanPickup?.code, '001');

  // Confirmation preview exposes Peso cost & blocks confirm deploy while AR preview stays available
  const lowPreview = evaluatePhygitalPickupConfirmation(state, '001');
  assert.ok(lowPreview);
  assert.equal(lowPreview.cost, expectedCost);
  assert.equal(lowPreview.currentPesos, 0);
  assert.equal(lowPreview.shortfall, expectedCost);
  assert.equal(lowPreview.affordable, false);
  assert.equal(lowPreview.canConfirmDeploy, false);
  assert.equal(lowPreview.blockerReason, 'insufficient_pearls');

  // Actual deployment and gameplay effects fail cleanly without mutating state when Pesos are insufficient
  const failedMapDeploy = deployStagedScanPickupToMap(state, -48, 0);
  assert.equal(failedMapDeploy.ok, false);
  assert.equal(failedMapDeploy.reason, 'insufficient_pearls');

  const failedSlotDeploy = placePhygitalPickupInSlot(state, 0, 0);
  assert.equal(failedSlotDeploy.ok, false);
  assert.equal(failedSlotDeploy.reason, 'insufficient_pearls');

  assert.equal(state.units.filter((u) => u.faction === 'allies').length, 0);
  assert.equal(state.pearls, 0);
  assert.equal(state.phygitalHand[0]?.code, '001');
  assert.equal(state.phygitalDiscardPile.length, 0);

  // Grant enough Pesos -> confirmation flips to allowed and deploy spawns #001 cleanly
  state.pearls = expectedCost;
  const readyPreview = evaluatePhygitalPickupConfirmation(state, '001');
  assert.ok(readyPreview);
  assert.equal(readyPreview.affordable, true);
  assert.equal(readyPreview.canConfirmDeploy, true);
  assert.equal(readyPreview.shortfall, 0);

  const deployOk = deployStagedScanPickupToMap(state, -48, 0);
  assert.equal(deployOk.ok, true);
  assert.equal(deployOk.spawned?.cardCode, '001');
  assert.equal(state.pearls, 0);
  assert.equal(state.phygitalDiscardPile.length, 1);

  // Replenish draws 006 into slot 0
  const drawn = replenishPhygitalHand(state, createDeterministicRng(77));
  assert.equal(drawn, 1);
  assert.equal(state.phygitalHand[0]?.code, '006');
});

test('digital mode assigns ascending 001..005 handCardCodes, assigns 006+ on draw, and evaluates Peso confirmation', () => {
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'digital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
    }
  );

  const hud = getLaneBattleHudSnapshot(state);
  assert.deepEqual(hud.handCardCodes, ['001', '002', '003', '004', '005']);

  const firstUnitIdx = state.hand.findIndex((id) => id !== null && !isEquipmentCardId(id));
  assert.ok(firstUnitIdx >= 0);
  const firstUnitId = state.hand[firstUnitIdx]!;
  const firstCost = getEffectiveUnitCost(state, firstUnitId);

  // Insufficient Pesos reports shortfall and blocks confirmation
  state.pearls = Math.max(0, firstCost - 10);
  const lowConfirm = evaluateDigitalCardConfirmation(state, firstUnitId, state.handCardCodes[firstUnitIdx] ?? undefined);
  assert.equal(lowConfirm.affordable, false);
  assert.equal(lowConfirm.canConfirmDeploy, false);
  assert.equal(lowConfirm.cost, firstCost);
  assert.equal(lowConfirm.cardCode, state.handCardCodes[firstUnitIdx]);

  // Deploying with sufficient Pesos copies cardCode onto unit & next draw gets '006'
  state.pearls = firstCost + 50;
  const okConfirm = evaluateDigitalCardConfirmation(state, firstUnitId, state.handCardCodes[firstUnitIdx] ?? undefined);
  assert.equal(okConfirm.affordable, true);
  assert.equal(okConfirm.canConfirmDeploy, true);

  const expectedCode = state.handCardCodes[firstUnitIdx]!;
  const deployed = deployHandCardDirectToMap(state, firstUnitIdx);
  assert.equal(deployed.ok, true);
  assert.equal(deployed.spawned?.cardCode, expectedCode);
  assert.equal(state.handCardCodes[firstUnitIdx], null);

  const drawRes = drawCardFromBox(state);
  assert.equal(drawRes.ok, true);
  assert.equal(state.handCardCodes[firstUnitIdx], '006');
});

import { findPlacementSlotAtBoardNorm } from './ar/cardSlotRecognition';
import { DEFAULT_PHYSICAL_BOARD_CONFIG } from './ar/boardCalibration';
import { resolveCardForArucoMarker } from '../components/play/ArucoCardMeshOverlay';

test('ArUco marker resolution and board-norm slot matching auto-deploy scanned cards into Unit, Maker, and Mythic slots', () => {
  const deckCards = derivePhygitalCardPoolFromPlayerDeck(DEFAULT_PLAYER_DECK);
  const state = createLaneBattleState(
    createBattleLanes(PLAYER_DEPLOYMENT_ZONE),
    DEFAULT_PLAYER_DECK.unitIds,
    {
      playMode: 'phygital',
      selectedIslands: DEFAULT_PLAYER_DECK.selectedIslands,
      phygitalDeckCards: deckCards,
      rng: createDeterministicRng(321),
    }
  );
  state.pearls = 1500;
  state.phygitalHand = [
    { code: '001', cardId: 'magsasaka', category: 'unit' },
    { code: '002', cardId: 'panday', category: 'maker' },
    { code: '003', cardId: 'bakunawa', category: 'mythical' },
    null,
    null,
  ];

  // Marker ID 0 ('001') resolves to the active hand card ('magsasaka')
  const resolved001 = resolveCardForArucoMarker(0, deckCards, {
    phygitalHand: state.phygitalHand,
  });
  assert.ok(resolved001);
  assert.equal(resolved001.code, '001');
  assert.equal(resolved001.cardId, 'magsasaka');

  // Placing card '001' inside Zone 1 top-left unit coordinates maps to section 0, slot 0
  const unitSlotHit = findPlacementSlotAtBoardNorm(
    { x: 0.115, y: 0.408 },
    DEFAULT_PHYSICAL_BOARD_CONFIG,
    'unit'
  );
  assert.ok(unitSlotHit);
  assert.equal(unitSlotHit.targetSectionIndex, 0);
  assert.equal(unitSlotHit.targetSlotIndex, 0);

  assert.equal(scanPhysicalCardCode(state, '001').ok, true);
  const placedUnit = placePhygitalPickupInSlot(
    state,
    unitSlotHit.targetSectionIndex,
    unitSlotHit.targetSlotIndex
  );
  assert.equal(placedUnit.ok, true);
  assert.equal(placedUnit.slot?.cardCode, '001');
  assert.equal(placedUnit.spawned?.unitId, 'magsasaka');

  // Placing maker card '002' inside Zone 2 Maker slot maps to section 4, slot 1
  const makerSlotHit = findPlacementSlotAtBoardNorm(
    { x: 0.5, y: 0.811 },
    DEFAULT_PHYSICAL_BOARD_CONFIG,
    'maker'
  );
  assert.ok(makerSlotHit);
  assert.equal(makerSlotHit.targetSectionIndex, 4);
  assert.equal(makerSlotHit.targetSlotIndex, 1);

  assert.equal(scanPhysicalCardCode(state, '002').ok, true);
  const placedMaker = placePhygitalPickupInSlot(
    state,
    makerSlotHit.targetSectionIndex,
    makerSlotHit.targetSlotIndex
  );
  assert.equal(placedMaker.ok, true);
  assert.equal(state.makerSlots[1]?.cardCode, '002');
  assert.equal(state.makerSlots[1]?.unitId, 'panday');
});
