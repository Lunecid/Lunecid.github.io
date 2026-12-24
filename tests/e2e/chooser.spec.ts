import type { Page } from '@playwright/test';
import { test, expect, box, openAt } from './helpers';
import { paintSamples } from '../helpers/paint-contrast';

// The opening ('/' and '/en/'): a fork of two roads, a neon street to the game version and a painted walk to the general one.

const road = (page: Page, id: 'game' | 'data') => page.locator(`.road--${id}`);
const link = (page: Page, id: 'game' | 'data') => page.locator(`a[data-choose-variant="${id}"]`);
const memory = (page: Page) => page.evaluate(() => localStorage.getItem('sb:variant'));

test.describe('two roads of equal weight', () => {
  for (const [name, width, height, side] of [
    ['a wide window', 1440, 900, 'beside'],
    ['a low laptop', 1280, 640, 'beside'],
    ['a phone on its side', 844, 390, 'beside'],
    ['a tablet held upright', 768, 1024, 'above'],
    ['a phone', 390, 844, 'above'],
    ['a small phone', 320, 640, 'above'],
  ] as const) {
    test(`${name}, ${width}×${height}: the night is ${side === 'beside' ? 'left of' : 'above'} the day, both halves the same size, all in one screen`, async ({ page }) => {
      for (const route of ['/', '/en/']) {
        await openAt(page, route, width, height);
        const [game, data] = [await box(road(page, 'game')), await box(road(page, 'data'))];
        expect(Math.abs(game.width - data.width), route).toBeLessThanOrEqual(1);
        expect(Math.abs(game.height - data.height), route).toBeLessThanOrEqual(1);
        if (side === 'beside') expect([game.y, Math.round(game.x + game.width)], route).toEqual([data.y, Math.round(data.x)]);
        else expect([game.x, Math.round(game.y + game.height)], route).toEqual([data.x, Math.round(data.y)]);
        const page_ = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
        expect(page_, `${route}: nothing to scroll`).toEqual({ w: width, h: height });

        // the words of a road stay in it, over one another nowhere, and the post on the seam covers none of them
        const covered = await page.evaluate(() => {
          const rect = (el: Element) => el.getBoundingClientRect();
          const meets = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const found: string[] = [];
          const words = [...document.querySelectorAll('.fork__name, .road__role, .road__line, .road__btn, .road__cv, .nt-header a')];
          words.forEach((a, i) => words.slice(i + 1).forEach((b) => { if (meets(rect(a), rect(b))) found.push(`${a.className || a.textContent} × ${b.className || b.textContent}`); }));
          for (const el of document.querySelectorAll('.road')) {
            const r = rect(el);
            for (const w of el.querySelectorAll('.road__role, .road__line, .road__btn, .road__cv')) {
              const box = rect(w);
              if (box.left < r.left || box.right > r.right + 1 || box.top < r.top || box.bottom > r.bottom + 1) found.push(`${w.className} leaves its road`);
            }
          }
          // in its picture (signpost.webp) the post's arms stand between 16.5 % and 35.6 % of the height, 6 % to 92 % of the
          // width; under them only the pole goes on, 47 % to 53 % of the width
          const post = document.querySelector('.fork__post');
          const p = post && (post as HTMLElement).checkVisibility() ? rect(post) : null;
          if (p) {
            const part = (l: number, t: number, r: number, b: number) => new DOMRect(p.left + l * p.width, p.top + t * p.height, (r - l) * p.width, (b - t) * p.height);
            const drawn = [part(0.06, 0.165, 0.92, 0.356), part(0.47, 0.356, 0.53, 1)];
            for (const w of document.querySelectorAll('.road__role, .road__line, .road__btn, .road__cv')) {
              const text = document.createRange();
              text.selectNodeContents(w);
              if ([...text.getClientRects()].some((r) => drawn.some((d) => meets(r, d)))) found.push(`the post covers ${w.className || w.textContent}`);
            }
          }
          return found;
        });
        expect(covered, route).toEqual([]);
      }
    });
  }

  // measured on what the browser paints: the ground under a word is a picture, and the link to the other language stands
  // over the day in a wide window, over the night in an upright one. In a low laptop window and on a tablet on its side the
  // words reach highest into the pictures
  for (const [width, height] of [[1440, 900], [1366, 650], [1024, 768], [844, 390], [768, 1024], [390, 844]] as const) {
    test(`${width}×${height}: every word reads on the picture under it (contrast of at least 4.5)`, async ({ page }) => {
      for (const route of ['/', '/en/']) {
        await openAt(page, route, width, height, { reducedMotion: true });
        await page.evaluate(() => {
          for (const el of document.querySelectorAll<HTMLElement>('.nt-header, .fork__name, .road__txt')) el.dataset.paintText = '';
        });
        const words = (await paintSamples(page)).filter((word) => word.pixels > 0);
        expect(words.length, `${route}: the name, the language, and a role, a line, two links on each road`).toBeGreaterThanOrEqual(10);
        for (const word of words) expect(Math.min(word.atLightest, word.atDarkest), `${route} ${word.label}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  // WCAG 2.2 SC 1.4.12: the spacing a reader may set
  for (const [width, height] of [[1440, 900], [1024, 768], [844, 390], [768, 1024], [390, 844], [320, 640]] as const) {
    test(`${width}×${height}: with the reader's own text spacing no words meet, both roads stay the same size, and the post steps back where they need its place`, async ({ page }) => {
      for (const route of ['/', '/en/']) {
        await openAt(page, route, width, height);
        await page.evaluate(() => {
          const wide = new CSSStyleSheet();
          wide.replaceSync('* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }');
          document.adoptedStyleSheets.push(wide);
        });
        await page.waitForTimeout(150); // the roads hear of their words' new size with the next frames
        const met = await page.evaluate(() => {
          const words = [...document.querySelectorAll('.fork__name, .road__role, .road__line, .road__btn, .road__cv, .nt-header a')].map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return { name: `${el.className} "${el.textContent!.trim().slice(0, 16)}"`, r: range.getBoundingClientRect() };
          });
          const meets = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const found = words.flatMap((a, i) => words.slice(i + 1).filter((b) => meets(a.r, b.r)).map((b) => `${a.name} × ${b.name}`));
          const post = document.querySelector<HTMLElement>('.fork__post')!;
          if (post.checkVisibility({ visibilityProperty: true })) {
            // the arms of the post in its picture
            const p = post.getBoundingClientRect();
            const arms = new DOMRect(p.left + 0.06 * p.width, p.top + 0.165 * p.height, 0.86 * p.width, 0.191 * p.height);
            found.push(...words.filter((word) => meets(word.r, arms)).map((word) => `the post × ${word.name}`));
          }
          for (const el of document.querySelectorAll('.road')) {
            const r = el.getBoundingClientRect();
            for (const w of el.querySelectorAll('.road__role, .road__line, .road__btn, .road__cv')) {
              const box = w.getBoundingClientRect();
              if (box.left < r.left || box.right > r.right + 1 || box.top < r.top || box.bottom > r.bottom + 1) found.push(`${w.className} leaves its road`);
            }
          }
          const [night, day] = [...document.querySelectorAll('.road')].map((el) => el.getBoundingClientRect());
          return { words: words.length, found, uneven: Math.max(Math.abs(night!.height - day!.height), Math.abs(night!.width - day!.width)) > 1 };
        });
        expect(met.words, route).toBeGreaterThanOrEqual(10);
        expect(met.found, route).toEqual([]);
        expect(met.uneven, `${route}: one road larger than the other`).toBe(false);
      }
    });
  }

  for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 640]] as const) {
    test(`${width}×${height}: with the browser's type set twice as large no words meet or break inside, and nothing runs off to the side`, async ({ page }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
      for (const route of ['/', '/en/']) {
        await openAt(page, route, width, height);
        const look = await page.evaluate(() => {
          const words = [...document.querySelectorAll('.fork__name, .road__role, .road__line, .road__btn, .road__cv, .nt-header a')].map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return { name: `${el.className} "${el.textContent!.trim().slice(0, 16)}"`, r: range.getBoundingClientRect() };
          });
          const meets = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const found = words.flatMap((a, i) => words.slice(i + 1).filter((b) => meets(a.r, b.r)).map((b) => `${a.name} × ${b.name}`));
          // a word whose letters stand on two lines
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.parentElement!.checkVisibility() || node.parentElement!.closest('script, style, .sr-only, .skip-link')) continue;
            for (const { 0: word, index } of node.nodeValue!.matchAll(/\S+/g)) {
              range.setStart(node, index);
              range.setEnd(node, index + word.length);
              if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(`"${word}" is cut`);
            }
          }
          return { root: getComputedStyle(document.documentElement).fontSize, found, sideways: document.documentElement.scrollWidth - innerWidth };
        });
        expect(look, route).toEqual({ root: '32px', found: [], sideways: 0 });
      }
    });
  }

  test('each side names its version, leads to its home and offers its own résumé; Tab and the arrow keys go game → data', async ({ page }) => {
    await openAt(page, '/', 1440);
    await expect(page.locator('main h1')).toHaveText('백성은');
    await expect(road(page, 'game').getByRole('heading', { level: 2 })).toBeVisible();
    await expect(road(page, 'data').getByRole('heading', { level: 2 })).toBeVisible();
    const cv = async (id: 'game' | 'data') => (await road(page, id).locator('a[download]').getAttribute('href')) ?? '';
    expect(await cv('game')).toMatch(/\.pdf$/);
    expect(await cv('data')).toMatch(/\.pdf$/);
    expect(await cv('game')).not.toBe(await cv('data'));

    // the page has no footer: the privacy page, which says what a visit leaves behind, stands beside the language
    await expect(page.locator('.nt-header a').first()).toHaveAttribute('href', '/privacy/');

    const order: string[] = [];
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => document.activeElement?.getAttribute('data-choose-variant') ?? document.activeElement?.className ?? ''));
      const ring = await page.evaluate(() => (document.activeElement && document.activeElement !== document.body ? [getComputedStyle(document.activeElement).outlineStyle, getComputedStyle(document.activeElement).outlineWidth] : null));
      if (ring) expect(ring, `focus stop ${i + 1}`).toEqual(['solid', '3px']);
    }
    expect(order.filter((name) => ['game', 'data', 'road__cv'].includes(name))).toEqual(['game', 'road__cv', 'data', 'road__cv']);

    await link(page, 'game').focus();
    await page.keyboard.press('ArrowRight');
    await expect(link(page, 'data')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(link(page, 'game')).toBeFocused();
  });
});

test.describe('walking down a road', () => {
  test('a press anywhere on a road walks down it, then the version opens; coming back you stand at the fork again', async ({ page }) => {
    await openAt(page, '/', 1440);
    const day = await box(road(page, 'data'));
    await page.mouse.click(day.x + day.width * 0.6, day.y + day.height * 0.3); // the picture, not the button
    await expect(page.locator('[data-chooser]')).toHaveAttribute('data-walk', '');
    await expect(road(page, 'data')).toHaveAttribute('data-walking', '');
    await expect(road(page, 'game')).not.toHaveAttribute('data-walking', '');
    await expect(page).toHaveURL(/\/data\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('[data-chooser]')).not.toHaveAttribute('data-walk', '');
    await expect(link(page, 'game')).toBeVisible();
  });

  // in an upright window the night moves up in its frame while the frame grows: no black may show under it or beside it
  for (const [width, height] of [[390, 664], [360, 900], [600, 700], [768, 1024]] as const) {
    test(`${width}×${height}: the night fills its frame from the first step to the last`, async ({ page }) => {
      await openAt(page, '/en/', width, height);
      const bare = await page.evaluate(() => {
        const frame = document.querySelector('.road--game .road__pic')!;
        const gaps = () => {
          const [f, p] = [frame.getBoundingClientRect(), frame.querySelector('img')!.getBoundingClientRect()];
          return Math.max(p.top - f.top, f.bottom - p.bottom, p.left - f.left, f.right - p.right);
        };
        const found = [gaps()];
        document.querySelector('.fork')!.setAttribute('data-walk', '');
        frame.closest('.road')!.setAttribute('data-walking', '');
        frame.getBoundingClientRect(); // the walk begins
        const steps = frame.getAnimations({ subtree: true });
        for (const share of [0.3, 0.6, 1]) {
          for (const step of steps) {
            step.pause();
            step.currentTime = share * Number(step.effect!.getComputedTiming().endTime);
          }
          found.push(gaps());
        }
        return { steps: steps.length, found };
      });
      expect(bare.steps, 'the frame and the picture in it move').toBe(2);
      for (const gap of bare.found) expect(gap).toBeLessThanOrEqual(1);
    });
  }

  test('with reduced motion the version opens at once, without the walk', async ({ page }) => {
    await openAt(page, '/en/', 1440, 900, { reducedMotion: true });
    await page.evaluate(() => {
      new MutationObserver(() => sessionStorage.setItem('walked', '1')).observe(document.querySelector('[data-chooser]')!, { attributes: true });
    });
    await link(page, 'game').click();
    await expect(page).toHaveURL(/\/en\/game\/$/);
    expect(await page.evaluate(() => sessionStorage.getItem('walked'))).toBeNull();
  });

  test('without JavaScript the roads are two plain links', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(link(page, 'data')).toHaveAttribute('href', '/data/');
    await expect(link(page, 'game')).toHaveAttribute('href', '/game/');
    await link(page, 'game').click();
    await expect(page).toHaveURL(/\/game\/$/);
    await context.close();
  });
});

test.describe('the opening shows on every visit (owner ruling 2026-10-07)', () => {
  test('a choice is not remembered, and a value an older build stored is removed', async ({ page }) => {
    await page.goto('/');
    await link(page, 'data').click();
    await expect(page).toHaveURL(/\/data\/$/);
    expect(await memory(page)).toBeNull();
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('a[data-choose-variant]')).toHaveCount(2);
    // a returning visitor whose browser kept an older build's choice still lands on the opening, and the value goes
    await page.evaluate(() => localStorage.setItem('sb:variant', 'data'));
    await page.goto('/en/');
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('a[data-choose-variant]')).toHaveCount(2);
    expect(await memory(page)).toBeNull();
  });

  test('?choose shows it too; the footer link uses it', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('sb:variant', 'game'));
    await page.goto('/?choose');
    await expect(page).toHaveURL(/\/\?choose$/);
    await expect(page.locator('a[data-choose-variant]')).toHaveCount(2);
    await page.goto('/en/?choose');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('old home anchors go to the game home in the same language, whatever was chosen (A-27)', async ({ page }) => {
    await page.goto('/?choose');
    await page.evaluate(() => localStorage.setItem('sb:variant', 'data'));
    await page.goto('/#hello');
    await expect(page).toHaveURL(/\/game\/#hello$/);
    await page.goto('/en/#patch-notes');
    await expect(page).toHaveURL(/\/en\/game\/#patch-notes$/);
  });

  test('A-7: visiting a version page does not write the choice', async ({ page }) => {
    await page.goto('/data/');
    expect(await memory(page)).toBeNull();
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
  });
});
