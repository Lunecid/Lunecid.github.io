// The Player Log's two ranks ("내 게임 업적") line up with the page: their list has the edges of the membership card above
// and of the site achievements below at every width, and the panels fill it, one column or two.
import { test, expect, box, openAt } from './helpers';

const WIDTHS = [375, 768, 1280, 1440, 1536, 1920, 2560] as const;
const ROUTES = ['/game/player-log/', '/en/game/player-log/'] as const;
/** From this width (64rem) the two panels stand side by side. */
const TWO_COLUMNS = 1024;

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    test(`${route} at ${width}px: the game achievements share the page's edges`, async ({ page }) => {
      await openAt(page, route, width);
      /** The outer left and right edge of everything `selector` matches. */
      const edges = async (selector: string): Promise<[number, number]> => {
        const boxes = await Promise.all((await page.locator(selector).all()).map((el) => box(el)));
        expect(boxes.length, selector).toBeGreaterThan(0);
        return [Math.min(...boxes.map((b) => b.x)), Math.max(...boxes.map((b) => b.x + b.width))];
      };
      const [left, right] = await edges('#game-achievements .game-ach__list');
      // the row of the membership card is the card alone or, where the build has accounts to show, the card and their board
      for (const selector of ['#membership :is(.mcard, .acct-links)', '#site-achievements .site-ach__grid']) {
        const [otherLeft, otherRight] = await edges(selector);
        expect(Math.abs(left - otherLeft), `${selector} left edge`).toBeLessThanOrEqual(1);
        expect(Math.abs(right - otherRight), `${selector} right edge`).toBeLessThanOrEqual(1);
      }
      // centred in the page's main column (its box excludes the scrollbar gutter, whatever the browser reports)
      const [mainLeft, mainRight] = await edges('main#main');
      expect(Math.abs(left - mainLeft - (mainRight - right)), 'centred').toBeLessThanOrEqual(1);

      const items = page.locator('.game-ach__item');
      await expect(items).toHaveCount(2);
      const [first, last] = [await box(items.nth(0)), await box(items.nth(1))];
      expect(Math.abs(first.x - left), 'first panel left edge').toBeLessThanOrEqual(1);
      expect(Math.abs(last.x + last.width - right), 'last panel right edge').toBeLessThanOrEqual(1);
      if (width < TWO_COLUMNS) {
        expect(Math.abs(first.x + first.width - right), 'one column: the first panel fills it').toBeLessThanOrEqual(1);
        expect(Math.abs(last.x - left), 'one column: the second panel fills it').toBeLessThanOrEqual(1);
        expect(last.y, 'one column: the second panel stands under the first').toBeGreaterThanOrEqual(first.y + first.height);
      } else {
        expect(Math.abs(first.width - last.width), 'two columns of one width').toBeLessThanOrEqual(1);
        expect(last.x, 'two columns that do not touch').toBeGreaterThan(first.x + first.width);
        expect([last.y, last.height], 'two panels of one height, side by side').toEqual([first.y, first.height]);
      }
    });
  }
}
