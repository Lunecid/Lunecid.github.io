// src/lib/publications.ts — publication entries → the card data used on home, /research/ and /records/,
// and the paper page data of /research/<id>/ (D-15: abstract only, in paper typography).
import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n/ui';
import { t } from '../i18n/utils';
import { talkPhrase } from './facts';
import { pageHref, type HrefContext } from './links';
import { CASE_ID } from '../data/research/cog-2026-case';

/** Publications with a case-study overlay (src/lib/case/*): their cards and lists open it; /case/<id>/<lang>.json. */
export const CASE_IDS = [CASE_ID] as const;
const hasCase = (id: string): boolean => (CASE_IDS as readonly string[]).includes(id);

/**
 * Owner 2026-12-20: a paper written in Korean (the Database Research paper, the M.S. thesis) is shown in its own language
 * on Korean pages — its Korean title, the authors' Korean names, the venue's Korean name — and as its English record on
 * English pages, marked "(in Korean)". An English paper reads the same on both, with the Korean title as a gloss on ko.
 */
export const koreanView = (d: { language: 'en' | 'ko' }, lang: Lang): boolean => d.language === 'ko' && lang === 'ko';

/** An abstract's paragraphs: the thesis abstract has three (a blank line in the frontmatter); the papers one each. */
export const paragraphs = (text: string): string[] => text.split(/\n+/).map((p) => p.trim()).filter((p) => p !== '');

export interface PaperCardData {
  id: string;
  href: string | null; // caseStudy page (pageHref) or null
  caseId: string | null; // the case-study overlay this card's paper link opens (D1), when it has a page and a case
  title: string; // the Korean title of a paper in Korean on ko pages, else the English title
  titleLang?: Lang; // the language of `title` (absent: 'en')
  titleGloss: string | null; // ko pages only: an English paper's Korean title, or a paper in Korean's English title
  glossLang?: Lang; // the language of the gloss (absent: 'ko'); 'en' marks it 영문 제목
  inKorean?: boolean; // en pages: the paper is written in Korean ("(in Korean)" after the title)
  thesis?: boolean; // a degree thesis (format 'Thesis'): the general plate counts it apart from the papers
  authors: { name: string; me: boolean }[]; // English names (paper byline); Korean names for a paper in Korean on ko pages
  authorsLang?: Lang; // absent: 'en'
  venue: string; // the venue's Korean name for a paper in Korean on ko pages
  venueLang?: Lang; // absent: 'en'
  venueShort: string;
  year: number;
  talk: string | null; // the paper's own talk in words: '구두 발표', '구두 발표 예정' while it is still ahead; null without one
  tldr: string;
  sheets: AbstractSheet[]; // the abstract: English, on ko pages the Korean one behind it
  bibtex: string;
  pdf: string | null;
  doi: string | null;
  code: string | null;
  statusNote: string | null; // e.g. 'IEEE Xplore 게재 예정' when pdf and doi are null
  thumb: ImageMetadata;
  thumbAlt: string; // altKo on ko pages
}

/** With a capital first letter, as a phrase that stands alone in English ('Oral presentation'). */
const sentence = (phrase: string): string => phrase.charAt(0).toUpperCase() + phrase.slice(1);

export function toPaperCard(entry: CollectionEntry<'publications'>, ctx: HrefContext): PaperCardData {
  const lang = ctx.lang;
  const d = entry.data;
  const pending = d.pdf === null && d.doi === null;
  const ko = koreanView(d, lang);
  return {
    id: entry.id,
    href: d.caseStudy ? pageHref(d.caseStudy, ctx) : null,
    caseId: d.caseStudy && hasCase(entry.id) ? entry.id : null,
    title: ko ? (d.titleKo ?? d.title) : d.title,
    titleLang: ko ? 'ko' : 'en',
    titleGloss: lang === 'ko' ? (ko ? d.title : (d.titleKo ?? null)) : null,
    glossLang: ko ? 'en' : 'ko',
    inKorean: lang === 'en' && d.language === 'ko',
    thesis: d.format === 'Thesis',
    authors: d.authors.map((a) => ({ name: ko ? (a.nameKo ?? a.name) : a.name, me: a.me })),
    authorsLang: ko ? 'ko' : 'en',
    venue: ko ? (d.venueKo ?? d.venue) : d.venue,
    venueLang: ko ? 'ko' : 'en',
    venueShort: ko ? (d.venueShortKo ?? d.venueShort) : d.venueShort,
    year: d.year,
    talk: d.format === 'Oral' || d.format === 'Poster' ? sentence(talkPhrase(d, lang)) : null,
    // owner 2026-12-11: the general version reads a paper's general implication where it has one (tldrData)
    tldr: (ctx.variant === 'data' && d.tldrData ? d.tldrData : d.tldr)[lang],
    sheets: abstractSheets(entry, lang),
    bibtex: d.bibtex.trimEnd(),
    pdf: d.pdf,
    doi: d.doi,
    code: d.code,
    statusNote: pending ? (d.statusNote?.[lang] ?? null) : null,
    thumb: d.thumbnail.src,
    thumbAlt: lang === 'ko' ? d.thumbnail.altKo : d.thumbnail.alt,
  };
}

/**
 * Value of one field of a BibTeX entry (`booktitle = {…}` or `booktitle = "…"`), with the protective inner
 * braces removed (`{League of Legends}` → `League of Legends`) and whitespace collapsed; null when absent.
 */
export function bibtexField(bibtex: string, field: string): string | null {
  const name = field.replace(/[^a-z]/gi, '');
  const match = new RegExp(`(?:^|[\\s,{])${name}\\s*=\\s*(?:\\{((?:[^{}]|\\{[^{}]*\\})*)\\}|"([^"]*)")`, 'i').exec(bibtex);
  const raw = match ? (match[1] ?? match[2]) : undefined;
  if (raw === undefined) return null;
  const value = raw.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
  return value === '' ? null : value;
}

/** One author as a paper prints them: the name over the lines of the affiliation, never an e-mail address. */
export interface PaperAuthor {
  name: string;
  me: boolean;
  affiliation: string[];
}

/** One sheet of a paper's abstract: the head of a first page and the text, in one language. */
export interface AbstractSheet {
  lang: Lang;
  running: { text: string; lang: Lang }; // the line over a page: where the paper appeared
  title: string | null; // null where the paper has no title in this language
  inKorean: boolean; // en pages: the paper is written in Korean
  authors: PaperAuthor[]; // [] on a translation, whose names are on the sheet before it
  label: string; // the words the paper prints before its text ('Abstract') …
  text: string[];
  terms: { label: string; items: string[] } | null; // … and before its keywords ('Index Terms')
  translated: boolean; // the Korean version of an English paper's abstract, made for this site
}

/** The abstract as sheets: the English one first, whatever the paper's language, and on ko pages the Korean one after it. */
export function abstractSheets(entry: CollectionEntry<'publications'>, lang: Lang): AbstractSheet[] {
  const d = entry.data;
  const own = d.language === 'ko';
  const english: AbstractSheet = {
    lang: 'en',
    running: { text: bibtexField(d.bibtex, 'booktitle') ?? bibtexField(d.bibtex, 'journal') ?? d.venue, lang: 'en' },
    title: d.title,
    inKorean: own && lang === 'en',
    authors: d.authors.map((a) => ({ name: a.name, me: a.me, affiliation: a.affiliation ?? [] })),
    label: 'Abstract',
    text: paragraphs(d.abstract),
    terms: d.keywords ? { label: d.keywordsRunIn ?? 'Index Terms', items: d.keywords } : null,
    translated: false,
  };
  if (lang === 'en') return [english];
  const korean: AbstractSheet = {
    lang: 'ko',
    running: own && d.venueKo ? { text: d.venueKo, lang: 'ko' } : english.running,
    title: d.titleKo ?? null,
    inKorean: false,
    authors: own ? d.authors.map((a) => ({ name: a.nameKo ?? a.name, me: a.me, affiliation: a.affiliationKo ?? a.affiliation ?? [] })) : [],
    label: t(lang, 'paper.abstractKo'),
    text: paragraphs(d.abstractKo),
    terms: d.keywordsKo ? { label: d.keywordsKo.runIn, items: d.keywordsKo.items } : null,
    translated: !own,
  };
  return [english, korean];
}

export interface PaperPageData {
  id: string;
  title: string; // the page <h1>: the English title, or a paper in Korean's Korean title on its ko page
  titleLang?: Lang; // absent: 'en'
  titleKo: string | null; // ko page only: an English paper's Korean title (국문 제목)
  titleEn?: string | null; // ko page only: a paper in Korean's English title (영문 제목)
  inKorean?: boolean; // en page: the paper is written in Korean
  authors: PaperAuthor[]; // English names; Korean ones for a paper in Korean on ko
  authorsLang?: Lang; // absent: 'en'
  presentation: string | null; // e.g. 'Oral presentation · Madrid, Spain · Sep 1–4, 2026'
  statusNote: string | null; // e.g. 'To appear in IEEE Xplore' while pdf and doi are null (same rule as the cards)
  code: string | null;
  doi: string | null;
  pdf: string | null;
  bibtex: string;
}

/** One publication → what the page of /research/<id>/ says about it besides its abstract (abstractSheets above). */
export function toPaperPage(entry: CollectionEntry<'publications'>, lang: Lang): PaperPageData {
  const d = entry.data;
  const pending = d.pdf === null && d.doi === null;
  const ko = koreanView(d, lang);
  return {
    id: entry.id,
    title: ko ? (d.titleKo ?? d.title) : d.title,
    titleLang: ko ? 'ko' : 'en',
    titleKo: lang === 'ko' && !ko ? (d.titleKo ?? null) : null,
    titleEn: ko ? d.title : null,
    inKorean: lang === 'en' && d.language === 'ko',
    authors: d.authors.map((a) => ({ name: ko ? (a.nameKo ?? a.name) : a.name, me: a.me, affiliation: (ko ? a.affiliationKo : undefined) ?? a.affiliation ?? [] })),
    authorsLang: ko ? 'ko' : 'en',
    presentation: d.presentation?.[lang] ?? null,
    statusNote: pending ? (d.statusNote?.[lang] ?? null) : null,
    code: d.code,
    doi: d.doi,
    pdf: d.pdf,
    bibtex: d.bibtex.trimEnd(),
  };
}
