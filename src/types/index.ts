export type Route =
  | { type: 'catalog' }
  | { type: 'recipe'; slug: string }
  | { type: 'cuisine'; slug: string }
  | { type: 'not-found'; path: string };

export interface IngredientItem {
  /** Original display line, e.g. "400 g pomidorów krojonych" */
  raw: string;
  /** Optional group heading if ingredients are grouped, e.g. "Sos" */
  group?: string;
  /** Normalized canonical ingredient name for matching, e.g. "pomidor" */
  normalized: string;
  /** Tokenized words from normalized ingredient name */
  tokens: string[];
}

export interface RecipeStep {
  index: number;
  text: string;
  group?: string;
}

export interface RecipeMetadata {
  title: string;
  cuisine: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  source?: string;
  tags: string[];
}

export interface ParsedRecipe extends RecipeMetadata {
  slug: string;
  rawText: string;
  ingredients: IngredientItem[];
  steps: RecipeStep[];
  notes: string[];
  isCustom?: boolean;
  isEdited?: boolean;
  createdAt?: number;
}

export type IngredientMatchFilter = 'all' | 'max-1-missing' | 'exact';

export interface IngredientMatchResult {
  recipe: ParsedRecipe;
  matchedIngredients: IngredientItem[];
  missingIngredients: IngredientItem[];
  matchedQueryTerms: string[];
  matchCount: number;
  missingCount: number;
  totalIngredients: number;
  matchRatio: number;
}
