import type { IngredientItem, ParsedRecipe, RecipeStep, StructuredIngredient } from '../types';
import { normalizeIngredientName } from './ingredientMatch';
import {
  formatStructuredIngredient,
  parseIngredientLine,
  toCleanStructuredIngredient,
} from './ingredientSchema';
import { normalizeCookedDates } from './cookedHistory';

export interface RecipeJsonRecord {
  title: string;
  cuisine?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  source?: string;
  tags?: string[];
  ingredients: StructuredIngredient[];
  steps: string[];
  notes?: string[];
  cookedDates?: string[];
}

/**
 * Parses YAML-like frontmatter from raw text (fallback for pasted text recipes).
 */
export function parseFrontmatter(rawContent: string): {
  metadata: Record<string, string | string[]>;
  body: string;
} {
  const trimmed = rawContent.replace(/^\uFEFF/, '').trimStart();
  const match = trimmed.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);

  if (!match) {
    return { metadata: {}, body: rawContent.trim() };
  }

  const rawYaml = match[1];
  const body = match[2].trim();
  const metadata: Record<string, string | string[]> = {};
  let currentListKey: string | null = null;

  for (const line of rawYaml.split(/\r?\n/)) {
    const listItemMatch = line.match(/^\s*-\s+(.+)$/);
    if (listItemMatch && currentListKey) {
      const existing = metadata[currentListKey];
      const itemVal = listItemMatch[1].trim().replace(/^['"]|['"]$/g, '');
      if (Array.isArray(existing) && itemVal) {
        existing.push(itemVal);
      }
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      currentListKey = null;
      continue;
    }

    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();

    if (val === '') {
      metadata[key] = [];
      currentListKey = key;
    } else if (val.startsWith('[') && val.endsWith(']')) {
      metadata[key] = val
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
      currentListKey = null;
    } else {
      metadata[key] = val.replace(/^['"]|['"]$/g, '');
      currentListKey = null;
    }
  }

  return { metadata, body };
}

type ActiveSection = 'none' | 'ingredients' | 'steps' | 'notes';

function detectSectionHeader(line: string): ActiveSection | null {
  const bracketMatch = line.match(/^\[([^\]]+)\]$/);
  const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
  const label = (bracketMatch?.[1] ?? headingMatch?.[1] ?? '').trim().toLowerCase();
  if (!label) return null;

  if (label.includes('skladnik') || label.includes('składnik') || label.includes('ingredient')) {
    return 'ingredients';
  }
  if (
    label.includes('przygotowan') ||
    label.includes('krok') ||
    label.includes('instrukc') ||
    label.includes('step') ||
    label.includes('direction') ||
    label.includes('method')
  ) {
    return 'steps';
  }
  if (label.includes('uwag') || label.includes('wskaz') || label.includes('note') || label.includes('tip')) {
    return 'notes';
  }
  return null;
}

function toIngredientItem(input: unknown, group?: string): IngredientItem | null {
  let structured: StructuredIngredient | null = null;

  if (typeof input === 'string') {
    const cleaned = input.trim();
    if (!cleaned) return null;
    structured = parseIngredientLine(cleaned);
  } else if (input && typeof input === 'object') {
    const obj = input as Partial<StructuredIngredient>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name) return null;
    structured = toCleanStructuredIngredient({
      name,
      quantity: typeof obj.quantity === 'number' ? obj.quantity : undefined,
      unit: typeof obj.unit === 'string' ? obj.unit : undefined,
      note: typeof obj.note === 'string' ? obj.note : undefined,
    });
  }

  if (!structured || !structured.name) return null;

  const raw = formatStructuredIngredient(structured);
  const { normalized, tokens } = normalizeIngredientName(structured.name);
  return {
    ...structured,
    raw,
    ...(group ? { group } : {}),
    normalized,
    tokens,
  };
}

function buildIngredients(rawIngredients: unknown[]): IngredientItem[] {
  return rawIngredients
    .map((item) => toIngredientItem(item))
    .filter((item): item is IngredientItem => item !== null);
}

function buildSteps(rawSteps: string[]): RecipeStep[] {
  return rawSteps
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text, idx) => ({ index: idx + 1, text }));
}

/**
 * Extracts a clean plain URL if wrapped in Markdown link syntax like [url](url) or <url>.
 */
export function sanitizeSourceUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const mdMatch = trimmed.match(/^\[[^\]]*\]\((https?:\/\/[^)\s]+)\)$/i);
  if (mdMatch) return mdMatch[1];
  const angleMatch = trimmed.match(/^<(https?:\/\/[^>\s]+)>$/i);
  if (angleMatch) return angleMatch[1];
  return trimmed;
}

/**
 * Parses a JSON recipe object into a structured ParsedRecipe.
 */
export function parseRecipeJson(data: unknown, slug: string, rawText?: string): ParsedRecipe {
  const rec = (data && typeof data === 'object' ? data : {}) as Partial<RecipeJsonRecord>;
  const title =
    typeof rec.title === 'string' && rec.title.trim()
      ? rec.title.trim()
      : slug.replace(/-/g, ' ');
  const cuisine =
    typeof rec.cuisine === 'string' && rec.cuisine.trim() ? rec.cuisine.trim() : 'Inna';

  const tags = Array.isArray(rec.tags)
    ? rec.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const ingredients = Array.isArray(rec.ingredients)
    ? buildIngredients(rec.ingredients)
    : [];

  const steps = Array.isArray(rec.steps)
    ? buildSteps(rec.steps.map((s) => String(s)))
    : [];

  const notes = Array.isArray(rec.notes)
    ? rec.notes.map((n) => String(n).trim()).filter(Boolean)
    : [];

  const cookedDates = normalizeCookedDates(rec.cookedDates);

  return {
    slug,
    title,
    cuisine,
    prepTime: typeof rec.prepTime === 'string' && rec.prepTime.trim() ? rec.prepTime.trim() : undefined,
    cookTime: typeof rec.cookTime === 'string' && rec.cookTime.trim() ? rec.cookTime.trim() : undefined,
    servings: typeof rec.servings === 'string' && rec.servings.trim() ? rec.servings.trim() : undefined,
    source: typeof rec.source === 'string' ? sanitizeSourceUrl(rec.source) : undefined,
    tags,
    rawText: rawText ?? JSON.stringify(data, null, 2),
    ingredients,
    steps,
    notes,
    ...(cookedDates.length > 0 ? { cookedDates } : {}),
  };
}

/**
 * Parses a recipe from JSON (primary) or frontmatter/sectioned text (fallback).
 */
export function parseRecipe(rawText: string, slug: string): ParsedRecipe {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parseRecipeJson(parsed, slug, rawText);
      }
    } catch {
      // Fall through to text parser
    }
  }

  const { metadata, body } = parseFrontmatter(rawText);

  const title =
    (typeof metadata.title === 'string' && metadata.title) ||
    slug.replace(/-/g, ' ');
  const cuisine =
    (typeof metadata.cuisine === 'string' && metadata.cuisine) || 'Inna';
  const prepTime =
    typeof metadata.prepTime === 'string' ? metadata.prepTime : undefined;
  const cookTime =
    typeof metadata.cookTime === 'string' ? metadata.cookTime : undefined;
  const servings =
    typeof metadata.servings === 'string' ? metadata.servings : undefined;
  const source =
    typeof metadata.source === 'string' ? sanitizeSourceUrl(metadata.source) : undefined;

  const rawTags = metadata.tags;
  const tags: string[] = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string' && rawTags
      ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

  const ingredients: IngredientItem[] = [];
  const steps: RecipeStep[] = [];
  const notes: string[] = [];

  let currentSection: ActiveSection = 'none';
  let currentGroup: string | undefined;

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const nextSection = detectSectionHeader(line);
    if (nextSection) {
      currentSection = nextSection;
      currentGroup = undefined;
      continue;
    }

    if (
      (currentSection === 'ingredients' || currentSection === 'steps') &&
      !line.startsWith('-') &&
      !line.startsWith('*') &&
      !/^\d+[.)]\s+/.test(line) &&
      line.endsWith(':') &&
      line.length < 60
    ) {
      currentGroup = line.slice(0, -1).replace(/^\*\*|\*\*$/g, '').trim();
      continue;
    }

    if (currentSection === 'ingredients') {
      const cleaned = line.replace(/^[-*•]\s+/, '').trim();
      if (!cleaned) continue;
      const item = toIngredientItem(cleaned, currentGroup);
      if (item) ingredients.push(item);
    } else if (currentSection === 'steps') {
      const cleaned = line.replace(/^(\d+[.)]\s+|[-*•]\s+)/, '').trim();
      if (!cleaned) continue;
      steps.push({
        index: steps.length + 1,
        text: cleaned,
        group: currentGroup,
      });
    } else if (currentSection === 'notes') {
      const cleaned = line.replace(/^[-*•]\s+/, '').trim();
      if (cleaned) notes.push(cleaned);
    }
  }

  return {
    slug,
    title,
    cuisine,
    prepTime,
    cookTime,
    servings,
    source,
    tags,
    rawText,
    ingredients,
    steps,
    notes,
  };
}

/**
 * Formats a recipe object into pretty-printed JSON for storage in recipes/<slug>.json.
 */
export function formatRecipeFile(recipe: {
  title: string;
  cuisine: string;
  tags?: string[];
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  source?: string;
  ingredients: Array<StructuredIngredient | string>;
  steps: string[];
  notes?: string[];
  cookedDates?: string[];
}): string {
  const structuredIngredients = recipe.ingredients
    .map((ing) =>
      typeof ing === 'string'
        ? parseIngredientLine(ing)
        : toCleanStructuredIngredient(ing)
    )
    .filter((ing) => ing.name.length > 0);

  const cookedDates = normalizeCookedDates(recipe.cookedDates);

  const payload: RecipeJsonRecord = {
    title: recipe.title,
    cuisine: recipe.cuisine || 'Inna',
    ...(recipe.prepTime ? { prepTime: recipe.prepTime } : {}),
    ...(recipe.cookTime ? { cookTime: recipe.cookTime } : {}),
    ...(recipe.servings ? { servings: recipe.servings } : {}),
    ...(recipe.source ? { source: sanitizeSourceUrl(recipe.source) } : {}),
    tags: recipe.tags ?? [],
    ingredients: structuredIngredients,
    steps: recipe.steps,
    ...(recipe.notes && recipe.notes.length > 0 ? { notes: recipe.notes } : {}),
    ...(cookedDates.length > 0 ? { cookedDates } : {}),
  };

  return `${JSON.stringify(payload, null, 2)}\n`;
}

/**
 * Loads all bundled .json recipe files from /recipes using Vite's import.meta.glob.
 */
export function loadAllRecipes(): ParsedRecipe[] {
  const modules = import.meta.glob('../../recipes/*.json', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;

  const recipes: ParsedRecipe[] = [];

  for (const [path, rawContent] of Object.entries(modules)) {
    const filename = path.split('/').pop() || 'przepis.json';
    const slug = filename.replace(/\.json$/i, '');
    recipes.push(parseRecipe(rawContent, slug));
  }

  return recipes.sort((a, b) => a.title.localeCompare(b.title, 'pl'));
}
