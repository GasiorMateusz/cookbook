import type { ParsedRecipe } from '../types';

/**
 * Normalizes text for Polish diacritic-insensitive search.
 * Converts ą->a, ć->c, ę->e, ł->l, ń->n, ó->o, ś->s, ź/ż->z.
 */
export function normalizeSearchText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cuisineToSlug(cuisine: string): string {
  const norm = normalizeSearchText(cuisine);
  return norm.replace(/\s+/g, '-').replace(/^-+|-+$/g, '') || 'inne';
}

export function matchRecipeByText(recipe: ParsedRecipe, query: string): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;

  const queryTokens = normQuery.split(' ').filter(Boolean);
  const haystack = normalizeSearchText(
    [
      recipe.title,
      recipe.cuisine,
      ...recipe.tags,
      ...recipe.ingredients.map((i) => i.raw),
    ].join(' ')
  );

  return queryTokens.every((token) => haystack.includes(token));
}

export function extractCatalogTags(recipes: ParsedRecipe[]): string[] {
  const tagSet = new Set<string>();
  for (const r of recipes) {
    if (r.cuisine && r.cuisine !== 'Inna') {
      tagSet.add(r.cuisine);
    }
    for (const tag of r.tags) {
      const trimmed = tag.trim();
      if (trimmed) tagSet.add(trimmed);
    }
  }
  return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'pl'));
}
