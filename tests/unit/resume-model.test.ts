import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { DOCUMENTS, SITE, type DocumentId } from '../../src/config';
import { awardSchema, projectSchema, publicationSchema, resumeSchema } from '../../src/content/schemas';
import { parseYamlDocument, parseYamlList } from '../../src/content/yaml-loader';
import { formatPeriod } from '../../src/i18n/utils';
import { ACADEMIC_EXTRAS, DOC_FLAG, DOC_LANG, DOC_PROFILE, buildResumeModel, type ResumeInputs } from '../../src/lib/resume-model';
import { listMarkdown, readFrontmatter } from '../content/helpers';
import { NEUTRAL_IDENTITY, getVariant, parseOrderItem, resolveIdentity, type OrderItem } from '../../src/variants';
import { loadFactSource } from '../helpers/fact-source';

const root = process.cwd();
const resume = resumeSchema.parse(parseYamlDocument(readFileSync(join(root, 'src/data/resume.yaml'), 'utf8'), 'resume'));
const awards = parseYamlList(readFileSync(join(root, 'src/data/awards.yaml'), 'utf8')).map((a) => awardSchema.parse(a));
const projectFm = projectSchema(z.string());
const projects = (['ko', 'en'] as const).flatMap((lang) =>
  listMarkdown(join(root, 'src/content/projects', lang)).map((file) => ({ slug: basename(file, '.md'), lang, data: projectFm.parse(readFrontmatter(file)) })),
);
const publications = listMarkdown(join(root, 'src/content/publications')).map((file) => ({
  id: basename(file, '.md'),
  data: publicationSchema(z.string()).parse(readFrontmatter(file)),
}));
const DOCS = Object.keys(DOCUMENTS) as DocumentId[];
const facts = loadFactSource();

function identityOf(doc: DocumentId): { headline: string; tagline: string } {
  const profile = DOC_PROFILE[doc];
  const lang = DOC_LANG[doc];
  const game = resolveIdentity(getVariant('game'), lang, facts);
  if (profile.identity === 'academic') return { headline: NEUTRAL_IDENTITY.headline[lang], tagline: game.tagline };
  const own = resolveIdentity(getVariant(profile.identity), lang, facts);
  return { headline: own.headline, tagline: own.tagline };
}
function inputs(doc: DocumentId, over: Partial<ResumeInputs> = {}): ResumeInputs {
  return { resume, projects, publications, awards, doc, today: '2026-09-26', academicExtras: ACADEMIC_EXTRAS, identity: identityOf(doc), order: getVariant(DOC_PROFILE[doc].order).orders.pdfProjectOrder, ...over };
}

describe('buildResumeModel', () => {
  it('each doc keeps only items flagged for it', () => {
    for (const doc of DOCS) {
      const flag = DOC_FLAG[doc];
      const lang = DOC_LANG[doc];
      const m = buildResumeModel(inputs(doc));
      const titleOf = (slug: string) => projects.find((p) => p.slug === slug && p.lang === lang)?.data.title;
      // Order is asserted separately ("CoG paper is first, then newest first"); here just the set of titles.
      const refTitles = resume.projects.filter((p) => p.pdf[flag]).map((p) => titleOf(p.ref));
      const pub = resume.publicationProject;
      const pubEntry = pub && pub.pdf[flag] ? publications.find((x) => x.id === pub.pub) : undefined;
      const pubTitle = pubEntry ? (pubEntry.data.shortTitle?.[lang] ?? pubEntry.data.title) : undefined;
      const expectedTitles = pubTitle ? [pubTitle, ...refTitles] : refTitles;
      expect(new Set(m.projects.map((p) => p.title)), doc).toEqual(new Set(expectedTitles));
      expect(m.projects, doc).toHaveLength(expectedTitles.length);
      expect(m.awards.map((a) => a.name), doc).toEqual(
        resume.awards.filter((a) => a.pdf[flag]).map((a) => awards.find((x) => x.id === a.ref)?.name[lang]),
      );
      // owner 2026-12-10: the admission (the GIST Ph.D.) heads the list where it is flagged, newest first
      const admission = resume.admission && resume.admission.pdf[flag] ? [resume.admission.school[lang]] : [];
      expect(m.education.map((e) => e.school), doc).toEqual([...admission, ...resume.education.filter((e) => e.pdf[flag]).map((e) => e.school[lang])]);
      expect(m.activities.map((a) => a.text), doc).toEqual(resume.activities.filter((a) => a.pdf[flag]).map((a) => a.text[lang]));
      expect(m.certifications.map((c) => c.name), doc).toEqual(resume.certifications.filter((c) => c.pdf[flag]).map((c) => c.name[lang]));
      expect(m.languages.map((l) => l.name), doc).toEqual(resume.languages.filter((l) => l.pdf[flag]).map((l) => l.name[lang]));
      expect(m.training.map((x) => x.name), doc).toEqual(resume.training.filter((x) => x.pdf[flag]).map((x) => x.name[lang]));
      expect(m.publications, doc).toHaveLength(resume.publications.filter((p) => p.pdf[flag]).length);
      expect(m.lang).toBe(lang);
      expect(m.header.email).toBe(SITE.email);
    }
  });

  it('CoG paper is the first project in the Korean and English résumés, then every project newest first', () => {
    for (const doc of ['resume-ko', 'resume-en'] as const) {
      const m = buildResumeModel(inputs(doc));
      expect(m.projects[0]?.title, doc).toMatch(/(리그 오브 레전드|League of Legends)/);
      const ends = m.projects.map((p) => p.period); // formatted, but still descending because we sort before formatting
      expect(ends.length).toBeGreaterThan(1);
    }
    // cv-academic has no publicationProject entry (pdf.academic is false): it already covers CoG via
    // publications/researchInProgress, so the Projects section there is unaffected.
    const cv = buildResumeModel(inputs('cv-academic'));
    expect(cv.projects.some((p) => /League of Legends/.test(p.title))).toBe(false);
    expect(cv.projects[0]?.title).toBe(projects.find((p) => p.slug === 'youth-startup-location' && p.lang === 'en')?.data.title);
  });

  it('A-17: the game pdfProjectOrder yields exactly the old end-month (newest first) order in every game document', () => {
    const endOf = (title: string, lang: 'ko' | 'en'): string => {
      const pub = publications.find((x) => (x.data.shortTitle?.[lang] ?? x.data.title) === title);
      // owner 2026-12-11: the paper row's period is the publication's work block
      if (pub && resume.publicationProject?.pub === pub.id && pub.data.work) return pub.data.work.period.end;
      const p = projects.find((x) => x.lang === lang && x.data.title === title);
      if (!p) throw new Error(title);
      return p.data.period.end;
    };
    for (const doc of DOCS.filter((d) => DOC_PROFILE[d].order === 'game')) {
      const m = buildResumeModel(inputs(doc));
      const lang = DOC_LANG[doc];
      const ends = m.projects.map((p) => endOf(p.title, lang));
      expect(ends, doc).toEqual([...ends].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)));
    }
  });

  it('data documents follow the data pdfProjectOrder, flagged rows only (spec §4.2)', () => {
    const dataDocs = DOCS.filter((d) => DOC_PROFILE[d].order === 'data');
    expect(dataDocs).toEqual(['resume-data-ko', 'resume-data-en']);
    const titleOf = (item: OrderItem, lang: 'ko' | 'en'): string | undefined => {
      const ref = parseOrderItem(item);
      if (ref.kind === 'pub') {
        const d = publications.find((x) => x.id === ref.id)?.data;
        return d ? (d.shortTitle?.[lang] ?? d.title) : undefined;
      }
      return projects.find((p) => p.slug === ref.slug && p.lang === lang)?.data.title;
    };
    const flagged = (item: OrderItem, flag: 'ko' | 'en' | 'academic'): boolean => {
      const ref = parseOrderItem(item);
      if (ref.kind === 'pub') return resume.publicationProject?.pub === ref.id && resume.publicationProject.pdf[flag];
      return resume.projects.find((r) => r.ref === ref.slug)?.pdf[flag] === true;
    };
    for (const doc of dataDocs) {
      const expected = getVariant('data').orders.pdfProjectOrder.filter((item) => flagged(item, DOC_FLAG[doc])).map((item) => titleOf(item, DOC_LANG[doc]));
      expect(expected.length, doc).toBeGreaterThan(0);
      expect(buildResumeModel(inputs(doc)).projects.map((p) => p.title), doc).toEqual(expected);
    }
  });

  it('the order list decides the row order and must cover every flagged row', () => {
    const data = buildResumeModel(inputs('resume-ko', { order: getVariant('data').orders.pdfProjectOrder }));
    expect(data.projects[0]?.title).toBe(projects.find((p) => p.slug === 'school-zone-blindspots' && p.lang === 'ko')?.data.title);
    expect(() => buildResumeModel(inputs('resume-ko', { order: ['project:kickick-park'] }))).toThrow(/order misses/);
  });

  it('kbo-attendance and seoul-apartment-automl are excluded from every PDF and merged into a Korean-only projectsNote', () => {
    for (const doc of DOCS) {
      const m = buildResumeModel(inputs(doc));
      expect(m.projects.some((p) => /KBO|서울 아파트|Seoul apartment/.test(p.title))).toBe(false);
    }
    const ko = buildResumeModel(inputs('resume-ko'));
    expect(ko.projectsNote).toMatch(/KBO/);
    expect(ko.projectsNote).toMatch(/크롤링/);
    // Crawling is named once (P2-32): not once in a project bullet and again in the merged note.
    expect(ko.projects.filter((p) => p.bullets.some((b) => b.includes('크롤링'))), 'no project bullet should mention crawling').toHaveLength(0);
    expect(buildResumeModel(inputs('resume-en')).projectsNote).toBeNull();
    expect(buildResumeModel(inputs('cv-academic')).projectsNote).toBeNull();
  });

  it('English résumé and Academic CV projects link ↗ case study to an absolute site URL when the project/paper has a page', () => {
    const en = buildResumeModel(inputs('resume-en'));
    for (const p of en.projects) expect(p.caseStudyHref, p.title).toMatch(new RegExp(`^${SITE.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`));
    const cog = en.projects.find((p) => /League of Legends/.test(p.title));
    expect(cog?.caseStudyHref).toBe(`${SITE.url}/en/game/research/cog-2026-engagement/`);
    const kickick = en.projects.find((p) => p.title === projects.find((x) => x.slug === 'kickick-park' && x.lang === 'en')?.data.title);
    expect(kickick?.caseStudyHref).toBe(`${SITE.url}/en/game/projects/kickick-park/`);
    // ResumeKo never renders case-study links (P2-32 scopes the link to English résumé + Academic CV), but the
    // model still computes a valid ko URL for symmetry; assert it resolves to the ko path, not an /en one.
    const ko = buildResumeModel(inputs('resume-ko'));
    expect(ko.projects.find((p) => p.title === projects.find((x) => x.slug === 'kickick-park' && x.lang === 'ko')?.data.title)?.caseStudyHref).toBe(
      `${SITE.url}/game/projects/kickick-park/`,
    );
  });

  it('final review fix 1 item 11: the page link is labelled by what the page is (paper page, case study)', () => {
    const en = buildResumeModel(inputs('resume-en'));
    const cog = en.projects.find((p) => p.caseStudyHref === `${SITE.url}/en/game/research/cog-2026-engagement/`);
    expect(cog?.pageLabel, 'D-15: the CoG page is the paper (abstract) page').toBe('paper page');
    const kickick = en.projects.find((p) => p.caseStudyHref === `${SITE.url}/en/game/projects/kickick-park/`);
    expect(kickick?.pageLabel).toBe('case study');
    for (const doc of DOCS) {
      for (const p of buildResumeModel(inputs(doc)).projects) {
        expect(p.pageLabel === null, `${doc}: ${p.title} has a label exactly when it has a link`).toBe(p.caseStudyHref === null);
      }
    }
    const ko = buildResumeModel(inputs('resume-ko'));
    const koCog = ko.projects.find((p) => p.caseStudyHref === `${SITE.url}/game/research/cog-2026-engagement/`);
    if (koCog) expect(koCog.pageLabel).toBe('논문 페이지');
  });

  it('education lines carry GPA value/scale and the expected-graduation period', () => {
    const ko = buildResumeModel(inputs('resume-ko'));
    const ms = resume.education.find((e) => e.expected);
    expect(ms).toBeDefined();
    if (!ms) return;
    const line = ko.education.find((e) => e.school === ms.school.ko);
    expect(line?.gpa).toBe(`${ms.gpa.value}/${ms.gpa.scale}`);
    expect(line?.period).toBe(formatPeriod(ms.start, ms.end, 'ko', { expected: true }));
    expect(line?.period).toContain('(졸업 예정)');
    // the admission has no GPA (null), then the degrees' value/scale
    expect(buildResumeModel(inputs('resume-en')).education.map((e) => e.gpa)).toEqual([
      ...(resume.admission?.pdf.en ? [null] : []),
      ...resume.education.filter((e) => e.pdf.en).map((e) => `${e.gpa.value}/${e.gpa.scale}`),
    ]);
  });

  it('owner 2026-12-10: the GIST Ph.D. admission heads the education list of every document: its period, degree and lab, no GPA', () => {
    expect(resume.admission).toBeDefined();
    for (const doc of ['resume-ko', 'resume-en', 'cv-academic', 'resume-data-ko', 'resume-data-en'] as const) {
      const m = buildResumeModel(inputs(doc));
      const first = m.education[0];
      expect(first?.gpa, doc).toBeNull();
      expect(first?.thesis, doc).toBeNull();
      expect(first?.period, doc).toBe(m.lang === 'ko' ? '2027.03 – (입학 예정)' : 'Mar 2027 – (incoming)');
      expect(first?.school, doc).toBe(m.lang === 'ko' ? '광주과학기술원(GIST)' : 'Gwangju Institute of Science and Technology (GIST)');
      expect(first?.lab, doc).toContain('CILab');
    }
  });

  it('tagline in every document comes from the document\'s identity', () => {
    for (const doc of DOCS) {
      const m = buildResumeModel(inputs(doc));
      expect(m.tagline, doc).toBe(identityOf(doc).tagline);
      expect(m.tagline.length).toBeGreaterThan(10);
    }
  });

  it('§1.10: DOC_PROFILE per document and the header site link (A-11, A-12)', () => {
    expect(DOC_PROFILE).toEqual({
      'resume-ko': { identity: 'game', order: 'game', site: { variant: 'game', base: '/' } },
      'resume-en': { identity: 'game', order: 'game', site: { variant: 'game', base: '/' } },
      'cv-academic': { identity: 'academic', order: 'game', site: { variant: 'game', base: '/research/' } },
      'resume-data-ko': { identity: 'data', order: 'data', site: { variant: 'data', base: '/' } },
      'resume-data-en': { identity: 'data', order: 'data', site: { variant: 'data', base: '/' } },
    });
    expect(DOC_LANG['resume-data-ko']).toBe('ko');
    expect(DOC_FLAG['resume-data-en']).toBe('en');
    const site = (doc: DocumentId) => buildResumeModel(inputs(doc)).header.site;
    expect(site('resume-ko')).toEqual({ href: `${SITE.url}/game/`, label: 'lunecid.github.io/game' });
    expect(site('resume-en')).toEqual({ href: `${SITE.url}/en/game/`, label: 'lunecid.github.io/en/game' });
    expect(site('cv-academic')).toEqual({ href: `${SITE.url}/en/game/research/`, label: 'lunecid.github.io/en/game/research' });
    expect(site('resume-data-ko')).toEqual({ href: `${SITE.url}/data/`, label: 'lunecid.github.io/data' });
    expect(site('resume-data-en')).toEqual({ href: `${SITE.url}/en/data/`, label: 'lunecid.github.io/en/data' });
  });

  it('data résumés: data headline and tagline (B-12), data order, case-study links stay in the data version', () => {
    const ko = buildResumeModel(inputs('resume-data-ko'));
    expect(ko.header.headline).toBe('데이터 사이언티스트 & 분석가');
    expect(ko.tagline).toBe('질문을 데이터로 바꾸고, 결과를 결정으로 잇습니다.');
    expect(ko.projects[0]?.title).toBe(projects.find((p) => p.slug === 'school-zone-blindspots' && p.lang === 'ko')?.data.title);
    const en = buildResumeModel(inputs('resume-data-en'));
    expect(en.header.headline).toBe('Data Scientist & Analyst');
    for (const p of en.projects) if (p.caseStudyHref) expect(p.caseStudyHref, p.title).toMatch(new RegExp(`^${SITE.url}/en/data/`));
    const academic = buildResumeModel(inputs('cv-academic'));
    expect(academic.header.headline).toBe('Researcher · Data Analyst'); // B-11
    expect(academic.tagline).toBe(resolveIdentity(getVariant('game'), 'en', facts).tagline); // A-11
  });

  it('resume-en fits ≤4 projects; the CoG paper (first) has 2–3 bullets, every other project has ≤2', () => {
    const en = buildResumeModel(inputs('resume-en'));
    expect(en.projects.length).toBeGreaterThan(0);
    expect(en.projects.length).toBeLessThanOrEqual(4);
    const [first, ...rest] = en.projects;
    expect(first?.bullets.length).toBeGreaterThanOrEqual(2);
    expect(first?.bullets.length).toBeLessThanOrEqual(3);
    for (const p of rest) expect(p.bullets.length).toBeLessThanOrEqual(2);
  });

  it('academic CV includes research interests and in-progress work, résumés do not', () => {
    const cv = buildResumeModel(inputs('cv-academic'));
    expect(cv.researchInterests).toEqual(resume.profile.researchInterests.items.map((i) => i.en));
    expect(cv.researchInProgress).toEqual(resume.researchInProgress.filter((r) => r.pdf.academic).map((r) => r.text.en));
    expect(cv.researchInProgress.length).toBeGreaterThan(0);
    for (const doc of ['resume-ko', 'resume-en'] as const) {
      const m = buildResumeModel(inputs(doc));
      expect(m.researchInterests, doc).toEqual([]);
      expect(m.researchInProgress, doc).toEqual([]);
    }
  });

  // owner 2026-12-10 (named change): the ACM SAC 2027 paper is listed first (resume.yaml, newest first); its talk in
  // Gwangju is still ahead, so the presentation line says "(upcoming)"
  it('academic extras follow ACADEMIC_EXTRAS (abstracts; the SAC 2027 talk upcoming, the CoG 2026 oral presentation in Madrid)', () => {
    const cv = buildResumeModel(inputs('cv-academic'));
    if (ACADEMIC_EXTRAS.abstract) {
      expect(cv.publications[0].abstract).toMatch(/^What an AUC rewards depends on which pairs it compares/);
      // owner 2026-12-20 (named change): the Database Research paper (to appear) sits between the SAC and CoG papers
      expect(cv.publications[1].abstract).toMatch(/^Grouping child counseling records by the type of maltreatment/);
      expect(cv.publications[2].abstract).toMatch(/^We study how much pre-engagement signal/);
    } else expect(cv.publications[0].abstract).toBeNull();
    if (ACADEMIC_EXTRAS.presentations) {
      expect(cv.presentations).toHaveLength(2);
      expect(cv.presentations[0].presentedAt).toBe('Gwangju, Republic of Korea · Apr\u00a05–9,\u00a02027'); // the date never splits
      expect(cv.presentations[0].format).toBe('Oral presentation (upcoming)');
      expect(cv.presentations[0].title).toMatch(/^Which Pairs Does AUC Compare\?/);
      expect(cv.presentations[1].presentedAt).toContain('Madrid');
      expect(cv.presentations[1].format).toBe('Oral presentation');
      expect(cv.presentations[1].title).toMatch(/^Kill-Conditioned Engagement Outcome Prediction/);
    } else {
      expect(cv.presentations).toEqual([]);
    }
    const off = buildResumeModel(inputs('cv-academic', { academicExtras: { abstract: false, presentations: false } }));
    expect(off.publications[0].abstract).toBeNull();
    expect(off.presentations).toEqual([]);
    const on = buildResumeModel(inputs('resume-en', { academicExtras: { abstract: true, presentations: true } }));
    expect(on.publications[0].abstract).toBeNull(); // ignored for the two résumés
    expect(on.presentations).toEqual([]);
    expect(cv.publications[0].citation).toContain('Seongeun Baek, Joonho Kwon.');
  });

  it('the CoG paper prints its DOI and no "to appear" note (IEEE Xplore 11778554); a paper without PDF and DOI keeps it', () => {
    for (const doc of DOCS) {
      const model = buildResumeModel(inputs(doc));
      // owner 2026-12-10 (named change): the ACM SAC 2027 paper first, without a DOI (not registered yet), with its note.
      // owner 2026-12-20 (named change): the Database Research paper (to appear, no DOI) follows it in the Korean
      // résumés and the Academic CV, never in the English résumés ("영문 이력서엔 빼기")
      const dbr = DOC_FLAG[doc] !== 'en';
      expect(model.publications.map((p) => p.doi), doc).toEqual(dbr ? [null, null, '10.1109/CoG67430.2026.11778554'] : [null, '10.1109/CoG67430.2026.11778554']);
      expect(model.publications.at(-1)?.note, doc).not.toMatch(/게재 예정|to appear/i);
      expect(model.publications[0].note, doc).toMatch(/게재 예정\(ACM SAC '27 프로시딩\)|To appear in the proceedings of ACM SAC '27/);
      if (dbr) expect(model.publications[1].note, doc).toMatch(/^(학술지 논문 · 데이타베이스연구 게재 예정|Journal article · To appear in Database Research)$/);
    }
    // The web's pending rule (publications.ts): with neither a PDF nor a DOI the status note follows the format label.
    const note = { ko: 'IEEE Xplore 게재 예정', en: 'To appear in IEEE Xplore' };
    const pending = publications.map((p) => ({ ...p, data: { ...p.data, doi: null, pdf: null, statusNote: note } }));
    // the first paper's talk is still to come, the CoG talk was given
    const ko = buildResumeModel(inputs('resume-ko', { publications: pending })).publications;
    expect([ko[0]!.note, ko.at(-1)!.note]).toEqual(['구두 발표 예정 · IEEE Xplore 게재 예정', '구두 발표 · IEEE Xplore 게재 예정']);
    expect(ko[0]!.doi).toBeNull();
    const english = buildResumeModel(inputs('resume-en', { publications: pending })).publications;
    expect([english[0]!.note, english.at(-1)!.note]).toEqual(['Oral presentation (upcoming) · To appear in IEEE Xplore', 'Oral presentation · To appear in IEEE Xplore']);
  });

  // owner 2026-12-20: a paper written in Korean is cited in Korean in the Korean documents and as its English record
  // marked "(in Korean)" in the English ones (citationOf); the English résumés leave the Database Research paper out
  it('the Database Research paper: cited in Korean in the Korean résumé, marked (in Korean) in the Academic CV, absent from the English résumés', () => {
    const ko = buildResumeModel(inputs('resume-ko')).publications[1];
    expect(ko.citation).toBe('백성은, 권준호. “아동 상담 발화의 집단별 특징어 선정과 다차원 어휘 구조 분석.” 데이타베이스연구, 2026.');
    expect(ko.note).toBe('학술지 논문 · 데이타베이스연구 게재 예정');
    expect(ko.abstract).toBeNull(); // abstracts are the Academic CV's only
    const cv = buildResumeModel(inputs('cv-academic')).publications[1];
    expect(cv.citation).toBe('Seongeun Baek, Joonho Kwon. “Group-Level Keyword Selection and Multidimensional Lexical Structure Analysis of Korean Child Counseling Utterances.” Database Research, 2026 (in Korean).');
    expect(cv.note).toBe('Journal article · To appear in Database Research');
    for (const doc of ['resume-en', 'resume-data-en'] as const) {
      expect(buildResumeModel(inputs(doc)).publications.map((p) => p.citation).join('\n'), doc).not.toMatch(/Database Research|Child Counseling/);
    }
    // the English papers read the same in every document
    expect(buildResumeModel(inputs('resume-ko')).publications[0].citation).toBe(buildResumeModel(inputs('cv-academic')).publications[0].citation);
  });

  it('TOEIC is marked expired after 2026-12-15 only', () => {
    const toeic = resume.languages.find((l) => l.id === 'toeic');
    expect(toeic?.validUntil).toBeDefined();
    const until = toeic?.validUntil ?? '2026-12-15';
    const nextDay = new Date(Date.parse(`${until}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    const line = (today: string) => buildResumeModel(inputs('resume-ko', { today })).languages.find((l) => l.name === 'TOEIC');
    expect(line(until)?.expired).toBe(false);
    expect(line(nextDay)?.expired).toBe(true);
    expect(line('2026-09-26')?.expired).toBe(until < '2026-09-26');
  });

  it('CDS and CCAIM training appear on Korean résumé and Academic CV, not English résumé; hours stay optional', () => {
    const names = {
      cds: { ko: 'CDS빅데이터 교육', en: 'CDS Big Data Training' },
      ccaim: 'CCAIM Machine Learning for Healthcare Summer School 2026',
    };
    const ko = buildResumeModel(inputs('resume-ko'));
    expect(ko.training.map((x) => x.name)).toEqual(expect.arrayContaining([names.cds.ko, names.ccaim]));
    expect(ko.training.find((x) => x.name === names.cds.ko)).toMatchObject({
      org: '부산대학교',
      period: '2024.07 – 2024.08',
      hours: null,
    });
    expect(ko.training.find((x) => x.name === names.ccaim)).toMatchObject({
      org: '케임브리지대학교 CCAIM(Cambridge Centre for AI in Medicine) · 온라인 참가',
      period: '2026.09',
      hours: null,
    });
    const cv = buildResumeModel(inputs('cv-academic'));
    expect(cv.training.map((x) => x.name)).toEqual(expect.arrayContaining([names.cds.en, names.ccaim]));
    expect(cv.training.find((x) => x.name === names.cds.en)?.hours).toBeNull();
    expect(cv.training.find((x) => x.name === names.ccaim)?.hours).toBeNull();
    const en = buildResumeModel(inputs('resume-en'));
    expect(en.training.map((x) => x.name)).not.toContain(names.cds.en);
    expect(en.training.map((x) => x.name)).not.toContain(names.ccaim);
    for (const withHours of ko.training.filter((x) => x.hours !== null)) {
      expect(withHours.hours).toMatch(/시간/);
    }
  });

  it('unresolved refs throw', () => {
    // kbo-attendance/seoul-apartment-automl are pdf:{ko:false,en:false,academic:false} (merged into projectsNote
    // instead, batch 3b), so they are filtered out before the ref lookup runs; use a still-flagged ref here.
    expect(() => buildResumeModel(inputs('resume-ko', { projects: projects.filter((p) => p.slug !== 'school-zone-blindspots') }))).toThrow(
      /unknown project ref: school-zone-blindspots/,
    );
    expect(() => buildResumeModel(inputs('resume-en', { publications: [] }))).toThrow(/unknown publication ref: sac-2027-evaluation-units/);
    expect(() => buildResumeModel(inputs('cv-academic', { awards: awards.filter((a) => a.id !== 'busan-mayor-award') }))).toThrow(
      /unknown award ref: busan-mayor-award/,
    );
  });

  it('no phone number or non-school e-mail in any model', () => {
    for (const doc of DOCS) {
      const json = JSON.stringify(buildResumeModel(inputs(doc)));
      expect(json, doc).not.toMatch(/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/);
      const emails = json.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [];
      expect(new Set(emails), doc).toEqual(new Set([SITE.email]));
    }
  });
});
