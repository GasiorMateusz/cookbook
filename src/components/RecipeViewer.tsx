import { useEffect, useMemo, useState } from 'react';
import type { ParsedRecipe } from '../types';
import {
  useLocalStorage,
  getCheckedIngredientsKey,
  getCheckedStepsKey,
  getStepDoneTimesKey,
  getStepsStartedKey,
  validateNumberArray,
  validateStepDoneTimes,
  validateOptionalTimestamp,
} from '../hooks/useLocalStorage';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  CheckIcon,
  CopyIcon,
  ClockIcon,
  ScreenLockIcon,
  EditIcon,
  DownloadIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBasketIcon,
  CalendarIcon,
  TrashIcon,
  PlayIcon,
  XIcon,
} from './Icons';
import { formatClockTime } from '../lib/cookingTimer';
import { cuisineToSlug } from '../lib/search';
import {
  RECIPE_SCALE_PRESETS,
  formatScaledIngredient,
  parseBoldSegments,
  scaleServings,
  scaleStepText,
} from '../lib/recipeScaling';
import { buildRecipeJson, downloadRecipeJson } from '../lib/recipeExport';
import {
  formatCookedDate,
  getRelativeDateLabel,
  getTodayDateString,
  isValidIsoDate,
} from '../lib/cookedHistory';

interface RecipeViewerProps {
  recipe: ParsedRecipe;
  pantryItems: string[];
  fontOffset: number;
  shoppingCount: number;
  onUpdateShoppingCount: (delta: number) => void;
  onAddCookedDate: (date: string) => void;
  onRemoveCookedDate: (date: string) => void;
  onFontOffsetChange: (delta: number) => void;
  onSelectCuisine: (cuisineSlug: string) => void;
  onEditRecipe: (recipe: ParsedRecipe) => void;
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function RecipeViewer({
  recipe,
  pantryItems,
  fontOffset,
  shoppingCount,
  onUpdateShoppingCount,
  onAddCookedDate,
  onRemoveCookedDate,
  onFontOffsetChange,
  onSelectCuisine,
  onEditRecipe,
  onNotify,
  isDark,
}: RecipeViewerProps) {
  const [checkedIngredients, setCheckedIngredients] = useLocalStorage<number[]>(
    getCheckedIngredientsKey(recipe.slug),
    [],
    validateNumberArray
  );

  const [checkedSteps, setCheckedSteps] = useLocalStorage<number[]>(
    getCheckedStepsKey(recipe.slug),
    [],
    validateNumberArray
  );

  const [stepDoneTimes, setStepDoneTimes] = useLocalStorage<Record<string, number>>(
    getStepDoneTimesKey(recipe.slug),
    {},
    validateStepDoneTimes
  );

  const [stepsStartedAt, setStepsStartedAt] = useLocalStorage<number | null>(
    getStepsStartedKey(recipe.slug),
    null,
    validateOptionalTimestamp
  );

  const wakeLock = useWakeLock();
  const todayStr = getTodayDateString();
  const cookedDates = recipe.cookedDates ?? [];
  const cookedToday = cookedDates.includes(todayStr);
  const [customDate, setCustomDate] = useState(todayStr);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    setScale(1);
  }, [recipe.slug]);

  const adjustScale = (delta: number) => {
    setScale((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.min(10, Math.max(0.5, next));
    });
  };

  const checkedIngSet = useMemo(() => new Set(checkedIngredients), [checkedIngredients]);
  const checkedStepSet = useMemo(() => new Set(checkedSteps), [checkedSteps]);

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev = []) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const toggleStep = (stepNumber: number) => {
    const isCurrentlyChecked = checkedSteps.includes(stepNumber);
    setCheckedSteps((prev = []) =>
      prev.includes(stepNumber) ? prev.filter((s) => s !== stepNumber) : [...prev, stepNumber]
    );
    const key = String(stepNumber);
    if (isCurrentlyChecked) {
      setStepDoneTimes((prev = {}) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else {
      const now = Date.now();
      setStepDoneTimes((prev = {}) => ({ ...prev, [key]: now }));
    }
  };

  const handleResetSteps = () => {
    setCheckedSteps([]);
    setStepDoneTimes({});
    setStepsStartedAt(null);
  };

  const handleCopyShoppingList = async () => {
    const unchecked = recipe.ingredients.filter((_, idx) => !checkedIngSet.has(idx));
    const listToCopy = unchecked.length > 0 ? unchecked : recipe.ingredients;
    const text = `${recipe.title}${scale !== 1 ? ` (×${scale})` : ''} — lista zakupów:\n${listToCopy.map((i) => `- ${formatScaledIngredient(i, scale)}`).join('\n')}`;

    try {
      await navigator.clipboard.writeText(text);
      onNotify(
        unchecked.length > 0 && unchecked.length < recipe.ingredients.length
          ? `Skopiowano ${unchecked.length} brakujących składników`
          : 'Skopiowano listę składników do schowka'
      );
    } catch {
      onNotify('Nie udało się skopiować do schowka');
    }
  };

  const textSizePx = 16 + fontOffset;

  return (
    <article className="space-y-6 pb-12">
      {/* Recipe Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectCuisine(cuisineToSlug(recipe.cuisine))}
            className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            {recipe.cuisine}
          </button>
          {recipe.prepTime && (
            <span className={`inline-flex items-center gap-1 text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
              <ClockIcon className="w-3.5 h-3.5" />
              Przygot.: {recipe.prepTime}
            </span>
          )}
          {recipe.cookTime && (
            <span className={`inline-flex items-center gap-1 text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
              <ClockIcon className="w-3.5 h-3.5" />
              Gotowanie: {recipe.cookTime}
            </span>
          )}
          {recipe.servings && (
            <span className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
              Porcje: {scaleServings(recipe.servings, scale)}
            </span>
          )}
          {cookedDates.length > 0 && (
            <span
              className={`inline-flex items-center gap-1 text-xs ${
                isDark ? 'text-emerald-400/90' : 'text-emerald-700'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              Ostatnio: {getRelativeDateLabel(cookedDates[0], todayStr) ?? formatCookedDate(cookedDates[0], { short: true })}
              {cookedDates.length > 1 ? ` (${cookedDates.length}×)` : ''}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
          {recipe.title}
        </h1>

        {recipe.source && (
          <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
            <span>Źródło: </span>
            {/^https?:\/\//i.test(recipe.source) ? (
              <a
                href={recipe.source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-amber-500/60 hover:text-amber-500 break-all"
              >
                {(() => {
                  try {
                    return new URL(recipe.source).hostname.replace(/^www\./, '');
                  } catch {
                    return recipe.source;
                  }
                })()}
              </a>
            ) : (
              <span>{recipe.source}</span>
            )}
          </div>
        )}

        {recipe.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {recipe.tags.map((tag) => (
              <span
                key={tag}
                className={`text-xs px-2.5 py-0.5 rounded-md ${
                  isDark
                    ? 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                    : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                }`}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Kitchen toolbar: Shopping list, Edit, Export .txt, Wake Lock & Font Size */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {shoppingCount > 0 ? (
            <div
              key="shopping-stepper"
              className={`inline-flex items-center rounded-xl border text-xs font-semibold ${
                isDark
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              <button
                type="button"
                onClick={() => onUpdateShoppingCount(-1)}
                aria-label="Zmniejsz ilość na liście zakupów"
                className="p-2 hover:bg-amber-500/20 rounded-l-xl transition-colors cursor-pointer"
              >
                <MinusIcon className="w-3.5 h-3.5" />
              </button>
              <span className="inline-flex items-center gap-1 px-2 tabular-nums">
                <ShoppingBasketIcon className="w-3.5 h-3.5" />
                {shoppingCount}×
              </span>
              <button
                type="button"
                onClick={() => onUpdateShoppingCount(1)}
                aria-label="Zwiększ ilość na liście zakupów"
                className="p-2 hover:bg-amber-500/20 rounded-r-xl transition-colors cursor-pointer"
              >
                <PlusIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              key="shopping-add"
              type="button"
              onClick={() => onUpdateShoppingCount(1)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                  : 'bg-white border-neutral-200 text-neutral-800 hover:border-amber-500'
              }`}
            >
              <ShoppingBasketIcon className="w-4 h-4 text-amber-500" />
              <span>Do listy</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => (cookedToday ? onRemoveCookedDate(todayStr) : onAddCookedDate(todayStr))}
            aria-pressed={cookedToday}
            title={cookedToday ? 'Kliknij, aby usunąć dzisiejszą datę' : 'Zapisz dzisiejszą datę przygotowania'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              cookedToday
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : isDark
                  ? 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                  : 'bg-white border-neutral-200 text-neutral-800 hover:border-amber-500'
            }`}
          >
            {cookedToday ? (
              <CheckIcon className="w-4 h-4" />
            ) : (
              <CalendarIcon className="w-4 h-4 text-amber-500" />
            )}
            <span>Ugotowano dziś</span>
          </button>

          <button
            type="button"
            onClick={() => onEditRecipe(recipe)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                : 'bg-white border-neutral-200 text-neutral-800 hover:border-amber-500'
            }`}
          >
            <EditIcon className="w-4 h-4 text-amber-500" />
            <span>Edytuj</span>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadRecipeJson(recipe);
              onNotify(`Pobrano ${recipe.slug}.json`);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
            }`}
          >
            <DownloadIcon className="w-4 h-4" />
            <span>Pobierz .json</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(buildRecipeJson(recipe));
                onNotify(`Skopiowano ${recipe.slug}.json do schowka`);
              } catch {
                onNotify('Nie udało się skopiować do schowka');
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
            }`}
          >
            <CopyIcon className="w-4 h-4" />
            <span>Kopiuj .json</span>
          </button>

          {wakeLock.isSupported && (
            <button
              type="button"
              onClick={wakeLock.toggle}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                wakeLock.isActive
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : isDark
                    ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
              }`}
            >
              <ScreenLockIcon className="w-4 h-4" />
              <span>{wakeLock.isActive ? 'Ekran aktywny' : 'Nie wygaszaj ekranu'}</span>
            </button>
          )}

          <div
            className={`inline-flex items-center rounded-xl border overflow-hidden ${
              isDark ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
            }`}
          >
            <button
              type="button"
              onClick={() => onFontOffsetChange(-2)}
              aria-label="Zmniejsz czcionkę"
              className={`px-3 py-2 text-xs font-bold cursor-pointer ${
                isDark ? 'hover:bg-neutral-800' : 'hover:bg-neutral-100'
              }`}
            >
              A-
            </button>
            <span className={`px-2 text-xs ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>
              {textSizePx}px
            </span>
            <button
              type="button"
              onClick={() => onFontOffsetChange(2)}
              aria-label="Powiększ czcionkę"
              className={`px-3 py-2 text-xs font-bold cursor-pointer ${
                isDark ? 'hover:bg-neutral-800' : 'hover:bg-neutral-100'
              }`}
            >
              A+
            </button>
          </div>
        </div>
      </header>

      {/* Ingredients Checklist */}
      <section
        aria-label="Składniki"
        className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Składniki</h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Odhaczono {checkedIngredients.length} z {recipe.ingredients.length} (lista zakupów)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Mnożnik porcji"
              className={`inline-flex items-center rounded-xl border overflow-hidden ${
                isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-50 border-neutral-200'
              }`}
            >
              <button
                type="button"
                onClick={() => adjustScale(-0.5)}
                disabled={scale <= 0.5}
                aria-label="Zmniejsz mnożnik"
                className={`px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isDark ? 'hover:bg-neutral-800 text-neutral-300' : 'hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                −
              </button>
              {RECIPE_SCALE_PRESETS.map((preset) => {
                const active = scale === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setScale(preset)}
                    className={`px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-neutral-950'
                        : isDark
                          ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                          : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200'
                    }`}
                  >
                    {preset}×
                  </button>
                );
              })}
              {!RECIPE_SCALE_PRESETS.includes(scale as (typeof RECIPE_SCALE_PRESETS)[number]) && (
                <span className="px-2 py-1.5 text-xs font-semibold bg-amber-500 text-neutral-950">
                  {scale}×
                </span>
              )}
              <button
                type="button"
                onClick={() => adjustScale(0.5)}
                disabled={scale >= 10}
                aria-label="Zwiększ mnożnik"
                className={`px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isDark ? 'hover:bg-neutral-800 text-neutral-300' : 'hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyShoppingList}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-neutral-300'
              }`}
            >
              <CopyIcon className="w-3.5 h-3.5" />
              <span>Kopiuj listę</span>
            </button>
            {checkedIngredients.length > 0 && (
              <button
                type="button"
                onClick={() => setCheckedIngredients([])}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                    : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                }`}
              >
                Odznacz
              </button>
            )}
          </div>
        </div>

        <ul className="divide-y divide-neutral-800/30">
          {recipe.ingredients.map((ing, idx) => {
            const isChecked = checkedIngSet.has(idx);
            const prevGroup = idx > 0 ? recipe.ingredients[idx - 1].group : undefined;
            const showGroup = ing.group && ing.group !== prevGroup;
            const inPantry =
              pantryItems.length > 0 &&
              pantryItems.some((p) =>
                ing.tokens.some((t) => t.includes(p.toLowerCase().slice(0, 4)))
              );

            return (
              <li key={`${idx}-${ing.raw}`}>
                {showGroup && (
                  <div className="pt-3 pb-1 text-xs font-bold uppercase tracking-wider text-amber-400">
                    {ing.group}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => toggleIngredient(idx)}
                  className="w-full min-h-[44px] py-2.5 px-1 flex items-center gap-3 text-left cursor-pointer group"
                >
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      isChecked
                        ? 'bg-amber-500 border-amber-500 text-neutral-950'
                        : isDark
                          ? 'border-neutral-700 bg-neutral-950 group-hover:border-amber-500/60'
                          : 'border-neutral-300 bg-neutral-50 group-hover:border-amber-500'
                    }`}
                  >
                    {isChecked && <CheckIcon className="w-4 h-4" />}
                  </span>
                  <span
                    style={{ fontSize: `${textSizePx}px` }}
                    className={`flex-1 leading-snug transition-opacity ${
                      isChecked ? 'line-through opacity-45' : ''
                    }`}
                  >
                    {formatScaledIngredient(ing, scale)}
                  </span>
                  {inPantry && !isChecked && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                      Masz
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Step-by-step preparation */}
      <section
        aria-label="Przygotowanie krok po kroku"
        className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Przygotowanie</h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Dotknij kroku, aby oznaczyć postęp ({checkedSteps.length}/{recipe.steps.length})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stepsStartedAt !== null ? (
              <div
                className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-xl text-xs font-semibold border ${
                  isDark
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums">Start: {formatClockTime(stepsStartedAt)}</span>
                <button
                  type="button"
                  onClick={() => setStepsStartedAt(null)}
                  aria-label="Wyczyść czas rozpoczęcia"
                  title="Wyczyść czas rozpoczęcia"
                  className="p-0.5 rounded-md hover:bg-emerald-500/20 transition-colors cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setStepsStartedAt(Date.now())}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-amber-500'
                }`}
              >
                <PlayIcon className="w-3.5 h-3.5 text-amber-500" />
                <span>Rozpocznij</span>
              </button>
            )}

            {(checkedSteps.length > 0 || stepsStartedAt !== null) && (
              <button
                type="button"
                onClick={handleResetSteps}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                    : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                }`}
              >
                Resetuj kroki
              </button>
            )}
          </div>
        </div>

        <ol className="space-y-3">
          {recipe.steps.map((step) => {
            const isDone = checkedStepSet.has(step.index);
            const doneAt = stepDoneTimes[String(step.index)];
            return (
              <li key={step.index}>
                <button
                  type="button"
                  onClick={() => toggleStep(step.index)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3.5 cursor-pointer ${
                    isDone
                      ? isDark
                        ? 'bg-neutral-950/60 border-neutral-800/60'
                        : 'bg-neutral-50 border-neutral-200'
                      : isDark
                        ? 'bg-neutral-950/80 border-neutral-800 hover:border-amber-500/40'
                        : 'bg-neutral-50/70 border-neutral-200 hover:border-amber-500'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      isDone
                        ? 'bg-emerald-500 text-neutral-950'
                        : 'bg-amber-500 text-neutral-950'
                    }`}
                  >
                    {isDone ? <CheckIcon className="w-4 h-4" /> : step.index}
                  </span>
                  <span
                    style={{ fontSize: `${textSizePx}px` }}
                    className={`leading-relaxed flex-1 ${isDone ? 'line-through opacity-55' : ''}`}
                  >
                    {parseBoldSegments(scaleStepText(step.text, scale)).map((seg, i) =>
                      seg.bold ? (
                        <strong key={i} className="font-bold">
                          {seg.text}
                        </strong>
                      ) : (
                        <span key={i}>{seg.text}</span>
                      )
                    )}
                  </span>
                  {isDone && typeof doneAt === 'number' && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium tabular-nums shrink-0 mt-0.5 ${
                        isDark
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <ClockIcon className="w-3 h-3" />
                      {formatClockTime(doneAt)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Notes */}
      {recipe.notes.length > 0 && (
        <section
          className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${
            isDark
              ? 'bg-neutral-900/40 border-neutral-800 text-neutral-300'
              : 'bg-amber-50/60 border-amber-200 text-neutral-800'
          }`}
        >
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
            Wskazówki
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {recipe.notes.map((note, idx) => (
              <li key={idx}>
                {parseBoldSegments(scaleStepText(note, scale)).map((seg, i) =>
                  seg.bold ? (
                    <strong key={i} className="font-bold">
                      {seg.text}
                    </strong>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Preparation History */}
      <section
        aria-label="Historia przygotowania"
        className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Historia przygotowania</h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {cookedDates.length > 0
                ? `Przygotowano ${cookedDates.length} ${cookedDates.length === 1 ? 'raz' : 'razy'}`
                : 'Brak zapisanych dat — zapisz, kiedy przygotujesz to danie'}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isValidIsoDate(customDate)) return;
              onAddCookedDate(customDate);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              aria-label="Wybierz datę przygotowania"
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isDark
                  ? 'bg-neutral-950 border-neutral-800 text-neutral-200'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-800'
              }`}
            />
            <button
              type="submit"
              disabled={!isValidIsoDate(customDate)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-neutral-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition-colors cursor-pointer"
            >
              Dodaj datę
            </button>
          </form>
        </div>

        {cookedDates.length > 0 && (
          <ul className="divide-y divide-neutral-800/30">
            {cookedDates.map((date) => {
              const rel = getRelativeDateLabel(date, todayStr);
              return (
                <li
                  key={date}
                  className="py-2.5 flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CalendarIcon className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-medium">{formatCookedDate(date)}</span>
                    {rel && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {rel}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveCookedDate(date)}
                    aria-label={`Usuń datę ${date}`}
                    title="Usuń wpis"
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      isDark
                        ? 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                        : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-100'
                    }`}
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </article>
  );
}
