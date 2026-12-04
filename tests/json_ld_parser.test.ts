import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  parseJsonLdRecipe,
  parsePastedRecipeText,
  formatIsoDuration,
} from '../src/lib/jsonLdParser.ts';

export async function runJsonLdParserTests(runner: TestRunner) {
  runner.setTier('JSON-LD & Pasted Text Parsers');

  await runner.test('parses Schema.org Recipe embedded in HTML', () => {
    const html = `
      <html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Recipe",
        "name": "Placki ziemniaczane",
        "recipeCuisine": "Polska",
        "prepTime": "PT15M",
        "cookTime": "PT20M",
        "recipeYield": "4 porcje",
        "recipeIngredient": ["1 kg ziemniaków", "1 cebula", "2 jajka"],
        "recipeInstructions": [
          { "@type": "HowToStep", "text": "Zetrzyj ziemniaki i cebulę." },
          { "@type": "HowToStep", "text": "Smaż na złoty kolor." }
        ]
      }
      </script>
      </head></html>`;

    const recipe = parseJsonLdRecipe(html, 'https://example.com/placki');
    assert.ok(recipe !== null);
    assert.strictEqual(recipe.title, 'Placki ziemniaczane');
    assert.strictEqual(recipe.cuisine, 'Polska');
    assert.strictEqual(recipe.prepTime, '15 min');
    assert.strictEqual(recipe.cookTime, '20 min');
    assert.strictEqual(recipe.ingredients.length, 3);
    assert.strictEqual(recipe.ingredients[0].quantity, 1);
    assert.strictEqual(recipe.ingredients[0].unit, 'kg');
    assert.strictEqual(recipe.steps.length, 2);
  });

  await runner.test('formats ISO 8601 durations to Polish', () => {
    assert.strictEqual(formatIsoDuration('PT45M'), '45 min');
    assert.strictEqual(formatIsoDuration('PT1H30M'), '1 godz. 30 min');
  });

  await runner.test('parses plain pasted recipe text with Składniki/Przygotowanie', () => {
    const text = `Składniki:
- 2 pomidory
- 1 ząbek czosnku

Przygotowanie:
1. Pokrój pomidory.
2. Dodaj czosnek.`;

    const parsed = parsePastedRecipeText(text, 'Sałatka pomidorowa', 'Włoska');
    assert.strictEqual(parsed.title, 'Sałatka pomidorowa');
    assert.strictEqual(parsed.cuisine, 'Włoska');
    assert.strictEqual(parsed.ingredients.length, 2);
    assert.strictEqual(parsed.steps.length, 2);
  });

  await runner.test('parses AI-generated JSON wrapped in markdown fences with source URL', () => {
    const fenced = '```json\n' + JSON.stringify({
      title: 'Krem z pomidorów',
      cuisine: 'Polska',
      source: 'https://example.com/krem-z-pomidorow',
      tags: ['zupa'],
      ingredients: [{ name: 'pomidor', quantity: 500, unit: 'g' }],
      steps: ['Zblenduj pomidory.'],
    }) + '\n```';

    const parsed = parsePastedRecipeText(fenced);
    assert.strictEqual(parsed.title, 'Krem z pomidorów');
    assert.strictEqual(parsed.source, 'https://example.com/krem-z-pomidorow');
    assert.strictEqual(parsed.ingredients.length, 1);
    assert.strictEqual(parsed.steps.length, 1);
  });
}
