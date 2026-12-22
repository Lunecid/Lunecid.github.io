import { describe, expect, it } from 'vitest';
import StatsSummary from '../../src/components/stats/StatsSummary.astro';
import type { StatsData } from '../../src/lib/generated';
import type { Lang } from '../../src/i18n/ui';
import { renderAstro } from './helpers';

function stats(over: Partial<StatsData> = {}): StatsData {
  return {
    schemaVersion: 1, source: 'goatcounter', status: 'ok',
    fetchedAt: new Date(Date.now() - 3_600_000).toISOString(), maxAgeDays: 7, authFailed: false,
    range: { start: '2026-08-27T18:00:00.000Z', end: '2026-09-26T18:00:00.000Z' }, total: 1234,
    daily: [{ day: '2026-09-25', count: 60 }], pages: [{ path: '/', title: '백성은', count: 70 }],
    referrers: [{ name: null, count: 50 }], errors: [],
    ...over,
  };
}
const render = (data: StatsData | undefined, code: string | null = 'lunecid', lang: Lang = 'ko') => renderAstro(StatsSummary, { props: { lang, stats: data, code } });

describe('StatsSummary', () => {
  it('without a GoatCounter code it says that nothing is counted, with the way to the privacy page and no number', async () => {
    const html = await render(stats(), null);
    expect(html).toMatch(/<section[^>]*id="summary"[^>]*aria-labelledby="stats-summary-title"/);
    const panel = html.match(/<div data-stats-offline[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(panel).toContain('방문 통계는 GoatCounter를 연결한 뒤 이 페이지에 공개합니다. 아직 방문 통계를 모으지 않습니다.');
    expect(panel).toMatch(/<a class="go" href="\/privacy\/"[^>]*>통계를 켜면 모을 항목 보기 \(개인정보 처리방침\)<\/a>/);
    for (const absent of ['goatcounter.com', 'data-fetched-at', 'data-stats-live-total', '1,234']) expect(html, absent).not.toContain(absent);
    const en = await render(stats(), null, 'en');
    expect(en).toContain('Visitor statistics will be published on this page once GoatCounter is connected.');
    expect(en).toMatch(/<a class="go" href="\/en\/privacy\/"[^>]*>What would be collected \(privacy policy\)<\/a>/);
    expect(await render(stats())).not.toContain('data-stats-offline');
  });

  it("the build's total with the days it counts, in an element that leaves once the data is stale", async () => {
    const data = stats();
    const html = await render(data);
    const number = html.match(/<p class="stats__numbers"[\s\S]*?<\/p>/)?.[0] ?? '';
    expect(number).toContain(`data-fetched-at="${data.fetchedAt}" data-max-age-days="7"`);
    expect(number).toContain('최근 30일');
    expect(number).toMatch(/<strong class="stats__total-num tnum" data-serif[^>]*>1,234<\/strong>/);
    expect(html).toMatch(/<script[^>]*type="module"/); // stale-guard
    const en = await render(data, 'lunecid', 'en');
    expect(en).toContain('Last 30 days');
    expect(await render(stats({ range: null }))).toMatch(/<span class="stats__total-label"[^>]*>방문 수<\/span>/); // a total whose days are unknown
  });

  it("one live slot, which never shows the last days' total as the running one; a total of 0 is a start", async () => {
    const html = await render(stats());
    expect(html.match(/data-stats-live-total/g)).toHaveLength(1);
    expect(html).toMatch(/data-stats-live-total data-code="lunecid" data-lang="ko"/); // no data-total
    expect(html).not.toContain('>통계를 불러오지 못했습니다.<');
    const start = await render(stats({ total: 0, daily: [], pages: [], referrers: [] }));
    expect(start).not.toContain('stats__numbers');
    expect(start).toMatch(/data-stats-live-total[^>]*data-total="0"/);
    expect(start).toContain('<p class="stats__note stats__live-note">방문 집계를 시작하는 중입니다.</p>');
  });

  it('without usable data the live slot stands alone and has the words for a count that does not come; without scripts one sentence says it', async () => {
    for (const data of [undefined, stats({ status: 'error' }), stats({ fetchedAt: '2026-01-01T00:00:00.000Z' })]) {
      const html = await render(data);
      expect(html).not.toContain('data-fetched-at');
      expect(html).not.toContain('stats__total-num');
      expect(html.match(/data-stats-live-total/g)).toHaveLength(1);
      expect(html).not.toMatch(/data-stats-live-total[^>]*data-total=/);
      expect(html).toContain('data-unavailable-label="통계를 불러오지 못했습니다."');
      expect(html).toContain('data-starting-label="방문 집계를 시작하는 중입니다."');
      expect(html.replace(/<noscript>[\s\S]*?<\/noscript>/, '')).not.toContain('>통계를 불러오지 못했습니다.<');
      expect(html).toMatch(/<noscript><p[^>]*>통계를 불러오지 못했습니다\.<\/p><\/noscript>/);
    }
  });
});
