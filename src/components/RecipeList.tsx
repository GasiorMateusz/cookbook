import { useState, useMemo } from 'react';
import type { IngredientMatchFilter, ParsedRecipe, ShoppingPlanItem } from '../types';
import {
  SearchIcon,
  StarIcon,
  XIcon,
  PlusIcon,
  MinusIcon,
  ClockIcon,
  TrashIcon,
  ShoppingBasketIcon,
  CalendarIcon,
} from './Icons';
import { cuisineToSlug } from '../lib/search';
import { formatCookedDate, getRelativeDateLabel } from '../lib/cookedHistory';
import {
  extractPopularIngredients,
  filterAndRankRecipesByIngredients,
} from '../lib/ingredientMatch';

interface RecipeListProps {
  recipes: ParsedRecipe[];
  allRecipesCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  showFavoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  availableTags: string[];
  favorites: string[];
  onToggleFavorite: (slug: string) => void;
  onSelectRecipe: (slug: string) => void;
  onSelectCuisine: (cuisineSlug: string) => void;
  pantryItems: string[];
  onPantryChange: (items: string[]) => void;
  matchMode: IngredientMatchFilter;
  onMatchModeChange: (mode: IngredientMatchFilter) => void;
  ignoreStaples: boolean;
  onToggleIgnoreStaples: () => void;
  shoppingPlan: ShoppingPlanItem[];
  onUpdateShoppingCount: (slug: string, delta: number) => void;
  onDeleteCustomRecipe?: (slug: string) => void;
  isDark: boolean;
}

export function RecipeList({
  recipes,
  allRecipesCount,
  searchQuery,
  onSearchChange,
  selectedTag,
  onSelectTag,
  showFavoritesOnly,
  onToggleFavoritesOnly,
  availableTags,
  favorites,
  onToggleFavorite,
  onSelectRecipe,
  onSelectCuisine,
  pantryItems,
  onPantryChange,
  matchMode,
  onMatchModeChange,
  ignoreStaples,
  onToggleIgnoreStaples,
  shoppingPlan,
  onUpdateShoppingCount,
  onDeleteCustomRecipe,
  isDark,
}: RecipeListProps) {
  const [ingredientInput, setIngredientInput] = useState('');

  const shoppingCountMap = useMemo(
    () => new Map(shoppingPlan.map((item) => [item.slug, item.count])),
    [shoppingPlan]
  );

  const popularIngredients = useMemo(
    () => extractPopularIngredients(recipes, 14),
    [recipes]
  );

  const rankedResults = useMemo(
    () =>
      filterAndRankRecipesByIngredients(recipes, pantryItems, matchMode, {
        ignoreStaples,
      }),
    [recipes, pantryItems, matchMode, ignoreStaples]
  );

  const addIngredientsFromInput = (raw: string) => {
    const parts = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingLower = new Set(pantryItems.map((p) => p.toLowerCase()));
    const next = [...pantryItems];
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        next.push(part);
      }
    }
    onPantryChange(next);
    setIngredientInput('');
  };

  const handleIngredientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addIngredientsFromInput(ingredientInput);
    }
  };

  const removePantryItem = (item: string) => {
    onPantryChange(pantryItems.filter((p) => p !== item));
  };

  const hasPantry = pantryItems.length > 0;

  return (
    <div className="space-y-4">
      {/* Pantry / Fridge Ingredient Matcher */}
      <section
        aria-label="Filtrowanie po składnikach"
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/70 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Co masz w kuchni?
            </h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Wpisz składniki (np. pomidor, ziemniak, makaron, czosnek), aby znaleźć najlepiej dopasowane przepisy
            </p>
          </div>
          {hasPantry && (
            <button
              type="button"
              onClick={() => onPantryChange([])}
              className={`text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isDark
                  ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              Wyczyść ({pantryItems.length})
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={ingredientInput}
            onChange={(e) => setIngredientInput(e.target.value)}
            onKeyDown={handleIngredientKeyDown}
            placeholder="Dodaj składnik (Enter lub przecinek)..."
            aria-label="Dodaj składnik do lodówki"
            className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
              isDark
                ? 'bg-neutral-950 border-neutral-800 text-neutral-100 placeholder-neutral-500'
                : 'bg-neutral-50 border-neutral-300 text-neutral-900 placeholder-neutral-400'
            }`}
          />
          <button
            type="button"
            onClick={() => addIngredientsFromInput(ingredientInput)}
            disabled={!ingredientInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Dodaj</span>
          </button>
        </div>

        {/* Selected pantry chips */}
        {hasPantry && (
          <div className="flex flex-wrap gap-1.5">
            {pantryItems.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-neutral-950"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => removePantryItem(item)}
                  aria-label={`Usuń ${item}`}
                  className="p-0.5 rounded-full hover:bg-black/15 transition-colors cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Quick popular ingredient suggestions */}
        {popularIngredients.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className={`text-[11px] shrink-0 ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>
              Popularne:
            </span>
            {popularIngredients
              .filter((ing) => !pantryItems.some((p) => p.toLowerCase() === ing.toLowerCase()))
              .slice(0, 10)
              .map((ing) => (
                <button
                  key={ing}
                  type="button"
                  onClick={() => addIngredientsFromInput(ing)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition-colors shrink-0 cursor-pointer ${
                    isDark
                      ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/60 hover:text-amber-400'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-amber-500 hover:text-amber-700'
                  }`}
                >
                  + {ing}
                </button>
              ))}
          </div>
        )}

        {/* Match mode controls */}
        {hasPantry && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-800/40">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Najlepsze dopasowanie' },
                  { id: 'max-1-missing', label: 'Brakuje max 1' },
                  { id: 'exact', label: 'Mam wszystko' },
                ] as const
              ).map((opt) => {
                const active = matchMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMatchModeChange(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : isDark
                          ? 'bg-neutral-950 text-neutral-400 border border-neutral-800 hover:text-neutral-200'
                          : 'bg-neutral-100 text-neutral-600 border border-neutral-200 hover:text-neutral-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ignoreStaples}
                onChange={onToggleIgnoreStaples}
                className="rounded accent-amber-500 w-4 h-4 cursor-pointer"
              />
              <span className={isDark ? 'text-neutral-300' : 'text-neutral-700'}>
                Ignoruj sól, pieprz, wodę
              </span>
            </label>
          </div>
        )}
      </section>

      {/* Text Search */}
      <div className="relative">
        <SearchIcon
          className={`w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
            isDark ? 'text-neutral-500' : 'text-neutral-400'
          }`}
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Szukaj po nazwie, kuchni lub tagach..."
          aria-label="Szukaj przepisów"
          className={`w-full pl-11 pr-10 py-3 rounded-2xl border text-base focus:outline-none focus:ring-2 focus:ring-amber-500/40 transition-colors ${
            isDark
              ? 'bg-neutral-900 border-neutral-800 text-neutral-100 placeholder-neutral-500'
              : 'bg-white border-neutral-200 text-neutral-900 placeholder-neutral-400 shadow-sm'
          }`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Wyczyść wyszukiwanie"
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            <XIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Cuisine & Tag Filters + Favorites */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={onToggleFavoritesOnly}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
            showFavoritesOnly
              ? 'bg-amber-500 text-neutral-950 border-amber-500'
              : isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
          }`}
        >
          <StarIcon className="w-3.5 h-3.5" filled={showFavoritesOnly} />
          <span>Ulubione</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTag(null)}
          className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
            selectedTag === null && !showFavoritesOnly
              ? 'bg-amber-500 text-neutral-950 border-amber-500'
              : isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
          }`}
        >
          Wszystkie ({allRecipesCount})
        </button>

        {availableTags.map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(active ? null : tag)}
              className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                active
                  ? 'bg-amber-500 text-neutral-950 border-amber-500'
                  : isDark
                    ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* Results list */}
      {rankedResults.length === 0 ? (
        <div
          className={`rounded-2xl border p-8 text-center ${
            isDark
              ? 'bg-neutral-900/40 border-neutral-800 text-neutral-400'
              : 'bg-white border-neutral-200 text-neutral-600'
          }`}
        >
          <p className="font-medium mb-1">Brak pasujących przepisów</p>
          <p className="text-xs opacity-80">
            {hasPantry
              ? 'Spróbuj zmienić tryb na „Brakuje max 1” lub „Najlepsze dopasowanie”, albo dodaj więcej składników.'
              : 'Zmień wyszukiwanie lub dodaj własny przepis przyciskiem „+”.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {rankedResults.map((res) => {
            const { recipe } = res;
            const isFav = favorites.includes(recipe.slug);
            const totalTime = recipe.cookTime || recipe.prepTime;

            return (
              <div
                key={recipe.slug}
                onClick={() => onSelectRecipe(recipe.slug)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRecipe(recipe.slug);
                  }
                }}
                className={`group rounded-2xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  isDark
                    ? 'bg-neutral-900/70 border-neutral-800 hover:border-amber-500/50 hover:bg-neutral-900'
                    : 'bg-white border-neutral-200 hover:border-amber-500 shadow-sm'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base leading-snug group-hover:text-amber-500 transition-colors">
                      {recipe.title}
                    </h3>
                    {recipe.isCustom && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        Własny
                      </span>
                    )}
                    {recipe.isEdited && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
                        Edytowany
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCuisine(cuisineToSlug(recipe.cuisine));
                      }}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {recipe.cuisine}
                    </button>

                    {totalTime && (
                      <span className={`inline-flex items-center gap-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                        <ClockIcon className="w-3.5 h-3.5" />
                        {totalTime}
                      </span>
                    )}

                    <span className={isDark ? 'text-neutral-500' : 'text-neutral-400'}>
                      {recipe.ingredients.length} składn. · {recipe.steps.length} kroków
                    </span>

                    {recipe.cookedDates && recipe.cookedDates.length > 0 && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isDark ? 'text-emerald-400/90' : 'text-emerald-700'
                        }`}
                      >
                        <CalendarIcon className="w-3.5 h-3.5" />
                        {getRelativeDateLabel(recipe.cookedDates[0]) ??
                          formatCookedDate(recipe.cookedDates[0], { short: true })}
                        {recipe.cookedDates.length > 1 ? ` (${recipe.cookedDates.length}×)` : ''}
                      </span>
                    )}
                  </div>

                  {/* Ingredient match summary */}
                  {hasPantry && (
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                      {res.missingCount === 0 ? (
                        <span className="px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Masz wszystko! ({res.matchCount}/{res.totalIngredients})
                        </span>
                      ) : res.missingCount === 1 ? (
                        <span className="px-2.5 py-0.5 rounded-full font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          Brakuje tylko 1: {res.missingIngredients[0]?.normalized || res.missingIngredients[0]?.raw}
                        </span>
                      ) : (
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-medium ${
                            isDark
                              ? 'bg-neutral-800 text-neutral-300'
                              : 'bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          Masz {res.matchCount}/{res.totalIngredients} · brakuje {res.missingCount}
                        </span>
                      )}
                    </div>
                  )}

                  {recipe.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {recipe.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className={`text-[11px] px-2 py-0.5 rounded-md ${
                            isDark
                              ? 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                              : 'bg-neutral-50 text-neutral-600 border border-neutral-200'
                          }`}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {(() => {
                    const pickedCount = shoppingCountMap.get(recipe.slug) ?? 0;
                    if (pickedCount > 0) {
                      return (
                        <div
                          key="shopping-stepper"
                          onClick={(e) => e.stopPropagation()}
                          className={`inline-flex items-center rounded-xl border ${
                            isDark
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : 'bg-amber-50 border-amber-300 text-amber-900'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateShoppingCount(recipe.slug, -1)}
                            aria-label={`Usuń jedną porcję: ${recipe.title}`}
                            className="p-2 hover:bg-amber-500/20 rounded-l-xl transition-colors cursor-pointer"
                          >
                            <MinusIcon className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-1.5 text-xs font-bold tabular-nums">
                            {pickedCount}×
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateShoppingCount(recipe.slug, 1)}
                            aria-label={`Dodaj kolejną porcję: ${recipe.title}`}
                            className="p-2 hover:bg-amber-500/20 rounded-r-xl transition-colors cursor-pointer"
                          >
                            <PlusIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    }
                    return (
                      <button
                        key="shopping-add"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateShoppingCount(recipe.slug, 1);
                        }}
                        title="Dodaj do listy zakupów"
                        aria-label={`Dodaj ${recipe.title} do listy zakupów`}
                        className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
                          isDark
                            ? 'text-neutral-500 hover:text-amber-400 hover:bg-neutral-800'
                            : 'text-neutral-400 hover:text-amber-600 hover:bg-neutral-100'
                        }`}
                      >
                        <ShoppingBasketIcon className="w-4 h-4" />
                      </button>
                    );
                  })()}

                  {(recipe.isCustom || recipe.isEdited) && onDeleteCustomRecipe && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomRecipe(recipe.slug);
                      }}
                      title={recipe.isEdited ? 'Przywróć oryginał' : 'Usuń przepis'}
                      aria-label={recipe.isEdited ? `Przywróć oryginał ${recipe.title}` : `Usuń przepis ${recipe.title}`}
                      className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
                        isDark
                          ? 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                          : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-100'
                      }`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(recipe.slug);
                    }}
                    aria-label={isFav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
                    className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
                      isFav
                        ? 'text-amber-400 hover:bg-amber-500/10'
                        : isDark
                          ? 'text-neutral-500 hover:text-neutral-300 hover:bg-neutral-800'
                          : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    <StarIcon className="w-5 h-5" filled={isFav} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
