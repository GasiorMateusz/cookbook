import type { ParsedRecipe } from '../types';
import {
  buildRecipeJson,
  downloadRecipesZip,
  downloadRecipeJson,
} from '../lib/recipeExport';
import { CopyIcon, DownloadIcon, XIcon } from './Icons';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  customRecipes: ParsedRecipe[];
  allRecipes: ParsedRecipe[];
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function ExportModal({
  isOpen,
  onClose,
  customRecipes,
  allRecipes,
  onNotify,
  isDark,
}: ExportModalProps) {
  if (!isOpen) return null;

  const targetRecipes = customRecipes.length > 0 ? customRecipes : allRecipes;

  const handleCopyJson = async (recipe: ParsedRecipe) => {
    try {
      await navigator.clipboard.writeText(buildRecipeJson(recipe));
      onNotify(`Skopiowano ${recipe.slug}.json do schowka`);
    } catch {
      onNotify('Nie udało się skopiować do schowka');
    }
  };

  const handleDownloadZip = () => {
    downloadRecipesZip(targetRecipes);
    onNotify(`Pobrano recipes-export.zip (${targetRecipes.length} przepisów)`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden max-h-[85vh] flex flex-col ${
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
          <div>
            <h2 id="export-modal-title" className="text-lg font-bold">
              Eksportuj do repozytorium Git
            </h2>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {customRecipes.length > 0
                ? `Własne / edytowane przepisy: ${customRecipes.length}`
                : `Wszystkie przepisy w katalogu: ${allRecipes.length}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno eksportu"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isDark ? 'hover:bg-neutral-800 text-neutral-400' : 'hover:bg-neutral-100 text-neutral-600'
            }`}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <button
            type="button"
            onClick={handleDownloadZip}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 text-neutral-950 font-semibold text-sm hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>Pobierz paczkę ZIP (recipes/*.json)</span>
          </button>

          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
            Rozpakuj archiwum w katalogu projektu i zatwierdź zmiany w Git (`git add recipes/ && git commit`). Możesz też pobrać lub skopiować pojedynczy plik `.json`:
          </p>

          <ul className="divide-y divide-neutral-800/30">
            {targetRecipes.map((recipe) => (
              <li
                key={recipe.slug}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{recipe.title}</div>
                  <div className={`text-xs font-mono truncate ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                    recipes/{recipe.slug}.json
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyJson(recipe)}
                    title="Kopiuj zawartość .json"
                    className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <CopyIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadRecipeJson(recipe);
                      onNotify(`Pobrano ${recipe.slug}.json`);
                    }}
                    title="Pobierz plik .json"
                    className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <DownloadIcon className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
