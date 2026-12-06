import { useMemo, useState, type FormEvent } from 'react';
import type {
  CustomShoppingItem,
  ParsedRecipe,
  ShoppingItemOverride,
  ShoppingPlanItem,
} from '../types';
import {
  aggregateShoppingList,
  buildCustomShoppingItemsJson,
  CUSTOM_SHOPPING_SOURCE_LABEL,
  filterCustomShoppingItems,
  formatAggregatedQuantity,
  formatCustomShoppingItemsText,
  formatShoppingListText,
  getCustomItemBucketKey,
} from '../lib/shoppingList';
import { downloadBlob } from '../lib/recipeExport';
import { normalizeIngredientName } from '../lib/ingredientMatch';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBasketIcon,
  TrashIcon,
} from './Icons';
import { ExpandableChipStrip } from './ChipPicker';

interface ShoppingListViewProps {
  recipes: ParsedRecipe[];
  plan: ShoppingPlanItem[];
  customItems: CustomShoppingItem[];
  excludedCustomKeys: string[];
  overrides: Record<string, ShoppingItemOverride>;
  checkedKeys: string[];
  pantryItems: string[];
  onUpdateCount: (slug: string, delta: number) => void;
  onAddCustomItem: (rawLine: string) => void;
  onUpdateCustomItem: (
    id: string,
    updates: { name: string; quantity?: number | null; unit?: string | null; note?: string }
  ) => void;
  onRemoveCustomItem: (id: string) => void;
  onRemoveCustomByKey: (bucketKey: string) => void;
  onIncludeCustomByKey: (bucketKey: string) => void;
  onClearCustomItems: () => void;
  onUpdateOverride: (key: string, override: ShoppingItemOverride | null) => void;
  onClearPlan: () => void;
  onToggleChecked: (key: string) => void;
  onInvertChecked: (keys: string[]) => void;
  onClearChecked: () => void;
  onSelectRecipe: (slug: string) => void;
  onBrowseCatalog: () => void;
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function ShoppingListView({
  recipes,
  plan,
  customItems,
  excludedCustomKeys,
  overrides,
  checkedKeys,
  pantryItems,
  onUpdateCount,
  onAddCustomItem,
  onUpdateCustomItem,
  onRemoveCustomItem,
  onRemoveCustomByKey,
  onIncludeCustomByKey,
  onClearCustomItems,
  onUpdateOverride,
  onClearPlan,
  onToggleChecked,
  onInvertChecked,
  onClearChecked,
  onSelectRecipe,
  onBrowseCatalog,
  onNotify,
  isDark,
}: ShoppingListViewProps) {
  const [hidePantry, setHidePantry] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [customEditQty, setCustomEditQty] = useState('');
  const [customEditUnit, setCustomEditUnit] = useState('');
  const [customEditName, setCustomEditName] = useState('');
  const [customEditNote, setCustomEditNote] = useState('');

  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [rowEditQty, setRowEditQty] = useState('');
  const [rowEditUnit, setRowEditUnit] = useState('');
  const [rowEditNote, setRowEditNote] = useState('');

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
    () => aggregateShoppingList(recipes, plan, customItems, overrides, excludedCustomKeys),
    [recipes, plan, customItems, overrides, excludedCustomKeys]
  );

  const excludedSet = useMemo(() => new Set(excludedCustomKeys), [excludedCustomKeys]);

  const filteredCustomItems = useMemo(
    () => filterCustomShoppingItems(customItems, customDraft),
    [customItems, customDraft]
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

  const handleAddCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    onAddCustomItem(trimmed);
    setCustomDraft('');
  };

  const startEditCustomItem = (item: CustomShoppingItem) => {
    setEditingCustomId(item.id);
    setCustomEditQty(item.quantity != null ? String(item.quantity).replace('.', ',') : '');
    setCustomEditUnit(item.unit ?? '');
    setCustomEditName(item.name);
    setCustomEditNote(item.note ?? '');
  };

  const handleSaveCustomEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingCustomId || !customEditName.trim()) return;
    const parsedQty = Number(customEditQty.trim().replace(',', '.'));
    onUpdateCustomItem(editingCustomId, {
      name: customEditName.trim(),
      quantity: customEditQty.trim() && Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : null,
      unit: customEditUnit.trim() || null,
      note: customEditNote.trim() || undefined,
    });
    setEditingCustomId(null);
  };

  const startEditRow = (item: (typeof visibleIngredients)[number]) => {
    setEditingRowKey(item.key);
    setRowEditQty(item.quantity != null ? String(item.quantity).replace('.', ',') : '');
    setRowEditUnit(item.unit ?? '');
    setRowEditNote(item.note ?? '');
  };

  const handleSaveRowEdit = (e: FormEvent, key: string) => {
    e.preventDefault();
    const parsedQty = Number(rowEditQty.trim().replace(',', '.'));
    const hasQty = rowEditQty.trim().length > 0 && Number.isFinite(parsedQty) && parsedQty > 0;
    onUpdateOverride(key, {
      quantity: hasQty ? parsedQty : null,
      unit: hasQty && rowEditUnit.trim() ? rowEditUnit.trim() : null,
      note: rowEditNote.trim() || undefined,
    });
    setEditingRowKey(null);
  };

  const renderCustomInputForm = () => (
    <form onSubmit={handleAddCustomSubmit} className="flex gap-2">
      <input
        type="text"
        value={customDraft}
        onChange={(e) => setCustomDraft(e.target.value)}
        placeholder="Dodaj składnik (np. 200 g sera, chleb) lub szukaj..."
        aria-label="Dodaj własny składnik do listy zakupów"
        className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
          isDark
            ? 'bg-neutral-950 border-neutral-800 text-neutral-100 placeholder-neutral-500'
            : 'bg-neutral-50 border-neutral-300 text-neutral-900 placeholder-neutral-400'
        }`}
      />
      <button
        type="submit"
        disabled={!customDraft.trim()}
        className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
      >
        <PlusIcon className="w-4 h-4" />
        <span>Dodaj</span>
      </button>
    </form>
  );

  const handleCopyCustomItems = async () => {
    const text = formatCustomShoppingItemsText(customItems);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Skopiowano dodatkowe składniki do schowka');
    } catch {
      onNotify('Nie udało się skopiować do schowka');
    }
  };

  const handleExportCustomItems = () => {
    downloadBlob(
      'dodatkowe-skladniki.json',
      buildCustomShoppingItemsJson(customItems),
      'application/json;charset=utf-8'
    );
    onNotify(`Wyeksportowano dodatkowe-skladniki.json (${customItems.length})`);
  };

  const editInputClass = `px-2.5 py-1.5 rounded-lg border text-xs ${
    isDark
      ? 'bg-neutral-900 border-neutral-800 text-neutral-100 placeholder-neutral-500'
      : 'bg-white border-neutral-300 text-neutral-900 placeholder-neutral-400'
  }`;

  const renderInlineEditForm = (opts: {
    onSubmit: (e: FormEvent) => void;
    onCancel: () => void;
    onReset?: () => void;
    saveDisabled?: boolean;
    fields: Array<{
      value: string;
      onChange: (v: string) => void;
      placeholder: string;
      ariaLabel: string;
      cols: string;
    }>;
  }) => (
    <form
      onSubmit={opts.onSubmit}
      className={`rounded-xl border p-3 space-y-2 ${
        isDark ? 'bg-neutral-950/90 border-neutral-800' : 'bg-neutral-50 border-neutral-200'
      }`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        {opts.fields.map((f) => (
          <input
            key={f.ariaLabel}
            type="text"
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            placeholder={f.placeholder}
            aria-label={f.ariaLabel}
            className={`${f.cols} ${editInputClass}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {opts.onReset ? (
          <button
            type="button"
            onClick={opts.onReset}
            className={`text-xs font-medium cursor-pointer ${
              isDark ? 'text-rose-400 hover:text-rose-300' : 'text-rose-600 hover:text-rose-700'
            }`}
          >
            Przywróć domyślne
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={opts.onCancel}
            className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
              isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Anuluj
          </button>
          <button
            type="submit"
            disabled={opts.saveDisabled}
            className="px-3 py-1 rounded-lg bg-amber-500 text-neutral-950 font-semibold text-xs hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
          >
            Zapisz
          </button>
        </div>
      </div>
    </form>
  );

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

  if (selectedRecipes.length === 0 && customItems.length === 0) {
    return (
      <div className="space-y-4">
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
              Wybierz przepisy z katalogu lub dodaj własne składniki poniżej.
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

        <section
          aria-label="Dodatkowe składniki"
          className={`rounded-2xl border p-4 space-y-3 ${
            isDark
              ? 'bg-neutral-900/70 border-neutral-800'
              : 'bg-white border-neutral-200 shadow-sm'
          }`}
        >
          <div>
            <h2 className="text-sm font-bold tracking-tight">Dodaj własny składnik</h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Dodaj produkty spoza przepisów (np. dodatki lub przekąski).
            </p>
          </div>
          {renderCustomInputForm()}
        </section>
      </div>
    );
  }

  const summaryParts: string[] = [];
  if (selectedRecipes.length > 0) {
    summaryParts.push(
      `${selectedRecipes.length} ${selectedRecipes.length === 1 ? 'przepis' : 'przepisów'}`
    );
    summaryParts.push(
      `${totalPortions} ${totalPortions === 1 ? 'porcja/zestaw' : 'porcji/zestawów'}`
    );
  }
  if (customItems.length > 0) {
    summaryParts.push(
      `${customItems.length} ${customItems.length === 1 ? 'dodatkowy' : 'dodatkowe'}`
    );
  }
  summaryParts.push(`${aggregated.length} składników`);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Lista zakupów</h1>
          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            {summaryParts.join(' · ')}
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

          {(selectedRecipes.length > 0 || checkedKeys.length > 0) && (
            <button
              type="button"
              onClick={onClearPlan}
              title="Wyczyść wybrane przepisy i odznaczenia"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-rose-400 hover:border-rose-500/40'
                  : 'bg-white border-neutral-200 text-neutral-600 hover:text-rose-600 hover:border-rose-300'
              }`}
            >
              <TrashIcon className="w-4 h-4" />
              <span>Wyczyść przepisy</span>
            </button>
          )}
        </div>
      </div>

      {/* Section 1: Selected Recipes */}
      {selectedRecipes.length > 0 && (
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
      )}

      {/* Section 2: Custom Extra Ingredients */}
      <section
        aria-label="Dodatkowe składniki"
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/70 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-tight">Dodatkowe składniki</h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Dodaj własne składniki lub szukaj wśród zapisanych — duplikaty łączą się automatycznie.
            </p>
          </div>
          {customItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCustomItems}
                title="Kopiuj dodatkowe składniki jako tekst"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/60'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-amber-500'
                }`}
              >
                <CopyIcon className="w-3.5 h-3.5 text-amber-500" />
                <span>Kopiuj</span>
              </button>
              <button
                type="button"
                onClick={handleExportCustomItems}
                title="Pobierz dodatkowe składniki jako JSON"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/60'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-amber-500'
                }`}
              >
                <DownloadIcon className="w-3.5 h-3.5 text-amber-500" />
                <span>Eksportuj .json</span>
              </button>
              <button
                type="button"
                onClick={onClearCustomItems}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'text-neutral-400 hover:text-rose-400'
                    : 'text-neutral-500 hover:text-rose-600'
                }`}
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>Wyczyść dodatkowe</span>
              </button>
            </div>
          )}
        </div>

        {renderCustomInputForm()}

        {customItems.length > 0 && (
          <div className="space-y-2 pt-1">
            {customDraft.trim() && filteredCustomItems.length === 0 ? (
              <p className={`text-[11px] font-medium ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                Brak pasujących zapisanych składników — kliknij Dodaj, aby zapisać nowy.
              </p>
            ) : (
              <ExpandableChipStrip
                label={customDraft.trim() ? 'Pasujące:' : 'Zapisane:'}
                isDark={isDark}
                expandThreshold={2}
                items={filteredCustomItems.map((item) => {
                  const qtyLabel = formatAggregatedQuantity(item.quantity, item.unit);
                  const bucketKey = getCustomItemBucketKey(item);
                  const isExcluded = excludedSet.has(bucketKey);
                  return {
                    key: item.id,
                    highlighted: editingCustomId === item.id || Boolean(customDraft.trim()),
                    title: isExcluded
                      ? 'Kliknij, aby dodać ponownie do listy zakupów'
                      : 'Kliknij, aby edytować ilość lub komentarz',
                    onSelect: () =>
                      isExcluded ? onIncludeCustomByKey(bucketKey) : startEditCustomItem(item),
                    onRemove: () => {
                      if (editingCustomId === item.id) setEditingCustomId(null);
                      onRemoveCustomItem(item.id);
                    },
                    removeAriaLabel: `Usuń dodatkowy składnik: ${item.name}`,
                    label: (
                      <>
                        {isExcluded && <span className="font-bold text-amber-500">+</span>}
                        {qtyLabel && (
                          <span className="font-bold text-amber-500 tabular-nums">{qtyLabel}</span>
                        )}
                        <span className={`font-medium ${isExcluded ? 'opacity-65' : ''}`}>
                          {item.name}
                        </span>
                        {item.note && (
                          <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>
                            ({item.note})
                          </span>
                        )}
                      </>
                    ),
                  };
                })}
              />
            )}

            {editingCustomId &&
              renderInlineEditForm({
                onSubmit: handleSaveCustomEdit,
                onCancel: () => setEditingCustomId(null),
                saveDisabled: !customEditName.trim(),
                fields: [
                  { value: customEditQty, onChange: setCustomEditQty, placeholder: 'Ilość', ariaLabel: 'Edytuj ilość', cols: 'sm:col-span-2' },
                  { value: customEditUnit, onChange: setCustomEditUnit, placeholder: 'Jednostka', ariaLabel: 'Edytuj jednostkę', cols: 'sm:col-span-2' },
                  { value: customEditName, onChange: setCustomEditName, placeholder: 'Nazwa składnika', ariaLabel: 'Edytuj nazwę składnika', cols: 'sm:col-span-4' },
                  { value: customEditNote, onChange: setCustomEditNote, placeholder: 'Komentarz (np. producent)', ariaLabel: 'Edytuj komentarz lub producenta', cols: 'sm:col-span-4' },
                ],
              })}
          </div>
        )}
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
          <div className="flex flex-wrap items-center gap-3">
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
            {visibleIngredients.length > 0 && (
              <button
                type="button"
                onClick={() => onInvertChecked(visibleIngredients.map((item) => item.key))}
                className={`text-xs font-medium cursor-pointer ${
                  isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                Odwróć zaznaczenie
              </button>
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
            const isEditingRow = editingRowKey === item.key;
            const hasOverride = Boolean(overrides[item.key]);

            return (
              <li key={item.key} className="space-y-1.5">
                <div
                  className={`flex items-start gap-2 p-2.5 rounded-xl border transition-colors ${
                    isChecked
                      ? isDark
                        ? 'bg-neutral-950/50 border-neutral-800/60 opacity-55'
                        : 'bg-neutral-50 border-neutral-200/70 opacity-60'
                      : isDark
                        ? 'bg-neutral-950/80 border-neutral-800 hover:border-neutral-700'
                        : 'bg-neutral-50/70 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleChecked(item.key)}
                    className="flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer"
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
                        {item.note && (
                          <span className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                            ({item.note})
                          </span>
                        )}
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

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => (isEditingRow ? setEditingRowKey(null) : startEditRow(item))}
                      aria-label={`Edytuj pozycję: ${item.name}`}
                      title="Edytuj ilość lub komentarz (np. producenta)"
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        isEditingRow || hasOverride
                          ? 'text-amber-500 hover:bg-amber-500/10'
                          : isDark
                            ? 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800'
                            : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      <EditIcon className="w-4 h-4" />
                    </button>

                    {item.sources.includes(CUSTOM_SHOPPING_SOURCE_LABEL) && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomByKey(item.key)}
                        aria-label={`Usuń własny składnik z listy: ${item.name}`}
                        title="Usuń własny składnik z listy"
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isDark
                            ? 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                            : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-200'
                        }`}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isEditingRow &&
                  renderInlineEditForm({
                    onSubmit: (e) => handleSaveRowEdit(e, item.key),
                    onCancel: () => setEditingRowKey(null),
                    onReset: hasOverride
                      ? () => {
                          onUpdateOverride(item.key, null);
                          setEditingRowKey(null);
                        }
                      : undefined,
                    fields: [
                      { value: rowEditQty, onChange: setRowEditQty, placeholder: 'Ilość', ariaLabel: 'Edytuj ilość pozycji', cols: 'sm:col-span-3' },
                      { value: rowEditUnit, onChange: setRowEditUnit, placeholder: 'Jednostka', ariaLabel: 'Edytuj jednostkę pozycji', cols: 'sm:col-span-3' },
                      { value: rowEditNote, onChange: setRowEditNote, placeholder: 'Komentarz (np. producent)', ariaLabel: 'Edytuj komentarz lub producenta pozycji', cols: 'sm:col-span-6' },
                    ],
                  })}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
