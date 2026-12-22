import { describe, expect, it } from 'vitest';
import DailyChart from '../../src/components/stats/DailyChart.astro';
import type { Lang } from '../../src/i18n/ui';
import { renderAstro } from './helpers';

const fetchedAt = '2026-09-30T18:00:00.000Z';
const day = (i: number): string => `2026-09-${String(i + 1).padStart(2, '0')}`;
const daily = Array.from({ length: 30 }, (_, i) => ({ day: day(i), count: (i * 7) % 23 })); // 0 to 22 visits, the most on the 14th
const render = (rows: { day: string; count: number }[], lang: Lang = 'ko') => renderAstro(DailyChart, { props: { lang, daily: rows, fetchedAt, maxAgeDays: 7 } });
const texts = (html: string, cls: string): string[] => [...html.matchAll(new RegExp(`<p class="${cls}"[^>]*>([\\s\\S]*?)</p>`, 'g'))].map((m) => (m[1] ?? '').replace(/<[^>]*>/g, ''));

describe('DailyChart', () => {
  it('a bar per day under one name, whole visits behind them, the most visited day with its number', async () => {
    const html = await render(daily);
    expect(html).toMatch(/<section id="daily"[^>]*aria-labelledby="stats-daily-title"[^>]*data-fetched-at="2026-09-30T18:00:00.000Z" data-max-age-days="7"/);
    expect(html).toMatch(/<h2 id="stats-daily-title"[^>]*>일별 방문<\/h2>/);
    expect(html).toMatch(/<svg viewBox="0 0 30 30"[^>]*role="img" aria-labelledby="stats-daily-svg-title"/);
    expect(html).toMatch(/<title id="stats-daily-svg-title"[^>]*>일별 방문: 2026\.09\.01 – 2026\.09\.30, 하루 최대 22<\/title>/);
    expect(html.match(/<rect[\s>]/g)).toHaveLength(30);
    expect(texts(html, 'daily__line')).toEqual(['0', '10', '20', '30']);
    expect(texts(html, 'daily__peak')).toEqual(['22']);
    expect(html).toMatch(/<p class="daily__peak" style="--x: 45%; --y: 73\.33%; --signs: 2;?"/);
    expect(html).not.toMatch(/<text[\s>]/); // the svg is stretched: every word is HTML
    expect(html).toMatch(/<script[^>]*type="module"/); // stale-guard
  });

  it('a bar is as high as its count on the scale of the lines', async () => {
    const html = await render([{ day: day(0), count: 5 }, { day: day(1), count: 0 }, { day: day(2), count: 20 }]);
    expect(texts(html, 'daily__line')).toEqual(['0', '5', '10', '15', '20']);
    expect([...html.matchAll(/<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"/g)].map((m) => [Number(m[1]), Number(m[2])])).toEqual([[15, 5], [20, 0], [0, 20]]);
  });

  it('never more than five lines, whatever the numbers', async () => {
    for (const max of [1, 2, 3, 4, 7, 60, 99, 101, 2600, 40_001]) {
      const lines = texts(await render([{ day: day(0), count: max }]), 'daily__line').map((s) => Number(s.replace(/,/g, '')));
      expect(lines.length, String(max)).toBeLessThanOrEqual(5);
      expect(lines.at(-1), String(max)).toBeGreaterThanOrEqual(max);
      expect(lines.every(Number.isInteger), String(max)).toBe(true);
    }
  });

  it('the same numbers in a table, a row header per day', async () => {
    const html = await render(daily);
    expect(html).toMatch(/<details[^>]*>[\s\S]*<summary id="stats-daily-table-label"[^>]*>표로 보기<\/summary>[\s\S]*<table aria-labelledby="stats-daily-title"/);
    expect(html.match(/<tr[\s>]/g)).toHaveLength(31);
    expect(html).toMatch(/<th scope="row"[^>]*><time datetime="2026-09-01"[^>]*>2026\.09\.01<\/time><\/th><td[^>]*>0<\/td>/);
    const en = await render(daily, 'en');
    expect(en).toMatch(/<th scope="col"[^>]*>Date<\/th><th scope="col"[^>]*>Visits<\/th>/);
    expect(en).toContain('22 on the busiest day');
  });

  it('no chart where there is nothing to draw', async () => {
    expect(await render([])).not.toContain('id="daily"');
    expect(await render(daily.map((d) => ({ ...d, count: 0 })))).not.toContain('id="daily"');
  });
});
