import { test, expect, basePathOf, builtRoutes } from './helpers';

// A case study cites its figures by number ("그림 1" / "Figure 1"). A reader must find each cited number under exactly one
// picture, and the number is a link that must lead to that picture.
const pages = builtRoutes().filter((route) => /^\/projects\/[a-z0-9-]+\/$/.test(basePathOf(route).base));

for (const route of pages) {
  test(`${route}: every figure the text cites has exactly one caption with that number, and its link leads there`, async ({ page }) => {
    await page.goto(route);
    const word = basePathOf(route).lang === 'ko' ? '그림' : 'Figure';
    const { text, labels, links } = await page.locator('main').evaluate((main) => {
      const plain = (node: Node | null | undefined): string | null => node?.textContent?.replace(/\u2060/g, '').replace(/\u00a0/g, ' ').trim() ?? null;
      const outside = main.cloneNode(true) as HTMLElement;
      outside.querySelectorAll('figure').forEach((figure) => figure.remove());
      return {
        text: plain(outside)!,
        labels: [...main.querySelectorAll('figcaption b')].map(plain),
        links: [...main.querySelectorAll<HTMLAnchorElement>('a[href^="#figure-"]')].map((a) => ({ text: plain(a)!, to: plain(document.querySelector(`${a.hash} figcaption b`)) })),
      };
    });
    const cited = [...text.matchAll(new RegExp(`${word}s? (\\d+)`, 'g'))].map((m) => `${word} ${m[1]}`);
    expect(cited.length, 'the text cites a figure').toBeGreaterThan(0);
    for (const label of labels) expect(label).toMatch(new RegExp(`^${word} \\d+$`));
    for (const figure of cited) expect(labels.filter((label) => label === figure), figure).toHaveLength(1);
    expect(new Set(labels).size, 'no number is used by two captions').toBe(labels.length);
    expect(links.length, 'the numbers are links').toBeGreaterThan(0);
    for (const link of links) expect(link.to, `the link "${link.text}"`).toBe(`${word} ${/\d+/.exec(link.text)?.[0]}`);
  });
}

test('there are project pages of both versions and languages to check', () => {
  expect(new Set(pages.map((route) => `${basePathOf(route).variant} ${basePathOf(route).lang}`)).size).toBe(4);
});
