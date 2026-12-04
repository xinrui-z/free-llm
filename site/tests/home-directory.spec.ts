import { test, expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
// Home directory: default sort, usage-term filters, tracking and the monitoring coverage line.
type P = { id: string; name: string; status: string; tags?: string[]; models: unknown[] };
const catalog: P[] = readdirSync('src/data/providers').filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(readFileSync(`src/data/providers/${f}`, 'utf8')));
const active = catalog.filter(p => p.status === 'active');
const tagged = (tag: string) => active.filter(p => (p.tags ?? []).includes(tag));

async function mock(page: Page, ids = active.map(p => p.id)) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.hostname === 'status.test') {
      if (url.pathname === '/api/status') return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: {
        last_checked: new Date().toISOString(),
        providers: ids.map(id => ({ id, status: 'active', latency_ms: 123 })),
      } });
      return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: [] });
    }
    return route.abort();
  });
}
const rows = (page: Page) => page.locator('[data-pt-row]:visible');
const visibleIds = (page: Page) => rows(page).evaluateAll(els => els.map(e => (e as HTMLElement).dataset.providerId));
const events = (page: Page) => page.evaluate(() => window.__analytics ?? []);

test('the directory defaults to most free models and keeps ?sort=tpm', async ({page}) => {
  await page.route('https://status.test/**', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#dir-sort')).toHaveValue('models');
  await expect(page.locator('#dir-caption')).toHaveText('Sorted by number of free models, most first');
  await expect(page.locator('th[data-pt-sort-col="models"]')).toHaveAttribute('aria-sort', 'descending');
  const counts = await rows(page).evaluateAll(els => els.map(e => Number((e as HTMLElement).dataset.models)));
  expect(counts).toHaveLength(active.length);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  // No group headers in the model-count order.
  await expect(page.locator('[data-pt-group]:visible')).toHaveCount(0);
  await page.goto('/?sort=tpm');
  await expect(page.locator('#dir-sort')).toHaveValue('tpm');
  await expect(page.locator('[data-pt-group="published"]:visible')).toHaveCount(1);
  expect((await visibleIds(page))[0]).toBe('groq');
});

test('China direct and no-commercial-restriction chips filter by catalog tags and deep-link', async ({page}) => {
  await mock(page);
  const cn = tagged('china-available');
  const nonCommercial = tagged('non-commercial');
  await page.goto('/?cn=1');
  await expect(page.locator('[data-chip="cn"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(cn.length);
  expect((await visibleIds(page)).sort()).toEqual(cn.map(p => p.id).sort());
  await page.goto('/?com=1');
  await expect(page.locator('[data-chip="com"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(active.length - nonCommercial.length);
  for (const p of nonCommercial) await expect(page.locator(`[data-pt-row][data-provider-id="${p.id}"]:visible`)).toHaveCount(0);
  // Non-commercial providers carry a muted tag in the unfiltered directory.
  await page.goto('/');
  for (const p of nonCommercial) await expect(page.locator(`[data-pt-row][data-provider-id="${p.id}"]:visible .tag`)).toHaveText('Non-commercial');
  // Clicking a chip records a filter event; changing the sort records a sort event.
  await page.locator('[data-chip="cn"]').click();
  await expect(rows(page)).toHaveCount(cn.length);
  await page.locator('#dir-sort').selectOption('name');
  const recorded = await events(page);
  expect(recorded).toContainEqual({ name: 'filter', props: { page_type: 'home', chip: 'cn' } });
  expect(recorded).toContainEqual({ name: 'sort', props: { page_type: 'home', sort: 'name' } });
});

test('the explore table links usage rows to the directory filters', async ({page}) => {
  await mock(page);
  await page.goto('/');
  const table = page.locator('.ex-tbl');
  const keys = await table.locator('tr[data-explore]').evaluateAll(trs => trs.map(t => (t as HTMLElement).dataset.explore));
  expect(keys.slice(0, 4)).toEqual(['coding', 'long-context', 'vision', 'reasoning']);
  await table.locator('tr[data-explore="no-commercial-restriction"] a.ex-name').click();
  await expect(page).toHaveURL(/\/\?com=1#dir-h$/);
  await expect(page.locator('[data-chip="com"]')).toHaveAttribute('aria-pressed', 'true');
});

test('the coverage line counts providers present in the live snapshot', async ({page}) => {
  const probed = active.slice(0, 2).map(p => p.id);
  await mock(page, probed);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-live', 'live');
  await expect(page.locator('#dir-live')).toHaveText(`Live status: ${probed.length} of ${active.length} active providers in the latest monitoring snapshot.`);
  await page.unroute('**/*');
  await page.route('https://status.test/**', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#dir-live')).toBeHidden();
});

test('filter chips stay put while filtering and the sort control keeps its place', async ({page}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mock(page);
  await page.goto('/');
  const shown = () => page.locator('#dir-chips [data-chip]:visible').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.chip));
  const sortBox = async () => (await page.locator('#dir-sort').boundingBox())!;
  const before = await shown();
  const sortBefore = await sortBox();
  // At 1440px search, chips and sort share one row, with sort at the right end.
  const searchBox = (await page.locator('#dir-q').boundingBox())!;
  const chipsBox = (await page.locator('#dir-chips').boundingBox())!;
  expect(Math.abs(chipsBox.y - searchBox.y)).toBeLessThan(4);
  expect(Math.abs(sortBefore.y - searchBox.y)).toBeLessThan(4);
  expect(sortBefore.x).toBeGreaterThan(chipsBox.x);
  await page.locator('[data-chip="cn"]').click();
  await expect(page.locator('[data-chip="cn"]')).toHaveAttribute('aria-pressed', 'true');
  // Narrowing the list never hides other chips (they only get new counts) and never moves the sort control.
  expect(await shown()).toEqual(before);
  const sortAfter = await sortBox();
  expect([sortAfter.x, sortAfter.y]).toEqual([sortBefore.x, sortBefore.y]);
});
