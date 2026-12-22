import type { Page } from '@playwright/test';
import { test, expect, NAV_HEIGHT, gamePath, settle } from './helpers';
import { allRoutes, anchorsFor, parseRoute } from '../../src/lib/routes';
import type { Lang } from '../../src/i18n/ui';
import { resolveIdentity } from '../../src/variants';
import { gameVariant } from '../../src/variants/game';
import { loadFactSource } from '../helpers/fact-source';

const LANGS: Lang[] = ['ko', 'en'];

/** Viewport position of #id and the bottom edge of the sticky HUD nav; null when #id does not exist. */
async function landing(page: Page, id: string) {
  return page.evaluate((targetId) => {
    const el = document.getElementById(targetId);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const nav = document.querySelector('.hud-nav, .data-nav');
    return {
      top: rect.top,
      height: rect.height,
      navBottom: nav ? nav.getBoundingClientRect().bottom : 0,
      innerHeight: window.innerHeight,
    };
  }, id);
}

test.describe('every anchor of every route exists and sits below the sticky nav', () => {
  for (const path of allRoutes()) {
    const info = parseRoute(path)!;
    const ids = anchorsFor(info.base, info.variant);
    if (ids.length === 0) continue;
    test(path, async ({ page }) => {
      // One full page load per id (/game/records/ has 11): about 11 s locally, so a slower CI runner would hit the 30 s default.
      test.setTimeout(120_000);
      for (const id of ids) {
        // The query string forces a real page load per id; a hash-only change would be a same-document jump.
        const response = await page.goto(`${path}?anchor=${id}#${id}`, { waitUntil: 'load' });
        expect(response?.status(), path).toBe(200);
        await settle(page);
        const box = await landing(page, id);
        expect(box, `${path}#${id} exists`).not.toBeNull();
        expect(box!.height, `${path}#${id} is rendered`).toBeGreaterThan(0);
        expect(box!.top, `${path}#${id} is not hidden under the sticky nav`).toBeGreaterThanOrEqual(
          Math.max(NAV_HEIGHT, box!.navBottom) - 1,
        );
        expect(box!.top, `${path}#${id} is inside the viewport`).toBeLessThan(box!.innerHeight);
      }
    });
  }
});

test.describe('/game/records/ and /en/game/records/ show the tagline', () => {
  const facts = loadFactSource();
  for (const lang of LANGS) {
    test(lang, async ({ page }) => {
      const response = await page.goto(gamePath('/records/', lang));
      expect(response?.status()).toBe(200);
      await expect(page.locator('#profile')).toContainText(resolveIdentity(gameVariant, lang, facts).tagline);
    });
  }
});

// A figure reached through the body's "그림 N" link shows which one is meant: a line under its number, in the version's colour.
for (const variant of ['game', 'data'] as const) {
  test(`${variant}: a "그림 N" link brings the figure into view and underlines its number, no other's`, async ({ page }) => {
    await page.goto(`/${variant}/projects/school-zone-blindspots/`, { waitUntil: 'load' });
    await settle(page);
    /** The number of each figure and the colour of the line under it ('none' without one). */
    const lines = () => page.locator('main .fig[id]').evaluateAll((figures) => Object.fromEntries(figures.map((figure) => {
      const mark = getComputedStyle(figure.querySelector('figcaption b')!).boxShadow;
      return [figure.id, mark === 'none' ? mark : /rgba?\([^)]*\)/.exec(mark)![0]];
    })));
    const colour = await page.evaluate((name) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${name})`;
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, variant === 'game' ? '--accent' : '--ed-yellow');
    const idle = await lines();
    expect(Object.keys(idle).length).toBeGreaterThan(2);
    expect(new Set(Object.values(idle))).toEqual(new Set(['none']));
    await page.locator('main a[href="#figure-2"]').first().click();
    await expect(page).toHaveURL(/#figure-2$/);
    expect(await lines()).toEqual({ ...idle, 'figure-2': colour });
    const box = (await landing(page, 'figure-2'))!;
    expect(box.top, 'not under the bar').toBeGreaterThanOrEqual(box.navBottom - 1);
    expect(box.top, 'in view').toBeLessThan(box.innerHeight);
  });
}
