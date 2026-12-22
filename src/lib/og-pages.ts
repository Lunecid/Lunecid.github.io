// src/lib/og-pages.ts — which share card each route has (src/lib/og.ts draws them).
import type { ImageMetadata } from 'astro';
import photo from '../assets/photo/photo-id.webp';
import { chooserCopy } from '../data/copy/chooser';
import type { PageKey } from '../data/copy/pages';
import type { Lang } from '../i18n/ui';
import { LOCALES, splitEntryId } from '../i18n/utils';
import { NEUTRAL_IDENTITY, pageMetaFor, paperMetaFor } from '../variants';
import type { FactSource } from './facts';
import type { OgInput, OgPicture } from './og';
import { getFactSource, getPaperPages, getProjects } from './portfolio';
import { allRoutes, parseRoute } from './routes';
import { containsTrademark, ogSlugFor } from './seo';

/** What the cards show, as absolute file paths. */
export interface OgSources {
  projects: { lang: Lang; slug: string; title: string; cover: string | null }[];
  /** Paper pages: the title comes from PAPER_META (a paper's own title may name a game). */
  papers: { lang: Lang; slug: string; figure: string }[];
  photo: string;
  /** The work that stands for /projects/, and the paper that stands for /research/. */
  work: string;
  paper: string;
  facts: FactSource;
}

const FIXED: Readonly<Record<string, PageKey>> = {
  '/': 'home',
  '/research/': 'research',
  '/projects/': 'projects',
  '/records/': 'records',
  '/player-log/': 'player-log',
  '/stats/': 'stats',
  '/privacy/': 'privacy',
  '/credits/': 'credits',
};

/** A page title without ' · 백성은' / ' · Seongeun Baek': the card says the name itself. */
function withoutName(title: string, lang: Lang): string {
  const suffix = ` · ${NEUTRAL_IDENTITY.siteTitle[lang]}`;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}

/**
 * One card per route in allRoutes(), keyed by ogSlugFor(route). The opening shows both roads; a home its version's role
 * and its first picture; every other page its title beside what it is about. A work or paper is on the big screen in the
 * game version and in a frame in the general one; so is the owner's photo (records, and the pages outside both versions).
 * Throws when a route has no source entry or when a title names a game trademark.
 */
export function buildOgMap(src: OgSources): Record<string, OgInput> {
  const map: Record<string, OgInput> = {};
  for (const route of allRoutes()) {
    const info = parseRoute(route);
    if (!info) throw new Error(`og: ${route} is not in the route table`);
    const { lang, variant, base, kind } = info;
    const name = NEUTRAL_IDENTITY.siteTitle[lang];
    const slug = ogSlugFor(route);
    if (kind === 'chooser') {
      const { game, data } = chooserCopy[lang];
      map[slug] = { look: 'opening', name, game: game.role, data: data.role };
      continue;
    }
    const look = variant === 'game' ? 'game' : 'museum';
    const shown = (path: string): OgPicture => ({ kind: look === 'game' ? 'screen' : 'frame', path });
    const role = variant === null ? {} : { role: chooserCopy[lang][variant].role.join(' ') };
    if (base === '/') {
      map[slug] = { look, name, title: chooserCopy[lang][variant!].role, picture: look === 'game' ? { kind: 'street', at: 'fork' } : { kind: 'room' } };
      continue;
    }
    let title: string;
    let picture: OgPicture;
    const [, list, id] = /^\/(projects|research)\/([a-z0-9-]+)\/$/.exec(base) ?? [];
    if (list === 'projects') {
      const project = src.projects.find((p) => p.lang === lang && p.slug === id);
      if (!project) throw new Error(`og: no project entry ${lang}/${id}`);
      title = project.title;
      picture = shown(project.cover ?? src.work);
    } else if (list === 'research' && variant !== null) {
      const paper = src.papers.find((p) => p.lang === lang && p.slug === id);
      if (!paper) throw new Error(`og: no paper entry ${lang}/${id}`);
      title = withoutName(paperMetaFor(id!, lang, variant, src.facts).title, lang);
      picture = shown(paper.figure);
    } else {
      const key = FIXED[base];
      if (!key) throw new Error(`og: no card for ${route}`);
      title = withoutName(pageMetaFor(key, lang, variant, src.facts).title, lang);
      picture = key === 'projects' ? shown(src.work)
        : key === 'research' ? shown(src.paper)
        : key === 'player-log' ? { kind: 'street', at: 'door' }
        : { kind: look === 'game' ? 'sign' : 'frame', path: src.photo };
    }
    if (containsTrademark(title)) throw new Error(`og: title names a game trademark (${route}): ${title}`);
    map[slug] = { look, title, name, ...role, picture };
  }
  return map;
}

/**
 * The file an imported image came from. Astro sets `fsPath` (non-enumerable) on every image it imports, and reads it
 * itself to build images; the cards read the same file with sharp.
 */
function sourceFile(image: ImageMetadata): string {
  const path = (image as ImageMetadata & { fsPath?: string }).fsPath;
  if (!path) throw new Error(`og: no source file for ${image.src}`);
  return path;
}

/** Collections → buildOgMap (used by src/pages/og/[...slug].jpg.ts at build time). */
export async function getOgPages(): Promise<Record<string, OgInput>> {
  const [ko, en, papers] = await Promise.all([getProjects('ko'), getProjects('en'), getPaperPages()]);
  const first = ko.find((entry) => entry.data.cover);
  const highlighted = papers.find((p) => p.data.highlight) ?? papers[0];
  if (!first?.data.cover || !highlighted) throw new Error('og: no work with a picture, or no paper with a page');
  return buildOgMap({
    projects: [...ko, ...en].map((entry) => ({ ...splitEntryId(entry.id), title: entry.data.title, cover: entry.data.cover ? sourceFile(entry.data.cover.src) : null })),
    papers: papers.flatMap((entry) => LOCALES.map((lang) => ({ lang, slug: entry.id, figure: sourceFile(entry.data.thumbnail.src) }))),
    photo: sourceFile(photo),
    work: sourceFile(first.data.cover.src),
    paper: sourceFile(highlighted.data.thumbnail.src),
    facts: await getFactSource(),
  });
}
