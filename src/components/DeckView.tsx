import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { playClickSfx, playHoverSfx, playPurchaseSfx } from '../game/audio';
import {
  DECK_ELIGIBLE_UNITS,
  DECK_ISLAND_REQUIRED_COUNT,
  DECK_MAKER_UNITS,
  DECK_MAX_CARD_COPIES,
  DECK_QUOTAS,
  DECK_TOTAL_CARDS,
  DEFAULT_PLAYER_DECK,
  FOOD_CARDS,
  TOOL_CARDS,
  addCardToDeck,
  autoFillPlayerDeck,
  clonePlayerDeck,
  countCopiesInList,
  createEmptyPlayerDeck,
  removeCardFromDeck,
  toggleDeckIsland,
  validatePlayerDeck,
  type DeckCardCategory,
  type PlayerDeckConfig,
  type SpecialCardDefinition,
} from '../game/deck';
import { getCardPreviewMeta, getCardTileMeta, type CardPreviewTargetMeta } from '../game/battleCardMeta';
import type { BattleCardId, EquipmentCardId } from '../game/equipment';
import {
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
} from '../game/mythicHeroes';
import type { GameSettings } from '../game/types';
import type { UnitDefinition } from '../game/units';
import { getUnitTacticalProfile } from '../game/unitTacticalCodex';
import { ISLAND_EMBLEM_ICONS, UI_ICONS } from '../game/uiIcons';
import {
  WEST_ISLAND_THEMES,
  type IslandSlotIndex,
} from '../game/voxelWorld';
import { DeckCardBoxCanvas } from './DeckCardBoxCanvas';
import { HudNotebookPanel } from './HudNotebookPanel';
import { IconBackdropButton } from './IconBackdropButton';
import { StorybookModal } from './StorybookUi';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';
import { useBattleCardPortraits } from './useBattleCardPortraits';
import {
  getVoxelCardSnapshotKey,
  useVoxelCardSnapshots,
  type VoxelCardSnapshotRequest,
} from './useVoxelCardSnapshots';
import { VoxelCardTileVisual } from './VoxelCardTileVisual';

interface DeckViewProps {
  settings: GameSettings;
  deck: PlayerDeckConfig;
  onSaveDeck: (nextDeck: PlayerDeckConfig) => void;
  onBack: () => void;
}

type DeckBuilderTab = 'islands' | DeckCardCategory;
type UnitRoleFilter = 'all' | 'frontiers' | 'weavers' | 'fables';

const ISLAND_TACTICAL_BLURBS: Record<IslandSlotIndex, string> = {
  0: 'Marble colonnades and sunlit plazas favoring disciplined shield frontlines.',
  1: 'Verdant terraced pastures supporting steady Maker workshops and supply lines.',
  2: 'Tidal reef shelves steeped in aquatic currents and spirit-weaver energy.',
  3: 'Mist-veiled spirit groves tuned for hexes, wards, and ancestral summons.',
  4: 'Arcane crystal highlands amplifying Fable mobility and relic timing.',
};


const TAB_ITEMS: ReadonlyArray<{
  id: DeckBuilderTab;
  label: string;
  quota: number;
  icon: string;
}> = [
  { id: 'unit', label: 'Units', quota: DECK_QUOTAS.unit, icon: UI_ICONS.battle },
  { id: 'mythical', label: 'Mythical', quota: DECK_QUOTAS.mythical, icon: UI_ICONS.tarotRare },
  { id: 'maker', label: 'Makers', quota: DECK_QUOTAS.maker, icon: UI_ICONS.crafting },
  { id: 'tool', label: 'Tools', quota: DECK_QUOTAS.tool, icon: UI_ICONS.settings },
  { id: 'food', label: 'Food', quota: DECK_QUOTAS.food, icon: UI_ICONS.canteen },
  { id: 'islands', label: 'Islands', quota: DECK_ISLAND_REQUIRED_COUNT, icon: UI_ICONS.dahon },
];

type PreviewTarget = CardPreviewTargetMeta;

interface DeckGridSlot {
  slotIndex: number;
  category: DeckCardCategory;
  categoryLabel: string;
  cardId: BattleCardId | null;
}


const DECK_POOL_PAGE_SIZE = 12; // Strict 3x4 grid per page (no scroll)

export const DeckView: React.FC<DeckViewProps> = ({
  settings,
  deck,
  onSaveDeck,
  onBack,
}) => {
  const [draftDeck, setDraftDeck] = useState<PlayerDeckConfig>(() => clonePlayerDeck(deck));
  const [activeTab, setActiveTab] = useState<DeckBuilderTab>('unit');
  const [unitFilter, setUnitFilter] = useState<UnitRoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [poolPage, setPoolPage] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  const validation = useMemo(() => validatePlayerDeck(draftDeck), [draftDeck]);
  const isDirty = useMemo(
    () => JSON.stringify(draftDeck) !== JSON.stringify(deck),
    [draftDeck, deck]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !previewTarget) {
        e.preventDefault();
        playClickSfx(settings);
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack, previewTarget, settings]);

  const allCardIdsForPortraits = useMemo<readonly BattleCardId[]>(() => {
    const ids: BattleCardId[] = [];
    for (const u of DECK_ELIGIBLE_UNITS) ids.push(u.id);
    for (const m of DECK_MAKER_UNITS) ids.push(m.id);
    for (const h of MYTHIC_HERO_DEFINITIONS) ids.push(h.id);
    for (const t of TOOL_CARDS) ids.push(t.id);
    for (const f of FOOD_CARDS) ids.push(f.id);
    return ids;
  }, []);

  const allDeckCardIds = useMemo<readonly BattleCardId[]>(
    () => [
      ...draftDeck.unitIds,
      ...draftDeck.mythicalIds,
      ...draftDeck.makerIds,
      ...draftDeck.toolIds,
      ...draftDeck.foodIds,
    ],
    [draftDeck]
  );

  // Build exact 30-slot (5x6) grid mapping matching Deck_Layout_38ec164c.jpg
  const deckGridSlots = useMemo<readonly DeckGridSlot[]>(() => {
    const slots: DeckGridSlot[] = [];
    let idx = 0;
    for (let i = 0; i < DECK_QUOTAS.unit; i++) {
      slots.push({
        slotIndex: idx++,
        category: 'unit',
        categoryLabel: 'Unit',
        cardId: (draftDeck.unitIds[i] as BattleCardId | undefined) ?? null,
      });
    }
    for (let i = 0; i < DECK_QUOTAS.mythical; i++) {
      slots.push({
        slotIndex: idx++,
        category: 'mythical',
        categoryLabel: 'Mythic',
        cardId: (draftDeck.mythicalIds[i] as BattleCardId | undefined) ?? null,
      });
    }
    for (let i = 0; i < DECK_QUOTAS.maker; i++) {
      slots.push({
        slotIndex: idx++,
        category: 'maker',
        categoryLabel: 'Maker',
        cardId: (draftDeck.makerIds[i] as BattleCardId | undefined) ?? null,
      });
    }
    for (let i = 0; i < DECK_QUOTAS.tool; i++) {
      slots.push({
        slotIndex: idx++,
        category: 'tool',
        categoryLabel: 'Tool',
        cardId: (draftDeck.toolIds[i] as BattleCardId | undefined) ?? null,
      });
    }
    for (let i = 0; i < DECK_QUOTAS.food; i++) {
      slots.push({
        slotIndex: idx++,
        category: 'food',
        categoryLabel: 'Food',
        cardId: (draftDeck.foodIds[i] as BattleCardId | undefined) ?? null,
      });
    }
    return slots;
  }, [draftDeck]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredUnits = useMemo<readonly UnitDefinition[]>(() => {
    return DECK_ELIGIBLE_UNITS.filter((unit) => {
      if (unitFilter !== 'all' && unit.unitClass !== unitFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      const profile = getUnitTacticalProfile(unit.id, 'allies');
      return (
        unit.name.toLowerCase().includes(normalizedQuery) ||
        unit.subtitle.toLowerCase().includes(normalizedQuery) ||
        profile.roleTag.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [unitFilter, normalizedQuery]);

  const filteredMakers = useMemo<readonly UnitDefinition[]>(() => {
    if (!normalizedQuery) return DECK_MAKER_UNITS;
    return DECK_MAKER_UNITS.filter((unit) => {
      const profile = getUnitTacticalProfile(unit.id, 'allies');
      return (
        unit.name.toLowerCase().includes(normalizedQuery) ||
        unit.subtitle.toLowerCase().includes(normalizedQuery) ||
        profile.roleTag.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery]);

  const filteredMythics = useMemo(() => {
    if (!normalizedQuery) return MYTHIC_HERO_DEFINITIONS;
    return MYTHIC_HERO_DEFINITIONS.filter((hero) => {
      const profile = getUnitTacticalProfile(hero.id, 'allies');
      return (
        hero.name.toLowerCase().includes(normalizedQuery) ||
        hero.title.toLowerCase().includes(normalizedQuery) ||
        profile.roleTag.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery]);

  const filteredSpecials = useMemo<readonly SpecialCardDefinition[]>(() => {
    const source =
      activeTab === 'tool'
        ? TOOL_CARDS
        : activeTab === 'food'
          ? FOOD_CARDS
          : [];
    if (!normalizedQuery) return source;
    return source.filter(
      (card) =>
        card.name.toLowerCase().includes(normalizedQuery) ||
        card.subtitle.toLowerCase().includes(normalizedQuery) ||
        card.tag.toLowerCase().includes(normalizedQuery) ||
        card.effectLine.toLowerCase().includes(normalizedQuery)
    );
  }, [activeTab, normalizedQuery]);

  useEffect(() => {
    setPoolPage(0);
  }, [activeTab, unitFilter, searchQuery]);

  const activePoolLength =
    activeTab === 'unit'
      ? filteredUnits.length
      : activeTab === 'mythical'
        ? filteredMythics.length
        : activeTab === 'maker'
          ? filteredMakers.length
          : activeTab === 'tool' || activeTab === 'food'
            ? filteredSpecials.length
            : WEST_ISLAND_THEMES.length;

  const totalPoolPages =
    activeTab === 'islands'
      ? 1
      : Math.max(1, Math.ceil(activePoolLength / DECK_POOL_PAGE_SIZE));
  const safePoolPage = Math.min(poolPage, totalPoolPages - 1);
  const poolStart = safePoolPage * DECK_POOL_PAGE_SIZE;
  const poolEnd = poolStart + DECK_POOL_PAGE_SIZE;

  const pagedUnits = useMemo(
    () => filteredUnits.slice(poolStart, poolEnd),
    [filteredUnits, poolStart, poolEnd]
  );
  const pagedMythics = useMemo(
    () => filteredMythics.slice(poolStart, poolEnd),
    [filteredMythics, poolStart, poolEnd]
  );
  const pagedMakers = useMemo(
    () => filteredMakers.slice(poolStart, poolEnd),
    [filteredMakers, poolStart, poolEnd]
  );
  const pagedSpecials = useMemo(
    () => filteredSpecials.slice(poolStart, poolEnd),
    [filteredSpecials, poolStart, poolEnd]
  );

  const prioritizedCardIds = useMemo<readonly BattleCardId[]>(() => {
    const activeIds: BattleCardId[] =
      activeTab === 'unit'
        ? pagedUnits.map((u) => u.id)
        : activeTab === 'mythical'
          ? pagedMythics.map((m) => m.id)
          : activeTab === 'maker'
            ? pagedMakers.map((m) => m.id)
            : activeTab === 'tool' || activeTab === 'food'
              ? pagedSpecials.map((s) => s.id as BattleCardId)
              : [];
    return [...allDeckCardIds, ...activeIds, ...allCardIdsForPortraits];
  }, [
    activeTab,
    pagedUnits,
    pagedMythics,
    pagedMakers,
    pagedSpecials,
    allDeckCardIds,
    allCardIdsForPortraits,
  ]);

  const portraitUrls = useBattleCardPortraits(prioritizedCardIds, settings.qualityPreset);

  const inDeckSet = useMemo(() => new Set<BattleCardId>(allDeckCardIds), [allDeckCardIds]);

  const cardSnapshotRequests = useMemo<readonly VoxelCardSnapshotRequest[]>(() => {
    const reqs: VoxelCardSnapshotRequest[] = [];
    for (const id of allDeckCardIds) {
      reqs.push({ cardId: id, highlighted: false });
    }
    const activeIds: BattleCardId[] =
      activeTab === 'unit'
        ? pagedUnits.map((u) => u.id)
        : activeTab === 'mythical'
          ? pagedMythics.map((m) => m.id)
          : activeTab === 'maker'
            ? pagedMakers.map((m) => m.id)
            : activeTab === 'tool' || activeTab === 'food'
              ? pagedSpecials.map((s) => s.id as BattleCardId)
              : [];
    for (const id of activeIds) {
      reqs.push({ cardId: id, highlighted: inDeckSet.has(id) });
    }
    for (const id of allCardIdsForPortraits) {
      reqs.push({ cardId: id, highlighted: false });
    }
    return reqs;
  }, [
    allDeckCardIds,
    activeTab,
    pagedUnits,
    pagedMythics,
    pagedMakers,
    pagedSpecials,
    inDeckSet,
    allCardIdsForPortraits,
  ]);

  const cardSnapshots = useVoxelCardSnapshots(
    cardSnapshotRequests,
    portraitUrls,
    settings.qualityPreset
  );

  const showTemporaryNotice = (message: string) => {
    setStatusNotice(message);
  };

  const handleToggleIsland = (islandIndex: IslandSlotIndex) => {
    const res = toggleDeckIsland(draftDeck, islandIndex);
    if (!res.changed) {
      playHoverSfx(settings);
      showTemporaryNotice(
        `You already selected ${DECK_ISLAND_REQUIRED_COUNT} islands. Deselect one first to swap.`
      );
      return;
    }
    playClickSfx(settings);
    setDraftDeck(res.nextDeck);
    setStatusNotice(null);
  };

  const handleAddCard = (category: DeckCardCategory, cardId: string) => {
    const res = addCardToDeck(draftDeck, category, cardId);
    if (!res.added) {
      playHoverSfx(settings);
      if (res.reason === 'category_full') {
        showTemporaryNotice(
          `That category is full (${DECK_QUOTAS[category]}/${DECK_QUOTAS[category]}). Remove a card first.`
        );
      } else if (res.reason === 'copy_limit_reached') {
        showTemporaryNotice(
          category === 'mythical'
            ? 'Each Mythical hero is unique (max 1 copy).'
            : `Max ${DECK_MAX_CARD_COPIES} copies per card.`
        );
      }
      return;
    }
    playClickSfx(settings);
    setDraftDeck(res.nextDeck);
    setStatusNotice(null);
  };

  const handleRemoveCard = (category: DeckCardCategory, cardId: string) => {
    const res = removeCardFromDeck(draftDeck, category, cardId);
    if (!res.removed) return;
    playClickSfx(settings);
    setDraftDeck(res.nextDeck);
    setStatusNotice(null);
  };

  const handleAutoFill = () => {
    playClickSfx(settings);
    setDraftDeck((prev) => autoFillPlayerDeck(prev));
    showTemporaryNotice('Auto-filled remaining island and card slots.');
  };

  const handleResetDefault = () => {
    playClickSfx(settings);
    setDraftDeck(clonePlayerDeck(DEFAULT_PLAYER_DECK));
    showTemporaryNotice('Restored starter deck configuration.');
  };

  const handleClearDeck = () => {
    playClickSfx(settings);
    setDraftDeck(createEmptyPlayerDeck());
    showTemporaryNotice('Cleared all selected islands and cards.');
  };

  const handleSave = () => {
    if (!validation.valid) {
      playHoverSfx(settings);
      showTemporaryNotice(validation.issues[0] ?? 'Complete all deck quotas before saving.');
      return;
    }
    playPurchaseSfx(settings);
    onSaveDeck(draftDeck);
    showTemporaryNotice('Deck saved and armed for Play.');
  };

  const getTabCount = (tabId: DeckBuilderTab): number => {
    if (tabId === 'islands') return validation.counts.islands;
    return validation.counts[tabId];
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deck-builder-title"
      onClick={() => {
        if (!previewTarget) {
          playClickSfx(settings);
          onBack();
        }
      }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-7 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1440px] h-[min(94dvh,860px)] flex flex-col gap-3 sm:gap-4 text-[#382115] overflow-hidden"
      >
        {/* Top Row: Circular X Close Button + DECK Badge + Actions */}
        <header className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Close Deck Builder"
              data-testid="deck-close-btn"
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
                src={UI_ICONS.crafting}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(24,10,4,0.85)]"
              />
              <h1
                id="deck-builder-title"
                className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-[#FFFDF5] [text-shadow:0_2px_4px_rgba(24,10,4,0.95)] whitespace-nowrap"
              >
                Deck
              </h1>
              <span className="font-mono tabular-nums text-xs font-extrabold text-[#FFE48A] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.95)] whitespace-nowrap">
                {validation.counts.totalCards}/{DECK_TOTAL_CARDS}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <IconBackdropButton
              onClick={handleAutoFill}
              className="px-3.5 py-1.5 min-h-[34px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <img
                src={UI_ICONS.talino}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-3.5 h-3.5 object-contain"
              />
              Auto-Fill
            </IconBackdropButton>
            <IconBackdropButton
              onClick={handleResetDefault}
              className="px-3.5 py-1.5 min-h-[34px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </IconBackdropButton>
            <IconBackdropButton
              tone="danger"
              onClick={handleClearDeck}
              className="px-3.5 py-1.5 min-h-[34px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </IconBackdropButton>
            <IconBackdropButton
              data-testid="save-deck-btn"
              tone={validation.valid ? 'gold' : 'muted'}
              active={validation.valid}
              onClick={handleSave}
              className="px-4 py-1.5 min-h-[34px] shrink-0"
              contentClassName="text-xs font-extrabold uppercase tracking-wider"
            >
              <Save className="w-3.5 h-3.5" />
              {isDirty ? 'Save Deck' : 'Saved'}
            </IconBackdropButton>
          </div>
        </header>

        {/* Main 3-Column Non-Scrolling Split matching Deck_Layout_38ec164c.jpg:
            Left: Open 5x6 DECK Grid | Center: 3D Voxel Card Box + West Islands | Right: 3x4 CARDS Notebook */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1.2fr_185px_1.05fr] lg:grid-cols-[1.26fr_205px_1.12fr] xl:grid-cols-[1.3fr_220px_1.15fr] gap-3.5 lg:gap-4 xl:gap-5 items-stretch overflow-hidden">
          {/* LEFT SECTION: Spacious Scrollable (Hidden Scrollbar) 5-Col DECK Card Matrix */}
          <section
            aria-label="Deck 5 by 6 slots"
            className="h-full min-h-0 flex flex-col gap-2.5 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-1 shrink-0">
              <div className="w-16 hidden sm:block" />
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-widest text-[#FFFDF5] drop-shadow-[0_2px_4px_rgba(32,16,8,0.65)] text-center">
                Deck
              </h2>
              <span className="w-16 text-right font-mono tabular-nums text-xs font-extrabold text-[#FFF3D6] drop-shadow-[0_1px_2px_rgba(32,16,8,0.75)]">
                {validation.counts.totalCards}/30
              </span>
            </div>

            {/* 5 Columns x 6 Rows = 30 Large 3D Card Slots (Scrollable, Hidden Scrollbar) */}
            <div
              data-testid="deck-5x6-grid"
              className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-4 sm:grid-cols-5 auto-rows-max content-start gap-2 sm:gap-2.5 lg:gap-3 pr-0.5 pb-1"
            >
              {deckGridSlots.map((slot) => {
                if (!slot.cardId) {
                  return (
                    <button
                      key={slot.slotIndex}
                      type="button"
                      onClick={() => {
                        playClickSfx(settings);
                        setActiveTab(slot.category);
                      }}
                      className="flex flex-col items-center justify-center w-full aspect-[17/23] p-0.5 cursor-pointer group"
                    >
                      <div className="w-full h-full rounded-lg border-2 border-dashed border-[#FFF3D6]/55 group-hover:border-[#F6BA49] bg-transparent flex flex-col items-center justify-center p-1 text-center transition-colors">
                        <Plus className="w-4 h-4 text-[#FFE48A] drop-shadow-[0_1px_2px_rgba(24,10,4,0.9)]" />
                        <span className="mt-0.5 text-[10px] font-bold text-[#FFFDF5] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] leading-tight">
                          {slot.categoryLabel}
                        </span>
                        <span className="font-mono tabular-nums text-[9px] text-[#FFE48A]/90 [text-shadow:0_1px_2px_rgba(24,10,4,0.95)]">
                          #{slot.slotIndex + 1}
                        </span>
                      </div>
                    </button>
                  );
                }

                const meta = getCardTileMeta(slot.cardId);
                const portraitUrl = portraitUrls[slot.cardId];
                const snapshotUrl = cardSnapshots[getVoxelCardSnapshotKey(slot.cardId, false)];

                return (
                  <div
                    key={`${slot.slotIndex}-${slot.cardId}`}
                    className="group relative flex items-center justify-center w-full aspect-[17/23]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playClickSfx(settings);
                        setPreviewTarget(getCardPreviewMeta(slot.cardId!));
                      }}
                      aria-label={`${meta.name} — Click to inspect 3D model`}
                      title={`${meta.name} — Click to inspect 3D model`}
                      className="w-full h-full flex items-center justify-center p-0.5 rounded-lg bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF3D6]"
                    >
                      <VoxelCardTileVisual
                        cardId={slot.cardId}
                        snapshotUrl={snapshotUrl}
                        portraitUrl={portraitUrl}
                        costOverride={meta.cost}
                      />
                    </button>

                    {/* Translucent Quick Remove Overlay */}
                    <button
                      type="button"
                      aria-label={`Remove ${meta.name}`}
                      onClick={() => handleRemoveCard(slot.category, slot.cardId!)}
                      className="absolute top-1 left-1 z-10 w-5 h-5 rounded-full bg-[#0a0f17]/55 text-[#FFFDF5] hover:bg-[#C93B52] backdrop-blur-[2px] inline-flex items-center justify-center opacity-80 group-hover:opacity-100 cursor-pointer transition-all"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* CENTER STAGE: Open Floating 3D Voxel Card Box + West Islands + Validation */}
          <aside
            aria-label="Deck Card Box and West Islands"
            className="flex h-full min-h-0 flex-col justify-between gap-3 py-1 overflow-hidden"
          >
            {/* 3D Voxel Card Box Showcase (No CSS Panel Box) */}
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className="w-full flex items-center justify-between gap-2 text-xs font-extrabold text-[#FFFDF5] [text-shadow:0_1.5px_3px_rgba(24,10,4,0.95)]">
                <span className="inline-flex items-center gap-1.5">
                  <img
                    src={
                      validation.counts.totalCards > 0
                        ? UI_ICONS.fortuneBoxOpen
                        : UI_ICONS.fortuneBoxClosed
                    }
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 object-contain drop-shadow-[0_2px_4px_rgba(24,10,4,0.85)]"
                  />
                  Card Box
                </span>
                <span className="font-mono tabular-nums text-[#FFE48A]">
                  {validation.counts.totalCards}/30
                </span>
              </div>

              <div className="relative w-full h-[185px] xl:h-[215px]">
                <DeckCardBoxCanvas
                  cardIds={allDeckCardIds}
                  portraitUrls={portraitUrls}
                  reducedMotion={settings.reducedMotion}
                  qualityPreset={settings.qualityPreset}
                  onInspectTopCard={(cardId) => {
                    playClickSfx(settings);
                    setPreviewTarget(getCardPreviewMeta(cardId));
                  }}
                />
              </div>

              <span className="text-[10.5px] font-semibold text-[#FFF3D6] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] text-center leading-tight">
                {allDeckCardIds.length > 0
                  ? 'Click box to inspect top card'
                  : 'Add cards to fill your deck box'}
              </span>
            </div>

            {/* West Islands 3-of-5 Floating Section (No Plain HUD Box) */}
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
              <div className="space-y-2 min-h-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFFDF5] [text-shadow:0_1.5px_3px_rgba(24,10,4,0.95)]">
                    <img
                      src={UI_ICONS.dahon}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 object-contain"
                    />
                    West Islands
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSfx(settings);
                      setActiveTab('islands');
                    }}
                    className="font-mono tabular-nums text-[11px] font-extrabold text-[#FFE48A] [text-shadow:0_1px_2px_rgba(24,10,4,0.95)] hover:underline cursor-pointer"
                  >
                    {validation.counts.islands}/3 Edit
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  {draftDeck.selectedIslands.map((islIdx) => {
                    const theme = WEST_ISLAND_THEMES[islIdx];
                    return (
                      <IconBackdropButton
                        key={islIdx}
                        onClick={() => handleToggleIsland(islIdx)}
                        title={`Remove ${theme.name}`}
                        className="w-full px-3 py-1.5 min-h-[32px]"
                        contentClassName="w-full justify-between text-[11px] font-bold"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <img
                            src={ISLAND_EMBLEM_ICONS[islIdx]}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-3.5 h-3.5 object-contain shrink-0"
                          />
                          <span className="truncate">{theme.name}</span>
                        </span>
                        <X className="w-3 h-3 text-[#FFE48A] shrink-0" />
                      </IconBackdropButton>
                    );
                  })}
                  {draftDeck.selectedIslands.length === 0 && (
                    <IconBackdropButton
                      tone="muted"
                      onClick={() => {
                        playClickSfx(settings);
                        setActiveTab('islands');
                      }}
                      className="w-full py-2 min-h-[34px]"
                      contentClassName="text-[11px] font-bold"
                    >
                      Select 3 West Islands
                    </IconBackdropButton>
                  )}
                </div>
              </div>

              <div className="pt-1.5 shrink-0">
                {statusNotice ? (
                  <p
                    role="status"
                    className="text-[11px] font-bold text-[#FFE999] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98)] leading-snug"
                  >
                    {statusNotice}
                  </p>
                ) : !validation.valid && validation.issues[0] ? (
                  <div className="flex items-start gap-1.5 text-[11px] font-bold text-[#FFD09B] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98)] leading-snug">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{validation.issues[0]}</span>
                  </div>
                ) : (
                  <div className="flex items-start gap-1.5 text-[11px] font-bold text-[#B8F5D4] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98)] leading-snug">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>All 3 West Islands &amp; 30 Voxel Cards valid for Play.</span>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* RIGHT PANEL: CARDS Browser (Non-Scrolling 3x4 Grid inside HUD Notebook 2) */}
          <HudNotebookPanel
            variant="hud2"
            className="h-full min-h-0"
          >
            {/* Header + Search */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#C8945F]/70 shrink-0">
              <div className="flex items-center gap-2 shrink-0">
                <img
                  src={UI_ICONS.inventory}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 object-contain shrink-0"
                />
                <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#382115]">
                  Cards
                </h2>
              </div>

              {activeTab !== 'islands' && (
                <label className="relative flex items-center min-w-[140px] flex-1 max-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-[#8A6852] absolute left-2.5 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter cards..."
                    aria-label="Filter cards"
                    className="w-full pl-8 pr-2.5 py-1 min-h-[30px] rounded-lg crayon-input text-xs placeholder-[#96735B]"
                  />
                </label>
              )}
            </div>

            {/* Category Tabs (Icon-Backed Grid) */}
            <div
              role="tablist"
              aria-label="Deck Categories"
              className="py-2 grid grid-cols-3 gap-1.5 border-b border-[#D8B48C] shrink-0"
            >
              {TAB_ITEMS.map((tab) => {
                const count = getTabCount(tab.id);
                const complete = count === tab.quota;
                const selected = activeTab === tab.id;
                return (
                  <IconBackdropButton
                    key={tab.id}
                    role="tab"
                    aria-selected={selected}
                    data-testid={`deck-tab-${tab.id}`}
                    tone={selected ? 'gold' : 'muted'}
                    active={selected}
                    onClick={() => {
                      playClickSfx(settings);
                      setActiveTab(tab.id);
                    }}
                    className="px-2 py-1 min-h-[30px]"
                    contentClassName="w-full justify-between gap-1 text-[11px] font-bold"
                  >
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <img
                        src={tab.icon}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="w-3 h-3 object-contain shrink-0"
                      />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[10px] shrink-0 ${
                        complete ? 'text-[#B8F5D4]' : 'text-[#FFE48A]'
                      }`}
                    >
                      {count}/{tab.quota}
                    </span>
                  </IconBackdropButton>
                );
              })}
            </div>

            {/* Sub-filters for Unit Cards */}
            {activeTab === 'unit' && (
              <div className="pt-2 pb-1 flex flex-wrap items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'all', label: 'All (30)' },
                    { id: 'frontiers', label: 'Frontiers' },
                    { id: 'weavers', label: 'Weavers' },
                    { id: 'fables', label: 'Fables' },
                  ] as const
                ).map((sub) => (
                  <IconBackdropButton
                    key={sub.id}
                    tone={unitFilter === sub.id ? 'gold' : 'muted'}
                    active={unitFilter === sub.id}
                    onClick={() => {
                      playClickSfx(settings);
                      setUnitFilter(sub.id);
                    }}
                    className="px-2.5 py-1 min-h-[28px]"
                    contentClassName="text-[11px] font-bold"
                  >
                    {sub.label}
                  </IconBackdropButton>
                ))}
              </div>
            )}

            {/* Spacious Scrollable (Hidden Scrollbar) 3-Col Card Pool Grid */}
            <div className="flex-1 min-h-0 overflow-hidden pt-2 flex flex-col">
              {activeTab === 'islands' && (
                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 auto-rows-max content-start gap-2.5 pr-0.5 pb-1">
                  {WEST_ISLAND_THEMES.map((island) => {
                    const isSelected = draftDeck.selectedIslands.includes(island.index);
                    const full =
                      !isSelected &&
                      draftDeck.selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT;
                    return (
                      <div
                        key={island.index}
                        data-testid={`deck-island-card-${island.index}`}
                        className={`flex flex-col justify-between gap-1.5 w-full rounded-xl p-2 transition-all overflow-hidden ${
                          isSelected
                            ? 'ring-2 ring-[#A55734]'
                            : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={ISLAND_EMBLEM_ICONS[island.index]}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 object-contain shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[9.5px] font-mono tabular-nums font-bold text-[#7A5138] truncate">
                                Island {island.index + 1} · {island.subtitle}
                              </div>
                              <h3 className="font-display text-xs font-bold text-[#382115] truncate">
                                {island.name}
                              </h3>
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#1D6F4B] shrink-0" />}
                        </div>

                        <p className="text-[10.5px] text-[#6B4736] leading-snug line-clamp-2">
                          {ISLAND_TACTICAL_BLURBS[island.index]}
                        </p>

                        <IconBackdropButton
                          aria-pressed={isSelected}
                          tone={isSelected ? 'emerald' : full ? 'muted' : 'gold'}
                          active={isSelected}
                          onClick={() => handleToggleIsland(island.index)}
                          className="w-full min-h-[28px] px-2 py-1 shrink-0"
                          contentClassName="text-[10.5px] font-bold uppercase tracking-wider"
                        >
                          {isSelected ? 'Deselect' : full ? '3/3 Limit' : 'Select Island'}
                        </IconBackdropButton>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'unit' && (
                <div
                  data-testid="deck-cards-3x4-grid"
                  className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 sm:grid-cols-3 auto-rows-max content-start gap-2.5 sm:gap-3 pt-1 pb-2 pr-0.5"
                >
                  {pagedUnits.map((unit) => {
                    const copies = countCopiesInList(draftDeck.unitIds, unit.id);
                    const isHighlighted = copies > 0;
                    const snapshotUrl =
                      cardSnapshots[getVoxelCardSnapshotKey(unit.id, isHighlighted)] ??
                      cardSnapshots[getVoxelCardSnapshotKey(unit.id, false)];
                    return (
                      <CompactUnitPoolTile
                        key={unit.id}
                        unit={unit}
                        snapshotUrl={snapshotUrl}
                        portraitUrl={portraitUrls[unit.id]}
                        copies={copies}
                        categoryFull={draftDeck.unitIds.length >= DECK_QUOTAS.unit}
                        onAdd={() => handleAddCard('unit', unit.id)}
                        onRemove={() => handleRemoveCard('unit', unit.id)}
                        onPreview={() => {
                          playClickSfx(settings);
                          setPreviewTarget({
                            kind: 'unit',
                            id: unit.id,
                            title: unit.name,
                            subtitle: unit.subtitle,
                          });
                        }}
                      />
                    );
                  })}
                  {filteredUnits.length === 0 && (
                    <p className="text-xs text-[#6B4736] col-span-full py-12 flex items-center justify-center text-center">
                      No Unit Cards match &ldquo;{searchQuery}&rdquo;.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'mythical' && (
                <div
                  data-testid="deck-cards-3x4-grid"
                  className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 sm:grid-cols-3 auto-rows-max content-start gap-2.5 sm:gap-3 pt-1 pb-2 pr-0.5"
                >
                  {pagedMythics.map((hero) => {
                    const profile = getUnitTacticalProfile(hero.id, 'allies');
                    const isSelected = draftDeck.mythicalIds.includes(hero.id);
                    const full =
                      !isSelected &&
                      draftDeck.mythicalIds.length >= DECK_QUOTAS.mythical;
                    const snapshotUrl =
                      cardSnapshots[getVoxelCardSnapshotKey(hero.id, isSelected)] ??
                      cardSnapshots[getVoxelCardSnapshotKey(hero.id, false)];
                    return (
                      <div
                        key={hero.id}
                        data-testid={`deck-mythic-card-${hero.id}`}
                        className="group relative w-full aspect-[17/23] select-none"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playClickSfx(settings);
                            setPreviewTarget({
                              kind: 'mythic',
                              id: hero.id,
                              title: hero.name,
                              subtitle: hero.title,
                            });
                          }}
                          aria-label={`${hero.name} — Inspect 3D model`}
                          title={`${hero.name} — Inspect 3D model`}
                          className="w-full h-full flex items-center justify-center bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
                        >
                          <VoxelCardTileVisual
                            cardId={hero.id}
                            snapshotUrl={snapshotUrl}
                            portraitUrl={portraitUrls[hero.id]}
                            highlighted={isSelected}
                            costOverride={profile.stats.cost}
                          />
                        </button>

                        {isSelected ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveCard('mythical', hero.id)}
                            className="absolute inset-x-2 bottom-1.5 z-10 min-h-[26px] rounded-md bg-[#12422d]/82 hover:bg-[#9e243b]/88 text-[#D3FDE7] hover:text-white text-[10.5px] font-extrabold tracking-wide backdrop-blur-[2px] cursor-pointer transition-colors"
                          >
                            Selected
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => handleAddCard('mythical', hero.id)}
                            className="absolute inset-x-2 bottom-1.5 z-10 min-h-[26px] rounded-md bg-[#080c12]/76 hover:bg-[#F6BA49]/92 text-[#FFE48A] hover:text-[#2A180F] text-[10.5px] font-extrabold tracking-wide backdrop-blur-[2px] disabled:opacity-45 disabled:hover:bg-[#080c12]/76 disabled:hover:text-[#FFE48A] disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            {full ? '3/3 Limit' : 'Add'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'maker' && (
                <div
                  data-testid="deck-cards-3x4-grid"
                  className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 sm:grid-cols-3 auto-rows-max content-start gap-2.5 sm:gap-3 pt-1 pb-2 pr-0.5"
                >
                  {pagedMakers.map((maker) => {
                    const copies = countCopiesInList(draftDeck.makerIds, maker.id);
                    const isHighlighted = copies > 0;
                    const snapshotUrl =
                      cardSnapshots[getVoxelCardSnapshotKey(maker.id, isHighlighted)] ??
                      cardSnapshots[getVoxelCardSnapshotKey(maker.id, false)];
                    return (
                      <CompactUnitPoolTile
                        key={maker.id}
                        unit={maker}
                        snapshotUrl={snapshotUrl}
                        portraitUrl={portraitUrls[maker.id]}
                        copies={copies}
                        categoryFull={draftDeck.makerIds.length >= DECK_QUOTAS.maker}
                        onAdd={() => handleAddCard('maker', maker.id)}
                        onRemove={() => handleRemoveCard('maker', maker.id)}
                        onPreview={() => {
                          playClickSfx(settings);
                          const profile = getUnitTacticalProfile(maker.id, 'allies');
                          setPreviewTarget({
                            kind: 'unit',
                            id: maker.id,
                            title: profile.building
                              ? `${maker.name} & ${profile.building.name}`
                              : maker.name,
                            subtitle: profile.building
                              ? `${profile.building.passiveName} · ${profile.building.targeting}`
                              : maker.subtitle,
                          });
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {(activeTab === 'tool' || activeTab === 'food') && (
                <div
                  data-testid="deck-cards-3x4-grid"
                  className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 sm:grid-cols-3 auto-rows-max content-start gap-2.5 sm:gap-3 pt-1 pb-2 pr-0.5"
                >
                  {pagedSpecials.map((card) => {
                    const list =
                      activeTab === 'tool' ? draftDeck.toolIds : draftDeck.foodIds;
                    const copies = countCopiesInList(list, card.id);
                    const isHighlighted = copies > 0;
                    const categoryFull = list.length >= DECK_QUOTAS[activeTab];
                    const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;
                    const snapshotUrl =
                      cardSnapshots[
                        getVoxelCardSnapshotKey(card.id as BattleCardId, isHighlighted)
                      ] ??
                      cardSnapshots[getVoxelCardSnapshotKey(card.id as BattleCardId, false)];

                    return (
                      <div
                        key={card.id}
                        data-testid={`deck-special-card-${card.id}`}
                        className="group relative w-full aspect-[17/23] select-none"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playClickSfx(settings);
                            setPreviewTarget({
                              kind: 'equipment',
                              id: card.id as EquipmentCardId,
                              title: card.name,
                              subtitle: `${card.subtitle} · ${card.cost} Pearls`,
                              effectLine: card.effectLine,
                              compatibilityLabel: card.compatibilityLabel,
                            });
                          }}
                          aria-label={`${card.name} — Inspect 3D model`}
                          title={`${card.name} — Inspect 3D model`}
                          className="w-full h-full flex items-center justify-center bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
                        >
                          <VoxelCardTileVisual
                            cardId={card.id as BattleCardId}
                            snapshotUrl={snapshotUrl}
                            portraitUrl={portraitUrls[card.id]}
                            highlighted={isHighlighted}
                            costOverride={card.cost}
                          />
                        </button>

                        <div className="absolute inset-x-2 bottom-1.5 z-10 flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-md bg-gradient-to-t from-[#080c12]/88 via-[#080c12]/65 to-[#080c12]/30 backdrop-blur-[2px]">
                          <button
                            type="button"
                            aria-label={`Remove ${card.name}`}
                            disabled={copies === 0}
                            onClick={() => handleRemoveCard(activeTab, card.id)}
                            className="inline-flex items-center justify-center w-6 h-6 rounded bg-transparent text-[#FFFDF5] hover:bg-[#DF5B70]/75 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono tabular-nums text-[11px] font-extrabold text-[#FFE48A] drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
                            {copies}/{DECK_MAX_CARD_COPIES}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add ${card.name}`}
                            disabled={!canAdd}
                            onClick={() => handleAddCard(activeTab, card.id)}
                            className="inline-flex items-center justify-center w-6 h-6 rounded bg-transparent text-[#FFE48A] hover:bg-[#F6BA49]/90 hover:text-[#2A180F] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {totalPoolPages > 1 && (
                <div className="pt-2 mt-2 border-t border-[#D8B48C] flex items-center justify-between gap-2 shrink-0">
                  <IconBackdropButton
                    disabled={safePoolPage === 0}
                    onClick={() => {
                      playClickSfx(settings);
                      setPoolPage((p) => Math.max(0, p - 1));
                    }}
                    className="px-3 py-1 min-h-[28px]"
                    contentClassName="text-[11px] font-bold"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev Page
                  </IconBackdropButton>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-[#6B4736]">
                    Page {safePoolPage + 1} / {totalPoolPages}
                  </span>
                  <IconBackdropButton
                    disabled={safePoolPage >= totalPoolPages - 1}
                    onClick={() => {
                      playClickSfx(settings);
                      setPoolPage((p) => Math.min(totalPoolPages - 1, p + 1));
                    }}
                    className="px-3 py-1 min-h-[28px]"
                    contentClassName="text-[11px] font-bold"
                  >
                    Next Page
                    <ChevronRight className="w-3.5 h-3.5" />
                  </IconBackdropButton>
                </div>
              )}
            </div>
          </HudNotebookPanel>
        </div>
      </main>

      {/* Optional 3D Model Preview Modal */}
      {previewTarget && (
        <StorybookModal
          title={previewTarget.title}
          subtitle={previewTarget.subtitle}
          iconSrc={UI_ICONS.recipes}
          size="md"
          zIndexClass="z-50"
          closeIcon="close"
          closeLabel="Close"
          bodyClassName="p-0"
          settings={settings}
          onClose={() => setPreviewTarget(null)}
          footer={
            previewTarget.kind === 'equipment' ? (
              <div className="px-4 py-3 border-t-2 border-[#E5C6A4] bg-[#FFF5DC] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                <span className="text-[#7A421D] font-bold">{previewTarget.effectLine}</span>
                <span className="text-[#1D6F4B] font-mono font-bold">
                  {previewTarget.compatibilityLabel}
                </span>
              </div>
            ) : undefined
          }
        >
          <div className="h-[340px] w-full bg-gradient-to-b from-[#F4E3C3] via-[#EAD2A8] to-[#DFBE8F]">
            <UnitShowcaseCanvas
              unitId={previewTarget.kind === 'unit' ? previewTarget.id : undefined}
              mythicId={previewTarget.kind === 'mythic' ? previewTarget.id : undefined}
              equipmentId={previewTarget.kind === 'equipment' ? previewTarget.id : undefined}
              faction="allies"
              animationState="idle"
              animRestartSignal={0}
              autoRotate={!settings.reducedMotion}
              reducedMotion={settings.reducedMotion}
              resetViewSignal={0}
              transparentStage={true}
              qualityPreset={settings.qualityPreset}
            />
          </div>
        </StorybookModal>
      )}
    </div>
  );
};

interface CompactUnitPoolTileProps {
  unit: UnitDefinition;
  snapshotUrl?: string;
  portraitUrl?: string;
  copies: number;
  categoryFull: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onPreview: () => void;
}

const CompactUnitPoolTile: React.FC<CompactUnitPoolTileProps> = ({
  unit,
  snapshotUrl,
  portraitUrl,
  copies,
  categoryFull,
  onAdd,
  onRemove,
  onPreview,
}) => {
  const profile = getUnitTacticalProfile(unit.id, 'allies');
  const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;

  return (
    <div
      data-testid={`deck-unit-card-${unit.id}`}
      className="group relative w-full aspect-[17/23] select-none"
    >
      <button
        type="button"
        onClick={onPreview}
        aria-label={`${unit.name} — Inspect 3D model`}
        title={`${unit.name} — Inspect 3D model`}
        className="w-full h-full flex items-center justify-center bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A4E22]"
      >
        <VoxelCardTileVisual
          cardId={unit.id}
          snapshotUrl={snapshotUrl}
          portraitUrl={portraitUrl}
          highlighted={copies > 0}
          costOverride={profile.stats.cost}
        />
      </button>

      {/* Subtle Top-Left Inspect Overlay */}
      <button
        type="button"
        aria-label={`Inspect ${unit.name} 3D model`}
        onClick={onPreview}
        className="absolute top-1.5 left-1.5 z-10 w-6 h-6 rounded-full bg-[#0a0f17]/45 hover:bg-[#0a0f17]/80 text-[#FFFDF5] backdrop-blur-[2px] inline-flex items-center justify-center opacity-70 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer transition-opacity"
      >
        <Eye className="w-3 h-3" />
      </button>

      {/* Translucent Bottom Overlay Controls (No Plain Button Backgrounds) */}
      <div className="absolute inset-x-2 bottom-1.5 z-10 flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-md bg-gradient-to-t from-[#080c12]/88 via-[#080c12]/65 to-[#080c12]/30 backdrop-blur-[2px]">
        <button
          type="button"
          aria-label={`Remove ${unit.name}`}
          disabled={copies === 0}
          onClick={onRemove}
          className="inline-flex items-center justify-center w-6 h-6 rounded bg-transparent text-[#FFFDF5] hover:bg-[#DF5B70]/75 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <Minus className="w-3 h-3" />
        </button>

        <span className="font-mono tabular-nums text-[11px] font-extrabold text-[#FFE48A] drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
          {copies}/{DECK_MAX_CARD_COPIES}
        </span>

        <button
          type="button"
          aria-label={`Add ${unit.name}`}
          disabled={!canAdd}
          onClick={onAdd}
          className="inline-flex items-center justify-center w-6 h-6 rounded bg-transparent text-[#FFE48A] hover:bg-[#F6BA49]/90 hover:text-[#2A180F] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
