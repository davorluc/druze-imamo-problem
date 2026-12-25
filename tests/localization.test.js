import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseLocale, makeTranslator } from '../src/translate.js';
import main from '../src/locales/main.js';
import controller from '../src/locales/controller.js';
import reports from '../src/locales/reports.js';
import content from '../src/locales/content.js';

const catalogs = [main, controller, reports, content];

test('saved language takes precedence, then the first supported browser language', () => {
  assert.equal(chooseLocale('bs', ['es-MX']), 'bs');
  assert.equal(chooseLocale('hr', ['hr-HR', 'BS-BA', 'de-DE']), 'bs');
  assert.equal(chooseLocale(null, ['fr', 'de-AT']), 'de');
  assert.equal(chooseLocale(null, ['fr']), 'en');
  assert.equal(chooseLocale('constructor', []), 'en');
});

test('interpolation preserves player data and formats only marked values', () => {
  const t = makeTranslator('de', { de: {
    'Relay: {name} / {gear:label} [{freq:number} MHz]': '{name}: {gear:label} bei {freq:number} MHz',
    'Radio': 'Funkgerät',
  } });
  assert.equal(t('Relay: Radio / Radio [99.7 MHz]'), 'Radio: Funkgerät bei 99,7 MHz');
  assert.equal(t('Relay: {name} / {gear:label} [{freq:number} MHz]', { name: 'Radio', gear: 'Radio', freq: 99.7 }), 'Radio: Funkgerät bei 99,7 MHz');
  assert.equal(t('prefix Relay: Radio / Radio [99.7 MHz]'), 'prefix Relay: Radio / Radio [99.7 MHz]');
  assert.equal(makeTranslator('en', main)('Room: {code}', { code: 'ABCD' }), 'Room: ABCD');
});

test('every catalog provides the same keys and preserves template fields in each language', () => {
  const slots = value => [...new Set(value.match(/\{\w+(?::\w+)?\}/g))].sort();
  for (const catalog of catalogs) {
    const keys = Object.keys(catalog.de).sort();
    assert.ok(keys.length > 0);
    for (const locale of ['de', 'es', 'bs']) {
      assert.deepEqual(Object.keys(catalog[locale]).sort(), keys);
      for (const key of keys) {
        assert.ok(catalog[locale][key].trim(), `${locale}: ${key}`);
        assert.deepEqual(slots(catalog[locale][key]), slots(key), `${locale}: ${key}`);
      }
    }
  }
});
