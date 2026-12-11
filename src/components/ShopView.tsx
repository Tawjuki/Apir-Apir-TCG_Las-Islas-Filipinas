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
import { UI_ICONS } from '../game/uiIcons';
import { HudNotebookPanel } from './HudNotebookPanel';
import { IconBackdropButton } from './IconBackdropButton';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';
import { useBattleCardPortraits } from './useBattleCardPortraits';
import {
  getVoxelCardSnapshotKey,
  useVoxelCardSnapshots,
  type VoxelCardSnapshotRequest,
} from './useVoxelCardSnapshots';
import { VoxelCardTileVisual } from './VoxelCardTileVisual';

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
const SHOP_PAGE_SIZE = 16; // Strict 4x4 grid per page (no scroll)

export const ShopView: React.FC<ShopViewProps> = ({ settings, onBack }) => {
  const [filter, setFilter] = useState<ClassFilter>('all');
  const [catalogPage, setCatalogPage] = useState(0);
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

  const totalCatalogPages = Math.max(1, Math.ceil(activeListLength / SHOP_PAGE_SIZE));
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages - 1);
  const pageStart = safeCatalogPage * SHOP_PAGE_SIZE;
  const pageEnd = pageStart + SHOP_PAGE_SIZE;

  const pagedEquipment = useMemo(
    () => visibleEquipment.slice(pageStart, pageEnd),
    [visibleEquipment, pageStart, pageEnd]
  );
  const pagedHandPoses = useMemo(
    () => HAND_POSE_ITEMS.slice(pageStart, pageEnd),
    [pageStart, pageEnd]
  );
  const pagedMythics = useMemo(
    () => MYTHIC_HERO_DEFINITIONS.slice(pageStart, pageEnd),
    [pageStart, pageEnd]
  );
  const pagedUnits = useMemo(
    () => visibleUnits.slice(pageStart, pageEnd),
    [visibleUnits, pageStart, pageEnd]
  );

  const prioritizedPortraitIds = useMemo<readonly BattleCardId[]>(() => {
    if (isHandTab) return [];
    const currentIds: BattleCardId[] = isEquipmentTab
      ? pagedEquipment.map((item) => item.id)
      : isMythicsTab
        ? pagedMythics.map((m) => m.id)
        : pagedUnits.map((u) => u.id);
    return [...currentIds, ...portraitTargetIds];
  }, [
    isHandTab,
    isEquipmentTab,
    isMythicsTab,
    pagedEquipment,
    pagedMythics,
    pagedUnits,
    portraitTargetIds,
  ]);

  const prioritizedPortraitUrls = useBattleCardPortraits(
    prioritizedPortraitIds,
    settings.qualityPreset
  );

  const cardSnapshotRequests = useMemo<readonly VoxelCardSnapshotRequest[]>(() => {
    if (isHandTab) return [];
    const currentIds: BattleCardId[] = isEquipmentTab
      ? pagedEquipment.map((item) => item.id)
      : isMythicsTab
        ? pagedMythics.map((m) => m.id)
        : pagedUnits.map((u) => u.id);
    const activeSelectedId: BattleCardId = isEquipmentTab
      ? selectedEquipment.id
      : isMythicsTab
        ? selectedMythic.id
        : selectedUnit.id;
    const reqs: VoxelCardSnapshotRequest[] = currentIds.map((id) => ({
      cardId: id,
      highlighted: id === activeSelectedId,
    }));
    for (const id of portraitTargetIds) {
      reqs.push({ cardId: id, highlighted: false });
    }
    return reqs;
  }, [
    isHandTab,
    isEquipmentTab,
    isMythicsTab,
    pagedEquipment,
    pagedMythics,
    pagedUnits,
    selectedEquipment.id,
    selectedMythic.id,
    selectedUnit.id,
    portraitTargetIds,
  ]);

  const cardSnapshots = useVoxelCardSnapshots(
    cardSnapshotRequests,
    prioritizedPortraitUrls,
    settings.qualityPreset
  );

  useEffect(() => {
    setCatalogPage(0);
  }, [filter]);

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
      setCatalogPage(Math.floor(nextIndex / SHOP_PAGE_SIZE));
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
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-7 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1440px] h-[min(94dvh,860px)] flex flex-col gap-3 sm:gap-4 text-[#382115] overflow-hidden"
      >
        {/* Top Row: Circular X Close Button + Title + Category Tabs Ribbon */}
        <header className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 shrink-0">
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

            <div className="inline-flex items-center gap-2.5">
              <img
                src={UI_ICONS.tyangge}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(24,10,4,0.85)]"
              />
              <h1
                id="shop-gallery-title"
                className="font-display text-base sm:text-lg font-extrabold tracking-wide text-[#FFFDF5] [text-shadow:0_2px_4px_rgba(24,10,4,0.95)] whitespace-nowrap"
              >
                Units Gallery
              </h1>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Unit classes"
            className="flex-1 min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-end gap-1.5"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <IconBackdropButton
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  tone={active ? 'gold' : 'muted'}
                  active={active}
                  onClick={() => {
                    playClickSfx(settings);
                    setFilter(tab.id);
                  }}
                  className="px-3 py-1.5 min-h-[34px] shrink-0"
                  contentClassName="text-xs font-bold"
                >
                  <img
                    src={tab.icon}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-3.5 h-3.5 object-contain shrink-0"
                  />
                  {tab.label}
                </IconBackdropButton>
              );
            })}
          </div>
        </header>

        {/* 3-Column Shop Layout: Left 4x4 Card Notebook | Center 3D Plinth + Controls Bar | Right Description Notebook */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[330px_minmax(260px,1fr)_320px] lg:grid-cols-[410px_minmax(310px,1fr)_385px] xl:grid-cols-[450px_minmax(340px,1fr)_410px] gap-3.5 lg:gap-4 xl:gap-5 items-stretch overflow-hidden">
          {/* LEFT PANEL: Non-Scrolling 4x4 Card Grid inside HUD Notebook 1 */}
          <HudNotebookPanel
            variant="hud1"
            className="h-full min-h-0"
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
                  className="inline-flex items-center gap-1.5 shrink-0"
                >
                  <IconBackdropButton
                    data-faction-btn="allies"
                    aria-pressed={faction === 'allies'}
                    tone={faction === 'allies' ? 'gold' : 'muted'}
                    active={faction === 'allies'}
                    onClick={() => {
                      if (faction !== 'allies') {
                        playClickSfx(settings);
                        setFaction('allies');
                      }
                    }}
                    className="px-2.5 py-1 min-h-[28px]"
                    contentClassName="text-[11px] font-bold"
                  >
                    Allies
                  </IconBackdropButton>
                  <IconBackdropButton
                    data-faction-btn="systema"
                    aria-pressed={faction === 'systema'}
                    tone={faction === 'systema' ? 'danger' : 'muted'}
                    active={faction === 'systema'}
                    onClick={() => {
                      if (faction !== 'systema') {
                        playClickSfx(settings);
                        setFaction('systema');
                      }
                    }}
                    className="px-2.5 py-1 min-h-[28px]"
                    contentClassName="text-[11px] font-bold"
                  >
                    Systema
                  </IconBackdropButton>
                </div>
              )}
            </div>

            <div
              aria-label="Unit selection list"
              data-testid="shop-4x4-grid"
              className="flex-1 min-h-0 overflow-hidden pt-2.5 grid grid-cols-4 grid-rows-4 gap-2 sm:gap-2.5"
            >
              {isEquipmentTab
                ? pagedEquipment.map((item) => {
                    const isSelected = item.id === selectedEquipment.id;
                    const snapshotUrl =
                      cardSnapshots[getVoxelCardSnapshotKey(item.id, isSelected)] ??
                      cardSnapshots[getVoxelCardSnapshotKey(item.id, false)];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-equipment-id={item.id}
                        aria-pressed={isSelected}
                        aria-label={`${item.name} (${item.cost} Pearls)`}
                        title={`${item.name} · ${item.cost} Pearls`}
                        onMouseEnter={() => {
                          if (!isSelected) playHoverSfx(settings);
                        }}
                        onClick={() => {
                          playClickSfx(settings);
                          setSelectedEquipmentId(item.id);
                        }}
                        className="group relative flex items-center justify-center w-full h-full min-h-0 p-0.5 rounded-lg bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
                      >
                        <VoxelCardTileVisual
                          cardId={item.id}
                          snapshotUrl={snapshotUrl}
                          portraitUrl={prioritizedPortraitUrls[item.id]}
                          highlighted={isSelected}
                          costOverride={item.cost}
                        />
                      </button>
                    );
                  })
                : isHandTab
                  ? pagedHandPoses.map((poseItem) => {
                      const isSelected = poseItem.id === handPose;
                      return (
                        <IconBackdropButton
                          key={poseItem.id}
                          data-hand-pose-card={poseItem.id}
                          aria-pressed={isSelected}
                          tone={isSelected ? 'gold' : 'default'}
                          active={isSelected}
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
                          className="w-full h-full min-h-0 p-2"
                          contentClassName="flex-col justify-between w-full h-full text-center"
                        >
                          <img
                            src={UI_ICONS.hit}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 object-contain my-auto"
                          />
                          <span className="text-[10.5px] font-extrabold leading-tight truncate w-full">
                            {poseItem.label}
                          </span>
                        </IconBackdropButton>
                      );
                    })
                  : isMythicsTab
                    ? pagedMythics.map((mythic) => {
                        const isSelected = mythic.id === selectedMythic.id;
                        const profile = getUnitTacticalProfile(mythic.id, 'allies');
                        const snapshotUrl =
                          cardSnapshots[getVoxelCardSnapshotKey(mythic.id, isSelected)] ??
                          cardSnapshots[getVoxelCardSnapshotKey(mythic.id, false)];
                        return (
                          <button
                            key={mythic.id}
                            type="button"
                            data-unit-id={mythic.id}
                            aria-pressed={isSelected}
                            aria-label={`${mythic.name} (${profile.stats.cost} Pearls)`}
                            title={`${mythic.name} · ${profile.stats.cost} Pearls`}
                            onMouseEnter={() => {
                              if (!isSelected) playHoverSfx(settings);
                            }}
                            onClick={() => {
                              playClickSfx(settings);
                              setSelectedMythicId(mythic.id);
                            }}
                            className="group relative flex items-center justify-center w-full h-full min-h-0 p-0.5 rounded-lg bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
                          >
                            <VoxelCardTileVisual
                              cardId={mythic.id}
                              snapshotUrl={snapshotUrl}
                              portraitUrl={prioritizedPortraitUrls[mythic.id]}
                              highlighted={isSelected}
                              costOverride={profile.stats.cost}
                            />
                          </button>
                        );
                      })
                    : pagedUnits.map((unit) => {
                        const isSelected = unit.id === selectedUnit.id;
                        const profile = getUnitTacticalProfile(unit.id, effectiveFaction);
                        const snapshotUrl =
                          cardSnapshots[getVoxelCardSnapshotKey(unit.id, isSelected)] ??
                          cardSnapshots[getVoxelCardSnapshotKey(unit.id, false)];
                        return (
                          <button
                            key={unit.id}
                            type="button"
                            data-unit-id={unit.id}
                            aria-pressed={isSelected}
                            aria-label={`${unit.name} (${profile.stats.cost} Pearls)`}
                            title={`${unit.name} · ${profile.stats.cost} Pearls`}
                            onMouseEnter={() => {
                              if (!isSelected) playHoverSfx(settings);
                            }}
                            onClick={() => {
                              playClickSfx(settings);
                              setSelectedId(unit.id);
                            }}
                            className="group relative flex items-center justify-center w-full h-full min-h-0 p-0.5 rounded-lg bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
                          >
                            <VoxelCardTileVisual
                              cardId={unit.id}
                              snapshotUrl={snapshotUrl}
                              portraitUrl={prioritizedPortraitUrls[unit.id]}
                              highlighted={isSelected}
                              costOverride={profile.stats.cost}
                              factionAccent={effectiveFaction}
                            />
                          </button>
                        );
                      })}
            </div>

            {totalCatalogPages > 1 && (
              <div className="pt-2.5 mt-2 border-t border-[#D8B48C] flex items-center justify-between gap-2 shrink-0">
                <IconBackdropButton
                  disabled={safeCatalogPage === 0}
                  onClick={() => {
                    playClickSfx(settings);
                    setCatalogPage((p) => Math.max(0, p - 1));
                  }}
                  className="px-3 py-1 min-h-[30px]"
                  contentClassName="text-[11px] font-bold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev Page
                </IconBackdropButton>
                <span className="font-mono tabular-nums text-[11px] font-bold text-[#6B4736]">
                  Page {safeCatalogPage + 1} / {totalCatalogPages}
                </span>
                <IconBackdropButton
                  disabled={safeCatalogPage >= totalCatalogPages - 1}
                  onClick={() => {
                    playClickSfx(settings);
                    setCatalogPage((p) => Math.min(totalCatalogPages - 1, p + 1));
                  }}
                  className="px-3 py-1 min-h-[30px]"
                  contentClassName="text-[11px] font-bold"
                >
                  Next Page
                  <ChevronRight className="w-3.5 h-3.5" />
                </IconBackdropButton>
              </div>
            )}
          </HudNotebookPanel>

          {/* CENTER STAGE: Floating 3D Showcase Model + Icon-Backed Controls Underneath */}
          <section
            aria-label="3D Unit Preview"
            data-anim-state={animState}
            data-faction={effectiveFaction}
            className="flex flex-col items-center justify-between gap-3 sm:gap-4 min-h-[340px] lg:h-full lg:min-h-0 py-1.5"
          >
            {/* Top indicator strip */}
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFFDF5] [text-shadow:0_1.5px_3px_rgba(24,10,4,0.95)]">
              <span>Drag to orbit · Scroll to zoom</span>
              <span aria-hidden="true" className="text-[#FFE48A]">·</span>
              <span className="font-mono tabular-nums font-bold text-[#FFE48A]">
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

            {/* Bottom-Center Icon-Backed Showcase Controls (No Plain HUD Box) */}
            <div className="w-full max-w-[520px] flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-center gap-2.5">
                <IconBackdropButton
                  onClick={() => stepUnit(-1)}
                  aria-label={
                    isEquipmentTab
                      ? 'Previous equipment card'
                      : isHandTab
                        ? 'Previous hand pose'
                        : 'Previous unit'
                  }
                  className="px-3.5 py-1.5 min-h-[36px]"
                  contentClassName="text-xs font-bold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </IconBackdropButton>

                <IconBackdropButton
                  aria-pressed={autoRotate}
                  tone={autoRotate ? 'gold' : 'muted'}
                  active={autoRotate}
                  onClick={() => {
                    playClickSfx(settings);
                    setAutoRotate((prev) => !prev);
                  }}
                  className="px-3.5 py-1.5 min-h-[36px]"
                  contentClassName="text-xs font-bold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Rotate
                </IconBackdropButton>

                <IconBackdropButton
                  onClick={() => {
                    playClickSfx(settings);
                    setResetViewSignal((n) => n + 1);
                  }}
                  className="px-3.5 py-1.5 min-h-[36px]"
                  contentClassName="text-xs font-bold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </IconBackdropButton>

                <IconBackdropButton
                  onClick={() => stepUnit(1)}
                  aria-label={
                    isEquipmentTab
                      ? 'Next equipment card'
                      : isHandTab
                        ? 'Next hand pose'
                        : 'Next unit'
                  }
                  className="px-3.5 py-1.5 min-h-[36px]"
                  contentClassName="text-xs font-bold"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </IconBackdropButton>
              </div>

              {isEquipmentTab ? null : isHandTab ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {HAND_POSE_ITEMS.map((poseItem) => {
                    const active = handPose === poseItem.id;
                    return (
                      <IconBackdropButton
                        key={poseItem.id}
                        data-hand-pose-btn={poseItem.id}
                        aria-pressed={active}
                        tone={active ? 'gold' : 'muted'}
                        active={active}
                        onClick={() => {
                          playClickSfx(settings);
                          setHandPose(poseItem.id);
                        }}
                        className="px-3 py-1.5 min-h-[34px]"
                        contentClassName="text-xs font-bold"
                      >
                        {poseItem.label}
                      </IconBackdropButton>
                    );
                  })}
                  <IconBackdropButton
                    aria-pressed={showSampleCard}
                    tone={showSampleCard ? 'gold' : 'muted'}
                    active={showSampleCard}
                    onClick={() => {
                      playClickSfx(settings);
                      setShowSampleCard((prev) => !prev);
                    }}
                    className="px-3 py-1.5 min-h-[34px]"
                    contentClassName="text-xs font-bold"
                  >
                    Sample Card
                  </IconBackdropButton>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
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
                      <IconBackdropButton
                        key={id}
                        data-anim-btn={id}
                        aria-pressed={active}
                        disabled={disabled}
                        tone={active ? 'gold' : 'muted'}
                        active={active}
                        onClick={() => handleSelectAnim(id)}
                        className="px-3 py-1.5 min-h-[34px]"
                        contentClassName="text-xs font-bold"
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </IconBackdropButton>
                    );
                  })}

                  {isSelectedMaker && (
                    <IconBackdropButton
                      data-anim-btn="building-toggle"
                      aria-pressed={effectiveBuildingAnimate}
                      disabled={settings.reducedMotion}
                      tone={effectiveBuildingAnimate ? 'emerald' : 'muted'}
                      active={effectiveBuildingAnimate && !settings.reducedMotion}
                      onClick={() => {
                        playClickSfx(settings);
                        setBuildingAnimate((prev) => !prev);
                      }}
                      className="px-3 py-1.5 min-h-[34px]"
                      contentClassName="text-xs font-bold"
                    >
                      {effectiveBuildingAnimate ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {effectiveBuildingAnimate ? 'Building: On' : 'Building: Off'}
                    </IconBackdropButton>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT PANEL: Non-Scrolling Description Panel inside HUD Notebook 2 */}
          <HudNotebookPanel
            variant="hud2"
            className="h-full min-h-0"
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

            <div className="flex-1 min-h-0 overflow-hidden pt-2.5 flex flex-col justify-between gap-2.5 text-[#382115]">
              <div className="space-y-2.5 min-h-0">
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
                    className="mt-0.5 font-display text-lg sm:text-xl font-extrabold text-[#2A180F] leading-tight"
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
                  <p className="text-[11.5px] font-medium text-[#6B4736] mt-0.5 leading-snug">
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
                  <div className="pt-2.5 border-t border-[#E0C09B] space-y-2">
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
                ) : isHandTab ? (
                  <div className="pt-2.5 border-t border-[#E0C09B] space-y-2">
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
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">HP</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedMythicProfile.stats.hp}
                          </div>
                        </div>
                      </div>
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">ATK</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedMythicProfile.stats.attack}
                          </div>
                        </div>
                      </div>
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">DEF</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedMythicProfile.stats.defense}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E0C09B] space-y-2">
                      {selectedMythicProfile.abilities.map((ab, idx) => (
                        <div
                          key={ab.name}
                          className={idx > 0 ? 'pt-2 border-t border-[#E0C09B]/70 space-y-0.5' : 'space-y-0.5'}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-extrabold text-[#8A4414]">
                              {ab.kind === 'Mythic' ? `Mythic · ${ab.name}` : `${ab.kind} · ${ab.name}`}
                            </span>
                            {ab.cooldownSec !== null && (
                              <span className="font-mono tabular-nums text-[10px] font-bold text-[#6B4736] whitespace-nowrap">
                                {ab.cooldownSec}s CD
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[#5C3A26] leading-snug">{ab.summary}</p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : selectedProfile.isNoncombatant && selectedProfile.building ? (
                  <div className="pt-2.5 border-t border-[#E0C09B] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#8A4414]">
                        {selectedProfile.building.passiveName}
                      </span>
                      <span className="text-[11px] font-bold text-[#382115]">
                        {selectedProfile.building.targeting}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C3A26] leading-relaxed">
                      {selectedProfile.building.passiveSummary}
                    </p>
                    <p className="text-[11.5px] font-semibold text-[#1D6F4B] leading-snug">
                      {selectedProfile.building.productionSummary}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">HP</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedProfile.stats.hp}
                          </div>
                        </div>
                      </div>
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">ATK</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedProfile.stats.attack}
                          </div>
                        </div>
                      </div>
                      <div className="px-1 py-1 flex items-center gap-2">
                        <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                        <div>
                          <div className="text-[9.5px] font-bold text-[#7A5138]">DEF</div>
                          <div className="font-mono tabular-nums text-xs font-black text-[#2A180F]">
                            {selectedProfile.stats.defense}
                          </div>
                        </div>
                      </div>
                    </div>

                    {activePattern && (
                      <div className="pt-2 border-t border-[#E0C09B] flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#8A4414] truncate">
                          Weapon: {activePattern.weapon}
                        </span>
                        <span className="font-mono tabular-nums text-[10.5px] text-[#7A5138] whitespace-nowrap shrink-0">
                          {selectedProfile.stats.range} · {selectedProfile.stats.speed.toFixed(1)} spd
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E0C09B] space-y-2">
                      {selectedProfile.abilities.map((ab, idx) => (
                        <div
                          key={ab.name}
                          className={idx > 0 ? 'pt-2 border-t border-[#E0C09B]/70 space-y-0.5' : 'space-y-0.5'}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-extrabold text-[#8A4414]">
                              {ab.kind} · {ab.name}
                            </span>
                            {ab.cooldownSec !== null && (
                              <span className="font-mono tabular-nums text-[10px] font-bold text-[#6B4736] whitespace-nowrap">
                                {ab.cooldownSec}s CD
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[#5C3A26] leading-snug">{ab.summary}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {!isEquipmentTab && !isHandTab && (
                <p className="text-[11.5px] text-[#6B4736] leading-snug border-t border-[#E0C09B] pt-2 shrink-0">
                  {isMythicsTab ? selectedMythicProfile.lore : selectedProfile.lore}
                </p>
              )}
            </div>
          </HudNotebookPanel>
        </div>
      </main>
    </div>
  );
};
