// The bar at the top of both versions: its links stand at one place on every page, its phone menu is one column, and it has a
// ground of its own as soon as words run under it. That it stays one row at every width is in whole-words.spec.ts.
import { test, expect, builtRoutes, dataPath, gamePath, openAt } from './helpers';

const VERSIONS = [
  { variant: 'game', bar: '.hud-nav', home: gamePath },
  { variant: 'data', bar: '.data-nav', home: dataPath },
] as const;

for (const { variant, bar, home } of VERSIONS) {
  for (const lang of ['ko', 'en'] as const) {
    test(`${variant} ${lang}: the menu and the CV link stand where they stood on the page before`, async ({ page }) => {
      test.setTimeout(90_000);
      const routes = builtRoutes({ variant, lang });
      expect(routes.length).toBeGreaterThan(10);
      for (const width of [1024, 1440]) {
        const places = new Map<string, string[]>();
        for (const route of routes) {
          await openAt(page, route, width);
          const at = await page.locator(bar).evaluate((header, name) => {
            const [first, cv] = [header.querySelector(`.${name}__list a`)!, header.querySelector(`.${name}__cv`)!].map((el) => el.getBoundingClientRect());
            return `menu ${Math.round(first!.left)}, CV to ${Math.round(cv!.right)}`;
          }, bar.slice(1));
          places.set(at, [...(places.get(at) ?? []), route]);
        }
        expect(Object.fromEntries(places), `${width}px`).toEqual({ [[...places.keys()][0]!]: routes });
      }
    });

    test(`${variant} ${lang}: the phone menu is one column, the language and the other version in one quiet colour`, async ({ page }) => {
      await openAt(page, home('/records/', lang), 390, 844);
      await page.locator('[data-nav-toggle]').click();
      await expect(page.locator(`${bar}__panel`)).toBeVisible();
      const rows = await page.locator(`${bar}__panel a`).evaluateAll((links) => links.filter((a) => a.checkVisibility({ visibilityProperty: true })).map((a) => {
        const words = document.createRange();
        words.selectNodeContents(a);
        return { tool: a.closest('ul') === null, x: Math.round(words.getBoundingClientRect().left), color: getComputedStyle(a).color };
      }));
      expect(rows.length).toBeGreaterThan(4);
      expect(new Set(rows.map((row) => row.x)).size, 'where the words start').toBe(1);
      const tools = rows.filter((row) => row.tool);
      expect(tools).toHaveLength(2);
      expect(new Set(tools.map((row) => row.color)).size).toBe(1);
    });
  }

  test(`${variant}: over the picture of the home the bar has no ground; no words of the page ever run under it like that`, async ({ page }) => {
    for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]] as const) {
      await openAt(page, home('/'), width, height, { reducedMotion: true });
      const header = page.locator(bar);
      await expect(header).not.toHaveAttribute('data-ground', 'true');
      let grounded = 0;
      for (let y = 0; y <= 1.2 * height; y += 12) {
        // the bar hears of the scroll with the next frame
        await page.evaluate((top) => new Promise<void>((done) => {
          scrollTo({ top, behavior: 'instant' });
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }), y);
        const under = await header.evaluate((el) => {
          if (el.dataset.ground === 'true') return null;
          const foot = el.firstElementChild!.getBoundingClientRect().bottom;
          const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          const found: string[] = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const own = node.parentElement!;
            if (!node.textContent!.trim() || own.closest('.sr-only') || !own.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
            range.selectNodeContents(node);
            if ([...range.getClientRects()].some((r) => r.width > 1 && r.bottom > 2 && r.top < foot - 2)) found.push(node.textContent!.trim().slice(0, 30));
          }
          return found;
        });
        if (under === null) grounded += 1;
        else expect(under, `${width}px, scrolled ${y}: words under the bare bar`).toEqual([]);
      }
      expect(grounded, `${width}px: the bar has its ground further down`).toBeGreaterThan(10);
    }
  });
}
