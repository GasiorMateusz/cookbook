import { formatRecipeFile, parseRecipe } from './recipeParser';
import { parseIngredientLine } from './ingredientSchema';
import type { ParsedRecipe } from '../types';
import { normalizeSearchText } from './search';

interface JsonLdRecipeNode {
  '@type'?: string | string[];
  name?: string;
  recipeIngredient?: unknown;
  recipeInstructions?: unknown;
  recipeCuisine?: string | string[];
  recipeCategory?: string | string[];
  keywords?: string | string[];
  prepTime?: string;
  cookTime?: string;
  totalTime?: string;
  recipeYield?: string | string[] | number;
}

function isRecipeType(typeVal: unknown): boolean {
  if (typeof typeVal === 'string') return typeVal.toLowerCase() === 'recipe';
  if (Array.isArray(typeVal)) return typeVal.some((t) => String(t).toLowerCase() === 'recipe');
  return false;
}

function findRecipeNode(obj: unknown): JsonLdRecipeNode | null {
  if (!obj || typeof obj !== 'object') return null;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }

  const record = obj as Record<string, unknown>;
  if (isRecipeType(record['@type'])) {
    return record as JsonLdRecipeNode;
  }
  if (Array.isArray(record['@graph'])) {
    return findRecipeNode(record['@graph']);
  }
  return null;
}

/**
 * Converts ISO 8601 duration (e.g. "PT30M", "PT1H15M") to human-readable Polish text.
 */
export function formatIsoDuration(iso?: string): string | undefined {
  if (!iso || typeof iso !== 'string') return undefined;
  const match = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return iso;
  const days = match[1] ? Number(match[1]) : 0;
  const hours = match[2] ? Number(match[2]) : 0;
  const mins = match[3] ? Number(match[3]) : 0;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} d`);
  if (hours > 0) parts.push(`${hours} godz.`);
  if (mins > 0) parts.push(`${mins} min`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

function extractInstructions(raw: unknown): string[] {
  if (!raw) return [];
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(raw)) {
    const out: string[] = [];
    for (const item of raw) {
      if (typeof item === 'string') {
        const t = item.trim();
        if (t) out.push(t);
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        if (typeof rec.text === 'string' && rec.text.trim()) {
          out.push(rec.text.trim());
        } else if (Array.isArray(rec.itemListElement)) {
          out.push(...extractInstructions(rec.itemListElement));
        }
      }
    }
    return out;
  }
  return [];
}

function toStringArray(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [String(val)];
}

/**
 * Extracts a Schema.org Recipe from HTML (<script type="application/ld+json">) or raw JSON.
 */
export function parseJsonLdRecipe(htmlOrJson: string, sourceUrl?: string): ParsedRecipe | null {
  const jsonBlocks: string[] = [];

  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRegex.exec(htmlOrJson)) !== null) {
    if (m[1]) jsonBlocks.push(m[1].trim());
  }

  if (jsonBlocks.length === 0 && htmlOrJson.trim().startsWith('{')) {
    jsonBlocks.push(htmlOrJson.trim());
  }
  if (jsonBlocks.length === 0 && htmlOrJson.trim().startsWith('[')) {
    jsonBlocks.push(htmlOrJson.trim());
  }

  for (const block of jsonBlocks) {
    try {
      const parsed = JSON.parse(block);
      const node = findRecipeNode(parsed);
      if (!node || !node.name) continue;

      const ingredients = Array.isArray(node.recipeIngredient)
        ? node.recipeIngredient
            .map((i) => String(i).trim())
            .filter(Boolean)
            .map(parseIngredientLine)
        : [];
      const steps = extractInstructions(node.recipeInstructions);

      const cuisines = toStringArray(node.recipeCuisine);
      const cuisine = cuisines[0] || 'Inna';

      const tags = Array.from(
        new Set([
          ...toStringArray(node.recipeCategory),
          ...toStringArray(node.keywords),
        ])
      ).slice(0, 8);

      const servings = Array.isArray(node.recipeYield)
        ? String(node.recipeYield[0] ?? '')
        : node.recipeYield !== undefined
          ? String(node.recipeYield)
          : undefined;

      const rawText = formatRecipeFile({
        title: node.name.trim(),
        cuisine,
        tags,
        prepTime: formatIsoDuration(node.prepTime),
        cookTime: formatIsoDuration(node.cookTime || node.totalTime),
        servings: servings || undefined,
        source: sourceUrl,
        ingredients,
        steps,
      });

      const slug =
        normalizeSearchText(node.name).replace(/\s+/g, '-') || `przepis-${Date.now()}`;
      return parseRecipe(rawText, slug);
    } catch {
      // Ignore malformed JSON-LD blocks and continue
    }
  }

  return null;
}

/**
 * Fallback parser for plain pasted recipe text (e.g. copied from a cooking blog).
 * Detects ingredients and steps even without [Składniki]/[Przygotowanie] headers.
 */
export function parsePastedRecipeText(
  rawText: string,
  fallbackTitle = 'Nowy przepis',
  fallbackCuisine = 'Inna'
): ParsedRecipe {
  let trimmed = rawText.trim();
  // Strip optional ```json ... ``` markdown fences from AI responses
  const fenceMatch = trimmed.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (fenceMatch) {
    trimmed = fenceMatch[1].trim();
  }
  // If it already uses our frontmatter or section format, parse directly
  if (
    trimmed.startsWith('---') ||
    /\[(składniki|skladniki|przygotowanie|ingredients|steps)\]/i.test(trimmed)
  ) {
    const slug =
      normalizeSearchText(fallbackTitle).replace(/\s+/g, '-') || `przepis-${Date.now()}`;
    return parseRecipe(trimmed, slug);
  }

  // If it's our own JSON recipe format
  if (trimmed.startsWith('{') && !trimmed.includes('"@type"')) {
    const slug =
      normalizeSearchText(fallbackTitle).replace(/\s+/g, '-') || `przepis-${Date.now()}`;
    return parseRecipe(trimmed, slug);
  }

  // If it's HTML or JSON-LD
  if (trimmed.includes('application/ld+json') || trimmed.startsWith('{')) {
    const jsonLd = parseJsonLdRecipe(trimmed);
    if (jsonLd) return jsonLd;
  }

  // Heuristic split: bullet lines or lines with quantities -> ingredients, numbered/longer lines -> steps
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const ingredients: string[] = [];
  const steps: string[] = [];
  let mode: 'auto' | 'ingredients' | 'steps' = 'auto';

  for (const line of lines) {
    if (/^(składniki|skladniki|ingredients)\s*:?$/i.test(line)) {
      mode = 'ingredients';
      continue;
    }
    if (/^(przygotowanie|wykonanie|kroki|instrukcja|directions|steps)\s*:?$/i.test(line)) {
      mode = 'steps';
      continue;
    }

    const cleaned = line.replace(/^([-*•]|\d+[.)])\s+/, '').trim();
    if (!cleaned) continue;

    if (mode === 'ingredients') {
      ingredients.push(cleaned);
    } else if (mode === 'steps') {
      steps.push(cleaned);
    } else {
      // Auto-detect
      if (/^\d+[.)]\s+/.test(line) || cleaned.length > 65) {
        steps.push(cleaned);
      } else {
        ingredients.push(cleaned);
      }
    }
  }

  const formatted = formatRecipeFile({
    title: fallbackTitle,
    cuisine: fallbackCuisine,
    ingredients,
    steps,
  });
  const slug =
    normalizeSearchText(fallbackTitle).replace(/\s+/g, '-') || `przepis-${Date.now()}`;
  return parseRecipe(formatted, slug);
}
