import assert from 'node:assert/strict';
import test from 'node:test';
import { SHOP_ITEMS } from './catalog';
import { INITIAL_PROFILE, openBoosterPack, purchaseShopItem } from './economy';

test('purchaseShopItem deducts pearls and marks unique item owned', () => {
  const plate = SHOP_ITEMS.find((i) => i.id === 'chronicle_laguna_plate');
  assert.ok(plate);

  const result = purchaseShopItem(INITIAL_PROFILE, plate);
  assert.equal(result.ok, true);
  assert.equal(result.profile.pearls, INITIAL_PROFILE.pearls - plate.price);
  assert.equal(result.profile.ownedItemIds.includes(plate.id), true);
});

test('purchaseShopItem blocks duplicate unique purchase and insufficient pearls', () => {
  const plate = SHOP_ITEMS.find((i) => i.id === 'chronicle_laguna_plate')!;
  const first = purchaseShopItem(INITIAL_PROFILE, plate);
  const dup = purchaseShopItem(first.profile, plate);
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already_owned');

  const lowBalance = { ...INITIAL_PROFILE, pearls: 40 };
  const tooExpensive = purchaseShopItem(lowBalance, plate);
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.reason, 'insufficient_pearls');
});

test('repeatable pack increments unopenedPacks and opens cleanly', () => {
  const pack = SHOP_ITEMS.find((i) => i.id === 'pack_balangay')!;
  const bought = purchaseShopItem(INITIAL_PROFILE, pack);
  assert.equal(bought.ok, true);
  assert.equal(bought.profile.unopenedPacks, 1);

  const opened = openBoosterPack(bought.profile);
  assert.equal(opened.opened, true);
  assert.equal(opened.profile.unopenedPacks, 0);
  assert.equal(opened.profile.packsOpened, 1);
  assert.equal(opened.profile.pearls, bought.profile.pearls + opened.bonusPearls);
});
