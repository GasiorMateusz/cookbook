import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  formatScaledIngredient,
  parseBoldSegments,
  scaleServings,
  scaleStepText,
} from '../src/lib/recipeScaling.ts';
import type { IngredientItem } from '../src/types/index.ts';

function makeIng(partial: Partial<IngredientItem> & { name: string; raw: string }): IngredientItem {
  return {
    normalized: partial.name,
    tokens: [partial.name],
    ...partial,
  };
}

export async function runRecipeScalingTests(runner: TestRunner) {
  runner.setTier('Recipe Scaling');

  await runner.test('scales quantified and unquantified ingredients', () => {
    const flour = makeIng({
      name: 'mąka pszenna',
      quantity: 100,
      unit: 'g',
      note: 'do zaczynu',
      raw: '100 g mąka pszenna (do zaczynu)',
    });
    const spoon = makeIng({
      name: 'oliwa',
      quantity: 1,
      unit: 'łyżka',
      raw: '1 łyżka oliwa',
    });
    const oil = makeIng({
      name: 'oliwa z oliwek',
      raw: 'oliwa z oliwek',
    });

    assert.strictEqual(formatScaledIngredient(flour, 1), '100 g mąka pszenna (do zaczynu)');
    assert.strictEqual(formatScaledIngredient(flour, 2), '200 g mąka pszenna (do zaczynu)');
    assert.strictEqual(formatScaledIngredient(flour, 0.5), '50 g mąka pszenna (do zaczynu)');
    assert.strictEqual(formatScaledIngredient(spoon, 2), '2 łyżki oliwa');
    assert.strictEqual(formatScaledIngredient(oil, 3), 'oliwa z oliwek');
  });

  await runner.test('scales {number} and {number unit} tokens in steps without touching other numbers', () => {
    const step =
      'Wymieszaj {100} g wody, {2} g drożdży i {1/2} łyżeczki soli; odstaw na 15 minut w 22°C.';

    assert.strictEqual(
      scaleStepText(step, 1),
      'Wymieszaj 100 g wody, 2 g drożdży i 1/2 łyżeczki soli; odstaw na 15 minut w 22°C.'
    );
    assert.strictEqual(
      scaleStepText(step, 2),
      'Wymieszaj 200 g wody, 4 g drożdży i 1 łyżeczki soli; odstaw na 15 minut w 22°C.'
    );
    assert.strictEqual(
      scaleStepText('Dodaj {1,5 łyżki} oliwy.', 2),
      'Dodaj 3 łyżki oliwy.'
    );
    assert.strictEqual(
      scaleStepText('Dodaj {100} g wody.', 0.5),
      'Dodaj 50 g wody.'
    );
  });

  await runner.test('scales servings strings with leading numbers, braces, or fallback suffix', () => {
    assert.strictEqual(scaleServings('2 pizze', 1), '2 pizze');
    assert.strictEqual(scaleServings('2 pizze', 2), '4 pizze');
    assert.strictEqual(scaleServings('2 pizze', 0.5), '1 pizze');
    assert.strictEqual(scaleServings('na {2} blachy', 3), 'na 6 blachy');
    assert.strictEqual(scaleServings('duża porcja', 2), 'duża porcja (×2)');
    assert.strictEqual(scaleServings(undefined, 2), undefined);
  });

  await runner.test('parses **bold** segments in scaled step text', () => {
    const step = 'Wymieszaj **{100} g wody** z **{2} g drożdży** i odstaw na 15 min.';
    const scaled = scaleStepText(step, 2);
    assert.deepStrictEqual(parseBoldSegments(scaled), [
      { text: 'Wymieszaj ', bold: false },
      { text: '200 g wody', bold: true },
      { text: ' z ', bold: false },
      { text: '4 g drożdży', bold: true },
      { text: ' i odstaw na 15 min.', bold: false },
    ]);
    assert.deepStrictEqual(parseBoldSegments('Zwykły tekst bez **niedomknięcia'), [
      { text: 'Zwykły tekst bez **niedomknięcia', bold: false },
    ]);
  });
}
