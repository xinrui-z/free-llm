import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { exploreRows } from '../site/src/lib/explore.ts';
import { compareRows, DEFAULT_SORT, SORT_CAPTIONS } from '../site/src/components/provider-table.ts';
import { isChinaAvailable, isNonCommercial } from '../site/src/lib/terms.ts';

const dir = new URL('../site/src/data/providers/', import.meta.url);
const bundled = readdirSync(dir).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(readFileSync(new URL(f, dir))));
const active = bundled.filter(p => p.status === 'active');
const href = p => `/providers/${p.id}/`;
const model = id => ({ id, status: 'active' });
const provider = (id, n, tags = []) => ({ id, name: id.toUpperCase(), status: 'active', tags, models: Array.from({ length: n }, (_, i) => model(`${id}-${i}`)) });

test('explore rows put reader tasks first and catalog-wide dimensions after them', () => {
  const keys = exploreRows(bundled).map(r => r.key);
  assert.deepEqual(keys.slice(0, 4), ['coding', 'long-context', 'vision', 'reasoning']);
  assert.ok(keys.indexOf('china') < keys.indexOf('most-models'), 'usage rows come before "Most free models"');
  assert.ok(keys.indexOf('no-commercial-restriction') < keys.indexOf('most-models'));
  assert.ok(keys.indexOf('most-models') > keys.indexOf('reasoning'));
  assert.equal(keys.at(-1), 'availability');
  assert.equal(new Set(keys).size, keys.length, 'keys are unique');
});

test('"Usable from mainland China" counts only providers tagged china-available and deep-links the filter', () => {
  const row = exploreRows(bundled).find(r => r.key === 'china');
  const tagged = active.filter(isChinaAvailable);
  assert.equal(row.count, tagged.length);
  assert.equal(row.unit, `of ${active.length} providers`);
  assert.match(row.href, /^\/\?cn=1(#|$)/);
  assert.match(row.rule, /china-available|mainland China/i);
  for (const l of row.leaders) assert.ok(tagged.some(p => href(p) === l.href), `${l.label} is tagged china-available`);
});

test('"No commercial-use restriction listed" excludes non-commercial providers and never claims permission', () => {
  const row = exploreRows(bundled).find(r => r.key === 'no-commercial-restriction');
  const open = active.filter(p => !isNonCommercial(p));
  assert.equal(row.count, open.length);
  assert.match(row.href, /^\/\?com=1(#|$)/);
  for (const l of row.leaders) assert.ok(open.some(p => href(p) === l.href), `${l.label} is not tagged non-commercial`);
  // The catalog only records restrictions; it never says commercial use is allowed.
  assert.doesNotMatch(`${row.label} ${row.rule}`, /\b(permitted|allowed|approved|commercial[- ]friendly|ok for commercial)\b/i);
  assert.match(row.label, /listed/i);
  assert.match(row.rule, /terms/i);
});

test('usage rows list providers by free model count, ties in catalog order, archived never included', () => {
  const providers = [
    provider('a', 2, ['china-available']),
    provider('b', 5, ['non-commercial', 'china-available']),
    provider('c', 2, ['china-available']),
    provider('d', 9),
    { ...provider('e', 50, ['china-available']), status: 'archived' },
  ];
  const rows = Object.fromEntries(exploreRows(providers).map(r => [r.key, r]));
  assert.deepEqual(rows.china.leaders.map(l => l.label), ['B', 'A', 'C']);
  assert.equal(rows.china.count, 3);
  assert.deepEqual(rows['no-commercial-restriction'].leaders.map(l => l.label), ['D', 'A', 'C']);
  assert.equal(rows['no-commercial-restriction'].count, 3);
  assert.equal(rows['no-commercial-restriction'].unit, 'of 4 providers');
});

test('the directory does not default to a sort most providers have no value for', () => {
  assert.notEqual(DEFAULT_SORT, 'tpm');
  assert.notEqual(DEFAULT_SORT, 'latency');
  for (const sort of ['tpm', 'name', 'models', 'latency']) assert.ok(SORT_CAPTIONS[sort], `${sort} has a caption`);
  // Every active provider has a model count, so the default ranks all of them.
  assert.ok(active.every(p => Array.isArray(p.models)));
});

test('compareRows: one fixed direction per key, ties in catalog order', () => {
  const row = (name, order, extra = {}) => ({ name, order, models: 0, tpm: null, rpm: null, latency: null, ...extra });
  const sort = (key, list) => list.slice().sort((a, b) => compareRows(key, a, b)).map(r => r.name);
  const list = [row('Beta', 0, { models: 3 }), row('alpha', 1, { models: 9, tpm: 100 }), row('Gamma', 2, { models: 3, rpm: 5, latency: 40 })];
  assert.deepEqual(sort('models', list), ['alpha', 'Beta', 'Gamma']);
  assert.deepEqual(sort('name', list), ['alpha', 'Beta', 'Gamma']);
  assert.deepEqual(sort('tpm', list), ['alpha', 'Gamma', 'Beta']);
  assert.deepEqual(sort('latency', list), ['Gamma', 'Beta', 'alpha']);
});
