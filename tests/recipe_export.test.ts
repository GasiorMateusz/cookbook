import { TestRunner, assert } from './helpers/test_framework.ts';
import { parseRecipe } from '../src/lib/recipeParser.ts';
import { buildRecipeJson, createZipBytes } from '../src/lib/recipeExport.ts';
import { buildFructoseJson } from '../src/lib/fructoseData.ts';

export async function runRecipeExportTests(runner: TestRunner) {
  runner.setTier('Recipe Export (.json & .zip)');

  await runner.test('buildRecipeJson produces valid JSON recipe structure', () => {
    const parsed = parseRecipe(
      JSON.stringify({
        title: 'Żurek domowy',
        cuisine: 'Polska',
        tags: ['zupa', 'wielkanoc'],
        ingredients: [
          { name: 'zakwas', quantity: 500, unit: 'ml' },
          { name: 'czosnek', quantity: 2, unit: 'ząbek' },
        ],
        steps: ['Zagotuj bulion.', 'Wlej zakwas.'],
      }),
      'zurek-domowy'
    );

    const jsonStr = buildRecipeJson(parsed);
    const obj = JSON.parse(jsonStr);
    assert.strictEqual(obj.title, 'Żurek domowy');
    assert.strictEqual(obj.cuisine, 'Polska');
    assert.deepStrictEqual(obj.tags, ['zupa', 'wielkanoc']);
    assert.deepStrictEqual(obj.ingredients, [
      { name: 'zakwas', quantity: 500, unit: 'ml' },
      { name: 'czosnek', quantity: 2, unit: 'ząbek' },
    ]);
    assert.deepStrictEqual(obj.steps, ['Zagotuj bulion.', 'Wlej zakwas.']);
  });

  await runner.test('createZipBytes builds valid STORE ZIP archive with UTF-8 JSON paths', () => {
    const zip = createZipBytes([
      { name: 'recipes/zurek.json', content: '{"title":"Żurek"}\n' },
      { name: 'recipes/pasta.json', content: '{"title":"Pasta"}\n' },
    ]);

    assert.strictEqual(zip[0], 0x50);
    assert.strictEqual(zip[1], 0x4b);
    assert.strictEqual(zip[2], 0x03);
    assert.strictEqual(zip[3], 0x04);

    const eocdOffset = zip.length - 22;
    assert.strictEqual(zip[eocdOffset], 0x50);
    assert.strictEqual(zip[eocdOffset + 1], 0x4b);
    assert.strictEqual(zip[eocdOffset + 2], 0x05);
    assert.strictEqual(zip[eocdOffset + 3], 0x06);

    const decoded = new TextDecoder().decode(zip);
    assert.ok(decoded.includes('recipes/zurek.json'));
    assert.ok(decoded.includes('recipes/pasta.json'));
    assert.ok(decoded.includes('"title":"Żurek"'));
  });

  await runner.test('createZipBytes includes fructose/ingredients.json alongside recipes', () => {
    const fructoseJson = buildFructoseJson([
      {
        id: 'fruit-kiwi',
        name: 'Kiwi',
        rating: 'safe',
        category: 'Owoce',
        fructoseGlucoseRatio: '1.06:1',
        isCustom: false,
        isEdited: true,
      },
    ]);
    const zip = createZipBytes([
      { name: 'recipes/zurek.json', content: '{"title":"Żurek"}\n' },
      { name: 'fructose/ingredients.json', content: fructoseJson },
    ]);

    const decoded = new TextDecoder().decode(zip);
    assert.ok(decoded.includes('recipes/zurek.json'));
    assert.ok(decoded.includes('fructose/ingredients.json'));
    assert.ok(decoded.includes('"name": "Kiwi"'));
    assert.ok(!decoded.includes('"isEdited"'));
  });
}
