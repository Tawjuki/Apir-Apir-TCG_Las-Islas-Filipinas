import React from 'react';
import { ChevronDown, ChevronUp, Footprints, Play, Skull, User } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import type { UnitAnimationState } from '../../game/units';
import { IconBackdropButton } from '../IconBackdropButton';

export type PrepCameraView = 'board' | 'deck';

interface PrepHeadTiltControlsProps {
  prepCameraView: PrepCameraView;
  settings: GameSettings;
  rightOffsetClass?: string;
  onChangeView: (view: PrepCameraView) => void;
}

export const PrepHeadTiltControls: React.FC<PrepHeadTiltControlsProps> = ({
  prepCameraView,
  settings,
  rightOffsetClass = 'right-4 sm:right-6',
  onChangeView,
}) => (
  <div
    data-testid="prep-head-tilt-controls"
    className={`fixed ${rightOffsetClass} top-1/2 -translate-y-1/2 z-20 pointer-events-auto flex flex-col gap-2.5 transition-[right] duration-150`}
  >
    <button
      type="button"
      data-testid="prep-look-board-btn"
      aria-label="Tilt head up to look at board"
      aria-pressed={prepCameraView === 'board'}
      title="Look at Board"
      onClick={(e) => {
        e.currentTarget.blur();
        playClickSfx(settings);
        onChangeView('board');
      }}
      className={`relative w-14 h-12 inline-flex flex-col items-center justify-center cursor-pointer transition-transform ${
        prepCameraView === 'board'
          ? 'scale-105 opacity-100 drop-shadow-[0_0_8px_rgba(246,186,73,0.9)]'
          : 'opacity-75 hover:opacity-100 hover:scale-105'
      }`}
    >
      <img
        src={UI_ICONS.circularButton}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />
      <ChevronUp className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
      <span className="relative z-10 text-[10px] font-extrabold text-[#FFFDF5] leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
        Board
      </span>
    </button>
    <button
      type="button"
      data-testid="prep-look-deck-btn"
      aria-label="Tilt head down to look at card deck slots"
      aria-pressed={prepCameraView === 'deck'}
      title="Look Down at Card Deck Slots"
      onClick={(e) => {
        e.currentTarget.blur();
        playClickSfx(settings);
        onChangeView('deck');
      }}
      className={`relative w-14 h-12 inline-flex flex-col items-center justify-center cursor-pointer transition-transform ${
        prepCameraView === 'deck'
          ? 'scale-105 opacity-100 drop-shadow-[0_0_8px_rgba(246,186,73,0.9)]'
          : 'opacity-75 hover:opacity-100 hover:scale-105'
      }`}
    >
      <img
        src={UI_ICONS.circularButton}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />
      <span className="relative z-10 text-[10px] font-extrabold text-[#FFFDF5] leading-none [text-shadow:0_1px_2px_rgba(24,10,4,0.98)]">
        Slots
      </span>
      <ChevronDown className="relative z-10 w-3.5 h-3.5 text-[#FFFDF5] drop-shadow-[0_1px_2px_rgba(24,10,4,0.95)]" />
    </button>
  </div>
);

interface MatchOutcomeModalProps {
  outcome: 'victory' | 'defeat';
  round: number;
  builtCount: number;
  settings: GameSettings;
  onPlayAgain: () => void;
  onMenu: () => void;
}

export const MatchOutcomeModal: React.FC<MatchOutcomeModalProps> = ({
  outcome,
  round,
  builtCount,
  settings,
  onPlayAgain,
  onMenu,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={outcome === 'victory' ? 'Victory' : 'Defeat'}
    className="fixed inset-0 z-30 flex items-center justify-center storybook-overlay-backdrop px-4"
  >
    <div className="storybook-overlay-panel max-w-md w-full overflow-hidden text-center">
      <div className="storybook-overlay-header px-6 py-3.5 flex items-center justify-center gap-3">
        <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
          <img
            src={outcome === 'victory' ? UI_ICONS.tropeo : UI_ICONS.battle}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-5 h-5 object-contain"
          />
        </span>
        <h2 className="font-display text-lg font-extrabold text-[#382115]">
          {outcome === 'victory' ? 'West Sanctuary Prevails' : 'West Sanctuary Fallen'}
        </h2>
      </div>
      <div className="storybook-lined-paper p-6 space-y-5">
        <p className="text-xs font-mono tabular-nums font-semibold text-[#7C5944]">
          Round {round} · {builtCount} Buildings Constructed
        </p>
        <p className="text-sm text-[#5C3A28] leading-relaxed">
          {outcome === 'victory'
            ? 'All 5 enemy HP were depleted across the island clashes.'
            : 'All 5 of your HP were lost against Systema forces.'}
        </p>
        <div className="flex items-center justify-center gap-3.5 pt-2">
          <IconBackdropButton
            tone="gold"
            onClick={() => {
              playClickSfx(settings);
              onPlayAgain();
            }}
            className="px-5 py-2.5 min-h-[42px]"
            contentClassName="text-sm font-bold"
          >
            Play Again
          </IconBackdropButton>
          <IconBackdropButton
            tone="muted"
            onClick={() => {
              playClickSfx(settings);
              onMenu();
            }}
            className="px-5 py-2.5 min-h-[42px]"
            contentClassName="text-sm font-bold"
          >
            Menu
          </IconBackdropButton>
        </div>
      </div>
    </div>
  </div>
);

interface UnitInspectControlsBarProps {
  inspectedName: string | null;
  inspectedEquippedLabel?: string | null;
  isArticulatedSelected: boolean;
  supportsSelectedCombat: boolean;
  inspectAnimState: UnitAnimationState | 'live';
  eyesClosed: boolean;
  settings: GameSettings;
  onSetAngle: (preset: 'front' | 'side' | 'back') => void;
  onSetAnim: (anim: UnitAnimationState | 'live') => void;
  onToggleEyes: () => void;
}

const INSPECT_ANIM_BUTTONS = [
  { id: 'live', label: 'Live', iconSrc: null, Icon: Play, combatOnly: false },
  { id: 'idle', label: 'Idle', iconSrc: null, Icon: User, combatOnly: false },
  { id: 'walk', label: 'Walk', iconSrc: null, Icon: Footprints, combatOnly: false },
  { id: 'attack', label: 'Attack', iconSrc: UI_ICONS.hit, Icon: null, combatOnly: true },
  { id: 'defeat', label: 'Defeat', iconSrc: null, Icon: Skull, combatOnly: true },
] as const;

export const UnitInspectControlsBar: React.FC<UnitInspectControlsBarProps> = ({
  inspectedName,
  inspectedEquippedLabel = null,
  isArticulatedSelected,
  supportsSelectedCombat,
  inspectAnimState,
  eyesClosed,
  settings,
  onSetAngle,
  onSetAnim,
  onToggleEyes,
}) => (
  <div className="fixed bottom-5 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] z-10 pointer-events-auto flex flex-wrap items-center justify-center gap-2">
    {inspectedName && (
      <div className="flex items-center gap-2 px-1">
        <span className="text-xs sm:text-sm font-display font-extrabold tracking-wide text-[#FFFDF5] [text-shadow:0_1.5px_3px_rgba(24,10,4,0.98)] whitespace-nowrap">
          {inspectedName}
        </span>
        {inspectedEquippedLabel && (
          <span className="text-[11px] font-bold text-[#FFE48A] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.98)] whitespace-nowrap">
            · {inspectedEquippedLabel}
          </span>
        )}
      </div>
    )}
    {(['front', 'side', 'back'] as const).map((preset) => (
      <IconBackdropButton
        key={preset}
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          playClickSfx(settings);
          onSetAngle(preset);
        }}
        className="px-3.5 py-1.5 min-h-[34px]"
        contentClassName="text-xs font-bold uppercase tracking-wide"
      >
        {preset}
      </IconBackdropButton>
    ))}
    {isArticulatedSelected ? (
      <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
        {INSPECT_ANIM_BUTTONS.map(({ id, label, iconSrc, Icon, combatOnly }) => {
          const disabled = combatOnly && !supportsSelectedCombat;
          const active = inspectAnimState === id && !disabled;
          return (
            <IconBackdropButton
              key={id}
              tabIndex={-1}
              disabled={disabled}
              tone={active ? 'gold' : 'muted'}
              active={active}
              onClick={(e) => {
                e.currentTarget.blur();
                if (disabled) return;
                playClickSfx(settings);
                onSetAnim(id);
              }}
              className="px-3 py-1.5 min-h-[34px]"
              contentClassName="text-xs font-bold"
            >
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
              ) : Icon ? (
                <Icon className="w-3.5 h-3.5" />
              ) : null}
              {label}
            </IconBackdropButton>
          );
        })}
      </div>
    ) : (
      <IconBackdropButton
        tabIndex={-1}
        tone={eyesClosed ? 'gold' : 'default'}
        active={eyesClosed}
        onClick={(e) => {
          e.currentTarget.blur();
          playClickSfx(settings);
          onToggleEyes();
        }}
        className="px-3.5 py-1.5 min-h-[34px]"
        contentClassName="text-xs font-bold uppercase tracking-wide"
      >
        {eyesClosed ? 'Open Eyes' : 'Close Eyes'}
      </IconBackdropButton>
    )}
  </div>
);
