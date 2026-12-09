import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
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
import type { EquipmentCardId } from '../game/equipment';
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
import {
  WEST_ISLAND_THEMES,
  type IslandSlotIndex,
} from '../game/voxelWorld';
import { UnitShowcaseCanvas } from './UnitShowcaseCanvas';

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
  { id: 'islands', label: 'Islands', quota: DECK_ISLAND_REQUIRED_COUNT, icon: UI_ICONS.dahon },
  { id: 'unit', label: 'Unit Cards', quota: DECK_QUOTAS.unit, icon: UI_ICONS.battle },
  { id: 'mythical', label: 'Mythical', quota: DECK_QUOTAS.mythical, icon: UI_ICONS.tarotRare },
  { id: 'maker', label: 'Makers', quota: DECK_QUOTAS.maker, icon: UI_ICONS.crafting },
  { id: 'tool', label: 'Tools', quota: DECK_QUOTAS.tool, icon: UI_ICONS.settings },
  { id: 'food', label: 'Food', quota: DECK_QUOTAS.food, icon: UI_ICONS.canteen },
];

function hexNumberToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function summarizeGroupedIds(ids: readonly string[]): Array<{ id: string; count: number }> {
  const counts = new Map<string, number>();
  const order: string[] = [];
  for (const id of ids) {
    if (!counts.has(id)) {
      order.push(id);
    }
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return order.map((id) => ({ id, count: counts.get(id) ?? 1 }));
}

export const DeckView: React.FC<DeckViewProps> = ({
  settings,
  deck,
  onSaveDeck,
  onBack,
}) => {
  const [draftDeck, setDraftDeck] = useState<PlayerDeckConfig>(() => clonePlayerDeck(deck));
  const [activeTab, setActiveTab] = useState<DeckBuilderTab>('islands');
  const [unitFilter, setUnitFilter] = useState<UnitRoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<
    | { kind: 'unit'; id: UnitId; title: string; subtitle: string }
    | { kind: 'mythic'; id: MythicHeroId; title: string; subtitle: string }
    | {
        kind: 'equipment';
        id: EquipmentCardId;
        title: string;
        subtitle: string;
        effectLine: string;
        compatibilityLabel: string;
      }
    | null
  >(null);

  const validation = useMemo(() => validatePlayerDeck(draftDeck), [draftDeck]);
  const isDirty = useMemo(
    () => JSON.stringify(draftDeck) !== JSON.stringify(deck),
    [draftDeck, deck]
  );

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

  const groupedUnits = useMemo(() => summarizeGroupedIds(draftDeck.unitIds), [draftDeck.unitIds]);
  const groupedMakers = useMemo(() => summarizeGroupedIds(draftDeck.makerIds), [draftDeck.makerIds]);
  const groupedTools = useMemo(() => summarizeGroupedIds(draftDeck.toolIds), [draftDeck.toolIds]);
  const groupedFood = useMemo(() => summarizeGroupedIds(draftDeck.foodIds), [draftDeck.foodIds]);

  return (
    <main className="min-h-screen w-full crayon-backdrop text-[#382115] px-5 sm:px-8 py-5 flex flex-col">
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col gap-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#D9B189]">
          <div className="flex items-center gap-4">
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
              <img src={UI_ICONS.crafting} alt="" aria-hidden="true" className="w-8 h-8 object-contain shrink-0" />
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] uppercase text-[#382115]">
                  Deck Builder
                </h1>
                <p className="text-xs text-[#6B4736] font-mono tabular-nums font-medium">
                  {validation.counts.islands}/{DECK_ISLAND_REQUIRED_COUNT} Islands ·{' '}
                  {validation.counts.totalCards}/{DECK_TOTAL_CARDS} Cards (16 Units · 3 Mythical · 3 Makers · 4 Tools · 4 Food)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFill}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <img src={UI_ICONS.talino} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
              Auto-Fill
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={handleClearDeck}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border-2 border-[#D45B6E] bg-[#FFE6EA] text-xs font-semibold text-[#7A1E2E] hover:bg-[#FFD6DD] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
            <button
              type="button"
              data-testid="save-deck-btn"
              onClick={handleSave}
              className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

        {/* Category Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Deck Categories" className="flex flex-wrap items-center gap-2">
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
                  className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-[#FFEEC7] border-[#A55734] text-[#382115] shadow-[0_2px_0_rgba(165,87,52,0.2)]'
                      : 'bg-[#FFFDF5] border-[#D8B48C] text-[#6B4736] hover:text-[#382115] hover:border-[#BA7C4A]'
                  }`}
                >
                  <img src={tab.icon} alt="" aria-hidden="true" className="w-4 h-4 object-contain shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      complete ? 'text-[#1D6F4B]' : 'text-[#9A4E22]'
                    }`}
                  >
                    {count}/{tab.quota}
                  </span>
                  {complete && <Check className="w-3.5 h-3.5 text-[#1D6F4B]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {activeTab !== 'islands' && (
            <label className="relative flex items-center min-w-[230px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-[#8A6852] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter cards by name or role..."
                aria-label="Filter cards"
                className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl crayon-input text-xs placeholder-[#96735B]"
              />
            </label>
          )}
        </div>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-start">
          {/* Left 8 columns: Pool Browser */}
          <section className="lg:col-span-8 flex flex-col gap-4 rounded-2xl crayon-paper p-4 sm:p-5">
            {activeTab === 'islands' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5C6A4]">
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                      Select 3 of 5 West Islands
                    </h2>
                    <p className="text-xs text-[#6B4736] mt-0.5">
                      Choose which three West Island sanctuaries you will deploy from in battle.
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#9A4E22]">
                    {draftDeck.selectedIslands.length}/{DECK_ISLAND_REQUIRED_COUNT} Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {WEST_ISLAND_THEMES.map((island) => {
                    const isSelected = draftDeck.selectedIslands.includes(island.index);
                    const full =
                      !isSelected &&
                      draftDeck.selectedIslands.length >= DECK_ISLAND_REQUIRED_COUNT;
                    return (
                      <div
                        key={island.index}
                        data-testid={`deck-island-card-${island.index}`}
                        className={`flex flex-col justify-between gap-3 rounded-xl border-2 p-4 transition-colors ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={ISLAND_ICONS[island.index]}
                              alt=""
                              aria-hidden="true"
                              className="w-9 h-9 object-contain shrink-0"
                            />
                            <div>
                              <div className="text-[11px] font-mono tabular-nums uppercase tracking-wider text-[#7A5138] font-semibold">
                                Island {island.index + 1} · {island.subtitle}
                              </div>
                              <h3 className="font-display text-base font-bold text-[#382115] mt-0.5">
                                {island.name}
                              </h3>
                            </div>
                          </div>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D6F4B] whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" />
                              Active
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#6B4736] leading-relaxed">
                          {ISLAND_TACTICAL_BLURBS[island.index]}
                        </p>

                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleToggleIsland(island.index)}
                          className={`w-full min-h-[40px] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? 'crayon-btn-secondary text-[#7A421D]'
                              : full
                                ? 'border-2 border-[#D8B48C] bg-[#F6EAD2] text-[#8A6852]'
                                : 'crayon-btn-primary'
                          }`}
                        >
                          {isSelected ? 'Deselect Island' : full ? '3/3 Limit Reached' : 'Select Island'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'unit' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#E5C6A4]">
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                      Unit Cards (Frontiers, Weavers &amp; Fables)
                    </h2>
                    <p className="text-xs text-[#6B4736] mt-0.5">
                      Pick {DECK_QUOTAS.unit} combat and support cards. Up to {DECK_MAX_CARD_COPIES} copies per card.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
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
                        className={`px-3 py-1.5 min-h-[34px] rounded-lg border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          unitFilter === sub.id
                            ? 'bg-[#FFEEC7] border-[#A55734] text-[#382115]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] text-[#6B4736] hover:text-[#382115]'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredUnits.map((unit) => (
                    <UnitPoolCard
                      key={unit.id}
                      unit={unit}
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
                    <p className="text-sm text-[#6B4736] col-span-full py-8 text-center">
                      No Unit Cards match &ldquo;{searchQuery}&rdquo;.
                    </p>
                  )}
                </div>
              </>
            )}

            {activeTab === 'mythical' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5C6A4]">
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                      Mythical Cards (Choose {DECK_QUOTAS.mythical})
                    </h2>
                    <p className="text-xs text-[#6B4736] mt-0.5">
                      Command up to {DECK_QUOTAS.mythical} unique legendary Mythic deities or beasts.
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#9A4E22]">
                    {draftDeck.mythicalIds.length}/{DECK_QUOTAS.mythical} Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredMythics.map((hero) => {
                    const profile = getUnitTacticalProfile(hero.id, 'allies');
                    const isSelected = draftDeck.mythicalIds.includes(hero.id);
                    const full =
                      !isSelected &&
                      draftDeck.mythicalIds.length >= DECK_QUOTAS.mythical;
                    const accentCss = hexNumberToCss(hero.accentHex);
                    return (
                      <div
                        key={hero.id}
                        data-testid={`deck-mythic-card-${hero.id}`}
                        className={`flex flex-col justify-between gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                          isSelected
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-9 rounded-xs shrink-0 mt-0.5 border border-[#382115]/20"
                              style={{ backgroundColor: accentCss }}
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-[#7A5138] truncate">
                                Mythical · {profile.roleTag}
                              </div>
                              <h3 className="font-display text-base font-bold text-[#382115] truncate">
                                {hero.name}
                              </h3>
                              <p className="text-xs text-[#6B4736] truncate">{hero.title}</p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold text-[#9A4E22] whitespace-nowrap">
                            <img src={UI_ICONS.pesos} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                            {profile.stats.cost} Pearls
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums font-semibold text-[#4A2D1B]">
                          <span className="inline-flex items-center gap-1">
                            <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                            HP {profile.stats.hp}
                          </span>
                          <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
                          <span className="inline-flex items-center gap-1">
                            <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                            ATK {profile.stats.attack}
                          </span>
                          <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
                          <span className="inline-flex items-center gap-1">
                            <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                            DEF {profile.stats.defense}
                          </span>
                        </div>

                        <p className="text-xs text-[#6B4736] leading-relaxed">
                          <span className="text-[#8A4414] font-bold">
                            {profile.abilities[2]?.name ?? 'Mythic Power'}:
                          </span>{' '}
                          {profile.abilities[2]?.summary ?? profile.abilities[0]?.summary}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1">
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
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            3D Model
                          </button>

                          {isSelected ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveCard('mythical', hero.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-lg border-2 border-[#4EA87E] bg-[#DFF6EA] text-xs font-bold text-[#175438] hover:border-[#D45B6E] hover:bg-[#FFE6EA] hover:text-[#7A1E2E] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Selected (Remove)
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={full}
                              onClick={() => handleAddCard('mythical', hero.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-lg crayon-btn-primary text-xs font-bold disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {full ? '3/3 Limit Reached' : 'Add Mythical'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'maker' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5C6A4]">
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                      Makers Cards (Choose {DECK_QUOTAS.maker})
                    </h2>
                    <p className="text-xs text-[#6B4736] mt-0.5">
                      Builders construct island structures that generate +45 Pearls each round.
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#9A4E22]">
                    {draftDeck.makerIds.length}/{DECK_QUOTAS.maker} Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredMakers.map((maker) => (
                    <UnitPoolCard
                      key={maker.id}
                      unit={maker}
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
                          title: profile.building ? `${maker.name} & ${profile.building.name}` : maker.name,
                          subtitle: profile.building
                            ? `${profile.building.passiveName} · ${profile.building.targeting}`
                            : maker.subtitle,
                        });
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {(activeTab === 'tool' || activeTab === 'food') && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5C6A4]">
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                      {activeTab === 'tool'
                        ? `Tool Cards (Choose ${DECK_QUOTAS.tool})`
                        : `Food Cards (Choose ${DECK_QUOTAS.food})`}
                    </h2>
                    <p className="text-xs text-[#6B4736] mt-0.5">
                      {activeTab === 'tool'
                        ? 'Equipment, traps, and workshop relics. Up to 2 copies per card.'
                        : 'Island rations and healing dishes for your squads. Up to 2 copies per card.'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#9A4E22]">
                    {validation.counts[activeTab]}/{DECK_QUOTAS[activeTab]} Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredSpecials.map((card) => {
                    const list =
                      activeTab === 'tool' ? draftDeck.toolIds : draftDeck.foodIds;
                    const copies = countCopiesInList(list, card.id);
                    const categoryFull = list.length >= DECK_QUOTAS[activeTab];
                    const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;

                    return (
                      <div
                        key={card.id}
                        data-testid={`deck-special-card-${card.id}`}
                        className={`flex flex-col justify-between gap-2.5 rounded-xl border-2 p-3.5 transition-colors ${
                          copies > 0
                            ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
                            : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-8 rounded-xs shrink-0 mt-0.5 border border-[#382115]/20"
                              style={{ backgroundColor: card.accentHex }}
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-[#7A5138] truncate">
                                {card.rarity} · {card.tag}
                              </div>
                              <h3 className="font-display text-sm sm:text-base font-bold text-[#382115] truncate">
                                {card.name}
                              </h3>
                              <p className="text-xs text-[#6B4736] truncate">{card.subtitle}</p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold text-[#9A4E22] whitespace-nowrap">
                            <img src={UI_ICONS.pesos} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                            {card.cost} Pearls
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-[#7A421D] leading-snug">{card.effectLine}</p>
                        <p className="text-[11px] text-[#6B4736] leading-snug">{card.summary}</p>
                        <div className="text-[11px] font-bold text-[#1D6F4B]">
                          Compatibility: {card.compatibilityLabel}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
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
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            3D Model
                          </button>

                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums text-xs text-[#6B4736]">
                              <strong className="text-[#382115]">{copies}</strong>/{DECK_MAX_CARD_COPIES}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Remove ${card.name}`}
                                disabled={copies === 0}
                                onClick={() => handleRemoveCard(activeTab, card.id)}
                                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border-2 border-[#D8B48C] bg-[#FFFDF5] text-[#382115] hover:border-[#D45B6E] hover:bg-[#FFE6EA] hover:text-[#7A1E2E] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Add ${card.name}`}
                                disabled={!canAdd}
                                onClick={() => handleAddCard(activeTab, card.id)}
                                className="inline-flex items-center justify-center w-9 h-9 rounded-lg crayon-btn-primary disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Right 4 columns: Active Deck Roster */}
          <aside className="lg:col-span-4 rounded-2xl crayon-paper p-4 sm:p-5 flex flex-col gap-4 lg:sticky lg:top-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5C6A4]">
              <div className="flex items-center gap-2">
                <img src={UI_ICONS.inventory} alt="" aria-hidden="true" className="w-6 h-6 object-contain shrink-0" />
                <div>
                  <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#382115]">
                    Current Deck
                  </h2>
                  <p className="text-xs text-[#6B4736] font-mono tabular-nums font-medium">
                    {validation.counts.islands}/{DECK_ISLAND_REQUIRED_COUNT} Islands ·{' '}
                    {validation.counts.totalCards}/{DECK_TOTAL_CARDS} Cards
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-bold ${
                  validation.valid ? 'text-[#1D6F4B]' : 'text-[#9A4E22]'
                }`}
              >
                {validation.valid ? 'Ready' : 'Incomplete'}
              </span>
            </div>

            {statusNotice && (
              <div
                role="status"
                className="rounded-xl border-2 border-[#C88844] bg-[#FFF2C9] px-3 py-2 text-xs font-semibold text-[#5C3110]"
              >
                {statusNotice}
              </div>
            )}

            {/* Validation Summary */}
            <div
              className={`rounded-xl border-2 p-3 text-xs ${
                validation.valid
                  ? 'border-[#4EA87E] bg-[#DFF6EA] text-[#175438]'
                  : 'border-[#D3984A] bg-[#FFEEC7] text-[#5C3613]'
              }`}
            >
              {validation.valid ? (
                <div className="flex items-center gap-2 font-semibold">
                  <Check className="w-4 h-4 shrink-0 text-[#1D6F4B]" />
                  <span>All 3 islands and {DECK_TOTAL_CARDS} deck cards are valid for Play.</span>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#9A4E22]" />
                    <span>Complete these quotas to save:</span>
                  </div>
                  <ul className="pl-5 list-disc space-y-0.5 text-[11px] text-[#6B4736]">
                    {validation.issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Selected Islands */}
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('islands')}
                className="flex items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#6B4736] hover:text-[#9A4E22] cursor-pointer"
              >
                <span>West Islands</span>
                <span className="font-mono tabular-nums">
                  {validation.counts.islands}/{DECK_ISLAND_REQUIRED_COUNT}
                </span>
              </button>
              <div className="flex flex-col gap-1">
                {draftDeck.selectedIslands.map((islIdx) => {
                  const theme = WEST_ISLAND_THEMES[islIdx];
                  return (
                    <div
                      key={islIdx}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[#D8B48C] bg-[#FFFDF5] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={ISLAND_ICONS[islIdx]}
                          alt=""
                          aria-hidden="true"
                          className="w-4 h-4 object-contain shrink-0"
                        />
                        <span className="truncate font-semibold text-[#382115]">{theme.name}</span>
                        <span className="text-[11px] text-[#7A5138] truncate">
                          {theme.subtitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${theme.name}`}
                        onClick={() => handleToggleIsland(islIdx)}
                        className="p-1 text-[#8A6852] hover:text-[#B22238] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
                {draftDeck.selectedIslands.length === 0 && (
                  <p className="text-[11px] text-[#8A6852] italic">No islands selected yet.</p>
                )}
              </div>
            </div>

            {/* Mythical Cards */}
            <DeckSummarySection
              title="Mythical Cards"
              count={validation.counts.mythical}
              quota={DECK_QUOTAS.mythical}
              onJump={() => setActiveTab('mythical')}
            >
              {draftDeck.mythicalIds.length > 0 ? (
                draftDeck.mythicalIds.map((mythicId) => {
                  const profile = getUnitTacticalProfile(mythicId, 'allies');
                  return (
                    <DeckSummaryRow
                      key={mythicId}
                      label={profile.name}
                      cost={profile.stats.cost}
                      count={1}
                      accentHex={hexNumberToCss(profile.accentHex)}
                      onRemove={() => handleRemoveCard('mythical', mythicId)}
                    />
                  );
                })
              ) : (
                <p className="text-[11px] text-[#8A6852] italic">
                  Choose {DECK_QUOTAS.mythical} Mythical heroes.
                </p>
              )}
            </DeckSummarySection>

            {/* Unit Cards */}
            <DeckSummarySection
              title="Unit Cards"
              count={validation.counts.unit}
              quota={DECK_QUOTAS.unit}
              onJump={() => setActiveTab('unit')}
            >
              {groupedUnits.length > 0 ? (
                groupedUnits.map(({ id, count }) => {
                  const def = getUnitDefinition(id as UnitId);
                  const profile = getUnitTacticalProfile(def.id, 'allies');
                  return (
                    <DeckSummaryRow
                      key={id}
                      label={def.name}
                      cost={profile.stats.cost}
                      count={count}
                      accentHex={hexNumberToCss(UNIT_CLASSES[def.unitClass].trimColorHex)}
                      onRemove={() => handleRemoveCard('unit', id)}
                    />
                  );
                })
              ) : (
                <p className="text-[11px] text-[#8A6852] italic">
                  Add Frontiers, Weavers, or Fables.
                </p>
              )}
            </DeckSummarySection>

            {/* Makers */}
            <DeckSummarySection
              title="Makers Cards"
              count={validation.counts.maker}
              quota={DECK_QUOTAS.maker}
              onJump={() => setActiveTab('maker')}
            >
              {groupedMakers.length > 0 ? (
                groupedMakers.map(({ id, count }) => {
                  const def = getUnitDefinition(id as UnitId);
                  const profile = getUnitTacticalProfile(def.id, 'allies');
                  return (
                    <DeckSummaryRow
                      key={id}
                      label={def.name}
                      cost={profile.stats.cost}
                      count={count}
                      accentHex={hexNumberToCss(UNIT_CLASSES.makers.trimColorHex)}
                      onRemove={() => handleRemoveCard('maker', id)}
                    />
                  );
                })
              ) : (
                <p className="text-[11px] text-[#8A6852] italic">
                  Add {DECK_QUOTAS.maker} Maker builders.
                </p>
              )}
            </DeckSummarySection>

            {/* Tools */}
            <DeckSummarySection
              title="Tool Cards"
              count={validation.counts.tool}
              quota={DECK_QUOTAS.tool}
              onJump={() => setActiveTab('tool')}
            >
              {groupedTools.length > 0 ? (
                groupedTools.map(({ id, count }) => {
                  const card = getSpecialCardDefinition('tool', id);
                  if (!card) return null;
                  return (
                    <DeckSummaryRow
                      key={id}
                      label={card.name}
                      cost={card.cost}
                      count={count}
                      accentHex={card.accentHex}
                      onRemove={() => handleRemoveCard('tool', id)}
                    />
                  );
                })
              ) : (
                <p className="text-[11px] text-[#8A6852] italic">
                  Add {DECK_QUOTAS.tool} Tool cards.
                </p>
              )}
            </DeckSummarySection>

            {/* Food */}
            <DeckSummarySection
              title="Food Cards"
              count={validation.counts.food}
              quota={DECK_QUOTAS.food}
              onJump={() => setActiveTab('food')}
            >
              {groupedFood.length > 0 ? (
                groupedFood.map(({ id, count }) => {
                  const card = getSpecialCardDefinition('food', id);
                  if (!card) return null;
                  return (
                    <DeckSummaryRow
                      key={id}
                      label={card.name}
                      cost={card.cost}
                      count={count}
                      accentHex={card.accentHex}
                      onRemove={() => handleRemoveCard('food', id)}
                    />
                  );
                })
              ) : (
                <p className="text-[11px] text-[#8A6852] italic">
                  Add {DECK_QUOTAS.food} Food cards.
                </p>
              )}
            </DeckSummarySection>
          </aside>
        </div>
      </div>

      {/* Optional 3D Model Preview Modal */}
      {previewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`3D preview for ${previewTarget.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#382115]/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-xl rounded-2xl crayon-paper overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b-2 border-[#E5C6A4]">
              <div className="flex items-center gap-2.5">
                <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="w-6 h-6 object-contain" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#382115]">{previewTarget.title}</h2>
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
    </main>
  );
};

interface UnitPoolCardProps {
  unit: UnitDefinition;
  copies: number;
  categoryFull: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onPreview: () => void;
}

const UnitPoolCard: React.FC<UnitPoolCardProps> = ({
  unit,
  copies,
  categoryFull,
  onAdd,
  onRemove,
  onPreview,
}) => {
  const profile = getUnitTacticalProfile(unit.id, 'allies');
  const classInfo = UNIT_CLASSES[unit.unitClass as UnitClassId];
  const accentCss = hexNumberToCss(classInfo.trimColorHex);
  const canAdd = !categoryFull && copies < DECK_MAX_CARD_COPIES;

  return (
    <div
      data-testid={`deck-unit-card-${unit.id}`}
      className={`flex flex-col justify-between gap-2.5 rounded-xl border-2 p-3.5 transition-colors ${
        copies > 0
          ? 'bg-[#FFF0C7] border-[#A55734] shadow-[0_3px_0_rgba(165,87,52,0.2)]'
          : 'bg-[#FFFDF5] border-[#D8B48C] hover:border-[#BA7C4A]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-2.5 h-8 rounded-xs shrink-0 mt-0.5 border border-[#382115]/20"
            style={{ backgroundColor: accentCss }}
          />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#7A5138] truncate">
              {classInfo.name} · {profile.roleTag}
            </div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#382115] truncate">
              {unit.name}
            </h3>
            <p className="text-xs text-[#6B4736] truncate">{unit.subtitle}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold text-[#9A4E22] whitespace-nowrap">
          <img src={UI_ICONS.pesos} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
          {profile.stats.cost} Pearls
        </span>
      </div>

      {profile.isNoncombatant && profile.building ? (
        <>
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#5C3A26] truncate">
            <span className="font-bold text-[#8A4414]">Noncombatant</span>
            <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
            <span className="truncate font-semibold">{profile.building.name}</span>
            <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
            <span className="shrink-0">{profile.building.targeting}</span>
          </div>

          <p className="text-[11px] text-[#6B4736] leading-snug line-clamp-2">
            <span className="text-[#8A4414] font-bold">
              {profile.building.passiveName}:
            </span>{' '}
            {profile.building.passiveSummary}
          </p>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums font-semibold text-[#4A2D1B]">
            <span className="inline-flex items-center gap-1">
              <img src={UI_ICONS.hp} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
              HP {profile.stats.hp}
            </span>
            <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
            <span className="inline-flex items-center gap-1">
              <img src={UI_ICONS.hit} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
              ATK {profile.stats.attack}
            </span>
            <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
            <span className="inline-flex items-center gap-1">
              <img src={UI_ICONS.shield} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
              DEF {profile.stats.defense}
            </span>
            <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
            <span>{profile.stats.range}</span>
          </div>

          <p className="text-[11px] text-[#6B4736] leading-snug line-clamp-2">
            <span className="text-[#8A4414] font-bold">
              {profile.abilities[0]?.name ?? 'Trait'}:
            </span>{' '}
            {profile.abilities[0]?.summary}
          </p>
        </>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" />
          3D
        </button>

        <div className="flex items-center gap-2">
          <span className="font-mono tabular-nums text-xs text-[#6B4736]">
            <strong className="text-[#382115]">{copies}</strong>/{DECK_MAX_CARD_COPIES}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Remove ${unit.name}`}
              disabled={copies === 0}
              onClick={onRemove}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border-2 border-[#D8B48C] bg-[#FFFDF5] text-[#382115] hover:border-[#D45B6E] hover:bg-[#FFE6EA] hover:text-[#7A1E2E] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Add ${unit.name}`}
              disabled={!canAdd}
              onClick={onAdd}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg crayon-btn-primary disabled:bg-[#EDE0C6] disabled:border-[#CCA885] disabled:text-[#8A6D57] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DeckSummarySectionProps {
  title: string;
  count: number;
  quota: number;
  onJump: () => void;
  children: React.ReactNode;
}

const DeckSummarySection: React.FC<DeckSummarySectionProps> = ({
  title,
  count,
  quota,
  onJump,
  children,
}) => {
  const complete = count === quota;
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={onJump}
        className="flex items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#6B4736] hover:text-[#9A4E22] cursor-pointer"
      >
        <span>{title}</span>
        <span className={`font-mono tabular-nums ${complete ? 'text-[#1D6F4B]' : 'text-[#9A4E22]'}`}>
          {count}/{quota}
        </span>
      </button>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
};

interface DeckSummaryRowProps {
  label: string;
  cost: number;
  count: number;
  accentHex: string;
  onRemove: () => void;
}

const DeckSummaryRow: React.FC<DeckSummaryRowProps> = ({
  label,
  cost,
  count,
  accentHex,
  onRemove,
}) => (
  <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border border-[#D8B48C] bg-[#FFFDF5] text-xs">
    <div className="flex items-center gap-2 min-w-0">
      <span
        aria-hidden="true"
        className="w-2 h-2 rounded-xs shrink-0 border border-[#382115]/20"
        style={{ backgroundColor: accentHex }}
      />
      <span className="truncate font-medium text-[#382115]">{label}</span>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <span className="font-mono tabular-nums text-[11px] font-semibold text-[#7A5138]">{cost}P</span>
      {count > 1 && (
        <span className="font-mono tabular-nums text-[11px] font-bold text-[#9A4E22]">
          ×{count}
        </span>
      )}
      <button
        type="button"
        aria-label={`Remove one ${label}`}
        onClick={onRemove}
        className="p-0.5 text-[#8A6852] hover:text-[#B22238] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
);
