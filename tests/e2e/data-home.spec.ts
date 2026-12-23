import type { Page } from '@playwright/test';
import { test, expect, dataPath, openAt } from './helpers';
import { dataHomeCopy } from '../../src/data/copy/data/home';

const HOMES = [
  {
    route: dataPath('/'), name: '백성은', headline: '데이터 사이언티스트 & 분석가', tagline: '질문을 데이터로 바꾸고, 결과를 결정으로 잇습니다.',
    parts: ['대표 프로젝트', '연구', '전시실', '소식', '학력'],
  },
  {
    route: dataPath('/', 'en'), name: 'Seongeun Baek', headline: 'Data Scientist & Analyst', tagline: 'I turn questions into data, and results into decisions.',
    parts: ['Selected projects', 'Research', 'Rooms', 'News', 'Education'],
  },
];

for (const home of HOMES) {
  // One order from top to bottom and one filled button, the way on: nothing else may look like it.
  test(`${home.route}: who this is, then the works, the paper, the rooms, the news and the schools; one filled button; every part in view at 375 and 1280`, async ({ page }) => {
    for (const width of [375, 1280]) {
      await openAt(page, home.route, width);
      await expect(page.locator('main h1')).toHaveText(home.name);
      await expect(page.locator('.room__role')).toHaveText(home.headline);
      await expect(page.locator('.room__line')).toHaveText(home.tagline);
      await expect(page.locator('main h2')).toHaveText(home.parts);
      const tops = await page.locator('main :is(h1, h2)').evaluateAll((heads) => heads.map((head) => Math.round(head.getBoundingClientRect().top)));
      expect(tops, `${width}: the headings stand in the order they are read`).toEqual([...tops].sort((a, b) => a - b));

      await expect(page.locator('main .btn--fill')).toHaveAttribute('href', `${home.route}projects/`); // fails when there are two
      await expect(page.locator('#featured-projects .work')).toHaveCount(3);
      await expect(page.locator('#research-highlight .cells__row')).toHaveCount(8); // the paper's eight models
      expect(await page.locator('.doors a').evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(['research', 'projects', 'records'].map((room) => `${home.route}${room}/`));

      const lost = await page.evaluate(() => [
        '.room__oil', '.opening', '.says', '.actions', '#featured-projects .frame img', '#featured-projects .label', '#featured-projects .ach',
        '.cells__bar', '.cells__auc', '.study__say', '.doors a', '.about__photo img', '#patch-notes .news', '#hello .rows > li',
      ].flatMap((selector) => {
        const parts = Array.from(document.querySelectorAll(selector));
        const bad = parts.filter((part) => {
          const r = part.getBoundingClientRect();
          return !part.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || r.width < 1 || r.height < 1 || r.left < -0.5 || r.right > document.body.clientWidth + 0.5;
        });
        return parts.length === 0 ? [`${selector}: none on the page`] : bad.map(() => `${selector}: not shown whole`);
      }));
      expect(lost, `${width}`).toEqual([]);
    }
  });

  // The picture, its label and its marks are placed in percent of one drawing of the wall, the menu lies over that wall, and
  // the drawing grows with the window: in a wide and low window (a laptop's) each has to stay clear of the others too.
  test(`${home.route}: in the first room the menu, the words, the picture, its label and its marks stay clear of each other in every window`, async ({ page }) => {
    for (const [width, height] of [[320, 640], [375, 812], [768, 1024], [960, 600], [1280, 720], [1366, 640], [1536, 730], [1920, 940], [2560, 1080]] as const) {
      await openAt(page, home.route, width, height); // a phone has another picture of the wall, so each window is a load
      const met = await page.evaluate(() => {
        const parts = Object.entries({ menu: '.data-nav__bar', words: '.room__words > *', picture: '.opening', label: '.says', marks: '.turns' }).map(([name, selector]) => {
          const rs = Array.from(document.querySelectorAll(selector), (el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
          return { name, there: rs.length > 0, left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)), top: Math.min(...rs.map((r) => r.top)), bottom: Math.max(...rs.map((r) => r.bottom)) };
        });
        return [...parts.filter((part) => !part.there).map((part) => `no ${part.name}`), ...parts.flatMap((a, i) => parts.slice(i + 1).flatMap((b) => {
          const [x, y] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
          return x > 1 && y > 1 ? [`${a.name} on ${b.name}: ${Math.round(x)} × ${Math.round(y)}px`] : [];
        }))];
      });
      expect.soft(met, `${width} × ${height}`).toEqual([]);
    }
  });
}

/** The work in the frame as a visitor meets it: the label and where it leads, the lit mark, and the pictures a screen reader names. */
const hanging = (page: Page) =>
  page.evaluate(() => {
    const label = Array.from(document.querySelectorAll('[data-hung-label] a')).filter((a) => a.checkVisibility({ visibilityProperty: true }));
    const pictures = Array.from(document.querySelectorAll('img[data-hung-room], [data-hung-work] img')).filter((img) => img.checkVisibility() && img.ariaHidden !== 'true');
    return {
      label: label.map((a) => a.querySelector('b')!.textContent),
      href: label.map((a) => a.getAttribute('href')),
      mark: Array.from(document.querySelectorAll('[data-hung-turn][aria-current="true"]'), (mark) => mark.getAttribute('aria-label')),
      picture: pictures.map((img) => img.getAttribute('alt')),
    };
  });

/** What `hanging` says while the work at `i` has its turn. */
async function workAt(page: Page, i: number): ReturnType<typeof hanging> {
  const { slug, alt } = dataHomeCopy.ko.hung.works[i]!;
  const name = (await page.locator('[data-hung-turn]').nth(i).getAttribute('aria-label'))!;
  return { label: [name], href: [dataPath(`/projects/${slug}/`)], mark: [name], picture: [alt] };
}

// The frame is the one part of the home that changes by itself. The page's clock is moved on by hand, so no test waits for it.
test.describe('the works take turns in the frame', () => {
  const { works, choose, stop, go } = dataHomeCopy.ko.hung;

  test('picture, label and mark change together; a picked work stays until the turns are started again, and none changes under the focus', async ({ page }) => {
    await page.clock.install();
    await openAt(page, dataPath('/'), 1280);
    const turnOf = async (i: number) => {
      const work = await workAt(page, i);
      await expect.poll(async () => { await page.clock.runFor(1000); return hanging(page); }, { intervals: [50] }).toEqual(work);
    };
    const nowhere = async () => {
      await page.mouse.move(5, 700);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    };
    const marks = page.getByRole('group', { name: choose }).locator('[data-hung-turn]');
    await expect(marks).toHaveCount(works.length);
    expect(await hanging(page)).toEqual(await workAt(page, 0));
    for (const i of [1, 2, 3, 4, 0]) await turnOf(i);

    await marks.nth(2).click();
    await turnOf(2);
    await nowhere();
    await page.clock.runFor(30_000);
    expect(await hanging(page), 'the picked work stays').toEqual(await workAt(page, 2));

    await page.getByRole('button', { name: go }).click();
    await expect(page.getByRole('button', { name: stop })).toBeFocused();
    await page.mouse.move(5, 700);
    await turnOf(3); // the button keeps the focus after its press and does not hold back what it has set going
    await marks.nth(3).focus();
    await page.clock.runFor(30_000);
    expect(await hanging(page), 'nothing changes while the focus is on a mark').toEqual(await workAt(page, 3));
    await nowhere();
    await turnOf(4);
  });

  test('a work whose picture is still on its way does not come any more after a press on stop', async ({ page }) => {
    await page.clock.install();
    let arrive = (): void => undefined;
    const late = new Promise<void>((done) => { arrive = done; });
    const asked: string[] = [];
    await openAt(page, dataPath('/'), 1280);
    // the first change has fetched nothing ahead: the work after it is held back
    await page.route((url) => /\.(webp|avif)$/.test(url.pathname), async (route) => { asked.push(route.request().url()); await late; await route.continue(); });
    await expect.poll(async () => { await page.clock.runFor(1000); return asked.length; }, { intervals: [50] }).toBeGreaterThan(0);
    await page.getByRole('button', { name: stop }).click();
    const arrived = page.waitForResponse(asked[0]!);
    arrive();
    await arrived;
    await page.clock.runFor(10_000);
    expect(await hanging(page)).toEqual(await workAt(page, 0));
  });

  for (const by of ['the system', 'the switch in the footer']) {
    test(`motion reduced by ${by}: the first work stays and there is nothing to stop; a mark still changes the work`, async ({ page }) => {
      if (by === 'the system') await page.emulateMedia({ reducedMotion: 'reduce' });
      else await page.addInitScript(() => localStorage.setItem('sb:motion', 'off'));
      await page.clock.install();
      await openAt(page, dataPath('/'), 1280);
      await page.clock.runFor(30_000);
      expect(await hanging(page)).toEqual(await workAt(page, 0));
      await expect(page.locator('[data-hung-stop]')).toBeHidden();
      await page.locator('[data-hung-turn]').nth(2).click();
      const picked = await workAt(page, 2);
      await expect.poll(() => hanging(page)).toEqual(picked);
    });
  }

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the first work hangs with its label, and no mark is shown that would do nothing', async ({ page }) => {
      await page.goto(dataPath('/'));
      expect(await hanging(page)).toEqual(await workAt(page, 0));
      await expect(page.locator('[data-hung-turns] button').filter({ visible: true })).toHaveCount(0);
    });
  });
});
