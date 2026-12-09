import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { playClickSfx } from '../game/audio';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';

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
      <div className="fixed top-4 right-5 z-30 flex flex-col items-end gap-1.5">
        <button
          type="button"
          data-testid="auth-signin-btn"
          disabled={authBusy}
          onClick={() => {
            playClickSfx(settings);
            void signInWithGoogle();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl crayon-hud text-sm font-semibold text-[#382115] hover:bg-[#FFEFCA] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <img src={UI_ICONS.story} alt="" aria-hidden="true" className="w-5 h-5 object-contain shrink-0" />
          {authBusy ? 'Signing In...' : 'Log In / Sign Up'}
        </button>
        {authError && (
          <p
            role="alert"
            className="max-w-[260px] rounded-lg border-2 border-[#D45B6E] bg-[#FFE8EC] px-2.5 py-1 text-[11px] font-medium text-[#7A1E2E]"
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
      className="fixed top-4 right-5 z-30 pointer-events-none select-none flex items-center gap-2.5 rounded-xl crayon-hud px-3 py-1.5"
    >
      <div className="relative h-10 w-10 shrink-0 flex items-center justify-center">
        {profile.photoURL && !avatarFailed ? (
          <img
            src={profile.photoURL}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <div className="h-7 w-7 rounded-full bg-[#F7C663] flex items-center justify-center font-display text-[11px] font-bold text-[#382115]">
            {initials}
          </div>
        )}
        <img
          src={UI_ICONS.profileBorder}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-contain"
        />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-display text-xs font-bold tracking-wide text-[#382115] truncate max-w-[150px]">
          {profile.displayName}
        </span>
        <span className="font-mono text-[10px] font-medium text-[#6B4736] tabular-nums">
          {profile.wins}W · {profile.losses}L
        </span>
      </div>
    </div>
  );
};
