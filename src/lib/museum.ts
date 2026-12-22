// src/lib/museum.ts — the site's own data as the flat pictures of the general version take it (src/lib/compositions.ts):
// the second project's table of z-scores, and the years of study, projects, awards and papers.
import type { Lang } from '../i18n/ui';
import type { ProjectFrontmatter } from '../content/schemas';
import { yearPlanes, type Composition } from './compositions';
import { getAwards, getNews, getProjects, getResume } from './portfolio';

/** The z-scores of the project's heatmap figure, row by row, as the figure's own table prints them. */
export function zScores(project: Pick<ProjectFrontmatter, 'figures'>): number[][] {
  const table = project.figures.find((figure) => figure.table)?.table;
  if (!table) throw new Error('museum: the project has no figure with a table');
  return table.rows.map((row) => row.slice(1).map((cell) => {
    const z = Number(cell);
    if (Number.isNaN(z)) throw new Error(`museum: "${cell}" is not a number`);
    return z;
  }));
}

/** The news entries that date a paper: the talk, the acceptance, the approval. A paper without a known month is left out. */
const PAPER_NEWS = ['2026-09-01-cog-2026-oral', '2026-11-28-sac-2027-accepted', '2026-12-18-ms-thesis-approved'] as const;

/** 2017 to 2027 from the résumé, the projects, the awards and the papers. */
export async function yearsPicture(lang: Lang): Promise<Composition> {
  const [resume, projects, awards, news] = await Promise.all([getResume(), getProjects(lang), getAwards(), getNews()]);
  const papers = PAPER_NEWS.map((id) => {
    const entry = news.find((item) => item.id === id);
    if (!entry) throw new Error(`museum: no news entry ${id}`);
    return entry.data.date;
  });
  const degrees = [...resume.education].sort((a, b) => a.start.localeCompare(b.start)).map((e) => ({ start: e.start, end: e.end }));
  return yearPlanes({
    from: '2017-01',
    to: '2027-12',
    degrees: [...degrees, ...(resume.admission ? [{ start: resume.admission.start }] : [])],
    projects: projects.map((entry) => entry.data.period),
    awards: awards.map((award) => award.date),
    papers,
  });
}
