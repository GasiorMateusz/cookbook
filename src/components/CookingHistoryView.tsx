import { useMemo } from 'react';
import type { ParsedRecipe } from '../types';
import {
  buildCookingHistoryTimeline,
  formatCookedDate,
  getRelativeDateLabel,
  getTodayDateString,
} from '../lib/cookedHistory';
import { CalendarIcon, TrashIcon, UtensilsIcon } from './Icons';

interface CookingHistoryViewProps {
  recipes: ParsedRecipe[];
  onSelectRecipe: (slug: string) => void;
  onRemoveCookedDate: (slug: string, date: string) => void;
  onBrowseCatalog: () => void;
  isDark: boolean;
}

export function CookingHistoryView({
  recipes,
  onSelectRecipe,
  onRemoveCookedDate,
  onBrowseCatalog,
  isDark,
}: CookingHistoryViewProps) {
  const todayStr = getTodayDateString();
  const timeline = useMemo(() => buildCookingHistoryTimeline(recipes), [recipes]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ date: string; recipes: ParsedRecipe[] }> = [];
    for (const entry of timeline) {
      const last = groups[groups.length - 1];
      if (last && last.date === entry.date) {
        last.recipes.push(entry.recipe);
      } else {
        groups.push({ date: entry.date, recipes: [entry.recipe] });
      }
    }
    return groups;
  }, [timeline]);

  if (timeline.length === 0) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center space-y-4 ${
          isDark
            ? 'bg-neutral-900/40 border-neutral-800 text-neutral-300'
            : 'bg-white border-neutral-200 text-neutral-700 shadow-sm'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
          <CalendarIcon className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Brak historii przygotowania</h2>
          <p className={`text-sm ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Otwórz dowolny przepis i kliknij „Ugotowano dziś”, aby zapisać datę.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
        >
          <UtensilsIcon className="w-4 h-4" />
          <span>Przeglądaj przepisy</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
          Łącznie zapisanych przygotowań: <strong className="font-semibold">{timeline.length}</strong>
        </p>
      </div>

      <div className="space-y-4">
        {groupedByDate.map((group) => {
          const rel = getRelativeDateLabel(group.date, todayStr);
          return (
            <section
              key={group.date}
              className={`rounded-2xl border p-4 space-y-2.5 ${
                isDark
                  ? 'bg-neutral-900/60 border-neutral-800'
                  : 'bg-white border-neutral-200 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-amber-500 shrink-0" />
                <h2 className="text-sm font-bold">{formatCookedDate(group.date)}</h2>
                {rel && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    {rel}
                  </span>
                )}
              </div>

              <ul className="divide-y divide-neutral-800/30">
                {group.recipes.map((recipe) => (
                  <li
                    key={`${group.date}-${recipe.slug}`}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectRecipe(recipe.slug)}
                      className="min-w-0 flex-1 text-left group cursor-pointer"
                    >
                      <div className="font-semibold text-sm truncate group-hover:text-amber-500 transition-colors">
                        {recipe.title}
                      </div>
                      <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                        {recipe.cuisine}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveCookedDate(recipe.slug, group.date)}
                      aria-label={`Usuń datę ${group.date} dla ${recipe.title}`}
                      title="Usuń wpis"
                      className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                        isDark
                          ? 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                          : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-100'
                      }`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
