import { test, expect, dataPath, gamePath } from './helpers';

// The body breaks a word anywhere when its box is too narrow for it (overflow-wrap: anywhere), so a box a few pixels
// short of its longest word cuts that word in two ("Excellenc / e", "2026.12.15까 / 지"). A break after a hyphen, slash,
// bracket or <wbr> is a normal one. Where a line must not break (white-space: nowrap) the word runs out of its box
// instead, so the bars are asked for that too.
// A desktop page keeps 15px free for its scrollbar and a phone's does not, so 335 here is the layout of a 320px phone.
const WIDTHS = [320, 335, 360, 390, 430, 734, 744, 768, 820, 1024, 1068, 1080, 1180, 1280, 1440] as const;
const BASES = ['/', '/projects/', '/research/', '/records/', '/projects/school-zone-blindspots/', '/projects/kickick-park/', '/research/cog-2026-engagement/', '/research/ms-thesis-engagement-value/'] as const;
const PAGES: readonly ((lang: 'ko' | 'en') => string)[] = [
  ...BASES.flatMap((base) => [(lang: 'ko' | 'en') => gamePath(base, lang), (lang: 'ko' | 'en') => dataPath(base, lang)]),
  (lang) => gamePath('/player-log/', lang),
  ...['/', '/stats/', '/privacy/', '/credits/'].map((base) => (lang: 'ko' | 'en') => (lang === 'en' ? `/en${base}` : base)),
];

for (const page_ of PAGES) {
  test(`no word is cut in two and none runs out of a bar: ${page_('ko')}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const lang of ['ko', 'en'] as const) {
      await page.goto(page_(lang), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const found = await page.evaluate(() => {
          const cut: string[] = [];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
            const el = node.parentElement!;
            const { visibility, hyphens } = getComputedStyle(el);
            if (!node.data.trim() || visibility === 'hidden' || hyphens === 'auto' || el.closest('svg, script, style, .sr-only, .bib') || el.getClientRects().length === 0) continue;
            range.selectNodeContents(node);
            if (range.getClientRects().length < 2) continue; // one line
            let last: DOMRect | undefined;
            for (let i = 0; i < node.data.length; i += 1) {
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const at = range.getClientRects()[0];
              if (at && last && at.top - last.top > last.height / 2 && at.left < last.left && /[\p{L}\p{N}]{2}/u.test(node.data.slice(i - 1, i + 1))) {
                cut.push(`${node.data.slice(0, i).split(/\s/).pop()} / ${node.data.slice(i).split(/\s/)[0]}`);
              }
              last = at ?? last;
            }
          }
          // the items of the bar at the top: inside the window, and none over another
          const items = Array.from(document.querySelectorAll<HTMLElement>('body > header :is(a, button)')).filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest('.skip-link'));
          const boxes = items.map((el) => ({ text: el.innerText.trim().slice(0, 20), r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 1 && r.bottom > 0 && r.top < 120);
          const crowded = boxes.flatMap(({ text, r }, i) => [
            ...(r.left < -0.5 || r.right > document.documentElement.clientWidth + 0.5 ? [`${text} out of the window`] : []),
            ...boxes.slice(i + 1).filter((other) => r.left < other.r.right - 0.5 && other.r.left < r.right - 0.5 && r.top < other.r.bottom - 0.5 && other.r.top < r.bottom - 0.5).map((other) => `${text} over ${other.text}`),
          ]);
          return { cut, crowded };
        });
        expect(found, `${page_(lang)} @${width}`).toEqual({ cut: [], crowded: [] });
      }
    }
  });
}
