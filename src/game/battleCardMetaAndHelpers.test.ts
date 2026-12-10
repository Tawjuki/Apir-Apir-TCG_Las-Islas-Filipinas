import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeDeployBlockerText,
  describeEquipFailureHint,
  describePhygitalScanFailure,
  describeSlotOrDeployFailureHint,
  getBattleCardDisplayName,
  getCardDropZoneCategory,
  getCardPreviewMeta,
  getCardTileMeta,
  resolveArucoCardBadgeMeta,
  resolveRealDigitalCardMeta,
  toCssHex,
} from './battleCardMeta';
import {
  clampWestDeploymentCoords,
  computeQuickHudSignature,
  findNearestBattleUnit,
  getPhygitalSlotAreaCamY,
  resolveTargetIslandColForSlot,
} from './playBattleGeometryHelpers';
import {
  getBalancedArmyFormationTargets,
  getFormationSlotCoordinates,
  previewFormationSpawnPads,
} from './laneBattleFormation';
import {
  clampToDeploymentSafeBounds,
  getBattleLaneGroundY,
  isOnAnyBridgeDeck,
} from './laneBattleGeometry';
import { createLaneBattleState, type LaneUnitEntity } from './laneBattle';
import { createBattleLanes } from './lanes';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

test('toCssHex formats numeric colors as six-digit hex strings', () => {
  assert.equal(toCssHex(0x000000), '#000000');
  assert.equal(toCssHex(0x3cc896), '#3cc896');
  assert.equal(toCssHex(0x00ff44), '#00ff44');
});

test('battleCardMeta resolves display names, drop categories, previews, tiles, and ArUco badges consistently', () => {
  assert.equal(getCardDropZoneCategory(null), null);
  assert.equal(getCardDropZoneCategory('sundalo'), 'unit');
  assert.equal(getCardDropZoneCategory('magsasaka'), 'maker');
  assert.equal(getCardDropZoneCategory('bakunawa'), 'mythical');
  assert.equal(getCardDropZoneCategory('pana'), 'tool_food');

  assert.equal(getBattleCardDisplayName('sundalo'), 'Sundalo');
  assert.equal(getBattleCardDisplayName('pana'), 'Pana');
  assert.equal(getBattleCardDisplayName('bakunawa'), 'Bakunawa');

  const unitPreview = getCardPreviewMeta('sundalo');
  assert.equal(unitPreview.kind, 'unit');
  const makerPreview = getCardPreviewMeta('magsasaka');
  assert.equal(makerPreview.kind, 'unit');
  assert.match(makerPreview.title, /&/);
  const mythicPreview = getCardPreviewMeta('bakunawa');
  assert.equal(mythicPreview.kind, 'mythic');
  const eqPreview = getCardPreviewMeta('pana');
  assert.equal(eqPreview.kind, 'equipment');

  const unitTile = getCardTileMeta('sundalo');
  assert.ok(unitTile.cost > 0);
  assert.ok(unitTile.icon.length > 0);
  const eqTile = getCardTileMeta('pana');
  assert.ok(eqTile.cost > 0);

  const digitalEq = resolveRealDigitalCardMeta('pana');
  assert.equal(digitalEq.isEquipment, true);
  assert.equal(digitalEq.categoryLabel, 'Tool');
  const digitalMythic = resolveRealDigitalCardMeta('bakunawa');
  assert.equal(digitalMythic.isEquipment, false);
  assert.equal(digitalMythic.categoryLabel, 'Mythical');

  const arucoTool = resolveArucoCardBadgeMeta('pana');
  assert.equal(arucoTool.categoryLabel, 'Tool');
  const arucoUnit = resolveArucoCardBadgeMeta('sundalo');
  assert.equal(arucoUnit.categoryLabel, 'Frontiers');
  assert.equal(arucoUnit.accentHex, 0x3cc896);
});

test('battleCardMeta failure hint describers return actionable strings', () => {
  assert.equal(describePhygitalScanFailure('not_in_drawn_hand', '007'), '#007 not in hand');
  assert.equal(describePhygitalScanFailure('insufficient_pearls', '012'), 'Need Pesos (#012)');
  assert.equal(describePhygitalScanFailure('unknown_reason'), 'Unavailable');

  assert.equal(describeDeployBlockerText('insufficient_pearls'), null);
  assert.match(describeDeployBlockerText('mythic_cap_reached') ?? '', /Mythical limit/);

  assert.match(describeEquipFailureHint('ranged_required') ?? '', /ranged/i);
  assert.equal(describeSlotOrDeployFailureHint('maker_slot', 'section_full'), 'That Maker slot is already full');
  assert.equal(describeSlotOrDeployFailureHint('board', 'insufficient_pearls'), 'Not enough Pesos to deploy that unit');
});

test('playBattleGeometryHelpers clamp coords, resolve island columns, and find nearest units', () => {
  const [cx, cz] = clampWestDeploymentCoords(-999, 999);
  assert.equal(cx, PLAYER_DEPLOYMENT_ZONE.minX + 2);
  assert.equal(cz, PLAYER_DEPLOYMENT_ZONE.maxZ - 2);

  assert.equal(resolveTargetIslandColForSlot(1), 1);
  assert.equal(resolveTargetIslandColForSlot(6), 1);
  assert.equal(resolveTargetIslandColForSlot(4, 2), 2);
  assert.equal(resolveTargetIslandColForSlot(4, 3), null);

  assert.ok(getPhygitalSlotAreaCamY(1280, 720) > 20);

  const mockA = { x: -40, z: 0, hp: 100 } as LaneUnitEntity;
  const mockB = { x: -35, z: 4, hp: 100 } as LaneUnitEntity;
  const dead = { x: -39.9, z: 0, hp: 0 } as LaneUnitEntity;
  const found = findNearestBattleUnit([[dead, mockA, mockB]], -39, 0, 5, (u) => u.hp > 0);
  assert.equal(found, mockA);
  assert.equal(findNearestBattleUnit([[mockB]], -39, 0, 2, () => true), null);

  const state = createLaneBattleState(createBattleLanes(PLAYER_DEPLOYMENT_ZONE));
  const sig1 = computeQuickHudSignature(state);
  state.pearls += 15;
  const sig2 = computeQuickHudSignature(state);
  assert.notEqual(sig1, sig2);
});

test('laneBattleGeometry and laneBattleFormation keep coordinates bounded and aligned', () => {
  const safe = clampToDeploymentSafeBounds(-999, 999);
  assert.ok(safe.x >= PLAYER_DEPLOYMENT_ZONE.minX + 2);
  assert.ok(safe.z <= PLAYER_DEPLOYMENT_ZONE.maxZ - 2);

  assert.equal(isOnAnyBridgeDeck(0, 0), true);
  assert.equal(isOnAnyBridgeDeck(48, 0), false);
  assert.ok(getBattleLaneGroundY(0, 0) >= getBattleLaneGroundY(-45, 0));

  const targets = getBalancedArmyFormationTargets('diamond', 4);
  assert.equal(targets.length, 4);
  const slotCoord = getFormationSlotCoordinates('horizontal_line', 1, 2);
  assert.ok(slotCoord.x >= PLAYER_DEPLOYMENT_ZONE.minX && slotCoord.x <= PLAYER_DEPLOYMENT_ZONE.maxX);

  const state = createLaneBattleState(createBattleLanes(PLAYER_DEPLOYMENT_ZONE));
  const pads = previewFormationSpawnPads(state, false);
  assert.equal(pads.length, 4);
  assert.equal(pads[0].isNextSpawn, true);
});
