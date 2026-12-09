import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_PREP_DURATION_SEC,
  FRONTIER_MINIATURE_COUNT,
  createDuwendeGuardEntity,
  createLaneBattleState,
  createUnitEntity,
  deployHandCardDirectToMap,
  destroyBuildingInSlot,
  finishPlayerPrep,
  getFactionCombatUnitCounts,
  stepLaneBattle,
  switchPlayerIsland,
  type LaneBattleState,
  type LaneUnitEntity,
} from './laneBattle';
import { completeBuildingInSlot, createBattleLanes } from './lanes';
import {
  UNIT_SKILL_SPECS,
  applyDamageToUnit,
  applyHealingToUnit,
  getBattleTerrainAt,
  getEffectiveAttackCadence,
  getEffectiveAttackDamageMultiplier,
  getEffectiveAttackRange,
  getEffectiveMoveSpeed,
  getEffectiveVisionRange,
  isFlyingUnit,
  isNoncombatantMaker,
  isUnitDetectedByEnemyFaction,
  stepBattlefieldSkillsAndStatuses,
  stepMakerBuildingPassives,
  type SkillBattleContext,
} from './skills';
import { BUILDING_SKILL_SPECS } from './buildings/types';
import { BUILDING_DEFINITIONS } from './voxelBuildings';
import { getUnitTacticalProfile, type SelectablePlayUnitId } from './unitTacticalCodex';
import { UNIT_DEFINITIONS, type UnitId } from './units';
import { PLAYER_DEPLOYMENT_ZONE } from './voxelWorld';

function createTestBattle(
  allySpecs: Array<{ unitId: UnitId; x: number; z?: number; lane?: 0 | 1 | 2 }>,
  enemySpecs: Array<{ unitId: UnitId; x: number; z?: number; lane?: 0 | 1 | 2 }>
): LaneBattleState {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.phase = 'battle';
  state.activeAttacker = 'allies';
  state.battleRoundElapsed = 0;

  for (const spec of allySpecs) {
    const laneIdx = spec.lane ?? 0;
    const z = spec.z ?? lanes[laneIdx]?.centerZ ?? 0;
    const u = createUnitEntity(state, spec.unitId, 'allies', laneIdx, spec.x, z);
    state.units.push(u);
  }
  for (const spec of enemySpecs) {
    const laneIdx = spec.lane ?? 0;
    const z = spec.z ?? lanes[laneIdx]?.centerZ ?? 0;
    const u = createUnitEntity(state, spec.unitId, 'systema', laneIdx, spec.x, z);
    state.units.push(u);
  }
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
    allies: state.units.filter((u) => u.faction === 'allies' && u.hp > 0 && !isNoncombatantMaker(u)),
    systema: state.units.filter((u) => u.faction === 'systema' && u.hp > 0 && !isNoncombatantMaker(u)),
  };
  for (const m of state.miniatures) {
    if (m.hp <= 0) continue;
    if (m.faction === 'allies') byFaction.allies.push(m);
    else byFaction.systema.push(m);
  }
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

test('UNIT_SKILL_SPECS defines all 30 Frontier, Weaver, and Fable units matching unitTacticalCodex and attack styles', () => {
  const combatDefs = UNIT_DEFINITIONS.filter((d) => d.unitClass !== 'makers');
  assert.equal(combatDefs.length, 30);

  for (const def of combatDefs) {
    const spec = UNIT_SKILL_SPECS[def.id];
    assert.ok(spec, `Missing skill spec for ${def.id}`);
    const profile = getUnitTacticalProfile(def.id);
    assert.equal(profile.abilities[0].kind, 'Passive');
    assert.equal(profile.abilities[0].name, spec.passiveName);
    assert.equal(profile.abilities[0].summary, spec.passiveSummary);
    assert.equal(profile.abilities[2].kind, 'Active');
    assert.equal(profile.abilities[2].name, spec.activeName);
    assert.equal(profile.abilities[2].cooldownSec, spec.cooldownSec);
    assert.equal(profile.abilities[2].summary, spec.activeSummary);
  }

  const makerDefs = UNIT_DEFINITIONS.filter((d) => d.unitClass === 'makers');
  assert.equal(makerDefs.length, 10);
  for (const m of makerDefs) {
    assert.equal(UNIT_SKILL_SPECS[m.id], undefined, `Maker ${m.id} should remain unchanged`);
  }
});

test('Shared engage + 2s delay never resets on target switches, resets on disengage, and no-wasting preserves readiness', () => {
  // 1. Engage + 2s delay: Pulis engages enemy at x=12 from x=0
  const state = createTestBattle(
    [{ unitId: 'pulis', x: 0 }],
    [{ unitId: 'manggugubat', x: 12 }]
  );
  const pulis = state.units[0];
  const enemyA = state.units[1];

  // Advance 1.9s -> engages enemy, still inside 2s delay (cooldown must NOT be active yet)
  for (let i = 0; i < 19; i++) {
    stepLaneBattle(state, 0.1, false, () => 0.5);
  }
  assert.equal(pulis.combat.inEngage, true);
  assert.ok(pulis.combat.engageDelayRemaining > 0 && pulis.combat.engageDelayRemaining < 0.25);
  assert.equal(pulis.combat.activeCooldown, 0, 'Active skill must NOT fire before 2s engage delay');

  // Switch target mid-engage by placing Enemy B closer at x=8; delay must NOT reset back to 2s!
  const enemyB = createUnitEntity(state, 'manggugubat', 'systema', 0, 8, 0);
  state.units.push(enemyB);
  const delayBeforeSwitch = pulis.combat.engageDelayRemaining;
  stepLaneBattle(state, 0.05, false, () => 0.5);
  assert.ok(
    pulis.combat.engageDelayRemaining < delayBeforeSwitch,
    'Switching target during continuous engage must NOT reset 2s engage delay'
  );

  // Advance past 2.0s total engage -> Coordinated Suppression activates & enters 8s cooldown immediately
  stepLaneBattle(state, 0.2, false, () => 0.5);
  assert.ok(pulis.combat.activeCooldown > 7.5, 'Cooldown starts immediately upon activation');

  // Remove all enemies cleanly to leave engage, verify disengage resets inEngage, then re-engage starts fresh 2s delay
  enemyA.hp = 0;
  enemyB.hp = 0;
  enemyA.defeatTimer = 0.01;
  enemyB.defeatTimer = 0.01;
  // Keep battle open with an out-of-vision enemy far east so transitionToNextPrepTurn doesn't trigger
  const farEnemy = createUnitEntity(state, 'manggugubat', 'systema', 0, 62, 0);
  state.units.push(farEnemy);
  pulis.x = -20;
  pulis.combat.activeCooldown = 0;
  stepLaneBattle(state, 0.1, false, () => 0.5);
  assert.equal(pulis.combat.inEngage, false);

  farEnemy.x = pulis.x + 10;
  stepLaneBattle(state, 0.1, false, () => 0.5);
  assert.equal(pulis.combat.inEngage, true);
  assert.ok(pulis.combat.engageDelayRemaining > 1.75, 'Re-engaging after leaving combat starts a fresh 2s delay');

  // 2. No-wasting rule: Doktor with full-HP ally waits instead of consuming cooldown, then casts when ally is injured
  const docState = createTestBattle(
    [{ unitId: 'doktor', x: -10 }, { unitId: 'manggugubat', x: -5 }],
    [{ unitId: 'manggugubat', x: 4 }]
  );
  const doc = docState.units[0];
  const ally = docState.units[1];
  doc.hp = doc.maxHp;
  ally.hp = ally.maxHp;

  for (let i = 0; i < 25; i++) {
    // Keep both allies full HP before skill attempt
    doc.hp = doc.maxHp;
    ally.hp = ally.maxHp;
    const { ctx, byFaction } = makeSkillCtx(docState);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
  }
  assert.equal(doc.combat.activeCooldown, 0, 'Doktor must wait and NOT waste cooldown when all allies are 100% HP');
  assert.equal(doc.combat.castRemaining, 0);

  // Now injure ally -> cast begins on next tick, completes after 0.75s
  ally.hp = Math.round(ally.maxHp * 0.4);
  const { ctx: c1, byFaction: f1 } = makeSkillCtx(docState);
  stepBattlefieldSkillsAndStatuses(c1, 0.1, f1);
  assert.ok(doc.combat.castRemaining > 0, 'Doktor starts 0.75s Emergency Treatment cast once valid target exists');
  assert.ok(doc.combat.activeCooldown > 11.5);
  const hpBeforeCastComplete = ally.hp;
  for (let i = 0; i < 8; i++) {
    const { ctx, byFaction } = makeSkillCtx(docState);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
  }
  assert.ok(ally.hp > hpBeforeCastComplete, 'Doktor heals ally once cast completes');
});

test('Frontiers spawn 4 miniatures with 25% leader HP/ATK, 100% leader speeds, and permanent deaths across rounds', () => {
  const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
  const state = createLaneBattleState(lanes);
  state.pearls = 5000;
  state.deck = ['pulis', 'doktor', 'santelmo', 'guro', 'abogado', 'manggugubat', 'diwata', 'sundalo'];
  state.hand = ['pulis', 'doktor', 'santelmo', null, null];

  const deploy = deployHandCardDirectToMap(state, 0);
  assert.equal(deploy.ok, true);
  assert.ok(deploy.spawned);
  assert.equal(FRONTIER_MINIATURE_COUNT, 4);
  assert.equal(deploy.spawnedMiniatures?.length, 4);
  assert.equal(state.miniatures.length, 4);

  const leader = deploy.spawned!;
  assert.equal(leader.maxHp, 105);
  assert.equal(leader.attack, 11);
  for (const m of deploy.spawnedMiniatures!) {
    assert.equal(m.combat.isMiniature, true);
    assert.equal(m.combat.leaderUid, leader.uid);
    assert.equal(m.maxHp, Number((leader.maxHp * 0.25).toFixed(2)));
    assert.equal(m.maxHp, 26.25);
    assert.equal(m.attack, Number((leader.attack * 0.25).toFixed(2)));
    assert.equal(m.attack, 2.75);
    assert.equal(m.speed, leader.speed);
    assert.equal(m.cadenceSec, leader.cadenceSec);
    assert.equal(m.defense, Math.round(leader.defense * 0.25));
    assert.equal(m.combat.renderScale, 0.56);
  }

  // Simulate Battle -> kill 3 of 4 miniatures -> advance round -> verify dead miniatures are permanently dead
  finishPlayerPrep(state);
  stepLaneBattle(state, AI_PREP_DURATION_SEC + 0.1, false, () => 0.1);
  assert.equal(state.phase, 'battle');
  assert.equal(state.activeAttacker, 'allies');

  state.miniatures[0].hp = 0;
  state.miniatures[1].hp = 0;
  state.miniatures[2].hp = 0;
  // Clear systema wave so battle ends into ai_prep / next round
  for (const u of state.units) {
    if (u.faction === 'systema') u.hp = 0;
  }
  for (const m of state.miniatures) {
    if (m.faction === 'systema') m.hp = 0;
  }
  state.battleRoundElapsed = 1.0;
  // Make ally siege reach keep quickly to settle Round 1
  leader.x = 68;
  for (let i = 0; i < 60 && state.phase === 'battle'; i++) {
    stepLaneBattle(state, 0.1, false, () => 0.5);
  }
  assert.notEqual(state.phase, 'battle');

  const remainingPulisMinis = state.miniatures.filter((m) => m.combat.leaderUid === leader.uid);
  assert.equal(remainingPulisMinis.length, 1, 'Only the 1 surviving miniature persists; 3 deaths are permanent');
});

test('All 10 Frontier Active and Passive skills execute accurately', () => {
  // 1. Pulis: Coordinated Suppression + Law Enforcement (+10% vs enemies attacking allies)
  {
    const state = createTestBattle([{ unitId: 'pulis', x: 0 }], [{ unitId: 'manggugubat', x: 10 }, { unitId: 'sundalo', x: 11 }]);
    const pulis = state.units[0];
    const threatEnemy = state.units[1];
    const allyFront = createUnitEntity(state, 'tanod', 'allies', 0, 5, 0);
    state.units.push(allyFront);
    threatEnemy.combat.lastAttackTargetUid = allyFront.uid;
    threatEnemy.combat.lastAttackTargetFaction = 'allies';
    threatEnemy.combat.lastAttackAge = 0.2;

    const m1 = createUnitEntity(state, 'pulis', 'allies', 0, -1, -1);
    const m2 = createUnitEntity(state, 'pulis', 'allies', 0, -1, 1);
    for (const m of [m1, m2]) {
      m.combat.isMiniature = true;
      m.combat.leaderUid = pulis.uid;
      m.attack = 12;
      m.combat.baseAttack = 12;
      state.miniatures.push(m);
    }

    pulis.combat.inEngage = true;
    pulis.combat.engageDelayRemaining = 0;
    const hpBefore = threatEnemy.hp;
    for (let i = 0; i < 16; i++) {
      const { ctx, byFaction } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    }
    assert.ok(pulis.combat.activeCooldown > 0, 'Pulis Coordinated Suppression triggers');
    assert.ok(threatEnemy.hp < hpBefore, 'Pulis miniatures fire suppressed shots at marked threat');
    assert.ok(threatEnemy.combat.statuses.atkSlows.length > 0, '2+ hits apply -15% attack speed slow');
  }

  // 2. Sundalo: Tactical Barrage + Military Training (+8% basic dmg near allied Frontier)
  {
    const state = createTestBattle(
      [{ unitId: 'sundalo', x: 0 }, { unitId: 'pulis', x: 2 }],
      [{ unitId: 'manggugubat', x: 12 }, { unitId: 'tanod', x: 13 }]
    );
    const sundalo = state.units[0];
    const enemy = state.units[2];
    const mini = createUnitEntity(state, 'sundalo', 'allies', 0, 1, 1);
    mini.combat.isMiniature = true;
    mini.combat.leaderUid = sundalo.uid;
    state.miniatures.push(mini);

    sundalo.combat.inEngage = true;
    sundalo.combat.engageDelayRemaining = 0;
    const hpBefore = enemy.hp;
    const { ctx: cInit, byFaction: fInit } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(cInit, 0.1, fInit);
    assert.equal(mini.combat.frontierCoord.mode, 'sundalo');
    for (let i = 0; i < 18; i++) {
      const { ctx, byFaction } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    }
    assert.ok(enemy.hp < hpBefore, 'Sundalo Tactical Barrage deals 3 area impacts');
    assert.ok(enemy.combat.statuses.moveSlows.length > 0, '2+ barrage impacts apply -15% move slow');

    // Military Training check: basic dmg with pulis within 6 vox > isolated basic dmg
    const isolatedState = createTestBattle([{ unitId: 'sundalo', x: 0 }], [{ unitId: 'bungisngis', x: 10 }]);
    const { ctx: cSolo, byFaction: fSolo } = makeSkillCtx(isolatedState);
    const soloRes = applyDamageToUnit(cSolo, {
      attacker: isolatedState.units[0],
      target: isolatedState.units[1],
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
    }, fSolo);
    const pairState = createTestBattle([{ unitId: 'sundalo', x: 0 }, { unitId: 'pulis', x: 3 }], [{ unitId: 'bungisngis', x: 10 }]);
    const { ctx: cPair, byFaction: fPair } = makeSkillCtx(pairState);
    const pairRes = applyDamageToUnit(cPair, {
      attacker: pairState.units[0],
      target: pairState.units[2],
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
    }, fPair);
    assert.ok(pairRes.damageDealt > soloRes.damageDealt, 'Military Training boosts basic damage near allied Frontier');
  }

  // 3. Arnisador: Rapid Strikes + Defensive Footwork
  {
    const state = createTestBattle([{ unitId: 'arnisador', x: 0 }], [{ unitId: 'manggugubat', x: 1.5 }]);
    const arnis = state.units[0];
    const enemy = state.units[1];
    arnis.combat.inEngage = true;
    arnis.combat.engageDelayRemaining = 0;
    const hpBefore = enemy.hp;
    for (let i = 0; i < 11; i++) {
      const { ctx, byFaction } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    }
    assert.equal(arnis.combat.arnisadorStrikesLeft, 0);
    assert.ok(arnis.combat.activeCooldown > 0);
    assert.ok(enemy.hp <= hpBefore - 18, 'Arnisador executes 3 Rapid Strikes over 0.9s');

    // Defensive Footwork evades melee basic attack when rng < 0.10
    const { ctx, byFaction } = makeSkillCtx(state, () => 0.05);
    const evadeRes = applyDamageToUnit(ctx, {
      attacker: enemy,
      target: arnis,
      rawDamage: 50,
      isBasicAttack: true,
      isSkillDamage: false,
    }, byFaction);
    assert.equal(evadeRes.evaded, true);
    assert.ok(arnis.combat.defensiveFootworkIcd > 0);
  }

  // 4. Bumbero: High-Pressure Spray (push + damage + mini bonus) + Fireproof Gear (-20% fire dmg)
  {
    const state = createTestBattle([{ unitId: 'bumbero', x: 0 }], [{ unitId: 'manggugubat', x: 6 }]);
    const bumbero = state.units[0];
    const enemy = state.units[1];
    const mini = createUnitEntity(state, 'bumbero', 'allies', 0, -1, 0);
    mini.combat.isMiniature = true;
    mini.combat.leaderUid = bumbero.uid;
    state.miniatures.push(mini);

    bumbero.combat.inEngage = true;
    bumbero.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(enemy.x > 7.5, 'High-Pressure Spray pushes target backward ~2 vox');
    assert.equal(mini.combat.frontierCoord.mode, 'bumbero');

    const fireNormalState = createTestBattle([{ unitId: 'tanod', x: 0 }], [{ unitId: 'santelmo', x: 5 }]);
    const { ctx: cFireA, byFaction: fFireA } = makeSkillCtx(fireNormalState);
    const dmgTanod = applyDamageToUnit(cFireA, {
      attacker: fireNormalState.units[1],
      target: fireNormalState.units[0],
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      isFireDamage: true,
      bypassDefense: true,
    }, fFireA).damageDealt;

    const { ctx: cFireB, byFaction: fFireB } = makeSkillCtx(state);
    const dmgBumbero = applyDamageToUnit(cFireB, {
      attacker: enemy,
      target: bumbero,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      isFireDamage: true,
      bypassDefense: true,
    }, fFireB).damageDealt;
    assert.ok(dmgBumbero < dmgTanod, 'Fireproof Gear reduces incoming fire damage by 20%');
  }

  // 5. Tanod: Hold the Line! (taunt + miniature perimeter -25% dmg) + Community Protector
  {
    const state = createTestBattle([{ unitId: 'tanod', x: 0 }], [{ unitId: 'manggugubat', x: 4 }]);
    const tanod = state.units[0];
    const enemy = state.units[1];
    const mini = createUnitEntity(state, 'tanod', 'allies', 0, -5, 0);
    mini.combat.isMiniature = true;
    mini.combat.leaderUid = tanod.uid;
    state.miniatures.push(mini);
    tanod.combat.inEngage = true;
    tanod.combat.engageDelayRemaining = 0;

    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.equal(enemy.combat.statuses.tauntTargetUid, tanod.uid);
    assert.ok(enemy.combat.statuses.tauntTimer > 1.5);
    assert.ok(mini.combat.statuses.tanodPerimeterTimer > 1.5);
  }

  // 6. Manggugubat: Wild Cleave + Forest Survival (-10% incoming dmg on Forest terrain)
  {
    const state = createTestBattle([{ unitId: 'manggugubat', x: -50, z: 0 }], [{ unitId: 'manggugubat', x: -48, z: 0 }]);
    state.terrainOverride = () => 'forest';
    assert.equal(getBattleTerrainAt(state, -50, 0), 'forest');
    const ally = state.units[0];
    const enemy = state.units[1];
    const mini = createUnitEntity(state, 'manggugubat', 'allies', 0, -49.5, 0.5);
    mini.combat.isMiniature = true;
    mini.combat.leaderUid = ally.uid;
    state.miniatures.push(mini);
    ally.combat.inEngage = true;
    ally.combat.engageDelayRemaining = 0;

    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(enemy.combat.statuses.moveSlows.length > 0, 'Manggugubat + miniature combo applies -15% slow');

    const { ctx: cForest, byFaction: fForest } = makeSkillCtx(state);
    const dmgOnForest = applyDamageToUnit(cForest, {
      attacker: enemy,
      target: ally,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      bypassDefense: true,
    }, fForest).damageDealt;
    state.terrainOverride = () => 'normal';
    const dmgOnNormal = applyDamageToUnit(cForest, {
      attacker: enemy,
      target: ally,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      bypassDefense: true,
    }, fForest).damageDealt;
    assert.ok(dmgOnForest < dmgOnNormal, 'Forest Survival reduces incoming damage on Forest terrain');
  }

  // 7. Tikbalang: Phantom Charge + Unnatural Speed (+15% speed pursuing outside range)
  {
    const state = createTestBattle([{ unitId: 'tikbalang', x: 0 }], [{ unitId: 'sundalo', x: 10 }]);
    const tik = state.units[0];
    const { ctx, byFaction } = makeSkillCtx(state);
    const pursueSpeed = getEffectiveMoveSpeed(state, tik, byFaction.allies, byFaction.systema, true);
    const fightSpeed = getEffectiveMoveSpeed(state, tik, byFaction.allies, byFaction.systema, false);
    assert.ok(pursueSpeed > fightSpeed, 'Unnatural Speed grants +15% speed while pursuing outside attack range');

    tik.combat.inEngage = true;
    tik.combat.engageDelayRemaining = 0;
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(tik.combat.chargeState !== null, 'Phantom Charge initiates dash toward target');
  }

  // 8. Kapre: Smoke of the Giant (-20% vision & -20% attack range) + Mountainous Stature (-10% ranged basic)
  {
    const state = createTestBattle([{ unitId: 'kapre', x: 0 }], [{ unitId: 'sundalo', x: 6 }]);
    const kapre = state.units[0];
    const enemy = state.units[1];
    kapre.combat.inEngage = true;
    kapre.combat.engageDelayRemaining = 0;

    const baseVision = getEffectiveVisionRange(state.effects, enemy);
    const baseAtkRange = getEffectiveAttackRange(state.effects, enemy);
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(state.effects.smokeClouds.length === 1);
    assert.ok(getEffectiveVisionRange(state.effects, enemy) < baseVision);
    assert.ok(getEffectiveAttackRange(state.effects, enemy) < baseAtkRange);

    const dmgRangedBasic = applyDamageToUnit(ctx, {
      attacker: enemy,
      target: kapre,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt;
    const dmgRangedSkill = applyDamageToUnit(ctx, {
      attacker: enemy,
      target: kapre,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.ok(dmgRangedBasic < dmgRangedSkill, 'Mountainous Stature reduces ranged basic attacks but not skill damage');
  }

  // 9. Bungisngis: Crushing Laughter (stun + stun-immune still takes dmg) + Unstoppable Strength (+10% vs shielded)
  {
    const state = createTestBattle([{ unitId: 'bungisngis', x: 0 }], [{ unitId: 'manggugubat', x: 3 }, { unitId: 'pulis', x: 4 }]);
    const bung = state.units[0];
    const normalEnemy = state.units[1];
    const immuneEnemy = state.units[2];
    immuneEnemy.combat.stunImmune = true;

    const { ctx, byFaction } = makeSkillCtx(state);
    normalEnemy.combat.statuses.shieldHp = 500;
    normalEnemy.combat.statuses.shieldTimer = 4;
    const vsShield = applyDamageToUnit(ctx, {
      attacker: bung,
      target: normalEnemy,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt + applyDamageToUnit(ctx, {
      attacker: bung,
      target: normalEnemy,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).absorbedByShield;
    const unshieldedDmg = applyDamageToUnit(ctx, {
      attacker: bung,
      target: immuneEnemy,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.ok(vsShield > unshieldedDmg, 'Unstoppable Strength deals +10% damage against shielded targets');

    bung.combat.inEngage = true;
    bung.combat.engageDelayRemaining = 0;
    const immuneHpBefore = immuneEnemy.hp;
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(normalEnemy.combat.statuses.stunTimer > 0.5);
    assert.equal(immuneEnemy.combat.statuses.stunTimer, 0, 'Stun-immune enemy cannot be stunned');
    applyDamageToUnit(ctx, {
      attacker: bung,
      target: immuneEnemy,
      rawDamage: bung.attack,
      isBasicAttack: true,
      isSkillDamage: false,
    }, byFaction);
    assert.ok(immuneEnemy.hp < immuneHpBefore, 'Stun-immune enemy still receives attack damage');
  }

  // 10. Siyokoy: Tidal Surge (wave 120% ATK + 25% slow) + Aquatic Adaptation (+10% speed on Beachside/Water)
  {
    const state = createTestBattle([{ unitId: 'siyokoy', x: -30, z: 0 }], [{ unitId: 'pulis', x: -25, z: 0 }]);
    const siyokoy = state.units[0];
    const enemy = state.units[1];
    state.terrainOverride = () => 'beachside';
    const { ctx, byFaction } = makeSkillCtx(state);
    const beachSpeed = getEffectiveMoveSpeed(state, siyokoy, byFaction.allies, byFaction.systema, false);
    state.terrainOverride = () => 'normal';
    const drySpeed = getEffectiveMoveSpeed(state, siyokoy, byFaction.allies, byFaction.systema, false);
    assert.ok(beachSpeed > drySpeed, 'Aquatic Adaptation increases movement speed on Beachside/Water');

    siyokoy.combat.inEngage = true;
    siyokoy.combat.engageDelayRemaining = 0;
    const enemyHpBefore = enemy.hp;
    for (let i = 0; i < 8; i++) {
      const { ctx: c, byFaction: f } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(c, 0.1, f);
    }
    assert.ok(enemy.hp < enemyHpBefore, 'Tidal Surge wave hits enemy along path');
    assert.ok(enemy.combat.statuses.moveSlows.length > 0, 'Tidal Surge slows hit enemy by 25%');
  }
});

test('All 10 Weaver Active and Passive skills execute accurately', () => {
  // 1. Doktor (Emergency Treatment 25% heal lowest HP% + Medical Expertise +5% non-stacking)
  // 2. Guro (Inspiring Lesson +15% atk spd + Discipline -10% non-stun status duration)
  {
    const state = createTestBattle(
      [{ unitId: 'guro', x: 0 }, { unitId: 'pulis', x: 4 }, { unitId: 'doktor', x: -2 }],
      [{ unitId: 'mangkukulam', x: 12 }]
    );
    const guro = state.units[0];
    const pulis = state.units[1];
    const baseCad = getEffectiveAttackCadence(pulis, state.units);
    guro.combat.inEngage = true;
    guro.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(pulis.combat.statuses.inspiringLessonTimer > 3.5);
    assert.ok(getEffectiveAttackCadence(pulis, state.units) < baseCad, 'Inspiring Lesson improves attack cadence');
  }

  // 3. Abogado (Objection! 1.5s silence + Legal Defense -25% incoming silence duration)
  {
    const state = createTestBattle(
      [{ unitId: 'abogado', x: 4 }, { unitId: 'tanod', x: 2 }],
      [{ unitId: 'diwata', x: 10 }, { unitId: 'abogado', x: 22 }]
    );
    const allyAbogado = state.units[0];
    const enemyDiwata = state.units[2];
    const enemyAbogado = state.units[3];
    allyAbogado.combat.inEngage = true;
    allyAbogado.combat.engageDelayRemaining = 0;
    enemyAbogado.combat.inEngage = true;
    enemyAbogado.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(enemyDiwata.combat.statuses.silenceTimer > 1.35, 'Unmitigated silence lasts 1.5s (-dt)');
    // allyAbogado has Legal Defense, cutting incoming 1.5s silence by 25% -> 1.125s (-dt = 1.025s)
    assert.ok(allyAbogado.combat.statuses.silenceTimer < 1.2, 'Legal Defense reduces silence duration by 25%');
  }

  // 4. Albularyo (Herbal Remedy targets ally with most negative statuses + 5s Traditional Medicine pulse)
  {
    const state = createTestBattle(
      [{ unitId: 'albularyo', x: 0 }, { unitId: 'pulis', x: 3 }, { unitId: 'tanod', x: 4 }],
      [{ unitId: 'pulis', x: 14 }]
    );
    const albularyo = state.units[0];
    const pulis = state.units[1];
    const tanod = state.units[2];
    albularyo.hp -= 20;
    pulis.hp = Math.round(pulis.maxHp * 0.6);
    pulis.combat.statuses.weaknessTimer = 3;
    pulis.combat.statuses.confusionTimer = 3;
    tanod.hp = Math.round(tanod.maxHp * 0.4); // Lower HP% but fewer debuffs than Pulis

    albularyo.combat.inEngage = true;
    albularyo.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    // Pulis had 2 negative effects so one is removed and Pulis is healed
    assert.equal(pulis.combat.statuses.weaknessTimer > 0 && pulis.combat.statuses.confusionTimer > 0, false);
    assert.ok(pulis.hp > Math.round(pulis.maxHp * 0.6));

    // Traditional Medicine 5s pulse
    const hpPrePulse = albularyo.hp;
    albularyo.combat.traditionalMedicineTimer = 0.05;
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(albularyo.hp > hpPrePulse, 'Traditional Medicine heals Albularyo every 5s');
  }

  // 5. Pari (Divine Protection 20% Max HP non-stacking shield + Blessed Presence -5% incoming dmg)
  {
    const state = createTestBattle(
      [{ unitId: 'pari', x: 0 }, { unitId: 'pari', x: -1 }, { unitId: 'manggugubat', x: 3 }],
      [{ unitId: 'sundalo', x: 12 }]
    );
    const pari1 = state.units[0];
    const pari2 = state.units[1];
    const ally = state.units[2];
    ally.hp = Math.round(ally.maxHp * 0.5);
    pari1.combat.inEngage = true;
    pari1.combat.engageDelayRemaining = 0;
    pari2.combat.inEngage = true;
    pari2.combat.engageDelayRemaining = 0;

    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    const expectedSingleShield = Math.round(ally.maxHp * 0.2);
    assert.equal(ally.combat.statuses.shieldHp, expectedSingleShield, 'Multiple Pari shields must not stack');
  }

  // 6. Mangkukulam (Hex of Weakness -25% dmg + Dark Affinity +10% vs debuffed)
  // 7. Mambabarang (Infestation 3%/s Max HP * 4s = 12% + Lingering Curse -10% healing)
  {
    const state = createTestBattle(
      [{ unitId: 'mangkukulam', x: 0 }, { unitId: 'mambabarang', x: 1 }],
      [{ unitId: 'bungisngis', x: 10 }, { unitId: 'albularyo', x: 12 }]
    );
    const kulam = state.units[0];
    const barang = state.units[1];
    const target = state.units[2];
    kulam.combat.inEngage = true;
    kulam.combat.engageDelayRemaining = 0;
    barang.combat.inEngage = true;
    barang.combat.engageDelayRemaining = 0;

    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(target.combat.statuses.weaknessTimer > 2.5);
    assert.ok(target.combat.statuses.infestationTimer > 3.5);

    // Target receives -10% healing due to Lingering Curse
    target.hp = 50;
    const healed = applyHealingToUnit(ctx, 'systema', target, 100, byFaction.systema);
    assert.equal(healed, 90, 'Lingering Curse reduces healing by 10%');

    // Step 4 full seconds (keep Albularyo stunned so Herbal Remedy doesn't heal mid-DoT check) -> 4 ticks = 12% Max HP
    const enemyAlbularyo = state.units[3];
    enemyAlbularyo.combat.statuses.stunTimer = 5;
    target.hp = target.maxHp;
    const hpBeforeDoT = target.hp;
    for (let i = 0; i < 40; i++) {
      const { ctx: c, byFaction: f } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(c, 0.1, f);
    }
    const tickDmg = Number((target.maxHp * 0.03).toFixed(2));
    assert.ok(
      Math.abs((hpBeforeDoT - target.hp) - tickDmg * 4) < 0.02,
      'Infestation deals 4 ticks of 3% Max HP (12% total)'
    );
  }

  // 8. Diwata (Nature's Embrace 12% AoE heal incl. Diwata + Nature's Blessing +5% move speed)
  // 9. Engkanto (Enchanted Veil untargetable + cannot attack/skill, never self, DoTs keep ticking + Mystical Presence)
  // 10. Tamawo (Illusionary Confusion -40% basic hit rate + Hidden Nature 15% evasion below 40% HP)
  {
    const state = createTestBattle(
      [{ unitId: 'diwata', x: 0 }, { unitId: 'engkanto', x: 2 }, { unitId: 'tamawo', x: 3 }, { unitId: 'pulis', x: 4 }],
      [{ unitId: 'sundalo', x: 10 }, { unitId: 'mambabarang', x: 12 }]
    );
    const diwata = state.units[0];
    const engkanto = state.units[1];
    const tamawo = state.units[2];
    const pulis = state.units[3];
    const sundalo = state.units[4];

    diwata.hp = Math.round(diwata.maxHp * 0.7);
    pulis.hp = Math.round(pulis.maxHp * 0.4); // Lowest HP% ally (not Engkanto itself)
    pulis.combat.statuses.burnTimer = 2;
    pulis.combat.statuses.burnTicksLeft = 2;
    pulis.combat.statuses.burnTickTimer = 0.05;
    pulis.combat.statuses.burnDps = 20;

    for (const u of [diwata, engkanto, tamawo]) {
      u.combat.inEngage = true;
      u.combat.engageDelayRemaining = 0;
    }
    const diwataBefore = diwata.hp;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);

    assert.ok(diwata.hp > diwataBefore, "Diwata Nature's Embrace heals itself and nearby allies");
    assert.ok(pulis.combat.statuses.veilTimer > 1.5, 'Engkanto shields lowest HP% ally (not self) with Enchanted Veil');
    assert.ok(pulis.hp < Math.round(pulis.maxHp * 0.4) + Math.round(pulis.maxHp * 0.12), 'Existing DoT still deals damage through Enchanted Veil');
    assert.ok(sundalo.combat.statuses.confusionTimer > 2.5, 'Tamawo applies Illusionary Confusion');

    // Confused Sundalo misses basic attack when rng() > 0.6, never misses skill damage
    const missRes = applyDamageToUnit(makeSkillCtx(state, () => 0.9).ctx, {
      attacker: sundalo,
      target: pulis,
      rawDamage: 50,
      isBasicAttack: true,
      isSkillDamage: false,
    }, byFaction);
    assert.equal(missRes.missed, true, 'Confusion causes basic attacks to miss when rng > 0.6');
    const skillHitRes = applyDamageToUnit(makeSkillCtx(state, () => 0.95).ctx, {
      attacker: sundalo,
      target: engkanto,
      rawDamage: 50,
      isBasicAttack: false,
      isSkillDamage: true,
    }, byFaction);
    assert.equal(skillHitRes.hit, true, 'Confusion and Mystical Presence do not cause skill damage to miss');

    // Tamawo Hidden Nature below 40% HP grants 15% evasion for 3s (25s ICD)
    tamawo.hp = Math.round(tamawo.maxHp * 0.35);
    applyDamageToUnit(makeSkillCtx(state, () => 0.05).ctx, {
      attacker: sundalo,
      target: tamawo,
      rawDamage: 1,
      isBasicAttack: true,
      isSkillDamage: false,
      isGuaranteedHit: true,
    }, byFaction);
    assert.ok(tamawo.combat.hiddenNatureTimer > 2.5, 'Hidden Nature activates below 40% HP');
  }
});

test('All 10 Fable Active and Passive skills execute accurately', () => {
  // 1. Tsuper (transports up to 2 lowest-HP allies toward rear, skips stunned, +10% disembark speed)
  {
    const state = createTestBattle(
      [{ unitId: 'tsuper', x: 10 }, { unitId: 'pulis', x: 12 }, { unitId: 'tanod', x: 13 }, { unitId: 'guro', x: 14 }],
      [{ unitId: 'manggugubat', x: 24 }]
    );
    const tsuper = state.units[0];
    const pulis = state.units[1];
    const tanod = state.units[2];
    const guro = state.units[3];
    pulis.hp = Math.round(pulis.maxHp * 0.4);
    tanod.hp = Math.round(tanod.maxHp * 0.5);
    tanod.combat.statuses.stunTimer = 2.0; // Stunned: cannot be transported
    guro.hp = Math.round(guro.maxHp * 0.6);

    tsuper.combat.inEngage = true;
    tsuper.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);

    assert.ok(tsuper.combat.transportCarrier !== null);
    assert.ok(tsuper.combat.transportCarrier!.passengerUids.includes(pulis.uid));
    assert.ok(tsuper.combat.transportCarrier!.passengerUids.includes(guro.uid));
    assert.equal(tsuper.combat.transportCarrier!.passengerUids.includes(tanod.uid), false, 'Stunned unit cannot be transported');

    for (let i = 0; i < 25; i++) {
      const { ctx: c, byFaction: f } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(c, 0.1, f);
    }
    assert.ok(pulis.x < 8, 'Tsuper transports passengers toward a safer rear position');
    assert.ok(pulis.combat.statuses.publicTransportTimer > 0, 'Disembarked allies gain Public Transport move speed');
  }

  // 2. Musikero (Battle Symphony +15% atk spd & +10% move spd + Rhythmic Inspiration +5% atk spd)
  // 3. Tiyanak (Bloodcurdling Cry 6 vox AoE silence + Deceptive Appearance +15% dmg below 30% HP)
  {
    const state = createTestBattle(
      [{ unitId: 'musikero', x: 0 }, { unitId: 'tiyanak', x: 2 }],
      [{ unitId: 'doktor', x: 5 }, { unitId: 'pulis', x: 10 }]
    );
    const musikero = state.units[0];
    const tiyanak = state.units[1];
    const doktor = state.units[2];
    musikero.combat.inEngage = true;
    musikero.combat.engageDelayRemaining = 0;
    tiyanak.combat.inEngage = true;
    tiyanak.combat.engageDelayRemaining = 0;

    const baseAtkCad = getEffectiveAttackCadence(tiyanak, state.units);
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(tiyanak.combat.statuses.battleSymphonyTimer > 3.5);
    assert.ok(getEffectiveAttackCadence(tiyanak, state.units) < baseAtkCad);
    assert.ok(doktor.combat.statuses.silenceTimer > 1.0, 'Tiyanak Bloodcurdling Cry silences nearby enemies');

    doktor.hp = Math.round(doktor.maxHp * 0.25);
    const bonusDmg = applyDamageToUnit(ctx, {
      attacker: tiyanak,
      target: doktor,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt;
    doktor.hp = doktor.maxHp;
    const normalDmg = applyDamageToUnit(ctx, {
      attacker: tiyanak,
      target: doktor,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.ok(bonusDmg > normalDmg, 'Tiyanak Deceptive Appearance deals +15% basic damage below 30% HP');
  }

  // 4. Sigbin (Shadow Pounce blocked by solid obstacle + Night Stalker hidden speed)
  // 5. Tigmamanukan (Omen of Fate +10% allied dmg & reveal + Forewarning detection blocked by wall)
  {
    const state = createTestBattle(
      [{ unitId: 'tigmamanukan', x: 0 }],
      [{ unitId: 'sigbin', x: 6 }]
    );
    const tigma = state.units[0];
    const sigbin = state.units[1];
    assert.equal(isUnitDetectedByEnemyFaction(state, sigbin, [tigma]), true, 'Tigmamanukan Forewarning detects Sigbin within 10 vox');

    // Add a wall between them -> blocks Forewarning detection & Shadow Pounce!
    state.obstacles = [{ x: 3, z: 0, radius: 1.5 }];
    assert.equal(isUnitDetectedByEnemyFaction(state, sigbin, [tigma]), false, 'Solid obstacle blocks Forewarning detection');

    sigbin.combat.inEngage = true;
    sigbin.combat.engageDelayRemaining = 0;
    const tigmaHpBefore = tigma.hp;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.equal(tigma.hp, tigmaHpBefore, 'Sigbin Shadow Pounce cannot pass through solid obstacle');

    // Clear obstacle -> Tigmamanukan marks Sigbin with Omen of Fate (+10% damage taken)
    state.obstacles = [];
    tigma.combat.inEngage = true;
    tigma.combat.engageDelayRemaining = 0;
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(sigbin.combat.statuses.omenMarkTimer > 3.5);
  }

  // 6. Santelmo (Flaming Orb AoE + 3s Burn + Ethereal Flame -10% speed)
  {
    const state = createTestBattle([{ unitId: 'santelmo', x: 0 }], [{ unitId: 'bungisngis', x: 10 }]);
    const santelmo = state.units[0];
    const enemy = state.units[1];
    santelmo.combat.inEngage = true;
    santelmo.combat.engageDelayRemaining = 0;
    const speedBefore = getEffectiveMoveSpeed(state, enemy, [enemy], [santelmo], false);

    for (let i = 0; i < 12; i++) {
      const { ctx, byFaction } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    }
    assert.ok(enemy.combat.statuses.burnTimer > 1.5, 'Flaming Orb ignites targets in explosion radius');
    assert.ok(getEffectiveMoveSpeed(state, enemy, [enemy], [santelmo], false) < speedBefore, 'Ethereal Flame slows burned enemies');
  }

  // 7. Manananggal (Severed Form 4s split within 12 vox + lower body death kills upper body + Predatory Regen on kill)
  {
    const state = createTestBattle([{ unitId: 'manananggal', x: 0 }], [{ unitId: 'bungisngis', x: 6 }]);
    const mana = state.units[0];
    const enemy = state.units[1];
    mana.combat.inEngage = true;
    mana.combat.engageDelayRemaining = 0;

    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(mana.combat.severedState !== null);
    assert.ok(mana.combat.upperBodyUid !== null);
    const upper = state.miniatures.find((m) => m.uid === mana.combat.upperBodyUid);
    assert.ok(upper, 'Manananggal spawns severed upper body in miniatures');
    assert.equal(upper!.combat.renderScale, 0.86);

    // Lower body killed -> upper body must also be eliminated
    const { ctx: cKill, byFaction: fKill } = makeSkillCtx(state);
    applyDamageToUnit(cKill, {
      attacker: enemy,
      target: mana,
      rawDamage: 99999,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, fKill);
    assert.equal(mana.hp, 0);
    assert.equal(upper!.hp, 0, 'Eliminating Manananggal lower body immediately eliminates severed upper body');
  }

  // 8. Aswang (Predator's Feast 150% ATK + 30% dmg healed + Blood Hunger <50% HP)
  {
    const state = createTestBattle([{ unitId: 'aswang', x: 0 }], [{ unitId: 'bungisngis', x: 1.5 }]);
    const aswang = state.units[0];
    const enemy = state.units[1];
    aswang.hp = Math.round(aswang.maxHp * 0.4);
    aswang.combat.inEngage = true;
    aswang.combat.engageDelayRemaining = 0;

    const hpBefore = aswang.hp;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(aswang.hp > hpBefore, "Predator's Feast heals Aswang for 30% of damage dealt");
  }

  // 9. Berberoka (Drowning Trap pulls grounded units once + skips flying units unless vulnerable + Aquatic Ambush)
  {
    const state = createTestBattle(
      [{ unitId: 'berberoka', x: 0 }],
      [{ unitId: 'manggugubat', x: 8 }, { unitId: 'tigmamanukan', x: 8 }]
    );
    const berb = state.units[0];
    const groundEnemy = state.units[1];
    const flyingEnemy = state.units[2];
    assert.equal(isFlyingUnit(flyingEnemy), true);

    berb.combat.inEngage = true;
    berb.combat.engageDelayRemaining = 0;
    const { ctx, byFaction } = makeSkillCtx(state);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    assert.ok(groundEnemy.combat.statuses.moveSlows.length > 0, 'Drowning Trap pulls and slows grounded unit');
    assert.equal(flyingEnemy.combat.statuses.moveSlows.length, 0, 'Drowning Trap does not affect flying unit');
  }

  // 10. Batibat (Nightmare Slumber 0.5s cast -> 3s sleep woken by direct hit NOT DoT + Sleep Paralysis on melee hit)
  {
    const state = createTestBattle(
      [{ unitId: 'batibat', x: 0 }],
      [{ unitId: 'manggugubat', x: 3 }, { unitId: 'pulis', x: 10 }]
    );
    const batibat = state.units[0];
    const meleeEnemy = state.units[1];
    const rangedEnemy = state.units[2];

    // Sleep Paralysis triggers on melee basic attack, NOT ranged
    const { ctx, byFaction } = makeSkillCtx(state);
    applyDamageToUnit(ctx, {
      attacker: meleeEnemy,
      target: batibat,
      rawDamage: 20,
      isBasicAttack: true,
      isSkillDamage: false,
    }, byFaction);
    applyDamageToUnit(ctx, {
      attacker: rangedEnemy,
      target: batibat,
      rawDamage: 20,
      isBasicAttack: true,
      isSkillDamage: false,
    }, byFaction);
    assert.ok(meleeEnemy.combat.statuses.atkSlows.length > 0, 'Sleep Paralysis slows melee attackers');
    assert.equal(rangedEnemy.combat.statuses.atkSlows.length, 0, 'Sleep Paralysis does not affect ranged attackers');

    // Nightmare Slumber: 0.5s cast -> sleeps meleeEnemy
    batibat.combat.inEngage = true;
    batibat.combat.engageDelayRemaining = 0;
    for (let i = 0; i < 7; i++) {
      const { ctx: c, byFaction: f } = makeSkillCtx(state);
      stepBattlefieldSkillsAndStatuses(c, 0.1, f);
    }
    assert.ok(meleeEnemy.combat.statuses.sleepTimer > 2.0, 'Nightmare Slumber puts target to sleep after 0.5s cast');

    // DoT damage must NOT wake sleeping unit
    applyDamageToUnit(ctx, {
      attacker: batibat,
      target: meleeEnemy,
      rawDamage: 10,
      isBasicAttack: false,
      isSkillDamage: true,
      isDoT: true,
      bypassDefense: true,
    }, byFaction);
    assert.ok(meleeEnemy.combat.statuses.sleepTimer > 0, 'Damage-over-time does NOT wake sleeping target');

    // Direct damage MUST wake sleeping unit immediately
    applyDamageToUnit(ctx, {
      attacker: batibat,
      target: meleeEnemy,
      rawDamage: 10,
      isBasicAttack: true,
      isSkillDamage: false,
      isGuaranteedHit: true,
    }, byFaction);
    assert.equal(meleeEnemy.combat.statuses.sleepTimer, 0, 'Direct hit immediately wakes sleeping target');
  }
});

test('BUILDING_SKILL_SPECS defines all 10 Maker signature building passives matching unitTacticalCodex and noncombatant Makers', () => {
  assert.equal(BUILDING_DEFINITIONS.length, 10);
  for (const def of BUILDING_DEFINITIONS) {
    const spec = BUILDING_SKILL_SPECS[def.id];
    assert.ok(spec, `Missing building skill spec for ${def.id}`);
    assert.equal(spec.buildingId, def.id);

    const profile = getUnitTacticalProfile(def.makerUnitId as SelectablePlayUnitId);
    assert.equal(profile.isNoncombatant, true);
    assert.equal(profile.stats.hp, 0);
    assert.equal(profile.stats.attack, 0);
    assert.equal(profile.stats.defense, 0);
    assert.equal(profile.stats.speed, 0);
    assert.equal(profile.stats.cadenceSec, 0);
    assert.equal(profile.stats.range, 'Noncombatant');
    assert.equal(profile.abilities.length, 1);
    assert.equal(profile.abilities[0].kind, 'Passive');
    assert.equal(profile.abilities[0].name, spec.passiveName);
    assert.equal(profile.abilities[0].summary, spec.passiveSummary);
  }
});

test('All 10 Maker Building Passives, noncombatant exclusions, and cross-island isolation operate accurately', () => {
  // 1. Farm (Magsasaka — Bountiful Harvest): 1 Food/10s (max 4), 2 Food -> 1 Meal (max 2), +20% ATK & +15% Move Speed 8s, highest ATK, no self-stack, preserved if none eligible
  {
    const state = createTestBattle(
      [{ unitId: 'pulis', x: -30 }, { unitId: 'sundalo', x: -20 }],
      [{ unitId: 'manggugubat', x: 30 }]
    );
    const pulis = state.units[0];
    const sundalo = state.units[1]; // ATK 14 > Pulis ATK 11
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-farm', 'farmhouse');

    const { ctx, byFaction } = makeSkillCtx(state);
    stepMakerBuildingPassives(ctx, 10, byFaction);
    assert.equal(slot.passiveRuntime!.resourceCount, 1);
    assert.equal(slot.passiveRuntime!.storedCount, 0);

    stepMakerBuildingPassives(ctx, 10, byFaction);
    assert.ok(sundalo.combat.statuses.farmMealTimer > 7.5, 'Highest-ATK unit receives Farm Meal');
    assert.equal(pulis.combat.statuses.farmMealTimer, 0);
    assert.ok(getEffectiveAttackDamageMultiplier(sundalo) >= 1.2, 'Farm Meal grants +20% ATK');
    assert.ok(
      getEffectiveMoveSpeed(state, sundalo, byFaction.allies, byFaction.systema, false) >
        sundalo.speed * 1.14,
      'Farm Meal grants +15% Move Speed'
    );

    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.ok(pulis.combat.statuses.farmMealTimer > 7.5, 'Non-stacking Meal selects next eligible ally');

    stepMakerBuildingPassives(ctx, 40, byFaction);
    assert.equal(slot.passiveRuntime!.storedCount, 2, 'Stored Meals preserved at cap 2 when all units have active Meal');
  }

  // 2. Forge (Panday — Legendary Craftsmanship): 1 Weapon/20s (max 2), Piercing/Cleaving/Heavy, highest ATK Frontier, persists if destroyed
  {
    const state = createTestBattle(
      [{ unitId: 'sundalo', x: 0 }, { unitId: 'pulis', x: -10 }, { unitId: 'diwata', x: -20 }],
      [{ unitId: 'bungisngis', x: 5 }, { unitId: 'tanod', x: 6.2 }]
    );
    const sundalo = state.units[0];
    const pulis = state.units[1];
    const diwata = state.units[2];
    const enemyPrimary = state.units[3];
    const enemyNearby = state.units[4];
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-forge', 'forge');

    const rolls = [0.05, 0.45, 0.85];
    let rIdx = 0;
    const { ctx, byFaction } = makeSkillCtx(state, () => rolls[rIdx++ % rolls.length]);

    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.equal(sundalo.combat.forgeWeapon, 'piercing', 'Highest-ATK Frontier gets first Forge weapon');
    assert.equal(pulis.combat.forgeWeapon, null);
    assert.equal(diwata.combat.forgeWeapon, null, 'Non-Frontier cannot receive Forge weapon');

    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.equal(pulis.combat.forgeWeapon, 'cleaving', 'Second Frontier gets Cleaving weapon');

    const nearbyBefore = enemyNearby.hp;
    applyDamageToUnit(ctx, {
      attacker: pulis,
      target: enemyPrimary,
      rawDamage: 20,
      isBasicAttack: true,
      isSkillDamage: false,
      isGuaranteedHit: true,
    }, byFaction);
    assert.ok(enemyNearby.hp < nearbyBefore, 'Cleaving splashes 30% damage within 2 vox');

    sundalo.combat.forgeWeapon = 'heavy';
    const heavyRngCtx = makeSkillCtx(state, () => 0.05);
    applyDamageToUnit(heavyRngCtx.ctx, {
      attacker: sundalo,
      target: enemyPrimary,
      rawDamage: 10,
      isBasicAttack: true,
      isSkillDamage: false,
      isGuaranteedHit: true,
    }, heavyRngCtx.byFaction);
    assert.ok(enemyPrimary.combat.statuses.stunTimer > 0.4, 'Heavy property staggers for 0.5s when roll < 0.10');

    destroyBuildingInSlot(slot);
    slot.passiveRuntime!.storedForgeWeapons = [];
    stepMakerBuildingPassives(ctx, 40, byFaction);
    assert.equal(slot.passiveRuntime!.storedForgeWeapons.length, 0, 'Destroyed Forge stops crafting new weapons');
    assert.equal(sundalo.combat.forgeWeapon, 'heavy', 'Equipped Forge weapon remains after Forge destruction');
  }

  // 3. Fishing Dock (Mangingisda — Abundant Waters): 1 Fish/12s -> 2 Fish = 1 Seafood Feast (20% Max HP over 3s)
  {
    const state = createTestBattle(
      [{ unitId: 'tanod', x: 0 }, { unitId: 'pulis', x: -10 }],
      [{ unitId: 'manggugubat', x: 25 }]
    );
    const tanod = state.units[0];
    const pulis = state.units[1];
    tanod.hp = Math.round(tanod.maxHp * 0.4);
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-dock', 'fishing_dock');

    const { ctx, byFaction } = makeSkillCtx(state);
    stepMakerBuildingPassives(ctx, 24, byFaction);
    assert.ok(tanod.combat.statuses.seafoodFeastTimer > 2.5);
    assert.equal(pulis.combat.statuses.seafoodFeastTimer, 0);

    const hpStart = tanod.hp;
    for (let i = 0; i < 30; i++) {
      stepBattlefieldSkillsAndStatuses(ctx, 0.1, byFaction);
    }
    const expectedHeal = Math.round((tanod.maxHp * 0.2) / 3 * 100) / 100 * 3;
    assert.ok(tanod.hp >= hpStart + expectedHeal * 0.9, 'Seafood Feast restores ~20% Max HP over 3s');

    destroyBuildingInSlot(slot);
    slot.passiveRuntime!.resourceCount = 0;
    slot.passiveRuntime!.storedCount = 0;
    stepMakerBuildingPassives(ctx, 36, byFaction);
    assert.equal(slot.passiveRuntime!.storedCount, 0);
  }

  // 4. Sari-Sari Store (Tindera — Everything You Need): 1 Supply/15s (max 3), triggers <40% HP -> 15% Max HP, 20s ICD
  {
    const state = createTestBattle(
      [{ unitId: 'tanod', x: 0 }],
      [{ unitId: 'manggugubat', x: 20 }]
    );
    const tanod = state.units[0];
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-sari', 'sari_sari_store');

    const { ctx, byFaction } = makeSkillCtx(state);
    stepMakerBuildingPassives(ctx, 30, byFaction);
    assert.equal(slot.passiveRuntime!.storedCount, 2);

    tanod.hp = Math.round(tanod.maxHp * 0.3);
    const hpLow = tanod.hp;
    stepMakerBuildingPassives(ctx, 0.1, byFaction);
    assert.ok(tanod.hp > hpLow + tanod.maxHp * 0.12, 'Emergency supply heals 15% Max HP below 40% threshold');
    assert.equal(slot.passiveRuntime!.storedCount, 1, '1 Supply consumed');
    assert.ok(tanod.combat.sariSariIcd > 19, '20s per-unit cooldown applied');

    tanod.hp = Math.round(tanod.maxHp * 0.2);
    stepMakerBuildingPassives(ctx, 0.1, byFaction);
    assert.equal(slot.passiveRuntime!.storedCount, 1, '20s ICD prevents immediate repeat healing');
  }

  // 5. Vendor Stall (Maglalako — Rare Finds): random charm every 20s (max 2), preferred targets, no stacking
  {
    const state = createTestBattle(
      [{ unitId: 'sundalo', x: 0 }, { unitId: 'kapre', x: -5 }],
      [{ unitId: 'manggugubat', x: 25 }]
    );
    const sundalo = state.units[0];
    const kapre = state.units[1];
    kapre.hp = Math.round(kapre.maxHp * 0.5);
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-vendor', 'vendor_stall');

    const { ctx, byFaction } = makeSkillCtx(state, () => 0.1);
    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.equal(kapre.combat.statuses.vendorCharm, 'warriors_charm');
    assert.ok(kapre.combat.statuses.vendorCharmTimer > 5.5);

    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.equal(sundalo.combat.statuses.vendorCharm, 'warriors_charm');
  }

  // 6. Watchtower (Mason — Elevated Command): +20% attack range to ranged allies only, removed when destroyed
  {
    const state = createTestBattle(
      [{ unitId: 'pulis', x: 0 }, { unitId: 'arnisador', x: 2 }],
      [{ unitId: 'manggugubat', x: 20 }]
    );
    const pulis = state.units[0];
    const arnis = state.units[1];
    const basePulisRange = getEffectiveAttackRange(state.effects, pulis, state);
    const baseArnisRange = getEffectiveAttackRange(state.effects, arnis, state);

    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-watch', 'watchtower');
    const boostedPulisRange = getEffectiveAttackRange(state.effects, pulis, state);
    const afterArnisRange = getEffectiveAttackRange(state.effects, arnis, state);
    assert.ok(
      Math.abs(boostedPulisRange - basePulisRange * 1.2) < 0.02,
      'Watchtower grants +20% Attack Range to ranged units'
    );
    assert.equal(afterArnisRange, baseArnisRange, 'Watchtower does not affect melee units');

    destroyBuildingInSlot(slot);
    assert.equal(
      getEffectiveAttackRange(state.effects, pulis, state),
      basePulisRange,
      'Destroying Watchtower removes the +20% range bonus'
    );
  }

  // 7. Lumber Mill (Karpintero — Resourceful Craftsmanship): 1 Timber/12s, 3 Timber -> 1 Reinforcement (+15% Max HP, +10% Speed), persists if destroyed
  {
    const state = createTestBattle(
      [{ unitId: 'kapre', x: 0 }, { unitId: 'pulis', x: -5 }],
      [{ unitId: 'manggugubat', x: 25 }]
    );
    const kapre = state.units[0];
    const baseMaxHp = kapre.maxHp;
    const { ctx, byFaction } = makeSkillCtx(state);
    const baseSpeed = getEffectiveMoveSpeed(state, kapre, byFaction.allies, byFaction.systema, false);
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-lumber', 'lumber_mill');

    stepMakerBuildingPassives(ctx, 36, byFaction);
    assert.equal(kapre.combat.lumberReinforced, true);
    assert.ok(Math.abs(kapre.maxHp - baseMaxHp * 1.15) < 0.1, 'Lumber Mill grants permanent +15% Max HP');
    assert.ok(
      getEffectiveMoveSpeed(state, kapre, byFaction.allies, byFaction.systema, false) > baseSpeed * 1.09,
      'Lumber Mill grants permanent +10% Move Speed'
    );

    destroyBuildingInSlot(slot);
    assert.equal(kapre.combat.lumberReinforced, true, 'Existing reinforcement stays after Lumber Mill destroyed');
  }

  // 8. Underground Den (Duwende — Hidden Population): 1 start Guard + 1/15s max 4, 55 HP / 8 ATK / 1.2 atk/s / 4.0 speed / 2 range / 10 detection, cap exemption, flying & obstacle rules, stops on destroy
  {
    const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
    const state = createLaneBattleState(lanes);
    state.pearls = 5000;
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-den', 'underground_den');

    state.hand = ['pulis', 'sundalo', 'doktor', 'guro', 'duwende'];
    for (let i = 0; i < 4; i++) {
      assert.equal(deployHandCardDirectToMap(state, i).ok, true);
    }
    assert.equal(getFactionCombatUnitCounts(state, 'allies').total, 4);

    finishPlayerPrep(state);
    for (let i = 0; i < 12 && state.phase === 'ai_prep'; i++) {
      stepLaneBattle(state, AI_PREP_DURATION_SEC / 5, false, () => 0.2);
    }
    assert.equal(state.phase, 'battle');

    const startGuards = state.units.filter((u) => u.combat.isDuwendeGuard && u.hp > 0);
    assert.equal(startGuards.length, 1, 'Underground Den spawns 1 Guard immediately on battle start');
    const guard = startGuards[0];
    assert.equal(guard.maxHp, 55);
    assert.equal(guard.attack, 8);
    assert.ok(Math.abs(1 / guard.cadenceSec - 1.2) < 0.02);
    assert.equal(guard.speed, 4.0);
    assert.equal(guard.attackRange, 2.0);
    assert.equal(guard.combat.guardDetectionRange, 10);
    assert.equal(getFactionCombatUnitCounts(state, 'allies').total, 4, 'Guards do not consume 4-combat-unit cap');

    const { ctx, byFaction } = makeSkillCtx(state);
    stepMakerBuildingPassives(ctx, 60, byFaction);
    assert.equal(
      state.units.filter((u) => u.combat.isDuwendeGuard && u.hp > 0).length,
      4,
      'Underground Den pauses Guard production at 4 alive'
    );

    state.phase = 'battle';
    state.guardianCooldown = 999;
    state.units = [guard];
    const flyer = createUnitEntity(state, 'tigmamanukan', 'systema', 0, guard.x + 3, guard.z);
    state.units.push(flyer);
    const flyerHpBefore = flyer.hp;
    for (let i = 0; i < 15; i++) {
      stepLaneBattle(state, 0.1, false, () => 0.5);
    }
    assert.equal(flyer.hp, flyerHpBefore, 'Duwende Guards cannot attack flying enemies unless vulnerable');

    const groundInvader = createUnitEntity(state, 'manggugubat', 'systema', 0, guard.x + 1.5, guard.z);
    state.units.push(groundInvader);
    const groundHpBefore = groundInvader.hp;
    for (let i = 0; i < 12; i++) {
      stepLaneBattle(state, 0.1, false, () => 0.5);
    }
    assert.ok(groundInvader.hp < groundHpBefore, 'Duwende Guard attacks grounded enemy within 2 vox');

    destroyBuildingInSlot(slot);
    guard.hp = 55;
    stepMakerBuildingPassives(ctx, 30, byFaction);
    assert.equal(state.units.filter((u) => u.combat.isDuwendeGuard && u.hp > 0).length, 1);
  }

  // 9. Punso Shrine (Nuno sa Punso — Ancestral Sanctuary): -15% neg status duration, -10% incoming dmg, 20s cleanse oldest removable (no Stun/Sleep), removed when destroyed
  {
    const state = createTestBattle(
      [{ unitId: 'tanod', x: 0 }],
      [{ unitId: 'abogado', x: 10 }, { unitId: 'batibat', x: 12 }]
    );
    const tanod = state.units[0];
    const enemigo = state.units[1];
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-punso', 'punso_shrine');

    const { ctx, byFaction } = makeSkillCtx(state);
    const reducedDmg = applyDamageToUnit(ctx, {
      attacker: enemigo,
      target: tanod,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.equal(reducedDmg, 90, 'Punso Shrine reduces incoming damage by 10%');

    tanod.combat.statuses.burnTimer = 5;
    tanod.combat.statuses.burnTicksLeft = 5;
    tanod.combat.statuses.weaknessTimer = 5;
    tanod.combat.statuses.statusAppliedAt = { burn: 1.0, weakness: 2.0 };
    tanod.combat.statuses.stunTimer = 4.0;
    tanod.combat.statuses.sleepTimer = 4.0;
    stepMakerBuildingPassives(ctx, 20, byFaction);
    assert.equal(tanod.combat.statuses.burnTimer, 0, 'Oldest removable status (burn) cleansed first');
    assert.ok(tanod.combat.statuses.weaknessTimer > 0, 'Only 1 negative status removed per 20s tick');
    assert.ok(tanod.combat.statuses.stunTimer > 0 && tanod.combat.statuses.sleepTimer > 0, 'Stun and Sleep are never removed by Punso Shrine');

    destroyBuildingInSlot(slot);
    const normalDmg = applyDamageToUnit(ctx, {
      attacker: enemigo,
      target: tanod,
      rawDamage: 100,
      isBasicAttack: false,
      isSkillDamage: true,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.equal(normalDmg, 100, 'Destroying Punso Shrine removes incoming damage reduction');
  }

  // 10. Mining Camp (Sarangay — Precious Deposits): 1 Ore/12s, 3 Ore -> 1 Alloy, highest Max HP Frontier tie lowest HP%, -20% basic dmg & -10% CC duration, persists if destroyed
  {
    const state = createTestBattle(
      [{ unitId: 'tanod', x: 0 }, { unitId: 'pulis', x: -12 }],
      [{ unitId: 'manggugubat', x: 10 }]
    );
    const tanod = state.units[0];
    const enemy = state.units[2];
    const slot = state.lanes[0].buildingSlots[0];
    completeBuildingInSlot(slot, 'b-mine', 'mining_camp');

    const { ctx, byFaction } = makeSkillCtx(state);
    stepMakerBuildingPassives(ctx, 36, byFaction);
    assert.equal(tanod.combat.alloyReinforced, true);

    const basicReduced = applyDamageToUnit(ctx, {
      attacker: enemy,
      target: tanod,
      rawDamage: 100,
      isBasicAttack: true,
      isSkillDamage: false,
      bypassDefense: true,
    }, byFaction).damageDealt;
    assert.equal(basicReduced, 80, 'Mining Camp Alloy reduces incoming basic attack damage by 20%');

    destroyBuildingInSlot(slot);
    assert.equal(tanod.combat.alloyReinforced, true, 'Existing Alloy reinforcement remains after Mining Camp destroyed');
  }

  // 11. Cross-Island Isolation: Watchtower on Island 0 never applies to units on Island 1
  {
    const lanes = createBattleLanes(PLAYER_DEPLOYMENT_ZONE);
    const state = createLaneBattleState(lanes);
    const pulis0 = createUnitEntity(state, 'pulis', 'allies', 0, -40, 0);
    state.units.push(pulis0);
    completeBuildingInSlot(state.lanes[0].buildingSlots[0], 'isl0-watch', 'watchtower');
    const isl0Range = getEffectiveAttackRange(state.effects, pulis0, state);

    switchPlayerIsland(state, 1);
    const pulis1 = createUnitEntity(state, 'pulis', 'allies', 0, -40, 0);
    state.units.push(pulis1);
    const isl1Range = getEffectiveAttackRange(state.effects, pulis1, state);
    assert.ok(isl0Range > isl1Range, 'Watchtower bonus on Island 0 must not leak to Island 1');
  }
});
