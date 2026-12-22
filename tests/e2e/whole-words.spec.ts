import { test, expect, builtRoutes, openAt } from './helpers';

// A box a few pixels short of its longest word cuts it in two ("Excellenc / e"), as the body lets a word break anywhere.
// A break after a hyphen, slash, bracket or <wbr> is a normal one, and a web address may turn anywhere.

// Phones, tablets, and the first window of each wider layout, where its boxes are the narrowest. A desktop page keeps 15px
// free for its scrollbar and a phone's does not, so 335 here is a 320px phone.
const WIDTHS = [320, 335, 360, 390, 430, 640, 734, 768, 820, 960, 1024, 1120, 1180, 1280, 1440] as const;

for (const route of builtRoutes()) {
  test(`no word is cut in two, and the bar is one clear row: ${route}`, async ({ page }) => {
    await openAt(page, route, WIDTHS[0], 900, { reducedMotion: true });
    const found: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const { words, cut, bar, crowded } = await page.evaluate(() => {
        const cut: string[] = [];
        let words = 0;
        const range = document.createRange();
        const rectsOf = (node: Node, from: number, to: number) => {
          range.setStart(node, from);
          range.setEnd(node, to);
          return range.getClientRects();
        };
        // A smaller unit after a number starts lower on the same line: only a glyph whose middle is under the one before
        // it stands on the next.
        const nextLine = (at: DOMRect, bottom: number) => (at.top + at.bottom) / 2 > bottom;
        // A word may run on from one inline element into the next (its start in a span, a particle after a link), so the
        // part before is kept as long as no space, no <wbr> and no other box comes between.
        let part: { word: string; bottom: number; box: Element } | undefined;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node instanceof Element) {
            if (node.matches('wbr, br, img, svg')) part = undefined;
            continue;
          }
          const el = node.parentElement!;
          if (el.closest('svg, script, style, .sr-only, .bib') || !el.checkVisibility({ visibilityProperty: true }) || getComputedStyle(el).hyphens === 'auto') continue;
          let box = el;
          while (getComputedStyle(box).display === 'inline') box = box.parentElement!;
          const text = node.nodeValue!;
          if (/^\s/.test(text) || part?.box !== box) part = undefined;
          for (const { 0: piece, index } of text.matchAll(/\S+/g)) {
            words += 1;
            if (index > 0) part = undefined;
            const rects = rectsOf(node, index, index + piece.length);
            if (rects.length === 0) continue;
            const word = (part?.word ?? '') + piece;
            const start = word.length - piece.length;
            // letter by letter only where the word does not stand on one line
            if (!word.includes('://') && (rects.length > 1 || (part && nextLine(rects[0]!, part.bottom)))) {
              let bottom = part?.bottom ?? rects[0]!.bottom;
              for (let i = start; i < word.length; i += 1) {
                const at = rectsOf(node, index + i - start, index + i - start + 1)[0];
                if (!at) continue;
                if (nextLine(at, bottom) && /^[\p{L}\p{N}]{2}$/u.test(word.slice(i - 1, i + 1))) cut.push(`${word.slice(0, i)} / ${word.slice(i)}`);
                bottom = at.bottom;
              }
            }
            part = { word, bottom: rects[rects.length - 1]!.bottom, box };
          }
          if (/\s$/.test(text)) part = undefined;
        }
        // the bar's words never break, so a bar too full takes a second row, leaves the page or runs over itself
        const right = document.body.getBoundingClientRect().right;
        const items = Array.from(document.querySelectorAll<HTMLElement>('body > header :is(a, button)')).filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest('.skip-link'));
        const boxes = items.map((el) => ({ text: `"${el.innerText.replace(/\s+/g, ' ').trim()}"`, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 1 && r.bottom > 0 && r.top < 120);
        const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
        const crowded = boxes.flatMap(({ text, r }, i) => [
          ...(r.left < -0.5 || r.right > right + 0.5 ? [`${text} out of the page`] : []),
          ...(Math.abs(middle(r) - middle(boxes[0]!.r)) > 6 ? [`${text} on a second row`] : []),
          ...boxes.slice(i + 1).filter((other) => r.left < other.r.right - 0.5 && other.r.left < r.right - 0.5 && r.top < other.r.bottom - 0.5 && other.r.top < r.bottom - 0.5).map((other) => `${text} over ${other.text}`),
        ]);
        return { words, cut, bar: boxes.length, crowded };
      });
      expect(words, `${width}px: words on the page`).toBeGreaterThan(20);
      expect(bar, `${width}px: items in the bar`).toBeGreaterThan(0);
      found.push(...[...cut, ...crowded].map((what) => `${width}px: ${what}`));
    }
    expect(found).toEqual([]);
  });
}

// A flex box drops the white space at the edges of its items: the two words of this link once ran together ("AcademicCV").
for (const route of ['/game/research/', '/data/research/']) {
  for (const [lang, path] of [['ko', route], ['en', `/en${route}`]] as const) {
    test(`the words of the bar's CV link stand apart (${lang}): ${path}`, async ({ page }) => {
      await openAt(page, path, 1280);
      const { gap, sameLine } = await page.locator('.hud-nav__cv, .data-nav__cv').evaluate((link) => {
        const first = link.querySelector('.sr-narrow')!.firstChild!;
        const second = link.querySelector('.sr-narrow')!.nextSibling!;
        const range = document.createRange();
        range.setStart(first, 0);
        range.setEnd(first, first.nodeValue!.trimEnd().length);
        const before = range.getBoundingClientRect();
        range.selectNodeContents(second);
        const after = range.getBoundingClientRect();
        return { gap: after.left - before.right, sameLine: Math.abs(after.top - before.top) < 2 };
      });
      expect(sameLine).toBe(true);
      expect(gap).toBeGreaterThan(2);
    });
  }
}
