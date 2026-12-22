// src/lib/project-page.ts — one project's page as data: its picture, its text cut at the h2 headings with every figure right
// after the block that first cites it, its prize and its links. Each version draws it in its own way (src/views/game,
// src/views/data).
import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { projectPageMeta } from '../data/copy/pages';
import type { Lang } from '../i18n/ui';
import { t } from '../i18n/utils';
import { buildCertificate, type Certificate } from './certificates';
import { blockText, coverFigureIndex, linkFigureCitations, placeFigures, topLevelBlocks } from './figures';
import { getAwards } from './portfolio';
import { wholeHtml } from './whole';

type Data = CollectionEntry<'projects'>['data'];
export type PageFigure = Data['figures'][number] & { number: number };
export type SectionBlock = { kind: 'html'; html: string } | { kind: 'figure'; figure: PageFigure };
export interface PageSection {
  id: string;
  title: string;
  blocks: SectionBlock[];
}
/** The picture the page opens with. A picture the text also cites carries that figure's number, caption, table and video. */
export interface PagePicture {
  src: ImageMetadata;
  alt: string;
  caption: string | null;
  number: number | null;
  table: PageFigure['table'] | null;
  video: string | null;
}
export interface ProjectPage {
  data: Data;
  meta: { title: string; description: string };
  picture: PagePicture | null;
  sections: PageSection[];
  /** Figures the text does not cite, in their own order. */
  rest: PageFigure[];
  certificate: Certificate | null;
  links: { href: string; label: string }[];
  /** Something on the page opens in the image viewer. */
  hasViewer: boolean;
}

const H2 = /^<h2\b[^>]*\sid="([^"]+)"[^>]*>[\s\S]*<\/h2>$/;

/** The body cut at its h2 headings; text before the first one (there is none today) becomes a section without a title. */
export function cutSections(parts: readonly SectionBlock[]): PageSection[] {
  const sections: PageSection[] = [];
  let run: string[] = [];
  const at = (): PageSection => {
    const last = sections.at(-1);
    if (last) return last;
    const first: PageSection = { id: '', title: '', blocks: [] };
    sections.push(first);
    return first;
  };
  const flush = (): void => {
    if (run.length > 0) at().blocks.push({ kind: 'html', html: run.join('\n') });
    run = [];
  };
  for (const part of parts) {
    if (part.kind === 'figure') {
      flush();
      at().blocks.push(part);
      continue;
    }
    for (const block of topLevelBlocks(part.html)) {
      const id = H2.exec(block)?.[1];
      if (id === undefined) run.push(block);
      else {
        flush();
        sections.push({ id, title: blockText(block), blocks: [] });
      }
    }
  }
  flush();
  return sections;
}

export async function getProjectPage(entry: CollectionEntry<'projects'>, lang: Lang): Promise<ProjectPage> {
  const { data } = entry;
  const html = entry.rendered?.html;
  if (html === undefined) throw new Error(`project page: ${entry.id} has no rendered body`);
  const figures: PageFigure[] = data.figures.map((figure, index) => ({ ...figure, number: index + 1 }));
  const coverIndex = coverFigureIndex(data.cover?.src, data.figures);
  const cited = figures[coverIndex];
  const placed = placeFigures(linkFigureCitations(html, figures.length), figures.map((figure, index) => (index === coverIndex ? undefined : figure.inlineAfter)));
  const parts = placed.parts.map((part): SectionBlock => (part.kind === 'html' ? { kind: 'html', html: wholeHtml(part.html) } : { kind: 'figure', figure: figures[part.index]! }));
  const award = data.award ? (await getAwards()).find((a) => a.id === data.award?.certificate) : undefined;
  const certificate = award ? await buildCertificate(award, lang) : null;
  const { links } = data;
  return {
    data,
    meta: projectPageMeta(data.title, data.summary, lang),
    picture: data.cover
      ? {
          src: data.cover.src,
          alt: data.cover.alt,
          caption: cited?.caption ?? data.cover.caption?.[lang] ?? null,
          number: cited?.number ?? null,
          table: cited?.table ?? null,
          video: cited?.video ?? null,
        }
      : null,
    sections: cutSections(parts),
    rest: placed.rest.filter((index) => index !== coverIndex).map((index) => figures[index]!),
    certificate,
    links: [
      ...(links.github ? [{ href: links.github, label: t(lang, 'project.repo') }] : []),
      ...(links.report ? [{ href: links.report, label: t(lang, 'project.report') }] : []),
      ...(links.slides ? [{ href: links.slides, label: t(lang, 'project.slides') }] : []),
    ],
    hasViewer: data.cover !== undefined || figures.length > 0 || certificate !== null,
  };
}
