import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { BattleCardId } from '../../game/equipment';
import type { LaneBattleHudSnapshot } from '../../game/laneBattle';
import type { UnitPortraitStudio } from '../../game/unitPortraits';

export interface UsePlayPortraitCacheOptions {
  assetsReady: boolean;
  battleHud: LaneBattleHudSnapshot;
  syncDropZoneTexturesRef: MutableRefObject<(() => void) | null>;
}

/**
 * Manages the UnitPortraitStudio lifecycle and lazily renders missing card
 * portraits whenever new cards enter hand, deck, card box, slots, or staging.
 */
export function usePlayPortraitCache({
  assetsReady,
  battleHud,
  syncDropZoneTexturesRef,
}: UsePlayPortraitCacheOptions) {
  const portraitStudioRef = useRef<UnitPortraitStudio | null>(null);
  const portraitUrlsRef = useRef<Partial<Record<BattleCardId, string>>>({});
  const [, setPortraitRevision] = useState(0);

  useEffect(() => {
    const studio = portraitStudioRef.current;
    if (!studio || !assetsReady) return;

    const needed = new Set<BattleCardId>();
    for (const id of battleHud.hand) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.cardBox) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.deck) {
      if (id) needed.add(id);
    }
    for (const id of battleHud.mythicalReserve) {
      if (id) needed.add(id);
    }
    for (const m of battleHud.deployedMythics) {
      needed.add(m.unitId);
    }
    for (const p of battleHud.battleUnitProfiles) {
      needed.add(p.unitId);
    }
    for (const s of battleHud.dropZoneSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    for (const s of battleHud.makerSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    for (const s of battleHud.toolFoodSlots) {
      if (s.unitId) needed.add(s.unitId);
    }
    if (battleHud.activeScanPickup?.cardId) {
      needed.add(battleHud.activeScanPickup.cardId);
    }
    for (const staged of battleHud.stagedScanPickups) {
      needed.add(staged.cardId);
    }
    if (battleHud.nextCard) needed.add(battleHud.nextCard);

    let changed = false;
    for (const cardId of needed) {
      if (portraitUrlsRef.current[cardId]) continue;
      const url = studio.renderUnitPortrait(cardId);
      if (url) {
        portraitUrlsRef.current[cardId] = url;
        changed = true;
      }
    }
    if (changed) {
      syncDropZoneTexturesRef.current?.();
      setPortraitRevision((r) => r + 1);
    }
  }, [
    assetsReady,
    battleHud.hand,
    battleHud.nextCard,
    battleHud.cardBox,
    battleHud.deck,
    battleHud.mythicalReserve,
    battleHud.deployedMythics,
    battleHud.battleUnitProfiles,
    battleHud.dropZoneSlots,
    battleHud.makerSlots,
    battleHud.toolFoodSlots,
    battleHud.activeScanPickup?.cardId,
    battleHud.stagedScanPickups,
    syncDropZoneTexturesRef,
  ]);

  useEffect(() => {
    return () => {
      portraitStudioRef.current?.dispose();
      portraitStudioRef.current = null;
    };
  }, []);

  return {
    portraitStudioRef,
    portraitUrlsRef,
  };
}
