// Client + server helpers for ProviderTable.astro. Import on the client from a page script:
//   import { arrangeProviderTable } from '../components/provider-table';
// No imports and plain TypeScript only: tests run this module directly under Node (type stripping).
export type ProviderSort = 'tpm' | 'name' | 'models' | 'latency';

/**
 * The directory's default order. "models" (free models listed, most first; ties in catalog order) because it
 * is the one sortable value every provider has, so the default view ranks all of them by something the reader
 * can see in the Models column. "tpm" ranked by published rate limits, which most providers do not publish, so
 * the default view was mostly an unranked tail; "name" is complete but tells the reader nothing about the
 * free tier. ?sort=tpm (and the TPM header) still gives the rate-limit view.
 */
export const DEFAULT_SORT: ProviderSort = 'models';

export const GROUPS = {
  published: { key: 'published', label: 'Published rate limit' },
  unpublished: {
    key: 'unpublished',
    label: 'Limits set per account or model',
    help: "These providers don't disclose fixed RPM or TPM limits.",
    helpMd: 'Hover or focus “Not disclosed” for their terms.',
    helpSm: "Each card shows the provider's own note.",
  },
} as const;

/** Hover text of the muted "Non-commercial" tag on directory rows and provider cards. */
export const NON_COMMERCIAL_NOTE = "The catalog records this provider's free tier as limited to non-commercial or non-production use. See the provider page for its terms.";

export const SORT_CAPTIONS: Record<ProviderSort, string> = {
  tpm: 'Sorted by published rate limit (TPM, then RPM)',
  name: 'Sorted by name',
  models: 'Sorted by number of free models, most first',
  latency: 'Sorted by last probe latency',
};

interface SortKey { tpm: number | null; rpm: number | null; order: number }
/** TPM desc, then RPM desc, then catalog order. Missing values sort last. */
export const compareByTpm = (a: SortKey, b: SortKey) =>
  (b.tpm ?? -1) - (a.tpm ?? -1) || (b.rpm ?? -1) - (a.rpm ?? -1) || a.order - b.order;

/** Everything a sort reads from a row. `latency` is null when there is no live value (sorts last). */
export interface RowKey extends SortKey { name: string; models: number; latency: number | null }

/** One comparator for the server render and the client, so both arrange rows the same way. */
export function compareRows(sort: ProviderSort, a: RowKey, b: RowKey): number {
  if (sort === 'name') return a.name.localeCompare(b.name) || a.order - b.order;
  if (sort === 'models') return b.models - a.models || a.order - b.order;
  if (sort === 'latency') return (a.latency ?? Infinity) - (b.latency ?? Infinity) || a.order - b.order;
  return compareByTpm(a, b);
}

const num = (v: string | undefined) => (v === undefined || v === '' ? null : Number(v));
// data-latency is written by status-client.ts on every [data-provider-id]; '' = no value.
const key = (el: HTMLElement): RowKey => ({
  tpm: num(el.dataset.tpm), rpm: num(el.dataset.rpm), order: Number(el.dataset.order),
  name: el.dataset.name ?? '', models: Number(el.dataset.models) || 0, latency: num(el.dataset.latency),
});

/**
 * Filter, sort and (for sort "tpm" on a grouped table) regroup the desktop rows and mobile cards together.
 * `match(row)` decides visibility from the row's data-* attributes. Returns the number of visible providers.
 */
export function arrangeProviderTable(root: HTMLElement, opts: { match?: (row: HTMLElement) => boolean; sort?: ProviderSort } = {}): number {
  const sort = opts.sort ?? DEFAULT_SORT;
  const grouped = root.dataset.grouped === 'true' && sort === 'tpm';
  let visible = 0;
  for (const container of root.querySelectorAll<HTMLElement>('[data-pt-body], [data-pt-cards]')) {
    const rows = Array.from(container.querySelectorAll<HTMLElement>(':scope > [data-pt-row]'));
    const headers = new Map(Array.from(container.querySelectorAll<HTMLElement>(':scope > [data-pt-group]')).map(h => [h.dataset.ptGroup!, h]));
    let shown = 0;
    for (const row of rows) {
      const ok = opts.match ? opts.match(row) : true;
      row.hidden = !ok;
      if (ok) shown++;
    }
    visible = shown;
    const sorted = rows.slice().sort((a, b) => compareRows(sort, key(a), key(b)));
    if (grouped) {
      const pub = sorted.filter(r => r.dataset.pub === 'true');
      const rest = rows.filter(r => r.dataset.pub !== 'true').sort((a, b) => key(a).order - key(b).order);
      const parts: [HTMLElement | undefined, HTMLElement[]][] = [[headers.get('published'), pub], [headers.get('unpublished'), rest]];
      for (const [header, list] of parts) {
        const n = list.filter(r => !r.hidden).length;
        if (header) {
          header.hidden = n === 0;
          const count = header.querySelector('[data-pt-group-count]');
          if (count) count.textContent = String(n);
          container.append(header);
        }
        container.append(...list);
      }
    } else {
      headers.forEach(h => { h.hidden = true; });
      container.append(...sorted);
    }
  }
  return visible;
}
