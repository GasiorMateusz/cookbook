export type Route =
  | { type: 'catalog' }
  | { type: 'recipe'; slug: string }
  | { type: 'cuisine'; slug: string }
  | { type: 'shopping' }
  | { type: 'history' }
  | { type: 'measurements' }
  | { type: 'fructose' }
  | { type: 'settings' }
  | { type: 'not-found'; path: string };

export type FructoseRating = 'safe' | 'caution' | 'avoid';

export type PersonalTolerance = 'happy' | 'neutral' | 'sad';

export type FructoseCategory =
  | 'Owoce'
  | 'Warzywa'
  | 'Słodziki i cukry'
  | 'Zboża i pieczywo'
  | 'Nabiał i jaja'
  | 'Mięso, ryby i tłuszcze'
  | 'Przyprawy, zioła i dodatki'
  | 'Napoje i inne';

export interface FructoseEntry {
  id: string;
  name: string;
  rating: FructoseRating;
  category: FructoseCategory;
  /** Optional fructose-to-glucose ratio (e.g. "2.43:1") from food composition databases */
  fructoseGlucoseRatio?: string;
  reason?: string;
  note?: string;
  isCustom?: boolean;
  isEdited?: boolean;
}

export interface TimerSettings {
  autoStart: boolean;
  autoHidePopup: boolean;
  autoHideDelaySec: number;
  closeOnBlur: boolean;
  repeatBeep: boolean;
  repeatIntervalSec: number;
  repeatDurationSec: number;
}

export interface StructuredIngredient {
  /** Base ingredient name, e.g. "pomidor" */
  name: string;
  /** Numeric quantity, or null/undefined if unquantified */
  quantity?: number | null;
  /** Canonical unit (e.g. "g", "ml", "łyżka", "ząbek"), or null/undefined */
  unit?: string | null;
  /** Optional preparation or qualifier note, e.g. "krojonych" or "do smaku" */
  note?: string;
}

export interface IngredientItem extends StructuredIngredient {
  /** Formatted display line, e.g. "400 g pomidor (krojonych)" */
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
  cookedDates?: string[];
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

export interface ShoppingPlanItem {
  slug: string;
  count: number;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string;
}

export interface ShoppingItemOverride {
  quantity?: number | null;
  unit?: string | null;
  note?: string;
}

export interface AggregatedIngredient {
  /** Unique stable key for checkbox state & React keys */
  key: string;
  /** Display name of the ingredient (e.g. "pomidor" or "sól i pieprz do smaku") */
  name: string;
  /** Summed numeric quantity, or null when unquantified */
  quantity: number | null;
  /** Normalized display unit (e.g. "g", "kg", "ml", "l", "łyżka", "ząbek"), or null */
  unit: string | null;
  /** Optional note/comment (e.g. producer name) */
  note?: string;
  /** Number of occurrences summed (useful for unquantified items like "sól do smaku") */
  occurrences: number;
  /** Titles of recipes contributing to this ingredient */
  sources: string[];
  /** Normalized canonical name for pantry matching */
  normalized: string;
  /** Canonical tokens for pantry matching */
  tokens: string[];
}
