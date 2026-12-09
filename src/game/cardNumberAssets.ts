import { formatPhysicalCardCode } from './cardNumberFormat';

const cardNumberAssetModules: Record<string, string> =
  typeof (import.meta as { glob?: unknown }).glob === 'function'
    ? import.meta.glob<string>('../assets/Card Number/*.png', { eager: true, import: 'default' })
    : {};

const CARD_IMAGE_BY_CODE = new Map<string, string>();
for (const [assetPath, url] of Object.entries(cardNumberAssetModules)) {
  const match = assetPath.match(/(\d{3})\.png$/i);
  if (match) {
    CARD_IMAGE_BY_CODE.set(match[1], url);
  }
}

export {
  PHYSICAL_CARD_CODES,
  PHYSICAL_CARD_COUNT,
  formatPhysicalCardCode,
  parsePhysicalCardCode,
  type PhysicalCardCode,
} from './cardNumberFormat';

export function getPhysicalCardImageUrl(code: string): string | null {
  const parsed = formatPhysicalCardCode(Number.parseInt(code, 10));
  if (!parsed) return null;
  return CARD_IMAGE_BY_CODE.get(parsed) ?? null;
}
