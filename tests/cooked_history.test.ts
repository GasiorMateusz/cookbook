import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  getTodayDateString,
  isValidIsoDate,
  normalizeCookedDates,
  getRelativeDateLabel,
  buildCookingHistoryTimeline,
} from '../src/lib/cookedHistory.ts';
import { formatRecipeFile, parseRecipe } from '../src/lib/recipeParser.ts';
import { buildRecipeJson } from '../src/lib/recipeExport.ts';

export async function runCookedHistoryTests(runner: TestRunner) {
  runner.setTier('Cooking Date History');

  await runner.test('validates ISO calendar dates and formats local today string', () => {
    assert.strictEqual(isValidIsoDate('2026-12-05'), true);
    assert.strictEqual(isValidIsoDate('2024-02-29'), true);
    assert.strictEqual(isValidIsoDate('2026-02-29'), false);
    assert.strictEqual(isValidIsoDate('2026-02-31'), false);
    assert.strictEqual(isValidIsoDate('05-12-2026'), false);

    const sampleLocal = new Date(2026, 11, 5, 0, 15, 0);
    assert.strictEqual(getTodayDateString(sampleLocal), '2026-12-05');
  });

  await runner.test('normalizes, deduplicates, and sorts cooked dates newest-first', () => {
    const result = normalizeCookedDates([
      '2026-11-10',
      '2026-12-05',
      '2026-11-10',
      '2026-02-30',
      'not-a-date',
      '2026-12-01',
    ]);
    assert.deepStrictEqual(result, ['2026-12-05', '2026-12-01', '2026-11-10']);
  });

  await runner.test('computes relative Polish date labels for today and yesterday', () => {
    assert.strictEqual(getRelativeDateLabel('2026-12-05', '2026-12-05'), 'dzisiaj');
    assert.strictEqual(getRelativeDateLabel('2026-12-04', '2026-12-05'), 'wczoraj');
    assert.strictEqual(getRelativeDateLabel('2026-12-03', '2026-12-05'), null);
  });

  await runner.test('round-trips cookedDates through formatRecipeFile, parseRecipe, and buildRecipeJson', () => {
    const jsonText = formatRecipeFile({
      title: 'Jajecznica',
      cuisine: 'Polska',
      ingredients: [{ name: 'jajko', quantity: 3 }],
      steps: ['Usmaż na maśle.'],
      cookedDates: ['2026-12-01', '2026-12-05', '2026-12-01'],
    });
    const parsed = parseRecipe(jsonText, 'jajecznica');
    assert.deepStrictEqual(parsed.cookedDates, ['2026-12-05', '2026-12-01']);

    const exported = JSON.parse(buildRecipeJson(parsed));
    assert.deepStrictEqual(exported.cookedDates, ['2026-12-05', '2026-12-01']);
  });

  await runner.test('builds reverse-chronological timeline across multiple recipes', () => {
    const r1 = parseRecipe(
      formatRecipeFile({
        title: 'Zupa pomidorowa',
        cuisine: 'Polska',
        ingredients: [{ name: 'pomidor', quantity: 500, unit: 'g' }],
        steps: ['Ugotuj zupę.'],
        cookedDates: ['2026-12-01', '2026-12-05'],
      }),
      'zupa-pomidorowa'
    );
    const r2 = parseRecipe(
      formatRecipeFile({
        title: 'Barszcz czerwony',
        cuisine: 'Polska',
        ingredients: [{ name: 'burak', quantity: 3 }],
        steps: ['Ugotuj barszcz.'],
        cookedDates: ['2026-12-05', '2026-12-03'],
      }),
      'barszcz-czerwony'
    );

    const timeline = buildCookingHistoryTimeline([r1, r2]);
    assert.deepStrictEqual(
      timeline.map((e) => `${e.date}:${e.recipe.slug}`),
      [
        '2026-12-05:barszcz-czerwony',
        '2026-12-05:zupa-pomidorowa',
        '2026-12-03:barszcz-czerwony',
        '2026-12-01:zupa-pomidorowa',
      ]
    );
  });
}
