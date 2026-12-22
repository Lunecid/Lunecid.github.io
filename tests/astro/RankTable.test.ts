import { describe, expect, it } from 'vitest';
import RankTable from '../../src/components/stats/RankTable.astro';
import { t } from '../../src/i18n/utils';
import { renderAstro } from './helpers';

const dated = { fetchedAt: '2026-09-30T18:00:00.000Z', maxAgeDays: 7 };

describe('RankTable', () => {
  it('names its rows and columns, draws each share of the first row, and leaves once the data is stale', async () => {
    const html = await renderAstro(RankTable, {
      props: { lang: 'ko', id: 'referrers', title: t('ko', 'stats.referrers'), rows: [{ label: t('ko', 'stats.direct'), count: 1500 }, { label: 'github.com', count: 20 }, { label: '/en/game/projects/', count: 15 }], ...dated },
    });
    expect(html).toMatch(/<section id="referrers" aria-labelledby="referrers-title" data-fetched-at="2026-09-30T18:00:00.000Z" data-max-age-days="7"/);
    expect(html).toMatch(/<h2 id="referrers-title"[^>]*>유입 경로<\/h2>/);
    expect([...html.matchAll(/<th scope="col"[^>]*>(.*?)<\/th>/g)].map((m) => (m[1] ?? '').replace(/<[^>]*>/g, ''))).toEqual(['유입 경로', '방문 수']);
    const rows = [...html.matchAll(/<th scope="row" style="--p: ([\d.]+)%;?"[^>]*>(.*?)<\/th><td[^>]*>([^<]+)<\/td>/g)].map((m) => [m[1], m[2]!.replace(/<wbr[^>]*>/g, '|'), m[3]]);
    expect(rows).toEqual([['100', '직접 방문', '1,500'], ['1.33', 'github|.com', '20'], ['1', '/en/|game/|projects/', '15']]); // | where the label may turn
    expect(html).toMatch(/<script[^>]*type="module"/); // stale-guard
  });

  it('no table without a row', async () => {
    expect(await renderAstro(RankTable, { props: { lang: 'en', id: 'top-pages', title: 'Top pages', rows: [], ...dated } })).not.toContain('id="top-pages"');
  });
});
