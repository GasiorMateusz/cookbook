import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  aggregateShoppingList,
  buildCustomShoppingItemsJson,
  createCustomShoppingItem,
  CUSTOM_SHOPPING_SOURCE_LABEL,
  filterCustomShoppingItems,
  formatAggregatedQuantity,
  formatCustomShoppingItemsText,
  formatShoppingListText,
  getCustomItemBucketKey,
  invertCheckedShoppingKeys,
  mergeCustomShoppingItem,
  parseIngredientLine,
  splitCustomShoppingLines,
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

  await runner.test('creates and aggregates custom shopping items alongside or without recipes', () => {
    assert.strictEqual(createCustomShoppingItem('   '), null);

    const extraTomato = createCustomShoppingItem('300 g pomidor', 'c1');
    const bread = createCustomShoppingItem('chleb żytni', 'c2');
    assert.deepStrictEqual(extraTomato, {
      id: 'c1',
      name: 'pomidor',
      quantity: 300,
      unit: 'g',
    });
    assert.deepStrictEqual(bread, {
      id: 'c2',
      name: 'chleb żytni',
    });

    // Standalone custom items (no recipes selected)
    const standalone = aggregateShoppingList([], [], [extraTomato!, bread!]);
    assert.strictEqual(standalone.length, 2);
    const standaloneTxt = formatShoppingListText([], standalone);
    assert.ok(!standaloneTxt.includes('Wybrane przepisy:'));
    assert.ok(standaloneTxt.includes('- 300 g pomidor'));
    assert.ok(standaloneTxt.includes('- chleb żytni'));

    // Extending an existing recipe ingredient
    const r = parseRecipe(
      JSON.stringify({
        title: 'Sos pomidorowy',
        cuisine: 'Włoska',
        ingredients: [{ name: 'pomidor', quantity: 400, unit: 'g' }],
        steps: ['Gotuj'],
      }),
      'sos'
    );
    const combined = aggregateShoppingList([r], [{ slug: 'sos', count: 1 }], [extraTomato!, bread!]);
    const tomatoRow = combined.find((item) => item.normalized === 'pomidor');
    assert.ok(tomatoRow);
    assert.strictEqual(tomatoRow!.quantity, 700);
    assert.strictEqual(tomatoRow!.unit, 'g');
    assert.deepStrictEqual(tomatoRow!.sources, ['Sos pomidorowy', CUSTOM_SHOPPING_SOURCE_LABEL]);
  });

  await runner.test('deduplicates, searches, and exports custom shopping items', () => {
    const t1 = createCustomShoppingItem('600 g pomidor', 'c1')!;
    const t2 = createCustomShoppingItem('500 g pomidor', 'c2')!;
    const bread = createCustomShoppingItem('chleb żytni', 'c3')!;
    const breadDup = createCustomShoppingItem('chleb żytni', 'c4')!;

    // Merging compatible quantities scales g -> kg without creating duplicate entry
    const res1 = mergeCustomShoppingItem([t1, bread], t2);
    assert.strictEqual(res1.merged, true);
    assert.strictEqual(res1.items.length, 2);
    assert.strictEqual(res1.item.quantity, 1.1);
    assert.strictEqual(res1.item.unit, 'kg');

    // Merging unquantified duplicate keeps single item
    const res2 = mergeCustomShoppingItem(res1.items, breadDup);
    assert.strictEqual(res2.merged, true);
    assert.strictEqual(res2.items.length, 2);

    // Quick search ignores leading quantities/units and Polish diacritics
    const matches = filterCustomShoppingItems(res2.items, '2 szt. zytni');
    assert.strictEqual(matches.length, 1);
    assert.strictEqual(matches[0].name, 'chleb żytni');

    // Export helpers
    const txt = formatCustomShoppingItemsText(res2.items);
    assert.strictEqual(txt, '1,1 kg pomidor, chleb żytni');

    const json = JSON.parse(buildCustomShoppingItemsJson(res2.items));
    assert.strictEqual(json.length, 2);
    assert.strictEqual(json[0].name, 'pomidor');
    assert.strictEqual(json[0].quantity, 1.1);
    assert.strictEqual(json[0].unit, 'kg');
  });

  await runner.test('applies quantity, unit, and producer note overrides in aggregation and export', () => {
    const r = parseRecipe(
      JSON.stringify({
        title: 'Kanapki',
        cuisine: 'Polska',
        ingredients: [{ name: 'ser żółty', quantity: 200, unit: 'g' }],
        steps: ['Zrób kanapki'],
      }),
      'kanapki'
    );
    const custom = createCustomShoppingItem('250 g twaróg (Piątnica)', 'c1')!;
    const baseAgg = aggregateShoppingList([r], [{ slug: 'kanapki', count: 1 }], [custom]);
    const cheeseKey = baseAgg.find((i) => i.name === 'ser żółty')!.key;

    const overridden = aggregateShoppingList(
      [r],
      [{ slug: 'kanapki', count: 1 }],
      [custom],
      { [cheeseKey]: { quantity: 350, unit: 'g', note: 'Mlekovita' } }
    );

    const cheeseRow = overridden.find((i) => i.key === cheeseKey)!;
    assert.strictEqual(cheeseRow.quantity, 350);
    assert.strictEqual(cheeseRow.unit, 'g');
    assert.strictEqual(cheeseRow.note, 'Mlekovita');

    const curdRow = overridden.find((i) => i.name === 'twaróg')!;
    assert.strictEqual(curdRow.note, 'Piątnica');
    assert.strictEqual(getCustomItemBucketKey(custom), curdRow.key);

    const txt = formatShoppingListText([{ recipe: r, count: 1 }], overridden);
    assert.ok(txt.includes('- 350 g ser żółty (Mlekovita)'));
    assert.ok(txt.includes('- 250 g twaróg (Piątnica)'));

    // Excluding custom item from active shopping list keeps custom item intact
    const withExcluded = aggregateShoppingList(
      [r],
      [{ slug: 'kanapki', count: 1 }],
      [custom],
      {},
      [curdRow.key]
    );
    assert.strictEqual(withExcluded.some((i) => i.name === 'twaróg'), false);
    assert.strictEqual(withExcluded.some((i) => i.name === 'ser żółty'), true);
  });

  await runner.test('inverts checked shopping keys for target list while preserving hidden keys', () => {
    const inverted = invertCheckedShoppingKeys(['a', 'hidden'], ['a', 'b', 'c']);
    assert.deepStrictEqual(inverted, ['hidden', 'b', 'c']);

    const invertedBack = invertCheckedShoppingKeys(inverted, ['a', 'b', 'c']);
    assert.deepStrictEqual(invertedBack, ['hidden', 'a']);
  });

  await runner.test('splits comma-separated custom ingredients while preserving decimals and notes', () => {
    assert.deepStrictEqual(
      splitCustomShoppingLines('1,1 kg pomidor, chleb żytni, masło (zimne, niesolone),'),
      ['1,1 kg pomidor', 'chleb żytni', 'masło (zimne, niesolone)']
    );
  });
}
