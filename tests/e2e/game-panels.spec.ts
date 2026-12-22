// The dark boards of the neon street (game.css .board): long texts and lists hang on dark glass lit by a tube along one
// edge. Words must read where that light is strongest, a link must show without its colour, and its ring must be whole.
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { test, expect, builtHasId, openAt } from './helpers';

const BOARDS: readonly (readonly [string, string])[] = [
  ['/game/', '#patch-notes.board'],
  ['/game/', '#hello.board'],
  ...(builtHasId('/game/projects/', 'github') ? [['/game/projects/', '#github .board'] as const] : []),
  ['/game/research/', '.board:has(#publications)'],
  ['/game/records/', '#profile.board'],
  ['/game/player-log/', '#membership .mcard.board'],
  ['/game/projects/school-zone-blindspots/', '.work .board'],
  ['/game/research/cog-2026-engagement/', '.work .board'],
];
const GLASS = 'rgb(12, 14, 27)';
const WORDS = 'rgb(230, 233, 245)';
const WHITE = 'rgb(255, 255, 255)';
const YELLOW = 'rgb(255, 230, 0)';
/** Yellow as text: a little lighter than the ground of a button. */
const YELLOW_TEXT = 'rgb(255, 225, 74)';

type Rgb = [number, number, number];
const rgb = (color: string): Rgb => (color.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number) as Rgb;
const luminance = (color: Rgb): number => {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast of two luminances. */
const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The board without its words: the brightest luminance inside its padding, where words can stand, and that of its tube
 * (the middle value along it: where an arm leaves the tube, the arm's glow lies over it). */
async function boardLight(page: Page, board: Locator): Promise<{ ground: number; tube: number }> {
  await page.evaluate(() => {
    const bare = new CSSStyleSheet();
    bare.replaceSync('*, *::before, *::after { visibility: hidden !important; } .board, .board::before, .board__row::before { visibility: visible !important; }');
    document.adoptedStyleSheets.push(bare);
  });
  const { pad, right } = await board.evaluate((el) => ({ pad: Math.ceil(parseFloat(getComputedStyle(el).paddingLeft)), right: getComputedStyle(el, '::before').right === '0px' }));
  const { data, info } = await sharp(await board.screenshot({ animations: 'disabled' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number): number => {
    const o = (y * info.width + x) * info.channels;
    return luminance([data[o]!, data[o + 1]!, data[o + 2]!]);
  };
  let ground = 0;
  for (let y = pad; y < info.height - pad; y++) for (let x = pad; x < info.width - pad; x++) ground = Math.max(ground, at(x, y));
  const tube = Array.from({ length: info.height - 2 * pad }, (_, i) => at(right ? info.width - 3 : 2, pad + i)).sort((a, b) => a - b);
  return { ground, tube: tube[Math.floor(tube.length / 2)]! };
}

test.describe('the boards of the game version', () => {
  for (const lang of ['ko', 'en'] as const) {
    for (const width of [1280, 375]) {
      test(`${lang}, ${width}px: dark glass with a lit edge; words ≥ 14:1, quiet words ≥ 6:1 where the light is strongest`, async ({ page }) => {
        for (const [route, selector] of BOARDS) {
          const url = lang === 'en' ? `/en${route}` : route;
          const label = `${url} ${selector}`;
          await openAt(page, url, width);
          const board = page.locator(selector).first();
          await expect(board, label).toBeVisible();
          const look = await board.evaluate((el) => {
            const probe = document.createElement('span');
            probe.style.color = 'var(--hud-muted)';
            el.appendChild(probe);
            const quiet = getComputedStyle(probe).color;
            probe.remove();
            return { glass: getComputedStyle(el).backgroundColor, words: getComputedStyle(el).color, quiet };
          });
          expect(look.glass, label).toBe(GLASS);
          expect(look.words, label).toBe(WORDS);
          expect(contrast(luminance(rgb(look.words)), luminance(rgb(look.glass))), `${label}: words`).toBeGreaterThanOrEqual(14);
          const light = await boardLight(page, board);
          expect(contrast(luminance(rgb(look.quiet)), light.ground), `${label}: quiet words on the brightest place`).toBeGreaterThanOrEqual(6);
          expect(light.tube, `${label}: the tube is lit`).toBeGreaterThan(0.5);
        }
      });
    }
  }

  test('a link in the text of a board is underlined, in yellow or in white over a yellow line', async ({ page }) => {
    let links = 0;
    for (const [route, selector] of BOARDS) {
      await page.goto(route, { waitUntil: 'load' });
      const found = await page.locator(selector).first().locator('a:not([class]), a.go').evaluateAll((els) => els.map((el) => {
        const s = getComputedStyle(el);
        return { text: el.textContent!.trim(), color: s.color, line: s.textDecorationLine, lineColor: s.textDecorationColor };
      }));
      for (const link of found) {
        const label = `${route} ${selector} "${link.text}"`;
        expect(link.line, label).toContain('underline');
        expect([YELLOW_TEXT, WHITE], label).toContain(link.color);
        expect([YELLOW_TEXT, YELLOW], `${label}: its line`).toContain(link.lineColor);
      }
      links += found.length;
    }
    expect(links, 'links in the text of the boards').toBeGreaterThan(10);
  });

  for (const width of [1280, 375]) {
    test(`${width}px: the ring of a focused link is 3px of white and stays inside its board`, async ({ page }) => {
      for (const [route, selector] of [['/game/', '#patch-notes.board'], ['/game/', '#hello.board'], ['/game/research/', '.board:has(#publications)'], ['/game/records/', '#profile.board']] as const) {
        await openAt(page, route, width);
        await page.keyboard.press('Tab');
        const link = page.locator(selector).locator('a').first();
        await link.focus();
        const ring = await link.evaluate((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const board = el.closest('.board')!.getBoundingClientRect();
          const reach = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
          return {
            look: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
            inside: r.left - reach >= board.left && r.right + reach <= board.right && r.top - reach >= board.top && r.bottom + reach <= board.bottom,
          };
        });
        expect(ring, `${route} ${selector}`).toEqual({ look: `solid 3px ${WHITE}`, inside: true });
      }
    });
  }

  test('no section of a menu page stands on a bright plate', async ({ page }) => {
    for (const [route, sections] of [['/game/', 3], ['/game/projects/', 1], ['/game/research/', 4], ['/game/records/', 8], ['/game/player-log/', 4]] as const) {
      await page.goto(route, { waitUntil: 'load' });
      const grounds = await page.locator('main section[id]').evaluateAll((els) => els.map((section) => {
        let el: Element | null = section;
        let ground = 'rgba(0, 0, 0, 0)';
        while (el && ground === 'rgba(0, 0, 0, 0)') {
          ground = getComputedStyle(el).backgroundColor;
          el = el.parentElement;
        }
        return { id: section.id, ground };
      }));
      expect(grounds.length, `${route}: sections`).toBeGreaterThanOrEqual(sections);
      for (const { id, ground } of grounds) {
        expect(ground, `${route}#${id}: something paints its ground`).not.toBe('rgba(0, 0, 0, 0)');
        expect(Math.max(...rgb(ground)), `${route}#${id} ground ${ground}`).toBeLessThan(40);
      }
    }
  });
});
