// The research page's own words (src/data/copy/research.ts) against the data they speak about.
import { describe, expect, it } from 'vitest';
import { researchCopy } from '../../src/data/copy/research';
import { overallAuc } from '../../src/data/research/cog-2026';
import { listMarkdown, readFrontmatter } from './helpers';

const LANGS = ['ko', 'en'] as const;

describe('research page copy', () => {
  it('the count line counts the papers and names the one thesis', () => {
    const formats = listMarkdown('src/content/publications').map((file) => (readFrontmatter(file) as { format: string }).format);
    expect(formats.filter((format) => format === 'Thesis')).toHaveLength(1);
    for (const lang of LANGS) expect(researchCopy[lang].count.match(/%n/g), lang).toHaveLength(1);
  });

  it('the colours of the AUC chart: red is the best model, yellow the other one on its input, blue the rest', () => {
    const [top, ...rest] = overallAuc;
    expect([top!.model, top!.group, top!.highlight]).toEqual(['LightGBM', 'tabular', true]);
    expect(rest.filter((row) => row.highlight)).toEqual([]);
    expect(rest.filter((row) => row.group === 'tabular').map((row) => row.model)).toEqual(['MLP']);
    for (const lang of LANGS) {
      for (const words of ['LightGBM', 'MLP', top!.view[lang]]) expect(researchCopy[lang].colours).toContain(words);
    }
  });
});
