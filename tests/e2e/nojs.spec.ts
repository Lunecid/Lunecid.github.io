import { test, expect, builtRoutes } from './helpers';

test.use({ javaScriptEnabled: false });

const SECTION_LINKS = {
  game: ['/game/research/', '/game/projects/', '/game/records/', '/game/player-log/'],
  data: ['/data/research/', '/data/projects/', '/data/records/'],
};
const MENU = { game: '#hud-menu', data: '#data-menu' };

for (const version of ['game', 'data'] as const) {
  test(`${version}: the home reads without JavaScript, and its menu lies open in the page`, async ({ page, request }) => {
    expect((await page.goto(`/${version}/`))?.status()).toBe(200);
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)js(\s|$)/);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible();
    for (const href of SECTION_LINKS[version]) {
      await expect(page.locator(`${MENU[version]} a[href="${href}"]`), `menu link ${href}`).toBeVisible();
      expect((await request.get(href)).status(), href).toBe(200);
    }
  });

  // A button does nothing without a script, so none is shown that looks as if it did. A disabled one is no more than its
  // words and picture: a work without a page on the shelf, a favourite character.
  test(`${version}: no page shows a button that could be pressed in vain`, async ({ page }) => {
    let buttons = 0;
    for (const route of builtRoutes({ variant: version, lang: 'ko' })) {
      await page.goto(route);
      buttons += await page.locator('button').count();
      await expect(page.locator('button:enabled').filter({ visible: true }), route).toHaveCount(0);
    }
    expect(buttons, 'buttons in the markup').toBeGreaterThan(30);
  });
}

test('the inner pages are usable without JavaScript at 375px', async ({ page, request }) => {
  await test.step('every work is shown and the filter hidden: ten in the library, six in the exhibition room', async () => {
    for (const [route, count] of [['/game/projects/', 10], ['/data/projects/', 6]] as const) {
      await page.goto(route);
      const works = page.locator('#project-grid [data-tags]');
      await expect(works, route).toHaveCount(count);
      for (let i = 0; i < count; i += 1) await expect(works.nth(i), `${route} ${i + 1}`).toBeVisible();
      await expect(page.locator('.tag-filter').filter({ visible: false }), route).toHaveCount(1);
    }
  });

  await test.step('/game/records/: a certificate link opens the WebP', async () => {
    await page.goto('/game/records/');
    const certificate = page.locator('#awards a[data-cert-id]').first();
    const href = await certificate.getAttribute('href');
    expect(href, 'certificate link href').toMatch(/\.webp$/);
    const image = await request.get(href!);
    expect(image.status(), href!).toBe(200);
    expect(image.headers()['content-type'], href!).toContain('image/webp');
    await certificate.click();
    await expect(page).toHaveURL(/\.webp$/);
  });

  await test.step('a work\'s page: a figure\'s 크게 보기 link opens the WebP', async () => {
    await page.goto('/data/projects/school-zone-blindspots/');
    const figure = page.locator('main a[data-viewer="figures"]').first();
    const href = await figure.getAttribute('href');
    expect(href, 'figure link href').toMatch(/\.webp$/);
    const image = await request.get(href!);
    expect(image.status(), href!).toBe(200);
    expect(image.headers()['content-type'], href!).toContain('image/webp');
    await figure.click();
    await expect(page).toHaveURL(/\.webp$/);
  });

  await test.step('/game/research/: the abstract and BibTeX read inline, visible; the toggle buttons, dead without it, are not exposed', async () => {
    await page.goto('/game/research/');
    const abstract = page.locator('#cog-2026-engagement-abstract .pub__abstract').first();
    const bib = page.locator('#cog-2026-engagement-bibtex .bib__code').first();
    await expect(abstract).toBeVisible();
    await expect(bib).toBeVisible();
    // The buttons that fold the two parts are gone from the accessibility tree too; a line above each part, shown only
    // without a script, names it in their place.
    await expect(page.getByRole('button', { name: '초록' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'BibTeX' })).toHaveCount(0);
    await expect(page.locator('#cog-2026-engagement-abstract .pub__panel-label').first()).toBeVisible();
    await expect(page.locator('#cog-2026-engagement-bibtex .pub__panel-label').first()).toBeVisible();
  });
});

test('the player log is readable without JavaScript', async ({ page }) => {
  await page.goto('/game/player-log/');

  await test.step('every favourite game is written out, one after the other, in place of the list that needs a script', async () => {
    const games = page.locator('#favorite-games .fg__game');
    await expect(games).toHaveCount(9);
    for (const game of await games.all()) await expect(game).toBeVisible();
    await expect(games.nth(0)).toContainText('젠레스 존 제로', { useInnerText: true });
    await expect(games.nth(1)).toContainText('원신', { useInnerText: true });
    // with a script the nine share one place: here none may lie on another
    const boxes = await games.evaluateAll((els) => els.map((el) => { const { top, bottom } = el.getBoundingClientRect(); return { top, bottom }; }));
    for (let i = 1; i < boxes.length; i += 1) expect(boxes[i]!.top, `game ${i + 1} below game ${i}`).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom);
    // plain text: no tab, and no panel, tab stop or name that a hidden tab would give it
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.locator('#favorite-games .fg__game:is([role], [tabindex], [aria-labelledby])')).toHaveCount(0);
  });

  await test.step('the site achievements show no hint, count or storage note, only the line that says what they need; the secret one is not called ???', async () => {
    const list = page.locator('#site-achievements');
    for (const sel of ['.site-ach__hint', '.site-ach__desc--hint', '.site-ach__progress', '.site-ach__bar', '.site-ach__note']) {
      const parts = await list.locator(sel).all();
      expect(parts.length, sel).toBeGreaterThan(0);
      for (const part of parts) await expect(part, sel).toBeHidden();
    }
    await expect(list.locator('.site-ach__nojs')).toBeVisible();
    await expect(list.locator('.site-ach__nojs')).toHaveText('JavaScript를 켜면 업적이 기록됩니다.');
    await expect(page.getByRole('heading', { name: '???', exact: true })).toHaveCount(0);
    await expect(list.getByRole('heading', { name: '숨은 업적, 달성하면 제목이 공개됩니다', exact: true })).toHaveCount(1);
  });
});

test('the case-study triggers are plain links to the paper page without JavaScript; the paper page hides its button', async ({ page, request }) => {
  for (const route of ['/game/research/', '/en/data/research/', '/game/records/', '/en/data/records/']) {
    await page.goto(route);
    const triggers = page.locator('a[data-case]');
    expect(await triggers.count(), route).toBeGreaterThan(0);
    for (const href of await triggers.evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
      expect(href, route).toMatch(/\/research\/cog-2026-engagement\/$/);
      expect((await request.get(href)).status(), href).toBe(200);
    }
  }
  await page.goto('/game/research/');
  await page.locator('a[data-case]').first().click();
  await expect(page).toHaveURL(/\/game\/research\/cog-2026-engagement\/$/);
  await expect(page.locator('button[data-case]')).toBeHidden();
  await page.goto('/en/data/research/cog-2026-engagement/#case');
  await expect(page.locator('button[data-case]')).toBeHidden();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});
