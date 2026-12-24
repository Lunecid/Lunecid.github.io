// The colours of the neon street, measured on every page of the game version: the words read on their ground and over the
// street's pictures, yellow and cyan stay small and keep their meaning, and nothing runs off a wide window.
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { test, expect, box, builtRoutes, horizontalOverflow, openAt, settle, textOffScreen } from './helpers';
import { contrastAudit } from '../helpers/contrast-audit';
import { areaShare } from '../helpers/area-share';
import { ACCOUNTS_ORIGIN } from './ports';

const ROUTES = builtRoutes({ variant: 'game' });
const MAIN = ['/game/', '/game/records/', '/game/projects/', '/game/research/', '/game/player-log/', '/game/projects/school-zone-blindspots/'];
/** The street's own pictures: the scene behind the words, not content. */
const STREET = '[data-street], .phead__street, .screen__street, .screen__wet';
/** Where words stand on a picture of the street: the title screen and the bar over it, the neon signs, the heads of the
 *  pages, the stage of the favourite games. */
const OVER_STREET: readonly (readonly [string, readonly string[]])[] = [
  ['/game/', ['header.hud-nav', '.title', '.neon']],
  ['/game/projects/', ['.phead']],
  ['/game/research/', ['.phead']],
  ['/game/records/', ['.phead']],
  ['/game/player-log/', ['.phead', '#favorite-games']],
];

const luminance = (r: number, g: number, b: number): number => {
  const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
};
const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * Every line of words in `place` with the lowest contrast of its colour against the pixels up to 2px around its letters.
 * Two shots tell the letters from the picture: one as it is, one with every word of the page made transparent.
 */
async function linesOver(page: Page, place: Locator): Promise<{ text: string; lowest: number; needs: number }[]> {
  await place.scrollIntoViewIfNeeded();
  // the bar has no picture of its own: it lies over the first one of the page
  const own = place.locator('img').first();
  await ((await own.count()) ? own : page.locator('main img').first()).evaluate((img: HTMLImageElement) => img.decode());
  const lines = await place.evaluate((host) => {
    // the bar stays only when it is the place itself
    for (const bar of document.querySelectorAll<HTMLElement>('header.hud-nav')) bar.style.visibility = bar === host ? '' : 'hidden';
    const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const at = host.getBoundingClientRect();
    const found: { text: string; color: [number, number, number]; needs: number; box: [number, number, number, number] }[] = [];
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || el.closest('script, style, noscript, .sr-only') || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const s = getComputedStyle(el);
      context.fillStyle = s.color;
      context.fillRect(0, 0, 1, 1);
      const color = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) as [number, number, number];
      const size = parseFloat(s.fontSize);
      const needs = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        // a name scrolled out of the strip of games is not on the screen
        if (r.width > 1 && r.left >= at.left && r.right <= at.right) found.push({ text: text.slice(0, 40), color, needs, box: [r.left - at.left, r.top - at.top, r.right - at.left, r.bottom - at.top] });
      }
    }
    return found;
  });
  const shot = async () => sharp(await place.screenshot({ animations: 'disabled' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data: words, info } = await shot();
  await page.evaluate(() => { document.documentElement.dataset.bare = ''; });
  const { data: ground } = await shot();
  await page.evaluate(() => { delete document.documentElement.dataset.bare; });
  return lines.map(({ text, color, needs, box }) => {
    const [left, top, right, bottom] = [Math.max(2, Math.floor(box[0])), Math.max(2, Math.floor(box[1])), Math.min(info.width - 2, Math.ceil(box[2])), Math.min(info.height - 2, Math.ceil(box[3]))];
    const letter = (x: number, y: number): boolean => [0, 1, 2].some((c) => words[(y * info.width + x) * 3 + c] !== ground[(y * info.width + x) * 3 + c]);
    const own = luminance(...color);
    let lowest = Infinity;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const o = (y * info.width + x) * 3;
        const here = contrast(own, luminance(ground[o]!, ground[o + 1]!, ground[o + 2]!));
        if (here >= lowest) continue;
        const near = Array.from({ length: 25 }, (_, i) => [x - 2 + (i % 5), y - 2 + Math.floor(i / 5)] as const).some(([px, py]) => letter(px, py));
        if (near) lowest = here;
      }
    }
    return { text, lowest, needs };
  });
}

/** What on the page uses a strong colour against its meaning, and how many elements were looked at. */
function colourMisuse(page: Page): Promise<{ looked: number; found: string[] }> {
  return page.evaluate(() => {
    const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const names = new Map<string, string | null>();
    /** 'yellow', 'cyan', 'magenta' or another hue of a strong colour; null for a grey, a dark or a nearly clear one. */
    const hueName = (color: string): string | null => {
      if (names.has(color)) return names.get(color)!;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data as unknown as [number, number, number, number];
      const max = Math.max(r, g, b);
      const span = max - Math.min(r, g, b);
      let name: string | null = null;
      if (alpha > 60 && max > 80 && span / max > 0.45) {
        const sixth = max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
        const hue = sixth * 60;
        name = hue >= 42 && hue <= 64 ? 'yellow' : hue >= 175 && hue <= 200 ? 'cyan' : hue >= 300 && hue <= 345 ? 'magenta' : `hue ${Math.round(hue)}`;
      }
      names.set(color, name);
      return name;
    };
    const CONTROL = 'a, button, summary, label, input, select, [role="tab"]';
    // the row around one control is that control's own ground: the picked line of the title menu
    const pressed = (el: Element): boolean => el.closest(CONTROL) !== null || (el.querySelectorAll(CONTROL).length === 1 && el.textContent!.trim() === el.querySelector(CONTROL)!.textContent!.trim());
    const COLOR = /(?:rgba?|color|oklch|oklab)\([^()]*\)/g;
    const found: string[] = [];
    let looked = 0;
    for (const el of document.querySelectorAll('body *')) {
      // a linked account's tile wears its own game's look, not the site's
      if (el.closest('.sr-only, .acct-tile') || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      looked++;
      // the tubes, lines and glows are drawn with borders, shadows and gradients, many of them on ::before and ::after
      for (const part of [null, '::before', '::after']) {
        const s = getComputedStyle(el, part);
        if (part && (/^(none|normal)$/.test(s.content) || s.display === 'none')) continue;
        const uses: [string, string][] = [['ground', s.backgroundColor]];
        const letters = part ? s.content !== '""' : [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
        if (letters) {
          uses.push(['text', s.color]);
          if (s.textDecorationLine !== 'none') uses.push(['underline', s.textDecorationColor]);
          for (const color of s.textShadow.match(COLOR) ?? []) uses.push(['glow', color]);
        }
        for (const [width, style, color] of [
          [s.borderTopWidth, s.borderTopStyle, s.borderTopColor], [s.borderRightWidth, s.borderRightStyle, s.borderRightColor],
          [s.borderBottomWidth, s.borderBottomStyle, s.borderBottomColor], [s.borderLeftWidth, s.borderLeftStyle, s.borderLeftColor],
        ] as const) if (width !== '0px' && style !== 'none') uses.push(['border', color]);
        if (s.outlineStyle !== 'none' && s.outlineWidth !== '0px') uses.push(['outline', s.outlineColor]);
        for (const color of s.boxShadow.match(COLOR) ?? []) uses.push(['glow', color]);
        if (s.backgroundImage.includes('gradient')) for (const color of s.backgroundImage.match(COLOR) ?? []) uses.push(['gradient', color]);
        if (!part && el instanceof SVGGeometryElement) uses.push(['fill', s.fill], ['stroke', s.stroke]);
        for (const [use, color] of uses) {
          const name = color === 'none' ? null : hueName(color);
          const right = name === null
            || (name === 'yellow' && pressed(el))
            || (name === 'cyan' && !el.matches(CONTROL))
            // light only: a tube, its glow, the shine it throws; a lamp that is out is the outline of its glass
            || (name === 'magenta' && (['stroke', 'glow', 'gradient'].includes(use) || (use === 'border' && part !== null)));
          if (!right) found.push(`${name} ${use} on <${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}">${part ?? ''}`);
        }
      }
    }
    return { looked, found: [...new Set(found)] };
  });
}

test.describe('the game version’s colours', () => {
  test.describe.configure({ timeout: 180_000 });

  test('the game routes are all here', () => {
    // in each language five pages of the menu, four papers and five works
    expect(ROUTES).toHaveLength(28);
  });

  for (const width of [375, 1280]) {
    test(`at ${width}px every visible text on the ${ROUTES.length} game routes reads ≥ 4.5:1 on its computed ground`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const fails: string[] = [];
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const rows = (await page.evaluate(contrastAudit)).filter((r) => !r.img);
        expect(rows.length, route).toBeGreaterThan(20);
        for (const r of rows) if (r.ratio < 4.5) fails.push(`${route} ${r.ratio.toFixed(2)} ${r.sel} "${r.txt}" ${r.fg} on ${r.bg}`);
      }
      expect(fails.slice(0, 20)).toEqual([]);
    });
  }

  // WCAG 1.4.11. Below 60rem the button lies on the picture itself, where a neon tube can run under it
  test('the sign that stops the street reads ≥ 3:1 on what lies under it, in contrast themes too', async ({ page }) => {
    const button = page.locator('[data-street-stop]');
    const fails: string[] = [];
    for (const theme of ['its own', 'dark', 'light'] as const) {
      if (theme !== 'its own') await page.emulateMedia({ forcedColors: 'active', colorScheme: theme });
      for (const [width, height] of [[393, 659], [690, 780], [1440, 900]] as const) {
        await openAt(page, '/game/', width, height);
        await expect(button).toBeVisible();
        await button.evaluate((el: HTMLElement) => el.click()); // the street holds still, and the pointer is not on the button
        const clip = await box(button);
        const look = async () => sharp(await page.screenshot({ clip, animations: 'disabled' })).removeAlpha().raw().toBuffer();
        const sign = await look();
        await page.evaluate(() => {
          const bare = new CSSStyleSheet();
          bare.replaceSync('[data-street-stop]::before { opacity: 0 !important; }');
          document.adoptedStyleSheets.push(bare);
        });
        const ground = await look();
        const lights = Array.from({ length: sign.length / 3 }, (_, i) => [sign, ground].map((shot) => luminance(shot[i * 3]!, shot[i * 3 + 1]!, shot[i * 3 + 2]!)) as [number, number]).filter(([a, b]) => a !== b);
        const own = lights.reduce((most, pair) => (Math.abs(pair[0] - pair[1]) > Math.abs(most[0] - most[1]) ? pair : most), [0, 0])[0];
        const lowest = Math.min(...lights.map(([, under]) => contrast(own, under)));
        if (!(lights.length > 50 && lowest >= 3)) fails.push(`${theme} colours, ${width}×${height}: ${lights.length} pixels, ${lowest.toFixed(2)}`);
      }
    }
    expect(fails).toEqual([]);
  });

  // the ground of these words is a picture, which no computed colour tells: phones, tablets both ways, a laptop, an ultrawide;
  // a taller phone, half of a wide screen, a small low window and a very wide screen move the words of the title screen alone
  const home = OVER_STREET.slice(0, 1);
  for (const [width, height, pages] of [[375, 812, OVER_STREET], [412, 915, home], [768, 1024, OVER_STREET], [960, 940, home], [1024, 768, OVER_STREET], [1200, 700, home], [1280, 800, OVER_STREET], [2560, 950, OVER_STREET], [3440, 1300, home]] as const) {
    test.describe(`${width}×${height}`, () => {
      const phone = width < 768;
      test.use({ viewport: { width, height }, isMobile: phone, hasTouch: phone });

      test('the words over the street’s pictures read ≥ 4.5:1, large ones ≥ 3:1, on every pixel around their letters', async ({ page }) => {
        const fails: string[] = [];
        for (const [base, places] of pages) {
          for (const route of [base, `/en${base}`]) {
            await openAt(page, route, width, height);
            // the letters alone, without their glow, on a still page, with no unlock note over them; a place as high as the
            // window stands in it whole
            await page.evaluate(() => {
              const still = new CSSStyleSheet();
              still.replaceSync('*, *::before, *::after { text-shadow: none !important; animation: none !important; transition: none !important; scroll-margin: 0 !important; } :root { scroll-padding: 0 !important; } .ach-toast-region { display: none !important; } [data-bare] * { color: transparent !important; }');
              document.adoptedStyleSheets.push(still);
              document.querySelector<HTMLElement>('[data-street-stop]')?.click(); // the street's signs hold still too
            });
            for (const selector of places) {
              const place = page.locator(selector);
              if (selector === '#favorite-games') {
                await place.scrollIntoViewIfNeeded();
                await expect(place.locator('.fg__art[data-on="true"]'), 'the first character stands on the stage').toHaveCount(1);
              }
              // the billboard shows one game after the other, and each throws another light on the wall behind the words
              const games = page.locator('[data-street-board]');
              for (let game = 0; game <= (base === '/game/' && selector !== '.neon' ? await games.count() : 0); game++) {
                await games.evaluateAll((all, shown) => all.forEach((el, i) => { (el as HTMLElement).hidden = i !== shown; }), game - 1);
                if (game > 0) await games.nth(game - 1).locator('img').evaluate((img: HTMLImageElement) => { img.loading = 'eager'; return img.decode(); });
                const lines = await linesOver(page, place);
                expect(lines.length, `${route} ${selector}: lines of words`).toBeGreaterThan(0);
                // no letter found at all: something covers the line
                for (const { text, lowest, needs } of lines) if (lowest < needs || lowest === Infinity) fails.push(`${route} ${selector} game ${game + 1} ${lowest.toFixed(2)} "${text}"`);
              }
            }
          }
        }
        expect(fails).toEqual([]);
      });
    });
  }

  for (const [width, height] of [[1280, 800], [375, 812]] as const) {
    test(`at ${width}px yellow and cyan take ≤ 10 % of the first screen of the main routes, pictures left out`, async ({ page }) => {
      for (const route of MAIN) {
        await openAt(page, route, width, height);
        // the street's pictures are hidden, so the words and buttons on them count; content pictures are cut out
        const { pictures, measured } = await page.evaluate((street) => {
          for (const el of document.querySelectorAll<HTMLElement>(street)) el.style.setProperty('visibility', 'hidden', 'important');
          const boxes = Array.from(document.querySelectorAll('img, picture, video, svg image')).filter((el) => !el.closest(street))
            .map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2 && r.bottom > 0);
          let free = 0;
          let points = 0;
          for (let y = 5; y < innerHeight; y += 10) {
            for (let x = 5; x < innerWidth; x += 10) {
              points++;
              if (!boxes.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) free++;
            }
          }
          return { pictures: boxes.map((r) => [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * devicePixelRatio))), measured: free / points };
        }, STREET);
        expect(measured, `${route}: the part of the first screen that is measured`).toBeGreaterThan(0.5);
        const share = await areaShare(await page.screenshot(), pictures);
        expect(share.yellow + share.cyan, `${route}: yellow ${share.yellow.toFixed(3)}, cyan ${share.cyan.toFixed(3)}`).toBeLessThanOrEqual(0.1);
      }
    });

    test(`at ${width}px the look for wrong colours sees one wherever it is drawn: words, planes, lines, glows, gradients, drawn parts`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/game/', { waitUntil: 'networkidle' });
      expect((await colourMisuse(page)).found).toEqual([]);
      for (const fault of ['color: lime', 'background: lime', 'border-bottom: 2px solid gold', 'outline: 2px solid gold', 'box-shadow: 0 0 9px lime', 'text-shadow: 0 0 9px lime', 'background-image: linear-gradient(gold, gold)', 'text-decoration: underline gold']) {
        for (const selector of ['main h2', 'main h2::before']) {
          await page.evaluate((css) => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(css);
            document.adoptedStyleSheets = [sheet];
          }, `${selector} { ${selector.includes('::') ? 'content: "x"; ' : ''}${fault} !important; }`);
          expect((await colourMisuse(page)).found.length, `${selector} { ${fault} }`).toBeGreaterThan(0);
        }
      }
    });

    test(`at ${width}px yellow is only on what can be pressed, cyan on no control, and no other strong colour is in the interface`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const wrong: string[] = [];
      const check = async (where: string): Promise<void> => {
        const { looked, found } = await colourMisuse(page);
        expect(looked, where).toBeGreaterThan(50);
        wrong.push(...found.map((f) => `${where} ${f}`));
      };
      for (const route of [...ROUTES, `${ACCOUNTS_ORIGIN}/game/player-log/`]) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await check(route);
      }
      await page.goto('/game/records/', { waitUntil: 'networkidle' });
      await page.locator('#awards a[data-cert-id]').first().click();
      await expect(page.locator('dialog.image-viewer[open]')).toBeVisible();
      await check('/game/records/ with the viewer open');
      expect(wrong.slice(0, 20)).toEqual([]);
    });
  }

  // phones, a tablet and 1280px are looked at in responsive.spec.ts
  for (const width of [1024, 1440, 2560]) {
    test(`at ${width}px no game route scrolls sideways or cuts a text at the edge`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const problems: string[] = [];
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: 'load' });
        await settle(page);
        const o = await horizontalOverflow(page);
        if (o.scrollWidth > o.width) problems.push(`${route}: ${o.scrollWidth} > ${o.width} ${o.offenders.join(', ')}`);
        problems.push(...(await textOffScreen(page)).map((text) => `${route}: ${text}`));
      }
      expect(problems).toEqual([]);
    });
  }
});
