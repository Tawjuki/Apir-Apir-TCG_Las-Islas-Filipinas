import { useEffect, useMemo, useState } from 'react';
import type { BattleCardId } from '../game/equipment';
import type { QualityPreset } from '../game/types';
import { createUnitPortraitStudio, type UnitPortraitStudio } from '../game/unitPortraits';

const sharedPortraitCache = new Map<BattleCardId, string>();
let sharedStudioDisabled = false;

function getCacheSnapshot(cardIds: readonly BattleCardId[]): Partial<Record<BattleCardId, string>> {
  const out: Partial<Record<BattleCardId, string>> = {};
  for (const id of cardIds) {
    const url = sharedPortraitCache.get(id);
    if (url) out[id] = url;
  }
  return out;
}

/**
 * Lazily renders and caches 3D portrait thumbnails for any requested BattleCardIds
 * using a temporary offscreen WebGL portrait studio, then immediately disposes it.
 */
export function useBattleCardPortraits(
  cardIds: readonly BattleCardId[],
  qualityPreset: QualityPreset = 'high'
): Partial<Record<BattleCardId, string>> {
  const key = useMemo(() => Array.from(new Set(cardIds)).join('|'), [cardIds]);
  const [portraits, setPortraits] = useState<Partial<Record<BattleCardId, string>>>(() =>
    getCacheSnapshot(cardIds)
  );

  useEffect(() => {
    if (typeof document === 'undefined' || sharedStudioDisabled) {
      return;
    }

    const uniqueIds = Array.from(new Set(cardIds));
    const missing = uniqueIds.filter((id) => !sharedPortraitCache.has(id));
    if (missing.length === 0) {
      setPortraits(getCacheSnapshot(uniqueIds));
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let studio: UnitPortraitStudio | null = null;

    try {
      studio = createUnitPortraitStudio(qualityPreset);
    } catch {
      studio = null;
    }

    if (!studio) {
      sharedStudioDisabled = true;
      return;
    }

    let cursor = 0;
    let timerId = 0;

    const processBatch = () => {
      if (cancelled || !studio) return;
      const id = missing[cursor];
      if (id && !sharedPortraitCache.has(id)) {
        try {
          const url = studio.renderUnitPortrait(id);
          if (url) {
            sharedPortraitCache.set(id, url);
            if (!cancelled) {
              setPortraits(getCacheSnapshot(uniqueIds));
            }
          }
        } catch {
          // Skip individual portrait failure safely
        }
      }
      cursor += 1;
      if (cursor < missing.length && !cancelled) {
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            rafId = window.requestAnimationFrame(processBatch);
          }
        }, 32);
      } else {
        studio.dispose();
        studio = null;
      }
    };

    timerId = window.setTimeout(() => {
      if (!cancelled) {
        rafId = window.requestAnimationFrame(processBatch);
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
      if (studio) {
        studio.dispose();
        studio = null;
      }
    };
  }, [key, qualityPreset]);

  return portraits;
}
