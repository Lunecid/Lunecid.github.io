import { test, expect, settle } from './helpers';

// N14 / G-012..G-014: Windows High Contrast (forced-colors) keeps cut edges and selected states.

test.describe('N14: forced colours', () => {
  // owner 2026-11-28 (named change): the job-fit table and its three status chips left the page, so four panels and
  // no status check
  test('GP-8: game panels and tilt frames stay framed in forced colours; decorative marks gone', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/records/', { waitUntil: 'networkidle' });
    await settle(page);
    const look = await page.evaluate(() => {
      const panels = Array.from(document.querySelectorAll('.rec__pubs, .psum, .creds__table, .skills__table')).map((el) => {
        const s = getComputedStyle(el);
        return `${s.borderLeftWidth} ${s.borderLeftStyle} ${s.borderRightWidth} ${s.borderBottomWidth}`;
      });
      const marks = [['.hud-nav', '::after'], ['.hud-label', '::after'], ['.read-section', '::before'], ['.page-head', '::before'], ['.page-head', '::after'], ['.page-head__title', '::before']]
        .map(([sel, pseudo]) => { const el = document.querySelector(sel!); return el ? getComputedStyle(el, pseudo!).display : 'none'; });
      return { panels, marks };
    });
    expect(look.panels.length).toBe(4);
    for (const p of look.panels) expect(p).toBe('1px solid 1px 1px');
    expect(look.marks).toEqual(['none', 'none', 'none', 'none', 'none', 'none']);
    await page.goto('/game/', { waitUntil: 'networkidle' });
    const frame = await page.locator('.cart:not(.cart--static) .cart__img').first().evaluate((el) => ({ o: getComputedStyle(el).outlineStyle, sh: getComputedStyle(el).boxShadow }));
    expect(frame).toEqual({ o: 'solid', sh: 'none' });
    // the hero lettering: the plate's light ground is gone, so its word is framed and takes the text colour of the rest
    const job = await page.locator('.hero__job').evaluate((el) => {
      const plate = getComputedStyle(el.querySelector('.hero__job-plate')!);
      return { framed: plate.outlineStyle, same: plate.color === getComputedStyle(el).color };
    });
    expect(job).toEqual({ framed: 'solid', same: true });
    expect(await page.locator('.edge').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });

  test('the story sheet of a case study keeps a frame on every side', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/projects/school-zone-blindspots/', { waitUntil: 'networkidle' });
    const sheet = await page.locator('article.prose.read').evaluate((el) => {
      const s = getComputedStyle(el);
      return { frame: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth], style: s.borderTopStyle, shadow: s.boxShadow };
    });
    expect(sheet).toEqual({ frame: ['1px', '1px', '1px', '1px'], style: 'solid', shadow: 'none' });
  });

  test('the growth constellation keeps its level lines', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/', { waitUntil: 'networkidle' });
    const lines = await page.locator('#growth .gq-lvl').evaluateAll((rows) => rows.map((row) => {
      const s = getComputedStyle(row, '::after');
      return { line: `${s.borderTopWidth} ${s.borderTopStyle}`, inText: s.borderTopColor === getComputedStyle(row).color, wide: parseFloat(s.width) > 900 };
    }));
    expect(lines).toEqual(Array.from({ length: 4 }, () => ({ line: '1px dotted', inText: true, wide: true })));
  });

  for (const colorScheme of ['dark', 'light'] as const) {
    test(`${colorScheme}: visible .cut controls keep a ≥1px border on /game/ and /game/records/`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active', colorScheme });
      await page.setViewportSize({ width: 1440, height: 900 });
      for (const route of ['/game/', '/game/records/'] as const) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const widths = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.cut'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
            })
            .map((el) => parseFloat(getComputedStyle(el).borderTopWidth)),
        );
        expect(widths.length, `${route}: at least one .cut`).toBeGreaterThan(0);
        for (const w of widths) expect(w, `${route} ${colorScheme}`).toBeGreaterThanOrEqual(1);
      }
    });
  }

  test('pressed tag / character / game-tab backgrounds differ from idle', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/projects/', { waitUntil: 'networkidle' });
    await settle(page);

    const tags = page.locator('.tag-filter__btn');
    await expect(tags.first()).toBeVisible();
    const idleBg = await tags.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    await tags.nth(1).click();
    await expect(tags.nth(1)).toHaveAttribute('aria-pressed', 'true');
    const pressedBg = await tags.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(pressedBg, 'pressed tag uses Highlight').not.toBe(idleBg);

    await page.goto('/game/', { waitUntil: 'networkidle' });
    await settle(page);
    const charBtns = page.locator('.char-stage__btn');
    if ((await charBtns.count()) >= 2) {
      const a = await charBtns.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor);
      const b = await charBtns.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
      const pressed0 = await charBtns.nth(0).getAttribute('aria-pressed');
      const pressed1 = await charBtns.nth(1).getAttribute('aria-pressed');
      if (pressed0 !== pressed1) expect(a).not.toBe(b);
    }
    // the chosen character's name in the colour that goes with the highlight, not in the game's yellow
    for (const text of await page.locator('.char-stage__btn[aria-pressed="true"]').evaluateAll((els) => els.map((el) => {
      const probe = document.createElement('i');
      probe.style.cssText = 'forced-color-adjust: none; color: HighlightText';
      el.append(probe);
      const pair = [getComputedStyle(el).color, getComputedStyle(probe).color];
      probe.remove();
      return pair;
    }))) expect(text[0], 'pressed character button').toBe(text[1]);

    await page.goto('/game/player-log/', { waitUntil: 'networkidle' });
    await settle(page);
    const tabs = page.locator('.fg__tab');
    if ((await tabs.count()) >= 2) {
      const selected = page.locator('.fg__tab[aria-selected="true"]').first();
      const idle = page.locator('.fg__tab:not([aria-selected="true"])').first();
      if ((await selected.count()) && (await idle.count())) {
        const sb = await selected.evaluate((el) => getComputedStyle(el).backgroundColor);
        const ib = await idle.evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(sb).not.toBe(ib);
      }
    }
  });

  test('.hud-label__sq background differs from the body', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/', { waitUntil: 'networkidle' });
    await settle(page);
    const sq = page.locator('.hud-label__sq').first();
    await expect(sq).toBeVisible();
    const pair = await sq.evaluate((el) => ({
      sq: getComputedStyle(el).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
    }));
    expect(pair.sq).not.toBe(pair.body);
  });

  // DS-9: Windows High Contrast keeps url() background images, so the brush tiles would stay under forced text
  // colours, and the frayed mask would eat any frame. Text on paint: no image, no mask, a 1 px system frame;
  // decorative paint: gone; folios, chips, buttons and the tag filter: framed; the pressed filter differs.
  test('DS-9: data pages — text on paint has a frame and system colours; decorative paint is gone; pressed filter differs', async ({ page }) => {
    test.setTimeout(120_000);
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ forcedColors: 'active', colorScheme });
      await page.setViewportSize({ width: 1280, height: 900 });
      for (const route of ['/data/', '/data/projects/', '/data/projects/school-zone-blindspots/', '/data/records/', '/data/research/', '/en/data/', '/en/data/projects/'] as const) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const found = await page.evaluate(() => {
          const visible = (el: Element): boolean => {
            const r = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
          };
          const painted: string[] = [];
          for (const el of document.querySelectorAll('body *')) {
            for (const pseudo of [null, '::before', '::after'] as const) {
              const s = getComputedStyle(el, pseudo);
              if (/paint-[rby][hv]/.test(s.backgroundImage) && s.display !== 'none' && visible(el)) painted.push(`${el.tagName.toLowerCase()}.${el.className}${pseudo ?? ''}`);
            }
          }
          const hosts = [...document.querySelectorAll('[data-paint-text]')].filter(visible).map((el) => {
            const s = getComputedStyle(el);
            return { el: el.className || el.tagName, border: Math.min(...['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)))), mask: s.getPropertyValue('-webkit-mask-box-image-source') || 'none' };
          });
          const decor = [...document.querySelectorAll('.ed-mc, .ed-spread__y, .ed-spread__sq')].filter(visible).map((el) => el.className);
          const frames = [...document.querySelectorAll('.ed-folio__n, .ed-chip, .ed-btn, .tag-filter__btn')].filter(visible).filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) < 1).map((el) => el.className);
          return { painted: painted.slice(0, 8), hosts, decor: decor.slice(0, 8), frames: frames.slice(0, 8) };
        });
        expect(found.painted, `${route} ${colorScheme}: brush paint still drawn`).toEqual([]);
        expect(found.decor, `${route} ${colorScheme}: decorative paint elements still shown`).toEqual([]);
        expect(found.frames, `${route} ${colorScheme}: unframed folios, chips or buttons`).toEqual([]);
        for (const h of found.hosts) {
          expect(h.border, `${route} ${colorScheme} ${h.el}: frame`).toBeGreaterThanOrEqual(1);
          expect(h.mask, `${route} ${colorScheme} ${h.el}: frayed mask`).toBe('none');
        }
      }
    }
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.goto('/data/projects/', { waitUntil: 'networkidle' });
    await settle(page);
    const tags = page.locator('.tag-filter__btn');
    const idleBg = await tags.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    await tags.nth(1).click();
    await expect(tags.nth(1)).toHaveAttribute('aria-pressed', 'true');
    // 2026-12-11 (named change): the button's colours ease over --dur-hover and the click starts a view transition
    // that holds the next frames, so a read right after the click still saw the idle colour (failed in that day's full
    // run; a standalone run read it 4 times in 4). The pressed colour is read once the button's transitions have ended.
    const pressedBg = await tags.nth(1).evaluate(async (el) => {
      const easing = () => el.getAnimations().filter((a) => a instanceof CSSTransition);
      for (let anims = easing(); anims.length > 0; anims = easing()) await Promise.allSettled(anims.map((a) => a.finished));
      return getComputedStyle(el).backgroundColor;
    });
    expect(pressedBg, 'pressed tag differs').not.toBe(idleBg);
    // the browser puts a plate in the page's colour behind forced text: HighlightText on it is the page's colour again
    expect(await tags.nth(1).evaluate((el) => [null, '::before'].map((part) => getComputedStyle(el, part).forcedColorAdjust)), 'pressed tag paints its own colours').toEqual(['none', 'none']);
  });

  test('T1: the general cue line is drawn in CanvasText under forced colors', async ({ page }) => {
    // The line is a border (not a background), so forced colours repaint it in CanvasText instead of erasing it.
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' });
    await page.goto('/data/projects/school-zone-blindspots/', { waitUntil: 'load' });
    await page.locator('main a[href="#figure-2"]').first().click();
    await expect(page).toHaveURL(/#figure-2$/);
    const line = await page.locator('#figure-2').evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'CanvasText';
      el.append(probe);
      const canvasText = getComputedStyle(probe).color;
      probe.remove();
      const cs = getComputedStyle(el, '::before');
      return { display: cs.display, width: cs.borderTopWidth, color: cs.borderTopColor, canvasText };
    });
    expect(line.display).not.toBe('none');
    expect(line.width).toBe('2px');
    expect(line.color).toBe(line.canvasText);
  });
  test('MO-21: the targeted figure marker is drawn in CanvasText', async ({ page }) => {
    // Reduced motion draws a square marker before the targeted figure number; forced colours would erase a plain
    // background, so the marker opts out and paints CanvasText.
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light', reducedMotion: 'reduce' });
    for (const [path, num] of [['/game/projects/school-zone-blindspots/', '.figure__num'], ['/data/projects/school-zone-blindspots/', '.ed-figcap__num']] as const) {
      await page.goto(path, { waitUntil: 'load' });
      await page.locator('main a[href="#figure-2"]').first().click();
      await expect(page).toHaveURL(/#figure-2$/);
      const marker = await page.locator(`#figure-2 ${num}`).evaluate((el) => {
        const probe = document.createElement('span');
        probe.style.color = 'CanvasText';
        el.append(probe);
        const canvasText = getComputedStyle(probe).color;
        probe.remove();
        const cs = getComputedStyle(el, '::before');
        return { content: cs.content, width: parseFloat(cs.width) || 0, bg: cs.backgroundColor, canvasText };
      });
      expect(marker.content, path).toBe('""');
      expect(marker.width, path).toBeGreaterThan(0);
      expect(marker.bg, path).toBe(marker.canvasText);
    }
  });
});

