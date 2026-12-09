import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  RefreshCw,
  Skull,
  Swords,
  User,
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
  type EquipmentCardId,
  type EquipmentDefinition,
} from '../game/equipment';
import type { PlayerHandPoseId } from '../game/voxelPlayerHand';
import { UI_ICONS } from '../game/uiIcons';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';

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
  { id: 'pinch_card', label: 'Grip Card', summary: 'Card pinched squarely between front thumb pad and opposing index finger pad.' },
  { id: 'place_card', label: 'Place', summary: 'Forward wrist extension lowering a card onto the board.' },
];

const MYTHIC_DISPLAY_HEIGHT = NORMAL_UNIT_HEIGHT * MYTHIC_HERO_SCALE_MULTIPLIER;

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
  const effectiveFaction: UnitFaction = isMythicsTab || isHandTab || isEquipmentTab ? 'allies' : faction;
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

  // Ensure the selected unit stays inside the active filter tab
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

  // Ensure the selected Food/Tool card stays inside the active equipment tab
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

  const selectedEquipment = useMemo<EquipmentDefinition>(
    () =>
      visibleEquipment.find((e) => e.id === selectedEquipmentId) ??
      ALL_EQUIPMENT_DEFINITIONS.find((e) => e.id === selectedEquipmentId) ??
      TOOL_EQUIPMENT_DEFINITIONS[0],
    [visibleEquipment, selectedEquipmentId]
  );

  const activePattern = useMemo(
    () => (isMythicsTab || isHandTab || isEquipmentTab ? null : getUnitAttackPattern(selectedUnit.id)),
    [isMythicsTab, isHandTab, isEquipmentTab, selectedUnit.id]
  );

  const isSelectedMaker =
    !isMythicsTab && !isHandTab && !isEquipmentTab && selectedUnit.unitClass === 'makers';

  const supportsCombatAnim =
    !isMythicsTab &&
    !isHandTab &&
    !isEquipmentTab &&
    supportsFullCombatAnimations(selectedUnit.unitClass, selectedUnit.id);

  const isIdleLocked = isMythicsTab || isEquipmentTab;

  // Lock Mythics to idle, and reset attack/defeat back to idle when switching to units without combat animations
  useEffect(() => {
    if (isIdleLocked && animState !== 'idle') {
      setAnimState('idle');
    } else if (!supportsCombatAnim && (animState === 'attack' || animState === 'defeat')) {
      setAnimState('idle');
    }
  }, [isIdleLocked, supportsCombatAnim, animState]);

  const handleSelectAnim = useCallback(
    (nextState: UnitAnimationState) => {
      if (isIdleLocked && nextState !== 'idle') {
        return;
      }
      if ((nextState === 'attack' || nextState === 'defeat') && !supportsCombatAnim) {
        return;
      }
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
    [activeListLength, isHandTab, isEquipmentTab, isMythicsTab, selectedIndex, settings, visibleEquipment, visibleUnits]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepUnit(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepUnit(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepUnit]);

  const classInfo = UNIT_CLASSES[selectedUnit.unitClass];

  return (
    <main className="min-h-screen w-full crayon-backdrop text-[#382115] px-5 sm:px-8 py-5 flex flex-col">
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col gap-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#D9B189]">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                onBack();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl crayon-btn-secondary text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Menu
            </button>
            <div className="flex items-center gap-2.5">
              <img src={UI_ICONS.tyangge} alt="" aria-hidden="true" className="w-8 h-8 object-contain shrink-0" />
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#382115] whitespace-nowrap shrink-0">
                Units Gallery
              </h1>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Unit classes"
            className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-xl crayon-paper"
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#F6BA49] text-[#321A0D] border border-[#96531E] shadow-xs'
                      : 'text-[#6B4736] hover:text-[#382115] hover:bg-[#FFF0CC]'
                  }`}
                >
                  <img src={tab.icon} alt="" aria-hidden="true" className="w-4 h-4 object-contain shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Split Studio Layout: Unit Roster + Interactive 3D Viewport */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[380px_1fr] xl:grid-cols-[410px_1fr] gap-5 min-h-0">
          {/* Left Column: Roster */}
          <section
            aria-label="Unit selection list"
            className="flex flex-col rounded-2xl crayon-paper overflow-hidden lg:h-[calc(100vh-146px)] min-h-[300px]"
          >
            <div className="px-4 py-3 border-b-2 border-[#E5C6A4] flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#382115] truncate">
                {filter === 'all'
                  ? 'All Classes'
                  : isHandTab
                    ? 'Player Arm & Hand Rig'
                    : isToolsTab
                      ? 'Tool Cards'
                      : isFoodsTab
                        ? 'Food Cards'
                        : isMythicsTab
                          ? 'Mythic Heroes'
                          : classInfo.name}
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                {!isMythicsTab && !isHandTab && !isEquipmentTab && (
                  <div
                    role="group"
                    aria-label="Unit faction"
                    className="inline-flex items-center rounded-lg bg-[#F5E6C8] p-0.5 border border-[#C69163]"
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
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        faction === 'systema'
                          ? 'bg-[#DF5B70] text-white shadow-xs'
                          : 'text-[#6B4736] hover:text-[#382115]'
                      }`}
                    >
                      Systema
                    </button>
                  </div>
                )}
                <span className="font-mono tabular-nums text-xs font-semibold text-[#6B4736]">
                  {activeListLength} {isHandTab ? 'poses' : isEquipmentTab ? 'cards' : 'units'}
                </span>
              </div>
            </div>

            {filter !== 'all' && (
              <p className="px-4 py-2.5 text-xs text-[#6B4736] border-b border-[#E5C6A4] leading-relaxed bg-[#FFF3D8]/55">
                {isHandTab
                  ? 'Articulated right commander arm with Pintados ink, rolled Barong sleeve, wrist bracer, signet ring, and card socket.'
                  : isToolsTab
                    ? 'Specialized combat tools equipping attack, shield, range, or healer bonuses. Max 1 Food or Tool per unit.'
                    : isFoodsTab
                      ? 'Traditional Filipino nourishment cards granting permanent battle buffs, heals, or resistance. Max 1 Food or Tool per unit.'
                      : isMythicsTab
                        ? '4x towering Philippine deities and legendary guardians.'
                        : classInfo.roleSummary}
              </p>
            )}

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 content-start">
              {isEquipmentTab
                ? visibleEquipment.map((item) => {
                    const isSelected = item.id === selectedEquipment.id;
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
                        className={`flex flex-col justify-between text-left p-3 min-h-[84px] rounded-xl border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] text-[#382115] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] text-[#382115] hover:bg-[#FFF6E0] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <div className="w-full min-w-0">
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="font-display text-sm font-bold leading-snug truncate">
                              {item.name}
                            </span>
                            <span
                              aria-hidden="true"
                              className="mt-1 w-2.5 h-2.5 rounded-xs shrink-0 border border-[#382115]/25"
                              style={{ backgroundColor: item.accentHex }}
                            />
                          </div>
                          <span className="block text-[11px] text-[#6B4736] truncate mt-0.5">
                            {item.effectLine}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#7A5138] truncate w-full">
                          <span>{item.tag}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 font-mono tabular-nums font-bold text-[#9A4E22]">
                            <img src={UI_ICONS.pesos} alt="" aria-hidden="true" className="w-3 h-3 object-contain" />
                            {item.cost}P
                          </span>
                          {item.compatibility !== 'any' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#1E6B4B] truncate">
                                {item.compatibility === 'ranged' ? 'Ranged' : 'Healer'}
                              </span>
                            </>
                          )}
                        </div>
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
                        className={`flex flex-col justify-between text-left p-3 min-h-[84px] rounded-xl border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] text-[#382115] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] text-[#382115] hover:bg-[#FFF6E0] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <span className="font-display text-sm font-bold leading-snug truncate w-full">
                          {poseItem.label}
                        </span>
                        <span className="text-[11px] text-[#6B4736] leading-snug mt-1">
                          {poseItem.summary}
                        </span>
                      </button>
                    );
                  })
                : isMythicsTab
                  ? MYTHIC_HERO_DEFINITIONS.map((mythic) => {
                      const isSelected = mythic.id === selectedMythic.id;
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
                          className={`flex flex-col justify-between text-left p-3 min-h-[76px] rounded-xl border-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#FFF0C7] border-[#A55734] text-[#382115] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                              : 'bg-[#FFFDF5] border-[#D8B48C] text-[#382115] hover:bg-[#FFF6E0] hover:border-[#BA7C4A]'
                          }`}
                        >
                          <span className="font-display text-sm font-bold leading-snug truncate w-full">
                            {mythic.name}
                          </span>
                          <span className="text-xs text-[#6B4736] truncate w-full mt-0.5">
                            {mythic.title}
                          </span>
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#7A5138]">
                            <span>Mythic</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums font-semibold">
                              {MYTHIC_DISPLAY_HEIGHT.toFixed(2)}u
                            </span>
                          </div>
                        </button>
                      );
                    })
                : visibleUnits.map((unit) => {
                    const isSelected = unit.id === selectedUnit.id;
                    const unitClassInfo = UNIT_CLASSES[unit.unitClass];
                    const unitProfile = getUnitTacticalProfile(unit.id, effectiveFaction);
                    const makerBuilding = unitProfile.isNoncombatant ? unitProfile.building : undefined;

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
                        className={`flex flex-col justify-between text-left p-3 min-h-[76px] rounded-xl border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? effectiveFaction === 'systema'
                              ? 'bg-[#FFE6EA] border-[#C93B52] text-[#471019] shadow-[0_3px_0_rgba(201,59,82,0.22)]'
                              : 'bg-[#FFF0C7] border-[#A55734] text-[#382115] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] text-[#382115] hover:bg-[#FFF6E0] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <span className="font-display text-sm font-bold leading-snug truncate w-full">
                          {unit.name}
                        </span>
                        <span className="text-xs text-[#6B4736] truncate w-full mt-0.5">
                          {makerBuilding ? `${makerBuilding.name} · ${makerBuilding.passiveName}` : unit.subtitle}
                        </span>
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#7A5138] truncate w-full">
                          <span>{makerBuilding ? 'Noncombatant' : unitClassInfo.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {makerBuilding ? `${unitProfile.stats.cost}P` : `${unit.targetHeight.toFixed(2)}u`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
            </div>
          </section>

          {/* Right Column: Live 3D Showcase Stage */}
          <section
            aria-label="3D Unit Preview"
            data-anim-state={animState}
            data-faction={effectiveFaction}
            className="relative rounded-2xl bg-[#0C1017] border-[3px] border-[#A55734] shadow-[0_6px_0_rgba(132,79,43,0.2)] overflow-hidden min-h-[440px] lg:h-[calc(100vh-146px)]"
          >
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
            />

            {/* Top-Left Unit Identity Sketchbook Card & Top-Right Camera Hint */}
            <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-[440px] rounded-xl crayon-hud px-4 py-3 text-[#382115]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B4736]">
                  {effectiveFaction === 'systema' && !isMythicsTab && !isHandTab && !isEquipmentTab && (
                    <>
                      <span className="font-bold text-[#B22238]">Systema</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-bold text-[#7A4B2B]">
                    {isHandTab
                      ? 'Player Arm Rig'
                      : isEquipmentTab
                        ? selectedEquipment.category === 'tool'
                          ? 'Tool Card'
                          : 'Food Card'
                        : isMythicsTab
                          ? 'Mythic Hero'
                          : classInfo.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={isHandTab || isEquipmentTab ? '' : 'capitalize'}>
                    {isHandTab
                      ? '17 articulated pivots'
                      : isEquipmentTab
                        ? selectedEquipment.tag
                        : isMythicsTab
                          ? '4x mythic scale'
                          : selectedProfile.isNoncombatant
                            ? 'Noncombatant'
                            : `${selectedUnit.rigArchetype} rig`}
                  </span>
                  {isHandTab ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>5-finger card grip</span>
                    </>
                  ) : isEquipmentTab ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedEquipment.compatibilityLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-bold text-[#9A4E22]">
                        {selectedEquipment.cost} Pearls
                      </span>
                    </>
                  ) : selectedProfile.isNoncombatant && selectedProfile.building ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedProfile.building.name}</span>
                    </>
                  ) : !isMythicsTab ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{selectedUnit.bodyBuild} build</span>
                    </>
                  ) : null}
                  {!isHandTab && !isEquipmentTab && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {(isMythicsTab
                          ? MYTHIC_DISPLAY_HEIGHT
                          : selectedUnit.targetHeight
                        ).toFixed(2)}
                        u tall
                      </span>
                    </>
                  )}
                </div>
                <h2
                  data-testid="selected-unit-name"
                  className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#382115]"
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
                <p className="text-sm font-medium text-[#6B4736]">
                  {isHandTab
                    ? 'Articulated Micro-Voxel Right Hand, Pintados Ink & Wrist Bracer'
                    : isEquipmentTab
                      ? selectedEquipment.subtitle
                      : isMythicsTab
                        ? selectedMythic.title
                        : selectedUnit.subtitle}
                </p>
                {isEquipmentTab ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs font-bold tracking-wide text-[#9A4E22]">
                      {selectedEquipment.effectLine}
                      <span aria-hidden="true" className="mx-1.5 text-[#BA7C4A]">
                        ·
                      </span>
                      <span className="text-[#382115]">{selectedEquipment.rarity}</span>
                    </p>
                    <p className="text-xs text-[#6B4736] leading-snug">
                      {selectedEquipment.summary}
                    </p>
                  </div>
                ) : selectedProfile.isNoncombatant && selectedProfile.building && !isMythicsTab && !isHandTab ? (
                  <div className="mt-2 space-y-1">
                    <p
                      className={`text-xs font-bold tracking-wide ${
                        effectiveFaction === 'systema' ? 'text-[#B22238]' : 'text-[#9A4E22]'
                      }`}
                    >
                      {selectedProfile.building.passiveName}
                      <span aria-hidden="true" className="mx-1.5 text-[#BA7C4A]">
                        ·
                      </span>
                      <span className="text-[#382115]">{selectedProfile.building.targeting}</span>
                    </p>
                    <p className="text-xs text-[#6B4736] leading-snug">
                      {selectedProfile.building.passiveSummary}
                    </p>
                    <p className="text-[11px] text-[#7A5138] leading-snug">
                      {selectedProfile.building.productionSummary}
                    </p>
                  </div>
                ) : (
                  activePattern &&
                  !isHandTab && (
                    <div className="mt-2 space-y-0.5">
                      <p
                        className={`text-xs font-bold tracking-wide ${
                          effectiveFaction === 'systema' ? 'text-[#B22238]' : 'text-[#9A4E22]'
                        }`}
                      >
                        {activePattern.weapon}
                        <span aria-hidden="true" className="mx-1.5 text-[#BA7C4A]">
                          ·
                        </span>
                        <span className="text-[#382115]">{activePattern.patternName}</span>
                      </p>
                      <p className="text-xs text-[#6B4736] leading-snug">{activePattern.description}</p>
                    </div>
                  )
                )}
              </div>

              <div className="hidden sm:block rounded-xl crayon-hud px-3 py-2 text-right text-xs text-[#5C3A26]">
                <p className="font-semibold">Drag to orbit · Scroll to zoom</p>
                <p className="mt-0.5 font-mono font-bold tabular-nums text-[#9A4E22]">
                  {selectedIndex + 1} / {activeListLength}
                </p>
              </div>
            </div>

            {/* Bottom-Center Pastel Sketchbook Controls Dock */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-max max-w-[calc(100%-24px)] flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl crayon-hud">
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
                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-[#382115] hover:bg-[#FFEEC7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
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
                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-[#382115] hover:bg-[#FFEEC7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>

              <span aria-hidden="true" className="h-5 w-px bg-[#D8B48C] mx-0.5" />

              {isEquipmentTab ? null : isHandTab ? (
                <>
                  <div
                    role="group"
                    aria-label="Hand pose"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#F5E6C8] p-0.5 border border-[#C69163]"
                  >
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
                          className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#F6BA49] text-[#321A0D] shadow-xs'
                              : 'text-[#6B4736] hover:bg-[#FFF5DD] hover:text-[#382115]'
                          }`}
                        >
                          {poseItem.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    aria-pressed={showSampleCard}
                    onClick={() => {
                      playClickSfx(settings);
                      setShowSampleCard((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showSampleCard
                        ? 'bg-[#F6BA49] text-[#321A0D] border border-[#96531E]'
                        : 'text-[#382115] hover:bg-[#FFEEC7]'
                    }`}
                  >
                    Sample Card
                  </button>
                </>
              ) : (
                <>
                  <div
                    role="group"
                    aria-label="Unit animation"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#F5E6C8] p-0.5 border border-[#C69163]"
                  >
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
                          title={
                            disabled
                              ? isMythicsTab
                                ? 'Mythic Heroes stay in their idle stance'
                                : 'Noncombatant Makers use Idle and Walk animations'
                              : undefined
                          }
                          onClick={() => handleSelectAnim(id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            disabled
                              ? 'text-[#A0846C] cursor-not-allowed opacity-55'
                              : active
                                ? 'bg-[#F6BA49] text-[#321A0D] shadow-xs cursor-pointer'
                                : 'text-[#6B4736] hover:bg-[#FFF5DD] hover:text-[#382115] cursor-pointer'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {isSelectedMaker && (
                    <button
                      type="button"
                      data-anim-btn="building-toggle"
                      aria-pressed={effectiveBuildingAnimate}
                      disabled={settings.reducedMotion}
                      title={
                        settings.reducedMotion
                          ? 'Building animations are paused while Reduced Motion is enabled'
                          : 'Toggle living idle building animations'
                      }
                      onClick={() => {
                        playClickSfx(settings);
                        setBuildingAnimate((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        settings.reducedMotion
                          ? 'text-[#A0846C] cursor-not-allowed opacity-55'
                          : effectiveBuildingAnimate
                            ? 'bg-[#F6BA49] text-[#321A0D] border border-[#96531E] cursor-pointer'
                            : 'bg-[#FFFDF5] text-[#6B4736] border border-[#C69163] hover:bg-[#FFF0CC] cursor-pointer'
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
                </>
              )}

              <button
                type="button"
                aria-pressed={autoRotate}
                onClick={() => {
                  playClickSfx(settings);
                  setAutoRotate((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  autoRotate
                    ? 'bg-[#FFE8B3] text-[#4A2511] border border-[#BA7C4A]'
                    : 'text-[#6B4736] hover:bg-[#FFEEC7] hover:text-[#382115]'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Auto-Rotate
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  setResetViewSignal((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-[#382115] hover:bg-[#FFEEC7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset View
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
