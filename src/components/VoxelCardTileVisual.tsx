import React from 'react';
import { getCardTileMeta } from '../game/battleCardMeta';
import type { BattleCardId } from '../game/equipment';
import { getBattleCardClassKey, getVoxelCardStyle } from '../game/voxelCard';

interface VoxelCardTileVisualProps {
  cardId: BattleCardId;
  snapshotUrl?: string;
  portraitUrl?: string;
  highlighted?: boolean;
  costOverride?: number;
  factionAccent?: 'allies' | 'systema';
  className?: string;
}

/**
 * Renders the 3D sculpted Voxel Card snapshot (`voxelCardSnapshots.ts`) floating cleanly
 * without extra outer box containers, plus a matching beveled chamfered fallback while loading / in SSR.
 */
export const VoxelCardTileVisual: React.FC<VoxelCardTileVisualProps> = ({
  cardId,
  snapshotUrl,
  portraitUrl,
  highlighted = false,
  costOverride,
  factionAccent = 'allies',
  className = '',
}) => {
  const tileMeta = getCardTileMeta(cardId);
  const classKey = getBattleCardClassKey(cardId);
  const style = getVoxelCardStyle(classKey);
  const displayCost = costOverride ?? tileMeta.cost;
  const isSystema = factionAccent === 'systema';

  if (snapshotUrl) {
    return (
      <div
        className={`relative w-full h-full min-h-0 flex items-center justify-center select-none [perspective:700px] ${className}`}
      >
        <img
          src={snapshotUrl}
          alt={tileMeta.name}
          referrerPolicy="no-referrer"
          className={`w-full h-full max-h-full object-contain transition-transform duration-200 will-change-transform ${
            highlighted
              ? isSystema
                ? 'scale-[1.04] drop-shadow-[0_0_10px_rgba(223,91,112,0.85)]'
                : 'scale-[1.04] drop-shadow-[0_0_10px_rgba(246,186,73,0.9)]'
              : 'group-hover:-translate-y-0.5 group-hover:scale-[1.04] drop-shadow-[0_5px_6px_rgba(24,14,8,0.42)]'
          }`}
        />
      </div>
    );
  }

  // Sculpted chamfered Voxel Card fallback for SSR and the initial load frame
  return (
    <div
      className={`relative w-full h-full min-h-0 flex items-center justify-center select-none ${className}`}
    >
      <div
        className={`relative h-full max-w-full aspect-[17/23] p-[3.5px] transition-transform duration-200 ${
          highlighted
            ? isSystema
              ? 'scale-[1.04] shadow-[0_0_12px_rgba(223,91,112,0.75)]'
              : 'scale-[1.04] shadow-[0_0_12px_rgba(246,186,73,0.85)]'
            : 'group-hover:-translate-y-0.5 group-hover:scale-[1.03] shadow-[0_4px_7px_rgba(24,14,8,0.4)]'
        }`}
        style={{
          background: highlighted
            ? 'linear-gradient(155deg, #FFE48A 0%, #E6BB4D 52%, #B58024 100%)'
            : `linear-gradient(155deg, ${style.borderBrightHex ? style.borderCss : '#4BA383'} 0%, ${style.borderCss} 58%, #1E2E44 100%)`,
          clipPath:
            'polygon(8% 0%, 92% 0%, 100% 6%, 100% 94%, 92% 100%, 8% 100%, 0% 94%, 0% 6%)',
        }}
      >
        <div
          className="relative w-full h-full flex flex-col justify-between overflow-hidden border border-[#f0c86e]/75"
          style={{
            background: `linear-gradient(180deg, ${style.topBgCss} 0%, #17202c 62%, ${style.bottomBgCss} 100%)`,
          }}
        >
          <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={tileMeta.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <img
                src={tileMeta.icon}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain opacity-90"
              />
            )}
            <span className="sr-only">{tileMeta.name}</span>
          </div>

          <span className="absolute top-1 right-1 px-1 py-0.5 bg-[#0b0f16]/90 border border-[#d4a853] font-mono tabular-nums text-[8.5px] font-black text-[#f0c86e] leading-none">
            {displayCost}
          </span>

          <div className="w-full px-1 py-0.5 bg-gradient-to-t from-[#0a0f17] via-[#0a0f17]/90 to-transparent text-center">
            <div className="font-serif text-[8.5px] font-bold text-[#f5efe6] truncate leading-tight">
              {tileMeta.name}
            </div>
            <div
              className="text-[6.5px] font-extrabold tracking-wider uppercase leading-none"
              style={{ color: style.accentCss }}
            >
              {style.badgeLabel}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
