// Atom feed of the changelog (/changelog.xml), built from the same entries and view model as /changelog
// and /changelog.json (pages/changelog/_changelog-view.ts), so the feed, the page and the JSON never
// disagree on grouping, labels or provider links. Pure: no Node or Astro imports, so tests can run it.
import { buildView, type ChangeEntry, type Item, type ProviderIndex } from '../pages/changelog/_changelog-view.ts';
import { siteURL } from './site-url.ts';

export const CHANGELOG_FEED_PATH = '/changelog.xml';
export const FEED_CONTENT_TYPE = 'application/atom+xml; charset=utf-8';
/** Newest items kept in the feed; the full history stays on /changelog and in /changelog.json. */
export const FEED_MAX_ITEMS = 50;

// XML 1.0 forbids most C0 control characters even when escaped; drop them, then escape markup.
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export function xmlEscape(value: unknown): string {
  return String(value ?? '').replace(INVALID_XML, '').replace(/[&<>"']/g, c => ESCAPES[c]);
}

const plainTitle = (item: Item) => item.title.map(part => part.text).join('') + (item.suffix ? ` ${item.suffix}` : '');

function itemText(item: Item): string {
  if (item.models) return [...item.models.shown, ...item.models.rest].join(', ');
  return item.detail ?? '';
}

export interface FeedOptions {
  /** Site origin (Astro.site); relative links are resolved against it. */
  site: URL | string | undefined;
  /** Catalog providers, for provider page links and archive suffixes (same index as /changelog). */
  providers: ProviderIndex;
  max?: number;
}

/** Atom 1.0 document for the changelog entries, newest first. Every URL is absolute; every value is escaped. */
export function buildAtomFeed(entries: ChangeEntry[], { site, providers, max = FEED_MAX_ITEMS }: FeedOptions): string {
  const view = buildView(entries, providers);
  const page = siteURL(site, '/changelog/');
  const self = siteURL(site, CHANGELOG_FEED_PATH);
  const updated = view.last ? `${view.last}T00:00:00Z` : '1970-01-01T00:00:00Z';
  const items = view.days.flatMap(day => day.items.map(item => ({ day: day.date, item }))).slice(0, Math.max(0, max));

  const entryXml = items.map(({ day, item }) => {
    // A provider-linked title points at that provider's page; other items point at the changelog itself.
    const link = item.title.find(part => part.href)?.href;
    const href = link ? siteURL(site, link) : `${page}#${encodeURIComponent(`cl-d-${day}`)}`;
    const text = itemText(item);
    return [
      '  <entry>',
      `    <id>${xmlEscape(`${page}#${encodeURIComponent(item.key)}`)}</id>`,
      `    <title type="text">${xmlEscape(`${item.tag}: ${plainTitle(item)}`)}</title>`,
      `    <link rel="alternate" type="text/html" href="${xmlEscape(href)}"/>`,
      `    <updated>${xmlEscape(day)}T00:00:00Z</updated>`,
      `    <category term="${xmlEscape(item.kind)}" label="${xmlEscape(item.tag)}"/>`,
      ...(text ? [`    <content type="text">${xmlEscape(text)}</content>`] : []),
      '  </entry>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${xmlEscape(page)}</id>`,
    '  <title>Free LLM APIs changelog</title>',
    // The feed is prerendered from the bundled changelog (pages/changelog.xml.ts), so say that it trails the live page.
    '  <subtitle>Changes to the provider and model catalog of the free LLM API directory. Updated on each site deploy; outages, recoveries and new free models recorded by live checks appear on the changelog page first.</subtitle>',
    `  <link rel="self" type="application/atom+xml" href="${xmlEscape(self)}"/>`,
    `  <link rel="alternate" type="text/html" href="${xmlEscape(page)}"/>`,
    `  <updated>${updated}</updated>`,
    '  <author><name>Free LLM APIs</name></author>',
    ...entryXml,
    '</feed>',
    '',
  ].join('\n');
}
