import { describe, expect, it } from 'vitest';
import DateLine from '../../src/components/records/DateLine.astro';
import RecordRow from '../../src/components/records/RecordRow.astro';
import { renderAstro } from './helpers';

describe('RecordRow.astro', () => {
  it('when, then what; a single day is a machine-readable date, a period is text', async () => {
    const day = await renderAstro(RecordRow, { props: { when: '2025.07.11', iso: '2025-07-11', 'data-award': 'x' }, slots: { default: '<h3>상</h3>' } });
    expect(day).toMatch(/<li class="rr" data-award="x"[^>]*>\s*<p class="rr__when num"[^>]*><time datetime="2025-07-11"[^>]*>2025\.07\.11<\/time><\/p>\s*<div class="rr__what"[^>]*><h3>상<\/h3><\/div>\s*<\/li>/);
    const period = await renderAstro(RecordRow, { props: { when: '2025.05 – 2025.07' }, slots: { default: 'x' } });
    expect(period).toMatch(/<p class="rr__when num"[^>]*>2025\.05 – 2025\.07<\/p>/);
    expect(period).not.toContain('<time');
  });
});

describe('DateLine.astro', () => {
  const wordsOf = async (text: string) => [...(await renderAstro(DateLine, { props: { text } })).matchAll(/<span class="word"[^>]*>([^<]+)<\/span>/g)].map((m) => m[1]);

  it('sets the Korean words of a date in the text face and leaves the digits in the number face', async () => {
    expect(await wordsOf('2025.03 – 2027.02 (졸업 예정)')).toEqual(['(졸업 예정)']);
    expect(await wordsOf('2026.12.15까지 유효')).toEqual(['까지 유효']);
    expect(await wordsOf('Mar 2025 – Feb 2027 (expected)')).toEqual([]);
  });

  it('keeps the text as it was', async () => {
    const html = await renderAstro(DateLine, { props: { text: '2027.03 – (입학 예정)' } });
    expect(html.replace(/<[^>]+>/g, '')).toBe('2027.03 – (입학 예정)');
  });
});
