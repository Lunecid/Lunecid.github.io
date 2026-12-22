// Quick picks in the list of favourite games. However short the gaps between clicks, every burst settles on its last pick:
// one selected game, its words, and its own character or sign alone on the stage. A character comes in only once its
// picture is decoded, so one that is late must not turn up after another game was picked.
import { createHash } from 'node:crypto';
import { test, expect, openAt } from './helpers';

/** Positions in the list to click (0 to 3 have a character, the others a sign) and the ms to wait after each click but the
 *  last: inside a scene's fade (250 ms out, 600 ms in) and around its end. Fixed, so a failure reruns the same way; the
 *  first picks of a character also decode its picture while the scene changes. */
const BURSTS: { picks: number[]; gaps: number[] }[] = [
  { picks: [2, 4], gaps: [150] },
  { picks: [3, 8], gaps: [0] },
  { picks: [5, 2, 6], gaps: [140, 10] },
  { picks: [0, 1, 7], gaps: [250, 250] },
  { picks: [3, 2], gaps: [60] },
  { picks: [8, 0, 3, 5], gaps: [150, 150, 150] },
  { picks: [6, 2], gaps: [260] },
  { picks: [4, 1, 0, 8], gaps: [20, 20, 20] },
];

// The picked name turns bold and its words change below: neither may move a name beside it or the page after it.
for (const route of ['/game/player-log/', '/en/game/player-log/']) {
  for (const width of [320, 375, 512]) {
    test(`${route} at ${width}px: picking every game in turn shifts no layout`, async ({ page }) => {
      await openAt(page, route, width, 1400); // tall enough for the stage and what follows it, where a shift would be reported
      await page.locator('.fg__list').scrollIntoViewIfNeeded();
      await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
      await page.evaluate(() => {
        const seen = { shift: 0, heights: new Set<number>() };
        Object.assign(window, { seen });
        new PerformanceObserver((list) => { for (const entry of list.getEntries()) seen.shift += (entry as PerformanceEntry & { value: number }).value; }).observe({ type: 'layout-shift' });
        new ResizeObserver(([entry]) => seen.heights.add(Math.round(entry!.contentRect.height))).observe(document.querySelector('#favorite-games')!);
      });
      const tabs = page.locator('.fg__tab');
      await expect(tabs).toHaveCount(9);
      for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 0]) {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
        await page.waitForTimeout(700); // the picture has come in
      }
      const { shift, heights } = await page.evaluate(() => {
        const { seen } = window as unknown as { seen: { shift: number; heights: Set<number> } };
        return { shift: seen.shift, heights: [...seen.heights] };
      });
      expect(heights, 'heights of the section').toHaveLength(1);
      expect(shift).toBe(0);
    });
  }
}

for (const width of [1440, 375]) {
  test(`${width}px: every burst of quick picks settles on its last pick, and nothing below the stage moves`, async ({ page }) => {
    await openAt(page, '/game/player-log/', width);
    await page.locator('#favorite-games').scrollIntoViewIfNeeded();
    await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
    const ids = await page.locator('.fg__tab').evaluateAll((tabs) => tabs.map((t) => t.id));
    expect(ids.length, 'nine games').toBe(9);

    const stage = () => page.evaluate(() => {
      const picked = [...document.querySelectorAll<HTMLElement>('.fg__tab[aria-selected="true"]')];
      const words = [...document.querySelectorAll<HTMLElement>('.fg__games [role="tabpanel"]')].filter((el) => el.checkVisibility({ visibilityProperty: true }));
      const lit = [...document.querySelectorAll<HTMLElement>('.fg__art')].map((el) => getComputedStyle(el).opacity).filter((opacity) => opacity !== '0');
      const [list, tab] = [document.querySelector('.fg__list')!, picked[0]].map((el) => el?.getBoundingClientRect());
      return {
        picked: picked.map((el) => el.id),
        words: words.map((el) => el.getAttribute('aria-labelledby')),
        named: words[0]?.querySelector('h3')?.textContent === picked[0]?.textContent,
        lit,
        tabInView: !!list && !!tab && tab.left >= list.left - 1 && tab.right <= list.right + 1,
      };
    });
    const height = () => page.locator('#favorite-games').evaluate((el) => el.getBoundingClientRect().height);
    const before = await height();
    /** What stood on the stage for each game: a character or sign of its own, and the same one every time. */
    const scenes = new Map<number, string>();
    for (const [n, { picks, gaps }] of BURSTS.entries()) {
      await page.evaluate(async ({ plan, gaps }) => {
        for (const [i, id] of plan.entries()) {
          document.getElementById(id!)!.click();
          if (i < gaps.length) await new Promise((r) => setTimeout(r, gaps[i]));
        }
      }, { plan: picks.map((p) => ids[p]), gaps });
      const last = picks[picks.length - 1]!;
      const label = `burst ${n + 1} (picks ${picks.join(' → ')})`;
      await expect.poll(stage, { message: label, timeout: 4_000 }).toEqual({ picked: [ids[last]], words: [ids[last]], named: true, lit: ['1'], tabInView: true });
      const src = await page.locator('.fg__art[data-on="true"] img').getAttribute('src');
      const scene = createHash('sha256').update(src!).digest('hex').slice(0, 12);
      if (scenes.has(last)) expect(scene, `${label}: the same scene as before`).toBe(scenes.get(last));
      else expect([...scenes.values()], `${label}: no other game's scene`).not.toContain(scene);
      scenes.set(last, scene);
      expect(await height(), `${label}: the section keeps its height`).toBe(before);
    }
  });
}
