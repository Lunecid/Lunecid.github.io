// What the growth pictures make of the model before they draw it (src/lib/growth-view.ts): the years on real months, the
// short period, whose part is whose, and where a project's own page is.
import { describe, expect, it } from 'vitest';
import type { GrowthLevel } from '../../src/data/growth';
import { buildGrowth, type GrowthStep } from '../../src/lib/growth';
import { factLine, logPlace, othersPart, shortPeriod, wonLine, workHref, yearsPicture } from '../../src/lib/growth-view';
import { loadGrowthInputs } from '../helpers/growth-inputs';

const model = { ko: buildGrowth(loadGrowthInputs('ko'), 'ko'), en: buildGrowth(loadGrowthInputs('en'), 'en') };
const step = (lang: 'ko' | 'en', id: string): GrowthStep => model[lang].steps.find((s) => s.id === id)!;
/** A step with only what the picture of the years reads. */
const span = (start: string, end: string, level: GrowthLevel): GrowthStep => ({ start, end, role: { level } }) as GrowthStep;

describe('growth-view: the picture of the years', () => {
  it('a plane starts at its month and is as wide as it lasted; the widest role so far only grows', () => {
    const { months, lanes, works, stair, years } = yearsPicture(model.ko.steps);
    expect(months).toBe(38); // September 2023 to October 2026, both in
    expect(works.map((work) => [work.step.id, work.from, work.len])).toEqual([
      ['seoul-apartment-automl', 0, 5], ['kickick-park', 4, 3], ['kbo-attendance', 18, 4], ['school-zone-blindspots', 20, 3],
      ['youth-startup-location', 20, 7], ['lg-aimers-7', 23, 1], ['cog-2026-engagement', 29, 8], ['sac-2027-evaluation-units', 30, 8],
    ]);
    expect(stair).toEqual([{ from: 0, level: 2 }, { from: 20, level: 3 }, { from: 29, level: 4 }]);
    expect(works.map((work) => work.top)).toEqual([2, 2, 2, 3, 3, 3, 4, 4]);
    expect(lanes).toBe(2);
    expect(years).toEqual([{ year: '2023', from: 0, len: 4 }, { year: '2024', from: 4, len: 12 }, { year: '2025', from: 16, len: 12 }, { year: '2026', from: 28, len: 10 }]);
  });

  it('projects of one level that run at the same time stack; one that starts after another ended takes its place', () => {
    const { works, lanes } = yearsPicture([span('2024-01', '2024-06', 1), span('2024-03', '2024-04', 1), span('2024-04', '2024-09', 2), span('2024-04', '2024-08', 1), span('2024-07', '2024-07', 1)]);
    expect(works.map((work) => work.lane)).toEqual([0, 1, 0, 2, 0]);
    expect(lanes).toBe(3);
    for (const { works: real } of [yearsPicture(model.ko.steps)]) {
      for (const [i, a] of real.entries()) {
        for (const b of real.slice(i + 1)) {
          const together = a.step.role.level === b.step.role.level && a.from < b.from + b.len && b.from < a.from + a.len;
          expect(together && a.lane === b.lane, `${a.step.id} over ${b.step.id}`).toBe(false);
        }
      }
    }
  });

  it('a name stands after its plane while there is room for it, else before it, and never across the edge of its step', () => {
    const { works, months, stair } = yearsPicture(model.en.steps);
    for (const { step: { id, role }, from, len, name } of works) {
      if (name.side === 'after') {
        expect(name.at, id).toBe(from + len);
        expect(months - name.at, id).toBeGreaterThanOrEqual(12);
      } else {
        expect(name.at, id).toBeLessThanOrEqual(from);
        const edge = stair.find((rise) => rise.level === role.level)?.from;
        if (edge !== undefined && from - edge <= 2) expect(name.at, id).toBe(edge);
      }
    }
    expect(works.filter((work) => work.name.side === 'before').map((work) => work.step.id)).toEqual(['youth-startup-location', 'cog-2026-engagement', 'sac-2027-evaluation-units']);
  });
});

describe('growth-view: words', () => {
  it('a short period names its year once, one month stays a month, and a span over two years stays whole', () => {
    const plain = (lang: 'ko' | 'en', id: string) => shortPeriod(step(lang, id), lang).replaceAll('\u00a0', ' ');
    expect(plain('ko', 'kickick-park')).toBe('2024.01–03');
    expect(plain('en', 'kickick-park')).toBe('Jan–Mar 2024');
    expect(plain('ko', 'lg-aimers-7')).toBe('2025.08');
    expect(plain('en', 'lg-aimers-7')).toBe('Aug 2025');
    expect(plain('ko', 'seoul-apartment-automl')).toBe('2023.09–2024.01');
    expect(plain('en', 'seoul-apartment-automl')).toBe('Sep 2023–Jan 2024');
    for (const s of model.en.steps) expect(shortPeriod(s, 'en'), s.id).not.toContain(' ');
  });

  it('the others’ part: what was theirs, with their tools in brackets, or a line of its own; nothing when all was mine', () => {
    const said = (id: string) => {
      const part = othersPart(step('ko', id));
      return part && [part.label, part.text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '')];
    };
    expect(said('seoul-apartment-automl')).toEqual(['팀원 담당', 'AutoML 모델 선택']);
    expect(said('kickick-park')).toEqual(['팀원 담당', '주차 판정 모델 (YOLOv8 · PyTorch)']);
    expect(said('kbo-attendance')).toEqual(['팀 작업', '구단 성적과 관중 수의 통계 검정']);
    expect(said('cog-2026-engagement')).toEqual(['공저자', '권준호 교수']);
    expect(said('school-zone-blindspots')).toBeNull();
    expect(said('lg-aimers-7')).toBeNull();
  });

  it('a line of facts turns after a middot, never before one or inside a name; an empty fact leaves no middot behind', () => {
    expect(factLine('IEEE CoG 2026', null, '제1저자 · 지도교수 공동연구')).toBe('IEEE CoG 2026\u00a0· 제1저자\u00a0· 지도교수 공동연구');
    expect(factLine('데이터·모델', undefined, '')).toBe('데이터\u2060·모델');
    expect(factLine('scikit-learn', 'LightGBM')).toBe('scikit-\u2060learn\u00a0· LightGBM');
    expect(factLine(null)).toBe('');
  });

  it('what a step earned, in the short form: the venue is one word, a rank and its share are two parts', () => {
    expect(wonLine(step('ko', 'cog-2026-engagement'))).toBe('IEEE\u00a0CoG\u00a02026 구두 발표');
    expect(wonLine(step('ko', 'school-zone-blindspots'))).toBe('최우수상');
    expect(wonLine(step('ko', 'lg-aimers-7'))).toBe('817팀\u00a0중\u00a032위\u00a0· 상위\u00a04%');
    expect(wonLine(step('ko', 'kbo-attendance'))).toBe('');
  });

  it('a work leads to its own page in the version it stands in; the Seoul project has none', () => {
    expect(workHref('kickick-park', { lang: 'ko', variant: 'game' })).toBe('/game/projects/kickick-park/');
    expect(workHref('lg-aimers-7', { lang: 'en', variant: 'data' })).toBe('/en/data/projects/resort-menu-demand/');
    expect(workHref('sac-2027-evaluation-units', { lang: 'ko', variant: 'data' })).toBe('/data/research/sac-2027-evaluation-units/');
    expect(workHref('seoul-apartment-automl', { lang: 'ko', variant: 'game' })).toBeUndefined();
    expect(workHref('nothing', { lang: 'ko', variant: 'game' })).toBeUndefined();
  });

  it('a log axis: equal factors are equal ways', () => {
    expect(logPlace(1e4, [4, 6])).toBe(0);
    expect(logPlace(1e5, [4, 6])).toBeCloseTo(0.5);
    expect(logPlace(1e6, [4, 6])).toBe(1);
  });
});
