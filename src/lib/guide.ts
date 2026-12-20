// src/lib/guide.ts — the general version's guide plate (owner 2026-11-28: the general version reads like a museum
// guide). The tinted label block at the head of a page says what is on show, how much of it and from when to when,
// where it used to print the page's address. Pure; every number is counted from the site's own data by the caller.
import type { Lang, UiKey } from '../i18n/ui';
import { formatDate, formatNumber, t } from '../i18n/utils';

const COUNT_KEYS = {
  works: 'guide.works',
  awards: 'guide.awards',
  papers: 'guide.papers',
  theses: 'guide.theses',
  inProgress: 'guide.inProgress',
  planned: 'guide.planned',
  education: 'guide.education',
  documents: 'guide.documents',
} as const satisfies Record<string, UiKey>;
export type GuideCount = keyof typeof COUNT_KEYS;

/** '작업 7점' / 'Works 7': the counter a guide puts on what it lists. */
export function guideCount(lang: Lang, kind: GuideCount, n: number): string {
  return t(lang, COUNT_KEYS[kind], { n: formatNumber(n, lang) });
}

/** Parts on one line of the plate: '작업 7점 · 수상 3회'. A zero count is left out (nothing to show, nothing to say). */
export function guideLine(lang: Lang, counts: readonly (readonly [GuideCount, number])[]): string {
  return counts.filter(([, n]) => n > 0).map(([kind, n]) => guideCount(lang, kind, n)).join(' · ');
}

/** The plate's lines in order, without the empty ones (a line whose counts were all zero). */
export function guidePlate(...lines: string[]): string[] {
  return lines.filter((line) => line !== '');
}

/** From the first year anything started to the last year anything ended or appeared: '2023 — 2026' ('2026' for one year). */
export function guideYears(starts: readonly string[], ends: readonly string[]): string {
  const years = (dates: readonly string[]): number[] => dates.map((date) => Number(date.slice(0, 4)));
  if (starts.length === 0 || ends.length === 0) throw new Error('guideYears: no dates');
  const from = Math.min(...years(starts));
  const to = Math.max(...years(ends));
  return from === to ? String(from) : `${from} — ${to}`;
}

/** '마지막 업데이트 2026.11.28' / 'Last updated Nov 28, 2026': the plate's closing line (the build day). */
export function guideUpdated(lang: Lang, todayIso: string): string {
  return `${t(lang, 'footer.lastUpdated')} ${formatDate(todayIso, lang)}`;
}

/** The years a list of works spans: a project's period, a publication's year. */
export function guideYearsOf(works: readonly ({ kind: 'project'; entry: { data: { period: { start: string; end: string } } } } | { kind: 'pub'; entry: { data: { year: number } } })[]): string {
  const starts = works.map((work) => (work.kind === 'project' ? work.entry.data.period.start : String(work.entry.data.year)));
  const ends = works.map((work) => (work.kind === 'project' ? work.entry.data.period.end : String(work.entry.data.year)));
  return guideYears(starts, ends);
}
