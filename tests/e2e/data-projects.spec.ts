import { test, expect, builtRoutes, dataPath, horizontalOverflow, openAt } from './helpers';
import { dataVariant } from '../../src/variants/data';

const ITEMS = dataVariant.orders.projectsOrder.length;
// The museum's colours (src/styles/tokens.css): the wall, the ink of its text and the yellow line under what is chosen.
const WALL = 'rgb(244, 243, 240)';
const INK = 'rgb(26, 31, 60)';
const YELLOW = 'rgb(245, 196, 0)';

test.describe('the projects’ room', () => {
  test('the works hang in the version’s order; a tag leaves its works only, the button says so and the count is told', async ({ page }) => {
    await page.goto(dataPath('/projects/'), { waitUntil: 'networkidle' });
    const items = page.locator('#project-grid > li[data-tags]');
    await expect(items).toHaveCount(ITEMS);
    await expect(items.first().locator('h3')).toHaveText('사각지대를 예측하다');
    // a work without a page of its own is its label alone, without a link
    const built = builtRoutes({ variant: 'data' });
    const pages = dataVariant.orders.projectsOrder.map((id) => dataPath(`/projects/${id.replace('project:', '')}/`));
    expect(await items.evaluateAll((els) => els.map((el) => el.querySelector('h3 a')?.getAttribute('href') ?? null))).toEqual(pages.map((route) => (built.includes(route) ? route : null)));

    const ml = page.locator('[data-tag-filter] [data-tag="ml"]');
    const count = await page.locator('#project-grid > li[data-tags~="ml"]').count();
    expect(count).toBeGreaterThan(1);
    expect(count).toBeLessThan(ITEMS);
    await expect(ml).toHaveText(`머신러닝 ${count}`);
    await ml.click();
    // what a visitor sees: a work that is filtered out is not drawn (the hidden attribute alone proves nothing)
    await expect(items.filter({ visible: true })).toHaveCount(count);
    expect(await items.filter({ visible: true }).evaluateAll((els) => els.every((el) => (el as HTMLElement).dataset.tags!.split(' ').includes('ml')))).toBe(true);
    await expect(items.filter({ visible: true }).first()).toHaveClass(/hang__main/); // the first work carries ml: it keeps the large place
    await expect(ml).toHaveAttribute('aria-pressed', 'true');
    await expect(ml).toHaveCSS('color', INK);
    expect(await ml.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(YELLOW);
    expect(await page.locator('[data-tag-all]').evaluate((el) => getComputedStyle(el).backgroundImage)).toBe('none');
    await expect(page.locator('[data-tag-filter-status]')).toContainText(String(count));
  });

  test('the first work spans the wall, the others hang two a row from 768px and one on a phone, their frames on one line', async ({ page }) => {
    for (const [width, columns] of [[1280, 2], [768, 2], [375, 1]] as const) {
      await openAt(page, dataPath('/projects/'), width);
      const grid = await page.locator('#project-grid').evaluate((el) => el.getBoundingClientRect().width);
      const works = await page.locator('#project-grid > li').evaluateAll((els) => els.map((el) => {
        const [li, frame, title] = [el, el.querySelector('.frame'), el.querySelector('h3')!].map((part) => part?.getBoundingClientRect());
        return {
          main: el.classList.contains('hang__main'), framed: !!frame, x: Math.round(li!.x), width: li!.width, top: Math.round(li!.top), frameTop: frame && Math.round(frame.top),
          // the label starts at its frame's left edge, or stands beside the frame
          aligned: !frame || Math.abs(title!.left - frame.left) <= 1 || title!.left > frame.right,
        };
      }));
      expect(works.map((work) => work.main), `${width}: only the first work is the main one`).toEqual(works.map((_, i) => i === 0));
      expect(Math.abs(works[0]!.width - grid), `${width}: it spans the wall`).toBeLessThanOrEqual(1);
      const rest = works.slice(1).filter((work) => work.framed);
      expect(rest.length).toBe(ITEMS - 2); // the main work and the one without a picture aside
      expect(new Set(rest.map((work) => work.x)).size, `${width}: ${columns} column(s) below it`).toBe(columns);
      for (const work of rest) expect(work.frameTop, `${width}: the frames of a row hang on one line`).toBe(rest.find((other) => other.top === work.top)!.frameTop);
      expect(works.filter((work) => !work.aligned), `${width}: a label off its frame`).toEqual([]);
      // the main work's picture is the largest thing on the first screen
      await expect(page.locator('#project-grid > li').first().locator('img')).toHaveAttribute('fetchpriority', 'high');
    }
  });

  // One link covers a work, so the ring goes round the whole work: clear of the next one and of the page's edge, on phones
  // and between two narrow columns too.
  test('the focus ring goes round the whole work or room, clear of the next one and of the page edge', async ({ page }) => {
    for (const [route, width, count] of [[dataPath('/projects/'), 1280, ITEMS - 1], [dataPath('/projects/'), 768, ITEMS - 1], [dataPath('/projects/'), 390, ITEMS - 1], [dataPath('/projects/'), 320, ITEMS - 1], [dataPath('/'), 620, 6]] as const) {
      await openAt(page, route, width);
      await page.keyboard.press('Tab'); // the keyboard is in use, so a focus shows its ring
      const links = page.locator('main :is(.mainwork, .work, .door) h3 a');
      await expect(links, `${route} @${width}`).toHaveCount(count);
      for (const link of await links.all()) {
        await link.focus();
        const ring = await link.evaluate((a) => {
          const whole = '.mainwork, .work, .door';
          const card = a.closest(whole)!;
          const s = getComputedStyle(card);
          const reach = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
          const b = card.getBoundingClientRect();
          const gaps = Array.from(document.querySelectorAll(whole)).filter((other) => other !== card).map((other) => {
            const o = other.getBoundingClientRect();
            return Math.max(o.left - b.right, b.left - o.right, o.top - b.bottom, b.top - o.bottom);
          });
          return { outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`, second: getComputedStyle(a).outlineStyle, clear: Math.min(...gaps, b.left, document.body.clientWidth - b.right) - reach };
        });
        const name = `${route} @${width}: ${await link.textContent()}`;
        expect(ring.outline, name).toBe('solid 3px 8px');
        expect(ring.second, `${name}: one ring, not two`).toBe('none');
        expect(ring.clear, name).toBeGreaterThanOrEqual(4);
      }
    }
  });

  test('without JavaScript every work is shown and the filter is hidden', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(dataPath('/projects/', 'en'));
    await expect(page.locator('#project-grid > li[data-tags]').filter({ visible: true })).toHaveCount(ITEMS);
    await expect(page.locator('[data-tag-filter]')).toHaveCount(1);
    await expect(page.locator('[data-tag-filter]')).toBeHidden();
    await context.close();
  });
});

test.describe('a work’s page', () => {
  test('school-zone at 375 and 1280: the plate says who did what and what it won; the picture, the numbers and the text follow each other', async ({ page }) => {
    for (const width of [375, 1280]) {
      await openAt(page, dataPath('/projects/school-zone-blindspots/'), width);
      const plate = page.locator('.plate');
      await expect(plate.locator('h1')).toHaveText('사각지대를 예측하다');
      await expect(plate.locator('dt')).toHaveText(['기간', '재료', '만든 사람', '내 역할', '구분', '수상']);
      await expect(plate.locator('dd.ach')).toContainText('최우수상');
      await expect(page.locator('.keys__nums .keys__n')).toHaveText(['240,064', '16', '32', '10']);
      await expect(page.locator('.keys__nums .keys__bar')).toHaveCount(1);
      await expect(page.locator('.keys__scores[role="img"]')).toHaveAttribute('aria-label', /재현율은 0\.87, 정밀도는 0\.62, F1은 0\.72/);
      await expect(page.locator('.keys__scores li')).toHaveText([/^재현율\s*0\.87$/, /^정밀도\s*0\.62$/, /^F1\s*0\.72$/]);
      await expect(page.locator('.keys__scores li[data-top]')).toContainText('F1');
      const tops = await page.evaluate(() => ['.wall .frame', '.numbers', '.sects .sect'].map((selector) => document.querySelector(selector)!.getBoundingClientRect().top));
      expect(tops, `${width}: picture, numbers, text`).toEqual([...tops].sort((a, b) => a - b));
      await expect(page.locator('.sects h2')).toHaveCount(8); // seven parts of the text and what it adds to research
    }
  });

  test('the certificate opens on the wall’s own ground and closes back to the page, the focus on its link again', async ({ page }) => {
    await page.goto(dataPath('/projects/school-zone-blindspots/'), { waitUntil: 'networkidle' });
    const trigger = page.locator('.plate [data-viewer="certificates"]');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.locator('dialog.image-viewer[open]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('data-state', 'open');
    await expect(page).toHaveURL(/#view-/);
    await expect(dialog).toHaveCSS('background-color', WALL);
    await expect(dialog.locator('.image-viewer__close')).toHaveCSS('background-color', WALL);
    await expect(dialog.locator('.image-viewer__cap')).toHaveCSS('color', INK);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/#view-/);
    await expect(trigger).toBeFocused();
  });

  // Three shares of one whole are compared by eye, so their bars need some length and the same scale.
  for (const lang of ['ko', 'en'] as const) {
    test(`${lang}: the validation bars are long enough to compare, start together and share one scale at every width`, async ({ page }) => {
      await page.goto(dataPath('/projects/school-zone-blindspots/', lang), { waitUntil: 'networkidle' });
      for (const [width, least] of [[320, 100], [375, 150], [768, 250], [834, 250], [1068, 250], [1199, 250], [1200, 250], [1440, 250]] as const) {
        await page.setViewportSize({ width, height: 900 });
        const drawn = await page.locator('.keys__scores .keys__bar').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map(({ x, width }) => ({ x: Math.round(x), width: Math.round(width) })));
        const bars = drawn.map((bar) => bar.width);
        expect(bars).toHaveLength(3);
        expect.soft(new Set(drawn.map((bar) => bar.x)).size, `${width}px: the bars start at ${drawn.map((bar) => bar.x)}`).toBe(1);
        expect.soft(Math.min(...bars), `${width}px: ${bars}`).toBeGreaterThanOrEqual(least);
        expect.soft(Math.max(...bars) - Math.min(...bars), `${width}px: bars of ${bars}px for the same whole`).toBeLessThanOrEqual(2);
      }
    });
  }

  // On a phone the terms of the plate must leave their values most of the row, or the values fall into a column of syllables.
  for (const width of [320, 375, 733, 960]) {
    test(`${width}px: the plate’s values take most of each row`, async ({ page }) => {
      for (const lang of ['ko', 'en'] as const) {
        await openAt(page, dataPath('/projects/school-zone-blindspots/', lang), width);
        const plate = await page.locator('.plate').evaluate((el) => ({
          width: el.getBoundingClientRect().width,
          rows: Array.from(el.querySelectorAll('dl > div'), (row) => ({ width: row.getBoundingClientRect().width, value: row.querySelector('dd')!.getBoundingClientRect().width })),
        }));
        expect(plate.rows.length, lang).toBeGreaterThan(4);
        for (const row of plate.rows) {
          expect(row.width, `${lang}: a row spans the plate`).toBeGreaterThan(plate.width - 40);
          expect(row.value, `${lang}: the value takes most of the row`).toBeGreaterThan(row.width * 0.5);
        }
      }
    });
  }

  // The framed picture (youth-startup) and a figure of the text (kickick-park) carry their data as a table.
  test('375px: an opened data table keeps each value on one line and scrolls in its own box, never the page', async ({ page }) => {
    for (const [slug, selector] of [['youth-startup-location', '.wall details.chart__table'], ['kickick-park', '.sects details.chart__table']] as const) {
      await openAt(page, dataPath(`/projects/${slug}/`), 375);
      const data = page.locator(selector).first();
      await data.locator('summary').click();
      await expect(data.locator('table')).toBeVisible();
      const cells = await data.locator('tbody td').evaluateAll((all) => all.map((td) => {
        const range = document.createRange();
        range.selectNodeContents(td);
        return { text: td.textContent!.trim(), lines: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size };
      }));
      expect(cells.length, slug).toBeGreaterThan(5);
      expect(cells.filter((cell) => cell.lines > 1 && !/\s/.test(cell.text)), slug).toEqual([]);
      expect(await data.locator('[data-table-scroll]').evaluate((el) => getComputedStyle(el).overflowX), slug).toBe('auto');
      const overflow = await horizontalOverflow(page);
      expect.soft(overflow.scrollWidth, `${slug}: the page scrolls sideways (${overflow.offenders.join(', ')})`).toBeLessThanOrEqual(overflow.width);
    }
  });
});
