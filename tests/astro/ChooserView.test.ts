import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { chooserCopy } from '../../src/data/copy/chooser';
import { MUSEUM_FAMILY, SANS_FAMILY } from '../../src/lib/fonts';
import { getVariant } from '../../src/variants';
import ChooserView from '../../src/views/ChooserView.astro';
import { renderAstro } from './helpers';

// vitest has no content collections: the view's two readers get the committed resume.yaml and fact source instead.
vi.mock('../../src/lib/portfolio', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/portfolio')>();
  const { resumeSchema } = await import('../../src/content/schemas');
  const { parseYamlDocument } = await import('../../src/content/yaml-loader');
  const { loadFactSource } = await import('../helpers/fact-source');
  const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
  return {
    ...actual,
    getFactSource: async () => loadFactSource(),
    getPerson: async () => ({ name: resume.profile.name, researchIds: resume.researchIds }),
  };
});

const text = (html: string): string => html.replace(/<[^>]*>/g, '').replace(/&#38;|&amp;/g, '&').replace(/\s+/g, ' ').trim();

describe.each([
  { lang: 'ko', url: '/', name: '백성은', base: '', other: '/en/?choose', cv: ['/cv/seongeun-baek-resume-ko.pdf', '/cv/seongeun-baek-resume-data-ko.pdf'] },
  { lang: 'en', url: '/en/', name: 'Seongeun Baek', base: '/en', other: '/?choose', cv: ['/cv/seongeun-baek-resume-en.pdf', '/cv/seongeun-baek-resume-data-en.pdf'] },
] as const)('the opening ($lang)', ({ lang, url, name, base, other, cv }) => {
  let html = '';
  let roads: string[] = [];
  beforeAll(async () => {
    html = await renderAstro(ChooserView, { props: { lang }, url });
    roads = html.match(/<section class="road[\s\S]*?<\/section>/g) ?? [];
  });

  it('one h1 with the name, then two roads: the arcade first, the museum second', () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(text(/<h1\b[\s\S]*?<\/h1>/.exec(html)![0])).toBe(name);
    expect(roads.map((r) => /road--(\w+)/.exec(r)![1])).toEqual(['game', 'data']);
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('<section'));
  });

  it('each road is a region named by its title, with that version\'s own line, its link and its résumé, in that order', () => {
    roads.forEach((road, i) => {
      const id = (['game', 'data'] as const)[i]!;
      expect(road).toContain(`aria-labelledby="road-${id}"`);
      expect(text(/<h2[^>]*id="road-\w+"[\s\S]*?<\/h2>/.exec(road)![0])).toBe(chooserCopy[lang][id].role.join(' '));
      expect(text(road)).toContain(getVariant(id).identity.tagline[lang]);
      const links = [...road.matchAll(/<a\b[^>]*href="([^"]+)"([^>]*)>/g)].map((m) => [m[1], /data-choose-variant="(\w+)"/.exec(m[2]!)?.[1] ?? (/\sdownload/.test(m[2]!) ? 'download' : '')]);
      expect(links).toEqual([[`${base}/${id}/`, id], [cv[i], 'download']]);
    });
  });

  it('the pictures are decoration: each side is said in words, so every image has an empty alt', () => {
    const images = html.match(/<img\b[^>]*>/g) ?? [];
    expect(images).toHaveLength(3); // two roads and the signpost
    for (const img of images) expect(img).toMatch(/\salt(="")?(?=[\s>])/);
    expect(roads.every((r) => /loading="eager"/.test(r) && /fetchpriority="high"/.test(r)), 'both roads are the first thing you see').toBe(true);
  });

  it('the museum\'s side is set in its typeface, the arcade\'s in the site\'s', () => {
    expect(roads.map((r) => /<h2[^>]*\sdata-serif/.test(r))).toEqual([false, true]);
    for (const family of [SANS_FAMILY, MUSEUM_FAMILY]) expect(html).toContain(`font-family:"${family}"`);
  });

  it('the language link keeps you at the crossing; the search engines get the plain address', () => {
    expect(html).toContain(`href="${other}"`);
    expect([...html.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)].map((m) => m[1]).filter((href) => href!.includes('?'))).toEqual([]);
  });

  it('nothing here moves by itself or has to be dismissed first', () => {
    expect(html).not.toMatch(/data-intro|<video|autoplay|<dialog/);
  });
});
