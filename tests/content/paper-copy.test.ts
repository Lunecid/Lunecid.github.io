// The paper pages' own words (src/data/copy/paper.ts) against the publications they speak about.
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paperCopy } from '../../src/data/copy/paper';
import { overallAuc } from '../../src/data/research/cog-2026';
import { tokensIn } from '../../src/lib/facts';
import { listMarkdown, readFrontmatter } from './helpers';

const LANGS = ['ko', 'en'] as const;
interface Publication {
  title: string;
  abstract: string;
  abstractKo: string;
  caseStudy?: string;
  pdf: string | null;
  format: string;
  facts: Record<string, { ko: string; en: string }>;
  thumbnail: { alt: string; altKo: string };
}
const PAPERS = Object.fromEntries(listMarkdown('src/content/publications').map((file) => [basename(file, '.md'), readFrontmatter(file) as Publication]));
const withPage = Object.keys(PAPERS).filter((id) => PAPERS[id]!.caseStudy);

describe('paper page copy', () => {
  it('every paper with a page has its words in both languages, and no other paper has any', () => {
    expect(withPage).toHaveLength(4);
    for (const lang of LANGS) {
      expect(Object.keys(paperCopy[lang].papers).sort(), lang).toEqual([...withPage].sort());
      for (const [id, words] of Object.entries(paperCopy[lang].papers)) for (const text of [words.caption, words.say]) expect(text, `${lang} ${id}`).not.toBe('');
    }
  });

  it('every figure at the top is numbered by its paper, the same in both languages', () => {
    for (const id of withPage) {
      const { alt, altKo } = PAPERS[id]!.thumbnail;
      const number = /그림 (\d+(?:\.\d+)?)/.exec(altKo)?.[1];
      expect(number, id).toBeDefined();
      expect(alt, id).toContain(`Figure ${number} `);
    }
  });

  it('the method and the result are told where there is a result chart, with the paper’s own best score', () => {
    const paper = PAPERS['cog-2026-engagement']!;
    expect(paper.facts.bestAuc!.ko).toBe(overallAuc[0]!.auc.toFixed(3));
    expect(paper.abstract).toContain(`${overallAuc[0]!.model} achieve the strongest result, with AUC ${paper.facts.bestAuc!.en}`);
    for (const lang of LANGS) {
      const told = Object.entries(paperCopy[lang].papers).filter(([, words]) => words.how ?? words.found);
      expect(told.map(([id]) => id), lang).toEqual(['cog-2026-engagement']);
      const { how, found } = told[0]![1];
      expect(tokensIn(`${how} ${found}`).sort(), lang).toEqual([lang === 'ko' ? 'case.snapshot-adj' : 'case.snapshot-every', 'pub.cog-2026-engagement.fact.bestAuc']);
    }
  });

  it('the thesis has no text to download and its page never speaks of a file', () => {
    const thesis = PAPERS['ms-thesis-engagement-value']!;
    expect([thesis.format, thesis.pdf]).toEqual(['Thesis', null]);
    for (const lang of LANGS) expect(Object.values(paperCopy[lang].papers['ms-thesis-engagement-value']!).join(' ')).not.toMatch(/PDF|인준|approval/i);
  });
});
