import type { Page } from '@playwright/test';
import { test, expect, openAt, settle } from './helpers';

// Every site achievement is a small neon sign. It lights up with a flicker only when it is unlocked live, never because
// a page loads; reduced motion turns the flicker into a fade, and paper stays still. The count and its bar follow along.
const ROUTE = '/game/player-log/';
const FIRST = 'abstract-reader';
const OTHER = 'certificate-checked';
const SECRET = 'konami';
const item = (page: Page, id: string) => page.locator(`#site-achievements [data-ach-id="${id}"]`);
const medal = (page: Page, id: string) => item(page, id).locator('.medal');

type Started = { id: string; name: string; ms: number; props: string[] };
type Recording = Window & { __started: Started[] };

/** Opens the player log with `stored` already unlocked and records, from the first paint on, every animation a sign starts. */
async function open(page: Page, stored: string[] = []): Promise<void> {
  await page.addInitScript((ids: string[]) => {
    const started: Started[] = [];
    (window as unknown as Recording).__started = started;
    document.addEventListener('animationstart', (e) => {
      const el = e.target as HTMLElement;
      if (!el.matches('.medal')) return;
      for (const a of el.getAnimations()) {
        const effect = a.effect as KeyframeEffect;
        const { delay, duration } = effect.getComputedTiming();
        const props = new Set(effect.getKeyframes().flatMap((frame) => Object.keys(frame)).filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)));
        started.push({ id: el.dataset.medal ?? '', name: (a as CSSAnimation).animationName, ms: Number(delay) + Number(duration), props: [...props].sort() });
      }
    }, true);
    // only before the first load of a test: a reload has to find what was unlocked live
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    if (ids.length) localStorage.setItem('sb:achievements', JSON.stringify(Object.fromEntries(ids.map((id) => [id, '2026-01-01T00:00:00.000Z']))));
  }, stored);
  await openAt(page, ROUTE, 1440);
}

const started = (page: Page): Promise<Started[]> => page.evaluate(() => (window as unknown as Recording).__started);

/** Writes the unlock to the shared store and fires the live event, as unlock() in src/lib/achievements does. */
async function unlockLive(page: Page, id: string): Promise<void> {
  await page.evaluate((key) => {
    const stored = JSON.parse(localStorage.getItem('sb:achievements') ?? '{}') as Record<string, string>;
    localStorage.setItem('sb:achievements', JSON.stringify({ ...stored, [key]: '2026-01-02T00:00:00.000Z' }));
    window.dispatchEvent(new CustomEvent('sb:achievement-unlocked', { detail: { id: key } }));
  }, id);
}

/** How much of the progress bar is filled, 0 to 1, as drawn. */
const filled = (page: Page): Promise<number> =>
  page.locator('.site-ach__bar').evaluate((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width);

test.describe('medals of the site achievements', () => {
  test('a stored unlock is lit at load without a flicker, and the count and the bar include it', async ({ page }) => {
    await open(page, [FIRST]);
    await expect(medal(page, FIRST)).toHaveAttribute('data-state', 'unlocked');
    await expect(medal(page, OTHER)).toHaveAttribute('data-state', 'locked');
    expect(await started(page), 'nothing flickers because of a page load').toEqual([]);

    const total = await page.locator('#site-achievements [data-ach-id]').count();
    expect(total).toBeGreaterThan(1);
    await expect(page.locator('[data-ach-progress]')).toHaveText(`1 / ${total} 달성`);
    await expect.poll(() => filled(page)).toBeCloseTo(1 / total, 2);
    await unlockLive(page, OTHER);
    await expect(page.locator('[data-ach-progress]')).toHaveText(`2 / ${total} 달성`);
    await expect.poll(() => filled(page)).toBeCloseTo(2 / total, 2);
  });

  test('a live unlock flickers on once, within 400 ms and by opacity alone', async ({ page }) => {
    await open(page);
    await expect(medal(page, FIRST)).toHaveAttribute('data-state', 'locked');
    await unlockLive(page, FIRST);
    await expect(medal(page, FIRST)).toHaveAttribute('data-state', 'unlocked');
    await expect.poll(() => started(page)).toEqual([{ id: FIRST, name: 'medal-on', ms: expect.any(Number), props: ['opacity'] }]);
    const { ms } = (await started(page))[0]!;
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(400);

    // once it is over, the next unlock leaves this sign alone, and a reload finds it lit
    await expect(medal(page, FIRST)).not.toHaveAttribute('data-pop', /.*/);
    await unlockLive(page, OTHER);
    await expect.poll(async () => (await started(page)).map(({ id }) => id)).toEqual([FIRST, OTHER]);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page);
    await expect(medal(page, FIRST)).toHaveAttribute('data-state', 'unlocked');
    expect(await started(page)).toEqual([]);
  });

  test('the secret one is a ? without its name until it is unlocked, then its own emblem and name', async ({ page }) => {
    await open(page);
    const [question, emblem, name] = [medal(page, SECRET).locator('.medal__q'), medal(page, SECRET).locator('.medal__emblem'), item(page, SECRET).locator('h3')];
    await expect(medal(page, SECRET)).toHaveAttribute('data-state', 'hidden');
    await expect(question).toBeVisible();
    await expect(emblem).toBeHidden();
    await expect(name).toContainText('???');
    await unlockLive(page, SECRET);
    await expect(medal(page, SECRET)).toHaveAttribute('data-state', 'unlocked');
    await expect(question).toBeHidden();
    await expect(emblem).toBeVisible();
    await expect(name).not.toContainText('???');
    await expect(name).toHaveText(/\S/);
  });

  test('reduced motion, by the site\'s own switch or by the system: a fade instead of the flicker', async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduce'));
    await unlockLive(page, FIRST);
    await expect.poll(() => started(page)).toMatchObject([{ id: FIRST, name: 'medal-fade', props: ['opacity'] }]);
    // the switch is set to full motion, so that only the media query can be what answers
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'full'));
    await unlockLive(page, OTHER);
    await expect.poll(() => started(page)).toMatchObject([{ id: FIRST }, { id: OTHER, name: 'medal-fade', props: ['opacity'] }]);
  });

  test('forced colours: locked and unlocked signs are drawn in the colour of the text beside them', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, [FIRST]);
    for (const [id, state] of [[FIRST, 'unlocked'], [OTHER, 'locked']] as const) {
      await expect(medal(page, id)).toHaveAttribute('data-state', state);
      await expect(medal(page, id)).toBeVisible();
      expect((await medal(page, id).boundingBox())!.width, id).toBeGreaterThanOrEqual(16);
      const text = await item(page, id).locator('h3').evaluate((el) => getComputedStyle(el).color);
      for (const part of ['.medal__ribbon', '.medal__ring', '.medal__emblem']) {
        const line = await medal(page, id).locator(part).evaluate((el) => ({ stroke: getComputedStyle(el).stroke, width: parseFloat(getComputedStyle(el).strokeWidth) }));
        expect(line.stroke, `${id} ${part}`).toBe(text);
        expect(line.width, `${id} ${part}`).toBeGreaterThan(0);
      }
    }
  });

  test('paper: a sign that lights up while the page is printed does not move, and the secret one is left out', async ({ page }) => {
    await open(page);
    await page.emulateMedia({ media: 'print' });
    await unlockLive(page, FIRST);
    await expect(medal(page, FIRST)).toHaveAttribute('data-state', 'unlocked');
    await expect(medal(page, FIRST), 'the live unlock was meant to start one').toHaveAttribute('data-pop', '');
    expect(await medal(page, FIRST).evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await started(page)).toEqual([]);
    await expect(medal(page, FIRST)).toBeVisible();
    await expect(page.locator('#site-achievements [data-secret]')).toHaveCount(1);
    await expect(page.locator('#site-achievements [data-secret]')).toBeHidden();
  });
});
