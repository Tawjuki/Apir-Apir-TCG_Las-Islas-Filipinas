import React, { useState } from 'react';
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
    <main className="min-h-screen w-full crayon-backdrop text-[#382115] flex items-center justify-center px-6">
      <div className="w-full max-w-md p-8 rounded-2xl crayon-paper text-center space-y-5">
        <img
          src={UI_ICONS.recipes}
          alt=""
          aria-hidden="true"
          className="w-12 h-12 mx-auto object-contain"
        />
        {!exited ? (
          <>
            <h1 className="font-display text-2xl font-bold tracking-wide text-[#382115]">
              Leave Apir Apir?
            </h1>
            <p className="text-sm text-[#6B4736] leading-relaxed">
              Your pearls, unlocked items, and preferences are saved locally in this browser.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  onReturnToMenu();
                }}
                className="px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold crayon-btn-secondary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  setExited(true);
                }}
                className="px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold crayon-btn-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Confirm Exit
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold tracking-wide text-[#382115]">
              Session Closed
            </h1>
            <p className="text-sm text-[#6B4736] leading-relaxed">
              You may safely close this tab, or re-enter the main menu below.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  playClickSfx(settings);
                  onReturnToMenu();
                }}
                className="px-6 py-2.5 min-h-[44px] rounded-xl text-sm font-bold crayon-btn-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Return to Menu
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
};
