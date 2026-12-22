// Two things a narrow window once broke: buttons that another layer covered, and data tables that made the page wider than
// the screen.
import type { Locator } from '@playwright/test';
import { test, expect, dataPath, gamePath, horizontalOverflow, openAt, settle } from './helpers';

for (const width of [800, 1000]) {
  test(`the characters' buttons on the play log take a real click at ${width}px, and the picked one stands on the stage`, async ({ page }) => {
    await openAt(page, gamePath('/player-log/'), width);
    const stage = page.locator('#favorite-games');
    await stage.scrollIntoViewIfNeeded();
    const buttons = stage.locator('.fg__cast button:enabled'); // enabled once the island runs
    await expect(buttons).toHaveCount(3);
    // backwards: the first character stands there already
    for (const i of [2, 1, 0]) {
      const button = buttons.nth(i);
      // nothing lies on it: the element at its centre is the button itself (Playwright also refuses to click a covered one)
      await button.scrollIntoViewIfNeeded();
      expect(await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }), `button ${i} is on top at its centre`).toBe(true);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      const who = await button.locator('.fg__face').getAttribute('data-who');
      await expect(stage.locator('.fg__art[data-on="true"]')).toHaveAttribute('data-who', who!);
    }
  });
}

// The research chart and the pictures of three works carry their numbers as a table. English has the longest names.
const TABLES = ['/research/', '/projects/kbo-attendance/', '/projects/kickick-park/', '/projects/youth-startup-location/'].flatMap((base) => [gamePath(base, 'en'), dataPath(base, 'en')]);
for (const width of [320, 375]) {
  test(`an open data table on a phone of ${width}px keeps names and numbers whole and scrolls in its own box, never the page`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const wide: string[] = [];
    for (const route of TABLES) {
      await page.goto(route, { waitUntil: 'load' });
      await settle(page);
      const data = page.locator('details.chart__table');
      await data.locator('summary').click();
      await expect(data.locator('table'), route).toBeVisible();
      // a name and the number at the end of its row stand on one line each
      const cells = await data.locator('tbody :is(th, td:last-child)').evaluateAll((all) => all.map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return { text: cell.textContent!.trim(), lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size };
      }));
      expect(cells.length, route).toBeGreaterThan(12);
      expect(cells.filter(({ lines }) => lines !== 1), route).toEqual([]);
      const overflow = await horizontalOverflow(page);
      if (overflow.scrollWidth > overflow.width || overflow.offenders.length > 0) wide.push(`${route} is ${overflow.scrollWidth}px wide: ${overflow.offenders.join(', ')}`);
      await expectRegionOnlyWhenOverflowing(data.locator('[data-table-scroll]'));
    }
    await context.close();
    expect(wide).toEqual([]);
  });
}

test('where a data table fits, its box is no tab stop and no region; squeezed, it becomes one, and a plain box again after', async ({ page }) => {
  await openAt(page, gamePath('/research/'), 1280);
  const data = page.locator('#interests-auc details.chart__table');
  await data.locator('summary').click();
  await expect(data.getByRole('rowheader')).toHaveCount(8);
  await expect(data.locator('table')).toContainText('0.675');
  const box = data.locator('[data-table-scroll]');
  expect(await box.evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(false);
  await expectRegionOnlyWhenOverflowing(box);
  // a stand-in for a narrow phone
  await box.evaluate((el) => { el.style.width = '180px'; });
  await expect(box).toHaveAttribute('tabindex', '0');
  await expectRegionOnlyWhenOverflowing(box);
  await box.evaluate((el) => { el.style.width = ''; });
  await expect(box).not.toHaveAttribute('tabindex');
  await expectRegionOnlyWhenOverflowing(box);
});

/** The box can be reached and scrolled by keyboard exactly while it overflows, under the name of the line that opens it (the
 *  table keeps its own caption, so nothing is heard twice). */
async function expectRegionOnlyWhenOverflowing(box: Locator): Promise<void> {
  if (await box.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) {
    await expect(box).toHaveAttribute('tabindex', '0');
    await expect(box).toHaveRole('region');
    await expect(box).toHaveAccessibleName(/^(View as table|표로 보기)$/);
  } else {
    await expect(box).not.toHaveAttribute('tabindex');
    await expect(box).not.toHaveAttribute('role');
    await expect(box).not.toHaveAttribute('aria-labelledby');
  }
}
