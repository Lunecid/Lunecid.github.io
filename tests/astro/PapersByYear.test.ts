import { describe, expect, it } from 'vitest';
import PapersByYear from '../../src/components/research/PapersByYear.astro';
import thumb from '../../src/assets/research/cog-2026/label-horizon.webp';
import type { PaperCardData } from '../../src/lib/publications';
import { renderAstro } from './helpers';

const paper = (id: string, year: number): PaperCardData => ({
  id, year, href: `/data/research/${id}/`, caseId: null, title: `Title of ${id}`, titleGloss: null, authors: [{ name: 'Seongeun Baek', me: true }],
  venue: 'A Venue', venueShort: 'AV', oral: false, tldr: '한 줄 요약입니다.', abstract: '초록입니다.', abstractLang: 'ko', bibtex: `@misc{${id}}`,
  pdf: null, doi: null, code: null, statusNote: null, thumb, thumbAlt: '논문 그림',
});

describe('PapersByYear.astro: every paper, a row a year', () => {
  it('years newest first as headings, each over its own papers in the order they came', async () => {
    const html = await renderAstro(PapersByYear, { props: { lang: 'ko', papers: [paper('a', 2026), paper('b', 2027), paper('c', 2026)] } });
    const headings = [...html.matchAll(/<h([34])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => `h${m[1]} ${m[2]!.replace(/<[^>]+>/g, '').trim()}`);
    expect(headings).toEqual(['h3 2027', 'h4 Title of b', 'h3 2026', 'h4 Title of a', 'h4 Title of c']);
    expect(html.match(/<li class="sect board__row"/g)).toHaveLength(2);
    expect(html.match(/<article\b/g)).toHaveLength(3);
  });
});
