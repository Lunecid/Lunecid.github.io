import { describe, expect, it } from 'vitest';
import { awardStickerText, glue, glueDate, hasProjectPage, makers, middotLine, projectSlug, unbrokenDots, yearSpan } from '../../src/lib/projects';

const NBSP = '\u00a0';
const WJ = '\u2060';

describe('project helpers', () => {
  it('projectSlug strips the locale', () => {
    expect(projectSlug({ id: 'ko/kickick-park' })).toBe('kickick-park');
    expect(projectSlug({ id: 'en/kickick-park' })).toBe('kickick-park');
    expect(() => projectSlug({ id: 'kickick-park' })).toThrow(/locale folder/);
  });

  it('a project of status card has no page of its own', () => {
    expect(hasProjectPage({ status: 'card' })).toBe(false);
    expect(hasProjectPage({ status: 'published' })).toBe(true);
  });

  it('a work is dated by its years, an award named without its parenthesis', () => {
    expect(yearSpan('2025-05', '2025-07')).toBe('2025');
    expect(yearSpan('2023-09', '2024-01')).toBe('2023–2024');
    expect(awardStickerText('최우수상(부산광역시장상)')).toBe('최우수상');
    expect(awardStickerText('Top Excellence Award (Mayor of Busan Award)')).toBe('Top Excellence Award');
    expect(awardStickerText('장려상')).toBe('장려상');
  });

  it('makers: the owner and how many others were in the team, as a museum label says it', () => {
    expect(makers('4인 팀', '백성은', 'ko')).toBe('백성은 외 3인');
    expect(makers('Team of 4', 'Seongeun Baek', 'en')).toBe('Seongeun Baek and 3 others');
    expect(makers('Team of 2', 'Seongeun Baek', 'en')).toBe('Seongeun Baek and 1 other');
    expect(makers('1인', '백성은', 'ko')).toBe('백성은');
    expect(makers('개인', '백성은', 'ko')).toBe('백성은');
  });
});

describe('lines that turn only where they may', () => {
  it('a line of parts wraps after a middot, never before one; empty parts leave no middot behind', () => {
    expect(middotLine(['a b', '', 'c'])).toBe(`a b${NBSP}· c`);
    expect(middotLine([])).toBe('');
    expect(glue('IEEE CoG 2026')).toBe(`IEEE${NBSP}CoG${NBSP}2026`);
    expect(unbrokenDots('데이터·XGBoost·히트맵')).toBe(`데이터${WJ}·XGBoost${WJ}·히트맵`);
    expect(unbrokenDots('a · b')).toBe('a · b');
  });

  it('a date or a span within a month is one unit; a span across months may turn after its dash', () => {
    expect(glueDate('Sep 1–4, 2026')).toBe(`Sep${NBSP}1–${WJ}4,${NBSP}2026`);
    expect(glueDate('2026.08.30 – 2026.09.02')).toBe(`2026.08.30${NBSP}– 2026.09.02`);
  });
});
