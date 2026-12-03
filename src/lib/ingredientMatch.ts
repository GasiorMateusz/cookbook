import type {
  IngredientItem,
  IngredientMatchFilter,
  IngredientMatchResult,
  ParsedRecipe,
} from '../types';
import { normalizeSearchText } from './search';

const UNIT_WORDS = new Set([
  'g', 'gr', 'gram', 'gramow', 'gramy',
  'kg', 'kilogram', 'kilograma', 'kilogramow',
  'dag', 'dkg', 'dekagram', 'dekagramow',
  'ml', 'mililitr', 'mililitra', 'mililitrow',
  'l', 'litr', 'litra', 'litrow',
  'lyzka', 'lyzki', 'lyzek', 'lyzeczka', 'lyzeczki', 'lyzeczek',
  'szklanka', 'szklanki', 'szklanek',
  'zabek', 'zabki', 'zabkow',
  'szt', 'sztuk', 'sztuka', 'sztuki',
  'szczypta', 'szczypty',
  'garsc', 'garsci',
  'puszka', 'puszki', 'puszek',
  'opakowanie', 'opakowania', 'opakowan', 'op',
  'plaster', 'plastry', 'plastrow', 'plasterek', 'plasterki',
  'kawalek', 'kawalki', 'kawalkow',
  'lisc', 'liscie', 'lisci',
  'galazka', 'galazki', 'galazek',
  'peczek', 'peczki', 'peczkow',
  'tbsp', 'tsp', 'cup', 'cups', 'oz', 'lb', 'lbs',
  'ok', 'około', 'okolo', 'do', 'smaku', 'wedlug', 'uznania', 'swiezy', 'swieza', 'swieze', 'swiezych',
  'duzy', 'duza', 'duze', 'duzych', 'maly', 'mala', 'male', 'malych', 'sredni', 'srednia', 'srednie', 'srednich',
]);

const STAPLE_TOKENS = new Set(['sol', 'soli', 'pieprz', 'pieprzu', 'woda', 'wody']);

/**
 * Normalizes Polish inflection stems for common cooking ingredients so e.g.
 * "czosnku" <-> "czosnek", "jajek" <-> "jajko", "masla" <-> "maslo".
 */
function canonicalizeToken(token: string): string {
  if (token.startsWith('czosn')) return 'czosnek';
  if (token.startsWith('ziemni')) return 'ziemniak';
  if (token.startsWith('pomidor')) return 'pomidor';
  if (token.startsWith('cebul')) return 'cebula';
  if (token.startsWith('makaron')) return 'makaron';
  if (token.startsWith('marchew')) return 'marchew';
  if (token.startsWith('papryk')) return 'papryka';
  if (token.startsWith('ogork') || token.startsWith('ogorek')) return 'ogorek';
  if (token.startsWith('jaj')) return 'jajko';
  if (token.startsWith('masl')) return 'maslo';
  if (token.startsWith('mlek')) return 'mleko';
  if (token.startsWith('smietan')) return 'smietana';
  if (token.startsWith('oliw')) return 'oliwa';
  if (token.startsWith('olej')) return 'olej';
  if (token.startsWith('kurczak') || token.startsWith('piers')) return 'kurczak';
  if (token.startsWith('ryz')) return 'ryz';
  if (token.startsWith('ser')) return 'ser';
  if (token.startsWith('pieczyw') || token.startsWith('chleb')) return 'chleb';
  if (token.startsWith('cytryn')) return 'cytryna';
  if (token.startsWith('bazyl')) return 'bazylia';
  if (token.startsWith('pietrusz')) return 'pietruszka';
  if (token.startsWith('cukini')) return 'cukinia';
  if (token.startsWith('pieczark')) return 'pieczarka';
  if (token.startsWith('fasol')) return 'fasola';
  if (token.startsWith('kapust')) return 'kapusta';
  if (token.startsWith('jablk')) return 'jablko';
  if (token.startsWith('maki') || token === 'maka' || token === 'make') return 'maka';
  return token;
}

/**
 * Strips quantities, units, and parenthetical notes from an ingredient line,
 * returning a normalized string and token list for matching.
 */
export function normalizeIngredientName(raw: string): { normalized: string; tokens: string[] } {
  const withoutParens = raw.replace(/\([^)]*\)/g, ' ');
  // Remove leading numbers/fractions/ranges like "1/2", "2-3", "400g", "1.5"
  const withoutNumbers = withoutParens.replace(/\b\d+([.,/–-]\d+)*\b/g, ' ');
  const clean = normalizeSearchText(withoutNumbers);
  const rawTokens = clean
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !UNIT_WORDS.has(t));

  const tokens = Array.from(new Set(rawTokens.map(canonicalizeToken)));
  return {
    normalized: tokens.join(' '),
    tokens,
  };
}

function singleTermMatchesIngredient(pantryTerm: string, ingredient: IngredientItem): boolean {
  const normPantry = normalizeIngredientName(pantryTerm);
  const queryTokens = normPantry.tokens.length > 0
    ? normPantry.tokens
    : normalizeSearchText(pantryTerm).split(' ').filter(Boolean).map(canonicalizeToken);

  if (queryTokens.length === 0) return false;

  return queryTokens.every((qt) =>
    ingredient.tokens.some((it) => {
      if (it === qt) return true;
      if (qt.length >= 4 && it.length >= 4) {
        return it.startsWith(qt.slice(0, 4)) || qt.startsWith(it.slice(0, 4));
      }
      return false;
    })
  );
}

function isStapleIngredient(ingredient: IngredientItem): boolean {
  return (
    ingredient.tokens.length > 0 &&
    ingredient.tokens.every((t) => STAPLE_TOKENS.has(t))
  );
}

export interface MatchOptions {
  ignoreStaples?: boolean;
}

/**
 * Evaluates how well a recipe matches the user's available pantry ingredients.
 */
export function evaluateRecipeIngredients(
  recipe: ParsedRecipe,
  pantryItems: string[],
  options: MatchOptions = {}
): IngredientMatchResult {
  const cleanPantry = pantryItems.map((p) => p.trim()).filter(Boolean);
  const ingredientsToCheck = options.ignoreStaples
    ? recipe.ingredients.filter((ing) => !isStapleIngredient(ing))
    : recipe.ingredients;

  const matchedIngredients: IngredientItem[] = [];
  const missingIngredients: IngredientItem[] = [];
  const matchedQuerySet = new Set<string>();

  for (const ing of ingredientsToCheck) {
    let matched = false;
    for (const pantryTerm of cleanPantry) {
      if (singleTermMatchesIngredient(pantryTerm, ing)) {
        matched = true;
        matchedQuerySet.add(pantryTerm);
      }
    }
    if (matched) {
      matchedIngredients.push(ing);
    } else {
      missingIngredients.push(ing);
    }
  }

  const totalIngredients = ingredientsToCheck.length;
  const matchCount = matchedIngredients.length;
  const missingCount = missingIngredients.length;
  const matchRatio = totalIngredients > 0 ? matchCount / totalIngredients : 0;

  return {
    recipe,
    matchedIngredients,
    missingIngredients,
    matchedQueryTerms: Array.from(matchedQuerySet),
    matchCount,
    missingCount,
    totalIngredients,
    matchRatio,
  };
}

/**
 * Filters and ranks recipes by how well they match the given pantry ingredients.
 * - `all`: requires at least 1 matched ingredient when pantry is non-empty, sorted by best coverage & fewest missing.
 * - `max-1-missing`: recipes missing at most 1 ingredient (and matching at least 1).
 * - `exact`: recipes where all ingredients are available (0 missing).
 */
export function filterAndRankRecipesByIngredients(
  recipes: ParsedRecipe[],
  pantryItems: string[],
  mode: IngredientMatchFilter = 'all',
  options: MatchOptions = {}
): IngredientMatchResult[] {
  const cleanPantry = pantryItems.map((p) => p.trim()).filter(Boolean);

  if (cleanPantry.length === 0) {
    return recipes.map((recipe) => ({
      recipe,
      matchedIngredients: [],
      missingIngredients: recipe.ingredients,
      matchedQueryTerms: [],
      matchCount: 0,
      missingCount: recipe.ingredients.length,
      totalIngredients: recipe.ingredients.length,
      matchRatio: 0,
    }));
  }

  const evaluated = recipes.map((r) => evaluateRecipeIngredients(r, cleanPantry, options));

  const filtered = evaluated.filter((res) => {
    if (res.totalIngredients === 0) return false;
    if (mode === 'exact') return res.missingCount === 0 && res.matchCount > 0;
    if (mode === 'max-1-missing') return res.missingCount <= 1 && res.matchCount > 0;
    return res.matchCount > 0;
  });

  return filtered.sort((a, b) => {
    // 1. Prioritize recipes with fewest missing ingredients when both have good overlap
    if (a.missingCount !== b.missingCount && (a.missingCount <= 1 || b.missingCount <= 1)) {
      if (a.missingCount <= 1 && b.missingCount <= 1) {
        if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
        return a.missingCount - b.missingCount;
      }
      return a.missingCount - b.missingCount;
    }
    // 2. Higher match ratio (percentage of recipe covered)
    if (Math.abs(b.matchRatio - a.matchRatio) > 0.001) {
      return b.matchRatio - a.matchRatio;
    }
    // 3. More matched ingredients overall
    if (b.matchCount !== a.matchCount) {
      return b.matchCount - a.matchCount;
    }
    // 4. Fewer missing ingredients
    if (a.missingCount !== b.missingCount) {
      return a.missingCount - b.missingCount;
    }
    return a.recipe.title.localeCompare(b.recipe.title, 'pl');
  });
}

/**
 * Extracts the most common normalized ingredient keywords across a recipe catalog
 * for quick-select chips in the UI.
 */
export function extractPopularIngredients(recipes: ParsedRecipe[], limit = 16): string[] {
  const counts = new Map<string, number>();
  for (const recipe of recipes) {
    const seenInRecipe = new Set<string>();
    for (const ing of recipe.ingredients) {
      if (isStapleIngredient(ing)) continue;
      for (const token of ing.tokens) {
        if (token.length >= 3 && !seenInRecipe.has(token)) {
          seenInRecipe.add(token);
          counts.set(token, (counts.get(token) ?? 0) + 1);
        }
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl'))
    .slice(0, limit)
    .map(([token]) => token);
}
