import type { FructoseEntry, ParsedRecipe } from '../types';
import {
  buildRecipeJson,
  downloadRecipesZip,
  downloadRecipeJson,
} from '../lib/recipeExport';
import {
  buildFructoseJson,
  downloadFructoseJson,
} from '../lib/fructoseData';
import { CopyIcon, DownloadIcon, XIcon } from './Icons';

interface ExportFileRowProps {
  title: string;
  pathLabel: string;
  onCopy: () => void;
  onDownload: () => void;
  isDark: boolean;
}

function ExportFileRow({
  title,
  pathLabel,
  onCopy,
  onDownload,
  isDark,
}: ExportFileRowProps) {
  const actionBtnClass = `p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
    isDark
      ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
      : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-neutral-300'
  }`;

  return (
    <li className="py-2.5 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-sm font-semibold truncate">{title}</div>
        <div className={`text-xs font-mono truncate ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
          {pathLabel}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onCopy}
          title={`Kopiuj ${pathLabel}`}
          className={actionBtnClass}
        >
          <CopyIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onDownload}
          title={`Pobierz ${pathLabel}`}
          className={actionBtnClass}
        >
          <DownloadIcon className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
}

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  customRecipes: ParsedRecipe[];
  allRecipes: ParsedRecipe[];
  customFructoseEntries: FructoseEntry[];
  onNotify: (message: string) => void;
  isDark: boolean;
}

export function ExportModal({
  isOpen,
  onClose,
  customRecipes,
  allRecipes,
  customFructoseEntries,
  onNotify,
  isDark,
}: ExportModalProps) {
  if (!isOpen) return null;

  const targetRecipes = customRecipes.length > 0 ? customRecipes : allRecipes;
  const hasFructose = customFructoseEntries.length > 0;

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Skopiowano ${label} do schowka`);
    } catch {
      onNotify('Nie udało się skopiować do schowka');
    }
  };

  const handleDownloadZip = () => {
    const extraFiles = customFructoseEntries.map((entry) => ({
      name: `fructose/${entry.id}.json`,
      content: buildFructoseJson([entry]),
    }));
    downloadRecipesZip(targetRecipes, extraFiles);
    onNotify(
      hasFructose
        ? `Pobrano recipes-export.zip (${targetRecipes.length} przepisów + ${customFructoseEntries.length} składników)`
        : `Pobrano recipes-export.zip (${targetRecipes.length} przepisów)`
    );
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
              {hasFructose && ` · Własne / edytowane składniki: ${customFructoseEntries.length}`}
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
            <span>
              {hasFructose
                ? 'Pobierz paczkę ZIP (recipes/*.json + fructose/*.json)'
                : 'Pobierz paczkę ZIP (recipes/*.json)'}
            </span>
          </button>

          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
            Rozpakuj archiwum w katalogu projektu i zatwierdź zmiany w Git (`git add recipes/{hasFructose ? ' fructose/' : ''} && git commit`). Możesz też pobrać lub skopiować pojedynczy plik `.json`:
          </p>

          <ul className="divide-y divide-neutral-800/30">
            {customFructoseEntries.map((entry) => (
              <ExportFileRow
                key={entry.id}
                title={entry.name}
                pathLabel={`fructose/${entry.id}.json`}
                onCopy={() =>
                  handleCopyText(
                    buildFructoseJson([entry]),
                    `fructose/${entry.id}.json`
                  )
                }
                onDownload={() => {
                  downloadFructoseJson([entry], `${entry.id}.json`);
                  onNotify(`Pobrano ${entry.id}.json`);
                }}
                isDark={isDark}
              />
            ))}

            {targetRecipes.map((recipe) => (
              <ExportFileRow
                key={recipe.slug}
                title={recipe.title}
                pathLabel={`recipes/${recipe.slug}.json`}
                onCopy={() => handleCopyText(buildRecipeJson(recipe), `${recipe.slug}.json`)}
                onDownload={() => {
                  downloadRecipeJson(recipe);
                  onNotify(`Pobrano ${recipe.slug}.json`);
                }}
                isDark={isDark}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
