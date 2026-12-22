// The list beside every work's page of the game version, and the way to the next work at its foot: both in one order.
import { describe, expect, it } from 'vitest';
import LibraryFrame from '../../src/components/game/LibraryFrame.astro';
import NextWork from '../../src/components/game/NextWork.astro';
import { libraryCopy } from '../../src/data/copy/library';
import type { Library, LibraryKind, LibraryWork } from '../../src/lib/library';
import { renderAstro } from './helpers';

const work = (id: string, kind: LibraryKind, page = true): LibraryWork => ({
  id, kind, title: `Title of ${id}`, from: '', year: '2026', line: '', picture: null, part: null, href: page ? `/game/${id}/` : null,
  tagKeys: [], tags: [], feat: null, prize: null, role: null, rows: [], pdf: null,
});
// vitest has no content collections, so the works are made here: papers and projects mixed, as the library's own order
// has them, and one project without a page
const library: Library = {
  copy: libraryCopy.en,
  works: [work('first-project', 'project'), work('first-paper', 'research'), work('no-page', 'project', false), work('second-paper', 'research'), work('last-project', 'project')],
};
const ORDER = ['first-paper', 'second-paper', 'first-project', 'last-project'];

describe('LibraryFrame.astro and NextWork.astro', () => {
  it('the list holds every work once, papers before projects, and marks the open one', async () => {
    const html = await renderAstro(LibraryFrame, { props: { library, current: 'last-project' } });
    expect(html.match(/class="lib__work"/g)).toHaveLength(library.works.length);
    expect([...html.matchAll(/<p class="lib__k"[^>]*>([^<]+) <span[^>]*>(\d+)/g)].map((m) => [m[1], Number(m[2])])).toEqual([[library.copy.tabs.research, 2], [library.copy.tabs.project, 3]]);
    expect([...html.matchAll(/<a class="lib__work"[^>]*href="([^"]+)"/g)].map((m) => m[1])).toEqual(ORDER.map((id) => `/game/${id}/`));
    expect([...html.matchAll(/<a class="lib__work"[^>]*aria-current="page"/g)]).toHaveLength(1);
    expect(html).toMatch(/href="\/game\/last-project\/"[^>]*aria-current="page"/);
  });

  it('the next work is the next one of that list that has a page; after the last one the first', async () => {
    for (const [i, current] of ORDER.entries()) {
      const next = /<a class="next"[^>]*href="([^"]+)"/.exec(await renderAstro(NextWork, { props: { library, current } }))![1];
      expect(next, `after ${current}`).toBe(`/game/${ORDER[(i + 1) % ORDER.length]}/`);
    }
  });
});
