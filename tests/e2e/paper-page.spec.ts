import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { load } from 'js-yaml';
import { dataPath, expect, gamePath, test } from './helpers';
import { SITE } from '../../src/config';
import type { Lang } from '../../src/i18n/ui';
import { containsTrademark } from '../../src/lib/seo';

// D-15: a paper's page shows its abstract only, built from the publication. In the library a game among games, in the museum
// a work with its label. How the abstract's sheets are turned: abstract-turn.spec.ts.

interface Publication {
  title: string;
  titleKo: string;
  shortTitle: Record<Lang, string>;
  authors: { name: string; nameKo: string; affiliation: string[] }[];
  abstract: string;
  abstractKo: string;
  bibtex: string;
}

const PUB = (() => {
  const text = readFileSync(join(process.cwd(), 'src/content/publications/cog-2026-engagement.md'), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!match) throw new Error('publication frontmatter missing');
  return load(match[1]!) as Publication;
})();

const PAPER = '/research/cog-2026-engagement/';
const ROUTES = (['game', 'data'] as const).flatMap((variant) =>
  (['ko', 'en'] as const).map((lang) => ({ variant, lang, route: (variant === 'game' ? gamePath : dataPath)(PAPER, lang) })));

/** Text without the joiners and no-break spaces that keep words together, white space squeezed. */
const plain = (s: string) => s.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();

async function open(page: Page, route: string): Promise<void> {
  await page.goto(route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

for (const { variant, lang, route } of ROUTES) {
  test.describe(`paper page ${route}`, () => {
    test('its short name is the title, the true one with the authors is on the record; the abstract as printed; trademark-free <title>', async ({ page }) => {
      await open(page, route);
      await expect(page.locator('main h1')).toHaveCount(1);
      expect(plain(await page.locator('main h1').innerText())).toBe(PUB.shortTitle[lang]);
      const record = page.locator(variant === 'game' ? 'section[aria-labelledby="about"]' : '.plate');
      await expect(record).toContainText(PUB.title);
      for (const author of PUB.authors) await expect(record).toContainText(lang === 'ko' ? author.nameKo : author.name);
      // the affiliation as IEEE's record gives it, one part per line on the sheet, said once in the game's record
      if (variant === 'data') await expect(page.locator('[data-sheet][lang="en"] .paper__author').first().locator('.paper__affil')).toHaveText(PUB.authors[0]!.affiliation);
      else await expect(record).toContainText(PUB.authors[0]!.affiliation.join(', '));

      const abstract = page.locator('#abstract');
      await expect(abstract.getByRole('heading', { level: 2 })).toHaveText(lang === 'ko' ? '초록' : 'Abstract');
      const text = (sheet: string) => page.locator(`#abstract [data-sheet][lang="${sheet}"] ${variant === 'game' ? 'section:first-child .prose' : 'section[aria-labelledby^="abstract"] .paper__text'}`);
      expect(plain((await text('en').innerText()))).toBe(plain(PUB.abstract));
      await expect(abstract.locator('[data-sheet][lang="en"]')).toContainText(/Index Terms/);
      if (lang === 'ko') {
        await expect(variant === 'game' ? record : abstract.locator('[data-sheet][lang="ko"]')).toContainText(PUB.titleKo);
        expect(plain((await text('ko').textContent())!)).toBe(plain(PUB.abstractKo));
      } else {
        await expect(text('ko')).toHaveCount(0);
        await expect(page.locator('main')).not.toContainText(PUB.abstractKo.slice(0, 20));
      }
      // The accepted manuscript is posted, so the request for the full text by e-mail is gone; the author blocks carry no
      // address (D-15): any address in main fails here.
      await expect(page.locator('main a[href="/papers/cog-2026-engagement.pdf"]')).toBeVisible();
      expect((await page.locator('main').innerText()).match(/[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}/gi), `not even ${SITE.email}`).toBeNull();
      const title = await page.title();
      expect(containsTrademark(title), title).toBe(false);
    });

    test('one figure of the paper, one chart of its result, no case-study story', async ({ page }) => {
      await open(page, route);
      const main = page.locator('main');
      await expect(main.locator('.telemetry, .story-step, .story-progress, [data-step], [data-block]')).toHaveCount(0);
      expect(await main.locator('section[id]').evaluateAll((els) => els.map((el) => el.id))).toEqual(['abstract', 'bibtex']);
      await expect(main.locator('#abstract img, #abstract svg, #abstract figure')).toHaveCount(0);
    });

    test('BibTeX copy button copies the entry, announces it and does not shift the layout', async ({ page, context, baseURL }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
      await open(page, route);
      const button = page.locator('[data-bib-copy]');
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeVisible();
      const before = await button.boundingBox();
      const code = await page.locator('.bib__code').boundingBox();
      await button.click();
      await expect(button).toHaveAttribute('data-state', 'done');
      await expect(page.locator('[data-bib-status]')).toHaveText(lang === 'ko' ? 'BibTeX를 클립보드에 복사했습니다.' : 'BibTeX copied to the clipboard.');
      await expect(page.locator('[data-bib-status]')).toHaveAttribute('role', 'status');
      // The Windows clipboard hands text back with CRLF line ends.
      expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(PUB.bibtex.trimEnd());
      expect(await button.boundingBox(), 'button keeps its box').toEqual(before);
      expect(await page.locator('.bib__code').boundingBox(), 'BibTeX box does not move').toEqual(code);
      await expect(button).toHaveAttribute('data-state', 'idle', { timeout: 5000 });
    });

    if (variant === 'game') {
      test('reaching the end of the paper unlocks the finish-cog-story achievement', async ({ page }) => {
        await open(page, route);
        await page.locator('[data-paper-end]').scrollIntoViewIfNeeded();
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                try {
                  return JSON.parse(localStorage.getItem('sb:achievements') ?? '{}')['cog-story-complete'] ?? null;
                } catch {
                  return null;
                }
              }),
            { timeout: 10_000 },
          )
          .toBeTruthy();
      });
    }

    for (const width of [320, 375]) {
      test(`no horizontal overflow at ${width}px; the abstract spans the column with 16px at its sides`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, route);
        const result = await page.evaluate(() => {
          const sheet = document.querySelector('#abstract [data-sheet]')!;
          const text = sheet.querySelector('.paper__text, .prose')!;
          const [box, own] = [sheet.getBoundingClientRect(), text.parentElement!.getBoundingClientRect()];
          return {
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
            column: document.querySelector('#abstract .sect__in')!.getBoundingClientRect().width,
            sheet: box.width,
            margins: [own.left - box.left, box.right - own.right],
          };
        });
        expect(result.scrollWidth).toBeLessThanOrEqual(result.clientWidth);
        expect(result.sheet, 'the sheet fills its column').toBeGreaterThanOrEqual(result.column - 1);
        for (const margin of result.margins) expect(margin).toBeGreaterThanOrEqual(16);
      });
    }

    test('print leaves the bar, the buttons and the grounds out: dark ink on white', async ({ page }) => {
      await open(page, route);
      await page.emulateMedia({ media: 'print' });
      const printed = await page.evaluate(() => ({
        nav: getComputedStyle(document.querySelector('body > header')!).display,
        copy: getComputedStyle(document.querySelector('[data-bib-copy]')!).display,
        ground: [document.body, document.querySelector('#abstract [data-sheet]')!].map((el) => getComputedStyle(el).backgroundColor),
      }));
      expect(printed.nav).toBe('none');
      expect(printed.copy).toBe('none');
      for (const ground of printed.ground) expect(['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)']).toContain(ground);
      const inks = await page.locator('#abstract [data-sheet] :is(h3, h4, p)').evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
      expect(inks.length).toBeGreaterThan(2);
      for (const ink of inks) expect(Math.max(...ink.match(/\d+/g)!.slice(0, 3).map(Number)), ink).toBeLessThan(128);
    });
  });
}

test.describe('the sheet in the museum is typeset like the paper', () => {
  for (const lang of ['ko', 'en'] as const) {
    test(`${lang}: Times New Roman first, white sheet, the museum's ink`, async ({ page }) => {
      await open(page, dataPath(PAPER, lang));
      const text = page.locator('[data-sheet][lang="en"] .paper__text').first();
      const style = await text.evaluate((el) => {
        const s = getComputedStyle(el);
        return { fontFamily: s.fontFamily, fontSize: s.fontSize, color: s.color };
      });
      expect(style.fontFamily.startsWith('"Times New Roman"'), style.fontFamily).toBe(true);
      expect(style.fontSize).toBe('17px');
      expect(style.color).toBe('rgb(26, 31, 60)');
      expect(await page.locator('.paper__sheet').first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
      expect(await page.locator('#paper-title-en').evaluate((el) => getComputedStyle(el).fontFamily.startsWith('"Times New Roman"'))).toBe(true);
    });

    // A justified ~40-character phone line opens wide word gaps where the browser does not hyphenate.
    for (const [width, align] of [[375, 'left'], [1280, 'justify']] as const) {
      test(`${lang}: English abstract and Index Terms are ${align}-aligned at ${width}px (Korean stays left-aligned)`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, dataPath(PAPER, lang));
        const blocks = await page.locator('.paper__block').evaluateAll((els) => els.map((el) => {
          const s = getComputedStyle(el);
          return [el.closest('[data-sheet]')!.getAttribute('lang'), s.textAlign.replace('start', 'left'), s.hyphens];
        }));
        const english = ['en', align, 'auto'];
        expect(blocks).toEqual(lang === 'ko' ? [english, english, ['ko', 'left', 'manual']] : [english, english]);
      });
    }
  }
});
