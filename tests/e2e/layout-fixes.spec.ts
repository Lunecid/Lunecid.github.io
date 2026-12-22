// Places where two parts of a page can meet, words can split or a rank can turn over when either side changes.
import type { Page } from '@playwright/test';
import { test, expect, box, dataPath, gamePath, openAt, type Box } from './helpers';
import { ACCOUNTS_ORIGIN } from './ports';

const LANGS = ['ko', 'en'] as const;
const over = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.describe('the title menu of the game home', () => {
  for (const lang of LANGS) {
    test(`${gamePath('/', lang)}: under the words, on their left edge, and clear of the picture's credit`, async ({ page }) => {
      await openAt(page, gamePath('/', lang), 960);
      const covered: string[] = [];
      for (const width of [960, 980, 1000, 1024, 1200, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const [words, menu, credit] = await Promise.all(['.title__now', '#main-menu', '.title__credit'].map((selector) => box(page.locator(selector))));
        expect(menu!.x, `${width}px: left edge`).toBeCloseTo(words!.x, 0);
        expect(menu!.y, `${width}px: under the words`).toBeGreaterThanOrEqual(words!.y + words!.height);
        expect(menu!.x + menu!.width, `${width}px: the street stays in view beside it`).toBeLessThan(width - 400);
        if (over(menu!, credit!)) covered.push(`${width}px: menu to ${Math.round(menu!.x + menu!.width)}, credit from ${Math.round(credit!.x)}`);
      }
      expect(covered, 'the credit lies over the menu').toEqual([]);
    });
  }
});

test.describe('the status window of the player log: nothing on it covers anything else', () => {
  for (const lang of LANGS) {
    test(gamePath('/player-log/', lang), async ({ page }) => {
      await openAt(page, gamePath('/player-log/', lang), 375);
      for (const width of [320, 375, 768, 1068, 1160, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const card = await box(page.locator('.mcard'));
        const parts = await page.locator('.mcard :is(.mcard__title, .mcard__photo, .mcard__field, .mcard__talk)').all();
        expect(parts.length, 'title, photo, three fields and the talk').toBe(6);
        const boxes = await Promise.all(parts.map(box));
        const names = await Promise.all(parts.map((part) => part.evaluate((el) => `${el.classList[0]} ${el.textContent!.trim().slice(0, 12)}`)));
        const met = boxes.flatMap((a, i) => [
          ...(a.x < card.x || a.x + a.width > card.x + card.width || a.y + a.height > card.y + card.height ? [`${names[i]} outside the card`] : []),
          ...boxes.slice(i + 1).flatMap((b, j) => (over(a, b) ? [`${names[i]} over ${names[i + 1 + j]}`] : [])),
        ]);
        expect(met, `${width}px`).toEqual([]);
        // parts that touch do not lie over each other either, and a card may be squeezed without any of them meeting
        const [title, photo] = [boxes[names.findIndex((name) => name.startsWith('mcard__title'))]!, boxes[names.findIndex((name) => name.startsWith('mcard__photo'))]!];
        expect(title.x - (photo.x + photo.width), `${width}px: room between the photo and the title`).toBeGreaterThan(8);
        if (width >= 1068) expect(card.width, `${width}px: the card`).toBeGreaterThan(400);
      }
    });
  }
});

test.describe('the favourite games of the player log', () => {
  for (const lang of LANGS) {
    test(`${gamePath('/player-log/', lang)}: every name whole in its row, the list beside the words, no sideways scroll`, async ({ page }) => {
      await openAt(page, gamePath('/player-log/', lang), 734);
      for (const width of [734, 768, 1024, 1068, 1100, 1130, 1160, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const look = await page.evaluate(() => {
          const names = [...document.querySelectorAll('.fg__tab span')];
          return {
            names: names.length,
            cut: names.filter((name) => name.getBoundingClientRect().right > name.parentElement!.getBoundingClientRect().right + 0.5 || name.scrollWidth > name.clientWidth + 1).map((name) => name.textContent),
            scrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          };
        });
        expect(look, `${width}px`).toEqual({ names: 9, cut: [], scrolls: false });
        expect(over(await box(page.locator('.fg__list')), await box(page.locator('.fg__games'))), `${width}px: the list over the words`).toBe(false);
      }
    });
  }
});

// The page's own `display` must not beat [hidden]: each achievement shows one state, never both.
test.describe('site achievements show one state each', () => {
  for (const [lang, locked, unlocked] of [['ko', '잠김', '업적 달성'], ['en', 'Locked', 'Achievement unlocked']] as const) {
    const route = gamePath('/player-log/', lang);
    test(`${route}: "${locked}" on a first visit`, async ({ page }) => {
      await openAt(page, route, 1440);
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        const items = await page.locator('.site-ach__item').all();
        expect(items.length).toBeGreaterThan(3);
        for (const item of items) await expect(item.locator('[data-ach-state]').filter({ visible: true })).toHaveText([locked]);
      }
    });

    test(`${route}: "${unlocked}" once it is earned`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('sb:achievements', JSON.stringify({ 'abstract-reader': new Date().toISOString() })));
      await openAt(page, route, 1440);
      const item = page.locator('.site-ach__item[data-ach-id="abstract-reader"]');
      await expect(item).toHaveAttribute('data-unlocked', 'true');
      await expect(item.locator('[data-ach-state]').filter({ visible: true })).toHaveText([unlocked]);
    });
  }
});

// JetBrains Mono has no Korean letters: a Korean word set in it gets another face's letters with spaces as wide as a digit.
test('Korean words are never set in the face of the numbers', async ({ page }) => {
  for (const route of [gamePath('/'), gamePath('/projects/'), gamePath('/projects/school-zone-blindspots/'), gamePath('/research/'), gamePath('/records/'), gamePath('/player-log/'), dataPath('/records/')]) {
    await openAt(page, route, 1440);
    const { numbers, korean } = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const set: string[] = [];
      while (walker.nextNode()) {
        const el = walker.currentNode.parentElement!;
        if (walker.currentNode.nodeValue!.trim() && !el.closest('script, style, template') && getComputedStyle(el).fontFamily.startsWith('"JetBrains Mono')) set.push(walker.currentNode.nodeValue!);
      }
      return { numbers: set.length, korean: set.filter((text) => /\p{Script=Hangul}/u.test(text)) };
    });
    expect(numbers, `${route}: there are numbers`).toBeGreaterThan(0);
    expect(korean, route).toEqual([]);
  }
});

test.describe('the bar has a solid ground over the page that runs under it', () => {
  // on the homes it gets one only when the page has moved: at the top it lies on the picture
  for (const [route, scroll] of [[gamePath('/records/'), 0], [dataPath('/records/'), 0], [gamePath('/'), 1600], [dataPath('/'), 1600]] as const) {
    test(`${route}${scroll ? `, ${scroll}px down` : ''}`, async ({ page }) => {
      await openAt(page, route, 1440, 900, { reducedMotion: true });
      await page.evaluate((y) => window.scrollTo(0, y), scroll);
      const bar = page.locator('body > header');
      await expect.poll(() => bar.evaluate((el) => {
        const { backgroundColor } = getComputedStyle(el);
        return backgroundColor.startsWith('rgba') ? Number(/([\d.]+)\)$/.exec(backgroundColor)![1]) : 1;
      }), 'opacity of the ground').toBeGreaterThanOrEqual(0.97);
      expect((await box(bar)).y, 'the bar stays at the top').toBe(0);
    });
  }
});

test.describe('lines keep their parts together', () => {
  test('patch notes: a date and its kind stay on one line each', async ({ page }) => {
    await openAt(page, gamePath('/', 'en'), 768);
    for (const width of [768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      const tags = await page.locator('#patch-notes .notes__when > *').evaluateAll((els) => els.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return { text: el.textContent, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size };
      }));
      expect(tags.length, `${width}px`).toBeGreaterThan(3);
      expect(tags.filter(({ lines }) => lines !== 1), `${width}px`).toEqual([]);
    }
  });

  for (const lang of LANGS) {
    test(`${gamePath('/projects/', lang)}: no title leaves one word alone on its last line`, async ({ page }) => {
      await openAt(page, gamePath('/projects/', lang), 320);
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const titles = await page.locator('#project-grid h3').evaluateAll((els) => els.map((el) => {
          const lines = new Map<number, string[]>();
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          while (walker.nextNode()) {
            for (const word of walker.currentNode.nodeValue!.matchAll(/\S+/g)) {
              range.setStart(walker.currentNode, word.index);
              range.setEnd(walker.currentNode, word.index + word[0].length);
              const top = Math.round(range.getBoundingClientRect().top);
              lines.set(top, [...(lines.get(top) ?? []), word[0]]);
            }
          }
          return [...lines.values()].map((words) => words.join(' '));
        }));
        expect(titles.length, `${width}px`).toBe(10);
        expect(titles.filter((lines) => lines.length > 1 && !lines.at(-1)!.includes(' ')), `${width}px`).toEqual([]);
      }
    });
  }

  // a list of facts turns after its middots (src/lib/projects.ts middotLine), so none of its lines begins with one
  for (const route of LANGS.flatMap((lang) => [gamePath('/', lang), dataPath('/', lang)])) {
    test(`${route}: no line begins with a middot on a phone`, async ({ page }) => {
      await openAt(page, route, 320);
      const found: string[] = [];
      for (const phone of [305, 320, 360, 375, 390, 412, 430]) {
        // a desktop page keeps 15px free for its scrollbar, a phone's does not
        await page.setViewportSize({ width: phone + 15, height: 900 });
        const { middots, first } = await page.evaluate(() => {
          const first: string[] = [];
          let middots = 0;
          let block: Element | null = null;
          let last: DOMRect | undefined;
          const range = document.createRange();
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const text = walker.currentNode.nodeValue!;
            let el = walker.currentNode.parentElement!;
            if (!text.trim() || el.closest('script, style, template, svg, .sr-only') || !el.checkVisibility({ visibilityProperty: true })) continue;
            while (getComputedStyle(el).display.startsWith('inline')) el = el.parentElement!;
            if (el !== block) [block, last] = [el, undefined];
            for (const { index } of text.matchAll(/[^\s\u2060]/g)) {
              range.setStart(walker.currentNode, index);
              range.setEnd(walker.currentNode, index + 1);
              const at = range.getBoundingClientRect();
              if (text[index] === '·') middots += 1;
              if (text[index] === '·' && last && at.top > last.top + last.height / 2) first.push(text.slice(index, index + 24));
              last = at;
            }
          }
          return { middots, first };
        });
        expect(middots, `${phone}px: the page has middots`).toBeGreaterThan(5);
        found.push(...first.map((line) => `${phone}px: ${line}`));
      }
      expect(found).toEqual([]);
    });
  }

  test('records: no date of a certificate or a course is split', async ({ page }) => {
    for (const route of [gamePath('/records/', 'en'), dataPath('/records/', 'en')]) {
      await openAt(page, route, 768);
      for (const width of [768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const parts = await page.locator('#inventory .creds__seg').evaluateAll((els) => els.map((el) => ({ text: el.textContent, lines: new Set([...el.getClientRects()].map((r) => Math.round(r.top))).size })));
        expect(parts.length, `${route} at ${width}px`).toBeGreaterThan(5);
        expect(parts.filter(({ lines }) => lines > 1), `${route} at ${width}px`).toEqual([]);
      }
    }
  });
});

test.describe('a work\'s page', () => {
  const VERSIONS = [
    { path: gamePath, picture: '.stage .stage__street', first: '.stage .screen__street', column: ['.keys', 'main dl.facts', '.board', 'a.next'] },
    { path: dataPath, picture: '.wall .frame', first: '.wall .frame img', column: ['.keys', '.sect', '.ways'] },
  ];
  const SLUGS = ['school-zone-blindspots', 'kickick-park', 'youth-startup-location'];

  for (const { path, picture, first, column } of VERSIONS) {
    for (const lang of LANGS) {
      const route = path('/projects/', lang);
      test(`${route}…: the picture leaves room for the work's title on tablets`, async ({ page }) => {
        for (const slug of SLUGS) {
          await openAt(page, `${route}${slug}/`, 768);
          for (const width of [768, 1024, 1067]) {
            await page.setViewportSize({ width, height: 900 });
            const [pic, figure, title] = await Promise.all([picture, 'main figure:first-of-type', 'main h1'].map((selector) => box(page.locator(selector).first())));
            expect(pic!.height, `${slug} at ${width}px: the picture's height`).toBeLessThanOrEqual(0.65 * 900 + 1);
            expect(title!.y - (figure!.y + figure!.height), `${slug} at ${width}px: from the caption to the title`).toBeLessThanOrEqual(44);
            if (width === 1024) expect(title!.y, `${slug} at 1024px: the title's top`).toBeLessThanOrEqual(1100);
          }
        }
      });

      test(`${route}…: the title leads, the section headings follow, the text is the smallest`, async ({ page }) => {
        for (const slug of SLUGS) {
          await openAt(page, `${route}${slug}/`, 390);
          for (const width of [390, 1024, 1440, 1920]) {
            await page.setViewportSize({ width, height: 900 });
            const [title, heading, text] = await Promise.all(['main h1', '.sect h2', '.sect + .sect .prose > p'].map((selector) => page.locator(selector).first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))));
            expect(title! / heading!, `${slug} at ${width}px: title to heading`).toBeGreaterThanOrEqual(1.5);
            expect(heading! / text!, `${slug} at ${width}px: heading to text`).toBeGreaterThanOrEqual(1.2);
          }
        }
      });

      test(`${route}…: its parts share both edges of one column`, async ({ page }) => {
        await openAt(page, `${route}${SLUGS[0]}/`, 1067);
        for (const width of [1067, 1120, 1440, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          const title = await box(page.locator('main h1'));
          const parts = await Promise.all(column.map((selector) => box(page.locator(selector).first())));
          for (const [i, part] of parts.entries()) {
            expect(part.x, `${column[i]} at ${width}px: left edge`).toBeCloseTo(parts[0]!.x, 0);
            expect(part.x + part.width, `${column[i]} at ${width}px: right edge`).toBeCloseTo(parts[0]!.x + parts[0]!.width, 0);
          }
          expect(title.x, `${width}px: the title starts inside the column`).toBeGreaterThanOrEqual(parts[0]!.x - 0.5);
        }
      });
    }

    // a ring stands up to 6px outside its control, so a box that hides what leaves it would cut the ring
    test(`${path('/projects/school-zone-blindspots/')}: every focus ring is drawn whole`, async ({ page }) => {
      for (const width of [390, 1440]) {
        await openAt(page, path('/projects/school-zone-blindspots/'), width);
        await page.locator('main').evaluate((main) => { main.tabIndex = -1; main.focus(); });
        const stops: { control: string; ring: string }[] = [];
        for (;;) {
          await page.keyboard.press('Tab');
          const stop = await page.evaluate(() => {
            const control = document.activeElement;
            if (!control?.closest('main')) return null;
            // the ring is the control's own or that of the card around it
            let el: Element | null = control;
            while (el && getComputedStyle(el).outlineStyle === 'none') el = el.parentElement;
            const reach = el ? parseFloat(getComputedStyle(el).outlineOffset) + parseFloat(getComputedStyle(el).outlineWidth) : 0;
            const ring = el?.getBoundingClientRect();
            let cut = ring ? '' : 'no ring';
            for (let box = el?.parentElement; ring && box && box !== document.body; box = box.parentElement) {
              const { overflowX, overflowY, clipPath } = getComputedStyle(box);
              if (overflowX === 'visible' && overflowY === 'visible' && clipPath === 'none') continue;
              const edge = box.getBoundingClientRect();
              const sideways = box.scrollWidth > box.clientWidth; // a strip that scrolls shows the rest when it is moved
              if (ring.top - reach < edge.top - 0.5 || ring.bottom + reach > edge.bottom + 0.5 || (!sideways && (ring.left - reach < edge.left - 0.5 || ring.right + reach > edge.right + 0.5))) cut = `cut by ${box.tagName.toLowerCase()}.${box.classList}`;
            }
            return { control: control.textContent!.replace(/\s+/g, ' ').trim().slice(0, 30), ring: cut };
          });
          if (!stop) break;
          stops.push(stop);
        }
        expect(stops.length, `${width}px: stops on the page`).toBeGreaterThan(10);
        expect(stops.filter(({ ring }) => ring !== ''), `${width}px`).toEqual([]);
      }
    });

    if (path === gamePath) {
      for (const [w, h] of [[1366, 768], [390, 844]] as const) {
        test(`${path('/projects/')}…, ${path('/research/')}…, ${w}×${h}: the first window shows the work's title under its picture`, async ({ page }) => {
          for (const route of ['/projects/kbo-attendance/', '/projects/school-zone-blindspots/', '/research/cog-2026-engagement/']) {
            await openAt(page, path(route), w, h);
            const title = await box(page.locator('main h1'));
            expect(title.y + title.height, route).toBeLessThanOrEqual(h);
          }
        });
      }
    }

    // the largest thing in the first window: without the hint the browser asks for it after the fonts and scripts
    test(`${path('/projects/kickick-park/')}: its largest picture is fetched first`, async ({ page }) => {
      await page.goto(path('/projects/kickick-park/'));
      await expect(page.locator(first)).toHaveAttribute('loading', 'eager');
      await expect(page.locator(first)).toHaveAttribute('fetchpriority', 'high');
    });
  }
});

/** Links of <main> that share a name but not an address: a screen reader's list of links could not tell them apart. */
async function sameNameOtherPlace(page: Page): Promise<string[]> {
  const links = page.locator('main a[href]');
  expect(await links.count(), 'links on the page').toBeGreaterThan(5);
  return links.evaluateAll((all) => {
    const byName = new Map<string, Set<string>>();
    for (const a of all) {
      const name = (a.getAttribute('aria-label') ?? a.textContent ?? '').replace(/\s+/g, ' ').trim();
      byName.set(name, (byName.get(name) ?? new Set()).add(a.getAttribute('href')!));
    }
    return [...byName].filter(([name, hrefs]) => name === '' || hrefs.size > 1).map(([name, hrefs]) => `"${name}": ${[...hrefs].join(' | ')}`);
  });
}

test.describe('one link name, one destination', () => {
  const routesOf = (base: string) => LANGS.flatMap((lang) => [gamePath(base, lang), dataPath(base, lang)]);

  test('on the records pages, where the certificates open a dialog', async ({ page }) => {
    for (const route of routesOf('/records/')) {
      await openAt(page, route, 1440);
      expect(await sameNameOtherPlace(page), route).toEqual([]);
      const certificates = page.locator('#awards a[data-cert-id]');
      expect(await certificates.count(), route).toBeGreaterThan(0);
      for (const certificate of await certificates.all()) await expect(certificate, route).toHaveAttribute('aria-haspopup', 'dialog');
    }
  });

  test('on the research pages, where each paper\'s code link names its paper', async ({ page }) => {
    for (const route of routesOf('/research/')) {
      await openAt(page, route, 1440);
      expect(await sameNameOtherPlace(page), route).toEqual([]);
      const code = route.startsWith('/en/') ? 'Code' : '코드';
      await expect(page.locator('main a[href="https://github.com/Lunecid/PUBG_Lab"]'), route).toHaveAccessibleName(`${code} (ACM SAC 2027)`);
    }
  });
});

test.describe('the look the two versions agreed on', () => {
  test('edges are straight, and no heading wears brackets or a number', async ({ page }) => {
    for (const route of [gamePath('/'), gamePath('/records/'), gamePath('/player-log/'), gamePath('/research/', 'en'), dataPath('/'), `${ACCOUNTS_ORIGIN}/game/player-log/`]) {
      await openAt(page, route, 1440);
      const look = await page.locator('main').evaluate((main) => {
        const headings = [...main.querySelectorAll('h1, h2, h3')].map((el) => el.textContent!.trim());
        return {
          // a linked account's tile wears its own game's look
          round: [...main.querySelectorAll('*')].filter((el) => !el.closest('.acct-tile') && getComputedStyle(el).borderRadius.split(' ').some((r) => parseFloat(r) > 0)).map((el) => `${el.tagName.toLowerCase()}.${el.classList}`),
          headings: headings.length,
          labelled: headings.filter((text) => /\[.*\]|■|^\d+\s*[./]/.test(text)),
        };
      });
      expect(look.round, route).toEqual([]);
      expect(look.headings, route).toBeGreaterThan(5);
      expect(look.labelled, route).toEqual([]);
    }
  });

  for (const route of [gamePath('/records/'), dataPath('/records/')]) {
    test(`${route}: the greeting stays below the page's title, at most weight 800`, async ({ page }) => {
      await openAt(page, route, 375, 812);
      for (const [width, height] of [[375, 812], [768, 1024], [1024, 768], [1440, 900], [812, 375]] as const) {
        await page.setViewportSize({ width, height });
        const [title, greeting] = await Promise.all(['main h1', '#profile-title'].map((selector) => page.locator(selector).evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), weight: Number(getComputedStyle(el).fontWeight) }))));
        expect(greeting!.size, `${width}x${height}`).toBeLessThan(title!.size);
        expect(greeting!.weight, `${width}x${height}`).toBeLessThanOrEqual(800);
      }
    });

    test(`${route}: the jump links are at least 8px apart at 375px`, async ({ page }) => {
      await openAt(page, route, 375, 812);
      const links = await page.locator('[data-section-jump] a').all();
      expect(links).toHaveLength(7);
      const boxes = await Promise.all(links.map(box));
      for (const [i, b] of boxes.slice(1).entries()) {
        const a = boxes[i]!;
        const gap = Math.abs(a.y - b.y) < 1 ? b.x - (a.x + a.width) : b.y - (a.y + a.height);
        expect(gap, `link ${i + 1} to ${i + 2}`).toBeGreaterThanOrEqual(7.5);
      }
    });
  }
});
