// The LG Aimers figure animation (FigureVideo.astro, src/scripts/figure-video.ts) in a real browser: the still stays in
// the flow; with motion on the video plays over it once the figure is on screen (on the museum's wall, and under reduced
// motion everywhere, only the button starts it), at its end the still and the button come back, nothing downloads before
// it plays, and print shows the still alone.
import type { Page } from '@playwright/test';
import { test, expect, openAt } from './helpers';

const GAME = '/game/projects/resort-menu-demand/';
const DATA_EN = '/en/data/projects/resort-menu-demand/';

/** The still: on the big screen of the game version's street (the video plays in a box of its own over it), in the frame on the general version's wall. */
const stillOf = (page: Page) => page.locator('.stage .screen__face img, .ww .frame img');

for (const route of [GAME, DATA_EN]) {
  test(`${route}: with motion on, the animation plays over the still ${route === GAME ? 'when the figure is on screen' : 'at a press of its button'}, and gives way to it at its end`, async ({ page }) => {
    await openAt(page, route, 1280);
    const box = page.locator('[data-figvid]');
    await expect(box).toHaveCount(1);
    await expect(stillOf(page)).toHaveCount(1); // the still stays in the flow (layout, alt text, print)
    await box.scrollIntoViewIfNeeded();
    const button = box.locator('[data-figvid-play]');
    if (route !== GAME) {
      await page.waitForTimeout(700);
      await expect(box, 'a work on the wall does not start by itself').toHaveAttribute('data-figvid-state', 'still');
      await button.click();
    }
    await expect(box).toHaveAttribute('data-figvid-state', 'playing');
    const video = box.locator('video');
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute('aria-label', route.startsWith('/en/') ? 'Figure 1 animation' : '그림 1 애니메이션');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.5);
    // VP9 first: every Chromium plays it (Playwright's has no H.264); Safari falls back to the MP4
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentSrc)).toMatch(/\/video\/resort-menu-pipeline\.webm$/);
    await expect(button).toBeHidden();
    // the video lies exactly over the still
    const [still, over] = await Promise.all([stillOf(page).boundingBox(), video.boundingBox()]);
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(over![side] - still![side]), side).toBeLessThanOrEqual(1);
    // its last frame is the still: at the end no control lies on the finished figure
    await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.2; });
    await expect(box).toHaveAttribute('data-figvid-state', 'still');
    await expect(video).toBeHidden();
    await expect(button).toBeVisible();
    if (route !== GAME) await expect(button, 'the focus the button gave the video comes back').toBeFocused();
  });
}

test('reduced motion: the still and a play button, nothing downloads; the button plays it and hands focus to the video', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/video/')) requested.push(req.url());
  });
  await openAt(page, GAME, 1280, 900, { reducedMotion: true });
  const box = page.locator('[data-figvid]');
  await box.scrollIntoViewIfNeeded();
  await expect(box).toHaveAttribute('data-figvid-state', 'still');
  await expect(stillOf(page)).toBeVisible();
  await expect(box.locator('video')).toBeHidden();
  const button = box.getByRole('button', { name: '애니메이션 재생' });
  await expect(button).toBeVisible();
  await page.waitForTimeout(500);
  expect(requested, 'preload="none" and no autoplay: no video request').toEqual([]);
  await button.click();
  await expect(box).toHaveAttribute('data-figvid-state', 'playing');
  await expect(box.locator('video')).toBeFocused();
  await expect.poll(() => box.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.2);
});

for (const route of [GAME, DATA_EN]) {
  test(`${route} printed: the still alone (no video, no button)`, async ({ page }) => {
    await openAt(page, route, 1280);
    await page.emulateMedia({ media: 'print' });
    await expect(stillOf(page)).toBeVisible();
    await expect(page.locator('[data-figvid-video]')).toBeHidden();
    await expect(page.locator('[data-figvid-play]')).toBeHidden();
  });
}
