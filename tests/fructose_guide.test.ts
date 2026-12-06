import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  DEFAULT_FRUCTOSE_ENTRIES,
  buildFructoseJson,
  createCustomFructoseEntry,
  filterFructoseEntries,
  mergeFructoseEntries,
  parseFructoseImportJson,
  upsertFructoseEntry,
} from '../src/lib/fructoseData.ts';

export async function runFructoseGuideTests(runner: TestRunner) {
  runner.setTier('Fructose Intolerance Guide');

  await runner.test('createCustomFructoseEntry trims fields and rejects blank names', () => {
    assert.strictEqual(
      createCustomFructoseEntry({ name: '   ', rating: 'safe', category: 'Owoce' }),
      null
    );

    const created = createCustomFructoseEntry({
      name: '  Marakuja  ',
      rating: 'caution',
      category: 'Owoce',
      fructoseGlucoseRatio: '  1.15:1  ',
      reason: '  mała porcja ok  ',
    });

    assert.ok(created !== null);
    assert.strictEqual(created?.name, 'Marakuja');
    assert.strictEqual(created?.rating, 'caution');
    assert.strictEqual(created?.category, 'Owoce');
    assert.strictEqual(created?.fructoseGlucoseRatio, '1.15:1');
    assert.strictEqual(created?.reason, 'mała porcja ok');
    assert.strictEqual(created?.isCustom, true);
  });

  await runner.test('mergeFructoseEntries puts custom entries before defaults', () => {
    const custom = createCustomFructoseEntry({
      name: 'Syrop klonowy własny',
      rating: 'caution',
      category: 'Słodziki i cukry',
    });
    assert.ok(custom !== null);
    const merged = mergeFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, [custom!]);
    assert.strictEqual(merged[0].id, custom!.id);
    assert.strictEqual(merged.length, DEFAULT_FRUCTOSE_ENTRIES.length + 1);
  });

  await runner.test('filterFructoseEntries matches Polish diacritics, rating, and category', () => {
    const jablka = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, { query: 'jablko' });
    assert.ok(jablka.some((e) => e.id === 'fruit-jablko' && e.rating === 'avoid'));

    const safeFruits = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, {
      rating: 'safe',
      category: 'Owoce',
    });
    assert.ok(safeFruits.length > 0);
    assert.ok(safeFruits.every((e) => e.rating === 'safe' && e.category === 'Owoce'));
  });

  await runner.test('mergeFructoseEntries overrides bundled entries by id and marks isEdited', () => {
    const override = createCustomFructoseEntry({
      id: 'fruit-jablko',
      name: 'Jabłko (pieczone)',
      rating: 'caution',
      category: 'Owoce',
      reason: 'własna tolerancja',
    });
    assert.ok(override !== null);
    const merged = mergeFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, [override!]);
    assert.strictEqual(merged.length, DEFAULT_FRUCTOSE_ENTRIES.length);
    const updated = merged.find((e) => e.id === 'fruit-jablko');
    assert.strictEqual(updated?.name, 'Jabłko (pieczone)');
    assert.strictEqual(updated?.isEdited, true);
    assert.strictEqual(updated?.isCustom, false);
  });

  await runner.test('upsertFructoseEntry updates existing id or prepends new entry', () => {
    const first = createCustomFructoseEntry({
      id: 'c1',
      name: 'Marakuja',
      rating: 'caution',
      category: 'Owoce',
    })!;
    const updated = { ...first, rating: 'safe' as const };
    const list1 = upsertFructoseEntry([], first);
    assert.strictEqual(list1.length, 1);
    const list2 = upsertFructoseEntry(list1, updated);
    assert.strictEqual(list2.length, 1);
    assert.strictEqual(list2[0].rating, 'safe');
  });

  await runner.test('parseFructoseImportJson and buildFructoseJson round-trip cleanly', () => {
    const fenced = '```json\n[{"id":"x1","name":"Granat","rating":"caution","category":"Owoce","fructoseGlucoseRatio":"1.05:1","reason":"mała porcja"}]\n```';
    const imported = parseFructoseImportJson(fenced);
    assert.strictEqual(imported.length, 1);
    assert.strictEqual(imported[0].id, 'x1');
    assert.strictEqual(imported[0].name, 'Granat');
    assert.strictEqual(imported[0].fructoseGlucoseRatio, '1.05:1');

    const json = buildFructoseJson([{ ...imported[0], isCustom: true, isEdited: false }]);
    const reparsed = JSON.parse(json);
    assert.strictEqual(reparsed[0].isCustom, undefined);
    assert.strictEqual(reparsed[0].isEdited, undefined);
    assert.strictEqual(reparsed[0].name, 'Granat');
    assert.strictEqual(reparsed[0].fructoseGlucoseRatio, '1.05:1');
  });

  await runner.test('parseFructoseImportJson handles single objects, invalid JSON, duplicates, and fallbacks', () => {
    assert.deepStrictEqual(parseFructoseImportJson('{bad json'), []);

    const single = parseFructoseImportJson(
      JSON.stringify({
        name: '  Liczi  ',
        rating: 'avoid',
        category: 'Owoce',
        reason: 'nadmiar fruktozy',
      })
    );
    assert.strictEqual(single.length, 1);
    assert.strictEqual(single[0].name, 'Liczi');
    assert.ok(single[0].id.startsWith('import-'));

    const batch = parseFructoseImportJson(
      JSON.stringify([
        { id: 'dup', name: 'Pierwszy', rating: 'unknown', category: 'Nieznana' },
        { id: 'dup', name: 'Duplikat', rating: 'safe', category: 'Owoce' },
        { id: 'blank', name: '   ', rating: 'safe', category: 'Owoce' },
      ])
    );
    assert.strictEqual(batch.length, 1);
    assert.strictEqual(batch[0].id, 'dup');
    assert.strictEqual(batch[0].rating, 'caution');
    assert.strictEqual(batch[0].category, 'Napoje i inne');
  });

  await runner.test('filterFructoseEntries matches reason, note, ratio, category, and empty results', () => {
    const byReason = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, { query: 'glut5' });
    assert.ok(byReason.length === 0);

    const bySorbitol = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, { query: 'sorbitol' });
    assert.ok(bySorbitol.some((e) => e.id === 'fruit-jablko'));

    const byNote = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, { query: 'laktozy' });
    assert.ok(byNote.some((e) => e.id === 'dairy-jogurt-naturalny'));

    const byRatio = filterFructoseEntries(DEFAULT_FRUCTOSE_ENTRIES, { query: '2.43:1' });
    assert.ok(byRatio.some((e) => e.id === 'fruit-jablko'));
  });

  await runner.test('bundled fructose/ingredients.json is valid and matches DEFAULT_FRUCTOSE_ENTRIES', () => {
    const raw = readFileSync(resolve(process.cwd(), 'fructose/ingredients.json'), 'utf8');
    const parsedJson = JSON.parse(raw) as unknown[];
    const imported = parseFructoseImportJson(raw);

    assert.strictEqual(imported.length, parsedJson.length);
    assert.strictEqual(imported.length, DEFAULT_FRUCTOSE_ENTRIES.length);
    assert.strictEqual(new Set(imported.map((e) => e.id)).size, imported.length);
  });
}
