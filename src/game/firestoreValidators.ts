/**
 * Defensive payload bounds & blueprint synchronization utilities.
 * Keeps client writes strictly aligned with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export const BLUEPRINT_LIMITS = {
  uidMin: 1,
  uidMax: 128,
  emailMin: 3,
  emailMax: 254,
  displayNameMin: 1,
  displayNameMax: 64,
  photoUrlMax: 512,
  deckNameMin: 1,
  deckNameMax: 48,
  maxOwnedItems: 100,
  maxIslands: 5,
  maxDeckCards: 40,
  matchIdMin: 4,
  matchIdMax: 64,
} as const;

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Weaver'): string {
  const trimmed = (raw ?? '').trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
  return trimmed.length >= BLUEPRINT_LIMITS.displayNameMin ? trimmed : fallback;
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.length > BLUEPRINT_LIMITS.photoUrlMax) return '';
  return trimmed;
}

export function sanitizeOwnedItemIds(items: readonly string[]): string[] {
  return items
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
    .slice(0, BLUEPRINT_LIMITS.maxOwnedItems);
}

export function isValidFirestoreId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.uidMax &&
    BLUEPRINT_ID_REGEX.test(id)
  );
}
