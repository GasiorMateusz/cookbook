import { TestRunner, assert } from './helpers/test_framework.ts';
import { parseHashRoute, areRoutesEqual } from '../src/hooks/useHashRoute.ts';
import {
  validateTheme,
  validateStringArray,
  validateNumberArray,
  validateFontOffset,
  validateShoppingPlan,
  validateCustomShoppingItems,
  validateShoppingOverrides,
  validateCookedDatesMap,
  validateStepDoneTimes,
  validateOptionalTimestamp,
  validateTimerSettings,
  validateFructoseEntries,
  validatePersonalToleranceMap,
  getStepDoneTimesKey,
  getStepsStartedKey,
  readStorage,
  writeStorage,
  clearMemoryStore,
} from '../src/hooks/useLocalStorage.ts';

export async function runRoutingStorageTests(runner: TestRunner) {
  runner.setTier('Hash Routing & Storage Validators');

  await runner.test('parses catalog, recipe, cuisine, and not-found hash routes', () => {
    assert.deepStrictEqual(parseHashRoute(''), { type: 'catalog' });
    assert.deepStrictEqual(parseHashRoute('#/'), { type: 'catalog' });
    assert.deepStrictEqual(parseHashRoute('#/recipe/szakszuka'), { type: 'recipe', slug: 'szakszuka' });
    assert.deepStrictEqual(parseHashRoute('#/cuisine/wloska?ref=1'), { type: 'cuisine', slug: 'wloska' });
    assert.deepStrictEqual(parseHashRoute('#/shopping'), { type: 'shopping' });
    assert.deepStrictEqual(parseHashRoute('#/history'), { type: 'history' });
    assert.deepStrictEqual(parseHashRoute('#/measurements'), { type: 'measurements' });
    assert.deepStrictEqual(parseHashRoute('#/fructose'), { type: 'fructose' });
    assert.deepStrictEqual(parseHashRoute('#/settings'), { type: 'settings' });
    assert.strictEqual(areRoutesEqual({ type: 'fructose' }, { type: 'fructose' }), true);
    assert.strictEqual(areRoutesEqual({ type: 'settings' }, { type: 'settings' }), true);
    assert.strictEqual(areRoutesEqual({ type: 'settings' }, { type: 'catalog' }), false);
    assert.deepStrictEqual(parseHashRoute('#/unknown/path'), { type: 'not-found', path: '/unknown/path' });
  });

  await runner.test('validates storage values and falls back safely', () => {
    assert.strictEqual(validateTheme('dark'), 'dark');
    assert.strictEqual(validateTheme('light'), 'light');
    assert.strictEqual(validateTheme('invalid'), 'light');
    assert.deepStrictEqual(validateStringArray(['a', 'a', 123, 'b']), ['a', 'b']);
    assert.deepStrictEqual(validateNumberArray([0, 2, -1, 2, 'x']), [0, 2]);
    assert.strictEqual(validateFontOffset(100), 8);
    assert.strictEqual(validateFontOffset(-100), -4);
    assert.deepStrictEqual(
      validateShoppingPlan([
        { slug: 'szakszuka', count: 2 },
        { slug: 'szakszuka', count: 1 },
        { slug: 'bad', count: 0 },
        { slug: '', count: 3 },
      ]),
      [{ slug: 'szakszuka', count: 3 }]
    );
    assert.deepStrictEqual(
      validateCustomShoppingItems([
        { id: 'c1', name: 'ser', quantity: 200, unit: 'g' },
        { id: 'c1', name: 'duplikat' },
        { id: '', name: 'brak id' },
        { id: 'c2', name: 'chleb', quantity: -5, unit: 'szt.' },
      ]),
      [
        { id: 'c1', name: 'ser', quantity: 200, unit: 'g' },
        { id: 'c2', name: 'chleb' },
      ]
    );
    assert.deepStrictEqual(
      validateShoppingOverrides({
        'ser::g': { quantity: 300, unit: 'g', note: 'Mlekovita' },
        '': { note: 'invalid' },
        'bad::g': { quantity: -1 },
      }),
      {
        'ser::g': { quantity: 300, unit: 'g', note: 'Mlekovita' },
      }
    );
    assert.deepStrictEqual(
      validateCookedDatesMap({
        szakszuka: ['2026-12-01', '2026-12-05', '2026-12-01', '2026-02-31', 'bad'],
        '': ['2026-12-05'],
      }),
      { szakszuka: ['2026-12-05', '2026-12-01'] }
    );
    assert.deepStrictEqual(
      validateStepDoneTimes({
        '1': 1700000000000,
        '2': -5,
        abc: 1700000000000,
        '3': 'bad',
      }),
      { '1': 1700000000000 }
    );
    assert.strictEqual(validateOptionalTimestamp(1700000000000), 1700000000000);
    assert.strictEqual(validateOptionalTimestamp(0), null);
    assert.strictEqual(validateOptionalTimestamp(-10), null);
    assert.strictEqual(validateOptionalTimestamp('123'), null);
    assert.deepStrictEqual(validateTimerSettings(null), {
      autoStart: false,
      autoHidePopup: true,
      autoHideDelaySec: 3,
      closeOnBlur: true,
      repeatBeep: true,
      repeatIntervalSec: 3,
      repeatDurationSec: 10,
    });
    assert.deepStrictEqual(
      validateTimerSettings({
        autoStart: true,
        autoHidePopup: false,
        autoHideDelaySec: 120,
        closeOnBlur: false,
        repeatBeep: false,
        repeatIntervalSec: 0,
        repeatDurationSec: 999,
      }),
      {
        autoStart: true,
        autoHidePopup: false,
        autoHideDelaySec: 60,
        closeOnBlur: false,
        repeatBeep: false,
        repeatIntervalSec: 1,
        repeatDurationSec: 300,
      }
    );
    assert.deepStrictEqual(
      validateTimerSettings({
        autoStart: 'yes',
        autoHideDelaySec: 2.6,
        repeatIntervalSec: Number.NaN,
        repeatDurationSec: Infinity,
      }),
      {
        autoStart: false,
        autoHidePopup: true,
        autoHideDelaySec: 3,
        closeOnBlur: true,
        repeatBeep: true,
        repeatIntervalSec: 3,
        repeatDurationSec: 10,
      }
    );
    assert.deepStrictEqual(validateTimerSettings(['bad']), validateTimerSettings(null));
    assert.strictEqual(getStepDoneTimesKey('pizza'), 'cookbook_step_times_pizza');
    assert.strictEqual(getStepsStartedKey('pizza'), 'cookbook_steps_started_pizza');
    assert.deepStrictEqual(validateFructoseEntries('not-an-array'), []);
    assert.deepStrictEqual(
      validateFructoseEntries([
        {
          id: ' f1 ',
          name: ' Marakuja ',
          rating: 'caution',
          category: 'Owoce',
          fructoseGlucoseRatio: ' 1.15:1 ',
          reason: ' mała porcja ',
          note: ' świeża ',
          isCustom: true,
          isEdited: false,
        },
        { id: 'f1', name: 'Duplikat', rating: 'safe', category: 'Owoce' },
        { id: 'f2', name: 'Zły rating', rating: 'unknown', category: 'Owoce' },
        { id: 'f3', name: 'Zła kategoria', rating: 'safe', category: 'Nieznana' },
        { id: '', name: 'Brak id', rating: 'safe', category: 'Owoce' },
      ]),
      [
        {
          id: 'f1',
          name: 'Marakuja',
          rating: 'caution',
          category: 'Owoce',
          fructoseGlucoseRatio: '1.15:1',
          reason: 'mała porcja',
          note: 'świeża',
          isCustom: true,
          isEdited: false,
        },
      ]
    );
    assert.deepStrictEqual(validatePersonalToleranceMap(['bad']), {});
    assert.deepStrictEqual(
      validatePersonalToleranceMap({
        'fruit-jablko': 'sad',
        'fruit-banan-niedojrzaly': 'happy',
        'fruit-pomidor': 'neutral',
        'bad-value': 'unknown',
        '': 'happy',
      }),
      {
        'fruit-jablko': 'sad',
        'fruit-banan-niedojrzaly': 'happy',
        'fruit-pomidor': 'neutral',
      }
    );
  });

  await runner.test('readStorage and writeStorage work in Node memory fallback', () => {
    clearMemoryStore();
    writeStorage('test_key', ['pomidor', 'czosnek']);
    const result = readStorage<string[]>('test_key', [], validateStringArray);
    assert.deepStrictEqual(result, ['pomidor', 'czosnek']);
  });
}
