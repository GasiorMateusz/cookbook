import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import { TestRunner } from './helpers/test_framework.ts';

async function main() {
  console.log('\n================================================================');
  console.log('  COOKBOOK PWA — AUTOMATED TEST SUITE                           ');
  console.log('================================================================');

  const runner = new TestRunner();
  const cacheDir = path.join(process.cwd(), 'tests', '.cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const tiers = [
    { name: 'Recipe Parser & Formatter', entry: 'tests/recipe_parser.test.ts', fnName: 'runRecipeParserTests' },
    { name: 'Ingredient Matching & Ranking', entry: 'tests/ingredient_match.test.ts', fnName: 'runIngredientMatchTests' },
    { name: 'JSON-LD & Pasted Text Parsers', entry: 'tests/json_ld_parser.test.ts', fnName: 'runJsonLdParserTests' },
    { name: 'Hash Routing & Storage Validators', entry: 'tests/routing_storage.test.ts', fnName: 'runRoutingStorageTests' },
    { name: 'Recipe Export (.json & .zip)', entry: 'tests/recipe_export.test.ts', fnName: 'runRecipeExportTests' },
    { name: 'Shopping List Aggregation', entry: 'tests/shopping_list.test.ts', fnName: 'runShoppingListTests' },
    { name: 'Cooking Date History', entry: 'tests/cooked_history.test.ts', fnName: 'runCookedHistoryTests' },
    { name: 'Recipe Scaling', entry: 'tests/recipe_scaling.test.ts', fnName: 'runRecipeScalingTests' },
    { name: 'Cooking Timer & Step Timing', entry: 'tests/cooking_timer.test.ts', fnName: 'runCookingTimerTests' },
    { name: 'Fructose Intolerance Guide', entry: 'tests/fructose_guide.test.ts', fnName: 'runFructoseGuideTests' },
  ];

  for (const t of tiers) {
    const outFile = path.join(cacheDir, `${path.basename(t.entry, '.ts')}.mjs`);
    try {
      await esbuild.build({
        entryPoints: [t.entry],
        bundle: true,
        platform: 'node',
        format: 'esm',
        packages: 'external',
        outfile: outFile,
        sourcemap: 'inline',
      });

      const fileUrl = new URL(`file:///${outFile.replace(/\\/g, '/')}`).href;
      const mod = await import(fileUrl);
      const testFn = mod[t.fnName];
      if (typeof testFn === 'function') {
        await testFn(runner);
      } else {
        throw new Error(`Exported function "${t.fnName}" not found in ${t.entry}`);
      }
    } catch (err: any) {
      console.error(`\x1b[31mError executing ${t.name} (${t.entry}):\x1b[0m`, err);
      runner.setTier(t.name);
      await runner.test(`Suite Runner: ${t.name}`, () => {
        throw err;
      });
    }
  }

  const success = runner.printSummary();
  try {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }

  if (!success) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\n\x1b[31mFATAL TEST RUNNER ERROR:\x1b[0m', err);
  process.exit(1);
});
