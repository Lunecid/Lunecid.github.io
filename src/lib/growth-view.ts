// What the two growth pictures (src/components/{game,museum}/Growth*.astro) and their table make of the model of growth.ts
// before they draw it. Pure, so the tests read it without a page.
import { growthSteps, type GrowthLevel } from '../data/growth';
import type { Lang } from '../i18n/ui';
import { formatYm } from '../i18n/utils';
import type { GrowthStep } from './growth';
import { pageHref, paperBase, projectBase, type HrefContext } from './links';
import { glue, middotLine, unbrokenDots } from './projects';
import { PROJECT_PAGE_SLUGS } from './routes';

/** A name with a hyphen in it ('scikit-learn', 'K-Digital') is one word: no line ends at its hyphen. */
const unbrokenNames = (text: string): string => text.replaceAll(/(?<=\w)-(?=\w)/g, '-\u2060');

/** Facts on one line that turns after a middot, never before one; a part that is a line itself ('제1저자 · 지도교수 공동연구') is taken apart first. */
export function factLine(...parts: readonly (string | null | undefined)[]): string {
  return middotLine(parts.flatMap((part) => (part ?? '').split(/\s·\s/)).map((part) => unbrokenNames(unbrokenDots(part))));
}

/** What was not the owner's part, with its label: the modelling or analysis, and in brackets the tools it was done with. */
export function othersPart(step: Pick<GrowthStep, 'teamNote' | 'teamPart'>): { label: string; text: string } | null {
  const { teamNote, teamPart } = step;
  if (!teamNote) return teamPart;
  return { label: teamNote.label, text: unbrokenDots(teamNote.text) + (teamPart ? ` (${factLine(teamPart.text)})` : '') };
}

/** The period where room is short: the year once when both months are in it ("2025.03–06", "Mar–Jun 2025"). It turns only after the dash. */
export function shortPeriod({ start, end, period }: Pick<GrowthStep, 'start' | 'end' | 'period'>, lang: Lang): string {
  if (start === end || start.slice(0, 4) !== end.slice(0, 4)) return glue(period);
  return glue(lang === 'ko' ? `${formatYm(start, lang)}–${end.slice(5)}` : `${formatYm(start, lang).split(' ')[0]}–${formatYm(end, lang)}`);
}

/** What a step earned, for a narrow column: the paper's venue is one word, and a line of parts turns only after a middot. */
export function wonLine({ award, sub }: Pick<GrowthStep, 'award' | 'sub'>): string {
  const name = award?.lane.name ?? '';
  const parts = name.split(/\s·\s/);
  if (parts.length > 1) return middotLine(parts.map(glue));
  return sub ? name.replace(sub, glue(sub)) : name;
}

/** The page of a step's project or paper in one version; not every project has one. */
export function workHref(id: string, ctx: HrefContext): string | undefined {
  const source = growthSteps.find((step) => step.id === id)?.source;
  if (source?.kind === 'paper') return pageHref(paperBase(source.id), ctx);
  const slug = source?.kind === 'project' ? source.slug : source?.page;
  const page = PROJECT_PAGE_SLUGS.find((withPage) => withPage === slug);
  return page && pageHref(projectBase(page), ctx);
}

/** One project as a plane in the picture of the years: months from its left edge, how many it is wide, its place among the
 *  projects of its level (0 stands on the floor), the widest role so far, and where its name has room: `at` is the month
 *  at which it starts ('after') or ends ('before'). */
export interface YearsWork { step: GrowthStep; from: number; len: number; lane: number; top: GrowthLevel; name: { side: 'before' | 'after'; at: number } }
export interface YearsPicture {
  months: number;
  /** How many projects of one level run at the same time at most. */
  lanes: number;
  works: YearsWork[];
  /** Where the widest role so far grows. */
  stair: { from: number; level: GrowthLevel }[];
  /** Every year at its January, the first at the left edge. */
  years: { year: string; from: number; len: number }[];
}

const monthOf = (ym: string): number => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1;
/** A name stands after its plane while a year of room is left there, else before it. */
const NAME_ROOM = 12;
/** A name before a plane that starts this soon after its step keeps off the step, so it never lies across the edge. */
const STEP_NEAR = 2;

/** The steps on real months, from the first one's start to the last one's end. */
export function yearsPicture(steps: readonly GrowthStep[]): YearsPicture {
  const start = Math.min(...steps.map((step) => monthOf(step.start)));
  const months = Math.max(...steps.map((step) => monthOf(step.end))) + 1 - start;
  const works: YearsWork[] = [];
  const stair: YearsPicture['stair'] = [];
  for (const step of steps) {
    const { level } = step.role;
    const [from, end] = [monthOf(step.start) - start, monthOf(step.end) + 1 - start];
    const taken = works.filter((work) => work.step.role.level === level && work.from + work.len > from).map((work) => work.lane);
    let lane = 0;
    while (taken.includes(lane)) lane++;
    if (level > (stair.at(-1)?.level ?? 0)) stair.push({ from, level });
    const top = stair.at(-1)!;
    const before = months - end < NAME_ROOM && from > months - end;
    const at = !before ? end : top.level === level && from - top.from <= STEP_NEAR ? top.from : from;
    works.push({ step, from, len: end - from, lane, top: top.level, name: { side: before ? 'before' : 'after', at } });
  }
  const years: YearsPicture['years'] = [];
  for (let month = 0; month < months;) {
    const len = Math.min(12 - ((start + month) % 12), months - month);
    years.push({ year: String(Math.floor((start + month) / 12)), from: month, len });
    month += len;
  }
  return { months, lanes: Math.max(...works.map((work) => work.lane)) + 1, works, stair, years };
}

/** Where a quantity stands on a log axis, 0 to 1. */
export function logPlace(value: number, [low, high]: readonly [number, number]): number {
  return (Math.log10(value) - low) / (high - low);
}
