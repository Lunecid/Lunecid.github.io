// src/lib/projects.ts — project collection helpers shared by home, /projects/, project pages and records.
import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n/ui';
import { formatPeriod, splitEntryId, t } from '../i18n/utils';
import type { ProjectFrontmatter } from '../content/schemas';
import { tagKey, type TagKey } from '../content/tags';
import { pageHref, projectBase, type HrefContext } from './links';

export type ProjectEntry = CollectionEntry<'projects'>;

export interface CartridgeProps {
  /** Omitted for a status 'card' project (no page, D-4): the card is not a link and shows `summary` instead. */
  href?: string;
  title: string;
  meta: string;
  summary?: string;
  tagKeys: TagKey[];
  tags: string[];
  cover?: ImageMetadata;
  coverPosition?: string;
  /** 'contain': the whole figure on a white plate (a chart with text, P1-6); default 'cover'. */
  coverFit?: 'cover' | 'contain';
  /**
   * No real figure (P1-6): a designed HUD plate from the project's own metadata (ID, period, first tag) instead of an
   * empty box. Never a drawn chart: the plate shows no data it does not have.
   */
  plate?: { id: string; period: string; tag?: string };
  /** Fix round 1: the paper's AUC result drawn as the label (AucLabel.astro). No builder sets it since P1-8 (the CoG
   *  card shows the paper's Fig. 1 as its cover, owner decision 2026-10-05: Fig. 1 is the cover (reverses F-045)). */
  chart?: { kind: 'auc-overall'; lang: Lang };
  sticker?: { text: string; sr?: string; kind: 'oral' | 'award' };
  /**
   * The work's wall-label line (owner 2026-11-28: the general version reads like a museum guide): the year(s), where it
   * was made and its award, as a museum caption gives date and credit line. Only the general version's cards show it.
   */
  credit?: string;
  wide?: boolean;
  headingLevel?: 2 | 3;
  /** The case-study overlay the card's link opens on a plain click (D1; data-case, src/scripts/case-trigger.ts). */
  caseId?: string;
}

/** 'ko/kickick-park' → 'kickick-park'. Throws for ids without a locale folder. */
export function projectSlug(entry: { id: string }): string {
  return splitEntryId(entry.id).slug;
}

/** false for status 'card' (short card only, D-4): no /projects/<slug>/ page and no link to one. */
export function hasProjectPage(data: Pick<ProjectFrontmatter, 'status'>): boolean {
  return data.status !== 'card';
}

/**
 * ≤6 rows (spec §5 PROJECT DETAILS): type · team, period, affiliation, my role, tools. When the project lists
 * teamTools (D-9), the tools row becomes "tools I used" and a "team tools" row follows it.
 */
export function projectDetailRows(
  data: Pick<ProjectFrontmatter, 'type' | 'team' | 'period' | 'org' | 'role' | 'tools' | 'teamTools'>,
  lang: Lang,
): { label: string; value: string }[] {
  const team = data.teamTools && data.teamTools.length > 0 ? data.teamTools : null;
  return [
    { label: t(lang, 'project.type'), value: `${data.type} · ${data.team}` },
    { label: t(lang, 'project.period'), value: formatPeriod(data.period.start, data.period.end, lang) },
    { label: t(lang, 'project.org'), value: data.org },
    { label: t(lang, 'project.role'), value: data.role },
    { label: t(lang, team ? 'project.myTools' : 'project.tools'), value: data.tools.join(', ') },
    ...(team ? [{ label: t(lang, 'project.teamTools'), value: team.join(', ') }] : []),
  ];
}

export function cartridgeMeta(tools: readonly string[]): string {
  return tools.slice(0, 2).join(' · ');
}

/** '2025-05', '2025-07' → '2025'; '2023-09', '2024-01' → '2023–2024' (a wall label dates a work by its years). */
export function yearSpan(start: string, end: string): string {
  const [from, to] = [start.slice(0, 4), end.slice(0, 4)];
  return from === to ? from : `${from}–${to}`;
}

/** '부산광역시 · 2025 Big Data 활용 대회(DX CHALLENGE)' → '부산광역시': the organisation is the first part of `org`. */
function organisation(org: string): string {
  return org.split(' · ')[0] ?? org;
}

const NBSP = '\u00a0';

/**
 * A line of parts joined by middots that wraps only after a middot (the separator stays with the part before it:
 * a no-break space before '·') or inside a part left breakable. glue() makes a short part one unbroken unit.
 */
export function middotLine(parts: readonly string[]): string {
  return parts.filter((part) => part !== '').join(`${NBSP}· `);
}
export function glue(part: string): string {
  return part.replaceAll(' ', NBSP);
}
const WJ = '\u2060';
/** A list joined by middots without spaces ('데이터·XGBoost·히트맵') may turn after a middot, never before one. */
export function unbrokenDots(text: string): string {
  return text.replaceAll(/(?<=\S)·(?=\S)/g, `${WJ}·`);
}
/**
 * A date or a same-month span as one unbroken unit: no-break spaces ('Sep 1–4, 2026') and a word joiner after the en
 * dash, where a line could otherwise break (UAX #14 puts the en dash in class BA, break after: '2026.09.01–' / '04').
 * A span across months ('2026.08.30 – 2026.09.02', formatDateSpan) may still wrap after its spaced dash.
 */
export function glueDate(date: string): string {
  return date.split(' – ').map((part) => glue(part).replaceAll('–', `–${WJ}`)).join(`${NBSP}– `);
}

/**
 * The wall-label line: years · the organisation · the award without its parenthesis. The award is one unbroken unit
 * (never 'Top' / 'Excellence Award'); a long organisation may still wrap at its own spaces.
 */
export function creditLine(parts: { years: string; org: string; award?: string }): string {
  return middotLine([parts.years, organisation(parts.org), glue(parts.award ?? '')]);
}

/**
 * The work's wall label on its own page (the general case study's label block): the period, the organisation and the
 * award, one fact a line — what a museum caption gives under the title (date, credit line).
 */
export function wallLabel(data: Pick<ProjectFrontmatter, 'period' | 'org' | 'award'>, lang: Lang): string[] {
  return [formatPeriod(data.period.start, data.period.end, lang), organisation(data.org), ...(data.award ? [awardStickerText(data.award.name)] : [])];
}

/**
 * '최우수상(부산광역시장상)' → '최우수상'; 'Top Excellence Award (Mayor of Busan Award)' → 'Top Excellence Award': the
 * award without its parenthesis (stickers, wall labels and the growth lanes' result cells).
 */
export function awardStickerText(name: string): string {
  const cut = name.indexOf('(');
  return (cut === -1 ? name : name.slice(0, cut)).trim();
}

export function toCartridge(entry: ProjectEntry, ctx: HrefContext, opts: { headingLevel?: 2 | 3 } = {}): CartridgeProps {
  const lang = ctx.lang;
  const { data } = entry;
  return {
    ...(hasProjectPage(data) ? { href: pageHref(projectBase(projectSlug(entry)), ctx) } : { summary: data.summary }),
    title: data.title,
    meta: cartridgeMeta(data.tools),
    tagKeys: data.tags.map((label) => tagKey(label)),
    tags: [...data.tags],
    ...(data.cover
      ? { cover: data.cover.src, ...(data.cover.fit === 'contain' ? { coverFit: 'contain' as const } : {}) }
      : { plate: { id: projectSlug(entry).toUpperCase(), period: formatPeriod(data.period.start, data.period.end, lang), ...(data.tags[0] ? { tag: data.tags[0] } : {}) } }),
    ...(data.award ? { sticker: { text: awardStickerText(data.award.name), kind: 'award' as const } } : {}),
    credit: creditLine({ years: yearSpan(data.period.start, data.period.end), org: data.org, ...(data.award ? { award: awardStickerText(data.award.name) } : {}) }),
    ...(opts.headingLevel ? { headingLevel: opts.headingLevel } : {}),
  };
}

/** A museum label's "made by": the owner and how many others ('4인 팀' / 'Team of 4' → '백성은 외 3인' / '… and 3 others'). */
export function makers(team: string, name: string, lang: Lang): string {
  const others = Number(/\d+/.exec(team)?.[0] ?? 1) - 1;
  if (others < 1) return name;
  return lang === 'ko' ? `${name} 외 ${others}인` : `${name} and ${others} other${others === 1 ? '' : 's'}`;
}
