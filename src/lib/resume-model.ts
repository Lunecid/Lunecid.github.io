import type { DocumentId } from '../config';
import type { AwardData, ProjectFrontmatter, PublicationFrontmatter, ResumeData } from '../content/schemas';
import type { Lang } from '../i18n/ui';
import { formatAdmission, formatDate, formatDateSpan, formatPeriod, formatYm, t } from '../i18n/utils';
import { BASE_PATH, type VariantId } from '../variants/ids';
import { pageHref, projectBase } from './links';
import { isExpired } from './records';
import { routePath } from './routes';
import { canonicalUrl } from './seo';
import { parseOrderItem, type OrderItem } from '../variants/types';

export const DOC_LANG: Record<DocumentId, Lang> = { 'resume-ko': 'ko', 'resume-en': 'en', 'cv-academic': 'en', 'resume-data-ko': 'ko', 'resume-data-en': 'en' };
export const DOC_FLAG: Record<DocumentId, 'ko' | 'en' | 'academic'> = { 'resume-ko': 'ko', 'resume-en': 'en', 'cv-academic': 'academic', 'resume-data-ko': 'ko', 'resume-data-en': 'en' };

export interface DocProfile {
  identity: VariantId | 'academic'; // headline/tagline source: academic = NEUTRAL_IDENTITY.headline + the game tagline (A-11)
  order: VariantId; // pdfProjectOrder source (and the version of case-study links): academic uses 'game'
  site: { variant: VariantId; base: string }; // header link (A-12)
}
// Bases by name (CA-1): the P1-11 path lint (tests/unit/path-literals.test.ts, BASE_LITERAL) allows base-form literals
// such as '/research/' only in src/data, src/content, src/variants and routes/links/og-pages, not in this file.
export const DOC_PROFILE: Record<DocumentId, DocProfile> = {
  'resume-ko': { identity: 'game', order: 'game', site: { variant: 'game', base: BASE_PATH.home } },
  'resume-en': { identity: 'game', order: 'game', site: { variant: 'game', base: BASE_PATH.home } },
  'cv-academic': { identity: 'academic', order: 'game', site: { variant: 'game', base: BASE_PATH.research } },
  'resume-data-ko': { identity: 'data', order: 'data', site: { variant: 'data', base: BASE_PATH.home } },
  'resume-data-en': { identity: 'data', order: 'data', site: { variant: 'data', base: BASE_PATH.home } },
};
/** Task 0 Q20: (a) paper abstract, (b) Presentations section on the Academic CV. Facts only, never filler (§8 #21). */
export const ACADEMIC_EXTRAS: { abstract: boolean; presentations: boolean } = { abstract: true, presentations: true };

const FORMAT_LABEL: Record<Lang, Record<PublicationFrontmatter['format'], string>> = {
  ko: { Oral: '구두 발표', Poster: '포스터 발표', Journal: '학술지 논문', Workshop: '워크숍 논문', Thesis: '학위논문' },
  en: { Oral: 'Oral presentation', Poster: 'Poster', Journal: 'Journal article', Workshop: 'Workshop paper', Thesis: 'Thesis' },
};
const UPCOMING_TALK: Record<Lang, string> = { ko: '구두 발표 예정', en: 'Oral presentation (upcoming)' };

/**
 * Final review fix 1 item 11: the '↗ …' link label names what the linked page is. The CoG page is the paper (abstract)
 * page since D-15; a status 'published' project page is a case study; a status 'summary' page is a short summary.
 */
export type PageKind = 'paper' | 'case-study' | 'summary';
const PAGE_LINK_LABEL: Record<Lang, Record<PageKind, string>> = {
  ko: { paper: '논문 페이지', 'case-study': '사례 연구', summary: '프로젝트 요약' },
  en: { paper: 'paper page', 'case-study': 'case study', summary: 'project summary' },
};

/**
 * One publication's citation line. Owner 2026-12-20: a paper written in Korean is cited in Korean in the Korean
 * documents (the authors' Korean names, the Korean title and venue) and as its English record marked "(in Korean)" in
 * the English ones; an English paper reads the same in every document.
 */
export function citationOf(
  d: Pick<PublicationFrontmatter, 'title' | 'authors' | 'venue' | 'year'> & Partial<Pick<PublicationFrontmatter, 'titleKo' | 'language' | 'venueKo'>>,
  lang: Lang,
): string {
  if (d.language === 'ko' && lang === 'ko') {
    return `${d.authors.map((a) => a.nameKo ?? a.name).join(', ')}. “${d.titleKo ?? d.title}.” ${d.venueKo ?? d.venue}, ${d.year}.`;
  }
  const line = `${d.authors.map((a) => a.name).join(', ')}. “${d.title}.” ${d.venue}, ${d.year}`;
  return d.language === 'ko' ? `${line} (in Korean).` : `${line}.`;
}

export interface ResumeModel {
  doc: DocumentId; lang: Lang; builtOn: string;
  header: { name: string; headline: string; email: string; github: string; site: { href: string; label: string }; location: string; affiliation: string };
  tagline: string;
  researchInterests: string[];
  // gpa: null for the admission (owner 2026-12-10: the GIST Ph.D. from March 2027), listed first: newest first
  education: { school: string; degree: string; period: string; gpa: string | null; lab: string | null; thesis: string | null }[];
  // doi: printed after the note as "DOI <doi>" linked to doi.org; the note's status text only while pdf and doi are null.
  publications: { citation: string; note: string; doi: string | null; code: string | null; abstract: string | null }[];
  presentations: { title: string; venue: string; format: string; presentedAt: string }[];
  researchInProgress: string[];
  projects: { title: string; org: string; period: string; team: string; bullets: string[]; caseStudyHref: string | null; pageLabel: string | null }[];
  /** PDF-only, résumé-ko only: one merged line for the two card-status, page-less projects (batch 3b P1-20). */
  projectsNote: string | null;
  awards: { name: string; contest: string; org: string; date: string }[];
  activities: { text: string; date: string }[];
  certifications: { name: string; issuer: string; date: string }[];
  languages: { name: string; level: string; date: string | null; validUntil: string | null; expired: boolean }[];
  training: { name: string; org: string; period: string; hours: string | null }[];
  skills: { primary: string[]; familiar: string[] };
}

export interface ResumeInputs {
  resume: ResumeData;
  projects: { slug: string; lang: Lang; data: Pick<ProjectFrontmatter, 'title' | 'summary' | 'period' | 'org' | 'team' | 'role' | 'status'> }[];
  publications: {
    id: string;
    data: Pick<
      PublicationFrontmatter,
      | 'title' | 'shortTitle' | 'authors' | 'venue' | 'venueShort' | 'year' | 'format' | 'statusNote' | 'doi' | 'pdf' | 'code' | 'abstract'
      | 'presentedAt' | 'caseStudy' | 'status' | 'work'
    > &
      // optional here so callers that list English papers only need not pass them (the collection always has them)
      Partial<Pick<PublicationFrontmatter, 'titleKo' | 'language' | 'venueKo'>>;
  }[];
  awards: AwardData[];
  doc: DocumentId;
  today: string;
  academicExtras: { abstract: boolean; presentations: boolean };
  identity: { headline: string; tagline: string };
  order: readonly OrderItem[];
}

type Flags = { ko: boolean; en: boolean; academic: boolean };

/** Filters every list by pdf[DOC_FLAG[doc]]; order as in resume.yaml; throws on an unresolved ref. */
export function buildResumeModel(input: ResumeInputs): ResumeModel {
  const { resume, doc, today, academicExtras } = input;
  const lang = DOC_LANG[doc];
  const flag = DOC_FLAG[doc];
  const profile = DOC_PROFILE[doc];
  const academic = doc === 'cv-academic';
  const flagged = <T extends { pdf: Flags }>(items: readonly T[]): T[] => items.filter((item) => item.pdf[flag]);

  const project = (slug: string) => {
    const hit = input.projects.find((p) => p.slug === slug && p.lang === lang);
    if (!hit) throw new Error(`resume-model: unknown project ref: ${slug} (${lang})`);
    return hit.data;
  };
  const publication = (id: string) => {
    const hit = input.publications.find((p) => p.id === id);
    if (!hit) throw new Error(`resume-model: unknown publication ref: ${id}`);
    return hit.data;
  };
  const award = (id: string) => {
    const hit = input.awards.find((a) => a.id === id);
    if (!hit) throw new Error(`resume-model: unknown award ref: ${id}`);
    return hit;
  };

  const p = resume.profile;
  const pubs = flagged(resume.publications).map((r) => publication(r.ref));

  // Projects section (batch 3b P1-20/P2-32): the CoG paper (if flagged for this doc) plus every flagged
  // projects-collection ref.
  const caseStudyLink = (href: string | undefined | null): string | null => (href ? canonicalUrl(pageHref(href, { lang, variant: profile.order })) : null);
  // A-17: the version's pdfProjectOrder decides the order (the game list equals the old end-month sort); a row appears
  // when its pdf flag is set for this document, and every flagged row must be in the order list.
  const refRow = (r: ResumeData['projects'][number]): ResumeModel['projects'][number] => {
    const d = project(r.ref);
    return {
      title: d.title,
      org: d.org,
      period: formatPeriod(d.period.start, d.period.end, lang),
      team: d.team,
      bullets: r.resume ? r.resume[lang] : [d.summary, d.role],
      caseStudyHref: d.status === 'card' ? null : caseStudyLink(projectBase(r.ref)),
      pageLabel: d.status === 'card' ? null : PAGE_LINK_LABEL[lang][d.status === 'summary' ? 'summary' : 'case-study'],
    };
  };
  const pp = resume.publicationProject;
  const pubRow = (): ResumeModel['projects'][number] => {
    if (!pp) throw new Error('resume-model: no publicationProject');
    const d = publication(pp.pub);
    // the period and team line live with the paper (owner 2026-12-11), as the growth infographic reads them
    if (!d.work) throw new Error(`resume-model: publication ${pp.pub} has no work (period, team) in its frontmatter`);
    return {
      title: d.shortTitle ? d.shortTitle[lang] : d.title,
      org: `${d.venueShort} · ${FORMAT_LABEL[lang][d.format]}`,
      period: formatPeriod(d.work.period.start, d.work.period.end, lang),
      team: d.work.team[lang],
      bullets: pp.resume[lang],
      caseStudyHref: caseStudyLink(d.caseStudy),
      pageLabel: d.caseStudy ? PAGE_LINK_LABEL[lang].paper : null,
    };
  };
  const listed = new Set<string>(input.order);
  for (const r of resume.projects) if (r.pdf[flag] && !listed.has(`project:${r.ref}`)) throw new Error(`resume-model: ${doc} order misses project:${r.ref}`);
  if (pp && pp.pdf[flag] && !listed.has(`pub:${pp.pub}`)) throw new Error(`resume-model: ${doc} order misses pub:${pp.pub}`);
  const projectRows: ResumeModel['projects'] = input.order.flatMap((item) => {
    const ref = parseOrderItem(item);
    if (ref.kind === 'pub') {
      if (!pp || pp.pub !== ref.id) throw new Error(`resume-model: order item ${item} has no publicationProject`);
      return pp.pdf[flag] ? [pubRow()] : [];
    }
    const r = resume.projects.find((x) => x.ref === ref.slug);
    if (!r) throw new Error(`resume-model: order item ${item} is not in resume.yaml projects`);
    return r.pdf[flag] ? [refRow(r)] : [];
  });

  const siteHref = canonicalUrl(routePath(profile.site.base, lang, profile.site.variant));

  return {
    doc,
    lang,
    builtOn: formatDate(today, lang),
    header: {
      name: p.name[lang],
      headline: input.identity.headline,
      email: p.email,
      github: `github.com/${p.github}`,
      site: { href: siteHref, label: siteHref.replace(/^https?:\/\//, '').replace(/\/$/, '') },
      location: p.location[lang],
      affiliation: p.affiliation[lang],
    },
    tagline: input.identity.tagline,
    researchInterests: p.researchInterests.pdf[flag] ? p.researchInterests.items.map((i) => i[lang]) : [],
    education: [
      ...(resume.admission && resume.admission.pdf[flag]
        ? [{ school: resume.admission.school[lang], degree: resume.admission.degree[lang], period: formatAdmission(resume.admission.start, lang), gpa: null, lab: resume.admission.lab[lang], thesis: null }]
        : []),
      ...flagged(resume.education).map((e) => ({
      school: e.school[lang],
      degree: e.degree[lang],
      period: formatPeriod(e.start, e.end, lang, { expected: e.expected }),
      gpa: `${e.gpa.value}/${e.gpa.scale}`,
      lab: e.lab ? e.lab[lang] : null,
      thesis: e.thesis && e.thesis.pdf[flag] ? e.thesis[lang] : null,
      })),
    ],
    publications: pubs.map((d) => ({
      citation: citationOf(d, lang),
      // The status note ("to appear") only while the paper has neither a PDF nor a DOI: the web's rule (publications.ts).
      // An accepted paper's talk is still ahead (owner 2026-12-10: ACM SAC 2027, April 2027): say so, not "presented".
      note: [d.format === 'Oral' && d.status === 'accepted' ? UPCOMING_TALK[lang] : FORMAT_LABEL[lang][d.format], d.pdf === null && d.doi === null ? d.statusNote?.[lang] : undefined]
        .filter((x): x is string => Boolean(x))
        .join(' · '),
      doi: d.doi,
      code: d.code,
      abstract: academic && academicExtras.abstract ? d.abstract : null,
    })),
    presentations:
      academic && academicExtras.presentations
        ? pubs
            .filter((d) => d.format === 'Oral' && d.presentedAt)
            .map((d) => ({
              title: d.title,
              venue: d.venue,
              format: d.status === 'accepted' ? UPCOMING_TALK.en : FORMAT_LABEL.en.Oral,
              // One formatter for every CV date (P2-32): the venue name plus formatDateSpan, not a bare string. The date keeps
              // its words together (no-break spaces), so a wrapped line never leaves "Apr" behind its days.
              presentedAt: d.presentedAt ? `${d.presentedAt.venue} · ${formatDateSpan(d.presentedAt.start, d.presentedAt.end, 'en').replace(/ /g, '\u00a0')}` : '',
            }))
        : [],
    researchInProgress: flagged(resume.researchInProgress).map((r) => r.text[lang]),
    projects: projectRows,
    projectsNote: resume.projectsNote && resume.projectsNote.pdf[flag] ? resume.projectsNote.ko : null,
    awards: flagged(resume.awards).map((r) => {
      const a = award(r.ref);
      return { name: a.name[lang], contest: a.contest[lang], org: a.org[lang], date: formatDate(a.date, lang) };
    }),
    activities: flagged(resume.activities).map((a) => ({
      text: a.text[lang],
      date: a.end ? formatPeriod(a.date, a.end, lang) : a.date.length === 4 ? a.date : formatYm(a.date, lang),
    })),
    certifications: flagged(resume.certifications).map((c) => ({ name: c.name[lang], issuer: c.issuer[lang], date: formatDate(c.date, lang) })),
    languages: flagged(resume.languages).map((l) => ({
      name: l.name[lang],
      level: l.level[lang],
      date: l.date ? formatDate(l.date, lang) : null,
      validUntil: l.validUntil ? formatDate(l.validUntil, lang) : null,
      expired: l.onExpire === 'mark' && isExpired(l.validUntil, today),
    })),
    training: flagged(resume.training).map((x) => ({
      name: x.name[lang],
      org: x.org[lang],
      period: formatPeriod(x.start, x.end, lang),
      hours: x.hours === undefined ? null : t(lang, 'records.hours', { n: x.hours }),
    })),
    skills: resume.skills.pdf[flag]
      ? { primary: resume.skills.primary.map((s) => s.name), familiar: resume.skills.familiar.map((s) => s.name) }
      : { primary: [], familiar: [] },
  };
}
