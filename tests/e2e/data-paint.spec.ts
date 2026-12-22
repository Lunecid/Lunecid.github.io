// The painted letters of the general version: a room's title is text through which a field of oil paint shows, with a dot in
// the room's colour beside it and one brush stroke under it. Paint is uneven, so its contrast is taken from the pixels.
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { test, expect, dataPath, openAt } from './helpers';

const INK = 'rgb(26, 31, 60)';
/** A room keeps its colour wherever it is named (src/styles/tokens.css: blue, red, yellow). */
const COLOUR = { research: 'rgb(31, 58, 154)', projects: 'rgb(200, 51, 31)', records: 'rgb(245, 196, 0)' } as const;
type Room = keyof typeof COLOUR;

interface Shot { data: Buffer; pixels: number }
async function shoot(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<Shot> {
  const { data, info } = await sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, pixels: info.width * info.height };
}
const differ = (a: Shot, b: Shot, p: number): boolean => [0, 1, 2].some((c) => a.data[p * 3 + c] !== b.data[p * 3 + c]);
function luminance({ data }: Shot, p: number): number {
  const [r, g, b] = [0, 1, 2].map((c) => data[p * 3 + c]! / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const centre = (title: Locator) => title.evaluate((el) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2); });

/** The contrast against the wall of every pixel of paint that the letters show, the lowest first. The paint is read from the
 *  whole field with the letters' shape taken away, so a letter's soft edge does not count as pale paint. */
async function contrastOfPaint(page: Page, title: Locator): Promise<number[]> {
  await centre(title);
  const letters = title.locator('.rt__t');
  const clip = await letters.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!);
    const r = range.getBoundingClientRect();
    return { x: r.x - 4, y: r.y - 4, width: r.width + 4, height: r.height + 8 };
  });
  const paint = (name: string, value: string) => letters.evaluate((el, [n, v]) => (el as HTMLElement).style.setProperty(n!, v!, 'important'), [name, value]);
  const drawn = await shoot(page, clip);
  await paint('background-clip', 'border-box');
  const field = await shoot(page, clip);
  await paint('background', 'none');
  const wall = await shoot(page, clip);
  await letters.evaluate((el) => el.removeAttribute('style'));
  const out: number[] = [];
  for (let p = 0; p < drawn.pixels; p++) if (differ(drawn, wall, p)) out.push((luminance(wall, p) + 0.05) / (luminance(field, p) + 0.05));
  return out.sort((a, b) => a - b);
}

// The home names all three rooms, the records page has the longest name of all.
for (const route of [dataPath('/'), dataPath('/', 'en'), dataPath('/records/'), dataPath('/records/', 'en')]) {
  test(`${route}: a painted title reads: no pixel of its letters is under 3:1 against the wall, 99 in 100 are over 4.5:1`, async ({ browser }) => {
    for (const [dpr, widths] of [[1, [1280]], [2, [1280, 768, 375]]] as const) {
      const context = await browser.newContext({ deviceScaleFactor: dpr, reducedMotion: 'reduce' });
      const page = await context.newPage();
      for (const width of widths) {
        await openAt(page, route, width);
        const titles = page.locator('main .rt');
        await expect(titles).toHaveCount(route.endsWith('/data/') ? 3 : 1);
        for (const title of await titles.all()) {
          const at = `${width}px @${dpr}x ${await title.textContent()}`;
          const contrast = await contrastOfPaint(page, title);
          expect(contrast.length, `${at}: letters found`).toBeGreaterThan(500);
          expect(contrast[0], `${at}: the palest pixel`).toBeGreaterThanOrEqual(3);
          expect(contrast[Math.floor(contrast.length / 100)], `${at}: 99 in 100`).toBeGreaterThanOrEqual(4.5);
        }
      }
      await context.close();
    }
  });
}

// The paint is a background: until it has arrived, and wherever backgrounds are dropped, the letters have to be there.
test('the letters are plain ink before the paint arrives, on paper and in the system’s own colours', async ({ page }) => {
  let blocked = 0;
  await page.route(/\/oil-blue[^/]*\.webp$/, (route) => { blocked += 1; return route.abort(); });
  await openAt(page, dataPath('/projects/'), 1280);
  const title = page.locator('main h1.rt');
  const contrast = await contrastOfPaint(page, title);
  expect(blocked).toBeGreaterThan(0);
  expect(contrast.length).toBeGreaterThan(500);
  expect(contrast[0]).toBeGreaterThan(12); // ink on the wall
  const letters = title.locator('.rt__t');
  await page.emulateMedia({ media: 'print' });
  await expect(letters).toHaveCSS('color', INK);
  await expect(letters).toHaveCSS('background-image', 'none');
  await page.emulateMedia({ media: null, forcedColors: 'active' });
  await expect(letters).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(letters).toHaveCSS('background-image', 'none');
});

for (const lang of ['ko', 'en'] as const) {
  test(`${lang}: a room has one colour on the home and on its own page: the dot beside its name and the stroke right under it`, async ({ page }) => {
    const pages: [string, Room[]][] = [
      [dataPath('/', lang), ['research', 'projects', 'records']], [dataPath('/research/', lang), ['research']], [dataPath('/projects/', lang), ['projects']], [dataPath('/records/', lang), ['records']],
    ];
    for (const [route, rooms] of pages) {
      await openAt(page, route, 1280);
      for (const width of [1280, 768, 375, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const found = await page.locator('main .rt').evaluateAll((titles) => titles.map((title) => {
          const letters = title.querySelector('.rt__t')!;
          const range = document.createRange();
          range.selectNodeContents(document.createTreeWalker(letters, NodeFilter.SHOW_TEXT).nextNode()!);
          const foot = Math.max(...Array.from(range.getClientRects(), (line) => line.bottom));
          const stroke = getComputedStyle(title, '::after');
          return {
            colours: { room: (title as HTMLElement).dataset.room, dot: getComputedStyle(letters, '::after').backgroundColor, stroke: stroke.backgroundColor },
            gap: Math.round(title.getBoundingClientRect().bottom - parseFloat(stroke.height) - foot), // from the foot of the letters to the stroke
          };
        }));
        expect(found.map((title) => title.colours), `${route} @${width}`).toEqual(rooms.map((room) => ({ room, dot: COLOUR[room], stroke: COLOUR[room] })));
        for (const { colours, gap } of found) expect.soft(gap, `${route} @${width}: ${colours.room}, the stroke is right under the name (the dot has not taken a line of its own)`).toBeLessThanOrEqual(8);
      }
    }
  });
}

test('the home’s strokes are drawn, and one goes on a little while its room is pointed at; the lettering DATA is there', async ({ page }) => {
  await openAt(page, dataPath('/'), 1280);
  const data = page.getByRole('img', { name: 'DATA', exact: true });
  await expect(data).toBeInViewport();
  expect(await data.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(300);
  for (const title of await page.locator('main .rt').all()) {
    await centre(title);
    const clip = await title.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const height = parseFloat(getComputedStyle(el, '::after').height);
      return { x: r.x, y: r.bottom - height, width: r.width, height };
    });
    const drawn = await shoot(page, clip);
    await title.evaluate((el) => el.style.setProperty('--c', 'transparent'));
    const wall = await shoot(page, clip);
    await title.evaluate((el) => el.style.removeProperty('--c'));
    const covered = Array.from({ length: drawn.pixels }, (_, p) => differ(drawn, wall, p)).filter(Boolean).length / drawn.pixels;
    expect(covered, `${await title.textContent()}: how much of its box the stroke covers`).toBeGreaterThan(0.25);
    const reach = () => title.evaluate((el) => getComputedStyle(el, '::after').transform);
    expect(await reach()).toBe('none');
    await title.locator('a').hover();
    await expect.poll(reach).toBe('matrix(1.08, 0, 0, 1, 0, 0)');
  }
});
