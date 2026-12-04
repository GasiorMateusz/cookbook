import type { AggregatedIngredient, ParsedRecipe, ShoppingPlanItem } from '../types';
import {
  formatAggregatedQuantity,
  formatUnitLabel,
  normalizeUnitToBase,
  parseIngredientLine,
  roundQuantity,
} from './ingredientSchema';
import { normalizeSearchText } from './search';

export { formatAggregatedQuantity, formatUnitLabel, parseIngredientLine };

/**
 * Aggregates and sums ingredients across all selected recipes and their batch multipliers.
 */
export function aggregateShoppingList(
  recipes: ParsedRecipe[],
  plan: ShoppingPlanItem[]
): AggregatedIngredient[] {
  const recipeBySlug = new Map(recipes.map((r) => [r.slug, r]));

  interface Bucket {
    key: string;
    name: string;
    quantity: number | null;
    unit: string | null;
    occurrences: number;
    sources: Set<string>;
    normalized: string;
    tokens: string[];
  }

  const buckets = new Map<string, Bucket>();

  for (const item of plan) {
    if (item.count < 1) continue;
    const recipe = recipeBySlug.get(item.slug);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      const displayName = ing.name.trim() || ing.raw;
      const canonical = ing.normalized || normalizeSearchText(displayName);
      const hasQty = typeof ing.quantity === 'number' && Number.isFinite(ing.quantity);

      let scaledQty: number | null = null;
      let baseUnit: string | null = null;

      if (hasQty) {
        const normalized = normalizeUnitToBase(ing.quantity!, ing.unit);
        scaledQty = normalized.quantity * item.count;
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
        existing.occurrences += item.count;
        existing.sources.add(recipe.title);
      } else {
        buckets.set(bucketKey, {
          key: bucketKey,
          name: displayName,
          quantity: scaledQty,
          unit: baseUnit,
          occurrences: item.count,
          sources: new Set([recipe.title]),
          normalized: ing.normalized,
          tokens: ing.tokens,
        });
      }
    }
  }

  const results: AggregatedIngredient[] = [];
  for (const b of buckets.values()) {
    let finalQty = b.quantity;
    let finalUnit = b.unit;

    if (finalQty !== null) {
      if (finalUnit === 'g' && finalQty >= 1000) {
        finalQty = roundQuantity(finalQty / 1000);
        finalUnit = 'kg';
      } else if (finalUnit === 'ml' && finalQty >= 1000) {
        finalQty = roundQuantity(finalQty / 1000);
        finalUnit = 'l';
      } else {
        finalQty = roundQuantity(finalQty);
      }
    }

    results.push({
      key: b.key,
      name: b.name,
      quantity: finalQty,
      unit: finalUnit,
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
  const recipeLines = selectedRecipes.map(
    ({ recipe, count }) => `- ${recipe.title}${count > 1 ? ` (${count}×)` : ''}`
  );
  const ingredientLines = ingredients.map((item) => {
    const qtyStr = formatAggregatedQuantity(item.quantity, item.unit);
    if (qtyStr) return `- ${qtyStr} ${item.name}`;
    return item.occurrences > 1 ? `- ${item.name} (×${item.occurrences})` : `- ${item.name}`;
  });

  return [
    'Wybrane przepisy:',
    ...recipeLines,
    '',
    'Lista składników:',
    ...ingredientLines,
  ].join('\n');
}
