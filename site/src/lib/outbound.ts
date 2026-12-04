// Outbound links to providers. Every provider gets exactly the same attribution parameters, so the
// site stays neutral: no provider receives different tracking, ordering or wording.

export const UTM_SOURCE = 'free-llm-apis';

/**
 * Adds utm_source / utm_medium / utm_content to an absolute http(s) URL. Existing utm_* parameters set
 * by the catalog are kept. Anything that is not an absolute http(s) URL is returned unchanged.
 * @param content where the link sits, e.g. "provider_page", "configs", "directory"
 */
export function withUtm(url: string | null | undefined, content: string): string | null {
  if (!url) return url ?? null;
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return url;
  if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', UTM_SOURCE);
  if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', 'referral');
  if (content && !u.searchParams.has('utm_content')) u.searchParams.set('utm_content', content);
  return u.href;
}
