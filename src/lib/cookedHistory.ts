import type { ParsedRecipe } from '../types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns local calendar date as YYYY-MM-DD (avoiding UTC day-shift bugs).
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateString(now: Date = new Date()): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return getTodayDateString(yesterday);
}

/**
 * Validates a strict YYYY-MM-DD calendar date (e.g. rejects 2026-02-31).
 */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/**
 * Filters valid YYYY-MM-DD strings, deduplicates, and sorts newest-first.
 */
export function normalizeCookedDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  const unique = new Set<string>();
  for (const item of dates) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (isValidIsoDate(trimmed)) {
        unique.add(trimmed);
      }
    }
  }
  return Array.from(unique).sort((a, b) => b.localeCompare(a));
}

export function getRelativeDateLabel(
  dateStr: string,
  todayStr: string = getTodayDateString()
): string | null {
  if (dateStr === todayStr) return 'dzisiaj';
  const [y, m, d] = todayStr.split('-').map(Number);
  if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
    const yesterday = getTodayDateString(new Date(y, m - 1, d - 1));
    if (dateStr === yesterday) return 'wczoraj';
  }
  return null;
}

export function formatCookedDate(
  dateStr: string,
  options?: { short?: boolean }
): string {
  if (!isValidIsoDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const localDate = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('pl-PL', {
    day: 'numeric',
    month: options?.short ? 'short' : 'long',
    year: 'numeric',
  }).format(localDate);
}

export interface CookingHistoryEntry {
  date: string;
  recipe: ParsedRecipe;
}

/**
 * Flattens all recipes' cookedDates into a reverse-chronological timeline.
 */
export function buildCookingHistoryTimeline(recipes: ParsedRecipe[]): CookingHistoryEntry[] {
  const entries: CookingHistoryEntry[] = [];
  for (const recipe of recipes) {
    const dates = recipe.cookedDates ?? [];
    for (const date of dates) {
      if (isValidIsoDate(date)) {
        entries.push({ date, recipe });
      }
    }
  }
  return entries.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return a.recipe.title.localeCompare(b.recipe.title, 'pl');
  });
}
