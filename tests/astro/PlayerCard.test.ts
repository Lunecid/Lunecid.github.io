import { describe, expect, it } from 'vitest';
import PlayerCard from '../../src/components/hud/PlayerCard.astro';
import { renderAstro } from './helpers';

const PROPS = {
  lang: 'ko' as const,
  label: '플레이어 카드',
  classLine: '게임 데이터 분석가 · 연구자',
  badges: ['IEEE CoG 2026 ORAL', '최우수상 ×2'],
  photoAlt: '백성은 증명사진',
};

describe('PlayerCard.astro', () => {
  it('photo has the given alt and 46px width', async () => {
    const html = await renderAstro(PlayerCard, { props: PROPS });
    const img = html.match(/<img[^>]*>/)?.[0] ?? '';
    expect(img).toContain('alt="백성은 증명사진"');
    expect(img).toContain('width="46"');
    expect(img).toMatch(/height="\d+"/); // intrinsic ratio kept (61 for the 360×480 source; Q15 may supply another photo)
    expect(img).toContain('loading="eager"');
    expect(html).toMatch(/<div class="player-card cut cut--line" role="group" aria-label="플레이어 카드"/);
  });

  it('shows the class line in the page language and one tier badge per item', async () => {
    const ko = await renderAstro(PlayerCard, { props: PROPS });
    expect(ko).toMatch(/<p class="player-card__class" lang="ko"[^>]*>게임 데이터 분석가 · 연구자<\/p>/);
    expect(ko.match(/<li class="badge badge--tier"/g)).toHaveLength(2);
    expect(ko).toMatch(/<li class="badge badge--tier" lang="en"[^>]*>[\s\S]*IEEE CoG 2026 ORAL/);
    expect(ko).toContain('최우수상 ×2');
    expect(ko).not.toMatch(/\d{3},\d{3}/); // no granular-number headline on the player card

    const en = await renderAstro(PlayerCard, {
      props: { ...PROPS, lang: 'en', label: 'Player card', classLine: 'GAME DATA ANALYST · RESEARCHER', photoAlt: 'Seongeun Baek ID photo' },
      url: '/en/game/',
    });
    expect(en).toMatch(/<p class="player-card__class" lang="en"[^>]*>GAME DATA ANALYST · RESEARCHER<\/p>/);
  });

  it('the stat row (owner 2026-11-28): a description list under the badges, label over value; no row without stats', async () => {
    const stats = [{ label: '전략적 팀 전투', value: '그랜드마스터 달성' }, { label: '하스스톤', value: '전설 달성' }];
    const html = await renderAstro(PlayerCard, { props: { ...PROPS, stats } });
    const row = /<dl class="player-card__stats"[^>]*>([\s\S]*?)<\/dl>/.exec(html)?.[1] ?? '';
    const pairs = [...row.matchAll(/<div class="player-card__stat"[^>]*>\s*<dt[^>]*>([^<]*)<\/dt>\s*<dd[^>]*>([^<]*)<\/dd>\s*<\/div>/g)].map((m) => ({ label: m[1], value: m[2] }));
    expect(pairs).toEqual(stats);
    expect(html.indexOf('player-card__badges')).toBeLessThan(html.indexOf('player-card__stats'));
    // the card's standing rule: tiers and badges, never a granular number
    expect(html).not.toMatch(/\d{3},\d{3}/);
    for (const bare of [await renderAstro(PlayerCard, { props: PROPS }), await renderAstro(PlayerCard, { props: { ...PROPS, stats: [] } })]) {
      expect(bare).not.toMatch(/player-card__stats|<dl/);
    }
  });
});
