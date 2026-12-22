// The library's covers answer the pointer: the picture rises a little and its line turns yellow, while the words under it
// stay where they are. Reduced motion keeps only the line, touch never lifts, and no other picture of the game version moves.
import { test, expect, openAt } from './helpers';
import type { Locator, Page } from '@playwright/test';

const YELLOW = 'rgb(255, 230, 0)';
const WHITE = 'rgb(255, 255, 255)';
const LIFT_REM = 0.35;

const covers = (page: Page): Locator => page.locator('#project-grid .cover');
const picture = (cover: Locator): Locator => cover.locator('.cover__pic');

/** How far the picture has moved, in CSS px, once its transitions are over: 'none' is no transform at all. */
const moved = (el: Locator): Promise<'none' | [number, number]> =>
  el.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((a) => a.finished));
    const { transform } = getComputedStyle(node);
    if (transform === 'none') return 'none';
    const m = new DOMMatrix(transform);
    if (m.a !== 1 || m.b !== 0 || m.c !== 0 || m.d !== 1) throw new Error(`the picture is turned or scaled: ${transform}`);
    return [m.e, m.f] as [number, number];
  });

const line = (el: Locator): Promise<string> => el.evaluate((node) => getComputedStyle(node).outlineColor);

/** The layout boxes of the picture and of every line of words, inside the cover. */
const layout = (cover: Locator): Promise<string[]> =>
  cover.evaluate((node) => ([...node.children] as HTMLElement[]).map((el) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(',')));

test.describe('pictures under the pointer', () => {
  for (const width of [1280, 1440, 1068, 768]) {
    test(`at ${width}px every cover rises by ${LIFT_REM}rem with a yellow line, its words stay, and the risen picture + 4 px meets no text`, async ({ page }) => {
      for (const route of ['/game/projects/', '/en/game/projects/']) {
        await openAt(page, route, width);
        const lift = LIFT_REM * (await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)));
        const count = await covers(page).count();
        expect(count, route).toBeGreaterThan(6);
        for (let i = 0; i < count; i++) {
          const cover = covers(page).nth(i);
          const label = `${route} cover ${i + 1}`;
          await cover.scrollIntoViewIfNeeded();
          const before = await layout(cover);
          await cover.hover();
          const [x, y] = (await moved(picture(cover))) as [number, number];
          expect(x, `${label}: straight up`).toBe(0);
          expect(Math.abs(y + lift), `${label}: moved ${y}px, meant to rise ${lift}px`).toBeLessThanOrEqual(0.05);
          expect(await line(picture(cover)), label).toBe(YELLOW);
          expect(await layout(cover), `${label}: the layout`).toEqual(before);
          const met = await picture(cover).evaluate((node) => {
            const pad = 4;
            const r = node.getBoundingClientRect();
            const out: string[] = [];
            const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
            for (let text = walker.nextNode(); text; text = walker.nextNode()) {
              const parent = text.parentElement!;
              if (!text.textContent!.trim() || node.contains(text) || parent.closest('.sr-only') || !parent.checkVisibility({ visibilityProperty: true })) continue;
              const range = document.createRange();
              range.selectNodeContents(text);
              for (const q of range.getClientRects()) {
                if (q.width > 0 && q.left < r.right + pad && r.left - pad < q.right && q.top < r.bottom + pad && r.top - pad < q.bottom) out.push(text.textContent!.trim().slice(0, 24));
              }
            }
            return out;
          });
          expect(met, `${label}: words under the risen picture`).toEqual([]);
          await page.mouse.move(2, 2);
        }
      }
    });
  }

  test('keyboard focus rings the whole picture in the page\'s white and does not lift it', async ({ page }) => {
    await openAt(page, '/game/projects/', 1280);
    const cover = covers(page).first();
    expect(await line(picture(cover)), 'no line at rest').toBe('rgba(0, 0, 0, 0)');
    await page.keyboard.press('Tab');
    await cover.locator('.cover__link').focus();
    // moved() waits for the transitions, so the ring is read in its final colour
    expect(await moved(picture(cover))).toBe('none');
    const ring = await picture(cover).evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.outlineOffset];
    });
    expect(ring).toEqual(['solid', '3px', WHITE, '3px']);
  });

  for (const path of ['the system setting', 'the switch of the site'] as const) {
    test(`reduced motion by ${path}: the picture stays, the yellow line remains`, async ({ page }) => {
      if (path === 'the switch of the site') await page.addInitScript(() => localStorage.setItem('sb:motion', 'off'));
      await openAt(page, '/game/projects/', 1280, 900, { reducedMotion: path === 'the system setting' });
      if (path === 'the switch of the site') await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
      const cover = covers(page).first();
      await cover.hover();
      expect(await moved(picture(cover))).toBe('none');
      await expect.poll(() => line(picture(cover))).toBe(YELLOW);
    });
  }

  test('touch (390px): a press never lifts the picture', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/game/projects/', { waitUntil: 'networkidle' });
    const pic = picture(covers(page).first());
    await pic.scrollIntoViewIfNeeded();
    const b = (await pic.boundingBox())!;
    const client = await context.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await page.waitForTimeout(300);
    expect(await moved(pic)).toBe('none');
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await context.close();
  });

  test('the figures of an article, the picture of a work and the ID photo do not move under the pointer', async ({ page }) => {
    for (const [route, selector, least] of [
      ['/game/projects/school-zone-blindspots/', 'article.work figure img', 4],
      ['/game/research/cog-2026-engagement/', '.stage .screen__face img', 1],
      ['/game/research/', 'main figure img', 2],
      ['/game/records/', '#profile img', 1],
    ] as const) {
      await openAt(page, route, 1280);
      const pictures = page.locator(selector);
      const count = await pictures.count();
      expect(count, `${route} ${selector}`).toBeGreaterThanOrEqual(least);
      for (let i = 0; i < count; i++) {
        const el = pictures.nth(i);
        await el.scrollIntoViewIfNeeded();
        await el.hover({ force: true });
        await page.waitForTimeout(300);
        expect(await moved(el), `${route} ${selector} ${i + 1}`).toBe('none');
      }
    }
  });
});
