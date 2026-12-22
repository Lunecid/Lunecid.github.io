// Wide windows in a real browser: one column for every band, lines that stay readable, and the works in full rows.
import type { Page } from '@playwright/test';
import { DOCUMENTS } from '../../src/config';
import { t } from '../../src/i18n/utils';
import { getVariant } from '../../src/variants';
import { test, expect, box, dataPath, gamePath, openAt } from './helpers';
import { ACCOUNTS_ORIGIN } from './ports';

/** The page's column: 96rem with its gutters inside, 4.6vw or 4.25rem at most (tokens.css --container, --gutter). */
async function columnOf(page: Page, width: number): Promise<{ left: number; right: number }> {
  const body = await page.evaluate(() => document.body.getBoundingClientRect().width); // the window less its scrollbar's place
  const left = Math.max(0, (body - 1536) / 2) + Math.min(0.046 * width, 68);
  return { left, right: body - left };
}

test.describe('a wide window widens one column that every band shares', () => {
  // the first and the last thing of each band, from the bar to the footer
  const BANDS = [
    { route: gamePath('/'), left: ['.hud-nav__brand', '#main-menu', '.feats', '.favs', '#patch-notes', '.site-footer__copy'], right: ['.hud-nav__tools', '.title__credit', '.pick__info', '.feats', '.favs', '#hello', '.site-footer__links'] },
    // the Status card alone, or with the board of the linked accounts at its right (the deployment, the fixture build)
    ...[gamePath('/player-log/'), `${ACCOUNTS_ORIGIN}${gamePath('/player-log/')}`].map((route) => ({ route, left: ['.hud-nav__brand', '.mcard', '.fg__list', '.site-ach__grid', '.site-footer__copy'], right: ['.hud-nav__tools', '.acct-links, .memb:not(:has(.acct-links)) .mcard', '.site-ach__grid', '.site-footer__links'] })),
    { route: gamePath('/records/'), left: ['.hud-nav__brand', 'main h1', '#profile', '.site-footer__copy'], right: ['.hud-nav__tools', '#awards', '#documents', '.site-footer__links'] },
    { route: dataPath('/'), left: ['.data-nav__brand', '.room__words', '#featured-projects .line', '.study', '.doors', '.about__photo', '.data-footer__copy'], right: ['.data-nav__tools', '#featured-projects .line', '.study', '.doors', '#hello', '.data-footer__links'] },
    { route: dataPath('/projects/'), left: ['.data-nav__brand', '#project-grid', '.data-footer__copy'], right: ['.data-nav__tools', '#project-grid', '.data-footer__links'] },
  ];
  for (const { route, left, right } of BANDS) {
    test(`${route} at 1440, 1600, 1920 and 2560px`, async ({ page }) => {
      for (const width of [1440, 1600, 1920, 2560]) {
        await openAt(page, route, width);
        const column = await columnOf(page, width);
        for (const selector of left) expect((await box(page.locator(selector).first())).x, `${selector} at ${width}px: left edge`).toBeCloseTo(column.left, 0);
        for (const selector of right) {
          const { x, width: w } = await box(page.locator(selector).first());
          expect(x + w, `${selector} at ${width}px: right edge`).toBeCloseTo(column.right, 0);
        }
      }
    });
  }

  // tokens.css --fs-hero, 8.25rem at most; the general home's name is 4.7vw, 5.75rem at most
  for (const [route, sizes] of [[gamePath('/'), [132, 132, 132, 132]], [dataPath('/'), [67.68, 75.2, 90.24, 92]]] as const) {
    test(`${route}: the name grows with the window up to its largest size`, async ({ page }) => {
      await openAt(page, route, 1440);
      for (const [i, width] of [1440, 1600, 1920, 2560].entries()) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.locator('#home-name').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), `${width}px`).toBeCloseTo(sizes[i]!, 1);
      }
    });
  }

  // tokens.css --measure at the 17px body: 38em is 46 to 55 Korean characters, 36em about 66 English ones
  for (const path of [gamePath, dataPath]) {
    for (const [lang, em] of [['ko', 38], ['en', 36]] as const) {
      const route = path('/projects/school-zone-blindspots/', lang);
      test(`${route}: the text keeps its measure, ${em}em, at 1440 and 1920px`, async ({ page }) => {
        for (const width of [1440, 1920]) {
          await openAt(page, route, width);
          expect((await box(page.locator('.sect + .sect .prose > p').first())).width, `${width}px`).toBeCloseTo(em * 17, 0);
        }
      });
    }
  }

  for (const [route, selector] of [['/game/research/cog-2026-engagement/', '[data-sheet]:visible'], ['/data/research/cog-2026-engagement/', '.paper']] as const) {
    test(`${route}: the abstract's sheet stays as wide as its text needs`, async ({ page }) => {
      await openAt(page, route, 1440);
      const sheet = page.locator(selector).first();
      const { width } = await box(sheet);
      for (const wide of [1920, 2560]) {
        await page.setViewportSize({ width: wide, height: 900 });
        expect(Math.abs((await box(sheet)).width - width), `${wide}px`).toBeLessThanOrEqual(16);
      }
    });
  }
});

test.describe('the works stand in full rows', () => {
  // The work without a page closes the library as a low line across it, so nobody takes it for a cover that does not open.
  for (const width of [1440, 1920]) {
    test(`/game/projects/ at ${width}px: three rows of three covers, then the work without a page`, async ({ page }) => {
      await openAt(page, gamePath('/projects/'), width);
      const grid = await box(page.locator('#project-grid'));
      const items = await page.locator('#project-grid > li').all();
      const boxes = await Promise.all(items.map(box));
      const rows = [...new Set(boxes.map((b) => Math.round(b.y)))].map((y) => boxes.filter((b) => Math.round(b.y) === y));
      expect(rows.map((row) => row.length)).toEqual([3, 3, 3, 1]);
      for (const row of rows) {
        expect(row[0]!.x, 'each row starts at the grid\'s left edge').toBeCloseTo(grid.x, 0);
        expect(row.at(-1)!.x + row.at(-1)!.width, 'and reaches its right edge').toBeCloseTo(grid.x + grid.width, 0);
      }
      expect(rows[3]![0]!.height, 'the last row is a line, not a cover').toBeLessThan(rows[0]![0]!.height / 2);
      const links = await Promise.all(items.map((item) => item.locator('a, button').count()));
      expect(links, 'one link on every cover, nothing to press on the line').toEqual([...Array<number>(9).fill(1), 0]);
    });
  }

  for (const width of [768, 1440, 1920]) {
    test(`/game/ at ${width}px: the library's covers in one row, one height, and the screen beside the notes opens the first`, async ({ page }) => {
      await openAt(page, gamePath('/'), width);
      const tiles = page.locator('#featured-projects .tile');
      await expect(tiles).toHaveCount(getVariant('game').orders.projectsOrder.length);
      const boxes = await Promise.all((await tiles.all()).map(box));
      expect(new Set(boxes.map((b) => Math.round(b.y))).size, 'one row').toBe(1);
      expect(Math.max(...boxes.map((b) => b.height)) - Math.min(...boxes.map((b) => b.height)), 'one height').toBeLessThanOrEqual(1);
      await expect(tiles.first()).toHaveAttribute('href', '/game/research/cog-2026-engagement/');
      await expect(page.locator('#research-highlight .pick__info a.btn--fill')).toHaveAttribute('href', '/game/research/cog-2026-engagement/');
    });
  }

  for (const width of [1440, 1920]) {
    test(`/data/ at ${width}px: the three works in one row, one height, up to the column's right edge`, async ({ page }) => {
      await openAt(page, dataPath('/'), width);
      const works = page.locator('#featured-projects .work');
      await expect(works).toHaveCount(3);
      const boxes = await Promise.all((await works.all()).map(box));
      expect(new Set(boxes.map((b) => Math.round(b.y))).size, 'one row').toBe(1);
      expect(Math.max(...boxes.map((b) => b.height)) - Math.min(...boxes.map((b) => b.height)), 'one height').toBeLessThanOrEqual(1);
      expect(boxes[2]!.x + boxes[2]!.width).toBeCloseTo((await columnOf(page, width)).right, 0);
      const hrefs = await works.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(hrefs).toEqual(['/data/projects/school-zone-blindspots/', '/data/projects/youth-startup-location/', '/data/projects/kickick-park/']);
    });
  }

  test('/en/data/ at 768px: no work is left beside an empty place: the first across the column, the other two side by side', async ({ page }) => {
    await openAt(page, dataPath('/', 'en'), 768, 1024);
    const line = await box(page.locator('#featured-projects .line'));
    const boxes = await Promise.all((await page.locator('#featured-projects .work').all()).map(box));
    expect(boxes).toHaveLength(3);
    expect(boxes[0]!.width).toBeCloseTo(line.width, 0);
    expect(Math.round(boxes[1]!.y)).toBe(Math.round(boxes[2]!.y));
    expect(boxes[2]!.x + boxes[2]!.width).toBeCloseTo(line.x + line.width, 0);
  });
});

test.describe('the Status window of the game home', () => {
  for (const lang of ['ko', 'en'] as const) {
    test(`${gamePath('/', lang)}: the filled button is the CV in the page's language, then GitHub, then the e-mail`, async ({ page }) => {
      await openAt(page, gamePath('/', lang), 1440);
      const links = page.locator('#hello .actions a');
      await expect(links).toHaveCount(3);
      const [cv, github, mail] = [links.nth(0), links.nth(1), links.nth(2)];
      await expect(cv).toHaveAccessibleName(t(lang, 'nav.cvResume'));
      await expect(cv).toHaveAttribute('href', DOCUMENTS[getVariant('game').documents.resume[lang]]);
      await expect(cv).toHaveAttribute('download');
      await expect(cv).toHaveClass(/\bbtn--fill\b/);
      await expect(github).toHaveAttribute('href', /^https:\/\/github\.com\//);
      await expect(mail).toHaveAttribute('href', /^mailto:/);
      const xs = await Promise.all([cv, github, mail].map(async (link) => (await box(link)).x));
      expect(xs, 'from left to right').toEqual(xs.toSorted((a, b) => a - b));
    });
  }
});

test.describe('the caption of a work\'s picture stands under it', () => {
  for (const [route, picture, caption] of [
    [gamePath('/projects/school-zone-blindspots/'), '.stage .stage__street', '.stage figcaption'],
    [dataPath('/projects/school-zone-blindspots/'), '.wall .frame', '.wall figcaption'],
  ] as const) {
    test(route, async ({ page }) => {
      await openAt(page, route, 1440);
      const [img, cap] = await Promise.all([picture, caption].map((selector) => box(page.locator(selector))));
      expect(cap!.y).toBeGreaterThanOrEqual(img!.y + img!.height - 1);
      expect(cap!.x, 'the caption starts inside the picture\'s width').toBeGreaterThanOrEqual(img!.x - 1);
      expect(cap!.x + cap!.width).toBeLessThanOrEqual(img!.x + img!.width + 1);
      await expect(page.locator(caption)).toHaveText(/\S/);
    });
  }
});
