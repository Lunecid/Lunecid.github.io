// Single things that once broke, by place: the title screen of the game home, the works side by side, the stage of favourite
// games, the records, the links a finger presses on a phone, and two pages of plain text.
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { paintSamples } from '../helpers/paint-contrast';
import { test, expect, box, builtHasId, gamePath, horizontalOverflow, openAt } from './helpers';

const LANGS = ['ko', 'en'] as const;

/** Every page of this spec opens with the OS reduced-motion setting emulated. */
const open = (page: Page, route: string, width: number, height = 900): Promise<void> => openAt(page, route, width, height, { reducedMotion: true });

/** Gives the page the test's own rules, in place of the last ones. The unlock note never lies over what is measured. */
const restyle = (page: Page, css: string): Promise<void> =>
  page.evaluate((rules) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`.ach-toast-region { display: none !important; } ${rules}`);
    document.adoptedStyleSheets = [sheet];
  }, css);

const pixels = async (shot: Buffer) => sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** The words inside `places` that read below 4.5:1 on the lightest or the darkest pixel under their letters, glow left out. */
async function faintWords(page: Page, places: string): Promise<string[]> {
  await restyle(page, '*, *::before, *::after { text-shadow: none !important; animation: none !important; transition: none !important; }');
  await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((el) => { el.dataset.paintText = ''; }), places);
  const words = (await paintSamples(page)).filter(({ pixels: under }) => under > 0);
  expect(words.length, `words in ${places}`).toBeGreaterThan(3);
  return words.flatMap(({ label, atLightest, atDarkest }) => (Math.min(atLightest, atDarkest) < 4.5 ? [`${Math.min(atLightest, atDarkest).toFixed(2)} ${label}`] : []));
}

/** Whether a finger 21px off the middle of `target`, to any side, still presses it. */
const takesFinger = (target: Locator): Promise<boolean> =>
  target.evaluate((el) => {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); // clear of the bar, in the middle of a strip
    const { left, top, width, height } = el.getBoundingClientRect();
    return ([[0, -21], [0, 21], [-21, 0], [21, 0]] as const).every(([dx, dy]) => el.contains(document.elementFromPoint(left + width / 2 + dx, top + height / 2 + dy)));
  });

test.describe('the title screen of the game home', () => {
  for (const [lang, job, name] of [['ko', '게임 데이터 분석가', '백성은'], ['en', 'Game Data Analyst', 'Seongeun Baek']] as const) {
    const route = gamePath('/', lang);

    test(`${route}: the job stands over the name, on one line and smaller, and the name is said once`, async ({ page }) => {
      await open(page, route, 320);
      const [role, title] = [page.locator('.title__role'), page.locator('.title h1')];
      await expect(role).toContainText(job);
      await expect(title).toHaveText(name);
      await expect(page.locator('.title').getByText(name)).toHaveCount(1);
      const sizeOf = (line: Locator): Promise<number> => line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      for (const width of [320, 390, 768, 1068, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const [above, below] = [await box(role), await box(title)];
        expect(await sizeOf(role), `${width}px: the name is the largest text`).toBeLessThan(await sizeOf(title));
        expect(above.y + above.height, `${width}px: over the name`).toBeLessThanOrEqual(below.y);
        const words = await role.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return { lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size, gutter: document.documentElement.clientWidth - range.getBoundingClientRect().right };
        });
        expect(words.lines, `${width}px: one line`).toBe(1);
        expect(words.gutter, `${width}px: clear of the window's edge`).toBeGreaterThanOrEqual(16);
      }
    });

    // a face of the system can be a third wider than the site's own
    test(`${route}: while the web fonts are missing the words keep to their column`, async ({ page }) => {
      await page.route('**/*.woff2', (request) => request.abort());
      await open(page, route, 320);
      expect(await page.evaluate(() => [...document.fonts].filter((face) => face.status === 'error').length), 'faces that did not come').toBeGreaterThan(0);
      for (const width of [320, 360, 390, 734, 768, 820, 1024, 1068, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const { texts, out } = await page.locator('.title__in').evaluate((column) => {
          const edge = column.getBoundingClientRect().right - parseFloat(getComputedStyle(column).paddingRight);
          const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          const texts: { text: string; right: number }[] = [];
          while (walker.nextNode()) {
            range.selectNodeContents(walker.currentNode);
            if (walker.currentNode.nodeValue!.trim()) texts.push({ text: walker.currentNode.nodeValue!, right: range.getBoundingClientRect().right });
          }
          return { texts: texts.length, out: texts.filter(({ right }) => right > edge + 0.5) };
        });
        expect(texts, `${width}px`).toBeGreaterThan(10);
        expect(out, `${width}px: past the column's edge at the right`).toEqual([]);
      }
    });

    // The street is cropped differently in every window. game-palette.spec.ts measures these words in other ones; here are the
    // smallest phone and a low laptop, where a sign can stand behind a line that is clear of it in a taller window.
    for (const [width, height] of [[320, 640], [1280, 720]] as const) {
      test(`${route} at ${width}x${height}: the words and the bar read over the street`, async ({ page }) => {
        await open(page, route, width, height);
        expect(await faintWords(page, '.title__in, .hud-nav__bar')).toEqual([]);
      });
    }
  }
});

// A browser's own bars take up to a third of a phone's screen, and the picture gives way first. Measured by laying the head out
// of the source picture over the window, as large as it is drawn there, and finding the row where it fits.
test('the head on the billboard stands under the bar and clear of the words, in low windows too', async ({ page }) => {
  // where the head is in each picture, as shares of the picture's width: left edge, top, width, height down to the chin
  const HEAD = { 'street-tall': [0.41, 0.152, 0.2, 0.18], street: [0.625, 0.082, 0.105, 0.095] } as const;
  await open(page, gamePath('/'), 320);
  const [street, bar] = [page.locator('.title__pic img'), page.locator('body > header')];
  for (const [width, height] of [[320, 454], [375, 553], [393, 659], [393, 852], [600, 700], [768, 1024], [900, 600], [852, 340]] as const) {
    const at = `${width}x${height}`;
    const name = width < 768 ? 'street-tall' : 'street';
    await page.setViewportSize({ width, height });
    await expect.poll(() => street.evaluate((img: HTMLImageElement) => img.complete && img.currentSrc), `${at}: its own picture`).toContain(`/${name}.`);
    // the picture fills its box; where it is wider than the box, its right side is shown
    const [boxed, drawn] = await street.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const { width: across, height: down } = img.getBoundingClientRect();
      return [across, Math.max(across, (down * img.naturalWidth) / img.naturalHeight)];
    }) as [number, number];
    const [left, top, across, down] = HEAD[name].map((share) => Math.round(share * drawn)) as [number, number, number, number];
    const head = await sharp(`src/assets/scene/${name}.webp`).resize({ width: Math.round(drawn) }).extract({ left, top, width: across, height: down }).removeAlpha().raw().toBuffer();
    await restyle(page, '.title__in, .hud-nav, .title::before { visibility: hidden !important; }');
    const { data: seen, info } = await pixels(await page.screenshot({ scale: 'css' }));
    await restyle(page, '');
    const from = left + Math.round(boxed - drawn);
    const misfits = Array.from({ length: height - down }, (_, row) => {
      let sum = 0;
      for (let y = 0; y < down; y += 1) for (let x = 0; x < across * 3; x += 1) sum += Math.abs(seen[((row + y) * info.width + from) * 3 + x]! - head[y * across * 3 + x]!);
      return sum / head.length;
    });
    const least = Math.min(...misfits);
    const row = misfits.indexOf(least);
    expect(least, `${at}: the head is in the window, of 255`).toBeLessThan(10);
    expect(row, `${at}: under the bar`).toBeGreaterThanOrEqual((await box(bar)).height - 4);
    const words = await page.locator('.title__role').evaluate((line) => {
      const range = document.createRange();
      range.selectNodeContents(line);
      const { top: y, right } = range.getBoundingClientRect();
      return { y, right };
    });
    expect(row + down <= words.y || from >= words.right, `${at}: above the first line, or beside it`).toBe(true);
  }
});

test('the credits of the pictures turn between their parts, never inside one', async ({ page }) => {
  for (const [base, part] of [['/', '.title__credit span'], ['/player-log/', '.fg__credit-part']] as const) {
    for (const lang of LANGS) {
      await open(page, gamePath(base, lang), 375);
      for (const width of [375, 1068, 1440, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        const parts = await page.locator(part).evaluateAll((els) => els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return { text: el.textContent, lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size };
        }));
        expect(parts.length, `${gamePath(base, lang)} at ${width}px`).toBeGreaterThan(1);
        expect(parts.filter(({ lines }) => lines !== 1), `${gamePath(base, lang)} at ${width}px`).toEqual([]);
      }
    }
  }
});

test('works side by side have pictures of one height and titles that start on one line', async ({ page }) => {
  const SHELF = { item: '.shelf > li', picture: '.tile__pic', title: '.tile__t' };
  const LIBRARY = { item: '#project-grid > li:has(.cover__pic)', picture: '.cover__pic', title: 'h3' };
  const spread = (values: number[]): number => Math.max(...values) - Math.min(...values);
  for (const [route, width, parts] of [
    [gamePath('/'), 1440, SHELF], [gamePath('/'), 2560, SHELF],
    [gamePath('/projects/'), 1440, LIBRARY], [gamePath('/projects/'), 2560, LIBRARY], [gamePath('/projects/', 'en'), 1920, LIBRARY],
  ] as const) {
    await open(page, route, width);
    const works = await page.locator(parts.item).evaluateAll((items, { picture, title }) => items.map((item) => ({
      row: Math.round(item.getBoundingClientRect().top),
      height: item.querySelector(picture)!.getBoundingClientRect().height,
      title: item.querySelector(title)!.getBoundingClientRect().top,
    })), parts);
    const rows = [...new Set(works.map(({ row }) => row))].map((top) => works.filter(({ row }) => row === top));
    expect(Math.max(...rows.map((row) => row.length)), `${route} at ${width}px: works in a row`).toBeGreaterThan(2);
    for (const row of rows) {
      expect(spread(row.map(({ height }) => height)), `${route} at ${width}px: heights of the pictures`).toBeLessThanOrEqual(1);
      expect(spread(row.map(({ title }) => title)), `${route} at ${width}px: tops of the titles`).toBeLessThanOrEqual(2);
    }
  }
});

test.describe('the stage of favourite games', () => {
  /** The five characters and the button that brings each one out: a favourite has its own, the other two come with their game. */
  const CHARACTERS = { remielle: ['.fg__who', 0], eula: ['.fg__who', 1], mona: ['.fg__who', 2], ezreal: ['.fg__tab', 2], pengu: ['.fg__tab', 3] } as const;
  type Character = keyof typeof CHARACTERS;

  /** Opens the play log on its stage, with the script running: a click before that is lost. */
  async function openStage(page: Page, route: string, width: number, height: number): Promise<void> {
    await open(page, route, width, height);
    await page.locator('#favorite-games').scrollIntoViewIfNeeded();
    await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
  }
  /** Brings a character out and waits until it stands on the stage alone. */
  async function bringOut(page: Page, who: Character): Promise<void> {
    const [buttons, i] = CHARACTERS[who];
    await page.locator(buttons).nth(i).click();
    await expect(page.locator(`.fg__art[data-who="${who}"]`)).toHaveAttribute('data-on', 'true');
    await expect(page.locator('.fg__art[data-on="true"]')).toHaveCount(1);
  }

  // A picture is a rectangle. Where it ends in the open street it must have faded away by then, or a straight cut shows. A fade
  // that takes the whole character with it would pass that, so each must also fill a quarter of the stage, and those of the
  // first two games a good third of a narrow one.
  for (const [width, height, deviceScaleFactor] of [[375, 812, 2], [768, 1024, 1.5], [1024, 768, 1], [1440, 960, 1.25], [2560, 1440, 1.5]] as const) {
    test.describe(`${width}x${height} at DPR ${deviceScaleFactor}`, () => {
      test.use({ deviceScaleFactor });
      test('every character fades out before its picture ends, and is there', async ({ page }) => {
        await openStage(page, gamePath('/player-log/'), width, height);
        const stage = page.locator('.fg__arts');
        // the words are away in both shots: some reach into the stage, and they are drawn a little differently once the picture
        // under them is gone
        const over = 'body > header, .fg__games, .fg__cast, .fg__credit';
        for (const who of Object.keys(CHARACTERS) as Character[]) {
          await bringOut(page, who);
          await restyle(page, `${over} { visibility: hidden !important; }`);
          const { data: shown, info } = await pixels(await stage.screenshot({ scale: 'css' }));
          await restyle(page, `${over}, .fg__art { visibility: hidden !important; }`);
          const { data: empty } = await pixels(await stage.screenshot({ scale: 'css' }));
          await restyle(page, '');
          const changeOf = (byte: number): number => Math.abs(shown[byte]! - empty[byte]!);
          let [cut, painted] = [0, 0];
          for (let y = 0; y < info.height; y += 1) {
            for (let x = 0; x < info.width; x += 1) {
              const i = (y * info.width + x) * 3;
              const change = Math.max(changeOf(i), changeOf(i + 1), changeOf(i + 2));
              if (change >= 32) painted += 1;
              // the stage's sides are the window's own, but for the left one beside the words
              if (y < 2 || y >= info.height - 2 || (width >= 768 && x < 2)) cut = Math.max(cut, change);
            }
          }
          expect(cut, `${who}: what is left of the picture at its edge, of 255`).toBeLessThan(14);
          const least = width < 1120 && (who === 'remielle' || who === 'eula') ? 0.35 : 0.25;
          expect(painted / (info.width * info.height), `${who}: its share of the stage`).toBeGreaterThanOrEqual(least);
        }
      });
    });
  }

  // Words lie on the foot of the picture: the characters' names on a phone, the credit from a tablet on. game-palette.spec.ts
  // reads them over the first character only, and each of the others is lit differently.
  for (const [width, words] of [[375, '.fg__cast'], [768, '.fg__credit']] as const) {
    test(`at ${width}px the words over the foot of the picture read, whoever stands there`, async ({ page }) => {
      await openStage(page, gamePath('/player-log/'), width, 900);
      for (const who of ['eula', 'mona', 'ezreal', 'pengu'] as const) {
        await bringOut(page, who);
        expect(await faintWords(page, words), who).toEqual([]);
      }
    });
  }

  test('the first game stands there before the script runs, and the script leaves it where it is', async ({ page }) => {
    let [asked, release] = [false, (): void => undefined];
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/\/_astro\/FavoriteGames\.[\w-]+\.js$/, async (request) => {
      asked = true;
      await held;
      await request.continue();
    });
    await open(page, gamePath('/player-log/'), 375, 812);
    const name = page.locator('#favorite-games .fg__game[data-on="true"] .fg__name');
    await name.scrollIntoViewIfNeeded();
    await expect.poll(() => asked, 'the script is asked for, and held').toBe(true);
    await expect(name).toHaveText(/^젠레스\s*존\s*제로$/);
    await expect(name).toBeInViewport({ ratio: 1 });
    expect(await name.evaluate((el) => getComputedStyle(el).opacity), 'painted, not waiting for an entrance').toBe('1');
    const [node, place] = [await name.elementHandle(), await box(name)];
    release();
    await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
    expect(await name.evaluate((el, before) => el === before, node), 'the same element').toBe(true);
    expect(await box(name), 'the same place').toEqual(place);
  });

  for (const lang of LANGS) {
    test(`${gamePath('/player-log/', lang)} on a phone held sideways: the name of a tapped game is in the window`, async ({ page }) => {
      await openStage(page, gamePath('/player-log/', lang), 667, 375);
      await page.locator('.fg__list').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      // a game with a character, one with a sign, and back to the first
      for (const i of [1, 4, 0]) {
        const tab = page.locator('.fg__tab').nth(i);
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('.fg__game[data-on="true"] .fg__name'), `game ${i + 1}`).toBeInViewport({ ratio: 1 });
      }
      const { scrollWidth, width, offenders } = await horizontalOverflow(page);
      expect(scrollWidth, offenders.join(', ')).toBeLessThanOrEqual(width);
    });
  }
});

test.describe('the pictures of the title and the stage come in a file that is sharp and not a step too big', () => {
  /** The width of the file the browser took, and of the smallest one on offer that covers what is drawn (or the largest). */
  const fileOf = (img: Locator): Promise<{ taken: number; enough: number }> =>
    img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      const pathOf = (url: string): string => new URL(url, location.href).pathname;
      const offers = [...(el.closest('picture')?.querySelectorAll('source') ?? []), el]
        .map(({ srcset }) => srcset.split(',').map((entry) => entry.trim().split(/\s+/)).map(([url, w]) => ({ path: pathOf(url!), width: parseInt(w ?? '0', 10) })))
        .find((files) => files.some(({ path }) => path === pathOf(el.currentSrc)))!;
      const { width, height } = el.getBoundingClientRect();
      const drawn = 0.95 * devicePixelRatio * Math.max(width, (height * el.naturalWidth) / el.naturalHeight); // it fills its box
      const widths = offers.map((file) => file.width);
      return { taken: offers.find(({ path }) => path === pathOf(el.currentSrc))!.width, enough: Math.min(...widths.filter((w) => w >= drawn), Math.max(...widths)) };
    });

  for (const [width, height, deviceScaleFactor] of [[1440, 900, 1], [2560, 1440, 1.5]] as const) {
    test.describe(`${width}px at DPR ${deviceScaleFactor}`, () => {
      test.use({ deviceScaleFactor });
      test('the street, the character on the stage and the small faces', async ({ page }) => {
        await open(page, gamePath('/'), width, height);
        const street = await fileOf(page.locator('.title__pic img'));
        expect(street.taken, 'the street').toBe(street.enough);
        await open(page, gamePath('/player-log/'), width, height);
        await page.locator('.fg__arts').scrollIntoViewIfNeeded();
        const character = await fileOf(page.locator('.fg__art[data-on="true"] img'));
        expect(character.taken, 'the character').toBe(character.enough);
        const faces = await page.locator('.fg__face img').all();
        expect(faces).toHaveLength(3);
        // the three share one `sizes`, although each is drawn at a zoom of its own: sharp is enough
        for (const face of faces) {
          const { taken, enough } = await fileOf(face);
          expect(taken, 'a face').toBeGreaterThanOrEqual(enough);
        }
      });
    });
  }
});

test.describe('the records', () => {
  test('the tagline follows the status lines, with no empty band beside the photo', async ({ page }) => {
    for (const lang of LANGS) {
      await open(page, gamePath('/records/', lang), 1440);
      const [status, tagline] = [await box(page.locator('.me__now')), await box(page.locator('.me__tag'))];
      expect(tagline.y - (status.y + status.height), lang).toBeLessThan(40);
    }
  });

  test('the jump links: equal gaps between the words of the phone\'s strip, and 44px to press', async ({ page }) => {
    for (const width of [375, 1440]) {
      await open(page, gamePath('/records/'), width);
      const links = await page.locator('[data-section-jump] a').all();
      expect(links).toHaveLength(7);
      const words = await Promise.all(links.map((link) => link.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const { left, right } = range.getBoundingClientRect();
        return { left, right };
      })));
      const gaps = words.slice(1).map(({ left }, i) => left - words[i]!.right);
      // on a wide window they are a list of two columns
      if (width === 375) expect(Math.max(...gaps) - Math.min(...gaps), `gaps ${gaps.map(Math.round).join('/')}`).toBeLessThanOrEqual(1);
      for (const link of links) expect(await takesFinger(link), `${width}px: ${await link.textContent()}`).toBe(true);
    }
  });
});

test.describe('on a phone a link that stands alone is 44px to press', () => {
  for (const [route, selector] of [
    ['/game/', '#main-menu a'],
    ['/game/', '#patch-notes h3 a'],
    ['/game/records/', '#projects h3 a'],
    ['/game/research/', '.progress-list__name a'],
    ['/game/projects/', '.gh__name'],
    ['/game/player-log/', '.fg__tab'],
    ['/game/player-log/', '.fg__who'],
    ['/credits/', '.legal td:first-child > a'], // the other cells have theirs in a sentence
    ['/privacy/', '.legal p > a[href^="mailto:"]'],
  ] as const) {
    test(`${route} ${selector}`, async ({ page }) => {
      test.skip(selector === '.gh__name' && !builtHasId(route, 'github'), 'this build has no GitHub data');
      await open(page, route, 375, 812);
      const links = await page.locator(selector).all();
      expect(links.length).toBeGreaterThan(0);
      const small: string[] = [];
      for (const link of links) if (!(await takesFinger(link))) small.push(`${(await link.textContent())!.trim()} (${Math.round((await box(link)).height)}px high)`);
      expect(small).toEqual([]);
    });
  }
});

// A link inside a sentence is as high as its line, and so in both languages: text beside it must not decide.
test('the link in a sentence of the credits\' table is plain text, without a press area over the lines around it', async ({ page }) => {
  for (const route of ['/credits/', '/en/credits/']) {
    await open(page, route, 375, 812);
    const inSentence = page.locator('.legal td:not(:first-child) a');
    await expect(inSentence, route).toHaveCount(1);
    expect(await inSentence.evaluate((a) => getComputedStyle(a, '::after').content), route).toBe('none');
  }
});

test('the tables of a long text at 320px: English words turn only at spaces, and a table that is too wide scrolls in its own box', async ({ page }) => {
  await open(page, gamePath('/projects/youth-startup-location/', 'en'), 320, 640);
  const { cells, hyphens, split } = await page.locator('.prose :is(td, th)').evaluateAll((all) => {
    const split: string[] = [];
    for (const cell of all) {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (walker.nextNode()) {
        for (const word of walker.currentNode.nodeValue!.matchAll(/[^\s-]+/g)) {
          range.setStart(walker.currentNode, word.index);
          range.setEnd(walker.currentNode, word.index + word[0].length);
          if (new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size > 1) split.push(word[0]);
        }
      }
    }
    return { cells: all.length, hyphens: [...new Set(all.map((cell) => getComputedStyle(cell).hyphens))], split };
  });
  expect(cells).toBeGreaterThan(10);
  expect(hyphens, 'Chromium on Linux would split syllables').toEqual(['manual']);
  expect(split).toEqual([]);
  const { scrollWidth, width, offenders } = await horizontalOverflow(page);
  expect(scrollWidth, offenders.join(', ')).toBeLessThanOrEqual(width);
  const tables = await page.locator('.prose-table').all();
  expect(tables.length).toBeGreaterThan(0);
  for (const table of tables) {
    if (await table.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) {
      await expect(table).toHaveAttribute('tabindex', '0');
      await expect(table).toHaveRole('region');
      await expect(table).toHaveAccessibleName(/\S/);
    } else {
      await expect(table).not.toHaveAttribute('tabindex');
    }
  }
});

// a dark strip once lay between the two on short windows and on very tall ones
test('/stats/: the light ground runs down to the footer', async ({ page }) => {
  for (const [width, height] of [[1280, 500], [2560, 1440]] as const) {
    await open(page, '/stats/', width, height);
    const footer = page.locator('.nt-footer');
    await footer.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const { y } = await box(footer);
    const { data } = await pixels(await page.screenshot({ clip: { x: 40, y: y - 6, width: 1, height: 1 }, scale: 'css' }));
    expect([...data], `${width}x${height}: tokens.css --ed-bg`).toEqual([0xf4, 0xf3, 0xf0]);
  }
});
