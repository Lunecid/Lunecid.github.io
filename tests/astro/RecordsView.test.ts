// The records pages of both versions, whole: the résumé of resume.yaml on one page, in one order, under stable anchors.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DOCUMENTS, SITE } from '../../src/config';
import { homeCopy } from '../../src/data/copy/home';
import type { Lang } from '../../src/i18n/ui';
import { anchorsFor } from '../../src/lib/routes';
import { getVariant, resolveIdentity } from '../../src/variants';
import type { VariantId } from '../../src/variants/ids';
import DataRecords from '../../src/views/data/RecordsView.astro';
import GameRecords from '../../src/views/game/RecordsView.astro';
import { loadFactSource } from '../helpers/fact-source';
import { renderAstro } from './helpers';

// vitest has no content collections: the page's readers get the committed files instead
vi.mock('../../src/lib/portfolio', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/portfolio')>();
  const { z } = await import('astro/zod');
  const { awardSchema, projectSchema, publicationSchema, resumeSchema } = await import('../../src/content/schemas');
  const { parseYamlDocument, parseYamlList } = await import('../../src/content/yaml-loader');
  const { listMarkdown, readFrontmatter } = await import('../content/helpers');
  const { loadFactSource: facts } = await import('../helpers/fact-source');
  const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
  const awards = parseYamlList(readFileSync('src/data/awards.yaml', 'utf8')).map((item) => awardSchema.parse(item));
  const project = projectSchema(z.string());
  const publication = publicationSchema(z.string());
  return {
    ...actual,
    getFactSource: async () => facts(),
    getResume: async () => resume,
    getAwards: async () => awards,
    getDocuments: async () => actual.documentEntries(resume.documents),
    getProjects: async (lang: Lang) => actual.sortBySlugOrder(listMarkdown(`src/content/projects/${lang}`).map((file) => ({ id: `${lang}/${basename(file, '.md')}`, data: project.parse(readFrontmatter(file)) }))),
    getPublications: async () => actual.sortPublications(listMarkdown('src/content/publications').map((file) => ({ id: basename(file, '.md'), data: publication.parse(readFrontmatter(file)) }))),
  };
});

const VIEWS = { game: GameRecords, data: DataRecords };
const TITLES = {
  ko: ['학력', '논문·발표', '프로젝트', '수상', '대외활동·자격·어학·교육', '기술', '이력서 PDF'],
  en: ['Education', 'Publications and talks', 'Projects', 'Awards', 'Activities, certificates, languages and training', 'Skills', 'Résumé PDFs'],
};
const SECTIONS = ['education', 'publications', 'projects', 'awards', 'inventory', 'skills', 'documents'];
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

for (const variant of ['game', 'data'] as const satisfies readonly VariantId[]) {
  for (const lang of ['ko', 'en'] as const) {
    describe(`the records page, ${variant} ${lang}`, () => {
      let html = '';
      let main = '';
      const sectionOf = (id: string): string => main.slice(main.indexOf(`<section id="${id}"`), id === 'documents' ? undefined : main.indexOf(`<section id="${SECTIONS[SECTIONS.indexOf(id) + 1]}"`));
      const profile = (): string => /<section id="profile"[\s\S]*?<\/section>/.exec(main)![0];
      const linksOf = (part: string) => [...part.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: /href="([^"]*)"/.exec(m[1]!)![1]!, attributes: m[1]!, name: read(m[2]!).replace(/ ?[↗↓+]$/, '') }));
      beforeAll(async () => {
        html = await renderAstro(VIEWS[variant], { props: { lang }, url: `${lang === 'en' ? '/en' : ''}/${variant}/records/` });
        main = /<main\b[\s\S]*<\/main>/.exec(html)![0];
      });

      it('seven sections in the order of a résumé, each named by its heading; every public anchor once', () => {
        expect([...main.matchAll(/<h2 id="([a-z]+)-title"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => [m[1], read(m[2]!)]).slice(1)).toEqual(SECTIONS.map((id, i) => [id, TITLES[lang][i]]));
        for (const id of [...anchorsFor('/records/', variant), ...SECTIONS]) expect(main.split(` id="${id}"`), id).toHaveLength(2);
      });

      it('headings go down one level at a time', () => {
        const levels = [...main.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
        expect(levels[0]).toBe(1);
        expect(levels.filter((level) => level === 1)).toHaveLength(1);
        expect(levels.every((level, i) => i === 0 || level - levels[i - 1]! <= 1)).toBe(true);
      });

      it('the in-page links lead to the sections and say how much there is of each', () => {
        const nav = /<nav\b(?=[^>]*data-section-jump)[^>]*>[\s\S]*?<\/nav>/.exec(main)![0];
        expect(nav).toContain(`aria-label="${lang === 'ko' ? '기록 바로 가기' : 'Jump to a section'}"`);
        const links = linksOf(nav);
        expect(links.map((link) => link.href)).toEqual(SECTIONS.map((id) => `#${id}`));
        const entries = {
          education: /data-education="/g, publications: /<article\b/g, projects: /<h3\b/g, awards: /data-award="/g, inventory: /class="creds__what"/g, skills: /<dt\b/g, documents: /data-document="/g,
        };
        expect(links.map((link) => Number(link.name.split(' ').at(-1)))).toEqual(SECTIONS.map((id) => sectionOf(id).match(entries[id as keyof typeof entries])!.length));
      });

      it('the person: name, role, what is ahead, one sentence and the contacts; no schools here', () => {
        const identity = resolveIdentity(getVariant(variant), lang, loadFactSource());
        const text = read(profile());
        const role = variant === 'game' ? homeCopy[lang].role : identity.headline;
        for (const part of [lang === 'ko' ? '백성은' : 'Seongeun Baek', role, ...identity.status.split(' · '), identity.tagline]) expect(text).toContain(part);
        const hrefs = linksOf(profile()).map((link) => link.href);
        for (const href of [`mailto:${SITE.email}`, SITE.githubUrl, SITE.daconUrl]) expect(hrefs).toContain(href);
        expect(profile()).not.toContain('data-education');
        if (variant === 'data') expect(text).not.toMatch(/GIST|박사|Ph\.D/); // the general version's status names the graduation only
      });

      it("the version's three PDFs, twice; the résumé in the language of the page is the one filled button", () => {
        const version = getVariant(variant).documents;
        const first = DOCUMENTS[version.resume[lang]];
        const pdfs = (part: string) => linksOf(part).filter((link) => link.attributes.includes('type="application/pdf"')).map((link) => link.href);
        for (const part of [profile(), sectionOf('documents')]) {
          expect(pdfs(part)[0]).toBe(first);
          expect([...pdfs(part)].sort()).toEqual(version.list.map((id) => DOCUMENTS[id]).sort());
        }
        expect(linksOf(main).filter((link) => link.attributes.includes('btn--fill')).map((link) => link.href)).toEqual([first]);
        expect(profile()).toContain('btn--fill');
      });

      it('one name leads to one place, and the links stay in the version and the language', () => {
        const places = new Map<string, Set<string>>();
        for (const { name, href } of linksOf(main)) places.set(name, (places.get(name) ?? new Set()).add(href));
        expect([...places].filter(([, hrefs]) => hrefs.size > 1)).toEqual([]);
        const inside = linksOf(main).map((link) => link.href).filter((href) => href.startsWith('/') && !href.endsWith('.pdf') && !/\.webp|_image|_astro/.test(href));
        expect(inside.length).toBeGreaterThan(10);
        for (const href of inside) expect(href.startsWith(`${lang === 'en' ? '/en' : ''}/${variant}/`), href).toBe(true);
      });

      it('the thesis with its whole title and its approval leads to its own page', () => {
        const thesis = lang === 'ko' ? '석사 학위논문(2026년 12월 인준) — 리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구' : 'M.S. thesis (approved Dec 2026) — A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends';
        expect(linksOf(sectionOf('education'))).toContainEqual(expect.objectContaining({ name: thesis, href: `${lang === 'en' ? '/en' : ''}/${variant}/research/ms-thesis-engagement-value/` }));
      });

      it('what a tool was used in: the paper by its public code, a project by its page', () => {
        const evidence = linksOf(sectionOf('skills'));
        expect(evidence).toContainEqual(expect.objectContaining({ name: lang === 'ko' ? 'IEEE CoG 2026 논문 코드' : 'IEEE CoG 2026 paper code', href: 'https://github.com/Lunecid/lol-engagement-cog2026' }));
        expect(evidence).toContainEqual(expect.objectContaining({ name: lang === 'ko' ? '킥킥파크' : 'KickKick Park', href: `${lang === 'en' ? '/en' : ''}/${variant}/projects/kickick-park/` }));
      });

      it('the certificates open in the viewer, which is on the page', () => {
        expect(sectionOf('awards').match(/data-viewer="certificates"/g)).toHaveLength(3);
        expect(html).toMatch(/<astro-island\b[^>]*ImageViewer/);
      });
    });
  }
}
