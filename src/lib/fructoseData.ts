import type { FructoseCategory, FructoseEntry, FructoseRating } from '../types';
import bundledFructoseJson from '../../fructose/ingredients.json';
import { normalizeSearchText } from './search';
import { downloadBlob } from './recipeExport';

export const VALID_FRUCTOSE_RATINGS = new Set<FructoseRating>(['safe', 'caution', 'avoid']);

export const FRUCTOSE_CATEGORIES: FructoseCategory[] = [
  'Owoce',
  'Warzywa',
  'Słodziki i cukry',
  'Zboża i pieczywo',
  'Nabiał i jaja',
  'Mięso, ryby i tłuszcze',
  'Przyprawy, zioła i dodatki',
  'Napoje i inne',
];

export const VALID_FRUCTOSE_CATEGORIES = new Set<FructoseCategory>(FRUCTOSE_CATEGORIES);

export const FRUCTOSE_FACTORS = [
  {
    title: 'Nadmiar wolnej fruktozy względem glukozy',
    description:
      'Glukoza pomaga wchłaniać fruktozę w jelicie cienkim. Gdy fruktozy jest więcej niż glukozy (np. jabłka, gruszki, miód, syrop z agawy), nadmiar nie wchłania się i fermentuje w jelitach.',
  },
  {
    title: 'Sorbitol i inne poliole (E420, ksylitol)',
    description:
      'Sorbitol blokuje transporter fruktozy (GLUT5) i dodatkowo sam obciąża jelita. Połączenie fruktozy i sorbitolu (np. śliwki, czereśnie, brzoskwinie, gruszki) działa wyjątkowo drażniąco.',
  },
  {
    title: 'Fruktany (FOS, inulina)',
    description:
      'Łańcuchy cząsteczek fruktozy, których ludzki organizm nie trawi enzymatycznie. Ulegają szybkiej fermentacji (np. czosnek, cebula, por, cykoria, pszenica w dużych ilościach).',
  },
  {
    title: 'Stężenie i forma przetworzenia',
    description:
      'Suszone owoce, soki owocowe, koncentraty, dżemy i syropy mają wielokrotnie wyższą gęstość fruktozy w porcji niż świeże owoce i są pozbawione łagodzącego efektu pełnego posiłku.',
  },
  {
    title: 'Sacharoza (cukier stołowy) — uwaga na typ nietolerancji',
    description:
      'Przy zespole złego wchłaniania fruktozy małe ilości sacharozy (1:1 glukoza i fruktoza) są często tolerowane. Przy dziedzicznej nietolerancji fruktozy (HFI) sacharoza, fruktoza i sorbitol są bezwzględnie zakazane.',
  },
];

export const DEFAULT_FRUCTOSE_ENTRIES = bundledFructoseJson as FructoseEntry[];

export function createCustomFructoseEntry(input: {
  id?: string;
  name: string;
  rating: FructoseRating;
  category: FructoseCategory;
  fructoseGlucoseRatio?: string;
  reason?: string;
  note?: string;
}): FructoseEntry | null {
  const cleanName = input.name.trim();
  if (!cleanName) return null;
  const cleanRatio = input.fructoseGlucoseRatio?.trim() || undefined;
  const cleanReason = input.reason?.trim() || undefined;
  const cleanNote = input.note?.trim() || undefined;
  const id =
    input.id?.trim() ||
    `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    name: cleanName,
    rating: input.rating,
    category: input.category,
    ...(cleanRatio ? { fructoseGlucoseRatio: cleanRatio } : {}),
    ...(cleanReason ? { reason: cleanReason } : {}),
    ...(cleanNote ? { note: cleanNote } : {}),
    isCustom: true,
  };
}

export function mergeFructoseEntries(
  defaults: FructoseEntry[],
  customOrEdited: FructoseEntry[]
): FructoseEntry[] {
  const overrideById = new Map<string, FructoseEntry>();
  const defaultIds = new Set(defaults.map((d) => d.id));

  for (const item of customOrEdited) {
    overrideById.set(item.id, item);
  }

  const customOnly: FructoseEntry[] = [];
  for (const item of customOrEdited) {
    if (!defaultIds.has(item.id)) {
      customOnly.push({ ...item, isCustom: true, isEdited: false });
    }
  }

  const mergedDefaults = defaults.map((def) => {
    const override = overrideById.get(def.id);
    if (!override) return def;
    return {
      ...override,
      isCustom: false,
      isEdited: true,
    };
  });

  return [...customOnly, ...mergedDefaults];
}

export function upsertFructoseEntry(
  records: FructoseEntry[],
  entry: FructoseEntry
): FructoseEntry[] {
  const exists = records.some((item) => item.id === entry.id);
  if (exists) {
    return records.map((item) => (item.id === entry.id ? entry : item));
  }
  return [entry, ...records];
}

export function normalizeFructoseEntry(
  raw: unknown,
  options: { fallbackId?: string; strict?: boolean } = {}
): FructoseEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Partial<FructoseEntry>;
  const name = typeof rec.name === 'string' ? rec.name.trim() : '';
  const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
  const id = rawId || options.fallbackId || '';
  if (!id || !name) return null;

  const validRating = rec.rating && VALID_FRUCTOSE_RATINGS.has(rec.rating);
  const validCategory = rec.category && VALID_FRUCTOSE_CATEGORIES.has(rec.category);
  if (options.strict && (!validRating || !validCategory)) return null;

  const fructoseGlucoseRatio =
    typeof rec.fructoseGlucoseRatio === 'string' && rec.fructoseGlucoseRatio.trim()
      ? rec.fructoseGlucoseRatio.trim()
      : undefined;
  const reason =
    typeof rec.reason === 'string' && rec.reason.trim() ? rec.reason.trim() : undefined;
  const note = typeof rec.note === 'string' && rec.note.trim() ? rec.note.trim() : undefined;

  return {
    id,
    name,
    rating: validRating ? rec.rating! : 'caution',
    category: validCategory ? rec.category! : 'Napoje i inne',
    ...(fructoseGlucoseRatio ? { fructoseGlucoseRatio } : {}),
    ...(reason ? { reason } : {}),
    ...(note ? { note } : {}),
    ...(options.strict && typeof rec.isCustom === 'boolean' ? { isCustom: rec.isCustom } : {}),
    ...(options.strict && typeof rec.isEdited === 'boolean' ? { isEdited: rec.isEdited } : {}),
  };
}

export function parseFructoseImportJson(rawText: string): FructoseEntry[] {
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }

  const items = Array.isArray(parsed) ? parsed : [parsed];
  const result: FructoseEntry[] = [];
  const seenIds = new Set<string>();

  for (const raw of items) {
    const entry = normalizeFructoseEntry(raw, {
      fallbackId: `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${result.length}`,
    });
    if (!entry || seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    result.push(entry);
  }

  return result;
}

export function buildFructoseJson(entries: FructoseEntry[]): string {
  const clean = entries.map(({ isCustom: _, isEdited: __, ...rest }) => rest);
  return `${JSON.stringify(clean, null, 2)}\n`;
}

export function downloadFructoseJson(entries: FructoseEntry[], filename = 'ingredients.json'): void {
  const json = buildFructoseJson(entries);
  downloadBlob(filename, json, 'application/json;charset=utf-8');
}

export function loadBundledFructoseEntries(): FructoseEntry[] {
  try {
    const modules = import.meta.glob('../../fructose/*.json', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;

    const entries = Object.entries(modules).sort(([a], [b]) =>
      a.endsWith('/ingredients.json') ? -1 : b.endsWith('/ingredients.json') ? 1 : a.localeCompare(b)
    );
    const byId = new Map<string, FructoseEntry>();
    for (const [, rawContent] of entries) {
      for (const item of parseFructoseImportJson(rawContent)) {
        byId.set(item.id, item);
      }
    }
    return byId.size > 0 ? Array.from(byId.values()) : DEFAULT_FRUCTOSE_ENTRIES;
  } catch {
    return DEFAULT_FRUCTOSE_ENTRIES;
  }
}

export function filterFructoseEntries(
  entries: FructoseEntry[],
  options: {
    query?: string;
    rating?: FructoseRating | 'all';
    category?: FructoseCategory | 'all';
  }
): FructoseEntry[] {
  const normQuery = options.query ? normalizeSearchText(options.query) : '';
  const ratingFilter = options.rating ?? 'all';
  const categoryFilter = options.category ?? 'all';

  return entries.filter((entry) => {
    if (ratingFilter !== 'all' && entry.rating !== ratingFilter) return false;
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
    if (!normQuery) return true;

    const haystack = normalizeSearchText(
      `${entry.name} ${entry.category} ${entry.fructoseGlucoseRatio ?? ''} ${entry.reason ?? ''} ${entry.note ?? ''}`
    );
    return haystack.includes(normQuery);
  });
}
