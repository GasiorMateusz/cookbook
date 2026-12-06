import type {
  AggregatedIngredient,
  CustomShoppingItem,
  ParsedRecipe,
  ShoppingItemOverride,
  ShoppingPlanItem,
} from '../types';
import {
  formatAggregatedQuantity,
  formatUnitLabel,
  normalizeUnitToBase,
  parseIngredientLine,
  roundQuantity,
} from './ingredientSchema';
import { normalizeIngredientName } from './ingredientMatch';
import { normalizeSearchText } from './search';

export { formatAggregatedQuantity, formatUnitLabel, parseIngredientLine };

export const CUSTOM_SHOPPING_SOURCE_LABEL = 'Dodane ręcznie';

/**
 * Splits a comma-separated custom ingredients input into individual entries,
 * preserving decimal commas (e.g. "1,5 kg") and commas inside parentheses.
 */
export function splitCustomShoppingLines(rawInput: string): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (let i = 0; i < rawInput.length; i++) {
    const ch = rawInput[i];
    if (ch === '(') {
      parenDepth++;
      current += ch;
    } else if (ch === ')') {
      if (parenDepth > 0) parenDepth--;
      current += ch;
    } else if (ch === ',' && parenDepth === 0) {
      const prev = rawInput[i - 1] ?? '';
      const next = rawInput[i + 1] ?? '';
      if (/\d/.test(prev) && /\d/.test(next)) {
        current += ch;
      } else {
        const trimmed = current.trim();
        if (trimmed) parts.push(trimmed);
        current = '';
      }
    } else {
      current += ch;
    }
  }

  const trimmed = current.trim();
  if (trimmed) parts.push(trimmed);
  return parts;
}

export function createCustomShoppingItem(rawLine: string, id?: string): CustomShoppingItem | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const parsed = parseIngredientLine(trimmed);
  const name = parsed.name.trim();
  if (!name) return null;

  const itemId =
    id?.trim() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id: itemId,
    name,
    ...(parsed.quantity !== undefined ? { quantity: parsed.quantity } : {}),
    ...(parsed.unit ? { unit: parsed.unit } : {}),
    ...(parsed.note ? { note: parsed.note } : {}),
  };
}

function getCustomItemMergeKey(item: CustomShoppingItem): {
  key: string;
  baseQty: number | null;
  baseUnit: string | null;
} {
  const canonical = normalizeIngredientName(item.name).normalized || normalizeSearchText(item.name);
  const hasQty = typeof item.quantity === 'number' && Number.isFinite(item.quantity);
  if (!hasQty) {
    return { key: `${canonical}::unquantified`, baseQty: null, baseUnit: null };
  }
  const normalized = normalizeUnitToBase(item.quantity!, item.unit);
  return {
    key: `${canonical}::${normalized.unit ?? 'count'}`,
    baseQty: normalized.quantity,
    baseUnit: normalized.unit,
  };
}

export function getCustomItemBucketKey(item: CustomShoppingItem): string {
  return getCustomItemMergeKey(item).key;
}

function formatScaledBaseUnit(quantity: number, unit: string | null): { quantity: number; unit: string | null } {
  if (unit === 'g' && quantity >= 1000) {
    return { quantity: roundQuantity(quantity / 1000), unit: 'kg' };
  }
  if (unit === 'ml' && quantity >= 1000) {
    return { quantity: roundQuantity(quantity / 1000), unit: 'l' };
  }
  return { quantity: roundQuantity(quantity), unit };
}

/**
 * Adds a custom shopping item without duplicating existing items that share
 * the same normalized ingredient name and compatible unit.
 */
export function mergeCustomShoppingItem(
  existing: CustomShoppingItem[],
  incoming: CustomShoppingItem
): { items: CustomShoppingItem[]; merged: boolean; item: CustomShoppingItem } {
  const incomingMeta = getCustomItemMergeKey(incoming);
  const matchIndex = existing.findIndex((item) => getCustomItemMergeKey(item).key === incomingMeta.key);

  if (matchIndex === -1) {
    return { items: [...existing, incoming], merged: false, item: incoming };
  }

  const target = existing[matchIndex];
  const targetMeta = getCustomItemMergeKey(target);

  let nextItem: CustomShoppingItem = target;
  if (targetMeta.baseQty !== null && incomingMeta.baseQty !== null) {
    const summed = formatScaledBaseUnit(targetMeta.baseQty + incomingMeta.baseQty, targetMeta.baseUnit);
    nextItem = {
      ...target,
      quantity: summed.quantity,
      ...(summed.unit ? { unit: summed.unit } : {}),
      ...(target.note || incoming.note ? { note: target.note || incoming.note } : {}),
    };
  } else if (!target.note && incoming.note) {
    nextItem = { ...target, note: incoming.note };
  }

  const nextItems = existing.map((item, idx) => (idx === matchIndex ? nextItem : item));
  return { items: nextItems, merged: true, item: nextItem };
}

/**
 * Filters custom shopping items by a user query (ignoring leading quantities/units).
 */
export function filterCustomShoppingItems(
  items: CustomShoppingItem[],
  query: string
): CustomShoppingItem[] {
  const trimmed = query.trim();
  if (!trimmed) return items;

  const parsedName = parseIngredientLine(trimmed).name;
  const queryNorm = normalizeSearchText(parsedName || trimmed);
  if (!queryNorm) return items;

  const queryTokens = queryNorm.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const itemNorm = normalizeSearchText(`${item.name} ${item.note ?? ''}`);
    return queryTokens.every((t) => itemNorm.includes(t));
  });
}

export function formatCustomShoppingItemsText(items: CustomShoppingItem[]): string {
  return items
    .map((item) => {
      const qtyStr = formatAggregatedQuantity(item.quantity, item.unit);
      const noteSuffix = item.note ? ` (${item.note})` : '';
      return qtyStr ? `${qtyStr} ${item.name}${noteSuffix}` : `${item.name}${noteSuffix}`;
    })
    .join(', ');
}

export function buildCustomShoppingItemsJson(items: CustomShoppingItem[]): string {
  const payload = items.map((item) => ({
    name: item.name,
    ...(item.quantity != null ? { quantity: item.quantity } : {}),
    ...(item.unit ? { unit: item.unit } : {}),
    ...(item.note ? { note: item.note } : {}),
  }));
  return `${JSON.stringify(payload, null, 2)}\n`;
}

/**
 * Aggregates and sums ingredients across all selected recipes, their batch multipliers,
 * and any manually added custom shopping items.
 */
export function aggregateShoppingList(
  recipes: ParsedRecipe[],
  plan: ShoppingPlanItem[],
  customItems: CustomShoppingItem[] = [],
  overrides: Record<string, ShoppingItemOverride> = {},
  excludedCustomKeys: string[] = []
): AggregatedIngredient[] {
  const recipeBySlug = new Map(recipes.map((r) => [r.slug, r]));
  const excludedSet = new Set(excludedCustomKeys);

  interface Bucket {
    key: string;
    name: string;
    quantity: number | null;
    unit: string | null;
    notes: Set<string>;
    occurrences: number;
    sources: Set<string>;
    normalized: string;
    tokens: string[];
  }

  const buckets = new Map<string, Bucket>();

  const addEntry = (entry: {
    displayName: string;
    quantity: number | null | undefined;
    unit: string | null | undefined;
    note?: string;
    normalized: string;
    tokens: string[];
    multiplier: number;
    source: string;
  }) => {
    const canonical = entry.normalized || normalizeSearchText(entry.displayName);
    const hasQty = typeof entry.quantity === 'number' && Number.isFinite(entry.quantity);

    let scaledQty: number | null = null;
    let baseUnit: string | null = null;

    if (hasQty) {
      const normalized = normalizeUnitToBase(entry.quantity!, entry.unit);
      scaledQty = normalized.quantity * entry.multiplier;
      baseUnit = normalized.unit;
    }

    const bucketKey = hasQty
      ? `${canonical}::${baseUnit ?? 'count'}`
      : `${canonical}::unquantified`;

    const existing = buckets.get(bucketKey);

    if (existing) {
      if (existing.quantity !== null && scaledQty !== null) {
        existing.quantity += scaledQty;
      }
      if (entry.note?.trim()) {
        existing.notes.add(entry.note.trim());
      }
      existing.occurrences += entry.multiplier;
      existing.sources.add(entry.source);
    } else {
      buckets.set(bucketKey, {
        key: bucketKey,
        name: entry.displayName,
        quantity: scaledQty,
        unit: baseUnit,
        notes: new Set(entry.note?.trim() ? [entry.note.trim()] : []),
        occurrences: entry.multiplier,
        sources: new Set([entry.source]),
        normalized: entry.normalized,
        tokens: entry.tokens,
      });
    }
  };

  for (const item of plan) {
    if (item.count < 1) continue;
    const recipe = recipeBySlug.get(item.slug);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      const displayName = ing.name.trim() || ing.raw;
      addEntry({
        displayName,
        quantity: ing.quantity,
        unit: ing.unit,
        normalized: ing.normalized,
        tokens: ing.tokens,
        multiplier: item.count,
        source: recipe.title,
      });
    }
  }

  for (const custom of customItems) {
    const displayName = custom.name.trim();
    if (!displayName) continue;
    if (excludedSet.has(getCustomItemBucketKey(custom))) continue;
    const { normalized, tokens } = normalizeIngredientName(displayName);
    addEntry({
      displayName,
      quantity: custom.quantity,
      unit: custom.unit,
      note: custom.note,
      normalized,
      tokens,
      multiplier: 1,
      source: CUSTOM_SHOPPING_SOURCE_LABEL,
    });
  }

  const results: AggregatedIngredient[] = [];
  for (const b of buckets.values()) {
    let finalQty = b.quantity;
    let finalUnit = b.unit;

    if (finalQty !== null) {
      ({ quantity: finalQty, unit: finalUnit } = formatScaledBaseUnit(finalQty, finalUnit));
    }

    const override = overrides[b.key];
    if (override) {
      if (override.quantity !== undefined) {
        finalQty = override.quantity;
      }
      if (override.unit !== undefined) {
        finalUnit = override.unit;
      }
    }

    const finalNote =
      override && override.note !== undefined
        ? override.note.trim() || undefined
        : b.notes.size > 0
          ? Array.from(b.notes).join('; ')
          : undefined;

    results.push({
      key: b.key,
      name: b.name,
      quantity: finalQty,
      unit: finalUnit,
      ...(finalNote ? { note: finalNote } : {}),
      occurrences: b.occurrences,
      sources: Array.from(b.sources),
      normalized: b.normalized,
      tokens: b.tokens,
    });
  }

  return results.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

export function formatShoppingListText(
  selectedRecipes: Array<{ recipe: ParsedRecipe; count: number }>,
  ingredients: AggregatedIngredient[]
): string {
  const ingredientLines = ingredients.map((item) => {
    const qtyStr = formatAggregatedQuantity(item.quantity, item.unit);
    const noteSuffix = item.note ? ` (${item.note})` : '';
    if (qtyStr) return `- ${qtyStr} ${item.name}${noteSuffix}`;
    return item.occurrences > 1
      ? `- ${item.name}${noteSuffix} (×${item.occurrences})`
      : `- ${item.name}${noteSuffix}`;
  });

  if (selectedRecipes.length === 0) {
    return ['Lista składników:', ...ingredientLines].join('\n');
  }

  const recipeLines = selectedRecipes.map(
    ({ recipe, count }) => `- ${recipe.title}${count > 1 ? ` (${count}×)` : ''}`
  );

  return [
    'Wybrane przepisy:',
    ...recipeLines,
    '',
    'Lista składników:',
    ...ingredientLines,
  ].join('\n');
}

/**
 * Inverts checked state for the given target ingredient keys while preserving
 * any checked keys outside `targetKeys` (e.g. hidden pantry items).
 */
export function invertCheckedShoppingKeys(
  currentChecked: string[],
  targetKeys: string[]
): string[] {
  const prevSet = new Set(currentChecked);
  const targetSet = new Set(targetKeys);
  const next = currentChecked.filter((key) => !targetSet.has(key));
  for (const key of targetKeys) {
    if (!prevSet.has(key)) {
      next.push(key);
    }
  }
  return next;
}
