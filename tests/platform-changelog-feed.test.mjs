import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAtomFeed, xmlEscape, CHANGELOG_FEED_PATH, FEED_MAX_ITEMS } from '../site/src/lib/changelog-feed.ts';
import { leadSentences, limitsOf } from '../site/src/lib/format.ts';

const SITE = 'https://feed.example';
const providers = {
  groq: { name: 'Groq', archived: false, archivedOn: null },
  old: { name: 'Old & Co', archived: true, archivedOn: '2026-11-10' },
};

test('xmlEscape escapes markup and drops characters XML 1.0 forbids', () => {
  assert.equal(xmlEscape(`<a href="x">Tom & 'Jerry'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &apos;Jerry&apos;&lt;/a&gt;');
  assert.equal(xmlEscape('a\u0000b\u0008c\td\ne'), 'abc\td\ne');
  assert.equal(xmlEscape(null), '');
});

test('Atom feed: absolute URLs, newest first, escaped values, provider links', () => {
  const xml = buildAtomFeed([
    { id: 'e1', date: '2026-11-01', provider_id: 'groq', type: 'model_added', title: 'Groq added 4 free models', description: 'Groq added 4 free models: A (1M), B, C, D <beta>.' },
    { id: 'e2', date: '2026-11-12', provider_id: 'old', provider_name: 'Old & Co', type: 'provider_removed', title: 'Old & Co archived', description: 'Free tier <ended> & "gone".' },
    { id: 'e3', date: '2026-11-05', provider_id: 'old', provider_name: 'Old & Co', type: 'rate_limit_change', title: 'Old & Co limits changed' },
  ], { site: SITE, providers });

  assert.match(xml, /^<\?xml version="1.0" encoding="utf-8"\?>\n<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/);
  assert.ok(xml.includes(`<link rel="self" type="application/atom+xml" href="${SITE}${CHANGELOG_FEED_PATH}"/>`));
  assert.ok(xml.includes(`<link rel="alternate" type="text/html" href="${SITE}/changelog/"/>`));
  assert.ok(xml.includes('<updated>2026-11-12T00:00:00Z</updated>'), 'feed updated = newest entry date');

  const titles = [...xml.matchAll(/<entry>[\s\S]*?<title type="text">(.*?)<\/title>/g)].map(m => m[1]);
  assert.deepEqual(titles, [
    'Archived: Old &amp; Co archived',
    'Limits changed: Old &amp; Co limits changed · Provider archived 2026-11-10',
    'Models added: Groq added 4 free models',
  ]);
  assert.ok(xml.includes(`href="${SITE}/providers/groq/"`), 'provider titles link to the absolute provider page');
  assert.ok(xml.includes('<content type="text">Free tier &lt;ended&gt; &amp; &quot;gone&quot;.</content>'));
  assert.ok(xml.includes('<content type="text">A (1M), B, C, D &lt;beta&gt;</content>'), 'model lists are complete, not just the first three');
  assert.ok(xml.includes(`<id>${SITE}/changelog/#e1</id>`));
  assert.ok(xml.includes('<category term="provider_removed" label="Archived"/>'));

  // Every href is absolute; no raw markup leaked out of a value.
  for (const [, href] of xml.matchAll(/href="([^"]*)"/g)) assert.match(href, /^https:\/\//);
  const text = xml.replace(/<[^>]+>/g, '');
  assert.ok(!/[<>]/.test(text) && !/&(?!amp;|lt;|gt;|quot;|apos;)/.test(text), 'all text content is escaped');
});

test('Atom feed: unknown providers link to the changelog date; item count is capped', () => {
  const entries = Array.from({ length: FEED_MAX_ITEMS + 5 }, (_, i) => ({
    id: `x${i}`, date: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, provider_id: 'gone', type: 'model_removed', title: `Gone ${i}`,
  }));
  const xml = buildAtomFeed(entries, { site: SITE, providers: {} });
  assert.equal(xml.match(/<entry>/g).length, FEED_MAX_ITEMS);
  assert.ok(xml.includes(`href="${SITE}/changelog/#cl-d-2026-10-28"`));
  assert.ok(!xml.includes('/providers/gone/'));

  const empty = buildAtomFeed([], { site: SITE, providers: {} });
  assert.ok(!empty.includes('<entry>') && empty.includes('<updated>1970-01-01T00:00:00Z</updated>'));
});

test('Atom feed builds from the bundled changelog', () => {
  const changelog = JSON.parse(readFileSync(new URL('../site/src/data/changelog.json', import.meta.url), 'utf8'));
  const xml = buildAtomFeed(changelog, { site: SITE, providers: {} });
  assert.ok(xml.match(/<entry>/g).length > 0);
  assert.equal(xml.match(/<entry>/g).length, xml.match(/<\/entry>/g).length);
});

test('leadSentences keeps whole sentences, up to three, without splitting abbreviations', () => {
  assert.equal(leadSentences(''), '');
  assert.equal(leadSentences(null), '');
  assert.equal(leadSentences('No terminal stop'), 'No terminal stop');
  assert.equal(leadSentences('A one. B two. C three. D four.'), 'A one. B two. C three.');
  assert.equal(leadSentences('A one. B two.', 1), 'A one.');
  assert.equal(leadSentences('Terms (v. 2025-09-19, section 1.4) apply. Use e.g. a key. Next!'), 'Terms (v. 2025-09-19, section 1.4) apply. Use e.g. a key. Next!');
  // A sentence that would pass the length cap is left out whole, never cut.
  assert.equal(leadSentences(`Short one. ${'Long '.repeat(80).trim()}.`), 'Short one.');
  // The first sentence is always kept, however long.
  const long = `${'Word '.repeat(100).trim()}.`;
  assert.equal(leadSentences(long), long);
});

test('limitsOf().tip keeps the usage terms that the first sentence drops (google-ai-studio)', () => {
  const google = JSON.parse(readFileSync(new URL('../site/src/data/providers/google-ai-studio.json', import.meta.url), 'utf8'));
  const L = limitsOf(google);
  assert.equal(L.note, 'Check the project limits in AI Studio.');
  assert.match(L.tip, /Free-tier content can be used to improve Google products\.$/);
});
