import type { Page } from '@playwright/test';
import { test, expect } from './helpers';

// The type tokens are rem, so the browser's default font size scales the text. The larger default is set the way a reader
// sets it: Chromium's own default-font-size preference (Settings > Appearance > Font size), through the DevTools
// protocol's Page.setFontSizes on the page's target before navigation. An injected `html { font-size }` would be the
// page's own style, not the browser's setting.

const ROUTES = ['/game/', '/data/', '/game/records/', '/data/records/', '/privacy/'];
// [window at the 16px default, window at 32px]: the breakpoints follow the browser's font size too, so in a window twice as
// wide the page has the same layout, and every text in it, not only the body text, must be twice as large.
const WINDOWS = [[640, 1280], [375, 750]] as const;

async function withDefaultFontSize(page: Page, px: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: px, fixed: Math.round((px * 13) / 16) } });
}

async function open(page: Page, route: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/** Font sizes (px) of the root, the body and every element in <main> that holds text of its own, in document order. */
async function sizes(page: Page): Promise<{ root: number; body: number; text: { label: string; px: number }[] }> {
  return page.evaluate(() => {
    const px = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
    const els = [...document.querySelectorAll('main :not(script, style)')].filter((el) =>
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== ''),
    );
    return { root: px(document.documentElement), body: px(document.body), text: els.map((el) => ({ label: `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`, px: px(el) })) };
  });
}

for (const [usual, large] of WINDOWS) {
  for (const route of ROUTES) {
    test(`every text doubles with a 32px browser default font (${route} at ${large}px)`, async ({ page }) => {
      await open(page, route, usual);
      const normal = await sizes(page);
      expect(normal.root, 'the 16px default').toBe(16);
      expect(normal.body, 'body text is --fs-body, 17px at the default').toBe(17);
      expect(normal.text.length, `${route} has text in <main>`).toBeGreaterThan(20);

      await withDefaultFontSize(page, 32);
      await open(page, route, large);
      const doubled = await sizes(page);
      expect(doubled.root, 'the browser default font size took effect').toBe(32);
      expect(doubled.body).toBe(34);
      expect(doubled.text.map(({ label }) => label), 'the same page').toEqual(normal.text.map(({ label }) => label));
      const wrong = normal.text.flatMap(({ label, px }, i) => (Math.abs(doubled.text[i]!.px - 2 * px) > 0.1 ? [`${label} ${px}px → ${doubled.text[i]!.px}px`] : []));
      expect(wrong).toEqual([]);
    });
  }
}
