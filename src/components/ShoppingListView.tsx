import { useMemo, useState } from 'react';
import type { ParsedRecipe, ShoppingPlanItem } from '../types';
import {
  aggregateShoppingList,
  formatAggregatedQuantity,
  formatShoppingListText,
} from '../lib/shoppingList';
import { normalizeIngredientName } from '../lib/ingredientMatch';
import {
  CheckIcon,
  CopyIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBasketIcon,
  TrashIcon,
} from './Icons';

interface ShoppingListViewProps {
  recipes: ParsedRecipe[];
  plan: ShoppingPlanItem[];
  checkedKeys: string[];
  pantryItems: string[];
  onUpdateCount: (slug: string, delta: number) => void;
  onClearPlan: () => void;
  onToggleChecked: (key: string) => void;
  onClearChecked: () => void;
  onSelectRecipe: (slug: string) => void;
  onBrowseCatalog: () => void;
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function ShoppingListView({
  recipes,
  plan,
  checkedKeys,
  pantryItems,
  onUpdateCount,
  onClearPlan,
  onToggleChecked,
  onClearChecked,
  onSelectRecipe,
  onBrowseCatalog,
  onNotify,
  isDark,
}: ShoppingListViewProps) {
  const [hidePantry, setHidePantry] = useState(false);

  const selectedRecipes = useMemo(() => {
    const bySlug = new Map(recipes.map((r) => [r.slug, r]));
    return plan
      .map((item) => {
        const recipe = bySlug.get(item.slug);
        return recipe ? { recipe, count: item.count } : null;
      })
      .filter((x): x is { recipe: ParsedRecipe; count: number } => x !== null);
  }, [recipes, plan]);

  const aggregated = useMemo(
    () => aggregateShoppingList(recipes, plan),
    [recipes, plan]
  );

  const pantryTokenSet = useMemo(() => {
    const tokens = new Set<string>();
    for (const item of pantryItems) {
      for (const t of normalizeIngredientName(item).tokens) {
        tokens.add(t);
      }
    }
    return tokens;
  }, [pantryItems]);

  const checkedSet = useMemo(() => new Set(checkedKeys), [checkedKeys]);

  const isInPantry = (tokens: string[]) =>
    pantryTokenSet.size > 0 && tokens.some((t) => pantryTokenSet.has(t));

  const visibleIngredients = useMemo(() => {
    if (!hidePantry) return aggregated;
    return aggregated.filter((item) => !isInPantry(item.tokens));
  }, [aggregated, hidePantry, pantryTokenSet]);

  const totalPortions = selectedRecipes.reduce((sum, r) => sum + r.count, 0);

  const handleCopy = async () => {
    const toCopy = visibleIngredients.filter((item) => !checkedSet.has(item.key));
    const list = toCopy.length > 0 ? toCopy : visibleIngredients;
    const text = formatShoppingListText(selectedRecipes, list);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Skopiowano listę przepisów i składników do schowka');
    } catch {
      onNotify('Nie udało się skopiować do schowka');
    }
  };

  if (selectedRecipes.length === 0) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center space-y-4 ${
          isDark
            ? 'bg-neutral-900/50 border-neutral-800 text-neutral-300'
            : 'bg-white border-neutral-200 text-neutral-700 shadow-sm'
        }`}
      >
        <ShoppingBasketIcon className="w-10 h-10 mx-auto text-amber-500 opacity-90" />
        <div className="space-y-1">
          <h1 className="text-lg font-bold">Lista zakupów jest pusta</h1>
          <p className={`text-sm ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Wybierz przepisy z katalogu, aby zobaczyć łączną listę potrzebnych dań i zsumowanych składników.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
        >
          Przeglądaj przepisy
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Lista zakupów</h1>
          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            {selectedRecipes.length} {selectedRecipes.length === 1 ? 'przepis' : 'przepisów'} · {totalPortions}{' '}
            {totalPortions === 1 ? 'porcja/zestaw' : 'porcji/zestawów'} · {aggregated.length} składników
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                : 'bg-white border-neutral-200 text-neutral-800 hover:border-amber-500'
            }`}
          >
            <CopyIcon className="w-4 h-4 text-amber-500" />
            <span>Kopiuj listę</span>
          </button>

          <button
            type="button"
            onClick={onClearPlan}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-rose-400 hover:border-rose-500/40'
                : 'bg-white border-neutral-200 text-neutral-600 hover:text-rose-600 hover:border-rose-300'
            }`}
          >
            <TrashIcon className="w-4 h-4" />
            <span>Wyczyść</span>
          </button>
        </div>
      </div>

      {/* Section 1: Selected Recipes */}
      <section
        aria-label="Wybrane przepisy"
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/70 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <h2 className="text-sm font-bold tracking-tight">Wybrane przepisy</h2>
        <div className="divide-y divide-neutral-800/40">
          {selectedRecipes.map(({ recipe, count }) => (
            <div
              key={recipe.slug}
              className={`py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 ${
                isDark ? 'border-neutral-800' : 'border-neutral-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectRecipe(recipe.slug)}
                className="text-left min-w-0 flex-1 hover:text-amber-500 transition-colors cursor-pointer"
              >
                <p className="font-semibold text-sm truncate">{recipe.title}</p>
                <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                  {recipe.cuisine} · {recipe.ingredients.length} składn.
                </p>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateCount(recipe.slug, -1)}
                  aria-label={`Zmniejsz ilość: ${recipe.title}`}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <MinusIcon className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[2.25rem] text-center text-xs font-bold tabular-nums">
                  {count}×
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateCount(recipe.slug, 1)}
                  aria-label={`Zwiększ ilość: ${recipe.title}`}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Summed Ingredients */}
      <section
        aria-label="Zsumowane składniki"
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/70 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight">Suma składników</h2>
          <div className="flex items-center gap-3">
            {pantryItems.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hidePantry}
                  onChange={() => setHidePantry((v) => !v)}
                  className="accent-amber-500 rounded cursor-pointer"
                />
                <span className={isDark ? 'text-neutral-300' : 'text-neutral-700'}>
                  Ukryj z lodówki
                </span>
              </label>
            )}
            {checkedKeys.length > 0 && (
              <button
                type="button"
                onClick={onClearChecked}
                className={`text-xs font-medium cursor-pointer ${
                  isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                Odznacz ({checkedKeys.length})
              </button>
            )}
          </div>
        </div>

        <ul className="space-y-1.5">
          {visibleIngredients.map((item) => {
            const isChecked = checkedSet.has(item.key);
            const inPantry = isInPantry(item.tokens);
            const qtyLabel = formatAggregatedQuantity(item.quantity, item.unit);

            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onToggleChecked(item.key)}
                  className={`w-full text-left flex items-start gap-3 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isChecked
                      ? isDark
                        ? 'bg-neutral-950/50 border-neutral-800/60 opacity-55'
                        : 'bg-neutral-50 border-neutral-200/70 opacity-60'
                      : isDark
                        ? 'bg-neutral-950/80 border-neutral-800 hover:border-neutral-700'
                        : 'bg-neutral-50/70 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      isChecked
                        ? 'bg-amber-500 border-amber-500 text-neutral-950'
                        : isDark
                          ? 'border-neutral-700 bg-neutral-900'
                          : 'border-neutral-300 bg-white'
                    }`}
                  >
                    {isChecked && <CheckIcon className="w-3.5 h-3.5" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className={`flex flex-wrap items-baseline gap-1.5 ${isChecked ? 'line-through' : ''}`}>
                      {qtyLabel && (
                        <span className="font-bold text-sm text-amber-500 tabular-nums">
                          {qtyLabel}
                        </span>
                      )}
                      <span className="text-sm font-medium">{item.name}</span>
                      {!qtyLabel && item.occurrences > 1 && (
                        <span
                          className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                            isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          ×{item.occurrences}
                        </span>
                      )}
                      {inPantry && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          W lodówce
                        </span>
                      )}
                    </div>
                    <p className={`text-[11px] mt-0.5 truncate ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>
                      {item.sources.join(', ')}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
