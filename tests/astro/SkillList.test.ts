import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import SkillList from '../../src/components/records/SkillList.astro';
import { resumeSchema } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { skillGroups } from '../../src/lib/records';
import { PROJECT_SLUGS } from '../../src/lib/routes';
import { readFrontmatter } from '../content/helpers';
import { anchorBlock, renderAstro } from './helpers';

const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
const front = (path: string) => readFrontmatter(resolve(path)) as { title: string; shortTitle: Record<Lang, string> };
const CODE = 'https://github.com/Lunecid/lol-engagement-cog2026';
const titlesFor = (lang: Lang) => ({
  projects: Object.fromEntries(PROJECT_SLUGS.map((slug) => [slug, front(`src/content/projects/${lang}/${slug}.md`).title])),
  stories: { 'cog-2026-engagement': front('src/content/publications/cog-2026-engagement.md').shortTitle[lang] },
  codes: { 'cog-2026-engagement': { href: CODE, label: lang === 'ko' ? '논문 코드' : 'paper code' } },
});
const groupsFor = (lang: Lang) => skillGroups(resume.skills, { lang, variant: 'game' }, titlesFor(lang));
const listOf = (html: string, group: string): string => new RegExp(`<section class="tools" data-group="${group}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? '';
const namesOf = (list: string): string[] => [...list.matchAll(/<dt lang="en"[^>]*>([^<]+)<\/dt>/g)].map((m) => m[1]!);

describe('SkillList.astro', () => {
  it('the tools of resume.yaml in two groups: chosen, then only used', async () => {
    const html = await renderAstro(SkillList, { props: { lang: 'ko', ...groupsFor('ko') } });
    expect(namesOf(listOf(html, 'primary'))).toEqual(resume.skills.primary.map((skill) => skill.name));
    expect(namesOf(listOf(html, 'familiar'))).toEqual(resume.skills.familiar.map((skill) => skill.name));
    expect([...html.matchAll(/aria-labelledby="([^"]+)"[^>]*>\s*<h3 id="([^"]+)"[^>]*>([^<]+)/g)].map((m) => [m[1] === m[2], m[3]])).toEqual([[true, '주력'], [true, '사용해 본 기술']]);
  });

  it('beside each tool the work it was used in, named by its title; a link out of the site says so', async () => {
    const html = await renderAstro(SkillList, { props: { lang: 'ko', ...groupsFor('ko') } });
    const titles = titlesFor('ko');
    expect(anchorBlock(html, '/game/projects/school-zone-blindspots/')).toBe(titles.projects['school-zone-blindspots']);
    expect(anchorBlock(html, '/game/research/cog-2026-engagement/')).toBe(titles.stories['cog-2026-engagement']);
    expect(anchorBlock(html, CODE)).toMatch(/^논문 코드&nbsp;<span aria-hidden="true"[^>]*>↗<\/span>$/);
    const en = await renderAstro(SkillList, { props: { lang: 'en', ...groupsFor('en') } });
    expect(anchorBlock(en, '/en/game/research/cog-2026-engagement/')).toBe(titlesFor('en').stories['cog-2026-engagement']);
  });

  it('claims no level, and no SQL before the certificate', async () => {
    const html = await renderAstro(SkillList, { props: { lang: 'ko', ...groupsFor('ko') } });
    expect(html).not.toMatch(/<progress|<meter|role="progressbar"|\d\s*%/);
    expect(namesOf(html)).not.toContain('SQL');
  });

  it('omits an empty group', async () => {
    const html = await renderAstro(SkillList, { props: { lang: 'ko', primary: groupsFor('ko').primary, familiar: [] } });
    expect(listOf(html, 'primary')).not.toBe('');
    expect(html).not.toContain('사용해 본 기술');
  });
});
