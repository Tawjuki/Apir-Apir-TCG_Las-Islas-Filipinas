import type { ShopItem } from './types';

export const TITLE_BACKDROP_PATH = '/src/assets/Icon/Background.jpg';

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'pack_balangay',
    name: 'Balangay Fleet Folio',
    category: 'packs',
    price: 120,
    summary: 'A sealed maritime chest reserved for upcoming archipelago card sets.',
    rarity: 'Rare',
    unique: false,
  },
  {
    id: 'cosmetic_pintados_back',
    name: 'Pintados Sleeve Crest',
    category: 'cosmetics',
    price: 160,
    summary: 'Hand-carved Visayan geometric motif for future deck sleeves.',
    rarity: 'Rare',
    unique: true,
  },
  {
    id: 'chronicle_laguna_plate',
    name: 'Copperplate Archive',
    category: 'chronicles',
    price: 200,
    summary: 'Ancient trade-route codex chronicling the voyages across Luzon and Visayas.',
    rarity: 'Mythic',
    unique: true,
  },
  {
    id: 'cosmetic_capiz_frame',
    name: 'Capiz Shell Frame',
    category: 'cosmetics',
    price: 140,
    summary: 'Iridescent mother-of-pearl border trim for your banner crest.',
    rarity: 'Common',
    unique: true,
  },
  {
    id: 'pack_kalayaan',
    name: 'Monsoon Voyage Satchel',
    category: 'packs',
    price: 90,
    summary: 'Compact navigator pack prepared for future archipelago expeditions.',
    rarity: 'Common',
    unique: false,
  },
  {
    id: 'chronicle_butuan_gold',
    name: 'Butuan Gold Seal',
    category: 'chronicles',
    price: 240,
    summary: 'Burnished royal filigree seal honoring the maritime traders of Mindanao.',
    rarity: 'Mythic',
    unique: true,
  },
];
