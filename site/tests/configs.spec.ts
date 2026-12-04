import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

// /configs default selection, provider notes, sign-up attribution and analytics (static mode).
const catalog = readdirSync('src/data/providers').filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(readFileSync(`src/data/providers/${f}`, 'utf8')));
const active = catalog.filter(p => p.status === 'active');
const nonCommercial = active.filter(p => Array.isArray(p.tags) && p.tags.includes('non-commercial'));
const commercial = active.filter(p => !nonCommercial.includes(p));

test.beforeEach(async ({ page }) => { await page.route('https://status.test/**', route => route.abort()); });

test('non-commercial providers start unchecked and stay out of the first config', async ({ page }) => {
  test.skip(nonCommercial.length === 0, 'no non-commercial provider in the snapshot');
  await page.goto('/configs');
  const yaml = page.locator('code#t-yaml');
  for (const p of nonCommercial) {
    await expect(page.locator(`input[data-tp="${p.id}"]`)).not.toBeChecked();
    await expect(page.locator(`label[for="t-p-${p.id}"]`)).toHaveAttribute('title', /Non-commercial \/ non-production use only/);
    await expect(yaml).not.toContainText(p.base_url);
    await expect(page.locator(`#t-keys [data-tp-item="${p.id}"]`)).toBeHidden();
  }
  for (const p of commercial) await expect(page.locator(`input[data-tp="${p.id}"]`)).toBeChecked();
  await expect(page.locator('#t-selcount')).toHaveText(`${commercial.length} of ${active.length} selected`);
  // Opting in adds the provider with its note as a YAML comment.
  const nc = nonCommercial[0];
  await page.locator(`input[data-tp="${nc.id}"]`).check({ force: true });
  await expect(yaml).toContainText(`# ${nc.name}: Non-commercial / non-production use only`);
  await expect(page.locator(`#t-keys [data-tp-item="${nc.id}"]`)).toBeVisible();
});

test('server render already matches the default selection', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/configs');
  await expect(page.locator('#t-selcount')).toHaveText(`${commercial.length} of ${active.length} selected`);
  for (const p of nonCommercial) await expect(page.locator(`#t-keys [data-tp-item="${p.id}"]`)).toBeHidden();
  await context.close();
});

test('sign-up links carry the shared attribution', async ({ page }) => {
  await page.goto('/configs');
  const link = page.locator('#t-keys a[data-track-kind="signup"]').first();
  const href = new URL(await link.getAttribute('href') ?? '');
  expect(href.searchParams.get('utm_source')).toBe('free-llm-apis');
  expect(href.searchParams.get('utm_content')).toBe('configs');
});

test('tool and provider choices are tracked', async ({ page }) => {
  await page.goto('/configs');
  await page.locator('[data-tool="cline"]').click();
  const p = commercial[0];
  await page.locator(`label[for="t-p-${p.id}"]`).click();
  const events = await page.evaluate(() => (window as unknown as { __analytics?: { name: string; props: Record<string, unknown> }[] }).__analytics ?? []);
  expect(events).toContainEqual(expect.objectContaining({ name: 'tool_select', props: expect.objectContaining({ tool: 'cline' }) }));
  expect(events).toContainEqual(expect.objectContaining({ name: 'provider_toggle', props: expect.objectContaining({ provider: p.id, action: 'uncheck' }) }));
  expect(events.filter(e => e.name === 'provider_toggle')).toHaveLength(1);
  await expect(page).toHaveURL(/\?tool=cline$/);
});
