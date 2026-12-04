// Page analytics (Umami). Off unless the build sets PUBLIC_ANALYTICS_PROVIDER:
//   ''        nothing is loaded or recorded (local dev, previews, PR builds);
//   'umami'   Layout.astro loads the Umami tracker (PUBLIC_ANALYTICS_SITE_ID) and events go to it;
//   'debug'   no network: events are appended to window.__analytics (Playwright tests).
//
// Umami's automatic tracking is turned off (data-auto-track="false"): pages call history.replaceState on every
// search, filter, sort, tool or model change, and auto-tracking would count each of those as a page view.
// One page view is sent per page load, with only the UTM and ref parameters kept in its URL.
//
// Events are inferred from the markup that ui.ts already handles, so most components need no changes:
//   copy             [data-copy] / [data-copy-from] buttons; `what` is data-track-what or the button's
//                    "Copy …" label (never the copied text)
//   copy_manual      text copied with Ctrl/⌘+C; only the section is recorded
//   download         [data-download-from] buttons (file name)
//   outbound_click   links to another site; kind = data-track-kind (signup, website, docs…) or "other"
//   search           a search box value settled for 1.5 s (surface = input id, q, zero = its section's
//                    "no match" box is showing)
//   page_not_found   the 404 page (path and referrer host)
//   <data-track>     any element with data-track="name"; its other data-track-* attributes become properties
// Every event also carries page_type and, on a provider page, provider.

type Props = Record<string, string | number | boolean>;
type Umami = {
  track(): void;
  track(payload: (base: Record<string, unknown>) => Record<string, unknown>): void;
  track(name: string, data?: Props): void;
};

const MODE = import.meta.env.PUBLIC_ANALYTICS_PROVIDER ?? '';
const MAX = 80;
const queue: Array<[string, Props] | null> = []; // null = the page view

const clip = (v: unknown) => String(v).trim().slice(0, MAX);

/** Page path plus attribution parameters only; app state (?q=, ?model=, ?tool=…) is dropped. */
export function cleanUrl(href = location.href) {
  const url = new URL(href);
  const keep = new URLSearchParams();
  url.searchParams.forEach((value, key) => { if (/^(utm_[a-z]+|ref)$/.test(key)) keep.set(key, value); });
  const qs = keep.toString();
  return url.pathname + (qs ? `?${qs}` : '');
}

function context(): Props {
  const d = document.body.dataset;
  return { page_type: d.pageType || 'other', ...(d.pageProvider ? { provider: d.pageProvider } : {}) };
}

function umami(): Umami | undefined {
  return (window as unknown as { umami?: Umami }).umami;
}

function deliver(item: [string, Props] | null) {
  if (MODE === 'debug') {
    (window.__analytics ??= []).push(item ? { name: item[0], props: item[1] } : { name: 'pageview', props: { url: cleanUrl() } });
    return;
  }
  const u = umami();
  if (!u) { queue.push(item); return; }
  if (item) u.track(item[0], item[1]);
  else u.track(base => ({ ...base, url: cleanUrl() }));
}

function flush() {
  if (!umami()) return;
  queue.splice(0).forEach(deliver);
}

export function track(name: string, props: Props = {}) {
  if (!active) return;
  const merged: Props = { ...context() };
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== '') merged[k] = typeof v === 'string' ? clip(v) : v;
  deliver([name, merged]);
}

/** data-track-foo-bar="x" → { foo_bar: "x" } */
function trackProps(el: HTMLElement): Props {
  const out: Props = {};
  for (const [key, value] of Object.entries(el.dataset)) {
    if (!key.startsWith('track') || key === 'track' || !value) continue;
    out[key.slice(5).replace(/^[A-Z]/, c => c.toLowerCase()).replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)] = value;
  }
  return out;
}

function copyWhat(el: HTMLElement) {
  return el.dataset.trackWhat || (el.getAttribute('aria-label') || el.textContent || '').replace(/^\s*Copy\s+/i, '');
}

function onClick(event: MouseEvent) {
  if (event.type === 'auxclick' && event.button !== 1) return; // middle click opens links too
  const target = event.target as Element | null;
  if (!target?.closest) return;

  const copy = target.closest<HTMLElement>('[data-copy], [data-copy-from]');
  if (copy) { track('copy', { ...trackProps(copy), what: copyWhat(copy) }); return; }

  const download = target.closest<HTMLElement>('[data-download-from]');
  if (download) { track('download', { ...trackProps(download), file: download.dataset.downloadFilename || '' }); return; }

  const link = target.closest<HTMLAnchorElement>('a[href]');
  if (link) {
    let url: URL;
    try { url = new URL(link.href, location.href); } catch { return; }
    if (/^https?:$/.test(url.protocol) && url.host !== location.host) {
      track('outbound_click', { kind: 'other', ...trackProps(link), host: url.hostname });
      return;
    }
  }

  // A disabled control (e.g. a filter chip with no matches) does nothing when clicked, so record nothing.
  const el = target.closest<HTMLElement>('[data-track]');
  if (el?.dataset.track && el.getAttribute('aria-disabled') !== 'true' && !(el as HTMLButtonElement).disabled) track(el.dataset.track, trackProps(el));
}

function onManualCopy() {
  const node = getSelection()?.anchorNode;
  const el = node instanceof Element ? node : node?.parentElement;
  if (!el || el.closest('input, textarea')) return;
  const section = el.closest('pre, code, .mono') ? 'code'
    : el.closest<HTMLElement>('section[aria-labelledby]')?.getAttribute('aria-labelledby') || el.closest<HTMLElement>('section[id]')?.id || 'page';
  track('copy_manual', { section });
}

/** Whether a search box shows its "no match" state: the hideable `.empty[id]` box in the same section. */
function zeroResults(inputId: string) {
  const input = document.getElementById(inputId);
  const empty = (input?.closest('section') ?? document).querySelector<HTMLElement>('.empty[id]');
  return empty ? !empty.hidden : undefined;
}

function watchSearch() {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const last = new Map<string, string>();
  window.addEventListener('search-change', event => {
    const { id, value } = (event as CustomEvent<{ id: string; value: string }>).detail ?? {};
    if (!id) return;
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => {
      const q = (value ?? '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 64);
      if (q.length < 2 || last.get(id) === q) return;
      last.set(id, q);
      const zero = zeroResults(id);
      track('search', { surface: id, q, ...(zero === undefined ? {} : { zero }) });
    }, 1500));
  });
}

let active = false;
let initialized = false;
export function initAnalytics() {
  if (initialized) return;
  initialized = true;
  active = MODE === 'debug' || (MODE === 'umami' && !!document.querySelector('script[data-analytics]'));
  if (!active) return;

  document.querySelector('script[data-analytics]')?.addEventListener('load', flush);
  deliver(null);
  flush();

  // Capture phase: runs before ui.ts handles (and may stop) the click.
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
  document.addEventListener('copy', onManualCopy);
  watchSearch();

  if (document.body.dataset.pageType === '404') {
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch { /* ignore */ }
    track('page_not_found', { path: location.pathname, ref_host: ref });
  }
}
