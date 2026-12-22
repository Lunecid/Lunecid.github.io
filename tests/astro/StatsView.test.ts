import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StatsData } from '../../src/lib/generated';

const build = vi.hoisted((): { stats: StatsData | undefined } => ({ stats: undefined }));
vi.mock('../../src/lib/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/generated')>();
  return { ...actual, generated: { ...actual.generated, stats: () => build.stats } };
});

import type { Lang } from '../../src/i18n/ui';
import StatsView from '../../src/views/StatsView.astro';
import { renderAstro } from './helpers';

const render = (lang: Lang = 'ko') => renderAstro(StatsView, { props: { lang }, url: lang === 'en' ? '/en/stats/' : '/stats/' });
const titles = (html: string): string[] => [...html.matchAll(/<h([12])[^>]*>([^<]+)<\/h\1>/g)].map((m) => `${m[1]} ${m[2]}`);

beforeEach(() => {
  build.stats = {
    schemaVersion: 1, source: 'goatcounter', status: 'ok', fetchedAt: new Date(Date.now() - 3_600_000).toISOString(), maxAgeDays: 7, authFailed: false,
    range: { start: '2026-08-27T18:00:00.000Z', end: '2026-09-26T18:00:00.000Z' }, total: 90,
    daily: [{ day: '2026-09-25', count: 60 }, { day: '2026-09-26', count: 30 }],
    pages: [{ path: '/game/', title: 'x', count: 50 }, { path: '/wp-login.php', title: 'x', count: 9 }],
    referrers: [{ name: null, count: 40 }, { name: 'https://github.com/x', count: 7 }, { name: 'buy now', count: 3 }], errors: [],
  };
});

describe('StatsView', () => {
  it('title, when, one sentence, the way to the whole dashboard; then the numbers, the days and the two tables', async () => {
    const html = await render();
    expect(titles(html)).toEqual(['1 방문 통계', '2 방문 수', '2 일별 방문', '2 인기 페이지', '2 유입 경로']);
    const at = build.stats!.fetchedAt;
    const head = html.slice(html.indexOf('<h1'), html.indexOf('id="summary"'));
    expect(head).toMatch(new RegExp(`<p data-fetched-at="${at}" data-max-age-days="7"[^>]*>기준 시각<br[^>]*><time datetime="${at}"`));
    expect(head).toMatch(/GoatCounter로 세어 공개합니다\.<\/p>/);
    expect(head).toMatch(/<a class="go" href="https:\/\/lunecid\.goatcounter\.com\/"[^>]*><span[^>]*>GoatCounter 전체 대시보드 보기/);
    expect(titles(await render('en'))).toEqual(['1 Visitor stats', '2 Visits', '2 Daily visits', '2 Top pages', '2 Referrers']);
  });

  it('publishes only paths of this site and referrers that are hostnames', async () => {
    const html = await render();
    expect([...html.matchAll(/<th scope="row" style[^>]*>(.*?)<\/th>/g)].map((m) => m[1]!.replace(/<[^>]*>/g, ''))).toEqual(['/game/', '직접 방문', 'github.com']);
    expect(html).not.toContain('wp-login');
    expect(html).not.toContain('buy now');
  });

  it('without data of the build the head and the running total remain', async () => {
    build.stats = undefined;
    const html = await render();
    expect(titles(html)).toEqual(['1 방문 통계', '2 방문 수']);
    expect(html).not.toContain('data-fetched-at');
    expect(html).toContain('data-stats-live-total');
  });
});
