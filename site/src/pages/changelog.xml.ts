import type { APIRoute } from 'astro';
import changelog from '../data/changelog.json';
import { getProviders } from '../lib/providers';
import { archiveDate } from '../lib/format';
import { buildAtomFeed, FEED_CONTENT_TYPE } from '../lib/changelog-feed';
import type { ChangeEntry, ProviderIndex } from './changelog/_changelog-view';

// Atom changelog feed (/changelog.xml): the same bundled changelog as /changelog.json and the server render of
// /changelog. It depends only on build-time data, so it is prerendered in both catalog modes (provider links
// and archive suffixes come from the bundled catalog, as for a static build). In dynamic mode it therefore trails
// /changelog, which also loads the checker's live entries; the feed <subtitle> and the /changelog link say so.
export const prerender = true;

export const GET: APIRoute = ({ locals, site }) => {
  const entries = changelog as ChangeEntry[];
  const providers: ProviderIndex = {};
  for (const p of getProviders(locals)) {
    const archived = p.status === 'archived';
    providers[p.id] = { name: p.name, archived, archivedOn: archived ? archiveDate(p, entries) : null };
  }
  return new Response(buildAtomFeed(entries, { site, providers }), { headers: { 'Content-Type': FEED_CONTENT_TYPE } });
};
