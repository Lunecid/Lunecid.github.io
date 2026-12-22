// The case-study overlay's entry points: the title of the CoG paper on the research and the records page of both versions
// and both languages opens the sheet in the page's language, with its "paper page" link on that version's paper page; a
// modifier click opens the paper page alone; nothing of the overlay is requested before intent. The homes and the library
// lead to the paper page, whose button opens the sheet. The runtime itself: case-overlay.spec.ts.
import type { Page } from '@playwright/test';
import { expect, test } from './helpers';

const VERSIONS = ['game', 'data'] as const;
const LANGS = ['ko', 'en'] as const;
const at = (lang: (typeof LANGS)[number], version: (typeof VERSIONS)[number], page = '') => `${lang === 'en' ? '/en' : ''}/${version}/${page}`;
const paperOf = (lang: (typeof LANGS)[number], version: (typeof VERSIONS)[number]) => at(lang, version, 'research/cog-2026-engagement/');
const CASE_REQUEST = /\/case\/|\/_astro\/overlay\.|sb-case-/;

async function closeSheet(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
}

for (const version of VERSIONS) for (const lang of LANGS) for (const place of ['research/', 'records/']) {
  const route = at(lang, version, place);
  test(`${route}: the paper's title opens the ${lang} sheet; its paper link is the ${version} paper page`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route, { waitUntil: 'networkidle' });
    const link = page.locator('a[data-case="cog-2026-engagement"]');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', paperOf(lang, version));
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page.locator('dialog.cs.is-open')).toBeVisible();
    await expect(page.locator('dialog.cs')).toHaveAttribute('lang', lang);
    expect(new URL(await page.locator('a[data-case-paper]').evaluate((a) => (a as HTMLAnchorElement).href)).pathname).toBe(paperOf(lang, version));
    expect(new URL(page.url()).pathname).toBe(route);
    await closeSheet(page);
    await expect(link).toBeFocused();
  });
}

for (const { route, card, paper } of [
  { route: '/game/', card: '#research-highlight', paper: paperOf('ko', 'game') },
  { route: '/en/game/projects/', card: '#project-grid', paper: paperOf('en', 'game') },
  { route: '/data/', card: '#research-highlight', paper: paperOf('ko', 'data') },
]) {
  test(`${route}: the work leads to its paper page, whose button opens the sheet`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' });
    await page.locator(`${card} a[href="${paper}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${paper}$`));
    await page.locator('button[data-case]').click();
    await expect(page.locator('dialog.cs.is-open')).toBeVisible();
  });
}

test('a Ctrl/Meta click opens the paper page in a new tab and leaves the sheet closed', async ({ page, context }) => {
  await page.goto('/game/research/', { waitUntil: 'networkidle' });
  const link = page.locator('a[data-case]').first();
  // Opened once before, the sheet is loaded and shows within the click: one that opened beside the new tab would be here
  // by the time the tab has its page, not still on its way.
  await link.click();
  await expect(page.locator('dialog.cs.is-open')).toBeVisible();
  await closeSheet(page);
  await expect(page).toHaveURL(/\/game\/research\/$/);
  // The new tab's own request: Playwright now and then never announces a tab that has opened and has its page, or leaves
  // its address at about:blank. This page stays where it is, so the navigation can only be the new tab's.
  const [paper] = await Promise.all([
    context.waitForEvent('response', (r) => r.request().isNavigationRequest()),
    link.click({ modifiers: ['ControlOrMeta'] }),
  ]);
  expect(new URL(paper.url()).pathname).toBe(paperOf('ko', 'game'));
  expect(paper.status()).toBe(200);
  await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
  await expect(page).toHaveURL(/\/game\/research\/$/); // and no #case
});

test('the paper link inside the sheet follows to the paper page', async ({ page }) => {
  await page.goto('/data/research/', { waitUntil: 'networkidle' });
  await page.locator('a[data-case]').first().click();
  await expect(page.locator('dialog.cs.is-open')).toBeVisible();
  await page.locator('a[data-case-paper]').click();
  await expect(page).toHaveURL(new RegExp(`${paperOf('ko', 'data')}$`));
});

test('nothing of the overlay is requested before intent; hover warms the chunk, the sheet and its stylesheet', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => { if (CASE_REQUEST.test(r.url())) requests.push(new URL(r.url()).pathname); });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/game/research/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  expect(requests).toEqual([]);
  await page.locator('a[data-case]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(requests, 'scrolling is not intent').toEqual([]);
  await page.locator('a[data-case]').first().hover();
  for (const part of [/^\/case\/cog-2026-engagement\/ko\.json/, /\/_astro\/overlay\..+\.js$/, /\/_astro\/overlay\..+\.css$/]) {
    await expect.poll(() => requests.some((p) => part.test(p)), { message: String(part) }).toBe(true);
  }
  expect(requests.filter((p) => p.includes('sb-case-')), 'fonts load only with the open sheet').toEqual([]);
});

test('a failed sheet never leaves a dead click: the link is followed', async ({ page }) => {
  await page.route('**/case/**', (route) => route.fulfill({ status: 500, body: '' }));
  await page.goto('/game/research/', { waitUntil: 'networkidle' });
  await page.locator('a[data-case]').first().click();
  await expect(page).toHaveURL(new RegExp(`${paperOf('ko', 'game')}$`));
});
