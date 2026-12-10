import React from 'react';
import { UI_ICONS } from '../game/uiIcons';

interface HudNotebookPanelProps {
  variant?: 'hud1' | 'hud2';
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

/**
 * Framed spiral notebook panel backed by the project's hand-drawn HUD notebook assets
 * (`Canva Backround HUD 1.png` and `Canva Background HUD 2.png`), cropped cleanly to
 * eliminate transparent margins while keeping the spiral binding & corner brackets visible.
 */
export const HudNotebookPanel: React.FC<HudNotebookPanelProps> = ({
  variant = 'hud1',
  className = '',
  contentClassName = '',
  children,
}) => {
  const isHud2 = variant === 'hud2';
  const imgSrc = isHud2 ? UI_ICONS.canvaHud2 : UI_ICONS.canvaHud1;
  const cropStyle: React.CSSProperties = isHud2
    ? {
        width: '124.5%',
        height: '101.9%',
        left: '-15.0%',
        top: '-0.6%',
      }
    : {
        width: '145.3%',
        height: '110.8%',
        left: '-20.7%',
        top: '-4.3%',
      };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#FFF6DC] border-2 border-[#8A4E24]/70 shadow-[0_8px_0_rgba(122,68,30,0.22),0_18px_36px_rgba(32,16,8,0.28)] ${className}`}
    >
      <img
        src={imgSrc}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none absolute max-w-none opacity-95"
        style={cropStyle}
      />
      <div
        className={`relative z-10 flex flex-col h-full min-h-0 ${
          isHud2
            ? 'pl-8 sm:pl-10 pr-8 sm:pr-11 py-3.5 sm:py-4'
            : 'pl-8 sm:pl-10 pr-4 sm:pr-5 py-3.5 sm:py-4'
        } ${contentClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
