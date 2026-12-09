import React from 'react';
import { ChevronDown, ChevronUp, Footprints, Play, Skull, User } from 'lucide-react';
import { playClickSfx } from '../../game/audio';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import type { UnitAnimationState } from '../../game/units';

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
  rightOffsetClass = 'right-5',
  onChangeView,
}) => (
  <div
    data-testid="prep-head-tilt-controls"
    className={`fixed ${rightOffsetClass} top-1/2 -translate-y-1/2 z-20 pointer-events-auto flex flex-col gap-1.5 transition-[right] duration-150`}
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
    aria-label={outcome === 'victory' ? 'Victory' : 'Defeat'}
    className="fixed inset-0 z-30 flex items-center justify-center bg-[#382115]/48 backdrop-blur-xs px-6"
  >
    <div className="crayon-paper max-w-sm w-full p-6 rounded-3xl text-center space-y-4">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFF2D2] border-2 border-[#C29060] flex items-center justify-center">
        <img
          src={outcome === 'victory' ? UI_ICONS.tropeo : UI_ICONS.battle}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-9 h-9 object-contain"
        />
      </div>
      <p className="text-xs font-mono tabular-nums font-semibold text-[#7C5944]">
        Round {round} · {builtCount} Buildings Constructed
      </p>
      <h2 className="font-display text-2xl font-extrabold text-[#382115]">
        {outcome === 'victory' ? 'West Sanctuary Prevails' : 'West Sanctuary Fallen'}
      </h2>
      <p className="text-sm text-[#5C3A28]">
        {outcome === 'victory'
          ? 'All 5 enemy HP were depleted across the island clashes.'
          : 'All 5 of your HP were lost against Systema forces.'}
      </p>
      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            playClickSfx(settings);
            onPlayAgain();
          }}
          className="crayon-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
        >
          Play Again
        </button>
        <button
          type="button"
          onClick={() => {
            playClickSfx(settings);
            onMenu();
          }}
          className="crayon-btn-secondary px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
        >
          Menu
        </button>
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
  <div className="crayon-hud fixed bottom-5 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] z-10 pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-2xl">
    {inspectedName && (
      <>
        <span className="px-2 py-1 text-xs font-display font-extrabold tracking-wide text-[#8A4524] whitespace-nowrap">
          {inspectedName}
        </span>
        {inspectedEquippedLabel && (
          <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF0CC] border border-[#D4A853] text-[11px] font-bold text-[#5C3A28] whitespace-nowrap">
            {inspectedEquippedLabel}
          </span>
        )}
        <div className="w-px h-5 bg-[#D4B68C] mx-0.5" />
      </>
    )}
    {(['front', 'side', 'back'] as const).map((preset) => (
      <button
        key={preset}
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          playClickSfx(settings);
          onSetAngle(preset);
        }}
        className="px-3.5 py-1.5 rounded-xl bg-[#FFFDF5] border-2 border-[#D4B68C] text-xs font-bold uppercase tracking-wide text-[#382115] hover:border-[#A55734] hover:bg-[#FFF0CC] transition-colors cursor-pointer"
      >
        {preset}
      </button>
    ))}
    <div className="w-px h-5 bg-[#D4B68C] mx-0.5" />
    {isArticulatedSelected ? (
      <div className="inline-flex items-center gap-1">
        {INSPECT_ANIM_BUTTONS.map(({ id, label, iconSrc, Icon, combatOnly }) => {
          const disabled = combatOnly && !supportsSelectedCombat;
          const active = inspectAnimState === id && !disabled;
          return (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onClick={(e) => {
                e.currentTarget.blur();
                if (disabled) return;
                playClickSfx(settings);
                onSetAnim(id);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold transition-colors whitespace-nowrap ${
                disabled
                  ? 'border-transparent text-[#A8927B] cursor-not-allowed opacity-60'
                  : active
                    ? 'bg-[#F6BA49] border-[#A55734] text-[#331B0E] cursor-pointer shadow-[0_2px_0_#A55734]'
                    : 'bg-[#FFFDF5] border-[#D4B68C] text-[#382115] hover:border-[#A55734] cursor-pointer'
              }`}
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
            </button>
          );
        })}
      </div>
    ) : (
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          playClickSfx(settings);
          onToggleEyes();
        }}
        className={`px-3.5 py-1.5 rounded-xl border-2 text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
          eyesClosed
            ? 'bg-[#F6BA49] border-[#A55734] text-[#331B0E]'
            : 'bg-[#FFFDF5] border-[#D4B68C] text-[#382115] hover:border-[#A55734]'
        }`}
      >
        {eyesClosed ? 'Open Eyes' : 'Close Eyes'}
      </button>
    )}
  </div>
);
