import React from 'react';
import { Check, X } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import type { BattleCardId } from '../../game/equipment';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { resolveRealDigitalCardMeta } from './PhygitalCardStagingDock';

export interface DeployConfirmModalProps {
  cardId: BattleCardId;
  cardCode?: string;
  targetLabel: string;
  pesoCost: number;
  currentPesos: number;
  affordable: boolean;
  canConfirmDeploy: boolean;
  blockerText: string | null;
  portraitUrl?: string;
  isPhygital: boolean;
  arPreviewActive: boolean;
  settings: GameSettings;
  onTriggerArEffect: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeployConfirmModal: React.FC<DeployConfirmModalProps> = ({
  cardId,
  cardCode,
  targetLabel,
  pesoCost,
  currentPesos,
  affordable,
  canConfirmDeploy,
  blockerText,
  portraitUrl,
  isPhygital,
  arPreviewActive,
  settings,
  onTriggerArEffect,
  onConfirm,
  onCancel,
}) => {
  const meta = resolveRealDigitalCardMeta(cardId);
  const shortfall = Math.max(0, pesoCost - currentPesos);
  const remaining = Math.max(0, currentPesos - pesoCost);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Confirm deployment for ${meta.name}`}
      data-testid="deploy-confirm-modal"
      className="fixed inset-0 z-30 pointer-events-none flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4"
    >
      <div className="crayon-paper pointer-events-auto w-full max-w-[392px] rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E6CFAF]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {cardCode && (
                <span
                  data-testid="confirm-card-code"
                  className="px-1.5 py-0.5 rounded-lg border border-[#C29060] bg-[#FFF4DC] font-mono tabular-nums text-[11px] font-bold text-[#7A401F]"
                >
                  #{cardCode}
                </span>
              )}
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C5944]">
                {meta.categoryLabel} Deployment
              </span>
            </div>
            <h3 className="mt-1 font-display text-base font-extrabold text-[#382115] leading-tight truncate">
              {meta.name}
            </h3>
            <p className="text-[11px] text-[#6B4736] truncate">{targetLabel}</p>
          </div>
          <button
            type="button"
            aria-label="Cancel card deployment"
            data-testid="cancel-deploy-close-btn"
            onClick={() => {
              playClickSfx(settings);
              onCancel();
            }}
            className="p-1.5 rounded-xl border-2 border-[#C29060] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115] hover:border-[#A55734] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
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
                {cardCode ? `#${cardCode}` : meta.name.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>

          <div
            data-testid="confirm-peso-breakdown"
            className="flex-1 rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF6] px-3 py-2 space-y-1"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C3A28]">
                <img
                  src={UI_ICONS.pesos}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
                Peso Cost
              </span>
              <span
                data-testid="confirm-peso-cost"
                className="font-mono tabular-nums font-bold text-[#7A401F]"
              >
                {pesoCost} Pesos
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6B4736]">Your Balance</span>
              <span
                data-testid="confirm-peso-balance"
                className={`font-mono tabular-nums font-bold ${
                  affordable ? 'text-[#1B6644]' : 'text-[#B93346]'
                }`}
              >
                {currentPesos} Pesos
              </span>
            </div>
            <div className="pt-1 border-t border-[#E6CFAF] text-[11px]">
              {!affordable ? (
                <span data-testid="confirm-peso-status" className="font-semibold text-[#B93346]">
                  Insufficient Pesos — need {shortfall} more Pesos. AR preview stays available.
                </span>
              ) : blockerText ? (
                <span data-testid="confirm-peso-status" className="font-semibold text-[#B93346]">
                  {blockerText}
                </span>
              ) : (
                <span data-testid="confirm-peso-status" className="font-semibold text-[#1B6644]">
                  Remaining after deploy: {remaining} Pesos
                </span>
              )}
            </div>
          </div>
        </div>

        <p className="mt-2.5 text-[11px] leading-snug text-[#5C3A28]">
          <span className="font-bold text-[#8A4524]">{meta.abilityName}: </span>
          {meta.abilitySummary}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            data-testid="confirm-trigger-ar-btn"
            onClick={() => {
              playClickSfx(settings);
              onTriggerArEffect();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              arPreviewActive
                ? 'border-[#267A8C] bg-[#CBEBF5] text-[#0E3F4A]'
                : 'border-[#4CA6B8] bg-[#E5F6FA] text-[#154A54] hover:bg-[#D2EFF7]'
            }`}
          >
            <img
              src={UI_ICONS.ar}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-3.5 h-3.5 object-contain"
            />
            {isPhygital ? 'Trigger AR Effect' : 'Preview AR Effect'}
          </button>

          <button
            type="button"
            data-testid="cancel-deploy-btn"
            onClick={() => {
              playClickSfx(settings);
              onCancel();
            }}
            className="crayon-btn-secondary px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>

          <button
            type="button"
            data-testid="confirm-deploy-btn"
            disabled={!canConfirmDeploy}
            onClick={() => {
              if (!canConfirmDeploy) return;
              playClickSfx(settings);
              onConfirm();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
              canConfirmDeploy
                ? 'crayon-btn-primary cursor-pointer'
                : 'bg-[#EFE3D0] border-2 border-[#D4C0A5] text-[#8E7662] cursor-not-allowed'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            {!affordable ? 'Need Pesos' : 'Confirm Deploy'}
          </button>
        </div>
      </div>
    </div>
  );
};
