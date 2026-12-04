# AGENTS.md — Cookbook PWA (Książka Kucharska)

Offline-first Polish-language recipe PWA built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, and **vite-plugin-pwa** (Workbox), configured for static hosting (`base: './'` in `vite.config.ts`).

---

## Commands

```bash
npm install                        # Install dependencies
npm run dev                        # Start Vite dev server
npm run lint                       # Type-check with tsc --noEmit
npm test                           # Run custom Node + esbuild test suite (tests/run_all_tests.ts)
npm run build                      # Type-check and build production bundle into dist/
npm run import:recipe <URL|HTML>   # Import Schema.org JSON-LD recipe into recipes/<slug>.json
```

> **Windows PowerShell note:** If `npm` fails due to execution policy on `npm.ps1`, run `npm.cmd` (e.g. `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`).

---

## Architecture & Data Flow

1. **Bundled Recipes (`recipes/*.json`)**:
   - Loaded at build/startup in `src/lib/recipeParser.ts` via `import.meta.glob('../../recipes/*.json', { query: '?raw', import: 'default', eager: true })`.
   - The filename (minus `.json`) becomes `recipe.slug`.
2. **Custom & Edited Recipes (`localStorage`)**:
   - Managed in `src/App.tsx` via `useLocalStorage(STORAGE_KEYS.CUSTOM_RECIPES)` (`src/hooks/useLocalStorage.ts`).
   - Custom/edited records override bundled recipes with the same `slug`, then all recipes are sorted alphabetically (`pl` locale).
3. **Hash Routing (`src/hooks/useHashRoute.ts`)**:
   - `#/` → catalog (`RecipeList`)
   - `#/cuisine/<slug>` → catalog filtered by cuisine
   - `#/recipe/<slug>` → single recipe view (`RecipeViewer`)
   - `#/shopping` → picked recipes & summed ingredient shopping list (`ShoppingListView`)
4. **Persistence (`src/hooks/useLocalStorage.ts`)**:
   - All client state is stored in `localStorage` with runtime validators and an in-memory fallback for Node tests (`readStorage` / `writeStorage` + `cookbook-storage-sync` custom event).
   - Storage keys live in `STORAGE_KEYS`: theme (`cookbook_theme`), favorites (`cookbook_favorites`), custom recipes (`cookbook_custom_recipes`), pantry items (`cookbook_pantry`), shopping plan (`cookbook_shopping_plan`), checked shopping items (`cookbook_shopping_checked`), font offset (`cookbook_font_offset`), and per-recipe ingredient/step checkoffs (`cookbook_checked_ing_<slug>`, `cookbook_checked_steps_<slug>`).

---

## Recipe JSON Schema (`recipes/*.json`)

Recipes use structured ingredients (`StructuredIngredient` in `src/types/index.ts`):

```json
{
  "title": "Nazwa przepisu",
  "cuisine": "Polska",
  "prepTime": "10 min",
  "cookTime": "30 min",
  "servings": "4 porcje",
  "source": "https://...",
  "tags": ["obiad", "klasyk"],
  "ingredients": [
    { "name": "pomidor", "quantity": 500, "unit": "g", "note": "lub passata pomidorowa" },
    { "name": "jajko", "quantity": 4 },
    { "name": "sól i pieprz", "note": "do smaku" }
  ],
  "steps": [
    "Pierwszy krok.",
    "Drugi krok."
  ],
  "notes": [
    "Opcjonalna uwaga."
  ]
}
```

- **`name`** (required): Singular base ingredient name (used for deterministic shopping-list summation and pantry matching).
- **`quantity`** (optional `number`): Numeric amount; omit for unquantified items (e.g. `"do smaku"`).
- **`unit`** (optional `string`): Canonical units defined in `CANONICAL_UNITS` (`src/lib/ingredientSchema.ts`): `g`, `kg`, `ml`, `l`, `łyżka`, `łyżeczka`, `ząbek`, `szklanka`, `puszka`, `opakowanie`, `garść`, `pęczek`, `plaster`, `kawałek`, `liść`, `gałązka`, `szczypta`, `szt.`. Omit for unitless counts (e.g. eggs, onions).
- **`note`** (optional `string`): Form, cut, substitute, or qualifier.
- Plain-text lines (from Schema.org JSON-LD or pasted text) are converted into `StructuredIngredient` at parse/import time via `parseIngredientLine()` in `src/lib/ingredientSchema.ts`.

---

## Where to Look (Task-to-File Map)

| Area | Files | Notes |
| :--- | :--- | :--- |
| **App Shell, Header, Global State** | `src/App.tsx`, `src/main.tsx` | Top navbar, theme toggle, route switching, toast notifications, `StrictMode` root. |
| **Types & Data Contracts** | `src/types/index.ts` | `Route`, `StructuredIngredient`, `IngredientItem`, `ParsedRecipe`, `ShoppingPlanItem`, `AggregatedIngredient`. |
| **Bundled Recipes** | `recipes/*.json` | Canonical recipe JSON files bundled into the app. |
| **Recipe Parsing & Formatting** | `src/lib/recipeParser.ts`, `src/lib/ingredientSchema.ts` | `parseRecipe`, `parseRecipeJson`, `formatRecipeFile`, `loadAllRecipes`, `CANONICAL_UNITS`, `parseIngredientLine`, `formatStructuredIngredient`. |
| **Catalog, Search & Pantry Matching** | `src/components/RecipeList.tsx`, `src/lib/search.ts`, `src/lib/ingredientMatch.ts` | Polish diacritic-insensitive search (`normalizeSearchText`), `"Co masz w kuchni?"` pantry matcher/ranker, recipe cards with quick shopping-list steppers. |
| **Recipe Detail View** | `src/components/RecipeViewer.tsx`, `src/hooks/useWakeLock.ts` | Ingredient/step checklists, font scaling, Screen Wake Lock toggle, JSON copy/download, shopping-list add/stepper. |
| **Recipe Picking & Summed Shopping List** | `src/components/ShoppingListView.tsx`, `src/lib/shoppingList.ts` | Multi-recipe picker state (`shoppingPlan`), unit conversion (`g`/`dag`/`kg`, `ml`/`l`), summation by `(canonicalName, unit)`, Polish unit pluralization, clipboard export. |
| **Recipe Editor & AI/Text/URL Import** | `src/components/RecipeEditorModal.tsx`, `src/lib/aiPrompt.ts`, `src/lib/jsonLdParser.ts`, `scripts/import_recipe.ts` | Structured ingredient form rows, paste tab (`AI_RECIPE_PROMPT`, Markdown-fenced JSON, plain text, HTML JSON-LD), CLI importer. |
| **Export (JSON & ZIP)** | `src/components/ExportModal.tsx`, `src/lib/recipeExport.ts` | `buildRecipeJson`, single `.json` download, and zero-dependency STORE ZIP archive (`createZipBytes`). |
| **Routing & LocalStorage** | `src/hooks/useHashRoute.ts`, `src/hooks/useLocalStorage.ts` | Hash route parser (`parseHashRoute`, `navigate`) and validated `localStorage` hook (`STORAGE_KEYS`). |
| **Icons & UI Chrome** | `src/components/Icons.tsx`, `src/components/Toast.tsx`, `src/index.css` | Inline SVG icons, toast banner, Tailwind v4 CSS entry. |

---

## Testing

Tests live in `tests/` and use a zero-dependency runner (`tests/helpers/test_framework.ts`) executed by `tests/run_all_tests.ts` (bundles each suite with `esbuild` on the fly):

- `tests/recipe_parser.test.ts` — frontmatter fallback, grouped ingredients, JSON round-trip, source URL sanitization
- `tests/ingredient_match.test.ts` — Polish token normalization, pantry matching & ranking
- `tests/json_ld_parser.test.ts` — Schema.org JSON-LD HTML extraction, ISO duration formatting, pasted text & AI JSON parsing
- `tests/routing_storage.test.ts` — `parseHashRoute`, `localStorage` validators, Node memory fallback
- `tests/recipe_export.test.ts` — `buildRecipeJson` and `createZipBytes` ZIP structure
- `tests/shopping_list.test.ts` — ingredient line parsing, multi-recipe summation, metric scaling, incompatible units, Polish plurals

When adding or modifying a test suite, register its `run*Tests` export in `tests/run_all_tests.ts` and run `npm test`, `npm run lint`, and `npm run build` before finishing.
