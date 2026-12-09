import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BATTLE_DECK,
  MAX_MYTHIC_UNITS_DEPLOYED,
  activateMythicSkill,
  createDuwendeGuardEntity,
  createLaneBattleState,
  createUnitEntity,
  deployHandCardDirectToMap,
  deployMythicHero,
  getLaneBattleHudSnapshot,
  stepLaneBattle,
  type LaneBattleState,
  type LaneUnitEntity,
} from './laneBattle';
import { createBattleLanes } from './lanes';
import {
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
  type PlayableUnitId,
} from './mythicHeroes';
import {
  activateMythicActiveSkill,
  applyDamageToUnit,
  getEffectiveAttackCadence,
  getEffectiveMoveSpeed,
  handleMythicBasicAttackHit,
  isNoncombatantMaker,
  stepBattlefieldSkillsAndStatuses,
  type SkillBattleContext,
} from './skills';
import { getUnitTacticalProfile } from './unitTacticalCodex';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

function createMythicTestBattle(
  allySpecs: Array<{ unitId: PlayableUnitId; x: number; z?: number; lane?: 0 | 1 | 2 }>,
  enemySpecs: Array<{ unitId: PlayableUnitId; x: number; z?: number; lane?: 0 | 1 | 2 }>
): LaneBattleState {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.battleRoundElapsed = 0;

  for (const spec of allySpecs) {
    const laneIdx = spec.lane ?? 0;
    const z = spec.z ?? lanes[laneIdx]?.centerZ ?? 0;
    state.units.push(createUnitEntity(state, spec.unitId, 'allies', laneIdx, spec.x, z));
  }
  for (const spec of enemySpecs) {
    const laneIdx = spec.lane ?? 0;
    const z = spec.z ?? lanes[laneIdx]?.centerZ ?? 0;
    state.units.push(createUnitEntity(state, spec.unitId, 'systema', laneIdx, spec.x, z));
  }
  return state;
}

function makeCtx(
  state: LaneBattleState,
  rng: () => number = () => 0.5
): {
  ctx: SkillBattleContext<LaneUnitEntity, LaneBattleState>;
  byFaction: { allies: LaneUnitEntity[]; systema: LaneUnitEntity[] };
} {
  const byFaction = {
    allies: state.units.filter((u) => u.faction === 'allies' && u.hp > 0 && !isNoncombatantMaker(u)),
    systema: state.units.filter((u) => u.faction === 'systema' && u.hp > 0 && !isNoncombatantMaker(u)),
  };
  const ctx: SkillBattleContext<LaneUnitEntity, LaneBattleState> = {
    state,
    events: { spawnedUnits: [], removedUnitIds: [], sparks: [], projectiles: [] },
    rng,
    constrainPosition: () => {},
    getGroundY: () => 0,
    createSeveredUpperBody: (leader) => {
      const seq = state.nextEntitySeq++;
      const upper = createUnitEntity(state, 'manananggal', leader.faction, leader.laneIndex, leader.x + 1, leader.z);
      upper.uid = `${leader.faction}-manananggal-upper-${seq}`;
      upper.combat.isMiniature = false;
      upper.combat.leaderUid = leader.uid;
      upper.combat.renderScale = 0.86;
      upper.combat.isSeveredUpperBody = true;
      upper.combat.lowerBodyUid = leader.uid;
      upper.combat.baseAttack = leader.combat.baseAttack;
      upper.attack = leader.combat.baseAttack;
      return upper;
    },
    createDuwendeGuard: (slot, spawnX, spawnZ) =>
      createDuwendeGuardEntity(state, slot, spawnX, spawnZ),
  };
  return { ctx, byFaction };
}

test('All 10 Mythical Heroes expose exact PDF Base Stats and Melee/Range Attack Types', () => {
  const expected: Record<
    MythicHeroId,
    { attackStyle: 'melee' | 'range'; hp: number; attack: number; atkSpeed: number; speed: number; range?: number }
  > = {
    bakunawa: { attackStyle: 'melee', hp: 300, attack: 22, atkSpeed: 0.75, speed: 3.2 },
    lalahon: { attackStyle: 'range', hp: 250, attack: 25, atkSpeed: 0.85, speed: 3.5, range: 23 },
    mayari: { attackStyle: 'range', hp: 240, attack: 17, atkSpeed: 0.9, speed: 3.8, range: 23 },
    sidapa: { attackStyle: 'range', hp: 230, attack: 21, atkSpeed: 0.9, speed: 3.6, range: 23 },
    minokawa: { attackStyle: 'melee', hp: 270, attack: 24, atkSpeed: 1.0, speed: 4.5 },
    arimaonga: { attackStyle: 'melee', hp: 290, attack: 22, atkSpeed: 0.9, speed: 4.2 },
    sarimanok: { attackStyle: 'range', hp: 230, attack: 18, atkSpeed: 1.0, speed: 4.5, range: 23 },
    apolaki: { attackStyle: 'melee', hp: 280, attack: 25, atkSpeed: 0.85, speed: 4.0 },
    lakapati: { attackStyle: 'range', hp: 250, attack: 16, atkSpeed: 0.85, speed: 3.5, range: 23 },
    bacobaco: { attackStyle: 'melee', hp: 320, attack: 20, atkSpeed: 0.7, speed: 3.0 },
  };

  assert.equal(MYTHIC_HERO_DEFINITIONS.length, 10);
  const state = createLaneBattleState(createBattleLanes(PLAYER_DEPLOYMENT_ZONE));

  for (const id of Object.keys(expected) as MythicHeroId[]) {
    const spec = expected[id];
    const profile = getUnitTacticalProfile(id, 'allies');
    assert.equal(profile.attackStyle, spec.attackStyle, `${id}: codex attackStyle mismatch`);
    assert.equal(profile.stats.hp, spec.hp, `${id}: codex hp mismatch`);
    assert.equal(profile.stats.attack, spec.attack, `${id}: codex atk mismatch`);
    assert.equal(profile.stats.speed, spec.speed, `${id}: codex speed mismatch`);
    assert.ok(
      Math.abs(1 / profile.stats.cadenceSec - spec.atkSpeed) < 0.02,
      `${id}: atk speed mismatch`
    );

    const entity = createUnitEntity(state, id, 'allies', 0, -10, 0);
    assert.equal(entity.maxHp, spec.hp);
    assert.equal(entity.attack, spec.attack);
    assert.equal(entity.speed, spec.speed);
    if (spec.range !== undefined) {
      assert.equal(parseFloat(profile.stats.range), spec.range, `${id}: codex range mismatch`);
      assert.equal(entity.attackRange, spec.range, `${id}: entity attackRange mismatch`);
    }
  }
});

test('Mythical Active Skills NEVER auto-cast during stepBattlefieldSkillsAndStatuses or stepLaneBattle', () => {
  const allMythics = MYTHIC_HERO_DEFINITIONS.map((d) => d.id);
  const state = createMythicTestBattle(
    allMythics.map((id, i) => ({ unitId: id, x: -20 - i * 0.5, z: -2 + (i % 3) * 2 })),
    [{ unitId: 'sundalo', x: 35, z: 0 }]
  );
  // Seed Bakunawa counters to verify auto-tick doesn't spend them on Actives
  const bak = state.units.find((u) => u.unitId === 'bakunawa')!;
  bak.combat.eclipseCounters = 3;

  const { ctx, byFaction } = makeCtx(state);
  for (let i = 0; i < 40; i++) {
    stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  }
  for (const id of allMythics) {
    const m = state.units.find((u) => u.unitId === id)!;
    assert.equal(m.combat.activeCooldown, 0, `${id} must never auto-cast its Active Skill`);
  }
  assert.equal(bak.combat.eclipseCounters, 3, 'Bakunawa active must not auto-consume Eclipse Counters');
  assert.equal(bak.combat.statuses.eclipseShieldStacks, 0);

  // Also test full stepLaneBattle loop with enemies close by
  const battle = createMythicTestBattle(
    allMythics.map((id, i) => ({ unitId: id, x: -6, z: -2 + (i % 3) * 2 })),
    [
      { unitId: 'sundalo', x: -4, z: 0 },
      { unitId: 'sundalo', x: -4, z: 2 },
    ]
  );
  for (let i = 0; i < 60; i++) {
    stepLaneBattle(battle, 0.25);
  }
  for (const id of allMythics) {
    const m = battle.units.find((u) => u.unitId === id);
    if (m) {
      assert.equal(m.combat.activeCooldown, 0, `${id} auto-casted inside stepLaneBattle`);
    }
  }
});

test('1. Bakunawa: Eclipse Counters cap at 5, ignore shield-negated hits, and manual Kaliskis ng Dilim grants 8s Eclipse Shields', () => {
  const state = createMythicTestBattle(
    [
      { unitId: 'bakunawa', x: -10, z: 0 },
      { unitId: 'sundalo', x: -18, z: 0 },
    ],
    [{ unitId: 'sundalo', x: -8, z: 0 }]
  );
  const bakunawa = state.units.find((u) => u.unitId === 'bakunawa')!;
  const ally = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'allies')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'systema')!;
  const { ctx, byFaction } = makeCtx(state);

  // Shielded hit completely absorbed must NOT generate counters
  bakunawa.combat.statuses.shieldHp = 100;
  bakunawa.combat.statuses.shieldTimer = 5;
  applyDamageToUnit(
    ctx,
    { attacker: enemy, target: bakunawa, rawDamage: 20, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(bakunawa.combat.eclipseCounters, 0);

  // Manual cast requires >= 1 counter
  const failRes = activateMythicActiveSkill(ctx, bakunawa, { allyTargetUid: ally.uid }, byFaction);
  assert.equal(failRes.activated, false);

  // Clear shield and take 7 hits -> caps at 5
  bakunawa.combat.statuses.shieldHp = 0;
  bakunawa.combat.statuses.shieldTimer = 0;
  for (let i = 0; i < 7; i++) {
    applyDamageToUnit(
      ctx,
      { attacker: enemy, target: bakunawa, rawDamage: 10, isBasicAttack: true, isSkillDamage: false },
      byFaction
    );
  }
  assert.equal(bakunawa.combat.eclipseCounters, 5);

  // Manual cast on faraway ally (no range limit)
  const okRes = activateMythicActiveSkill(ctx, bakunawa, { allyTargetUid: ally.uid }, byFaction);
  assert.equal(okRes.activated, true);
  assert.equal(bakunawa.combat.eclipseCounters, 0);
  assert.equal(ally.combat.statuses.eclipseShieldStacks, 5);
  assert.equal(ally.combat.statuses.eclipseShieldTimer, 8);

  // Eclipse Shield negates incoming attack completely
  const hpBefore = ally.hp;
  const blocked = applyDamageToUnit(
    ctx,
    { attacker: enemy, target: ally, rawDamage: 50, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(blocked.damageDealt, 0);
  assert.ok(blocked.absorbedByShield >= 1);
  assert.equal(ally.hp, hpBefore);
  assert.equal(ally.combat.statuses.eclipseShieldStacks, 4);

  // Effects that explicitly bypass shields bypass Eclipse Shield
  applyDamageToUnit(
    ctx,
    { attacker: enemy, target: ally, rawDamage: 12, isBasicAttack: false, isSkillDamage: true, bypassShields: true },
    byFaction
  );
  assert.ok(ally.hp < hpBefore);
  assert.equal(ally.combat.statuses.eclipseShieldStacks, 4);

  // Unused shields expire after 8s
  for (let i = 0; i < 16; i++) {
    stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  }
  assert.equal(ally.combat.statuses.eclipseShieldStacks, 0);
});

test('2. Lalahon: Heat Stages 1->4 every 15s, Stage 3 retaliation, Stage 4 Caldera Catastrophe Burn + reset', () => {
  const state = createMythicTestBattle(
    [{ unitId: 'lalahon', x: -10, z: 0 }],
    [
      { unitId: 'sundalo', x: -3, z: 0 }, // 7 vox away (outside 6, inside 10)
      { unitId: 'pulis', x: -7, z: 0 }, // 3 vox away (inside 6)
    ]
  );
  const lalahon = state.units.find((u) => u.unitId === 'lalahon')!;
  const farEnemy = state.units.find((u) => u.unitId === 'sundalo')!;
  const nearEnemy = state.units.find((u) => u.unitId === 'pulis')!;
  nearEnemy.hp = 500;
  nearEnemy.maxHp = 500;
  farEnemy.hp = 500;
  farEnemy.maxHp = 500;
  const { ctx, byFaction } = makeCtx(state);

  assert.equal(lalahon.combat.heatStage, 1);
  const dmgStage1 = applyDamageToUnit(
    ctx,
    { attacker: lalahon, target: farEnemy, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;

  // Advance 15s -> Stage 2 (+10% Basic Attack)
  for (let i = 0; i < 30; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(lalahon.combat.heatStage, 2);
  const dmgStage2 = applyDamageToUnit(
    ctx,
    { attacker: lalahon, target: farEnemy, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(dmgStage2 > dmgStage1, 'Stage 2 deals +10% Basic Attack damage');

  // Active below Stage 4: 6-vox radius, 100% ATK, does NOT reset Stage
  const nearHpBefore = nearEnemy.hp;
  const farHpBefore = farEnemy.hp;
  const castLow = activateMythicActiveSkill(ctx, lalahon, {}, byFaction);
  assert.equal(castLow.activated, true);
  assert.ok(nearEnemy.hp < nearHpBefore, '6-vox enemy hit by Stage 2 active');
  assert.equal(farEnemy.hp, farHpBefore, '7-vox enemy outside 6-vox Stage 2 active');
  assert.equal(lalahon.combat.heatStage, 2, 'Stage < 4 must remain until Stage 4 active resolves');
  assert.equal(lalahon.combat.statuses.shieldHp, lalahon.maxHp * 0.2);
  lalahon.combat.activeCooldown = 0;

  // Advance 15s -> Stage 3 (+20% Basic Attack, 5% ATK retaliation)
  for (let i = 0; i < 30; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(lalahon.combat.heatStage, 3);
  const dmgStage3 = applyDamageToUnit(
    ctx,
    { attacker: lalahon, target: farEnemy, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(dmgStage3 > dmgStage2, 'Stage 3 deals +20% Basic Attack damage');

  lalahon.combat.statuses.shieldHp = 0;
  const attackerHpBefore = nearEnemy.hp;
  applyDamageToUnit(
    ctx,
    { attacker: nearEnemy, target: lalahon, rawDamage: 15, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.ok(nearEnemy.hp < attackerHpBefore, 'Stage 3 retaliation damaged attacker');

  // Advance 15s -> Stage 4 (+30% Basic, +10% Atk Speed)
  const cadenceStage3 = getEffectiveAttackCadence(lalahon, byFaction.allies);
  for (let i = 0; i < 30; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(lalahon.combat.heatStage, 4);
  const dmgStage4 = applyDamageToUnit(
    ctx,
    { attacker: lalahon, target: farEnemy, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(dmgStage4 > dmgStage3, 'Stage 4 deals +30% Basic Attack damage');
  assert.ok(
    getEffectiveAttackCadence(lalahon, byFaction.allies) < cadenceStage3,
    'Stage 4 grants +10% attack speed (lower cadence)'
  );

  // Stage 4 Enhanced Active: 10-vox radius hits farEnemy at 7 vox, applies Burn, resets to Stage 1
  const farHpPreUlt = farEnemy.hp;
  const castS4 = activateMythicActiveSkill(ctx, lalahon, {}, byFaction);
  assert.equal(castS4.activated, true);
  assert.ok(farEnemy.hp < farHpPreUlt, 'Stage 4 10-vox radius hits 7-vox enemy');
  assert.ok(farEnemy.combat.statuses.burnTimer > 0, 'Stage 4 inflicts 4s Burn');
  assert.equal(lalahon.combat.heatStage, 1, 'Stage 4 resets Lalahon back to Stage 1');
});

test('3. Mayari: 20s Lunar Blessing prevents fatal damage (1 HP) with 30s per-unit ICD; Active heals/cleanses ally and slows/locks enemy', () => {
  const state = createMythicTestBattle(
    [
      { unitId: 'mayari', x: -12, z: 0 },
      { unitId: 'sundalo', x: -10, z: 0 },
    ],
    [{ unitId: 'sundalo', x: -5, z: 0 }]
  );
  const mayari = state.units.find((u) => u.unitId === 'mayari')!;
  const ally = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'allies')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'systema')!;
  ally.hp = 30;
  // Silence enemy during passive checks so Sundalo doesn't eliminate ally prematurely
  enemy.combat.statuses.silenceTimer = 60;
  const { ctx, byFaction } = makeCtx(state);

  // Advance 20s for Lunar Blessing on lowest HP% ally
  for (let i = 0; i < 40; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(ally.combat.statuses.lunarBlessingActive, true);
  assert.ok(ally.combat.statuses.lunarBlessingIcd > 25);

  // Fatal blow consumes blessing and leaves ally at 1 HP
  applyDamageToUnit(
    ctx,
    { attacker: enemy, target: ally, rawDamage: 999, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(ally.hp, 1);
  assert.equal(ally.combat.statuses.lunarBlessingActive, false);

  // Within 30s ICD, advancing another 20s does NOT re-bless same unit early
  ally.hp = 20;
  mayari.hp = mayari.maxHp;
  for (let i = 0; i < 19; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(ally.combat.statuses.lunarBlessingActive, false, '30s ICD blocks early re-blessing');

  // Manual Active Skill: both ally & enemy required within 20 vox
  ally.combat.statuses.burnTimer = 3;
  enemy.combat.currentTargetUid = mayari.uid;
  const baseEnemySpeed = getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false);
  const cast = activateMythicActiveSkill(
    ctx,
    mayari,
    { allyTargetUid: ally.uid, enemyTargetUid: enemy.uid },
    byFaction
  );
  assert.equal(cast.activated, true);
  assert.ok(ally.hp > 20, 'Ally restored 20% Max HP');
  assert.equal(ally.combat.statuses.shieldHp, Number((ally.maxHp * 0.15).toFixed(2)));
  assert.equal(ally.combat.statuses.burnTimer, 0, 'Negative status cleansed');
  assert.ok(
    getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false) < baseEnemySpeed,
    'Enemy slowed by 40%'
  );
  assert.ok(enemy.combat.statuses.targetLockTimer > 0, 'Enemy prevented from changing target');
});

test('4. Sidapa: 4 Death Marks trigger Marked for Death (+15% dmg, -25% heal); Fated Destiny DoT subject to defense', () => {
  const state = createMythicTestBattle(
    [
      { unitId: 'sidapa', x: -12, z: 0 },
      { unitId: 'sundalo', x: -8, z: 0 },
    ],
    [{ unitId: 'sundalo', x: -6, z: 0 }]
  );
  const sidapa = state.units.find((u) => u.unitId === 'sidapa')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'systema')!;
  enemy.hp = 400;
  enemy.maxHp = 400;
  const { ctx, byFaction } = makeCtx(state);

  for (let i = 0; i < 4; i++) {
    const res = applyDamageToUnit(
      ctx,
      { attacker: sidapa, target: enemy, rawDamage: 10, isBasicAttack: true, isSkillDamage: false },
      byFaction
    );
    handleMythicBasicAttackHit(ctx, sidapa, enemy, res, byFaction);
  }
  assert.equal(enemy.combat.statuses.deathMarks, 4);
  assert.ok(enemy.combat.statuses.markedForDeathTimer > 0);
  // Extra hit while marked stays capped at 4
  const extra = applyDamageToUnit(
    ctx,
    { attacker: sidapa, target: enemy, rawDamage: 10, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  handleMythicBasicAttackHit(ctx, sidapa, enemy, extra, byFaction);
  assert.equal(enemy.combat.statuses.deathMarks, 4);

  // Marked enemies take +15% dmg
  const allyStrike = applyDamageToUnit(
    ctx,
    { attacker: sidapa, target: enemy, rawDamage: 100, isBasicAttack: false, isSkillDamage: true, bypassShields: true },
    byFaction
  );
  const unmarkedEnemy = createUnitEntity(state, 'sundalo', 'systema', 0, -4, 0);
  unmarkedEnemy.hp = 400;
  unmarkedEnemy.maxHp = 400;
  const normalStrike = applyDamageToUnit(
    ctx,
    { attacker: sidapa, target: unmarkedEnemy, rawDamage: 100, isBasicAttack: false, isSkillDamage: true, bypassShields: true },
    byFaction
  );
  assert.ok(allyStrike.damageDealt > normalStrike.damageDealt, 'Marked enemy takes +15% increased damage');

  // Fated Destiny applies 5% Max HP/s over 4s (mitigated by defense) & -20% Atk/Move Speed
  const baseMove = getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false);
  const baseCadence = getEffectiveAttackCadence(enemy, byFaction.systema);
  const resFd = activateMythicActiveSkill(ctx, sidapa, { enemyTargetUid: enemy.uid }, byFaction);
  assert.equal(resFd.activated, true);
  assert.ok(getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false) < baseMove);
  assert.ok(getEffectiveAttackCadence(enemy, byFaction.systema) > baseCadence);

  const preTickHp = enemy.hp;
  stepBattlefieldSkillsAndStatuses(ctx, 1.0, byFaction);
  assert.ok(enemy.hp < preTickHp, 'Fated Destiny deals HP% tick damage');
  // Expire Marked for Death after remaining duration
  for (let i = 0; i < 8; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(enemy.combat.statuses.markedForDeathTimer, 0);
  assert.equal(enemy.combat.statuses.deathMarks, 0, 'Death marks removed after expiry');
});

test('5. Minokawa: +10% dmg vs <50% HP, non-DoT kill Frenzy, obstacle-stopped dash + 2-vox knockback', () => {
  const state = createMythicTestBattle(
    [{ unitId: 'minokawa', x: -10, z: 0 }],
    [
      { unitId: 'sundalo', x: -6, z: 0 },
      { unitId: 'pulis', x: 6, z: 0 }, // 16 vox away (beyond 12 vox)
    ]
  );
  const minokawa = state.units.find((u) => u.unitId === 'minokawa')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo')!;
  const farEnemy = state.units.find((u) => u.unitId === 'pulis')!;
  enemy.hp = 500;
  enemy.maxHp = 500;
  const { ctx, byFaction } = makeCtx(state);

  const dmgHighHp = applyDamageToUnit(
    ctx,
    { attacker: minokawa, target: enemy, rawDamage: 24, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;

  enemy.hp = enemy.maxHp * 0.4;
  const dmgLowHp = applyDamageToUnit(
    ctx,
    { attacker: minokawa, target: enemy, rawDamage: 24, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(dmgLowHp > dmgHighHp, 'Minokawa deals +10% increased basic damage below 50% HP');

  // Kill via non-DoT triggers 4s Attack Speed Frenzy
  const baseCadence = getEffectiveAttackCadence(minokawa, byFaction.allies);
  applyDamageToUnit(
    ctx,
    { attacker: minokawa, target: enemy, rawDamage: 999, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.ok(enemy.hp <= 0);
  assert.ok(minokawa.combat.statuses.minokawaFrenzyTimer > 0);
  assert.ok(getEffectiveAttackCadence(minokawa, byFaction.allies) < baseCadence);

  // Respawn healthy enemy at x=-5, cast Devouring the Moon toward +X
  const e2 = createUnitEntity(state, 'sundalo', 'systema', 0, -5, 0);
  e2.hp = 300;
  e2.maxHp = 300;
  state.units.push(e2);
  byFaction.systema.push(e2);
  const e2StartX = e2.x;
  const farPreHp = farEnemy.hp;

  const dashRes = activateMythicActiveSkill(ctx, minokawa, { pointX: 2, pointZ: 0 }, byFaction);
  assert.equal(dashRes.activated, true);
  assert.ok(Math.abs(minokawa.x - 2) < 1.0, 'Minokawa travels up to 12 vox along direction');
  assert.ok(e2.hp < 300, 'Enemy in dash path damaged');
  assert.ok(Math.abs(e2.x - (e2StartX + 2)) < 0.05, 'Enemy pushed backward 2 vox along dash direction');
  assert.equal(farEnemy.hp, farPreHp, 'Enemy outside 12-vox travel unaffected');
});

test('6. Arimaonga: pursuit speed outside basic range, 4th consecutive basic hit +30%, swap reset, Roar respects immunities', () => {
  const state = createMythicTestBattle(
    [{ unitId: 'arimaonga', x: -15, z: 0 }],
    [
      { unitId: 'sundalo', x: -10, z: 0 },
      { unitId: 'kapre', x: -13, z: 1 },
    ]
  );
  const arimaonga = state.units.find((u) => u.unitId === 'arimaonga')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo')!;
  const enemy2 = state.units.find((u) => u.unitId === 'kapre')!;
  enemy.hp = 500;
  enemy.maxHp = 500;
  const { ctx, byFaction } = makeCtx(state);

  const idleSpeed = getEffectiveMoveSpeed(state, arimaonga, byFaction.allies, byFaction.systema, false);
  const pursueSpeed = getEffectiveMoveSpeed(state, arimaonga, byFaction.allies, byFaction.systema, true);
  assert.ok(pursueSpeed > idleSpeed, 'Gains +10% Move Speed while pursuing outside basic range');

  // Consecutive hits 1, 2, 3 -> 4th gets +30% and consumes counter
  const normalHit = applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy, rawDamage: 22, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy, rawDamage: 22, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  );
  applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy, rawDamage: 22, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  );
  assert.equal(arimaonga.combat.arimaongaConsecutiveHits, 3);
  const fourthHit = applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy, rawDamage: 22, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(fourthHit > normalHit * 1.2, '4th consecutive hit deals +30% damage and consumes stacks');
  assert.equal(arimaonga.combat.arimaongaConsecutiveHits, 0);

  // Swap target resets consecutive hits
  applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy, rawDamage: 22, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(arimaonga.combat.arimaongaConsecutiveHits, 1);
  applyDamageToUnit(
    ctx,
    { attacker: arimaonga, target: enemy2, rawDamage: 22, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(arimaonga.combat.arimaongaConsecutiveHits, 1, 'Changing targets resets counter');

  // Roar of the King respects moveSlowImmune
  enemy.combat.moveSlowImmune = true;
  const immuneMove = getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false);
  const immuneAtkCadence = getEffectiveAttackCadence(enemy, byFaction.systema);
  const normalMove = getEffectiveMoveSpeed(state, enemy2, byFaction.systema, byFaction.allies, false);
  activateMythicActiveSkill(ctx, arimaonga, {}, byFaction);
  assert.equal(
    getEffectiveMoveSpeed(state, enemy, byFaction.systema, byFaction.allies, false),
    immuneMove,
    'moveSlowImmune enemy unaffected by move slow'
  );
  assert.ok(
    getEffectiveAttackCadence(enemy, byFaction.systema) > immuneAtkCadence,
    'Still receives attack-speed reduction'
  );
  assert.ok(
    getEffectiveMoveSpeed(state, enemy2, byFaction.systema, byFaction.allies, false) < normalMove
  );
});

test('7. Sarimanok: 15s Fortune (max 2) heals on basic hit within 10 vox; Dance of Colorful Wings buffs allies and damages enemies independently', () => {
  const state = createMythicTestBattle(
    [
      { unitId: 'sarimanok', x: -12, z: 0 },
      { unitId: 'sundalo', x: -9, z: 0 },
    ],
    [{ unitId: 'sundalo', x: -6, z: 0 }]
  );
  const sarimanok = state.units.find((u) => u.unitId === 'sarimanok')!;
  const ally = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'allies')!;
  const enemy = state.units.find((u) => u.unitId === 'sundalo' && u.faction === 'systema')!;
  ally.hp = ally.maxHp * 0.5;
  const { ctx, byFaction } = makeCtx(state);

  // Wait 30s -> generates 2 stored Fortune (max 2)
  for (let i = 0; i < 60; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(sarimanok.combat.fortuneCharges, 2);

  // Basic hit spends 1 Fortune and heals lowest HP% ally by 10% Max HP
  const allyHpBefore = ally.hp;
  const hitRes = applyDamageToUnit(
    ctx,
    { attacker: sarimanok, target: enemy, rawDamage: 15, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  handleMythicBasicAttackHit(ctx, sarimanok, enemy, hitRes, byFaction);
  assert.equal(sarimanok.combat.fortuneCharges, 1);
  assert.ok(Math.abs(ally.hp - (allyHpBefore + ally.maxHp * 0.1)) < 0.05);

  // Active Skill at (-7, 0), radius 6 covers ally (-9) and enemy (-6)
  const allySpeedBefore = getEffectiveMoveSpeed(state, ally, byFaction.allies, byFaction.systema, false);
  const allyCadenceBefore = getEffectiveAttackCadence(ally, byFaction.allies);
  const enemyHpBefore = enemy.hp;
  const cast = activateMythicActiveSkill(ctx, sarimanok, { pointX: -7, pointZ: 0 }, byFaction);
  assert.equal(cast.activated, true);
  assert.ok(enemy.hp < enemyHpBefore);
  assert.ok(getEffectiveMoveSpeed(state, ally, byFaction.allies, byFaction.systema, false) > allySpeedBefore);
  assert.ok(getEffectiveAttackCadence(ally, byFaction.allies) < allyCadenceBefore);
});

test('8. Apolaki: Solar Charges (+3%/stack, 5->+50% no regen, 5s decay) and Spear of the Sun primary charge scaling', () => {
  const state = createMythicTestBattle(
    [{ unitId: 'apolaki', x: -10, z: 0 }],
    [
      { unitId: 'sundalo', x: -6, z: 0 },
      { unitId: 'sundalo', x: -5, z: 1 }, // within 3 vox splash
    ]
  );
  const apolaki = state.units.find((u) => u.unitId === 'apolaki')!;
  const primary = state.units[1];
  const splash = state.units[2];
  primary.hp = 600;
  primary.maxHp = 600;
  splash.hp = 600;
  splash.maxHp = 600;
  const { ctx, byFaction } = makeCtx(state);

  // Hit 0 charges (baseline) vs 4 charges (+12%)
  const d0 = applyDamageToUnit(
    ctx,
    { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  for (let i = 1; i < 4; i++) {
    applyDamageToUnit(
      ctx,
      { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
      byFaction
    );
  }
  assert.equal(apolaki.combat.solarCharges, 4);
  const d4 = applyDamageToUnit(
    ctx,
    { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(d4 > d0);
  assert.equal(apolaki.combat.solarCharges, 5);

  // Enhanced 6th basic attack consumes all 5 (+50% dmg) and does NOT generate new charge
  const dMax = applyDamageToUnit(
    ctx,
    { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(dMax > d4);
  assert.equal(apolaki.combat.solarCharges, 0);

  // Build 3 charges then test Spear of the Sun (consumes 3 charges -> +15% ATK primary, no extra on splash)
  for (let i = 0; i < 3; i++) {
    applyDamageToUnit(
      ctx,
      { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
      byFaction
    );
  }
  assert.equal(apolaki.combat.solarCharges, 3);
  const pPre = primary.hp;
  const sPre = splash.hp;
  const spearRes = activateMythicActiveSkill(ctx, apolaki, { enemyTargetUid: primary.uid }, byFaction);
  assert.equal(spearRes.activated, true);
  assert.equal(apolaki.combat.solarCharges, 0);
  const pLoss = pPre - primary.hp;
  const sLoss = sPre - splash.hp;
  assert.ok(pLoss > sLoss * 2, 'Primary takes 215% ATK while splash takes 100% ATK without charge bonus');

  // Test 5s decay
  applyDamageToUnit(
    ctx,
    { attacker: apolaki, target: primary, rawDamage: 25, isBasicAttack: true, isSkillDamage: false },
    byFaction
  );
  assert.equal(apolaki.combat.solarCharges, 1);
  for (let i = 0; i < 10; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(apolaki.combat.solarCharges, 0, 'Solar Charges decay after 5s without hitting an enemy');
});

test('9. Lakapati: 10s Harvest Charges heal <50% HP ally within 12 vox (15% Max HP); Verdant Blessing heals 20% + 10% Move Speed', () => {
  const state = createMythicTestBattle(
    [
      { unitId: 'lakapati', x: -12, z: 0 },
      { unitId: 'sundalo', x: -9, z: 0 }, // 3 vox
      { unitId: 'pulis', x: -7, z: 0 }, // 5 vox
    ],
    [{ unitId: 'sundalo', x: 50, z: 0 }]
  );
  const lakapati = state.units.find((u) => u.unitId === 'lakapati')!;
  const ally1 = state.units[1];
  const ally2 = state.units[2];
  // Both full HP initially -> charges accumulate up to 3 after 30s
  const { ctx, byFaction } = makeCtx(state);
  for (let i = 0; i < 60; i++) stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(lakapati.combat.harvestCharges, 3);

  // Drop ally2 below 50% -> reactive/step consumes 1 charge and heals 15% Max HP
  ally1.hp = ally1.maxHp * 0.8;
  ally2.hp = ally2.maxHp * 0.4;
  const a2Before = ally2.hp;
  stepBattlefieldSkillsAndStatuses(ctx, 0.5, byFaction);
  assert.equal(lakapati.combat.harvestCharges, 2);
  assert.ok(Math.abs(ally2.hp - (a2Before + ally2.maxHp * 0.15)) < 0.05);

  // Verdant Blessing heals within 8 vox by 20% & +10% Move Speed 4s
  const s1Before = getEffectiveMoveSpeed(state, ally1, byFaction.allies, byFaction.systema, false);
  const h1Before = ally1.hp;
  const cast = activateMythicActiveSkill(ctx, lakapati, {}, byFaction);
  assert.equal(cast.activated, true);
  assert.ok(ally1.hp > h1Before);
  assert.ok(getEffectiveMoveSpeed(state, ally1, byFaction.allies, byFaction.systema, false) > s1Before);
});

test('10. Bacobaco: Resilience stacks cap 5 (-2%/stack) & Tremor pushes 2 vox while respecting displacement immunity', () => {
  const state = createMythicTestBattle(
    [{ unitId: 'bacobaco', x: -10, z: 0 }],
    [
      { unitId: 'sundalo', x: -6, z: 0 },
      { unitId: 'kapre', x: -5, z: 0 },
    ]
  );
  const bacobaco = state.units.find((u) => u.unitId === 'bacobaco')!;
  const e1 = state.units[1];
  const e2 = state.units[2];
  e2.combat.displacementImmune = true;
  const { ctx, byFaction } = makeCtx(state);

  // Baseline dmg with 0 stacks
  const d0 = applyDamageToUnit(
    ctx,
    { attacker: e1, target: bacobaco, rawDamage: 20, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  for (let i = 0; i < 6; i++) {
    applyDamageToUnit(
      ctx,
      { attacker: e1, target: bacobaco, rawDamage: 20, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
      byFaction
    );
  }
  assert.equal(bacobaco.combat.statuses.resilienceStacks, 5);
  const d5 = applyDamageToUnit(
    ctx,
    { attacker: e1, target: bacobaco, rawDamage: 20, isBasicAttack: true, isSkillDamage: false, bypassShields: true },
    byFaction
  ).damageDealt;
  assert.ok(d5 < d0, '5 Resilience stacks reduce incoming damage by 10%');

  const e1StartX = e1.x;
  const e2StartX = e2.x;
  const e2StartHp = e2.hp;
  const e2BaseMove = getEffectiveMoveSpeed(state, e2, byFaction.systema, byFaction.allies, false);
  activateMythicActiveSkill(ctx, bacobaco, {}, byFaction);
  assert.ok(Math.abs(e1.x - (e1StartX + 2)) < 0.05, 'Displaceable enemy pushed away 2 vox');
  assert.equal(e2.x, e2StartX, 'Displacement-immune enemy not moved');
  assert.ok(e2.hp < e2StartHp, 'Displacement-immune enemy still takes damage');
  assert.ok(getEffectiveMoveSpeed(state, e2, byFaction.systema, byFaction.allies, false) < e2BaseMove);
});

test('Mythical deployment uses Section 3, separate 3-unit Mythic cap, and supports battle manual activation in laneBattle', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const mythics: MythicHeroId[] = ['bakunawa', 'lalahon', 'mayari'];
  const state = createLaneBattleState(lanes, DEFAULT_BATTLE_DECK, { mythicalIds: mythics });
  state.pearls = 1500;

  // Deploy 4 regular combat units (full regular squad: 2 frontiers, 2 weavers)
  state.hand = ['sundalo', 'pulis', 'diwata', 'albularyo', 'arnisador'];
  for (let i = 0; i < 4; i++) {
    const r = deployHandCardDirectToMap(state, i);
    assert.equal(r.ok, true);
  }

  // Can still deploy up to MAX_MYTHIC_UNITS_DEPLOYED (3) unique Mythicals into Section 3
  for (let i = 0; i < MAX_MYTHIC_UNITS_DEPLOYED; i++) {
    const d = deployMythicHero(state, mythics[i]);
    assert.equal(d.ok, true, `Should deploy Mythic #${i + 1}`);
    assert.equal(d.spawned?.squadSectionIndex, 3);
    assert.equal(d.slot?.sectionIndex, 3);
    assert.equal(d.slot?.unitId, mythics[i]);
  }

  // Attempting to deploy a 4th Mythic is blocked by MAX_MYTHIC_UNITS_DEPLOYED = 3
  state.mythicalReserve.push('sidapa');
  const d4 = deployMythicHero(state, 'sidapa');
  assert.equal(d4.ok, false);
  assert.equal(d4.reason, 'mythic_cap_reached');

  // Switch to battle phase and trigger Lalahon manually
  state.phase = 'battle';
  const hud = getLaneBattleHudSnapshot(state);
  assert.equal(hud.deployedMythics.length, 3);
  assert.deepEqual(hud.mythicalReserve, ['sidapa']);

  const lalahonHud = hud.deployedMythics.find((m) => m.unitId === 'lalahon')!;
  const actRes = activateMythicSkill(state, lalahonHud.uid, {});
  assert.equal(actRes.ok, true);
});
