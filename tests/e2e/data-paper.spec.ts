import type { Page } from '@playwright/test';
import { test, expect, dataPath, gamePath } from './helpers';

const PAPER = '/research/cog-2026-engagement/';

test.describe('general paper page', () => {
  for (const lang of ['ko', 'en'] as const) {
    test(`${lang}: white sheets on the wall, their links beside the picture; nothing of the game's frame`, async ({ page }) => {
      await page.goto(dataPath(PAPER, lang), { waitUntil: 'networkidle' });
      await expect(page.locator('article.paper')).toHaveCount(1);
      await expect(page.locator('article.paper [data-sheet]')).toHaveCount(lang === 'ko' ? 2 : 1);
      await expect(page.locator('article.paper a[href]')).toHaveCount(0);
      await expect(page.locator('.plate a[href^="https://doi.org/"]')).toBeVisible();
      await expect(page.locator('main :is(.hud-grid, .bracket, .board, .btn--gold)')).toHaveCount(0);
    });
  }
});

// The Korean paper serif (a 60 KB subset) arrives after the first render. It draws the sheet that lies under the English one
// when the page opens, so nothing the visitor sees wraps anew (it rewrapped the title gloss before: CLS 0.037 at 375 px).
test.describe('general paper page: no layout shift from the Korean serif (DS-8)', () => {
  /** Sum of the layout-shift entries without recent input, from a buffered observer (shifts since navigation). */
  const shiftSum = (page: Page, ms: number): Promise<number> =>
    page.evaluate(
      (wait) =>
        new Promise<number>((resolve) => {
          let sum = 0;
          const po = new PerformanceObserver((list) => {
            for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) sum += e.value;
          });
          po.observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => {
            po.disconnect();
            resolve(sum);
          }, wait);
        }),
      ms,
    );

  for (const [label, slow] of [['fast', false], ['slow phone (150 ms RTT, 1.6 Mbps, CPU ×4)', true]] as const) {
    test(`375 px, ${label}: the Korean page keeps CLS ≤ 0.02 at its top and at the abstract (3 fresh loads)`, async ({ browser }) => {
      test.setTimeout(120_000);
      const sums: Record<string, number[]> = { '': [], '#abstract': [] };
      for (const [hash, list] of Object.entries(sums)) {
        for (let run = 0; run < 3; run++) {
          const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
          const page = await context.newPage();
          if (slow) {
            const cdp = await context.newCDPSession(page);
            await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
            await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 });
          }
          await page.goto(dataPath(PAPER) + hash, { waitUntil: 'commit' });
          await page.waitForLoadState('load');
          list.push(Math.round((await shiftSum(page, 2500)) * 10000) / 10000);
          await context.close();
        }
      }
      test.info().annotations.push({ type: 'cls', description: JSON.stringify(sums) });
      for (const sum of Object.values(sums).flat()) expect(sum, JSON.stringify(sums)).toBeLessThanOrEqual(0.02);
    });
  }

  test('only the general version’s Korean paper pages declare the Korean serif, and it is not hurried', async ({ page }) => {
    for (const [path, declared] of [[dataPath(PAPER), true], [dataPath(PAPER, 'en'), false], [gamePath(PAPER), false]] as const) {
      await page.goto(path, { waitUntil: 'load' });
      const rule = await page.evaluate(() => [...document.querySelectorAll('style')].map((s) => s.textContent ?? '').join('').match(/@font-face\{font-family:"SB Serif KR";[^}]*\}/)?.[0] ?? '');
      if (declared) expect(rule, path).toContain('font-display:swap');
      else expect(rule, path).toBe('');
      await expect(page.locator('link[rel="preload"][as="font"][href*="/sb-serif-kr."]'), path).toHaveCount(0);
    }
  });
});
