import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALL_SELECTABLE_PLAY_UNIT_IDS,
  getSelectablePlayUnitsByClass,
  getUnitTacticalProfile,
} from './unitTacticalCodex';
import { MYTHIC_HERO_DEFINITIONS } from './mythicHeroes';
import { UNIT_ATTACK_PATTERNS, UNIT_DEFINITIONS } from './units';
import { DEFAULT_SETTINGS } from './settings';
import { DEFAULT_PLAYER_DECK } from './deck';
import { UnitHoverCard } from '../components/UnitHoverCard';
import { ShopView } from '../components/ShopView';
import { DeckView } from '../components/DeckView';
import { MainMenu } from '../components/MainMenu';

describe('unitTacticalCodex and UnitHoverCard', () => {
  it('registers all 51 selectable PlayView units across Mandirigma, 40 class units, and 10 mythics', () => {
    assert.equal(ALL_SELECTABLE_PLAY_UNIT_IDS.length, 51);
    assert.equal(new Set(ALL_SELECTABLE_PLAY_UNIT_IDS).size, 51);

    assert.equal(getSelectablePlayUnitsByClass('all').length, 51);
    assert.equal(getSelectablePlayUnitsByClass('makers').length, 10);
    assert.equal(getSelectablePlayUnitsByClass('frontiers').length, 11);
    assert.equal(getSelectablePlayUnitsByClass('weavers').length, 10);
    assert.equal(getSelectablePlayUnitsByClass('fables').length, 10);
    assert.equal(getSelectablePlayUnitsByClass('mythics').length, 10);
  });

  it('provides valid tactical stats, abilities, and lore for combat units and zeroed noncombatant building profiles for Makers', () => {
    const classUnitIds = new Set(UNIT_DEFINITIONS.map((u) => u.id));
    const mythicIds = new Set(MYTHIC_HERO_DEFINITIONS.map((m) => m.id));

    for (const id of ALL_SELECTABLE_PLAY_UNIT_IDS) {
      const profile = getUnitTacticalProfile(id);
      assert.equal(profile.id, id);
      assert.ok(profile.name.trim().length > 0, `${id}: missing name`);
      assert.ok(profile.subtitle.trim().length > 0, `${id}: missing subtitle`);
      assert.ok(profile.classLabel.trim().length > 0, `${id}: missing classLabel`);
      assert.ok(profile.roleTag.trim().length > 0, `${id}: missing roleTag`);
      assert.ok(profile.weapon.trim().length > 0, `${id}: missing weapon`);
      assert.ok(profile.lore.trim().length >= 40, `${id}: lore should be descriptive`);

      const { hp, attack, defense, speed, range, cadenceSec, cost } = profile.stats;
      assert.ok(Number.isFinite(cost) && cost > 0, `${id}: invalid cost=${cost}`);

      if (profile.isNoncombatant) {
        assert.equal(profile.unitClass, 'makers', `${id}: only Makers are noncombatants`);
        assert.equal(hp, 0, `${id}: noncombatant Maker must have hp=0`);
        assert.equal(attack, 0, `${id}: noncombatant Maker must have attack=0`);
        assert.equal(defense, 0, `${id}: noncombatant Maker must have defense=0`);
        assert.equal(speed, 0, `${id}: noncombatant Maker must have speed=0`);
        assert.equal(cadenceSec, 0, `${id}: noncombatant Maker must have cadenceSec=0`);
        assert.equal(range, 'Noncombatant', `${id}: noncombatant Maker range mismatch`);
        assert.ok(profile.building, `${id}: Maker must pair with signature building metadata`);
        assert.equal(profile.abilities.length, 1, `${id}: Maker building has 1 passive skill only`);
        assert.equal(profile.abilities[0].kind, 'Passive');
        assert.equal(profile.abilities[0].cooldownSec, null);
        assert.equal(profile.abilities[0].name, profile.building!.passiveName);
        assert.equal(profile.abilities[0].summary, profile.building!.passiveSummary);
      } else {
        for (const [statName, val] of [
          ['hp', hp],
          ['attack', attack],
          ['defense', defense],
          ['speed', speed],
          ['cadenceSec', cadenceSec],
        ] as const) {
          assert.ok(Number.isFinite(val) && val > 0, `${id}: invalid stat ${statName}=${val}`);
        }
        assert.ok(range.trim().length > 0, `${id}: missing range`);

        assert.equal(profile.abilities.length, 3, `${id}: expected 3 abilities`);
        assert.equal(profile.abilities[0].kind, 'Passive');
        assert.equal(profile.abilities[0].cooldownSec, null);
        assert.equal(profile.abilities[1].kind, 'Primary');
        assert.equal(profile.abilities[1].cooldownSec, null);
        assert.equal(
          profile.abilities[2].kind,
          mythicIds.has(id as (typeof MYTHIC_HERO_DEFINITIONS)[number]['id']) ? 'Mythic' : 'Active'
        );
        if (id === 'bakunawa') {
          assert.equal(profile.abilities[2].cooldownSec, null, 'bakunawa active uses Eclipse Counters, not a timer cooldown');
        } else {
          assert.ok(
            typeof profile.abilities[2].cooldownSec === 'number' && profile.abilities[2].cooldownSec > 0,
            `${id}: signature ability must have positive cooldownSec`
          );
        }

        if (classUnitIds.has(id as (typeof UNIT_DEFINITIONS)[number]['id'])) {
          const unitId = id as (typeof UNIT_DEFINITIONS)[number]['id'];
          const pattern = UNIT_ATTACK_PATTERNS[unitId];
          assert.ok(profile.unitClass, `${id}: class unit should expose typed unitClass`);
          assert.equal(profile.attackStyle, pattern.attackStyle, `${id}: attackStyle mismatch`);
          assert.equal(profile.abilities[1].name, pattern.patternName);
          assert.equal(profile.abilities[1].summary, pattern.description);
          assert.equal(profile.weapon, pattern.weapon);

          const numericRange = parseFloat(range);
          if (profile.attackStyle === 'melee') {
            assert.ok(numericRange >= 1.2 && numericRange <= 2.8, `${id}: Melee range ${range} outside [1.2u, 2.8u]`);
            assert.equal(pattern.projectile, undefined, `${id}: Melee unit must not define projectile`);
          } else {
            assert.ok(numericRange >= 10 && numericRange <= 20, `${id}: Range standoff ${range} outside [10u, 20u]`);
            assert.ok(pattern.projectile, `${id}: Range unit must define projectile spec`);
          }
        }
      }

      for (const ab of profile.abilities) {
        assert.ok(ab.name.trim().length > 0, `${id}: ability missing name`);
        assert.ok(ab.summary.trim().length >= 15, `${id}: ability ${ab.name} missing summary`);
      }
    }

    const expectedRangedVox: Record<string, number> = {
      // Frontiers
      pulis: 15,
      sundalo: 20,
      bumbero: 10,
      tanod: 13,
      // Weavers
      doktor: 10,
      guro: 13,
      abogado: 13,
      albularyo: 10,
      pari: 13,
      mangkukulam: 15,
      mambabarang: 15,
      diwata: 13,
      engkanto: 15,
      tamawo: 15,
      // Fables
      tsuper: 10,
      musikero: 13,
      santelmo: 18,
      tigmamanukan: 20,
      // Mythicals
      lalahon: 23,
      mayari: 23,
      sidapa: 23,
      sarimanok: 23,
      lakapati: 23,
    };
    for (const [id, expectedRange] of Object.entries(expectedRangedVox)) {
      const profile = getUnitTacticalProfile(id as keyof typeof UNIT_ATTACK_PATTERNS);
      assert.equal(profile.attackStyle, 'range', `${id}: expected attackStyle='range'`);
      assert.equal(
        parseFloat(profile.stats.range),
        expectedRange,
        `${id}: expected basic attack range ${expectedRange} vox, got ${profile.stats.range}`
      );
    }

    const meleeClassCount = UNIT_DEFINITIONS.filter(
      (u) => getUnitTacticalProfile(u.id).attackStyle === 'melee'
    ).length;
    const rangeClassCount = UNIT_DEFINITIONS.filter(
      (u) => getUnitTacticalProfile(u.id).attackStyle === 'range'
    ).length;
    assert.equal(meleeClassCount, 18, 'Expected exact 18 Melee class units');
    assert.equal(rangeClassCount, 22, 'Expected exact 22 Range class units');
    assert.equal(getUnitTacticalProfile('mandirigma').attackStyle, 'melee');
  });

  it('adapts articulated class units for systema faction while preserving mythics and mandirigma as allies', () => {
    const batibatSystema = getUnitTacticalProfile('batibat', 'systema');
    assert.equal(batibatSystema.faction, 'systema');
    assert.equal(batibatSystema.accentHex, 0xc91a32);
    assert.match(batibatSystema.subtitle, /^Systema Echo/);
    assert.equal(batibatSystema.stats.hp, getUnitTacticalProfile('batibat', 'allies').stats.hp);

    const bakunawaSystema = getUnitTacticalProfile('bakunawa', 'systema');
    assert.equal(bakunawaSystema.faction, 'allies');

    const mandirigmaSystema = getUnitTacticalProfile('mandirigma', 'systema');
    assert.equal(mandirigmaSystema.faction, 'allies');
  });

  it('renders UnitHoverCard cleanly for combat units and noncombatant Maker+Building cards', () => {
    const combatCases = [
      { profile: getUnitTacticalProfile('mandirigma'), mode: 'dock' as const, pinned: true },
      { profile: getUnitTacticalProfile('bakunawa'), mode: 'floating' as const, pinned: false },
      { profile: getUnitTacticalProfile('batibat', 'systema'), mode: 'floating' as const, pinned: false },
      { profile: getUnitTacticalProfile('diwata'), mode: 'dock' as const, pinned: false },
    ];

    for (const { profile, mode, pinned } of combatCases) {
      const html = renderToStaticMarkup(
        React.createElement(UnitHoverCard, {
          profile,
          mode,
          anchorPoint: mode === 'floating' ? { x: 420, y: 260 } : null,
          pinned,
          onClose: pinned ? () => {} : undefined,
        })
      );

      const decodedHtml = html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      assert.ok(decodedHtml.includes(profile.name), `Rendered card missing ${profile.name}`);
      assert.ok(decodedHtml.includes(String(profile.stats.hp)), `Rendered card missing HP for ${profile.name}`);
      assert.ok(decodedHtml.includes(String(profile.stats.attack)), `Rendered card missing Attack for ${profile.name}`);
      assert.ok(
        decodedHtml.includes(profile.attackStyle === 'range' ? 'Range' : 'Melee'),
        `Rendered card missing Melee/Range badge for ${profile.name}`
      );
      assert.ok(decodedHtml.includes(profile.abilities[0].name), `Rendered card missing Passive for ${profile.name}`);
      assert.ok(decodedHtml.includes(profile.abilities[2].name), `Rendered card missing signature ability for ${profile.name}`);
      assert.ok(decodedHtml.includes(profile.lore), `Rendered card missing lore for ${profile.name}`);
      assert.ok(decodedHtml.includes('atk/s'), `Rendered card missing atk/s rate for ${profile.name}`);
      assert.equal(html.includes('Close tactical unit card'), pinned);
    }

    // Maker hover card renders Signature Building section & single passive skill without atk/s or combat bars
    const magsasakaHtml = renderToStaticMarkup(
      React.createElement(UnitHoverCard, {
        profile: getUnitTacticalProfile('magsasaka'),
        mode: 'dock',
        pinned: true,
        onClose: () => {},
      })
    );
    const decodedMaker = magsasakaHtml.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.ok(decodedMaker.includes('Signature Building'));
    assert.ok(decodedMaker.includes('Farmhouse'));
    assert.ok(decodedMaker.includes('Bountiful Harvest'));
    assert.ok(decodedMaker.includes('Single Target'));
    assert.equal(decodedMaker.includes('atk/s'), false);

    const pulis = getUnitTacticalProfile('pulis');
    assert.equal(pulis.stats.hp, 105);
    assert.equal(pulis.stats.attack, 11);
    assert.equal(pulis.stats.speed, 4.2);
    assert.ok(Math.abs(1 / pulis.stats.cadenceSec - 1.2) < 0.02);

    const doktor = getUnitTacticalProfile('doktor');
    assert.equal(doktor.stats.hp, 90);
    assert.equal(doktor.stats.attack, 8);
    assert.equal(doktor.stats.speed, 3.8);

    const batibat = getUnitTacticalProfile('batibat');
    assert.equal(batibat.stats.hp, 145);
    assert.equal(batibat.stats.attack, 12);
    assert.equal(batibat.stats.speed, 3.0);
  });

  it('pairs Makers with signature buildings in ShopView and DeckView without a standalone Buildings tab', () => {
    const shopHtml = renderToStaticMarkup(
      React.createElement(ShopView, {
        settings: DEFAULT_SETTINGS,
        onBack: () => {},
      })
    );
    const decodedShop = shopHtml.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.equal(decodedShop.includes('Buildings (10)'), false, 'Standalone Buildings tab must be removed');
    assert.ok(decodedShop.includes('Tools (10)'), 'ShopView must expose the Tools (10) 3D preview tab');
    assert.ok(decodedShop.includes('Food (10)'), 'ShopView must expose the Food (10) 3D preview tab');
    assert.ok(decodedShop.includes('Magsasaka & Farmhouse'));
    assert.ok(decodedShop.includes('Bountiful Harvest'));
    assert.ok(decodedShop.includes('Description'));
    assert.ok(decodedShop.includes('data-anim-btn="building-toggle"'));
    assert.ok(decodedShop.includes('data-testid="shop-4x4-grid"'));
    assert.equal(decodedShop.includes('overflow-y-auto'), false, 'ShopView must not have scrollable containers');
    assert.equal(decodedShop.match(/data-unit-id="/g)?.length ?? 0, 16, 'ShopView renders strict 4x4 (16 cards/page)');

    const deckHtml = renderToStaticMarkup(
      React.createElement(DeckView, {
        settings: DEFAULT_SETTINGS,
        deck: DEFAULT_PLAYER_DECK,
        onSaveDeck: () => {},
        onBack: () => {},
      })
    );
    assert.ok(deckHtml.includes('Makers'));
    assert.ok(deckHtml.includes('data-testid="deck-5x6-grid"'));
    assert.ok(deckHtml.includes('data-testid="deck-cards-3x4-grid"'));
    assert.ok(deckHtml.includes('data-testid="deck-voxel-card-box"'));
    assert.ok(deckHtml.includes('Cards'));
    assert.ok(deckHtml.includes('no-scrollbar'), 'DeckView scrollable card grids must hide scrollbars');
    assert.equal(deckHtml.match(/data-testid="deck-unit-card-/g)?.length ?? 0, 12, 'DeckView Cards renders strict 3x4 (12 cards/page)');

    const menuHtml = renderToStaticMarkup(
      React.createElement(MainMenu, {
        settings: DEFAULT_SETTINGS,
        onSelect: () => {},
      })
    );
    assert.ok(menuHtml.includes('Main Menu'));
    assert.equal(menuHtml.includes('overflow-y-auto'), false, 'MainMenu must not have scrollable containers');
  });
});
