import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, builtRoutes } from './helpers';
import { MONO_FAMILY, MUSEUM_FAMILY, SANS_FAMILY, SERIF_KO_FAMILY } from '../../src/lib/fonts';
import { cmapCodePoints, woff2Tables } from '../../scripts/fonts/sfnt.mjs';

// The page fonts are build-time subsets. Body text renders in the sans subset, the game's numbers in the mono file, the
// museum's headings in the museum subset, the Korean paper text in the Korean serif subset — and none of their visible
// characters that the source font has falls back to a system font. (Characters the source font lacks, e.g. a CJK ideograph in fetched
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
const GOWUN_BATANG = (() => {
  const dir = join(MODULES, '@fontsource/gowun-batang/files');
  const all = new Set<number>();
  for (const f of readdirSync(dir).filter((f) => /-700-normal\.woff2$/.test(f))) for (const cp of cmapOf(join(dir, f))) all.add(cp);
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
  test(`${route}: body text is in "${SANS_FAMILY}", numbers in "${MONO_FAMILY}", and nothing visible falls back`, async ({ page }) => {
    await open(page, route);
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(bodyFont.startsWith(`"${SANS_FAMILY}"`), bodyFont).toBe(true);
    const number = page.locator('main .num').first();
    const numberFont = await number.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(numberFont.startsWith(`"${MONO_FAMILY}"`), numberFont).toBe(true);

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
    const sample = route === '/game/' ? '백성은, 게임 데이터 분석' : 'Seongeun Baek, game data analyst · 2026';
    if (route === '/en/game/') expect(await page.evaluate(({ f, s }) => document.fonts.check(`17px "${f}"`, s), { f: SANS_FAMILY, s: sample })).toBe(true);
    expect(await fallbackChars(page, SANS_FAMILY, sample), 'sample').toEqual([]);
    expect(await fallbackChars(page, SANS_FAMILY, '똠'), 'control: a syllable the site never uses falls back').toEqual(['똠']);

    const visible = await page.locator('body').innerText();
    expect(await fallbackChars(page, SANS_FAMILY, inSource(visible, PRETENDARD)), 'every visible character').toEqual([]);
    const numbers = (await page.locator('main .num').allInnerTexts()).join('');
    expect(await fallbackChars(page, MONO_FAMILY, numbers.replace(/[^\x20-\x7e]/g, '')), 'numbers').toEqual([]);
  });
}

test('the general version\'s Korean paper page sets its Korean text in the Korean serif; the English one does not load it', async ({ page }) => {
  await open(page, '/data/research/cog-2026-engagement/');
  // the English sheet lies on top: the Korean one is read after a turn of the page
  await page.locator('#abstract [data-turn-go]').click();
  await expect(page.locator('[data-sheet][lang="en"]')).toBeHidden();
  const ko = page.locator('[data-sheet][lang="ko"] .paper__text').first();
  const font = await ko.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font.startsWith(`"${SERIF_KO_FAMILY}"`), font).toBe(true);
  expect(await faceStatus(page, SERIF_KO_FAMILY)).toEqual(['loaded']);
  const hangul = [...(await page.locator('.paper').innerText())].filter((ch) => /\p{Script=Hangul}/u.test(ch)).join('');
  expect(hangul.length).toBeGreaterThan(100);
  expect(await fallbackChars(page, SERIF_KO_FAMILY, inSource(hangul, NOTO_SERIF_KR))).toEqual([]);
  // The English abstract keeps Times New Roman first.
  const en = await page.locator('[data-sheet][lang="en"] .paper__text').first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(en.startsWith('"Times New Roman"'), en).toBe(true);

  await open(page, '/en/data/research/cog-2026-engagement/');
  expect(await faceStatus(page, SERIF_KO_FAMILY)).toEqual([]);
});

// The museum's headings: one shared subset, preloaded by the general version, the shared pages and the opening.
for (const route of ['/data/', '/en/data/', '/', '/stats/'] as const) {
  test(`${route}: the museum face is preloaded once, that request is the one the headings use, and they draw every letter with it`, async ({ page }) => {
    const fetched: string[] = [];
    page.on('requestfinished', (request) => {
      if (request.url().includes('/sb-museum.')) fetched.push(new URL(request.url()).pathname);
    });
    await open(page, route);
    const preload = page.locator('link[rel="preload"][as="font"][href*="/sb-museum."]');
    await expect(preload).toHaveCount(1);
    const href = await preload.getAttribute('href');
    expect(href).toMatch(/^\/_astro\/sb-museum\.[\w-]+\.woff2$/);
    expect(await faceStatus(page, MUSEUM_FAMILY)).toEqual(['loaded']);
    expect(fetched).toEqual([href]);
    const set = await page.locator('main').evaluate((main, family) =>
      [...main.querySelectorAll('h1, h2, h3, h4, [data-serif]')]
        .filter((el) => getComputedStyle(el).fontFamily.startsWith(`"${family}"`))
        .map((el) => el.textContent ?? '').join(''), MUSEUM_FAMILY);
    expect(set.trim().length, 'headings set in it').toBeGreaterThan(5);
    expect(await fallbackChars(page, MUSEUM_FAMILY, inSource(set, GOWUN_BATANG))).toEqual([]);
  });
}

test('the game version never requests the museum face', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  for (const route of ['/game/', '/en/game/projects/', '/game/projects/kickick-park/']) {
    await open(page, route);
    expect(await faceStatus(page, MUSEUM_FAMILY), route).toEqual([]);
  }
  expect(requested.filter((url) => url.includes('/sb-museum.'))).toEqual([]);
});

// The rooms' names, the works' titles and the section heads are lettered in the museum face; every other line stays in the sans.
for (const route of builtRoutes({ variant: 'data' })) {
  test(`${route}: the page's title and its section heads are set in the museum face, running text is not`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const { heads, text } = await page.locator('main').evaluate((main, family) => {
      const inFamily = (el: Element) => getComputedStyle(el).fontFamily.startsWith(`"${family}"`);
      const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}: ${(el.textContent ?? '').trim().slice(0, 30)}`;
      return {
        // exempt: visually hidden headings (no glyph drawn) and the paper sheet (its own faces, D-15)
        heads: [...main.querySelectorAll('h1, h2')].filter((h) => !h.closest('.sr-only, .paper') && !inFamily(h)).map(name),
        text: [...main.querySelectorAll('p:not([data-serif]), li, td')].filter((el) => !el.closest('[data-serif], h1, h2, h3, h4, .paper') && inFamily(el)).map(name),
      };
    }, MUSEUM_FAMILY);
    expect(heads).toEqual([]);
    expect(text).toEqual([]);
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
