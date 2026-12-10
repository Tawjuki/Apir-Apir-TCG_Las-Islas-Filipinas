import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import {
  MAX_CARD_BOX_SIZE,
  SQUAD_FORMATION_OPTIONS,
  type DeployedMythicHudState,
  type LaneBattleHudSnapshot,
  type SquadFormationId,
} from '../../game/laneBattle';
import type { BattleCardId } from '../../game/equipment';
import type { MythicHeroId } from '../../game/mythicHeroes';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { getUnitTacticalProfile } from '../../game/unitTacticalCodex';
import type { IslandSlotIndex } from '../../game/voxelWorld';

export type ArmedMythicTargetStep =
  | {
      kind: 'ally_unit';
      mythicUid: string;
      mythicId: MythicHeroId;
      mythicName: string;
      skillName: string;
      step: 'pick_ally';
    }
  | {
      kind: 'ally_then_enemy';
      mythicUid: string;
      mythicId: MythicHeroId;
      mythicName: string;
      skillName: string;
      step: 'pick_ally' | 'pick_enemy';
      allyTargetUid?: string;
      allyTargetName?: string;
    }
  | {
      kind: 'enemy_unit';
      mythicUid: string;
      mythicId: MythicHeroId;
      mythicName: string;
      skillName: string;
      step: 'pick_enemy';
      maxRangeVox: number;
    }
  | {
      kind: 'ground_point';
      mythicUid: string;
      mythicId: MythicHeroId;
      mythicName: string;
      skillName: string;
      step: 'pick_point';
      maxRangeVox: number;
    }
  | {
      kind: 'ground_direction';
      mythicUid: string;
      mythicId: MythicHeroId;
      mythicName: string;
      skillName: string;
      step: 'pick_direction';
    };

export function formatCountdownMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const ISLAND_EMBLEM_ICONS: readonly string[] = [
  UI_ICONS.dambana,
  UI_ICONS.kayanuhan,
  UI_ICONS.katubigan,
  UI_ICONS.pamayanan,
  UI_ICONS.aliwanan,
];

const FORMATION_DOT_PRESETS: Record<SquadFormationId, readonly [number, number][]> = {
  three_front_one_back: [
    [10.5, 3.2],
    [10.5, 7],
    [10.5, 10.8],
    [3.5, 7],
  ],
  one_front_three_back: [
    [10.5, 7],
    [3.5, 3.2],
    [3.5, 7],
    [3.5, 10.8],
  ],
  two_front_two_back: [
    [10, 4.2],
    [10, 9.8],
    [4, 4.2],
    [4, 9.8],
  ],
  horizontal_line: [
    [2.3, 7],
    [5.4, 7],
    [8.6, 7],
    [11.7, 7],
  ],
  vertical_line: [
    [7, 2.3],
    [7, 5.4],
    [7, 8.6],
    [7, 11.7],
  ],
  diamond: [
    [11, 7],
    [7, 3],
    [7, 11],
    [3, 7],
  ],
};

interface CraftingHpPipsProps {
  hp: number;
  maxHp: number;
  side: 'player' | 'enemy';
}

export const CraftingHpPips: React.FC<CraftingHpPipsProps> = ({ hp, maxHp, side }) => {
  const isEnemy = side === 'enemy';
  const clampedHp = Math.max(0, Math.min(maxHp, hp));
  return (
    <div
      data-testid={isEnemy ? 'enemy-hp-pips' : 'player-hp-pips'}
      aria-label={`${isEnemy ? 'Enemy' : 'Player'} HP: ${clampedHp} of ${maxHp}`}
      title={`${isEnemy ? 'Enemy' : 'Player'} HP: ${clampedHp}/${maxHp}`}
      className={`pointer-events-auto flex items-center gap-1 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {Array.from({ length: maxHp }, (_, idx) => {
        const active = idx < clampedHp;
        return (
          <div
            key={idx}
            data-hp-active={active ? 'true' : 'false'}
            className={`relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center transition-all duration-200 ${
              active
                ? isEnemy
                  ? 'scale-100 opacity-100 drop-shadow-[0_2px_5px_rgba(163,36,54,0.75)]'
                  : 'scale-100 opacity-100 drop-shadow-[0_2px_5px_rgba(32,16,8,0.7)]'
                : 'scale-90 opacity-25 grayscale contrast-75'
            }`}
          >
            <img
              src={UI_ICONS.crafting}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-contain ${
                isEnemy && active ? 'hue-rotate-[320deg] saturate-150' : ''
              }`}
            />
          </div>
        );
      })}
    </div>
  );
};

interface PlayBattleHudProps {
  battleHud: LaneBattleHudSnapshot;
  battlePaused: boolean;
  inspectingCharacter: boolean;
  shopOpen?: boolean;
  phygitalOverlay?: boolean;
  settings: GameSettings;
  portraitUrls?: Partial<Record<BattleCardId, string>>;
  armedMythicSkill?: ArmedMythicTargetStep | null;
  onFinishPlayerPrep: () => void;
  onTogglePause: () => void;
  onResetBattle: () => void;
  onSwitchIsland: (index: IslandSlotIndex) => void;
  onSetSquadFormation: (formation: SquadFormationId) => void;
  onToggleShopView?: () => void;
  onDeployMythic?: (mythicId: MythicHeroId) => void;
  onTriggerMythicSkill?: (mythic: DeployedMythicHudState) => void;
  onCancelMythicSkill?: () => void;
}

export const PlayBattleHud: React.FC<PlayBattleHudProps> = ({
  battleHud,
  battlePaused,
  inspectingCharacter,
  shopOpen = false,
  phygitalOverlay = false,
  settings,
  portraitUrls,
  armedMythicSkill = null,
  onFinishPlayerPrep,
  onTogglePause,
  onResetBattle,
  onSwitchIsland,
  onSetSquadFormation,
  onToggleShopView: _onToggleShopView,
  onDeployMythic: _onDeployMythic,
  onTriggerMythicSkill,
  onCancelMythicSkill,
}) => {
  const inPrep =
    battleHud.phase === 'player_prep' &&
    !battleHud.pendingBuffChoices &&
    battleHud.outcome === 'ongoing' &&
    !inspectingCharacter;

  const showIslandSwitcher = !phygitalOverlay && inPrep;

  const showBattleMythicBottom =
    battleHud.phase === 'battle' &&
    battleHud.outcome === 'ongoing' &&
    !inspectingCharacter &&
    battleHud.deployedMythics.length > 0 &&
    Boolean(onTriggerMythicSkill);

  const mythicTargetingPrompt = (() => {
    if (!armedMythicSkill) return null;
    if (armedMythicSkill.kind === 'ally_unit') {
      return `${armedMythicSkill.mythicName} · ${armedMythicSkill.skillName}: Pick an Ally Unit`;
    }
    if (armedMythicSkill.kind === 'ally_then_enemy') {
      if (armedMythicSkill.step === 'pick_ally') {
        return `${armedMythicSkill.mythicName} · Pick Ally (1/2)`;
      }
      return `${armedMythicSkill.mythicName} · Pick Enemy (2/2)`;
    }
    if (armedMythicSkill.kind === 'enemy_unit') {
      return `${armedMythicSkill.mythicName} · Pick Enemy (${armedMythicSkill.maxRangeVox} vox)`;
    }
    if (armedMythicSkill.kind === 'ground_point') {
      return `${armedMythicSkill.mythicName} · Pick Target Point`;
    }
    return `${armedMythicSkill.mythicName} · Pick Dash Direction`;
  })();

  const phaseWord =
    battleHud.phase === 'player_prep'
      ? shopOpen
        ? 'Shop'
        : 'Prep'
      : battleHud.phase === 'ai_prep'
        ? 'Enemy'
        : battleHud.phase === 'battle'
          ? 'Battle'
          : 'Done';

  const phaseDetail =
    battleHud.phase === 'player_prep'
      ? String(Math.max(0, battleHud.prepSecLeft))
      : battleHud.phase === 'battle'
        ? `${battleHud.alliesAlive}v${battleHud.enemiesAlive}`
        : battleHud.phase === 'ai_prep'
          ? '...'
          : 'End';

  const battleProfiles = battleHud.battleUnitProfiles ?? [];
  const showBattleUnitProfiles =
    battleHud.phase === 'battle' &&
    !inspectingCharacter &&
    battleHud.outcome === 'ongoing' &&
    battleProfiles.length > 0;

  return (
    <>
      {/* Top-Center HUD: 3-Page Spiral Notebook + Economy + Action Controls */}
      <div className="flex flex-col items-center gap-1.5 pointer-events-none">
        <div
          data-testid="lane-battle-hud"
          className={`pointer-events-auto ${
            phygitalOverlay
              ? 'flex flex-wrap items-center justify-center gap-2.5'
              : `${inspectingCharacter ? 'hidden lg:flex' : 'hidden md:flex'} items-center gap-3`
          }`}
        >
          {/* Round / Stage / Timer 3-Page Spiral Notebook HUD */}
          <div
            data-testid="turn-phase-hud"
            aria-label={`Round ${battleHud.round}, Stage ${phaseWord}, Timer ${phaseDetail}`}
            className="relative w-[248px] sm:w-[282px] h-[80px] sm:h-[91px] overflow-hidden select-none shrink-0"
          >
            <img
              src={UI_ICONS.roundStageTimerHud}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute left-0 w-full h-auto max-w-none pointer-events-none drop-shadow-[0_3px_6px_rgba(32,16,8,0.4)]"
              style={{ top: '-109%' }}
            />
            <div className="relative z-10 w-full h-full grid grid-cols-3 items-center pl-[9.5%] pr-[10.5%] pt-[2px]">
              <div className="flex flex-col items-center justify-center text-center min-w-0">
                <span className="font-mono tabular-nums text-base sm:text-lg font-black text-[#2A180F] leading-none">
                  {battleHud.round}
                </span>
                <span className="mt-1 font-display text-[8.5px] sm:text-[9.5px] font-extrabold uppercase tracking-wider text-[#4A2A17] leading-none whitespace-nowrap">
                  ROUND
                </span>
              </div>

              <div className="flex flex-col items-center justify-center text-center min-w-0">
                <span className="font-display text-[11px] sm:text-xs font-black uppercase tracking-tight text-[#2A180F] leading-none whitespace-nowrap">
                  {phaseWord}
                </span>
                <span className="mt-1.5 font-display text-[8.5px] sm:text-[9.5px] font-extrabold uppercase tracking-wider text-[#4A2A17] leading-none whitespace-nowrap">
                  STAGE
                </span>
              </div>

              <div className="flex flex-col items-center justify-center text-center min-w-0">
                <span className="font-mono tabular-nums text-base sm:text-lg font-black text-[#2A180F] leading-none whitespace-nowrap">
                  {phaseDetail}
                </span>
                <span className="mt-1 font-display text-[8.5px] sm:text-[9.5px] font-extrabold uppercase tracking-wider text-[#4A2A17] leading-none whitespace-nowrap">
                  TIMER
                </span>
              </div>
            </div>
          </div>

          {/* Pesos Icon Backdrop + Amount In Front */}
          <div
            data-testid="hud-pearls"
            title={`Pesos: ${battleHud.pearls}/${battleHud.maxPearls} (+${battleHud.turnPearlGrant}/round)`}
            className="relative w-14 h-12 flex flex-col items-center justify-center select-none shrink-0"
          >
            <img
              src={UI_ICONS.pesos}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_3px_5px_rgba(32,16,8,0.5)] pointer-events-none"
            />
            <span className="relative z-10 font-mono tabular-nums text-sm font-black text-[#FFFDF5] leading-none [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98),0_0_6px_rgba(24,10,4,0.8)]">
              {battleHud.pearls}
            </span>
            <span className="relative z-10 mt-0.5 font-mono tabular-nums text-[9px] font-extrabold text-[#FFE999] leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
              +{battleHud.turnPearlGrant}
            </span>
          </div>

          {/* Card Box Icon Backdrop + Count In Front */}
          {battleHud.playMode !== 'phygital' && (
            <div
              data-testid="hud-card-box"
              title={`Card Box: ${battleHud.cardBoxCount}/${MAX_CARD_BOX_SIZE} (+${battleHud.roundCardGrant}/round)`}
              className="relative w-14 h-12 flex flex-col items-center justify-center select-none shrink-0"
            >
              <img
                src={
                  battleHud.cardBoxCount > 0 ? UI_ICONS.fortuneBoxOpen : UI_ICONS.fortuneBoxClosed
                }
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_3px_5px_rgba(32,16,8,0.5)] pointer-events-none"
              />
              <span className="relative z-10 font-mono tabular-nums text-sm font-black text-[#FFFDF5] leading-none [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98),0_0_6px_rgba(24,10,4,0.8)]">
                {battleHud.cardBoxCount}
              </span>
              <span className="relative z-10 mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#DDF8FC] leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
                Cards
              </span>
            </div>
          )}

          {/* Action Buttons: Ready (Icon Backdrop + Word), Pause, Reset */}
          <div className="flex items-center gap-1.5">
            {battleHud.phase === 'player_prep' &&
              !battleHud.pendingBuffChoices &&
              battleHud.outcome === 'ongoing' && (
                <button
                  type="button"
                  data-testid="ready-turn-button"
                  onClick={() => {
                    playClickSfx(settings);
                    onFinishPlayerPrep();
                  }}
                  className="relative w-[92px] h-[42px] inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
                >
                  <img
                    src={UI_ICONS.rectButtonBg}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-fill drop-shadow-[0_3px_5px_rgba(32,16,8,0.5)] pointer-events-none"
                  />
                  <span className="relative z-10 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFFDF5] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
                    Ready
                  </span>
                </button>
              )}

            <button
              type="button"
              aria-label={battlePaused ? 'Resume battle' : 'Pause battle'}
              onClick={() => {
                playClickSfx(settings);
                onTogglePause();
              }}
              className="relative w-10 h-10 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
            >
              <img
                src={UI_ICONS.circularButton}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(32,16,8,0.5)] pointer-events-none"
              />
              {battlePaused ? (
                <Play className="relative z-10 w-4 h-4 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
              ) : (
                <Pause className="relative z-10 w-4 h-4 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
              )}
            </button>

            <button
              type="button"
              aria-label="Reset lane battle"
              onClick={() => {
                playClickSfx(settings);
                onResetBattle();
              }}
              className="relative w-10 h-10 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
            >
              <img
                src={UI_ICONS.circularButton}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(32,16,8,0.5)] pointer-events-none"
              />
              <RotateCcw className="relative z-10 w-4 h-4 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
            </button>
          </div>
        </div>

        {/* Island Switcher during Prep: Icon Backdrop + Island Word & Unit Count In Front */}
        {showIslandSwitcher && (
          <div
            data-testid="island-switcher-hud"
            className="pointer-events-auto flex items-center gap-1.5"
          >
            <button
              type="button"
              data-testid="island-prev-btn"
              aria-label="Previous island"
              title="Previous Island (Q)"
              onClick={() => {
                playClickSfx(settings);
                const list = battleHud.westIslands;
                if (list.length === 0) return;
                const pos = Math.max(
                  0,
                  list.findIndex((i) => i.index === battleHud.activeWestIsland)
                );
                const prevIsland = list[(pos - 1 + list.length) % list.length];
                onSwitchIsland(prevIsland.index);
              }}
              className="relative w-8 h-8 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
            >
              <img
                src={UI_ICONS.circularButton}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow pointer-events-none"
              />
              <ChevronLeft className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
            </button>

            {battleHud.westIslands.map((island) => {
              const active = island.index === battleHud.activeWestIsland;
              const islandIcon = ISLAND_EMBLEM_ICONS[island.index] ?? UI_ICONS.dambana;
              return (
                <button
                  key={island.index}
                  type="button"
                  data-testid={`island-tab-${island.index}`}
                  aria-pressed={active}
                  title={`${island.name} (${island.unitCount} units)`}
                  onClick={() => {
                    playClickSfx(settings);
                    onSwitchIsland(island.index);
                  }}
                  className={`relative h-11 min-w-[68px] px-2.5 inline-flex flex-col items-center justify-center cursor-pointer transition-all ${
                    active
                      ? 'scale-105 opacity-100 drop-shadow-[0_0_8px_rgba(246,186,73,0.9)]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={islandIcon}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  />
                  <span className="relative z-10 text-[10px] font-display font-extrabold text-[#FFFDF5] leading-none [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98),0_0_5px_rgba(24,10,4,0.85)] whitespace-nowrap">
                    {island.name}
                  </span>
                  {island.unitCount > 0 && (
                    <span className="relative z-10 mt-0.5 font-mono tabular-nums text-[10px] font-black text-[#FFE999] leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
                      {island.unitCount}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              data-testid="island-next-btn"
              aria-label="Next island"
              title="Next Island (E)"
              onClick={() => {
                playClickSfx(settings);
                const list = battleHud.westIslands;
                if (list.length === 0) return;
                const pos = Math.max(
                  0,
                  list.findIndex((i) => i.index === battleHud.activeWestIsland)
                );
                const nextIsland = list[(pos + 1) % list.length];
                onSwitchIsland(nextIsland.index);
              }}
              className="relative w-8 h-8 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
            >
              <img
                src={UI_ICONS.circularButton}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow pointer-events-none"
              />
              <ChevronRight className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
            </button>
          </div>
        )}

        {/* Battle Unit Profiles Row (Name -> Circular Portrait + Team Dot -> HP Bar) */}
        {showBattleUnitProfiles && (
          <div
            data-testid="battle-unit-profiles"
            aria-label="Active battle unit profiles"
            className="pointer-events-none flex flex-wrap items-start justify-center gap-2.5 sm:gap-3.5 max-w-[min(92vw,760px)] pt-0.5 select-none"
          >
            {battleProfiles.map((unit) => {
              const portraitUrl = portraitUrls?.[unit.unitId];
              const isAllies = unit.faction === 'allies';
              const isDefeated = unit.hp <= 0;
              const hpPct = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));

              return (
                <div
                  key={unit.uid}
                  data-testid={`battle-unit-profile-${unit.uid}`}
                  className={`flex flex-col items-center gap-0.5 transition-opacity duration-200 ${
                    isDefeated ? 'opacity-45 grayscale' : 'opacity-100'
                  }`}
                >
                  <span className="font-display text-[10.5px] sm:text-[11px] font-extrabold text-[#2A180F] leading-none text-center truncate max-w-[74px] [text-shadow:0_1px_0_rgba(255,249,232,0.95),0_0_5px_rgba(255,249,232,0.9)]">
                    {unit.name}
                  </span>

                  <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0">
                    <div
                      className={`w-[78%] h-[78%] rounded-full overflow-hidden border border-[#5B351A]/45 flex items-center justify-center ${
                        isAllies ? 'bg-[#DCEBF8]' : 'bg-[#F8DFD9]'
                      }`}
                    >
                      {portraitUrl ? (
                        <img
                          src={portraitUrl}
                          alt={unit.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top scale-125"
                        />
                      ) : (
                        <span className="font-display text-sm font-black text-[#382115]">
                          {unit.name.slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <img
                      src={UI_ICONS.profileBorder}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className={`pointer-events-none absolute inset-0 w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(32,16,8,0.45)] ${
                        isAllies ? '' : 'hue-rotate-[325deg] saturate-125'
                      }`}
                    />
                    <span
                      aria-label={isAllies ? 'Allies' : 'Systema'}
                      className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs ${
                        isAllies ? 'bg-[#2F7DD1]' : 'bg-[#E0533C]'
                      }`}
                    />
                  </div>

                  {/* HP Bar + Tabular HP Value Below */}
                  <div
                    role="progressbar"
                    aria-label={`${unit.name} HP`}
                    aria-valuemin={0}
                    aria-valuemax={unit.maxHp}
                    aria-valuenow={unit.hp}
                    className="w-13 sm:w-15 h-2 rounded-full bg-[#382115]/90 border border-[#FFF8E6]/85 overflow-hidden shadow-xs"
                  >
                    <div
                      className={`h-full transition-[width] duration-150 ${
                        isAllies ? 'bg-[#3DB868]' : 'bg-[#E0533C]'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-[9.5px] font-extrabold text-[#2A180F] leading-none [text-shadow:0_1px_0_rgba(255,249,232,0.95),0_0_4px_rgba(255,249,232,0.9)]">
                    {unit.hp}/{unit.maxHp}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Left Side Formation Selector (no title, no info text) */}
      {inPrep && (
        <div
          data-testid="formation-selector-bar"
          role="group"
          aria-label="Squad Formation Presets"
          className="fixed left-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto flex flex-col items-center gap-1.5"
        >
          {SQUAD_FORMATION_OPTIONS.map((opt) => {
            const active = battleHud.activeFormation === opt.id;
            const dots = FORMATION_DOT_PRESETS[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`formation-btn-${opt.id}`}
                data-formation-id={opt.id}
                aria-label={opt.label}
                aria-pressed={active}
                onClick={(e) => {
                  e.currentTarget.blur();
                  playClickSfx(settings);
                  onSetSquadFormation(opt.id);
                }}
                className={`relative w-10 h-10 inline-flex items-center justify-center cursor-pointer transition-transform ${
                  active
                    ? 'scale-110 drop-shadow-[0_0_8px_rgba(246,186,73,0.95)]'
                    : 'opacity-80 hover:opacity-100 hover:scale-105'
                }`}
              >
                <img
                  src={UI_ICONS.circularButton}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
                    active ? 'brightness-115 saturate-125' : ''
                  }`}
                />
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 14 14"
                  aria-hidden="true"
                  className={`relative z-10 shrink-0 drop-shadow-[0_1px_1.5px_rgba(24,10,4,0.95)] ${
                    active ? 'text-[#FFE999]' : 'text-[#FFFDF5]'
                  }`}
                >
                  {dots.map(([cx, cy], idx) => (
                    <circle key={idx} cx={cx} cy={cy} r="1.55" fill="currentColor" />
                  ))}
                </svg>
              </button>
            );
          })}
        </div>
      )}

      {/* Middle-Bottom Mythic Skill Control during Battle (appears when Mythics are on the active island) */}
      {showBattleMythicBottom && (
        <div
          data-testid="mythic-battle-skills-bar"
          role="group"
          aria-label="Deployed Mythical Active Skills"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-2 max-w-[92vw]"
        >
          {mythicTargetingPrompt && (
            <div
              data-testid="mythic-targeting-banner"
              className="relative flex items-center gap-2 px-4 py-1.5"
            >
              <img
                src={UI_ICONS.rectButtonBg}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-fill drop-shadow-[0_3px_6px_rgba(24,10,4,0.55)] pointer-events-none"
              />
              <span className="relative z-10 text-xs font-bold text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
                {mythicTargetingPrompt}
              </span>
              <button
                type="button"
                data-testid="cancel-mythic-targeting"
                aria-label="Cancel Mythic Targeting"
                onClick={(e) => {
                  e.currentTarget.blur();
                  playClickSfx(settings);
                  onCancelMythicSkill?.();
                }}
                className="relative z-10 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#382115]/70 text-[#FFFDF5] hover:bg-[#382115] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {battleHud.deployedMythics.map((m) => {
              const profile = getUnitTacticalProfile(m.unitId, 'allies');
              const activeAbility = profile.abilities[2];
              const isArmed = armedMythicSkill?.mythicUid === m.uid;
              const disabled = !m.canActivate && !isArmed;
              const statusText = isArmed
                ? 'Targeting'
                : m.cooldownRemaining > 0
                  ? `${m.cooldownRemaining.toFixed(1)}s`
                  : m.unitId === 'bakunawa' && !m.canActivate
                    ? 'Need Eclipse'
                    : m.canActivate
                      ? 'Ready'
                      : 'Locked';

              return (
                <button
                  key={m.uid}
                  type="button"
                  data-testid={`mythic-cast-${m.unitId}`}
                  disabled={disabled}
                  title={
                    activeAbility ? `${activeAbility.name}: ${activeAbility.summary}` : m.name
                  }
                  onClick={(e) => {
                    e.currentTarget.blur();
                    playClickSfx(settings);
                    if (isArmed) {
                      onCancelMythicSkill?.();
                    } else {
                      onTriggerMythicSkill?.(m);
                    }
                  }}
                  className={`relative min-w-[144px] h-[54px] px-4 inline-flex flex-col items-center justify-center transition-transform ${
                    isArmed
                      ? 'scale-105 cursor-pointer drop-shadow-[0_0_10px_rgba(246,186,73,0.95)]'
                      : disabled
                        ? 'opacity-55 grayscale cursor-not-allowed'
                        : 'cursor-pointer hover:scale-105 active:scale-95 drop-shadow-[0_3px_6px_rgba(24,10,4,0.55)]'
                  }`}
                >
                  <img
                    src={UI_ICONS.rectButtonBg}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                  />
                  <img
                    src={UI_ICONS.tarotRare}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute left-2 w-8 h-8 object-contain opacity-45 pointer-events-none"
                  />
                  <span className="relative z-10 font-display text-xs font-extrabold text-[#FFFDF5] leading-none [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98)] whitespace-nowrap">
                    {m.name} · {activeAbility?.name ?? 'Cast'}
                  </span>
                  <span
                    className={`relative z-10 mt-1 font-mono tabular-nums text-[10px] font-black leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)] whitespace-nowrap ${
                      isArmed
                        ? 'text-[#FFE999]'
                        : m.canActivate
                          ? 'text-[#9FF7B8]'
                          : 'text-[#EBD8C0]'
                    }`}
                  >
                    {statusText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};

interface PhygitalPrepBottomBarProps {
  battleHud: LaneBattleHudSnapshot;
  prepCameraView: 'board' | 'deck';
  settings: GameSettings;
  hideTiltControls?: boolean;
  onSwitchIsland: (index: IslandSlotIndex) => void;
  onSetSquadFormation: (formation: SquadFormationId) => void;
  onChangePrepView: (view: 'board' | 'deck') => void;
}

export const PhygitalPrepBottomBar: React.FC<PhygitalPrepBottomBarProps> = ({
  battleHud,
  prepCameraView,
  settings,
  hideTiltControls = false,
  onSwitchIsland,
  onSetSquadFormation: _onSetSquadFormation,
  onChangePrepView,
}) => (
  <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
    <div
      data-testid="island-switcher-hud"
      className="flex items-center gap-1"
    >
      <button
        type="button"
        data-testid="island-prev-btn"
        aria-label="Previous island"
        title="Previous Island (Q)"
        onClick={() => {
          playClickSfx(settings);
          const list = battleHud.westIslands;
          if (list.length === 0) return;
          const pos = Math.max(
            0,
            list.findIndex((i) => i.index === battleHud.activeWestIsland)
          );
          const prevIsland = list[(pos - 1 + list.length) % list.length];
          onSwitchIsland(prevIsland.index);
        }}
        className="relative w-8 h-8 inline-flex items-center justify-center cursor-pointer"
      >
        <img
          src={UI_ICONS.circularButton}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        <ChevronLeft className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5]" />
      </button>

      {battleHud.westIslands.map((island) => {
        const active = island.index === battleHud.activeWestIsland;
        const islandIcon = ISLAND_EMBLEM_ICONS[island.index] ?? UI_ICONS.dambana;
        return (
          <button
            key={island.index}
            type="button"
            data-testid={`island-tab-${island.index}`}
            aria-pressed={active}
            onClick={() => {
              playClickSfx(settings);
              onSwitchIsland(island.index);
            }}
            className={`relative w-10 h-9 inline-flex items-center justify-center cursor-pointer transition-all ${
              active
                ? 'scale-110 opacity-100 drop-shadow-[0_0_6px_rgba(246,186,73,0.9)]'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            <img
              src={islandIcon}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
            <span className="relative z-10 font-mono tabular-nums text-xs font-black text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
              {island.index + 1}
            </span>
          </button>
        );
      })}

      <button
        type="button"
        data-testid="island-next-btn"
        aria-label="Next island"
        title="Next Island (E)"
        onClick={() => {
          playClickSfx(settings);
          const list = battleHud.westIslands;
          if (list.length === 0) return;
          const pos = Math.max(
            0,
            list.findIndex((i) => i.index === battleHud.activeWestIsland)
          );
          const nextIsland = list[(pos + 1) % list.length];
          onSwitchIsland(nextIsland.index);
        }}
        className="relative w-8 h-8 inline-flex items-center justify-center cursor-pointer"
      >
        <img
          src={UI_ICONS.circularButton}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        <ChevronRight className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5]" />
      </button>
    </div>

    {!hideTiltControls && (
      <div
        data-testid="prep-head-tilt-controls"
        className="inline-flex items-center gap-1"
      >
        <button
          type="button"
          data-testid="prep-look-board-btn"
          aria-pressed={prepCameraView === 'board'}
          onClick={(e) => {
            e.currentTarget.blur();
            playClickSfx(settings);
            onChangePrepView('board');
          }}
          className={`relative w-16 h-9 inline-flex items-center justify-center cursor-pointer transition-opacity ${
            prepCameraView === 'board' ? 'opacity-100 scale-105' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <img
            src={UI_ICONS.rectButtonBg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none"
          />
          <span className="relative z-10 text-[11px] font-bold text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
            Board
          </span>
        </button>
        <button
          type="button"
          data-testid="prep-look-deck-btn"
          aria-pressed={prepCameraView === 'deck'}
          onClick={(e) => {
            e.currentTarget.blur();
            playClickSfx(settings);
            onChangePrepView('deck');
          }}
          className={`relative w-16 h-9 inline-flex items-center justify-center cursor-pointer transition-opacity ${
            prepCameraView === 'deck' ? 'opacity-100 scale-105' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <img
            src={UI_ICONS.rectButtonBg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none"
          />
          <span className="relative z-10 text-[11px] font-bold text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
            Slots
          </span>
        </button>
      </div>
    )}
  </div>
);
