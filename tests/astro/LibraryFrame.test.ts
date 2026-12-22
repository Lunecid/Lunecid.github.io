// The list beside every work's page of the game version, and the way to the next work at its foot: both in one order.
import { describe, expect, it } from 'vitest';
import LibraryFrame from '../../src/components/game/LibraryFrame.astro';
import NextWork from '../../src/components/game/NextWork.astro';
import { getLibrary } from '../../src/lib/library';
import { renderAstro } from './helpers';

const listed = (html: string) => [...html.matchAll(/<a class="lib__work"[^>]*href="([^"]+)"/g)].map((m) => m[1]!);

describe('LibraryFrame.astro and NextWork.astro', () => {
  it('the list holds every work once, papers before projects, and marks the open one', async () => {
    const library = await getLibrary('ko');
    const html = await renderAstro(LibraryFrame, { props: { library, current: 'kickick-park' } });
    expect(html.match(/class="lib__work"/g)).toHaveLength(library.works.length);
    expect([...html.matchAll(/<p class="lib__k"[^>]*>([^<]+) <span[^>]*>(\d+)/g)].map((m) => [m[1], Number(m[2])])).toEqual(
      (['research', 'project'] as const).map((kind) => [library.copy.tabs[kind], library.works.filter((work) => work.kind === kind).length]),
    );
    expect([...html.matchAll(/<a class="lib__work"[^>]*aria-current="page"/g)]).toHaveLength(1);
    expect(html).toMatch(/href="\/game\/projects\/kickick-park\/"[^>]*aria-current="page"/);
  });

  it('the next work is the next one of that list that has a page; after the last one the first', async () => {
    for (const lang of ['ko', 'en'] as const) {
      const library = await getLibrary(lang);
      const list = listed(await renderAstro(LibraryFrame, { props: { library } }));
      expect(list.length).toBeGreaterThan(5);
      for (const work of library.works.filter((w) => w.href)) {
        const next = /<a class="next"[^>]*href="([^"]+)"/.exec(await renderAstro(NextWork, { props: { library, current: work.id } }))![1];
        expect(next, `${lang}: after ${work.id}`).toBe(list[(list.indexOf(work.href!) + 1) % list.length]);
      }
    }
  });
});
