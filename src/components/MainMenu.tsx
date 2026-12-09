import React, { useEffect, useState } from 'react';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings, MenuOptionId } from '../game/types';
import { playClickSfx, playHoverSfx } from '../game/audio';

interface MainMenuProps {
  settings: GameSettings;
  onSelect: (option: MenuOptionId) => void;
  modalOpen?: boolean;
}

const MENU_ITEMS: { id: MenuOptionId; label: string; icon: string }[] = [
  { id: 'play', label: 'Play', icon: UI_ICONS.battle },
  { id: 'shop', label: 'Shop', icon: UI_ICONS.tyangge },
  { id: 'deck', label: 'Deck', icon: UI_ICONS.crafting },
  { id: 'aruco', label: 'Board Markers', icon: UI_ICONS.qr },
  { id: 'settings', label: 'Settings', icon: UI_ICONS.settings },
  { id: 'exit', label: 'Exit', icon: UI_ICONS.recipes },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  onSelect,
  modalOpen = false,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [titleFailed, setTitleFailed] = useState(false);

  useEffect(() => {
    if (modalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev + 1) % MENU_ITEMS.length;
          playHoverSfx(settings);
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
          playHoverSfx(settings);
          return next;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON') {
          return;
        }
        e.preventDefault();
        playClickSfx(settings);
        onSelect(MENU_ITEMS[activeIndex].id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, modalOpen, onSelect, settings]);

  return (
    <main className="relative h-dvh w-full overflow-hidden crayon-backdrop text-[#382115] flex flex-col justify-between">
      {/* Clean Full-bleed Illustrated Pastel Crayon Background */}
      <div className="absolute inset-0 pointer-events-none select-none">
        {!backdropFailed ? (
          <img
            src={UI_ICONS.background}
            alt="Apir Apir illustrated scene"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full crayon-backdrop" />
        )}
        <div
          className="absolute inset-x-0 bottom-0 h-[12dvh] min-h-[72px] bg-gradient-to-t from-[#FFF7DF]/70 via-[#FFF7DF]/25 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Top-Middle Aligned Animated Title */}
      <header className="relative z-10 w-full shrink-0 flex justify-center pt-[clamp(8px,1.8dvh,20px)] -mb-[clamp(16px,3.5dvh,40px)] px-4 pointer-events-none select-none">
        {!titleFailed ? (
          <div className="menu-title-float relative inline-block">
            <img
              src={UI_ICONS.title}
              alt="Apir Apir"
              referrerPolicy="no-referrer"
              onError={() => setTitleFailed(true)}
              className="block h-[clamp(168px,36dvh,396px)] w-auto max-w-[92vw] object-contain drop-shadow-[0_6px_16px_rgba(74,40,18,0.28)]"
            />
            {/* Periodic Light Streak Masked Strictly to Title Letters */}
            <div
              aria-hidden="true"
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{
                WebkitMaskImage: `url("${UI_ICONS.title}")`,
                maskImage: `url("${UI_ICONS.title}")`,
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
              }}
            >
              <div className="menu-title-streak absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/95 to-transparent mix-blend-screen" />
            </div>
          </div>
        ) : (
          <h1 className="menu-title-float font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-wider text-[#382115] drop-shadow-[0_3px_0_#FFF8E6]">
            APIR APIR
          </h1>
        )}
      </header>

      {/* Menu Navigation with Hand-Drawn Pastel Crayon Canvas & Illustrated Icons */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-center px-[clamp(24px,4.5vw,84px)] py-2">
        <nav
          aria-label="Main Menu"
          className="flex flex-col gap-[clamp(7px,1.1dvh,13px)] w-full max-w-[clamp(256px,20vw,332px)]"
        >
          {MENU_ITEMS.map((item, idx) => {
            const isActive = idx === activeIndex;
            const isPrimary = item.id === 'play';
            const buttonBg = isPrimary
              ? UI_ICONS.skillTier3
              : isActive
                ? UI_ICONS.skillTier1
                : UI_ICONS.skillNormal;

            return (
              <button
                key={item.id}
                type="button"
                data-start={isPrimary ? 'true' : undefined}
                onMouseEnter={() => {
                  if (activeIndex !== idx) {
                    setActiveIndex(idx);
                    playHoverSfx(settings);
                  }
                }}
                onFocus={() => setActiveIndex(idx)}
                onClick={(e) => {
                  e.currentTarget.blur();
                  playClickSfx(settings);
                  onSelect(item.id);
                }}
                className={`group relative overflow-hidden flex items-center h-[clamp(44px,5.2dvh,60px)] w-full rounded-2xl text-left transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A55734] active:scale-[0.98] ${
                  isActive
                    ? 'translate-x-1.5 scale-[1.03] drop-shadow-[0_6px_14px_rgba(122,68,28,0.28)]'
                    : 'drop-shadow-[0_4px_8px_rgba(92,50,24,0.22)] hover:scale-[1.03] hover:drop-shadow-[0_6px_14px_rgba(122,68,28,0.28)]'
                }`}
              >
                {/* Pastel Crayon Skill HUD Texture */}
                <img
                  src={buttonBg}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-[31.9%] w-[112%] h-[310%] max-w-none object-fill"
                />

                {/* Soft Sunlit Hover Wash */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FFF8E6]/0 via-white/35 to-[#FFF8E6]/0 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                />

                {/* Hover Shine Streak */}
                <span
                  aria-hidden="true"
                  className="menu-btn-shine pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent mix-blend-screen"
                />

                {/* Illustrated Icon + Label + Indicator */}
                <span className="relative z-10 flex items-center justify-between w-full px-[clamp(14px,1.2vw,20px)] gap-2.5">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={item.icon}
                      alt=""
                      aria-hidden="true"
                      className="w-7 h-7 object-contain shrink-0 drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]"
                    />
                    <span className="font-display text-[clamp(0.9375rem,1vw,1.125rem)] font-bold tracking-[0.07em] uppercase text-[#331B0E] drop-shadow-[0_1px_0_rgba(255,250,235,0.75)]">
                      {item.label}
                    </span>
                  </span>
                  <img
                    src={isPrimary || isActive ? UI_ICONS.tarotRare : UI_ICONS.tarot}
                    alt=""
                    aria-hidden="true"
                    className={`w-4 h-4 object-contain shrink-0 transition-opacity duration-150 ${
                      isPrimary || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-80'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Warm Sketchbook Footer Hint */}
      <footer className="relative z-10 shrink-0 px-[clamp(24px,4.5vw,84px)] pb-[clamp(14px,2.2dvh,28px)] pt-1">
        <p className="inline-block rounded-lg bg-[#FFF8E6]/85 border border-[#BA7C4A]/45 px-3 py-1 text-[clamp(0.75rem,0.8vw,0.875rem)] font-medium text-[#4A2B18] tracking-wide shadow-xs">
          Arrow Keys Navigate · Enter Select
        </p>
      </footer>
    </main>
  );
};
