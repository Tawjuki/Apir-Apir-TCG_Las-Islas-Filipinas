import React, { useEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { playClickSfx } from '../game/audio';
import type { GameSettings } from '../game/types';
import { IconBackdropButton } from './IconBackdropButton';

export type StorybookModalSize = 'sm' | 'md' | '2xl' | '3xl' | '4xl';

const MODAL_MAX_WIDTH: Record<StorybookModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
};

interface StorybookModalProps {
  title: React.ReactNode;
  titleId?: string;
  subtitle?: React.ReactNode;
  iconSrc?: string;
  size?: StorybookModalSize;
  zIndexClass?: string;
  closeLabel?: string;
  closeIcon?: 'back' | 'close';
  closeDisabled?: boolean;
  headerRight?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  containerClassName?: string;
  settings?: GameSettings;
  onClose: () => void;
  children: React.ReactNode;
}

export const StorybookModal: React.FC<StorybookModalProps> = ({
  title,
  titleId,
  subtitle,
  iconSrc,
  size = '2xl',
  zIndexClass = 'z-40',
  closeLabel = 'Back',
  closeIcon = 'back',
  closeDisabled = false,
  headerRight,
  subHeader,
  footer,
  bodyClassName = 'p-5 sm:p-7 space-y-6',
  containerClassName = '',
  settings,
  onClose,
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !closeDisabled) {
        e.preventDefault();
        if (settings) playClickSfx(settings);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeDisabled, onClose, settings]);

  const handleCloseClick = () => {
    if (closeDisabled) return;
    if (settings) playClickSfx(settings);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={handleCloseClick}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 sm:p-8 storybook-overlay-backdrop ${containerClassName}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${MODAL_MAX_WIDTH[size]} max-h-[90dvh] flex flex-col overflow-hidden storybook-overlay-panel text-[#382115]`}
      >
        <header className="storybook-overlay-header px-5 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {iconSrc && (
              <img
                src={iconSrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0 drop-shadow-[0_1px_1px_rgba(255,253,245,0.75)]"
              />
            )}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="mt-0.5 text-xs font-medium text-[#5C3110] truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerRight}
            <IconBackdropButton
              disabled={closeDisabled}
              onClick={handleCloseClick}
              aria-label={closeLabel === 'Back' ? 'Close' : closeLabel}
              className="px-4 py-2 min-h-[38px] shrink-0"
              contentClassName="text-xs font-extrabold"
            >
              {closeIcon === 'close' ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" />
              )}
              {closeLabel}
            </IconBackdropButton>
          </div>
        </header>

        {subHeader}

        <div className={`flex-1 min-h-0 overflow-y-auto storybook-lined-paper ${bodyClassName}`}>
          {children}
        </div>

        {footer}
      </div>
    </div>
  );
};

interface StorybookSectionHeadingProps {
  iconSrc?: string;
  children: React.ReactNode;
}

export const StorybookSectionHeading: React.FC<StorybookSectionHeadingProps> = ({
  iconSrc,
  children,
}) => (
  <div className="flex items-center gap-2">
    {iconSrc && (
      <img
        src={iconSrc}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="w-5 h-5 object-contain shrink-0"
      />
    )}
    <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7A441D]">
      {children}
    </h3>
  </div>
);

interface StorybookSwitchProps {
  checked: boolean;
  label: string;
  testId?: string;
  disabled?: boolean;
  onToggle: () => void;
}

export const StorybookSwitch: React.FC<StorybookSwitchProps> = ({
  checked,
  label,
  testId,
  disabled = false,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    data-testid={testId}
    disabled={disabled}
    onClick={onToggle}
    className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 border-[#8A4E24] transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
      checked ? 'bg-[#E0533C]' : 'bg-[#EAD6B8]'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 rounded-full bg-[#FFFDF5] shadow-xs transition-transform ${
        checked ? 'translate-x-5.5' : 'translate-x-0.5'
      }`}
    />
  </button>
);
