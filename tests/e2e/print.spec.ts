import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, settle } from './helpers';
import { ACCOUNTS_ORIGIN } from './ports';
import { SITE } from '../../src/config';

// Each page prints the way a visitor's "Save as PDF" does by default: A4, 10mm margins, background graphics off. The
// PDF's text comes from poppler's pdftotext (installed in CI with the PDF build); a local machine without poppler skips
// the PDF-text tests.

const POPPLER = !spawnSync('pdftotext', ['-v'], { encoding: 'utf8' }).error && !spawnSync('pdfinfo', ['-v'], { encoding: 'utf8' }).error;
const popplerMissing = !POPPLER && !process.env.CI;

const GAME_PAGES = ['/game/', '/game/records/', '/game/projects/kickick-park/', '/game/research/', '/game/player-log/', '/en/game/'] as const;
const DATA_PAGES = ['/data/', '/data/records/', '/data/projects/', '/data/projects/school-zone-blindspots/', '/data/research/', '/en/data/'] as const;
const PAPER_PAGES = ['/game/research/cog-2026-engagement/', '/en/game/research/cog-2026-engagement/'] as const;

interface Printed {
  pages: number;
  /** Text of the whole PDF, and of page 1 alone. */
  text: string;
  firstPage: string;
  /** "width x height" of every image placed on page 1. */
  firstPageImages: string[];
}

async function printPdf(page: Page): Promise<Printed> {
  const pdf = await page.pdf({ format: 'A4', margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' }, printBackground: false });
  const dir = mkdtempSync(join(tmpdir(), 'sb-print-'));
  try {
    const file = join(dir, 'page.pdf');
    writeFileSync(file, pdf);
    const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: 'utf8' });
    const pages = Number(/Pages:\s+(\d+)/.exec(run('pdfinfo', [file]))?.[1] ?? 0);
    const text = run('pdftotext', ['-enc', 'UTF-8', file, '-']);
    const firstPage = run('pdftotext', ['-enc', 'UTF-8', '-f', '1', '-l', '1', file, '-']);
    const firstPageImages = run('pdfimages', ['-list', '-f', '1', '-l', '1', file])
      .split('\n')
      .slice(2)
      .map((line) => line.trim().split(/\s+/))
      .filter((cols) => cols[2] === 'image')
      .map((cols) => `${cols[3]}x${cols[4]}`);
    return { pages, text, firstPage, firstPageImages };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Without white space and joiners, so a URL or label that pdftotext wraps over two lines still matches. */
const squash = (s: string) => s.replace(/[\s\u2060]+/g, '');

async function open(page: Page, route: string): Promise<void> {
  await page.goto(route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

/** What a sheet of paper would show badly, in print media: text under 4.5:1 on the white sheet (backgrounds are left out
 *  by default) or on its own ground (a visitor may print them too), whatever sticks to the page, and layers over a
 *  picture, which come out as white bars without background graphics. */
async function flaws(page: Page) {
  return page.evaluate(() => {
    const brush = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    const rgba = (colour: string) => {
      brush.clearRect(0, 0, 1, 1);
      brush.fillStyle = colour;
      brush.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const over = (top: number[], under: number[]) => under.map((v, i) => top[i]! * top[3]! + v * (1 - top[3]!));
    const light = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const contrast = (a: number[], b: number[]) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };
    const shown = (el: Element) => el.checkVisibility({ visibilityProperty: true });
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`;
    const white = [255, 255, 255];
    const faint: string[] = [], onDark: string[] = [];
    let texts = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!, text = node.textContent!.trim();
      if (!text || !shown(el) || el.closest('.sr-only, script, style')) continue;
      texts++;
      const ink = rgba(getComputedStyle(el)[el.closest('svg') ? 'fill' : 'color']);
      let ground = white;
      const ups: Element[] = [];
      for (let up: Element | null = el; up; up = up.parentElement) ups.unshift(up);
      for (const up of ups) {
        ground = over(rgba(getComputedStyle(up).backgroundColor), ground);
        ink[3]! *= parseFloat(getComputedStyle(up).opacity); // a part that still waits for its reveal is no ink either
      }
      if (contrast(over(ink, white), white) < 4.5) faint.push(`${name(el)} "${text.slice(0, 16)}"`);
      if (contrast(over(ink, ground), ground) < 4.5) onDark.push(`${name(el)} "${text.slice(0, 16)}"`);
    }
    const stuck = [...document.querySelectorAll('body *')].filter((el) => ['sticky', 'fixed'].includes(getComputedStyle(el).position) && shown(el)).map(name);
    const veils = [...document.querySelectorAll('main :has(img)')].filter(shown).flatMap((el) => ['::before', '::after'].filter((part) => {
      const s = getComputedStyle(el, part);
      const layer = s.content !== 'none' && s.display !== 'none' && s.position === 'absolute' && (s.backgroundImage !== 'none' || rgba(s.backgroundColor)[3]! > 0);
      return layer && Math.min(parseFloat(s.width), parseFloat(s.height)) > 4; // a thin line covers nothing
    }).map((part) => name(el) + part));
    return { texts, headings: [...document.querySelectorAll('main h1')].filter(shown).length, faint: faint.slice(0, 8), onDark: onDark.slice(0, 8), stuck: stuck.slice(0, 8), veils };
  });
}

test.describe('print', () => {
  test('the canonical URL line is display:none on screen and out of the accessibility tree', async ({ page }) => {
    for (const [route, selector] of [['/game/', '.site-footer__canonical'], ['/data/', '.data-footer__canonical']] as const) {
      await open(page, route);
      const line = page.locator(selector);
      await expect(line, route).toHaveCount(1);
      await expect(line, route).toHaveText(new URL(route, SITE.url).href);
      await expect(line, route).toBeHidden();
      await expect(line, route).toHaveCSS('display', 'none');
    }
  });

  for (const route of [...GAME_PAGES, '/game/projects/', '/game/projects/school-zone-blindspots/', ...DATA_PAGES, ...PAPER_PAGES]) {
    test(`${route}: every text reads on paper, with and without background graphics; nothing sticks to the page or covers a picture`, async ({ page }) => {
      await open(page, route); // on screen first, as the page is when a visitor prints it
      await page.emulateMedia({ media: 'print' });
      await page.setViewportSize({ width: 718, height: 1047 }); // A4 less its margins
      await page.waitForTimeout(500); // colour transitions started by the media switch end (printing itself has none)
      const { texts, headings, ...found } = await flaws(page);
      expect(texts).toBeGreaterThan(50);
      expect(headings, 'the page title').toBe(1);
      expect(found).toEqual({ faint: [], onDark: [], stuck: [], veils: [] });
    });
  }

  // the browser paints the sheet itself in the page's scheme when a visitor prints backgrounds: dark text on black
  for (const route of ['/', '/en/', '/stats/', '/privacy/', '/credits/', '/404.html', '/game/', '/data/']) {
    test(`${route}: the sheet is white, and every text reads on it`, async ({ page }) => {
      await open(page, route);
      await page.emulateMedia({ media: 'print' });
      await page.setViewportSize({ width: 718, height: 1047 });
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toMatch(/^(normal|light)$/);
      const { texts, headings, ...found } = await flaws(page);
      expect(texts).toBeGreaterThan(3);
      expect(headings, 'the page title').toBe(1);
      expect(found).toEqual({ faint: [], onDark: [], stuck: [], veils: [] });
    });
  }

  test('the night street, the tubes and the glass of the game pages stay off the paper', async ({ page }) => {
    for (const [route, street] of [['/game/', '.title__pic, .screen__street, .screen__wet'], ['/game/projects/kickick-park/', '.screen__street, .screen__wet'], ['/game/records/', '.phead__street']] as const) {
      await page.emulateMedia({ media: 'screen' });
      await open(page, route);
      const [pictures, boards] = [page.locator(street), page.locator('main .board')];
      expect(await pictures.count(), `${route}: the street`).toBeGreaterThan(0);
      expect(await boards.count(), `${route}: the boards`).toBeGreaterThan(0);
      await page.emulateMedia({ media: 'print' });
      for (const picture of await pictures.all()) await expect(picture, route).toBeHidden();
      for (const board of await boards.all()) {
        expect(await board.evaluate((el) => [getComputedStyle(el).background, getComputedStyle(el).boxShadow, getComputedStyle(el, '::before').display]), route)
          .toEqual([expect.stringMatching(/^rgba\(0, 0, 0, 0\) none /), 'none', 'none']);
      }
    }
  });

  test('the favourite games keep the dark ground of their pictures: one is a white drawing', async ({ page }) => {
    await open(page, '/game/');
    await page.emulateMedia({ media: 'print' });
    const tiles = await page.locator('.favs li[data-game] .favs__tile').evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue('print-color-adjust') || getComputedStyle(el).getPropertyValue('-webkit-print-color-adjust')));
    expect(tiles.length).toBeGreaterThan(0);
    expect([...new Set(tiles)]).toEqual(['exact']);
  });

  test('print leaves out the bar, the menus, the filters, the switches and the secret achievements', async ({ page }) => {
    await open(page, '/game/player-log/');
    const secret = page.locator('[data-secret]');
    const secrets = await secret.count();
    expect(secrets, 'the achievement list marks its secret entries').toBeGreaterThan(0);
    await expect(secret.first()).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    for (let i = 0; i < secrets; i++) await expect(secret.nth(i)).toBeHidden();

    for (const [route, controls] of [
      ['/game/', ['.hud-nav', '#main-menu', '.choose__tabs', '[data-motion-toggle]']],
      ['/data/projects/', ['.data-nav', '[data-tag-filter]', '[data-motion-toggle]']],
    ] as const) {
      await open(page, route);
      for (const control of controls) {
        await expect(page.locator(control), `${route} ${control}`).toHaveCount(1);
        await expect.soft(page.locator(control), `${route} ${control}`).toBeHidden();
      }
    }
    await open(page, '/game/');
    await expect(page.locator('.site-footer__canonical')).toBeVisible();

    await open(page, '/game/research/');
    const screenOnly = page.locator('[data-screen-only]');
    expect(await screenOnly.count()).toBeGreaterThan(0);
    for (const control of await screenOnly.all()) await expect(control).toBeHidden();
    const panels = page.locator('.pub__panel[id$="-abstract"], .pub__panel[id$="-bibtex"]');
    expect(await panels.count()).toBeGreaterThan(0);
    for (const panel of await panels.all()) await expect(panel).toBeVisible();
  });

  test('a figure reached through a link prints like the others, without the line under its number', async ({ page }) => {
    for (const path of ['/game/projects/school-zone-blindspots/', '/data/projects/school-zone-blindspots/']) {
      await page.emulateMedia({ media: 'screen' });
      await page.goto(path, { waitUntil: 'load' });
      await page.locator('main a[href="#figure-2"]').first().click();
      await expect(page).toHaveURL(/#figure-2$/);
      const line = (id: string) => page.locator(`#${id} figcaption b`).evaluate((el) => getComputedStyle(el).boxShadow);
      expect(await line('figure-2'), `${path} on screen`).not.toBe(await line('figure-3'));
      await page.emulateMedia({ media: 'print' });
      expect(await line('figure-2'), `${path} on paper`).toBe(await line('figure-3'));
    }
  });

  test('a dialog opened on screen does not print: a picture in the viewer, an account (fixture build)', async ({ page }) => {
    for (const [route, opener, dialog] of [
      ['/game/projects/kickick-park/', 'main a[data-viewer]', 'dialog.image-viewer'],
      [`${ACCOUNTS_ORIGIN}/game/player-log/`, '#membership button.acct-tile', 'dialog#acct-dlg'],
    ] as const) {
      await page.emulateMedia({ media: 'screen' });
      await page.goto(route, { waitUntil: 'load' });
      await settle(page);
      await page.locator(opener).first().click();
      await expect(page.locator(dialog)).toBeVisible();
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator(dialog), route).toHaveCSS('display', 'none');
    }
  });

  test.describe('PDF text (pdftotext)', () => {
    test.skip(popplerMissing, 'poppler (pdftotext, pdfinfo, pdfimages) not installed locally; runs in CI');

    for (const route of [...GAME_PAGES, '/data/'] as const) {
      test(`${route}: no header, BGM or footer-toggle text; the canonical URL line prints`, async ({ page }) => {
        await open(page, route);
        const chrome = await page.evaluate(() => {
          const text = (sel: string) => [...document.querySelectorAll(sel)].map((el) => el.textContent!.trim()).filter(Boolean);
          return { bar: text('body > header, body > header nav'), bgm: text('body > header .bgm'), toggle: text('footer [data-motion-toggle]') };
        });
        expect(chrome.bar.length, 'the bar and its links').toBeGreaterThan(1);
        expect(chrome.toggle.length, 'the footer motion toggle exists').toBe(1);
        const text = squash((await printPdf(page)).text);
        for (const s of [...chrome.bar, ...chrome.bgm, ...chrome.toggle].map(squash)) expect(text, `prints "${s}"`).not.toContain(s);
        expect(text, 'the canonical URL line').toContain(squash(new URL(route, SITE.url).href));
      });
    }

    for (const route of ['/game/', '/game/records/', '/game/research/', '/game/projects/kickick-park/', '/data/records/'] as const) {
      test(`${route}: external URLs and the full address of the site PDFs are in the text`, async ({ page }) => {
        await open(page, route);
        await page.emulateMedia({ media: 'print' });
        const targets = await page.locator('main a[href^="http"], main a[href$=".pdf"]').evaluateAll((links) =>
          links.filter((a) => (a as HTMLElement).checkVisibility()).map((a) => a.getAttribute('href')!),
        );
        await page.emulateMedia({ media: null }); // page.pdf() prints with print media only while no media is emulated
        expect(targets.length, 'printed links').toBeGreaterThan(0);
        const text = squash((await printPdf(page)).text);
        for (const href of new Set(targets)) expect(text).toContain(squash(new URL(href, SITE.url).href));
      });
    }

    test('the kickick picture prints on page 1 with its caption', async ({ page }) => {
      await open(page, '/game/projects/kickick-park/');
      const cover = page.locator('.stage .screen__face img');
      await expect(cover).toHaveCount(1);
      // The print may pick another srcset width than the screen did, so the cover is matched by its aspect ratio.
      const ratio = await cover.evaluate((img: HTMLImageElement) => img.naturalWidth / img.naturalHeight);
      const caption = squash(await page.locator('.stage .stage__cap p').innerText());
      const printed = await printPdf(page);
      const ratios = printed.firstPageImages.map((wh) => { const [w, h] = wh.split('x').map(Number); return w! / h!; });
      expect(ratios.some((r) => Math.abs(r - ratio) < 0.02), `the cover (w/h ${ratio.toFixed(3)}) among page 1 images ${printed.firstPageImages.join(', ')}`).toBe(true);
      expect(squash(printed.firstPage), 'the cover caption on page 1').toContain(caption);
    });

    for (const route of [
      '/game/', '/en/game/', '/game/records/', '/en/game/records/', '/data/records/', '/en/data/records/',
      '/game/projects/kickick-park/', '/game/projects/youth-startup-location/', '/game/projects/school-zone-blindspots/', '/en/game/projects/school-zone-blindspots/', '/en/game/projects/kbo-attendance/',
    ]) {
      test(`${route}: no section's heading stands alone at the foot of a page, and no page is empty`, async ({ page }) => {
        await open(page, route);
        const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
        const headings = (await page.locator('main h2').allTextContents()).map(letters);
        expect(headings.length).toBeGreaterThan(2);
        const sheets = (await printPdf(page)).text.split('\f').slice(0, -1).map((text) => text.trim());
        expect(sheets.flatMap((text, i) => (text ? [] : [`page ${i + 1} of ${sheets.length}`])), 'empty pages').toEqual([]);
        expect(sheets.map((text) => letters(text.split('\n').at(-1)!)).filter((foot) => headings.includes(foot)), 'headings that end a page').toEqual([]);
      });
    }

    // a paper's page holds its main picture, its data, the chart, both sheets of the abstract and the BibTeX; the general
    // version sets the abstract as a printed page, which takes a sheet more
    for (const route of [...PAPER_PAGES, '/data/research/cog-2026-engagement/']) {
      test(`${route}: the paper prints whole on ${route.startsWith('/data/') ? 5 : 4} pages at most: its title, every sheet of the abstract, the BibTeX`, async ({ page }) => {
        await open(page, route);
        const printed = await printPdf(page);
        expect(printed.pages).toBeLessThanOrEqual(route.startsWith('/data/') ? 5 : 4);
        const text = squash(printed.text);
        expect(text, 'the title').toContain(squash((await page.locator('main h1').textContent()) ?? ''));
        // in Korean the abstract has two sheets and only one of them lies on top on the screen
        const sheets = page.locator('[data-sheet]');
        await expect(sheets).toHaveCount(route.startsWith('/en/') ? 1 : 2);
        for (const sheet of await sheets.all()) {
          const first = await sheet.locator('p').filter({ hasText: /.{80}/ }).first().evaluate((p) => p.textContent!.trim().slice(0, 30));
          expect(text, 'the first words of a sheet').toContain(squash(first));
        }
        expect(text, 'the BibTeX').toContain(squash((await page.locator('.bib__code').textContent()) ?? '').slice(0, 40));
      });
    }
  });
});
