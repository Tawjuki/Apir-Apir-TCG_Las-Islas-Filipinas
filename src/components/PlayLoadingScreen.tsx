import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { UI_ICONS } from '../game/uiIcons';

interface PlayLoadingScreenProps {
  visible: boolean;
  progress: number;
  stageLabel: string;
  detailLabel?: string;
  onBack: () => void;
}

export const PlayLoadingScreen: React.FC<PlayLoadingScreenProps> = ({
  visible,
  progress,
  stageLabel,
  detailLabel,
  onBack,
}) => {
  if (!visible) return null;

  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading battlefield: ${clampedPct}% — ${stageLabel}`}
      data-testid="play-loading-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#1D1730] text-[#382115] select-none overflow-hidden"
    >
      {/* Pre-play Bakunawa backdrop artwork */}
      <img
        src={UI_ICONS.loadingScreenBg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#2A1F3D]/35 via-transparent to-[#2A1F3D]/55 pointer-events-none"
      />

      {/* Top Navigation */}
      <header className="relative z-10 flex items-center justify-between p-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl crayon-hud text-sm font-semibold text-[#382115] hover:bg-[#FFEFCA] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Menu
        </button>
      </header>

      {/* Center Emblem */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
        <img
          src={UI_ICONS.title}
          alt="Apir Apir: Journey to Las Islas Filipinas"
          className="w-[260px] sm:w-[320px] max-w-[78vw] h-auto drop-shadow-[0_14px_28px_rgba(0,0,0,0.6)]"
        />
      </div>

      {/* Bottom Progress Bar & Active Loading Stage */}
      <footer className="relative z-10 w-full max-w-xl mx-auto px-6 pb-10 sm:pb-12">
        <div className="rounded-2xl crayon-paper px-5 py-4 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={UI_ICONS.fortuneBoxOpen}
                alt=""
                aria-hidden="true"
                className="w-8 h-8 object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-bold tracking-wide text-[#382115] truncate">
                  {stageLabel}
                </p>
                {detailLabel && (
                  <p className="text-xs text-[#6B4736] truncate mt-0.5">{detailLabel}</p>
                )}
              </div>
            </div>
            <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#9A4E22] shrink-0">
              {clampedPct}%
            </span>
          </div>

          {/* Pastel Crayon Progress Track */}
          <div
            aria-hidden="true"
            className="h-3.5 w-full rounded-full bg-[#EFE0BE] border-2 border-[#BA7C4A] p-0.5 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F6BA49] via-[#F28C9C] to-[#56BA8B] transition-[width] duration-150 ease-out"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
};
