import React, { useState } from 'react';
import { playClickSfx } from '../game/audio';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';
import { IconBackdropButton } from './IconBackdropButton';
import { StorybookModal } from './StorybookUi';

interface ExitViewProps {
  settings: GameSettings;
  onReturnToMenu: () => void;
}

export const ExitView: React.FC<ExitViewProps> = ({ settings, onReturnToMenu }) => {
  const [exited, setExited] = useState(false);

  return (
    <StorybookModal
      title={exited ? 'Session Closed' : 'Leave Apir Apir?'}
      titleId="exit-modal-title"
      iconSrc={UI_ICONS.recipes}
      size="sm"
      zIndexClass="z-40"
      bodyClassName="p-5 sm:p-6 text-center space-y-4"
      settings={settings}
      onClose={onReturnToMenu}
    >
      {!exited ? (
        <>
          <p className="text-sm text-[#5C3A28] leading-relaxed">
            Your pearls, unlocked items, and preferences are saved locally in this browser.
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <IconBackdropButton
              tone="muted"
              onClick={() => {
                playClickSfx(settings);
                onReturnToMenu();
              }}
              className="px-4 py-2 min-h-[40px] shrink-0"
              contentClassName="text-sm font-bold"
            >
              Cancel
            </IconBackdropButton>
            <IconBackdropButton
              tone="danger"
              onClick={() => {
                playClickSfx(settings);
                setExited(true);
              }}
              className="px-4 py-2 min-h-[40px] shrink-0"
              contentClassName="text-sm font-bold"
            >
              Confirm Exit
            </IconBackdropButton>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-[#5C3A28] leading-relaxed">
            You may safely close this tab, or re-enter the main menu below.
          </p>
          <div className="pt-1">
            <IconBackdropButton
              tone="gold"
              onClick={() => {
                playClickSfx(settings);
                onReturnToMenu();
              }}
              className="px-5 py-2 min-h-[40px] shrink-0"
              contentClassName="text-sm font-bold"
            >
              Return to Menu
            </IconBackdropButton>
          </div>
        </>
      )}
    </StorybookModal>
  );
};
