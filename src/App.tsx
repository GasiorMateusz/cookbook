import { useEffect, useState, useMemo } from 'react';
import type {
  CustomShoppingItem,
  FructoseEntry,
  IngredientMatchFilter,
  ParsedRecipe,
  PersonalTolerance,
  ShoppingItemOverride,
  ShoppingPlanItem,
  TimerSettings,
} from './types';
import {
  aggregateShoppingList,
  createCustomShoppingItem,
  getCustomItemBucketKey,
  invertCheckedShoppingKeys,
  mergeCustomShoppingItem,
  splitCustomShoppingLines,
} from './lib/shoppingList';
import { loadAllRecipes, parseRecipe } from './lib/recipeParser';
import {
  loadBundledFructoseEntries,
  mergeFructoseEntries,
  upsertFructoseEntry,
} from './lib/fructoseData';
import { RecipeList } from './components/RecipeList';
import { RecipeViewer } from './components/RecipeViewer';
import { ShoppingListView } from './components/ShoppingListView';
import { CookingHistoryView } from './components/CookingHistoryView';
import { KitchenMeasurementsView } from './components/KitchenMeasurementsView';
import { FructoseGuideView } from './components/FructoseGuideView';
import { SettingsView } from './components/SettingsView';
import { DEFAULT_TIMER_SETTINGS } from './lib/cookingTimer';
import {
  SunIcon,
  MoonIcon,
  ArrowLeftIcon,
  StarIcon,
  WifiOffIcon,
  PlusIcon,
  ShoppingBasketIcon,
  CalendarIcon,
  ScaleIcon,
  SettingsIcon,
  LeafIcon,
  UtensilsIcon,
} from './components/Icons';
import { Toast } from './components/Toast';
import { FloatingTimer } from './components/FloatingTimer';
import { RecipeEditorModal } from './components/RecipeEditorModal';
import { ExportModal } from './components/ExportModal';
import { cuisineToSlug, matchRecipeByText, extractCatalogTags } from './lib/search';
import { useHashRoute, navigate } from './hooks/useHashRoute';
import {
  useLocalStorage,
  STORAGE_KEYS,
  validateTheme,
  validateStringArray,
  validateFontOffset,
  validateCustomRecipes,
  validateShoppingPlan,
  validateCustomShoppingItems,
  validateShoppingOverrides,
  validateCookedDatesMap,
  validateTimerSettings,
  validateFructoseEntries,
  validatePersonalToleranceMap,
  type CustomRecipeRecord,
} from './hooks/useLocalStorage';
import {
  formatCookedDate,
  getRelativeDateLabel,
  normalizeCookedDates,
} from './lib/cookedHistory';

export default function App() {
  const bundledRecipes = useMemo(() => loadAllRecipes(), []);
  const [customRecipeRecords, setCustomRecipeRecords] = useLocalStorage<CustomRecipeRecord[]>(
    STORAGE_KEYS.CUSTOM_RECIPES,
    [],
    validateCustomRecipes
  );

  const bundledSlugs = useMemo(() => new Set(bundledRecipes.map((r) => r.slug)), [bundledRecipes]);

  const customRecipes = useMemo<ParsedRecipe[]>(() => {
    return customRecipeRecords.map((r) => {
      const parsed = parseRecipe(r.rawText, r.slug);
      const isOverride = bundledSlugs.has(r.slug);
      return {
        ...parsed,
        title: r.title || parsed.title,
        cuisine: r.cuisine || parsed.cuisine,
        tags: r.tags.length > 0 ? r.tags : parsed.tags,
        isCustom: !isOverride,
        isEdited: isOverride,
        createdAt: r.createdAt,
      };
    });
  }, [customRecipeRecords, bundledSlugs]);

  const [cookedDatesBySlug, setCookedDatesBySlug] = useLocalStorage<Record<string, string[]>>(
    STORAGE_KEYS.COOKED_DATES,
    {},
    validateCookedDatesMap
  );

  const recipes = useMemo<ParsedRecipe[]>(() => {
    const bySlug = new Map<string, ParsedRecipe>();
    for (const r of bundledRecipes) {
      bySlug.set(r.slug, r);
    }
    for (const r of customRecipes) {
      bySlug.set(r.slug, r);
    }
    return Array.from(bySlug.values())
      .map((r) => {
        const hasOverride = Object.prototype.hasOwnProperty.call(cookedDatesBySlug, r.slug);
        const cookedDates = hasOverride ? cookedDatesBySlug[r.slug] : (r.cookedDates ?? []);
        return cookedDates.length > 0 ? { ...r, cookedDates } : { ...r, cookedDates: undefined };
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'pl'));
  }, [bundledRecipes, customRecipes, cookedDatesBySlug]);

  const route = useHashRoute();

  const [theme, setTheme] = useLocalStorage<'dark' | 'light'>(
    STORAGE_KEYS.THEME,
    'light',
    validateTheme
  );
  const [favorites, setFavorites] = useLocalStorage<string[]>(
    STORAGE_KEYS.FAVORITES,
    [],
    validateStringArray
  );
  const [pantryItems, setPantryItems] = useLocalStorage<string[]>(
    STORAGE_KEYS.PANTRY,
    [],
    validateStringArray
  );
  const [fontOffset, setFontOffset] = useLocalStorage<number>(
    STORAGE_KEYS.FONT_OFFSET,
    0,
    validateFontOffset
  );
  const [shoppingPlan, setShoppingPlan] = useLocalStorage<ShoppingPlanItem[]>(
    STORAGE_KEYS.SHOPPING_PLAN,
    [],
    validateShoppingPlan
  );
  const [customShoppingItems, setCustomShoppingItems] = useLocalStorage<CustomShoppingItem[]>(
    STORAGE_KEYS.SHOPPING_CUSTOM,
    [],
    validateCustomShoppingItems
  );
  const [excludedCustomKeys, setExcludedCustomKeys] = useLocalStorage<string[]>(
    STORAGE_KEYS.SHOPPING_EXCLUDED_CUSTOM,
    [],
    validateStringArray
  );
  const [shoppingOverrides, setShoppingOverrides] = useLocalStorage<Record<string, ShoppingItemOverride>>(
    STORAGE_KEYS.SHOPPING_OVERRIDES,
    {},
    validateShoppingOverrides
  );
  const [checkedShoppingKeys, setCheckedShoppingKeys] = useLocalStorage<string[]>(
    STORAGE_KEYS.SHOPPING_CHECKED,
    [],
    validateStringArray
  );
  const [timerSettings, setTimerSettings] = useLocalStorage<TimerSettings>(
    STORAGE_KEYS.TIMER_SETTINGS,
    DEFAULT_TIMER_SETTINGS,
    validateTimerSettings
  );
  const [customFructoseEntries, setCustomFructoseEntries] = useLocalStorage<FructoseEntry[]>(
    STORAGE_KEYS.FRUCTOSE_CUSTOM_ITEMS,
    [],
    validateFructoseEntries
  );
  const [personalTolerance, setPersonalTolerance] = useLocalStorage<Record<string, PersonalTolerance>>(
    STORAGE_KEYS.FRUCTOSE_TOLERANCE,
    {},
    validatePersonalToleranceMap
  );

  const bundledFructoseEntries = useMemo(() => loadBundledFructoseEntries(), []);
  const fructoseEntries = useMemo(
    () => mergeFructoseEntries(bundledFructoseEntries, customFructoseEntries),
    [bundledFructoseEntries, customFructoseEntries]
  );

  const shoppingIngredientsCount = useMemo(
    () =>
      aggregateShoppingList(
        recipes,
        shoppingPlan,
        customShoppingItems,
        shoppingOverrides,
        excludedCustomKeys
      ).length,
    [recipes, shoppingPlan, customShoppingItems, shoppingOverrides, excludedCustomKeys]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [matchMode, setMatchMode] = useState<IngredientMatchFilter>('all');
  const [ignoreStaples, setIgnoreStaples] = useState(true);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<ParsedRecipe | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    autoCloseMs?: number;
  } | null>(null);

  const isDark = theme === 'dark';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.body.className =
          'bg-neutral-950 text-neutral-100 min-h-screen antialiased selection:bg-amber-500 selection:text-black';
      } else {
        document.documentElement.classList.remove('dark');
        document.body.className =
          'bg-neutral-50 text-neutral-900 min-h-screen antialiased selection:bg-amber-500 selection:text-black';
      }
      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', isDark ? '#0a0a0a' : '#fafafa');
      }
    }
  }, [isDark]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleToggleFavorite = (slug: string) => {
    setFavorites((prev = []) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleSaveCustomRecipe = (record: CustomRecipeRecord) => {
    setCustomRecipeRecords((prev = []) => {
      const exists = prev.some((r) => r.slug === record.slug);
      if (exists) {
        return prev.map((r) => (r.slug === record.slug ? record : r));
      }
      return [...prev, record];
    });
    setToast({
      message: editingRecipe ? `Zapisano zmiany: ${record.title}` : `Dodano przepis: ${record.title}`,
      autoCloseMs: 4000,
    });
    navigate(`#/recipe/${encodeURIComponent(record.slug)}`);
  };

  const handleDeleteCustomRecipe = (slug: string) => {
    setCustomRecipeRecords((prev = []) => prev.filter((r) => r.slug !== slug));
    setToast({ message: 'Usunięto własny przepis', autoCloseMs: 3500 });
    if (route.type === 'recipe' && route.slug === slug) {
      navigate('#/');
    }
  };

  const handleUpdateShoppingCount = (slug: string, delta: number) => {
    setShoppingPlan((prev = []) => {
      const existing = prev.find((item) => item.slug === slug);
      if (!existing) {
        return delta > 0 ? [...prev, { slug, count: delta }] : prev;
      }
      const nextCount = existing.count + delta;
      if (nextCount <= 0) {
        return prev.filter((item) => item.slug !== slug);
      }
      return prev.map((item) => (item.slug === slug ? { ...item, count: nextCount } : item));
    });
  };

  const handleClearShoppingPlan = () => {
    setShoppingPlan([]);
    setCheckedShoppingKeys([]);
    setShoppingOverrides({});
    setToast({ message: 'Wyczyszczono wybrane przepisy', autoCloseMs: 3000 });
  };

  const handleClearCustomShoppingItems = () => {
    setCustomShoppingItems([]);
    setToast({ message: 'Usunięto dodatkowe składniki', autoCloseMs: 3000 });
  };

  const handleAddCustomShoppingItem = (rawLine: string) => {
    const parts = splitCustomShoppingLines(rawLine);
    if (parts.length === 0) return;

    let nextItems = customShoppingItems;
    let totalProcessed = 0;
    let lastResult: { merged: boolean; item: CustomShoppingItem } | null = null;
    const keysToUnexclude = new Set<string>();

    for (const part of parts) {
      const item = createCustomShoppingItem(part);
      if (!item) continue;
      const res = mergeCustomShoppingItem(nextItems, item);
      nextItems = res.items;
      lastResult = { merged: res.merged, item: res.item };
      totalProcessed++;
      keysToUnexclude.add(getCustomItemBucketKey(res.item));
    }

    if (!lastResult) return;

    setCustomShoppingItems(nextItems);
    if (keysToUnexclude.size > 0) {
      setExcludedCustomKeys((prev = []) => prev.filter((k) => !keysToUnexclude.has(k)));
    }

    if (totalProcessed === 1) {
      const { merged, item: resultItem } = lastResult;
      setToast({
        message: merged
          ? resultItem.quantity != null
            ? `Zaktualizowano na liście: ${resultItem.name}`
            : `Składnik już jest na liście: ${resultItem.name}`
          : `Dodano do listy: ${resultItem.name}`,
        autoCloseMs: 2500,
      });
    } else {
      setToast({
        message: `Dodano składniki do listy (${totalProcessed})`,
        autoCloseMs: 2500,
      });
    }
  };

  const handleUpdateCustomShoppingItem = (
    id: string,
    updates: { name: string; quantity?: number | null; unit?: string | null; note?: string }
  ) => {
    const cleanName = updates.name.trim();
    if (!cleanName) return;
    const cleanNote = updates.note?.trim() || undefined;
    const cleanQty =
      typeof updates.quantity === 'number' && Number.isFinite(updates.quantity) && updates.quantity > 0
        ? updates.quantity
        : undefined;
    const cleanUnit = cleanQty !== undefined && updates.unit?.trim() ? updates.unit.trim() : undefined;

    setCustomShoppingItems((prev = []) =>
      prev.map((item) =>
        item.id === id
          ? {
              id: item.id,
              name: cleanName,
              ...(cleanQty !== undefined ? { quantity: cleanQty } : {}),
              ...(cleanUnit ? { unit: cleanUnit } : {}),
              ...(cleanNote ? { note: cleanNote } : {}),
            }
          : item
      )
    );
    setToast({ message: `Zapisano zmiany: ${cleanName}`, autoCloseMs: 2500 });
  };

  const handleUpdateShoppingOverride = (key: string, override: ShoppingItemOverride | null) => {
    setShoppingOverrides((prev = {}) => {
      const next = { ...prev };
      if (!override) {
        delete next[key];
      } else {
        next[key] = override;
      }
      return next;
    });
    setToast({ message: 'Zaktualizowano pozycję na liście', autoCloseMs: 2500 });
  };

  const handleRemoveCustomShoppingItem = (id: string) => {
    setCustomShoppingItems((prev = []) => prev.filter((item) => item.id !== id));
  };

  const handleRemoveCustomShoppingByKey = (bucketKey: string) => {
    setExcludedCustomKeys((prev = []) =>
      prev.includes(bucketKey) ? prev : [...prev, bucketKey]
    );
    setToast({
      message: 'Usunięto z listy zakupów (zachowano w dodatkowych)',
      autoCloseMs: 2500,
    });
  };

  const handleIncludeCustomShoppingByKey = (bucketKey: string) => {
    setExcludedCustomKeys((prev = []) => prev.filter((k) => k !== bucketKey));
    setToast({ message: 'Dodano ponownie do listy zakupów', autoCloseMs: 2500 });
  };

  const handleToggleShoppingChecked = (key: string) => {
    setCheckedShoppingKeys((prev = []) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleInvertShoppingChecked = (keys: string[]) => {
    setCheckedShoppingKeys((prev = []) => invertCheckedShoppingKeys(prev, keys));
  };

  const handleAddCookedDate = (slug: string, date: string) => {
    const recipe = recipes.find((r) => r.slug === slug);
    const current = recipe?.cookedDates ?? [];
    const next = normalizeCookedDates([...current, date]);
    setCookedDatesBySlug((prev = {}) => ({
      ...prev,
      [slug]: next,
    }));
    const rel = getRelativeDateLabel(date);
    setToast({
      message: current.includes(date)
        ? `Data ${rel ?? formatCookedDate(date)} jest już zapisana`
        : `Zapisano datę przygotowania: ${rel ?? formatCookedDate(date)}`,
      autoCloseMs: 3000,
    });
  };

  const handleRemoveCookedDate = (slug: string, date: string) => {
    const recipe = recipes.find((r) => r.slug === slug);
    const current = recipe?.cookedDates ?? [];
    const next = current.filter((d) => d !== date);
    setCookedDatesBySlug((prev = {}) => ({
      ...prev,
      [slug]: next,
    }));
    const rel = getRelativeDateLabel(date);
    setToast({
      message: `Usunięto datę: ${rel ?? formatCookedDate(date)}`,
      autoCloseMs: 3000,
    });
  };

  const handleSaveFructoseEntry = (entry: FructoseEntry) => {
    const isUpdate = fructoseEntries.some((item) => item.id === entry.id);
    setCustomFructoseEntries((prev = []) => upsertFructoseEntry(prev, entry));
    setToast({
      message: isUpdate ? `Zapisano zmiany: ${entry.name}` : `Dodano składnik: ${entry.name}`,
      autoCloseMs: 2500,
    });
  };

  const handleRemoveFructoseEntry = (id: string) => {
    const isBundled = bundledFructoseEntries.some((item) => item.id === id);
    setCustomFructoseEntries((prev = []) => prev.filter((item) => item.id !== id));
    setToast({
      message: isBundled ? 'Przywrócono wersję domyślną' : 'Usunięto własny składnik',
      autoCloseMs: 2500,
    });
  };

  const handleImportFructoseEntries = (imported: FructoseEntry[]) => {
    setCustomFructoseEntries((prev = []) => {
      let next = prev;
      for (const item of imported) {
        next = upsertFructoseEntry(next, item);
      }
      return next;
    });
    setToast({
      message: `Zaimportowano składniki (${imported.length})`,
      autoCloseMs: 3000,
    });
  };

  const handleCycleFructoseTolerance = (id: string) => {
    const order = [undefined, 'happy', 'neutral', 'sad'] as const;
    setPersonalTolerance((prev = {}) => {
      const nextVal = order[(order.indexOf(prev[id]) + 1) % order.length];
      const next = { ...prev };
      if (nextVal) next[id] = nextVal;
      else delete next[id];
      return next;
    });
  };

  const availableTags = useMemo(() => extractCatalogTags(recipes), [recipes]);
  const existingSlugs = useMemo(() => new Set(recipes.map((r) => r.slug)), [recipes]);

  const activeRecipe = useMemo(() => {
    if (route.type !== 'recipe') return null;
    return recipes.find((r) => r.slug === route.slug) ?? null;
  }, [route, recipes]);

  const cuisineFilterRecipes = useMemo(() => {
    if (route.type !== 'cuisine') return recipes;
    return recipes.filter((r) => cuisineToSlug(r.cuisine) === route.slug);
  }, [route, recipes]);

  const filteredCatalogRecipes = useMemo(() => {
    const base = route.type === 'cuisine' ? cuisineFilterRecipes : recipes;
    return base.filter((r) => {
      if (showFavoritesOnly && !favorites.includes(r.slug)) return false;
      if (selectedTag && r.cuisine !== selectedTag && !r.tags.includes(selectedTag)) {
        return false;
      }
      if (searchQuery && !matchRecipeByText(r, searchQuery)) return false;
      return true;
    });
  }, [route.type, cuisineFilterRecipes, recipes, showFavoritesOnly, favorites, selectedTag, searchQuery]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isDark
            ? 'bg-neutral-950/90 border-neutral-800/80'
            : 'bg-neutral-50/90 border-neutral-200/80'
        }`}
      >
        <div className="max-w-3xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {route.type !== 'catalog' && (
              <button
                type="button"
                onClick={() => navigate('#/')}
                aria-label="Powrót do listy przepisów"
                className={`p-1.5 sm:p-2 -ml-1.5 sm:-ml-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-neutral-800 text-neutral-200' : 'hover:bg-neutral-200 text-neutral-800'
                }`}
              >
                <ArrowLeftIcon className="w-5 h-5" />
              </button>
            )}

            {route.type === 'catalog' && (
              <button
                type="button"
                onClick={() => navigate('#/')}
                aria-label="Cookberry"
                className="shrink-0 rounded-lg cursor-pointer"
              >
                <img
                  src={`${import.meta.env.BASE_URL}favicon.png`}
                  alt=""
                  aria-hidden="true"
                  className="w-6 h-6 sm:w-7 sm:h-7 object-contain block"
                />
              </button>
            )}

            {!isOnline && (
              <span
                title="Tryb offline"
                className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700"
              >
                <WifiOffIcon className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {activeRecipe && (
              <button
                type="button"
                onClick={() => handleToggleFavorite(activeRecipe.slug)}
                aria-label="Ulubiony przepis"
                className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                  favorites.includes(activeRecipe.slug)
                    ? 'text-amber-400 hover:bg-amber-500/10'
                    : isDark
                      ? 'text-neutral-400 hover:bg-neutral-800'
                      : 'text-neutral-500 hover:bg-neutral-200'
                }`}
              >
                <StarIcon className="w-5 h-5" filled={favorites.includes(activeRecipe.slug)} />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('#/')}
              aria-label="Przepisy"
              title="Przepisy"
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'catalog' || route.type === 'cuisine' || route.type === 'recipe'
                  ? 'bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <UtensilsIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate(route.type === 'fructose' ? '#/' : '#/fructose')}
              aria-label="Nietolerancja fruktozy"
              title="Nietolerancja fruktozy"
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'fructose'
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <LeafIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate(route.type === 'measurements' ? '#/' : '#/measurements')}
              aria-label="Miary kuchenne"
              title="Miary kuchenne"
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'measurements'
                  ? 'bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <ScaleIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate(route.type === 'history' ? '#/' : '#/history')}
              aria-label="Historia gotowania"
              title="Historia gotowania"
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'history'
                  ? 'bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <CalendarIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate(route.type === 'shopping' ? '#/' : '#/shopping')}
              aria-label="Lista zakupów i wybrane przepisy"
              title="Lista zakupów i wybrane przepisy"
              className={`relative p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'shopping'
                  ? 'bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <ShoppingBasketIcon className="w-5 h-5" />
              {shoppingIngredientsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-neutral-950 text-[10px] font-bold flex items-center justify-center">
                  {shoppingIngredientsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingRecipe(null);
                setIsEditorOpen(true);
              }}
              aria-label="Dodaj przepis"
              title="Dodaj przepis"
              className="p-1.5 sm:p-2.5 rounded-xl bg-amber-500 text-neutral-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <PlusIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate(route.type === 'settings' ? '#/' : '#/settings')}
              aria-label="Ustawienia"
              title="Ustawienia"
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                route.type === 'settings'
                  ? 'bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'text-neutral-300 hover:bg-neutral-800'
                    : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <SettingsIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
              className={`p-1.5 sm:p-2.5 rounded-xl transition-colors cursor-pointer ${
                isDark
                  ? 'text-neutral-300 hover:bg-neutral-800'
                  : 'text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {isDark ? <SunIcon className="w-5 h-5" /> : <MoonIcon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">
        {route.type === 'recipe' ? (
          activeRecipe ? (
            <RecipeViewer
              recipe={activeRecipe}
              pantryItems={pantryItems}
              fontOffset={fontOffset}
              shoppingCount={shoppingPlan.find((s) => s.slug === activeRecipe.slug)?.count ?? 0}
              onUpdateShoppingCount={(delta) => handleUpdateShoppingCount(activeRecipe.slug, delta)}
              onAddCookedDate={(date) => handleAddCookedDate(activeRecipe.slug, date)}
              onRemoveCookedDate={(date) => handleRemoveCookedDate(activeRecipe.slug, date)}
              onFontOffsetChange={(delta) => setFontOffset((prev = 0) => prev + delta)}
              onSelectCuisine={(slug) => navigate(`#/cuisine/${encodeURIComponent(slug)}`)}
              onEditRecipe={(r) => {
                setEditingRecipe(r);
                setIsEditorOpen(true);
              }}
              onNotify={(message) => setToast({ message, autoCloseMs: 3500 })}
              isDark={isDark}
            />
          ) : (
            <div className="text-center py-12 space-y-3">
              <p className="text-lg font-semibold">Nie znaleziono przepisu</p>
              <button
                type="button"
                onClick={() => navigate('#/')}
                className="px-4 py-2 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm cursor-pointer"
              >
                Wróć do katalogu
              </button>
            </div>
          )
        ) : route.type === 'shopping' ? (
          <ShoppingListView
            recipes={recipes}
            plan={shoppingPlan}
            customItems={customShoppingItems}
            excludedCustomKeys={excludedCustomKeys}
            overrides={shoppingOverrides}
            checkedKeys={checkedShoppingKeys}
            pantryItems={pantryItems}
            onUpdateCount={handleUpdateShoppingCount}
            onAddCustomItem={handleAddCustomShoppingItem}
            onUpdateCustomItem={handleUpdateCustomShoppingItem}
            onRemoveCustomItem={handleRemoveCustomShoppingItem}
            onRemoveCustomByKey={handleRemoveCustomShoppingByKey}
            onIncludeCustomByKey={handleIncludeCustomShoppingByKey}
            onClearCustomItems={handleClearCustomShoppingItems}
            onUpdateOverride={handleUpdateShoppingOverride}
            onClearPlan={handleClearShoppingPlan}
            onToggleChecked={handleToggleShoppingChecked}
            onInvertChecked={handleInvertShoppingChecked}
            onClearChecked={() => setCheckedShoppingKeys([])}
            onSelectRecipe={(slug) => navigate(`#/recipe/${encodeURIComponent(slug)}`)}
            onBrowseCatalog={() => navigate('#/')}
            onNotify={(message) => setToast({ message, autoCloseMs: 3500 })}
            isDark={isDark}
          />
        ) : route.type === 'history' ? (
          <CookingHistoryView
            recipes={recipes}
            onSelectRecipe={(slug) => navigate(`#/recipe/${encodeURIComponent(slug)}`)}
            onRemoveCookedDate={handleRemoveCookedDate}
            onBrowseCatalog={() => navigate('#/')}
            isDark={isDark}
          />
        ) : route.type === 'measurements' ? (
          <KitchenMeasurementsView isDark={isDark} />
        ) : route.type === 'fructose' ? (
          <FructoseGuideView
            entries={fructoseEntries}
            personalTolerance={personalTolerance}
            onCycleTolerance={handleCycleFructoseTolerance}
            onClearTolerance={() => setPersonalTolerance({})}
            onSaveEntry={handleSaveFructoseEntry}
            onRemoveEntry={handleRemoveFructoseEntry}
            onImportEntries={handleImportFructoseEntries}
            onOpenExport={() => setIsExportOpen(true)}
            onNotify={(message) => setToast({ message, autoCloseMs: 3500 })}
            isDark={isDark}
          />
        ) : route.type === 'settings' ? (
          <SettingsView
            timerSettings={timerSettings}
            onChangeTimerSettings={setTimerSettings}
            isDark={isDark}
            onToggleTheme={() => setTheme(isDark ? 'light' : 'dark')}
            customRecipesCount={customRecipes.length}
            customFructoseCount={customFructoseEntries.length}
            onOpenExport={() => setIsExportOpen(true)}
          />
        ) : route.type === 'not-found' ? (
          <div className="text-center py-12 space-y-3">
            <p className="text-lg font-semibold">Nieznana ścieżka: {route.path}</p>
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="px-4 py-2 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm cursor-pointer"
            >
              Wróć do strony głównej
            </button>
          </div>
        ) : (
          <RecipeList
            recipes={filteredCatalogRecipes}
            allRecipesCount={recipes.length}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
            showFavoritesOnly={showFavoritesOnly}
            onToggleFavoritesOnly={() => setShowFavoritesOnly((v) => !v)}
            availableTags={availableTags}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onSelectRecipe={(slug) => navigate(`#/recipe/${encodeURIComponent(slug)}`)}
            onSelectCuisine={(slug) => navigate(`#/cuisine/${encodeURIComponent(slug)}`)}
            pantryItems={pantryItems}
            onPantryChange={setPantryItems}
            matchMode={matchMode}
            onMatchModeChange={setMatchMode}
            ignoreStaples={ignoreStaples}
            onToggleIgnoreStaples={() => setIgnoreStaples((v) => !v)}
            shoppingPlan={shoppingPlan}
            onUpdateShoppingCount={handleUpdateShoppingCount}
            onDeleteCustomRecipe={handleDeleteCustomRecipe}
            isDark={isDark}
          />
        )}
      </main>

      <RecipeEditorModal
        isOpen={isEditorOpen}
        initialRecipe={editingRecipe}
        onClose={() => {
          setIsEditorOpen(false);
          setEditingRecipe(null);
        }}
        onSave={handleSaveCustomRecipe}
        onNotify={(message) => setToast({ message, autoCloseMs: 3500 })}
        existingSlugs={existingSlugs}
        isDark={isDark}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        customRecipes={customRecipes}
        allRecipes={recipes}
        customFructoseEntries={customFructoseEntries}
        onNotify={(message) => setToast({ message, autoCloseMs: 3500 })}
        isDark={isDark}
      />

      <FloatingTimer isDark={isDark} settings={timerSettings} />

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onClose={() => setToast(null)}
          isDark={isDark}
          autoCloseMs={toast.autoCloseMs}
        />
      )}
    </div>
  );
}
