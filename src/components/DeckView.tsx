import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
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
  getSpecialCardDefinition,
  removeCardFromDeck,
  toggleDeckIsland,
  validatePlayerDeck,
  type DeckCardCategory,
  type PlayerDeckConfig,
  type SpecialCardDefinition,
} from '../game/deck';
import type { BattleCardId, EquipmentCardId } from '../game/equipment';
import {
  MYTHIC_HERO_DEFINITIONS,
  type MythicHeroId,
} from '../game/mythicHeroes';
import type { GameSettings } from '../game/types';
import {
  UNIT_CLASSES,
  getUnitDefinition,
  type UnitClassId,
  type UnitDefinition,
  type UnitId,
} from '../game/units';
import { getUnitTacticalProfile } from '../game/unitTacticalCodex';
import { UI_ICONS } from '../game/uiIcons';
import { getBattleCardClassKey, getVoxelCardStyle } from '../game/voxelCard';
import {
  WEST_ISLAND_THEMES,
  type IslandSlotIndex,
} from '../game/voxelWorld';
import { DeckCardBoxCanvas } from './DeckCardBoxCanvas';
import { HudNotebookPanel } from './HudNotebookPanel';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';
import { useBattleCardPortraits } from './useBattleCardPortraits';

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

const ISLAND_ICONS: Record<IslandSlotIndex, string> = {
  0: UI_ICONS.dambana,
  1: UI_ICONS.kayanuhan,
  2: UI_ICONS.katubigan,
  3: UI_ICONS.pamayanan,
  4: UI_ICONS.aliwanan,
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

type PreviewTarget =
  | { kind: 'unit'; id: UnitId; title: string; subtitle: string }
  | { kind: 'mythic'; id: MythicHeroId; title: string; subtitle: string }
  | {
      kind: 'equipment';
      id: EquipmentCardId;
      title: string;
      subtitle: string;
      effectLine: string;
      compatibilityLabel: string;
    };

interface DeckGridSlot {
  slotIndex: number;
  category: DeckCardCategory;
  categoryLabel: string;
  cardId: BattleCardId | null;
}

function getPreviewForCardId(cardId: BattleCardId): PreviewTarget {
  const toolDef = getSpecialCardDefinition('tool', cardId);
  if (toolDef) {
    return {
      kind: 'equipment',
      id: toolDef.id,
      title: toolDef.name,
      subtitle: `${toolDef.subtitle} · ${toolDef.cost} Pearls`,
      effectLine: toolDef.effectLine,
      compatibilityLabel: toolDef.compatibilityLabel,
    };
  }
  const foodDef = getSpecialCardDefinition('food', cardId);
  if (foodDef) {
    return {
      kind: 'equipment',
      id: foodDef.id,
      title: foodDef.name,
      subtitle: `${foodDef.subtitle} · ${foodDef.cost} Pearls`,
      effectLine: foodDef.effectLine,
      compatibilityLabel: foodDef.compatibilityLabel,
    };
  }
  const mythicDef = MYTHIC_HERO_DEFINITIONS.find((m) => m.id === cardId);
  if (mythicDef) {
    return {
      kind: 'mythic',
      id: mythicDef.id,
      title: mythicDef.name,
      subtitle: mythicDef.title,
    };
  }
  const unitDef = getUnitDefinition(cardId as UnitId);
  const profile = getUnitTacticalProfile(unitDef.id, 'allies');
  return {
    kind: 'unit',
    id: unitDef.id,
    title: profile.building ? `${unitDef.name} & ${profile.building.name}` : unitDef.name,
    subtitle: profile.building
      ? `${profile.building.passiveName} · ${profile.building.targeting}`
      : unitDef.subtitle,
  };
}

function getCardMetaDisplay(cardId: BattleCardId): {
  name: string;
  cost: number;
  icon: string;
} {
  const toolDef = getSpecialCardDefinition('tool', cardId);
  if (toolDef) {
    return { name: toolDef.name, cost: toolDef.cost, icon: UI_ICONS.settings };
  }
  const foodDef = getSpecialCardDefinition('food', cardId);
  if (foodDef) {
    return { name: foodDef.name, cost: foodDef.cost, icon: UI_ICONS.canteen };
  }
  const mythicDef = MYTHIC_HERO_DEFINITIONS.find((m) => m.id === cardId);
  if (mythicDef) {
    const profile = getUnitTacticalProfile(mythicDef.id, 'allies');
    return { name: mythicDef.name, cost: profile.stats.cost, icon: UI_ICONS.tarotRare };
  }
  const unitDef = getUnitDefinition(cardId as UnitId);
  const profile = getUnitTacticalProfile(unitDef.id, 'allies');
  const icon =
    unitDef.unitClass === 'makers'
      ? UI_ICONS.crafting
      : unitDef.unitClass === 'frontiers'
        ? UI_ICONS.shield
        : unitDef.unitClass === 'weavers'
          ? UI_ICONS.talino
          : UI_ICONS.dahon;
  return { name: unitDef.name, cost: profile.stats.cost, icon };
}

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
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  const validation = useMemo(() => validatePlayerDeck(draftDeck), [draftDeck]);
  const isDirty = useMemo(
    () => JSON.stringify(draftDeck) !== JSON.stringify(deck),
    [draftDeck, deck]
  );

  const allCardIdsForPortraits = useMemo<readonly BattleCardId[]>(() => {
    const ids: BattleCardId[] = [];
    for (const u of DECK_ELIGIBLE_UNITS) ids.push(u.id);
    for (const m of DECK_MAKER_UNITS) ids.push(m.id);
    for (const h of MYTHIC_HERO_DEFINITIONS) ids.push(h.id);
    for (const t of TOOL_CARDS) ids.push(t.id);
    for (const f of FOOD_CARDS) ids.push(f.id);
    return ids;
  }, []);

  const portraitUrls = useBattleCardPortraits(allCardIdsForPortraits);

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
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1260px] h-[min(90dvh,790px)] flex flex-col gap-3 text-[#382115]"
      >
        {/* Top Row: Circular X Close Button + DECK Badge + Actions */}
        <header className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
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

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl storybook-overlay-header border-2 border-[#8A4E24] shadow-[0_3px_0_rgba(122,68,30,0.3)]">
              <img
                src={UI_ICONS.crafting}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-5 h-5 object-contain shrink-0"
              />
              <h1
                id="deck-builder-title"
                className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-[#382115] whitespace-nowrap"
              >
                Deck
              </h1>
              <span className="font-mono tabular-nums text-xs font-extrabold text-[#5C3110] whitespace-nowrap">
                {validation.counts.totalCards}/{DECK_TOTAL_CARDS}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-[#FFF9EC]/95 border-2 border-[#8A4E24] shadow-[0_3px_0_rgba(122,68,30,0.22)]">
            <button
              type="button"
              onClick={handleAutoFill}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <img
                src={UI_ICONS.talino}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-3.5 h-3.5 object-contain"
              />
              Auto-Fill
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleClearDeck}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 border-[#D45B6E] bg-[#FFE6EA] text-xs font-bold text-[#7A1E2E] hover:bg-[#FFD6DD] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
            <button
              type="button"
              data-testid="save-deck-btn"
              onClick={handleSave}
              className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                validation.valid
                  ? 'crayon-btn-primary'
                  : 'crayon-btn-secondary text-[#8A6852]'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {isDirty ? 'Save Deck' : 'Saved'}
            </button>
          </div>
        </header>

        {/* Main Split Matching Sketch: Left DECK (5x6 Grid + Voxel Card Box) | Right CARDS (3-Col Pool Notebook) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.22fr_0.98fr] gap-3.5 items-stretch overflow-y-auto lg:overflow-hidden">
          {/* LEFT PANEL: 5x6 Deck Slots + Interactive 3D Voxel Card Box + West Islands */}
          <HudNotebookPanel
            variant="hud1"
            className="min-h-[320px] lg:h-full"
          >
            {/* Top Bar: 3D Voxel Card Box + West Islands & Validation Status */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 pb-2.5 border-b-2 border-[#C8945F]/70 shrink-0">
              {/* Live 3D Voxel Card Box Container */}
              <div className="relative w-[132px] h-[98px] rounded-xl bg-gradient-to-b from-[#2B1B12]/12 via-[#FFF6DC]/55 to-[#C69163]/28 border-2 border-[#8A4E24]/75 shadow-inner shrink-0 overflow-hidden">
                <DeckCardBoxCanvas
                  cardIds={allDeckCardIds}
                  portraitUrls={portraitUrls}
                  reducedMotion={settings.reducedMotion}
                  qualityPreset={settings.qualityPreset}
                  onInspectTopCard={(cardId) => {
                    playClickSfx(settings);
                    setPreviewTarget(getPreviewForCardId(cardId));
                  }}
                />
                <span className="pointer-events-none absolute bottom-1 right-1.5 font-mono tabular-nums text-[9.5px] font-black text-[#FFFDF5] bg-[#382115]/80 px-1.5 py-0.5 rounded">
                  Box {validation.counts.totalCards}/30
                </span>
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <img
                      src={
                        validation.counts.totalCards > 0
                          ? UI_ICONS.fortuneBoxOpen
                          : UI_ICONS.fortuneBoxClosed
                      }
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 object-contain"
                    />
                    <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#382115]">
                      Deck Slots (5×6)
                    </span>
                  </div>
                  <span
                    className={`text-xs font-extrabold ${
                      validation.valid ? 'text-[#1D6F4B]' : 'text-[#9A4E22]'
                    }`}
                  >
                    {validation.valid ? 'Deck Ready' : `${validation.counts.totalCards}/30 Filled`}
                  </span>
                </div>

                {/* West Islands 3-of-5 Strip */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSfx(settings);
                      setActiveTab('islands');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFDF5] border border-[#C69163] text-[11px] font-bold text-[#382115] hover:bg-[#FFEEC0] cursor-pointer"
                  >
                    <img
                      src={UI_ICONS.dahon}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain"
                    />
                    Islands {validation.counts.islands}/3:
                  </button>
                  {draftDeck.selectedIslands.map((islIdx) => {
                    const theme = WEST_ISLAND_THEMES[islIdx];
                    return (
                      <button
                        key={islIdx}
                        type="button"
                        onClick={() => handleToggleIsland(islIdx)}
                        title={`Remove ${theme.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFF0C7] border border-[#A55734] text-[11px] font-bold text-[#382115] hover:bg-[#FFE6EA] hover:border-[#C93B52] cursor-pointer"
                      >
                        <img
                          src={ISLAND_ICONS[islIdx]}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 object-contain"
                        />
                        {theme.name}
                        <X className="w-3 h-3 text-[#7A5138]" />
                      </button>
                    );
                  })}
                </div>

                {statusNotice ? (
                  <div
                    role="status"
                    className="rounded-lg border border-[#C88844] bg-[#FFF2C9] px-2.5 py-1 text-[11px] font-semibold text-[#5C3110] truncate"
                  >
                    {statusNotice}
                  </div>
                ) : !validation.valid && validation.issues[0] ? (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9A4E22] truncate">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{validation.issues[0]}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1D6F4B]">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>All 3 West Islands &amp; 30 Voxel Cards valid for Play.</span>
                  </div>
                )}
              </div>
            </div>

            {/* 5 Columns x 6 Rows = 30 Card Slots */}
            <div
              data-testid="deck-5x6-grid"
              className="flex-1 min-h-0 overflow-y-auto pt-2.5 pr-1 grid grid-cols-5 gap-2 content-start"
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
                      className="flex flex-col items-center justify-center aspect-[3/4] rounded-xl border-2 border-dashed border-[#C69163] bg-[#FFF9E6]/65 hover:bg-[#FFEEC0]/70 hover:border-[#8A4E24] p-1 text-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#9A6842]" />
                      <span className="mt-0.5 text-[9.5px] font-bold text-[#7A5138] leading-tight">
                        {slot.categoryLabel}
                      </span>
                      <span className="font-mono tabular-nums text-[8.5px] text-[#9A7A5E]">
                        #{slot.slotIndex + 1}
                      </span>
                    </button>
                  );
                }

                const cardKey = getBattleCardClassKey(slot.cardId);
                const cardStyle = getVoxelCardStyle(cardKey);
                const meta = getCardMetaDisplay(slot.cardId);
                const portraitUrl = portraitUrls[slot.cardId];

                return (
                  <div
                    key={`${slot.slotIndex}-${slot.cardId}`}
                    className="group relative flex flex-col justify-between aspect-[3/4] rounded-xl border-2 p-1 overflow-hidden transition-transform hover:-translate-y-0.5 shadow-[0_2px_0_rgba(32,16,8,0.28)]"
                    style={{
                      borderColor: cardStyle.borderCss,
                      background: `linear-gradient(180deg, ${cardStyle.topBgCss} 0%, ${cardStyle.bottomBgCss} 100%)`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playClickSfx(settings);
                        setPreviewTarget(getPreviewForCardId(slot.cardId!));
                      }}
                      title={`${meta.name} — Click to inspect 3D model`}
                      className="flex-1 min-h-0 w-full flex flex-col items-center justify-between cursor-pointer text-left"
                    >
                      <div className="w-full flex-1 min-h-0 rounded-lg overflow-hidden bg-[#101824]/45 flex items-center justify-center">
                        {portraitUrl ? (
                          <img
                            src={portraitUrl}
                            alt={meta.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <img
                            src={meta.icon}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 object-contain"
                          />
                        )}
                      </div>
                      <span className="mt-0.5 w-full text-center font-display text-[9.5px] font-bold text-[#FFFDF5] leading-tight truncate px-0.5">
                        {meta.name}
                      </span>
                    </button>

                    {/* Cost Corner */}
                    <span className="pointer-events-none absolute top-1 right-1 px-1 py-0.5 rounded bg-[#101824]/90 border border-[#D4A853] font-mono tabular-nums text-[8.5px] font-extrabold text-[#FFE48A] leading-none">
                      {meta.cost}
                    </span>

                    {/* Quick Remove Button */}
                    <button
                      type="button"
                      aria-label={`Remove ${meta.name}`}
                      onClick={() => handleRemoveCard(slot.category, slot.cardId!)}
                      className="absolute top-1 left-1 w-4 h-4 rounded-full bg-[#382115]/90 text-[#FFFDF5] border border-[#FFFDF5]/50 hover:bg-[#C93B52] inline-flex items-center justify-center opacity-85 group-hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </HudNotebookPanel>

          {/* RIGHT PANEL: CARDS Browser (3-Column Grid inside HUD Notebook 2) */}
          <HudNotebookPanel
            variant="hud2"
            className="min-h-[320px] lg:h-full"
          >
            {/* Header + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[#C8945F]/70 shrink-0">
              <div className="flex items-center gap-2">
                <img
                  src={UI_ICONS.inventory}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-contain shrink-0"
                />
                <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#382115]">
                  Cards
                </h2>
              </div>

              {activeTab !== 'islands' && (
                <label className="relative flex items-center min-w-[140px] flex-1 max-w-[210px]">
                  <Search className="w-3.5 h-3.5 text-[#8A6852] absolute left-2.5 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter cards..."
                    aria-label="Filter cards"
                    className="w-full pl-8 pr-2 py-1 min-h-[30px] rounded-lg crayon-input text-xs placeholder-[#96735B]"
                  />
                </label>
              )}
            </div>

            {/* Category Tabs */}
            <div
              role="tablist"
              aria-label="Deck Categories"
              className="py-2 flex flex-wrap items-center gap-1 border-b border-[#D8B48C] shrink-0"
            >
              {TAB_ITEMS.map((tab) => {
                const count = getTabCount(tab.id);
                const complete = count === tab.quota;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`deck-tab-${tab.id}`}
                    onClick={() => {
                      playClickSfx(settings);
                      setActiveTab(tab.id);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#FFEEC0] border-[#A55734] text-[#382115] shadow-xs'
                        : 'border-transparent bg-[#FFFDF5]/70 text-[#6B4736] hover:text-[#382115] hover:bg-[#FFF5DC]'
                    }`}
                  >
                    <img
                      src={tab.icon}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain shrink-0"
                    />
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono tabular-nums text-[10px] ${
                        complete ? 'text-[#1D6F4B]' : 'text-[#9A4E22]'
                      }`}
                    >
                      {count}/{tab.quota}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Sub-filters for Unit Cards */}
            {activeTab === 'unit' && (
              <div className="pt-2 pb-1 flex flex-wrap items-center gap-1 shrink-0">
                {(
                  [
                    { id: 'all', label: 'All (30)' },
                    { id: 'frontiers', label: 'Frontiers' },
                    { id: 'weavers', label: 'Weavers' },
                    { id: 'fables', label: 'Fables' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      playClickSfx(settings);
                      setUnitFilter(sub.id);
                    }}
                    className={`px-2.5 py-1 min-h-[28px] rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      unitFilter === sub.id
                        ? 'bg-[#F6BA49] border-[#8A4E24] text-[#321A0D]'
                        : 'bg-[#FFFDF5] border-[#D8B48C] text-[#6B4736] hover:text-[#382115]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}

            {/* Scrollable 3-Column Card Browser */}
            <div className="flex-1 min-h-0 overflow-y-auto pt-2 pr-1">
              {activeTab === 'islands' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {WEST_ISLAND_THEMES.map((island) => {
                    const isSelected = draftDeck.selectedIslands.includes(island.index);
                    const full =
                      !isSelected &&
                      draftDeck.selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT;
                    return (
                      <div
                        key={island.index}
                        data-testid={`deck-island-card-${island.index}`}
                        className={`flex flex-col justify-between gap-2 rounded-xl border-2 p-3 transition-colors ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_2px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={ISLAND_ICONS[island.index]}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 object-contain shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono tabular-nums font-bold text-[#7A5138] truncate">
                                Island {island.index + 1} · {island.subtitle}
                              </div>
                              <h3 className="font-display text-sm font-bold text-[#382115] truncate">
                                {island.name}
                              </h3>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#1D6F4B] shrink-0" />}
                        </div>

                        <p className="text-[11px] text-[#6B4736] leading-snug">
                          {ISLAND_TACTICAL_BLURBS[island.index]}
                        </p>

                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleToggleIsland(island.index)}
                          className={`w-full min-h-[34px] rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            isSelected
                              ? 'crayon-btn-secondary text-[#7A421D]'
                              : full
                                ? 'border border-[#D8B48C] bg-[#F6EAD2] text-[#8A6852]'
                                : 'crayon-btn-primary'
                          }`}
                        >
                          {isSelected ? 'Deselect' : full ? '3/3 Limit' : 'Select Island'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'unit' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredUnits.map((unit) => (
                    <CompactUnitPoolTile
                      key={unit.id}
                      unit={unit}
                      portraitUrl={portraitUrls[unit.id]}
                      copies={countCopiesInList(draftDeck.unitIds, unit.id)}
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
                  ))}
                  {filteredUnits.length === 0 && (
                    <p className="text-xs text-[#6B4736] col-span-full py-8 text-center">
                      No Unit Cards match &ldquo;{searchQuery}&rdquo;.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'mythical' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredMythics.map((hero) => {
                    const profile = getUnitTacticalProfile(hero.id, 'allies');
                    const isSelected = draftDeck.mythicalIds.includes(hero.id);
                    const full =
                      !isSelected &&
                      draftDeck.mythicalIds.length >= DECK_QUOTAS.mythical;
                    const portraitUrl = portraitUrls[hero.id];
                    const style = getVoxelCardStyle('mythic');
                    return (
                      <div
                        key={hero.id}
                        data-testid={`deck-mythic-card-${hero.id}`}
                        className={`flex flex-col justify-between gap-1.5 rounded-xl border-2 p-2 transition-colors ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_2px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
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
                          className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-[#8A4E24]/30 cursor-pointer flex items-center justify-center"
                          style={{
                            background: `linear-gradient(180deg, ${style.topBgCss}28 0%, #FFF7E0 100%)`,
                          }}
                        >
                          {portraitUrl ? (
                            <img
                              src={portraitUrl}
                              alt={hero.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <img
                              src={UI_ICONS.tarotRare}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 object-contain"
                            />
                          )}
                          <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-[#FFFDF5]/95 border border-[#C69163] font-mono tabular-nums text-[9px] font-black text-[#9A4E22]">
                            {profile.stats.cost}P
                          </span>
                        </button>

                        <div className="min-w-0">
                          <h3 className="font-display text-xs font-bold text-[#382115] truncate">
                            {hero.name}
                          </h3>
                          <p className="text-[10px] text-[#6B4736] truncate">{profile.roleTag}</p>
                        </div>

                        {isSelected ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveCard('mythical', hero.id)}
                            className="w-full min-h-[28px] rounded-lg border border-[#4EA87E] bg-[#DFF6EA] text-[10.5px] font-bold text-[#175438] hover:border-[#D45B6E] hover:bg-[#FFE6EA] hover:text-[#7A1E2E] cursor-pointer"
                          >
                            Selected (Remove)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => handleAddCard('mythical', hero.id)}
                            className="w-full min-h-[28px] rounded-lg crayon-btn-primary text-[10.5px] font-bold disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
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
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredMakers.map((maker) => (
                    <CompactUnitPoolTile
                      key={maker.id}
                      unit={maker}
                      portraitUrl={portraitUrls[maker.id]}
                      copies={countCopiesInList(draftDeck.makerIds, maker.id)}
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
                  ))}
                </div>
              )}

              {(activeTab === 'tool' || activeTab === 'food') && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredSpecials.map((card) => {
                    const list =
                      activeTab === 'tool' ? draftDeck.toolIds : draftDeck.foodIds;
                    const copies = countCopiesInList(list, card.id);
                    const categoryFull = list.length >= DECK_QUOTAS[activeTab];
                    const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;
                    const portraitUrl = portraitUrls[card.id];
                    const style = getVoxelCardStyle(card.category);

                    return (
                      <div
                        key={card.id}
                        data-testid={`deck-special-card-${card.id}`}
                        className={`flex flex-col justify-between gap-1.5 rounded-xl border-2 p-2 transition-colors ${
                          copies > 0
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_2px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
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
                          className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-[#8A4E24]/30 cursor-pointer flex items-center justify-center"
                          style={{
                            background: `linear-gradient(180deg, ${style.topBgCss}22 0%, #FFF7E0 100%)`,
                          }}
                        >
                          {portraitUrl ? (
                            <img
                              src={portraitUrl}
                              alt={card.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <img
                              src={card.category === 'tool' ? UI_ICONS.settings : UI_ICONS.canteen}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 object-contain"
                            />
                          )}
                          <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-[#FFFDF5]/95 border border-[#C69163] font-mono tabular-nums text-[9px] font-black text-[#9A4E22]">
                            {card.cost}P
                          </span>
                        </button>

                        <div className="min-w-0">
                          <h3 className="font-display text-xs font-bold text-[#382115] truncate">
                            {card.name}
                          </h3>
                          <p className="text-[10px] font-semibold text-[#7A421D] truncate">
                            {card.effectLine}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <span className="font-mono tabular-nums text-[10.5px] font-bold text-[#6B4736]">
                            <strong className="text-[#382115]">{copies}</strong>/{DECK_MAX_CARD_COPIES}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Remove ${card.name}`}
                              disabled={copies === 0}
                              onClick={() => handleRemoveCard(activeTab, card.id)}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#D8B48C] bg-[#FFFDF5] text-[#382115] hover:border-[#D45B6E] hover:bg-[#FFE6EA] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Add ${card.name}`}
                              disabled={!canAdd}
                              onClick={() => handleAddCard(activeTab, card.id)}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg crayon-btn-primary disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </HudNotebookPanel>
        </div>
      </main>

      {/* Optional 3D Model Preview Modal */}
      {previewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`3D preview for ${previewTarget.title}`}
          onClick={(e) => {
            e.stopPropagation();
            playClickSfx(settings);
            setPreviewTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#382115]/55 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl crayon-paper overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b-2 border-[#E5C6A4]">
              <div className="flex items-center gap-2.5">
                <img
                  src={UI_ICONS.recipes}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 object-contain"
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#382115]">
                    {previewTarget.title}
                  </h2>
                  <p className="text-xs text-[#6B4736]">{previewTarget.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close 3D preview"
                onClick={() => {
                  playClickSfx(settings);
                  setPreviewTarget(null);
                }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl crayon-btn-secondary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[340px] w-full bg-[#0B0E13]">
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
                qualityPreset={settings.qualityPreset}
              />
            </div>
            {previewTarget.kind === 'equipment' && (
              <div className="px-4 py-3 border-t-2 border-[#E5C6A4] bg-[#FFF5DC] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#7A421D] font-bold">{previewTarget.effectLine}</span>
                <span className="text-[#1D6F4B] font-mono font-bold">
                  {previewTarget.compatibilityLabel}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface CompactUnitPoolTileProps {
  unit: UnitDefinition;
  portraitUrl?: string;
  copies: number;
  categoryFull: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onPreview: () => void;
}

const CompactUnitPoolTile: React.FC<CompactUnitPoolTileProps> = ({
  unit,
  portraitUrl,
  copies,
  categoryFull,
  onAdd,
  onRemove,
  onPreview,
}) => {
  const profile = getUnitTacticalProfile(unit.id, 'allies');
  const classInfo = UNIT_CLASSES[unit.unitClass as UnitClassId];
  const style = getVoxelCardStyle(unit.unitClass);
  const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;

  return (
    <div
      data-testid={`deck-unit-card-${unit.id}`}
      className={`flex flex-col justify-between gap-1.5 rounded-xl border-2 p-2 transition-colors ${
        copies > 0
          ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_2px_0_rgba(165,87,52,0.2)]'
          : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
      }`}
    >
      <button
        type="button"
        onClick={onPreview}
        title={`${unit.name} — Inspect 3D model`}
        className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-[#8A4E24]/30 cursor-pointer flex items-center justify-center"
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
            src={
              unit.unitClass === 'makers'
                ? UI_ICONS.crafting
                : unit.unitClass === 'frontiers'
                  ? UI_ICONS.shield
                  : unit.unitClass === 'weavers'
                    ? UI_ICONS.talino
                    : UI_ICONS.dahon
            }
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-7 h-7 object-contain"
          />
        )}
        <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-[#FFFDF5]/95 border border-[#C69163] font-mono tabular-nums text-[9px] font-black text-[#9A4E22]">
          {profile.stats.cost}P
        </span>
      </button>

      <div className="min-w-0">
        <h3 className="font-display text-xs font-bold text-[#382115] truncate">{unit.name}</h3>
        <p className="text-[10px] text-[#6B4736] truncate">
          {profile.isNoncombatant && profile.building
            ? profile.building.name
            : `${classInfo.name} · ${profile.roleTag}`}
        </p>
      </div>

      <div className="flex items-center justify-between gap-1 pt-0.5">
        <button
          type="button"
          aria-label={`Inspect ${unit.name} 3D model`}
          onClick={onPreview}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg crayon-btn-secondary cursor-pointer"
        >
          <Eye className="w-3 h-3" />
        </button>

        <div className="flex items-center gap-1">
          <span className="font-mono tabular-nums text-[10.5px] font-bold text-[#6B4736]">
            <strong className="text-[#382115]">{copies}</strong>/{DECK_MAX_CARD_COPIES}
          </span>
          <button
            type="button"
            aria-label={`Remove ${unit.name}`}
            disabled={copies === 0}
            onClick={onRemove}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#D8B48C] bg-[#FFFDF5] text-[#382115] hover:border-[#D45B6E] hover:bg-[#FFE6EA] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            aria-label={`Add ${unit.name}`}
            disabled={!canAdd}
            onClick={onAdd}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg crayon-btn-primary disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
