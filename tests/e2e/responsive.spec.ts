import { test, expect, NAV_HEIGHT, basePathOf, box, builtRoutes, dataPath, gamePath, horizontalOverflow, openAt, settle, textBelow12px, textOffScreen } from './helpers';
import { ACCOUNTS_ORIGIN } from './ports';
import { DOCUMENTS } from '../../src/config';
import { getVariant } from '../../src/variants';

// The checks read the same loaded page, so each route is navigated once; all but the last are soft so a route reports every failure.
// The statistics page is read with the test build's numbers too: the most visits on the last day, at the chart's edge.
test.describe('every route: no horizontal overflow, no text off the screen, no rendered text below 12px', () => {
  for (const route of [...builtRoutes(), `${ACCOUNTS_ORIGIN}/stats/`]) {
    test(route, async ({ page }) => {
      await page.goto(route, { waitUntil: 'networkidle' });
      await settle(page);
      const result = await horizontalOverflow(page);
      expect.soft(result.scrollWidth, `${route} scrolls sideways; widest elements: ${result.offenders.join(', ')}`).toBeLessThanOrEqual(result.width);
      expect.soft(await textOffScreen(page), `${route}: text cut off at the edge of the screen`).toEqual([]);
      expect(await textBelow12px(page), `${route}: text rendered below 12px`).toEqual([]);
    });
  }
});

const HOMES = [gamePath('/'), gamePath('/', 'en'), dataPath('/'), dataPath('/', 'en')];

test.describe('name, CV link and a way into the first work within two screens', () => {
  for (const route of HOMES) {
    test(route, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === 'mobile-320', 'the two-screen rule is asserted at 375 px and wider');
      const { lang, variant } = basePathOf(route);
      const cv = DOCUMENTS[getVariant(variant!).documents.resume[lang]];
      await page.goto(route, { waitUntil: 'networkidle' });
      await settle(page);
      const limit = 2 * page.viewportSize()!.height;
      // the first CV link of the page is the bar's; the first way into a work is the big screen's button or a cover of the
      // library on the game home, and a framed picture on the general one
      for (const [what, selector] of [['name', '#home-name'], ['CV link', `a[href="${cv}"]`], ['link to a work', '#featured-projects :is(.pick__info a, a.tile, .work a)']] as const) {
        const tops = await page.locator(selector).filter({ visible: true }).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top + window.scrollY));
        expect(tops.length, `${what}: on the page`).toBeGreaterThan(0);
        expect(Math.min(...tops), `${what}: top`).toBeLessThan(limit);
      }
    });
  }
});

// The two bars hold their links in a menu below 60rem. It is checked here because this spec runs on the phone projects.
const MENUS = [{ path: gamePath, menu: '#hud-menu' }, { path: dataPath, menu: '#data-menu' }] as const;

test.describe('phone menu: every link can be reached on a short screen, and the page behind stays put', () => {
  for (const { path, menu } of MENUS) {
    for (const route of [path('/records/'), path('/records/', 'en')]) {
      for (const height of [256, 200]) {
        test(`${route} at 320×${height}`, async ({ page }, testInfo) => {
          test.skip(!testInfo.project.name.startsWith('mobile'), 'checked with a phone\'s viewport and touch');
          await openAt(page, route, 320, height);
          const toggle = page.locator('[data-nav-toggle]');
          await toggle.click();
          await expect(toggle).toHaveAttribute('aria-expanded', 'true');

          const panel = page.locator(menu);
          const { scrollHeight, clientHeight } = await panel.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
          expect(scrollHeight, 'the menu is taller than the screen').toBeGreaterThan(clientHeight);
          const links = await panel.locator('a').all();
          expect(links.length, 'the pages, the other language and the other version').toBeGreaterThanOrEqual(5);
          for (const link of links) {
            await link.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
            await expect(link).toBeInViewport({ ratio: 1 });
          }
          expect(await page.evaluate(() => window.scrollY), 'the page does not scroll').toBe(0);
        });
      }
    }
  }
});

test.describe('phone menu: opening it moves nothing in the bar, which stays one row', () => {
  for (const route of HOMES) {
    test(route, async ({ page }, testInfo) => {
      test.skip(!testInfo.project.name.startsWith('mobile'), 'checked with a phone\'s viewport and touch');
      // 305 is what a 320px window leaves beside a classic scrollbar
      for (const width of [305, 320, 375, 390]) {
        await openAt(page, route, width, 720);
        const toggle = page.locator('[data-nav-toggle]');
        const bar = page.locator('[class$="-nav__bar"]');
        const before = await box(toggle);
        expect((await box(bar)).height, `${width}px: one row`).toBe(NAV_HEIGHT);
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(await box(toggle), `${width}px: the toggle keeps its place and size`).toEqual(before);
        expect((await box(bar)).height, `${width}px: one row with the menu open`).toBe(NAV_HEIGHT);
      }
    });
  }
});
