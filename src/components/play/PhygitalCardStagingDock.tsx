import React from 'react';
import { Hand, Move, X } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import {
  getEquipmentDefinition,
  isEquipmentCardId,
  type BattleCardId,
  type EquipmentCardId,
} from '../../game/equipment';
import type { PhygitalHandSlot, StagedScanPickup } from '../../game/laneBattle';
import type { CardSlotScannerState } from '../../game/phygitalScanCore';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { getUnitTacticalProfile, type SelectablePlayUnitId } from '../../game/unitTacticalCodex';

export interface ResolvedDigitalCardMeta {
  id: BattleCardId;
  name: string;
  subtitle: string;
  categoryLabel: string;
  subCategoryLabel: string;
  accentHex: string;
  isEquipment: boolean;
  stats: readonly { label: string; value: string }[];
  abilityName: string;
  abilitySummary: string;
}

function toCssHex(numHex: number): string {
  return `#${numHex.toString(16).padStart(6, '0')}`;
}

export function resolveRealDigitalCardMeta(cardId: BattleCardId): ResolvedDigitalCardMeta {
  if (isEquipmentCardId(cardId)) {
    const eq = getEquipmentDefinition(cardId as EquipmentCardId);
    return {
      id: cardId,
      name: eq.name,
      subtitle: eq.subtitle,
      categoryLabel: eq.category === 'food' ? 'Food' : 'Tool',
      subCategoryLabel: eq.compatibilityLabel,
      accentHex: eq.accentHex,
      isEquipment: true,
      stats: [
        { label: 'Type', value: eq.category === 'food' ? 'Food' : 'Tool' },
        { label: 'Tier', value: eq.rarity },
        { label: 'Fit', value: eq.compatibilityLabel },
      ],
      abilityName: eq.tag,
      abilitySummary: eq.effectLine,
    };
  }

  const profile = getUnitTacticalProfile(cardId as SelectablePlayUnitId);
  const categoryLabel =
    profile.kind === 'mythic' ? 'Mythical' : profile.isNoncombatant ? 'Maker' : 'Unit';
  const primaryAbility =
    profile.abilities.find((a) => a.kind === 'Mythic' || a.kind === 'Active') ??
    profile.abilities[0];

  return {
    id: cardId,
    name: profile.name,
    subtitle: profile.subtitle,
    categoryLabel,
    subCategoryLabel: `${profile.classLabel} · ${profile.roleTag}`,
    accentHex: toCssHex(profile.accentHex),
    isEquipment: false,
    stats: [
      { label: 'HP', value: String(profile.stats.hp) },
      { label: 'ATK', value: String(profile.stats.attack) },
      { label: 'DEF', value: String(profile.stats.defense) },
      { label: 'SPD', value: profile.stats.speed.toFixed(1) },
    ],
    abilityName: profile.building
      ? `${profile.building.name} · ${profile.building.passiveName}`
      : (primaryAbility?.name ?? profile.weapon),
    abilitySummary: profile.building
      ? profile.building.primaryFunction
      : (primaryAbility?.summary ?? profile.subtitle),
  };
}

export interface PhygitalCardStagingDockProps {
  pickups: readonly StagedScanPickup[];
  phygitalHand?: readonly (PhygitalHandSlot | null)[];
  phygitalDrawCount?: number;
  currentPesos: number;
  getEffectiveCost: (cardId: BattleCardId) => number;
  portraitUrls: Partial<Record<BattleCardId, string>>;
  trackedVisibleCodes: readonly string[];
  slotState: CardSlotScannerState;
  slotStatusMessage: string | null;
  selectedCardCode: string | null;
  grabbedCardCode: string | null;
  settings: GameSettings;
  onStartMouseDrag?: (code: string, e: React.PointerEvent<HTMLDivElement>) => void;
  onTriggerArEffect?: (code: string) => void;
  onQuickDeploy?: (code: string) => void;
  onCancelPickup?: (code: string) => void;
}

export const PhygitalCardStagingDock: React.FC<PhygitalCardStagingDockProps> = ({
  pickups,
  phygitalHand,
  phygitalDrawCount,
  currentPesos,
  getEffectiveCost,
  portraitUrls,
  trackedVisibleCodes,
  slotState,
  slotStatusMessage,
  selectedCardCode,
  grabbedCardCode,
  settings,
  onStartMouseDrag,
  onTriggerArEffect,
  onQuickDeploy,
  onCancelPickup,
}) => {
  const stagedCodeSet = new Set(pickups.map((p) => p.code));

  const handPanel = phygitalHand && phygitalHand.length > 0 && (
    <div
      data-testid="phygital-drawn-hand-list"
      className="crayon-hud pointer-events-auto w-[300px] sm:w-[324px] rounded-2xl px-3 py-2 shrink-0"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E6CFAF]">
        <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-[#382115]">
          <img
            src={UI_ICONS.fortuneBoxOpen}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-3.5 h-3.5 object-contain"
          />
          Drawn Hand IDs
        </span>
        {typeof phygitalDrawCount === 'number' && (
          <span className="font-mono tabular-nums text-[10px] font-semibold text-[#6B4736]">
            Deck {phygitalDrawCount}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex flex-col gap-1">
        {phygitalHand.map((slot, idx) => {
          if (!slot) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E6CFAF] bg-[#F7ECD7] px-2 py-1 text-[11px] text-[#8E7662]"
              >
                <span className="font-mono tabular-nums">Slot {idx + 1}</span>
                <span>Spent</span>
              </div>
            );
          }
          const meta = resolveRealDigitalCardMeta(slot.cardId);
          const costDisplay = getEffectiveCost(slot.cardId);
          const isStaged = stagedCodeSet.has(slot.code);
          return (
            <div
              key={`${slot.code}-${idx}`}
              data-testid={`phygital-hand-slot-${idx}`}
              data-card-code={slot.code}
              data-card-id={slot.cardId}
              className={`flex items-center justify-between gap-2 rounded-lg border-2 px-2 py-1 text-[11px] ${
                isStaged
                  ? 'border-[#4EA87E] bg-[#DFF6EA] text-[#164A32]'
                  : 'border-[#D4B68C] bg-[#FFFDF6] text-[#382115]'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono tabular-nums font-bold text-[#8A4524] shrink-0">
                  #{slot.code}
                </span>
                <span className="font-semibold truncate">{meta.name}</span>
              </div>
              <span
                className={`font-mono tabular-nums text-[10px] font-semibold shrink-0 ${
                  currentPesos < costDisplay && !isStaged ? 'text-[#B93346]' : 'text-[#6B4736]'
                }`}
              >
                {isStaged ? 'Staged' : `${meta.categoryLabel} · ${costDisplay} Pesos`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (pickups.length === 0) {
    const isUncertain = slotState === 'uncertain';
    const isDetecting = slotState === 'detecting';
    return (
      <div
        data-testid="phygital-staging-dock"
        className="pointer-events-none flex flex-col items-end gap-2 max-h-[66vh] overflow-y-auto pr-0.5"
      >
        {handPanel}
        <div
          className={`pointer-events-auto w-[300px] sm:w-[324px] rounded-2xl border-2 px-3.5 py-2.5 shadow-[0_6px_0_rgba(120,76,42,0.16)] transition-colors duration-150 ${
            isUncertain
              ? 'border-[#D65A6A] bg-[#FFE8EC]/96 text-[#781D2B]'
              : isDetecting
                ? 'border-[#C98636] bg-[#FFF1D2]/96 text-[#6B3B10]'
                : 'crayon-hud text-[#382115]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B4736]">
            <span className="font-display font-bold text-[#382115]">
              Digital Card Staging
            </span>
            <span className="font-mono font-semibold text-[10px]">
              Mouse Controls
            </span>
          </div>
          <p className="mt-1 text-xs leading-snug">
            {slotStatusMessage ??
              'Show a physical card matching one of the drawn hand IDs above in camera view to stage it.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="phygital-staging-dock"
      className="pointer-events-auto flex flex-col items-end gap-2 max-h-[66vh] overflow-y-auto pr-0.5"
    >
      {handPanel}
      {trackedVisibleCodes.length > 0 && (
        <div
          data-testid="phygital-visible-cards-bar"
          className="rounded-xl border-2 border-[#4EA87E] bg-[#DFF6EA]/96 px-2.5 py-1 text-[11px] font-mono tabular-nums font-bold text-[#164A32] shadow"
        >
          Visible: {trackedVisibleCodes.map((c) => `#${c}`).join(', ')}
        </div>
      )}

      {pickups.map((pickup) => {
        const meta = resolveRealDigitalCardMeta(pickup.cardId);
        const costDisplay = getEffectiveCost(pickup.cardId);
        const affordable = currentPesos >= costDisplay;
        const portraitUrl = portraitUrls[pickup.cardId];
        const isSelected = selectedCardCode === pickup.code;
        const isGrabbed = grabbedCardCode === pickup.code;
        const isStillVisibleInCamera = trackedVisibleCodes.includes(pickup.code);

        return (
          <div
            key={pickup.code}
            data-testid="phygital-staged-card"
            data-card-code={pickup.code}
            data-card-id={pickup.cardId}
            data-selected={isSelected ? 'true' : 'false'}
            data-grabbed={isGrabbed ? 'true' : 'false'}
            onPointerDown={(e) => {
              if (e.button === 0 && !isGrabbed) {
                onStartMouseDrag?.(pickup.code, e);
              }
            }}
            className={`w-[300px] sm:w-[324px] rounded-2xl border-2 p-3 shadow-[0_6px_0_rgba(120,76,42,0.18)] transition-[transform,border-color,opacity,background-color] duration-150 select-none shrink-0 ${
              isGrabbed
                ? 'opacity-55 border-[#4EA87E] bg-[#E2F4EA] scale-[0.98]'
                : isSelected
                  ? 'border-[#A55734] bg-[#FFF4D6]/96 ring-2 ring-[#F6BA49] cursor-grab'
                  : 'border-[#6AB890] bg-[#FFF8E6]/96 hover:border-[#A55734] cursor-grab'
            }`}
          >
            {/* Top Row: Portrait + Identity + Cancel */}
            <div className="flex items-start gap-2.5">
              <div
                className="w-14 h-16 shrink-0 rounded-xl overflow-hidden border-2 bg-[#FFF4DC] flex items-center justify-center"
                style={{ borderColor: meta.accentHex || '#BA7C4A' }}
              >
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={meta.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-xs font-bold text-[#7A401F]">
                    #{pickup.code}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-extrabold text-[#382115] leading-tight truncate">
                      {meta.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#6B4736] truncate">
                      #{pickup.code} · {meta.categoryLabel} · {meta.subCategoryLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Cancel staged card #${pickup.code}`}
                    data-testid="phygital-cancel-staged-btn"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      playClickSfx(settings);
                      onCancelPickup?.(pickup.code);
                    }}
                    className="p-1 rounded-lg border-2 border-[#C29060] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115] hover:border-[#A55734] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mt-1.5 flex items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums font-bold ${
                      affordable ? 'text-[#7A401F]' : 'text-[#B93346]'
                    }`}
                  >
                    <img
                      src={UI_ICONS.pesos}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain"
                    />
                    {costDisplay} Pesos
                  </span>
                  <span aria-hidden="true" className="text-[#BA7C4A]">·</span>
                  <span className="text-[11px] font-medium text-[#5C3A28] truncate">
                    {!affordable
                      ? `Need ${costDisplay - currentPesos} more (AR Preview)`
                      : isStillVisibleInCamera
                        ? 'In Camera View'
                        : meta.subtitle}
                  </span>
                </div>
              </div>
            </div>

            {/* Hairline divider + Real Statistics Grid */}
            <div className="mt-2.5 pt-2 border-t border-[#E6CFAF] grid grid-cols-4 gap-1.5 text-center">
              {meta.stats.map((st) => (
                <div key={st.label} className="min-w-0">
                  <div className="text-[10px] font-semibold text-[#7C5944] leading-none">{st.label}</div>
                  <div className="mt-1 font-mono tabular-nums text-xs font-bold text-[#382115] truncate">
                    {st.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Real Ability / Effect Summary */}
            <div className="mt-2 pt-2 border-t border-[#E6CFAF] text-[11px] leading-snug text-[#5C3A28]">
              <span className="font-bold text-[#8A4524]">{meta.abilityName}: </span>
              <span>{meta.abilitySummary}</span>
            </div>

            {/* Interactive Grab Hint & AR Preview / Confirmation Deploy Controls */}
            <div className="mt-2.5 pt-2 border-t border-[#E6CFAF] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1B6B46] truncate">
                <Move className="w-3 h-3 shrink-0" />
                {isGrabbed
                  ? 'Drop on desired board position'
                  : isSelected
                    ? 'Selected · Drag or click board'
                    : !affordable
                      ? 'AR Preview Ready'
                      : 'Click to select or drag to board'}
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                {onTriggerArEffect && (
                  <button
                    type="button"
                    data-testid="phygital-trigger-ar-btn"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      playClickSfx(settings);
                      onTriggerArEffect(pickup.code);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border-2 border-[#4CA6B8] bg-[#E5F6FA] text-[11px] font-bold text-[#154A54] hover:bg-[#D2EFF7] cursor-pointer whitespace-nowrap"
                  >
                    <img
                      src={UI_ICONS.ar}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain"
                    />
                    AR Effect
                  </button>
                )}

                {!meta.isEquipment && onQuickDeploy && (
                  <button
                    type="button"
                    data-testid="phygital-quick-deploy-btn"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      playClickSfx(settings);
                      onQuickDeploy(pickup.code);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap border-2 ${
                      affordable
                        ? 'bg-[#BEEFD9] border-[#3C8E67] text-[#154830] hover:bg-[#A5E5C8]'
                        : 'border-[#C29060] bg-[#FFFDF5] text-[#382115] hover:border-[#A55734]'
                    }`}
                  >
                    <Hand className="w-3 h-3" />
                    {affordable ? 'Deploy' : 'Check Cost'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface PhygitalFloatingDragCardProps {
  pickup: StagedScanPickup;
  effectiveCost: number | null;
  portraitUrl?: string;
  dropTargetLabel: string | null;
  dropTargetValid: boolean;
  dragElRef: React.RefObject<HTMLDivElement | null>;
  initialPos?: { x: number; y: number };
}

/**
 * Floating digital card preview anchored to the imperative hand/pointer drag transform
 * so dragging tracks smoothly at full framerate with zero React re-renders per frame.
 */
export const PhygitalFloatingDragCard: React.FC<PhygitalFloatingDragCardProps> = ({
  pickup,
  effectiveCost,
  portraitUrl,
  dropTargetLabel,
  dropTargetValid,
  dragElRef,
  initialPos,
}) => {
  const meta = resolveRealDigitalCardMeta(pickup.cardId);
  const initX = initialPos?.x ?? -9999;
  const initY = initialPos?.y ?? -9999;

  return (
    <div
      ref={dragElRef}
      data-testid="phygital-floating-drag-card"
      aria-hidden="true"
      className="fixed top-0 left-0 z-[24] pointer-events-none will-change-transform"
      style={{ transform: `translate3d(${initX}px, ${initY}px, 0)` }}
    >
      <div
        className={`w-[178px] -translate-x-1/2 -translate-y-1/2 -rotate-2 rounded-2xl border-2 p-2.5 shadow-2xl transition-colors duration-100 ${
          dropTargetValid
            ? 'border-[#4EA87E] bg-[#E5F8EE] ring-2 ring-[#4EA87E]/50'
            : 'border-[#A55734] bg-[#FFF4D8]'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="w-10 h-11 shrink-0 rounded-lg border-2 border-[#C29060] bg-[#FFFDF5] overflow-hidden flex items-center justify-center">
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={meta.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-mono text-[10px] font-bold text-[#7A401F]">
                #{pickup.code}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xs font-extrabold text-[#382115] truncate">
              {meta.name}
            </p>
            <p className="font-mono tabular-nums text-[10px] font-bold text-[#7A401F]">
              {effectiveCost ?? 0} Pesos · {meta.categoryLabel}
            </p>
          </div>
        </div>
        <div
          className={`mt-1.5 pt-1 border-t border-[#E6CFAF] text-[10px] font-bold truncate ${
            dropTargetValid ? 'text-[#1B6644]' : 'text-[#8A4524]'
          }`}
        >
          {dropTargetLabel ?? 'Drag to desired board position'}
        </div>
      </div>
    </div>
  );
};
