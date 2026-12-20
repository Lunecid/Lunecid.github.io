// src/lib/publications.ts — publication entries → the card data used on home, /research/ and /records/,
// and the paper page data of /research/<id>/ (D-15: abstract only, in paper typography).
import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { tagLabel } from '../content/tags';
import type { Lang } from '../i18n/ui';
import { FORMAT_PHRASE, talkPhrase } from './facts';
import { pageHref, type HrefContext } from './links';
import { glue, middotLine, type CartridgeProps } from './projects';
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
  oral: boolean;
  tldr: string;
  abstract: string;
  abstractLang: Lang; // ko page shows abstractKo (abstractLang 'ko'); en shows abstract
  bibtex: string;
  pdf: string | null;
  doi: string | null;
  code: string | null;
  statusNote: string | null; // e.g. 'IEEE Xplore 게재 예정' when pdf and doi are null
  thumb: ImageMetadata;
  thumbAlt: string; // altKo on ko pages
}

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
    oral: d.format === 'Oral',
    // owner 2026-12-11: the general version reads a paper's general implication where it has one (tldrData)
    tldr: (ctx.variant === 'data' && d.tldrData ? d.tldrData : d.tldr)[lang],
    abstract: lang === 'ko' ? d.abstractKo : d.abstract,
    abstractLang: lang,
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

export interface PaperPageData {
  id: string;
  venueLine: string; // running header: BibTeX booktitle (or journal), else venue; a paper in Korean's Korean venue on ko
  venueLang?: Lang; // absent: 'en'
  title: string; // the page <h1>: the English title, or a paper in Korean's Korean title on its ko page
  titleLang?: Lang; // absent: 'en'
  titleKo: string | null; // ko page only: an English paper's Korean title (국문 제목)
  titleEn?: string | null; // ko page only: a paper in Korean's English title (영문 제목)
  inKorean?: boolean; // en page: the paper is written in Korean
  authors: { name: string; me: boolean; affiliation: string[] }[]; // English names, no e-mail; Korean ones for a paper in Korean on ko
  authorsLang?: Lang; // absent: 'en'
  abstract: string; // English original on both pages
  keywords: string[]; // IEEEkeywords, [] when the paper has none
  keywordsRunIn?: 'Index Terms' | 'Keywords'; // absent: 'Index Terms'
  abstractKo: string | null; // ko page only
  keywordsKo?: { runIn: string; items: string[] } | null; // ko page only, a paper in Korean's keyword line
  koreanFirst?: boolean; // a paper in Korean's ko page: its Korean abstract comes first
  presentation: string | null; // e.g. 'Oral presentation · Madrid, Spain · Sep 1–4, 2026'
  statusNote: string | null; // e.g. 'To appear in IEEE Xplore' while pdf and doi are null (same rule as the cards)
  code: string | null;
  doi: string | null;
  pdf: string | null;
  bibtex: string;
}

/** One publication → the paper page of /research/<id>/ (ko adds the Korean title and abstract). */
export function toPaperPage(entry: CollectionEntry<'publications'>, lang: Lang): PaperPageData {
  const d = entry.data;
  const pending = d.pdf === null && d.doi === null;
  const ko = koreanView(d, lang);
  return {
    id: entry.id,
    venueLine: ko ? (d.venueKo ?? d.venue) : (bibtexField(d.bibtex, 'booktitle') ?? bibtexField(d.bibtex, 'journal') ?? d.venue),
    venueLang: ko ? 'ko' : 'en',
    title: ko ? (d.titleKo ?? d.title) : d.title,
    titleLang: ko ? 'ko' : 'en',
    titleKo: lang === 'ko' && !ko ? (d.titleKo ?? null) : null,
    titleEn: ko ? d.title : null,
    inKorean: lang === 'en' && d.language === 'ko',
    authors: d.authors.map((a) => ({ name: ko ? (a.nameKo ?? a.name) : a.name, me: a.me, affiliation: (ko ? a.affiliationKo : undefined) ?? a.affiliation ?? [] })),
    authorsLang: ko ? 'ko' : 'en',
    abstract: d.abstract,
    keywords: d.keywords ?? [],
    keywordsRunIn: d.keywordsRunIn,
    abstractKo: lang === 'ko' ? d.abstractKo : null,
    keywordsKo: lang === 'ko' ? (d.keywordsKo ?? null) : null,
    koreanFirst: ko,
    presentation: d.presentation?.[lang] ?? null,
    statusNote: pending ? (d.statusNote?.[lang] ?? null) : null,
    code: d.code,
    doi: d.doi,
    pdf: d.pdf,
    bibtex: d.bibtex.trimEnd(),
  };
}

// talkPhrase moved to ./facts (next to FORMAT_PHRASE) so the growth infographic can say an upcoming talk too; re-exported.
export { talkPhrase };

/**
 * The CoG card on home and /projects/ (A-16; views built it by hand from src/data/copy/home.ts until P1-7b): title =
 * shortTitle, meta = the card's tool line, tags = card.tags, the thumbnail as a contained cover (the paper's Fig. 1,
 * owner decision 2026-10-05: Fig. 1 is the cover (reverses F-045)),
 * an ORAL sticker for an oral paper.
 */
export function toPaperCartridge(entry: CollectionEntry<'publications'>, lang: Lang, href: string | null): CartridgeProps {
  const d = entry.data;
  if (!d.card) throw new Error(`publications: ${entry.id} has no card (tags, tools) in its frontmatter`);
  return {
    ...(href === null ? {} : { href }),
    title: d.shortTitle ? d.shortTitle[lang] : d.title,
    meta: d.card.tools.join(' · '),
    tagKeys: [...d.card.tags],
    tags: d.card.tags.map((key) => tagLabel(key, lang)),
    cover: d.thumbnail.src,
    coverFit: 'contain',
    ...(d.format === 'Oral' ? { sticker: { text: 'ORAL', sr: FORMAT_PHRASE[lang].Oral, kind: 'oral' as const } } : {}),
    // the wall-label line (owner 2026-11-28): the venue (its short name carries the year) and the presentation format,
    // its first letter a capital (it opens a part of the line: 'IEEE CoG 2026 · Oral presentation'); each part is one
    // unbroken unit, so the line wraps only after the middot. An accepted paper's talk is still ahead (2026-12-10: ACM SAC
    // 2027, April 2027), so its line says so, as the paper page's status line does ('구두 발표 예정').
    credit: middotLine([glue(d.venueShort), glue(talkPhrase(d, lang).replace(/^\p{Ll}/u, (letter) => letter.toUpperCase()))]),
    wide: true,
    ...(href !== null && hasCase(entry.id) ? { caseId: entry.id } : {}),
  };
}
