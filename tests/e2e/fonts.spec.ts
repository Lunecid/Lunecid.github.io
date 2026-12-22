import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, builtRoutes, dataPath } from './helpers';
import { DISPLAY_FAMILY, MONO_FAMILY, SANS_FAMILY, SERIF_KO_FAMILY } from '../../src/lib/fonts';
import { cmapCodePoints, woff2Tables } from '../../scripts/fonts/sfnt.mjs';

// Batch 2: the page fonts are build-time subsets. Body text renders in the sans subset, HUD labels in the mono
// file, the Korean paper text in the Korean serif subset — and none of their visible characters that the source
// font has falls back to a system font. (Characters the source font lacks, e.g. a CJK ideograph in fetched
// GitHub text, fall back by design; the ops guard prints them as warnings.)

const MODULES = join(process.cwd(), 'node_modules');
const cmapOf = (file: string): Set<number> => cmapCodePoints(woff2Tables(readFileSync(file)).get('cmap')!);
const PRETENDARD = cmapOf(join(MODULES, 'pretendard/dist/web/variable/woff2/PretendardVariable.woff2'));
const NOTO_SERIF_KR = (() => {
  const dir = join(MODULES, '@fontsource-variable/noto-serif-kr/files');
  const all = new Set<number>();
  for (const f of readdirSync(dir).filter((f) => /^noto-serif-kr-\d+-wght-normal\.woff2$/.test(f))) for (const cp of cmapOf(join(dir, f))) all.add(cp);
  return all;
})();
/** The characters of `text` that the source font `source` has. */
const inSource = (text: string, source: Set<number>): string => [...text].filter((ch) => source.has(ch.codePointAt(0)!)).join('');

async function open(page: Page, route: string): Promise<void> {
  await page.goto(route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/**
 * Characters of `text` that `family` does not draw: each is painted on a canvas once as `"family", monospace` and
 * once as plain `monospace`; identical pixels mean the family had no glyph and the fallback drew both.
 */
async function fallbackChars(page: Page, family: string, text: string): Promise<string[]> {
  return page.evaluate(
    async ({ family, text }) => {
      await document.fonts.load(`48px "${family}"`, text);
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const paint = (font: string, ch: string) => {
        ctx.clearRect(0, 0, 96, 96);
        ctx.font = font;
        ctx.fillText(ch, 16, 64);
        return ctx.getImageData(0, 0, 96, 96).data.join(',');
      };
      const chars = [...new Set(text)].filter((ch) => ch.trim() !== '' && !/\p{Emoji_Presentation}/u.test(ch));
      return chars.filter((ch) => paint(`48px "${family}", monospace`, ch) === paint('48px monospace', ch));
    },
    { family, text },
  );
}

async function faceStatus(page: Page, family: string): Promise<string[]> {
  return page.evaluate((family) => [...document.fonts].filter((f) => f.family.replace(/"/g, '') === family).map((f) => f.status), family);
}

for (const route of ['/game/', '/en/game/']) {
  test(`${route}: body text is in "${SANS_FAMILY}", HUD labels in "${MONO_FAMILY}", and nothing visible falls back`, async ({ page }) => {
    await open(page, route);
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(bodyFont.startsWith(`"${SANS_FAMILY}"`), bodyFont).toBe(true);
    const brand = page.locator('.hud-nav__id'); // SEONGEUN_BAEK // GAME DATA ANALYST
    const brandFont = await brand.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(brandFont.startsWith(`"${MONO_FAMILY}"`), brandFont).toBe(true);

    // Sans files: core (Latin, symbols, the Hangul English pages show), the shared rest of the Hangul, and on Korean
    // pages a Hangul file of the page's own (2026-10-10), declared between the two. English pages fetch no Hangul
    // file; Korean pages load their own file, and the shared one only when client code shows a syllable the page
    // file lacks (none on load).
    const fetched = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
    expect(await faceStatus(page, SANS_FAMILY)).toEqual(route === '/game/' ? ['unloaded', 'loaded', 'loaded'] : ['unloaded', 'loaded']);
    expect(fetched.filter((u) => u.includes('/sb-sans-ko-page.')), 'the page\'s own Hangul file').toHaveLength(route === '/game/' ? 1 : 0);
    expect(fetched.filter((u) => u.includes('/sb-sans-ko.')), 'the shared Hangul file').toEqual([]);
    expect(await faceStatus(page, MONO_FAMILY)).toEqual(['loaded']);
    // After load, the faces that draw the page's sample are ready: Korean on /, English on /en/. fonts.check() counts
    // every face whose unicode-range meets the text, so a Hangul sample also waits for the shared Hangul file, which
    // neither page fetches on load (on /game/ the page's own file draws it): check() for the English sample, and the
    // Korean one by how it is drawn (the own file is loaded above, and nothing falls back).
    const sample = route === '/game/' ? '안녕하세요 백성은, 게임 데이터 분석' : 'Seongeun Baek, game data analyst · 2026';
    if (route === '/en/game/') expect(await page.evaluate(({ f, s }) => document.fonts.check(`17px "${f}"`, s), { f: SANS_FAMILY, s: sample })).toBe(true);
    expect(await fallbackChars(page, SANS_FAMILY, sample), 'sample').toEqual([]);
    expect(await fallbackChars(page, SANS_FAMILY, '똠'), 'control: a syllable the site never uses falls back').toEqual(['똠']);

    const visible = await page.locator('body').innerText();
    expect(await fallbackChars(page, SANS_FAMILY, inSource(visible, PRETENDARD)), 'every visible character').toEqual([]);
    const brandText = await brand.innerText();
    expect(await fallbackChars(page, MONO_FAMILY, brandText.replace(/[^\x20-\x7e]/g, '')), 'nav brand').toEqual([]);
  });
}

test('the Korean paper page sets its Korean text in the Korean serif; the English one does not load it', async ({ page }) => {
  await open(page, '/game/research/cog-2026-engagement/');
  const ko = page.locator('.paper__block--ko .paper__text');
  const font = await ko.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font.startsWith(`"${SERIF_KO_FAMILY}"`), font).toBe(true);
  expect(await faceStatus(page, SERIF_KO_FAMILY)).toEqual(['loaded']);
  const hangul = [...(await page.locator('.paper').innerText())].filter((ch) => /\p{Script=Hangul}/u.test(ch)).join('');
  expect(hangul.length).toBeGreaterThan(100);
  expect(await fallbackChars(page, SERIF_KO_FAMILY, inSource(hangul, NOTO_SERIF_KR))).toEqual([]);
  // The English abstract keeps Times New Roman first.
  const en = await page.locator('#abstract .paper__text').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(en.startsWith('"Times New Roman"'), en).toBe(true);

  await open(page, '/en/game/research/cog-2026-engagement/');
  expect(await faceStatus(page, SERIF_KO_FAMILY)).toEqual([]);
});

test(`DS-1 /data/: the display face loads and is used by the hero display; nothing visible falls back`, async ({ page }) => {
  const fetched: string[] = [];
  page.on('requestfinished', (request) => {
    if (request.url().includes('/sb-display.')) fetched.push(request.url());
  });
  await open(page, dataPath('/'));
  // preloaded once from the build's hashed file, and that request is the one the face uses (no second fetch)
  const preload = page.locator('link[rel="preload"][as="font"][href*="/sb-display."]');
  await expect(preload).toHaveCount(1);
  const href = await preload.getAttribute('href');
  expect(href).toMatch(/^\/_astro\/sb-display\.[\w-]+\.woff2$/);
  await page.evaluate((f) => document.fonts.load(`900 48px "${f}"`, 'DATA ANALYST'), DISPLAY_FAMILY);
  expect(await faceStatus(page, DISPLAY_FAMILY)).toEqual(['loaded']);
  expect(fetched.map((u) => new URL(u).pathname)).toEqual([href]);
  // every character the built display file maps is drawn by the face (Archivo's own gaps, e.g. the arrows, are not in
  // it and fall to SB Sans by the stack)
  const file = join(process.cwd(), 'dist', ...(href ?? '').split('/').filter(Boolean));
  const mapped = [...cmapOf(file)].map((cp) => String.fromCodePoint(cp)).join('');
  for (const run of ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789']) expect(mapped).toContain(run);
  expect(await fallbackChars(page, DISPLAY_FAMILY, mapped)).toEqual([]);
  expect(await fallbackChars(page, DISPLAY_FAMILY, '가'), 'control: Hangul is not in the display face').toEqual(['가']);
  // the display words ([data-display], DS-3 onwards) are set in it, Hangul inside them in SB Sans
  for (const el of await page.locator('[data-display]').all()) {
    const family = await el.evaluate((node) => getComputedStyle(node).fontFamily);
    expect(family.startsWith(`"${DISPLAY_FAMILY}"`), family).toBe(true);
    expect(family).toContain(SANS_FAMILY);
    const text = (await el.textContent()) ?? '';
    expect(await fallbackChars(page, DISPLAY_FAMILY, text.replace(/[\p{Script=Hangul}\s]/gu, ''))).toEqual([]);
  }
});

test('DS-1: /data/ and /en/data/ never request the Korean heading face', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  for (const lang of ['ko', 'en'] as const) {
    await open(page, dataPath('/', lang));
    expect(await faceStatus(page, 'SB Serif KR Head'), lang).toEqual([]); // not declared on data pages
    await expect(page.locator('link[rel="preload"][href*="sb-serif-kr-head"]')).toHaveCount(0);
  }
  expect(requested.filter((url) => url.includes('sb-serif-kr-head'))).toEqual([]);
  expect(requested.some((url) => url.includes('/sb-display.'))).toBe(true);
});

// owner 2026-12-22 (named change): an English title is printed once, so the h1 of an English index page or case study is the
// display word itself ([data-display]) and is set in the display face; every other heading stays in SB Sans.
for (const route of builtRoutes({ variant: 'data' })) {
  test(`DS-3 ${route}: every visible heading is set in SB Sans, an h1 that is the display word in the display face (the serif heading face left the general version; was the P2-3 data-serif sweep)`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const missing = await page.locator('main').evaluate((main, { sans, display }) =>
      Array.from(main.querySelectorAll('h1, h2, h3, h4'))
        // exempt: visually hidden headings (no glyph drawn) and the paper sheet (its own faces, D-15)
        .filter((h) => !h.closest('.sr-only, .paper'))
        .filter((h) => !getComputedStyle(h).fontFamily.startsWith(`"${h.matches('h1[data-display]') ? display : sans}"`))
        .map((h) => `${h.tagName.toLowerCase()}.${h.getAttribute('class') ?? ''}: ${getComputedStyle(h).fontFamily.slice(0, 30)}`),
    { sans: SANS_FAMILY, display: DISPLAY_FAMILY });
    expect(missing).toEqual([]);
  });
}

test('case overlay (CS-8): the case faces load only with the open sheet, from the site itself', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'font') fontRequests.push(r.url()); });
  await page.goto('/game/research/cog-2026-engagement/', { waitUntil: 'networkidle' });
  expect(fontRequests.filter((u) => u.includes('sb-case-')), 'no case face before the sheet opens').toEqual([]);
  await page.locator('button[data-case]').click();
  await expect(page.locator('dialog.cs.is-open')).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.locator('dialog.cs details').first().evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const loaded = await page.evaluate(() => [...new Set([...document.fonts].filter((f) => f.family.replace(/"/g, '').startsWith('SB Case') && f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))].sort());
  expect(loaded).toEqual(['SB Case Display', 'SB Case Serif', 'SB Case Serif KR', 'SB Case UI']);
  const origin = new URL(page.url()).origin;
  expect(fontRequests.filter((u) => !u.startsWith(origin)), 'no font from another origin (never Google Fonts)').toEqual([]);
  expect(fontRequests.filter((u) => u.includes('sb-case-')).length).toBeGreaterThanOrEqual(4);
});
