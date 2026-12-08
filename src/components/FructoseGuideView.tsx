import { useMemo, useState } from 'react';
import type { FructoseCategory, FructoseEntry, FructoseRating, PersonalTolerance } from '../types';
import {
  FRUCTOSE_CATEGORIES,
  FRUCTOSE_FACTORS,
  filterFructoseEntries,
} from '../lib/fructoseData';
import {
  DownloadIcon,
  EditIcon,
  FrownIcon,
  HelpCircleIcon,
  LeafIcon,
  MehIcon,
  PlusIcon,
  SearchIcon,
  SmileIcon,
  TrashIcon,
  XIcon,
} from './Icons';
import { FRUCTOSE_RATING_META, FructoseEntryModal } from './FructoseEntryModal';

interface FructoseGuideViewProps {
  entries: FructoseEntry[];
  personalTolerance: Record<string, PersonalTolerance>;
  onCycleTolerance: (id: string) => void;
  onClearTolerance: () => void;
  onSaveEntry: (entry: FructoseEntry) => void;
  onRemoveEntry: (id: string) => void;
  onImportEntries: (entries: FructoseEntry[]) => void;
  onOpenExport: () => void;
  onNotify: (message: string) => void;
  isDark: boolean;
}

const TOLERANCE_META: Record<
  PersonalTolerance,
  {
    label: string;
    darkClass: string;
    lightClass: string;
  }
> = {
  happy: {
    label: 'Dobrze toleruję',
    darkClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400',
    lightClass: 'bg-emerald-50 border-emerald-300 text-emerald-600',
  },
  neutral: {
    label: 'Toleruję średnio',
    darkClass: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
    lightClass: 'bg-amber-50 border-amber-300 text-amber-600',
  },
  sad: {
    label: 'Źle toleruję',
    darkClass: 'bg-rose-500/15 border-rose-500/40 text-rose-400',
    lightClass: 'bg-rose-50 border-rose-300 text-rose-600',
  },
};

export function FructoseGuideView({
  entries: allEntries,
  personalTolerance,
  onCycleTolerance,
  onClearTolerance,
  onSaveEntry,
  onRemoveEntry,
  onImportEntries,
  onOpenExport,
  onNotify,
  isDark,
}: FructoseGuideViewProps) {
  const [query, setQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<FructoseRating | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<FructoseCategory | 'all'>('all');
  const [showRatedOnly, setShowRatedOnly] = useState(false);
  const [showFactors, setShowFactors] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FructoseEntry | null>(null);
  const [prefillName, setPrefillName] = useState('');

  const counts = useMemo(() => {
    const result = { all: allEntries.length, safe: 0, caution: 0, avoid: 0, rated: 0 };
    for (const entry of allEntries) {
      result[entry.rating]++;
      if (personalTolerance[entry.id]) result.rated++;
    }
    return result;
  }, [allEntries, personalTolerance]);

  const filteredEntries = useMemo(() => {
    const base = filterFructoseEntries(allEntries, {
      query,
      rating: ratingFilter,
      category: categoryFilter,
    });
    return showRatedOnly ? base.filter((e) => Boolean(personalTolerance[e.id])) : base;
  }, [allEntries, query, ratingFilter, categoryFilter, showRatedOnly, personalTolerance]);

  const groupedEntries = useMemo(
    () =>
      FRUCTOSE_CATEGORIES.map((category) => ({
        category,
        entries: filteredEntries.filter((e) => e.category === category),
      })).filter((group) => group.entries.length > 0),
    [filteredEntries]
  );

  const openAddModal = (prefill = '') => {
    setEditingEntry(null);
    setPrefillName(prefill);
    setIsModalOpen(true);
  };

  const openEditModal = (entry: FructoseEntry) => {
    setEditingEntry(entry);
    setPrefillName('');
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <section
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/50 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <LeafIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">Nietolerancja fruktozy</h1>
              <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                Szybka weryfikacja składników, edycja i własna lista produktów
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFactors((v) => !v)}
              aria-expanded={showFactors}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showFactors
                  ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                  : isDark
                    ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <HelpCircleIcon className="w-3.5 h-3.5" />
              Pomoc: co szkodzi?
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                  : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <DownloadIcon className="w-3.5 h-3.5 text-amber-500" />
              Eksportuj
            </button>

            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 text-neutral-950 hover:bg-amber-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Dodaj składnik
            </button>
          </div>
        </div>

        {/* Educational factors */}
        {showFactors && (
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
              isDark
                ? 'bg-neutral-950/60 border-neutral-800 text-neutral-300'
                : 'bg-neutral-50 border-neutral-200 text-neutral-700'
            }`}
          >
            <div className="font-bold text-amber-500 uppercase tracking-wider text-[11px]">
              Prosty przewodnik: co szkodzi przy nietolerancji fruktozy?
            </div>
            <p className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>
              Im wyższy stosunek <span className="font-semibold">F:G</span> (fruktoza do glukozy powyżej{' '}
              <span className="font-semibold">1:1</span>), tym trudniejsze wchłanianie. Nawet produkty o niskim{' '}
              <span className="font-semibold">F:G</span> mogą szkodzić, jeśli zawierają sorbitol lub fruktany.
            </p>
            <ul className="space-y-2">
              {FRUCTOSE_FACTORS.map((factor) => (
                <li key={factor.title}>
                  <span className="font-semibold">{factor.title}: </span>
                  <span className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>
                    {factor.description}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Search */}
      <div className="relative">
        <SearchIcon
          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
            isDark ? 'text-neutral-500' : 'text-neutral-400'
          }`}
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Szukaj składnika (np. jabłko, miód, ziemniaki, cebula)..."
          aria-label="Szukaj składnika w przewodniku fruktozowym"
          className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
            isDark
              ? 'bg-neutral-900/70 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/60'
              : 'bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500 shadow-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Wyczyść wyszukiwanie"
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer ${
              isDark ? 'text-neutral-400 hover:text-neutral-200' : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <XIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Rating & tolerance filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setRatingFilter('all')}
          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
            ratingFilter === 'all'
              ? 'bg-amber-500 text-neutral-950 border-amber-500'
              : isDark
                ? 'bg-neutral-900/50 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Wszystkie ({counts.all})
        </button>

        {(['safe', 'caution', 'avoid'] as FructoseRating[]).map((rating) => {
          const meta = FRUCTOSE_RATING_META[rating];
          const active = ratingFilter === rating;
          return (
            <button
              key={rating}
              type="button"
              onClick={() => setRatingFilter(active ? 'all' : rating)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? isDark
                    ? meta.badgeDark
                    : meta.badgeLight
                  : isDark
                    ? 'bg-neutral-900/50 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
              {meta.shortLabel} ({counts[rating]})
            </button>
          );
        })}

        {counts.rated > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowRatedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showRatedOnly
                  ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                  : isDark
                    ? 'bg-neutral-900/50 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <SmileIcon className="w-3.5 h-3.5" />
              Moja tolerancja ({counts.rated})
            </button>
            <button
              type="button"
              onClick={onClearTolerance}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                isDark ? 'text-neutral-400 hover:text-neutral-200' : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              Wyczyść oceny
            </button>
          </>
        )}
      </div>

      {/* Category filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'all'
              ? isDark
                ? 'bg-neutral-800 text-neutral-100'
                : 'bg-neutral-200 text-neutral-900'
              : isDark
                ? 'text-neutral-400 hover:text-neutral-200'
                : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Wszystkie kategorie
        </button>
        {FRUCTOSE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              categoryFilter === cat
                ? isDark
                  ? 'bg-neutral-800 text-neutral-100'
                  : 'bg-neutral-200 text-neutral-900'
                : isDark
                  ? 'text-neutral-400 hover:text-neutral-200'
                  : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Results */}
      {groupedEntries.length === 0 ? (
        <div
          className={`rounded-2xl border p-8 text-center space-y-3 ${
            isDark
              ? 'bg-neutral-900/40 border-neutral-800 text-neutral-400'
              : 'bg-white border-neutral-200 text-neutral-500'
          }`}
        >
          <p className="text-sm">
            {query
              ? `Brak pasujących składników dla „${query}”.`
              : 'Brak składników spełniających wybrane filtry.'}
          </p>
          {query && (
            <button
              type="button"
              onClick={() => openAddModal(query)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-neutral-950 hover:bg-amber-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Dodaj „{query.trim()}” do listy
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedEntries.map(({ category, entries }) => (
            <section
              key={category}
              className={`rounded-2xl border overflow-hidden ${
                isDark
                  ? 'bg-neutral-900/50 border-neutral-800'
                  : 'bg-white border-neutral-200 shadow-sm'
              }`}
            >
              <header
                className={`px-4 py-2.5 border-b text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center justify-between ${
                  isDark ? 'bg-neutral-900/80 border-neutral-800' : 'bg-neutral-50 border-neutral-200'
                }`}
              >
                <span>{category}</span>
                <span className={isDark ? 'text-neutral-500' : 'text-neutral-400'}>
                  {entries.length}
                </span>
              </header>

              <ul className={`divide-y ${isDark ? 'divide-neutral-800/70' : 'divide-neutral-100'}`}>
                {entries.map((entry) => {
                  const meta = FRUCTOSE_RATING_META[entry.rating];
                  const tolerance = personalTolerance[entry.id];
                  const tolMeta = tolerance ? TOLERANCE_META[tolerance] : null;
                  return (
                    <li
                      key={entry.id}
                      className={`px-4 py-3 space-y-1.5 ${
                        isDark ? 'hover:bg-neutral-800/30' : 'hover:bg-neutral-50/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => onCycleTolerance(entry.id)}
                            aria-label={
                              tolMeta
                                ? `Twoja tolerancja dla ${entry.name}: ${tolMeta.label} (kliknij, aby zmienić)`
                                : `Oceń swoją tolerancję dla ${entry.name}`
                            }
                            title={
                              tolMeta
                                ? `Twoja tolerancja: ${tolMeta.label} (kliknij, aby zmienić)`
                                : 'Kliknij, aby zapisać swoją tolerancję (dobrze / średnio / źle)'
                            }
                            className={`mt-0.5 w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              tolMeta
                                ? isDark
                                  ? tolMeta.darkClass
                                  : tolMeta.lightClass
                                : isDark
                                  ? 'border-neutral-800 text-neutral-500 hover:border-neutral-700 hover:text-neutral-300'
                                  : 'border-neutral-200 text-neutral-400 hover:border-neutral-300 hover:text-neutral-600'
                            }`}
                          >
                            {tolerance === 'happy' ? (
                              <SmileIcon className="w-4 h-4" />
                            ) : tolerance === 'sad' ? (
                              <FrownIcon className="w-4 h-4" />
                            ) : (
                              <MehIcon className="w-4 h-4" />
                            )}
                          </button>

                          <div className="min-w-0 flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="text-sm font-semibold">{entry.name}</span>
                            {entry.fructoseGlucoseRatio && (
                              <span
                                title="Stosunek fruktozy do glukozy (F:G)"
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold ${
                                  isDark
                                    ? 'bg-neutral-800/80 text-neutral-300'
                                    : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                                }`}
                              >
                                F:G {entry.fructoseGlucoseRatio}
                              </span>
                            )}
                            {entry.isCustom && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ${
                                  isDark
                                    ? 'bg-neutral-800 text-neutral-300'
                                    : 'bg-neutral-200/80 text-neutral-700'
                                }`}
                              >
                                Własny
                              </span>
                            )}
                            {entry.isEdited && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ${
                                  isDark
                                    ? 'bg-amber-500/15 text-amber-400'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                Edytowany
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
                              isDark ? meta.badgeDark : meta.badgeLight
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>

                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            aria-label={`Edytuj ${entry.name}`}
                            title="Edytuj składnik"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isDark
                                ? 'text-neutral-400 hover:text-amber-400 hover:bg-neutral-800'
                                : 'text-neutral-500 hover:text-amber-600 hover:bg-neutral-100'
                            }`}
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>

                          {(entry.isCustom || entry.isEdited) && (
                            <button
                              type="button"
                              onClick={() => onRemoveEntry(entry.id)}
                              aria-label={
                                entry.isEdited
                                  ? `Przywróć domyślny ${entry.name}`
                                  : `Usuń ${entry.name}`
                              }
                              title={entry.isEdited ? 'Przywróć wersję domyślną' : 'Usuń własny składnik'}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isDark
                                  ? 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                                  : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-100'
                              }`}
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {(entry.reason || entry.note) && (
                        <div className="space-y-0.5 sm:pl-10">
                          {entry.reason && (
                            <p className={`text-xs ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}>
                              {entry.reason}
                            </p>
                          )}
                          {entry.note && (
                            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                              {entry.note}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <FructoseEntryModal
        isOpen={isModalOpen}
        initialEntry={editingEntry}
        prefillName={prefillName}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={onSaveEntry}
        onImportBatch={onImportEntries}
        onNotify={onNotify}
        isDark={isDark}
      />
    </div>
  );
}
