// src/lib/records-page.ts — the records page as data: the person, the résumé PDFs and every list of the résumé. resume.yaml is
// the one source the page shares with the PDFs, so grades, dates and prize names here equal theirs. Each version draws the
// page in its own way (src/views/game, src/views/data).
import { SITE } from '../config';
import { homeCopy } from '../data/copy/home';
import { recordsCopy, type RecordsCopy } from '../data/copy/records';
import type { Lang } from '../i18n/ui';
import { t } from '../i18n/utils';
import type { CertificateId } from '../types';
import type { VariantId } from '../variants/ids';
import { getVariant, pageMetaFor, resolveIdentity } from '../variants';
import { buildCertificate, type Certificate } from './certificates';
import { resolveDeep } from './facts';
import { pageHref } from './links';
import { getAwards, getDocuments, getFactSource, getProjects, getPublications, getResume } from './portfolio';
import { projectSlug } from './projects';
import { toPaperCard, type PaperCardData } from './publications';
import { awardItems, credentialItems, educationSteps, projectSummaryItems, recordJumps, skillGroups, todayIso, type AwardItem, type CredentialItem, type EducationStep, type ProjectSummaryItem, type SkillItem } from './records';

export interface RecordsPerson {
  name: string;
  headline: string;
  /** What is ahead: one line an event. */
  status: string[];
  tagline: string;
  /** Who I am in a few sentences. */
  about: string;
  /** The PDFs, the résumé in the language of the page first. */
  documents: { id: string; label: string; href: string }[];
  contacts: { label: string; href: string }[];
}
export interface RecordsPage {
  meta: { title: string; description: string };
  copy: RecordsCopy;
  person: RecordsPerson;
  /** The in-page links, each with the number of entries it leads to. */
  jumps: { href: string; label: string; count: number }[];
  steps: EducationStep[];
  /** The page of the thesis the education list names. */
  thesisHref: string | null;
  papers: PaperCardData[];
  projects: ProjectSummaryItem[];
  awards: AwardItem[];
  certificates: Partial<Record<CertificateId, Certificate>>;
  credentials: { id: string; title: string; items: CredentialItem[] }[];
  skills: { primary: SkillItem[]; familiar: SkillItem[] };
}

export async function getRecordsPage(lang: Lang, variant: VariantId): Promise<RecordsPage> {
  const ctx = { lang, variant };
  const v = getVariant(variant);
  const facts = await getFactSource();
  const identity = resolveIdentity(v, lang, facts);
  const resume = await getResume();
  const prizes = await getAwards();
  const works = await getProjects(lang);
  const publications = await getPublications();
  const files = await getDocuments();

  const primary = v.documents.resume[lang];
  const documents = [primary, ...v.documents.list.filter((id) => id !== primary)].map((id) => {
    const file = files.find((x) => x.id === id);
    if (!file) throw new Error(`records: no document ${id}`);
    return { id, label: file.label[lang], href: file.href };
  });
  const steps = educationSteps(resume, lang);
  // the résumé says which papers, the research page in what order
  const refs = resume.publications.map(({ ref }) => ref);
  const papers = publications.filter((entry) => refs.includes(entry.id)).map((entry) => toPaperCard(entry, ctx));
  if (papers.length !== refs.length) throw new Error(`records: a publication of ${refs.join(', ')} is unknown`);
  const projects = projectSummaryItems(v.orders.recordsProjectsOrder.map((item) => ({ ref: item.slice('project:'.length) })), works, ctx);
  const awards = awardItems(resume.awards, prizes, ctx, {});
  const certificates = (await Promise.all(prizes.map((prize) => buildCertificate(prize, lang)))).filter((c): c is Certificate => c !== null);
  const lists = credentialItems(resume, lang, todayIso());
  const credentials = (['activities', 'certifications', 'languages', 'training'] as const).map((id) => ({ id, title: t(lang, `records.${id}`), items: lists[id] }));
  const skills = skillGroups(resume.skills, ctx, {
    projects: Object.fromEntries(works.map((work) => [projectSlug(work), work.data.title])),
    stories: Object.fromEntries(publications.filter((entry) => entry.data.caseStudy).map((entry) => [entry.id, entry.data.shortTitle?.[lang] ?? entry.data.title])),
    codes: Object.fromEntries(publications.flatMap((entry) => (entry.data.code ? [[entry.id, { href: entry.data.code, label: t(lang, 'records.paperCode', { venue: entry.data.venueShort }) }]] : []))),
  });
  const counts: Record<string, number> = {
    '#education': steps.length,
    '#publications': papers.length,
    '#projects': projects.length,
    '#awards': awards.length,
    '#inventory': credentials.reduce((sum, list) => sum + list.items.length, 0),
    '#skills': skills.primary.length + skills.familiar.length,
    '#documents': documents.length,
  };
  const thesis = publications.find((entry) => entry.data.format === 'Thesis')?.data.caseStudy;
  const { scholar, orcid } = resume.researchIds;

  return {
    meta: pageMetaFor('records', lang, variant, facts),
    copy: resolveDeep(recordsCopy[lang], lang, facts),
    person: {
      name: resume.profile.name[lang],
      // the game version names the gamer too, as on its home; its résumé keeps the headline
      headline: variant === 'game' ? homeCopy[lang].role : identity.headline,
      status: identity.status.split(' · '),
      tagline: identity.tagline,
      about: identity.about,
      documents,
      contacts: [
        { label: SITE.email, href: `mailto:${SITE.email}` },
        { label: 'GitHub', href: SITE.githubUrl },
        { label: 'DACON', href: SITE.daconUrl },
        ...(scholar ? [{ label: 'Google Scholar', href: scholar }] : []),
        ...(orcid ? [{ label: 'ORCID', href: orcid }] : []),
      ],
    },
    jumps: recordJumps(lang).map((jump) => ({ ...jump, count: counts[jump.href]! })),
    steps,
    thesisHref: thesis ? pageHref(thesis, ctx) : null,
    papers,
    projects,
    awards,
    certificates: Object.fromEntries(certificates.map((c) => [c.id, c])),
    credentials,
    skills,
  };
}
