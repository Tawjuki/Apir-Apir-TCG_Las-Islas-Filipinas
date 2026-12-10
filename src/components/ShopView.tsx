import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Footprints,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Skull,
  Swords,
  User,
  X,
} from 'lucide-react';
import { playClickSfx, playHoverSfx } from '../game/audio';
import type { GameSettings } from '../game/types';
import {
  UNIT_CLASSES,
  UNIT_DEFINITIONS,
  getUnitAttackPattern,
  supportsFullCombatAnimations,
  type UnitAnimationState,
  type UnitClassId,
  type UnitDefinition,
  type UnitFaction,
  type UnitId,
} from '../game/units';
import {
  MYTHIC_HERO_DEFINITIONS,
  MYTHIC_HERO_SCALE_MULTIPLIER,
  NORMAL_UNIT_HEIGHT,
  type MythicHeroDefinition,
  type MythicHeroId,
} from '../game/mythicHeroes';
import { getUnitTacticalProfile } from '../game/unitTacticalCodex';
import {
  ALL_EQUIPMENT_DEFINITIONS,
  FOOD_EQUIPMENT_DEFINITIONS,
  TOOL_EQUIPMENT_DEFINITIONS,
  type BattleCardId,
  type EquipmentCardId,
  type EquipmentDefinition,
} from '../game/equipment';
import type { PlayerHandPoseId } from '../game/voxelPlayerHand';
import { getVoxelCardStyle } from '../game/voxelCard';
import { UI_ICONS } from '../game/uiIcons';
import { HudNotebookPanel } from './HudNotebookPanel';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';
import { useBattleCardPortraits } from './useBattleCardPortraits';

interface ShopViewProps {
  settings: GameSettings;
  onBack: () => void;
}

type ClassFilter = 'all' | UnitClassId | 'mythics' | 'tools' | 'foods' | 'player_hand';

const FILTER_TABS: readonly { id: ClassFilter; label: string; icon: string }[] = [
  { id: 'all', label: 'All (40)', icon: UI_ICONS.recipes },
  { id: 'makers', label: 'Makers', icon: UI_ICONS.crafting },
  { id: 'frontiers', label: 'Frontiers', icon: UI_ICONS.shield },
  { id: 'weavers', label: 'Weavers', icon: UI_ICONS.talino },
  { id: 'fables', label: 'Fables', icon: UI_ICONS.dahon },
  { id: 'mythics', label: 'Mythics (10)', icon: UI_ICONS.tarotRare },
  { id: 'tools', label: 'Tools (10)', icon: UI_ICONS.settings },
  { id: 'foods', label: 'Food (10)', icon: UI_ICONS.canteen },
  { id: 'player_hand', label: 'Player Hand', icon: UI_ICONS.hit },
];

const HAND_POSE_ITEMS: readonly { id: PlayerHandPoseId; label: string; summary: string }[] = [
  { id: 'idle', label: 'Idle', summary: 'Relaxed open command stance poised above the tabletop.' },
  { id: 'hover', label: 'Hover', summary: 'Reaching posture with spread fingers scanning lane slots.' },
  {
    id: 'pinch_card',
    label: 'Grip Card',
    summary: 'Card pinched squarely between front thumb pad and opposing index finger pad.',
  },
  { id: 'place_card', label: 'Place', summary: 'Forward wrist extension lowering a card onto the board.' },
];

const MYTHIC_DISPLAY_HEIGHT = NORMAL_UNIT_HEIGHT * MYTHIC_HERO_SCALE_MULTIPLIER;

const CLASS_BADGE_ICONS: Record<UnitClassId, string> = {
  makers: UI_ICONS.crafting,
  frontiers: UI_ICONS.shield,
  weavers: UI_ICONS.talino,
  fables: UI_ICONS.dahon,
};

export const ShopView: React.FC<ShopViewProps> = ({ settings, onBack }) => {
  const [filter, setFilter] = useState<ClassFilter>('all');
  const [faction, setFaction] = useState<UnitFaction>('allies');
  const [selectedId, setSelectedId] = useState<UnitId>(UNIT_DEFINITIONS[0].id);
  const [selectedMythicId, setSelectedMythicId] = useState<MythicHeroId>(
    MYTHIC_HERO_DEFINITIONS[0].id
  );
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<EquipmentCardId>(
    TOOL_EQUIPMENT_DEFINITIONS[0].id
  );
  const [handPose, setHandPose] = useState<PlayerHandPoseId>('idle');
  const [showSampleCard, setShowSampleCard] = useState(false);
  const [animState, setAnimState] = useState<UnitAnimationState>('idle');
  const [animRestartSignal, setAnimRestartSignal] = useState(0);
  const [buildingAnimate, setBuildingAnimate] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const isMythicsTab = filter === 'mythics';
  const isToolsTab = filter === 'tools';
  const isFoodsTab = filter === 'foods';
  const isEquipmentTab = isToolsTab || isFoodsTab;
  const isHandTab = filter === 'player_hand';
  const effectiveFaction: UnitFaction =
    isMythicsTab || isHandTab || isEquipmentTab ? 'allies' : faction;
  const effectiveBuildingAnimate = buildingAnimate && !settings.reducedMotion;

  const visibleUnits = useMemo<readonly UnitDefinition[]>(
    () =>
      filter === 'all'
        ? UNIT_DEFINITIONS
        : filter === 'mythics' || filter === 'tools' || filter === 'foods' || filter === 'player_hand'
          ? []
          : UNIT_DEFINITIONS.filter((unit) => unit.unitClass === filter),
    [filter]
  );

  const visibleEquipment = useMemo<readonly EquipmentDefinition[]>(
    () =>
      filter === 'tools'
        ? TOOL_EQUIPMENT_DEFINITIONS
        : filter === 'foods'
          ? FOOD_EQUIPMENT_DEFINITIONS
          : [],
    [filter]
  );

  const portraitTargetIds = useMemo<readonly BattleCardId[]>(() => {
    if (isHandTab) return [];
    if (isEquipmentTab) return visibleEquipment.map((item) => item.id);
    if (isMythicsTab) return MYTHIC_HERO_DEFINITIONS.map((m) => m.id);
    return visibleUnits.map((u) => u.id);
  }, [isHandTab, isEquipmentTab, isMythicsTab, visibleEquipment, visibleUnits]);

  const portraitUrls = useBattleCardPortraits(portraitTargetIds);

  useEffect(() => {
    if (
      !isMythicsTab &&
      !isHandTab &&
      !isEquipmentTab &&
      !visibleUnits.some((u) => u.id === selectedId) &&
      visibleUnits.length > 0
    ) {
      setSelectedId(visibleUnits[0].id);
    }
  }, [isMythicsTab, isHandTab, isEquipmentTab, visibleUnits, selectedId]);

  useEffect(() => {
    if (
      isEquipmentTab &&
      !visibleEquipment.some((item) => item.id === selectedEquipmentId) &&
      visibleEquipment.length > 0
    ) {
      setSelectedEquipmentId(visibleEquipment[0].id);
    }
  }, [isEquipmentTab, visibleEquipment, selectedEquipmentId]);

  const selectedUnit = useMemo<UnitDefinition>(
    () =>
      visibleUnits.find((u) => u.id === selectedId) ??
      UNIT_DEFINITIONS.find((u) => u.id === selectedId) ??
      UNIT_DEFINITIONS[0],
    [visibleUnits, selectedId]
  );

  const selectedProfile = useMemo(
    () => getUnitTacticalProfile(selectedUnit.id, effectiveFaction),
    [selectedUnit.id, effectiveFaction]
  );

  const selectedMythic = useMemo<MythicHeroDefinition>(
    () =>
      MYTHIC_HERO_DEFINITIONS.find((m) => m.id === selectedMythicId) ??
      MYTHIC_HERO_DEFINITIONS[0],
    [selectedMythicId]
  );

  const selectedMythicProfile = useMemo(
    () => getUnitTacticalProfile(selectedMythic.id, 'allies'),
    [selectedMythic.id]
  );

  const selectedEquipment = useMemo<EquipmentDefinition>(
    () =>
      visibleEquipment.find((e) => e.id === selectedEquipmentId) ??
      ALL_EQUIPMENT_DEFINITIONS.find((e) => e.id === selectedEquipmentId) ??
      TOOL_EQUIPMENT_DEFINITIONS[0],
    [visibleEquipment, selectedEquipmentId]
  );

  const activePattern = useMemo(
    () =>
      isMythicsTab || isHandTab || isEquipmentTab
        ? null
        : getUnitAttackPattern(selectedUnit.id),
    [isMythicsTab, isHandTab, isEquipmentTab, selectedUnit.id]
  );

  const isSelectedMaker =
    !isMythicsTab && !isHandTab && !isEquipmentTab && selectedUnit.unitClass === 'makers';

  const supportsCombatAnim =
    !isHandTab &&
    !isEquipmentTab &&
    (isMythicsTab || supportsFullCombatAnimations(selectedUnit.unitClass, selectedUnit.id));

  const isIdleLocked = isEquipmentTab;

  useEffect(() => {
    if (isIdleLocked && animState !== 'idle') {
      setAnimState('idle');
    } else if (!supportsCombatAnim && (animState === 'attack' || animState === 'defeat')) {
      setAnimState('idle');
    }
  }, [isIdleLocked, supportsCombatAnim, animState]);

  const handleSelectAnim = useCallback(
    (nextState: UnitAnimationState) => {
      if (isIdleLocked && nextState !== 'idle') return;
      if ((nextState === 'attack' || nextState === 'defeat') && !supportsCombatAnim) return;
      playClickSfx(settings);
      setAnimState(nextState);
      setAnimRestartSignal((n) => n + 1);
    },
    [isIdleLocked, settings, supportsCombatAnim]
  );

  const activeListLength = isHandTab
    ? HAND_POSE_ITEMS.length
    : isEquipmentTab
      ? visibleEquipment.length
      : isMythicsTab
        ? MYTHIC_HERO_DEFINITIONS.length
        : visibleUnits.length;

  const selectedIndex = useMemo(
    () =>
      isHandTab
        ? Math.max(0, HAND_POSE_ITEMS.findIndex((p) => p.id === handPose))
        : isEquipmentTab
          ? Math.max(0, visibleEquipment.findIndex((e) => e.id === selectedEquipment.id))
          : isMythicsTab
            ? Math.max(0, MYTHIC_HERO_DEFINITIONS.findIndex((m) => m.id === selectedMythic.id))
            : Math.max(0, visibleUnits.findIndex((u) => u.id === selectedUnit.id)),
    [
      isHandTab,
      isEquipmentTab,
      isMythicsTab,
      handPose,
      visibleEquipment,
      selectedEquipment.id,
      visibleUnits,
      selectedUnit.id,
      selectedMythic.id,
    ]
  );

  const stepUnit = useCallback(
    (delta: number) => {
      if (activeListLength === 0) return;
      const nextIndex = (selectedIndex + delta + activeListLength) % activeListLength;
      playClickSfx(settings);
      if (isHandTab) {
        setHandPose(HAND_POSE_ITEMS[nextIndex].id);
      } else if (isEquipmentTab) {
        setSelectedEquipmentId(visibleEquipment[nextIndex].id);
      } else if (isMythicsTab) {
        setSelectedMythicId(MYTHIC_HERO_DEFINITIONS[nextIndex].id);
      } else {
        setSelectedId(visibleUnits[nextIndex].id);
      }
    },
    [
      activeListLength,
      isHandTab,
      isEquipmentTab,
      isMythicsTab,
      selectedIndex,
      settings,
      visibleEquipment,
      visibleUnits,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepUnit(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepUnit(1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        playClickSfx(settings);
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepUnit, settings, onBack]);

  const classInfo = UNIT_CLASSES[selectedUnit.unitClass];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-gallery-title"
      onClick={() => {
        playClickSfx(settings);
        onBack();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1260px] h-[min(90dvh,780px)] flex flex-col gap-3 text-[#382115]"
      >
        {/* Top Row: Circular X Close Button + Title + Category Tabs Ribbon */}
        <header className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              aria-label="Close Units Gallery"
              data-testid="shop-close-btn"
              onClick={() => {
                playClickSfx(settings);
                onBack();
              }}
              className="relative w-11 h-11 inline-flex items-center justify-center rounded-full cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
            >
              <img
                src={UI_ICONS.circularButton}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(32,16,8,0.45)] pointer-events-none"
              />
              <X className="relative z-10 w-5 h-5 stroke-[2.75] text-[#FFFDF5] drop-shadow-[0_1.5px_2px_rgba(40,16,4,0.9)]" />
            </button>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl storybook-overlay-header border-2 border-[#8A4E24] shadow-[0_3px_0_rgba(122,68,30,0.3)]">
              <img
                src={UI_ICONS.tyangge}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-5 h-5 object-contain shrink-0"
              />
              <h1
                id="shop-gallery-title"
                className="font-display text-base sm:text-lg font-extrabold tracking-wide text-[#382115] whitespace-nowrap"
              >
                Units Gallery
              </h1>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Unit classes"
            className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto px-2 py-1.5 rounded-2xl bg-[#FFF9EC]/95 border-2 border-[#8A4E24] shadow-[0_3px_0_rgba(122,68,30,0.22)]"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playClickSfx(settings);
                    setFilter(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] text-xs font-bold rounded-xl border-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#F6BA49] text-[#321A0D] border-[#8A4E24] shadow-[0_2px_0_rgba(122,68,30,0.25)]'
                      : 'border-transparent text-[#6B4736] hover:text-[#382115] hover:bg-[#FFF0CC]'
                  }`}
                >
                  <img
                    src={tab.icon}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-3.5 h-3.5 object-contain shrink-0"
                  />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* 3-Column Shop Layout: Left 4-Col Grid Notebook | Center 3D Plinth + Controls Bar | Right Description Notebook */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[360px_minmax(280px,1fr)_360px] xl:grid-cols-[395px_minmax(320px,1fr)_385px] gap-3.5 items-stretch overflow-y-auto lg:overflow-hidden">
          {/* LEFT PANEL: 4-Column Item Grid inside HUD Notebook 1 */}
          <HudNotebookPanel
            variant="hud1"
            className="min-h-[260px] max-h-[360px] lg:max-h-none lg:h-full"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#C8945F]/70 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={UI_ICONS.recipes}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 object-contain shrink-0"
                />
                <span className="font-display text-sm font-extrabold text-[#382115] truncate">
                  {filter === 'all'
                    ? 'All Catalog'
                    : isHandTab
                      ? 'Arm & Hand'
                      : isToolsTab
                        ? 'Tools'
                        : isFoodsTab
                          ? 'Foods'
                          : isMythicsTab
                            ? 'Mythics'
                            : classInfo.name}
                </span>
                <span className="font-mono tabular-nums text-[11px] font-bold text-[#7A5138] shrink-0">
                  ({activeListLength})
                </span>
              </div>

              {!isMythicsTab && !isHandTab && !isEquipmentTab && (
                <div
                  role="group"
                  aria-label="Unit faction"
                  className="inline-flex items-center rounded-lg bg-[#F5E6C8] p-0.5 border border-[#B07A4B] shrink-0"
                >
                  <button
                    type="button"
                    data-faction-btn="allies"
                    aria-pressed={faction === 'allies'}
                    onClick={() => {
                      if (faction !== 'allies') {
                        playClickSfx(settings);
                        setFaction('allies');
                      }
                    }}
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      faction === 'allies'
                        ? 'bg-[#F6BA49] text-[#321A0D] shadow-xs'
                        : 'text-[#6B4736] hover:text-[#382115]'
                    }`}
                  >
                    Allies
                  </button>
                  <button
                    type="button"
                    data-faction-btn="systema"
                    aria-pressed={faction === 'systema'}
                    onClick={() => {
                      if (faction !== 'systema') {
                        playClickSfx(settings);
                        setFaction('systema');
                      }
                    }}
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      faction === 'systema'
                        ? 'bg-[#DF5B70] text-white shadow-xs'
                        : 'text-[#6B4736] hover:text-[#382115]'
                    }`}
                  >
                    Systema
                  </button>
                </div>
              )}
            </div>

            <div
              aria-label="Unit selection list"
              className="flex-1 min-h-0 overflow-y-auto pt-2.5 pr-1 grid grid-cols-4 gap-2 content-start"
            >
              {isEquipmentTab
                ? visibleEquipment.map((item) => {
                    const isSelected = item.id === selectedEquipment.id;
                    const portraitUrl = portraitUrls[item.id];
                    const style = getVoxelCardStyle(item.category);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-equipment-id={item.id}
                        aria-pressed={isSelected}
                        onMouseEnter={() => {
                          if (!isSelected) playHoverSfx(settings);
                        }}
                        onClick={() => {
                          playClickSfx(settings);
                          setSelectedEquipmentId(item.id);
                        }}
                        className={`group relative flex flex-col items-center justify-between aspect-[3/4] rounded-xl border-2 p-1.5 text-center transition-all cursor-pointer overflow-hidden ${
                          isSelected
                            ? 'bg-[#FFF0B8] border-[#A55734] ring-2 ring-[#E0533C] -translate-y-0.5 shadow-[0_3px_0_rgba(165,87,52,0.28)]'
                            : 'bg-[#FFFDF5]/95 border-[#C99B6D] hover:border-[#9E5F2E] hover:bg-[#FFF6DE]'
                        }`}
                      >
                        <div
                          className="w-full flex-1 min-h-0 rounded-lg overflow-hidden flex items-center justify-center border border-[#382115]/15"
                          style={{
                            background: `linear-gradient(180deg, ${style.topBgCss}22 0%, #FFF7E0 100%)`,
                          }}
                        >
                          {portraitUrl ? (
                            <img
                              src={portraitUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <img
                              src={item.category === 'tool' ? UI_ICONS.settings : UI_ICONS.canteen}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 object-contain opacity-85"
                            />
                          )}
                        </div>
                        <span className="mt-1 w-full text-[10px] font-bold text-[#382115] leading-tight truncate">
                          {item.name}
                        </span>
                        <span className="font-mono tabular-nums text-[9.5px] font-extrabold text-[#9A4E22] leading-none">
                          {item.cost}P
                        </span>
                      </button>
                    );
                  })
                : isHandTab
                  ? HAND_POSE_ITEMS.map((poseItem) => {
                      const isSelected = poseItem.id === handPose;
                      return (
                        <button
                          key={poseItem.id}
                          type="button"
                          data-hand-pose-card={poseItem.id}
                          aria-pressed={isSelected}
                          onMouseEnter={() => {
                            if (!isSelected) playHoverSfx(settings);
                          }}
                          onClick={() => {
                            playClickSfx(settings);
                            setHandPose(poseItem.id);
                            if (poseItem.id === 'pinch_card' || poseItem.id === 'place_card') {
                              setShowSampleCard(true);
                            }
                          }}
                          className={`flex flex-col items-center justify-between aspect-[3/4] rounded-xl border-2 p-2 text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#FFF0B8] border-[#A55734] ring-2 ring-[#E0533C] shadow-[0_3px_0_rgba(165,87,52,0.28)]'
                              : 'bg-[#FFFDF5]/95 border-[#C99B6D] hover:border-[#9E5F2E]'
                          }`}
                        >
                          <img
                            src={UI_ICONS.hit}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 object-contain my-auto"
                          />
                          <span className="text-[10.5px] font-bold text-[#382115] leading-tight truncate w-full">
                            {poseItem.label}
                          </span>
                        </button>
                      );
                    })
                  : isMythicsTab
                    ? MYTHIC_HERO_DEFINITIONS.map((mythic) => {
                        const isSelected = mythic.id === selectedMythic.id;
                        const portraitUrl = portraitUrls[mythic.id];
                        const profile = getUnitTacticalProfile(mythic.id, 'allies');
                        return (
                          <button
                            key={mythic.id}
                            type="button"
                            data-unit-id={mythic.id}
                            aria-pressed={isSelected}
                            onMouseEnter={() => {
                              if (!isSelected) playHoverSfx(settings);
                            }}
                            onClick={() => {
                              playClickSfx(settings);
                              setSelectedMythicId(mythic.id);
                            }}
                            className={`flex flex-col items-center justify-between aspect-[3/4] rounded-xl border-2 p-1.5 text-center transition-all cursor-pointer overflow-hidden ${
                              isSelected
                                ? 'bg-[#FFF0B8] border-[#A55734] ring-2 ring-[#E0533C] -translate-y-0.5 shadow-[0_3px_0_rgba(165,87,52,0.28)]'
                                : 'bg-[#FFFDF5]/95 border-[#C99B6D] hover:border-[#9E5F2E]'
                            }`}
                          >
                            <div className="w-full flex-1 min-h-0 rounded-lg overflow-hidden bg-[#2E1A11]/12 flex items-center justify-center border border-[#8A4E24]/25">
                              {portraitUrl ? (
                                <img
                                  src={portraitUrl}
                                  alt={mythic.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <img
                                  src={UI_ICONS.tarotRare}
                                  alt=""
                                  aria-hidden="true"
                                  referrerPolicy="no-referrer"
                                  className="w-6 h-6 object-contain"
                                />
                              )}
                            </div>
                            <span className="mt-1 w-full text-[10px] font-bold text-[#382115] leading-tight truncate">
                              {mythic.name}
                            </span>
                            <span className="font-mono tabular-nums text-[9.5px] font-extrabold text-[#9A4E22] leading-none">
                              {profile.stats.cost}P
                            </span>
                          </button>
                        );
                      })
                    : visibleUnits.map((unit) => {
                        const isSelected = unit.id === selectedUnit.id;
                        const portraitUrl = portraitUrls[unit.id];
                        const profile = getUnitTacticalProfile(unit.id, effectiveFaction);
                        const style = getVoxelCardStyle(unit.unitClass);
                        return (
                          <button
                            key={unit.id}
                            type="button"
                            data-unit-id={unit.id}
                            aria-pressed={isSelected}
                            onMouseEnter={() => {
                              if (!isSelected) playHoverSfx(settings);
                            }}
                            onClick={() => {
                              playClickSfx(settings);
                              setSelectedId(unit.id);
                            }}
                            className={`flex flex-col items-center justify-between aspect-[3/4] rounded-xl border-2 p-1.5 text-center transition-all cursor-pointer overflow-hidden ${
                              isSelected
                                ? effectiveFaction === 'systema'
                                  ? 'bg-[#FFE4E8] border-[#B22238] ring-2 ring-[#E0533C] -translate-y-0.5 shadow-[0_3px_0_rgba(178,34,56,0.28)]'
                                  : 'bg-[#FFF0B8] border-[#A55734] ring-2 ring-[#E0533C] -translate-y-0.5 shadow-[0_3px_0_rgba(165,87,52,0.28)]'
                                : 'bg-[#FFFDF5]/95 border-[#C99B6D] hover:border-[#9E5F2E] hover:bg-[#FFF6DE]'
                            }`}
                          >
                            <div
                              className="w-full flex-1 min-h-0 rounded-lg overflow-hidden flex items-center justify-center border border-[#382115]/15"
                              style={{
                                background: `linear-gradient(180deg, ${style.topBgCss}22 0%, #FFF7E0 100%)`,
                              }}
                            >
                              {portraitUrl ? (
                                <img
                                  src={portraitUrl}
                                  alt={unit.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <img
                                  src={CLASS_BADGE_ICONS[unit.unitClass]}
                                  alt=""
                                  aria-hidden="true"
                                  referrerPolicy="no-referrer"
                                  className="w-6 h-6 object-contain opacity-85"
                                />
                              )}
                            </div>
                            <span className="mt-1 w-full text-[10px] font-bold text-[#382115] leading-tight truncate">
                              {unit.name}
                            </span>
                            <span className="font-mono tabular-nums text-[9.5px] font-extrabold text-[#9A4E22] leading-none">
                              {profile.stats.cost}P
                            </span>
                          </button>
                        );
                      })}
            </div>
          </HudNotebookPanel>

          {/* CENTER STAGE: Floating 3D Showcase Model + Rectangular Control Bar Underneath */}
          <section
            aria-label="3D Unit Preview"
            data-anim-state={animState}
            data-faction={effectiveFaction}
            className="flex flex-col items-center justify-between gap-2.5 min-h-[340px] lg:h-full lg:min-h-0 py-1"
          >
            {/* Top indicator strip */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF8E6]/92 border-2 border-[#8A4E24]/80 text-[11px] font-semibold text-[#5C3A26] shadow-xs">
              <span>Drag to orbit · Scroll to zoom</span>
              <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
              <span className="font-mono tabular-nums font-bold text-[#9A4E22]">
                {selectedIndex + 1} / {activeListLength}
              </span>
            </div>

            {/* Open 3D Showcase */}
            <div className="relative w-full flex-1 min-h-[240px] flex items-center justify-center">
              <UnitShowcaseCanvas
                unitId={isMythicsTab || isHandTab || isEquipmentTab ? undefined : selectedUnit.id}
                faction={effectiveFaction}
                mythicId={isMythicsTab ? selectedMythic.id : undefined}
                equipmentId={isEquipmentTab ? selectedEquipment.id : undefined}
                showPlayerHand={isHandTab}
                handPose={handPose}
                showSampleCard={showSampleCard}
                animationState={animState}
                animRestartSignal={animRestartSignal}
                buildingAnimate={buildingAnimate}
                autoRotate={autoRotate}
                reducedMotion={settings.reducedMotion}
                resetViewSignal={resetViewSignal}
                transparentStage={true}
                qualityPreset={settings.qualityPreset}
              />
            </div>

            {/* Bottom-Center Rectangular Plinth Controls Box */}
            <div className="w-full max-w-[440px] rounded-2xl storybook-overlay-panel p-2.5 flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => stepUnit(-1)}
                  aria-label={
                    isEquipmentTab
                      ? 'Previous equipment card'
                      : isHandTab
                        ? 'Previous hand pose'
                        : 'Previous unit'
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>

                <button
                  type="button"
                  aria-pressed={autoRotate}
                  onClick={() => {
                    playClickSfx(settings);
                    setAutoRotate((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    autoRotate
                      ? 'crayon-btn-primary'
                      : 'crayon-btn-secondary text-[#6B4736]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Rotate
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setResetViewSignal((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>

                <button
                  type="button"
                  onClick={() => stepUnit(1)}
                  aria-label={
                    isEquipmentTab
                      ? 'Next equipment card'
                      : isHandTab
                        ? 'Next hand pose'
                        : 'Next unit'
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {isEquipmentTab ? null : isHandTab ? (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {HAND_POSE_ITEMS.map((poseItem) => {
                    const active = handPose === poseItem.id;
                    return (
                      <button
                        key={poseItem.id}
                        type="button"
                        data-hand-pose-btn={poseItem.id}
                        aria-pressed={active}
                        onClick={() => {
                          playClickSfx(settings);
                          setHandPose(poseItem.id);
                        }}
                        className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#F6BA49] text-[#321A0D] border border-[#8A4E24]'
                            : 'bg-[#F5E6C8] text-[#6B4736] hover:text-[#382115]'
                        }`}
                      >
                        {poseItem.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={showSampleCard}
                    onClick={() => {
                      playClickSfx(settings);
                      setShowSampleCard((prev) => !prev);
                    }}
                    className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      showSampleCard
                        ? 'bg-[#F6BA49] text-[#321A0D] border border-[#8A4E24]'
                        : 'bg-[#F5E6C8] text-[#6B4736] hover:text-[#382115]'
                    }`}
                  >
                    Sample Card
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {(
                    [
                      { id: 'idle', label: 'Idle', Icon: User, combatOnly: false },
                      { id: 'walk', label: 'Walk', Icon: Footprints, combatOnly: false },
                      { id: 'attack', label: 'Attack', Icon: Swords, combatOnly: true },
                      { id: 'defeat', label: 'Defeat', Icon: Skull, combatOnly: true },
                    ] as const
                  ).map(({ id, label, Icon, combatOnly }) => {
                    const disabled = isIdleLocked ? id !== 'idle' : combatOnly && !supportsCombatAnim;
                    const active = animState === id && !disabled;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-anim-btn={id}
                        aria-pressed={active}
                        disabled={disabled}
                        onClick={() => handleSelectAnim(id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          disabled
                            ? 'bg-[#F5E6C8]/60 text-[#A0846C] cursor-not-allowed opacity-60'
                            : active
                              ? 'bg-[#F6BA49] text-[#321A0D] border border-[#8A4E24] cursor-pointer'
                              : 'bg-[#F5E6C8] text-[#6B4736] hover:text-[#382115] cursor-pointer'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    );
                  })}

                  {isSelectedMaker && (
                    <button
                      type="button"
                      data-anim-btn="building-toggle"
                      aria-pressed={effectiveBuildingAnimate}
                      disabled={settings.reducedMotion}
                      onClick={() => {
                        playClickSfx(settings);
                        setBuildingAnimate((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        settings.reducedMotion
                          ? 'bg-[#F5E6C8]/60 text-[#A0846C] cursor-not-allowed opacity-60'
                          : effectiveBuildingAnimate
                            ? 'bg-[#4EA87E] text-white border border-[#1E6B4B] cursor-pointer'
                            : 'bg-[#FFFDF5] text-[#6B4736] border border-[#C69163] cursor-pointer'
                      }`}
                    >
                      {effectiveBuildingAnimate ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {effectiveBuildingAnimate ? 'Building: On' : 'Building: Off'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT PANEL: Description Panel inside HUD Notebook 2 */}
          <HudNotebookPanel
            variant="hud2"
            className="min-h-[280px] lg:h-full"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#C8945F]/70 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={UI_ICONS.story}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-contain shrink-0"
                />
                <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#382115]">
                  Description
                </span>
              </div>

              {!isHandTab && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-black text-[#9A4E22] shrink-0">
                  <img
                    src={UI_ICONS.pesos}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                  />
                  {isEquipmentTab
                    ? selectedEquipment.cost
                    : isMythicsTab
                      ? selectedMythicProfile.stats.cost
                      : selectedProfile.stats.cost}{' '}
                  Pearls
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pt-3 pr-1 space-y-3 text-[#382115]">
              {/* Title & Classification */}
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#7A5138]">
                  {effectiveFaction === 'systema' && !isMythicsTab && !isHandTab && !isEquipmentTab && (
                    <>
                      <span className="font-bold text-[#B22238]">Systema</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>
                    {isHandTab
                      ? 'Commander Rig'
                      : isEquipmentTab
                        ? selectedEquipment.category === 'tool'
                          ? `Tool Card · ${selectedEquipment.rarity}`
                          : `Food Card · ${selectedEquipment.rarity}`
                        : isMythicsTab
                          ? `Mythic Hero · ${selectedMythicProfile.roleTag}`
                          : `${classInfo.name} · ${selectedProfile.roleTag}`}
                  </span>
                  {!isHandTab && !isEquipmentTab && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {(isMythicsTab
                          ? MYTHIC_DISPLAY_HEIGHT
                          : selectedUnit.targetHeight
                        ).toFixed(2)}
                        u
                      </span>
                    </>
                  )}
                </div>

                <h2
                  data-testid="selected-unit-name"
                  className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#2A180F] leading-tight"
                >
                  {isHandTab
                    ? 'Sanctuary Commander Arm'
                    : isEquipmentTab
                      ? selectedEquipment.name
                      : isMythicsTab
                        ? selectedMythic.name
                        : selectedProfile.isNoncombatant && selectedProfile.building
                          ? `${selectedUnit.name} & ${selectedProfile.building.name}`
                          : selectedUnit.name}
                </h2>
                <p className="text-xs font-medium text-[#6B4736] mt-0.5">
                  {isHandTab
                    ? 'Articulated Micro-Voxel Right Hand, Pintados Ink & Wrist Bracer'
                    : isEquipmentTab
                      ? selectedEquipment.subtitle
                      : isMythicsTab
                        ? selectedMythic.title
                        : selectedUnit.subtitle}
                </p>
              </div>

              {/* Equipment Details */}
              {isEquipmentTab ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[#FFFDF5]/92 border-2 border-[#D4A77A] p-3 space-y-1.5">
                    <div className="text-xs font-extrabold text-[#8A4414]">
                      {selectedEquipment.effectLine}
                    </div>
                    <div className="text-[11px] font-bold text-[#1D6F4B]">
                      Compatibility: {selectedEquipment.compatibilityLabel}
                    </div>
                    <p className="text-xs text-[#5C3A26] leading-relaxed">
                      {selectedEquipment.summary}
                    </p>
                  </div>
                </div>
              ) : isHandTab ? (
                <div className="rounded-xl bg-[#FFFDF5]/92 border-2 border-[#D4A77A] p-3 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#8A4414]">
                    {HAND_POSE_ITEMS.find((p) => p.id === handPose)?.label} Stance
                  </div>
                  <p className="text-xs text-[#5C3A26] leading-relaxed">
                    {HAND_POSE_ITEMS.find((p) => p.id === handPose)?.summary}
                  </p>
                  <p className="text-[11px] text-[#7A5138] leading-relaxed">
                    17 articulated voxel pivots engineered to hover, pinch, and place cards cleanly onto the West Island drop zones.
                  </p>
                </div>
              ) : isMythicsTab ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">HP</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedMythicProfile.stats.hp}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">ATK</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedMythicProfile.stats.attack}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">DEF</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedMythicProfile.stats.defense}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {selectedMythicProfile.abilities.map((ab, idx) => (
                      <div
                        key={ab.name}
                        className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#8A4414]">
                            {ab.kind === 'Mythic' ? `Mythic · ${ab.name}` : `${ab.kind} · ${ab.name}`}
                          </span>
                          {ab.cooldownSec !== null && (
                            <span className="font-mono tabular-nums text-[10px] font-bold text-[#6B4736]">
                              {ab.cooldownSec}s CD
                            </span>
                          )}
                        </div>
                        <img
                          src={idx === 2 ? UI_ICONS.skillTier5 : idx === 1 ? UI_ICONS.skillTier2 : UI_ICONS.skillNormal}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="w-full h-2 object-cover rounded-full opacity-70"
                        />
                        <p className="text-[11.5px] text-[#5C3A26] leading-snug">{ab.summary}</p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-[#6B4736] leading-relaxed border-t border-[#D4A77A]/70 pt-2">
                    {selectedMythicProfile.lore}
                  </p>
                </>
              ) : selectedProfile.isNoncombatant && selectedProfile.building ? (
                <>
                  <div className="rounded-xl bg-[#FFFDF5]/92 border-2 border-[#D4A77A] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#8A4414]">
                        {selectedProfile.building.passiveName}
                      </span>
                      <span className="text-[11px] font-bold text-[#382115]">
                        {selectedProfile.building.targeting}
                      </span>
                    </div>
                    <img
                      src={UI_ICONS.skillTier1}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-full h-2 object-cover rounded-full opacity-75"
                    />
                    <p className="text-xs text-[#5C3A26] leading-snug">
                      {selectedProfile.building.passiveSummary}
                    </p>
                    <p className="text-[11px] font-semibold text-[#1D6F4B] leading-snug">
                      {selectedProfile.building.productionSummary}
                    </p>
                  </div>

                  <p className="text-xs text-[#6B4736] leading-relaxed border-t border-[#D4A77A]/70 pt-2">
                    {selectedProfile.lore}
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">HP</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedProfile.stats.hp}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">ATK</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedProfile.stats.attack}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] px-2.5 py-2 flex items-center gap-2">
                      <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                      <div>
                        <div className="text-[10px] font-bold text-[#7A5138]">DEF</div>
                        <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                          {selectedProfile.stats.defense}
                        </div>
                      </div>
                    </div>
                  </div>

                  {activePattern && (
                    <div className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] p-2.5 space-y-1">
                      <div className="text-xs font-extrabold text-[#8A4414]">
                        {activePattern.weapon} · {activePattern.patternName}
                      </div>
                      <p className="text-[11.5px] text-[#5C3A26] leading-snug">
                        {activePattern.description}
                      </p>
                      <div className="text-[10.5px] font-mono tabular-nums text-[#7A5138] pt-0.5">
                        Range {selectedProfile.stats.range} · Speed {selectedProfile.stats.speed.toFixed(1)}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {selectedProfile.abilities.map((ab, idx) => (
                      <div
                        key={ab.name}
                        className="rounded-xl bg-[#FFFDF5]/92 border border-[#D4A77A] p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#8A4414]">
                            {ab.kind} · {ab.name}
                          </span>
                          {ab.cooldownSec !== null && (
                            <span className="font-mono tabular-nums text-[10px] font-bold text-[#6B4736]">
                              {ab.cooldownSec}s CD
                            </span>
                          )}
                        </div>
                        <img
                          src={idx === 2 ? UI_ICONS.skillTier3 : idx === 1 ? UI_ICONS.skillTier1 : UI_ICONS.skillNormal}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="w-full h-2 object-cover rounded-full opacity-70"
                        />
                        <p className="text-[11.5px] text-[#5C3A26] leading-snug">{ab.summary}</p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-[#6B4736] leading-relaxed border-t border-[#D4A77A]/70 pt-2">
                    {selectedProfile.lore}
                  </p>
                </>
              )}
            </div>
          </HudNotebookPanel>
        </div>
      </main>
    </div>
  );
};
