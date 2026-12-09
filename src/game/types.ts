export type GameScreen = 'title' | 'play' | 'shop' | 'deck' | 'aruco' | 'settings' | 'exit';

export type PlayMode = 'digital' | 'phygital';

export type BodyStateAttr = 'title' | 'playing';

export type MenuOptionId = 'play' | 'shop' | 'deck' | 'aruco' | 'settings' | 'exit';

export type QualityPreset = 'low' | 'high';

export interface GameSettings {
  masterVolume: number; // 0 to 100
  sfxEnabled: boolean;
  reducedMotion: boolean;
  qualityPreset?: QualityPreset;
  showCornerMarkers?: boolean;
  preferredCameraId?: string;
}

export type ShopCategory = 'packs' | 'cosmetics' | 'chronicles';

export type ItemRarity = 'Common' | 'Rare' | 'Mythic';

export interface ShopItem {
  id: string;
  name: string;
  category: ShopCategory;
  price: number;
  summary: string;
  rarity: ItemRarity;
  unique: boolean;
}

export interface PlayerProfile {
  pearls: number;
  ownedItemIds: string[];
  unopenedPacks: number;
  packsOpened: number;
}
