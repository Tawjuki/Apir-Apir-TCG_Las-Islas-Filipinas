import type { PlayerProfile, ShopItem } from './types';

export const PROFILE_STORAGE_KEY = 'apir_apir_profile_v1';

export const INITIAL_PROFILE: PlayerProfile = {
  pearls: 350,
  ownedItemIds: [],
  unopenedPacks: 0,
  packsOpened: 0,
};

export interface PurchaseResult {
  ok: boolean;
  reason?: 'insufficient_pearls' | 'already_owned';
  profile: PlayerProfile;
}

export function purchaseShopItem(profile: PlayerProfile, item: ShopItem): PurchaseResult {
  if (item.unique && profile.ownedItemIds.includes(item.id)) {
    return { ok: false, reason: 'already_owned', profile };
  }
  if (profile.pearls < item.price) {
    return { ok: false, reason: 'insufficient_pearls', profile };
  }

  const nextOwned = item.unique
    ? [...profile.ownedItemIds, item.id]
    : profile.ownedItemIds;

  const nextPacks =
    item.category === 'packs' ? profile.unopenedPacks + 1 : profile.unopenedPacks;

  return {
    ok: true,
    profile: {
      ...profile,
      pearls: profile.pearls - item.price,
      ownedItemIds: nextOwned,
      unopenedPacks: nextPacks,
    },
  };
}

export function openBoosterPack(profile: PlayerProfile): {
  opened: boolean;
  bonusPearls: number;
  profile: PlayerProfile;
} {
  if (profile.unopenedPacks <= 0) {
    return { opened: false, bonusPearls: 0, profile };
  }
  const bonusPearls = 45;
  return {
    opened: true,
    bonusPearls,
    profile: {
      ...profile,
      unopenedPacks: profile.unopenedPacks - 1,
      packsOpened: profile.packsOpened + 1,
      pearls: profile.pearls + bonusPearls,
    },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...INITIAL_PROFILE };
    }
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...INITIAL_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      pearls:
        typeof parsed.pearls === 'number' && parsed.pearls >= 0
          ? parsed.pearls
          : INITIAL_PROFILE.pearls,
      ownedItemIds: Array.isArray(parsed.ownedItemIds)
        ? parsed.ownedItemIds.filter((x) => typeof x === 'string')
        : [],
      unopenedPacks:
        typeof parsed.unopenedPacks === 'number' ? Math.max(0, parsed.unopenedPacks) : 0,
      packsOpened:
        typeof parsed.packsOpened === 'number' ? Math.max(0, parsed.packsOpened) : 0,
    };
  } catch {
    return { ...INITIAL_PROFILE };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearProfileStorage(): PlayerProfile {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
  return { ...INITIAL_PROFILE };
}
