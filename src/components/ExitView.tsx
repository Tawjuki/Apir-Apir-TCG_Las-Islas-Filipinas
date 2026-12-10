import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { playClickSfx } from '../game/audio';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';

interface ExitViewProps {
  settings: GameSettings;
  onReturnToMenu: () => void;
}

export const ExitView: React.FC<ExitViewProps> = ({ settings, onReturnToMenu }) => {
  const [exited, setExited] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-modal-title"
      onClick={() => {
        playClickSfx(settings);
        onReturnToMenu();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden storybook-overlay-panel text-[#382115]"
      >
        <header className="storybook-overlay-header px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
              <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
            </span>
            <h1
              id="exit-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
            >
              {exited ? 'Session Closed' : 'Leave Apir Apir?'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSfx(settings);
              onReturnToMenu();
            }}
            className="storybook-btn-back inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </header>

        <div className="storybook-lined-paper p-5 sm:p-6 text-center space-y-4">
          {!exited ? (
            <>
              <p className="text-sm text-[#5C3A28] leading-relaxed">
                Your pearls, unlocked items, and preferences are saved locally in this browser.
              </p>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    onReturnToMenu();
                  }}
                  className="px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold crayon-btn-secondary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setExited(true);
                  }}
                  className="px-4 py-2 min-h-[40px] rounded-xl text-sm font-bold crayon-btn-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Exit
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-[#5C3A28] leading-relaxed">
                You may safely close this tab, or re-enter the main menu below.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    onReturnToMenu();
                  }}
                  className="px-5 py-2 min-h-[40px] rounded-xl text-sm font-bold crayon-btn-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Return to Menu
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
