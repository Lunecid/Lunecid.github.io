// The growth infographic on the four research pages (GrowthQuestLog on /game/research/, GrowthReport on /data/research/,
// both languages): placed right after the page header, no horizontal scroll, keyboard-reachable marks with a visible
// tooltip, the table view, the draw-on (final state without JS and under reduced motion), no CSP violation, no layout
// shift, axe clean.
import type { Page } from '@playwright/test';
import {
  test, expect, collectProblems, collectViolations, dataPath, expectNoAxeViolations, gamePath, horizontalOverflow, openAt, watchViolations,
} from './helpers';

const PAGES = [gamePath('/research/'), gamePath('/research/', 'en'), dataPath('/research/'), dataPath('/research/', 'en')] as const;
const isGame = (route: string) => route.includes('/game/');
/** The marks a keyboard reaches: quest nodes (game, all widths) and the role lane's marks (data, from 1180 px). */
const MARK = (route: string) => (isGame(route) ? '#growth a.gq-node' : '#growth a.gd-mk');

/** Scrolls the whole page in steps so every draw-on part has entered the viewport, then waits for them to finish. */
async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await page.waitForFunction(() => document.querySelectorAll('#growth .gr-wait').length === 0);
}

test.describe('growth infographic (GR)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium');

  for (const route of PAGES) {
    test(`GR-5 ${route}: #growth follows the page header and precedes #interests; content in the page language`, async ({ page }) => {
      const problems = collectProblems(page);
      await openAt(page, route, 1280);
      const order = await page.evaluate(() => Array.from(document.querySelectorAll('main > section[id], main > header, main > div > header')).map((e) => e.id || e.className.split(' ')[0]));
      const g = order.indexOf('growth');
      expect(g, order.join(',')).toBeGreaterThan(-1);
      expect(order.indexOf('interests')).toBeGreaterThan(g);
      const heading = await page.locator('#growth-title').textContent();
      expect(heading).toBe(route.startsWith('/en/') ? 'Growing as a data analyst' : '성장하는 데이터 분석가');
      if (route.startsWith('/en/')) expect(await page.locator('#growth').innerText()).not.toMatch(/[가-힣]/);
      expect(problems).toEqual([]);
    });

    for (const width of [375, 1280]) {
      test(`GR-4 ${route} @${width}: no horizontal scroll; every visible part ends in its final state after scrolling`, async ({ page }) => {
        await openAt(page, route, width);
        await scrollThrough(page);
        const o = await horizontalOverflow(page);
        expect(o.scrollWidth, o.offenders.join(', ')).toBeLessThanOrEqual(o.width);
        // the staggered transitions end within a second or two
        await expect.poll(() => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('#growth [data-gr-i]'))
          .filter((el) => el.getClientRects().length > 0 && Number(getComputedStyle(el).opacity) < 1).map((el) => el.className.toString())), { timeout: 5000 }).toEqual([]);
      });
    }
  }

  test('GR-4: the draw-on — parts below the fold wait, then draw when scrolled to; never above the fold', async ({ page }) => {
    await openAt(page, gamePath('/research/'), 1280, 800);
    const state = await page.evaluate(() => {
      // named change 2026-10-07: the desktop path ([data-gr-path]) is lit by its band, not by the per-part rule (test below)
      const parts = Array.from(document.querySelectorAll<HTMLElement>('#growth .gq-map [data-gr-i]:not([data-gr-path])'));
      const below = parts.filter((el) => el.getBoundingClientRect().top >= innerHeight);
      return { anim: document.querySelector('#growth .gq-map')?.hasAttribute('data-gr-anim'), waiting: below.filter((el) => el.classList.contains('gr-wait')).length, below: below.length,
        aboveWaiting: parts.filter((el) => el.getBoundingClientRect().top < innerHeight && el.getClientRects().length && el.classList.contains('gr-wait')).length };
    });
    expect(state.anim).toBe(true);
    expect(state.below).toBeGreaterThan(0);
    expect(state.waiting).toBe(state.below);
    expect(state.aboveWaiting).toBe(0);
    await page.locator('#gr-q-cog-2026-engagement').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('#growth .gq-map .gr-wait').count()).toBeLessThan(state.waiting);
  });

  test('GR-4 constellation: a path already on screen at load is not shown finished; it draws in order (owner report 2026-10-07)', async ({ page }) => {
    // hold the reveal script for a second so the first paints can be read before it runs
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    await page.route(/\/_astro\/growth-reveal\.[\w-]+\.js$/, async (route) => { await held; await route.continue(); });
    await page.setViewportSize({ width: 1280, height: 1500 });
    // a module script delays DOMContentLoaded, so wait for the parsed path and two painted frames instead
    await page.goto(gamePath('/research/'), { waitUntil: 'commit' });
    await page.waitForSelector('#growth .gq-node:last-of-type', { state: 'attached' });
    // 2026-12-11 (named change): the SAC paper's step made the map nine columns, so the top cards are narrower and the
    // tallest (the SAC card, 630 px at 1280) puts the band at 1337 px, past 85 % of this 1500 px viewport. As in the
    // lanes test below, the band is brought on screen before the reveal script runs.
    await page.evaluate(() => {
      const band = document.querySelector('#growth .gq-path')!;
      scrollTo({ top: scrollY + band.getBoundingClientRect().top - 300, behavior: 'instant' });
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    const read = () => page.evaluate(() => {
      const band = document.querySelector('#growth .gq-path')!.getBoundingClientRect();
      const lines = Array.from(document.querySelectorAll<SVGLineElement>('#growth .gq-path line'));
      const pops = Array.from(document.querySelectorAll<HTMLElement>('#growth .gq-node .gq-node__pop'));
      return {
        bandOnScreen: band.top < innerHeight * 0.85,
        hidden: lines.filter((l) => /^matrix\(0, 0, 0, 0,/.test(getComputedStyle(l).transform)).length,
        lines: lines.length,
        popsHidden: pops.filter((p) => getComputedStyle(p).opacity === '0').length,
        pops: pops.length,
        lit: lines.filter((l) => l.classList.contains('gr-lit')).length,
        k: Array.from(document.querySelectorAll<HTMLElement>('#growth .gq-seg')).map((l) => Number(l.style.getPropertyValue('--gr-k'))),
      };
    });
    const before = await read();
    expect(before.bandOnScreen).toBe(true);
    expect(before.lit).toBe(0);
    expect(before.hidden).toBe(before.lines); // no finished path before the draw
    expect(before.popsHidden).toBe(before.pops);
    release();
    await expect.poll(async () => (await read()).lit, { timeout: 10_000 }).toBe(before.lines);
    const after = await read();
    expect(after.k).toEqual([...after.k].sort((a, b) => a - b)); // segments draw in path order
    expect(new Set(after.k).size).toBe(after.k.length);
    await expect.poll(async () => (await read()).hidden, { timeout: 10_000 }).toBe(0);
  });

  for (const lang of ['ko', 'en'] as const) {
    test(`constellation (${lang}): every star stands on the line of its card's level; labels, stars and cards keep clear of each other; tooltips stay inside the map and off the other stars (1000 to 1920)`, async ({ page }) => {
      test.setTimeout(120_000);
      for (const width of [1000, 1068, 1180, 1280, 1440, 1920]) {
        await openAt(page, gamePath('/research/', lang), width, 900, { reducedMotion: true });
        const map = await page.locator('#growth .gq-map').evaluate((root) => {
          const rect = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
          const mid = (el: Element) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
          const words = (el: Element) => { const range = document.createRange(); range.selectNodeContents(el); return rect(range.getBoundingClientRect()); };
          const all = (sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
          const line = new Map(all('.gq-lvl').map((el) => [el.textContent, mid(el)]));
          return {
            levels: [...line.keys()],
            linesEnd: root.querySelector('.gq-axis')!.getBoundingClientRect().right,
            openSlot: root.querySelector('.gq-q--lock')!.getBoundingClientRect().left,
            off: all('.gq-node:not(.gq-node--lock)').map((star) => {
              const level = root.querySelector(`${star.getAttribute('href')} .gq-badge b`)!.textContent;
              return { level, by: Math.abs(mid(star) - line.get(level)!) };
            }),
            parts: [
              ...all('.gq-axis > span, .gq-mark').map((el) => ({ name: el.textContent!, ...words(el) })),
              ...all('.gq-node i').map((el, i) => ({ name: `star ${i + 1}`, ...rect(el.getBoundingClientRect()) })),
              ...all('.gq-q').map((el) => ({ name: el.id, ...rect(el.getBoundingClientRect()) })),
            ],
          };
        });
        expect(map.levels, `@${width}`).toEqual(['Lv.1', 'Lv.2', 'Lv.3', 'Lv.4']);
        expect(map.linesEnd, `@${width}: an open slot has no level, so no level line reaches it`).toBeLessThanOrEqual(map.openSlot + 0.5);
        expect(map.off).toHaveLength(8);
        for (const { level, by } of map.off) expect(by, `@${width}: a ${level} star off its line`).toBeLessThanOrEqual(0.6);
        const clashes = map.parts.flatMap((a, i) => map.parts.slice(i + 1)
          .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          .map((b) => `${a.name} × ${b.name}`));
        expect(clashes, `@${width}`).toEqual([]);

        for (const star of await page.locator('#growth .gq-node').all()) {
          await star.hover();
          const tip = star.locator('.gq-tip');
          await expect(tip).toBeVisible();
          const seen = await tip.evaluate((el) => {
            const t = el.getBoundingClientRect();
            const m = el.closest('.gq-map')!.getBoundingClientRect();
            const over = Array.from(document.querySelectorAll<HTMLElement>('#growth .gq-node')).filter((other) => {
              const r = other.querySelector('i')!.getBoundingClientRect();
              return !other.contains(el) && r.left < t.right && t.left < r.right && r.top < t.bottom && t.top < r.bottom;
            }).map((other) => other.getAttribute('href'));
            return { left: t.left - m.left, right: m.right - t.right, over };
          });
          const name = `@${width} ${await star.getAttribute('href')}`;
          expect(seen.left, `${name}: tooltip past the map's left edge`).toBeGreaterThanOrEqual(-0.5);
          expect(seen.right, `${name}: tooltip past the map's right edge`).toBeGreaterThanOrEqual(-0.5);
          expect(seen.over, `${name}: stars under the tooltip`).toEqual([]);
        }
      }
    });
  }

  test('constellation: nothing of it shows while the page is still arriving (its cards would push the band down)', async ({ page }) => {
    await openAt(page, gamePath('/research/'), 1280);
    const seen = await page.evaluate(() => {
      const map = document.querySelector('.gq-map')!;
      const next = document.querySelector('.gq-plog')!; // the parser reaches it once the map is complete
      const visibility = () => getComputedStyle(map).visibility;
      const whole = visibility();
      next.remove();
      const partial = visibility();
      map.after(next);
      return { whole, partial, again: visibility() };
    });
    expect(seen).toEqual({ whole: 'visible', partial: 'hidden', again: 'visible' });
  });

  test('constellation: below 1000px the rail draws no path and no level lines', async ({ page }) => {
    await openAt(page, gamePath('/research/'), 999, 900, { reducedMotion: true });
    await expect(page.locator('#growth .gq-axis')).toBeHidden();
    await expect(page.locator('#growth .gq-path')).toBeHidden();
  });

  test('GR-4 lanes (general version): a role chart on screen at load is not shown finished; it draws step by step, marks as the line reaches them (owner 2026-10-07)', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    await page.route(/\/_astro\/growth-reveal\.[\w-]+\.js$/, async (route) => { await held; await route.continue(); });
    await page.setViewportSize({ width: 1280, height: 1500 });
    await page.goto(dataPath('/research/'), { waitUntil: 'commit' });
    await page.waitForSelector('#growth .gd-lanes .gd-keylbl:last-of-type', { state: 'attached' });
    await page.evaluate(() => {
      const band = document.querySelector('#growth [data-gr-band="role"]')!;
      scrollTo({ top: scrollY + band.getBoundingClientRect().top - 300, behavior: 'instant' });
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    const read = () => page.evaluate(() => {
      const band = document.querySelector('#growth [data-gr-band="role"]')!.getBoundingClientRect();
      const lines = Array.from(document.querySelectorAll<SVGLineElement>('#growth [data-gr-band="role"] .gd-line'));
      const marks = Array.from(document.querySelectorAll<HTMLElement>('#growth .gd-mk i'));
      const delay = (el: Element) => parseFloat(getComputedStyle(el).transitionDelay) * (getComputedStyle(el).transitionDelay.endsWith('ms') ? 1 : 1000);
      return {
        bandOnScreen: band.top >= 0 && band.top < innerHeight * 0.85,
        hidden: lines.filter((l) => /^matrix\(0, 0, 0, 0,/.test(getComputedStyle(l).transform)).length,
        lines: lines.length,
        marksHidden: marks.filter((m) => getComputedStyle(m).opacity === '0').length,
        marks: marks.length,
        lit: lines.filter((l) => l.classList.contains('gr-lit')).length,
        markDelays: marks.map(delay),
      };
    });
    const before = await read();
    expect(before.bandOnScreen).toBe(true);
    expect(before.lines).toBeGreaterThanOrEqual(7);
    expect(before.lit).toBe(0);
    expect(before.hidden).toBe(before.lines);
    expect(before.marksHidden).toBe(before.marks);
    release();
    await expect.poll(async () => (await read()).lit, { timeout: 10_000 }).toBe(before.lines);
    const after = await read();
    // one beat per project: the last mark pops seconds after the first, not in a blink
    expect(after.markDelays).toEqual([...after.markDelays].sort((a, b) => a - b));
    expect(after.markDelays.at(-1)! - after.markDelays[0]!).toBeGreaterThanOrEqual(3000);
    await expect.poll(async () => (await read()).hidden, { timeout: 15_000 }).toBe(0);
    await expect.poll(async () => (await read()).marksHidden, { timeout: 15_000 }).toBe(0);
  });

  for (const route of [gamePath('/research/'), dataPath('/research/')]) {
    test(`GR-4 ${route}: reduced motion and no JS show the final state at once`, async ({ browser }) => {
      for (const opts of [{ reducedMotion: 'reduce' as const }, { javaScriptEnabled: false }]) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
        const page = await context.newPage();
        await page.goto(route, { waitUntil: 'networkidle' });
        expect(await page.locator('#growth .gr-wait').count(), JSON.stringify(opts)).toBe(0);
        expect(await page.locator('#growth [data-gr-anim]').count(), JSON.stringify(opts)).toBe(0);
        await context.close();
      }
    });
  }

  for (const route of PAGES) {
    test(`GR-4 ${route}: marks take keyboard focus (≥ 44 px targets) and show their tooltip; the table opens`, async ({ page }) => {
      await openAt(page, route, 1280);
      await scrollThrough(page);
      const marks = page.locator(MARK(route));
      const count = await marks.count();
      expect(count).toBeGreaterThanOrEqual(7);
      for (let i = 0; i < count; i++) {
        const mark = marks.nth(i);
        const b = await mark.boundingBox();
        expect(b!.width).toBeGreaterThanOrEqual(44);
        expect(b!.height).toBeGreaterThanOrEqual(44);
      }
      // reach the first mark from the element before it with Tab
      await marks.first().evaluate((el) => {
        const all = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, summary, [tabindex="0"]'));
        all[all.indexOf(el as HTMLElement) - 1]?.focus();
      });
      await page.keyboard.press('Tab');
      await expect(marks.first()).toBeFocused();
      const tip = marks.first().locator(isGame(route) ? '.gq-tip' : '.gd-tip');
      await expect(tip).toBeVisible();
      await expect.poll(() => tip.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.5);
      const outline = await marks.first().evaluate((el) => getComputedStyle(el).outlineStyle);
      expect(outline).not.toBe('none');
      // the mark links to its card / column
      const href = await marks.first().getAttribute('href');
      expect(await page.locator(href!).count()).toBe(1);
      // table view
      const summary = page.locator('#growth details summary');
      expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#growth details table')).toBeVisible();
      // owner 2026-12-11 (named): ten rows, eight steps (the ACM SAC 2027 paper joined the timeline) and two open slots.
      // owner 2026-12-20 (named change): nine rows, the M.S. thesis slot closed (approved; it has no timeline step)
      expect(await page.locator('#growth details tbody th[scope="row"]').count()).toBe(9);
    });
  }

  test('GR-4: no CSP violation, no console error and CLS ≤ 0.02 on the four research pages (load and scroll)', async ({ page }) => {
    await watchViolations(page);
    for (const route of PAGES) {
      const problems = collectProblems(page);
      await openAt(page, route, 1280);
      await page.evaluate(() => {
        (window as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await scrollThrough(page);
      await page.waitForTimeout(300);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      expect(cls, route).toBeLessThanOrEqual(0.02);
      expect(await collectViolations(page), route).toEqual([]);
      expect(problems, route).toEqual([]);
      page.removeAllListeners('console');
      page.removeAllListeners('pageerror');
      page.removeAllListeners('response');
    }
  });

  for (const route of PAGES) {
    for (const width of [375, 1280]) {
      test(`GR-4 ${route} @${width}: axe clean on #growth with the table open`, async ({ page }) => {
        await openAt(page, route, width, 900, { reducedMotion: true });
        await page.locator('#growth details').evaluate((d) => { (d as HTMLDetailsElement).open = true; });
        await expectNoAxeViolations(page, `${route} @${width}`);
      });
    }
  }

  // owner 2026-10-06: the thesis title (one source: research-page.ts ongoing). owner 2026-12-10 (named change): the PUBG
  // working title left with the planned slot (the study is the ACM SAC 2027 paper now), so no working title is shown.
  // owner 2026-12-20 (named change): the thesis was approved (2026-12-18); its final title (spaced "리그 오브 레전드", no
  // hyphen in "Win Probability") moved from the growth slot and the in-progress list to the publication list
  const THESIS = { ko: '리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구', en: 'A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends' };
  const DRAFT = { ko: '리그오브레전드에서', en: 'Win-Probability' };
  const PUBG = 'Surviving a Shrinking Habitat';
  for (const route of PAGES) {
    test(`GR titles ${route} @375: the thesis title shows in the publication list, not in the growth slots or the in-progress list; no working title; no overflow`, async ({ page }) => {
      const lang = route.startsWith('/en/') ? 'en' : 'ko';
      await openAt(page, route, 375);
      await scrollThrough(page);
      for (const scope of ['#growth', '#in-progress']) {
        const text = await page.locator(scope).innerText();
        expect(text, scope).not.toContain(THESIS[lang]);
        expect(text, scope).not.toContain(DRAFT[lang]);
        expect(text, scope).not.toContain(PUBG);
        expect(text, scope).not.toContain(`${lang === 'ko' ? '가제' : 'Working title'}:`);
      }
      expect(await page.locator('#publications article.pub[data-paper="ms-thesis-engagement-value"] .pub__title').innerText()).toContain(THESIS[lang]);
      const sticking = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('#growth .gq-q--lock, #growth .gd-smc--fut, #growth .gd-fut, #in-progress li'))) {
          if (el.getClientRects().length === 0) continue;
          const box = el.getBoundingClientRect();
          if (box.right > document.documentElement.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} ${Math.round(box.right)} ${el.scrollWidth}/${el.clientWidth}`);
        }
        return out;
      });
      expect(sticking).toEqual([]);
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, o.offenders.join(', ')).toBeLessThanOrEqual(o.width);
    });
  }

  test('GR titles: /records/ (both versions, both languages) shows the final thesis title on the education row', async ({ page }) => {
    for (const route of [gamePath('/records/'), gamePath('/records/', 'en'), dataPath('/records/'), dataPath('/records/', 'en')]) {
      await page.goto(route, { waitUntil: 'load' });
      const lang = route.startsWith('/en/') ? 'en' : 'ko';
      const education = await page.locator('#education').innerText();
      expect(education, route).toContain(THESIS[lang]);
      expect(education, route).toContain(lang === 'ko' ? '(2026년 12월 인준)' : '(approved Dec 2026)');
      expect(education, route).not.toContain(DRAFT[lang]);
    }
  });

  test('GR-4: print shows the final state and hides the closed table', async ({ page }) => {
    await openAt(page, gamePath('/research/'), 1280, 800);
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('#growth .gq-q').evaluateAll((els) => els.filter((el) => Number(getComputedStyle(el).opacity) < 1).length)).toBe(0);
    expect(await page.locator('#growth details').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });
});
