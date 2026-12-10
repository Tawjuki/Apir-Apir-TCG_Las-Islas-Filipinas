import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_EQUIPMENT_DEFINITIONS,
  ALL_EQUIPMENT_IDS,
  FOOD_CARD_IDS,
  TOOL_CARD_IDS,
  checkUnitEquipmentCompatibility,
  getEquipmentDefinition,
  isEquipmentCardId,
  isFoodCardId,
  isToolCardId,
} from './equipment';
import { createEquipmentModel } from './voxelEquipment';
import {
  applyHandEquipmentToUnit,
  createLaneBattleState,
  createUnitEntity,
  deployDropZoneSlotUnit,
  dropHandCardToZone,
  finishPlayerPrep,
  putEquipmentCardInToolFoodSlot,
  selectRoguelikeBuff,
  stepLaneBattle,
  type LaneBattleState,
  type LaneUnitEntity,
} from './laneBattle';
import { createBattleLanes } from './lanes';
import {
  applyDamageToUnit,
  applyHealingToUnit,
  computeModifiedStatusDuration,
  getEffectiveAttackCadence,
  getEffectiveAttackRange,
  getEffectiveMoveSpeed,
  type SkillBattleContext,
} from './skills';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

function createPrepBattle(): LaneBattleState {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = 600;
  return state;
}

function makeSkillCtx(
  state: LaneBattleState,
  rng: () => number = () => 0.5
): {
  ctx: SkillBattleContext<LaneUnitEntity, LaneBattleState>;
  byFaction: { allies: LaneUnitEntity[]; systema: LaneUnitEntity[] };
} {
  const byFaction = {
    allies: state.units.filter((u) => u.faction === 'allies' && u.hp > 0),
    systema: state.units.filter((u) => u.faction === 'systema' && u.hp > 0),
  };
  const ctx: SkillBattleContext<LaneUnitEntity, LaneBattleState> = {
    state,
    events: { spawnedUnits: [], removedUnitIds: [], sparks: [], projectiles: [] },
    rng,
    constrainPosition: () => {},
    getGroundY: () => 0,
    createSeveredUpperBody: (leader) =>
      createUnitEntity(state, 'manananggal', leader.faction, leader.laneIndex, leader.x, leader.z),
  };
  return { ctx, byFaction };
}

const BASELINE_EQUIPMENT_VOXELS: Record<string, number> = {
  banana_cue: 1517,
  nilagang_itlog: 6490,
  pandesal: 8602,
  chicken_adobo: 10056,
  halo_halo: 9157,
  sinigang: 9674,
  lechon: 5876,
  taho: 6911,
  puto: 5314,
  bibingka: 9819,
  itak: 1819,
  kalasag: 2743,
  pana: 625,
  salakot: 3752,
  salapang: 573,
  sibat: 344,
  kampilan: 966,
  lambat: 977,
  tungkod: 615,
  kalawit: 576,
};

test('All 20 Food & Tool card definitions exist and build high-detail (>=1.5x further upgraded) 3D models', () => {
  assert.equal(FOOD_CARD_IDS.length, 10);
  assert.equal(TOOL_CARD_IDS.length, 10);
  assert.equal(ALL_EQUIPMENT_IDS.length, 20);
  assert.equal(ALL_EQUIPMENT_DEFINITIONS.length, 20);

  for (const id of ALL_EQUIPMENT_IDS) {
    assert.equal(isEquipmentCardId(id), true);
    const def = getEquipmentDefinition(id);
    assert.ok(def.name.length > 0);
    assert.ok(def.effectLine.length > 0);
    if (isFoodCardId(id)) {
      assert.equal(def.category, 'food');
      assert.equal(isToolCardId(id), false);
    } else {
      assert.equal(isToolCardId(id), true);
      assert.equal(def.category, 'tool');
    }

    const visual = createEquipmentModel(id);
    assert.ok(visual.group instanceof THREE.Group);
    let meshCount = 0;
    visual.group.traverse((obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        meshCount++;
        const pos = mesh.geometry?.getAttribute('position');
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            assert.equal(Number.isFinite(pos.getX(i)), true, `${id} has non-finite vertex X`);
            assert.equal(Number.isFinite(pos.getY(i)), true, `${id} has non-finite vertex Y`);
            assert.equal(Number.isFinite(pos.getZ(i)), true, `${id} has non-finite vertex Z`);
          }
        }
      }
    });
    const baseline = BASELINE_EQUIPMENT_VOXELS[id];
    const minRequired = Math.ceil(baseline * 1.5);
    assert.ok(
      meshCount >= 2 && visual.voxelCount >= minRequired,
      `${id} expected >= ${minRequired} voxels (1.5x previous ${baseline}), got ${visual.voxelCount} voxels (${meshCount} meshes)`
    );
    assert.ok(
      visual.widthWorldUnits >= 0.5 && visual.widthWorldUnits <= 2.35,
      `${id} widthWorldUnits out of expected range: ${visual.widthWorldUnits}`
    );
    assert.ok(
      visual.heightWorldUnits >= 0.5 && visual.heightWorldUnits <= 2.5,
      `${id} heightWorldUnits out of expected range: ${visual.heightWorldUnits}`
    );
    visual.dispose();
  }
});

test('Equipment Compatibility enforces ranged-only (Pana, Kalawit) and healer-only (Tungkod) rules', () => {
  assert.equal(checkUnitEquipmentCompatibility('sundalo', 'pana').compatible, true);
  assert.equal(checkUnitEquipmentCompatibility('pulis', 'kalawit').compatible, true);
  assert.deepEqual(checkUnitEquipmentCompatibility('arnisador', 'pana'), {
    compatible: false,
    reason: 'ranged_required',
  });
  assert.deepEqual(checkUnitEquipmentCompatibility('manggugubat', 'kalawit'), {
    compatible: false,
    reason: 'ranged_required',
  });

  // Tungkod benefits allied healers only, never self-lifesteal fables or melee brawlers
  for (const healerId of ['doktor', 'albularyo', 'pari', 'diwata', 'lakapati', 'mayari', 'sarimanok'] as const) {
    assert.equal(
      checkUnitEquipmentCompatibility(healerId, 'tungkod').compatible,
      true,
      `${healerId} should be compatible with Tungkod`
    );
  }
  assert.deepEqual(checkUnitEquipmentCompatibility('aswang', 'tungkod'), {
    compatible: false,
    reason: 'healer_required',
  });
  assert.deepEqual(checkUnitEquipmentCompatibility('manananggal', 'tungkod'), {
    compatible: false,
    reason: 'healer_required',
  });
  assert.deepEqual(checkUnitEquipmentCompatibility('manggugubat', 'tungkod'), {
    compatible: false,
    reason: 'healer_required',
  });

  // Food & unrestricted Tool cards work on any unit
  for (const foodId of FOOD_CARD_IDS) {
    assert.equal(checkUnitEquipmentCompatibility('manggugubat', foodId).compatible, true);
    assert.equal(checkUnitEquipmentCompatibility('sundalo', foodId).compatible, true);
  }
});

test('Food Cards apply exact combat effects and scale percentage bonuses from original base stats (Rule 6)', () => {
  // 1. Banana Cue: +10% Move Speed (from originalBaseSpeed)
  {
    const state = createPrepBattle();
    state.pendingBuffChoices = ['monsoon_stride'];
    selectRoguelikeBuff(state, 'monsoon_stride'); // +20% Move Speed buff

    const uBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uFood = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    state.units.push(uBase, uFood);
    state.hand[0] = 'banana_cue';
    const res = applyHandEquipmentToUnit(state, 0, uFood.uid);
    assert.equal(res.ok, true);

    const speedBase = getEffectiveMoveSpeed(state, uBase, [uBase], [], false);
    const speedFood = getEffectiveMoveSpeed(state, uFood, [uFood], [], false);
    assert.ok(
      Math.abs((speedFood - speedBase) - uFood.originalBaseSpeed * 0.1) < 1e-4,
      `Banana Cue should add 10% of originalBaseSpeed (${uFood.originalBaseSpeed * 0.1}), got ${speedFood - speedBase}`
    );
  }

  // 2. Nilagang Itlog: +10% Maximum HP (from originalBaseMaxHp even with Ironwood Bulwark buff)
  {
    const state = createPrepBattle();
    state.pendingBuffChoices = ['ironwood_bulwark'];
    selectRoguelikeBuff(state, 'ironwood_bulwark'); // +25% Max HP buff

    const u = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const maxHpBeforeEquip = u.maxHp;
    state.units.push(u);
    state.hand[0] = 'nilagang_itlog';
    const res = applyHandEquipmentToUnit(state, 0, u.uid);
    assert.equal(res.ok, true);
    const expectedGain = Number((u.originalBaseMaxHp * 0.1).toFixed(2));
    assert.ok(Math.abs((u.maxHp - maxHpBeforeEquip) - expectedGain) <= 0.02);
  }

  // 3. Pandesal: Immediately restores 15% Maximum HP upon equipping (clamped at maxHp)
  {
    const state = createPrepBattle();
    const u = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    u.hp = u.maxHp * 0.5;
    const hpBefore = u.hp;
    state.units.push(u);
    state.hand[0] = 'pandesal';
    const res = applyHandEquipmentToUnit(state, 0, u.uid);
    assert.equal(res.ok, true);
    assert.ok(Math.abs((u.hp - hpBefore) - u.maxHp * 0.15) <= 0.05);

    const uFull = createUnitEntity(state, 'manggugubat', 'allies', 1, -40, 0);
    state.units.push(uFull);
    state.hand[1] = 'pandesal';
    const resFull = applyHandEquipmentToUnit(state, 1, uFull.uid);
    assert.equal(resFull.ok, true);
    assert.equal(uFull.hp, uFull.maxHp);
  }

  // 4. Chicken Adobo: +10% ATK (from originalBaseAttack even alongside Bathala's Fury buff)
  {
    const state = createPrepBattle();
    state.pendingBuffChoices = ['bathala_fury'];
    selectRoguelikeBuff(state, 'bathala_fury'); // +22% Ally Attack

    const u = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    const atkBefore = u.attack;
    state.units.push(u);
    state.hand[0] = 'chicken_adobo';
    assert.equal(applyHandEquipmentToUnit(state, 0, u.uid).ok, true);
    assert.ok(Math.abs((u.attack - atkBefore) - u.originalBaseAttack * 0.1) <= 0.05);
  }

  // 5. Halo-Halo: -20% Negative Status Duration
  {
    const state = createPrepBattle();
    const uNormal = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uHalo = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    state.units.push(uNormal, uHalo);
    state.hand[0] = 'halo_halo';
    assert.equal(applyHandEquipmentToUnit(state, 0, uHalo.uid).ok, true);

    const durNormal = computeModifiedStatusDuration(5.0, uNormal, [uNormal, uHalo], { isHardCc: true, state });
    const durHalo = computeModifiedStatusDuration(5.0, uHalo, [uNormal, uHalo], { isHardCc: true, state });
    assert.equal(durNormal, 5.0);
    assert.equal(durHalo, 4.0);
  }

  // 6. Sinigang (+10% Healing Received) & 9. Puto (+5% Max HP & +5% Healing Received)
  {
    const state = createPrepBattle();
    const uBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uSinigang = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uPuto = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const putoBaseMaxHp = uPuto.maxHp;
    state.units.push(uBase, uSinigang, uPuto);

    state.hand[0] = 'sinigang';
    state.hand[1] = 'puto';
    assert.equal(applyHandEquipmentToUnit(state, 0, uSinigang.uid).ok, true);
    assert.equal(applyHandEquipmentToUnit(state, 1, uPuto.uid).ok, true);
    assert.ok(Math.abs((uPuto.maxHp - putoBaseMaxHp) - uPuto.originalBaseMaxHp * 0.05) <= 0.02);

    uBase.hp = 10;
    uSinigang.hp = 10;
    uPuto.hp = 10;
    const { ctx, byFaction } = makeSkillCtx(state);
    const healedBase = applyHealingToUnit(ctx, 'allies', uBase, 100, byFaction.allies);
    const healedSinigang = applyHealingToUnit(ctx, 'allies', uSinigang, 100, byFaction.allies);
    const healedPuto = applyHealingToUnit(ctx, 'allies', uPuto, 100, byFaction.allies);
    assert.equal(healedBase, 100);
    assert.equal(healedSinigang, 110);
    assert.equal(healedPuto, 105);
  }

  // 7. Lechon: +10% Damage Reduction
  {
    const state = createPrepBattle();
    const attacker = createUnitEntity(state, 'manggugubat', 'systema', 0, -35, 0);
    const uBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uLechon = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    state.units.push(attacker, uBase, uLechon);
    state.hand[0] = 'lechon';
    assert.equal(applyHandEquipmentToUnit(state, 0, uLechon.uid).ok, true);

    const { ctx, byFaction } = makeSkillCtx(state);
    const rBase = applyDamageToUnit(
      ctx,
      { attacker, target: uBase, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
      byFaction
    );
    const rLechon = applyDamageToUnit(
      ctx,
      { attacker, target: uLechon, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
      byFaction
    );
    assert.equal(rBase.damageDealt, 100);
    assert.equal(rLechon.damageDealt, 90);
  }

  // 8. Taho: +10% ATK Speed
  {
    const state = createPrepBattle();
    const uBase = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    const uTaho = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    state.units.push(uBase, uTaho);
    state.hand[0] = 'taho';
    assert.equal(applyHandEquipmentToUnit(state, 0, uTaho.uid).ok, true);

    const cadBase = getEffectiveAttackCadence(uBase, [uBase, uTaho]);
    const cadTaho = getEffectiveAttackCadence(uTaho, [uBase, uTaho]);
    assert.ok(cadTaho < cadBase);
    assert.ok(Math.abs(cadTaho - cadBase / 1.1) < 1e-4);
  }

  // 10. Bibingka: +5% ATK and +5% Movement Speed (from original base stats)
  {
    const state = createPrepBattle();
    const uBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uBib = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const atkBefore = uBib.attack;
    state.units.push(uBase, uBib);
    state.hand[0] = 'bibingka';
    assert.equal(applyHandEquipmentToUnit(state, 0, uBib.uid).ok, true);

    assert.ok(Math.abs((uBib.attack - atkBefore) - uBib.originalBaseAttack * 0.05) <= 0.05);
    const spdBase = getEffectiveMoveSpeed(state, uBase, [uBase], [], false);
    const spdBib = getEffectiveMoveSpeed(state, uBib, [uBib], [], false);
    assert.ok(Math.abs((spdBib - spdBase) - uBib.originalBaseSpeed * 0.05) < 1e-4);
  }
});

test('Tool Cards apply exact combat effects and conditional triggers', () => {
  // 1. Itak (+15% Basic Attack only) & 6. Sibat (+10% Basic Attack only)
  {
    const state = createPrepBattle();
    const aBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const aItak = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const aSibat = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const target = createUnitEntity(state, 'kapre', 'systema', 0, -30, 0);
    target.maxHp = 2000;
    target.hp = 2000;
    state.units.push(aBase, aItak, aSibat, target);
    state.hand[0] = 'itak';
    state.hand[1] = 'sibat';
    assert.equal(applyHandEquipmentToUnit(state, 0, aItak.uid).ok, true);
    assert.equal(applyHandEquipmentToUnit(state, 1, aSibat.uid).ok, true);

    const { ctx, byFaction } = makeSkillCtx(state);
    const rBasicBase = applyDamageToUnit(
      ctx,
      { attacker: aBase, target, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
      byFaction
    );
    const rBasicItak = applyDamageToUnit(
      ctx,
      { attacker: aItak, target, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
      byFaction
    );
    const rSkillItak = applyDamageToUnit(
      ctx,
      { attacker: aItak, target, rawDamage: 100, isBasicAttack: false, isSkillDamage: true, bypassDefense: true },
      byFaction
    );
    const rBasicSibat = applyDamageToUnit(
      ctx,
      { attacker: aSibat, target, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
      byFaction
    );
    assert.equal(rBasicBase.damageDealt, 100);
    assert.equal(rBasicItak.damageDealt, 115);
    assert.equal(rSkillItak.damageDealt, 100);
    assert.equal(rBasicSibat.damageDealt, 110);
  }

  // 2. Kalasag (-10% Incoming Damage) & 4. Salakot (-15% Incoming Ranged non-DoT only)
  {
    const state = createPrepBattle();
    const meleeAtk = createUnitEntity(state, 'manggugubat', 'systema', 0, -15, 0);
    const rangedAtk = createUnitEntity(state, 'sundalo', 'systema', 0, -35, 0);
    const uKalasag = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uSalakot = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    uKalasag.maxHp = 2000;
    uKalasag.hp = 2000;
    uSalakot.maxHp = 2000;
    uSalakot.hp = 2000;
    state.units.push(meleeAtk, rangedAtk, uKalasag, uSalakot);
    state.hand[0] = 'kalasag';
    state.hand[1] = 'salakot';
    assert.equal(applyHandEquipmentToUnit(state, 0, uKalasag.uid).ok, true);
    assert.equal(applyHandEquipmentToUnit(state, 1, uSalakot.uid).ok, true);

    const { ctx, byFaction } = makeSkillCtx(state);
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: meleeAtk, target: uKalasag, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      90
    );
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: rangedAtk, target: uSalakot, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      85
    );
    // Melee attack ignores Salakot's ranged-only mitigation
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: meleeAtk, target: uSalakot, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      100
    );
  }

  // 3. Pana (+15% Attack Range) & 10. Kalawit (+10% Attack Range) on ranged units from originalBaseRange
  {
    const state = createPrepBattle();
    const uBase = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    const uPana = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    const uKalawit = createUnitEntity(state, 'sundalo', 'allies', 0, -40, 0);
    state.units.push(uBase, uPana, uKalawit);
    state.hand[0] = 'pana';
    state.hand[1] = 'kalawit';
    assert.equal(applyHandEquipmentToUnit(state, 0, uPana.uid).ok, true);
    assert.equal(applyHandEquipmentToUnit(state, 1, uKalawit.uid).ok, true);

    const rBase = getEffectiveAttackRange(state.effects, uBase);
    const rPana = getEffectiveAttackRange(state.effects, uPana);
    const rKalawit = getEffectiveAttackRange(state.effects, uKalawit);
    assert.ok(Math.abs((rPana - rBase) - uPana.originalBaseRange * 0.15) < 1e-4);
    assert.ok(Math.abs((rKalawit - rBase) - uKalawit.originalBaseRange * 0.1) < 1e-4);
  }

  // 5. Salapang (+10% ATK Speed)
  {
    const state = createPrepBattle();
    const uBase = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const uSalapang = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    state.units.push(uBase, uSalapang);
    state.hand[0] = 'salapang';
    assert.equal(applyHandEquipmentToUnit(state, 0, uSalapang.uid).ok, true);
    const cadBase = getEffectiveAttackCadence(uBase, [uBase, uSalapang]);
    const cadSalapang = getEffectiveAttackCadence(uSalapang, [uBase, uSalapang]);
    assert.ok(Math.abs(cadSalapang - cadBase / 1.1) < 1e-4);
  }

  // 7. Kampilan (+10% Damage vs Enemies Above 75% HP only)
  {
    const state = createPrepBattle();
    const uKampilan = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const enemy = createUnitEntity(state, 'kapre', 'systema', 0, -30, 0);
    state.units.push(uKampilan, enemy);
    state.hand[0] = 'kampilan';
    assert.equal(applyHandEquipmentToUnit(state, 0, uKampilan.uid).ok, true);

    const { ctx, byFaction } = makeSkillCtx(state);
    enemy.hp = enemy.maxHp; // 100% > 75%
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: uKampilan, target: enemy, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      110
    );

    enemy.hp = enemy.maxHp * 0.7; // <= 75%
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: uKampilan, target: enemy, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      100
    );
  }

  // 8. Lambat (+15% Damage vs Movement-Impaired Enemies only)
  {
    const state = createPrepBattle();
    const uLambat = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    const enemy = createUnitEntity(state, 'kapre', 'systema', 0, -30, 0);
    state.units.push(uLambat, enemy);
    state.hand[0] = 'lambat';
    assert.equal(applyHandEquipmentToUnit(state, 0, uLambat.uid).ok, true);

    const { ctx, byFaction } = makeSkillCtx(state);
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: uLambat, target: enemy, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      100
    );

    enemy.combat.statuses.moveSlows.push({ id: 'test-slow', pct: 0.2, timer: 3, seq: 1 });
    assert.equal(
      applyDamageToUnit(
        ctx,
        { attacker: uLambat, target: enemy, rawDamage: 100, isBasicAttack: true, isSkillDamage: false, bypassDefense: true },
        byFaction
      ).damageDealt,
      115
    );
  }

  // 9. Tungkod (+10% Healing Effectiveness on healer units)
  {
    const state = createPrepBattle();
    const doktor = createUnitEntity(state, 'doktor', 'allies', 0, -55, 0); // > 10 vox away so passive +5% aura doesn't apply
    const patient = createUnitEntity(state, 'manggugubat', 'allies', 0, -40, 0);
    state.units.push(doktor, patient);

    patient.hp = 10;
    const { ctx, byFaction } = makeSkillCtx(state);
    const healedBase = applyHealingToUnit(ctx, 'allies', patient, 100, byFaction.allies, doktor);
    assert.equal(healedBase, 100);

    state.hand[0] = 'tungkod';
    assert.equal(applyHandEquipmentToUnit(state, 0, doktor.uid).ok, true);
    patient.hp = 10;
    const healedTungkod = applyHealingToUnit(ctx, 'allies', patient, 100, byFaction.allies, doktor);
    assert.equal(healedTungkod, 110);
  }
});

test('All 7 Equipment Rules: single-slot cap, food-vs-tool exclusion, slot pairing, round permanence, non-transfer, and death removal', () => {
  const state = createPrepBattle();
  state.hand = ['manggugubat', 'itak', 'chicken_adobo', 'sundalo', 'sibat'];

  // Rule 4 & Paired Slot Auto-Attach: Stage Tool first in Tool/Food Col 0 Slot 0, then deploy unit into Drop Zone Col 0 Slot 0
  const stagedEquip = putEquipmentCardInToolFoodSlot(state, 1, 5, 0); // hand[1]='itak' into toolFood section 5 slot 0
  assert.equal(stagedEquip.ok, true);
  assert.equal(state.hand[1], null);
  const stagedSlot = state.toolFoodSlots.find((s) => s.sectionIndex === 5 && s.slotIndex === 0)!;
  assert.equal(stagedSlot.unitId, 'itak');
  assert.equal(stagedSlot.deployed, false);

  const dropUnit = dropHandCardToZone(state, 0, 0, 0); // hand[0]='manggugubat' into dropZone section 0 slot 0
  assert.equal(dropUnit.ok, true);
  const deployUnit = deployDropZoneSlotUnit(state, 0, 0, 0, -40, -10);
  assert.equal(deployUnit.ok, true);
  const warrior = deployUnit.spawned!;

  // Auto-attached upon deployment into paired (0, 0)
  assert.equal(warrior.equippedItemId, 'itak');
  assert.equal(stagedSlot.deployed, true);
  assert.equal(stagedSlot.attachedToUnitUid, warrior.uid);

  // Rule 1 & Rule 2 & Rule 5: Cannot equip a second equipment (Food or Tool) onto the same unit or transfer consumed card
  const secondFood = applyHandEquipmentToUnit(state, 2, warrior.uid); // chicken_adobo onto unit with itak
  assert.deepEqual(secondFood, { ok: false, reason: 'already_equipped' });
  assert.equal(state.hand[2], 'chicken_adobo'); // card was NOT consumed

  // Deploy a second unit in (1, 0) and equip Food first, then verify Tool on same unit is rejected (Rules 1 & 2)
  assert.equal(dropHandCardToZone(state, 3, 1, 0).ok, true);
  const deployArcher = deployDropZoneSlotUnit(state, 1, 0, 0, -40, 0);
  assert.equal(deployArcher.ok, true);
  const archer = deployArcher.spawned!;
  assert.equal(applyHandEquipmentToUnit(state, 2, archer.uid).ok, true); // equips chicken_adobo
  assert.equal(archer.equippedItemId, 'chicken_adobo');
  const secondTool = applyHandEquipmentToUnit(state, 4, archer.uid); // sibat onto unit already holding Food
  assert.deepEqual(secondTool, { ok: false, reason: 'already_equipped' });
  assert.equal(state.hand[4], 'sibat'); // not consumed

  // Rule 3: Equipment persists across battle and into next prep round
  finishPlayerPrep(state);
  stepLaneBattle(state, 2.5, false, () => 0.5); // advance past ai_prep into battle
  assert.equal(warrior.equippedItemId, 'itak');
  assert.equal(archer.equippedItemId, 'chicken_adobo');

  // Force round end victory so battle transitions back to player_prep while units survive
  state.eastKeepHp = 1;
  stepLaneBattle(state, 0.5, false, () => 0.5);
  assert.equal(warrior.equippedItemId, 'itak');
  assert.equal(archer.equippedItemId, 'chicken_adobo');

  // Rule 7: Equipment is removed when its equipped unit is eliminated
  state.phase = 'battle';
  state.activeAttacker = 'systema';
  const killer = createUnitEntity(state, 'bakunawa', 'systema', 0, warrior.x + 1, warrior.z);
  state.units.push(killer);
  warrior.hp = 0;
  stepLaneBattle(state, 0.1, false, () => 0.5);
  assert.equal(warrior.equippedItemId, null);
  assert.equal(stagedSlot.unitId, null);
  assert.equal(stagedSlot.attachedToUnitUid, null);
  assert.equal(stagedSlot.deployed, false);
});
