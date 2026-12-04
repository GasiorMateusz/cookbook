import { TestRunner, assert } from './helpers/test_framework.ts';
import { parseFrontmatter, parseRecipe, formatRecipeFile, sanitizeSourceUrl } from '../src/lib/recipeParser.ts';

export async function runRecipeParserTests(runner: TestRunner) {
  runner.setTier('Recipe Parser & Formatter');

  await runner.test('parses frontmatter with YAML list tags', () => {
    const raw = `---
title: Makaron z pomidorami
cuisine: Włoska
prepTime: 10 min
tags:
  - obiad
  - szybkie
---

[Składniki]
- 300 g makaronu
- 400 g pomidorów

[Przygotowanie]
1. Ugotuj makaron.
2. Dodaj pomidory.`;

    const parsed = parseRecipe(raw, 'makaron');
    assert.strictEqual(parsed.title, 'Makaron z pomidorami');
    assert.strictEqual(parsed.cuisine, 'Włoska');
    assert.strictEqual(parsed.prepTime, '10 min');
    assert.deepStrictEqual(parsed.tags, ['obiad', 'szybkie']);
    assert.strictEqual(parsed.ingredients.length, 2);
    assert.strictEqual(parsed.steps.length, 2);
    assert.strictEqual(parsed.steps[0].index, 1);
    assert.strictEqual(parsed.steps[0].text, 'Ugotuj makaron.');
  });

  await runner.test('parses grouped ingredients', () => {
    const raw = `---
title: Sałatka
cuisine: Grecka
---

[Składniki]
Warzywa:
- 2 pomidory
Sos:
- 2 łyżki oliwy`;

    const parsed = parseRecipe(raw, 'salatka');
    assert.strictEqual(parsed.ingredients[0].group, 'Warzywa');
    assert.strictEqual(parsed.ingredients[1].group, 'Sos');
  });

  await runner.test('round-trips through formatRecipeFile (JSON) and parseRecipe', () => {
    const formatted = formatRecipeFile({
      title: 'Testowe danie',
      cuisine: 'Polska',
      tags: ['obiad'],
      ingredients: [
        { name: 'ziemniak', quantity: 200, unit: 'g' },
        { name: 'czosnek', quantity: 1, unit: 'ząbek' },
      ],
      steps: ['Obierz ziemniaki.', 'Upiecz z czosnkiem.'],
      notes: ['Podawaj na ciepło.'],
    });

    const jsonObj = JSON.parse(formatted);
    assert.strictEqual(jsonObj.title, 'Testowe danie');
    assert.deepStrictEqual(jsonObj.tags, ['obiad']);
    assert.deepStrictEqual(jsonObj.ingredients, [
      { name: 'ziemniak', quantity: 200, unit: 'g' },
      { name: 'czosnek', quantity: 1, unit: 'ząbek' },
    ]);

    const reparsed = parseRecipe(formatted, 'testowe-danie');
    assert.strictEqual(reparsed.title, 'Testowe danie');
    assert.strictEqual(reparsed.ingredients.length, 2);
    assert.strictEqual(reparsed.ingredients[0].quantity, 200);
    assert.strictEqual(reparsed.ingredients[0].unit, 'g');
    assert.strictEqual(reparsed.ingredients[0].name, 'ziemniak');
    assert.strictEqual(reparsed.steps.length, 2);
    assert.strictEqual(reparsed.notes.length, 1);
  });

  await runner.test('parseFrontmatter handles BOM and missing frontmatter', () => {
    const noFm = parseFrontmatter('[Składniki]\n- woda');
    assert.deepStrictEqual(noFm.metadata, {});
    assert.ok(noFm.body.includes('[Składniki]'));
  });

  await runner.test('sanitizeSourceUrl unwraps markdown [url](url) links', () => {
    assert.strictEqual(
      sanitizeSourceUrl('[https://aniagotuje.pl/przepis/jak-zrobic-ciasto-na-nalesniki](https://aniagotuje.pl/przepis/jak-zrobic-ciasto-na-nalesniki)'),
      'https://aniagotuje.pl/przepis/jak-zrobic-ciasto-na-nalesniki'
    );
    assert.strictEqual(
      sanitizeSourceUrl('https://aniagotuje.pl/przepis/test'),
      'https://aniagotuje.pl/przepis/test'
    );
  });
}
