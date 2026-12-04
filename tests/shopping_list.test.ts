import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  aggregateShoppingList,
  formatAggregatedQuantity,
  formatShoppingListText,
  parseIngredientLine,
} from '../src/lib/shoppingList.ts';
import { parseRecipe } from '../src/lib/recipeParser.ts';

export async function runShoppingListTests(runner: TestRunner) {
  runner.setTier('Shopping List Aggregation');

  await runner.test('parses raw text quantities, Polish units, fractions, and unquantified lines', () => {
    assert.deepStrictEqual(parseIngredientLine('400 g pomidorów krojonych'), {
      quantity: 400,
      unit: 'g',
      name: 'pomidorów krojonych',
    });

    assert.deepStrictEqual(parseIngredientLine('1,5 kg ziemniaków'), {
      quantity: 1.5,
      unit: 'kg',
      name: 'ziemniaków',
    });

    assert.deepStrictEqual(parseIngredientLine('1/2 łyżeczki soli'), {
      quantity: 0.5,
      unit: 'łyżeczka',
      name: 'soli',
    });

    assert.deepStrictEqual(parseIngredientLine('4 jajka'), {
      quantity: 4,
      name: 'jajka',
    });

    assert.deepStrictEqual(parseIngredientLine('sól i pieprz do smaku'), {
      name: 'sól i pieprz do smaku',
    });
  });

  await runner.test('sums compatible structured ingredients across recipes and multipliers even with different notes', () => {
    const pasta = parseRecipe(
      JSON.stringify({
        title: 'Makaron',
        cuisine: 'Włoska',
        ingredients: [
          { name: 'pomidor', quantity: 400, unit: 'g', note: 'krojonych' },
          { name: 'czosnek', quantity: 3, unit: 'ząbek' },
          { name: 'oliwa z oliwek', quantity: 2, unit: 'łyżka' },
          { name: 'sól i pieprz', note: 'do smaku' },
        ],
        steps: ['Gotuj'],
      }),
      'makaron'
    );

    const shakshuka = parseRecipe(
      JSON.stringify({
        title: 'Szakszuka',
        cuisine: 'Bliskowschodnia',
        ingredients: [
          { name: 'pomidor', quantity: 400, unit: 'g', note: 'krojonych' },
          { name: 'czosnek', quantity: 2, unit: 'ząbek' },
          { name: 'jajko', quantity: 4 },
          { name: 'oliwa z oliwek', quantity: 1, unit: 'łyżka' },
          { name: 'sól i pieprz', note: 'do smaku' },
        ],
        steps: ['Smaż'],
      }),
      'szakszuka'
    );

    const soup = parseRecipe(
      JSON.stringify({
        title: 'Zupa',
        cuisine: 'Polska',
        ingredients: [
          { name: 'pomidor', quantity: 500, unit: 'g', note: 'lub passata' },
          { name: 'bulion warzywny', quantity: 1, unit: 'l' },
        ],
        steps: ['Gotuj'],
      }),
      'zupa'
    );

    const result = aggregateShoppingList(
      [pasta, shakshuka, soup],
      [
        { slug: 'makaron', count: 2 },
        { slug: 'szakszuka', count: 1 },
        { slug: 'zupa', count: 1 },
      ]
    );

    const tomatoes = result.find((r) => r.normalized === 'pomidor');
    assert.ok(tomatoes, 'Expected tomatoes in aggregated list');
    assert.strictEqual(tomatoes!.quantity, 1.7);
    assert.strictEqual(tomatoes!.unit, 'kg');

    const garlic = result.find((r) => r.normalized === 'czosnek');
    assert.ok(garlic, 'Expected garlic in aggregated list');
    assert.strictEqual(garlic!.quantity, 8);
    assert.strictEqual(garlic!.unit, 'ząbek');

    const olive = result.find((r) => r.name === 'oliwa z oliwek');
    assert.ok(olive, 'Expected olive oil in aggregated list');
    assert.strictEqual(olive!.quantity, 5);
    assert.strictEqual(olive!.unit, 'łyżka');

    const eggs = result.find((r) => r.normalized === 'jajko');
    assert.ok(eggs, 'Expected eggs in aggregated list');
    assert.strictEqual(eggs!.quantity, 4);
    assert.strictEqual(eggs!.unit, null);

    const salt = result.find((r) => r.key.includes('unquantified'));
    assert.ok(salt, 'Expected unquantified salt/pepper entry');
    assert.strictEqual(salt!.occurrences, 3);
  });

  await runner.test('keeps incompatible units separate for the same ingredient', () => {
    const r1 = parseRecipe(
      JSON.stringify({
        title: 'R1',
        cuisine: 'Polska',
        ingredients: [{ name: 'pomidor', quantity: 400, unit: 'g' }],
        steps: ['Krok 1'],
      }),
      'r1'
    );
    const r2 = parseRecipe(
      JSON.stringify({
        title: 'R2',
        cuisine: 'Polska',
        ingredients: [{ name: 'pomidor', quantity: 1, unit: 'puszka' }],
        steps: ['Krok 1'],
      }),
      'r2'
    );

    const result = aggregateShoppingList(
      [r1, r2],
      [
        { slug: 'r1', count: 1 },
        { slug: 'r2', count: 1 },
      ]
    );

    const tomatoRows = result.filter((r) => r.normalized === 'pomidor');
    assert.strictEqual(tomatoRows.length, 2);
  });

  await runner.test('formats Polish unit plurals and plain-text export cleanly', () => {
    assert.strictEqual(formatAggregatedQuantity(1, 'ząbek'), '1 ząbek');
    assert.strictEqual(formatAggregatedQuantity(3, 'ząbek'), '3 ząbki');
    assert.strictEqual(formatAggregatedQuantity(8, 'ząbek'), '8 ząbków');
    assert.strictEqual(formatAggregatedQuantity(1.5, 'kg'), '1,5 kg');

    const r = parseRecipe(
      JSON.stringify({
        title: 'Testowe danie',
        cuisine: 'Polska',
        ingredients: [{ name: 'jajko', quantity: 2 }],
        steps: ['Krok'],
      }),
      'test'
    );
    const agg = aggregateShoppingList([r], [{ slug: 'test', count: 2 }]);
    const txt = formatShoppingListText([{ recipe: r, count: 2 }], agg);
    assert.ok(txt.includes('Testowe danie (2×)'));
    assert.ok(txt.includes('- 4 jajko'));
  });
}
