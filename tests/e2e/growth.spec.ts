// The growth picture on the four research pages (src/components/{game,museum}/Growth*.astro): its place, the light that
// comes on once, words clear of the drawing, the keyboard, the table, print, no violation, no layout shift, axe clean.
import type { Page } from '@playwright/test';
import {
  test, expect, collectProblems, collectViolations, dataPath, expectNoAxeViolations, gamePath, horizontalOverflow, openAt, watchViolations,
} from './helpers';

const PAGES = [gamePath('/research/'), gamePath('/research/', 'en'), dataPath('/research/'), dataPath('/research/', 'en')] as const;
const isGame = (route: string) => route.includes('/game/');
/** Text without the joiners that keep a word or a name on one line. */
const plain = (text: string) => text.replace(/\u2060/g, '').replace(/\u00a0/g, ' ');
/** What a keyboard reaches in the picture: a point of the tube (from 1280 px on), the name of a plane (at every width). */
const MARK = (route: string) => (isGame(route) ? '#growth a.grow-tube__quest' : '#growth a.grow-work');

/** Scrolls the whole page in steps, so every part has been on screen, and waits until each one is lit. */
async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#growth [data-grow]')).every((part) => part.getClientRects().length === 0 || part.hasAttribute('data-lit')));
}
/** How much of the picture is drawn: lit points of the tube, planes at their full width. */
const drawn = (page: Page) => page.evaluate(() => {
  const all = (sel: string) => Array.from(document.querySelectorAll(sel)).filter((el) => el.getClientRects().length > 0);
  return {
    points: all('#growth .grow-tube__quest .grow-tube__point').filter((el) => getComputedStyle(el, '::before').opacity === '1').length,
    planes: all('#growth .grow-work__plane').filter((el) => ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(el).transform)).length,
  };
});
const ALL = (route: string) => (isGame(route) ? { points: 8, planes: 0 } : { points: 0, planes: 8 });

test.describe('growth picture', () => {
  test.skip(({ browserName }) => browserName !== 'chromium');

  for (const route of PAGES) {
    test(`${route}: the papers come first, the growth picture closes the page, in the page's language`, async ({ page }) => {
      const problems = collectProblems(page);
      await openAt(page, route, 1280);
      const order = await page.locator('main section[id]').evaluateAll((all) => all.map((el) => el.id));
      expect(order).toEqual(['publications', 'in-progress', 'interests', 'growth']);
      expect(await page.locator('#growth-title').textContent()).toBe(route.startsWith('/en/') ? 'Growing as a data analyst' : '성장하는 데이터 분석가');
      if (route.startsWith('/en/')) expect(await page.locator('#growth').innerText()).not.toMatch(/[가-힣]/);
      expect(problems).toEqual([]);
    });

    test(`${route}: no sideways scroll on a phone or a desktop; every part is lit once it has been on screen`, async ({ page }) => {
      for (const width of [375, 1280]) {
        await openAt(page, route, width);
        await scrollThrough(page);
        const o = await horizontalOverflow(page);
        expect(o.scrollWidth, `@${width} ${o.offenders.join(', ')}`).toBeLessThanOrEqual(o.width);
      }
      await expect.poll(() => drawn(page), { timeout: 10_000 }).toEqual(ALL(route));
    });
  }

  for (const route of [gamePath('/research/'), dataPath('/research/')]) {
    test(`${route}: a picture on screen at load is not shown finished; it comes on once, in the order of time`, async ({ page }) => {
      // hold the reveal script, so the first paints can be read before it runs
      let release!: () => void;
      const held = new Promise<void>((r) => { release = r; });
      await page.route(/\/_astro\/[^/]*growth[^/]*\.js$/i, async (r) => { await held; await r.continue(); });
      await page.setViewportSize({ width: 1440, height: 1500 });
      await page.goto(route, { waitUntil: 'commit' });
      await page.waitForSelector('#growth .grow-more', { state: 'attached' });
      const picture = isGame(route) ? '.grow-tube__plot' : '.grow-years';
      await page.evaluate((sel) => {
        scrollTo({ top: scrollY + document.querySelector(sel)!.getBoundingClientRect().top - 300, behavior: 'instant' });
        return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }, picture);
      expect(await drawn(page)).toEqual({ points: 0, planes: 0 });
      // the words are there from the start: only the light waits
      expect(await page.locator(`${MARK(route)} b`).first().isVisible()).toBe(true);
      release();
      await expect(page.locator(picture)).toHaveAttribute('data-lit', '', { timeout: 10_000 });
      const waits = await page.locator(isGame(route) ? '#growth .grow-tube__quest .grow-tube__point' : '#growth .grow-work__plane')
        .evaluateAll((all, pseudo) => all.map((el) => parseFloat(getComputedStyle(el, pseudo).transitionDelay)), isGame(route) ? '::before' : undefined);
      expect(waits).toEqual([...waits].sort((a, b) => a - b));
      expect(new Set(waits).size).toBe(8);
      await expect.poll(() => drawn(page), { timeout: 15_000 }).toEqual(ALL(route));
    });

    test(`${route}: with reduced motion and without scripts everything is there at once`, async ({ browser }) => {
      for (const opts of [{ reducedMotion: 'reduce' as const }, { javaScriptEnabled: false }]) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
        const page = await context.newPage();
        await page.goto(route, { waitUntil: 'networkidle' });
        expect(await drawn(page), JSON.stringify(opts)).toEqual(ALL(route));
        await context.close();
      }
    });
  }

  for (const lang of ['ko', 'en'] as const) {
    test(`the tube (${lang}): words keep clear of it and of each other; tooltips stay on the page and off the other points`, async ({ page }) => {
      test.setTimeout(120_000);
      for (const width of [1280, 1366, 1440, 1920]) {
        await openAt(page, gamePath('/research/', lang), width, 1000, { reducedMotion: true });
        const found = await page.locator('#growth .grow-tube').evaluate((root) => {
          const words: { quest: number; text: string; r: DOMRect }[] = [];
          const range = document.createRange();
          root.querySelectorAll('.grow-tube__quests > li').forEach((quest, i) => {
            const walker = document.createTreeWalker(quest, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              const text = node.textContent!.trim();
              if (!text || node.parentElement!.closest('.grow-tube__tip, .sr-only')) continue;
              range.selectNodeContents(node);
              for (const r of range.getClientRects()) if (r.width > 2) words.push({ quest: i, text, r });
            }
          });
          const path = root.querySelector<SVGPathElement>('.grow-tube__glass path')!;
          const m = path.getScreenCTM()!;
          const tube = Array.from({ length: Math.ceil(path.getTotalLength() / 2) }, (_, i) => path.getPointAtLength(i * 2)).map((p) => ({ x: p.x * m.a + m.e, y: p.y * m.d + m.f }));
          const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(a0 - b1, b0 - a1, 0);
          const near = words.flatMap(({ quest, text, r }) => [
            ...(tube.some((p) => Math.hypot(gap(r.left, r.right, p.x, p.x), gap(r.top, r.bottom, p.y, p.y)) < 5) ? [`${text} on the tube`] : []),
            ...words.filter((other) => other.quest > quest && Math.hypot(gap(r.left, r.right, other.r.left, other.r.right), gap(r.top, r.bottom, other.r.top, other.r.bottom)) < 8).map((other) => `${text} × ${other.text}`),
          ]);
          return { named: new Set(words.map((w) => w.quest)).size, near };
        });
        expect(found, `@${width}: eight steps and one open slot`).toEqual({ named: 9, near: [] });

        const quests = await page.locator('#growth .grow-tube__quest').all();
        expect(quests).toHaveLength(8);
        for (const quest of quests) {
          await quest.locator('.grow-tube__point').hover();
          const tip = quest.locator('.grow-tube__tip');
          await expect(tip).toBeVisible();
          const seen = await tip.evaluate((el) => {
            const t = el.getBoundingClientRect();
            const over = Array.from(document.querySelectorAll('#growth .grow-tube__point')).filter((point) => {
              const r = point.getBoundingClientRect();
              const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
              return !point.closest('li')!.contains(el) && x > t.left - 8 && x < t.right + 8 && y > t.top - 8 && y < t.bottom + 8;
            }).length;
            return { left: t.left, right: document.documentElement.clientWidth - t.right, over };
          });
          const name = `@${width} ${await quest.getAttribute('href')}`;
          expect(Math.min(seen.left, seen.right), name).toBeGreaterThanOrEqual(0);
          expect(seen.over, `${name}: points under the tooltip`).toBe(0);
        }
      }
    });

    test(`the notes of the tube (${lang}): the pointer may walk into one, Escape puts it away until the pointer or the focus comes again`, async ({ page }) => {
      await openAt(page, gamePath('/research/', lang), 1440, 1000, { reducedMotion: true });
      const quest = page.locator('#growth .grow-tube__quest').nth(2);
      const note = quest.locator('.grow-tube__tip');
      const point = quest.locator('.grow-tube__point');
      const shown = () => note.evaluate((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
      await point.scrollIntoViewIfNeeded();
      await point.hover();
      await expect.poll(shown).toBe(true);
      const [from, to] = [(await point.boundingBox())!, (await note.boundingBox())!];
      const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(from.x + from.width / 2 + ((end.x - from.x - from.width / 2) * i) / 12, from.y + from.height / 2 + ((end.y - from.y - from.height / 2) * i) / 12);
        expect(await shown(), `step ${i} of 12 on the way into the note`).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect.poll(shown).toBe(false);
      await page.mouse.move(5, 5);
      await point.hover();
      await expect.poll(shown, { message: 'the pointer comes again' }).toBe(true);
      await page.mouse.move(5, 5);
      await expect.poll(shown).toBe(false);
      // the same with the keyboard
      await page.locator('#growth .grow-tube__quest').nth(1).focus();
      await page.keyboard.press('Tab');
      await expect(quest).toBeFocused();
      await expect.poll(shown).toBe(true);
      await page.keyboard.press('Escape');
      await expect.poll(shown).toBe(false);
      await expect(quest, 'Escape leaves the focus where it is').toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect.poll(shown, { message: 'the focus comes again' }).toBe(true);
    });

    test(`the years (${lang}): no word lies on a plane, on another project's words or on the name of a level`, async ({ page }) => {
      for (const width of [335, 390, 768, 1088, 1280, 1920]) {
        await openAt(page, dataPath('/research/', lang), width, 1000, { reducedMotion: true });
        const found = await page.locator('#growth .grow-years').evaluate((root) => {
          const range = document.createRange();
          const words = (el: Element) => Array.from(el.querySelectorAll('b, span:not(.grow-work__role)')).flatMap((part) => { range.selectNodeContents(part); return Array.from(range.getClientRects()); }).filter((r) => r.width > 2);
          const hit = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const names = Array.from(root.querySelectorAll('.grow-work__name'), (el) => ({ text: el.querySelector('b')!.textContent!, r: words(el) }));
          const planes = Array.from(root.querySelectorAll('.grow-work__plane'), (el) => el.getBoundingClientRect());
          const levels = Array.from(root.querySelectorAll('.grow-years__levels li')).filter((el) => el.getClientRects().length > 0).map((el) => { range.selectNodeContents(el); return range.getBoundingClientRect(); });
          const hits = names.flatMap(({ text, r }, i) => r.flatMap((line) => [
            ...planes.flatMap((plane, k) => (hit(line, plane) ? [`${text} on plane ${k + 1}`] : [])),
            ...levels.flatMap((level) => (hit(line, level) ? [`${text} on the name of a level`] : [])),
            ...names.slice(i + 1).flatMap((other) => (other.r.some((b) => hit(line, b)) ? [`${text} on ${other.text}`] : [])),
          ]));
          return { names: names.length, planes: planes.length, hits: [...new Set(hits)] };
        });
        expect(found, `@${width}`).toEqual({ names: 8, planes: 8, hits: [] });
      }
    });
  }

  for (const route of PAGES) {
    test(`${route}: marks take the keyboard's focus (≥ 44 px) and lead to their row; the table opens`, async ({ page }) => {
      await openAt(page, route, 1280, 900, { reducedMotion: true });
      const marks = page.locator(MARK(route));
      expect(await marks.count()).toBe(8);
      for (const mark of await marks.all()) {
        const box = (await mark.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        expect(await page.locator((await mark.getAttribute('href'))!).count()).toBe(1);
      }
      // reach the first mark from the element before it with Tab
      await marks.first().evaluate((el) => {
        const all = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, summary, [tabindex="0"]')).filter((other) => other.getClientRects().length > 0);
        all[all.indexOf(el as HTMLElement) - 1]?.focus();
      });
      await page.keyboard.press('Tab');
      await expect(marks.first()).toBeFocused();
      // the ring goes round the point or the name, not round the whole link
      const ring = marks.first().locator(isGame(route) ? '.grow-tube__point' : '.grow-work__name');
      expect(await ring.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
      if (isGame(route)) await expect.poll(() => marks.first().locator('.grow-tube__tip').evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);

      const summary = page.locator('#growth details summary');
      expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#growth details table')).toBeVisible();
      // eight steps and one open slot
      expect(await page.locator('#growth details tbody th[scope="row"]').count()).toBe(9);
    });
  }

  test('no CSP violation, no console error and CLS ≤ 0.02 on the four research pages (load and scroll)', async ({ page }) => {
    await watchViolations(page);
    for (const route of PAGES) {
      const problems = collectProblems(page);
      await openAt(page, route, 1280);
      await page.evaluate(() => {
        const seen = window as unknown as { __cls: number };
        seen.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) seen.__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await scrollThrough(page);
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), route).toBeLessThanOrEqual(0.02);
      expect(await collectViolations(page), route).toEqual([]);
      expect(problems, route).toEqual([]);
      for (const event of ['console', 'pageerror', 'response'] as const) page.removeAllListeners(event);
    }
  });

  for (const route of PAGES) {
    test(`${route}: axe clean with the table open, on a phone and a desktop`, async ({ page }) => {
      for (const width of [375, 1280]) {
        await openAt(page, route, width, 900, { reducedMotion: true });
        await page.locator('#growth details').evaluate((d) => { (d as HTMLDetailsElement).open = true; });
        await expectNoAxeViolations(page, `${route} @${width}`);
      }
    });
  }

  test('print: the list and the planes are there without the light, the fold stays out', async ({ page }) => {
    for (const route of [gamePath('/research/'), dataPath('/research/')]) {
      await openAt(page, route, 1280, 800);
      await page.emulateMedia({ media: 'print' });
      expect(await page.locator('#growth details').evaluate((el) => getComputedStyle(el).display), route).toBe('none');
      if (isGame(route)) {
        await expect(page.locator('#growth .grow-tube')).toBeHidden();
        expect(await page.locator('#growth .grow-quest').evaluateAll((all) => all.filter((el) => el.getClientRects().length > 0).length)).toBe(9);
      } else {
        expect((await drawn(page)).planes).toBe(8);
      }
      await page.emulateMedia({ media: null });
    }
  });

  // The thesis title has one home, the publication list: no slot of the picture and no row of the in-progress list repeats
  // it, and no working title is left anywhere.
  const THESIS = { ko: '리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구', en: 'A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends' };
  const DRAFT = { ko: '리그오브레전드에서', en: 'Win-Probability' };
  const PUBG = 'Surviving a Shrinking Habitat';
  for (const route of PAGES) {
    test(`${route} @375: the thesis title stands in the publication list only; no working title; the open slot fits`, async ({ page }) => {
      const lang = route.startsWith('/en/') ? 'en' : 'ko';
      await openAt(page, route, 375);
      await scrollThrough(page);
      for (const scope of ['#growth', '#in-progress']) {
        const text = plain(await page.locator(scope).innerText());
        for (const title of [THESIS[lang], DRAFT[lang], PUBG, `${lang === 'ko' ? '가제' : 'Working title'}:`]) expect(text, scope).not.toContain(title);
      }
      expect(plain(await page.locator('#publications article.pub[data-paper="ms-thesis-engagement-value"] .pub__title').innerText())).toContain(THESIS[lang]);
      const slots = page.locator('#growth .grow-quest--open, #in-progress li').filter({ visible: true });
      await expect(slots).toHaveCount(isGame(route) ? 2 : 1); // the general version's open slot is only in its table
      expect(await slots.evaluateAll((all) => all
        .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className))).toEqual([]);
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, o.offenders.join(', ')).toBeLessThanOrEqual(o.width);
    });
  }

  test('/records/ (both versions, both languages) shows the final thesis title on the education row', async ({ page }) => {
    for (const route of [gamePath('/records/'), gamePath('/records/', 'en'), dataPath('/records/'), dataPath('/records/', 'en')]) {
      await page.goto(route, { waitUntil: 'load' });
      const lang = route.startsWith('/en/') ? 'en' : 'ko';
      const education = plain(await page.locator('#education').innerText());
      expect(education, route).toContain(THESIS[lang]);
      expect(education, route).toContain(lang === 'ko' ? '(2026년 12월 인준)' : '(approved Dec 2026)');
      expect(education, route).not.toContain(DRAFT[lang]);
    }
  });
});
