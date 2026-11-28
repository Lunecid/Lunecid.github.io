import { test, expect, horizontalOverflow, settle, textBelow12px } from './helpers';

const GAME = '[data-choose-variant="game"]';
const DATA = '[data-choose-variant="data"]';
const box = (page: import('@playwright/test').Page, sel: string) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

test.describe('chooser (P2-10 intents on the MO-23 desk, Review Focus 4)', () => {
  // owner 2026-11-28 (named change; was "the printout lies over the game cover"): side by side, the game file first
  test('MO-23: the two files lie side by side (stacked on a phone, the tablet on top); ←/→ move between the two version links; Tab goes game → data', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await settle(page);
    const [g, d] = [await box(page, '.file--game'), await box(page, '.file--data')];
    expect(d.left).toBeGreaterThanOrEqual(g.right); // the printout right of the tablet
    expect(d.top).toBeLessThan(g.bottom); // in one row
    expect(d.bottom).toBeGreaterThan(g.top);
    await page.locator(GAME).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator(DATA)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator(GAME)).toBeFocused();
    await page.keyboard.press('Tab'); // the general file's résumé link
    await expect(page.locator('.file--data .pr__cv')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(DATA)).toBeFocused();

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator(DATA)).toBeFocused(); // focus survives the re-flow
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator(GAME)).toBeFocused();
    const [g2, d2] = [await box(page, '.file--game'), await box(page, '.file--data')];
    expect(d2.top).toBeGreaterThanOrEqual(g2.bottom); // phone: the printout below the tablet
    expect(Math.abs(d2.left - g2.left)).toBeLessThan(12); // one column
  });

  test('Enter follows the focused side (not remembered since 2026-10-07)', async ({ page }) => {
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await page.locator(DATA).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/data\/$/);
    expect(await page.evaluate(() => localStorage.getItem('sb:variant'))).toBeNull();
  });

  test('with a stored choice, the language switch keeps ?choose and the other chooser stays (spec §5.5)', async ({ page }) => {
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.setItem('sb:variant', 'data'));
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await page.locator('header a[hreflang]').click();
    await expect(page).toHaveURL(/\/en\/\?choose$/);
    await expect(page.locator('[data-chooser]')).toBeVisible();
  });

  // owner 2026-11-28 (named change; replaces MO-24's reveal, which had replaced the P2-10 "hover widens a side" test): the
  // files lie side by side, so hover and focus move neither, with full or reduced motion
  test('hover and focus move neither file (full and reduced motion)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      await page.emulateMedia({ reducedMotion });
      await page.goto('/?choose', { waitUntil: 'networkidle' });
      await settle(page);
      const before = await box(page, '.file--data');
      const g = await box(page, '.file--game');
      await page.mouse.move(g.left + 30, g.top + 120);
      await page.waitForTimeout(520);
      expect(await box(page, '.file--data'), reducedMotion).toEqual(before);
      await page.locator(GAME).focus();
      await page.waitForTimeout(300);
      expect(await box(page, '.file--data'), reducedMotion).toEqual(before);
      expect(await page.locator('.file--data').evaluate((el) => getComputedStyle(el).opacity), reducedMotion).toBe('1');
    }
  });

  for (const width of [320, 375, 768, 1440]) {
    test(`${width}px: no horizontal scroll, no text below 12px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/?choose', '/en/?choose']) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const result = await horizontalOverflow(page);
        expect(result.scrollWidth, `${route}: ${result.offenders.join(', ')}`).toBeLessThanOrEqual(result.width);
        expect(await textBelow12px(page), route).toEqual([]);
      }
    });
  }

  test('2560px at DPR 1.5: no horizontal scroll', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1.5 });
    const page = await context.newPage();
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    const result = await horizontalOverflow(page);
    expect(result.scrollWidth, result.offenders.join(', ')).toBeLessThanOrEqual(result.width);
    await context.close();
  });

  test('without JavaScript both sides are plain links', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator(GAME)).toHaveAttribute('href', '/game/');
    await expect(page.locator(DATA)).toHaveAttribute('href', '/data/');
    await expect(page.locator(DATA)).toBeVisible();
    await expect(page.locator(GAME)).toHaveAttribute('aria-labelledby', 'file-game-title file-game-cta');
    await expect(page.locator(DATA)).toHaveAttribute('aria-labelledby', 'file-data-title file-data-cta');
    await context.close();
  });

  test('only the paint tiles as images, only sans preloads, and the header shows the language switch only', async ({ page }) => {
    const images: string[] = [];
    page.on('request', (r) => { if (r.resourceType() === 'image' && !/favicon|apple-touch-icon/.test(r.url())) images.push(r.url()); });
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    // named change (late-LCP fix): the only images are the printout's pre-rendered paint tiles, at this screen's scale
    expect(images.map((u) => /\/_astro\/([a-z-]+?)(-2x)?\.[\w-]+\.webp$/.exec(u)?.[1] ?? u).sort()).toEqual(['paint-bv', 'paint-rh', 'paint-yh', 'paint-yv', 'paper-formation']);
    const preloads = await page.locator('link[rel="preload"]').evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
    expect(preloads.every((href) => /sb-sans/.test(href))).toBe(true);
    expect(preloads.some((href) => /jetbrains|anton|cover|serif/i.test(href)), 'MO-23: mono and Anton are not preloaded').toBe(false);
    await expect(page.locator('header a[hreflang]')).toHaveCount(1);
    await expect(page.locator('header a[href="/"]')).toHaveCount(0);
  });
});
