import React from 'react';
import { UI_ICONS } from '../game/uiIcons';

export type IconBackdropVariant = 'rect' | 'circle';
export type IconBackdropTone = 'default' | 'gold' | 'danger' | 'emerald' | 'sky' | 'muted';

export interface IconBackdropButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconBackdropVariant;
  tone?: IconBackdropTone;
  active?: boolean;
  contentClassName?: string;
}

const TONE_IMG_CLASSES: Record<IconBackdropTone, string> = {
  default: '',
  gold: 'brightness-115 saturate-140 hue-rotate-[-8deg]',
  danger: 'hue-rotate-[325deg] saturate-150 brightness-95',
  emerald: 'hue-rotate-[95deg] saturate-130 brightness-95',
  sky: 'hue-rotate-[175deg] saturate-125 brightness-105',
  muted: 'opacity-75 saturate-75 brightness-95',
};

/**
 * Button backed exclusively by the project's illustrated button icon assets
 * (`Rectangular Button Canva Background.png` or `Circular Button Icon.png`),
 * avoiding plain CSS fills/borders.
 */
export const IconBackdropButton: React.FC<IconBackdropButtonProps> = ({
  variant = 'rect',
  tone = 'default',
  active = false,
  className = '',
  contentClassName = '',
  disabled = false,
  type = 'button',
  children,
  ...rest
}) => {
  const isCircle = variant === 'circle';
  const bgSrc = isCircle ? UI_ICONS.circularButton : UI_ICONS.rectButtonBg;

  return (
    <button
      type={type}
      disabled={disabled}
      {...rest}
      className={`group relative inline-flex items-center justify-center bg-transparent border-0 select-none transition-transform duration-150 ${
        disabled
          ? 'opacity-45 grayscale cursor-not-allowed'
          : 'cursor-pointer hover:scale-[1.03] active:scale-[0.97]'
      } ${
        active
          ? 'scale-[1.03] drop-shadow-[0_0_8px_rgba(246,186,73,0.92)]'
          : 'drop-shadow-[0_2px_4px_rgba(32,16,8,0.42)]'
      } ${className}`}
    >
      <img
        src={bgSrc}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className={`pointer-events-none select-none absolute inset-0 w-full h-full ${
          isCircle ? 'object-contain' : 'object-fill'
        } transition-[filter,opacity] duration-150 ${TONE_IMG_CLASSES[tone]} ${
          active ? 'brightness-115 saturate-135' : 'group-hover:brightness-108'
        }`}
      />
      <span
        className={`relative z-10 inline-flex items-center justify-center gap-1.5 text-[#FFFDF5] [text-shadow:0_1.5px_2px_rgba(24,10,4,0.96)] whitespace-nowrap ${contentClassName}`}
      >
        {children}
      </span>
    </button>
  );
};
