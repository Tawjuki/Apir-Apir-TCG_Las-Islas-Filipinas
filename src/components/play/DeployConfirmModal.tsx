import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import type { BattleCardId } from '../../game/equipment';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { resolveRealDigitalCardMeta } from '../../game/battleCardMeta';
import { IconBackdropButton } from '../IconBackdropButton';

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playClickSfx(settings);
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, settings]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Confirm deployment for ${meta.name}`}
      data-testid="deploy-confirm-modal"
      className="fixed inset-0 z-30 pointer-events-none flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4"
    >
      <div className="storybook-overlay-panel pointer-events-auto w-full max-w-[460px] overflow-hidden text-[#382115]">
        <div className="storybook-overlay-header px-5 py-3.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {cardCode && (
                <span
                  data-testid="confirm-card-code"
                  className="font-mono tabular-nums text-[11px] font-extrabold text-[#7A401F]"
                >
                  #{cardCode}
                </span>
              )}
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C3110]">
                {meta.categoryLabel} Deployment
              </span>
            </div>
            <h3 className="mt-0.5 font-display text-base font-extrabold text-[#382115] leading-tight truncate">
              {meta.name}
            </h3>
            <p className="text-[11px] text-[#5C3110] truncate">{targetLabel}</p>
          </div>
          <IconBackdropButton
            variant="circle"
            aria-label="Cancel card deployment"
            data-testid="cancel-deploy-close-btn"
            onClick={() => {
              playClickSfx(settings);
              onCancel();
            }}
            className="w-8 h-8 shrink-0"
          >
            <X className="w-4 h-4" />
          </IconBackdropButton>
        </div>

        <div className="storybook-lined-paper p-5 space-y-4">
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-[72px] shrink-0 rounded-xl overflow-hidden border-2 bg-[#FFF4DC] flex items-center justify-center"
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
            className="flex-1 rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF6] px-3.5 py-2.5 space-y-1.5"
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

        <p className="text-xs leading-relaxed text-[#5C3A28]">
          <span className="font-bold text-[#8A4524]">{meta.abilityName}: </span>
          {meta.abilitySummary}
        </p>

        <div className="pt-1 flex flex-wrap items-center justify-end gap-2.5">
          <IconBackdropButton
            data-testid="confirm-trigger-ar-btn"
            tone="sky"
            active={arPreviewActive}
            onClick={() => {
              playClickSfx(settings);
              onTriggerArEffect();
            }}
            className="px-4 py-2 min-h-[38px]"
            contentClassName="text-xs font-bold"
          >
            <img
              src={UI_ICONS.ar}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-3.5 h-3.5 object-contain"
            />
            {isPhygital ? 'Trigger AR Effect' : 'Preview AR Effect'}
          </IconBackdropButton>

          <IconBackdropButton
            data-testid="cancel-deploy-btn"
            tone="muted"
            onClick={() => {
              playClickSfx(settings);
              onCancel();
            }}
            className="px-4 py-2 min-h-[38px]"
            contentClassName="text-xs font-bold"
          >
            Cancel
          </IconBackdropButton>

          <IconBackdropButton
            data-testid="confirm-deploy-btn"
            tone={canConfirmDeploy ? 'gold' : 'muted'}
            disabled={!canConfirmDeploy}
            onClick={() => {
              if (!canConfirmDeploy) return;
              playClickSfx(settings);
              onConfirm();
            }}
            className="px-4 py-2 min-h-[38px]"
            contentClassName="text-xs font-extrabold"
          >
            <Check className="w-3.5 h-3.5" />
            {!affordable ? 'Need Pesos' : 'Confirm Deploy'}
          </IconBackdropButton>
        </div>
        </div>
      </div>
    </div>
  );
};
