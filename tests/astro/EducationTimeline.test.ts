import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import EducationTimeline from '../../src/components/records/EducationTimeline.astro';
import { resumeSchema } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { educationSteps } from '../../src/lib/records';
import { renderAstro } from './helpers';

const resume = resumeSchema.parse(parseYamlDocument(readFileSync(resolve(process.cwd(), 'src/data/resume.yaml'), 'utf8'), 'resume'));
const render = (lang: Lang, thesisHref: string | null = '/game/research/ms-thesis-engagement-value/') =>
  renderAstro(EducationTimeline, { props: { lang, steps: educationSteps(resume, lang), thesisHref } });
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const stepOf = (html: string, id: string): string => new RegExp(`<li data-education="${id}"[\\s\\S]*?</li>`).exec(html)?.[0] ?? '';
/** What a step says beside its terms (학점, 연구실, 학위논문). */
const factsOf = (step: string): Record<string, string> => Object.fromEntries([...step.matchAll(/<dt[^>]*>([^<]+)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => [m[1], read(m[2]!)]));

// owner 2026-12-10: "학교들 아이콘을 나타내고 라인업"; owner 2026-12-11: "학력은 이전버전처럼 위에서 아래로 내려가는 방식이
// 나은데?": the schools with their symbols, from top to bottom, newest first, the admission on top.
describe('EducationTimeline.astro', () => {
  it('the admission first, then the degrees newest first, each with its period and degree', async () => {
    const ko = await render('ko');
    expect(ko).toMatch(/<ol class="edu" role="list"/);
    expect([...ko.matchAll(/data-education="([^"]+)" data-state="([^"]+)"/g)].map((m) => [m[1], m[2]])).toEqual([['phd-gist', 'incoming'], ['ms-pnu', 'current'], ['bs-pnu', 'done']]);
    const lines = (html: string) => ['phd-gist', 'ms-pnu', 'bs-pnu'].map((id) => read(stepOf(html, id).split('<dl')[0]!));
    expect(lines(ko)).toEqual([
      '2027.03 – (입학 예정) 광주과학기술원(GIST) AI학과 박사과정',
      '2025.03 – 2027.02 (졸업 예정) 부산대학교 데이터사이언스전문대학원 데이터사이언스학과 석사과정',
      '2017.02 – 2025.02 부산대학교 나노메카트로닉스공학과 학사',
    ]);
    expect(lines(await render('en')).map((line) => line.split(' ').slice(0, 5).join(' '))).toEqual(['Mar 2027 – (incoming) Gwangju', 'Mar 2025 – Feb 2027', 'Feb 2017 – Feb 2025']);
  });

  it('grade, lab and thesis under their terms, and only where there is one', async () => {
    const ko = await render('ko');
    expect(factsOf(stepOf(ko, 'phd-gist'))).toEqual({ 연구실: 'CILab(Cognition & Intelligence Lab) · 김경중 교수 연구실' });
    expect(factsOf(stepOf(ko, 'ms-pnu'))).toEqual({ 학점: '4.1/4.5', 연구실: '데이터사이언스연구실(DataLab) · 지도교수 권준호', 학위논문: resume.education.find((e) => e.id === 'ms-pnu')!.thesis!.ko });
    expect(factsOf(stepOf(ko, 'bs-pnu'))).toEqual({ 학점: '3.18/4.5' });
    expect(factsOf(stepOf(await render('en'), 'ms-pnu'))).toMatchObject({ GPA: '4.1/4.5', Lab: 'Data Science Lab (DataLab) · Advisor Prof. Joonho Kwon' });
  });

  it('a lab leads to its own site, the thesis to its page here (plain words without one)', async () => {
    const hrefs = (html: string) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    const labs = ['https://cilab.gist.ac.kr/hp/', 'https://datalab.pusan.ac.kr/datalab/index.do'];
    expect(hrefs(await render('ko'))).toEqual([...labs, '/game/research/ms-thesis-engagement-value/']);
    const without = await render('ko', null);
    expect(hrefs(without)).toEqual(labs);
    expect(factsOf(stepOf(without, 'ms-pnu'))['학위논문']).toContain('2026년 12월 인준');
  });

  it("each step shows its school's own symbol: decorative beside the name, in its own proportions", async () => {
    const marks = [...(await render('ko')).matchAll(/<img src="([^"]+)" alt="" width="(\d+)" height="44"/g)];
    expect(marks.map((m) => /pnu|gist/.exec(m[1]!)?.[0])).toEqual(['gist', 'pnu', 'pnu']);
    expect(marks.map((m) => Number(m[2]))).toEqual([47, 45, 45]); // 44 × the viewBox aspect (253.48/236.44, 181.96/176.92)
  });
});

describe('the school marks (src/assets/emblems)', () => {
  // src/data/emblems.ts: the schools' own vector files converted with poppler and cropped through the viewBox
  const SHA256 = {
    pnu: 'abdeb35ffea39508501f2e4ba540b67b6337ce0e5ef43ced5fa8a59aed13146e',
    gist: '44f663161b3606ca2b41647d37730dcb6d1d0e3a5aeb347c9d6ce37893ad8628',
  };
  for (const [id, sha] of Object.entries(SHA256)) {
    it(`${id}.svg is the committed conversion: filled paths only, no script, link, image or text`, () => {
      const bytes = readFileSync(resolve(process.cwd(), `src/assets/emblems/${id}.svg`));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(sha);
      const svg = bytes.toString('utf8');
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]+">/);
      expect(svg).not.toMatch(/<(script|image|text|use|style|a)\b|xlink:href|on[a-z]+=|url\(/i);
      expect([...svg.matchAll(/<(\w+)/g)].map((m) => m[1]).filter((tag) => tag !== 'svg' && tag !== 'path')).toEqual([]);
    });
  }
});
