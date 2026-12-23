import { test, expect, builtRoutes, settle } from './helpers';

// Spec §4.3 / §12: no game vocabulary on general pages, in any channel a person or a machine reads (Review Focus 3).
const GAME_VOCAB: readonly (readonly [string, RegExp])[] = [
  ['PLAYER', /PLAYER/],
  ['PATCH NOTES', /PATCH NOTES/],
  ['SELECT YOUR', /SELECT YOUR/],
  ['GAME OVER', /GAME OVER/],
  ['MODE', /\bMODE\b/],
  ['[ ■ ]', /\[\s*■?\s*\]/],
  ['게임 팀에게', /게임 팀에게/],
  ['For game teams', /For game teams/i],
  ['QUEST LOG', /QUEST LOG/],
  ['INVENTORY', /INVENTORY/],
  ['NOW PLAYING', /NOW PLAYING/],
  ['MAIN MENU', /MAIN MENU/],
  ['Status', /\bStatus\b/],
  ['ACHIEVEMENT', /ACHIEVEMENT/],
  ['CONTINUE?', /CONTINUE\?/],
  ['Player Log', /Player Log|플레이 로그/],
  ['game identity', /GAME DATA ANALYST|Game Data Analyst|게임 데이터 분석가/],
];
// Page-level channels only (<title>, <meta> contents): they describe the general version, so they also avoid the
// game framing of the common page meta ("게임 로그로 플레이어의 …" / "… from game logs"). Body text may still name
// the paper's subject where it is a fact.
const META_VOCAB: readonly (readonly [string, RegExp])[] = [['게임 로그 / game logs', /게임 로그|\bgame logs?\b/i]];
// Classes only the game version draws: its sheet's boards and lit plates, its bar, title menu, covers and achievement notes.
const GAME_CLASSES = ['board', 'board--right', 'lit', 'work__lead', 'screen', 'menu', 'cover', 'choose__tabs', 'hud-nav', 'site-footer', 'bgm', 'ach-toast', 'ghost-art'];
/** The colours a link of the general version may have: ink, the quieter ink, the blue of the way on, and white on a filled one. */
const LINK_TOKENS = ['--ed-ink', '--ed-ink-2', '--ed-blue', '--ed-fill-ink'];

const routes = builtRoutes({ variant: 'data' });

test('there are general pages to sweep', () => {
  expect(routes.length).toBeGreaterThan(0);
});

test.describe('no GhostArt at 1920 px', () => {
  // GhostArt (site-v1 6d729ec) draws the game's grey Miku art in the side margins from 1600 px on; its four hosts are
  // shared components, so this checks every general page at a width where the game pages show it (Review Focus 1).
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('no general page renders the game version\'s Miku watermark or requests its image', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (request) => { if (/miku/i.test(request.url())) requested.push(request.url()); });
    for (const route of routes) {
      await page.goto(route, { waitUntil: 'networkidle' });
      expect(await page.locator('[data-ghost-art], .ghost-art').count(), route).toBe(0);
    }
    expect(requested).toEqual([]);
  });
});

test('the open image viewer on a general page stands on the wall\'s colour, in ink, without a frame of the game\'s', async ({ page }) => {
  await page.goto('/data/projects/school-zone-blindspots/', { waitUntil: 'networkidle' });
  await settle(page);
  await page.locator('main [data-viewer="certificates"]').first().click();
  const close = page.locator('dialog.image-viewer[open] .image-viewer__close');
  await expect(close).toBeVisible();
  const look = await close.evaluate((el) => {
    const s = getComputedStyle(el);
    const root = getComputedStyle(document.documentElement);
    const token = (name: string) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = root.getPropertyValue(name);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    return { onWall: s.backgroundColor === token('--ed-bg'), inInk: s.color === token('--ed-ink'), marks: [getComputedStyle(el, '::before').content, getComputedStyle(el, '::after').content] };
  });
  expect(look).toEqual({ onWall: true, inInk: true, marks: ['none', 'none'] });
});

for (const route of routes) {
  test(`${route}: no game vocabulary in text, sr-only text, attributes, meta, the title or JSON-LD`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' });
    const channels = await page.evaluate(() => {
      const text: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentElement?.closest('script, style, template')) continue;
        text.push(node.textContent ?? '');
      }
      const names = ['aria-label', 'title', 'alt', 'placeholder', 'data-label-open', 'data-label-closed'];
      const attrs: string[] = [];
      for (const el of Array.from(document.querySelectorAll('*'))) for (const name of names) {
        const value = el.getAttribute(name);
        if (value) attrs.push(value);
      }
      return {
        text: text.join(' '),
        attributes: attrs.join(' | '),
        meta: Array.from(document.querySelectorAll('meta[content]')).map((m) => m.getAttribute('content') ?? '').join(' | '),
        jsonLd: Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent ?? '').join(' '),
        title: document.title,
      };
    });
    const hits = Object.entries(channels).flatMap(([channel, value]) =>
      [...GAME_VOCAB, ...(channel === 'meta' || channel === 'title' ? META_VOCAB : [])]
        .filter(([, re]) => re.test(value))
        .map(([word]) => `${channel}: ${word}`),
    );
    expect(hits).toEqual([]);
  });

  test(`${route}: every link outside a sentence has a 44×44 target`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // nothing is still on its way in
    await page.goto(route, { waitUntil: 'networkidle' });
    const small = await page.locator('main').evaluate((main) => {
      const hits: string[] = [];
      for (const a of Array.from(main.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
        const box = a.getClientRects()[0];
        if (!box || box.width === 0 || box.height === 0 || !a.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        // WCAG 2.5.8 inline exception: a link inside a sentence (its parent p/li also holds other text).
        const parent = a.parentElement;
        if (parent && (parent.tagName === 'P' || parent.tagName === 'LI') && (parent.textContent ?? '').trim() !== (a.textContent ?? '').trim()) continue;
        // What a finger meets: from the link's middle, how far each way the page still answers with this link. A link
        // stretched over its work or its row by a pseudo-element counts with all of it; one whose own box lets a press
        // through (a row of the growth chart) by its words.
        a.scrollIntoView({ block: 'center', behavior: 'instant' });
        const words = getComputedStyle(a).pointerEvents === 'none' ? [...a.children].find((el) => (el.textContent ?? '').trim())! : a;
        const r = words.getClientRects()[0]!;
        const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
        const reach = (dx: number, dy: number): number => {
          let n = 0;
          while (n < 44 && a.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n += 1;
          return n;
        };
        const [w, h] = [reach(1, 0) + reach(-1, 0) + 1, reach(0, 1) + reach(0, -1) + 1];
        if (w < 43 || h < 43) hits.push(`${a.getAttribute('class') ?? 'a'} ${a.getAttribute('href')} "${(a.textContent ?? '').trim().slice(0, 20)}": ${w}×${h}`);
      }
      return hits.slice(0, 10);
    });
    expect(small).toEqual([]);
  });

  // The neon street's yellow, cyan and magenta never reach a general page.
  test(`${route}: no neon colour (yellow, cyan, magenta) in any computed colour`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' });
    const hits = await page.evaluate((forbidden) => {
      const props = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
        'outline-color', 'text-decoration-color', 'fill', 'stroke', 'caret-color'];
      const out: string[] = [];
      for (const el of [document.documentElement, ...Array.from(document.body.querySelectorAll('*'))]) {
        for (const pseudo of [null, '::before', '::after']) {
          const s = getComputedStyle(el, pseudo);
          for (const prop of props) {
            const v = s.getPropertyValue(prop);
            if (forbidden.includes(v)) out.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}${pseudo ?? ''} ${prop} ${v}`);
          }
          for (const prop of ['background-image', 'box-shadow']) {
            const v = s.getPropertyValue(prop);
            for (const f of forbidden) if (v.includes(f)) out.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}${pseudo ?? ''} ${prop} ${f}`);
          }
        }
      }
      return out.slice(0, 10);
    }, ['rgb(255, 230, 0)', 'rgb(0, 229, 255)', 'rgb(255, 46, 147)']);
    expect(hits).toEqual([]);
  });

  test(`${route}: no class of the game's look, a light scheme, links in the museum's own colours, focus rings in its focus colour`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' });
    const classes = await page.evaluate((game) => {
      const hits = new Set<string>();
      for (const el of Array.from(document.body.querySelectorAll('*'))) for (const c of game) if (el.classList.contains(c)) hits.add(c);
      return [...hits];
    }, GAME_CLASSES);
    expect(classes).toEqual([]);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');
    const colourOf = (names: readonly string[]) => page.evaluate((tokens) => tokens.map((name) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${name})`;
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }), names);
    const offColour = await page.evaluate((allowed) => {
      return Array.from(document.querySelectorAll('a[href]'))
        .filter((a) => {
          const r = a.getBoundingClientRect();
          // a room's name shows the strokes behind it through its letters, which have no colour of their own
          const painted = a.closest('h1, h2, h3') !== null && getComputedStyle(a).color === 'rgba(0, 0, 0, 0)';
          return r.width > 0 && r.height > 0 && !painted;
        })
        .map((a) => ({ label: `${a.getAttribute('class') ?? 'a'} ${a.getAttribute('href')}`, colour: getComputedStyle(a).color }))
        .filter((l) => !allowed.includes(l.colour))
        .map((l) => `${l.label}: ${l.colour}`);
    }, await colourOf(LINK_TOKENS));
    expect(offColour).toEqual([]);
    const [focus] = await colourOf(['--page-focus']);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      const outline = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el && el !== document.body && getComputedStyle(el).outlineStyle !== 'none' ? getComputedStyle(el).outlineColor : null;
      });
      if (outline !== null) expect(outline, `focus stop ${i + 1}`).toBe(focus);
    }
  });
}
