import { useState, useEffect, useRef } from 'react';
import type { ParsedRecipe, StructuredIngredient } from '../types';
import type { CustomRecipeRecord } from '../hooks/useLocalStorage';
import { formatRecipeFile } from '../lib/recipeParser';
import { CANONICAL_UNITS, toCleanStructuredIngredient } from '../lib/ingredientSchema';
import { parsePastedRecipeText } from '../lib/jsonLdParser';
import { normalizeSearchText } from '../lib/search';
import { PlusIcon, TrashIcon, XIcon, CopyIcon, CheckIcon, HelpCircleIcon } from './Icons';
import { AI_RECIPE_PROMPT } from '../lib/aiPrompt';

interface IngredientFormRow {
  quantity: string;
  unit: string;
  name: string;
  note: string;
}

const EMPTY_INGREDIENT_ROW: IngredientFormRow = {
  quantity: '',
  unit: '',
  name: '',
  note: '',
};

function toFormRow(ing: StructuredIngredient): IngredientFormRow {
  return {
    quantity: ing.quantity != null ? String(ing.quantity) : '',
    unit: ing.unit ?? '',
    name: ing.name ?? '',
    note: ing.note ?? '',
  };
}

interface RecipeEditorModalProps {
  isOpen: boolean;
  initialRecipe: ParsedRecipe | null;
  onClose: () => void;
  onSave: (record: CustomRecipeRecord) => void;
  onNotify?: (message: string) => void;
  existingSlugs: Set<string>;
  isDark: boolean;
}

const QUICK_CUISINES = ['Polska', 'Włoska', 'Azjatycka', 'Bliskowschodnia', 'Meksykańska'];

export function RecipeEditorModal({
  isOpen,
  initialRecipe,
  onClose,
  onSave,
  onNotify,
  existingSlugs,
  isDark,
}: RecipeEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'form' | 'paste'>('form');
  const [title, setTitle] = useState('');
  const [cuisine, setCuisine] = useState('Polska');
  const [prepTime, setPrepTime] = useState('');
  const [cookTime, setCookTime] = useState('');
  const [servings, setServings] = useState('');
  const [source, setSource] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [ingredients, setIngredients] = useState<IngredientFormRow[]>([{ ...EMPTY_INGREDIENT_ROW }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [notes, setNotes] = useState<string[]>([]);
  const [pasteInput, setPasteInput] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ingredientInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const stepInputRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const noteInputRefs = useRef<Array<HTMLTextAreaElement | null>>([]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('form');
    setIsGuideOpen(false);
    setError(null);
    setPasteInput('');
    setTagInput('');

    if (initialRecipe) {
      setTitle(initialRecipe.title);
      setCuisine(initialRecipe.cuisine || 'Polska');
      setPrepTime(initialRecipe.prepTime ?? '');
      setCookTime(initialRecipe.cookTime ?? '');
      setServings(initialRecipe.servings ?? '');
      setSource(initialRecipe.source ?? '');
      setTags(initialRecipe.tags);
      setIngredients(
        initialRecipe.ingredients.length > 0
          ? initialRecipe.ingredients.map(toFormRow)
          : [{ ...EMPTY_INGREDIENT_ROW }]
      );
      setSteps(
        initialRecipe.steps.length > 0
          ? initialRecipe.steps.map((s) => s.text)
          : ['']
      );
      setNotes(initialRecipe.notes ?? []);
    } else {
      setTitle('');
      setCuisine('Polska');
      setPrepTime('');
      setCookTime('');
      setServings('');
      setSource('');
      setTags([]);
      setIngredients([{ ...EMPTY_INGREDIENT_ROW }]);
      setSteps(['']);
      setNotes([]);
    }
  }, [isOpen, initialRecipe]);

  if (!isOpen) return null;

  const isEditing = initialRecipe !== null;

  const addTag = (raw: string) => {
    const parts = raw
      .split(/[,;]+/)
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    if (parts.length === 0) return;
    const existing = new Set(tags.map((t) => t.toLowerCase()));
    const next = [...tags];
    for (const p of parts) {
      if (!existing.has(p.toLowerCase())) {
        existing.add(p.toLowerCase());
        next.push(p);
      }
    }
    setTags(next);
    setTagInput('');
  };

  const handleAddIngredient = (focusNew = true) => {
    setIngredients((prev) => {
      const next = [...prev, { ...EMPTY_INGREDIENT_ROW }];
      if (focusNew) {
        setTimeout(() => {
          ingredientInputRefs.current[next.length - 1]?.focus();
        }, 0);
      }
      return next;
    });
  };

  const handleAddStep = (focusNew = true) => {
    setSteps((prev) => {
      const next = [...prev, ''];
      if (focusNew) {
        setTimeout(() => {
          stepInputRefs.current[next.length - 1]?.focus();
        }, 0);
      }
      return next;
    });
  };

  const handleAddNote = (focusNew = true) => {
    setNotes((prev) => {
      const next = [...prev, ''];
      if (focusNew) {
        setTimeout(() => {
          noteInputRefs.current[next.length - 1]?.focus();
        }, 0);
      }
      return next;
    });
  };

  const handleImportFromPaste = () => {
    if (!pasteInput.trim()) {
      setError('Wklej treść przepisu lub kod JSON-LD.');
      return;
    }
    const parsed = parsePastedRecipeText(
      pasteInput,
      title.trim() || 'Nowy przepis',
      cuisine.trim() || 'Polska'
    );
    if (parsed.title && parsed.title !== 'Nowy przepis') setTitle(parsed.title);
    if (parsed.cuisine && parsed.cuisine !== 'Inna') setCuisine(parsed.cuisine);
    if (parsed.prepTime) setPrepTime(parsed.prepTime);
    if (parsed.cookTime) setCookTime(parsed.cookTime);
    if (parsed.servings) setServings(parsed.servings);
    if (parsed.source) setSource(parsed.source);
    if (parsed.tags.length > 0) setTags(parsed.tags);
    if (parsed.ingredients.length > 0) {
      setIngredients(parsed.ingredients.map(toFormRow));
    }
    if (parsed.steps.length > 0) {
      setSteps(parsed.steps.map((s) => s.text));
    }
    if (parsed.notes && parsed.notes.length > 0) {
      setNotes(parsed.notes);
    }
    setError(null);
    setActiveTab('form');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanIngredients: StructuredIngredient[] = ingredients
      .map((row) => {
        const name = row.name.trim();
        if (!name) return null;
        const parsedQty = row.quantity.trim()
          ? Number(row.quantity.trim().replace(',', '.'))
          : undefined;
        return toCleanStructuredIngredient({
          name,
          quantity: parsedQty !== undefined && Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : undefined,
          unit: row.unit.trim() || undefined,
          note: row.note.trim() || undefined,
        });
      })
      .filter((x): x is StructuredIngredient => x !== null);
    const cleanSteps = steps.map((s) => s.trim()).filter(Boolean);
    const cleanNotes = notes.map((n) => n.trim()).filter(Boolean);

    if (!cleanTitle) {
      setError('Podaj nazwę przepisu.');
      setActiveTab('form');
      return;
    }
    if (cleanIngredients.length === 0) {
      setError('Dodaj przynajmniej jeden składnik.');
      setActiveTab('form');
      return;
    }
    if (cleanSteps.length === 0) {
      setError('Dodaj przynajmniej jeden krok przygotowania.');
      setActiveTab('form');
      return;
    }

    const finalTags = tagInput.trim()
      ? Array.from(new Set([...tags, tagInput.trim().replace(/^#/, '')]))
      : tags;

    let slug = initialRecipe?.slug;
    if (!slug) {
      const baseSlug = normalizeSearchText(cleanTitle).replace(/\s+/g, '-') || 'przepis';
      slug = baseSlug;
      let counter = 2;
      while (existingSlugs.has(slug)) {
        slug = `${baseSlug}-${counter++}`;
      }
    }

    const cleanCuisine = cuisine.trim() || 'Inna';
    const rawText = formatRecipeFile({
      title: cleanTitle,
      cuisine: cleanCuisine,
      tags: finalTags,
      prepTime: prepTime.trim() || undefined,
      cookTime: cookTime.trim() || undefined,
      servings: servings.trim() || undefined,
      source: source.trim() || undefined,
      ingredients: cleanIngredients,
      steps: cleanSteps,
      notes: cleanNotes.length > 0 ? cleanNotes : undefined,
      cookedDates: initialRecipe?.cookedDates,
    });

    onSave({
      slug,
      title: cleanTitle,
      cuisine: cleanCuisine,
      tags: finalTags,
      rawText,
      createdAt: initialRecipe?.createdAt ?? Date.now(),
    });
    onClose();
  };

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl border text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
    isDark
      ? 'bg-neutral-950 border-neutral-800 text-neutral-100 placeholder-neutral-500'
      : 'bg-neutral-50 border-neutral-300 text-neutral-900 placeholder-neutral-400'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-editor-title"
    >
      <div
        className={`w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col ${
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
          <h2 id="recipe-editor-title" className="text-lg font-bold">
            {isEditing ? 'Edytuj przepis' : 'Nowy przepis'}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              aria-label="Instrukcja i formatowanie"
              title="Jak dodać przepis i formatować tekst"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'border-neutral-800 bg-neutral-950 text-amber-400 hover:border-amber-500/50'
                  : 'border-neutral-200 bg-neutral-50 text-amber-700 hover:border-amber-400'
              }`}
            >
              <HelpCircleIcon className="w-4 h-4" />
              <span>Pomoc</span>
            </button>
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
        </div>

        {/* Mode Tabs */}
        <div className={`px-5 pt-3 flex gap-2 border-b pb-3 shrink-0 ${isDark ? 'border-neutral-800' : 'border-neutral-200'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('form')}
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
            onClick={() => setActiveTab('paste')}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'paste'
                ? 'bg-amber-500 text-neutral-950'
                : isDark
                  ? 'bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Wklej tekst / JSON-LD
          </button>
        </div>

        {activeTab === 'paste' ? (
          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-xs flex-1 ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                Wklej JSON od AI lub tekst ze strony, a następnie wczytaj go do formularza.
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(AI_RECIPE_PROMPT);
                    setPromptCopied(true);
                    onNotify?.('Skopiowano prompt dla AI — wklej go razem z linkiem');
                    setTimeout(() => setPromptCopied(false), 2500);
                  } catch {
                    onNotify?.('Nie udało się skopiować prompta');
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
              rows={10}
              value={pasteInput}
              onChange={(e) => {
                setPasteInput(e.target.value);
                setError(null);
              }}
              placeholder={`{\n  "title": "Nazwa przepisu",\n  "cuisine": "Włoska",\n  "ingredients": [{ "name": "pomidor", "quantity": 400, "unit": "g", "note": "krojonych" }],\n  "steps": ["Ugotuj makaron."]\n}`}
              className={`${inputClass} font-mono text-xs`}
            />
            {error && <p className="text-sm text-rose-400">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleImportFromPaste}
                className="w-full sm:w-auto px-5 py-3 rounded-xl text-sm font-semibold bg-amber-500 text-neutral-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Wczytaj do formularza
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold mb-1.5 opacity-80">
                Nazwa przepisu *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="np. Makaron pomidorowy z czosnkiem"
                className={inputClass}
              />
            </div>

            {/* Cuisine */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold opacity-80">Kuchnia</label>
              <input
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                placeholder="np. Włoska, Polska"
                className={inputClass}
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CUISINES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCuisine(c)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                      cuisine === c
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                        : isDark
                          ? 'bg-neutral-950 border-neutral-800 text-neutral-400'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-600'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional time/servings */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium mb-1 opacity-70">Przygot.</label>
                <input
                  type="text"
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  placeholder="10 min"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1 opacity-70">Gotowanie</label>
                <input
                  type="text"
                  value={cookTime}
                  onChange={(e) => setCookTime(e.target.value)}
                  placeholder="20 min"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1 opacity-70">Porcje</label>
                <input
                  type="text"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  placeholder="2 porcje"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Source URL */}
            <div>
              <label className="block text-xs font-semibold mb-1.5 opacity-80">
                Link do źródła (opcjonalnie)
              </label>
              <input
                type="url"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold opacity-80">Tagi</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder="Dodaj tag (np. obiad, szybkie)..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  disabled={!tagInput.trim()}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  Dodaj
                </button>
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => setTags(tags.filter((t) => t !== tag))}
                        aria-label={`Usuń tag ${tag}`}
                        className="p-0.5 rounded-full hover:bg-black/20 cursor-pointer"
                      >
                        <XIcon className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Ingredients list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold opacity-80">Składniki *</label>
                <button
                  type="button"
                  onClick={() => handleAddIngredient(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Dodaj składnik</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {ingredients.map((ing, idx) => {
                  const hasCustomUnit =
                    ing.unit.trim() !== '' &&
                    !(CANONICAL_UNITS as readonly string[]).includes(ing.unit.trim());

                  const updateField = (field: keyof IngredientFormRow, value: string) => {
                    setIngredients((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
                    );
                    setError(null);
                  };

                  return (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl border space-y-2 ${
                        isDark ? 'bg-neutral-950/60 border-neutral-800' : 'bg-neutral-50/80 border-neutral-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={ing.quantity}
                          onChange={(e) => updateField('quantity', e.target.value)}
                          placeholder="Ilość"
                          aria-label={`Ilość składnika ${idx + 1}`}
                          className={`w-24 shrink-0 px-2.5 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                            isDark
                              ? 'bg-neutral-950 border-neutral-800 text-neutral-100 placeholder-neutral-500'
                              : 'bg-white border-neutral-300 text-neutral-900 placeholder-neutral-400'
                          }`}
                        />

                        <select
                          value={ing.unit}
                          onChange={(e) => updateField('unit', e.target.value)}
                          aria-label={`Jednostka składnika ${idx + 1}`}
                          className={`flex-1 sm:w-36 sm:flex-none px-2 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                            isDark
                              ? 'bg-neutral-950 border-neutral-800 text-neutral-100'
                              : 'bg-white border-neutral-300 text-neutral-900'
                          }`}
                        >
                          <option value="">szt. / brak</option>
                          {CANONICAL_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                          {hasCustomUnit && <option value={ing.unit}>{ing.unit}</option>}
                        </select>

                        {ingredients.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setIngredients((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Usuń składnik ${idx + 1}`}
                            className={`ml-auto p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                              isDark
                                ? 'border-neutral-800 text-neutral-400 hover:text-rose-400'
                                : 'border-neutral-200 text-neutral-500 hover:text-rose-600'
                            }`}
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <input
                        ref={(el) => {
                          ingredientInputRefs.current[idx] = el;
                        }}
                        type="text"
                        value={ing.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (idx === ingredients.length - 1) {
                              handleAddIngredient(true);
                            } else {
                              ingredientInputRefs.current[idx + 1]?.focus();
                            }
                          }
                        }}
                        placeholder={`Składnik ${idx + 1} (np. pomidor)`}
                        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                          isDark
                            ? 'bg-neutral-950 border-neutral-800 text-neutral-100 placeholder-neutral-500'
                            : 'bg-white border-neutral-300 text-neutral-900 placeholder-neutral-400'
                        }`}
                      />

                      <input
                        type="text"
                        value={ing.note}
                        onChange={(e) => updateField('note', e.target.value)}
                        placeholder="Uwaga (opcjonalnie, np. krojone, do smaku)"
                        aria-label={`Uwaga do składnika ${idx + 1}`}
                        className={`w-full px-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                          isDark
                            ? 'bg-neutral-950 border-neutral-800/80 text-neutral-300 placeholder-neutral-600'
                            : 'bg-white border-neutral-200 text-neutral-700 placeholder-neutral-400'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Steps list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold opacity-80">Kroki przygotowania *</label>
                <button
                  type="button"
                  onClick={() => handleAddStep(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Dodaj krok</span>
                </button>
              </div>
              <div className="space-y-2">
                {steps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold flex items-center justify-center shrink-0 mt-2">
                      {idx + 1}
                    </span>
                    <textarea
                      ref={(el) => {
                        stepInputRefs.current[idx] = el;
                      }}
                      rows={4}
                      value={step}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSteps((prev) => prev.map((item, i) => (i === idx ? val : item)));
                        setError(null);
                      }}
                      placeholder={`Krok ${idx + 1}...`}
                      className={inputClass}
                    />
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Usuń krok ${idx + 1}`}
                        className={`p-3 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                          isDark
                            ? 'border-neutral-800 text-neutral-400 hover:text-rose-400'
                            : 'border-neutral-200 text-neutral-500 hover:text-rose-600'
                        }`}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Notes list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold opacity-80">Uwagi (opcjonalnie)</label>
                <button
                  type="button"
                  onClick={() => handleAddNote(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Dodaj uwagę</span>
                </button>
              </div>
              {notes.length > 0 && (
                <div className="space-y-2">
                  {notes.map((note, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <textarea
                        ref={(el) => {
                          noteInputRefs.current[idx] = el;
                        }}
                        rows={2}
                        value={note}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNotes((prev) => prev.map((item, i) => (i === idx ? val : item)));
                          setError(null);
                        }}
                        placeholder={`Uwaga ${idx + 1}...`}
                        aria-label={`Uwaga ${idx + 1}`}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() => setNotes((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Usuń uwagę ${idx + 1}`}
                        className={`p-3 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                          isDark
                            ? 'border-neutral-800 text-neutral-400 hover:text-rose-400'
                            : 'border-neutral-200 text-neutral-500 hover:text-rose-600'
                        }`}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && <p className="text-sm text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2 pt-2 pb-1 sticky bottom-0 bg-inherit">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                    : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                }`}
              >
                Anuluj
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-initial px-6 py-3 rounded-xl text-sm font-semibold bg-amber-500 text-neutral-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                {isEditing ? 'Zapisz zmiany' : 'Zapisz przepis'}
              </button>
            </div>
          </form>
        )}
      </div>

      {isGuideOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-guide-title"
          onClick={() => setIsGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden max-h-[88vh] flex flex-col ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 text-neutral-100'
                : 'bg-white border-neutral-200 text-neutral-900'
            }`}
          >
            <div
              className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
                isDark ? 'border-neutral-800' : 'border-neutral-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <HelpCircleIcon className="w-5 h-5 text-amber-500" />
                <h3 id="recipe-guide-title" className="text-base font-bold">
                  Jak dodać przepis i formatować tekst
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGuideOpen(false)}
                aria-label="Zamknij pomoc"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-neutral-800 text-neutral-400' : 'hover:bg-neutral-100 text-neutral-600'
                }`}
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-sm">
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  Sposoby dodawania
                </h4>
                <ul className={`space-y-1.5 text-xs leading-relaxed ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}>
                  <li>
                    <strong>Formularz:</strong> wpisz nazwę, kuchnię, składniki, kroki oraz opcjonalne uwagi na dole formularza.
                  </li>
                  <li>
                    <strong>Wklej tekst / JSON-LD:</strong> wklej zwykły tekst przepisu (z sekcjami <em>Składniki</em> i <em>Przygotowanie</em>), kod strony lub JSON wygenerowany przez AI (przycisk <em>Kopiuj prompt dla AI</em>).
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  Dostępne opcje formatowania
                </h4>
                <div
                  className={`rounded-xl border p-3 space-y-2.5 text-xs leading-relaxed ${
                    isDark ? 'bg-neutral-950/70 border-neutral-800 text-neutral-300' : 'bg-neutral-50 border-neutral-200 text-neutral-700'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-amber-500">Pogrubienie: **tekst**</div>
                    <p>Działa w krokach i uwagach, np. <code className="px-1 py-0.5 rounded bg-amber-500/15">dodaj **200 g mąki**</code>.</p>
                  </div>
                  <div>
                    <div className="font-semibold text-amber-500">Skalowanie ilości: {'{liczba}'} lub {'{liczba jednostka}'}</div>
                    <p>
                      Działa w krokach, uwagach i porcjach (np. <code className="px-1 py-0.5 rounded bg-amber-500/15">ok. {'{44}'} pierogi</code>).
                      Obsługuje liczby całkowite, dziesiętne (<code className="px-1 py-0.5 rounded bg-amber-500/15">{'{1.5}'}</code>) i ułamki (<code className="px-1 py-0.5 rounded bg-amber-500/15">{'{1/2}'}</code>).
                      Nie ujmuj w klamry czasu ani temperatury.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-amber-500">Składniki i jednostki</div>
                    <p>
                      Podawaj nazwę w liczbie pojedynczej (np. <em>pomidor</em>, <em>jajko</em>), aby poprawnie sumować listę zakupów.
                      Dla płynów/łyżek możesz podać wagę w <code className="px-1 py-0.5 rounded bg-amber-500/15">g</code>, a oryginalną miarę (np. <em>1 łyżka</em>, <em>250 ml</em>) wpisać w polu uwagi składnika.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-amber-500">Link źródłowy</div>
                    <p>Wklej czysty adres URL (<code className="px-1 py-0.5 rounded bg-amber-500/15">https://...</code>), bez składni Markdown.</p>
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`px-5 py-3 border-t flex justify-end shrink-0 ${
                isDark ? 'border-neutral-800' : 'border-neutral-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setIsGuideOpen(false)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 text-neutral-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Rozumiem
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
