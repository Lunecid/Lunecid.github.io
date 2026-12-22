// src/lib/projects.ts — project collection helpers and the small typography of label lines (years, middots, unbroken parts).
import type { CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n/ui';
import { splitEntryId } from '../i18n/utils';
import type { ProjectFrontmatter } from '../content/schemas';

export type ProjectEntry = CollectionEntry<'projects'>;

/** 'ko/kickick-park' → 'kickick-park'. Throws for ids without a locale folder. */
export function projectSlug(entry: { id: string }): string {
  return splitEntryId(entry.id).slug;
}

/** false for status 'card' (short card only, D-4): no /projects/<slug>/ page and no link to one. */
export function hasProjectPage(data: Pick<ProjectFrontmatter, 'status'>): boolean {
  return data.status !== 'card';
}

/** '2025-05', '2025-07' → '2025'; '2023-09', '2024-01' → '2023–2024' (a wall label dates a work by its years). */
export function yearSpan(start: string, end: string): string {
  const [from, to] = [start.slice(0, 4), end.slice(0, 4)];
  return from === to ? from : `${from}–${to}`;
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
 * '최우수상(부산광역시장상)' → '최우수상'; 'Top Excellence Award (Mayor of Busan Award)' → 'Top Excellence Award': the
 * award without its parenthesis (stickers, wall labels and the growth lanes' result cells).
 */
export function awardStickerText(name: string): string {
  const cut = name.indexOf('(');
  return (cut === -1 ? name : name.slice(0, cut)).trim();
}

/** A museum label's "made by": the owner and how many others ('4인 팀' / 'Team of 4' → '백성은 외 3인' / '… and 3 others'). */
export function makers(team: string, name: string, lang: Lang): string {
  const others = Number(/\d+/.exec(team)?.[0] ?? 1) - 1;
  if (others < 1) return name;
  return lang === 'ko' ? `${name} 외 ${others}인` : `${name} and ${others} other${others === 1 ? '' : 's'}`;
}
