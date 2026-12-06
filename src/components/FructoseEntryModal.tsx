import { useEffect, useState } from 'react';
import type { FructoseCategory, FructoseEntry, FructoseRating } from '../types';
import {
  FRUCTOSE_CATEGORIES,
  createCustomFructoseEntry,
  parseFructoseImportJson,
} from '../lib/fructoseData';
import { AI_FRUCTOSE_PROMPT } from '../lib/aiPrompt';
import { CheckIcon, CopyIcon, XIcon } from './Icons';

export const FRUCTOSE_RATING_META: Record<
  FructoseRating,
  {
    label: string;
    shortLabel: string;
    badgeDark: string;
    badgeLight: string;
    dot: string;
  }
> = {
  safe: {
    label: 'Bezpieczny',
    shortLabel: 'Bezpieczne',
    badgeDark: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  caution: {
    label: 'Ostrożnie',
    shortLabel: 'Ostrożnie',
    badgeDark: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    badgeLight: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  avoid: {
    label: 'Unikać',
    shortLabel: 'Unikać',
    badgeDark: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    badgeLight: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
};

interface FructoseEntryModalProps {
  isOpen: boolean;
  initialEntry: FructoseEntry | null;
  prefillName?: string;
  onClose: () => void;
  onSave: (entry: FructoseEntry) => void;
  onImportBatch: (entries: FructoseEntry[]) => void;
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function FructoseEntryModal({
  isOpen,
  initialEntry,
  prefillName = '',
  onClose,
  onSave,
  onImportBatch,
  onNotify,
  isDark,
}: FructoseEntryModalProps) {
  const [activeTab, setActiveTab] = useState<'form' | 'paste'>('form');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FructoseCategory>('Owoce');
  const [rating, setRating] = useState<FructoseRating>('safe');
  const [ratio, setRatio] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [pasteInput, setPasteInput] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('form');
    setPasteInput('');
    setPromptCopied(false);
    setError(null);

    if (initialEntry) {
      setName(initialEntry.name);
      setCategory(initialEntry.category);
      setRating(initialEntry.rating);
      setRatio(initialEntry.fructoseGlucoseRatio ?? '');
      setReason(initialEntry.reason ?? '');
      setNote(initialEntry.note ?? '');
    } else {
      setName(prefillName.trim());
      setCategory('Owoce');
      setRating('safe');
      setRatio('');
      setReason('');
      setNote('');
    }
  }, [isOpen, initialEntry, prefillName]);

  if (!isOpen) return null;

  const isEditing = initialEntry !== null;

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
    isDark
      ? 'bg-neutral-950/70 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/60'
      : 'bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500'
  }`;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = createCustomFructoseEntry({
      ...(initialEntry ? { id: initialEntry.id } : {}),
      name,
      rating,
      category,
      fructoseGlucoseRatio: ratio,
      reason,
      note,
    });
    if (!saved) {
      setError('Podaj nazwę składnika.');
      return;
    }
    onSave(saved);
    onClose();
  };

  const applyParsedEntries = (parsed: FructoseEntry[]) => {
    if (parsed.length === 0) {
      setError('Nie udało się odczytać składników z JSON.');
      return;
    }
    if (parsed.length === 1) {
      const single = parsed[0];
      setName(single.name);
      setCategory(single.category);
      setRating(single.rating);
      setRatio(single.fructoseGlucoseRatio ?? '');
      setReason(single.reason ?? '');
      setNote(single.note ?? '');
      setError(null);
      setActiveTab('form');
      onNotify('Wczytano składnik do formularza');
      return;
    }
    onImportBatch(parsed);
    onClose();
  };

  const handleImportFromPaste = () => {
    applyParsedEntries(parseFructoseImportJson(pasteInput));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyParsedEntries(parseFructoseImportJson(text));
    } catch {
      setError('Nie udało się wczytać pliku.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fructose-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col ${
          isDark
            ? 'bg-neutral-900 border-neutral-800 text-neutral-100'
            : 'bg-white border-neutral-200 text-neutral-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
            isDark ? 'border-neutral-800' : 'border-neutral-200'
          }`}
        >
          <h2 id="fructose-modal-title" className="text-lg font-bold">
            {isEditing ? 'Edytuj składnik' : 'Dodaj nowy składnik'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isDark ? 'hover:bg-neutral-800 text-neutral-400' : 'hover:bg-neutral-100 text-neutral-600'
            }`}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs (same pattern as RecipeEditorModal) */}
        <div className={`px-5 pt-3 flex gap-2 border-b pb-3 shrink-0 ${isDark ? 'border-neutral-800' : 'border-neutral-200'}`}>
          <button
            type="button"
            onClick={() => {
              setActiveTab('form');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'form'
                ? 'bg-amber-500 text-neutral-950'
                : isDark
                  ? 'bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Formularz (na telefon)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('paste');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'paste'
                ? 'bg-amber-500 text-neutral-950'
                : isDark
                  ? 'bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Wklej JSON / AI
          </button>
        </div>

        {activeTab === 'paste' ? (
          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-xs flex-1 ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                Wklej JSON od AI (pojedynczy obiekt do formularza lub tablicę składników) albo wczytaj plik .json.
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const suffix = name.trim() ? name.trim() : '';
                    await navigator.clipboard.writeText(`${AI_FRUCTOSE_PROMPT}${suffix}`);
                    setPromptCopied(true);
                    onNotify('Skopiowano prompt dla AI (z bazami USDA / Monash / Open Food Facts)');
                    setTimeout(() => setPromptCopied(false), 2500);
                  } catch {
                    onNotify('Nie udało się skopiować prompta');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                  promptCopied
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                    : isDark
                      ? 'bg-neutral-950 border-neutral-800 text-amber-400 hover:border-amber-500/50'
                      : 'bg-amber-50 border-amber-200 text-amber-800 hover:border-amber-400'
                }`}
              >
                {promptCopied ? <CheckIcon className="w-3.5 h-3.5" /> : <CopyIcon className="w-3.5 h-3.5" />}
                <span>{promptCopied ? 'Skopiowano prompt!' : 'Kopiuj prompt dla AI'}</span>
              </button>
            </div>

            <textarea
              rows={9}
              value={pasteInput}
              onChange={(e) => {
                setPasteInput(e.target.value);
                setError(null);
              }}
              placeholder={`{\n  "name": "Marakuja",\n  "rating": "caution",\n  "category": "Owoce",\n  "fructoseGlucoseRatio": "1.15:1",\n  "reason": "mała porcja ok"\n}`}
              className={`${inputClass} font-mono text-xs`}
            />

            {error && <p className="text-sm text-rose-400">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  isDark
                    ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span>Wczytaj plik .json</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleImportFromPaste}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 text-neutral-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Wczytaj do formularza
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="fructose-name"
                  className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}
                >
                  Nazwa składnika *
                </label>
                <input
                  id="fructose-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="np. Marakuja, Syrop daktylowy..."
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="fructose-category"
                  className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}
                >
                  Kategoria
                </label>
                <select
                  id="fructose-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FructoseCategory)}
                  className={inputClass}
                >
                  {FRUCTOSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className={`text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}>
                Ocena tolerancji
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['safe', 'caution', 'avoid'] as FructoseRating[]).map((r) => {
                  const meta = FRUCTOSE_RATING_META[r];
                  const selected = rating === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRating(r)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        selected
                          ? isDark
                            ? meta.badgeDark
                            : meta.badgeLight
                          : isDark
                            ? 'border-neutral-800 text-neutral-400 hover:bg-neutral-800/60'
                            : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="fructose-ratio"
                  className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}
                >
                  Stosunek F:G (opcjonalnie)
                </label>
                <input
                  id="fructose-ratio"
                  type="text"
                  value={ratio}
                  onChange={(e) => setRatio(e.target.value)}
                  placeholder="np. 2.43:1 lub 0.97:1"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="fructose-reason"
                  className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}
                >
                  Powód (opcjonalnie)
                </label>
                <input
                  id="fructose-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="np. nadmiar fruktozy, brak sorbitolu..."
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="fructose-note"
                className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}
              >
                Dodatkowa uwaga (opcjonalnie)
              </label>
              <input
                id="fructose-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="np. bezpieczna porcja do 80 g..."
                className={inputClass}
              />
            </div>

            {error && <p className="text-sm text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  isDark ? 'text-neutral-300 hover:bg-neutral-800' : 'text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-neutral-950 hover:bg-amber-400 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                {isEditing ? 'Zapisz zmiany' : 'Zapisz składnik'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
