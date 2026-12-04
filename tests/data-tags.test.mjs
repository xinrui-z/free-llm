import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MODEL_FAMILIES } from '../site/src/data/model-families.ts';
import { TAG_NON_COMMERCIAL, TAG_TRAINS_ON_FREE_DATA, TAG_CHINA_AVAILABLE } from '../site/src/lib/terms.ts';

const dir = new URL('../site/src/data/providers/', import.meta.url);
const providers = readdirSync(dir).filter(f => f.endsWith('.json') && !f.startsWith('_'))
  .map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));

// Same rule as the provider page header (site/src/pages/providers/[id].astro): a tag naming a model family
// is shown only when a listed free model belongs to that family. Keep the data free of tags the page would hide.
test('model-family tags name a family that a listed free model belongs to', () => {
  for (const p of providers) for (const tag of p.tags ?? []) {
    const fams = MODEL_FAMILIES.filter(f => f.id === tag || f.id.replace(/[0-9-].*$/, '') === tag);
    if (!fams.length) continue;
    assert.ok(p.models.some(m => fams.some(f => f.match(m.id))), `${p.id}: stale "${tag}" tag; no listed free model is in that family`);
  }
});

// Usage-term tags are claims about the provider's terms, so each tagged provider must link official sources.
test('usage-term tags are only set on providers with official sources', () => {
  for (const p of providers) for (const tag of [TAG_NON_COMMERCIAL, TAG_TRAINS_ON_FREE_DATA, TAG_CHINA_AVAILABLE]) {
    if (!(p.tags ?? []).includes(tag)) continue;
    assert.ok(Array.isArray(p.sources) && p.sources.length > 0, `${p.id}: "${tag}" needs at least one official source`);
  }
});

// A floating @latest URL lets a provider logo change or disappear without a catalog change.
test('provider logos pin an exact package version', () => {
  for (const p of providers) if (p.logo) assert.doesNotMatch(p.logo, /@latest\b/, `${p.id}: logo URL must pin a version`);
});
