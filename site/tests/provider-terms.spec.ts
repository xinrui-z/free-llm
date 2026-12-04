import { test, expect, type Page, type Route } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
const catalog = readdirSync('src/data/providers').filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(readFileSync(`src/data/providers/${f}`, 'utf8')));
const active = catalog.filter(p => p.status === 'active');
const tagged = (tag: string) => active.filter(p => (p.tags ?? []).includes(tag));
const untagged = (tag: string) => active.filter(p => !(p.tags ?? []).includes(tag));

const PENDING = 'Checking live health…';
const UNAVAILABLE = 'Live health checks are unavailable';

/** Holds every status request until release() so the pre-fetch state can be observed. */
async function holdStatus(page: Page) {
  const held: Route[] = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.hostname === 'status.test' && url.pathname === '/api/status') { held.push(route); return; }
    return route.abort();
  });
  return { release: async () => { for (const r of held.splice(0)) await r.abort(); } };
}
const term = (page: Page, label: string) => page.locator(`.pp-terms [data-term="${label}"] .lf-v`);

test('provider pages show usage terms from catalog tags without filling in missing ones', async ({page}) => {
  await holdStatus(page);
  for (const p of tagged('non-commercial')) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Commercial use')).toHaveText('Restricted (non-commercial or non-production)');
  }
  for (const p of untagged('non-commercial').slice(0, 2)) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Commercial use')).toHaveText('No restriction listed');
  }
  for (const p of tagged('free-tier-data-used')) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Free-tier data')).toHaveText('May be used by the provider');
  }
  for (const p of untagged('free-tier-data-used').slice(0, 2)) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Free-tier data')).toHaveText('Not disclosed');
  }
  for (const p of tagged('china-available')) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Mainland China')).toHaveText('Reachable');
  }
  for (const p of untagged('china-available').slice(0, 2)) {
    await page.goto(`/providers/${p.id}/`);
    await expect(term(page, 'Mainland China')).toHaveText('Not disclosed');
  }
});

test('usage-term tips quote whole sentences of the quota note, not fragments split at abbreviations', async ({page}) => {
  await holdStatus(page);
  const nim = active.find(p => p.id === 'nvidia-nim' && (p.tags ?? []).includes('free-tier-data-used') && /v\. \d/.test(p.quota_note ?? ''));
  test.skip(!nim, 'NVIDIA NIM note no longer cites "v. <date>"');
  await page.goto(`/providers/${nim!.id}/`);
  const tip = await page.locator('.pp-terms [data-term="Free-tier data"] .pp-term').getAttribute('data-tip');
  expect(tip).toMatch(/^NVIDIA's API Trial Terms of Service \(v\. \d{4}-\d{2}-\d{2}/);
});

test('provider sign-up links carry the same attribution parameters for every provider', async ({page}) => {
  await holdStatus(page);
  for (const p of active.filter(p => p.signup_url).slice(0, 3)) {
    await page.goto(`/providers/${p.id}/`);
    const href = await page.locator('.phd-acts a[data-track-kind="signup"]').getAttribute('href');
    const url = new URL(href!);
    expect(url.searchParams.get('utm_source')).toBe('free-llm-apis');
    expect(url.searchParams.get('utm_medium')).toBe('referral');
    expect(url.searchParams.get('utm_content')).toBe('provider_page');
    // Website links are not sign-up links and stay untouched.
    const site = page.locator('.phd-acts a[data-track-kind="website"]');
    if (await site.count()) expect(await site.getAttribute('href')).not.toContain('utm_');
  }
});

test('the status notice is neutral before the first check and reports unavailable only after a failed request', async ({page}) => {
  const status = await holdStatus(page);
  for (const path of ['/', `/providers/${active[0].id}/`]) {
    await page.goto(path);
    const text = page.locator('[data-status-notice] [data-sn-text]');
    await expect(text).toHaveText(PENDING);
    await expect(page.locator('main')).not.toContainText(UNAVAILABLE);
    await status.release();
    await expect(text).toContainText(UNAVAILABLE);
  }
});

test('without JavaScript no status notice is shown at all', async ({browser}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/', `/providers/${active[0].id}/`, '/models/']) {
    await page.goto(path);
    await expect(page.locator('.sn-wrap')).toBeHidden();
    await expect(page.locator('main')).not.toContainText(UNAVAILABLE);
  }
  await context.close();
});

test('model listings tag providers whose free tier is non-commercial', async ({page}) => {
  await holdStatus(page);
  const nc = tagged('non-commercial').map(p => p.id);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/models/');
  const first = page.locator(`.m-tbl tr[data-prov="${nc[0]}"]`).first();
  await expect(first.locator('.tag', { hasText: 'Non-commercial' })).toBeVisible();
  const other = active.find(p => !nc.includes(p.id));
  if (other) await expect(page.locator(`.m-tbl tr[data-prov="${other.id}"] .tag`, { hasText: 'Non-commercial' })).toHaveCount(0);
});
