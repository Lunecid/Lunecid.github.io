// The street picture of the game version's home moves: the billboard turns to the next game, and one neon sign at a time
// falters. The page's clock is moved on by hand, so no test waits for it.
import type { Page } from '@playwright/test';
import { test, expect, box, gamePath, openAt } from './helpers';
import { homeCopy } from '../../src/data/copy/home';
import { DARK_MS } from '../../src/scripts/street-lights';

const HOME = gamePath('/');
const { stop, go } = homeCopy.ko.signs;
const LIGHT = /\/(board-\d|dark-)/;

/** Writes down every picture that is laid over the street, and the first game of the billboard when it is the only one left:
 *  "in the light" if the billboard had not been dark for long enough when its game changed. */
async function watchLights(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate((full) => {
    const log: string[] = [];
    Object.assign(window, { lights: log });
    const boards = Array.from(document.querySelectorAll<HTMLElement>('[data-street-board]'));
    const signs = Array.from(document.querySelectorAll<HTMLElement>('[data-street-sign]'));
    const dark = document.querySelector<HTMLElement>('[data-street-dark]')!;
    let [shown, since] = [0, Infinity];
    new MutationObserver((records) => {
      const board = boards.findIndex((picture) => !picture.hidden) + 1;
      if (board !== shown) log.push(Date.now() - since < full ? `game ${board + 1} in the light` : `game ${board + 1}`);
      shown = board;
      if (records.some(({ attributeName }) => attributeName === 'data-on')) since = 'on' in dark.dataset ? Date.now() : Infinity;
      signs.forEach((picture, i) => {
        if (!picture.hidden && !picture.dataset.seen) log.push(`sign ${i + 1}`);
        picture.dataset.seen = picture.hidden ? '' : 'yes';
      });
    }).observe(document.querySelector('[data-street]')!, { subtree: true, attributeFilter: ['hidden', 'data-on'] });
  }, DARK_MS);
  return () => page.evaluate(() => (window as unknown as { lights: string[] }).lights);
}
/** The addresses of the pictures laid over the street, as they are asked for. */
function lightsAsked(page: Page): string[] {
  const asked: string[] = [];
  page.on('request', (request) => { if (LIGHT.test(request.url())) asked.push(request.url()); });
  return asked;
}
/** Lets the page's time pass in half seconds, with a moment in between for what happens outside its clock. */
async function pass(page: Page, ms: number): Promise<void> {
  for (let gone = 0; gone < ms; gone += 500) {
    await page.clock.runFor(500);
    await page.waitForTimeout(25);
  }
}

test('the billboard goes through its games and starts again, and between two turns the signs falter one after the other', async ({ page }) => {
  await page.clock.install();
  await openAt(page, HOME, 1280);
  const log = await watchLights(page);
  const expected = [['sign 1'], ['game 2', 'sign 2', 'sign 1'], ['game 3', 'sign 2'], ['game 4', 'sign 1', 'sign 2'], ['game 1', 'sign 1'], ['game 2']].flat();
  await expect.poll(async () => { await pass(page, 500); return (await log()).slice(0, expected.length); }, { intervals: [10], timeout: 20_000 }).toEqual(expected);
});

test('stop holds the street as it is until it is pressed again; the street also waits while it is out of view', async ({ page }) => {
  await page.clock.install();
  await openAt(page, HOME, 1280);
  const log = await watchLights(page);
  await expect.poll(async () => { await pass(page, 500); return log(); }, { intervals: [10] }).toContain('game 2');
  const button = page.getByRole('button', { name: stop });
  const area = await box(button);
  expect(Math.min(area.width, area.height)).toBeGreaterThanOrEqual(44);
  await button.click();
  await pass(page, 2000);
  const held = await log();
  await pass(page, 20_000);
  expect(await log(), 'nothing changes after stop').toEqual(held);

  await page.locator('#patch-notes').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: go }).evaluate((el: HTMLElement) => el.click());
  await pass(page, 20_000);
  expect(await log(), 'nothing changes while the street is out of view').toEqual(held);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => { await pass(page, 500); return (await log()).length; }, { intervals: [10] }).toBeGreaterThan(held.length + 1);
});

// The button comes right after the picture: above the words where they stand below it, at their foot elsewhere.
for (const [width, height] of [[720, 450], [1280, 600]] as const) {
  test(`by keyboard the page only goes down, and to the stop button no further than it has to, at ${width}×${height}`, async ({ page }) => {
    await openAt(page, HOME, width, height);
    const button = page.locator('[data-street-stop]');
    await expect(button).toBeVisible();
    const needed = await button.evaluate((el) => Math.max(0, Math.ceil(el.getBoundingClientRect().bottom - innerHeight)));
    const [met, tops]: [boolean[], number[]] = [[], []];
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('Tab');
      met.push(await button.evaluate((el) => el === document.activeElement));
      tops.push(await page.evaluate(() => window.scrollY));
    }
    expect(met.filter(Boolean)).toHaveLength(1);
    expect(tops[met.indexOf(true)]).toBeLessThanOrEqual(needed);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });
}

test('nothing of it is fetched before the page has loaded', async ({ page }) => {
  await openAt(page, HOME, 1280);
  const fetched = () => page.evaluate((light) => performance.getEntriesByType('resource').filter(({ name }) => new RegExp(light).test(name)).map(({ startTime }) => startTime), LIGHT.source);
  await expect.poll(async () => (await fetched()).length, 'the two dark signs, the dark billboard and its next game').toBe(4);
  const loaded = await page.evaluate(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventStart);
  expect(Math.min(...await fetched())).toBeGreaterThanOrEqual(loaded);
});

test('a change that still waits for its picture does not come any more after a press on stop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // nothing is fetched ahead, so the first change has to wait
  await page.clock.install();
  let arrive = (): void => undefined;
  const late = new Promise<void>((done) => { arrive = done; });
  await page.route(LIGHT, async (route) => { await late; await route.continue(); });
  const asked = lightsAsked(page);
  await openAt(page, HOME, 1280);
  const log = await watchLights(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => { await pass(page, 500); return asked.length; }, { intervals: [10] }).toBeGreaterThan(0);
  await page.getByRole('button', { name: stop }).click();
  const arrived = page.waitForResponse(LIGHT);
  arrive();
  await arrived;
  await pass(page, 5000);
  expect(await log()).toEqual([]);
});

test('a phone that is turned goes back to the first game, so no game lies over a street of the other shape', async ({ page }) => {
  await page.clock.install();
  await openAt(page, HOME, 393, 852);
  const log = await watchLights(page);
  await expect.poll(async () => { await pass(page, 500); return log(); }, { intervals: [10] }).toContain('game 2');
  await page.setViewportSize({ width: 852, height: 393 });
  await expect(page.locator('[data-street-board]:not([hidden])')).toHaveCount(0);
});

// The lights stay on their signs only if every picture has the street's own place, crop and shape.
test('what is laid over the street lies exactly on it, in every window', async ({ page }) => {
  await openAt(page, HOME, 320);
  for (const [width, height] of [[320, 454], [393, 659], [600, 700], [768, 1024], [1024, 768], [1440, 900], [2560, 1440]] as const) {
    await page.setViewportSize({ width, height });
    const places = await page.evaluate(async () => {
      const pictures = Array.from(document.querySelectorAll<HTMLImageElement>('[data-street] img'));
      return Promise.all(pictures.map(async (img) => {
        const picture = img.closest('picture')!;
        const { hidden } = picture;
        picture.hidden = false;
        img.loading = 'eager';
        await img.decode().catch(() => img.decode()); // a new window size picks another file and breaks off a decoding under way
        const { x, y, width: w, height: h } = img.getBoundingClientRect();
        const { objectFit, objectPosition } = getComputedStyle(img);
        const place = { box: [x, y, w, h].map(Math.round), objectFit, objectPosition, tall: img.naturalHeight > img.naturalWidth };
        picture.hidden = hidden;
        return place;
      }));
    });
    expect(places, 'the street, three more games, the dark billboard, two dark signs').toHaveLength(7);
    for (const place of places) expect(place, `${width}x${height}`).toEqual(places[0]);
  }
});

for (const by of ['the system', 'the switch in the footer']) {
  test(`motion reduced by ${by}: the street stays as it is, nothing is fetched for it and there is nothing to stop`, async ({ page }) => {
    if (by === 'the system') await page.emulateMedia({ reducedMotion: 'reduce' });
    else await page.addInitScript(() => localStorage.setItem('sb:motion', 'off'));
    await page.clock.install();
    const asked = lightsAsked(page);
    await openAt(page, HOME, 1280);
    const log = await watchLights(page);
    await pass(page, 20_000);
    expect([await log(), asked]).toEqual([[], []]);
    await expect(page.locator('[data-street-stop]')).toBeHidden();
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the street stays as it is, nothing is fetched for it, and no button is shown that would do nothing', async ({ page }) => {
    const asked = lightsAsked(page);
    await page.goto(HOME, { waitUntil: 'load' });
    await expect(page.locator('.title__pic img')).toBeVisible();
    await expect(page.locator('[data-street-stop]')).toBeHidden();
    expect(asked).toEqual([]);
  });
});
