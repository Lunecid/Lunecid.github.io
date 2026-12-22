// The main pages of the general version, in both languages, on a phone, a tablet and a desktop: their structure, none of the
// game version's colours, no horizontal scroll, no error. Then motion reduced by the system and by the page's own switch.
import type { Page } from '@playwright/test';
import { test, expect, builtHasId, dataPath, collectProblems, horizontalOverflow, settle } from './helpers';

/** `ids`: the sections of a page, in order; links from the home, the footer and old addresses lead to them. */
const PAGES = [
  { base: '/', ids: ['featured-projects', 'research-highlight', 'patch-notes', 'hello'], fill: 1 },
  { base: '/projects/', ids: ['project-list'], fill: 0 },
  { base: '/projects/school-zone-blindspots/', ids: [], fill: 0 },
  { base: '/research/', ids: ['publications', 'in-progress', 'interests', 'growth'], fill: 0 },
  { base: '/records/', ids: ['profile', 'education', 'publications', 'projects', 'awards', 'inventory', 'skills', 'documents'], fill: 1 },
] as const;
const WIDTHS = [375, 768, 1280] as const;
/** The game version's yellow, cyan, magenta and night (src/styles/game-tokens.css). */
const NEON = ['rgb(255, 230, 0)', 'rgb(255, 225, 74)', 'rgb(0, 229, 255)', 'rgb(255, 46, 147)', 'rgb(7, 8, 15)', 'rgb(12, 14, 27)'];

async function structure(page: Page) {
  return page.evaluate((neon) => {
    const shown = (el: Element): boolean => (el as HTMLElement).checkVisibility({ visibilityProperty: true });
    const levels = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => shown(h) || h.classList.contains('sr-only')).map((h) => Number(h.tagName[1]));
    return {
      landmarks: { headerNav: document.querySelectorAll('header nav').length, main: document.querySelectorAll('main').length, footer: document.querySelectorAll('footer').length },
      h1: document.querySelectorAll('h1').length,
      headings: levels.length,
      skips: levels.flatMap((l, i) => (i > 0 && l > levels[i - 1]! + 1 ? [`h${levels[i - 1]} → h${l}`] : [])),
      ids: [...document.querySelectorAll('main section[id]')].map((s) => s.id),
      fills: [...document.querySelectorAll('main .btn--fill')].filter(shown).length,
      neon: [...document.querySelectorAll('main *')].flatMap((el) => {
        const s = getComputedStyle(el);
        const hit = [s.color, s.backgroundColor, s.borderTopColor, s.borderBottomColor, s.fill].find((value) => neon.includes(value));
        return hit ? [`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}: ${hit}`] : [];
      }).slice(0, 10),
    };
  }, NEON);
}

for (const { base, ids, fill } of PAGES) {
  for (const lang of ['ko', 'en'] as const) {
    const route = dataPath(base, lang);
    test(`${route}: landmarks, headings, sections, one filled button at most, no neon, no horizontal scroll and no error at 375/768/1280`, async ({ page }) => {
      const problems = collectProblems(page);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const s = await structure(page);
        const at = `${route} @${width}`;
        expect(s.landmarks, `${at}: landmarks`).toEqual({ headerNav: 1, main: 1, footer: 1 });
        expect(s.h1, `${at}: one h1`).toBe(1);
        expect(s.headings, `${at}: headings`).toBeGreaterThan(4);
        expect(s.skips, `${at}: heading levels never skip`).toEqual([]);
        // the GitHub section exists only when the build fetched GitHub data (CI with a token; GitHubSection.astro), last
        const gh = builtHasId(route, 'github') ? ['github'] : [];
        expect(s.ids, `${at}: sections`).toEqual([...ids, ...gh]);
        expect(s.fills, `${at}: filled buttons`).toBe(fill);
        expect(s.neon, `${at}: the night street's colours`).toEqual([]);
        const overflow = await horizontalOverflow(page);
        expect(overflow.scrollWidth, `${at}: horizontal scroll (${overflow.offenders.join(', ')})`).toBeLessThanOrEqual(overflow.width);
      }
      expect(problems, `${route}: console errors / failed requests`).toEqual([]);
    });
  }
}

// Whoever turns motion off, in the system or with the switch in the footer, gets colour and opacity changes only. Every
// transition and animation reports itself when it starts, so a short one is not missed.
for (const path of ['system', 'switch'] as const) {
  for (const route of [dataPath('/'), dataPath('/projects/'), dataPath('/projects/school-zone-blindspots/'), dataPath('/records/')]) {
    test(`${route}: motion reduced by the ${path}: scrolling through the page and pointing at its links moves nothing`, async ({ page }) => {
      if (path === 'system') await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((off) => {
        if (off) localStorage.setItem('sb:motion', 'off');
        const seen: string[] = [];
        Object.assign(window, { seen });
        const note = (what: string, e: TransitionEvent | AnimationEvent) => seen.push(`${what} of ${(e.target as Element).tagName?.toLowerCase()}.${(e.target as Element).getAttribute?.('class') ?? ''}${e.pseudoElement}`);
        addEventListener('transitionrun', (e) => note(e.propertyName, e), true);
        addEventListener('animationstart', (e) => note(`@${e.animationName}`, e), true);
      }, path === 'switch');
      await page.goto(route, { waitUntil: 'networkidle' });
      await settle(page);
      if (path === 'switch') await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
          window.scrollTo(0, y);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        }
      });
      const links = await page.locator('main :is(a, button)').filter({ visible: true }).all();
      expect(links.length).toBeGreaterThan(5);
      for (const link of links) await link.hover();
      const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
      expect(seen.length, 'the listener hears the colours change').toBeGreaterThan(0);
      expect([...new Set(seen.filter((what) => !/^(color|background-color|border-\S*color|outline-color|text-decoration-color|fill|stroke|box-shadow|opacity|visibility) of /.test(what)))], 'moves').toEqual([]);
    });
  }
}
