import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getEquipmentDefinition, type EquipmentCardId } from '../game/equipment';
import { UI_ICONS } from '../game/uiIcons';
import type { UnitTacticalProfile } from '../game/unitTacticalCodex';

interface UnitHoverCardProps {
  profile: UnitTacticalProfile;
  mode: 'floating' | 'dock';
  anchorPoint?: { x: number; y: number } | null;
  pinned?: boolean;
  equippedItemId?: EquipmentCardId | null;
  onClose?: () => void;
  onCardMouseEnter?: () => void;
  onCardMouseLeave?: () => void;
}

const CARD_WIDTH = 360;
const CARD_ESTIMATED_HEIGHT = 470;

function formatAccentHex(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export const UnitHoverCard: React.FC<UnitHoverCardProps> = ({
  profile,
  mode,
  anchorPoint,
  pinned = false,
  equippedItemId = null,
  onClose,
  onCardMouseEnter,
  onCardMouseLeave,
}) => {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const accentColor = formatAccentHex(profile.accentHex);
  const isMythic = profile.kind === 'mythic';
  const isPdfCombatUnit =
    profile.unitClass === 'frontiers' ||
    profile.unitClass === 'weavers' ||
    profile.unitClass === 'fables';
  const hpMax = isMythic ? 360 : isPdfCombatUnit ? 200 : 1100;
  const atkMax = isMythic ? 32 : isPdfCombatUnit ? 20 : 95;
  const defMax = isMythic ? 30 : isPdfCombatUnit ? 30 : 60;
  const spdMax = isPdfCombatUnit || isMythic ? 6.5 : 8;
  const atkSpeed = profile.stats.cadenceSec > 0 ? 1 / profile.stats.cadenceSec : 1;

  const statItems = [
    {
      label: 'Health',
      icon: UI_ICONS.hp,
      value: String(profile.stats.hp),
      ratio: Math.min(1, profile.stats.hp / hpMax),
    },
    {
      label: 'Attack',
      icon: UI_ICONS.hit,
      value: String(profile.stats.attack),
      ratio: Math.min(1, profile.stats.attack / atkMax),
    },
    {
      label: 'Defense',
      icon: UI_ICONS.shield,
      value: String(profile.stats.defense),
      ratio: Math.min(1, profile.stats.defense / defMax),
    },
    {
      label: 'Speed',
      icon: UI_ICONS.talino,
      value: `${profile.stats.speed.toFixed(1)} u/s`,
      ratio: Math.min(1, profile.stats.speed / spdMax),
    },
  ];

  let floatingStyle: React.CSSProperties | undefined;
  if (mode === 'floating' && anchorPoint) {
    const margin = 16;
    const topSafe = 72;
    const bottomSafe = 216;
    const cardW = Math.min(CARD_WIDTH, viewport.w - margin * 2);
    const fitsRight = anchorPoint.x + 24 + cardW <= viewport.w - margin;
    const rawLeft = fitsRight ? anchorPoint.x + 24 : anchorPoint.x - cardW - 24;
    const clampedLeft = Math.max(margin, Math.min(viewport.w - cardW - margin, rawLeft));
    const maxBottom = Math.max(topSafe + 120, viewport.h - bottomSafe - CARD_ESTIMATED_HEIGHT);
    const clampedTop = Math.max(topSafe, Math.min(maxBottom, anchorPoint.y - 140));

    floatingStyle = {
      left: `${Math.round(clampedLeft)}px`,
      top: `${Math.round(clampedTop)}px`,
      width: `${cardW}px`,
    };
  }

  return (
    <aside
      role="region"
      aria-label={`${profile.name} tactical hover card`}
      data-testid="unit-hover-card"
      data-unit-id={profile.id}
      style={floatingStyle}
      onMouseEnter={onCardMouseEnter}
      onMouseLeave={onCardMouseLeave}
      className={`${
        mode === 'floating' && anchorPoint
          ? 'fixed z-20'
          : 'fixed top-20 right-5 z-20 w-[356px] max-w-[calc(100vw-32px)]'
      } ${
        mode === 'dock' || pinned ? 'pointer-events-auto' : 'pointer-events-none'
      } crayon-paper rounded-2xl text-[#382115] overflow-hidden max-h-[calc(100vh-256px)] overflow-y-auto transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]`}
    >
      {/* Top crayon color stripe */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full border-b border-[#D4B68C]"
        style={{ backgroundColor: accentColor }}
      />

      <div className="p-4 space-y-3.5">
        {/* Header: Unboxed typographic metadata + Display title */}
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B4736]">
              {profile.faction === 'systema' && (
                <>
                  <span className="font-bold text-[#B93346]">Systema</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 font-semibold text-[#8A4524]">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full border border-[#382115]/25 shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
                {profile.classLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{profile.roleTag}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-[#7A401F]">
                <img
                  src={UI_ICONS.pesos}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
                {profile.stats.cost}
              </span>
            </div>

            <h3 className="mt-1 font-display text-lg font-extrabold tracking-wide text-[#382115] leading-snug">
              {profile.name}
            </h3>
            <p className="text-xs text-[#5C3A28]">{profile.subtitle}</p>
          </div>

          {pinned && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tactical unit card"
              className="w-8 h-8 flex items-center justify-center rounded-xl border-2 border-[#C29060] bg-[#FFF4DC] text-[#5C3A28] hover:text-[#382115] hover:border-[#A55734] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </header>

        <div className="h-px bg-[#E6CFAF]" />

        {/* Tactical Statistics or Signature Building */}
        {profile.isNoncombatant && profile.building ? (
          <section aria-label="Signature building" className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#5C3A28]">
                <img
                  src={UI_ICONS.crafting}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain"
                />
                Signature Building
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-[#7C5944]">
                Noncombatant · {profile.building.targeting}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-display font-bold text-[#382115]">
                  {profile.building.name}
                </span>
                <span className="text-[11px] text-[#7C5944]">Back-lane Island Slot</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#5C3A28]">
                {profile.building.productionSummary}
              </p>
            </div>

            <p className="text-[11px] text-[#7C5944]">
              Role: <span className="font-semibold text-[#382115]">Noncombatant Builder · {profile.weapon}</span>
            </p>
          </section>
        ) : (
          <section aria-label="Tactical statistics" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-xs font-bold tracking-wide text-[#5C3A28]">
                Tactical Statistics
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-[#7C5944]">
                {profile.attackStyle === 'range' ? 'Range' : 'Melee'} · {profile.stats.range} · {atkSpeed.toFixed(2)} atk/s
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {statItems.map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-[#5C3A28] font-medium">
                      <img
                        src={stat.icon}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 object-contain"
                      />
                      {stat.label}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#382115]">
                      {stat.value}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EFE0C5] border border-[#D4B68C]/70 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round(stat.ratio * 100)}%`,
                        backgroundColor: accentColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[#7C5944]">
              Armament: <span className="font-semibold text-[#382115]">{profile.weapon}</span>
            </p>
          </section>
        )}

        {equippedItemId && (() => {
          const eq = getEquipmentDefinition(equippedItemId);
          return (
            <>
              <div className="h-px bg-[#E6CFAF]" />
              <section aria-label="Equipped card" className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-bold tracking-wide text-[#5C3A28]">
                    Equipped {eq.category === 'food' ? 'Food' : 'Tool'}
                  </h4>
                  <span className="text-[11px] font-mono text-[#7C5944]">
                    {eq.compatibilityLabel}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#382115]">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full border border-[#382115]/25 shrink-0"
                      style={{ backgroundColor: eq.accentHex }}
                    />
                    {eq.name}
                  </span>
                  <span className="text-[11px] text-[#8A4524] font-semibold">
                    {eq.effectLine}
                  </span>
                </div>
              </section>
            </>
          );
        })()}

        <div className="h-px bg-[#E6CFAF]" />

        {/* Abilities */}
        <section aria-label="Abilities" className="space-y-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#5C3A28]">
            <img
              src={UI_ICONS.story}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-3.5 h-3.5 object-contain"
            />
            Abilities
          </h4>
          <ul className="space-y-2">
            {profile.abilities.map((ab) => (
              <li key={ab.name} className="space-y-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#8A4524]">
                    {ab.name}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#7C5944] whitespace-nowrap shrink-0">
                    {ab.cooldownSec !== null
                      ? `${ab.kind} · ${ab.cooldownSec}s cooldown`
                      : ab.kind === 'Mythic'
                        ? 'Mythic · Manual'
                        : ab.kind}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#5C3A28]">
                  {ab.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <div className="h-px bg-[#E6CFAF]" />

        {/* Lore Description */}
        <section aria-label="Lore" className="space-y-1">
          <h4 className="text-xs font-bold tracking-wide text-[#5C3A28]">
            Lore
          </h4>
          <p className="text-xs leading-relaxed text-[#6B4736]">
            {profile.lore}
          </p>
        </section>
      </div>
    </aside>
  );
};
