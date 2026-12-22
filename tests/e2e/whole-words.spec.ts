import { test, expect, dataPath, gamePath } from './helpers';

// The body breaks a word anywhere when its box is too narrow for it (overflow-wrap: anywhere), so a box a few pixels
// short of its longest word cut that word in two ("Excellenc / e", "2026.12.15까 / 지"). Widths are those of phones,
// tablets and laptops where these boxes are narrowest; a break after a hyphen, slash, bracket or <wbr> is a normal one.
// A desktop page keeps 15px free for its scrollbar and a phone's does not, so 335 here is the layout of a 320px phone.
const BOXES = [
  { to: gamePath, base: '/', in: '.hud-nav', widths: [734, 744, 768, 820, 1068, 1080] },
  { to: gamePath, base: '/', in: '.pn__list', widths: [320, 335, 360, 390] },
  { to: gamePath, base: '/records/', in: '.award__list', widths: [335, 360, 390, 430, 744] },
  { to: dataPath, base: '/', in: 'body', widths: [320, 360, 390, 430, 734, 744, 768, 820, 1068, 1080, 1180, 1280] },
  { to: dataPath, base: '/records/', in: 'main', widths: [335, 360, 390, 430, 734, 744, 768, 820, 1080, 1180] },
  { to: dataPath, base: '/projects/school-zone-blindspots/', in: '.pd-ed__award', widths: [744, 768, 820, 1024, 1280] },
  { to: dataPath, base: '/projects/kickick-park/', in: '.pd-ed__award', widths: [744, 768, 820, 1024, 1280] },
  { to: dataPath, base: '/research/', in: '.gd-sm', widths: [335, 360, 390, 744] },
  { to: dataPath, base: '/research/', in: '.gd-lanes', widths: [1180, 1195, 1280, 1440, 1920] },
] as const;

for (const box of BOXES) {
  test(`no word is cut in two: ${box.to(box.base)} ${box.in}`, async ({ page }) => {
    for (const lang of ['ko', 'en'] as const) {
      await page.goto(box.to(box.base, lang), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      for (const width of box.widths) {
        await page.setViewportSize({ width, height: 900 });
        const cut = await page.locator(box.in).evaluate((root) => {
          const found: string[] = [];
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
            const el = node.parentElement!;
            const { visibility, hyphens } = getComputedStyle(el);
            if (visibility === 'hidden' || hyphens === 'auto' || el.closest('svg, .sr-only') || el.getClientRects().length === 0) continue;
            let last: DOMRect | undefined;
            for (let i = 0; i < node.data.length; i += 1) {
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const at = range.getClientRects()[0];
              if (at && last && at.top - last.top > last.height / 2 && at.left < last.left && /[\p{L}\p{N}]{2}/u.test(node.data.slice(i - 1, i + 1))) {
                found.push(`${node.data.slice(0, i).split(/\s/).pop()} / ${node.data.slice(i).split(/\s/)[0]}`);
              }
              last = at ?? last;
            }
          }
          return found;
        });
        expect(cut, `${box.to(box.base, lang)} @${width}`).toEqual([]);
      }
    }
  });
}
