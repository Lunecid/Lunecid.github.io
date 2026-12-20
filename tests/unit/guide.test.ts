import { describe, expect, it } from 'vitest';
import { guideCount, guideLine, guidePlate, guideUpdated, guideYears, guideYearsOf } from '../../src/lib/guide';

describe('the guide plate (src/lib/guide.ts; owner 2026-11-28)', () => {
  it('guideCount: each kind with its counter, ko and en', () => {
    // owner 2026-12-20 (named change): + theses, the M.S. thesis counted apart from the papers
    const ko = (['works', 'awards', 'papers', 'theses', 'inProgress', 'planned', 'education', 'documents'] as const).map((kind) => guideCount('ko', kind, 2));
    expect(ko).toEqual(['작업 2점', '수상 2회', '논문 2편', '학위논문 2편', '진행 중 2건', '예정 2건', '학력 2건', '문서 2종']);
    const en = (['works', 'awards', 'papers', 'theses', 'inProgress', 'planned', 'education', 'documents'] as const).map((kind) => guideCount('en', kind, 2));
    expect(en).toEqual(['Works 2', 'Awards 2', 'Papers 2', 'Theses 2', 'In progress 2', 'Planned 2', 'Education 2', 'Documents 2']);
    expect(guideLine('ko', [['papers', 3], ['theses', 1]])).toBe('논문 3편 · 학위논문 1편');
    expect(guideLine('en', [['papers', 3], ['theses', 0]])).toBe('Papers 3');
  });

  it('guideLine: the parts joined with a middot; a zero count is left out; all zero is an empty line', () => {
    expect(guideLine('ko', [['works', 7], ['awards', 3]])).toBe('작업 7점 · 수상 3회');
    expect(guideLine('en', [['works', 7], ['awards', 3]])).toBe('Works 7 · Awards 3');
    expect(guideLine('ko', [['inProgress', 2], ['planned', 0]])).toBe('진행 중 2건');
    expect(guideLine('en', [['inProgress', 0], ['planned', 0]])).toBe('');
  });

  it('guidePlate: the lines in order without the empty ones', () => {
    expect(guidePlate('논문 1편', '', '마지막 업데이트 2026.11.28')).toEqual(['논문 1편', '마지막 업데이트 2026.11.28']);
    expect(guidePlate('', '')).toEqual([]);
  });

  it('guideYears: from the first start year to the last end year; one year stands alone; no dates is an error', () => {
    expect(guideYears(['2025-05', '2023-09', '2026'], ['2025-07', '2024-01', '2026'])).toBe('2023 — 2026');
    expect(guideYears(['2025-05'], ['2025-07'])).toBe('2025');
    expect(() => guideYears([], [])).toThrow(/no dates/);
  });

  it('guideYearsOf: a project counts by its period, a publication by its year', () => {
    const project = (start: string, end: string) => ({ kind: 'project' as const, entry: { data: { period: { start, end } } } });
    const pub = (year: number) => ({ kind: 'pub' as const, entry: { data: { year } } });
    expect(guideYearsOf([project('2024-03', '2024-06'), pub(2026), project('2023-09', '2024-01')])).toBe('2023 — 2026');
    expect(guideYearsOf([pub(2026)])).toBe('2026');
    expect(guideYearsOf([project('2025-05', '2025-07')])).toBe('2025');
  });

  it("guideUpdated: the footer's words and the day in the site's date format", () => {
    expect(guideUpdated('ko', '2026-11-28')).toBe('마지막 업데이트 2026.11.28');
    expect(guideUpdated('en', '2026-11-28')).toBe('Last updated Nov 28, 2026');
  });
});
