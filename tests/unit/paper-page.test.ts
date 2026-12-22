import { describe, expect, it } from 'vitest';
import { paperCopy } from '../../src/data/copy/paper';
import { abstractsOf, affiliationLines, authorsLine, figureNumber, titleLines } from '../../src/lib/paper-page';
import type { PaperPageData } from '../../src/lib/publications';

/** Without the no-break spaces that keep names and dates in one piece. */
const plain = (text: string) => text.replaceAll('\u00A0', ' ');
const BAEK = { name: 'Seongeun Baek', nameKo: '백성은' };
const KWON = { name: 'Joonho Kwon', nameKo: '권준호' };

describe('the authors of a paper', () => {
  it('carry their role: the first author and the advisor', () => {
    expect(plain(authorsLine([BAEK, KWON], '권준호 교수', 'ko', paperCopy.ko.roles))).toBe('백성은(제1저자) · 권준호(지도교수)');
    expect(plain(authorsLine([BAEK, KWON], 'Prof. Joonho Kwon', 'en', paperCopy.en.roles))).toBe('Seongeun Baek (first author) · Joonho Kwon (advisor)');
  });
  it('a co-author who is not the advisor has no role; the one author of a thesis needs none', () => {
    expect(plain(authorsLine([BAEK, { name: 'A Colleague' }], '권준호 교수', 'ko', paperCopy.ko.roles))).toBe('백성은(제1저자) · A Colleague');
    expect(authorsLine([BAEK], '권준호 교수', 'ko', paperCopy.ko.roles)).toBe('백성은');
  });
  it('share one affiliation line when it is the same, else have one each', () => {
    const at = (name: string, ...affiliation: string[]) => ({ name, me: false, affiliation });
    expect(affiliationLines([at('A', 'School', 'University'), at('B', 'School', 'University')])).toEqual(['School, University']);
    expect(affiliationLines([at('A', 'Major', 'University'), at('B', 'Department', 'University')])).toEqual(['A: Major, University', 'B: Department, University']);
  });
});

describe('the short title', () => {
  it('turns at its colon and never at a hyphen; nothing else changes', () => {
    expect(titleLines('석사 학위논문: 교전 가치의 정의와 예측')).toBe('석사 학위논문: 교전\u00A0가치의 정의와 예측');
    expect(titleLines('Evaluation units in battle-royale elimination')).toBe('Evaluation units in battle-\u2060royale elimination');
    expect(titleLines('M.S. thesis: defining and predicting')).toBe('M.S. thesis: defining and predicting');
  });
});

describe('the figure and the abstracts', () => {
  it('the figure keeps the number the paper gives it', () => {
    expect(figureNumber('논문 그림 1. 위: 킬 사건과 60초 타임라인')).toBe(1);
    expect(figureNumber('Figure 1.2 of the thesis (labels in Korean)')).toBe(1.2);
    expect(figureNumber('A picture without a number')).toBeNull();
  });
  it('the paper’s own language comes first; only the English original is an anchor', () => {
    const paper = { abstract: 'One.\n\nTwo.', abstractKo: '하나.\n\n둘.', koreanFirst: false } as PaperPageData;
    const told = (p: PaperPageData, lang: 'ko' | 'en') => abstractsOf(p, paperCopy[lang], lang).map((a) => [a.title, a.lang, a.id, a.text.length]);
    expect(told(paper, 'ko')).toEqual([['초록', 'en', 'abstract', 2], ['국문 초록', 'ko', undefined, 2]]);
    expect(told({ ...paper, koreanFirst: true }, 'ko')).toEqual([['국문 초록', 'ko', undefined, 2], ['영문 초록', 'en', 'abstract', 2]]);
    expect(told({ ...paper, abstractKo: null }, 'en')).toEqual([['Abstract', 'en', 'abstract', 2]]);
  });
});
