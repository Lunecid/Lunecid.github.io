// src/lib/library.ts — every work of the site in one shape, for the game version's library: the big screen and the shelf on
// the home, the list beside every work page and the covers of the library page. A paper and a project hold different
// facts, so each brings its own rows (tools or methods, the size of the data or of the team).
import type { ImageMetadata } from 'astro';
import { tagKey, tagLabel, type TagKey } from '../content/tags';
import { libraryCopy, type LibraryCopy } from '../data/copy/library';
import type { Lang } from '../i18n/ui';
import { getVariant } from '../variants';
import { resolveDeep, talkPhrase } from './facts';
import { pageHref, projectBase, type HrefContext } from './links';
import { getFactSource, resolveOrder, type OrderedItem } from './portfolio';
import { awardStickerText, glue, hasProjectPage, middotLine, yearSpan } from './projects';

export type LibraryKind = 'research' | 'project';
export type FeatIcon = 'mic' | 'book' | 'cup' | 'medal';

export interface LibraryWork {
  /** The project's slug or the publication's id. */
  id: string;
  kind: LibraryKind;
  title: string;
  /** Under the title: when and where. */
  from: string;
  year: string;
  /** One sentence about the work. */
  line: string;
  picture: { src: ImageMetadata; alt: string; fit: 'contain' | 'cover' } | null;
  /** What a work without a picture says on its tile: the team and the owner's part. */
  part: string | null;
  /** The work's own page; null: it has none. */
  href: string | null;
  tagKeys: TagKey[];
  tags: string[];
  /** What it earned: a talk, an acceptance, a prize, a rank. */
  feat: { text: string; icon: FeatIcon } | null;
  /** The prize in one word for a small tile ('최우수상'). */
  prize: string | null;
  /** The owner's own part in a team's work, in a few words. */
  role: string | null;
  rows: { label: string; text: string }[];
  pdf: string | null;
}

/** '부산광역시 · 2025 Big Data 활용 대회(DX CHALLENGE)' → '부산광역시'. */
const place = (org: string): string => org.split(' · ')[0] ?? org;
/** A short phrase stays on one line; 'oral presentation (upcoming)' is wider than a cover and may turn at its spaces. */
const whole = (text: string): string => (text.length > 20 ? text : glue(text));

function toWork(item: OrderedItem, copy: LibraryCopy, ctx: HrefContext): LibraryWork {
  const { lang } = ctx;
  const { terms } = copy;
  if (item.kind === 'pub') {
    const d = item.entry.data;
    const own = copy.papers[item.id];
    if (!own) throw new Error(`library: ${item.id} has no words in src/data/copy/library.ts`);
    const tagKeys = [...(d.card?.tags ?? own.tags ?? [])];
    const tags = tagKeys.map((key) => tagLabel(key, lang));
    return {
      id: item.id,
      kind: 'research',
      title: d.shortTitle ? d.shortTitle[lang] : d.title,
      from: own.from ?? middotLine([glue(d.venueShort), whole(talkPhrase(d, lang))]),
      year: String(d.year),
      line: own.line ?? d.tldr[lang],
      picture: { src: d.thumbnail.src, alt: lang === 'ko' ? d.thumbnail.altKo : d.thumbnail.alt, fit: 'contain' },
      part: null,
      href: d.caseStudy ? pageHref(d.caseStudy, ctx) : null,
      tagKeys,
      tags,
      feat: { text: own.feat, icon: d.format === 'Oral' && d.status === 'published' ? 'mic' : 'book' },
      prize: null,
      role: null,
      rows: [
        { label: terms.genre, text: tags.join(', ') },
        d.card ? { label: terms.tools, text: middotLine(d.card.tools) } : { label: terms.method, text: middotLine((own.method ?? '').split(' · ')) },
        { label: terms.scale, text: middotLine(own.scale.split(' · ')) },
      ],
      pdf: d.pdf,
    };
  }
  const d = item.entry.data;
  const result = copy.results[item.slug];
  const role = copy.parts[item.slug];
  if (!role) throw new Error(`library: the owner's part in ${item.slug} is missing in src/data/copy/library.ts`);
  const award = d.award ? (d.award.name.includes('(') ? d.award.name : `${d.award.name} · ${d.award.org}`) : undefined;
  const feat = award ?? result;
  return {
    id: item.slug,
    kind: 'project',
    title: d.title,
    from: middotLine([yearSpan(d.period.start, d.period.end), place(d.org)]),
    year: d.period.end.slice(0, 4),
    line: d.summary,
    picture: d.cover ? { src: d.cover.src, alt: d.cover.alt, fit: d.cover.fit === 'contain' ? 'contain' : 'cover' } : null,
    part: d.cover ? null : middotLine([glue(d.team), role]),
    href: hasProjectPage(d) ? pageHref(projectBase(item.slug), ctx) : null,
    tagKeys: d.tags.map((label) => tagKey(label)),
    tags: [...d.tags],
    feat: feat ? { text: feat, icon: award ? 'cup' : 'medal' } : null,
    prize: d.award ? awardStickerText(d.award.name) : null,
    role,
    rows: [
      { label: terms.genre, text: d.tags.join(', ') },
      { label: terms.tools, text: middotLine(d.tools) },
      { label: terms.team, text: d.team },
    ],
    pdf: null,
  };
}

export interface Library {
  copy: LibraryCopy;
  works: LibraryWork[];
}

/** The list beside every work's page: the papers, then the projects, each in the library's order. */
export const byKind = ({ copy, works }: Library) => (['research', 'project'] as const).map((kind) => ({ kind, label: copy.tabs[kind], works: works.filter((work) => work.kind === kind) }));

/** The library in the game version's order, with its words in the page language. */
export async function getLibrary(lang: Lang): Promise<Library> {
  const ctx: HrefContext = { lang, variant: 'game' };
  const copy = resolveDeep(libraryCopy[lang], lang, await getFactSource());
  const items = await resolveOrder(getVariant('game').orders.projectsOrder, lang);
  return { copy, works: items.map((item) => toWork(item, copy, ctx)) };
}
