import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { awardSchema, resumeSchema, type ResumeData } from '../../src/content/schemas';
import { parseYamlDocument, parseYamlList } from '../../src/content/yaml-loader';
import { AWARD_LEVEL_MEDAL } from '../../src/data/award-levels';
import {
  activityDate,
  awardItems,
  credentialItems,
  educationSteps,
  evidenceHref,
  evidenceLabel,
  isExpired,
  metaSegments,
  projectSummaryItems,
  skillGroups,
  todayIso,
  visibleOnRecords,
} from '../../src/lib/records';
import { PROJECT_SLUGS } from '../../src/lib/routes';
import { CERTIFICATE_IDS } from '../../src/types';

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), 'utf8');
const resume = resumeSchema.parse(parseYamlDocument(read('src/data/resume.yaml'), 'resume'));
const awards = parseYamlList(read('src/data/awards.yaml')).map((item) => awardSchema.parse(item));

// Explicit language fixture so the expiry logic does not depend on Task 0 Q21c.
const LANGUAGES: ResumeData['languages'] = [
  { id: 'korean', name: { ko: '한국어', en: 'Korean' }, level: { ko: '모국어', en: 'Native' }, records: false, pdf: { ko: false, en: true, academic: true } },
  {
    id: 'toeic',
    name: { ko: 'TOEIC', en: 'TOEIC' },
    level: { ko: '775점', en: '775' },
    date: '2024-12-15',
    validUntil: '2026-12-15',
    onExpire: 'mark',
    records: true,
    pdf: { ko: true, en: true, academic: true },
  },
];

describe('records helpers', () => {
  it('isExpired is false on validUntil and true the day after', () => {
    expect(isExpired('2026-12-15', '2026-12-15')).toBe(false);
    expect(isExpired('2026-12-15', '2026-12-16')).toBe(true);
    expect(isExpired('2026-12-15', '2026-11-30')).toBe(false);
    expect(isExpired(undefined, '2099-01-01')).toBe(false);
  });

  it('visibleOnRecords drops records:false', () => {
    const items = [{ id: 'a', records: false }, { id: 'b', records: true }, { id: 'c' }];
    expect(visibleOnRecords(items).map((item) => item.id)).toEqual(['b', 'c']);
    expect(visibleOnRecords(LANGUAGES).map((item) => item.id)).toEqual(['toeic']);
  });

  it('evidenceHref localizes project and research links', () => {
    expect(evidenceHref('project', 'kickick-park', { lang: 'ko', variant: 'game' })).toBe('/game/projects/kickick-park/');
    expect(evidenceHref('project', 'kickick-park', { lang: 'en', variant: 'game' })).toBe('/en/game/projects/kickick-park/');
    expect(evidenceHref('research', 'cog-2026-engagement', { lang: 'ko', variant: 'game' })).toBe('/game/research/cog-2026-engagement/');
    expect(evidenceHref('research', 'cog-2026-engagement', { lang: 'en', variant: 'game' })).toBe('/en/game/research/cog-2026-engagement/');
  });

  it('evidenceLabel uses the project title or the paper short title per language', () => {
    const ko = { projects: { 'kickick-park': '킥킥파크' }, stories: { 'cog-2026-engagement': '리그 오브 레전드 교전 결과 예측' } };
    const en = { projects: { 'kickick-park': 'KickKick Park' }, stories: { 'cog-2026-engagement': 'Predicting League of Legends engagement outcomes' } };
    expect(evidenceLabel('project', 'kickick-park', 'ko', ko)).toBe('킥킥파크');
    expect(evidenceLabel('project', 'kickick-park', 'en', en)).toBe('KickKick Park');
    expect(evidenceLabel('research', 'cog-2026-engagement', 'en', en)).toBe('Predicting League of Legends engagement outcomes');
    expect(() => evidenceLabel('project', 'missing', 'ko', ko)).toThrow('records: no title for project "missing" (ko)');
    // The kind picks the map: a project id is never looked up among the stories.
    expect(() => evidenceLabel('research', 'kickick-park', 'ko', ko)).toThrow(/no title for research "kickick-park"/);
  });

  it('projectSummaryItems keeps resume.yaml order, localizes hrefs and throws on an unknown ref', () => {
    const projects = [
      { id: 'ko/school-zone-blindspots', data: { title: '베타', summary: '베타 요약', period: { start: '2024-01', end: '2024-03' }, org: '멀티캠퍼스', team: '3인 팀', role: '모델링', status: 'published' as const } },
      { id: 'ko/kickick-park', data: { title: '알파', summary: '알파 요약', period: { start: '2025-04', end: '2025-07' }, org: '부산광역시', team: '4인 팀', role: '전처리', status: 'published' as const } },
      { id: 'en/kickick-park', data: { title: 'Alpha', summary: 'Alpha summary', period: { start: '2025-04', end: '2025-07' }, org: 'Busan', team: '4-person team', role: 'Preprocessing', status: 'published' as const } },
      { id: 'ko/gamma', data: { title: '감마', summary: '감마 요약', period: { start: '2023-09', end: '2024-01' }, org: '멀티캠퍼스', team: '4인 팀', role: '분석', status: 'card' as const } },
    ];
    // Real page slugs: pageHref rejects a project without a page (A-4).
    const ko = projectSummaryItems([{ ref: 'kickick-park' }, { ref: 'school-zone-blindspots' }], projects, { lang: 'ko', variant: 'game' });
    expect(ko.map((item) => item.href)).toEqual(['/game/projects/kickick-park/', '/game/projects/school-zone-blindspots/']);
    // D-4: a 'card' project has no page, so its row is not a link.
    expect(projectSummaryItems([{ ref: 'gamma' }], projects, { lang: 'ko', variant: 'game' })[0]?.href).toBeNull();
    expect(ko[0]).toEqual({ href: '/game/projects/kickick-park/', title: '알파', period: '2025.04 – 2025.07', org: '부산광역시', team: '4인 팀', summary: '알파 요약', role: '전처리' });
    const en = projectSummaryItems([{ ref: 'kickick-park' }], projects, { lang: 'en', variant: 'game' });
    expect(en[0]).toMatchObject({ href: '/en/game/projects/kickick-park/', title: 'Alpha', period: 'Apr 2025 – Jul 2025', team: '4-person team' });
    expect(() => projectSummaryItems([{ ref: 'school-zone-blindspots' }], projects, { lang: 'en', variant: 'game' })).toThrow('records: unknown project ref "school-zone-blindspots" (en)');
    expect(() => projectSummaryItems([{ ref: 'nope' }], projects, { lang: 'ko', variant: 'game' })).toThrow(/unknown project ref "nope"/);
  });

  it('todayIso uses Asia/Seoul', () => {
    expect(todayIso(new Date('2026-12-15T14:59:59Z'))).toBe('2026-12-15'); // 23:59:59 KST
    expect(todayIso(new Date('2026-12-15T15:00:00Z'))).toBe('2026-12-16'); // 00:00 KST next day
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('award medals come from the awards.yaml level (A-15)', () => {
    const awards = parseYamlList(readFileSync(join(process.cwd(), 'src/data/awards.yaml'), 'utf8')).map((a) => awardSchema.parse(a));
    const medal = Object.fromEntries(awards.map((a) => [a.id, AWARD_LEVEL_MEDAL[a.level]]));
    expect(Object.keys(medal).sort()).toEqual([...CERTIFICATE_IDS].sort());
    expect(medal['busan-mayor-award']).toEqual({ tier: 'gold', label: { ko: '최우수', en: 'Top Excellence' } });
    expect(medal['multicampus-grand-award']).toEqual({ tier: 'gold', label: { ko: '최우수', en: 'Top Excellence' } });
    expect(medal['cds-encouragement-award']).toEqual({ tier: 'silver', label: { ko: '장려', en: 'Honorable Mention' } }); // P2-29
  });

  // Named change (owner 2026-12-10): educationLine (one text line per degree for the profile) gave way to educationSteps,
  // the lineup's steps. Named change (owner 2026-12-11: "학력은 이전버전처럼 위에서 아래로 내려가는 방식이 나은데?"): newest
  // first as the former rows and the PDFs list them, the GIST Ph.D. admission on top
  it('educationSteps: the admission first, then the degrees newest first; states, periods, GPA, lab and thesis', () => {
    const ko = educationSteps(resume, 'ko');
    expect(ko.map((s) => [s.id, s.emblem, s.state])).toEqual([['phd-gist', 'gist', 'incoming'], ['ms-pnu', 'pnu', 'current'], ['bs-pnu', 'pnu', 'done']]);
    expect(ko.map((s) => s.period)).toEqual(['2027.03 – (입학 예정)', '2025.03 – 2027.02 (졸업 예정)', '2017.02 – 2025.02']);
    expect(ko.map((s) => s.gpa)).toEqual([null, '4.1/4.5', '3.18/4.5']);
    expect(ko[0]).toMatchObject({ school: '광주과학기술원(GIST)', degree: 'AI학과 박사과정', thesis: null, lab: { href: 'https://cilab.gist.ac.kr/hp/' } });
    // owner 2026-12-20 (named change): the thesis was approved (2026-12-18), so its line says so instead of "(진행 중)"
    expect(ko[1]?.thesis).toMatch(/^석사 학위논문\(2026년 12월 인준\) — 리그 오브 레전드에서 /);
    const en = educationSteps(resume, 'en');
    expect(en.map((s) => s.period)).toEqual(['Mar 2027 – (incoming)', 'Mar 2025 – Feb 2027 (expected)', 'Feb 2017 – Feb 2025']);
    expect(en[0]).toMatchObject({ school: 'Gwangju Institute of Science and Technology (GIST)', degree: 'Ph.D. program, Department of AI' });
    // without an admission the lineup is the degrees alone, newest first whatever the data order
    expect(educationSteps({ education: resume.education }, 'ko').map((s) => s.id)).toEqual(['ms-pnu', 'bs-pnu']);
    expect(educationSteps({ education: [...resume.education].reverse() }, 'ko').map((s) => s.id)).toEqual(['ms-pnu', 'bs-pnu']);
  });

  it('activityDate shows a year, a month or a month range', () => {
    expect(activityDate({ date: '2025' }, 'ko')).toBe('2025');
    expect(activityDate({ date: '2025-07' }, 'ko')).toBe('2025.07');
    expect(activityDate({ date: '2025-07' }, 'en')).toBe('Jul 2025');
    expect(activityDate({ date: '2025-07', end: '2025-09' }, 'ko')).toBe('2025.07 – 2025.09');
    expect(activityDate({ date: '2025-07', end: '2025-09' }, 'en')).toBe('Jul 2025 – Sep 2025');
  });

  it('credentialItems marks TOEIC expired only after validUntil and hides PDF-only languages', () => {
    const fixture = { ...resume, languages: LANGUAGES };
    const lastDay = credentialItems(fixture, 'ko', '2026-12-15');
    expect(lastDay.languages).toHaveLength(1);
    expect(lastDay.languages[0]).toEqual({ primary: 'TOEIC', secondary: '775점', meta: '2024.12.15 · 2026.12.15까지 유효', badge: undefined });
    expect(credentialItems(fixture, 'ko', '2026-12-16').languages[0].badge).toBe('만료');
    expect(credentialItems(fixture, 'en', '2027-01-01').languages[0]).toMatchObject({
      secondary: '775',
      meta: 'Dec 15, 2024 · Valid until Dec 15, 2026',
      badge: 'Expired',
    });
  });

  it('credentialItems formats certifications and training with hours', () => {
    const ko = credentialItems(resume, 'ko', '2026-01-01');
    expect(ko.certifications.map((item) => item.primary)).toEqual(resume.certifications.map((c) => c.name.ko));
    expect(ko.certifications[0]).toEqual({ primary: '데이터분석 준전문가(ADsP)', secondary: '한국데이터산업진흥원', meta: '2024.09.06' });
    expect(ko.training.find((item) => item.primary.startsWith('참여연구원'))?.meta).toBe('2025.10 · 2시간');
    expect(ko.training.map((item) => item.primary)).toEqual(resume.training.map((tr) => tr.name.ko));
    const cdsKo = ko.training.find((item) => item.primary === 'CDS빅데이터 교육');
    expect(cdsKo).toEqual({
      primary: 'CDS빅데이터 교육',
      secondary: '부산대학교',
      meta: '2024.07 – 2024.08',
    });
    expect(cdsKo?.meta).not.toMatch(/시간|undefined| · $/);
    const ccaimKo = ko.training.find((item) => item.primary.startsWith('CCAIM'));
    expect(ccaimKo).toEqual({
      primary: 'CCAIM Machine Learning for Healthcare Summer School 2026',
      secondary: '케임브리지대학교 CCAIM(Cambridge Centre for AI in Medicine) · 온라인 참가',
      meta: '2026.09',
    });
    expect(ccaimKo?.meta).not.toMatch(/시간|undefined| · $/);
    const en = credentialItems(resume, 'en', '2026-01-01');
    expect(en.training.find((item) => item.primary.startsWith('Multi-IT'))?.meta).toBe('Sep 2023 – Mar 2024 · 956 hours');
    expect(en.training.find((item) => item.primary.startsWith('OxML'))?.meta).toBe('Aug 2025 · 25 hours');
    expect(en.training.map((item) => item.primary)).toEqual(resume.training.map((tr) => tr.name.en));
    const cdsEn = en.training.find((item) => item.primary === 'CDS Big Data Training');
    expect(cdsEn).toEqual({
      primary: 'CDS Big Data Training',
      secondary: 'Pusan National University',
      meta: 'Jul 2024 – Aug 2024',
    });
    expect(cdsEn?.meta).not.toMatch(/hours|undefined| · $/);
    const ccaimEn = en.training.find((item) => item.primary.startsWith('CCAIM'));
    expect(ccaimEn).toEqual({
      primary: 'CCAIM Machine Learning for Healthcare Summer School 2026',
      secondary: 'Cambridge Centre for AI in Medicine (CCAIM), University of Cambridge (online)',
      meta: 'Sep 2026',
    });
    expect(ccaimEn?.meta).not.toMatch(/hours|undefined| · $/);
    expect(en.activities).toHaveLength(resume.activities.length);
    expect(en.activities[0]).toEqual({
      primary: resume.activities[0].text.en,
      meta: 'Aug 2025',
      href: 'https://dacon.io/myprofile/530929/competition',
    });
    expect(ko.activities[0]).toEqual({
      primary: resume.activities[0].text.ko,
      meta: '2025.08',
      href: 'https://dacon.io/myprofile/530929/competition',
    });
  });

  it('F-059 (P-08): metaSegments splits the date column on " · " so each date stays whole', () => {
    expect(metaSegments({ meta: 'Dec 15, 2024 · Valid until Dec 15, 2026' })).toEqual(['Dec 15, 2024', 'Valid until Dec 15, 2026']);
    expect(metaSegments({ meta: 'Sep 2023 – Mar 2024 · 956 hours' })).toEqual(['Sep 2023 – Mar 2024', '956 hours']);
    expect(metaSegments({ meta: '2024.09.06' })).toEqual(['2024.09.06']);
    expect(metaSegments({})).toEqual([]);
    // every rendered meta of the real résumé: the segments joined back give the same text
    for (const lang of ['ko', 'en'] as const) {
      const items = Object.values(credentialItems(resume, lang, '2026-01-01')).flat();
      for (const item of items) expect(metaSegments(item).join(' · ')).toBe(item.meta ?? '');
    }
  });

  it('awardItems keeps resume order and links certificates and projects', () => {
    const certHrefs = {
      'busan-mayor-award': '/_astro/busan-mayor-award_1280.webp',
      'multicampus-grand-award': '/_astro/multicampus-grand-award_1280.webp',
    };
    const ko = awardItems(resume.awards, awards, { lang: 'ko', variant: 'game' }, certHrefs);
    expect(ko.map((item) => item.id)).toEqual(resume.awards.map((r) => r.ref));
    expect(ko.find((item) => item.id === 'busan-mayor-award')).toEqual({
      id: 'busan-mayor-award',
      title: '최우수상(부산광역시장상)',
      contest: '2025 Big Data 활용 대회 · 빅데이터 분석 부문',
      org: '부산광역시',
      date: '2025.07.11',
      dateIso: '2025-07-11',
      medal: { tier: 'gold', label: '최우수' },
      certHref: '/_astro/busan-mayor-award_1280.webp',
      certWidth: null,
      certHeight: null,
      certSrcSet: null,
      certSizes: null,
      certAlt: null,
      certCaption: null,
      redactionNote: null, // nothing hidden: no caption (P2-19)
      projectHref: '/game/projects/school-zone-blindspots/',
    });
    expect(ko.find((item) => item.id === 'cds-encouragement-award')?.certHref).toBeNull();
    const en = awardItems(resume.awards, awards, { lang: 'en', variant: 'game' }, {});
    expect(en.find((item) => item.id === 'multicampus-grand-award')).toMatchObject({
      title: 'Top Excellence Award',
      date: 'Mar 12, 2024',
      medal: { tier: 'gold', label: 'Top Excellence' },
      certHref: null,
      projectHref: '/en/game/projects/kickick-park/',
    });
    expect(() => awardItems([{ ref: 'busan-mayor-award' }], [], { lang: 'ko', variant: 'game' }, {})).toThrow('records: unknown award ref "busan-mayor-award"');
  });

  it('skillGroups labels evidence with titles and localizes hrefs', () => {
    const titles = {
      projects: Object.fromEntries(PROJECT_SLUGS.map((slug) => [slug, `Project ${slug}`])),
      stories: { 'cog-2026-engagement': 'Predicting League of Legends engagement outcomes' },
      codes: { 'cog-2026-engagement': { href: 'https://example.com/code', label: 'IEEE CoG 2026 paper code' } },
    };
    const groups = skillGroups(resume.skills, { lang: 'en', variant: 'game' }, titles);
    expect(groups.primary.map((skill) => skill.name)).toEqual(resume.skills.primary.map((skill) => skill.name));
    expect(groups.familiar.map((skill) => skill.name)).toEqual(resume.skills.familiar.map((skill) => skill.name));
    const lgbm = groups.primary.find((skill) => skill.name === 'LightGBM · XGBoost');
    expect(lgbm?.evidence[0]).toEqual({ label: 'Predicting League of Legends engagement outcomes', href: '/en/game/research/cog-2026-engagement/' });
    const python = groups.primary.find((skill) => skill.name === 'Python');
    expect(python?.evidence.slice(0, 2)).toEqual([
      { label: 'IEEE CoG 2026 paper code', href: 'https://example.com/code' }, // kind 'code': external, not localized
      { label: 'Project school-zone-blindspots', href: '/en/game/projects/school-zone-blindspots/' },
    ]);
    expect(() => skillGroups(resume.skills, { lang: 'en', variant: 'game' }, { projects: {}, stories: {} })).toThrow(/no code link for "cog-2026-engagement"/);
    expect(() => skillGroups(resume.skills, { lang: 'en', variant: 'game' }, { ...titles, projects: {} })).toThrow(/no title for/);
  });
});
