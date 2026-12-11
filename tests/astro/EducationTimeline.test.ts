import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import EducationLineup from '../../src/components/records/EducationLineup.astro';
import EducationTimeline from '../../src/components/records/EducationTimeline.astro';
import { resumeSchema } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { educationSteps } from '../../src/lib/records';
import { renderAstro } from './helpers';

const resume = resumeSchema.parse(parseYamlDocument(readFileSync(resolve(process.cwd(), 'src/data/resume.yaml'), 'utf8'), 'resume'));
const render = (lang: Lang, variant: 'game' | 'data' = 'game') => renderAstro(EducationTimeline, { props: { variant, lang, steps: educationSteps(resume, lang) } });
/** The steps' ids in document order. */
const order = (html: string): string[] => [...html.matchAll(/data-education="([^"]+)"/g)].map((m) => m[1] ?? '');

// Named change (owner 2026-12-10: "학교들 아이콘을 나타내고 라인업"): the education rows became a lineup of the schools,
// each step with its school's official mark; every fact of the rows stays. Named change (owner 2026-12-11: "학력은
// 이전버전처럼 위에서 아래로 내려가는 방식이 나은데?"): top to bottom at every width, newest first as the former rows were,
// the GIST Ph.D. admission on top.
describe('EducationTimeline.astro (the education lineup)', () => {
  it('BACKGROUND heading; the admission first, then the degrees newest first; GPA, expected graduation and the incoming period', async () => {
    const ko = await render('ko');
    expect(ko).toMatch(/<section(?=[^>]*\bid="education")[^>]*>/);
    // owner 2026-11-28 (named): the education caption is BACKGROUND; QUEST LOG names the growth timeline only
    expect(ko).toContain('BACKGROUND');
    expect(ko).not.toContain('QUEST LOG');
    expect(ko).toMatch(/<h2[^>]*>학력<\/h2>/);
    expect(order(ko)).toEqual(['phd-gist', 'ms-pnu', 'bs-pnu']);
    expect(ko).toMatch(/<ol class="lineup lineup--game lineup--full" role="list"[^>]*>/);
    expect(ko).not.toMatch(/<ol class="lineup[^>]*style=/); // owner 2026-12-11: no --steps column count, the steps stack
    expect(ko).toContain('4.1/4.5');
    expect(ko).toContain('3.18/4.5');
    expect(ko).toContain('2025.03 – 2027.02 (졸업 예정)');
    expect(ko.match(/졸업 예정/g)).toHaveLength(1);
    expect(ko).toContain('2027.03 – (입학 예정)');
    expect(ko).toMatch(/<h3 class="lineup__school"[^>]*>광주과학기술원\(GIST\)<\/h3>/);
    expect(ko).toContain('AI학과 박사과정');
    // the admission has no GPA: two GPA lines for three steps
    expect(ko.match(/학점 <span class="tnum"/g)).toHaveLength(2);
    expect([...ko.matchAll(/data-state="([^"]+)"/g)].map((m) => m[1])).toEqual(['incoming', 'current', 'done']);
    const en = await render('en');
    expect(en).toContain('Mar 2025 – Feb 2027 (expected)');
    expect(en).toContain('Mar 2027 – (incoming)');
    expect(en).toContain('M.S. in Data Science');
    expect(en).toContain('Ph.D. program, Department of AI');
    expect(en).toMatch(/GPA\s*<span[^>]*>4\.1\/4\.5<\/span>/);
  });

  it('each step shows its school mark: decorative (alt="" beside the name), its own proportions, the official files', async () => {
    const ko = await render('ko');
    const imgs = [...ko.matchAll(/<span class="lineup__mark"[^>]*><img src="([^"]+)" alt="" width="(\d+)" height="48"/g)];
    expect(imgs).toHaveLength(3);
    expect(imgs.map((m) => /pnu|gist/.exec(m[1] ?? '')?.[0])).toEqual(['gist', 'pnu', 'pnu']);
    expect(imgs.map((m) => Number(m[2]))).toEqual([51, 49, 49]); // 48 × the viewBox aspect (253.48/236.44, 181.96/176.92)
    expect(ko).not.toMatch(/<img[^>]*alt="[^"]+"[^>]*lineup|lineup__mark"[^>]*><img[^>]*alt="[^"]/);
  });

  it('shows the lab link and the thesis line only where they exist, each under its term', async () => {
    const ko = await render('ko');
    const labs = [resume.education.filter((e) => e.lab).length, resume.admission ? 1 : 0].reduce((a, b) => a + b, 0);
    expect(ko.match(/<span class="lineup__k"[^>]*>연구실<\/span>/g)).toHaveLength(labs);
    expect(ko.match(/<span class="lineup__k"[^>]*>학위논문<\/span>/g)).toHaveLength(resume.education.filter((e) => e.thesis).length);
    expect(ko).toMatch(/<a[^>]*href="https:\/\/datalab\.pusan\.ac\.kr\/datalab\/index\.do"[^>]*>데이터사이언스연구실\(DataLab\) · 지도교수 권준호<\/a>/);
    expect(ko).toMatch(/<a[^>]*href="https:\/\/cilab\.gist\.ac\.kr\/hp\/"[^>]*>CILab\(Cognition &amp; Intelligence Lab\) · 김경중 교수 연구실<\/a>/);
  });

  it('the general version: the same steps in the editorial tone (lab links keep the 44px .hit box), no HUD classes', async () => {
    const html = await render('ko', 'data');
    expect(html).toMatch(/<section id="education" class="rec ed-sec"/);
    expect(html).toMatch(/<ol class="lineup lineup--data lineup--full"/);
    expect(order(html)).toEqual(['phd-gist', 'ms-pnu', 'bs-pnu']);
    expect(html.match(/<a class="hit" href=/g)).toHaveLength(2);
    expect(html).not.toMatch(/(?<![\w-])(read-sec|lh-rows|timeline__)/);
  });

  it('compact mode (home #hello): the mark, the school, the degree and the period; no GPA, lab or thesis', async () => {
    const html = await renderAstro(EducationLineup, { props: { variant: 'game', lang: 'ko', steps: educationSteps(resume, 'ko'), mode: 'compact' } });
    expect(html).toMatch(/<ol class="lineup lineup--game lineup--compact"/);
    expect(order(html)).toEqual(['phd-gist', 'ms-pnu', 'bs-pnu']);
    expect(html).not.toMatch(/<h[34]|lineup__meta|학점/);
    expect(html).toMatch(/<p class="lineup__school"[^>]*>부산대학교<\/p>\s*<p class="lineup__degree"[^>]*>나노메카트로닉스공학과 학사<\/p>\s*<p class="lineup__when tnum"[^>]*>2017\.02 – 2025\.02<\/p>/);
  });

  it('the stylesheet: the period keeps tabular-nums, the admission frame and the rule out of it are dashed, stacked at every width', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/components/records/EducationLineup.astro'), 'utf8').replace(/\s+/g, ' ');
    expect(src).toMatch(/\.lineup__when \{[^}]*font-variant-numeric: tabular-nums/);
    expect(src).toMatch(/\.lineup__step--incoming \.lineup__mark \{[^}]*border-style: dashed/);
    // the dashed override matches the base rule's specificity (0,2,1) and comes after it
    expect(src).toMatch(/\.lineup__step--incoming:not\(:last-child\)::after \{ border-left-style: dashed; \}/);
    // owner 2026-12-11: no side-by-side row at any width; the one rule runs down from mark to mark
    expect(src).not.toMatch(/grid-template-columns: repeat\(|--steps|border-top: 2px/);
    expect(src).toMatch(/\.lineup__step:not\(:last-child\)::after \{[^}]*border-left: 2px solid var\(--lineup-rule\)/);
    // the marks sit on white (GIST: no background colour under the mark)
    expect(src).toMatch(/\.lineup__mark \{[^}]*background: #fff/);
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
