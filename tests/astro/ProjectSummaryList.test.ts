import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import ProjectSummaryList from '../../src/components/records/ProjectSummaryList.astro';
import { resumeSchema, type ProjectFrontmatter } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { projectSummaryItems } from '../../src/lib/records';
import { PROJECT_PAGE_SLUGS, PROJECT_SLUGS } from '../../src/lib/routes';
import { readFrontmatter } from '../content/helpers';
import { renderAstro } from './helpers';

const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
const works = (lang: Lang) => PROJECT_SLUGS.map((slug) => ({ id: `${lang}/${slug}`, data: readFrontmatter(resolve(`src/content/projects/${lang}/${slug}.md`)) as ProjectFrontmatter }));
const itemsFor = (lang: Lang) => projectSummaryItems(resume.projects, works(lang), { lang, variant: 'game' });
const render = (lang: Lang) => renderAstro(ProjectSummaryList, { props: { lang, items: itemsFor(lang) } });
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

describe('ProjectSummaryList.astro', () => {
  for (const lang of ['ko', 'en'] as const) {
    it(`${lang}: every project in the order it was given: its period, its name, whose it was, the size of the team, one sentence, my part`, async () => {
      const rows = (await render(lang)).split('<li').slice(1).map(read);
      const items = itemsFor(lang);
      expect(rows).toHaveLength(items.length);
      for (const [i, item] of items.entries()) {
        expect(rows[i]).toContain(read(`${item.period} ${item.title} ${item.org} · ${item.team} ${item.summary}`));
        expect(rows[i]).toContain(read(`${lang === 'ko' ? '내 역할' : 'My role'}: ${item.role}`)); // the summary speaks of the team's work
        expect(item.team).toMatch(lang === 'ko' ? /^\d+인 팀$/ : /^\d+-person team$/); // the number, never the members' names
      }
    });
  }

  it('a name is a link where the project has a page', async () => {
    const withPage = resume.projects.filter((p) => (PROJECT_PAGE_SLUGS as readonly string[]).includes(p.ref));
    expect(withPage).toHaveLength(5);
    const hrefs = (html: string) => [...html.matchAll(/<h3[^>]*><a href="([^"]+)"/g)].map((m) => m[1]);
    const ko = await render('ko');
    expect(hrefs(ko)).toEqual(withPage.map((p) => `/game/projects/${p.ref}/`));
    expect(hrefs(await render('en'))).toEqual(withPage.map((p) => `/en/game/projects/${p.ref}/`));
    expect(ko).toMatch(/<h3[^>]*>서울 아파트 매매가 예측<\/h3>/);
    expect(ko).not.toContain('seoul-apartment-automl');
  });
});
