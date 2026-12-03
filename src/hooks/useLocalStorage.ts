import { useState, useEffect, useCallback, useRef } from 'react';

export const STORAGE_KEYS = {
  THEME: 'cookbook_theme',
  FAVORITES: 'cookbook_favorites',
  CUSTOM_RECIPES: 'cookbook_custom_recipes',
  PANTRY: 'cookbook_pantry',
  CHECKED_INGREDIENTS_PREFIX: 'cookbook_checked_ing_',
  CHECKED_STEPS_PREFIX: 'cookbook_checked_steps_',
  FONT_OFFSET: 'cookbook_font_offset',
} as const;

export function getCheckedIngredientsKey(slug: string): string {
  return `${STORAGE_KEYS.CHECKED_INGREDIENTS_PREFIX}${slug}`;
}

export function getCheckedStepsKey(slug: string): string {
  return `${STORAGE_KEYS.CHECKED_STEPS_PREFIX}${slug}`;
}

const memoryStore = new Map<string, string>();

function getStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readStorage<T>(key: string, defaultValue: T, validator?: (val: unknown) => T): T {
  try {
    const storage = getStorageSafe();
    const raw = (storage ? storage.getItem(key) : null) ?? memoryStore.get(key) ?? null;
    if (raw === null) return defaultValue;
    const parsed = JSON.parse(raw);
    return validator ? validator(parsed) : (parsed as T);
  } catch {
    return defaultValue;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  const storage = getStorageSafe();
  let writtenToStorage = false;

  if (storage) {
    try {
      storage.setItem(key, serialized);
      writtenToStorage = true;
    } catch (err) {
      console.warn(`[useLocalStorage] Storage write failed for key "${key}", falling back to memory:`, err);
    }
  }

  if (!writtenToStorage) {
    memoryStore.set(key, serialized);
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('cookbook-storage-sync', {
          detail: { key, value },
        })
      );
    } catch {
      // Safe fallback
    }
  }
}

export function clearMemoryStore(): void {
  memoryStore.clear();
}

export function validateTheme(val: unknown): 'dark' | 'light' {
  return val === 'dark' ? 'dark' : 'light';
}

export function validateStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return Array.from(new Set(val.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)));
}

export function validateNumberArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  return Array.from(new Set(val.filter((item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0)));
}

export function validateFontOffset(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  return Math.max(-4, Math.min(8, Math.round(val)));
}

export interface CustomRecipeRecord {
  slug: string;
  title: string;
  cuisine: string;
  tags: string[];
  rawText: string;
  createdAt: number;
}

export function validateCustomRecipes(val: unknown): CustomRecipeRecord[] {
  if (!Array.isArray(val)) return [];
  const valid: CustomRecipeRecord[] = [];
  for (const item of val) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as CustomRecipeRecord).slug === 'string' &&
      typeof (item as CustomRecipeRecord).rawText === 'string'
    ) {
      const rec = item as CustomRecipeRecord;
      valid.push({
        slug: rec.slug,
        title: typeof rec.title === 'string' ? rec.title : 'Bez tytułu',
        cuisine: typeof rec.cuisine === 'string' ? rec.cuisine : 'Inna',
        tags: Array.isArray(rec.tags) ? rec.tags.filter((t): t is string => typeof t === 'string') : [],
        rawText: rec.rawText,
        createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
      });
    }
  }
  return valid;
}

export function useLocalStorage<T>(
  key: string,
  defaultValue: T,
  validator?: (val: unknown) => T
): [T, (value: T | ((prev: T) => T)) => void] {
  const validatorRef = useRef(validator);
  validatorRef.current = validator;

  const defaultRef = useRef(defaultValue);
  defaultRef.current = defaultValue;

  const [storedValue, setStoredValue] = useState<T>(() =>
    readStorage<T>(key, defaultValue, validator)
  );

  useEffect(() => {
    setStoredValue(readStorage<T>(key, defaultRef.current, validatorRef.current));
  }, [key]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (e: StorageEvent) => {
      if (e.key === key) {
        setStoredValue(readStorage<T>(key, defaultRef.current, validatorRef.current));
      }
    };

    const handleLocalSync = (e: Event) => {
      const customEvent = e as CustomEvent<{ key: string; value: T }>;
      if (customEvent.detail?.key === key) {
        const nextVal = validatorRef.current
          ? validatorRef.current(customEvent.detail.value)
          : customEvent.detail.value;
        setStoredValue(nextVal);
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('cookbook-storage-sync', handleLocalSync);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('cookbook-storage-sync', handleLocalSync);
    };
  }, [key]);

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const nextRaw = value instanceof Function ? value(prev) : value;
        const nextVal = validatorRef.current ? validatorRef.current(nextRaw) : nextRaw;
        writeStorage(key, nextVal);
        return nextVal;
      });
    },
    [key]
  );

  return [storedValue, setValue];
}
