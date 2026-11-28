// The chooser desk (motion plan amendment 2026-10-05, chooser v6.4 approved; owner 2026-11-28: the two files weigh the
// same): the game file's cyber cover on a tablet and the general file's white art-paper printout tilted beside it (below
// it on a phone), never one over the other; each file is its version's link plus that version's résumé link. MO-23: the
// static desk at rest.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, horizontalOverflow, textBelow12px, expectNoAxeViolations, openAt, settle } from './helpers';

const GAME = 'a[data-choose-variant="game"]';
const DATA = 'a[data-choose-variant="data"]';
const GAME_WORDS = /PLAYER|PATCH NOTES|SELECT YOUR|GAME OVER|\bMODE\b|\[\s*■?\s*\]|QUEST LOG|INVENTORY|ACHIEVEMENT|CONTINUE\?|\bGAME\b|게임/;

const rectOf = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
/** The file (game | data | null) that owns the topmost element at a viewport point. */
const fileAt = (page: Page, x: number, y: number) =>
  page.evaluate(([px, py]) => {
    const el = document.elementFromPoint(px!, py!);
    const file = el?.closest('.file');
    return file ? (file.classList.contains('file--game') ? 'game' : 'data') : null;
  }, [x, y]);

test.describe('MO-23: the static desk', () => {
  // MO-33 (named change): the game palette on the chooser: the page is the game black, the game file's ring yellow
  test('dark HUD page: color-scheme dark, body --hud-bg, focus ring yellow round the game file and --pr-focus on the printout', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 10, 11)');
    await page.locator('.file--game .cv__cv').focus();
    await page.keyboard.press('Tab'); // keyboard focus, so :focus-visible applies
    await expect(page.locator(GAME)).toBeFocused();
    const gameRing = await page.locator('.file--game .dev__body').evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineColor]);
    expect(gameRing).toEqual(['solid', 'rgb(255, 230, 0)']);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator(DATA)).toBeFocused();
    const dataRing = await page.locator('.file--data > .face').evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineColor]);
    expect(dataRing).toEqual(['solid', 'rgb(20, 20, 20)']);
    // owner 2026-11-28: a résumé link rings itself, never its whole file (the file's ring means its version link)
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.file--data .pr__cv')).toBeFocused();
    expect(await page.locator('.file--data > .face').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
    expect(await page.locator('.file--data .pr__cv').evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineColor])).toEqual(['solid', 'rgb(20, 20, 20)']);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.file--game .cv__cv')).toBeFocused();
    expect(await page.locator('.file--game .dev__body').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
    expect(await page.locator('.file--game .cv__cv').evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineColor])).toEqual(['solid', 'rgb(255, 230, 0)']);
  });

  // owner 2026-11-28 (named change; replaces "the printout lies over the game cover"): side by side, never one over the other
  test('at rest the two files never overlap: side by side from 734 px (the tablet left), stacked below it (the tablet on top); each file owns its title and its links', async ({ page }) => {
    for (const [w, h] of [[320, 640], [375, 812], [768, 1024], [1024, 768], [1280, 800], [2560, 1440]] as const) {
      await openAt(page, '/?choose', w, h);
      const dev = await rectOf(page, '.file--game .dev__body');
      const sheet = await rectOf(page, '.file--data > .face'); // the turned sheet's bounds
      if (w >= 734) {
        expect(sheet.left, `@${w}: the printout right of the tablet`).toBeGreaterThan(dev.right + 8);
        expect(sheet.top < dev.bottom && sheet.bottom > dev.top, `@${w}: in one row`).toBe(true);
      } else {
        expect(sheet.top, `@${w}: the printout below the tablet`).toBeGreaterThan(dev.bottom + 8);
      }
      // the topmost element at each title and each link belongs to its own file
      for (const [sel, file] of [['#file-game-title', 'game'], ['.file--game .cv__cv', 'game'], ['.file--game .cta__face', 'game'], ['#file-data-title', 'data'], ['.file--data .pr__cv', 'data'], ['.file--data .cta__face', 'data']] as const) {
        await page.locator(sel).scrollIntoViewIfNeeded();
        const r = await rectOf(page, sel);
        expect(await fileAt(page, r.left + r.width / 2, r.top + r.height / 2), `${sel} @${w}`).toBe(file);
      }
    }
  });

  // MO-40 (named change): the mute button beside the caption comes between the language switch and the desk
  // owner 2026-11-28 (named change): the game file first, each file its résumé link, then its version link
  test('Tab order: the game résumé and the game link, then the general résumé and the general link', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.locator('header a[hreflang]').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-sound-toggle]')).toBeFocused();
    for (const sel of ['.file--game .cv__cv', GAME, '.file--data .pr__cv', DATA]) {
      await page.keyboard.press('Tab');
      await expect(page.locator(sel)).toBeFocused();
    }
  });

  test('a click anywhere on the printout follows its link at once (not remembered since 2026-10-07)', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    const banner = await rectOf(page, '.file--data .pr__disp');
    await page.mouse.click(banner.left + banner.width / 2, banner.top + banner.height / 2);
    await expect(page).toHaveURL(/\/data\/$/);
    expect(await page.evaluate(() => localStorage.getItem('sb:variant'))).toBeNull();
  });

  for (const width of [320, 375, 768, 1280, 1440]) {
    test(`no horizontal scroll and no text below 12px at ${width} (ko, en, ?choose)`, async ({ page }) => {
      for (const route of ['/?choose', '/en/?choose']) {
        await openAt(page, route, width, 900);
        const result = await horizontalOverflow(page);
        expect(result.scrollWidth, `${route}: ${result.offenders.join(', ')}`).toBeLessThanOrEqual(result.width);
        expect(await textBelow12px(page), route).toEqual([]);
      }
    });
  }

  test('2560 at DPR 1.5', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1.5 });
    const page = await context.newPage();
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    const result = await horizontalOverflow(page);
    expect(result.scrollWidth, result.offenders.join(', ')).toBeLessThanOrEqual(result.width);
    const d = await rectOf(page, '.file--data');
    expect(d.width, 'the printout keeps its cap').toBeLessThanOrEqual(724);
    await context.close();
  });

  test('1280×800: both CTAs inside the first viewport', async ({ page }) => {
    for (const route of ['/?choose', '/en/?choose']) {
      await openAt(page, route, 1280, 800);
      for (const sel of ['.file--data .cta__face', '.file--game .cta__face']) {
        const r = await rectOf(page, sel);
        expect(r.bottom, `${route} ${sel}`).toBeLessThanOrEqual(800);
        expect(r.top, `${route} ${sel}`).toBeGreaterThan(0);
      }
    }
  });

  test('axe clean at 375 and 1280', async ({ page }) => {
    for (const width of [375, 1280]) {
      for (const route of ['/?choose', '/en/?choose']) {
        await openAt(page, route, width, 900);
        await expectNoAxeViolations(page, `${route} @${width}`);
      }
    }
  });

  test('forced colors: 1px CanvasText frame on both files; text visible', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await openAt(page, '/?choose', 1280, 800);
    for (const sel of ['.file--game .dev__body', '.file--data > .face']) { // MO-34 (named): the game file's frame is the device
      const frame = await page.locator(sel).evaluate((el) => {
        const s = getComputedStyle(el);
        return { w: s.borderTopWidth, style: s.borderTopStyle, color: s.borderTopColor, text: s.color };
      });
      expect(frame.w, sel).toBe('1px');
      expect(frame.style, sel).toBe('solid');
      expect(frame.color, sel).toBe(frame.text);
    }
    await expect(page.locator('#file-data-title')).toBeVisible();
    await expect(page.locator('#file-game-title')).toBeVisible();
    expect(await page.locator('.file--data .paper').evaluate((el) => getComputedStyle(el).backgroundImage)).toBe('none');
  });

  test('print: both flat, untilted, no stamp', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('.file--data > .face').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    const g = await rectOf(page, '.file--game');
    const d = await rectOf(page, '.file--data');
    expect(d.top, 'game first, then data (the DOM order), one below the other').toBeGreaterThanOrEqual(g.bottom - 1);
    expect(Math.abs(g.left - d.left)).toBeLessThan(2);
    expect(await page.locator('.file--game .stamp').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    expect(await page.locator('.file--data .rstamp').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    expect(await page.locator('.file--data .feed').evaluate((el) => getComputedStyle(el, '::before').boxShadow), 'no shadow on paper').toBe('none');
  });

  test('the printout says no game word (GAME_WORDS)', async ({ page }) => {
    for (const route of ['/?choose', '/en/?choose']) {
      await openAt(page, route, 1280, 800);
      const text = await page.locator('.file--data').evaluate((el) => el.textContent ?? '');
      expect(text, route).not.toMatch(GAME_WORDS);
      expect(text.length).toBeGreaterThan(20);
    }
  });

  // MO-29 (named change): the printout banner's face (the display face's chooser subset) is held back too
  test('CLS ≤ 0.02 with mono, Anton and the display face delayed 1.5 s', async ({ browser }) => {
    test.setTimeout(90_000);
    for (const width of [375, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await context.newPage();
      let held = 0;
      await page.route(/sb-cover-(mono|display|banner)[^/]*\.woff2/, (route) => {
        held += 1;
        setTimeout(() => void route.continue(), 1500);
      });
      await page.goto('/?choose', { waitUntil: 'commit' });
      const cls = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let sum = 0;
            const po = new PerformanceObserver((list) => {
              for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) sum += e.value;
            });
            po.observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => { po.disconnect(); resolve(sum); }, 2600);
          }),
      );
      expect(held, `@${width}: mono, Anton and the display face were requested and held back`).toBeGreaterThanOrEqual(3);
      expect(cls, `@${width}`).toBeLessThanOrEqual(0.02);
      await context.close();
    }
  });

  test('only the paint tiles as images; only the sans core is preloaded; the chooser sheet is one external stylesheet', async ({ page }) => {
    const images: string[] = [];
    page.on('request', (r) => { if (r.resourceType() === 'image' && !/favicon|apple-touch-icon/.test(r.url())) images.push(r.url()); });
    await openAt(page, '/?choose', 1280, 800);
    // named change (late-LCP fix): the only images are the printout's pre-rendered paint tiles, at this screen's scale
    expect(images.map((u) => /\/_astro\/([a-z-]+?)(-2x)?\.[\w-]+\.webp$/.exec(u)?.[1] ?? u).sort()).toEqual(['paint-bv', 'paint-rh', 'paint-yh', 'paint-yv', 'paper-formation']);
    // … and only after the load event (the fields show their flat paint until then; the fonts come first)
    expect(await page.evaluate(() => {
      const load = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventStart;
      return performance.getEntriesByType('resource').filter((e) => /\.webp$/.test(e.name) && e.startTime < load).map((e) => e.name);
    })).toEqual([]);
    const preloads = await page.locator('link[rel="preload"]').evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
    expect(preloads.length).toBeGreaterThan(0);
    for (const href of preloads) expect(href).toMatch(/sb-sans/);
    // MO-38 (named change): the HTML links the one chooser sheet; after load the script attaches the exits' sheet
    const sheets = await page.locator('link[rel="stylesheet"]:not([data-chooser-exit])').evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
    expect(sheets).toEqual([expect.stringMatching(/^\/_astro\/chooser\.[\w-]+\.css$/)]);
    await expect(page.locator('link[rel="stylesheet"][data-chooser-exit]')).toHaveAttribute('href', /^\/_astro\/chooser-exit\.[\w-]+\.css$/);
    expect(await page.evaluate(() => document.documentElement.outerHTML.length)).toBeLessThan(60_000);
  });

  test('without JS: both links work, layout identical', async ({ browser, page }) => {
    await openAt(page, '/?choose', 1280, 800);
    const withJs = { g: await rectOf(page, '.file--game'), d: await rectOf(page, '.file--data') };
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    const nojs = await context.newPage();
    await nojs.goto('/?choose', { waitUntil: 'networkidle' });
    const without = { g: await rectOf(nojs, '.file--game'), d: await rectOf(nojs, '.file--data') };
    for (const k of ['g', 'd'] as const) for (const p of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(without[k][p] - withJs[k][p]), `${k}.${p}`).toBeLessThan(1);
    await expect(nojs.locator(DATA)).toHaveAttribute('href', '/data/');
    await nojs.locator('.file--game .cta__hit').click({ position: { x: 24, y: 12 } });
    await expect(nojs).toHaveURL(/\/game\/$/);
    await context.close();
  });
});

/** The four links on the desk: each face (what is seen) and the link it must belong to. */
const LINKS = [
  ['.file--game .cv__cv', '.file--game .cv__cv'],
  ['.file--game .cta__face', GAME],
  ['.file--data .pr__cv', '.file--data .pr__cv'],
  ['.file--data .cta__face', DATA],
] as const;
/** The face lies inside the viewport, and the topmost element at its centre belongs to its link. */
const hitTest = (page: Page, face: string, link: string) =>
  page.evaluate(([f, l]) => {
    const r = document.querySelector(f!)!.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    // half a pixel of sub-pixel layout: scrolling into view rounds the scroll offset to whole pixels
    const e = 0.5;
    const inside = r.left >= -e && r.right <= vw + e && r.top >= -e && r.bottom <= window.innerHeight + e;
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { inside, hit: !!el?.closest(l!) };
  }, [face, link]);

// owner 2026-11-28 (named change; replaces MO-24 "the reveal"): the files lie side by side, so nothing slides aside and
// nothing waits for a first tap: hover and focus move neither file, one tap follows a link, and there is no hint line
test.describe('side by side: nothing to reveal (replaces MO-24)', () => {
  test('hover and keyboard focus move neither file; the desk takes no reveal state', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    const rest = { g: await rectOf(page, '.file--game'), d: await rectOf(page, '.file--data') };
    const dev = await rectOf(page, '.file--game .dev__body');
    await page.mouse.move(dev.left + 30, dev.top + 120);
    await page.waitForTimeout(520);
    expect(await rectOf(page, '.file--data'), 'hover on the tablet').toEqual(rest.d);
    expect(await rectOf(page, '.file--game')).toEqual(rest.g);
    await page.mouse.move(5, 790);
    await page.locator('[data-sound-toggle]').focus(); // MO-40 (named): the mute button precedes the desk
    for (const sel of ['.file--game .cv__cv', GAME, '.file--data .pr__cv', DATA]) {
      await page.keyboard.press('Tab');
      await expect(page.locator(sel)).toBeFocused();
      await page.waitForTimeout(150);
      expect(await rectOf(page, '.file--game'), `focus on ${sel}`).toEqual(rest.g);
      expect(await rectOf(page, '.file--data'), `focus on ${sel}`).toEqual(rest.d);
    }
    expect(await page.locator('.desk').getAttribute('class')).toBe('desk');
    await expect(page.locator('.desk__hint')).toHaveCount(0);
  });

  test('touch (Pixel 7): one tap on either file follows its link; no hint line', async ({ browser }) => {
    const { devices } = await import('@playwright/test');
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await settle(page);
    await expect(page.locator('.desk__hint')).toHaveCount(0);
    const cta = await rectOf(page, '.file--game .cta__face');
    await page.touchscreen.tap(cta.left + cta.width / 2, cta.top + cta.height / 2);
    await expect(page).toHaveURL(/\/game\/$/);
    await page.goto('/?choose', { waitUntil: 'networkidle' });
    await settle(page);
    await page.locator('.file--data .pr__disp').scrollIntoViewIfNeeded();
    const banner = await rectOf(page, '.file--data .pr__disp');
    await page.touchscreen.tap(banner.left + banner.width / 2, banner.top + banner.height / 2);
    await expect(page).toHaveURL(/\/data\/$/);
    await context.close();
  });
});

/** Records, across the navigation, how long the page lived after the activating click (sessionStorage survives it). */
const timeToLeave = (page: Page) =>
  page.evaluate(() => {
    let t0 = 0;
    document.addEventListener('click', () => { t0 = performance.now(); }, { capture: true });
    // beforeunload: when the navigation starts (pagehide would add the next page's fetch, which only measures load)
    window.addEventListener('beforeunload', () => sessionStorage.setItem('mo25:dt', String(performance.now() - t0)));
  });
const GAME_HIT = '.file--game .cta__hit';

test.describe('MO-25: the declassify stamp', () => {
  test('the stamp is invisible at rest and has no layout box change when it appears', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    const stamp = page.locator('.file--game .stamp');
    expect(await stamp.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    const before = await stamp.evaluate((el) => el.getBoundingClientRect().toJSON());
    const title = await rectOf(page, '#file-game-title');
    await stamp.evaluate((el) => el.classList.add('is-declassified'));
    expect(await stamp.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    expect(await stamp.evaluate((el) => el.getBoundingClientRect().toJSON())).toEqual(before);
    expect(await rectOf(page, '#file-game-title')).toEqual(title);
  });

  // MO-33 (named change): struck in yellow with ink, its ring yellow with a cyan echo outside it
  // MO-38 (named change): the ~440 ms stamp delay became the 880 ms waveform exit
  test('click on the game cover: the stamp turns yellow (bg rgb(255, 230, 0), ink text) with a cyan echo ring, then /game/ after ~880 ms', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await timeToLeave(page);
    const g = await rectOf(page, '.file--game');
    await page.mouse.move(g.left + 30, g.top + 120);
    await page.mouse.down();
    const stamp = page.locator('.file--game .stamp');
    await expect(stamp).toHaveClass(/is-declassified/);
    await expect(stamp).toHaveClass(/is-struck/);
    const look = await stamp.evaluate((el) => ({ ring: getComputedStyle(el, '::after').animationName, strike: getComputedStyle(el).animationName }));
    expect(look).toEqual({ ring: 'stamp-ring', strike: 'stamp-strike' });
    // the colour change runs over --dur-hover (the button is still held: nothing navigates yet)
    await expect.poll(() => stamp.evaluate((el) => getComputedStyle(el).backgroundColor), { timeout: 1000 }).toBe('rgb(255, 230, 0)');
    expect(await stamp.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(10, 10, 11)');
    expect(await stamp.evaluate((el) => [getComputedStyle(el, '::after').borderTopColor, getComputedStyle(el, '::after').outlineColor])).toEqual(['rgb(255, 230, 0)', 'rgb(0, 229, 255)']);
    await page.mouse.up();
    await page.waitForURL(/\/game\/$/);
    const dt = Number(await page.evaluate(() => sessionStorage.getItem('mo25:dt')));
    expect(dt).toBeGreaterThanOrEqual(860);
    expect(dt).toBeLessThan(1100);
    expect(await page.evaluate(() => localStorage.getItem('sb:variant'))).toBeNull();
  });

  test('reduced motion: no animation on the stamp; navigation within 300 ms', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800, { reducedMotion: true });
    await timeToLeave(page);
    await page.locator('.file--game .cv__cv').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator(GAME)).toBeFocused();
    // the stamp is read in the page right after the activation (the 150 ms navigation may outrun a round trip)
    await page.evaluate(() => {
      const el = document.querySelector('.file--game .stamp')!;
      document.addEventListener('click', () => setTimeout(() => sessionStorage.setItem('mo25:stamp', JSON.stringify([el.className, getComputedStyle(el).animationName, getComputedStyle(el, '::after').animationName]))), { capture: true });
      // which timer starts the navigation: its requested delay, read while its callback runs (a loaded runner fires a
      // timer late, so the wall-clock time to leave only has a lower bound)
      const w = window as Window & { __timer?: number };
      const set = window.setTimeout.bind(window);
      window.setTimeout = ((fn: () => void, ms?: number) => set(() => {
        w.__timer = ms;
        try { fn(); } finally { w.__timer = undefined; }
      }, ms)) as typeof window.setTimeout;
      window.addEventListener('beforeunload', () => sessionStorage.setItem('mo25:timer', String(w.__timer)));
    });
    const leaving = page.waitForURL(/\/game\/$/);
    await page.keyboard.press('Enter');
    await leaving;
    const [cls, strike, ring] = JSON.parse((await page.evaluate(() => sessionStorage.getItem('mo25:stamp'))) ?? '[]') as string[];
    expect(cls).toMatch(/is-declassified/);
    expect([strike, ring]).toEqual(['none', 'none']);
    const dt = Number(await page.evaluate(() => sessionStorage.getItem('mo25:dt')));
    expect(dt).toBeGreaterThanOrEqual(140);
    // the page leaves from the reduced exit's 150 ms timer (EXIT_MS.reduce), not the 880/800 ms of the full exits
    expect(await page.evaluate(() => sessionStorage.getItem('mo25:timer'))).toBe('150');
  });

  test('ctrl+click opens no stamp and does not block', async ({ page, context }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.evaluate(() => document.addEventListener('click', (e) => { (window as unknown as { __prevented: boolean }).__prevented = e.defaultPrevented; }));
    const popup = context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
    await page.locator(GAME_HIT).click({ modifiers: ['Control'], position: { x: 24, y: 12 } });
    expect(await page.evaluate(() => (window as unknown as { __prevented: boolean }).__prevented)).toBe(false);
    expect(await page.locator('.file--game .stamp').getAttribute('class')).toBe('stamp');
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/\?choose$/);
    (await popup)?.close();
  });

  test('back navigation (bfcache): the stamp is gone again', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.locator(GAME_HIT).click({ position: { x: 24, y: 12 } });
    await page.waitForURL(/\/game\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\?choose$/);
    const stamp = page.locator('.file--game .stamp');
    await expect(stamp).not.toHaveClass(/is-declassified|is-struck/);
    expect(await stamp.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    await expect(page.locator('.desk')).not.toHaveAttribute('data-exit', /.+/);
  });
});

/** Every colour a page computes (each element and its ::before / ::after; colour properties, gradients and shadows),
 *  as [r, g, b] in 0–255. */
const computedColours = (page: Page) =>
  page.evaluate(() => {
    const props = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color', 'text-decoration-color', 'fill', 'stroke', 'caret-color'];
    const rich = ['background-image', 'box-shadow', 'text-shadow'];
    const out = new Map<string, number[]>();
    const take = (v: string) => {
      for (const m of v.matchAll(/rgba?\(([^)]*)\)|color\(srgb ([^)]*)\)/g)) {
        const n = (m[1] ?? m[2] ?? '').split(/[\s,/]+/).filter(Boolean).map(Number);
        if (n.length < 3) continue;
        const rgb = m[2] ? n.slice(0, 3).map((x) => Math.round(x * 255)) : n.slice(0, 3);
        const alpha = n[3] ?? 1;
        if (alpha > 0) out.set(rgb.join(','), rgb);
      }
    };
    for (const el of document.querySelectorAll('*')) {
      for (const pseudo of [null, '::before', '::after']) {
        const cs = getComputedStyle(el, pseudo);
        for (const p of props) take(cs.getPropertyValue(p));
        for (const p of rich) take(cs.getPropertyValue(p));
      }
    }
    return [...out.values()];
  });
const near = (a: number[], b: number[], d = 3) => a.every((v, i) => Math.abs(v - b[i]!) <= d);

/** Share of yellow and of cyan pixels in a viewport clip (the printout hidden), counted in the page from a screenshot. */
async function paletteShare(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<{ yellow: number; cyan: number }> {
  const png = (await page.screenshot({ clip, animations: 'disabled' })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let y = 0;
    let cy = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
      if (r > 190 && g > 170 && b < 110 && r - b > 120) y++;
      else if (r < 110 && g > 150 && b > 170 && b - r > 90) cy++;
    }
    const n = d.length / 4;
    return { yellow: y / n, cyan: cy / n };
  }, png);
}

test.describe('MO-33: the game cover in the approved palette', () => {
  test('MO-33: no lime and no gold computed on / (any element, any colour property)', async ({ page }) => {
    for (const route of ['/?choose', '/en/?choose']) {
      await openAt(page, route, 1280, 800);
      const colours = await computedColours(page);
      const LIME = [200, 240, 60];
      const GOLD = [245, 179, 1];
      const OLIVE = [79, 107, 0];
      expect(colours.filter((c) => near(c, LIME) || near(c, GOLD) || near(c, OLIVE)), route).toEqual([]);
      // the palette is there: yellow and cyan are computed
      expect(colours.some((c) => near(c, [255, 230, 0])), route).toBe(true);
      expect(colours.some((c) => near(c, [0, 229, 255])), route).toBe(true);
    }
  });

  for (const width of [375, 768, 1280]) {
    test(`MO-33: every visible cover text ≥ 4.5:1 by computed colour (${width})`, async ({ page }) => {
      await openAt(page, '/?choose', width, 900); // the whole cover in view (owner 2026-11-28: nothing lies on it)
      const low = await page.evaluate(() => {
        const parse = (v: string): number[] | null => {
          const m = /rgba?\(([^)]*)\)/.exec(v);
          if (!m) return null;
          const n = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
          return [n[0]!, n[1]!, n[2]!, n[3] ?? 1];
        };
        const lum = (c: number[]) => {
          const f = (x: number) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
        };
        const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
        const bgOf = (el: Element): number[] => {
          for (let e: Element | null = el; e; e = e.parentElement) {
            if (e.classList.contains('cta__face')) { const b = parse(getComputedStyle(e, '::after').backgroundColor); if (b && b[3]! > 0) return b; }
            const b = parse(getComputedStyle(e).backgroundColor);
            if (b && b[3]! > 0.5) return b;
          }
          return [0, 0, 0, 1];
        };
        const shown = (el: Element) => {
          for (let e: Element | null = el; e; e = e.parentElement) {
            const cs = getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
          }
          return (el as HTMLElement).getClientRects().length > 0;
        };
        const out: string[] = [];
        for (const el of document.querySelectorAll('.file--game *')) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '');
          if (!own || !shown(el)) continue;
          const fg = parse(getComputedStyle(el).color)!;
          const bg = bgOf(el);
          const mixed = fg.slice(0, 3).map((v, i) => v * fg[3]! + bg[i]! * (1 - fg[3]!));
          const r = ratio(mixed, bg);
          if (r < 4.5) out.push(`${el.className || el.tagName}: ${r.toFixed(2)}`);
        }
        return out;
      });
      expect(low).toEqual([]);
    });
  }

  test('MO-33: yellow + cyan pixels ≤ 10% of the 375 and 1280 folds (printout hidden), ≥ 4% of the cover (the palette is present)', async ({ page }) => {
    for (const [w, h] of [[375, 812], [1280, 800]] as const) {
      await openAt(page, '/?choose', w, h);
      await page.locator('.file--data').evaluate((el) => (el as HTMLElement).style.setProperty('visibility', 'hidden', 'important'));
      await page.mouse.move(0, h - 1);
      const fold = await paletteShare(page, { x: 0, y: 0, width: w, height: h });
      expect(fold.yellow + fold.cyan, `fold @${w}`).toBeLessThanOrEqual(0.1);
      const r = await rectOf(page, '.file--game');
      const top = Math.max(0, r.top);
      const cover = await paletteShare(page, { x: Math.max(0, r.left), y: top, width: Math.min(w, r.right) - Math.max(0, r.left), height: Math.min(h, r.bottom) - top });
      expect(cover.yellow + cover.cyan, `cover @${w}`).toBeGreaterThanOrEqual(0.04);
      expect(cover.yellow + cover.cyan, `cover @${w}`).toBeLessThanOrEqual(0.1);
    }
  });

  // MO-34 (named change): the fixture is re-recorded on the MO-34 build (the tablet's bezel and screen margin narrow the
  // cover window); MO-33 itself kept every box within 1 px of the MO-32 base build. From here on it guards the cover's
  // layout against the later desk tasks.
  test('MO-33: cover text boxes unchanged (±1 px) vs the recorded build at 375/768/1280', async ({ page }) => {
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/cover-boxes.json', import.meta.url), 'utf8')) as Record<string, Record<string, number[]>>;
    for (const [key, boxes] of Object.entries(fixture)) {
      if (key.startsWith('_')) continue;
      const [lang, w] = key.split('@') as [string, string];
      await openAt(page, lang === 'en' ? '/en/?choose' : '/?choose', Number(w), 900);
      await page.evaluate(() => document.fonts.ready);
      const now = await page.evaluate((sels) => {
        const o = document.querySelector('.file--game .screen, .file--game .dev__screen > .face')!.getBoundingClientRect();
        const r: Record<string, number[]> = {};
        for (const s of sels) {
          const b = document.querySelector(`.file--game ${s}`)?.getBoundingClientRect();
          if (b?.width) r[s] = [b.left - o.left, b.top - o.top, b.width, b.height];
        }
        return r;
      }, Object.keys(boxes));
      for (const [sel, box] of Object.entries(boxes)) {
        expect(now[sel], `${key} ${sel}`).toBeDefined();
        box.forEach((v, i) => expect(Math.abs(now[sel]![i]! - v), `${key} ${sel}[${i}]`).toBeLessThanOrEqual(1));
      }
    }
  });
});

test.describe('MO-34: the tablet', () => {
  // owner 2026-11-28 (named change; replaces "≥ 1068 px the device is 4:3 landscape"): side by side the slate stands
  // at every width and follows its cover's height (an even bezel round the screen); portrait on a phone and a tablet (a
  // short or very wide window may give a cover wider than tall: not pinned)
  test('MO-34: the slate follows its cover at every width (no fixed aspect ratio, an even bezel); portrait on a phone and a tablet', async ({ page }) => {
    for (const [w, h] of [[375, 812], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [2560, 1440]] as const) {
      await openAt(page, '/?choose', w, h);
      const b = await rectOf(page, '.file--game .dev__body');
      const scr = await rectOf(page, '.file--game .dev__screen');
      expect(await page.locator('.file--game .dev__body').evaluate((el) => getComputedStyle(el).aspectRatio), `@${w}`).toBe('auto');
      expect(Math.abs(b.height - scr.height - (b.width - scr.width)), `@${w}: the bezel is as deep at the top and bottom as at the sides`).toBeLessThan(1);
      if (w < 1024) expect(b.height, `@${w}`).toBeGreaterThanOrEqual(b.width);
    }
  });

  test("MO-34: the game link's hit area covers the device body and nothing outside it (corners of the shell click through to the page)", async ({ page }) => {
    for (const [w, h] of [[1280, 800], [375, 812]] as const) {
      await openAt(page, '/?choose', w, h);
      const b = await rectOf(page, '.file--game .dev__body');
      const r = await page.locator('.file--game .dev__body').evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
      const linkAt = (x: number, y: number) => page.evaluate(([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('a[data-choose-variant="game"]'), [x, y]);
      // on the bezel (left edge, mid height) and on the screen's margin: the link
      expect(await linkAt(b.left + 4, b.top + b.height / 2), `@${w} bezel`).toBe(true);
      expect(await linkAt(b.left + r, b.top + 4), `@${w} top bezel`).toBe(true);
      // outside the rounded corner and outside the body: not the link
      expect(await linkAt(b.left + 1, b.top + 1), `@${w} corner`).toBe(false);
      if (b.left > 4) expect(await linkAt(b.left - 3, b.top + b.height / 2), `@${w} outside`).toBe(false);
    }
  });

  // owner 2026-11-28: side by side the sheet is narrower, so from 1068 to about 1600px its words outgrow the u × u square;
  // the sheet grows with them (never under its square), so its focus ring and lift shadow wrap the whole paper
  test('MO-34: the printout is at least square and as tall as its words at every desktop width (its ring wraps the CTA)', async ({ page }) => {
    for (const [w, h] of [[1068, 800], [1280, 800], [1440, 900], [1600, 900], [1920, 1080]] as const) {
      for (const route of ['/?choose', '/en/?choose']) {
        await openAt(page, route, w, h);
        const m = await page.evaluate(() => {
          const file = document.querySelector<HTMLElement>('.file--data')!;
          const face = file.querySelector<HTMLElement>(':scope > .face')!;
          const words = [...face.querySelectorAll('.feed > *')].filter((el): el is HTMLElement => el instanceof HTMLElement).reduce((n, el) => Math.max(n, el.offsetTop + el.offsetHeight), 0);
          const cta = face.querySelector<HTMLElement>('.cta__face')!;
          let top = 0;
          for (let el: HTMLElement | null = cta; el && el !== face; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
          return { w: file.offsetWidth, h: file.offsetHeight, face: face.offsetHeight, words, ctaBottom: top + cta.offsetHeight };
        });
        expect(m.h, `${route} @${w}: at least square`).toBeGreaterThanOrEqual(m.w - 1);
        expect(m.face, `${route} @${w}: the face holds its words`).toBeGreaterThanOrEqual(m.words - 1);
        expect(m.face, `${route} @${w}: the ring's box holds the CTA`).toBeGreaterThan(m.ctaBottom);
      }
    }
  });

  // owner 2026-11-28 (named change; was "revealed at …: the game CTA"): at rest, all four links on the desk
  for (const [width, height] of [[320, 640], [375, 812], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [2560, 1440]] as const) {
    test(`MO-34: at rest at ${width}: both version links and both résumé links fully visible (scrolled to) and hit-testable; no horizontal scroll`, async ({ page }) => {
      await openAt(page, '/?choose', width, height);
      for (const [face, link] of LINKS) {
        await page.locator(face).scrollIntoViewIfNeeded();
        expect(await hitTest(page, face, link), `${face} @${width}`).toEqual({ inside: true, hit: true });
      }
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, o.offenders.join(', ')).toBeLessThanOrEqual(o.width);
    });
  }

  test('MO-34: focus ring 2px yellow round the device body, ≥ 3:1 against the page', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.locator('.file--game .cv__cv').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator(GAME)).toBeFocused();
    const ring = await page.locator('.file--game .dev__body').evaluate((el) => {
      const s = getComputedStyle(el);
      return { w: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor, page: getComputedStyle(document.body).backgroundColor };
    });
    expect([ring.w, ring.style, ring.color]).toEqual(['2px', 'solid', 'rgb(255, 230, 0)']);
    const lum = (c: string) => {
      const n = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * n[0]! + 0.7152 * n[1]! + 0.0722 * n[2]!;
    };
    expect((lum(ring.color) + 0.05) / (lum(ring.page) + 0.05)).toBeGreaterThanOrEqual(3);
  });

  test('MO-34: forced colours — 1px CanvasText frame on the device, glass/glare hidden', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await openAt(page, '/?choose', 1280, 800);
    const f = await page.locator('.file--game .dev__body').evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.borderTopWidth, s.borderTopStyle, s.borderTopColor === s.color, s.boxShadow];
    });
    expect(f).toEqual(['1px', 'solid', true, 'none']);
    for (const sel of ['.dev__glass', '.dev__cam']) expect(await page.locator(`.file--game ${sel}`).evaluate((el) => getComputedStyle(el).display), sel).toBe('none');
  });

  test('MO-34: print — no shell, the cover flat', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.emulateMedia({ media: 'print' });
    const body = await page.locator('.file--game .dev__body').evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.paddingTop, s.backgroundImage, s.boxShadow, s.borderTopLeftRadius];
    });
    expect(body).toEqual(['0px', 'none', 'none', '0px']);
    expect(await page.locator('.file--game .dev__screen').evaluate((el) => getComputedStyle(el).paddingTop)).toBe('0px');
    for (const sel of ['.dev__glass', '.dev__cam']) expect(await page.locator(`.file--game ${sel}`).evaluate((el) => getComputedStyle(el).display), sel).toBe('none');
  });
});

/** One centimetre of the desk in CSS px (the --cm the props are placed with), read from a probe inside .props. */
const pxPerCm = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('i');
    probe.style.cssText = 'position:absolute;width:calc(10 * var(--cm));height:1px';
    document.querySelector('.desk .props')!.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 10;
    probe.remove();
    return w;
  });

test.describe('MO-35: the desk in real centimetres', () => {
  // owner 2026-11-28 (named change): side by side the slate is 1.2 sheets wide in a row of two, so the scale is lower:
  // 21.1 px/cm at 1280×800 (was ≥ 27) and 21.4 at 1440×900 (was 30.4); the 33.4 px cap stands
  test('MO-35: one centimetre = device width / 28 (≥ 1068 px) or / 21 (below); ≤ 33.4 px at 2560×1440; 21.1 px at 1280×800 and 21.4 at 1440×900', async ({ page }) => {
    for (const [w, h, per] of [[375, 812, 21], [768, 1024, 21], [1280, 800, 28], [1440, 900, 28], [2560, 1440, 28], [1280, 1200, 28]] as const) {
      await openAt(page, '/?choose', w, h);
      const cm = await pxPerCm(page);
      const dev = await rectOf(page, '.file--game .dev__body');
      expect(Math.abs(cm - dev.width / per), `@${w}×${h}`).toBeLessThan(0.05);
      if (w === 2560) expect(cm).toBeLessThanOrEqual(33.45);
      if (w === 1280 && h === 800) expect(Math.abs(cm - 21.06)).toBeLessThanOrEqual(0.3);
      if (w === 1440) expect(Math.abs(cm - 21.35)).toBeLessThanOrEqual(0.3);
    }
  });

  // owner 2026-11-28 (named change): 1366×1024 and 1068×800 join the list (the side-by-side scale is lower; the mat grew
  // to 80 × 56 cm so its edges stay out of these crops)
  test('MO-35: the mat edges are inside the 2560×1440 viewport and outside it at 1920×1080 and below', async ({ page }) => {
    await openAt(page, '/?choose', 2560, 1440);
    const big = await rectOf(page, '.desk .mat');
    expect(big.left).toBeGreaterThan(0);
    expect(big.right).toBeLessThan(2560);
    for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 1024], [1280, 800], [1068, 800]] as const) {
      await openAt(page, '/?choose', w, h);
      const m = await rectOf(page, '.desk .mat');
      expect(m.left, `@${w}`).toBeLessThan(0);
      expect(m.right, `@${w}`).toBeGreaterThan(w);
      expect(m.bottom, `@${w}`).toBeGreaterThan(h);
    }
  });

  for (const [w, h] of [[375, 812], [768, 1024], [1280, 800], [2560, 1440]] as const) {
    test(`MO-35: caption text ≥ 4.5:1 against the lightest desk pixel under it (pixel sample, ${w})`, async ({ page }) => {
      await openAt(page, '/?choose', w, h);
      // the caption's words (its row spans the stage; the box of its text is what must read)
      const cap = await page.evaluate(() => {
        const rs = [...document.querySelectorAll('.chooser__cap > span')].map((s) => s.getBoundingClientRect());
        const left = Math.min(...rs.map((r) => r.left)), top = Math.min(...rs.map((r) => r.top));
        return { left, top, width: Math.max(...rs.map((r) => r.right)) - left, height: Math.max(...rs.map((r) => r.bottom)) - top };
      });
      const ink = await page.locator('.chooser__cap > span:last-child').evaluate((el) => getComputedStyle(el).color);
      // hide the caption, sample the desk under its box, keep the lightest pixel
      await page.locator('.chooser__cap').evaluate((el) => (el as HTMLElement).style.setProperty('visibility', 'hidden'));
      const png = (await page.screenshot({ clip: { x: cap.left, y: cap.top, width: cap.width, height: cap.height } })).toString('base64');
      const ratio = await page.evaluate(async ([b64, fg]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const lum = (r: number, g: number, b: number) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
        let max = 0;
        for (let i = 0; i < d.length; i += 4) max = Math.max(max, lum(d[i]!, d[i + 1]!, d[i + 2]!));
        const f = fg!.match(/\d+/g)!.map(Number);
        return (lum(f[0]!, f[1]!, f[2]!) + 0.05) / (max + 0.05);
      }, [png, ink]);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const [w, h] of [[320, 640], [375, 812], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440], [1280, 1200]] as const) {
    test(`MO-35: no horizontal scroll at ${w}×${h}`, async ({ page }) => {
      await openAt(page, '/?choose', w, h);
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, o.offenders.join(', ')).toBeLessThanOrEqual(o.width);
    });
  }

  test('MO-35: the desk layer takes no pointer', async ({ page }) => {
    await openAt(page, '/?choose', 2560, 1440);
    expect(await page.locator('.desk .props').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    const m = await rectOf(page, '.desk .mat');
    const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('.props'), [m.left + 20, m.top + m.height - 20]);
    expect(hit).toBe(false);
  });
});

const intersects = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

test.describe('MO-37: the printout\'s folder, clip and flag', () => {
  for (const [w, h] of [[375, 812], [768, 1024], [1280, 800]] as const) {
    test(`MO-37: clip and flag never cover the job header, the h2, the stamp, the tagline, the contents or the link (${w})`, async ({ page }) => {
      await openAt(page, '/?choose', w, h);
      for (const sel of ['.clip', '.tab']) {
        const a = await rectOf(page, `.file--data ${sel}`);
        for (const t of ['.pr__hdr', '.pr__h2', '.rstamp__ink', '.pr__intro', '.pr__toc', '.cta__face']) {
          const b = await rectOf(page, `.file--data ${t}`);
          expect(intersects(a, b), `${sel} × ${t} @${w}`).toBe(false);
        }
      }
    });
  }

  // owner 2026-11-28 (named change; was "moves with the sheet when it slides aside"): the sheet rests beside the tablet
  test('MO-37: at rest the folder never overlaps the device (side by side and stacked) and lies under the sheet', async ({ page }) => {
    for (const [w, h] of [[1280, 800], [1024, 768], [768, 1024], [375, 812]] as const) {
      await openAt(page, '/?choose', w, h);
      const f = await rectOf(page, '.file--data .folder');
      const sheet = await rectOf(page, '.file--data > .face');
      const dev = await rectOf(page, '.file--game .dev__body');
      expect(intersects(f, dev), `@${w}`).toBe(false);
      expect(intersects(f, sheet), `@${w}: the folder peeks out from under the sheet`).toBe(true);
    }
  });

  test('MO-37: flag text ink on yellow ≥ 4.5:1 (pixels); flag tip inside the viewport at 320', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    const tip = await rectOf(page, '.file--data .tab__t');
    const png = (await page.screenshot({ clip: { x: tip.left, y: tip.top, width: tip.width, height: tip.height } })).toString('base64');
    const ratio = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const lum = (r: number, g: number, b: number) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
      let lo = 1;
      let hi = 0;
      for (let i = 0; i < d.length; i += 4) { const l = lum(d[i]!, d[i + 1]!, d[i + 2]!); lo = Math.min(lo, l); hi = Math.max(hi, l); }
      return (hi + 0.05) / (lo + 0.05);
    }, png);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(await page.locator('.file--data .tab__t').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(20, 20, 20)');
    await openAt(page, '/?choose', 320, 640);
    const t = await rectOf(page, '.file--data .tab__t');
    expect(t.right).toBeLessThanOrEqual(320);
  });

  test('MO-37: print and forced colours hide folder, clip and flag', async ({ page }) => {
    await openAt(page, '/?choose', 1280, 800);
    await page.emulateMedia({ media: 'print' });
    for (const sel of ['.folder', '.clip', '.tab']) expect(await page.locator(`.file--data ${sel}`).evaluate((el) => getComputedStyle(el).display), `print ${sel}`).toBe('none');
    await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
    for (const sel of ['.folder', '.clip', '.tab']) expect(await page.locator(`.file--data ${sel}`).evaluate((el) => getComputedStyle(el).display), `forced ${sel}`).toBe('none');
  });
});

const SIZES_36: [number, number][] = [[375, 812], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440], [1280, 1200]];
const propBoxes = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<SVGSVGElement>('.desk .prop')].filter((el) => getComputedStyle(el).display !== 'none').map((el) => ({ name: el.getAttribute('class')!.replace('prop prop--', ''), r: el.getBoundingClientRect().toJSON() as DOMRect })));

test.describe('MO-36: the desk props (one cached sprite)', () => {
  test('MO-36: props visible per breakpoint — 375: kb, pen; 768: + phone, clip, cup; 1280: + plant', async ({ page }) => {
    for (const [w, h, want] of [[375, 812, ['kb', 'pen']], [768, 1024, ['cup', 'phone', 'clip', 'kb', 'pen']], [1280, 800, ['plant', 'cup', 'phone', 'clip', 'kb', 'pen']]] as const) {
      await openAt(page, '/?choose', w, h);
      expect((await propBoxes(page)).map((p) => p.name).sort(), `@${w}`).toEqual([...want].sort());
    }
  });

  for (const [w, h] of SIZES_36) {
    test(`MO-36: no prop box intersects the caption text, either CTA or either résumé link at rest (${w}×${h})`, async ({ page }) => {
      await openAt(page, '/?choose', w, h);
      const targets = await page.evaluate(() => [...document.querySelectorAll('.chooser__cap > span, .file--game .cta__face, .file--data .cta__face, .file--game .cv__cv, .file--data .pr__cv')].map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      for (const p of await propBoxes(page)) for (const t of targets) expect(intersects(p.r, t), `${p.name} @${w}×${h}`).toBe(false);
    });
  }

  // the clear zone is v6.12's desktop rule (x 29-52 cm), where the sheet slid aside and where it rests since owner
  // 2026-11-28 (named change: at rest, not slid aside); the check runs from 1068 px as before
  test('MO-36: no prop lies under the sheet at ≥ 1068 px (the right of the scene stays clear)', async ({ page }) => {
    for (const [w, h] of SIZES_36.filter(([w]) => w >= 1068)) {
      await openAt(page, '/?choose', w, h);
      const sheet = await rectOf(page, '.file--data .feed');
      for (const p of await propBoxes(page)) if (p.name !== 'plant') expect(intersects(p.r, sheet), `${p.name} @${w}×${h}`).toBe(false);
    }
  });

  test("MO-36: each prop's rendered width / --cm equals its real size ±3% (keyboard 31.7, phone 7.2, cup coaster 11)", async ({ page }) => {
    for (const [w, h] of [[768, 1024], [1280, 800], [2560, 1440]] as const) {
      await openAt(page, '/?choose', w, h);
      const cm = await pxPerCm(page);
      const sizes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<SVGSVGElement>('.desk .prop')].map((el) => [el.getAttribute('class')!.replace('prop prop--', ''), (el as unknown as HTMLElement).getBoundingClientRect().width / 1])));
      const own = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<SVGSVGElement>('.desk .prop')].map((el) => [el.getAttribute('class')!.replace('prop prop--', ''), parseFloat(getComputedStyle(el).width)])));
      expect(Math.abs(own.kb! / cm - 31.7) / 31.7, `kb @${w}`).toBeLessThanOrEqual(0.03);
      expect(Math.abs(own.phone! / cm - 7.2) / 7.2, `phone @${w}`).toBeLessThanOrEqual(0.03);
      // the cup's frame is 12 cm, its coaster 11 cm (110 of the 120-unit box)
      expect(Math.abs((own.cup! * 110) / 120 / cm - 11) / 11, `coaster @${w}`).toBeLessThanOrEqual(0.03);
      expect(sizes.kb).toBeGreaterThan(0);
    }
  });

  test('MO-36: props never receive a click (elementFromPoint over each prop is the desk or a file)', async ({ page }) => {
    for (const [w, h] of [[375, 812], [1280, 800]] as const) {
      await openAt(page, '/?choose', w, h);
      for (const p of await propBoxes(page)) {
        const x = Math.min(w - 2, Math.max(1, p.r.left + p.r.width / 2));
        const y = Math.min(h - 2, Math.max(1, p.r.top + p.r.height / 2));
        expect(await page.evaluate(([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.props'), [x, y]), `${p.name} @${w}`).toBe(false);
      }
    }
  });

  test('MO-36: one sprite request and no image request, no console error; axe clean', async ({ page }) => {
    const sprites: string[] = [];
    const errors: string[] = [];
    page.on('request', (r) => { if (/\/_astro\/props\.[\w-]+\.svg/.test(r.url())) sprites.push(r.url()); });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await openAt(page, '/?choose', 1280, 800);
    expect(new Set(sprites).size).toBe(1);
    expect(errors).toEqual([]);
    await expectNoAxeViolations(page);
  });
});
