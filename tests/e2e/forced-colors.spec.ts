import { test, expect, settle } from './helpers';

// Windows High Contrast (forced-colors): the system repaints text, grounds and borders and takes shadows and glows away.
// What was told by a ground or a light then needs an edge or the system's own highlight, and nothing may stay unreadable.

const ROUTES = [
  '/', '/game/', '/game/projects/', '/game/projects/school-zone-blindspots/', '/game/research/', '/game/research/cog-2026-engagement/', '/game/records/', '/game/player-log/',
  '/data/', '/data/projects/', '/data/projects/school-zone-blindspots/', '/data/research/', '/data/research/cog-2026-engagement/', '/data/records/', '/stats/', '/credits/',
] as const;
/** The kinds of button that were told by their ground, each on a page that has one. */
const BUTTONS: Record<string, string> = { '/': '.road__btn', '/game/': '.btn', '/data/': '.btn', '/game/projects/': '.tag-filter button', '/data/projects/': '.tag-filter button' };

test.describe('forced colours', () => {
  for (const route of ROUTES) {
    test(`${route}: every text is readable on its ground and every button keeps an edge, on a dark and a light system`, async ({ page }) => {
      for (const colorScheme of ['dark', 'light'] as const) {
        await page.emulateMedia({ forcedColors: 'active', colorScheme, reducedMotion: 'reduce' });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        if (BUTTONS[route]) await expect(page.locator(BUTTONS[route]!).first()).toBeVisible();
        const { texts, ...found } = await page.evaluate((buttons) => {
          const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
          const light = ([r, g, b]: number[]) => {
            const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
          };
          const ground = (el: Element | null): number[] => {
            for (let at = el; at; at = at.parentElement) {
              const c = rgb(getComputedStyle(at).backgroundColor);
              if ((c[3] ?? 1) > 0.5) return c;
            }
            return rgb(getComputedStyle(document.documentElement).backgroundColor);
          };
          const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.sr-only, .skip-link, script, style, svg');
          const faint: string[] = [];
          let texts = 0;
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const el = node.parentElement!;
            if (!node.textContent!.trim() || !seen(el)) continue;
            texts++;
            const [a, b] = [light(rgb(getComputedStyle(el).color)), light(ground(el))];
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < 4.5) faint.push(`${el.className || el.tagName} "${node.textContent!.trim().slice(0, 24)}" ${ratio.toFixed(2)}`);
          }
          const bare = Array.from(document.querySelectorAll(buttons)).filter(seen).filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) < 1).map((el) => el.className || el.tagName);
          return { texts, faint: faint.slice(0, 8), bare: [...new Set(bare)] };
        }, [...new Set(Object.values(BUTTONS))].join(', '));
        expect(texts).toBeGreaterThan(10);
        expect(found, `${route} ${colorScheme}`).toEqual({ faint: [], bare: [] });
      }
    });
  }

  test('the picked one of several looks different from the others: filter, library, title menu, jump links', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    const look = (selector: string) => page.locator(selector).first().evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.color, s.textDecorationLine, s.outlineColor].join(' | ');
    });
    for (const [route, picked, other] of [
      ['/game/projects/', '[data-tag-filter] [aria-pressed="true"]', '[data-tag-filter] [aria-pressed="false"]'],
      ['/data/projects/', '[data-tag-filter] [aria-pressed="true"]', '[data-tag-filter] [aria-pressed="false"]'],
      ['/game/projects/school-zone-blindspots/', '.lib__work[aria-current]', 'a.lib__work:not([aria-current])'],
      ['/game/', '#main-menu [data-selected] a', '#main-menu li:not([data-selected]) a'],
      ['/game/records/', '[data-section-jump] [aria-current]', '[data-section-jump] a:not([aria-current])'],
      ['/data/records/', '[data-section-jump] [aria-current]', '[data-section-jump] a:not([aria-current])'],
      ['/game/research/', '.hud-nav [aria-current]', '.hud-nav a:not([aria-current])'],
      ['/data/research/', '.data-nav [aria-current]', '.data-nav a:not([aria-current])'],
    ] as const) {
      await page.goto(route, { waitUntil: 'networkidle' });
      if (route.endsWith('/records/')) await page.locator('#awards').scrollIntoViewIfNeeded();
      await expect(page.locator(picked).first(), `${route} ${picked}`).toBeAttached();
      expect(await look(picked), `${route} ${picked}`).not.toBe(await look(other));
    }
  });

  test('what was drawn by light alone keeps a line: the levels of the growth tube, the bars of the results, the paper sheet', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/', { waitUntil: 'networkidle' });
    const lines = await page.locator('#growth .grow-tube__levels li').evaluateAll((rows) => rows.map((row) => {
      const s = getComputedStyle(row, '::after');
      return { line: `${s.borderTopWidth} ${s.borderTopStyle}`, wide: parseFloat(s.width) > 700 };
    }));
    expect(lines).toEqual(Array.from({ length: 4 }, () => ({ line: '1px solid', wide: true })));
    await page.goto('/game/research/cog-2026-engagement/', { waitUntil: 'networkidle' });
    expect(await page.locator('.auc i').first().evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid');
    await page.goto('/data/research/cog-2026-engagement/', { waitUntil: 'networkidle' });
    expect(await page.locator('.cells__bar rect').first().evaluate((el) => getComputedStyle(el).stroke)).not.toBe('none');
    expect(await page.locator('article.paper .paper__sheet').first().evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid');
  });

  test('what was told by a colour alone is still told: the marks and the pause sign of the turning picture, the step of a case, the white drawings of the games', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ forcedColors: 'active', colorScheme, reducedMotion: 'no-preference' });
      await page.goto('/data/', { waitUntil: 'networkidle' });
      const turns = await page.locator('.turn').evaluateAll((all) => all.map((el) => {
        const [own, sign] = [getComputedStyle(el), getComputedStyle(el, '::before')];
        return { on: el.hasAttribute('aria-current'), stop: el.classList.contains('turn--stop'), ground: own.backgroundColor, sign: sign.backgroundImage === 'none' ? sign.backgroundColor : 'bars' };
      }));
      expect(turns.filter((turn) => turn.stop).map((turn) => turn.sign), colorScheme).toEqual(['bars']);
      const marks = turns.filter((turn) => !turn.stop);
      expect(marks.filter((turn) => turn.on), `${colorScheme}: one picture hangs`).toHaveLength(1);
      expect(new Set(marks.map((turn) => turn.sign)).size, `${colorScheme}: its mark looks different`).toBe(2);
      for (const turn of marks) expect(turn.sign, colorScheme).not.toBe(turn.ground);

      // a white drawing on the system's white would be gone
      const dark = (selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => Math.max(...getComputedStyle(el).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number)) < 90));
      await page.goto('/game/', { waitUntil: 'networkidle' });
      expect(await dark('.favs__tile'), colorScheme).toEqual(Array.from({ length: 9 }, () => true));
      await page.goto('/game/player-log/', { waitUntil: 'networkidle' });
      expect(await dark('.fg__icon'), colorScheme).toEqual(Array.from({ length: 9 }, () => true));

      await page.goto('/game/research/cog-2026-engagement/', { waitUntil: 'networkidle' });
      await page.locator('button[data-case]').click();
      await expect(page.locator('dialog.cs.is-open')).toBeVisible();
      const lines = await page.locator('.cs-steps button').evaluateAll((all) => {
        const sheet = getComputedStyle(document.querySelector('.cs__sheet')!).backgroundColor;
        return all.map((el) => ({ on: el.getAttribute('aria-current') === 'step', line: getComputedStyle(el).borderBottomColor !== sheet }));
      });
      expect(lines.filter((step) => step.on), colorScheme).toHaveLength(1);
      expect(lines.filter((step) => step.line !== step.on), `${colorScheme}: only the step that is read keeps its line`).toEqual([]);
    }
  });

  test('a followed figure link still marks the figure it leads to', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light', reducedMotion: 'reduce' });
    for (const path of ['/game/projects/school-zone-blindspots/', '/data/projects/school-zone-blindspots/']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      await page.locator('main a[href="#figure-2"]').first().click();
      await expect(page).toHaveURL(/#figure-2$/);
      const mark = (id: string) => page.locator(`#${id} figcaption b`).first().evaluate((el) => { const s = getComputedStyle(el); return [s.boxShadow, s.textDecorationLine, s.outlineStyle, s.backgroundColor].join(' | '); });
      expect(await mark('figure-2'), path).not.toBe(await mark('figure-3'));
    }
  });
});
