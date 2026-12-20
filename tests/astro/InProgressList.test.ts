import { describe, expect, it } from 'vitest';
import InProgressList from '../../src/components/research/InProgressList.astro';
import { researchPage } from '../../src/data/research-page';
import { resolveLocalizedDeep } from '../../src/lib/facts';
import { loadFactSource } from '../helpers/fact-source';
import { renderAstro } from './helpers';

/** P1-8: the list as ResearchView passes it, each { ko, en } leaf resolved in its own language. */
const ongoing = resolveLocalizedDeep(researchPage.ongoing, loadFactSource());

const itemChunks = (html: string): string[] => html.split(/<li\b/).slice(1);

describe('InProgressList.astro', () => {
  it('section#in-progress; unlinked items render without anchors', async () => {
    const ko = await renderAstro(InProgressList, { props: { lang: 'ko', variant: 'game', items: ongoing } });
    expect(ko).toMatch(/<section(?=[^>]*\bid="in-progress")[^>]*>/);
    expect(ko).toMatch(/<h2[^>]*>진행 중인 연구<\/h2>/);
    const chunks = itemChunks(ko);
    expect(chunks).toHaveLength(ongoing.length);
    for (const item of ongoing) {
      const chunk = chunks.find((c) => c.includes(`data-item="${item.id}"`));
      expect(chunk, item.id).toBeDefined();
      if (item.href === null) expect(chunk, item.id).not.toMatch(/<a\b/);
      else expect(chunk, item.id).toMatch(new RegExp(`<a[^>]*href="/game${item.href}"`));
    }
    // owner 2026-12-10 (named change): the PUBG study left this list; it is the ACM SAC 2027 paper (publications)
    expect(chunks.some((c) => c.includes('data-item="pubg-survival"'))).toBe(false);
    expect(ko).not.toContain('PUBG');

    const en = await renderAstro(InProgressList, { props: { lang: 'en', variant: 'game', items: ongoing } });
    expect(en).toMatch(/<a[^>]*href="\/en\/game\/research\/cog-2026-engagement\/"/);
    expect(en).not.toMatch(/href="\/(game\/)?(research|projects)\//);
  });

  it('shows each status label in the page language', async () => {
    const en = await renderAstro(InProgressList, { props: { lang: 'en', variant: 'game', items: ongoing } });
    const statuses = [...en.matchAll(/<p(?=[^>]*class="progress-list__status lh-tag")[^>]*>([^<]*)<\/p>/g)].map((m) => m[1]);
    expect(statuses).toEqual(ongoing.map((i) => i.status.en));
  });

  // owner 2026-12-10 (named change): the PUBG row and its working title left with the ACM SAC 2027 paper
  // owner 2026-12-20 (named change): the thesis row left with the approved thesis (listed with the publications)
  it('owner 2026-10-06: no thesis row and no working title is left', async () => {
    for (const variant of ['game', 'data'] as const) {
      const ko = await renderAstro(InProgressList, { props: { lang: 'ko', variant, items: ongoing } });
      const en = await renderAstro(InProgressList, { props: { lang: 'en', variant, items: ongoing } });
      expect(ko).not.toContain('석사 학위논문');
      expect(en).not.toContain('M.S. thesis');
      expect(ko).not.toMatch(/progress-list__work|가제:|Surviving a Shrinking Habitat/);
      expect(en).not.toMatch(/progress-list__work|Working title:|Surviving a Shrinking Habitat/);
    }
  });
});
