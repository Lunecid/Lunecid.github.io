// src/lib/paper-page.ts — one paper's page as data, the sister of project-page.ts: its picture, its record (who, where,
// when, in what state), its links and the case study it has. Each version draws it in its own way (src/views/game,
// src/views/data).
import type { CollectionEntry } from 'astro:content';
import { RIOT_NOTICE_ON_PAGES } from '../config';
import { libraryCopy } from '../data/copy/library';
import { paperCopy, type PaperCopy, type PaperWords } from '../data/copy/paper';
import type { Lang } from '../i18n/ui';
import { t } from '../i18n/utils';
import type { NoticeKey } from '../types';
import { paperMetaFor } from '../variants';
import type { VariantId } from '../variants/ids';
import { resolveDeep } from './facts';
import { getFactSource, getPerson } from './portfolio';
import type { PagePicture } from './project-page';
import { glue, middotLine } from './projects';
import { CASE_IDS, paragraphs, toPaperCard, toPaperPage, type PaperPageData } from './publications';

type Author = CollectionEntry<'publications'>['data']['authors'][number];

export interface RecordRow {
  term: string;
  text: string;
  /** The language of a name or a venue kept in its own language. */
  lang?: Lang;
}
export interface Abstract {
  /** Only the English original has one, so both languages of a page have the same anchors. */
  id?: 'abstract';
  title: string;
  lang: Lang;
  text: string[];
}
export interface PaperView {
  paper: PaperPageData;
  copy: PaperCopy;
  words: PaperWords;
  meta: { title: string; description: string };
  /** The short name the site calls the paper by. */
  title: string;
  /** The paper's summary in this version. */
  summary: string;
  picture: PagePicture;
  authors: string;
  /** Where it appeared, the talk or the degree, what is still to come. */
  record: RecordRow[];
  scale: RecordRow;
  links: { href: string; label: string }[];
  /** The address to ask for a text that is not posted. */
  request: string | null;
  caseId: string | null;
  notices: NoticeKey[];
}

/** '백성은(제1저자) · 권준호(지도교수)'; the one author of a thesis needs no role. */
export function authorsLine(authors: readonly Pick<Author, 'name' | 'nameKo'>[], advisor: string, lang: Lang, roles: PaperCopy['roles']): string {
  const name = (author: Pick<Author, 'name' | 'nameKo'>): string => (lang === 'ko' ? (author.nameKo ?? author.name) : author.name);
  if (authors.length === 1) return name(authors[0]!);
  return middotLine(
    authors.map((author, i) => {
      const role = i === 0 ? roles.first : advisor.includes(name(author)) ? roles.advisor : null;
      return `${glue(name(author))}${role === null ? '' : `${lang === 'ko' ? '' : ' '}(${glue(role)})`}`;
    }),
  );
}

/** '석사 학위논문: 교전 가치의 …' turns at its colon, not after the first word behind it; no title turns at a hyphen. */
export function titleLines(title: string): string {
  return title.replace(/(?<=: [가-힣]+) /, '\u00A0').replaceAll('-', '-\u2060');
}

/** One line where every author has the same affiliation, else a line an author. */
export function affiliationLines(authors: PaperPageData['authors']): string[] {
  const lines = authors.map((author) => author.affiliation.join(', '));
  return new Set(lines).size === 1 ? lines.slice(0, 1) : authors.map((author, i) => `${author.name}: ${lines[i]}`);
}

/** The number a paper gives its figure, as the picture's alt text says it ('논문 그림 1.2, …' → 1.2). */
export function figureNumber(alt: string): number | null {
  const number = /(?:그림|Figure) (\d+(?:\.\d+)?)/.exec(alt)?.[1];
  return number === undefined ? null : Number(number);
}

/** The abstracts in the order they are read: the paper's own language first. */
export function abstractsOf(paper: PaperPageData, copy: PaperCopy, lang: Lang): Abstract[] {
  const english: Abstract = { id: 'abstract', title: paper.koreanFirst ? copy.abstractEn : t(lang, 'research.abstract'), lang: 'en', text: paragraphs(paper.abstract) };
  if (paper.abstractKo === null) return [english];
  const korean: Abstract = { title: t(lang, 'paper.abstractKo'), lang: 'ko', text: paragraphs(paper.abstractKo) };
  return paper.koreanFirst ? [korean, english] : [english, korean];
}

export async function getPaperPage(entry: CollectionEntry<'publications'>, lang: Lang, variant: VariantId): Promise<PaperView> {
  const { data } = entry;
  const facts = await getFactSource();
  const copy = resolveDeep(paperCopy[lang], lang, facts);
  const shelf = resolveDeep(libraryCopy[lang], lang, facts);
  const words = copy.papers[entry.id];
  const own = shelf.papers[entry.id];
  if (!words || !own) throw new Error(`paper page: ${entry.id} has no words in src/data/copy/paper.ts or library.ts`);
  const paper = toPaperPage(entry, lang);
  const card = toPaperCard(entry, { lang, variant });
  const person = await getPerson();
  const { rows } = copy;
  return {
    paper,
    copy,
    words,
    meta: paperMetaFor(entry.id, lang, variant, facts),
    title: data.shortTitle?.[lang] ?? card.title,
    summary: card.tldr,
    picture: { src: card.thumb, alt: card.thumbAlt, caption: words.caption, number: figureNumber(card.thumbAlt), table: null, video: null },
    authors: authorsLine(data.authors, person.advisor[lang], lang, copy.roles),
    // a state that names the place ('데이타베이스연구 게재 예정') is the place's own row
    record: [
      ...(paper.statusNote?.includes(card.venue)
        ? [{ term: rows.place[data.format], text: paper.statusNote }]
        : [{ term: rows.place[data.format], text: card.venue, lang: card.venueLang }]),
      ...(paper.presentation ? [{ term: data.format === 'Thesis' ? rows.degree : rows.talk, text: paper.presentation }] : []),
      ...(paper.statusNote && !paper.statusNote.includes(card.venue) ? [{ term: rows.state, text: paper.statusNote }] : []),
    ],
    scale: { term: shelf.terms.scale, text: own.scale },
    links: [
      ...(paper.pdf ? [{ href: paper.pdf, label: shelf.pdf }] : []),
      ...(paper.doi ? [{ href: `https://doi.org/${paper.doi}`, label: t(lang, 'research.doi') }] : []),
      ...(paper.code ? [{ href: paper.code, label: shelf.code }] : []),
    ],
    request: paper.pdf ? null : person.email,
    caseId: (CASE_IDS as readonly string[]).includes(entry.id) ? entry.id : null,
    notices: RIOT_NOTICE_ON_PAGES ? ['riot'] : [],
  };
}
