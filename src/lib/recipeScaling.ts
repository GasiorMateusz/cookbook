import type { IngredientItem } from '../types';
import {
  formatQuantityNumber,
  formatStructuredIngredient,
  roundQuantity,
} from './ingredientSchema';

export const RECIPE_SCALE_PRESETS = [0.5, 1, 2, 3] as const;

const STEP_TOKEN_REGEX = /\{(\d+\/\d+|\d+(?:[.,]\d+)?)(?:\s*([^}]*))?\}/g;

function parseTokenNumber(raw: string): number | null {
  const frac = raw.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const den = Number(frac[2]);
    return den > 0 ? Number(frac[1]) / den : null;
  }
  const num = Number(raw.replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

/**
 * Formats an ingredient line with quantities multiplied by `scale`.
 */
export function formatScaledIngredient(ing: IngredientItem, scale: number): string {
  if (scale === 1 || ing.quantity === null || ing.quantity === undefined) {
    return ing.raw;
  }
  return formatStructuredIngredient({
    ...ing,
    quantity: roundQuantity(ing.quantity * scale),
  });
}

/**
 * Replaces `{number}` or `{number unit}` tokens in step/note text with scaled values.
 * At scale === 1, strips braces while keeping the original text inside.
 */
export function scaleStepText(text: string, scale: number): string {
  return text.replace(STEP_TOKEN_REGEX, (fullMatch, numToken: string, unitSuffix?: string) => {
    const cleanUnit = unitSuffix?.trim();
    if (scale === 1) {
      return cleanUnit ? `${numToken} ${cleanUnit}` : numToken;
    }
    const base = parseTokenNumber(numToken);
    if (base === null) return fullMatch;
    const scaled = formatQuantityNumber(base * scale);
    return cleanUnit ? `${scaled} ${cleanUnit}` : scaled;
  });
}

/**
 * Scales a servings label (e.g. "2 pizze" -> "4 pizze" at scale 2).
 */
export function scaleServings(servings: string | undefined, scale: number): string | undefined {
  if (!servings) return servings;

  if (STEP_TOKEN_REGEX.test(servings)) {
    STEP_TOKEN_REGEX.lastIndex = 0;
    return scaleStepText(servings, scale);
  }

  if (scale === 1) return servings;

  const leadingMatch = servings.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+)(\s+.*)?$/);
  if (leadingMatch) {
    const base = parseTokenNumber(leadingMatch[1]);
    if (base !== null) {
      const scaled = formatQuantityNumber(base * scale);
      return `${scaled}${leadingMatch[2] ?? ''}`;
    }
  }

  return `${servings} (×${formatQuantityNumber(scale)})`;
}

export interface TextSegment {
  text: string;
  bold: boolean;
}

const BOLD_SEGMENT_REGEX = /\*\*(.+?)\*\*/g;

/**
 * Splits text into plain and `**bold**` segments for safe inline rendering.
 */
export function parseBoldSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(BOLD_SEGMENT_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      segments.push({ text: text.slice(lastIndex, matchIndex), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }

  return segments.length > 0 ? segments : [{ text, bold: false }];
}
