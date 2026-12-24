// The play log must be whole without the characters' pictures: dist-no-art/ is built with the test-only SB_NO_ART=1 switch
// and served at NO_ART_ORIGIN. Next to that, two places where a picture or a chart shares a small screen with words that
// must stay in view: the title screen's menu and the AUC chart.
import { test, expect, NO_ART_ORIGIN, box, expectNoAxeViolations, gamePath, horizontalOverflow, openAt, textBelow12px, textOffScreen } from './helpers';
import { CHANCE_AUC, overallAuc } from '../../src/data/research/cog-2026';

const LANGS = ['ko', 'en'] as const;
const FAVOURITES = { ko: ['레미엘', '유라 · 모나'], en: ['Remielle', 'Eula · Mona'] } as const;

/** What a window of this size is: below 48rem a phone, whose scrollbar takes no room. */
const device = (width: number, height: number) => ({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 });

test.describe('the play log without the characters’ pictures', () => {
  for (const lang of LANGS) {
    const route = gamePath('/player-log/', lang);
    const url = `${NO_ART_ORIGIN}${route}`;

    test(`${route}: every favourite game keeps its words, the favourites are named in them, and no picture is broken`, async ({ page }) => {
      await openAt(page, url, 1440);
      const stage = page.locator('#favorite-games');
      await stage.scrollIntoViewIfNeeded();
      await expect(stage.locator('astro-island:not([ssr])')).toHaveCount(1);
      await expect(stage.locator('.fg__who, .fg__art[data-who], .fg__credit'), 'no character, and no credit for one').toHaveCount(0);
      const tabs = await stage.getByRole('tab').all();
      expect(tabs.length, 'favourite games').toBe(9);
      for (const tab of tabs) {
        await tab.click();
        const words = stage.getByRole('tabpanel');
        await expect(words.getByRole('heading')).toHaveText(await tab.innerText());
        expect(await words.locator('dd').count(), `${await tab.innerText()}: facts`).toBeGreaterThanOrEqual(1);
      }
      for (const name of FAVOURITES[lang]) await expect(stage.locator('.fg__facts dd').filter({ hasText: name }), name).toHaveCount(1);
      const broken = () => stage.locator('img').evaluateAll((els) => (els as HTMLImageElement[]).filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src.slice(0, 80)));
      expect(await stage.locator('img').count(), 'pictures').toBeGreaterThan(9);
      await expect.poll(broken).toEqual([]);
    });

    // the same checks as responsive.spec.ts, which reads the build with the pictures
    for (const width of [320, 375, 768, 1120, 1440]) {
      test.describe(`${width}px`, () => {
        test.use(device(width, 800));
        test(`${route}: no sideways scroll, no text cut at the edge or below 12px`, async ({ page }) => {
          await openAt(page, url, width, 800);
          await page.locator('#favorite-games').scrollIntoViewIfNeeded();
          await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
          const overflow = await horizontalOverflow(page);
          expect(overflow.scrollWidth, `scrolls sideways: ${overflow.offenders.join(', ')}`).toBeLessThanOrEqual(overflow.width);
          expect(await textOffScreen(page), 'text cut at the edge').toEqual([]);
          expect(await textBelow12px(page), 'text below 12px').toEqual([]);
        });
      });
    }

    test(`${route}: axe clean`, async ({ page }) => {
      await openAt(page, url, 1280, 720);
      await page.locator('#favorite-games').scrollIntoViewIfNeeded();
      await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
      await expectNoAxeViolations(page, 'axe violations');
    });
  }
});

test.describe('the title screen: the street leaves room for the words', () => {
  for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1366, 625], [1440, 700], [1440, 900], [2560, 1300]] as const) {
    test.describe(`${width}×${height}`, () => {
      test.use(device(width, height));
      for (const lang of LANGS) {
        const route = gamePath('/', lang);
        test(`${route}: no word is cut, and the whole menu is on the first screen, each caption on its name's line`, async ({ page }) => {
          await openAt(page, route, width, height);
          // a word whose letters stand on two lines
          const cut = await page.locator('.title__in').evaluate((column) => {
            const [walker, range] = [document.createTreeWalker(column, NodeFilter.SHOW_TEXT), document.createRange()];
            const found: string[] = [];
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              for (const word of node.nodeValue!.matchAll(/\S+/g)) {
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);
                if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(word[0]);
              }
            }
            return found;
          });
          expect(cut, 'cut words').toEqual([]);
          expect((await box(page.locator('.title__pic img'))).height, 'the street is in view').toBeGreaterThan(250);
          const rows = await page.locator('#main-menu a').all();
          expect(rows.length, 'rows of the menu').toBe(4);
          for (const row of rows) {
            const [line, name, caption] = [await box(row), await box(row.locator('.menu__name')), await box(row.locator('.menu__cap'))];
            const what = await row.innerText();
            expect(caption.x, `${what}: beside the name`).toBeGreaterThanOrEqual(name.x + name.width);
            expect(Math.abs(caption.y + caption.height / 2 - (name.y + name.height / 2)), `${what}: on its line`).toBeLessThanOrEqual(2);
            expect(line.x + line.width - (caption.x + caption.width), `${what}: up to the end of the row`).toBeLessThan(24);
            expect(line.y + line.height, `${what}: on the first screen`).toBeLessThanOrEqual(height);
          }
        });
      }
    });
  }
});

test.describe('the AUC chart of the research page', () => {
  for (const width of [375, 390]) {
    test.describe(`${width}px`, () => {
      test.use(device(width, 800));
      for (const lang of LANGS) {
        const route = gamePath('/research/', lang);
        test(`${route}: every model has its name, its bar and its value inside the chart`, async ({ page }) => {
          await openAt(page, route, width, 800);
          const chart = page.locator('#interests-auc .auc');
          const frame = await box(chart);
          expect(frame.x, 'the chart starts inside the screen').toBeGreaterThanOrEqual(0);
          expect(frame.x + frame.width, 'the chart ends inside the screen').toBeLessThanOrEqual(width);
          const rows = await chart.locator('li').all();
          expect(rows.length).toBe(overallAuc.length);
          const bars: number[] = [];
          for (const [i, model] of overallAuc.entries()) {
            const [name, bar, value] = [rows[i]!.locator('span'), rows[i]!.locator('i > i'), rows[i]!.locator('b')];
            await expect(name).toHaveText(model.model);
            await expect(value, model.model).toHaveText(model.auc.toFixed(3));
            for (const [what, part] of [['name', name], ['bar', bar], ['value', value]] as const) {
              const b = await box(part);
              expect(b.width, `${model.model}: ${what}`).toBeGreaterThan(0);
              expect(b.x, `${model.model}: ${what} from the chart's left edge`).toBeGreaterThanOrEqual(frame.x - 1);
              expect(b.x + b.width, `${model.model}: ${what} to the chart's right edge`).toBeLessThanOrEqual(frame.x + frame.width + 1);
            }
            bars.push((await box(bar)).width);
          }
          // a bar's length is what the model adds to guessing
          const most = Math.max(...overallAuc.map((model) => model.auc)) - CHANCE_AUC;
          for (const [i, model] of overallAuc.entries()) {
            expect(bars[i]! / Math.max(...bars), `${model.model}: its bar against the longest`).toBeCloseTo((model.auc - CHANCE_AUC) / most, 1);
          }
        });
      }
    });
  }
});
