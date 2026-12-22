import { describe, expect, it } from 'vitest';
import Figure from '../../src/components/common/Figure.astro';
import ranking from '../../src/assets/projects/kickick-park/dong-ranking.webp';
import blocks from '../../src/assets/projects/school-zone-blindspots/spatial-cv-blocks.webp';
import { readSource, renderAstro } from './helpers';

const SIZES = '(min-width: 60rem) 40rem, 90vw';
const render = (props: Record<string, unknown>) => renderAstro(Figure, { props: { lang: 'ko', src: ranking, alt: '막대그래프', caption: '행정동별 합계 점수 순위.', sizes: SIZES, ...props } });
const link = (html: string): string => html.match(/<a [^>]*class="fig__full"[^>]*>/)?.[0] ?? '';

describe('Figure.astro', () => {
  it("a cited figure: the text's target, its label in the caption, the whole picture one link to the viewer named by that label", async () => {
    const en = await render({ lang: 'en', alt: 'Bar chart of district scores', caption: 'Districts ranked by total score.', number: 2 });
    // the id the body's citation links to sits on the <figure>, never on the figcaption
    expect(en).toMatch(/<figure id="figure-2" class="fig"/);
    expect(en).toMatch(/<figcaption data-full="View full size"[^>]*><span class="fig__say"[^>]*><b[^>]*>Figure 2<\/b> Districts ranked by total score\.<\/span><\/figcaption>/);
    expect(en.match(/<a /g)).toHaveLength(1);
    for (const attr of ['aria-label="View full size · Figure 2"', 'data-viewer="figures"', 'aria-haspopup="dialog"', 'data-viewer-label="Figure 2"', 'data-viewer-caption="Districts ranked by total score."', 'data-viewer-alt="Bar chart of district scores"']) expect(link(en)).toContain(attr);
    expect(link(en)).toMatch(/ href="[^"]+"/);
    expect(en).toMatch(/<span[^>]*>View full size<\/span><\/a>/);
    expect(en).toMatch(/<img[^>]*alt="Bar chart of district scores"/);
    const ko = await render({ number: 2 });
    expect(ko).toMatch(/<figcaption data-full="크게 보기"[^>]*><span class="fig__say"[^>]*><b[^>]*>그림 2<\/b> 행정동별 합계 점수 순위\.<\/span><\/figcaption>/);
    expect(link(ko)).toContain('aria-label="크게 보기 · 그림 2"');
    expect(ko).toMatch(/>크게 보기<\/span><\/a>/);
  });

  it('without a number: no id, no label, the link names the picture; without a caption no figcaption', async () => {
    const html = await render({ class: 'story-fig' });
    expect(html).toMatch(/<figure class="fig story-fig"/);
    expect(html).toMatch(/<figcaption[^>]*><span class="fig__say"[^>]*>\s*행정동별 합계 점수 순위\.<\/span><\/figcaption>/);
    expect(link(html)).toContain('aria-label="크게 보기 · 막대그래프"');
    expect(await render({ caption: null })).not.toContain('<figcaption');
  });

  it("one markup for both versions; `framed` hangs the picture in the museum's frame", async () => {
    expect(readSource('src/components/common/Figure.astro')).not.toMatch(/\bvariant\b/);
    expect(await render({ framed: true })).toMatch(/<div class="fig__pic frame"/);
    expect(await render({})).toMatch(/<div class="fig__pic"/);
  });

  it('the page asks for the picture late, except its first one', async () => {
    expect(await render({})).toMatch(/<img[^>]*loading="lazy"/);
    const first = await render({ priority: true });
    expect(first).toMatch(/<img[^>]*loading="eager"/);
    expect(first).toMatch(/<img[^>]*fetchpriority="high"/);
  });

  it('never a width wider than the source; a source between two steps keeps its own width as the largest', async () => {
    expect(ranking.width).toBeLessThan(1280);
    expect(await render({})).not.toMatch(/\b1280w\b/);
    expect(blocks.width).toBe(877);
    const html = await render({ src: blocks });
    for (const width of ['480w', '720w', '877w']) expect(html).toMatch(new RegExp(`\\b${width}\\b`));
    expect(html).not.toMatch(/\b960w\b/);
  });

  it('AVIF first, WebP as the fallback (no PNG copies), the sizes the page gives', async () => {
    const html = await render({ src: blocks });
    expect(html).toMatch(/<source[^>]*type="image\/avif"/);
    expect(html).toMatch(/<img[^>]*src="[^"]*(?:\.webp|f=webp)"/);
    expect(html).not.toMatch(/f=png|\.png\b/);
    expect(html).toContain(`sizes="${SIZES}"`);
  });

  it('a cited figure lands below the bar; the words of its link are a full tap target under the picture, and stay off the printout', () => {
    const src = readSource('src/components/common/Figure.astro');
    expect(src).toMatch(/\.fig \{ scroll-margin-top: calc\(var\(--nav-h\) \+ 1rem\); \}/);
    expect(src).toMatch(/\.fig :global\(\.fig__full\) \{ position: absolute; inset: 0;/);
    expect(src).toMatch(/\.fig__pic span \{ position: absolute; top: 100%; right: 0;[^}]*min-height: var\(--tap\);/);
    // the caption leaves the words their room, so they never lie on it
    expect(src).toMatch(/figcaption \{ [^}]*min-height: var\(--tap\);/);
    // the room the caption keeps for the link is as wide as the link's own words, whatever their size and spacing
    expect(src).toMatch(/figcaption::before \{ content: attr\(data-full\);[^}]*visibility: hidden;/);
    expect(src).toMatch(/@media print \{ \.fig :global\(\.fig__full\) \{ display: none; \}/);
  });

  it('an animation keeps its own controls: only the words open the still picture', async () => {
    const html = await render({ video: '/video/some.mp4', number: 2 });
    expect(html).toMatch(/<video\b/);
    expect(link(html)).toContain('data-viewer="figures"');
    expect(readSource('src/components/common/Figure.astro')).toMatch(/\.fig__pic:has\(:global\(video\)\) :global\(\.fig__full\) \{ inset: 100% 0 auto auto;/);
  });

  // An optional table of the figure's data ("표로 보기"); each column header is resolved per page language.
  const table = {
    columns: [{ ko: '열 가', en: 'Column A' }, { ko: '열 나', en: 'Column B' }, { ko: '열 다', en: 'Column C' }],
    rows: [['1', '0.5', '없음'], ['2', '−12,790.4', '3']],
  };

  it('the table of its data stands after the caption: headers in the page language, the first cell a row header, a column of numbers flush right with its heading', async () => {
    const ko = await render({ number: 2, table });
    expect(ko).toMatch(/<\/figcaption>\s*<details class="chart__table" data-screen-only[^>]*>\s*<summary class="chart__summary" id="figure-2-table"[^>]*>표로 보기<\/summary>/);
    expect(ko).toMatch(/<div class="chart__table-scroll" data-table-scroll data-label-id="figure-2-table"/);
    expect(ko).toMatch(/<table[^>]*>\s*<caption class="sr-only"[^>]*>행정동별 합계 점수 순위\.<\/caption>/); // named by the figure's caption
    const cells = [...ko.matchAll(/<(th|td)([^>]*)>([^<]*)<\/\1>/g)].map((m) => [m[3], /scope="(\w+)"/.exec(m[2]!)?.[1] ?? null, m[2]!.includes('chart__no')]);
    expect(cells).toEqual([
      ['열 가', 'col', false], ['열 나', 'col', true], ['열 다', 'col', false],
      // the first column names the rows, also where the names are numbers (a ranking); a column with one word is words
      ['1', 'row', false], ['0.5', null, true], ['없음', null, false],
      ['2', 'row', false], ['−12,790.4', null, true], ['3', null, false],
    ]);
    expect(readSource('src/components/common/FigureTable.astro')).toMatch(/\.chart__no \{[^}]*text-align: right;/);
    expect(ko).not.toContain('Column A');
    expect(ko.indexOf('</details>')).toBeLessThan(ko.indexOf('</figure>'));
    const en = await render({ lang: 'en', number: 3, table });
    expect(en).toMatch(/<th[^>]*>Column A<\/th>/);
    expect(en).toMatch(/<summary[^>]*id="figure-3-table"[^>]*>View as table<\/summary>/);
    expect(en).not.toContain('열 가');
    expect(await render({ number: 2 })).not.toMatch(/<details|chart__table/);
  });
});
