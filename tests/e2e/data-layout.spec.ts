import type { Page } from '@playwright/test';
import { test, expect, basePathOf, builtRoutes, dataPath, horizontalOverflow, openAt, settle, NAV_HEIGHT } from './helpers';
import { NAV_HEIGHT_WIDE_PX } from '../../src/config';

// The museum's colours (src/styles/tokens.css): the wall, and the blue that marks the way on: the focus ring and the skip link.
const WALL = 'rgb(244, 243, 240)';
const BLUE = 'rgb(31, 58, 154)';

/** The general pages of the works, in both languages. */
const works = () => builtRoutes({ variant: 'data' }).filter((route) => /^\/projects\/[a-z0-9-]+\/$/.test(basePathOf(route).base));

test.describe('general pages use the museum layout', () => {
  for (const route of [dataPath('/'), dataPath('/records/', 'en')]) {
    test(`${route}: light scheme, the wall as ground, blue focus ring and skip link, its own bar and footer, no mono file`, async ({ page }) => {
      const fonts: string[] = [];
      page.on('request', (req) => { if (req.url().includes('/_astro/') && req.url().endsWith('.woff2')) fonts.push(req.url()); });
      await page.goto(route, { waitUntil: 'networkidle' });
      await settle(page);
      await expect(page.locator('html')).toHaveAttribute('data-variant', 'data');
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(WALL);
      await page.keyboard.press('Tab');
      const skip = page.locator('.skip-link');
      await expect(skip).toBeFocused();
      expect(await skip.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLUE);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => { const s = getComputedStyle(document.activeElement as Element); return `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`; })).toBe(`3px solid ${BLUE}`);
      expect(fonts.length, 'the page loads web fonts').toBeGreaterThan(0);
      expect(fonts.filter((url) => url.includes('jetbrains-mono'))).toEqual([]);
      await expect(page.locator('header.data-nav')).toHaveCount(1);
      await expect(page.locator('footer.data-footer')).toHaveCount(1);
      await expect(page.locator('.hud-nav, .site-footer')).toHaveCount(0);
    });
  }
});

test.describe('DataNav', () => {
  test('375px: the menu opens, traps Tab, closes on Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(dataPath('/records/'), { waitUntil: 'networkidle' });
    const toggle = page.locator('[data-data-nav] [data-nav-toggle]');
    await toggle.click();
    await expect(page.locator('[data-data-nav]')).toHaveAttribute('data-open', 'true');
    await expect(page.locator('#data-menu')).toBeVisible();
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => (document.activeElement as Element).closest('[data-data-nav]') !== null)).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-data-nav]')).toHaveAttribute('data-open', 'false');
    await expect(toggle).toBeFocused();
  });

  // A link to a part of a page stops this far under the top of the window, so a taller bar would lie on the heading.
  test('the bar stays on one line: as tall as the pages leave room for, at 320px and at 960px', async ({ page }) => {
    for (const [width, height] of [[320, NAV_HEIGHT], [960, NAV_HEIGHT_WIDE_PX]] as const) {
      for (const route of [dataPath('/'), dataPath('/', 'en')]) {
        await openAt(page, route, width, 640);
        expect(await page.locator('.data-nav__bar').evaluate((el) => el.getBoundingClientRect().height), `${route} @${width}`).toBe(height);
      }
    }
  });

  test('the version switch goes to the same part of the same page of the game version, and is not remembered', async ({ page }) => {
    await page.goto(`${dataPath('/records/')}#skills`, { waitUntil: 'networkidle' });
    await page.locator('.data-nav__tools [data-switch-variant="game"]').click();
    await expect(page).toHaveURL(/\/game\/records\/#skills$/);
    expect(await page.evaluate(() => localStorage.getItem('sb:variant'))).toBeNull();
  });
});

// The menu's scrolling at 320×256 and its toggle's stable width are checked in responsive.spec.ts, which also runs on the
// phone projects; this spec runs on the desktop project only (playwright.config.ts testMatch).

test.describe('the works’ pages on phones', () => {
  test('320px: wide tables and code scroll inside their own box, never the page', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const routes = works();
    expect(routes.length, 'general work pages').toBeGreaterThan(0);
    let tables = 0;
    for (const route of routes) {
      await page.goto(route);
      await settle(page);
      const text = page.locator('main .prose');
      expect(await text.count(), `${route}: running text`).toBeGreaterThan(0);
      const boxes = await text.locator('.prose-table, pre').evaluateAll((els) => els.map((el) => getComputedStyle(el).overflowX));
      expect(boxes.filter((overflow) => overflow !== 'auto'), `${route}: a table or code box that does not scroll`).toEqual([]);
      tables += await text.locator('.prose-table').count();
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, `${route}: ${o.offenders.join(', ')}`).toBeLessThanOrEqual(o.width);
    }
    expect(tables, 'at least one general work page has a Markdown table').toBeGreaterThan(0);
    // No automatic hyphenation in table cells: Chromium on Linux splits syllables wrongly.
    await page.goto(dataPath('/projects/youth-startup-location/', 'en'));
    expect(await page.locator('main .prose td').first().evaluate((el) => getComputedStyle(el).hyphens)).toBe('manual');
  });

  test('320 to 390: a work’s title breaks between words, never inside one', async ({ page }) => {
    const routes = works();
    expect(routes.length).toBeGreaterThan(0);
    for (const route of routes) {
      await page.goto(route);
      await settle(page);
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const title = await page.locator('main h1').evaluate((h1) => {
          const words: string[] = [];
          const broken: string[] = [];
          const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
            for (const word of node.data.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              words.push(word[0]);
              if (new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size > 1) broken.push(word[0]);
            }
          }
          return { words: words.length, broken };
        });
        expect(title.words, `${route}: the title has words`).toBeGreaterThan(0);
        expect(title.broken, `${route} @${width}`).toEqual([]);
      }
    }
  });
});

test.describe('the columns of a page', () => {
  // A room's painted name stands at the start of its page and the lead beside it, or under it where there is no room.
  for (const lang of ['ko', 'en'] as const) {
    test(`${lang}: a room's name and its lead never meet and stay inside the page, 320 to 1440`, async ({ page }) => {
      for (const base of ['/projects/', '/research/', '/records/']) {
        await openAt(page, dataPath(base, lang), 1280);
        await expect(page.locator('main h1')).toHaveCount(1);
        for (const width of [320, 375, 768, 959, 960, 1280, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          const head = await page.evaluate(() => {
            const box = (selector: string) => document.querySelector(`main ${selector}`)!.getBoundingClientRect();
            const [title, name, lead] = [box('h1'), box('h1 > span'), box('.rhead__say')];
            return { beside: lead.left > name.right, under: lead.top >= title.bottom, inside: Math.max(name.right, lead.right) <= document.body.clientWidth, overflows: document.documentElement.scrollWidth > document.documentElement.clientWidth };
          });
          expect(head, `${dataPath(base, lang)} @${width}`).toEqual({ beside: width >= 960, under: width < 960, inside: true, overflows: false });
        }
      }
    });
  }

  test('1280: on every page the headings of the rows stand in one column and what they head in the next', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    let checked = 0;
    for (const route of builtRoutes({ variant: 'data' })) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const rows = await page.locator('main .sect').evaluateAll((sects) =>
        sects.map((sect) => {
          const [head, body] = [sect.children[0]!.getBoundingClientRect(), sect.children[1]!.getBoundingClientRect()];
          return { head: Math.round(head.left), end: Math.round(head.right), body: Math.round(body.left) };
        }),
      );
      if (rows.length === 0) continue;
      checked += 1;
      const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
      expect(spread(rows.map((row) => row.head)), `${route}: headings at ${rows.map((row) => row.head)}`).toBeLessThanOrEqual(1);
      expect(spread(rows.map((row) => row.body)), `${route}: rows at ${rows.map((row) => row.body)}`).toBeLessThanOrEqual(1);
      for (const row of rows) expect(row.body, `${route}: a row starts right of its heading`).toBeGreaterThan(row.end);
    }
    expect(checked).toBeGreaterThanOrEqual(12);
  });
});

/** Texts of <main> that are laid out but not fully there: something above them is still transparent. */
const faded = (page: Page) =>
  page.evaluate(() => {
    let texts = 0;
    const found: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!;
      if (!node.textContent!.trim() || !el.checkVisibility({ visibilityProperty: true })) continue;
      texts += 1;
      for (let at: Element | null = el; at; at = at.parentElement) if (getComputedStyle(at).opacity !== '1') { found.push(node.textContent!.trim().slice(0, 40)); break; }
    }
    return { texts, found };
  });

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? 'at load' : 'without JavaScript', () => {
    test.use({ javaScriptEnabled });

    test('no text of a general page waits for a scroll or a script to be read', async ({ page }) => {
      for (const base of ['/', '/projects/', '/research/', '/records/', '/projects/school-zone-blindspots/', '/research/cog-2026-engagement/']) {
        await page.goto(dataPath(base), { waitUntil: 'networkidle' });
        const { texts, found } = await faded(page);
        expect(texts, `${base}: texts found`).toBeGreaterThan(20);
        expect(found, base).toEqual([]);
      }
    });
  });
}
