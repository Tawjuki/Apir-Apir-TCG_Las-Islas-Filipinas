import React from 'react';
import { UI_ICONS } from '../game/uiIcons';
import type {
  RoguelikeBuffCategory,
  RoguelikeBuffDefinition,
  RoguelikeBuffId,
} from '../game/roguelikeBuffs';

interface RoguelikeBuffModalProps {
  choices: readonly RoguelikeBuffDefinition[];
  buffRound: number;
  draftSecLeft: number;
  activeBuffCounts: Partial<Record<RoguelikeBuffId, number>>;
  onSelectBuff: (buffId: RoguelikeBuffId) => void;
}

function getCategoryIcon(category: RoguelikeBuffCategory): string {
  switch (category) {
    case 'Offense':
      return UI_ICONS.hit;
    case 'Defense':
    case 'Sanctuary':
      return UI_ICONS.shield;
    case 'Mobility':
      return UI_ICONS.talino;
    case 'Economy':
      return UI_ICONS.pesos;
    case 'Utility':
      return UI_ICONS.crafting;
    case 'Support':
      return UI_ICONS.hp;
  }
}

export const RoguelikeBuffModal: React.FC<RoguelikeBuffModalProps> = ({
  choices,
  buffRound,
  draftSecLeft,
  activeBuffCounts,
  onSelectBuff,
}) => {
  const clampedSec = Math.max(0, Math.min(10, draftSecLeft));
  const timerPct = (clampedSec / 10) * 100;
  const urgent = clampedSec <= 3;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose a Blessing"
      data-testid="roguelike-buff-modal"
      className="fixed inset-0 z-30 flex items-center justify-center storybook-overlay-backdrop px-4 py-6 overflow-y-auto"
    >
      <div className="storybook-overlay-panel max-w-3xl w-full max-h-[85dvh] flex flex-col overflow-hidden">
        <div className="storybook-overlay-header px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
              <img
                src={UI_ICONS.story}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-5 h-5 object-contain"
              />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#382115] truncate">
                Choose One Blessing
              </h2>
              <p className="font-mono tabular-nums text-[11px] font-bold text-[#5C3110] truncate">
                Round {buffRound} Preparation · Blessing Draft
              </p>
            </div>
          </div>

          <span
            data-testid="buff-draft-timer"
            className={`px-3 py-1 rounded-xl border-2 font-mono tabular-nums text-xs font-extrabold shrink-0 ${
              urgent
                ? 'bg-[#FFE6EA] border-[#D45B6E] text-[#B93346]'
                : 'bg-[#FFFDF5] border-[#8A4E24] text-[#382115]'
            }`}
          >
            {clampedSec}s
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto storybook-lined-paper p-5 space-y-4">
          <div className="text-center space-y-2">
            <p className="text-xs font-semibold text-[#6B4736]">
              Auto-picks a random blessing at 0s · Press 1–3 or click a card
            </p>
            <div className="mx-auto max-w-xs h-2 rounded-full bg-[#EFE0C5] border border-[#D4B68C] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-150 ${
                  urgent ? 'bg-[#D94F5C]' : 'bg-[#F6BA49]'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((buff, idx) => {
            const iconSrc = getCategoryIcon(buff.category);
            const stacks = activeBuffCounts[buff.id] ?? 0;

            return (
              <button
                key={buff.id}
                type="button"
                data-testid={`buff-choice-${idx}`}
                data-buff-id={buff.id}
                onClick={() => onSelectBuff(buff.id)}
                className="crayon-card group min-h-[44px] flex flex-col justify-between gap-4 p-4 rounded-2xl hover:border-[#A55734] hover:bg-[#FFF0CC] hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A55734] transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] text-left cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C3A28]">
                      <img
                        src={iconSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 object-contain"
                      />
                      <span>{buff.category}</span>
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-[#FFF4DC] border border-[#D4B68C] inline-flex items-center justify-center font-mono tabular-nums font-bold text-[#7A401F]">
                      {idx + 1}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-extrabold text-[#382115] leading-snug">
                      {buff.name}
                    </h3>
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FFF4D8] border border-[#E2C294]">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full border border-[#382115]/25 shrink-0"
                        style={{ backgroundColor: buff.accentHex }}
                      />
                      <p className="font-mono tabular-nums text-xs font-bold text-[#7A401F]">
                        {buff.effectLine}
                      </p>
                    </div>
                    <p className="text-xs text-[#5C3A28] leading-relaxed">
                      {buff.description}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E6CFAF] flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      stacks > 0 ? 'text-[#206647]' : 'text-[#7C5944]'
                    }`}
                  >
                    {stacks > 0 ? `Active ×${stacks}` : 'New Blessing'}
                  </span>
                  <span className="font-bold text-[#8A4524] group-hover:text-[#382115] whitespace-nowrap shrink-0">
                    Select →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
};
