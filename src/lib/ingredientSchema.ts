import type { StructuredIngredient } from '../types';
import { normalizeSearchText } from './search';

export const CANONICAL_UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'łyżka',
  'łyżeczka',
  'ząbek',
  'szklanka',
  'puszka',
  'opakowanie',
  'garść',
  'pęczek',
  'plaster',
  'kawałek',
  'liść',
  'gałązka',
  'szczypta',
  'szt.',
] as const;

interface UnitSpec {
  canonical: string;
  factor: number;
}

/** Maps raw/inflected unit tokens to base units for summation (g, ml) or canonical count units. */
const BASE_UNIT_MAP = new Map<string, UnitSpec>([
  // Weight -> g
  ['g', { canonical: 'g', factor: 1 }],
  ['gr', { canonical: 'g', factor: 1 }],
  ['gram', { canonical: 'g', factor: 1 }],
  ['gramy', { canonical: 'g', factor: 1 }],
  ['gramow', { canonical: 'g', factor: 1 }],
  ['dag', { canonical: 'g', factor: 10 }],
  ['dkg', { canonical: 'g', factor: 10 }],
  ['dekagram', { canonical: 'g', factor: 10 }],
  ['dekagramow', { canonical: 'g', factor: 10 }],
  ['kg', { canonical: 'g', factor: 1000 }],
  ['kilogram', { canonical: 'g', factor: 1000 }],
  ['kilograma', { canonical: 'g', factor: 1000 }],
  ['kilogramow', { canonical: 'g', factor: 1000 }],
  // Volume -> ml
  ['ml', { canonical: 'ml', factor: 1 }],
  ['mililitr', { canonical: 'ml', factor: 1 }],
  ['mililitra', { canonical: 'ml', factor: 1 }],
  ['mililitrow', { canonical: 'ml', factor: 1 }],
  ['l', { canonical: 'ml', factor: 1000 }],
  ['litr', { canonical: 'ml', factor: 1000 }],
  ['litra', { canonical: 'ml', factor: 1000 }],
  ['litrow', { canonical: 'ml', factor: 1000 }],
  // Kitchen & count units
  ['lyzka', { canonical: 'łyżka', factor: 1 }],
  ['lyzki', { canonical: 'łyżka', factor: 1 }],
  ['lyzek', { canonical: 'łyżka', factor: 1 }],
  ['lyzeczka', { canonical: 'łyżeczka', factor: 1 }],
  ['lyzeczki', { canonical: 'łyżeczka', factor: 1 }],
  ['lyzeczek', { canonical: 'łyżeczka', factor: 1 }],
  ['zabek', { canonical: 'ząbek', factor: 1 }],
  ['zabki', { canonical: 'ząbek', factor: 1 }],
  ['zabkow', { canonical: 'ząbek', factor: 1 }],
  ['szklanka', { canonical: 'szklanka', factor: 1 }],
  ['szklanki', { canonical: 'szklanka', factor: 1 }],
  ['szklanek', { canonical: 'szklanka', factor: 1 }],
  ['puszka', { canonical: 'puszka', factor: 1 }],
  ['puszki', { canonical: 'puszka', factor: 1 }],
  ['puszek', { canonical: 'puszka', factor: 1 }],
  ['opakowanie', { canonical: 'opakowanie', factor: 1 }],
  ['opakowania', { canonical: 'opakowanie', factor: 1 }],
  ['opakowan', { canonical: 'opakowanie', factor: 1 }],
  ['op', { canonical: 'opakowanie', factor: 1 }],
  ['plaster', { canonical: 'plaster', factor: 1 }],
  ['plastry', { canonical: 'plaster', factor: 1 }],
  ['plastrow', { canonical: 'plaster', factor: 1 }],
  ['plasterek', { canonical: 'plaster', factor: 1 }],
  ['plasterki', { canonical: 'plaster', factor: 1 }],
  ['kawalek', { canonical: 'kawałek', factor: 1 }],
  ['kawalki', { canonical: 'kawałek', factor: 1 }],
  ['kawalkow', { canonical: 'kawałek', factor: 1 }],
  ['lisc', { canonical: 'liść', factor: 1 }],
  ['liscie', { canonical: 'liść', factor: 1 }],
  ['lisci', { canonical: 'liść', factor: 1 }],
  ['galazka', { canonical: 'gałązka', factor: 1 }],
  ['galazki', { canonical: 'gałązka', factor: 1 }],
  ['galazek', { canonical: 'gałązka', factor: 1 }],
  ['peczek', { canonical: 'pęczek', factor: 1 }],
  ['peczki', { canonical: 'pęczek', factor: 1 }],
  ['peczkow', { canonical: 'pęczek', factor: 1 }],
  ['garsc', { canonical: 'garść', factor: 1 }],
  ['garsci', { canonical: 'garść', factor: 1 }],
  ['szczypta', { canonical: 'szczypta', factor: 1 }],
  ['szczypty', { canonical: 'szczypta', factor: 1 }],
  ['szt', { canonical: 'szt.', factor: 1 }],
  ['sztuk', { canonical: 'szt.', factor: 1 }],
  ['sztuka', { canonical: 'szt.', factor: 1 }],
  ['sztuki', { canonical: 'szt.', factor: 1 }],
  ['tbsp', { canonical: 'tbsp', factor: 1 }],
  ['tsp', { canonical: 'tsp', factor: 1 }],
  ['cup', { canonical: 'cup', factor: 1 }],
  ['cups', { canonical: 'cup', factor: 1 }],
  ['oz', { canonical: 'oz', factor: 1 }],
  ['lb', { canonical: 'lb', factor: 1 }],
  ['lbs', { canonical: 'lb', factor: 1 }],
]);

const PLURAL_FORMS: Record<string, [string, string, string]> = {
  'łyżka': ['łyżka', 'łyżki', 'łyżek'],
  'łyżeczka': ['łyżeczka', 'łyżeczki', 'łyżeczek'],
  'ząbek': ['ząbek', 'ząbki', 'ząbków'],
  'szklanka': ['szklanka', 'szklanki', 'szklanek'],
  'puszka': ['puszka', 'puszki', 'puszek'],
  'opakowanie': ['opakowanie', 'opakowania', 'opakowań'],
  'plaster': ['plaster', 'plastry', 'plastrów'],
  'kawałek': ['kawałek', 'kawałki', 'kawałków'],
  'liść': ['liść', 'liście', 'liści'],
  'gałązka': ['gałązka', 'gałązki', 'gałązek'],
  'pęczek': ['pęczek', 'pęczki', 'pęczków'],
  'garść': ['garść', 'garście', 'garści'],
  'szczypta': ['szczypta', 'szczypty', 'szczypt'],
};

export function roundQuantity(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeUnitToBase(
  quantity: number,
  unit: string | null | undefined
): { quantity: number; unit: string | null } {
  if (!unit) return { quantity, unit: null };
  const cleanKey = normalizeSearchText(unit.replace(/[.,;:]+$/, ''));
  const spec = BASE_UNIT_MAP.get(cleanKey);
  if (spec) {
    return { quantity: quantity * spec.factor, unit: spec.canonical };
  }
  return { quantity, unit: unit.trim() || null };
}

export function normalizeUnitLabel(unit: string | null | undefined): string | undefined {
  if (!unit) return undefined;
  const trimmed = unit.trim();
  if (!trimmed) return undefined;
  const cleanKey = normalizeSearchText(trimmed.replace(/[.,;:]+$/, ''));
  if (cleanKey === 'kg' || cleanKey.startsWith('kilogram')) return 'kg';
  if (cleanKey === 'dag' || cleanKey === 'dkg' || cleanKey.startsWith('dekagram')) return 'dag';
  if (cleanKey === 'l' || cleanKey.startsWith('litr')) return 'l';
  return BASE_UNIT_MAP.get(cleanKey)?.canonical ?? trimmed;
}

export function formatUnitLabel(quantity: number, unit: string): string {
  const forms = PLURAL_FORMS[unit];
  if (!forms) return unit;

  if (!Number.isInteger(quantity)) {
    return forms[1];
  }
  const abs = Math.abs(quantity);
  if (abs === 1) return forms[0];
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return forms[1];
  }
  return forms[2];
}

export function formatQuantityNumber(quantity: number): string {
  const rounded = roundQuantity(quantity);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
}

export function formatAggregatedQuantity(quantity: number | null | undefined, unit: string | null | undefined): string {
  if (quantity === null || quantity === undefined) return '';
  const rounded = roundQuantity(quantity);
  const numStr = formatQuantityNumber(rounded);
  if (!unit) return numStr;
  return `${numStr} ${formatUnitLabel(rounded, unit)}`;
}

export function formatStructuredIngredient(ing: StructuredIngredient): string {
  const qtyStr = formatAggregatedQuantity(ing.quantity, ing.unit);
  const noteSuffix = ing.note?.trim() ? ` (${ing.note.trim()})` : '';
  return qtyStr ? `${qtyStr} ${ing.name}${noteSuffix}` : `${ing.name}${noteSuffix}`;
}

export function toCleanStructuredIngredient(ing: StructuredIngredient): StructuredIngredient {
  const name = ing.name.trim();
  const qty =
    typeof ing.quantity === 'number' && Number.isFinite(ing.quantity) && ing.quantity > 0
      ? roundQuantity(ing.quantity)
      : undefined;
  const unit = qty !== undefined ? normalizeUnitLabel(ing.unit) : undefined;
  const note = ing.note?.trim() || undefined;

  return {
    name,
    ...(qty !== undefined ? { quantity: qty } : {}),
    ...(unit ? { unit } : {}),
    ...(note ? { note } : {}),
  };
}

function parseLeadingNumber(token: string): number | null {
  const mixed = token.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    return den > 0 ? whole + num / den : null;
  }

  const frac = token.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    return den > 0 ? num / den : null;
  }

  const range = token.match(/^(\d+(?:[.,]\d+)?)[–-](\d+(?:[.,]\d+)?)$/);
  if (range) {
    const high = Number(range[2].replace(',', '.'));
    return Number.isFinite(high) ? high : null;
  }

  const num = Number(token.replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses a plain-text ingredient line (e.g. from pasted text or Schema.org JSON-LD)
 * into a StructuredIngredient.
 */
export function parseIngredientLine(raw: string): StructuredIngredient {
  const trimmed = raw.trim().replace(/^(?:ok\.?|około)\s+/i, '');
  const parens: string[] = [];
  const withoutParens = trimmed
    .replace(/\(([^)]+)\)/g, (_, inner: string) => {
      parens.push(inner.trim());
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();

  const match = withoutParens.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?(?:[–-]\d+(?:[.,]\d+)?)?)\s*(.*)$/
  );

  const note = parens.length > 0 ? parens.join('; ') : undefined;

  if (!match) {
    return toCleanStructuredIngredient({ name: withoutParens || trimmed, note });
  }

  const baseQty = parseLeadingNumber(match[1]);
  if (baseQty === null) {
    return toCleanStructuredIngredient({ name: withoutParens || trimmed, note });
  }

  const rest = match[2].trim();
  if (!rest) {
    return toCleanStructuredIngredient({ quantity: baseQty, name: trimmed, note });
  }

  const firstSpace = rest.search(/\s/);
  const rawFirstWord = firstSpace === -1 ? rest : rest.slice(0, firstSpace);
  const cleanUnitKey = normalizeSearchText(rawFirstWord.replace(/[.,;:]+$/, ''));

  if (BASE_UNIT_MAP.has(cleanUnitKey)) {
    const remainingName = firstSpace === -1 ? '' : rest.slice(firstSpace + 1).trim();
    const displayUnit = normalizeUnitLabel(rawFirstWord) ?? rawFirstWord;
    return toCleanStructuredIngredient({
      quantity: baseQty,
      unit: displayUnit,
      name: remainingName || trimmed,
      note,
    });
  }

  return toCleanStructuredIngredient({
    quantity: baseQty,
    name: rest,
    note,
  });
}
