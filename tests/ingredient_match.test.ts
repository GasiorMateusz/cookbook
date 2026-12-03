import { TestRunner, assert } from './helpers/test_framework.ts';
import { parseRecipe } from '../src/lib/recipeParser.ts';
import {
  normalizeIngredientName,
  evaluateRecipeIngredients,
  filterAndRankRecipesByIngredients,
} from '../src/lib/ingredientMatch.ts';

export async function runIngredientMatchTests(runner: TestRunner) {
  runner.setTier('Ingredient Matching & Ranking');

  const pastaRecipe = parseRecipe(
    `---
title: Makaron pomidorowy
cuisine: Włoska
---
[Składniki]
- 250 g makaronu
- 400 g pomidorów
- 2 ząbki czosnku
- 2 łyżki oliwy
- sól i pieprz`,
    'pasta'
  );

  const potatoRecipe = parseRecipe(
    `---
title: Pieczone ziemniaki
cuisine: Polska
---
[Składniki]
- 500 g ziemniaków
- 3 ząbki czosnku
- 2 łyżki oleju
- sól`,
    'potato'
  );

  const soupRecipe = parseRecipe(
    `---
title: Zupa pomidorowa
cuisine: Polska
---
[Składniki]
- 400 g pomidorów
- 300 g ziemniaków
- 100 g makaronu
- 2 ząbki czosnku
- 1 cebula`,
    'soup'
  );

  await runner.test('normalizes Polish quantities, units, and inflections', () => {
    const a = normalizeIngredientName('400 g pomidorów krojonych (świeżych)');
    assert.ok(a.tokens.includes('pomidor'));
    const b = normalizeIngredientName('3 ząbki czosnku');
    assert.ok(b.tokens.includes('czosnek'));
  });

  await runner.test('identifies missing at most 1 ingredient accurately', () => {
    const pantry = ['pomidor', 'ziemniak', 'makaron', 'czosnek'];
    const evalSoup = evaluateRecipeIngredients(soupRecipe, pantry, { ignoreStaples: true });
    assert.strictEqual(evalSoup.matchCount, 4);
    assert.strictEqual(evalSoup.missingCount, 1);
    assert.ok(evalSoup.missingIngredients[0].tokens.includes('cebula'));

    const max1 = filterAndRankRecipesByIngredients(
      [pastaRecipe, potatoRecipe, soupRecipe],
      pantry,
      'max-1-missing',
      { ignoreStaples: true }
    );
    // Both pastaRecipe (missing oliwa) and potatoRecipe (missing olej) and soupRecipe (missing cebula) have missingCount === 1
    assert.strictEqual(max1.length, 3);
    assert.ok(max1.every((r) => r.missingCount <= 1));
  });

  await runner.test('exact mode returns only recipes with 0 missing ingredients', () => {
    const pantry = ['pomidor', 'ziemniak', 'makaron', 'czosnek', 'cebula'];
    const exact = filterAndRankRecipesByIngredients(
      [pastaRecipe, potatoRecipe, soupRecipe],
      pantry,
      'exact',
      { ignoreStaples: true }
    );
    assert.strictEqual(exact.length, 1);
    assert.strictEqual(exact[0].recipe.slug, 'soup');
  });

  await runner.test('ranks recipes with better match ratio and fewer missing first', () => {
    const pantry = ['pomidor', 'ziemniak', 'makaron', 'czosnek', 'cebula'];
    const ranked = filterAndRankRecipesByIngredients(
      [pastaRecipe, soupRecipe],
      pantry,
      'all',
      { ignoreStaples: true }
    );
    assert.strictEqual(ranked[0].recipe.slug, 'soup');
    assert.strictEqual(ranked[0].missingCount, 0);
  });
}
