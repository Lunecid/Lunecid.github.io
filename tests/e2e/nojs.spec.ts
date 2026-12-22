import { test, expect } from './helpers';

test.use({ javaScriptEnabled: false });

const SECTION_LINKS = {
  game: ['/game/research/', '/game/projects/', '/game/records/', '/game/player-log/'],
  data: ['/data/research/', '/data/projects/', '/data/records/'],
};
const MENU = { game: '#hud-menu', data: '#data-menu' };

for (const version of ['game', 'data'] as const) {
  test(`${version}: the home reads without JavaScript, its menu lies open in the page, and no control that needs a script is shown`, async ({ page, request }) => {
    expect((await page.goto(`/${version}/`))?.status()).toBe(200);
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)js(\s|$)/);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible();
    for (const href of SECTION_LINKS[version]) {
      await expect(page.locator(`${MENU[version]} a[href="${href}"]`), `menu link ${href}`).toBeVisible();
      expect((await request.get(href)).status(), href).toBe(200);
    }
    await expect(page.locator('[data-nav-toggle], [data-motion-toggle], [data-bgm-toggle]').filter({ visible: true })).toHaveCount(0);
  });
}

test('the inner pages are usable without JavaScript at 375px', async ({ page, request }) => {
  await test.step('every work is shown and the filter hidden: ten in the library, six in the exhibition room', async () => {
    for (const [route, count] of [['/game/projects/', 10], ['/data/projects/', 6]] as const) {
      await page.goto(route);
      const works = page.locator('#project-grid [data-tags]');
      await expect(works, route).toHaveCount(count);
      for (let i = 0; i < count; i += 1) await expect(works.nth(i), `${route} ${i + 1}`).toBeVisible();
      await expect(page.locator('.tag-filter'), route).toBeHidden();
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
    // Without JS, disclosure-trigger.ts never attaches a click handler, so these buttons
    // would otherwise sit there doing nothing next to content that is already fully visible. They are hidden
    // entirely (display: none) instead of exposed-but-dead — display:none removes them from the accessibility
    // tree, so getByRole('button', ...) finds none of them anywhere on the page. A no-JS-only caption above each
    // panel (.pub__panel-label) replaces the label the (now hidden) toggle button would otherwise have given it.
    await expect(page.getByRole('button', { name: '초록' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'BibTeX' })).toHaveCount(0);
    await expect(page.locator('#cog-2026-engagement-abstract .pub__panel-label').first()).toBeVisible();
    await expect(page.locator('#cog-2026-engagement-bibtex .pub__panel-label').first()).toBeVisible();
  });

});

test('the player log is readable without JavaScript', async ({ page }) => {
  await test.step('/game/player-log/: the showcase <noscript> copy is visible', async () => {
    await page.goto('/game/player-log/');
    await expect(page.locator('#favorite-games noscript > *').first()).toBeVisible();
    // innerText counts only rendered text: with JS on, the <noscript> body is not rendered.
    // .fg__title (FavoriteGames.css) is text-transform: uppercase, so the rendered case differs from
    // the raw "Zenless Zone Zero" in src/data/favorites.yaml — innerText reflects the CSS-applied case.
    await expect(page.locator('#favorite-games')).toContainText('ZENLESS ZONE ZERO', { useInnerText: true });
    // Final fix 2 item 17: no dead tabs, and every favourite's text is readable (the Genshin text was behind a tab)
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.locator('#favorite-games')).toContainText('GENSHIN IMPACT', { useInnerText: true });
    const copies = page.locator('#favorite-games .fg__copy--static');
    await expect(copies).toHaveCount(9); // every unlocked favourite (D-13)
    for (const copy of await copies.all()) await expect(copy).toBeVisible();
    // round 2 item 5: without the tabs the stage is a plain region (no tab panel, tab stop or name from a hidden tab)
    const stage = page.locator('#favorite-games .fg__stage');
    await expect(stage).not.toHaveAttribute('role', /.+/);
    await expect(stage).not.toHaveAttribute('tabindex', /.+/);
    await expect(stage).not.toHaveAttribute('aria-labelledby', /.+/);
    await expect(page.getByRole('tabpanel')).toHaveCount(0);
  });

  await test.step('/game/player-log/: site achievements show no hints, progress or storage note, only the no-JS line; no heading named ??? (P-02)', async () => {
    await page.goto('/game/player-log/');
    const list = page.locator('#site-achievements');
    for (const sel of ['.site-ach__hint', '.site-ach__desc--hint', '.site-ach__progress', '.site-ach__note']) {
      for (const el of await list.locator(sel).all()) await expect(el, sel).toBeHidden();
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
