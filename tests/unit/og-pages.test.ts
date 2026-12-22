import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import type { OgInput } from '../../src/lib/og';
import { buildOgMap, type OgSources } from '../../src/lib/og-pages';
import { allRoutes, parseRoute, PROJECT_PAGE_SLUGS, STORY_SLUGS } from '../../src/lib/routes';
import { containsTrademark, ogSlugFor, TRADEMARK_TERMS } from '../../src/lib/seo';
import { chooserCopy } from '../../src/data/copy/chooser';
import { PAGE_META } from '../../src/data/copy/pages';
import type { Lang } from '../../src/i18n/ui';
import { loadFactSource } from '../helpers/fact-source';

const LANGS: Lang[] = ['ko', 'en'];

const fixture = (): OgSources => ({
  projects: LANGS.flatMap((lang) => PROJECT_PAGE_SLUGS.map((slug) => ({ lang, slug, title: `Project ${slug}`, cover: `/${slug}.webp` }))),
  papers: LANGS.flatMap((lang) => STORY_SLUGS.map((slug) => ({ lang, slug, figure: `/${slug}.webp` }))),
  photo: '/photo.webp',
  work: '/work.webp',
  paper: '/paper.webp',
  facts: loadFactSource(),
});

/** The cards with the titles of the content files. */
function real(): Record<string, OgInput> {
  const title = (lang: Lang, slug: string): string => {
    const text = readFileSync(new URL(`../../src/content/projects/${lang}/${slug}.md`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    return String((load(/^---\n([\s\S]*?)\n---/.exec(text)![1]!) as { title: string }).title);
  };
  const src = fixture();
  return buildOgMap({ ...src, projects: src.projects.map((p) => ({ ...p, title: title(p.lang, p.slug) })) });
}

const card = (map: Record<string, OgInput>, slug: string): Exclude<OgInput, { look: 'opening' }> => {
  const og = map[slug];
  if (!og || og.look === 'opening') throw new Error(`no page card ${slug}`);
  return og;
};

describe('buildOgMap', () => {
  it('has one card per route, and none for a project without a page', () => {
    const map = buildOgMap(fixture());
    expect(Object.keys(map).sort()).toEqual(allRoutes().map(ogSlugFor).sort());
    expect(map['game/projects/seoul-apartment-automl']).toBeUndefined();
  });

  it('each card looks like the version it leads to; the opening shows both', () => {
    const map = buildOgMap(fixture());
    for (const route of allRoutes()) {
      const { kind, variant } = parseRoute(route)!;
      expect(map[ogSlugFor(route)]!.look, route).toBe(kind === 'chooser' ? 'opening' : variant === 'game' ? 'game' : 'museum');
    }
    expect(map['en/home']).toEqual({ look: 'opening', name: 'Seongeun Baek', game: chooserCopy.en.game.role, data: chooserCopy.en.data.role });
  });

  it('a home says the role of its version, every other page its own title, both with the name', () => {
    const map = buildOgMap(fixture());
    expect(map.game).toEqual({ look: 'game', name: '백성은', title: chooserCopy.ko.game.role, picture: { kind: 'street', at: 'fork' } });
    expect(map['en/data']).toEqual({ look: 'museum', name: 'Seongeun Baek', title: chooserCopy.en.data.role, picture: { kind: 'room' } });
    const research = card(map, 'data/research');
    expect(`${research.title} · 백성은`).toBe(PAGE_META.research.ko.title);
    expect(research.role).toBe(chooserCopy.ko.data.role.join(' '));
    expect(card(map, 'privacy').role, 'a page outside both versions has no role').toBeUndefined();
    for (const [slug, og] of Object.entries(map)) if (og.look !== 'opening') expect(String(og.title), slug).not.toMatch(/백성은|Seongeun/);
  });

  it('a work is on the big screen in the game version and in a frame in the general one', () => {
    const map = buildOgMap(fixture());
    expect(card(map, 'en/game/projects/kickick-park').picture).toEqual({ kind: 'screen', path: '/kickick-park.webp' });
    expect(card(map, 'data/projects/kickick-park').picture).toEqual({ kind: 'frame', path: '/kickick-park.webp' });
    expect(card(map, 'game/research/cog-2026-engagement').picture).toEqual({ kind: 'screen', path: '/cog-2026-engagement.webp' });
    expect(card(map, 'game/projects').picture).toEqual({ kind: 'screen', path: '/work.webp' });
    expect(card(map, 'data/research').picture).toEqual({ kind: 'frame', path: '/paper.webp' });
    expect(card(map, 'game/records').picture).toEqual({ kind: 'sign', path: '/photo.webp' });
    expect(card(map, 'data/records').picture).toEqual({ kind: 'frame', path: '/photo.webp' });
    expect(card(map, 'game/player-log').picture).toEqual({ kind: 'street', at: 'door' });
  });

  it('a paper has the title of its page, which never names a game', () => {
    const map = buildOgMap(fixture());
    expect(card(map, 'game/research/cog-2026-engagement').title).toBe('교전 결과 예측 논문');
    expect(card(map, 'en/data/research/cog-2026-engagement').title).toBe('Engagement Outcome Prediction Paper');
  });

  it('no card names a game trademark or shows an unresolved fact', () => {
    for (const [slug, og] of Object.entries(real())) {
      const text = og.look === 'opening' ? [og.name, ...og.game, ...og.data] : [og.title, og.name, og.role ?? ''].flat();
      expect(text.filter((part) => containsTrademark(part) || /[{}]/.test(part)), slug).toEqual([]);
    }
    const src = fixture();
    src.projects[0] = { ...src.projects[0]!, title: `${TRADEMARK_TERMS[0]} dashboard` };
    expect(() => buildOgMap(src)).toThrow(/og: title names a game trademark/);
  });

  it('throws when a route has no source entry', () => {
    const src = fixture();
    expect(() => buildOgMap({ ...src, projects: src.projects.filter((p) => !(p.lang === 'en' && p.slug === 'kickick-park')) })).toThrow('og: no project entry en/kickick-park');
    expect(() => buildOgMap({ ...src, papers: src.papers.filter((p) => p.lang !== 'en') })).toThrow('og: no paper entry en/cog-2026-engagement');
  });

  it('a project without a cover shows the work that stands for all', () => {
    const src = fixture();
    src.projects = src.projects.map((p) => ({ ...p, cover: null }));
    expect(card(buildOgMap(src), 'data/projects/kickick-park').picture).toEqual({ kind: 'frame', path: '/work.webp' });
  });
});
