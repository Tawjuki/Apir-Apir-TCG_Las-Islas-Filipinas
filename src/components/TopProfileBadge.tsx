import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { playClickSfx } from '../game/audio';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';
import { IconBackdropButton } from './IconBackdropButton';

interface TopProfileBadgeProps {
  settings: GameSettings;
}

/**
 * Top-pinned player identity display.
 * Shows a Sign In / Sign Up button prior to authentication.
 * Once logged in, renders a strictly non-tappable, read-only profile badge at the top.
 */
export const TopProfileBadge: React.FC<TopProfileBadgeProps> = ({ settings }) => {
  const { authReady, user, profile, authBusy, authError, signInWithGoogle } = useAuth();
  const [avatarFailed, setAvatarFailed] = useState(false);

  if (!authReady) {
    return null;
  }

  if (!user || !profile) {
    return (
      <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-20 flex flex-col items-end gap-2">
        <IconBackdropButton
          data-testid="auth-signin-btn"
          disabled={authBusy}
          onClick={() => {
            playClickSfx(settings);
            void signInWithGoogle();
          }}
          className="px-4 sm:px-5 py-2 min-h-[42px]"
          contentClassName="text-xs sm:text-sm font-bold"
        >
          <img
            src={UI_ICONS.story}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0"
          />
          {authBusy ? 'Signing In...' : 'Log In / Sign Up'}
        </IconBackdropButton>
        {authError && (
          <p
            role="alert"
            className="max-w-[260px] text-[11px] font-bold text-[#FFE3E8] [text-shadow:0_1.5px_2px_rgba(32,6,10,0.98)]"
          >
            {authError}
          </p>
        )}
      </div>
    );
  }

  const initials =
    profile.displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'W';

  return (
    <div
      data-testid="top-profile-badge"
      aria-label={`Signed in as ${profile.displayName}`}
      className="fixed top-4 right-4 sm:top-5 sm:right-6 z-20 pointer-events-none select-none flex items-center gap-2.5 sm:gap-3"
    >
      <div className="relative h-10 w-10 sm:h-11 sm:w-11 shrink-0 flex items-center justify-center drop-shadow-[0_2px_5px_rgba(32,16,8,0.45)]">
        {profile.photoURL && !avatarFailed ? (
          <img
            src={profile.photoURL}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-7 w-7 sm:h-7.5 sm:w-7.5 rounded-full object-cover"
          />
        ) : (
          <div className="h-7 w-7 sm:h-7.5 sm:w-7.5 rounded-full bg-[#F7C663] flex items-center justify-center font-display text-[11px] font-bold text-[#382115]">
            {initials}
          </div>
        )}
        <img
          src={UI_ICONS.profileBorder}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-contain"
        />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#382115] truncate max-w-[130px] sm:max-w-[160px] [text-shadow:0_1px_2px_rgba(255,250,235,0.95)]">
          {profile.displayName}
        </span>
        <span className="font-mono text-[10.5px] font-bold text-[#5C3110] tabular-nums [text-shadow:0_1px_2px_rgba(255,250,235,0.95)]">
          {profile.wins}W · {profile.losses}L
        </span>
      </div>
    </div>
  );
};
