export const PHYSICAL_CARD_COUNT = 30;

export type PhysicalCardCode = string;

export const PHYSICAL_CARD_CODES: readonly string[] = Array.from(
  { length: PHYSICAL_CARD_COUNT },
  (_, idx) => String(idx + 1).padStart(3, '0')
);

export function formatPhysicalCardCode(num: number): string | null {
  if (!Number.isInteger(num) || num < 1 || num > PHYSICAL_CARD_COUNT) {
    return null;
  }
  return String(num).padStart(3, '0');
}

export function parsePhysicalCardCode(input: unknown): string | null {
  if (typeof input === 'number') {
    return formatPhysicalCardCode(input);
  }
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) return null;

  const exact = trimmed.match(/^(?:APIR-APIR-)?0*(\d{1,3})$/);
  if (exact) {
    const parsed = Number.parseInt(exact[1], 10);
    return formatPhysicalCardCode(parsed);
  }

  const embedded = trimmed.match(/(\d{1,3})$/);
  if (embedded) {
    const parsed = Number.parseInt(embedded[1], 10);
    return formatPhysicalCardCode(parsed);
  }
  return null;
}
